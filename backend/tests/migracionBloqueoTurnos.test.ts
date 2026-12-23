import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import { borrarNegocioDePrueba, crearNegocioDePrueba } from "./ayudantes/negociosDePrueba.js";

// Migraciones estado_bloqueado y bloqueo_de_turnos (RES-045; D1 y D2). Solo corre contra una base
// descartable con las migraciones aplicadas: escribe y borra filas. Usa SQL directo para probar la
// base y no depender del cliente generado.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

const CONSTRAINT_BLOQUEO = /bookings_bloqueo_coherente/;

interface FilaRestriccion {
  convalidated: boolean;
}

interface FilaConteo {
  total: bigint;
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("Migraciones del bloqueo de turnos (base descartable)", () => {
  const idNegocio = randomUUID();
  const idComplejo = randomUUID();
  const idCancha = randomUUID();
  const idDueno = randomUUID();
  let idOtroNegocio = "";

  // Cada caso usa una hora propia del 12/02/2030 para que los turnos no se solapen entre sí.
  const turno = (hora: number): { inicio: Date; fin: Date } => ({
    inicio: new Date(Date.UTC(2030, 1, 12, hora)),
    fin: new Date(Date.UTC(2030, 1, 12, hora + 1)),
  });

  interface OpcionesBloqueo {
    nota?: string | null;
    serieId?: string | null;
    idNegocioFila?: string;
  }

  const insertarBloqueo = async (hora: number, opciones: OpcionesBloqueo = {}): Promise<string> => {
    const id = randomUUID();
    const { inicio, fin } = turno(hora);
    await prisma.$executeRaw`
      INSERT INTO "bookings"
        ("id", "user_id", "court_id", "negocio_id", "start_time", "end_time",
         "total_price", "status", "nota", "serie_id", "updated_at")
      VALUES
        (${id}::uuid, ${idDueno}::uuid, ${idCancha}::uuid,
         ${opciones.idNegocioFila ?? idNegocio}::uuid, ${inicio}, ${fin},
         0, 'BLOCKED'::"BookingStatus", ${opciones.nota ?? null},
         ${opciones.serieId ?? null}::uuid, now())`;
    return id;
  };

  const insertarReserva = async (hora: number, estado: "CONFIRMED" | "CANCELLED"): Promise<string> => {
    const id = randomUUID();
    const { inicio, fin } = turno(hora);
    await prisma.$executeRaw`
      INSERT INTO "bookings"
        ("id", "guest_phone", "court_id", "negocio_id", "start_time", "end_time",
         "total_price", "status", "updated_at")
      VALUES
        (${id}::uuid, '5492604000000', ${idCancha}::uuid, ${idNegocio}::uuid, ${inicio}, ${fin},
         1000, ${estado}::"BookingStatus", now())`;
    return id;
  };

  beforeAll(async () => {
    await prisma.$executeRaw`
      INSERT INTO "negocios" ("id", "nombre", "slug")
      VALUES (${idNegocio}::uuid, 'Negocio de bloqueos', ${`prueba-${idNegocio.slice(0, 8)}`})`;
    await prisma.$executeRaw`
      INSERT INTO "complexes" ("id", "name", "address", "negocio_id")
      VALUES (${idComplejo}::uuid, 'Complejo de bloqueos', 'Calle 1', ${idNegocio}::uuid)`;
    await prisma.$executeRaw`
      INSERT INTO "courts" ("id", "complex_id", "name", "sport", "surface", "price_per_slot")
      VALUES (${idCancha}::uuid, ${idComplejo}::uuid, 'Cancha de bloqueos', 'pádel', 'CEMENTO', 1000)`;
    await prisma.$executeRaw`
      INSERT INTO "users"
        ("id", "email", "password_hash", "first_name", "last_name", "role", "negocio_id", "updated_at")
      VALUES
        (${idDueno}::uuid, ${`dueno-${idDueno}@prueba.test`}, 'hash', 'Dueño', 'Prueba',
         'DUENO'::"Role", ${idNegocio}::uuid, now())`;
    idOtroNegocio = (await crearNegocioDePrueba()).id;
  });

  afterAll(async () => {
    await borrarNegocioDePrueba(idNegocio);
    if (idOtroNegocio) await borrarNegocioDePrueba(idOtroNegocio);
  });

  it("inserta un BLOCKED válido con nota y serie (RES-045)", async () => {
    const serieId = randomUUID();

    const id = await insertarBloqueo(8, { nota: "Torneo del club", serieId });

    const filas = await prisma.$queryRaw<{ status: string; nota: string | null; serie_id: string | null }[]>`
      SELECT "status"::text AS status, "nota", "serie_id"::text AS serie_id
      FROM "bookings" WHERE "id" = ${id}::uuid`;
    expect(filas).toEqual([{ status: "BLOCKED", nota: "Torneo del club", serie_id: serieId }]);
  });

  it("inserta un BLOCKED sin nota ni serie", async () => {
    const id = await insertarBloqueo(9);

    const filas = await prisma.$queryRaw<{ nota: string | null; serie_id: string | null }[]>`
      SELECT "nota", "serie_id"::text AS serie_id FROM "bookings" WHERE "id" = ${id}::uuid`;
    expect(filas).toEqual([{ nota: null, serie_id: null }]);
  });

  describe("bookings_bloqueo_coherente", () => {
    it("rechaza un BLOCKED con total_price mayor que 0", async () => {
      const id = await insertarBloqueo(10);

      await expect(
        prisma.$executeRaw`UPDATE "bookings" SET "total_price" = 100 WHERE "id" = ${id}::uuid`,
      ).rejects.toThrow(CONSTRAINT_BLOQUEO);
    });

    it("rechaza un BLOCKED con guest_phone", async () => {
      const id = await insertarBloqueo(11);

      await expect(
        prisma.$executeRaw`UPDATE "bookings" SET "guest_phone" = '5492604000000' WHERE "id" = ${id}::uuid`,
      ).rejects.toThrow(CONSTRAINT_BLOQUEO);
    });

    it("rechaza un BLOCKED con deposit_amount", async () => {
      const id = await insertarBloqueo(12);

      await expect(
        prisma.$executeRaw`UPDATE "bookings" SET "deposit_amount" = 50 WHERE "id" = ${id}::uuid`,
      ).rejects.toThrow(CONSTRAINT_BLOQUEO);
    });

    it("rechaza un BLOCKED con expires_at", async () => {
      const id = await insertarBloqueo(13);

      await expect(
        prisma.$executeRaw`UPDATE "bookings" SET "expires_at" = now() WHERE "id" = ${id}::uuid`,
      ).rejects.toThrow(CONSTRAINT_BLOQUEO);
    });

    it("rechaza un BLOCKED con politica_cobro", async () => {
      const id = await insertarBloqueo(14);

      await expect(
        prisma.$executeRaw`
          UPDATE "bookings" SET "politica_cobro" = 'SENA'::"PoliticaCobro" WHERE "id" = ${id}::uuid`,
      ).rejects.toThrow(CONSTRAINT_BLOQUEO);
    });

    it("rechaza una reserva CONFIRMED con nota", async () => {
      const id = await insertarReserva(15, "CONFIRMED");

      await expect(
        prisma.$executeRaw`UPDATE "bookings" SET "nota" = 'No corresponde' WHERE "id" = ${id}::uuid`,
      ).rejects.toThrow(CONSTRAINT_BLOQUEO);
    });

    it("rechaza una reserva CONFIRMED con serie_id", async () => {
      const id = await insertarReserva(16, "CONFIRMED");

      await expect(
        prisma.$executeRaw`UPDATE "bookings" SET "serie_id" = ${randomUUID()}::uuid WHERE "id" = ${id}::uuid`,
      ).rejects.toThrow(CONSTRAINT_BLOQUEO);
    });

    it("rechaza una nota de 201 caracteres y acepta una de 200", async () => {
      await expect(insertarBloqueo(17, { nota: "a".repeat(201) })).rejects.toThrow(
        /character varying\(200\)/,
      );

      await expect(insertarBloqueo(18, { nota: "a".repeat(200) })).resolves.toEqual(
        expect.any(String),
      );
    });
  });

  describe("convivencia con las restricciones existentes", () => {
    it("rechaza dos BLOCKED solapados (bookings_sin_solapamiento)", async () => {
      await insertarBloqueo(19);

      await expect(insertarBloqueo(19)).rejects.toThrow(/bookings_sin_solapamiento/);
    });

    it("rechaza un BLOCKED solapado con una CONFIRMED (bookings_sin_solapamiento)", async () => {
      await insertarReserva(20, "CONFIRMED");

      await expect(insertarBloqueo(20)).rejects.toThrow(/bookings_sin_solapamiento/);
    });

    it("permite un BLOCKED solapado con una CANCELLED", async () => {
      await insertarReserva(21, "CANCELLED");

      await expect(insertarBloqueo(21)).resolves.toEqual(expect.any(String));
    });

    it("rechaza un BLOCKED de una cancha de otro negocio (bookings_negocio_coherente)", async () => {
      await expect(insertarBloqueo(22, { idNegocioFila: idOtroNegocio })).rejects.toThrow(
        /bookings_negocio_coherente/,
      );
    });
  });

  it("la restricción existe, está validada y las filas de la semilla la cumplen", async () => {
    const restricciones = await prisma.$queryRaw<FilaRestriccion[]>`
      SELECT "convalidated" FROM "pg_constraint" WHERE "conname" = 'bookings_bloqueo_coherente'`;
    const fueraDeBloqueo = await prisma.$queryRaw<FilaConteo[]>`
      SELECT count(*) AS total FROM "bookings"
      WHERE "status" <> 'BLOCKED' AND ("nota" IS NOT NULL OR "serie_id" IS NOT NULL)`;

    expect(restricciones).toEqual([{ convalidated: true }]);
    expect(fueraDeBloqueo).toEqual([{ total: 0n }]);
  });
});
