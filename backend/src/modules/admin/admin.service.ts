import { BookingStatus, Prisma, type Complex, type Court, type Negocio } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { horaDelNegocio, instanteDesdeHoraDelNegocio } from "../../core/tiempo/horaNegocio.js";
import { conBloqueoDeCancha } from "../bookings/bloqueoCancha.js";
import { filtroNoVencida, filtroReservaFutura, filtroReservaReal } from "../bookings/filtrosReserva.js";
import {
  horaDeMinutos,
  minutosDeTexto,
  validarTurno,
  vistaDeFila,
  type FilaHorario,
  type VistaHorario,
} from "../courts/horarios.js";
import {
  buscarCanchaPropia,
  buscarComplejoPropio,
  traducirNoEncontrado,
} from "../negocios/pertenencia.js";
import { temaDeLaBase, type TemaNegocio } from "../negocios/tema.js";
import {
  CreateCourtDTO,
  UpdateCourtDTO,
  MetricsQueryDTO,
  PorcentajeSenaDTO,
  CambioPoliticaCobroDTO,
  CambioTemaDTO,
  RecaudacionQueryDTO,
  OcupacionQueryDTO,
  HorariosDTO,
} from "./admin.dto.js";
import { agruparOcupacion, type OcupacionPorFecha } from "./ocupacion.js";
import { recaudacionDeReserva } from "./recaudacion.js";
import {
  agruparPorDia,
  movimientoDeCobroEnLugar,
  movimientosDePago,
  movimientosDeReservaAnterior,
  type Movimiento,
  type RecaudacionPorFecha,
} from "./recaudacionPorFecha.js";

const MENSAJE_NEGOCIO_NO_ENCONTRADO = "Negocio no encontrado.";
const MS_POR_DIA = 24 * 60 * 60 * 1000;

export type RespuestaPoliticaCobro = Pick<Negocio, "politicaCobro">;

export interface RespuestaTema {
  tema: TemaNegocio;
}

export type CanchaDelPanel = Court & { reservasFuturas: number; schedules: VistaHorario[] };

export interface RespuestaHorarios {
  schedules: VistaHorario[];
  reservasFueraDelHorario: number;
  /** Bloqueos de turnos futuros que quedan fuera del horario nuevo; se informan aparte (CAN-021). */
  bloqueosFueraDelHorario: number;
}

export type ComplejoDelPanel = Pick<Complex, "id" | "name" | "address" | "depositPercent"> & {
  courts: CanchaDelPanel[];
};

export class AdminService {
  async createCourt(idNegocio: string, dto: CreateCourtDTO) {
    // Un complejo de otro negocio responde igual que uno inexistente (NEG-007).
    await buscarComplejoPropio(idNegocio, dto.complexId, "El complejo especificado no existe");

    return prisma.court.create({
      data: {
        complexId: dto.complexId,
        name: dto.name,
        sport: dto.sport,
        surface: dto.surface,
        pricePerSlot: dto.pricePerSlot,
        isIndoor: dto.isIndoor,
        isActive: dto.isActive,
      },
    });
  }

  async updateCourt(idNegocio: string, id: string, dto: UpdateCourtDTO) {
    await buscarCanchaPropia(idNegocio, id);

    // Un complexId nuevo debe ser de este negocio: la cancha nunca cambia de negocio (W1 de T-2.11),
    // y uno ajeno responde igual que uno inexistente.
    if (dto.complexId !== undefined) {
      await buscarComplejoPropio(idNegocio, dto.complexId, "El complejo especificado no existe");
    }

    // La escritura también filtra por negocio, por si la cancha cambia después de la lectura (NEG-010).
    return traducirNoEncontrado(
      () => prisma.court.update({ where: { id, complex: { negocioId: idNegocio } }, data: dto }),
      "Cancha no encontrada",
    );
  }

