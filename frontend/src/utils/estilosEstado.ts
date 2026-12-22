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
  COMPLETED: "neutro",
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

// Hasta T6 (paleta actual): borde, fondo translúcido y texto del tono.
const INSIGNIA: Record<TonoEstado, string> = {
  exito: "border border-exito/30 bg-exito/20 text-exito",
  aviso: "border border-aviso/30 bg-aviso/20 text-aviso",
  error: "border border-error/30 bg-error/20 text-error",
  info: "border border-info/30 bg-info/20 text-info",
  bloqueo: "border border-bloqueo/30 bg-bloqueo/20 text-bloqueo",
  devuelto: "border border-devuelto/30 bg-devuelto/20 text-devuelto",
  neutro: "border border-neutro/30 bg-neutro/20 text-neutro",
};

const ICONO: Record<TonoEstado, string> = {
  exito: "border border-exito/30 bg-exito/20 text-exito",
  aviso: "border border-aviso/30 bg-aviso/20 text-aviso",
  error: "border border-error/30 bg-error/20 text-error",
  info: "border border-info/30 bg-info/20 text-info",
  bloqueo: "border border-bloqueo/30 bg-bloqueo/20 text-bloqueo",
  devuelto: "border border-devuelto/30 bg-devuelto/20 text-devuelto",
  neutro: "border border-neutro/30 bg-neutro/20 text-neutro",
};

const AVISO: Record<TonoEstado, string> = {
  exito: "border border-exito/30 bg-exito/10 text-exito",
  aviso: "border border-aviso/30 bg-aviso/10 text-aviso",
  error: "border border-error/30 bg-error/10 text-error",
  info: "border border-info/30 bg-info/10 text-info",
  bloqueo: "border border-bloqueo/30 bg-bloqueo/10 text-bloqueo",
  devuelto: "border border-devuelto/30 bg-devuelto/10 text-devuelto",
  neutro: "border border-neutro/30 bg-neutro/10 text-neutro",
};

/** Recuadro del icono de una tarjeta de estadística (ADM-060). */
export const clasesIcono = (tono: TonoEstado): string => ICONO[tono];

/** Color de una insignia de estado; la tipografía y el relleno los pone quien la usa. */
export const clasesInsignia = (tono: TonoEstado): string => INSIGNIA[tono];

/** Caja de aviso (errores y confirmaciones). La tipografía y el relleno los pone quien la usa. */
export const clasesAviso = (tono: TonoEstado): string => AVISO[tono];
