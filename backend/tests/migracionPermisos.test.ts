import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import type { Prisma } from "@prisma/client";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/core/config/prisma.js";

// Migración de permisos y eliminación y su reversa (AUT-042, NEG-040). Solo corre contra una base
// descartable. Ejecuta los archivos SQL reales sobre datos anteriores, dentro de un esquema
// temporal y de una transacción que siempre se deshace: `public` no cambia.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

const MIGRACION_ROL = "20261225120000_rol_empleado";
const MIGRACION_CUENTA = "20261225120100_empleados_y_cuenta_activa";
const MIGRACION_PERMISOS = "20261226120000_permisos_y_eliminacion";
const ARCHIVO_CUENTA = `../prisma/migrations/${MIGRACION_CUENTA}/migration.sql`;
const ARCHIVO_IDA = `../prisma/migrations/${MIGRACION_PERMISOS}/migration.sql`;
const ARCHIVO_REVERSA = `../prisma/reversas/${MIGRACION_PERMISOS}.sql`;
const ARCHIVO_REVERSA_CUENTA = `../prisma/reversas/${MIGRACION_CUENTA}.sql`;

const PERMISOS = [
  "COBRAR",
  "BLOQUEAR_TURNOS",
  "VER_RESERVAS",
  "ADMINISTRAR_CANCHAS",
  "VER_ESTADISTICAS",
  "REEMBOLSAR",
];
const PERMISOS_ANTERIORES = PERMISOS.slice(0, 4);

interface FilaUsuario {
  email: string;
  role: string;
  activo: boolean;
  permisos: string[];
  eliminado_en: Date | null;
}

