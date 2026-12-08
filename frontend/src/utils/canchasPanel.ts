import type { CanchaAdmin } from "../types/index.js";

interface ReservaConCancha {
  courtId?: string;
  court?: { id?: string };
}

/** Las únicas canchas que se ofrecen para reservar (ADM-012). */
export const canchasActivas = (canchas: CanchaAdmin[]): CanchaAdmin[] =>
  canchas.filter((cancha) => cancha.isActive);

/**
 * Columnas de la grilla del día: las canchas activas y las inactivas con alguna
 * reserva ese día (ADM-012). La agenda ya no trae canceladas ni vencidas.
 */
export const columnasDeLaGrilla = (
  canchas: CanchaAdmin[],
  reservasDelDia: ReadonlyArray<ReservaConCancha>,
): CanchaAdmin[] =>
  canchas.filter(
    (cancha) =>
      cancha.isActive ||
      reservasDelDia.some(
        (reserva) => (reserva.courtId || reserva.court?.id) === cancha.id,
      ),
  );
