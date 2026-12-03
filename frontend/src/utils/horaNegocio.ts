// Copia de backend/src/core/tiempo/horaNegocio.ts (no hay paquete compartido).
// El backend es la autoridad: la regla de anticipación se valida allí.
export const ZONA_HORARIA_NEGOCIO = "America/Argentina/Buenos_Aires";

/** Anticipación mínima para que un jugador o un invitado reserve un turno. */
export const MINUTOS_ANTICIPACION = 60;

export type EstadoTemporalTurno = "PASADO" | "CERRADO" | "ABIERTO";

// hourCycle "h23": algunos motores devuelven la medianoche como hora 24.
const formateador = new Intl.DateTimeFormat("en-US", {
  timeZone: ZONA_HORARIA_NEGOCIO,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/**
 * Recibe un instante real y devuelve la hora de reloj del negocio con rótulo UTC:
 * sus campos getUTC* son la fecha y la hora de Buenos Aires en ese instante.
 * Es el mismo formato en que se guardan startTime y endTime.
 */
export const horaDelNegocio = (instante: Date): Date => {
  const partes = formateador.formatToParts(instante);
  const valor = (tipo: Intl.DateTimeFormatPartTypes): number =>
    Number(partes.find((parte) => parte.type === tipo)?.value);

  return new Date(
    Date.UTC(
      valor("year"),
      valor("month") - 1,
      valor("day"),
      valor("hour"),
      valor("minute"),
      valor("second"),
      // Intl no devuelve los milisegundos: se conservan los del instante.
      instante.getUTCMilliseconds(),
    ),
  );
};

/** Día del calendario del negocio (`YYYY-MM-DD`) en el instante real recibido. */
export const fechaDelNegocio = (instante: Date): string =>
  horaDelNegocio(instante).toISOString().split("T")[0];

/**
 * Estado de un turno según su inicio y el ahora del negocio, ambos en hora de
 * reloj del negocio con rótulo UTC: PASADO si ya empezó, CERRADO si faltan menos
 * de MINUTOS_ANTICIPACION y ABIERTO en el resto.
 */
export const estadoTemporalDelTurno = (
  inicio: Date,
  ahoraNegocio: Date,
): EstadoTemporalTurno => {
  const faltan = inicio.getTime() - ahoraNegocio.getTime();

  if (faltan <= 0) return "PASADO";
  if (faltan < MINUTOS_ANTICIPACION * 60 * 1000) return "CERRADO";
  return "ABIERTO";
};
