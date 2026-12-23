import type { Prisma } from "@prisma/client";

/**
 * Bloquea la fila del usuario hasta el fin de la transacción y devuelve su hash vigente, o `null`
 * si no existe. Va siempre antes que cualquier bloqueo de sus sesiones.
 */
export const bloquearUsuario = async (
  tx: Prisma.TransactionClient,
  idUsuario: string,
): Promise<string | null> => {
  await tx.$executeRaw`SET LOCAL lock_timeout = '5s'`;
  // `NO KEY` no hace esperar a las inserciones que apuntan al usuario, como una reserva con cuenta.
  // El hash sale de la misma sentencia que bloquea: si esperó, es el que dejó quien retenía la fila.
  const [fila] = await tx.$queryRaw<{ passwordHash: string }[]>`
    SELECT password_hash AS "passwordHash" FROM users
    WHERE id = ${idUsuario}::uuid FOR NO KEY UPDATE`;
  return fila?.passwordHash ?? null;
};
