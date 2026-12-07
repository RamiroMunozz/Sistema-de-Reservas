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
