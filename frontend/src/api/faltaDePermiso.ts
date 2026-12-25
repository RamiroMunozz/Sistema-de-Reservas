// Aviso de que la API negó un pedido por falta de un acceso (ADM-067).
import { isAxiosError } from "axios";

/** `detail` del 403 por permiso; otros 403 tienen otro texto y no avisan. */
export const MENSAJE_SIN_PERMISOS =
  "No tienes los permisos necesarios para realizar esta acción";

const suscriptores = new Set<() => void>();

export const suscribirFaltaDePermiso = (alFaltar: () => void): (() => void) => {
  suscriptores.add(alFaltar);
  return () => {
    suscriptores.delete(alFaltar);
  };
};

export const avisarSiFaltaPermiso = (error: unknown): void => {
  if (
    isAxiosError<{ detail?: string }>(error) &&
    error.response?.status === 403 &&
    error.response.data?.detail === MENSAJE_SIN_PERMISOS
  ) {
    suscriptores.forEach((alFaltar) => alFaltar());
  }
};
