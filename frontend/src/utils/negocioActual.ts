import type { NegocioDelDueno, NegocioVisible, Rol } from "../types/index";
import { esDelPersonal } from "./rol";

/** Marca de la plataforma: se muestra cuando ninguna pantalla aporta un negocio. */
export const MARCA = "ReservaCanchas";

export type Pantalla =
  | { tipo: "negocio"; slug: string }
  | { tipo: "reserva" }
  | { tipo: "panel" }
  | { tipo: "otra" };

/** Negocio propio de quien lo usa: el dueño o un empleado. */
export type EstadoNegocioDelDueno =
  | { estado: "inactivo" | "cargando" | "error" }
  | { estado: "listo"; datos: NegocioDelDueno };

export type EstadoRecordado =
  | { estado: "sin" | "verificando" }
  | { estado: "verificado"; negocio: NegocioVisible }
  | { estado: "errorDeRed"; slug: string };

/**
 * Qué pantalla es una ruta. Replica las rutas fijas de `App.tsx`: al agregar o quitar una
 * allí hay que actualizar esta función. Como el router, no distingue mayúsculas.
 */
export const pantallaDeRuta = (pathname: string): Pantalla => {
  const segmentos = pathname.split("/").filter(Boolean);
  const primero = segmentos[0]?.toLowerCase();

  if (primero === "reserva" && segmentos.length === 2) return { tipo: "reserva" };
  if (primero === undefined || segmentos.length > 1) return { tipo: "otra" };
  if (primero === "admin") return { tipo: "panel" };
  if (["login", "registro", "mis-reservas", "perfil"].includes(primero)) {
    return { tipo: "otra" };
  }
  return { tipo: "negocio", slug: segmentos[0] };
};

/** Negocio que muestra la barra, según la precedencia de NEG-029; `null` es la marca. */
export const negocioAMostrar = ({
  pantalla,
  rol,
  negocioDeLaPantalla,
  negocioDelDueno,
  recordado,
}: {
  pantalla: Pantalla;
  rol: Rol | null;
  /** `undefined`: la página todavía no informó; `null`: el negocio no existe. */
  negocioDeLaPantalla: NegocioVisible | null | undefined;
  negocioDelDueno: NegocioVisible | null;
  recordado: NegocioVisible | null;
}): NegocioVisible | null => {
  switch (pantalla.tipo) {
    case "negocio":
      if (negocioDeLaPantalla !== undefined) return negocioDeLaPantalla;
      return recordado?.slug === pantalla.slug ? recordado : null;
    case "reserva":
      return negocioDeLaPantalla ?? null;
    case "panel":
      return negocioDelDueno;
    case "otra":
      if (esDelPersonal(rol)) return negocioDelDueno;
      return rol === "SUPER_ADMIN" ? null : recordado;
  }
};

/**
 * Destino de "Turnos Disponibles", del logo y de `/` (NEG-032); `null` mientras todavía no
 * se puede decidir. `/principal` es solo el último recurso.
 */
export const destinoDeTurnos = ({
  rol,
  negocioDelDueno,
  recordado,
}: {
  rol: Rol | null;
  negocioDelDueno: EstadoNegocioDelDueno;
  recordado: EstadoRecordado;
}): string | null => {
  if (esDelPersonal(rol)) {
    if (negocioDelDueno.estado === "listo") {
      return `/${negocioDelDueno.datos.slug}`;
    }
    // Si la consulta falló, sigue con la regla de los demás.
    if (negocioDelDueno.estado !== "error") return null;
  }

  switch (recordado.estado) {
    case "verificado":
      return `/${recordado.negocio.slug}`;
    case "errorDeRed":
      return `/${recordado.slug}`;
    case "verificando":
      return null;
    case "sin":
      return "/principal";
  }
};

/** Título del documento (NEG-033). */
export const tituloDelDocumento = (negocio: NegocioVisible | null): string =>
  negocio ? `${negocio.nombre} · Reservas` : MARCA;
