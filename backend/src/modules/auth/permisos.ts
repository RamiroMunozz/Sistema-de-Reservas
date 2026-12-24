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

export const esPermiso = (valor: unknown): valor is PermisoEmpleado =>
  (PERMISOS as readonly unknown[]).includes(valor);

/** Por qué una lista no es válida (AUT-042), o null. Da un solo motivo y no completa lo que falta. */
export const errorDePermisos = (lista: readonly unknown[]): string | null => {
  if (!lista.every(esPermiso)) {
    return "Hay un acceso desconocido.";
  }
  if (new Set(lista).size !== lista.length) {
    return "Hay accesos repetidos.";
  }
  const incompleta = lista.some((permiso) => {
    const requerido = DEPENDENCIAS[permiso];
    return requerido !== undefined && !lista.includes(requerido);
  });
  // REEMBOLSAR es el único que necesita otro, y la base no lo comprueba: esta es la única barrera.
  return incompleta ? "Para reembolsar pagos hace falta ver todas las reservas." : null;
};
