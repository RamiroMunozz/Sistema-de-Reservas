import { isAxiosError } from "axios";

interface ErrorDeApi {
  detail?: string;
  message?: string;
  errors?: { field: string; message: string }[];
}

/**
 * Arma el mensaje a mostrar con el `detail` o `message` del servidor; ante un
 * 400 de validación agrega los mensajes de cada campo.
 */
export const mensajeDeError = (error: unknown, porDefecto: string): string => {
  if (!isAxiosError<ErrorDeApi>(error)) {
    return porDefecto;
  }

  const datos = error.response?.data;
  const principal = datos?.detail || datos?.message;

  if (!principal) {
    return porDefecto;
  }

  // Cada mensaje del servidor suele traer su propio punto final; se quita para
  // no terminar el aviso con ".." al unirlos.
  const campos =
    datos?.errors?.map((e) => e.message.replace(/\.+$/, "")) ?? [];

  return campos.length > 0 ? `${principal} ${campos.join(". ")}.` : principal;
};

/** Campos que señala un error de validación del servidor; lista vacía en cualquier otro caso. */
export const camposConError = (error: unknown): string[] =>
  isAxiosError<ErrorDeApi>(error)
    ? (error.response?.data?.errors?.map((e) => e.field) ?? [])
    : [];

/** Mensajes de un error de validación agrupados por campo; vacío en cualquier otro caso. */
export const erroresPorCampo = (error: unknown): Record<string, string> => {
  const porCampo: Record<string, string[]> = {};
  if (isAxiosError<ErrorDeApi>(error)) {
    for (const { field, message } of error.response?.data?.errors ?? []) {
      (porCampo[field] ??= []).push(message.replace(/\.+$/, ""));
    }
  }
  return Object.fromEntries(
    Object.entries(porCampo).map(([campo, mensajes]) => [campo, `${mensajes.join(". ")}.`]),
  );
};
