import type { PermisoEmpleado } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";

/**
 * Permisos vigentes del empleado, o `null` si su token ya no vale: cuenta inactiva o eliminada, o con
 * otro rol o negocio que el firmado (AUT-039, AUT-042).
 */
export const permisosDelEmpleado = async (
  userId: string,
  negocioId: string,
): Promise<readonly PermisoEmpleado[] | null> => {
  const cuenta = await prisma.user.findUnique({
    where: { id: userId },
    select: { activo: true, role: true, negocioId: true, permisos: true },
  });

  const habilitado =
    cuenta !== null && cuenta.activo && cuenta.role === "EMPLEADO" && cuenta.negocioId === negocioId;

  return habilitado ? cuenta.permisos : null;
};
