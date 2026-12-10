import { BookingStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import {
  AppError,
  ConflictError,
  NotFoundError,
} from "../../core/errors/AppError.js";
import {
  crearPreferencia,
  verificarAplicacionConfigurada,
} from "../../core/integraciones/mercadoPago.js";
import {
  bloquearTitular,
  conBloqueoDeCancha,
} from "../bookings/bloqueoCancha.js";
import { validarTurnoReservable } from "../bookings/booking.service.js";
import { cancelarEnTransaccion } from "../bookings/cancelacionReserva.js";
import { estadoEfectivo, pagoValidoVigente } from "../bookings/estadoSena.js";
import {
  invalidarLinkDePago,
  mensajeReservaNoPagable,
  reemplazarPreferenciaVigente,
} from "../bookings/linkDePago.js";
import { calcularSena } from "../bookings/politicaCobro.js";
import { liberarReservasVencidas } from "../bookings/vencimiento.js";
import { ConexionMercadoPagoService } from "../mercadopago/conexionMercadoPago.service.js";
import { describirError } from "../mercadopago/descripcionDeError.js";
import type { CrearReservaInvitadoDTO } from "./public.dto.js";
import { TOKEN_VALIDO, generarToken, hashearToken } from "./tokenAcceso.js";
import { armarVistaPublica } from "./vistaPublica.js";
import type { VistaPublicaReserva } from "./vistaPublica.js";

const MINUTOS_DE_VENCIMIENTO = 15;
const MS_POR_MINUTO = 60 * 1000;

const MENSAJE_NO_ENCONTRADA = "Reserva no encontrada.";

const SELECCION_DE_PAGOS = {
  select: { isValid: true, refundReason: true, refundedAt: true, amount: true },
} as const;

// Relaciones que necesita la vista pública, en la consulta y en la relectura de la cancelación.
const INCLUIR_PARA_VISTA_PUBLICA = {
  court: { select: { name: true, sport: true } },
  negocio: { select: { slug: true } },
  payments: SELECCION_DE_PAGOS,
} satisfies Prisma.BookingInclude;

export interface ReservaInvitadoCreada {
  token: string;
  initPoint: string;
}

export class ReservaInvitadoService {
  constructor(private readonly conexion = new ConexionMercadoPagoService()) {}

  async crear(
    idNegocioSolicitado: string,
    datos: CrearReservaInvitadoDTO,
  ): Promise<ReservaInvitadoCreada> {
    // La cancha debe ser del negocio de la solicitud; ajena o inexistente responde igual.
    const { court, start, end, idNegocio, depositPercent } = await validarTurnoReservable(
      datos.courtId,
      datos.startTime,
      datos.endTime,
      idNegocioSolicitado,
      "PUBLICA",
    );

    // Antes de escribir y de tomar el bloqueo de la cancha (RES-023): sin conexión vigente del negocio
    // responde 503 aunque el turno esté ocupado, y el teléfono no consume el tope de pendientes.
    verificarAplicacionConfigurada();
    await this.conexion.obtenerCliente(idNegocio);

    const depositAmount = calcularSena(court.pricePerSlot, depositPercent);
    const token = generarToken();
    const expiresAt = new Date(Date.now() + MINUTOS_DE_VENCIMIENTO * MS_POR_MINUTO);

    const reserva = await conBloqueoDeCancha(court.id, async (transaccion) => {
      // Primera operación: una PENDING vencida deja de ocupar el turno (RES-026).
      await liberarReservasVencidas(transaccion, court.id);
      await bloquearTitular(
        transaccion,
        idNegocio,
        { tipo: "TELEFONO", telefono: datos.guestPhone },
        "PENDIENTES",
        new Date(),
      );

      return transaccion.booking.create({
        data: {
          courtId: court.id,
          negocioId: idNegocio,
          startTime: start,
          endTime: end,
          totalPrice: court.pricePerSlot,
          status: BookingStatus.PENDING,
          guestFirstName: datos.guestFirstName,
          guestLastName: datos.guestLastName,
          guestPhone: datos.guestPhone,
          guestEmail: datos.guestEmail,
          expiresAt,
          depositAmount,
          accessTokenHash: hashearToken(token),
        },
        select: { id: true },
      });
    });

    const initPoint = await this.generarLinkDePago({
      idReserva: reserva.id,
      idNegocio,
      idCancha: court.id,
      nombreCancha: court.name,
      deporte: court.sport,
      monto: depositAmount.toNumber(),
      emailPagador: datos.guestEmail,
      token,
      venceEn: expiresAt,
    });

    return { token, initPoint };
  }

  /** Consulta pública por token (RES-028). */
  async consultar(token: string): Promise<VistaPublicaReserva> {
    const reserva = await this.buscarPorToken(token);

    return armarVistaPublica(reserva, new Date());
  }

  /** Cancelación por token bajo el bloqueo de la cancha (RES-029, PAG-025). */
  async cancelar(token: string): Promise<VistaPublicaReserva> {
    const { id, courtId } = await this.buscarPorToken(token);

    const { vista, idPreferencia, idNegocio } = await conBloqueoDeCancha(
      courtId,
      async (transaccion) => {
        // Una PENDING vencida pasa a EXPIRED antes de validar el estado.
        await liberarReservasVencidas(transaccion, courtId);

        const reserva = await transaccion.booking.findUnique({
          where: { id },
          include: INCLUIR_PARA_VISTA_PUBLICA,
        });

        if (!reserva) {
          throw new NotFoundError(MENSAJE_NO_ENCONTRADA);
        }

        this.validarCancelable(reserva.status);

        const { depositPaidAtCancel } = await cancelarEnTransaccion(transaccion, id);

        return {
          vista: armarVistaPublica(reserva, new Date(), {
            status: BookingStatus.CANCELLED,
            refundAtOwnerDiscretion: depositPaidAtCancel,
          }),
          idPreferencia: reserva.mpPreferenceId,
          idNegocio: reserva.negocioId,
        };
      },
    );

    // Después del commit: un fallo de Mercado Pago no revierte la cancelación.
    await invalidarLinkDePago(idNegocio, idPreferencia);

    return vista;
  }

  /** Reintento del pago de la seña por token (PAG-021). */
  async reintentarPago(token: string): Promise<{ initPoint: string }> {
    const reserva = await this.buscarPorToken(token);
    const ahora = new Date();
    const estado = estadoEfectivo(reserva, ahora);

    if (estado !== BookingStatus.PENDING || pagoValidoVigente(reserva.payments)) {
      throw new ConflictError(mensajeReservaNoPagable(estado));
    }

    if (reserva.depositAmount === null || reserva.expiresAt === null) {
      throw new NotFoundError(MENSAJE_NO_ENCONTRADA);
    }

    verificarAplicacionConfigurada();

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const { depositAmount, expiresAt } = reserva;
    let preferencia: Awaited<ReturnType<typeof crearPreferencia>>;

    try {
      // Con el negocio de la reserva; sin conexión vigente responde 503 sin tocar la reserva (PAG-021).
      preferencia = await this.conexion.ejecutar(reserva.negocioId, ({ cliente }) =>
        crearPreferencia(cliente, reserva.negocioId, {
          idReserva: reserva.id,
          titulo: `Seña - ${reserva.court.name}`,
          descripcion: `Seña del turno de ${reserva.court.sport}`,
          monto: depositAmount.toNumber(),
          emailPagador: reserva.guestEmail ?? undefined,
          urlRetorno: `${frontendUrl}/reserva/${token}`,
          // Vence junto con la reserva: el reintento no extiende expiresAt.
          venceEn: expiresAt,
        }),
      );
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }

      console.error(
        `[RESERVA_INVITADO] No se pudo generar el link de pago: ${describirError(error)}.`,
      );
      throw new AppError("No se pudo generar el link de pago. Intenta de nuevo.", 502);
    }

    if (!preferencia.id || !preferencia.initPoint) {
      await invalidarLinkDePago(reserva.negocioId, preferencia.id ?? null);
      throw new AppError("No se pudo generar el link de pago. Intenta de nuevo.", 502);
    }

    await reemplazarPreferenciaVigente({
      idReserva: reserva.id,
      idNegocio: reserva.negocioId,
      idAnterior: reserva.mpPreferenceId,
      idNueva: preferencia.id,
      condicion: {
        status: BookingStatus.PENDING,
        expiresAt: { gt: ahora },
        payments: { none: { isValid: true, refundedAt: null } },
      },
    });

    return { initPoint: preferencia.initPoint };
  }

  private validarCancelable(estado: BookingStatus) {
    if (estado === BookingStatus.CANCELLED) {
      throw new ConflictError("La reserva ya se encuentra cancelada.");
    }

    if (estado === BookingStatus.COMPLETED) {
      throw new ConflictError("No se puede cancelar una reserva completada.");
    }

    if (estado === BookingStatus.EXPIRED) {
      throw new ConflictError("La reserva venció y no se puede cancelar.");
    }
  }

  /** Busca por el hash del token; un formato inválido no consulta la base. */
  private async buscarPorToken(token: string) {
    if (!TOKEN_VALIDO.test(token)) {
      throw new NotFoundError(MENSAJE_NO_ENCONTRADA);
    }

    const reserva = await prisma.booking.findUnique({
      where: { accessTokenHash: hashearToken(token) },
      include: INCLUIR_PARA_VISTA_PUBLICA,
    });

    if (!reserva) {
      throw new NotFoundError(MENSAJE_NO_ENCONTRADA);
    }

    return reserva;
  }

  /**
   * Crea la preferencia de seña y la guarda en la reserva. Si algo falla, la
   * reserva pasa a CANCELLED para liberar el turno y no se devuelve el token (RES-032).
   */
  private async generarLinkDePago(datos: {
    idReserva: string;
    idNegocio: string;
    idCancha: string;
    nombreCancha: string;
    deporte: string;
    monto: number;
    emailPagador: string | undefined;
    token: string;
    venceEn: Date;
  }): Promise<string> {
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    let idPreferencia: string | undefined;

    try {
      // Una conexión revocada entre la verificación y este punto responde 503 y cancela la reserva (RES-032).
      const preferencia = await this.conexion.ejecutar(datos.idNegocio, ({ cliente }) =>
        crearPreferencia(cliente, datos.idNegocio, {
          idReserva: datos.idReserva,
          titulo: `Seña - ${datos.nombreCancha}`,
          descripcion: `Seña del turno de ${datos.deporte}`,
          monto: datos.monto,
          emailPagador: datos.emailPagador,
          urlRetorno: `${frontendUrl}/reserva/${datos.token}`,
          venceEn: datos.venceEn,
        }),
      );

      idPreferencia = preferencia.id;

      if (!preferencia.id || !preferencia.initPoint) {
        throw new Error("Mercado Pago no devolvió el id o el link de la preferencia.");
      }

      await prisma.booking.update({
        where: { id: datos.idReserva },
        data: { mpPreferenceId: preferencia.id },
      });

      return preferencia.initPoint;
    } catch (error) {
      await this.cancelarPorFalla(datos.idCancha, datos.idReserva);
      // Si la preferencia llegó a crearse pero no se guardó, el link no debe quedar pagable.
      await invalidarLinkDePago(datos.idNegocio, idPreferencia ?? null);

      if (error instanceof AppError) {
        throw error;
      }

      console.error(
        `[RESERVA_INVITADO] No se pudo generar el link de pago: ${describirError(error)}.`,
      );
      throw new AppError(
        "No se pudo generar el link de pago. Intenta de nuevo.",
        502,
      );
    }
  }

  private async cancelarPorFalla(idCancha: string, idReserva: string) {
    try {
      await conBloqueoDeCancha(idCancha, (transaccion) =>
        transaccion.booking.updateMany({
          where: { id: idReserva, status: BookingStatus.PENDING },
          data: { status: BookingStatus.CANCELLED, depositPaidAtCancel: false },
        }),
      );
    } catch (error) {
      console.error(
        `[RESERVA_INVITADO] No se pudo cancelar la reserva ${idReserva} tras la falla de Mercado Pago.`,
        error,
      );
    }
  }
}
