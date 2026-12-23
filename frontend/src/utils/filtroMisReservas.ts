import type { BookingStatus, VistaReservaJugador } from "../types/index.js";

/**
 * Filtro de "Mis reservas" (RES-046 a RES-048). Se calcula en el navegador sobre la lista que ya
 * entrega el servidor; no hace pedidos ni guarda la selección.
 */

export type FiltroEstado =
  | "TODAS"
  | "CONFIRMADAS"
  | "PENDIENTES"
  | "CANCELADAS"
  | "CON_PAGO_EN_LINEA";

export const OPCIONES_FILTRO_ESTADO: ReadonlyArray<{
  valor: FiltroEstado;
  rotulo: string;
  /** Estado que da color al botón: el que la opción nombra, aunque agrupe varios. */
  estado?: BookingStatus;
}> = [
  { valor: "TODAS", rotulo: "Todas" },
  { valor: "CONFIRMADAS", rotulo: "Confirmadas", estado: "CONFIRMED" },
  { valor: "PENDIENTES", rotulo: "Pendientes", estado: "PENDING" },
  { valor: "CANCELADAS", rotulo: "Canceladas", estado: "CANCELLED" },
  { valor: "CON_PAGO_EN_LINEA", rotulo: "Con pago en línea" },
];

type ReservaFiltrable = Pick<
  VistaReservaJugador,
  "status" | "depositAmount" | "paymentMethod" | "startTime"
>;

/** "Confirmadas" incluye las jugadas. */
const estaConfirmada = (estado: BookingStatus): boolean =>
  estado === "CONFIRMED" || estado === "COMPLETED";

/**
 * Única condición de cobro en línea: el webhook fija `MERCADOPAGO` solo al acreditar un pago, así
 * que una confirmación manual sin pago no cuenta. No indica que la reserva esté pagada por completo.
 */
export const tienePagoEnLinea = (reserva: ReservaFiltrable): boolean =>
  estaConfirmada(reserva.status) &&
  reserva.depositAmount !== null &&
  reserva.paymentMethod === "MERCADOPAGO";

/** El estado es el efectivo que informa el servidor: una vencida llega como `EXPIRED`. */
export const cumpleFiltroEstado = (
  reserva: ReservaFiltrable,
  filtro: FiltroEstado,
): boolean => {
  switch (filtro) {
    case "TODAS":
      return true;
    case "CONFIRMADAS":
      return estaConfirmada(reserva.status);
    case "PENDIENTES":
      return reserva.status === "PENDING";
    case "CANCELADAS":
      return reserva.status === "CANCELLED" || reserva.status === "EXPIRED";
    case "CON_PAGO_EN_LINEA":
      return tienePagoEnLinea(reserva);
  }
};

/**
 * Día de la reserva (`YYYY-MM-DD`): `startTime` es la hora de reloj del negocio con rótulo UTC, así
 * que se toma del texto, sin convertir de zona.
 */
export const diaDeLaReserva = (startTime: string): string =>
  startTime.slice(0, 10);

/** Estado y día se combinan con un Y lógico; `dia` nulo no filtra por día. */
export const filtrarMisReservas = <T extends ReservaFiltrable>(
  reservas: T[],
  filtro: FiltroEstado,
  dia: string | null,
): T[] =>
  reservas.filter(
    (reserva) =>
      cumpleFiltroEstado(reserva, filtro) &&
      (dia === null || diaDeLaReserva(reserva.startTime) === dia),
  );

/** De `YYYY-MM-DD` a `DD/MM/AAAA` por partición del texto, sin `Date`. */
export const diaParaMostrar = (dia: string): string => {
  const [anio, mes, diaDelMes] = dia.split("-");
  return `${diaDelMes}/${mes}/${anio}`;
};

/** Mensaje de una combinación sin resultados (RES-048). */
export const mensajeSinResultados = (
  filtro: FiltroEstado,
  dia: string | null,
): string => {
  const rotulo = OPCIONES_FILTRO_ESTADO.find(
    (opcion) => opcion.valor === filtro,
  )?.rotulo;
  const sujeto =
    filtro === "TODAS" ? "No hay reservas" : `No hay reservas «${rotulo}»`;
  return dia === null ? `${sujeto}.` : `${sujeto} para el ${diaParaMostrar(dia)}.`;
};