interface Definicion {
  conname: string;
  def: string;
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
 * Crea en un esquema propio el estado anterior a esta migración (con la migración real de cuentas
 * ya aplicada), ejecuta `caso` y deshace todo.
 */
const enEsquemaAnterior = async (
  caso: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<void> => {
  const esquema = `permisos_${randomUUID().replaceAll("-", "")}`;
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
          VALUES (${MIGRACION_ROL}), (${MIGRACION_CUENTA}), (${MIGRACION_PERMISOS})`;

        await caso(tx);
        throw new Deshacer();
      },
      { timeout: 30000 },
    );
  } catch (error) {
    if (!(error instanceof Deshacer)) throw error;
  }
};

const insertarUsuario = async (
  tx: Prisma.TransactionClient,
  email: string,
  rol: string,
  idNegocio: string | null,
): Promise<void> => {
  await tx.$executeRaw`
    INSERT INTO "users" ("id", "email", "password_hash", "role", "negocio_id")
    VALUES (${randomUUID()}::uuid, ${email}, 'hash-original', ${rol}::"Role", ${idNegocio}::uuid)`;
};

// Aplica la migración de cuentas y crea una cuenta de cada rol más un empleado desactivado.
const prepararCuentas = async (tx: Prisma.TransactionClient): Promise<void> => {
  await ejecutar(tx, ARCHIVO_CUENTA);
  const negocio = randomUUID();
  await tx.$executeRaw`INSERT INTO "negocios" ("id") VALUES (${negocio}::uuid)`;
  await insertarUsuario(tx, "a-dueno@prueba.test", "DUENO", negocio);
  await insertarUsuario(tx, "b-empleado@prueba.test", "EMPLEADO", negocio);
  await insertarUsuario(tx, "c-inactivo@prueba.test", "EMPLEADO", negocio);
  await insertarUsuario(tx, "d-jugador@prueba.test", "JUGADOR", null);
  await insertarUsuario(tx, "e-plataforma@prueba.test", "SUPER_ADMIN", null);
  await tx.$executeRaw`
    UPDATE "users" SET "activo" = false WHERE "email" = 'c-inactivo@prueba.test'`;
};

const leerUsuarios = (tx: Prisma.TransactionClient): Promise<FilaUsuario[]> =>
  tx.$queryRaw<FilaUsuario[]>`
    SELECT "email", "role"::text AS role, "activo", "permisos"::text[] AS permisos, "eliminado_en"
    FROM "users" ORDER BY "email"`;

const leerDefiniciones = (tx: Prisma.TransactionClient): Promise<Definicion[]> =>
  tx.$queryRaw<Definicion[]>`
    SELECT c.conname::text AS conname, pg_get_constraintdef(c.oid) AS def
    FROM pg_constraint c
    WHERE c.conrelid = 'users'::regclass AND c.contype IN ('c', 'x')
    ORDER BY c.conname`;

// Columnas y tipo que agrega la migración.
const leerAgregados = (tx: Prisma.TransactionClient): Promise<{ nombre: string }[]> =>
  tx.$queryRaw<{ nombre: string }[]>`
    SELECT column_name::text AS nombre FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'users'
      AND column_name IN ('permisos', 'eliminado_en')
    UNION ALL
    SELECT t.typname::text FROM pg_type t
    WHERE t.typnamespace = current_schema()::regnamespace AND t.typname = 'PermisoEmpleado'`;

const leerRegistros = async (tx: Prisma.TransactionClient): Promise<string[]> => {
  const filas = await tx.$queryRaw<{ migration_name: string }[]>`
    SELECT "migration_name" FROM "_prisma_migrations" ORDER BY "migration_name"`;
  return filas.map((fila) => fila.migration_name);
};

describe.skipIf(!URL_BASE_DE_PRUEBA)("Migración de permisos y eliminación (base descartable)", () => {
  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("da los cuatro accesos operativos al empleado existente y ninguno a los demás roles", async () => {
    await enEsquemaAnterior(async (tx) => {
      await prepararCuentas(tx);

      await ejecutar(tx, ARCHIVO_IDA);

      expect(
        (await leerUsuarios(tx)).map(({ email, permisos, eliminado_en }) => [
          email,
          permisos,
          eliminado_en,
        ]),
      ).toEqual([
        ["a-dueno@prueba.test", [], null],
        ["b-empleado@prueba.test", PERMISOS_ANTERIORES, null],
        ["c-inactivo@prueba.test", PERMISOS_ANTERIORES, null],
        ["d-jugador@prueba.test", [], null],
        ["e-plataforma@prueba.test", [], null],
      ]);
    });
  });

  it("acepta los seis accesos en un empleado y la marca en un empleado inactivo", async () => {
    await enEsquemaAnterior(async (tx) => {
      await prepararCuentas(tx);
      await ejecutar(tx, ARCHIVO_IDA);

      await tx.$executeRaw`
        UPDATE "users" SET "permisos" = ${PERMISOS}::"PermisoEmpleado"[]
        WHERE "email" = 'b-empleado@prueba.test'`;
      await tx.$executeRaw`
        UPDATE "users" SET "permisos" = '{}', "eliminado_en" = now()
        WHERE "email" = 'c-inactivo@prueba.test'`;

      const [, empleado, eliminado] = await leerUsuarios(tx);
      expect(empleado?.permisos).toEqual(PERMISOS);
      expect(eliminado?.permisos).toEqual([]);
      expect(eliminado?.eliminado_en).toBeInstanceOf(Date);
    });
  });

  it.each(["a-dueno", "d-jugador", "e-plataforma"])(
    "rechaza accesos en la cuenta %s (AUT-042)",
    async (cuenta) => {
      await expect(
        enEsquemaAnterior(async (tx) => {
          await prepararCuentas(tx);
          await ejecutar(tx, ARCHIVO_IDA);
          await tx.$executeRaw`
            UPDATE "users" SET "permisos" = ARRAY['COBRAR']::"PermisoEmpleado"[]
            WHERE "email" = ${`${cuenta}@prueba.test`}`;
        }),
      ).rejects.toThrow(/users_permisos_solo_empleado/);
    },
  );

  it.each(["a-dueno", "d-jugador", "b-empleado"])(
    "rechaza marcar como eliminada la cuenta %s (NEG-040)",
    async (cuenta) => {
      await expect(
        enEsquemaAnterior(async (tx) => {
          await prepararCuentas(tx);
          await ejecutar(tx, ARCHIVO_IDA);
          await tx.$executeRaw`
            UPDATE "users" SET "eliminado_en" = now() WHERE "email" = ${`${cuenta}@prueba.test`}`;
        }),
      ).rejects.toThrow(/users_eliminado_solo_empleado_inactivo/);
    },
  );

  // Con la lista nula `cardinality` da nulo y el CHECK dejaría pasar la fila.
  it("rechaza una lista de accesos nula", async () => {
    await expect(
      enEsquemaAnterior(async (tx) => {
        await prepararCuentas(tx);
        await ejecutar(tx, ARCHIVO_IDA);
        await tx.$executeRaw`
          UPDATE "users" SET "permisos" = NULL WHERE "email" = 'a-dueno@prueba.test'`;
      }),
    ).rejects.toThrow(/23502/);
  });

  it("la reversa quita las columnas, el tipo y las restricciones y conserva las cuentas", async () => {
    await enEsquemaAnterior(async (tx) => {
      await prepararCuentas(tx);
      const restriccionesAnteriores = await leerDefiniciones(tx);
      await ejecutar(tx, ARCHIVO_IDA);
      await tx.$executeRaw`
        UPDATE "users" SET "permisos" = '{}', "eliminado_en" = now()
        WHERE "email" = 'c-inactivo@prueba.test'`;

      await ejecutar(tx, ARCHIVO_REVERSA);

      expect(await leerDefiniciones(tx)).toEqual(restriccionesAnteriores);
      expect(await leerAgregados(tx)).toEqual([]);
      expect(await leerRegistros(tx)).toEqual([MIGRACION_ROL, MIGRACION_CUENTA]);
      const cuentas = await tx.$queryRaw<{ role: string; activo: boolean }[]>`
        SELECT "role"::text AS role, "activo" FROM "users"
        WHERE "email" = 'c-inactivo@prueba.test'`;
      expect(cuentas).toEqual([{ role: "EMPLEADO", activo: false }]);
    });
  });

  it("las dos reversas en orden devuelven las reglas anteriores a los empleados", async () => {
    await enEsquemaAnterior(async (tx) => {
      const restriccionesIniciales = await leerDefiniciones(tx);
      await prepararCuentas(tx);
      await ejecutar(tx, ARCHIVO_IDA);

      await ejecutar(tx, ARCHIVO_REVERSA);
      await ejecutar(tx, ARCHIVO_REVERSA_CUENTA);

      expect(await leerDefiniciones(tx)).toEqual(restriccionesIniciales);
      expect(await leerRegistros(tx)).toEqual([]);
      const empleados = await tx.$queryRaw<{ total: bigint }[]>`
        SELECT count(*) AS total FROM "users" WHERE "role" = 'EMPLEADO'`;
      expect(empleados).toEqual([{ total: 0n }]);
    });
  });

  it("en el orden equivocado la reversa de cuentas falla sin cambiar nada", async () => {
    await enEsquemaAnterior(async (tx) => {
      await prepararCuentas(tx);
      await ejecutar(tx, ARCHIVO_IDA);
      const usuarios = await leerUsuarios(tx);
      const restricciones = await leerDefiniciones(tx);

      // El punto de guardado hace de la transacción única de `psql -1`.
      await tx.$executeRawUnsafe("SAVEPOINT antes_de_la_reversa");
      await expect(ejecutar(tx, ARCHIVO_REVERSA_CUENTA)).rejects.toThrow(
        /users_permisos_solo_empleado/,
      );
      await tx.$executeRawUnsafe("ROLLBACK TO SAVEPOINT antes_de_la_reversa");

      expect(await leerUsuarios(tx)).toEqual(usuarios);
      expect(await leerDefiniciones(tx)).toEqual(restricciones);
      expect(await leerRegistros(tx)).toEqual([
        MIGRACION_ROL,
        MIGRACION_CUENTA,
        MIGRACION_PERMISOS,
      ]);
    });
  });

  it("deja en public la columna de accesos, la marca y los seis valores del tipo", async () => {
    const columnas = await prisma.$queryRaw<
      { column_name: string; udt_name: string; is_nullable: string }[]
    >`
      SELECT column_name::text, udt_name::text, is_nullable::text
      FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'users'
        AND column_name IN ('permisos', 'eliminado_en')
      ORDER BY column_name`;
    const valores = await prisma.$queryRaw<{ valor: string }[]>`
      SELECT e.enumlabel::text AS valor FROM pg_enum e
      JOIN pg_type t ON t.oid = e.enumtypid
      WHERE t.typnamespace = 'public'::regnamespace AND t.typname = 'PermisoEmpleado'
      ORDER BY e.enumsortorder`;

    expect(columnas).toEqual([
      { column_name: "eliminado_en", udt_name: "timestamptz", is_nullable: "YES" },
      { column_name: "permisos", udt_name: "_PermisoEmpleado", is_nullable: "NO" },
    ]);
    expect(valores.map((fila) => fila.valor)).toEqual(PERMISOS);
  });
});
