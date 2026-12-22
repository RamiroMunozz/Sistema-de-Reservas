import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Tema del negocio en la base y en sus dos vistas de lectura (NEG-034, NEG-001, NEG-006, NEG-007, ADM-052).
// Solo corre contra la base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA_DUENO = "/api/v1/admin/negocio";
const RUTA_PUBLICA = "/api/v1/negocios";
const RUTA_ALTA = "/api/v1/plataforma/negocios";

describe.skipIf(!URL_BASE_DE_PRUEBA)("Tema del negocio", () => {
  const sufijo = randomUUID().slice(0, 8);
  const idsNegocios: string[] = [];

  const negocioNuevo = async (): Promise<NegocioDePrueba> => {
    const negocio = await crearNegocioDePrueba();
    idsNegocios.push(negocio.id);
    return negocio;
  };

  const tokenDe = (negocio: NegocioDePrueba) => ({
    Authorization: `Bearer ${firmarToken(
      SECRETO_DE_PRUEBA,
      payloadDePrueba("DUENO", randomUUID(), negocio.id),
    )}`,
  });

  // Escritura directa: solo la prueba puede dejar un negocio en un tema distinto del de partida.
  const fijarTema = (id: string, tema: string) =>
    prisma.$executeRaw`UPDATE "negocios" SET "tema" = ${tema} WHERE "id" = ${id}::uuid`;

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    const creados = await prisma.negocio.findMany({
      where: { slug: { endsWith: sufijo } },
      select: { id: true },
    });
    for (const id of [...creados.map((negocio) => negocio.id), ...idsNegocios]) {
      await borrarNegocioDePrueba(id);
    }
    await prisma.user.deleteMany({ where: { email: { endsWith: `${sufijo}@tema.test` } } });
  });

  describe("columna con valor por defecto y CHECK (NEG-034, NEG-001, NEG-007)", () => {
    it("un negocio nuevo toma el tema oscuro", async () => {
      const negocio = await negocioNuevo();

      const guardado = await prisma.negocio.findUniqueOrThrow({
        where: { id: negocio.id },
        select: { tema: true },
      });

      expect(guardado.tema).toBe("oscuro");
    });

    it("el alta por SUPER_ADMIN no pide tema y el negocio queda en oscuro", async () => {
      const slug = `tema-alta-${sufijo}`;
      const superAdmin = {
        Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, { userId: randomUUID(), role: "SUPER_ADMIN" })}`,
      };

      const respuesta = await request(app)
        .post(RUTA_ALTA)
        .set(superAdmin)
        .send({
          negocio: { nombre: `Negocio ${slug}`, slug },
          dueno: {
            email: `alta-${sufijo}@tema.test`,
            password: "Clave1234",
            firstName: "Ana",
            lastName: "Pérez",
          },
        });

      expect(respuesta.status).toBe(201);
      const guardado = await prisma.negocio.findUniqueOrThrow({
        where: { slug },
        select: { tema: true },
      });
      expect(guardado.tema).toBe("oscuro");
    });

    it("la semilla deja el negocio principal en oscuro", async () => {
      const principal = await prisma.negocio.findUniqueOrThrow({
        where: { slug: "principal" },
        select: { tema: true },
      });

      expect(principal.tema).toBe("oscuro");
    });

    it.each(["claro", "lino", "bosque-suave", "cacao", "oscuro"])(
      "la base acepta el tema %s",
      async (tema) => {
        const negocio = await negocioNuevo();

        await expect(fijarTema(negocio.id, tema)).resolves.toBe(1);
      },
    );

    it.each(["azul", "Oscuro", "bosque suave", ""])(
      "el CHECK rechaza el valor %j por una escritura directa",
      async (tema) => {
        const negocio = await negocioNuevo();

        await expect(fijarTema(negocio.id, tema)).rejects.toThrow(/negocios_tema_valido/);

        const guardado = await prisma.negocio.findUniqueOrThrow({
          where: { id: negocio.id },
          select: { tema: true },
        });
        expect(guardado.tema).toBe("oscuro");
      },
    );
  });

  describe("GET /negocios/:slug (NEG-006)", () => {
    it("un negocio nuevo informa el tema oscuro y sigue sin exponer datos internos", async () => {
      const negocio = await negocioNuevo();

      const respuesta = await request(app).get(`${RUTA_PUBLICA}/${negocio.slug}`);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        nombre: `Negocio ${negocio.slug}`,
        slug: negocio.slug,
        politicaCobro: "SENA",
        tema: "oscuro",
      });
    });

    it("un negocio con otro tema lo informa", async () => {
      const negocio = await negocioNuevo();
      await fijarTema(negocio.id, "lino");

      const respuesta = await request(app).get(`${RUTA_PUBLICA}/${negocio.slug}`);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.tema).toBe("lino");
    });

    it("una dirección anterior informa el slug y el tema del negocio vigente", async () => {
      const negocio = await negocioNuevo();
      await fijarTema(negocio.id, "cacao");
      const anterior = `tema-ant-${sufijo}`;
      await prisma.direccionAnteriorNegocio.create({
        data: { negocioId: negocio.id, slug: anterior },
      });

      const respuesta = await request(app).get(`${RUTA_PUBLICA}/${anterior}`);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        nombre: `Negocio ${negocio.slug}`,
        slug: negocio.slug,
        politicaCobro: "SENA",
        tema: "cacao",
      });
    });

    it("un slug inexistente responde 404 sin tema", async () => {
      const respuesta = await request(app).get(`${RUTA_PUBLICA}/no-existe-${sufijo}`);

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.detail).toBe("Negocio no encontrado.");
      expect(JSON.stringify(respuesta.body)).not.toContain("tema");
    });
  });

  describe("GET /admin/negocio (ADM-052)", () => {
    it("informa el tema oscuro de un negocio nuevo, con el cuerpo exacto", async () => {
      const negocio = await negocioNuevo();

      const respuesta = await request(app).get(RUTA_DUENO).set(tokenDe(negocio));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        nombre: `Negocio ${negocio.slug}`,
        slug: negocio.slug,
        direccionesAnteriores: [],
        tema: "oscuro",
      });
    });

    it("informa el tema lino de un negocio que lo tiene", async () => {
      const negocio = await negocioNuevo();
      await fijarTema(negocio.id, "lino");

      const respuesta = await request(app).get(RUTA_DUENO).set(tokenDe(negocio));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        nombre: `Negocio ${negocio.slug}`,
        slug: negocio.slug,
        direccionesAnteriores: [],
        tema: "lino",
      });
    });
  });
});
