import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Prisma } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import { comparePassword } from "../src/core/config/security.js";

// Migraciones de empleados y su reversa (NEG-009, NEG-037, AUT-015). Solo corre contra una base
// descartable. Ejecuta los archivos SQL reales sobre datos anteriores, dentro de un esquema
// temporal y de una transacción que siempre se deshace: `public` no cambia.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

const MIGRACION_ROL = "20261225120000_rol_empleado";
const MIGRACION_CUENTA = "20261225120100_empleados_y_cuenta_activa";
const ARCHIVO_ROL = `../prisma/migrations/${MIGRACION_ROL}/migration.sql`;
const ARCHIVO_IDA = `../prisma/migrations/${MIGRACION_CUENTA}/migration.sql`;
const ARCHIVO_REVERSA = `../prisma/reversas/${MIGRACION_CUENTA}.sql`;

interface FilaUsuario {
  email: string;
  password_hash: string;
  role: string;
  negocio_id: string | null;
  activo: boolean;
}

interface FilaUsuarioRevertido {
  email: string;
  password_hash: string;
  role: string;
  negocio_id: string | null;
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

/**
 * Crea la versión anterior de `negocios`, `users` y `sesiones_usuario` en un esquema propio,
 * ejecuta `caso` y deshace todo. El tipo `Role` nace con `EMPLEADO`: PostgreSQL no deja agregar
 * un valor y usarlo en la misma transacción (la primera migración la cubre `migrate deploy`).
 */
const enEsquemaAnterior = async (
  caso: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<void> => {
  const esquema = `empleados_${randomUUID().replaceAll("-", "")}`;
  try {
    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe(`CREATE SCHEMA "${esquema}"`);
        await tx.$executeRawUnsafe(`SET LOCAL search_path TO "${esquema}"`);
        const [actual] = await tx.$queryRaw<{ esquema: string }[]>`
          SELECT current_schema()::text AS esquema`;
        if (actual?.esquema !== esquema) throw new Error("search_path no quedó aislado");

        await tx.$executeRawUnsafe(
          `CREATE TYPE "Role" AS ENUM ('JUGADOR', 'DUENO', 'EMPLEADO', 'SUPER_ADMIN')`,
        );
        await tx.$executeRawUnsafe(`CREATE TABLE "negocios" ("id" UUID PRIMARY KEY)`);
        await tx.$executeRawUnsafe(`
          CREATE TABLE "users" (
            "id" UUID PRIMARY KEY,
            "email" VARCHAR(255) NOT NULL UNIQUE,
            "password_hash" VARCHAR(255) NOT NULL,
            "role" "Role" NOT NULL DEFAULT 'JUGADOR',
            "negocio_id" UUID REFERENCES "negocios"("id") ON DELETE RESTRICT,
            "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
            CONSTRAINT "users_un_dueno_por_negocio"
              EXCLUDE USING btree ("negocio_id" WITH =) WHERE ("negocio_id" IS NOT NULL),
            CONSTRAINT "users_negocio_segun_rol"
              CHECK (("role" = 'DUENO') = ("negocio_id" IS NOT NULL))
          )`);
        await tx.$executeRawUnsafe(`
          CREATE TABLE "sesiones_usuario" (
            "id" UUID PRIMARY KEY,
            "usuario_id" UUID NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
            "revocada_en" TIMESTAMPTZ
          )`);
        await tx.$executeRawUnsafe(
          `CREATE TABLE "_prisma_migrations" ("migration_name" TEXT NOT NULL)`,
        );
        await tx.$executeRaw`
          INSERT INTO "_prisma_migrations" ("migration_name")
          VALUES (${MIGRACION_ROL}), (${MIGRACION_CUENTA})`;

        await caso(tx);
        throw new Deshacer();
      },
      { timeout: 30000 },
    );
  } catch (error) {
    if (!(error instanceof Deshacer)) throw error;
  }
};

const insertarNegocio = async (tx: Prisma.TransactionClient): Promise<string> => {
  const id = randomUUID();
  await tx.$executeRaw`INSERT INTO "negocios" ("id") VALUES (${id}::uuid)`;
  return id;
};

const insertarUsuario = async (
  tx: Prisma.TransactionClient,
  email: string,
  rol: string,
  idNegocio: string | null,
): Promise<string> => {
  const id = randomUUID();
  await tx.$executeRaw`
    INSERT INTO "users" ("id", "email", "password_hash", "role", "negocio_id")
    VALUES (${id}::uuid, ${email}, 'hash-original', ${rol}::"Role", ${idNegocio}::uuid)`;
  return id;
};

