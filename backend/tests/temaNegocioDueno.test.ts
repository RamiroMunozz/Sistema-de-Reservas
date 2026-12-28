import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { JwtPayload } from "../src/core/config/security.js";
import { esTemaNegocio, temaDeLaBase } from "../src/modules/negocios/tema.js";
import { ID_NEGOCIO_DE_PRUEBA, payloadDePrueba, buscarDuenoActivo } from "./ayudantes/tokens.js";

const { actualizarNegocio } = vi.hoisted(() => ({ actualizarNegocio: vi.fn() }));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    negocio: { update: actualizarNegocio },
    user: { findUnique: buscarDuenoActivo },
  },
}));

const { default: app } = await import("../src/app.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/admin/tema";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";
const MENSAJE_TEMA = "El tema debe ser oscuro, claro, lino, bosque-suave o cacao";
const TEMAS = ["oscuro", "claro", "lino", "bosque-suave", "cacao"];
const ID_OTRO_NEGOCIO = randomUUID();

const conToken = (payload: JwtPayload) => ({
  Authorization: `Bearer ${jwt.sign(payload, SECRETO_DE_PRUEBA)}`,
});
const dueno = () => conToken(payloadDePrueba("DUENO", randomUUID()));

const sinPermiso: { rol: string; payload: JwtPayload }[] = [
  { rol: "JUGADOR", payload: payloadDePrueba("JUGADOR", randomUUID()) },
  { rol: "SUPER_ADMIN", payload: { userId: randomUUID(), role: "SUPER_ADMIN" } },
];

describe("Tema del negocio del dueño (ADM-061)", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    actualizarNegocio.mockReset();
    actualizarNegocio.mockImplementation(async ({ data }: { data: { tema: string } }) => ({
      tema: data.tema,
    }));
  });

  describe("control de acceso", () => {
    it("sin token o con un token inválido responde 401 y no toca la base", async () => {
      const sinToken = await request(app).patch(RUTA).send({ tema: "lino" });
      const invalido = await request(app)
        .patch(RUTA)
        .set({ Authorization: "Bearer no-es-un-token" })
        .send({ tema: "lino" });

      expect(sinToken.status).toBe(401);
      expect(invalido.status).toBe(401);
      expect(actualizarNegocio).not.toHaveBeenCalled();
    });

    it.each(sinPermiso)("con $rol responde 403 y no toca la base", async ({ payload }) => {
      const respuesta = await request(app).patch(RUTA).set(conToken(payload)).send({ tema: "lino" });

      expect(respuesta.status).toBe(403);
      expect(respuesta.body.detail).toBe(MENSAJE_PROHIBIDO);
      expect(actualizarNegocio).not.toHaveBeenCalled();
    });
  });

  describe("PATCH", () => {
    it.each(TEMAS)("acepta %s y responde 200 con el tema guardado", async (tema) => {
      const respuesta = await request(app).patch(RUTA).set(dueno()).send({ tema });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ tema });
    });

    it("descarta los campos ajenos y escribe solo el tema del negocio del token", async () => {
      const respuesta = await request(app)
        .patch(RUTA)
        .query({ negocioId: ID_OTRO_NEGOCIO })
        .set(dueno())
        .send({
          tema: "lino",
          nombre: "Otro nombre",
          slug: "otro-slug",
          activo: false,
          politicaCobro: "EN_EL_LUGAR",
          id: ID_OTRO_NEGOCIO,
          negocioId: ID_OTRO_NEGOCIO,
        });

      expect(respuesta.status).toBe(200);
      expect(actualizarNegocio).toHaveBeenCalledWith({
        where: { id: ID_NEGOCIO_DE_PRUEBA },
        data: { tema: "lino" },
        select: { tema: true },
      });
    });

    it("un negocio del token que ya no existe responde 404 sin detalle interno", async () => {
      actualizarNegocio.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("No encontrado", {
          code: "P2025",
          clientVersion: Prisma.prismaVersion.client,
        }),
      );

      const respuesta = await request(app).patch(RUTA).set(dueno()).send({ tema: "claro" });

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.detail).toBe("Negocio no encontrado.");
      expect(JSON.stringify(respuesta.body)).not.toContain("P2025");
    });

    it.each([
      { descripcion: "un valor ajeno", cuerpo: { tema: "azul" } },
      { descripcion: "un valor con mayúscula", cuerpo: { tema: "Oscuro" } },
      { descripcion: "un valor con espacio", cuerpo: { tema: "bosque suave" } },
      { descripcion: "un texto vacío", cuerpo: { tema: "" } },
      { descripcion: "un número", cuerpo: { tema: 1 } },
      { descripcion: "un cuerpo vacío", cuerpo: {} },
      { descripcion: "un cuerpo solo con nombre", cuerpo: { nombre: "Otro nombre" } },
    ])("responde 400 con errors ante $descripcion y no escribe", async ({ cuerpo }) => {
      const respuesta = await request(app).patch(RUTA).set(dueno()).send(cuerpo);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([{ field: "tema", message: MENSAJE_TEMA }]);
      expect(actualizarNegocio).not.toHaveBeenCalled();
    });
  });
});

describe("Lista blanca del tema (NEG-034)", () => {
  it.each(TEMAS)("reconoce %s y lo devuelve sin cambios", (tema) => {
    expect(esTemaNegocio(tema)).toBe(true);
    expect(temaDeLaBase(tema)).toBe(tema);
  });

  it.each(["azul", "Oscuro", "bosque suave", ""])(
    "no reconoce %j y usa el tema por defecto como respaldo",
    (valor) => {
      expect(esTemaNegocio(valor)).toBe(false);
      expect(temaDeLaBase(valor)).toBe("oscuro");
    },
  );

  it("no reconoce un valor que no es texto", () => {
    expect(esTemaNegocio(1)).toBe(false);
  });
});
