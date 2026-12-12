export const ZONA_HORARIA_NEGOCIO = "America/Argentina/Buenos_Aires";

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

const desfaseDeLaZona = (instante: Date): number =>
  horaDelNegocio(instante).getTime() - instante.getTime();

/**
 * Inversa de horaDelNegocio: recibe una hora de reloj del negocio con rótulo UTC
 * y devuelve el instante real. Se usa para filtrar instantes reales (createdAt)
 * por fechas del negocio.
 */
export const instanteDesdeHoraDelNegocio = (reloj: Date): Date => {
  // Dos pasadas: la segunda cubre el día de un cambio de horario, si volviera a existir.
  const candidato = new Date(reloj.getTime() - desfaseDeLaZona(reloj));

  return new Date(reloj.getTime() - desfaseDeLaZona(candidato));
};

/**
 * Día del calendario del negocio (`YYYY-MM-DD`) en el que cae un instante real. Es la fecha a la
 * que se imputan los movimientos de la recaudación (ADM-030); igual a la del frontend.
 */
export const fechaDelNegocio = (instante: Date): string =>
  horaDelNegocio(instante).toISOString().slice(0, 10);
