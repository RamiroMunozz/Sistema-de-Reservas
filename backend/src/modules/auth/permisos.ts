import type { PermisoEmpleado } from "@prisma/client";

/** Los accesos del empleado, en el orden de AUT-042: es el orden en que se guardan y se responden. */
export const PERMISOS = [
  "COBRAR",
  "BLOQUEAR_TURNOS",
  "VER_RESERVAS",
  "ADMINISTRAR_CANCHAS",
  "VER_ESTADISTICAS",
  "REEMBOLSAR",
] as const satisfies readonly PermisoEmpleado[];

/** Un permiso que necesita otro. */
export const DEPENDENCIAS: Partial<Record<PermisoEmpleado, PermisoEmpleado>> = {
  REEMBOLSAR: "VER_RESERVAS",
};

export const ordenarPermisos = (lista: readonly PermisoEmpleado[]): PermisoEmpleado[] =>
  PERMISOS.filter((permiso) => lista.includes(permiso));
