import { BookingStatus, MedioCobro, PoliticaCobro, Prisma } from "@prisma/client";
import { pagoValidoVigente } from "./estadoSena.js";
import type { PagoDeReserva } from "./estadoSena.js";

const DECIMALES_DE_LA_SENA = 2;
const MS_POR_MINUTO = 60 * 1000;

export const MINUTOS_PARA_PAGAR = 15;

export type TipoDeTope = "PENDIENTES" | "FUTURAS";

export interface CondicionesDeCobro {
  /** Estado con el que nace la reserva pública. */
  estadoInicial: typeof BookingStatus.PENDING | typeof BookingStatus.CONFIRMED;
  /** Monto a cobrar en línea (se guarda en depositAmount); nulo con pago en el lugar. */
  montoOnline: Prisma.Decimal | null;
  /** Instante real de vencimiento (expiresAt); nulo con pago en el lugar. */
  venceEn: Date | null;
  /** Si hace falta una conexión vigente de Mercado Pago antes de escribir. */
  requiereMercadoPago: boolean;
  /** Tope que se aplica al titular. */
  tope: TipoDeTope;
}

/**
 * Seña de una reserva (PAG-022): el precio total por el porcentaje del
 * complejo, redondeado a 2 decimales con la mitad hacia arriba.
 */
export const calcularSena = (
  precioTotal: Prisma.Decimal,
  porcentaje: number,
): Prisma.Decimal =>
  precioTotal
    .mul(porcentaje)
    .div(100)
    .toDecimalPlaces(DECIMALES_DE_LA_SENA, Prisma.Decimal.ROUND_HALF_UP);

const pagoEnLinea = (montoOnline: Prisma.Decimal, ahora: Date): CondicionesDeCobro => ({
  estadoInicial: BookingStatus.PENDING,
  montoOnline,
  venceEn: new Date(ahora.getTime() + MINUTOS_PARA_PAGAR * MS_POR_MINUTO),
  requiereMercadoPago: true,
  tope: "PENDIENTES",
});

/**
 * Cómo nace una reserva pública según la política del negocio (RES-037), igual
 * para el jugador y para el invitado. `ahora` es un instante real.
 */
export const condicionesDeCobro = (
  politica: PoliticaCobro,
  porcentaje: number,
  precio: Prisma.Decimal,
  ahora: Date,
): CondicionesDeCobro => {
  switch (politica) {
    case PoliticaCobro.TOTAL_ONLINE:
      return pagoEnLinea(precio, ahora);
    case PoliticaCobro.SENA:
      return pagoEnLinea(calcularSena(precio, porcentaje), ahora);
    case PoliticaCobro.EN_EL_LUGAR:
      return {
        estadoInicial: BookingStatus.CONFIRMED,
        montoOnline: null,
        venceEn: null,
        requiereMercadoPago: false,
        tope: "FUTURAS",
      };
    default: {
      // Una política nueva sin rama no debe cobrar con la regla de otra.
      const politicaSinRegla: never = politica;
      throw new Error(`Política de cobro sin regla: ${String(politicaSinRegla)}`);
    }
  }
};

interface ReservaConCobro {
  totalPrice: Prisma.Decimal;
  medioCobroLugar: MedioCobro | null;
}

/** Lo cobrado en línea que cuenta: el pago válido sin reembolso, o 0. */
export const cobradoOnline = (pagos: PagoDeReserva[]): Prisma.Decimal =>
  new Prisma.Decimal(pagoValidoVigente(pagos)?.amount ?? 0);

/** Saldo que falta cobrar (PAG-032): 0 con cobro en el lugar; nunca negativo. */
export const saldoPendiente = (
  reserva: ReservaConCobro,
  pagos: PagoDeReserva[],
): Prisma.Decimal =>
  reserva.medioCobroLugar !== null
    ? new Prisma.Decimal(0)
    : Prisma.Decimal.max(reserva.totalPrice.minus(cobradoOnline(pagos)), 0);

/**
 * Medio con el que se pagó al final (PAG-032): Mercado Pago si lo cobrado en
 * línea cubre el total; si no, el del cobro en el lugar; null es "sin registrar".
 */
export const derivarMedioFinal = (
  reserva: ReservaConCobro,
  pagos: PagoDeReserva[],
): MedioCobro | null =>
  cobradoOnline(pagos).gte(reserva.totalPrice)
    ? MedioCobro.MERCADOPAGO
    : reserva.medioCobroLugar;

/** Monto cobrado: con cobro en el lugar es el total, porque siempre se cobra el saldo exacto. */
export const montoCobrado = (
  reserva: ReservaConCobro,
  pagos: PagoDeReserva[],
): Prisma.Decimal =>
  reserva.medioCobroLugar !== null ? reserva.totalPrice : cobradoOnline(pagos);
