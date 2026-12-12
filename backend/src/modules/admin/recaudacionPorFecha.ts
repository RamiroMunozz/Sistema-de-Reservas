import { Prisma } from "@prisma/client";
import { fechaDelNegocio } from "../../core/tiempo/horaNegocio.js";
import type { PagoDeReserva } from "../bookings/estadoSena.js";
import { cobradoOnline } from "../bookings/politicaCobro.js";
import { recaudacionAnterior, type ReservaParaRecaudacion } from "./recaudacion.js";

// Recaudación por fecha de ingreso (ADM-026 a ADM-030, D1 y D8): convierte filas en movimientos con
// un instante real y los agrupa por día del calendario del negocio. Sin consultas: las hace el servicio.

export type TipoDeMovimiento = "EN_LINEA" | "EN_LUGAR" | "DEVOLUCION";

export interface Movimiento {
  /** Instante real. */
  instante: Date;
  tipo: TipoDeMovimiento;
  monto: Prisma.Decimal;
}

export interface MontosDelDia {
  enLinea: number;
  enLugar: number;
  /** Positivo: es lo devuelto, que resta del neto. */
  devuelto: number;
  neto: number;
}

export interface RecaudacionDelDia extends MontosDelDia {
  /** `YYYY-MM-DD` del calendario del negocio. */
  fecha: string;
}

export interface RecaudacionPorFecha {
  periodo: { desde: string; hasta: string };
  total: MontosDelDia;
  porDia: RecaudacionDelDia[];
}

/** Pago de una reserva del libro con el instante en que se registró. */
export type PagoDelLibro = PagoDeReserva & { createdAt: Date };

/** Reserva con cobro en el lugar registrado y sus pagos vigentes. */
export interface ReservaCobradaEnLugar {
  totalPrice: Prisma.Decimal;
  cobradoEnLugarEn: Date | null;
  payments: PagoDeReserva[];
}

/** Reserva anterior a `politica-cobro`, con su `createdAt` y sus pagos. */
export type ReservaAnteriorConPagos = ReservaParaRecaudacion & {
  createdAt: Date;
  payments: PagoDeReserva[];
};

const CERO = new Prisma.Decimal(0);

const MS_POR_DIA = 24 * 60 * 60 * 1000;

const aMedianocheUtc = (fecha: string): number => Date.parse(`${fecha}T00:00:00.000Z`);

/**
 * Días del calendario del negocio entre `desde` y `hasta`, ambos incluidos (cadenas `YYYY-MM-DD`).
 * Trabaja con fechas de calendario sobre la cadena, sin instantes: no depende de la zona del servidor.
 */
export const diasDelRango = (desde: string, hasta: string): string[] => {
  const dias: string[] = [];

  for (let ms = aMedianocheUtc(desde); ms <= aMedianocheUtc(hasta); ms += MS_POR_DIA) {
    dias.push(new Date(ms).toISOString().slice(0, 10));
  }

  return dias;
};

/**
 * +monto el día del pago y -monto el día de la devolución. Un pago no válido nunca sumó, así que no
 * produce nada, devuelto o no (D3).
 */
export const movimientosDePago = (pago: PagoDelLibro): Movimiento[] => {
  if (!pago.isValid) {
    return [];
  }

  const monto = new Prisma.Decimal(pago.amount);
  const movimientos: Movimiento[] = [{ instante: pago.createdAt, tipo: "EN_LINEA", monto }];

  if (pago.refundedAt !== null) {
    movimientos.push({ instante: pago.refundedAt, tipo: "DEVOLUCION", monto });
  }

  return movimientos;
};

/**
 * El saldo cubierto en el lugar: `totalPrice` menos lo cobrado en línea vigente, nunca negativo (D4).
 * Una seña devuelta no se descuenta. Sin instante de cobro no hay movimiento.
 */
export const movimientoDeCobroEnLugar = (reserva: ReservaCobradaEnLugar): Movimiento | null => {
  if (reserva.cobradoEnLugarEn === null) {
    return null;
  }

  return {
    instante: reserva.cobradoEnLugarEn,
    tipo: "EN_LUGAR",
    monto: Prisma.Decimal.max(reserva.totalPrice.minus(cobradoOnline(reserva.payments)), CERO),
  };
};

/**
 * Aporte del criterio anterior en el `createdAt` de la reserva (ADM-029), repartido en línea y en el
 * lugar: `enLinea = min(lo cobrado en línea, aporte)` y `enLugar = aporte - enLinea` (D7).
 */
export const movimientosDeReservaAnterior = (reserva: ReservaAnteriorConPagos): Movimiento[] => {
  const aporte = recaudacionAnterior(reserva, reserva.payments);
  const enLinea = Prisma.Decimal.min(cobradoOnline(reserva.payments), aporte);
  const enLugar = aporte.minus(enLinea);

  return [
    { instante: reserva.createdAt, tipo: "EN_LINEA" as const, monto: enLinea },
    { instante: reserva.createdAt, tipo: "EN_LUGAR" as const, monto: enLugar },
  ].filter((movimiento) => movimiento.monto.gt(CERO));
};

interface AcumuladoDelDia {
  enLinea: Prisma.Decimal;
  enLugar: Prisma.Decimal;
  devuelto: Prisma.Decimal;
}

const montosDe = ({ enLinea, enLugar, devuelto }: AcumuladoDelDia): MontosDelDia => ({
  enLinea: enLinea.toNumber(),
  enLugar: enLugar.toNumber(),
  devuelto: devuelto.toNumber(),
  neto: enLinea.plus(enLugar).minus(devuelto).toNumber(),
});

/**
 * Agrupa los movimientos por `fechaDelNegocio(instante)` y devuelve un elemento por cada día del
 * rango, en orden ascendente (D7). Descarta los movimientos fuera del rango y los de monto 0.
 * Suma con `Prisma.Decimal` y convierte a número al final.
 */
export const agruparPorDia = (
  movimientos: Movimiento[],
  desde: string,
  hasta: string,
): RecaudacionPorFecha => {
  const dias = diasDelRango(desde, hasta);
  const acumulados = new Map<string, AcumuladoDelDia>(
    dias.map((dia) => [dia, { enLinea: CERO, enLugar: CERO, devuelto: CERO }]),
  );

  for (const movimiento of movimientos) {
    const acumulado = acumulados.get(fechaDelNegocio(movimiento.instante));

    if (acumulado === undefined || movimiento.monto.isZero()) {
      continue;
    }

    if (movimiento.tipo === "EN_LINEA") {
      acumulado.enLinea = acumulado.enLinea.plus(movimiento.monto);
    } else if (movimiento.tipo === "EN_LUGAR") {
      acumulado.enLugar = acumulado.enLugar.plus(movimiento.monto);
    } else {
      acumulado.devuelto = acumulado.devuelto.plus(movimiento.monto);
    }
  }

  const total: AcumuladoDelDia = { enLinea: CERO, enLugar: CERO, devuelto: CERO };
  // El Map conserva el orden de inserción: los días ascendentes.
  const porDia = [...acumulados].map(([fecha, acumulado]) => {
    total.enLinea = total.enLinea.plus(acumulado.enLinea);
    total.enLugar = total.enLugar.plus(acumulado.enLugar);
    total.devuelto = total.devuelto.plus(acumulado.devuelto);

    return { fecha, ...montosDe(acumulado) };
  });

  return { periodo: { desde, hasta }, total: montosDe(total), porDia };
};
