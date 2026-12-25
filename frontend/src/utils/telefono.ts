/** Prefijo de celular de Argentina (+54 9). Con multi-tenant saldrá del país del negocio. */
export const PREFIJO_TELEFONO_INTERNACIONAL = "549";
/** Código de área sin 0 más número sin 15. */
export const DIGITOS_TELEFONO_LOCAL = 10;
/** Error de los formularios de reserva de invitado y de registro. */
export const MENSAJE_TELEFONO_INVALIDO =
  "Ingresá el código de área sin 0 y el número sin 15: 10 dígitos en total (por ejemplo, 11 5555 1234).";

/** Teléfono local en formato internacional, o `null` si no tiene los dígitos esperados. */
export const telefonoInternacional = (local: string): string | null => {
  const digitos = local.replace(/\D/g, "");

  return digitos.length === DIGITOS_TELEFONO_LOCAL
    ? `${PREFIJO_TELEFONO_INTERNACIONAL}${digitos}`
    : null;
};

// Copia de `normalizarTelefono` y de los dígitos admitidos en
// `backend/src/core/validacion/telefono.ts`. El servidor es la autoridad.
const SEPARADORES_DE_TELEFONO = /[\s\-()]/g;
const TELEFONO_INTERNACIONAL = /^\d{8,15}$/;

/** Teléfono guardado en la cuenta, según lo que el formulario puede hacer con él (AUT-037). */
export type TelefonoGuardado =
  | { tipo: "local"; digitos: string }
  | { tipo: "otroFormato"; valor: string }
  | { tipo: "falta" }
  | { tipo: "invalido"; valor: string };

export const clasificarTelefono = (guardado: string | null): TelefonoGuardado => {
  if (!guardado?.trim()) return { tipo: "falta" };

  const normalizado = guardado.replace(SEPARADORES_DE_TELEFONO, "").replace(/^\+/, "");
  if (!TELEFONO_INTERNACIONAL.test(normalizado)) return { tipo: "invalido", valor: guardado };

  const digitos = normalizado.slice(PREFIJO_TELEFONO_INTERNACIONAL.length);
  return normalizado.startsWith(PREFIJO_TELEFONO_INTERNACIONAL) &&
    digitos.length === DIGITOS_TELEFONO_LOCAL
    ? { tipo: "local", digitos }
    : { tipo: "otroFormato", valor: guardado };
};

/** Teléfono a enviar, o `null` si hay que pedir los 10 dígitos. */
export const telefonoAEnviar = (
  guardado: TelefonoGuardado,
  escrito: string,
): string | null => {
  if (escrito.trim()) return telefonoInternacional(escrito);
  // Solo un válido en otro formato se conserva con el campo vacío.
  return guardado.tipo === "otroFormato" ? guardado.valor : null;
};

/** Nota del campo de teléfono de un formulario que edita una cuenta, o `null` si no hace falta. */
export const avisoDelTelefono = (telefono: TelefonoGuardado): string | null => {
  switch (telefono.tipo) {
    case "otroFormato":
      return `Teléfono actual: ${telefono.valor}`;
    case "falta":
      return "Falta el teléfono. Es obligatorio para guardar los datos.";
    case "invalido":
      return `El teléfono guardado (${telefono.valor}) no es válido. Es necesario escribir uno nuevo para guardar los datos.`;
    case "local":
      return null;
  }
};
