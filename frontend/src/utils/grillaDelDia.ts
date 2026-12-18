// Filas y celdas de la grilla del día del panel (ADM-012, D14): las filas son la unión de los inicios de
// turno de las canchas con columna y de las reservas del día; cada celda sale de una precedencia fija.
// Los minutos son de reloj del negocio (getUTC*), contados desde la medianoche del día de la grilla.
import { MINUTOS_POR_DIA, type TurnoDelDia } from "./horarios";

/** Lo que la grilla necesita de una reserva de la agenda. */
export interface ReservaDeLaGrilla {
  courtId?: string;
  court?: { id?: string };
  startTime: string;
  endTime: string;
  status: string;
}

export type CeldaDeLaGrilla<R> =
  | { tipo: "reserva"; reserva: R }
  | { tipo: "bloqueo"; bloqueo: R }
  | { tipo: "enCurso"; reserva: R }
  | { tipo: "libre"; turno: TurnoDelDia }
  | { tipo: "fueraDeHorario" }
  | { tipo: "noDisponible" };

const estaVigente = (reserva: ReservaDeLaGrilla): boolean =>
  reserva.status !== "CANCELLED" && reserva.status !== "EXPIRED";

const idDeCancha = (reserva: ReservaDeLaGrilla): string | undefined =>
  reserva.courtId || reserva.court?.id;

/** Minuto de inicio (0 a 1439) de una reserva, o `null` si la fecha no es válida. */
const minutoDeInicio = (reserva: ReservaDeLaGrilla): number | null => {
  const inicio = new Date(reserva.startTime);
  if (Number.isNaN(inicio.getTime())) return null;
  return inicio.getUTCHours() * 60 + inicio.getUTCMinutes();
};

/** Minutos que dura la reserva; su fin puede caer después de las 24:00 (más de 1440 corridos). */
const duracionEnMinutos = (reserva: ReservaDeLaGrilla): number => {
  const inicio = new Date(reserva.startTime).getTime();
  const fin = new Date(reserva.endTime).getTime();
  return Number.isNaN(fin - inicio) ? 0 : (fin - inicio) / 60_000;
};

/**
 * Minutos de inicio de todas las filas, sin repetir y en orden ascendente (00:00 primero): los turnos de
 * cada columna más las reservas no canceladas del día, aunque no coincidan con ningún turno.
 */
export const filasDeLaGrilla = (
  turnosPorCancha: ReadonlyMap<string, ReadonlyArray<TurnoDelDia>>,
  reservas: ReadonlyArray<ReservaDeLaGrilla>,
): number[] => {
  const filas = new Set<number>();
  turnosPorCancha.forEach((turnos) =>
    turnos.forEach((turno) => filas.add(turno.minutoDeInicio)),
  );
  reservas.filter(estaVigente).forEach((reserva) => {
    const minuto = minutoDeInicio(reserva);
    if (minuto !== null && minuto < MINUTOS_POR_DIA) filas.add(minuto);
  });
  return [...filas].sort((a, b) => a - b);
};

/**
 * Celda de una cancha en una fila, con la precedencia de ADM-012: reserva (que no es bloqueo) que empieza en
 * la fila; bloqueo que empieza en la fila; reserva o bloqueo que la cubre ("En curso"); cancha inactiva;
 * turno que empieza en la fila; si no, fuera de horario.
 */
export const celdaDeLaGrilla = <R extends ReservaDeLaGrilla>(
  fila: number,
  cancha: { id: string; isActive: boolean },
  turnos: ReadonlyArray<TurnoDelDia>,
  reservas: ReadonlyArray<R>,
): CeldaDeLaGrilla<R> => {
  const deLaCancha = reservas.filter(
    (reserva) => estaVigente(reserva) && idDeCancha(reserva) === cancha.id,
  );
  const empiezanEnLaFila = deLaCancha.filter((reserva) => minutoDeInicio(reserva) === fila);
  const reservaQueEmpieza = empiezanEnLaFila.find((reserva) => reserva.status !== "BLOCKED");
  if (reservaQueEmpieza) return { tipo: "reserva", reserva: reservaQueEmpieza };
  const bloqueoQueEmpieza = empiezanEnLaFila.find((reserva) => reserva.status === "BLOCKED");
  if (bloqueoQueEmpieza) return { tipo: "bloqueo", bloqueo: bloqueoQueEmpieza };
  const cubre = deLaCancha.find((reserva) => {
    const inicio = minutoDeInicio(reserva);
    return inicio !== null && inicio < fila && fila < inicio + duracionEnMinutos(reserva);
  });
  if (cubre) return { tipo: "enCurso", reserva: cubre };
  if (!cancha.isActive) return { tipo: "noDisponible" };
  const turno = turnos.find((candidato) => candidato.minutoDeInicio === fila);
  return turno ? { tipo: "libre", turno } : { tipo: "fueraDeHorario" };
};
