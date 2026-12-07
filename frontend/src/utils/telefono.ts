/** Prefijo de celular de Argentina (+54 9). Con multi-tenant saldrá del país del negocio. */
export const PREFIJO_TELEFONO_INTERNACIONAL = "549";
/** Código de área sin 0 más número sin 15. */
export const DIGITOS_TELEFONO_LOCAL = 10;

/** Teléfono local en formato internacional, o `null` si no tiene los dígitos esperados. */
export const telefonoInternacional = (local: string): string | null => {
  const digitos = local.replace(/\D/g, "");

  return digitos.length === DIGITOS_TELEFONO_LOCAL
    ? `${PREFIJO_TELEFONO_INTERNACIONAL}${digitos}`
    : null;
};
