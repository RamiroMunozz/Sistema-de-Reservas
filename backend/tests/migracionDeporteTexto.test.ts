import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Prisma } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/core/config/prisma.js";

// Migración deporte_texto y su reversa (CAN-012). Solo corre contra una base descartable. Ejecuta
// los archivos SQL reales sobre datos anteriores, dentro de un esquema temporal y de una
// transacción que siempre se deshace: `public` no cambia.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

const NOMBRE_MIGRACION = "20261224120000_deporte_texto";
const ARCHIVO_IDA = `../prisma/migrations/${NOMBRE_MIGRACION}/migration.sql`;
const ARCHIVO_REVERSA = `../prisma/reversas/${NOMBRE_MIGRACION}.sql`;

interface FilaCancha {
  id: string;
  name: string;
  sport: string;
  is_active: boolean;
}

interface CanchaAnterior {
  name: string;
  sport: string;
  activa: boolean;
}

// El SQL no tiene `;` dentro de literales: basta con quitar las líneas de comentario y dividir.
const sentenciasDe = (ruta: string): string[] =>
  readFileSync(new URL(ruta, import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((linea) => !linea.trimStart().startsWith("--"))
    .join("\n")
    .split(";")
    .map((sentencia) => sentencia.trim())
    .filter((sentencia) => sentencia !== "");

const ejecutar = async (tx: Prisma.TransactionClient, ruta: string): Promise<void> => {
  for (const sentencia of sentenciasDe(ruta)) {
    await tx.$executeRawUnsafe(sentencia);
  }
};

class Deshacer extends Error {}

// Prisma no conserva el texto de una violación de NOT NULL: solo el código 23502 de PostgreSQL.

/**
 * Crea la versión anterior de `courts` en un esquema propio, ejecuta `caso` y deshace todo.
 * `SET LOCAL search_path` deja fuera a `public`; se comprueba antes de crear nada.
 */
const enEsquemaAnterior = async (
  valoresDelTipo: string[],
  caso: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<void> => {
  const esquema = `deporte_${randomUUID().replaceAll("-", "")}`;
  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe(`CREATE SCHEMA "${esquema}"`);
        await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${esquema}"`);
        const [actual] = await tx.$queryRaw<{ esquema: string }[]>`
          SELECT current_schema()::text AS esquema`;
        if (actual?.esquema !== esquema) throw new Error("search_path no quedó aislado");

        const etiquetas = valoresDelTipo.map((valor) => `'${valor}'`).join(", ");
        await tx.$executeRawUnsafe(`CREATE TYPE "Sport" AS ENUM (${etiquetas})`);
        await tx.$executeRawUnsafe(`
          CREATE TABLE "courts" (
            "id" UUID PRIMARY KEY,
            "complex_id" UUID NOT NULL,
            "name" VARCHAR(100) NOT NULL,
            "sport" "Sport" NOT NULL,
            "is_active" BOOLEAN NOT NULL
          )`);
        await tx.$executeRawUnsafe(
          `CREATE INDEX "courts_complex_id_sport_idx" ON "courts" ("complex_id", "sport")`,
        );
        await tx.$executeRawUnsafe(
          `CREATE TABLE "_prisma_migrations" ("migration_name" TEXT NOT NULL)`,
        );
        await tx.$executeRaw`
          INSERT INTO "_prisma_migrations" ("migration_name") VALUES (${NOMBRE_MIGRACION})`;

        await caso(tx);
        throw new Deshacer();
      },
      { timeout: 30000 },
    );
  } catch (error) {
    if (!(error instanceof Deshacer)) throw error;
  }
};

const insertarAnteriores = async (
  tx: Prisma.TransactionClient,
  canchas: CanchaAnterior[],
): Promise<void> => {
  for (const cancha of canchas) {
    await tx.$executeRawUnsafe(
      `INSERT INTO "courts" ("id", "complex_id", "name", "sport", "is_active")
       VALUES ($1::uuid, $2::uuid, $3, $4::"Sport", $5)`,
      randomUUID(),
      randomUUID(),
      cancha.name,
      cancha.sport,
      cancha.activa,
    );
  }
};

const insertarNormalizada = (tx: Prisma.TransactionClient, sport: string): Promise<number> =>
  tx.$executeRaw`
    INSERT INTO "courts" ("id", "complex_id", "name", "sport", "is_active")
    VALUES (${randomUUID()}::uuid, ${randomUUID()}::uuid, 'Cancha nueva', ${sport}, true)`;

const leerCanchas = (tx: Prisma.TransactionClient): Promise<FilaCancha[]> =>
  tx.$queryRaw<FilaCancha[]>`
    SELECT "id"::text AS id, "name", "sport"::text AS sport, "is_active"
    FROM "courts" ORDER BY "name"`;

const VALORES_ANTERIORES = ["FUTBOL_5", "FUTBOL_7", "PADEL", "TENIS"];

