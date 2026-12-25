/**
 * Tema visual de cada negocio (ADM-059): la lista de temas, la caché del navegador y la regla
 * que decide el tema de cada pantalla. La lista de identificadores está copiada en
 * `index.html` (script del `<head>`), `src/index.css`, el backend
 * (`modules/negocios/tema.ts`) y el `CHECK` de la migración `*_tema_negocio`:
 * `npm run verificar:temas` comprueba que coincidan.
 */
import type { EstadoNegocioDelDueno, Pantalla } from "./negocioActual";
import type { Rol } from "../types/index";
import { esDelPersonal } from "./rol";

export type IdTema = "oscuro" | "claro" | "lino" | "bosque-suave" | "cacao";

export interface Tema {
  id: IdTema;
  nombre: string;
}

/** Orden de la sección "Tema" (ADM-062). */
export const TEMAS: readonly Tema[] = [
  { id: "oscuro", nombre: "Oscuro" },
  { id: "claro", nombre: "Claro" },
  { id: "lino", nombre: "Lino" },
  { id: "bosque-suave", nombre: "Bosque suave" },
  { id: "cacao", nombre: "Cacao" },
];

export const TEMA_POR_DEFECTO: IdTema = "oscuro";

export const esTema = (valor: unknown): valor is IdTema =>
  TEMAS.some((tema) => tema.id === valor);

/** Un valor desconocido del servidor o de la caché vale "Oscuro" (ADM-059). */
export const normalizarTema = (valor: unknown): IdTema =>
  esTema(valor) ? valor : TEMA_POR_DEFECTO;

export const aplicarTema = (id: IdTema): void => {
  document.documentElement.dataset.theme = id;
};

// Caché del navegador: solo un acelerador para pintar antes de que responda la API. Se indexa
// por la dirección del negocio y nunca guarda el código de una reserva de invitado.

export const CLAVE_CACHE_TEMAS = "cacheTemas";
export const MAXIMO_NEGOCIOS_EN_CACHE = 20;

export interface CacheTemas {
  /** Pares `[slug, tema]`, del menos al más reciente. */
  negocios: ReadonlyArray<readonly [string, IdTema]>;
  /** Negocio del último dueño o empleado que abrió la aplicación; su tema está en `negocios`. */
  panel: { usuario: string; slug: string } | null;
}

export const CACHE_VACIA: CacheTemas = { negocios: [], panel: null };

const esEntrada = (valor: unknown): valor is readonly [string, IdTema] =>
  Array.isArray(valor) && typeof valor[0] === "string" && esTema(valor[1]);

const esPanel = (valor: unknown): valor is { usuario: string; slug: string } =>
  typeof valor === "object" &&
  valor !== null &&
  "usuario" in valor &&
  typeof valor.usuario === "string" &&
  "slug" in valor &&
  typeof valor.slug === "string";

/** Lo ilegible, o con otra forma, vale "sin caché". */
export const leerCacheTemas = (): CacheTemas => {
  try {
    const valor: unknown = JSON.parse(
      localStorage.getItem(CLAVE_CACHE_TEMAS) ?? "null",
    );
    if (
      typeof valor !== "object" ||
      valor === null ||
      !("negocios" in valor) ||
      !Array.isArray(valor.negocios)
    ) {
      return CACHE_VACIA;
    }
    return {
      negocios: valor.negocios.filter(esEntrada),
      panel: "panel" in valor && esPanel(valor.panel) ? valor.panel : null,
    };
  } catch {
    return CACHE_VACIA;
  }
};

export const guardarCacheTemas = (cache: CacheTemas): void => {
  try {
    localStorage.setItem(CLAVE_CACHE_TEMAS, JSON.stringify(cache));
  } catch {
    // Sin almacenamiento no se recuerda el tema.
  }
};

export const temaEnCache = (cache: CacheTemas, slug: string): IdTema | null =>
  cache.negocios.find(([guardado]) => guardado === slug)?.[1] ?? null;

// Las tres funciones siguientes devuelven la misma caché cuando no hay nada que cambiar.

/** El negocio refrescado pasa al final; si se excede el tope, se descarta el primero. */
export const conTemaDeNegocio = (
  cache: CacheTemas,
  slug: string,
  tema: IdTema,
): CacheTemas => {
  const ultimo = cache.negocios.at(-1);
  if (ultimo?.[0] === slug && ultimo[1] === tema) return cache;

  const entrada: readonly [string, IdTema] = [slug, tema];
  const resto = cache.negocios.filter(([guardado]) => guardado !== slug);
  return {
    ...cache,
    negocios: [...resto, entrada].slice(-MAXIMO_NEGOCIOS_EN_CACHE),
  };
};

export const sinNegocio = (cache: CacheTemas, slug: string): CacheTemas =>
  temaEnCache(cache, slug) === null
    ? cache
    : {
        ...cache,
        negocios: cache.negocios.filter(([guardado]) => guardado !== slug),
      };

export const conPanel = (
  cache: CacheTemas,
  usuario: string,
  slug: string,
): CacheTemas =>
  cache.panel?.usuario === usuario && cache.panel.slug === slug
    ? cache
    : { ...cache, panel: { usuario, slug } };

/** Lo que la página informó de su negocio: `undefined` todavía no; `null` 404; `"error"` red o servidor. */
export type TemaInformado =
  | { slug: string; tema: IdTema }
  | null
  | "error"
  | undefined;

/**
 * Tema de una pantalla (ADM-059, RES-021). En las pantallas sin negocio propio sigue al
 * negocio que muestra la barra: el propio para el dueño y el empleado o, para visitantes y
 * jugadores, el último visitado. El script de `index.html` replica los casos previos a la API.
 */
export const temaDePantalla = ({
  pantalla,
  rol,
  idUsuario,
  informado,
  negocioDelDueno,
  slugRecordado,
  cache,
}: {
  pantalla: Pantalla;
  rol: Rol | null;
  idUsuario: string | null;
  informado: TemaInformado;
  negocioDelDueno: EstadoNegocioDelDueno;
  /** Dirección del último negocio visitado (NEG-030); `null` si no hay ninguno. */
  slugRecordado: string | null;
  cache: CacheTemas;
}): IdTema => {
  switch (pantalla.tipo) {
    case "negocio":
      if (informado === undefined) {
        return temaEnCache(cache, pantalla.slug) ?? TEMA_POR_DEFECTO;
      }
      return informado === null || informado === "error"
        ? TEMA_POR_DEFECTO
        : informado.tema;
    case "reserva":
      // Sin caché: antes de la API no se sabe de qué negocio es el código.
      return informado !== undefined && informado !== null && informado !== "error"
        ? informado.tema
        : TEMA_POR_DEFECTO;
    case "panel":
    case "otra":
      if (esDelPersonal(rol)) {
        if (negocioDelDueno.estado === "listo") {
          return normalizarTema(negocioDelDueno.datos.tema);
        }
        if (negocioDelDueno.estado !== "cargando") return TEMA_POR_DEFECTO;
        return cache.panel !== null && cache.panel.usuario === idUsuario
          ? (temaEnCache(cache, cache.panel.slug) ?? TEMA_POR_DEFECTO)
          : TEMA_POR_DEFECTO;
      }
      if (
        pantalla.tipo === "panel" ||
        rol === "SUPER_ADMIN" ||
        slugRecordado === null
      ) {
        return TEMA_POR_DEFECTO;
      }
      return temaEnCache(cache, slugRecordado) ?? TEMA_POR_DEFECTO;
  }
};
