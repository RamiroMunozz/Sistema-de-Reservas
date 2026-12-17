import { BookingStatus, MedioCobro, PoliticaCobro } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { AppError, ConflictError, NotFoundError } from "../../core/errors/AppError.js";
import { verificarAplicacionConfigurada } from "../../core/integraciones/mercadoPago.js";
import { horaDelNegocio } from "../../core/tiempo/horaNegocio.js";
import { validarAnticipacion, type ReglaAnticipacion } from "./anticipacion.js";
import { bloquearTitular, conBloqueoDeCancha } from "./bloqueoCancha.js";
import { cancelarEnTransaccion } from "./cancelacionReserva.js";
import { validarTurno, type FilaHorario } from "../courts/horarios.js";
import { buscarCanchaPropia, buscarReservaPropia } from "../negocios/pertenencia.js";
import type { ListadoAdminDTO } from "./booking.dto.js";
import { filtroOcupaTurno, filtroReservaReal, rangoDelListado } from "./filtrosReserva.js";
import { invalidarLinkDePago } from "./linkDePago.js";
import { condicionesDeCobro, saldoPendiente } from "./politicaCobro.js";
import { liberarReservasVencidas } from "./vencimiento.js";
import { armarVistaAdmin, incluirParaVistaAdmin } from "./vistaAdmin.js";
import { armarVistaJugador, incluirParaVistaJugador } from "./vistaJugador.js";
import { ConexionMercadoPagoService } from "../mercadopago/conexionMercadoPago.service.js";

export interface CreateBookingInput {
  courtId: string;
  startTime: string | Date;
  endTime: string | Date;
}

const validarHorario = (inicio: Date, fin: Date) => {
  if (inicio >= fin) {
    throw new AppError("La hora de inicio debe ser anterior a la hora de fin.");
  }
};

// Texto exacto de RES-004: es el mismo para el jugador, el invitado y el dueño.
const MENSAJE_FUERA_DE_HORARIO = "El turno está fuera del horario de la cancha.";

// `filas` indefinido o vacío equivale al horario por defecto (D5). El mensaje no revela el horario.
const validarTurnoEnHorario = (
  filas: ReadonlyArray<FilaHorario> | undefined,
  inicio: Date,
  fin: Date,
) => {
  if (!validarTurno(filas, inicio, fin).valido) {
    throw new AppError(MENSAJE_FUERA_DE_HORARIO);
  }
};

const TRANSICIONES_PERMITIDAS: Record<BookingStatus, BookingStatus[]> = {
  [BookingStatus.PENDING]: [BookingStatus.CONFIRMED, BookingStatus.CANCELLED],
  [BookingStatus.CONFIRMED]: [BookingStatus.COMPLETED, BookingStatus.CANCELLED],
  [BookingStatus.CANCELLED]: [],
  // Desmarcar "jugado" (RES-014, D13): solo por la ruta del dueño; el cobro y los pagos no cambian.
  [BookingStatus.COMPLETED]: [BookingStatus.CONFIRMED],
  // Solo la produce el vencimiento (RES-035); no se entra ni se sale por la API.
  [BookingStatus.EXPIRED]: [],
  // Un bloqueo de turno se libera (se borra), no cambia de estado (RES-014, RES-044).
  [BookingStatus.BLOCKED]: [],
};

// Estados en los que el dueño puede registrar, cambiar o borrar el cobro en el lugar (PAG-030, PAG-031).
const ESTADOS_COBRABLES_EN_EL_LUGAR: BookingStatus[] = [
  BookingStatus.CONFIRMED,
  BookingStatus.COMPLETED,
];

export const puedeTransicionar = (
  actual: BookingStatus,
  nuevo: BookingStatus,
): boolean => TRANSICIONES_PERMITIDAS[actual].includes(nuevo);