  // El panel ve también las canchas inactivas, cada una con sus reservas futuras (CAN-016).
  async listarComplejos(idNegocio: string): Promise<ComplejoDelPanel[]> {
    const ahora = new Date();
    const complejos = await prisma.complex.findMany({
      where: { negocioId: idNegocio },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        address: true,
        depositPercent: true,
        courts: {
          orderBy: { name: "asc" },
          include: {
            // Filas guardadas, de 0 a 7: el día sin fila rige con el horario por defecto (ADM-046).
            schedules: {
              select: { dayOfWeek: true, openTime: true, closeTime: true, slotDurationMinutes: true },
              orderBy: { dayOfWeek: "asc" },
            },
            _count: {
              select: {
                bookings: { where: { negocioId: idNegocio, ...filtroReservaFutura(ahora) } },
              },
            },
          },
        },
      },
    });

    return complejos.map((complejo) => ({
      ...complejo,
      courts: complejo.courts.map(({ _count, schedules, ...cancha }) => ({
        ...cancha,
        reservasFuturas: _count.bookings,
        schedules: schedules.map(vistaDeFila),
      })),
    }));
  }

  /**
   * Reemplaza el horario semanal de una cancha (CAN-020, D11). Con el bloqueo de la cancha, borra y crea las
   * filas en una sola transacción y cuenta, por separado, las reservas y los bloqueos de turnos futuros que
   * quedan fuera del horario nuevo (CAN-021). Ni las reservas ni los bloqueos se tocan.
   */
  async reemplazarHorarios(
    idNegocio: string,
    idCancha: string,
    dto: HorariosDTO,
  ): Promise<RespuestaHorarios> {
    // Una cancha ajena responde igual que una inexistente, antes de tomar el bloqueo (NEG-010).
    await buscarCanchaPropia(idNegocio, idCancha);
    const filas: FilaHorario[] = dto.schedules
      .map((dia) => ({
        dayOfWeek: dia.dayOfWeek,
        openTime: horaDeMinutos(minutosDeTexto(dia.openTime)),
        closeTime: horaDeMinutos(minutosDeTexto(dia.closeTime)),
        slotDurationMinutes: dia.slotDurationMinutes,
      }))
      .sort((a, b) => a.dayOfWeek - b.dayOfWeek);

    return conBloqueoDeCancha(idCancha, async (transaccion) => {
      await transaccion.courtSchedule.deleteMany({ where: { courtId: idCancha } });
      await transaccion.courtSchedule.createMany({
        data: filas.map((fila) => ({ courtId: idCancha, ...fila })),
      });
      const futuras = await transaccion.booking.findMany({
        where: { courtId: idCancha, negocioId: idNegocio, ...filtroReservaFutura(new Date()) },
        select: { startTime: true, endTime: true },
      });
      // Un bloqueo creado por la API coincide con un turno, así que la misma regla aplica sin caso especial.
      const bloqueosFuturos = await transaccion.booking.findMany({
        where: {
          courtId: idCancha,
          negocioId: idNegocio,
          status: BookingStatus.BLOCKED,
          startTime: { gt: horaDelNegocio(new Date()) },
        },
        select: { startTime: true, endTime: true },
      });
      const fueraDelHorario = (turnos: { startTime: Date; endTime: Date }[]): number =>
        turnos.filter((turno) => !validarTurno(filas, turno.startTime, turno.endTime).valido).length;
      return {
        schedules: filas.map(vistaDeFila),
        reservasFueraDelHorario: fueraDelHorario(futuras),
        bloqueosFueraDelHorario: fueraDelHorario(bloqueosFuturos),
      };
    });
  }

  async getDepositPercent(idNegocio: string, id: string) {
    const complejo = await buscarComplejoPropio(idNegocio, id);

    return { id: complejo.id, depositPercent: complejo.depositPercent };
  }

  async updateDepositPercent(idNegocio: string, id: string, dto: PorcentajeSenaDTO) {
    await buscarComplejoPropio(idNegocio, id);

    // El valor nuevo solo afecta a las reservas que se creen después (PAG-022).
    return traducirNoEncontrado(
      () =>
        prisma.complex.update({
          where: { id, negocioId: idNegocio },
          data: { depositPercent: dto.depositPercent },
          select: { id: true, depositPercent: true },
        }),
      "Complejo no encontrado",
    );
  }

  // El negocio sale del token del dueño: no hay otro identificador que verificar (ADM-023).
  async obtenerPoliticaCobro(idNegocio: string): Promise<RespuestaPoliticaCobro> {
    return traducirNoEncontrado(
      () =>
        prisma.negocio.findUniqueOrThrow({
          where: { id: idNegocio },
          select: { politicaCobro: true },
        }),
      MENSAJE_NEGOCIO_NO_ENCONTRADO,
    );
  }

  // No consulta la conexión de Mercado Pago ni toca las reservas ya creadas (NEG-024).
  async cambiarPoliticaCobro(
    idNegocio: string,
    dto: CambioPoliticaCobroDTO,
  ): Promise<RespuestaPoliticaCobro> {
    return traducirNoEncontrado(
      () =>
        prisma.negocio.update({
          where: { id: idNegocio },
          data: { politicaCobro: dto.politicaCobro },
          select: { politicaCobro: true },
        }),
      MENSAJE_NEGOCIO_NO_ENCONTRADO,
    );
  }

  // Una sola fila y enviar el tema vigente no es un conflicto: sin bloqueo ni transacción (ADM-061).
  async cambiarTema(idNegocio: string, dto: CambioTemaDTO): Promise<RespuestaTema> {
    const { tema } = await traducirNoEncontrado(
      () =>
        prisma.negocio.update({
          where: { id: idNegocio },
          data: { tema: dto.tema },
          select: { tema: true },
        }),
      MENSAJE_NEGOCIO_NO_ENCONTRADO,
    );
    return { tema: temaDeLaBase(tema) };
  }

  /**
   * Recaudación por fecha de ingreso del dinero (ADM-026 a ADM-030, D2). Cada reserva cae en una sola
   * fuente según sus campos actuales: el libro (pagos y cobro en el lugar) si tiene política o medio de
   * cobro, y el criterio anterior si no tiene ninguno.
   */
  async obtenerRecaudacion(
    idNegocio: string,
    dto: RecaudacionQueryDTO,
  ): Promise<RecaudacionPorFecha> {
    // Los movimientos son instantes reales; el período son fechas del negocio (ADM-030).
    const rango = {
      gte: instanteDesdeHoraDelNegocio(new Date(`${dto.startDate}T00:00:00.000Z`)),
      lte: instanteDesdeHoraDelNegocio(new Date(`${dto.endDate}T23:59:59.999Z`)),
    };
    const camposDePago = {
      amount: true,
      isValid: true,
      refundReason: true,
      refundedAt: true,
    } as const;

    // Una sola foto de la base: si entre dos consultas una reserva anterior recibe un cobro en el
    // lugar, no se cuenta dos veces (D2).
    const [pagos, cobros, anteriores] = await prisma.$transaction(
      [
        // 1. Libro de pagos: solo pagos válidos de reservas del libro, sin filtrar por estado (ADM-027).
        prisma.bookingPayment.findMany({
          where: {
            isValid: true,
            booking: {
              negocioId: idNegocio,
              OR: [{ politicaCobro: { not: null } }, { medioCobroLugar: { not: null } }],
            },
            OR: [{ createdAt: rango }, { refundedAt: rango }],
          },
          select: { ...camposDePago, createdAt: true },
        }),
        // 2. Cobro en el lugar: `medioCobroLugar` no nulo está implícito en `cobradoEnLugarEn` (CHECK).
        prisma.booking.findMany({
          where: {
            negocioId: idNegocio,
            cobradoEnLugarEn: rango,
            status: { in: [BookingStatus.CONFIRMED, BookingStatus.COMPLETED] },
          },
          select: {
            totalPrice: true,
            cobradoEnLugarEn: true,
            payments: { where: { isValid: true, refundedAt: null }, select: camposDePago },
          },
        }),
        // 3. Anteriores: criterio viejo por `createdAt`; solo las CONFIRMED suman (ADM-029).
        prisma.booking.findMany({
          where: {
            negocioId: idNegocio,
            politicaCobro: null,
            medioCobroLugar: null,
            status: BookingStatus.CONFIRMED,
            createdAt: rango,
          },
          select: {
            status: true,
            totalPrice: true,
            depositAmount: true,
            politicaCobro: true,
            medioCobroLugar: true,
            createdAt: true,
            payments: { where: { isValid: true, refundedAt: null }, select: camposDePago },
          },
        }),
      ],
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );

    const movimientos: Movimiento[] = [
      ...pagos.flatMap(movimientosDePago),
      ...cobros.flatMap((cobro) => movimientoDeCobroEnLugar(cobro) ?? []),
      ...anteriores.flatMap(movimientosDeReservaAnterior),
    ];

    return agruparPorDia(movimientos, dto.startDate, dto.endDate);
  }

  /**
   * Ocupación por fecha del turno (ADM-036 a ADM-038, D19). `startTime` es hora de reloj del negocio con
   * rótulo UTC: el período se arma en UTC directo, sin convertir zonas. Las reservas vencidas (barridas o
   * no) no se leen; el resto del cálculo es la función pura `agruparOcupacion`.
   */
  async obtenerOcupacion(idNegocio: string, dto: OcupacionQueryDTO): Promise<OcupacionPorFecha> {
    // Dos lecturas en un solo lote; sin `RepeatableRead`: una cancha o reserva que cambie entre ambas
    // solo mueve un valor del tablero, no rompe ninguna invariante (D19).
    const [turnos, canchas] = await prisma.$transaction([
      prisma.booking.findMany({
        where: {
          negocioId: idNegocio,
          startTime: {
            // Desde el día anterior al período: una reserva que empieza ese día y cruza la medianoche
            // aporta su madrugada al primer día (ADM-038, D8). Se toma el día entero: las reservas
            // anteriores al cambio de horarios pueden tener cualquier duración.
            gte: new Date(Date.parse(`${dto.startDate}T00:00:00.000Z`) - MS_POR_DIA),
            lte: new Date(`${dto.endDate}T23:59:59.999Z`),
          },
          ...filtroNoVencida(new Date()),
          ...filtroReservaReal(),
        },
        select: { courtId: true, startTime: true, endTime: true, status: true },
      }),
      prisma.court.findMany({
        where: { complex: { negocioId: idNegocio } },
        select: {
          id: true,
          name: true,
          isActive: true,
          createdAt: true,
          schedules: {
            select: { dayOfWeek: true, openTime: true, closeTime: true, slotDurationMinutes: true },
          },
        },
      }),
    ]);

    return agruparOcupacion(turnos, canchas, dto.startDate, dto.endDate);
  }

  async getMetrics(idNegocio: string, dto: MetricsQueryDTO) {
    // createdAt es un instante real; el período son fechas del negocio (ADM-004).
    const start = instanteDesdeHoraDelNegocio(new Date(`${dto.startDate}T00:00:00.000Z`));
    const end = instanteDesdeHoraDelNegocio(new Date(`${dto.endDate}T23:59:59.999Z`));

    const bookings = await prisma.booking.findMany({
      where: {
        negocioId: idNegocio,
        createdAt: { gte: start, lte: end },
        ...filtroNoVencida(new Date()),
        ...filtroReservaReal(),
      },
      include: {
        court: {
          select: { name: true, sport: true },
        },
        // Pagos que efectivamente cuentan: válidos y sin reembolso
        payments: {
          where: { isValid: true, refundedAt: null },
          select: { amount: true, isValid: true, refundReason: true, refundedAt: true },
        },
      },
    });

    const totalBookings = bookings.length;
    const confirmedBookings = bookings.filter(
      (b) => b.status === "CONFIRMED",
    );
    const cancelledBookings = bookings.filter(
      (b) => b.status === "CANCELLED",
    );

    // Lo efectivamente cobrado por reserva, con el criterio anterior o el nuevo (ADM-006, D14).
    const totalRevenue = bookings
      .reduce(
        (acc, b) => acc.plus(recaudacionDeReserva(b, b.payments)),
        new Prisma.Decimal(0),
      )
      .toNumber();

    return {
      period: {
        from: dto.startDate,
        to: dto.endDate,
      },
      summary: {
        totalBookings,
        confirmedCount: confirmedBookings.length,
        cancelledCount: cancelledBookings.length,
        totalRevenueARS: totalRevenue,
      },
      details: bookings.map((b) => ({
        id: b.id,
        court: b.court.name,
        sport: b.court.sport,
        status: b.status,
        price: b.totalPrice.toNumber(),
        startTime: b.startTime,
      })),
    };
  }
}
