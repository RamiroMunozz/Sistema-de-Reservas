import type { Prisma } from "@prisma/client";

export interface UsuarioBloqueado {
  passwordHash: string;
  activo: boolean;
}

/**
 * Bloquea la fila del usuario hasta el fin de la transacción y devuelve su hash y su estado
 * vigentes, o `null` si no existe. Va siempre antes que cualquier bloqueo de sus sesiones.
 */
export const bloquearUsuario = async (
  tx: Prisma.TransactionClient,
  idUsuario: string,
): Promise<UsuarioBloqueado | null> => {
  await tx.$executeRaw`SET LOCAL lock_timeout = '5s'`;
  // `NO KEY` no hace esperar a las inserciones que apuntan al usuario, como una reserva con cuenta.
  // Los datos salen de la misma sentencia que bloquea: si esperó, son los que dejó quien retenía la fila.
  const [fila] = await tx.$queryRaw<UsuarioBloqueado[]>`
    SELECT password_hash AS "passwordHash", activo FROM users
    WHERE id = ${idUsuario}::uuid FOR NO KEY UPDATE`;
  return fila ?? null;
};