/**
 * Valida horario, existencia y disponibilidad de la cancha y la anticipación del
 * turno según la hora del negocio. Devuelve la cancha, las fechas ya convertidas,
 * el negocio del complejo de la cancha (la reserva lo hereda; nunca viene del
 * cliente), el porcentaje de seña de ese complejo y la política de cobro de ese
 * negocio (D7: se lee una sola vez, fuera de la transacción).
 *
 * `idNegocio` obligatorio, aunque admite `null`, para que cada llamada decida su alcance: con un
 * negocio, la cancha debe ser de ese negocio; con `null` (reserva del jugador), de cualquier
 * negocio activo. Una cancha ajena o de un negocio inactivo responde igual que una inexistente.
 *
 * `regla` es obligatoria para que cada vía de creación elija su anticipación (RES-005).
 */
export const validarTurnoReservable = async (
  courtId: string,
  startTime: string | Date,
  endTime: string | Date,
  idNegocio: string | null,
  regla: ReglaAnticipacion,
) => {
  const start = new Date(startTime);
  const end = new Date(endTime);

  validarHorario(start, end);

  const court = await prisma.court.findFirst({
    where: {
      id: courtId,
      complex: {
        ...(idNegocio === null ? {} : { negocioId: idNegocio }),
        negocio: { activo: true },
      },
    },
    include: {
      complex: {
        select: {
          negocioId: true,
          depositPercent: true,
          negocio: { select: { politicaCobro: true } },
        },
      },
      // Las filas del horario (7 como máximo): hacen falta la del día y la del anterior (madrugada).
      schedules: {
        select: { dayOfWeek: true, openTime: true, closeTime: true, slotDurationMinutes: true },
      },
    },
  });

  if (!court) {
    throw new AppError("La cancha no existe.");
  }

  if (!court.isActive) {
    throw new AppError("La cancha no está disponible.");
  }

  // 3. El turno cae dentro del horario de la cancha (RES-004). Va después de "cancha activa" para no
  // revelar el horario de una cancha ajena y antes de la regla temporal.
  validarTurnoEnHorario(court.schedules, start, end);

  // 4. Turno no bloqueado (RES-007): no hay verificación aquí. Un bloqueo es una fila `BLOCKED` que la
  // restricción `bookings_sin_solapamiento` ya trata como ocupada, así que la reserva sobre un turno
  // bloqueado responde 409 al insertarse, igual que ante cualquier otro solape.

  // 5. Regla temporal.
  validarAnticipacion(start, regla, horaDelNegocio(new Date()));

  return {
    court,
    start,
    end,
    idNegocio: court.complex.negocioId,
    depositPercent: court.complex.depositPercent,
    politicaCobro: court.complex.negocio.politicaCobro,
  };
};

export class BookingService {
  constructor(private readonly conexion = new ConexionMercadoPagoService()) {}

  /**
   * Reserva con cuenta según la política del negocio de la cancha (RES-037, D8). La reserva
   * guarda la política con la que nació, que no cambia aunque el dueño la cambie después.
   */
  async createBooking(data: CreateBookingInput, userId: string) {
    // null: el jugador reserva en cualquier negocio activo (cuenta global, D8).
    const { court, start, end, idNegocio, depositPercent, politicaCobro } =
      await validarTurnoReservable(data.courtId, data.startTime, data.endTime, null, "PUBLICA");

    const condiciones = condicionesDeCobro(
      politicaCobro,
      depositPercent,
      court.pricePerSlot,
      new Date(),
    );

    // Antes de escribir y de tomar el bloqueo de la cancha (D6): con una política online, sin
    // aplicación configurada o sin conexión vigente del negocio responde 503. Con pago en el lugar
    // no se consulta la conexión.
    if (condiciones.requiereMercadoPago) {
      verificarAplicacionConfigurada();
      await this.conexion.obtenerCliente(idNegocio);
    }

    return conBloqueoDeCancha(data.courtId, async (transaccion) => {
      // Una PENDING vencida no debe ocupar el turno aunque el barrido no corrió (RES-026).
      await liberarReservasVencidas(transaccion, data.courtId);
      // Tope de la cuenta en el negocio, después de la cancha (RES-038, RES-039; orden de D6).
      await bloquearTitular(
        transaccion,
        idNegocio,
        { tipo: "CUENTA", idUsuario: userId },
        condiciones.tope,
      );

      const reserva = await transaccion.booking.create({
        data: {
          courtId: data.courtId,
          negocioId: idNegocio,
          userId: userId,
          startTime: start,
          endTime: end,
          totalPrice: court.pricePerSlot,
          // Sin paymentMethod: queda el valor por defecto de la columna (RES-003).
          status: condiciones.estadoInicial,
          depositAmount: condiciones.montoOnline,
          expiresAt: condiciones.venceEn,
          politicaCobro,
        },
        include: incluirParaVistaJugador,
      });

      return armarVistaJugador(reserva, new Date());
    });
  }

