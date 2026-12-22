import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import { violaUnicidadDe } from "../src/core/errors/unicidad.js";
import { borrarNegocioDePrueba, crearNegocioDePrueba } from "./ayudantes/negociosDePrueba.js";

// Migración direcciones_anteriores (NEG-025; D1). Solo corre contra una base descartable con las
// migraciones aplicadas: escribe y borra filas. Usa SQL directo para probar la base y no depender
// del cliente generado.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

interface FilaColumna {
  column_name: string;
  data_type: string;
  character_maximum_length: number | null;
  column_default: string | null;
  is_nullable: string;
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("Migración de las direcciones anteriores (base descartable)", () => {
  let idNegocio = "";
  let idOtroNegocio = "";
  const sufijo = randomUUID().slice(0, 8);
  const slugDe = (etiqueta: string): string => `ant-${etiqueta}-${sufijo}`;

  const insertarDireccion = async (idDelNegocio: string, slug: string): Promise<void> => {
    await prisma.$executeRaw`
      INSERT INTO "negocio_direcciones_anteriores" ("id", "negocio_id", "slug")
      VALUES (gen_random_uuid(), ${idDelNegocio}::uuid, ${slug})`;
  };

  beforeAll(async () => {
    idNegocio = (await crearNegocioDePrueba()).id;
    idOtroNegocio = (await crearNegocioDePrueba()).id;
  });

  afterAll(async () => {
    await borrarNegocioDePrueba(idNegocio);
    await borrarNegocioDePrueba(idOtroNegocio);
  });

  it("la tabla tiene las columnas esperadas", async () => {
    const columnas = await prisma.$queryRaw<FilaColumna[]>`
      SELECT column_name, data_type, character_maximum_length, column_default, is_nullable
      FROM information_schema.columns
      WHERE table_name = 'negocio_direcciones_anteriores'
      ORDER BY column_name`;

    const porNombre = new Map(columnas.map((c) => [c.column_name, c]));
    expect([...porNombre.keys()].sort()).toEqual(["created_at", "id", "negocio_id", "slug"]);
    expect(porNombre.get("slug")).toMatchObject({
      data_type: "character varying",
      character_maximum_length: 40,
      is_nullable: "NO",
    });
    expect(porNombre.get("created_at")).toMatchObject({
      data_type: "timestamp with time zone",
      is_nullable: "NO",
    });
    expect(porNombre.get("created_at")?.column_default).toMatch(/CURRENT_TIMESTAMP|now\(\)/i);
    expect(porNombre.get("negocio_id")?.data_type).toBe("uuid");
  });

  it("tiene el índice (negocio_id, created_at)", async () => {
    const indices = await prisma.$queryRaw<{ indexdef: string }[]>`
      SELECT indexdef FROM pg_indexes WHERE tablename = 'negocio_direcciones_anteriores'`;

    expect(indices.some((i) => /\(negocio_id, created_at\)/.test(i.indexdef))).toBe(true);
  });

  it("inserta una dirección válida con la fecha por defecto", async () => {
    const slug = slugDe("valida");

    await insertarDireccion(idNegocio, slug);

    const filas = await prisma.$queryRaw<{ negocio_id: string; creada: boolean }[]>`
      SELECT "negocio_id"::text AS negocio_id, ("created_at" IS NOT NULL) AS creada
      FROM "negocio_direcciones_anteriores" WHERE "slug" = ${slug}`;
    expect(filas).toEqual([{ negocio_id: idNegocio, creada: true }]);
  });

  it("rechaza la misma dirección para otro negocio y para el mismo (UNIQUE de slug)", async () => {
    const slug = slugDe("repetida");
    await insertarDireccion(idNegocio, slug);

    // El mensaje de una consulta cruda trae el código de PostgreSQL (23505) y no el nombre de la
    // restricción: el nombre se comprueba aparte, en el catálogo.
    await expect(insertarDireccion(idOtroNegocio, slug)).rejects.toThrow(/23505/);
    await expect(insertarDireccion(idNegocio, slug)).rejects.toThrow(/23505/);

    const indices = await prisma.$queryRaw<{ indexname: string }[]>`
      SELECT indexname FROM pg_indexes
      WHERE tablename = 'negocio_direcciones_anteriores'
        AND indexname = 'negocio_direcciones_anteriores_slug_key'`;
    expect(indices).toHaveLength(1);
  });

  it("el cliente de Prisma traduce el UNIQUE a P2002 con el destino slug (lo usa violaUnicidadDe)", async () => {
    const slug = slugDe("p2002");
    await prisma.direccionAnteriorNegocio.create({ data: { negocioId: idNegocio, slug } });

    const error = await prisma.direccionAnteriorNegocio
      .create({ data: { negocioId: idOtroNegocio, slug } })
      .then(() => null, (e: unknown) => e);

    expect(error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect((error as Prisma.PrismaClientKnownRequestError).code).toBe("P2002");
    expect(violaUnicidadDe(error as Prisma.PrismaClientKnownRequestError, "slug")).toBe(true);
  });

  it("rechaza una dirección de un negocio inexistente (FK)", async () => {
    await expect(insertarDireccion(randomUUID(), slugDe("huerfana"))).rejects.toThrow(
      /negocio_direcciones_anteriores_negocio_id_fkey/,
    );
  });

  it("borrar el negocio borra en cascada sus direcciones", async () => {
    const idTemporal = (await crearNegocioDePrueba()).id;
    const slug = slugDe("cascada");
    await insertarDireccion(idTemporal, slug);

    await borrarNegocioDePrueba(idTemporal);

    const filas = await prisma.$queryRaw<{ total: bigint }[]>`
      SELECT count(*) AS total FROM "negocio_direcciones_anteriores" WHERE "slug" = ${slug}`;
    expect(Number(filas[0]?.total)).toBe(0);
  });

  it("los negocios existentes quedan sin direcciones y sin columnas nuevas", async () => {
    const filas = await prisma.$queryRaw<{ total: bigint }[]>`
      SELECT count(*) AS total FROM "negocio_direcciones_anteriores"
      WHERE "negocio_id" IN (SELECT "id" FROM "negocios" WHERE "slug" = 'principal')`;
    expect(Number(filas[0]?.total)).toBe(0);

    const columnas = await prisma.$queryRaw<{ column_name: string }[]>`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'negocios' ORDER BY column_name`;
    expect(columnas.map((c) => c.column_name)).toEqual([
      "activo",
      "created_at",
      "id",
      "nombre",
      "politica_cobro",
      "slug",
      // Agregada después por la migración `tema_negocio` (NEG-034).
      "tema",
    ]);
  });
});
