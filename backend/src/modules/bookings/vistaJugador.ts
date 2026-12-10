import type { Booking, Prisma } from "@prisma/client";
import { estadoEfectivo } from "./estadoSena.js";

/**
 * Relaciones que lee la vista del jugador: de la cancha, el nombre y el deporte;
 * del negocio de la reserva, el nombre y el slug.
 */
export const incluirParaVistaJugador = {
  court: { select: { name: true, sport: true } },
  negocio: { select: { nombre: true, slug: true } },
} satisfies Prisma.BookingInclude;

export type ReservaParaVistaJugador = Prisma.BookingGetPayload<{
  include: typeof incluirParaVistaJugador;
}>;

/**
 * Reserva tal como la recibe el jugador al crear, listar y cancelar, con un
 * mapeo explícito de campos (lista blanca): nunca expone el negocio por id, el
 * hash del token de acceso, la preferencia de Mercado Pago, la marca interna
 * de la cancelación, la política fotografiada ni el cobro en el lugar
 * (RES-001, RES-010, RES-011, RES-025, PAG-032).
 */
export type VistaReservaJugador = Pick<
  Booking,
  | "id"
  | "userId"
  | "courtId"
  | "startTime"
  | "endTime"
  | "totalPrice"
  | "expiresAt"
  | "status"
  | "paymentMethod"
  | "createdAt"
  | "updatedAt"
> & {
  /** Monto a pagar en línea; nulo si la reserva no lo tiene. */
  depositAmount: number | null;
  court: ReservaParaVistaJugador["court"];
  negocio: ReservaParaVistaJugador["negocio"];
};

/**
 * El estado es el efectivo: una PENDING vencida que el barrido no pasó a EXPIRED
 * se informa como EXPIRED (RES-001). `ahora` es un instante real.
 */
export const armarVistaJugador = (
  reserva: ReservaParaVistaJugador,
  ahora: Date,
): VistaReservaJugador => ({
  id: reserva.id,
  userId: reserva.userId,
  courtId: reserva.courtId,
  startTime: reserva.startTime,
  endTime: reserva.endTime,
  totalPrice: reserva.totalPrice,
  depositAmount: reserva.depositAmount === null ? null : Number(reserva.depositAmount),
  expiresAt: reserva.expiresAt,
  status: estadoEfectivo(reserva, ahora),
  paymentMethod: reserva.paymentMethod,
  createdAt: reserva.createdAt,
  updatedAt: reserva.updatedAt,
  court: { name: reserva.court.name, sport: reserva.court.sport },
  negocio: { nombre: reserva.negocio.nombre, slug: reserva.negocio.slug },
});
