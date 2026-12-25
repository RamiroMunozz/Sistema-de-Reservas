import type { BookingPayment, MedioCobro, Prisma, RefundReason } from "@prisma/client";
import {
  derivarEstadoSena,
  derivarReembolsoPendiente,
  estadoEfectivo,
} from "./estadoSena.js";
import type { EstadoSena, ReembolsoPendiente } from "./estadoSena.js";
import { cobradoOnline, derivarMedioFinal, saldoPendiente } from "./politicaCobro.js";
import { esRolDelPersonal } from "../../core/config/security.js";

/**
 * Datos que lee la vista de administrador: la cancha completa, el titular y los
 * pagos registrados (decisión 11). El teléfono permite contactar al jugador con
 * cuenta (ADM-016); el rol, el negocio y la marca de eliminada del titular solo
 * deciden qué se informa (RES-049) y no salen en la respuesta.
 */
export const incluirParaVistaAdmin = {
  court: true,
  user: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phone: true,
      role: true,
      negocioId: true,
      eliminadoEn: true,
    },
  },
  payments: { orderBy: { createdAt: "asc" } },
} satisfies Prisma.BookingInclude;

export type ReservaParaVistaAdmin = Prisma.BookingGetPayload<{
  include: typeof incluirParaVistaAdmin;
}>;

/** Pago tal como lo ve el administrador (PAG-026); no incluye el id de la reserva. */
export interface VistaPagoAdmin {
  id: string;
  mpPaymentId: string;
  amount: number;
  isValid: boolean;
  refundReason: RefundReason | null;
  refundedAt: string | null;
  createdAt: string;
}

/** Titular de una reserva tal como lo ve el personal del negocio. */
export interface TitularDeReserva {
  id: string;
  firstName: string;
  lastName: string;
  /** `null` si la cuenta fue eliminada: su correo interno no se envía. */
  email: string | null;
  phone: string | null;
}

export type VistaReservaAdmin = Omit<
  ReservaParaVistaAdmin,
  | "status"
  | "totalPrice"
  | "depositAmount"
  | "accessTokenHash"
  | "mpPreferenceId"
  | "depositPaidAtCancel"
  | "negocioId"
  | "politicaCobro"
  | "medioCobroLugar"
  | "cobradoEnLugarEn"
  | "payments"
  | "user"
> & {
  user: TitularDeReserva | null;
  status: ReservaParaVistaAdmin["status"];
  totalPrice: number;
  depositAmount: number | null;
  depositStatus: EstadoSena | null;
  refundDue: ReembolsoPendiente | null;
  payments: VistaPagoAdmin[];
  /** Datos del cobro (PAG-032): solo los ve el dueño. */
  cobradoOnline: number;
  saldoPendiente: number;
  medioCobroLugar: MedioCobro | null;
  /** Instante real del cobro en el lugar. */
  cobradoEnLugarEn: string | null;
  medioFinal: MedioCobro | null;
  /** Solo un bloqueo de turno los trae con valor (CHECK `bookings_bloqueo_coherente`); el resto, `null`. */
  nota: string | null;
  serieId: string | null;
};

const armarVistaPago = (pago: BookingPayment): VistaPagoAdmin => ({
  id: pago.id,
  mpPaymentId: pago.mpPaymentId,
  amount: Number(pago.amount),
  isValid: pago.isValid,
  refundReason: pago.refundReason,
  refundedAt: pago.refundedAt ? pago.refundedAt.toISOString() : null,
  createdAt: pago.createdAt.toISOString(),
});

/** El teléfono de quien carga el turno no es un contacto del cliente (RES-049). */
const armarTitular = ({ user, negocioId }: ReservaParaVistaAdmin): TitularDeReserva | null => {
  if (!user) return null;
  const esDelPersonal = esRolDelPersonal(user.role) && user.negocioId === negocioId;

  return {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.eliminadoEn ? null : user.email,
    phone: esDelPersonal ? null : user.phone,
  };
};

/**
 * Arma la vista de administrador con un mapeo explícito de campos (lista
 * blanca): nunca expone el hash del token de acceso, la preferencia de Mercado
 * Pago ni la marca interna de la cancelación. El estado es el efectivo: una
 * PENDING vencida que el barrido no pasó a EXPIRED se informa como EXPIRED (ADM-008).
 * Los datos del cobro se derivan sin usar `paymentMethod` (PAG-032).
 */
export const armarVistaAdmin = (
  reserva: ReservaParaVistaAdmin,
  ahora: Date,
): VistaReservaAdmin => ({
  id: reserva.id,
  userId: reserva.userId,
  courtId: reserva.courtId,
  startTime: reserva.startTime,
  endTime: reserva.endTime,
  totalPrice: Number(reserva.totalPrice),
  status: estadoEfectivo(reserva, ahora),
  paymentMethod: reserva.paymentMethod,
  guestFirstName: reserva.guestFirstName,
  guestLastName: reserva.guestLastName,
  guestPhone: reserva.guestPhone,
  guestEmail: reserva.guestEmail,
  expiresAt: reserva.expiresAt,
  depositAmount:
    reserva.depositAmount === null ? null : Number(reserva.depositAmount),
  createdAt: reserva.createdAt,
  updatedAt: reserva.updatedAt,
  court: reserva.court,
  user: armarTitular(reserva),
  depositStatus: derivarEstadoSena(reserva, reserva.payments),
  refundDue: derivarReembolsoPendiente(reserva.payments),
  payments: reserva.payments.map(armarVistaPago),
  cobradoOnline: cobradoOnline(reserva.payments).toNumber(),
  saldoPendiente: saldoPendiente(reserva, reserva.payments).toNumber(),
  medioCobroLugar: reserva.medioCobroLugar,
  cobradoEnLugarEn: reserva.cobradoEnLugarEn
    ? reserva.cobradoEnLugarEn.toISOString()
    : null,
  medioFinal: derivarMedioFinal(reserva, reserva.payments),
  nota: reserva.nota,
  serieId: reserva.serieId,
});
