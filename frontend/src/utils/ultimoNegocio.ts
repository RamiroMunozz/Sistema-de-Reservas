/**
 * Último negocio visitado en este navegador (NEG-030). Se guarda solo el slug: el nombre
 * se vuelve a consultar para no mostrar uno desactualizado. Si el almacenamiento está
 * bloqueado, todo se comporta como "sin negocio recordado". Cerrar sesión no lo borra.
 */
const CLAVE = "ultimoNegocio";

// Protege contra un valor alterado a mano.
const FORMATO_SLUG = /^[a-z0-9-]{3,40}$/;

export const leerUltimoNegocio = (): string | null => {
  try {
    const slug = localStorage.getItem(CLAVE);
    return slug !== null && FORMATO_SLUG.test(slug) ? slug : null;
  } catch {
    return null;
  }
};

export const guardarUltimoNegocio = (slug: string): void => {
  try {
    localStorage.setItem(CLAVE, slug);
  } catch {
    // Sin almacenamiento no se recuerda el negocio.
  }
};

export const olvidarUltimoNegocio = (): void => {
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento no hay nada que olvidar.
  }
};
