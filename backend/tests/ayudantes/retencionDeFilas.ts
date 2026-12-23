import type { Prisma } from "@prisma/client";
import { prisma } from "../../src/core/config/prisma.js";

// Ordena operaciones concurrentes sobre una fila sin esperas fijas: una transacción la retiene y
// cada operación se lanza recién cuando PostgreSQL muestra bloqueada a la anterior.

// Menor que los 5 s de `lock_timeout`: una cola que no se forma falla con su propio error.
const PLAZO_DE_LA_COLA_MS = 3_000;
const INTERVALO_DE_SONDEO_MS = 10;
const PLAZO_DE_LA_RETENCION_MS = 15_000;

type Bloqueo = (transaccion: Prisma.TransactionClient) => Promise<unknown>;

export interface Retencion {
  pid: number;
  soltar: () => Promise<void>;
}

/** Toma el bloqueo en otra transacción y lo conserva hasta que se llame a `soltar`, que confirma. */
export const retenerFila = async (bloquear: Bloqueo): Promise<Retencion> => {
  let avisarTomado: (pid: number) => void = () => undefined;
  let liberar: () => void = () => undefined;
  const tomado = new Promise<number>((resolver) => {
    avisarTomado = resolver;
  });
  const liberada = new Promise<void>((resolver) => {
    liberar = resolver;
  });
  const transaccion = prisma.$transaction(
    async (cliente) => {
      await bloquear(cliente);
      const [{ pid }] = await cliente.$queryRaw<{ pid: number }[]>`SELECT pg_backend_pid() AS pid`;
      avisarTomado(pid);
      await liberada;
    },
    { maxWait: 5_000, timeout: PLAZO_DE_LA_RETENCION_MS },
  );
  // Si el bloqueo falla, la transacción rechaza antes de avisar y el error llega a quien llamó.
  const pid = await Promise.race([tomado, transaccion.then(() => tomado)]);
  return {
    pid,
    soltar: async () => {
      liberar();
      await transaccion;
    },
  };
};

/**
 * Espera a que haya `cantidad` conexiones bloqueadas detrás de `pid`, directa o indirectamente: la
 * segunda de la cola espera a la primera y no a quien retiene la fila.
 */
export const esperarEnCola = async (pid: number, cantidad: number): Promise<void> => {
  const limite = Date.now() + PLAZO_DE_LA_COLA_MS;
  let encoladas = 0;
  while (Date.now() < limite) {
    const [{ total }] = await prisma.$queryRaw<{ total: number }[]>`
      WITH RECURSIVE cola AS (
        SELECT pid FROM pg_stat_activity WHERE ${pid}::int = ANY(pg_blocking_pids(pid))
        UNION
        SELECT actividad.pid FROM pg_stat_activity AS actividad
        JOIN cola ON cola.pid = ANY(pg_blocking_pids(actividad.pid))
      )
      SELECT count(*)::int AS total FROM cola`;
    encoladas = total;
    if (encoladas >= cantidad) return;
    await new Promise<void>((resolver) => setTimeout(resolver, INTERVALO_DE_SONDEO_MS));
  }
  throw new Error(`La cola no se formó: se esperaban ${cantidad} en espera y hay ${encoladas}.`);
};

/**
 * Retiene la fila, lanza las operaciones para que queden en cola en el orden dado y la suelta,
 * también si algo falló. Devuelve el resultado de cada operación.
 */
export const enOrden = async (
  bloquear: Bloqueo,
  operaciones: ReadonlyArray<() => Promise<unknown>>,
): Promise<PromiseSettledResult<unknown>[]> => {
  const retencion = await retenerFila(bloquear);
  const lanzadas: Promise<PromiseSettledResult<unknown>>[] = [];
  try {
    for (const [indice, operacion] of operaciones.entries()) {
      lanzadas.push(Promise.allSettled([operacion()]).then(([resultado]) => resultado));
      await esperarEnCola(retencion.pid, indice + 1);
    }
  } finally {
    await retencion.soltar();
    await Promise.all(lanzadas);
  }
  return Promise.all(lanzadas);
};
