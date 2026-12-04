/** Plazo, desde el primer uso, en el que un token usado sigue siendo aceptado (AUT-018). */
export const GRACIA_ROTACION_MS = 60_000;

/** Inactividad máxima de una sesión: cada renovación aceptada vuelve a contarla (AUT-021). */
export const VIGENCIA_SESION_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * En "respuesta perdida" solo se anulan los reemplazos sin usar creados antes de este instante:
 * los más recientes pueden estar en manos de una renovación simultánea (AUT-019).
 */
export const limiteAnulacionRespuestaPerdida = (ahora: Date): Date =>
  new Date(ahora.getTime() - GRACIA_ROTACION_MS);

/** Ventana deslizante del cupo de renovaciones de una sesión (AUT-028). */
export const VENTANA_CUPO_MS = 15 * 60 * 1000;

/** Renovaciones exitosas que admite una sesión dentro de la ventana (AUT-028). */
export const CUPO_RENOVACIONES = 30;

/** Cuentan para el cupo las renovaciones creadas después de este instante. */
export const inicioVentanaCupo = (ahora: Date): Date =>
  new Date(ahora.getTime() - VENTANA_CUPO_MS);

/** Indica si ya no entra otra renovación, dadas las que hay en la ventana. */
export const superaCupo = (renovacionesEnVentana: number): boolean =>
  renovacionesEnVentana >= CUPO_RENOVACIONES;

/**
 * Retención de un token de refresco: desde su primer uso o, si nunca se usó, desde su creación
 * (AUT-029).
 */
export const RETENCION_TOKENS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Se purgan los tokens usados antes de este instante y los nunca usados creados antes de él, salvo
 * los que tienen un reemplazo creado dentro de la ventana del cupo.
 */
export const limitePurga = (ahora: Date): Date => new Date(ahora.getTime() - RETENCION_TOKENS_MS);

export interface EntradaRotacion {
  ahora: Date;
  sesion: { venceEn: Date; revocadaEn: Date | null };
  token: { usadoEn: Date | null; invalidadoEn: Date | null };
  hayHijoUsado: boolean;
}

export type MotivoEmision = "normal" | "gracia" | "respuesta_perdida";

export type DecisionRotacion =
  | { tipo: "emitir"; motivo: MotivoEmision }
  | { tipo: "revocar" }
  | { tipo: "rechazar" };

const emitir = (motivo: MotivoEmision): DecisionRotacion => ({ tipo: "emitir", motivo });

/**
 * Decide qué hacer con un token de refresco presentado. Los casos se evalúan en orden y gana el
 * primero que se cumple. No usa la base ni el reloj: `ahora` llega como dato.
 */
export const decidirRotacion = ({
  ahora,
  sesion,
  token,
  hayHijoUsado,
}: EntradaRotacion): DecisionRotacion => {
  if (sesion.revocadaEn || sesion.venceEn.getTime() <= ahora.getTime()) {
    return { tipo: "rechazar" };
  }

  // El cliente legítimo nunca conserva un token invalidado: quien lo presenta lo obtuvo por otra vía.
  if (token.invalidadoEn) {
    return { tipo: "revocar" };
  }

  if (!token.usadoEn) {
    return emitir("normal");
  }

  // La gracia se evalúa antes que el reúso: dos pedidos casi simultáneos no cierran la sesión.
  if (ahora.getTime() - token.usadoEn.getTime() <= GRACIA_ROTACION_MS) {
    return emitir("gracia");
  }

  return hayHijoUsado ? { tipo: "revocar" } : emitir("respuesta_perdida");
};
