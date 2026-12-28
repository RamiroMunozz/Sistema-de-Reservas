import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearDuenoDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Serialización de las escrituras de slugs (NEG-027): altas y cambios del dueño a la vez. Solo corre contra
// la base descartable. Cada escenario se repite varias veces para dar la oportunidad a la carrera.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA_NEGOCIO = "/api/v1/admin/negocio";
const RUTA_ALTA = "/api/v1/plataforma/negocios";
const MENSAJE_EN_USO = "Esa dirección ya está en uso.";
const MENSAJE_ALTA_EN_USO = "El slug ya está en uso.";
const REPETICIONES = 5;

describe.skipIf(!URL_BASE_DE_PRUEBA)("Concurrencia de slugs", () => {
  const sufijo = randomUUID().slice(0, 8);
  const idsNegocios: string[] = [];
  let contador = 0;

  const slugLibre = (etiqueta: string) => `cs-${sufijo}-${etiqueta}-${(contador += 1)}`;

  type NegocioConDueno = NegocioDePrueba & { idDueno: string };

  const tokenDeDueno = (negocio: NegocioConDueno) => ({
    Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("DUENO", negocio.idDueno, negocio.id))}`,
  });

  const tokenSuperAdmin = () => ({
    Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, { userId: randomUUID(), role: "SUPER_ADMIN" })}`,
  });

  const negocioNuevo = async (): Promise<NegocioConDueno> => {
    const negocio = await crearNegocioDePrueba();
    idsNegocios.push(negocio.id);
    return { ...negocio, idDueno: await crearDuenoDePrueba(negocio.id) };
  };

  const cambiarSlug = (negocio: NegocioConDueno, slug: string) =>
    request(app).patch(RUTA_NEGOCIO).set(tokenDeDueno(negocio)).send({ slug });

  const estados = (...respuestas: { status: number }[]) => respuestas.map((r) => r.status).sort();

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    const creados = await prisma.negocio.findMany({
      where: { slug: { endsWith: sufijo } },
      select: { id: true },
    });
    for (const id of [...idsNegocios, ...creados.map((n) => n.id)]) {
      await borrarNegocioDePrueba(id);
    }
    await prisma.user.deleteMany({ where: { email: { endsWith: `${sufijo}@concurrencia.test` } } });
  });

  it("dos dueños piden a la vez el mismo slug libre: uno 200, uno 409 y el slug es vigente de uno solo", async () => {
    for (let i = 0; i < REPETICIONES; i += 1) {
      const a = await negocioNuevo();
      const b = await negocioNuevo();
      const deseado = slugLibre("libre");

      const [deA, deB] = await Promise.all([cambiarSlug(a, deseado), cambiarSlug(b, deseado)]);

      expect(estados(deA, deB)).toEqual([200, 409]);
      const perdedora = deA.status === 409 ? deA : deB;
      expect(perdedora.body.detail).toBe(MENSAJE_EN_USO);
      expect(await prisma.negocio.count({ where: { slug: deseado } })).toBe(1);
      expect(await prisma.direccionAnteriorNegocio.count({ where: { slug: deseado } })).toBe(0);
    }
  });

  it("un alta y un cambio de dirección al mismo slug: una sola operación tiene éxito y la otra 409", async () => {
    for (let i = 0; i < REPETICIONES; i += 1) {
      const dueno = await negocioNuevo();
      const deseado = slugLibre("alta");
      const correo = `alta-${i}-${sufijo}@concurrencia.test`;

      const [alta, cambio] = await Promise.all([
        request(app)
          .post(RUTA_ALTA)
          .set(tokenSuperAdmin())
          .send({
            negocio: { nombre: `Negocio ${deseado}`, slug: deseado },
            dueno: {
              email: correo,
              password: "Clave1234",
              firstName: "Ana",
              lastName: "Pérez",
              phone: "5491155551234",
            },
            complejo: { nombre: "Complejo Central", direccion: "Calle Falsa 123" },
          }),
        cambiarSlug(dueno, deseado),
      ]);

      expect(await prisma.negocio.count({ where: { slug: deseado } })).toBe(1);
      if (alta.status === 409) {
        expect(alta.body.detail).toBe(MENSAJE_ALTA_EN_USO);
        expect(cambio.status).toBe(200);
        expect(await prisma.user.count({ where: { email: correo } })).toBe(0);
      } else {
        expect(alta.status).toBe(201);
        expect(cambio.status).toBe(409);
        expect(cambio.body.detail).toBe(MENSAJE_EN_USO);
      }
    }
  });

  it("un dueño cambia su slug mientras otro pide el anterior: el pedido del otro es 409 y el slug no es vigente de dos", async () => {
    for (let i = 0; i < REPETICIONES; i += 1) {
      const a = await negocioNuevo();
      const b = await negocioNuevo();
      const nuevoDeA = slugLibre("a2");

      const [deA, deB] = await Promise.all([cambiarSlug(a, nuevoDeA), cambiarSlug(b, a.slug)]);

      expect(deA.status).toBe(200);
      expect(deB.status).toBe(409);
      expect(deB.body.detail).toBe(MENSAJE_EN_USO);
      expect(await prisma.negocio.count({ where: { slug: a.slug } })).toBe(0);
      expect((await prisma.negocio.findUniqueOrThrow({ where: { id: b.id } })).slug).toBe(b.slug);
    }
  });

  it("dos cambios del mismo negocio a la vez: ambos 200 y cada dirección figura una sola vez", async () => {
    for (let i = 0; i < REPETICIONES; i += 1) {
      const negocio = await negocioNuevo();
      const primero = slugLibre("b");
      const segundo = slugLibre("c");

      const [haciaPrimero, haciaSegundo] = await Promise.all([
        cambiarSlug(negocio, primero),
        cambiarSlug(negocio, segundo),
      ]);

      expect(estados(haciaPrimero, haciaSegundo)).toEqual([200, 200]);
      const vigente = (await prisma.negocio.findUniqueOrThrow({ where: { id: negocio.id } })).slug;
      expect([primero, segundo]).toContain(vigente);
      const intermedio = vigente === primero ? segundo : primero;
      const anteriores = (
        await prisma.direccionAnteriorNegocio.findMany({
          where: { negocioId: negocio.id },
          select: { slug: true },
        })
      )
        .map((direccion) => direccion.slug)
        .sort();
      expect(anteriores).toEqual([negocio.slug, intermedio].sort());
    }
  });
});
