import type { Prisma } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";

// Mismas opciones que bloqueoCancha.ts: espera máxima del cliente y duración de la transacción.
export const OPCIONES_DE_TRANSACCION = { maxWait: 5000, timeout: 10000 };

/**
 * Serializa toda escritura de slugs (alta de negocio y cambio de slug, NEG-027). Clave global: el primer
 * entero (5) separa este espacio de los de bloqueoCancha.ts (2 y 4) y de la conexión de Mercado Pago (3);
 * el segundo (0) es la única clave del espacio. Las lecturas que deciden van después del bloqueo.
 */
export const conBloqueoDeSlugs = async <T>(
  operacion: (transaccion: Prisma.TransactionClient) => Promise<T>,
): Promise<T> =>
  prisma.$transaction(async (transaccion) => {
    await transaccion.$executeRaw`SET LOCAL lock_timeout = '5s'`;
    await transaccion.$executeRaw`SELECT pg_advisory_xact_lock(5, 0)`;
    return operacion(transaccion);
  }, OPCIONES_DE_TRANSACCION);

/**
 * Un slug está ocupado si es el vigente o una dirección anterior de otro negocio, activo o inactivo
 * (NEG-004, NEG-028). Una sola consulta, y por tanto una sola instantánea, para las dos tablas. Con
 * `idNegocioPropio` se excluye al propio negocio.
 */
export const slugOcupadoPorOtro = async (
  transaccion: Prisma.TransactionClient,
  slug: string,
  idNegocioPropio: string | null,
): Promise<boolean> =>
  (await transaccion.negocio.findFirst({
    where: {
      OR: [{ slug }, { direccionesAnteriores: { some: { slug } } }],
      ...(idNegocioPropio === null ? {} : { NOT: { id: idNegocioPropio } }),
    },
    select: { id: true },
  })) !== null;
