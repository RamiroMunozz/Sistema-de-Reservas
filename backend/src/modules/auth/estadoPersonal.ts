import type { PermisoEmpleado } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import type { JwtPayload } from "../../core/config/security.js";

export interface PersonalConfirmado {
  permisos: readonly PermisoEmpleado[];
  negocioActivo: boolean;
}

/**
 * Estado vigente del dueño o del empleado, o `null` si su token ya no vale: cuenta inexistente,
 * inactiva o eliminada, o con otro rol o negocio que el firmado (AUT-039, AUT-042).
 */
export const confirmarPersonal = async (
  usuario: Extract<JwtPayload, { negocioId: string }>,
): Promise<PersonalConfirmado | null> => {
  const cuenta = await prisma.user.findUnique({
    where: { id: usuario.userId },
    select: {
      activo: true,
      role: true,
      negocioId: true,
      permisos: true,
      negocio: { select: { activo: true } },
    },
  });

  const habilitado =
    cuenta !== null &&
    cuenta.activo &&
    cuenta.role === usuario.role &&
    cuenta.negocioId === usuario.negocioId;

  // Sin el dato del negocio se lo trata como suspendido: ante la duda, cerrado.
  return habilitado
    ? { permisos: cuenta.permisos, negocioActivo: cuenta.negocio?.activo === true }
    : null;
};