  async getUserBookings(userId: string) {
    const reservas = await prisma.booking.findMany({
      where: { userId, ...filtroReservaReal() },
      include: incluirParaVistaJugador,
      orderBy: {
        startTime: "desc",
      },
    });

    const ahora = new Date();
    return reservas.map((reserva) => armarVistaJugador(reserva, ahora));
  }

  async cancelBooking(bookingId: string, userId: string) {
    // Una reserva ajena o de invitado (sin userId) responde igual que una inexistente (RES-011).
    const existente = await prisma.booking.findFirst({
      where: { id: bookingId, userId, ...filtroReservaReal() },
      select: { courtId: true },
    });

    if (!existente) {
      throw new NotFoundError("Reserva no encontrada.");
    }

    const { courtId } = existente;

    const { cancelada, idPreferencia, idNegocio } = await conBloqueoDeCancha(
      courtId,
      async (transaccion) => {
        // Una PENDING vencida pasa a EXPIRED antes de validar la transición (RES-011).
        await liberarReservasVencidas(transaccion, courtId);

        const booking = await transaccion.booking.findFirst({
          where: { id: bookingId, userId, ...filtroReservaReal() },
        });

        if (!booking) {
          throw new NotFoundError("Reserva no encontrada.");
        }

        if (booking.status === BookingStatus.CANCELLED) {
          throw new ConflictError("La reserva ya se encuentra cancelada.");
        }

        if (booking.status === BookingStatus.COMPLETED) {
          throw new ConflictError(
            "No se puede cancelar una reserva completada.",
          );
        }

        if (booking.status === BookingStatus.EXPIRED) {
          throw new ConflictError("La reserva venció y no se puede cancelar.");
        }

        await cancelarEnTransaccion(transaccion, bookingId);

        return {
          cancelada: armarVistaJugador(
            await transaccion.booking.findUniqueOrThrow({
              where: { id: bookingId },
              include: incluirParaVistaJugador,
            }),
            new Date(),
          ),
          idPreferencia: booking.mpPreferenceId,
          idNegocio: booking.negocioId,
        };
      },
    );

    // Después del commit: un fallo de Mercado Pago no revierte la cancelación (PAG-025).
    // El link se vence con el token del negocio de la reserva.
    await invalidarLinkDePago(idNegocio, idPreferencia);

    return cancelada;
  }

  // idNegocio null: sin filtro de negocio (rutas que todavía no resuelven el negocio).
  async getOccupiedSlots(courtId: string, dateStr: string, idNegocio: string | null) {
    const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);

    const bookings = await prisma.booking.findMany({
      where: {
        courtId,
        ...(idNegocio === null ? {} : { negocioId: idNegocio }),
        ...filtroOcupaTurno(new Date()),
        startTime: {
          gte: startOfDay,
          lte: endOfDay,
        },
      },
      select: {
        startTime: true,
      },
    });

