import type { Prisma } from "@prisma/client";

// Indica si un P2002 corresponde al campo dado (Prisma informa el destino como arreglo o como nombre).
export const violaUnicidadDe = (
  error: Prisma.PrismaClientKnownRequestError,
  campo: string,
): boolean => {
  const destino = error.meta?.target;
  if (Array.isArray(destino)) return destino.some((d) => String(d).includes(campo));
  return typeof destino === "string" && destino.includes(campo);
};
