import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  fijarPoliticaDeCobro,
} from "./ayudantes/negociosDePrueba.js";

// Migración politica_cobro (NEG-001, NEG-024). Solo corre contra una base descartable con las
// migraciones aplicadas: escribe y borra filas. Usa SQL directo para probar la base, no el cliente.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

interface FilaPolitica {
  politica_cobro: string | null;
}

interface FilaCobro extends FilaPolitica {
  medio_cobro_lugar: string | null;
  cobrado_en_lugar_en: Date | null;
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("Migración de política de cobro (base descartable)", () => {
  const idNegocio = randomUUID();
  const idComplejo = randomUUID();
  const idCancha = randomUUID();

  const insertarReserva = async (hora: number): Promise<string> => {
    const id = randomUUID();
    const inicio = new Date(Date.UTC(2031, 4, 12, hora));
    const fin = new Date(Date.UTC(2031, 4, 12, hora + 1));
    await prisma.$executeRaw`
      INSERT INTO "bookings"
        ("id", "guest_phone", "court_id", "negocio_id", "start_time", "end_time",
         "total_price", "status", "updated_at")
      VALUES
        (${id}::uuid, '5492604000000', ${idCancha}::uuid, ${idNegocio}::uuid, ${inicio}, ${fin},
         1000, 'CONFIRMED'::"BookingStatus", now())`;
    return id;
  };

  const slugPropio = `prueba-${idNegocio.slice(0, 8)}`;

  const leerPolitica = async (slug: string): Promise<string | null | undefined> => {
    const filas = await prisma.$queryRaw<FilaPolitica[]>`
      SELECT "politica_cobro"::text AS politica_cobro FROM "negocios" WHERE "slug" = ${slug}`;
    return filas[0]?.politica_cobro;
  };

  const leerCobro = async (idReserva: string): Promise<FilaCobro | undefined> => {
    const filas = await prisma.$queryRaw<FilaCobro[]>`
      SELECT "politica_cobro"::text AS politica_cobro,
             "medio_cobro_lugar"::text AS medio_cobro_lugar,
             "cobrado_en_lugar_en"
      FROM "bookings" WHERE "id" = ${idReserva}::uuid`;
    return filas[0];
  };

  beforeAll(async () => {
    // Alta sin indicar la política: el valor lo pone la base.
    await prisma.$executeRaw`
      INSERT INTO "negocios" ("id", "nombre", "slug")
      VALUES (${idNegocio}::uuid, 'Negocio de cobro', ${slugPropio})`;
    await prisma.$executeRaw`
      INSERT INTO "complexes" ("id", "name", "address", "negocio_id")
      VALUES (${idComplejo}::uuid, 'Complejo de cobro', 'Calle 1', ${idNegocio}::uuid)`;
    await prisma.$executeRaw`
      INSERT INTO "courts" ("id", "complex_id", "name", "sport", "surface", "price_per_slot")
      VALUES (${idCancha}::uuid, ${idComplejo}::uuid, 'Cancha de cobro', 'PADEL', 'CEMENTO', 1000)`;
  });

  afterAll(async () => {
    await borrarNegocioDePrueba(idNegocio);
  });

  it.each([
    ["nuevo", slugPropio],
    ["existente (principal)", "principal"],
  ])("un negocio %s queda en SENA (NEG-001, NEG-024)", async (_caso, slug) => {
    expect(await leerPolitica(slug)).toBe("SENA");
  });

  it("los ayudantes crean un negocio con la política indicada y la cambian sin tocar otro", async () => {
    const negocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    try {
      expect(await leerPolitica(negocio.slug)).toBe("EN_EL_LUGAR");

      await fijarPoliticaDeCobro(negocio.id, "TOTAL_ONLINE");

      expect(await leerPolitica(negocio.slug)).toBe("TOTAL_ONLINE");
      expect(await leerPolitica(slugPropio)).toBe("SENA");
    } finally {
      await borrarNegocioDePrueba(negocio.id);
    }
  });

  it("una reserva insertada sin las columnas nuevas las tiene nulas", async () => {
    const idReserva = await insertarReserva(8);

    expect(await leerCobro(idReserva)).toEqual({
      politica_cobro: null,
      medio_cobro_lugar: null,
      cobrado_en_lugar_en: null,
    });
  });

  it("acepta el medio y el instante del cobro en el lugar juntos", async () => {
    const idReserva = await insertarReserva(10);
    const instante = new Date("2031-05-12T11:05:00.000Z");

    await prisma.$executeRaw`
      UPDATE "bookings"
      SET "medio_cobro_lugar" = 'EFECTIVO'::"MedioCobro", "cobrado_en_lugar_en" = ${instante}
      WHERE "id" = ${idReserva}::uuid`;

    expect(await leerCobro(idReserva)).toEqual({
      politica_cobro: null,
      medio_cobro_lugar: "EFECTIVO",
      cobrado_en_lugar_en: instante,
    });
  });

  it("rechaza un medio de cobro sin instante", async () => {
    const idReserva = await insertarReserva(12);

    await expect(
      prisma.$executeRaw`
        UPDATE "bookings" SET "medio_cobro_lugar" = 'MERCADOPAGO'::"MedioCobro"
        WHERE "id" = ${idReserva}::uuid`,
    ).rejects.toThrow(/bookings_cobro_en_lugar_coherente/);
  });

  it("rechaza un instante de cobro sin medio", async () => {
    const idReserva = await insertarReserva(14);

    await expect(
      prisma.$executeRaw`
        UPDATE "bookings" SET "cobrado_en_lugar_en" = now() WHERE "id" = ${idReserva}::uuid`,
    ).rejects.toThrow(/bookings_cobro_en_lugar_coherente/);
  });

  it("bookings_sin_solapamiento sigue vigente", async () => {
    await insertarReserva(16);

    await expect(insertarReserva(16)).rejects.toThrow(/bookings_sin_solapamiento/);
  });
});
