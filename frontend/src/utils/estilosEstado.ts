/**
 * Estilos de estado del sistema de temas (ADM-013 y ADM-060). Módulo puro: sin React.
 * Las clases van completas y literales: Tailwind solo detecta lo que ve escrito.
 */
import type { EstadoAgenda } from "../types/index.js";
import type { EstadoSenaPanel, TonoResumenCobro } from "./cobroPanel";

export type TonoEstado =
  | "exito"
  | "aviso"
  | "error"
  | "info"
  | "bloqueo"
  | "devuelto"
  | "neutro";

/** ADM-013: tono de cada estado de reserva; el bloqueo solo aparece en la grilla del dueño. */
export const TONO_ESTADO_RESERVA: Record<EstadoAgenda, TonoEstado> = {
  PENDING: "aviso",
  CONFIRMED: "exito",
  CANCELLED: "error",
  COMPLETED: "info",
  EXPIRED: "neutro",
  BLOCKED: "bloqueo",
};

/** ADM-060: tono de la seña del historial del dueño. */
export const TONO_SENA: Record<EstadoSenaPanel, TonoEstado> = {
  PENDING: "aviso",
  PAID: "exito",
  COBRADO_EN_LUGAR: "exito",
  REFUNDED: "devuelto",
};

/** ADM-060: tono del chip de cobro de la tarjeta y del resumen del detalle. */
export const TONO_RESUMEN_COBRO: Record<TonoResumenCobro, TonoEstado> = {
  pendiente: "aviso",
  saldo: "info",
  pagada: "exito",
};

/** La insignia "Invitado" es un atributo de la reserva, no un estado: va en neutro. */
export const TONO_INVITADO: TonoEstado = "neutro";

// Línea fina de 2 px y palabra, sin fondo (ADM-060). Quien la usa no agrega radio ni relleno horizontal:
// con radio, la línea izquierda se dibuja curva.
const INSIGNIA: Record<TonoEstado, string> = {
  exito: "border-l-2 border-exito bg-transparent pl-1.5 text-exito",
  aviso: "border-l-2 border-aviso bg-transparent pl-1.5 text-aviso",
  error: "border-l-2 border-error bg-transparent pl-1.5 text-error",
  info: "border-l-2 border-info bg-transparent pl-1.5 text-info",
  bloqueo: "border-l-2 border-bloqueo bg-transparent pl-1.5 text-bloqueo",
  devuelto: "border-l-2 border-devuelto bg-transparent pl-1.5 text-devuelto",
  neutro: "border-l-2 border-neutro bg-transparent pl-1.5 text-neutro",
};

const ICONO: Record<TonoEstado, string> = {
  exito: "border border-borde bg-transparent text-exito",
  aviso: "border border-borde bg-transparent text-aviso",
  error: "border border-borde bg-transparent text-error",
  info: "border border-borde bg-transparent text-info",
  bloqueo: "border border-borde bg-transparent text-bloqueo",
  devuelto: "border border-borde bg-transparent text-devuelto",
  neutro: "border border-borde bg-transparent text-neutro",
};

const AVISO: Record<TonoEstado, string> = {
  exito: "border border-exito bg-superficie text-exito",
  aviso: "border border-aviso bg-superficie text-aviso",
  error: "border border-error bg-superficie text-error",
  info: "border border-info bg-superficie text-info",
  bloqueo: "border border-bloqueo bg-superficie text-bloqueo",
  devuelto: "border border-devuelto bg-superficie text-devuelto",
  neutro: "border border-neutro bg-superficie text-neutro",
};

/**
 * ADM-063: fondo y borde de la tarjeta de la grilla. Cada tema define colores propios y opacos por
 * estado (`--tema-tarjeta-*` en `index.css`), medidos por `scripts/contraste.mjs`.
 */
const TARJETA: Partial<Record<EstadoAgenda, string>> = {
  PENDING: "border-tarjeta-pendiente-borde bg-tarjeta-pendiente",
  CONFIRMED: "border-tarjeta-confirmada-borde bg-tarjeta-confirmada",
  COMPLETED: "border-tarjeta-jugada-borde bg-tarjeta-jugada",
};

export const clasesTarjetaReserva = (estado: EstadoAgenda): string =>
  TARJETA[estado] ?? "border-borde bg-superficie";

/** Recuadro del icono de una tarjeta de estadística (ADM-060). */
export const clasesIcono = (tono: TonoEstado): string => ICONO[tono];

/** Línea y color de una insignia de estado; la tipografía y el relleno vertical los pone quien la usa. */
export const clasesInsignia = (tono: TonoEstado): string => INSIGNIA[tono];

/** Caja de aviso (errores y confirmaciones). La tipografía y el relleno los pone quien la usa. */
export const clasesAviso = (tono: TonoEstado): string => AVISO[tono];