const CANCHAS_ANTERIORES: CanchaAnterior[] = [
  { name: "Cancha A", sport: "FUTBOL_5", activa: true },
  { name: "Cancha B", sport: "FUTBOL_7", activa: false },
  { name: "Cancha C", sport: "PADEL", activa: true },
  { name: "Cancha D", sport: "TENIS", activa: false },
];

describe.skipIf(!URL_BASE_DE_PRUEBA)("Migración de deporte como texto (base descartable)", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("convierte los cuatro deportes y conserva el resto de las canchas (CAN-012)", async () => {
    await enEsquemaAnterior(VALORES_ANTERIORES, async (tx) => {
      await insertarAnteriores(tx, CANCHAS_ANTERIORES);
      const antes = await leerCanchas(tx);

      await ejecutar(tx, ARCHIVO_IDA);

      const despues = await leerCanchas(tx);
      expect(despues.map((cancha) => cancha.sport)).toEqual([
        "fútbol 5",
        "fútbol 7",
        "pádel",
        "tenis",
      ]);
      expect(despues).toHaveLength(antes.length);
      expect(despues.map(({ sport: _sport, ...resto }) => resto)).toEqual(
        antes.map(({ sport: _sport, ...resto }) => resto),
      );
    });
  });

  it("se detiene ante un quinto valor que no sabe convertir", async () => {
    await expect(
      enEsquemaAnterior([...VALORES_ANTERIORES, "GOLF"], async (tx) => {
        await insertarAnteriores(tx, [{ name: "Cancha G", sport: "GOLF", activa: true }]);
        await ejecutar(tx, ARCHIVO_IDA);
      }),
    ).rejects.toThrow(/23502/);
  });

  it.each([
    { descripcion: "mayúsculas", sport: "Pádel", motivo: /courts_sport_normalizado/ },
    { descripcion: "mayúscula acentuada", sport: "Ángulo", motivo: /courts_sport_normalizado/ },
    { descripcion: "espacio en un extremo", sport: " pádel", motivo: /courts_sport_normalizado/ },
    { descripcion: "espacio doble", sport: "fútbol  8", motivo: /courts_sport_normalizado/ },
    { descripcion: "un carácter", sport: "a", motivo: /courts_sport_normalizado/ },
    // 41 caracteres los frena el tipo de la columna antes que la restricción.
    { descripcion: "41 caracteres", sport: "a".repeat(41), motivo: /too long/ },
  ])("rechaza un deporte con $descripcion", async ({ sport, motivo }) => {
    await expect(
      enEsquemaAnterior(VALORES_ANTERIORES, async (tx) => {
        await ejecutar(tx, ARCHIVO_IDA);
        await insertarNormalizada(tx, sport);
      }),
    ).rejects.toThrow(motivo);
  });

  it("acepta deportes libres y los largos límite", async () => {
    const aceptados = ["fútbol 8", "vóley playa", "ab", "a".repeat(40)];
    await enEsquemaAnterior(VALORES_ANTERIORES, async (tx) => {
      await ejecutar(tx, ARCHIVO_IDA);
      for (const sport of aceptados) await insertarNormalizada(tx, sport);

      const guardados = (await leerCanchas(tx)).map((cancha) => cancha.sport);
      expect([...guardados].sort()).toEqual([...aceptados].sort());
    });
  });

  it("la reversa devuelve los cuatro valores y borra el registro de la migración", async () => {
    await enEsquemaAnterior(VALORES_ANTERIORES, async (tx) => {
      await insertarAnteriores(tx, CANCHAS_ANTERIORES);
      const antes = await leerCanchas(tx);

      await ejecutar(tx, ARCHIVO_IDA);
      await ejecutar(tx, ARCHIVO_REVERSA);

      expect(await leerCanchas(tx)).toEqual(antes);
      const registros = await tx.$queryRaw<{ migration_name: string }[]>`
        SELECT "migration_name" FROM "_prisma_migrations"`;
      expect(registros).toEqual([]);
    });
  });

  it("la reversa se detiene si hay un deporte que el enum no representa", async () => {
    await expect(
      enEsquemaAnterior(VALORES_ANTERIORES, async (tx) => {
        await ejecutar(tx, ARCHIVO_IDA);
        await insertarNormalizada(tx, "fútbol 8");
        await ejecutar(tx, ARCHIVO_REVERSA);
      }),
    ).rejects.toThrow(/23502/);
  });

  it("deja en public la columna como texto obligatorio y sin el tipo Sport", async () => {
    const columnas = await prisma.$queryRaw<
      { data_type: string; character_maximum_length: number; is_nullable: string }[]
    >`
      SELECT data_type::text, character_maximum_length::int, is_nullable::text
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'courts' AND column_name = 'sport'`;
    const tipos = await prisma.$queryRaw<{ typname: string }[]>`
      SELECT t.typname::text AS typname
      FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
      WHERE n.nspname = 'public' AND t.typname = 'Sport'`;

    expect(columnas).toEqual([
      { data_type: "character varying", character_maximum_length: 40, is_nullable: "NO" },
    ]);
    expect(tipos).toEqual([]);
  });
});