const insertarSesion = async (
  tx: Prisma.TransactionClient,
  idUsuario: string,
  revocadaEn: Date | null = null,
): Promise<string> => {
  const id = randomUUID();
  await tx.$executeRaw`
    INSERT INTO "sesiones_usuario" ("id", "usuario_id", "revocada_en")
    VALUES (${id}::uuid, ${idUsuario}::uuid, ${revocadaEn}::timestamptz)`;
  return id;
};

const leerUsuarios = (tx: Prisma.TransactionClient): Promise<FilaUsuario[]> =>
  tx.$queryRaw<FilaUsuario[]>`
    SELECT "email", "password_hash", "role"::text AS role, "negocio_id"::text AS negocio_id, "activo"
    FROM "users" ORDER BY "email"`;

const leerDefiniciones = (tx: Prisma.TransactionClient): Promise<{ conname: string; def: string }[]> =>
  tx.$queryRaw<{ conname: string; def: string }[]>`
    SELECT c.conname::text AS conname, pg_get_constraintdef(c.oid) AS def
    FROM pg_constraint c
    WHERE c.conrelid = 'users'::regclass AND c.contype IN ('c', 'x')
    ORDER BY c.conname`;

describe.skipIf(!URL_BASE_DE_PRUEBA)("Migraciones de empleados (base descartable)", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("la primera migración solo agrega el valor EMPLEADO", () => {
    expect(sentenciasDe(ARCHIVO_ROL)).toEqual([
      `ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'EMPLEADO'`,
    ]);
  });

  it("deja activas y sin cambios las cuentas anteriores", async () => {
    await enEsquemaAnterior(async (tx) => {
      const negocio = await insertarNegocio(tx);
      await insertarUsuario(tx, "dueno@prueba.test", "DUENO", negocio);
      await insertarUsuario(tx, "jugador@prueba.test", "JUGADOR", null);
      await insertarUsuario(tx, "plataforma@prueba.test", "SUPER_ADMIN", null);

      await ejecutar(tx, ARCHIVO_IDA);

      expect(await leerUsuarios(tx)).toEqual([
        { email: "dueno@prueba.test", password_hash: "hash-original", role: "DUENO", negocio_id: negocio, activo: true },
        { email: "jugador@prueba.test", password_hash: "hash-original", role: "JUGADOR", negocio_id: null, activo: true },
        { email: "plataforma@prueba.test", password_hash: "hash-original", role: "SUPER_ADMIN", negocio_id: null, activo: true },
      ]);
    });
  });

  it("acepta un dueño y varios empleados, activos o no, en el mismo negocio (NEG-009)", async () => {
    await enEsquemaAnterior(async (tx) => {
      await ejecutar(tx, ARCHIVO_IDA);
      const negocio = await insertarNegocio(tx);
      await insertarUsuario(tx, "a-dueno@prueba.test", "DUENO", negocio);
      await insertarUsuario(tx, "b-empleado@prueba.test", "EMPLEADO", negocio);
      await insertarUsuario(tx, "c-empleado@prueba.test", "EMPLEADO", negocio);
      await tx.$executeRaw`UPDATE "users" SET "activo" = false WHERE "email" = 'c-empleado@prueba.test'`;

      expect((await leerUsuarios(tx)).map(({ role, activo }) => [role, activo])).toEqual([
        ["DUENO", true],
        ["EMPLEADO", true],
        ["EMPLEADO", false],
      ]);
    });
  });

  it("rechaza un segundo dueño del mismo negocio", async () => {
    await expect(
      enEsquemaAnterior(async (tx) => {
        await ejecutar(tx, ARCHIVO_IDA);
        const negocio = await insertarNegocio(tx);
        await insertarUsuario(tx, "uno@prueba.test", "DUENO", negocio);
        await insertarUsuario(tx, "dos@prueba.test", "DUENO", negocio);
      }),
    ).rejects.toThrow(/users_un_dueno_por_negocio/);
  });

  it.each([
    { descripcion: "un EMPLEADO sin negocio", rol: "EMPLEADO", conNegocio: false },
    { descripcion: "un JUGADOR con negocio", rol: "JUGADOR", conNegocio: true },
    { descripcion: "un SUPER_ADMIN con negocio", rol: "SUPER_ADMIN", conNegocio: true },
  ])("rechaza $descripcion", async ({ rol, conNegocio }) => {
    await expect(
      enEsquemaAnterior(async (tx) => {
        await ejecutar(tx, ARCHIVO_IDA);
        const negocio = await insertarNegocio(tx);
        await insertarUsuario(tx, "x@prueba.test", rol, conNegocio ? negocio : null);
      }),
    ).rejects.toThrow(/users_negocio_segun_rol/);
  });

  it.each([
    { rol: "DUENO", conNegocio: true },
    { rol: "JUGADOR", conNegocio: false },
    { rol: "SUPER_ADMIN", conNegocio: false },
  ])("rechaza desactivar una cuenta $rol (NEG-037)", async ({ rol, conNegocio }) => {
    await expect(
      enEsquemaAnterior(async (tx) => {
        await ejecutar(tx, ARCHIVO_IDA);
        const negocio = await insertarNegocio(tx);
        await insertarUsuario(tx, "x@prueba.test", rol, conNegocio ? negocio : null);
        await tx.$executeRaw`UPDATE "users" SET "activo" = false`;
      }),
    ).rejects.toThrow(/users_inactivo_solo_empleado/);
  });

  it("la reversa anula las cuentas de empleado, revoca sus sesiones y restaura las reglas", async () => {
    await enEsquemaAnterior(async (tx) => {
      const restriccionesAnteriores = await leerDefiniciones(tx);
      await ejecutar(tx, ARCHIVO_IDA);
      const negocio = await insertarNegocio(tx);
      const dueno = await insertarUsuario(tx, "a-dueno@prueba.test", "DUENO", negocio);
      const empleado = await insertarUsuario(tx, "b-empleado@prueba.test", "EMPLEADO", negocio);
      const inactivo = await insertarUsuario(tx, "c-inactivo@prueba.test", "EMPLEADO", negocio);
      await tx.$executeRaw`UPDATE "users" SET "activo" = false WHERE "id" = ${inactivo}::uuid`;
      const revocadaAntes = new Date("2026-01-02T03:04:05.000Z");
      const sesionDueno = await insertarSesion(tx, dueno);
      const sesionEmpleado = await insertarSesion(tx, empleado);
      const sesionRevocada = await insertarSesion(tx, inactivo, revocadaAntes);

      await ejecutar(tx, ARCHIVO_REVERSA);

      const usuarios = await tx.$queryRaw<FilaUsuarioRevertido[]>`
        SELECT "email", "password_hash", "role"::text AS role, "negocio_id"::text AS negocio_id
        FROM "users" ORDER BY "email"`;
      expect(usuarios).toEqual([
        { email: "a-dueno@prueba.test", password_hash: "hash-original", role: "DUENO", negocio_id: negocio },
        { email: "b-empleado@prueba.test", password_hash: "!", role: "JUGADOR", negocio_id: null },
        { email: "c-inactivo@prueba.test", password_hash: "!", role: "JUGADOR", negocio_id: null },
      ]);
      expect(await comparePassword("hash-original", "!")).toBe(false);

      const sesiones = await tx.$queryRaw<{ id: string; revocada_en: Date | null }[]>`
        SELECT "id"::text AS id, "revocada_en" FROM "sesiones_usuario"`;
      const revocacion = new Map(sesiones.map((sesion) => [sesion.id, sesion.revocada_en]));
      expect(revocacion.get(sesionDueno)).toBeNull();
      expect(revocacion.get(sesionEmpleado)).toBeInstanceOf(Date);
      expect(revocacion.get(sesionRevocada)).toEqual(revocadaAntes);

      expect(await leerDefiniciones(tx)).toEqual(restriccionesAnteriores);
      const restos = await tx.$queryRaw<{ nombre: string }[]>`
        SELECT column_name::text AS nombre FROM information_schema.columns
        WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'activo'
        UNION ALL
        SELECT indexname::text FROM pg_indexes
        WHERE schemaname = current_schema() AND indexname = 'users_negocio_id_idx'`;
      expect(restos).toEqual([]);
      const registros = await tx.$queryRaw<{ migration_name: string }[]>`
        SELECT "migration_name" FROM "_prisma_migrations"`;
      expect(registros).toEqual([]);
    });
  });

  it("deja en public la columna, las cinco restricciones y el índice", async () => {
    const columnas = await prisma.$queryRaw<
      { data_type: string; is_nullable: string; column_default: string }[]
    >`
      SELECT data_type::text, is_nullable::text, column_default::text
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'activo'`;
    const restricciones = await prisma.$queryRaw<{ conname: string }[]>`
      SELECT conname::text AS conname FROM pg_constraint
      WHERE conrelid = 'public.users'::regclass AND contype IN ('c', 'x')
      ORDER BY conname`;
    const indices = await prisma.$queryRaw<{ indexname: string }[]>`
      SELECT indexname::text AS indexname FROM pg_indexes
      WHERE schemaname = 'public' AND indexname = 'users_negocio_id_idx'`;

    expect(columnas).toEqual([{ data_type: "boolean", is_nullable: "NO", column_default: "true" }]);
    expect(restricciones.map((fila) => fila.conname)).toEqual([
      "users_eliminado_solo_empleado_inactivo",
      "users_inactivo_solo_empleado",
      "users_negocio_segun_rol",
      "users_permisos_solo_empleado",
      "users_un_dueno_por_negocio",
    ]);
    expect(indices).toEqual([{ indexname: "users_negocio_id_idx" }]);
  });
});
