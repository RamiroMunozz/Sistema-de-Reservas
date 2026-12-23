import type {
  BookingStatus,
  CobroReservaAdmin,
  EstadoAgenda,
} from "../types/index.js";
import { muestraCobro } from "./cobroPanel";

/**
 * Filtros por estado y por pago del historial del panel (ADM-064). Se calculan en el navegador
 * sobre la lista que ya entrega el servidor; no hacen pedidos.
 */

/** El valor de cada opción es el estado del servidor; "Confirmadas" no incluye las jugadas. */
export type FiltroEstadoPanel = "TODAS" | BookingStatus;

/** Situación de pago de una reserva: da su etiqueta en la tarjeta y su opción de filtro. */
export type EtiquetaDePago = "PAGADAS" | "CON_SALDO" | "DEVOLUCION_PENDIENTE";

export type FiltroPago = "TODOS" | EtiquetaDePago;

export interface OpcionDeFiltro<T extends string> {
  valor: T;
  rotulo: string;
  /** Estado que la opción nombra, si da color a su botón. */
  estado?: BookingStatus;
  /** Situación de pago que la opción nombra, si da color a su botón. */
  pago?: EtiquetaDePago;
}

export const OPCIONES_ESTADO: ReadonlyArray<OpcionDeFiltro<FiltroEstadoPanel>> = [
  { valor: "TODAS", rotulo: "Todas" },
  { valor: "PENDING", rotulo: "Pendientes", estado: "PENDING" },
  { valor: "CONFIRMED", rotulo: "Confirmadas", estado: "CONFIRMED" },
  { valor: "COMPLETED", rotulo: "Jugadas", estado: "COMPLETED" },
  { valor: "CANCELLED", rotulo: "Canceladas", estado: "CANCELLED" },
  { valor: "EXPIRED", rotulo: "Vencidas", estado: "EXPIRED" },
];

export const OPCIONES_PAGO: ReadonlyArray<OpcionDeFiltro<FiltroPago>> = [
  { valor: "TODOS", rotulo: "Todos" },
  { valor: "PAGADAS", rotulo: "Pagadas", pago: "PAGADAS" },
  { valor: "CON_SALDO", rotulo: "Con saldo", pago: "CON_SALDO" },
  {
    valor: "DEVOLUCION_PENDIENTE",
    rotulo: "Devolución pendiente",
    pago: "DEVOLUCION_PENDIENTE",
  },
];

/** Rótulo de la etiqueta de la tarjeta: en singular, a diferencia de la opción del filtro. */
export const ROTULOS_ETIQUETA_DE_PAGO: Record<EtiquetaDePago, string> = {
  PAGADAS: "Pagada",
  CON_SALDO: "Con saldo",
  DEVOLUCION_PENDIENTE: "Devolución pendiente",
};

export const MENSAJE_SIN_COINCIDENCIAS =
  "No hay reservas que coincidan con los filtros.";

interface ReservaFiltrable {
  status: EstadoAgenda;
  saldoPendiente: CobroReservaAdmin["saldoPendiente"];
  refundDue?: "REQUIRED" | "AT_DISCRETION" | null;
}

/**
 * Etiquetas de pago de una reserva; el filtro por pago usa esta misma regla, así que una tarjeta
 * aparece en un filtro si y solo si muestra su etiqueta. "Pagada" y "Con saldo" solo consideran las
 * reservas que muestran el cobro, porque `saldoPendiente` no mira el estado; así no contradicen al
 * chip de cobro.
 */
export const etiquetasDePago = (reserva: ReservaFiltrable): EtiquetaDePago[] => {
  const etiquetas: EtiquetaDePago[] = [];
  if (muestraCobro(reserva.status)) {
    etiquetas.push(reserva.saldoPendiente <= 0 ? "PAGADAS" : "CON_SALDO");
  }
  if (reserva.refundDue != null) etiquetas.push("DEVOLUCION_PENDIENTE");
  return etiquetas;
};

/** Estado y pago se combinan con un Y lógico. */
export const filtrarPorEstadoYPago = <T extends ReservaFiltrable>(
  reservas: T[],
  estado: FiltroEstadoPanel,
  pago: FiltroPago,
): T[] =>
  reservas.filter(
    (reserva) =>
      (estado === "TODAS" || reserva.status === estado) &&
      (pago === "TODOS" || etiquetasDePago(reserva).includes(pago)),
  );
