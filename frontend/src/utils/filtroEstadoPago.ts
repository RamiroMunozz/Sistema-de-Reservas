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

export type FiltroPago =
  | "TODOS"
  | "PAGADAS"
  | "CON_SALDO"
  | "DEVOLUCION_PENDIENTE";

export interface OpcionDeFiltro<T extends string> {
  valor: T;
  rotulo: string;
  /** Estado que la opción nombra, si da color a su botón. */
  estado?: BookingStatus;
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
  { valor: "PAGADAS", rotulo: "Pagadas" },
  { valor: "CON_SALDO", rotulo: "Con saldo" },
  { valor: "DEVOLUCION_PENDIENTE", rotulo: "Devolución pendiente" },
];

export const MENSAJE_SIN_COINCIDENCIAS =
  "No hay reservas que coincidan con los filtros.";

interface ReservaFiltrable {
  status: EstadoAgenda;
  saldoPendiente: CobroReservaAdmin["saldoPendiente"];
  refundDue?: "REQUIRED" | "AT_DISCRETION" | null;
}

/**
 * "Pagadas" y "Con saldo" solo consideran las reservas que muestran el cobro, porque
 * `saldoPendiente` no mira el estado; así el filtro no contradice al chip de cobro.
 */
const cumplePago = (reserva: ReservaFiltrable, pago: FiltroPago): boolean => {
  switch (pago) {
    case "TODOS":
      return true;
    case "PAGADAS":
      return muestraCobro(reserva.status) && reserva.saldoPendiente <= 0;
    case "CON_SALDO":
      return muestraCobro(reserva.status) && reserva.saldoPendiente > 0;
    case "DEVOLUCION_PENDIENTE":
      return reserva.refundDue != null;
  }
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
      cumplePago(reserva, pago),
  );
