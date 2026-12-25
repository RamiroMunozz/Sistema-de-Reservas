import type { Rol } from "../types";

/** Nombre de cada rol en pantalla (AUT-041). */
export const ETIQUETAS_ROL: Record<Rol, string> = {
  DUENO: "Súper admin",
  EMPLEADO: "Admin",
  JUGADOR: "Cliente",
  SUPER_ADMIN: "Plataforma",
};

export const ROLES: readonly Rol[] = ["SUPER_ADMIN", "DUENO", "EMPLEADO", "JUGADOR"];

/** Roles con negocio propio y panel. `index.html` los copia: lo comprueba `verificar:temas`. */
export const ROLES_DEL_PERSONAL: readonly Rol[] = ["DUENO", "EMPLEADO"];

/** Roles con "Mis reservas": todos menos el empleado (AUT-014). */
export const ROLES_CON_RESERVAS: readonly Rol[] = ROLES.filter((rol) => rol !== "EMPLEADO");

export const esDelPersonal = (rol: Rol | null): boolean =>
  rol !== null && ROLES_DEL_PERSONAL.includes(rol);
