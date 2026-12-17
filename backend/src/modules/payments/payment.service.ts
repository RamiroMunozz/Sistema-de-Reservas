import { randomUUID } from "node:crypto";
import {
  InvalidWebhookSignatureError,
  WebhookSignatureValidator,
} from "mercadopago";
import { BookingStatus, PaymentMethod, PoliticaCobro, Prisma, RefundReason } from "@prisma/client";
import type { Booking, MedioCobro } from "@prisma/client";
import { z } from "zod";
import { prisma } from "../../core/config/prisma.js";
import {
  AppError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from "../../core/errors/AppError.js";
import {
  crearPreferencia,
  estadoHttpDeMercadoPago,
  obtenerPago,
  reembolsarPago as reembolsarEnMercadoPago,
  verificarAplicacionConfigurada,
} from "../../core/integraciones/mercadoPago.js";
import type { ClienteMercadoPago } from "../../core/integraciones/mercadoPago.js";
import { conBloqueoDeCancha } from "../bookings/bloqueoCancha.js";
import { estadoEfectivo, pagoValidoVigente } from "../bookings/estadoSena.js";
import type { PagoDeReserva } from "../bookings/estadoSena.js";
import { filtroOcupaTurno, filtroReservaReal } from "../bookings/filtrosReserva.js";
import {
  mensajeReservaNoPagable,
  reemplazarPreferenciaVigente,
} from "../bookings/linkDePago.js";
import { liberarReservasVencidas } from "../bookings/vencimiento.js";
import { ConexionMercadoPagoService } from "../mercadopago/conexionMercadoPago.service.js";
import { describirError } from "../mercadopago/descripcionDeError.js";
import { SinConexionMercadoPagoError } from "../mercadopago/errores.js";
import { buscarPagoPropio } from "../negocios/pertenencia.js";
import { armarVistaAdmin, incluirParaVistaAdmin } from "../bookings/vistaAdmin.js";

// Estados efectivos que nunca se pagan, cualquiera sea la política (PAG-004, motivo 1).
const ESTADOS_TERMINALES: BookingStatus[] = [
  BookingStatus.CANCELLED,
  BookingStatus.COMPLETED,
  BookingStatus.EXPIRED,
];

// Sin un pago aceptado y no reembolsado (PAG-026): también lo exige el reemplazo de la preferencia.
const SIN_PAGO_VALIDO: Prisma.BookingPaymentListRelationFilter = {
  none: { isValid: true, refundedAt: null },
};

interface ReservaParaPagar {
  status: BookingStatus;
  expiresAt: Date | null;
  politicaCobro: PoliticaCobro | null;
  medioCobroLugar: MedioCobro | null;
  depositAmount: Prisma.Decimal | null;
  payments: PagoDeReserva[];
}

// Políticas con cobro en línea: solo una reserva nacida con una de ellas se paga con un link (PAG-004).
const POLITICAS_EN_LINEA: PoliticaCobro[] = [PoliticaCobro.TOTAL_ONLINE, PoliticaCobro.SENA];

// Motivos del 409 propios de la reserva con cuenta (PAG-004, motivos 2 a 4).
export const MENSAJE_EN_EL_LUGAR = "Esta reserva se paga en el lugar.";
export const MENSAJE_YA_PAGADA = "Esta reserva ya está pagada.";
export const MENSAJE_NO_PAGABLE = "Esta reserva no se puede pagar.";

/**
 * Motivo del 409 de una reserva con cuenta que no se puede pagar, con el primero que
 * corresponda en el orden de PAG-004; null si se puede pagar. Usa el estado efectivo.
 * condicionPagable es la misma regla para la escritura: si cambia una, cambia la otra.
 */
const motivoNoPagable = (reserva: ReservaParaPagar, estado: BookingStatus): string | null => {
  if (ESTADOS_TERMINALES.includes(estado)) {
    return mensajeReservaNoPagable(estado);
  }

  if (reserva.politicaCobro === PoliticaCobro.EN_EL_LUGAR) {
    return MENSAJE_EN_EL_LUGAR;
  }

  if (pagoValidoVigente(reserva.payments) !== null || reserva.medioCobroLugar !== null) {
    return MENSAJE_YA_PAGADA;
  }

  const pendienteEnLinea =
    estado === BookingStatus.PENDING &&
    reserva.politicaCobro !== null &&
    POLITICAS_EN_LINEA.includes(reserva.politicaCobro) &&
    reserva.depositAmount !== null &&
    reserva.expiresAt !== null;

  return pendienteEnLinea ? null : MENSAJE_NO_PAGABLE;
};

/**
 * La reserva que motivoNoPagable admite, como filtro de Prisma para la escritura condicional del
 * reemplazo de la preferencia. Se evalúa con el instante de la escritura, no con el de la lectura:
 * un vencimiento, un pago o un cobro en el lugar ocurridos mientras se creaba la preferencia
 * impiden guardarla. Si cambia una de las dos reglas, cambia la otra (preferenciaPago.test.ts).
 */
const condicionPagable = (momentoDeEscritura: Date): Prisma.BookingWhereInput => ({
  status: BookingStatus.PENDING,
  politicaCobro: { in: POLITICAS_EN_LINEA },
  medioCobroLugar: null,
  depositAmount: { not: null },
  expiresAt: { gt: momentoDeEscritura },
  payments: SIN_PAGO_VALIDO,
});

const EVENTOS_DE_PAGO = ["payment", "payment.created", "payment.updated"];

const ID_PAGO_VALIDO = /^\d+$/;

// PAG-017: Mercado Pago responde 404 al consultar un pago inexistente o de otra cuenta
// (verificado contra la API real el 2026-12-07).
const ESTADO_PAGO_NO_ENCONTRADO = 404;

const referenciaReservaSchema = z.string().uuid();

export interface NotificacionWebhook {
  firma: string | string[] | undefined;
  idPedido: string | string[] | undefined;
  idPago: string | undefined;
  tipo: string | undefined;
  /** Parámetro `negocio` de la URL del webhook: solo elige con qué token se consulta el pago (PAG-027). */
  idNegocio: string | undefined;
}

/** Negocio de la notificación y el cliente con su token, resuelto una sola vez (fuera de todo bloqueo de cancha). */
interface ContextoDeWebhook {
  idNegocio: string;
  cliente: ClienteMercadoPago;
}

export class PaymentService {
  constructor(private readonly conexion = new ConexionMercadoPagoService()) {}

  async createPaymentPreference(bookingId: string, idUsuario: string) {
    // Una reserva ajena o de invitado (sin userId) responde igual que una inexistente (PAG-003).
    const booking = await prisma.booking.findFirst({
      where: { id: bookingId, userId: idUsuario, ...filtroReservaReal() },
      include: {
        court: true,
        user: true,
        payments: {
          select: { isValid: true, refundReason: true, refundedAt: true, amount: true },
        },
      },
    });

    if (!booking) {
      throw new NotFoundError("Reserva no encontrada");
    }

    const ahora = new Date();
    const estado = estadoEfectivo(booking, ahora);
    const motivo = motivoNoPagable(booking, estado);

    // motivoNoPagable ya rechaza la reserva sin seña o sin vencimiento: repetirlo acota los tipos.
    if (motivo !== null || booking.depositAmount === null || booking.expiresAt === null) {
      throw new ConflictError(motivo ?? MENSAJE_NO_PAGABLE);
    }

    const monto = Number(booking.depositAmount);
    const venceEn = booking.expiresAt;

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

    // Después de las validaciones de arriba (404 y 409): sin conexión del negocio responde 503
    // y la reserva no cambia (PAG-001, PAG-029).
    verificarAplicacionConfigurada();

    let preferencia;

    try {
      preferencia = await this.conexion.ejecutar(booking.negocioId, ({ cliente }) =>
        crearPreferencia(cliente, booking.negocioId, {
          idReserva: booking.id,
          titulo: `Reserva - ${booking.court.name}`,
          descripcion: `Turno para deporte: ${booking.court.sport}`,
          // El monto en línea de la reserva, el mismo que espera el webhook (PAG-005, PAG-014).
          monto,
          // La reserva se buscó por el userId del token, así que la cuenta existe
          emailPagador: booking.user?.email,
          urlRetorno: `${frontendUrl}/mis-reservas`,
          // El link vence con la reserva y un reintento no extiende el plazo (PAG-005).
          venceEn,
        }),
      );
    } catch (error) {
      // Los AppError (503 sin conexión, 502 de renovación) ya llevan su código sin detalle.
      if (error instanceof AppError) {
        throw error;
      }

      // Un error del SDK puede traer encabezados con el token del negocio: nunca llega al errorHandler.
      console.error(
        `[PAGO] No se pudo generar el link de pago de la reserva ${booking.id}: ${describirError(error)}.`,
      );
      throw new AppError("No se pudo generar el link de pago. Intenta de nuevo.", 502);
    }

    if (!preferencia.id) {
      throw new Error("Mercado Pago no devolvió el id de la preferencia.");
    }

    // Tomado después de la llamada a Mercado Pago: `ahora` ya quedó viejo.
    const momentoDeEscritura = new Date();

    // La preferencia nueva pasa a ser la vigente y la anterior se vence (PAG-025). Si la reserva
    // venció o se pagó mientras se creaba, la nueva se vence y responde 409 (PAG-004).
    await reemplazarPreferenciaVigente({
      idReserva: booking.id,
      idNegocio: booking.negocioId,
      idAnterior: booking.mpPreferenceId,
      idNueva: preferencia.id,
      condicion: condicionPagable(momentoDeEscritura),
    });

    return {
      initPoint: preferencia.initPoint,
      sandboxInitPoint: preferencia.sandboxInitPoint,
      preferenceId: preferencia.id,
    };
  }

  /**
   * Reembolso manual de un pago registrado (PAG-024). Nunca es automático: lo
   * decide el administrador. Devuelve la reserva en vista de administrador.
   */
  async reembolsarPago(idNegocio: string, idPago: string) {
    // Un pago de otro negocio responde igual que uno inexistente y no llega a Mercado Pago (NEG-007).
    const pago = await buscarPagoPropio(idNegocio, idPago);

    if (pago.refundReason === null) {
      throw new ConflictError(
        "Este pago no tiene motivo de reembolso y no se puede reembolsar.",
      );
    }

    if (pago.refundedAt !== null) {
      throw new ConflictError("Este pago ya fue reembolsado.");
    }

    // Sin conexión vigente del negocio responde 503 antes de tocar el pago: refundedAt sigue nulo (D13).
    await this.reembolsarEnMercadoPago(idNegocio, pago.id, pago.mpPaymentId);

    // El where evita registrar dos veces un reembolso si otro pedido llegó antes.
    await prisma.bookingPayment.updateMany({
      where: { id: pago.id, refundedAt: null },
      data: { refundedAt: new Date() },
    });

    const reserva = await prisma.booking.findUniqueOrThrow({
      where: { id: pago.bookingId },
      include: incluirParaVistaAdmin,
    });

    return armarVistaAdmin(reserva, new Date());
  }

  /**
   * Mercado Pago guarda la respuesta fallida de una clave de idempotencia
   * (T-0.3, comprobación 5): la clave lleva un componente por intento para que
   * un reintento no repita el error guardado. Si el pago ya figura reembolsado
   * (un intento anterior reembolsó pero no llegó a registrarlo) no se reembolsa
   * de nuevo.
   *
   * Con el token del negocio (PAG-029). Un negocio sin conexión vigente se deja pasar como 503
   * sin llamar a Mercado Pago; cualquier otra falla (incluido el rechazo de un pago de una
   * cuenta anterior) se traduce a 502 sin detalle y sin tocar la conexión.
   */
  private async reembolsarEnMercadoPago(idNegocio: string, idPago: string, idPagoMp: string) {
    // Una clave por intento: un 401 se reintenta sin haber reembolsado nada, así que reutilizarla es seguro.
    const claveIdempotencia = `reembolso-${idPago}-${randomUUID()}`;
    let paso = "conexión";

    try {
      await this.conexion.ejecutar(idNegocio, async ({ cliente }) => {
        paso = "consulta del pago";
        const pagoMp = await obtenerPago(cliente, idPagoMp);

        if (pagoMp.status !== "refunded") {
          paso = "reembolso";
          await reembolsarEnMercadoPago(cliente, idPagoMp, claveIdempotencia);
        }
      });
    } catch (error) {
      if (error instanceof SinConexionMercadoPagoError) {
        throw error;
      }

      // El detalle queda en el log del servidor y nunca llega a la respuesta.
      console.error(
        `[PAGO] Falló el reembolso del pago ${idPagoMp} en el paso ${paso}: ${describirError(error)}.`,
      );
      throw new AppError("No se pudo procesar el reembolso con Mercado Pago.", 502);
    }
  }

  async procesarNotificacion(notificacion: NotificacionWebhook) {
    this.validarFirma(notificacion);

    const { idPago, tipo, idNegocio } = notificacion;

    if (
      idPago &&
      ID_PAGO_VALIDO.test(idPago) &&
      tipo &&
      EVENTOS_DE_PAGO.includes(tipo)
    ) {
      // Sin negocio válido (también las preferencias anteriores al cambio) no hay token con que
      // consultar: 200 para que Mercado Pago no reintente, y el pago queda para revisión manual.
      if (!idNegocio) {
        console.warn(
          `[PAGO] La notificación del pago ${idPago} llegó sin negocio válido y se ignora: requiere revisión manual.`,
        );
        return;
      }

      await this.processWebhook(idNegocio, idPago);
    }
  }

  private validarFirma({ firma, idPedido, idPago }: NotificacionWebhook) {
    const secreto = process.env.MERCADOPAGO_WEBHOOK_SECRET;

    if (!secreto) {
      console.error("MERCADOPAGO_WEBHOOK_SECRET no está definido.");
      throw new UnauthorizedError("Firma de webhook inválida.");
    }

    try {
      WebhookSignatureValidator.validate({
        xSignature: firma,
        xRequestId: idPedido,
        dataId: idPago,
        secret: secreto,
      });
    } catch (error) {
      if (error instanceof InvalidWebhookSignatureError) {
        throw new UnauthorizedError("Firma de webhook inválida.");
      }

      throw error;
    }
  }

  private async processWebhook(idNegocio: string, paymentId: string) {
    const consulta = await this.consultarPagoDelNegocio(idNegocio, paymentId);

    // Negocio sin conexión vigente (D9) o pago que Mercado Pago no encuentra (PAG-017): ya se avisó
    // para revisión manual y no se registra nada.
    if (!consulta) {
      return;
    }

    const { pago: paymentData, cliente, mpUserId } = consulta;

    // El parámetro `negocio` no prueba pertenencia: lo que decide es el vendedor del pago (PAG-028).
    if (String(paymentData.collector_id) !== mpUserId) {
      console.warn(
        `[PAGO] El pago ${paymentId} no pertenece a la cuenta conectada del negocio ${idNegocio}: requiere revisión manual.`,
      );
      return;
    }

    const referencia = referenciaReservaSchema.safeParse(
      paymentData.external_reference,
    );

    if (!referencia.success) {
      return;
    }

    // Solo los pagos aprobados se registran; los demás estados no modifican nada (PAG-016).
    if (paymentData.status === "approved") {
      await this.registrarPagoAprobado(
        { idNegocio, cliente },
        referencia.data,
        paymentId,
        paymentData.transaction_amount,
      );
    }
  }

  /**
   * Consulta el pago con el token del negocio. Devuelve el cliente ya resuelto para que la relectura
   * del monto no renueve el token bajo el bloqueo de la cancha. Un negocio inexistente, desconectado
   * o revocado (D9), o un pago que Mercado Pago responde con 404 (PAG-017), avisa para revisión
   * manual y devuelve `undefined` (200, sin reintentos); cualquier otro error se propaga (500, o 502
   * y 503 según el caso) para que Mercado Pago reintente.
   */
  private async consultarPagoDelNegocio(idNegocio: string, idPago: string) {
    try {
      return await this.conexion.ejecutar(idNegocio, async ({ cliente, mpUserId }) => ({
        pago: await obtenerPago(cliente, idPago),
        cliente,
        mpUserId,
      }));
    } catch (error) {
      if (!(error instanceof SinConexionMercadoPagoError)) {
        // Los AppError ya llevan su código sin detalle (502 de renovación, 503 sin configurar).
        if (error instanceof AppError) {
          throw error;
        }

        // PAG-017: un 404 de la consulta inicial es permanente (pago inexistente o de otra cuenta):
        // 200 con aviso, sin reintentos.
        if (estadoHttpDeMercadoPago(error) === ESTADO_PAGO_NO_ENCONTRADO) {
          console.warn(
            `[PAGO] Mercado Pago no encontró el pago ${idPago} con la cuenta conectada del negocio ${idNegocio}: requiere revisión manual.`,
          );
          return undefined;
        }

        // Un error del SDK puede traer encabezados con el token del negocio: nunca llega al errorHandler.
        // Sigue siendo un código no 2xx para que Mercado Pago reintente.
        console.error(
          `[PAGO] Falló la consulta del pago ${idPago} del negocio ${idNegocio}: ${describirError(error)}.`,
        );
        throw new AppError("No se pudo consultar el pago en Mercado Pago.", 502);
      }

      console.warn(
        `[PAGO] El pago ${idPago} del negocio ${idNegocio} no se consultó porque el negocio no tiene Mercado Pago conectado: requiere revisión manual.`,
      );
      return undefined;
    }
  }

  /**
   * Registra un pago aprobado en BookingPayment y confirma la reserva cuando
   * corresponde (PAG-012 a PAG-014). La reserva se relee dentro del bloqueo de la
   * cancha para que la decisión refleje su estado en el instante del pago.
   * Los pagos que no cubren la reserva se guardan con su motivo de reembolso
   * (decisión 7 del diseño); el reembolso en sí no ocurre aquí.
   */
  private async registrarPagoAprobado(
    contexto: ContextoDeWebhook,
    idReserva: string,
    idPago: string,
    montoPagado: number | undefined,
  ) {
    // Por id y por negocio a la vez: una reserva de otro negocio responde igual que una inexistente.
    const reservaPrevia = await prisma.booking.findFirst({
      where: { id: idReserva, negocioId: contexto.idNegocio, ...filtroReservaReal() },
      select: { courtId: true },
    });

    if (!reservaPrevia) {
      this.advertirRevisionManual(
        idReserva,
        idPago,
        "la reserva no existe en el sistema",
      );
      return;
    }

    // Monto con el que se intentó reactivar una EXPIRED (rama 9). Si está definido,
    // el error de solapamiento salió de esa reactivación; se guarda para que el
    // respaldo no vuelva a consultar a Mercado Pago bajo el bloqueo.
    let montoDeLaReactivacion: number | undefined;

    try {
      await conBloqueoDeCancha(reservaPrevia.courtId, (transaccion) =>
        this.clasificarPago(
          transaccion,
          contexto,
          idReserva,
          idPago,
          montoPagado,
          (monto) => {
            montoDeLaReactivacion = monto;
          },
        ),
      );
    } catch (error) {
      if (!(error instanceof ConflictError) || montoDeLaReactivacion === undefined) {
        throw error;
      }
      const monto = montoDeLaReactivacion;

      // La restricción de la base detectó un solapamiento que el conteo no vio:
      // la transacción se revirtió y el pago queda registrado como turno ocupado.
      await conBloqueoDeCancha(reservaPrevia.courtId, async (transaccion) => {
        const yaRegistrado = await transaccion.bookingPayment.findUnique({
          where: { mpPaymentId: idPago },
        });

        if (yaRegistrado) {
          return;
        }

        await this.registrarNoValido(
          transaccion,
          idReserva,
          idPago,
          monto,
          RefundReason.SLOT_TAKEN,
        );
      });
    }
  }

  private async clasificarPago(
    transaccion: Prisma.TransactionClient,
    contexto: ContextoDeWebhook,
    idReserva: string,
    idPago: string,
    montoPagado: number | undefined,
    marcarReactivacion: (monto: number) => void,
  ) {
    const yaRegistrado = await transaccion.bookingPayment.findUnique({
      where: { mpPaymentId: idPago },
    });

    if (yaRegistrado) {
      return;
    }

    const reserva = await transaccion.booking.findFirst({
      where: { id: idReserva, negocioId: contexto.idNegocio, ...filtroReservaReal() },
    });

    if (!reserva) {
      this.advertirRevisionManual(
        idReserva,
        idPago,
        "la reserva no existe en el sistema",
      );
      return;
    }

    const monto = montoPagado ?? (await this.releerMonto(contexto.cliente, idPago));

    if (monto === undefined) {
      this.advertirRevisionManual(
        idReserva,
        idPago,
        "Mercado Pago no informó el monto del pago",
      );
      return;
    }

    const montoEsperado = reserva.depositAmount ?? reserva.totalPrice;

    if (!new Prisma.Decimal(monto).equals(montoEsperado)) {
      await this.registrarNoValido(
        transaccion,
        idReserva,
        idPago,
        monto,
        RefundReason.AMOUNT_MISMATCH,
      );
      return;
    }

    const pagoValido = await transaccion.bookingPayment.findFirst({
      where: { bookingId: idReserva, isValid: true, refundedAt: null },
    });

    // Con el cobro en el lugar registrado, el pago es de más y se devuelve (D12).
    if (pagoValido || reserva.medioCobroLugar !== null) {
      await this.registrarNoValido(
        transaccion,
        idReserva,
        idPago,
        monto,
        RefundReason.DUPLICATE_PAYMENT,
      );
      return;
    }

    const registrarComoValido = () =>
      transaccion.bookingPayment.create({
        data: {
          bookingId: idReserva,
          mpPaymentId: idPago,
          amount: monto,
          isValid: true,
        },
      });

    switch (reserva.status) {
      case BookingStatus.PENDING:
        await registrarComoValido();
        await transaccion.booking.updateMany({
          where: { id: idReserva, status: reserva.status },
          data: {
            status: BookingStatus.CONFIRMED,
            paymentMethod: PaymentMethod.MERCADOPAGO,
          },
        });
        break;
      case BookingStatus.CONFIRMED:
        await registrarComoValido();
        await transaccion.booking.updateMany({
          where: { id: idReserva, status: reserva.status },
          data: { paymentMethod: PaymentMethod.MERCADOPAGO },
        });
        break;
      case BookingStatus.CANCELLED:
        await this.registrarNoValido(
          transaccion,
          idReserva,
          idPago,
          monto,
          RefundReason.PAID_AFTER_CANCEL,
        );
        break;
      case BookingStatus.COMPLETED:
        // El pago cubre la reserva ya completada; el estado nunca cambia.
        await registrarComoValido();
        break;
      case BookingStatus.EXPIRED:
        await this.reactivarSiElTurnoEstaLibre(
          transaccion,
          reserva,
          idPago,
          monto,
          registrarComoValido,
          marcarReactivacion,
        );
        break;
      case BookingStatus.BLOCKED:
        // Un bloqueo de turno no es una reserva: no admite pagos (RES-045).
        this.advertirRevisionManual(
          idReserva,
          idPago,
          "el id corresponde a un bloqueo de turno",
        );
        break;
      default: {
        // Un estado nuevo sin rama no debe perder el pago en silencio.
        const estadoSinRama: never = reserva.status;
        this.advertirRevisionManual(
          idReserva,
          idPago,
          `la reserva está en un estado sin clasificación (${String(estadoSinRama)})`,
        );
      }
    }
  }

  private registrarNoValido(
    transaccion: Prisma.TransactionClient,
    idReserva: string,
    idPago: string,
    monto: number | undefined,
    motivo: RefundReason,
  ) {
    if (monto === undefined) {
      this.advertirRevisionManual(
        idReserva,
        idPago,
        "Mercado Pago no informó el monto del pago",
      );
      return Promise.resolve();
    }

    return transaccion.bookingPayment.create({
      data: {
        bookingId: idReserva,
        mpPaymentId: idPago,
        amount: monto,
        isValid: false,
        refundReason: motivo,
      },
    });
  }

  private async reactivarSiElTurnoEstaLibre(
    transaccion: Prisma.TransactionClient,
    reserva: Booking,
    idPago: string,
    monto: number,
    registrarComoValido: () => Promise<unknown>,
    marcarReactivacion: (monto: number) => void,
  ) {
    const ahora = new Date();
    await liberarReservasVencidas(transaccion, reserva.courtId, ahora);

    const solapadas = await transaccion.booking.count({
      where: {
        courtId: reserva.courtId,
        id: { not: reserva.id },
        startTime: { lt: reserva.endTime },
        endTime: { gt: reserva.startTime },
        ...filtroOcupaTurno(ahora),
      },
    });

    if (solapadas > 0) {
      await this.registrarNoValido(
        transaccion,
        reserva.id,
        idPago,
        monto,
        RefundReason.SLOT_TAKEN,
      );
      return;
    }

    marcarReactivacion(monto);
    await registrarComoValido();
    await transaccion.booking.updateMany({
      where: { id: reserva.id, status: reserva.status },
      data: {
        status: BookingStatus.CONFIRMED,
        paymentMethod: PaymentMethod.MERCADOPAGO,
      },
    });
  }

  private async releerMonto(
    cliente: ClienteMercadoPago,
    idPago: string,
  ): Promise<number | undefined> {
    try {
      const pagoActual = await obtenerPago(cliente, idPago);
      return pagoActual.transaction_amount;
    } catch (error) {
      // Un error del SDK puede traer encabezados con el token del negocio: nunca llega al errorHandler.
      // Sigue siendo un código no 2xx para que Mercado Pago reintente.
      console.error(
        `[PAGO] Falló la relectura del monto del pago ${idPago}: ${describirError(error)}.`,
      );
      throw new AppError("No se pudo consultar el pago en Mercado Pago.", 502);
    }
  }

  private advertirRevisionManual(
    idReserva: string,
    idPago: string,
    motivo: string,
  ) {
    console.warn(
      `[PAGO] El pago ${idPago} de la reserva ${idReserva} requiere revisión manual: ${motivo}.`,
    );
  }
}
