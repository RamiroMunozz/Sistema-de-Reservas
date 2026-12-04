/** Sesiones activas que admite un usuario, contando la que se está creando (AUT-030). */
export const MAXIMO_SESIONES_ACTIVAS = 10;

export interface SesionActiva {
  id: string;
  venceEn: Date;
  createdAt: Date;
}

// Cada emisión fija `venceEn` con la misma vigencia, así que el menor `venceEn` es la última actividad
// más vieja, sin una columna propia. Si cambiara la vigencia, el orden se mezclaría hasta que las
// sesiones anteriores renueven o venzan.
const porActividad = (a: SesionActiva, b: SesionActiva): number =>
  a.venceEn.getTime() - b.venceEn.getTime() ||
  a.createdAt.getTime() - b.createdAt.getTime() ||
  a.id.localeCompare(b.id);

/**
 * Devuelve los ids a cerrar para que, al sumar una sesión nueva, queden `maximo`. Cierra primero la de
 * actividad más vieja (menor `venceEn`; desempata `createdAt` y después `id`). No depende del orden de
 * entrada.
 */
export function elegirSesionesACerrar(activas: readonly SesionActiva[], maximo: number): string[] {
  const sobrantes = activas.length - maximo + 1;
  if (sobrantes <= 0) {
    return [];
  }

  return [...activas]
    .sort(porActividad)
    .slice(0, sobrantes)
    .map(({ id }) => id);
}
