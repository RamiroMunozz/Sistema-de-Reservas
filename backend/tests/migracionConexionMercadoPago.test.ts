import { createHash, randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import { borrarNegocioDePrueba, crearNegocioDePrueba } from "./ayudantes/negociosDePrueba.js";

// Solo corre contra una base descartable con la migración 20261130120000_conexion_mercadopago aplicada:
// escribe y borra filas. Usa SQL directo para probar las restricciones sin pasar por el servicio.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

type EstadoConexion = "CONECTADA" | "REVOCADA" | "DESCONECTADA";

const hashDe = (texto: string): string => createHash("sha256").update(texto).digest("hex");

describe.skipIf(!URL_BASE_DE_PRUEBA)(
  "Migración de la conexión de Mercado Pago (base descartable)",
  () => {
    const idsNegocios: string[] = [];

    const nuevoNegocio = async (): Promise<string> => {
      const negocio = await crearNegocioDePrueba();
      idsNegocios.push(negocio.id);
      return negocio.id;
    };

    // Inserta una conexión. Con `conTokens` guarda los tres campos; sin él, los tres nulos.
    const insertarConexion = async (
      idNegocio: string,
      estado: EstadoConexion,
      conTokens: boolean,
      mpUserId = "100200300",
    ): Promise<void> => {
      const id = randomUUID();
      const acceso = conTokens ? "v1.iv.etiqueta.acceso" : null;
      const refresco = conTokens ? "v1.iv.etiqueta.refresco" : null;
      const venceEn = conTokens ? new Date("2031-06-01T12:00:00.000Z") : null;
      await prisma.$executeRaw`
        INSERT INTO "conexiones_mercadopago"
          ("id", "negocio_id", "estado", "mp_user_id", "access_token_cifrado",
           "refresh_token_cifrado", "vence_en", "conectado_en", "updated_at")
        VALUES
          (${id}::uuid, ${idNegocio}::uuid, ${estado}::"EstadoConexionMercadoPago", ${mpUserId},
           ${acceso}, ${refresco}, ${venceEn}, now(), now())`;
    };

    const insertarEstadoOAuth = async (idNegocio: string, hashEstado: string): Promise<void> => {
      await prisma.$executeRaw`
        INSERT INTO "estados_oauth_mercadopago" ("id", "hash_estado", "negocio_id", "vence_en")
        VALUES (${randomUUID()}::uuid, ${hashEstado}, ${idNegocio}::uuid,
                ${new Date("2031-06-01T12:10:00.000Z")})`;
    };

    const contar = async (tabla: "conexiones_mercadopago" | "estados_oauth_mercadopago", idNegocio: string): Promise<number> => {
      const filas =
        tabla === "conexiones_mercadopago"
          ? await prisma.$queryRaw<{ total: bigint }[]>`
              SELECT count(*) AS total FROM "conexiones_mercadopago" WHERE "negocio_id" = ${idNegocio}::uuid`
          : await prisma.$queryRaw<{ total: bigint }[]>`
              SELECT count(*) AS total FROM "estados_oauth_mercadopago" WHERE "negocio_id" = ${idNegocio}::uuid`;
      return Number(filas[0]?.total);
    };

    const mensajeDelError = async (accion: Promise<void>): Promise<string> => {
      const error: unknown = await accion.then(
        () => undefined,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(Error);
      return (error as Error).message;
    };

    afterAll(async () => {
      for (const idNegocio of idsNegocios) {
        await borrarNegocioDePrueba(idNegocio);
      }
      await prisma.$disconnect();
    });

    it.each([["conexiones_mercadopago"], ["estados_oauth_mercadopago"]])(
      "la tabla %s existe (NEG-013)",
      async (tabla) => {
        const filas = await prisma.$queryRaw<{ table_name: string }[]>`
          SELECT "table_name" FROM information_schema.tables
          WHERE table_schema = 'public' AND "table_name" = ${tabla}`;
        expect(filas).toEqual([{ table_name: tabla }]);
      },
    );

    it("el CHECK acepta CONECTADA con tokens y vencimiento (NEG-013)", async () => {
      const idNegocio = await nuevoNegocio();
      await expect(insertarConexion(idNegocio, "CONECTADA", true)).resolves.toBeUndefined();
    });

    it.each([["DESCONECTADA"], ["REVOCADA"]] as const)(
      "el CHECK acepta %s sin tokens ni vencimiento (NEG-013)",
      async (estado) => {
        const idNegocio = await nuevoNegocio();
        await expect(insertarConexion(idNegocio, estado, false)).resolves.toBeUndefined();
      },
    );

    it("el CHECK rechaza CONECTADA sin tokens (NEG-013)", async () => {
      const idNegocio = await nuevoNegocio();

      const mensaje = await mensajeDelError(insertarConexion(idNegocio, "CONECTADA", false));

      expect(mensaje).toContain("conexiones_mercadopago_tokens_segun_estado");
      expect(await contar("conexiones_mercadopago", idNegocio)).toBe(0);
    });

    it.each([["DESCONECTADA"], ["REVOCADA"]] as const)(
      "el CHECK rechaza %s con tokens (NEG-013)",
      async (estado) => {
        const idNegocio = await nuevoNegocio();

        const mensaje = await mensajeDelError(insertarConexion(idNegocio, estado, true));

        expect(mensaje).toContain("conexiones_mercadopago_tokens_segun_estado");
        expect(await contar("conexiones_mercadopago", idNegocio)).toBe(0);
      },
    );

    it("negocio_id es único: la segunda conexión del mismo negocio se rechaza (NEG-013, conexión única)", async () => {
      const idNegocio = await nuevoNegocio();
      await insertarConexion(idNegocio, "CONECTADA", true);

      const mensaje = await mensajeDelError(insertarConexion(idNegocio, "DESCONECTADA", false));

      expect(mensaje).toMatch(/unique|duplicate|23505/i);
      expect(await contar("conexiones_mercadopago", idNegocio)).toBe(1);
    });

    it("no hay unicidad sobre mp_user_id: dos negocios con la misma cuenta se guardan (NEG-013, D12)", async () => {
      const idNegocioA = await nuevoNegocio();
      const idNegocioB = await nuevoNegocio();

      await insertarConexion(idNegocioA, "CONECTADA", true, "555000111");
      await expect(
        insertarConexion(idNegocioB, "CONECTADA", true, "555000111"),
      ).resolves.toBeUndefined();

      expect(await contar("conexiones_mercadopago", idNegocioA)).toBe(1);
      expect(await contar("conexiones_mercadopago", idNegocioB)).toBe(1);
    });

    it("borrar el negocio borra su conexión y sus state (NEG-013)", async () => {
      const idNegocio = await nuevoNegocio();
      await insertarConexion(idNegocio, "CONECTADA", true);
      await insertarEstadoOAuth(idNegocio, hashDe(`estado-${idNegocio}`));
      expect(await contar("conexiones_mercadopago", idNegocio)).toBe(1);
      expect(await contar("estados_oauth_mercadopago", idNegocio)).toBe(1);

      await prisma.$executeRaw`DELETE FROM "negocios" WHERE "id" = ${idNegocio}::uuid`;

      expect(await contar("conexiones_mercadopago", idNegocio)).toBe(0);
      expect(await contar("estados_oauth_mercadopago", idNegocio)).toBe(0);
    });

    it("hash_estado es único: el mismo hash en dos filas se rechaza (NEG-017)", async () => {
      const idNegocioA = await nuevoNegocio();
      const idNegocioB = await nuevoNegocio();
      const hashCompartido = hashDe(`compartido-${idNegocioA}`);
      await insertarEstadoOAuth(idNegocioA, hashCompartido);

      const mensaje = await mensajeDelError(insertarEstadoOAuth(idNegocioB, hashCompartido));

      expect(mensaje).toMatch(/unique|duplicate|23505/i);
      expect(await contar("estados_oauth_mercadopago", idNegocioB)).toBe(0);
    });

    it("el negocio principal no tiene fila de conexión tras la migración (NEG-013, D5)", async () => {
      const filas = await prisma.$queryRaw<{ total: bigint }[]>`
        SELECT count(*) AS total
        FROM "conexiones_mercadopago" c
        JOIN "negocios" n ON n."id" = c."negocio_id"
        WHERE n."slug" = 'principal'`;
      expect(Number(filas[0]?.total)).toBe(0);
    });

    it("la migración conserva las restricciones manuales vigentes", async () => {
      const filas = await prisma.$queryRaw<{ conname: string }[]>`
        SELECT "conname" FROM pg_constraint
        WHERE "conname" IN (
          'bookings_sin_solapamiento', 'bookings_horario_valido',
          'users_un_dueno_por_negocio', 'users_negocio_segun_rol',
          'conexiones_mercadopago_tokens_segun_estado')
        ORDER BY "conname"`;
      expect(filas.map((fila) => fila.conname)).toEqual([
        "bookings_horario_valido",
        "bookings_sin_solapamiento",
        "conexiones_mercadopago_tokens_segun_estado",
        "users_negocio_segun_rol",
        "users_un_dueno_por_negocio",
      ]);
    });
  },
);
