/** Clases de los campos de texto de los formularios de cancha. */
export const CLASES_CAMPO =
  "w-full bg-campo border border-borde-fuerte rounded-control py-2.5 px-3 text-texto-fuerte text-sm focus:outline-none focus:border-acento transition";

/** Etiqueta y entrada de los dos formularios de "Mi perfil". */
export const CLASES_ETIQUETA_PERFIL = "block text-xs font-semibold text-texto mb-1";
export const CLASES_ENTRADA_PERFIL = `${CLASES_CAMPO} min-h-11 read-only:text-texto-suave aria-invalid:border-error aria-invalid:focus:border-acento`;
