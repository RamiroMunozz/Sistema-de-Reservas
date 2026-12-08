import type { CanchaAdmin, ComplejoAdmin, Court } from "../types/index.js";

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

/**
 * Aplica la cancha devuelta por el servidor: la ubica en su complejo, ordenada
 * por nombre. La respuesta no trae `reservasFuturas`, así que se conserva el
 * anterior (CAN-019).
 */
export const reemplazarCancha = (
  complejos: ComplejoAdmin[],
  cancha: Court,
): ComplejoAdmin[] => {
  const reservasFuturas =
    complejos
      .flatMap((complejo) => complejo.courts)
      .find((anterior) => anterior.id === cancha.id)?.reservasFuturas ?? 0;

  return complejos.map((complejo) => {
    const otras = complejo.courts.filter((c) => c.id !== cancha.id);
    return {
      ...complejo,
      courts:
        complejo.id === cancha.complexId
          ? [...otras, { ...cancha, reservasFuturas }].sort((a, b) =>
              a.name.localeCompare(b.name, "es"),
            )
          : otras,
    };
  });
};

/** Confirmación de la desactivación: dice cuántas reservas conserva, también 0 (CAN-019). */
export const textoConfirmacionDesactivar = (
  nombre: string,
  reservasFuturas: number,
): string => {
  const detalle =
    reservasFuturas === 0
      ? "No tiene reservas futuras."
      : reservasFuturas === 1
        ? "Tiene 1 reserva futura, que se mantiene."
        : `Tiene ${reservasFuturas} reservas futuras, que se mantienen.`;
  return `¿Desactivar "${nombre}"? ${detalle} No se podrán hacer reservas nuevas.`;
};