    return bookings.map((b) => {
      const d = new Date(b.startTime);
      const hours = String(d.getUTCHours()).padStart(2, "0");
      const minutes = String(d.getUTCMinutes()).padStart(2, "0");
      return `${hours}:${minutes}`;
    });
  }

  async getAllBookingsForAdmin(idNegocio: string, filtro: ListadoAdminDTO = {}) {
    // Cancha ajena o inexistente: el mismo 404 (NEG-007). Una propia inactiva es válida porque
    // `buscarCanchaPropia` no filtra por `isActive`.
    if (filtro.courtId) {
      await buscarCanchaPropia(idNegocio, filtro.courtId);
    }

    // Filtros opcionales por el día o el mes del turno y por cancha (ADM-008); sin ellos, el
    // historial completo.
    const rango = rangoDelListado(filtro);
    const reservas = await prisma.booking.findMany({
      where: {
        negocioId: idNegocio,
        ...filtroReservaReal(),
        ...(filtro.courtId ? { courtId: filtro.courtId } : {}),
        ...(rango ? { startTime: rango } : {}),
      },
      include: incluirParaVistaAdmin,
      orderBy: {
        startTime: "desc",
      },
    });
    const ahora = new Date();

    return reservas.map((reserva) => armarVistaAdmin(reserva, ahora));
  }

  async getDailyBookingsForAdmin(idNegocio: string, dateStr: string) {
    const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);

    const reservas = await prisma.booking.findMany({
      where: {
        negocioId: idNegocio,
        startTime: {
          gte: startOfDay,
          lte: endOfDay,
        },
        ...filtroOcupaTurno(new Date()),
      },
      include: incluirParaVistaAdmin,
      orderBy: {
        startTime: "asc",
      },
    });
    const ahora = new Date();

    return reservas.map((reserva) => armarVistaAdmin(reserva, ahora));
  }

  async updateBookingStatus(idNegocio: string, bookingId: string, status: BookingStatus) {
    // Una reserva de otro negocio responde igual que una inexistente (NEG-007).
    const { courtId } = await buscarReservaPropia(idNegocio, bookingId);

    const { actualizada, idPreferencia } = await conBloqueoDeCancha(
      courtId,
      async (transaccion) => {
        // Una PENDING vencida pasa a EXPIRED antes de validar la transición (RES-015).
        await liberarReservasVencidas(transaccion, courtId);

        const reserva = await transaccion.booking.findFirst({
          where: { id: bookingId, negocioId: idNegocio },
          select: { status: true, mpPreferenceId: true },
        });

        if (!reserva) {
          throw new NotFoundError("Reserva no encontrada.");
        }

        if (!puedeTransicionar(reserva.status, status)) {
          throw new ConflictError(
            `No se puede cambiar una reserva de ${reserva.status} a ${status}.`,
          );
        }

        if (status === BookingStatus.CANCELLED) {
          await cancelarEnTransaccion(transaccion, bookingId);
        } else {
          await transaccion.booking.update({
            where: { id: bookingId },
            data: { status },
          });
        }

        return {
          actualizada: await transaccion.booking.findUniqueOrThrow({
            where: { id: bookingId },
            include: incluirParaVistaAdmin,
          }),
          idPreferencia:
            status === BookingStatus.CANCELLED ? reserva.mpPreferenceId : null,
        };
      },
    );

    // Después del commit: un fallo de Mercado Pago no revierte la cancelación (PAG-025).
    await invalidarLinkDePago(idNegocio, idPreferencia);

    return armarVistaAdmin(actualizada, new Date());
  }

  /**
   * Registra el cobro en el lugar por el saldo exacto, o cambia su medio si ya estaba registrado
   * (PAG-030, PAG-031, D11). No toca el estado, los pagos ni `paymentMethod`. El instante es real
   * y es el del primer registro: cambiar el medio no lo renueva (solo un registro nuevo, después
   * de borrar el cobro, fija otro).
   */
  async registrarCobroEnLugar(idNegocio: string, idReserva: string, medio: MedioCobro) {
    // Una reserva de otro negocio responde igual que una inexistente (NEG-010).
    const { courtId } = await buscarReservaPropia(idNegocio, idReserva);

    // Bajo el bloqueo de la cancha, el mismo del webhook y de la cancelación: el orden es total (D12).
    const { registrada, idPreferencia } = await conBloqueoDeCancha(
      courtId,
      async (transaccion) => {
        // Una PENDING vencida pasa a EXPIRED antes de validar el estado.
        await liberarReservasVencidas(transaccion, courtId);

        const reserva = await transaccion.booking.findFirst({
          where: { id: idReserva, negocioId: idNegocio },
          include: { payments: true },
        });

        if (!reserva) {
          throw new NotFoundError("Reserva no encontrada.");
        }

        if (!ESTADOS_COBRABLES_EN_EL_LUGAR.includes(reserva.status)) {
          throw new ConflictError(
            `No se puede registrar el cobro de una reserva ${reserva.status}.`,
          );
        }

        // Con un cobro ya registrado el pedido es un cambio de medio, aunque el saldo sea 0.
        const esCobroNuevo = reserva.medioCobroLugar === null;

        if (esCobroNuevo && saldoPendiente(reserva, reserva.payments).lte(0)) {
          throw new ConflictError("La reserva no tiene saldo pendiente.");
        }

        return {
          registrada: await transaccion.booking.update({
            where: { id: idReserva },
            data: esCobroNuevo
              ? { medioCobroLugar: medio, cobradoEnLugarEn: new Date() }
              : { medioCobroLugar: medio },
            include: incluirParaVistaAdmin,
          }),
          // Solo un cobro nuevo vence el link: al cambiar el medio ya se había vencido.
          idPreferencia: esCobroNuevo ? reserva.mpPreferenceId : null,
        };
      },
    );

    // Después del commit y de mejor esfuerzo: un fallo de Mercado Pago no deshace el cobro (PAG-025).
    await invalidarLinkDePago(idNegocio, idPreferencia);

    return armarVistaAdmin(registrada, new Date());
  }

  /**
   * Borra el cobro en el lugar y deja el saldo pendiente otra vez (PAG-031, D11). No toca el
   * estado ni los pagos, y no llama a Mercado Pago: un pago ya clasificado conserva su motivo (D12).
   */
  async borrarCobroEnLugar(idNegocio: string, idReserva: string) {
    // Una reserva de otro negocio responde igual que una inexistente (NEG-010).
    const { courtId } = await buscarReservaPropia(idNegocio, idReserva);

    // El mismo bloqueo que el registro y el webhook: el orden entre ellos es total (D12).
    const borrada = await conBloqueoDeCancha(courtId, async (transaccion) => {
      await liberarReservasVencidas(transaccion, courtId);

      const reserva = await transaccion.booking.findFirst({
        where: { id: idReserva, negocioId: idNegocio },
      });

      if (!reserva) {
        throw new NotFoundError("Reserva no encontrada.");
      }

      // Una CANCELLED o EXPIRED conserva el cobro como registro.
      if (!ESTADOS_COBRABLES_EN_EL_LUGAR.includes(reserva.status)) {
        throw new ConflictError(
          `No se puede borrar el cobro de una reserva ${reserva.status}.`,
        );
      }

      if (reserva.medioCobroLugar === null) {
        throw new ConflictError("La reserva no tiene un cobro en el lugar registrado.");
      }

      return transaccion.booking.update({
        where: { id: idReserva },
        data: { medioCobroLugar: null, cobradoEnLugarEn: null },
        include: incluirParaVistaAdmin,
      });
    });

    return armarVistaAdmin(borrada, new Date());
  }

  async createAdminBooking(
    idNegocioDueno: string,
    data: {
      courtId: string;
      startTime: string;
      endTime: string;
    },
    adminUserId: string,
  ) {
    // La cancha debe ser del negocio del dueño: una ajena responde "La cancha no existe.".
    const { court, start, end, idNegocio } = await validarTurnoReservable(
      data.courtId,
      data.startTime,
      data.endTime,
      idNegocioDueno,
      "DUENO",
    );

    const creada = await conBloqueoDeCancha(data.courtId, async (transaccion) => {
      // Una PENDING vencida no debe ocupar el turno aunque el barrido no corrió (RES-026).
      await liberarReservasVencidas(transaccion, data.courtId);

      return transaccion.booking.create({
        data: {
          courtId: data.courtId,
          negocioId: idNegocio,
          userId: adminUserId,
          startTime: start,
          endTime: end,
          totalPrice: court.pricePerSlot,
          // La política del negocio no se aplica (RES-016, D8): sin conexión, seña, vencimiento ni
          // tope. EN_EL_LUGAR es la marca de reserva creada desde este cambio (D14). Sin
          // paymentMethod: queda el valor por defecto de la columna (RES-003).
          status: BookingStatus.CONFIRMED,
          politicaCobro: PoliticaCobro.EN_EL_LUGAR,
        },
        include: incluirParaVistaAdmin,
      });
    });

    return armarVistaAdmin(creada, new Date());
  }
}
