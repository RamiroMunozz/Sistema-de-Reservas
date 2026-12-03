import { AppError } from "../../core/errors/AppError.js";

/** La regla depende de la vía de creación, no del rol: "PUBLICA" es jugador e invitado. */
export type ReglaAnticipacion = "PUBLICA" | "DUENO";

export const MINUTOS_ANTICIPACION = 60;
export const MENSAJE_TURNO_PASADO = "No se puede reservar un turno pasado.";
export const MENSAJE_ANTICIPACION =
  "Los turnos se pueden reservar hasta 1 hora antes de su inicio.";

const MS_POR_MINUTO = 60 * 1000;

/**
 * Lanza AppError (400) si el turno no se puede reservar por la vía indicada.
 * `inicio` y `ahoraNegocio` son horas de reloj del negocio con rótulo UTC (RES-019).
 */
export const validarAnticipacion = (
  inicio: Date,
  regla: ReglaAnticipacion,
  ahoraNegocio: Date,
): void => {
  const faltanMs = inicio.getTime() - ahoraNegocio.getTime();

  if (faltanMs <= 0) {
    throw new AppError(MENSAJE_TURNO_PASADO);
  }

  if (regla === "PUBLICA" && faltanMs < MINUTOS_ANTICIPACION * MS_POR_MINUTO) {
    throw new AppError(MENSAJE_ANTICIPACION);
  }
};
