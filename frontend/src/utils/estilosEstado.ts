/**
 * Estilos de estado del sistema de temas (ADM-013 y ADM-060). Módulo puro: sin React.
 * Las clases van completas y literales: Tailwind solo detecta lo que ve escrito.
 */
export type TonoEstado =
  | "exito"
  | "aviso"
  | "error"
  | "info"
  | "bloqueo"
  | "devuelto"
  | "neutro";

// Hasta T6 (paleta actual): borde, fondo translúcido y texto del tono.
const AVISO: Record<TonoEstado, string> = {
  exito: "border border-exito/30 bg-exito/10 text-exito",
  aviso: "border border-aviso/30 bg-aviso/10 text-aviso",
  error: "border border-error/30 bg-error/10 text-error",
  info: "border border-info/30 bg-info/10 text-info",
  bloqueo: "border border-bloqueo/30 bg-bloqueo/10 text-bloqueo",
  devuelto: "border border-devuelto/30 bg-devuelto/10 text-devuelto",
  neutro: "border border-neutro/30 bg-neutro/10 text-neutro",
};

/** Caja de aviso (errores y confirmaciones). La tipografía y el relleno los pone quien la usa. */
export const clasesAviso = (tono: TonoEstado): string => AVISO[tono];
