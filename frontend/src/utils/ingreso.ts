import type { Location } from "react-router-dom";

/** Estado de navegación hacia el ingreso y el registro; `ProtectedRoute` lo deja al redirigir. */
export interface EstadoIngreso {
  from?: Partial<Pick<Location, "pathname" | "search">>;
}

const RUTAS_DE_INGRESO = ["/login", "/registro"];

/** Ruta interna de origen o, si no la hay, la raíz (AUT-012). */
export const destinoTrasIngresar = (estado: EstadoIngreso | null): string => {
  const ruta = estado?.from?.pathname;

  if (
    !ruta?.startsWith("/") ||
    ruta.startsWith("//") ||
    RUTAS_DE_INGRESO.includes(ruta)
  ) {
    return "/";
  }
  return `${ruta}${estado?.from?.search ?? ""}`;
};

/**
 * Estado para un enlace al ingreso o al registro: desde esas páginas conserva el
 * origen recibido; desde cualquier otra, la ubicación actual es el origen.
 */
export const estadoHaciaIngreso = (ubicacion: Location): EstadoIngreso | null =>
  RUTAS_DE_INGRESO.includes(ubicacion.pathname)
    ? (ubicacion.state as EstadoIngreso | null)
    : { from: { pathname: ubicacion.pathname, search: ubicacion.search } };
