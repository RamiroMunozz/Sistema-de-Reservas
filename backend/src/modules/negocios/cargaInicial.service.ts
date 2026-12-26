import type { Prisma, PrismaClient } from "@prisma/client";
import { hashPassword } from "../../core/config/security.js";
import type { CargaInicialDTO } from "./cargaInicial.dto.js";

// Carga inicial de una base nueva (NEG-041). Recibe siempre el cliente: no puede importar
// core/config/prisma.js, que se conecta a la base configurada en el entorno.

const SLUG_PRINCIPAL = "principal";

// Amplios por la latencia contra una base remota.
const OPCIONES_DE_TRANSACCION = { maxWait: 15_000, timeout: 30_000 };

/** La base no admite la carga inicial. El mensaje es el motivo y puede mostrarse. */
export class CargaNegada extends Error {}

/** Motivo por el que la base no admite la carga, o `null` si está recién migrada. */
export const motivoDeNegativa = async (
  cliente: Prisma.TransactionClient,
): Promise<string | null> => {
  if ((await cliente.user.count()) > 0) return "La base ya tiene usuarios.";
  if ((await cliente.complex.count()) > 0) return "La base ya tiene complejos.";
  if ((await cliente.negocio.count({ where: { slug: { not: SLUG_PRINCIPAL } } })) > 0) {
    return `La base tiene negocios distintos de «${SLUG_PRINCIPAL}».`;
  }
  if ((await cliente.negocio.count({ where: { slug: SLUG_PRINCIPAL } })) === 0) {
    return `Falta el negocio «${SLUG_PRINCIPAL}»: aplique antes las migraciones.`;
  }
  return null;
};

/**
 * Crea la cuenta de plataforma, el dueño de `principal` y su primer complejo en una transacción.
 * El bloqueo (6, 0) serializa las cargas: la segunda lee después de la primera y se niega.
 */
export const cargarBaseNueva = async (
  cliente: PrismaClient,
  { plataforma, dueno, negocio, complejo }: CargaInicialDTO,
): Promise<void> => {
  // Antes de abrir la transacción: calcular los hashes es lento.
  const cuentas = await Promise.all(
    [plataforma, dueno].map(async ({ password, ...cuenta }) => ({
      ...cuenta,
      passwordHash: await hashPassword(password),
    })),
  );

  await cliente.$transaction(async (tx) => {
    await tx.$executeRaw`SET LOCAL lock_timeout = '15s'`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(6, 0)`;

    const motivo = await motivoDeNegativa(tx);
    if (motivo !== null) throw new CargaNegada(motivo);

    const { id: negocioId } = await tx.negocio.update({
      where: { slug: SLUG_PRINCIPAL },
      data: { nombre: negocio.nombre },
      select: { id: true },
    });
    await tx.user.createMany({
      data: [
        { ...cuentas[0], role: "SUPER_ADMIN" },
        { ...cuentas[1], role: "DUENO", negocioId },
      ],
    });
    await tx.complex.create({
      data: {
        name: complejo.nombre,
        address: complejo.direccion,
        phone: complejo.telefono,
        negocioId,
      },
    });
  }, OPCIONES_DE_TRANSACCION);
};
