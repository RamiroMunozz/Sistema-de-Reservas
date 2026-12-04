import type { Booking, Prisma } from "@prisma/client";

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
 * hash del token de acceso, la preferencia de Mercado Pago ni la marca interna
 * de la cancelación (RES-001, RES-010, RES-011, RES-025).
 */
export type VistaReservaJugador = Pick<
  Booking,
  | "id"
  | "userId"
  | "courtId"
  | "startTime"
  | "endTime"
  | "totalPrice"
  | "status"
  | "paymentMethod"
  | "createdAt"
  | "updatedAt"
> & {
  court: ReservaParaVistaJugador["court"];
  negocio: ReservaParaVistaJugador["negocio"];
};

export const armarVistaJugador = (reserva: ReservaParaVistaJugador): VistaReservaJugador => ({
  id: reserva.id,
  userId: reserva.userId,
  courtId: reserva.courtId,
  startTime: reserva.startTime,
  endTime: reserva.endTime,
  totalPrice: reserva.totalPrice,
  status: reserva.status,
  paymentMethod: reserva.paymentMethod,
  createdAt: reserva.createdAt,
  updatedAt: reserva.updatedAt,
  court: { name: reserva.court.name, sport: reserva.court.sport },
  negocio: { nombre: reserva.negocio.nombre, slug: reserva.negocio.slug },
});
