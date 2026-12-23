import { isAxiosError } from "axios";
import { camposConError } from "./mensajeDeError";

export type CampoDelCambio = "passwordActual" | "passwordNueva";

// La API no envía códigos: estos `detail` están fijados por AUT-034. Si cambiaran, el foco
// iría al aviso, sin perder el mensaje.
const CAMPO_POR_DETALLE: ReadonlyMap<unknown, CampoDelCambio> = new Map([
  ["La contraseña actual es incorrecta.", "passwordActual"],
  ["La contraseña nueva debe ser distinta de la actual.", "passwordNueva"],
]);

/** Campo al que lleva el foco un cambio rechazado; `null` si el error es del aviso (AUT-038). */
export const campoDelCambio = (error: unknown): CampoDelCambio | null => {
  const senalados = camposConError(error);
  // En el orden en que se ven.
  const primero = (["passwordActual", "passwordNueva"] as const).find((campo) =>
    senalados.includes(campo),
  );
  if (primero) return primero;
  if (!isAxiosError<{ detail?: unknown }>(error)) return null;
  return CAMPO_POR_DETALLE.get(error.response?.data?.detail) ?? null;
};
