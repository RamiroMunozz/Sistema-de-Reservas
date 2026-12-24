import { prisma } from "../../core/config/prisma.js";

/** El token sigue valiendo si la cuenta está activa y conserva el rol y el negocio firmados (AUT-039). */
export const empleadoHabilitado = async (userId: string, negocioId: string): Promise<boolean> => {
  const cuenta = await prisma.user.findUnique({
    where: { id: userId },
    select: { activo: true, role: true, negocioId: true },
  });

  return cuenta !== null && cuenta.activo && cuenta.role === "EMPLEADO" && cuenta.negocioId === negocioId;
};
