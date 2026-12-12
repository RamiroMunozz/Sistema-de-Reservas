import { BookingStatus, MedioCobro, PoliticaCobro, Prisma } from "@prisma/client";
import type { PagoDeReserva } from "../bookings/estadoSena.js";
import { montoCobrado } from "../bookings/politicaCobro.js";

/** Campos de una reserva que necesita la recaudación (ADM-006). */
export interface ReservaParaRecaudacion {
  status: BookingStatus;
  totalPrice: Prisma.Decimal;
  depositAmount: Prisma.Decimal | null;
  /** Fotografía de la política; nula solo en las reservas anteriores a `politica-cobro`. */
  politicaCobro: PoliticaCobro | null;
  medioCobroLugar: MedioCobro | null;
}

const CERO = new Prisma.Decimal(0);

const ESTADOS_QUE_SUMAN: readonly BookingStatus[] = [
  BookingStatus.CONFIRMED,
  BookingStatus.COMPLETED,
];

/**
 * Una reserva anterior a `politica-cobro`: sin fotografía de la política y sin cobro en el lugar
 * registrado (ADM-029). Es la frontera entre el libro por eventos y el criterio anterior (D2).
 */
export const esReservaAnterior = (
  reserva: Pick<ReservaParaRecaudacion, "politicaCobro" | "medioCobroLugar">,
): boolean => reserva.politicaCobro === null && reserva.medioCobroLugar === null;

/**
 * Criterio anterior (decisión 16): solo las CONFIRMED; sin seña, el precio total, y con seña, los
 * pagos válidos sin reembolso.
 */
export const recaudacionAnterior = (
  reserva: ReservaParaRecaudacion,
  pagos: PagoDeReserva[],
): Prisma.Decimal => {
  if (reserva.status !== BookingStatus.CONFIRMED) {
    return CERO;
  }

  if (reserva.depositAmount === null) {
    return reserva.totalPrice;
  }

  return pagos
    .filter((pago) => pago.isValid && pago.refundedAt === null)
    .reduce<Prisma.Decimal>((suma, pago) => suma.plus(pago.amount), CERO);
};

/**
 * Lo que aporta una reserva a la recaudación (ADM-006, D14). Las reservas con fotografía (incluida
 * la carga manual) o con cobro en el lugar registrado suman lo efectivamente cobrado si están
 * CONFIRMED o COMPLETED; las anteriores sin cobro conservan el criterio anterior.
 */
export const recaudacionDeReserva = (
  reserva: ReservaParaRecaudacion,
  pagos: PagoDeReserva[],
): Prisma.Decimal => {
  if (esReservaAnterior(reserva)) {
    return recaudacionAnterior(reserva, pagos);
  }

  return ESTADOS_QUE_SUMAN.includes(reserva.status) ? montoCobrado(reserva, pagos) : CERO;
};
