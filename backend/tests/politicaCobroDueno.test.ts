import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { JwtPayload } from "../src/core/config/security.js";
import { ID_NEGOCIO_DE_PRUEBA, payloadDePrueba, buscarDuenoActivo } from "./ayudantes/tokens.js";

const { buscarNegocio, actualizarNegocio } = vi.hoisted(() => ({
  buscarNegocio: vi.fn(),
  actualizarNegocio: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    negocio: { findUniqueOrThrow: buscarNegocio, update: actualizarNegocio },
    user: { findUnique: buscarDuenoActivo },
  },
}));

const { default: app } = await import("../src/app.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/admin/politica-cobro";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";
const ID_OTRO_NEGOCIO = randomUUID();

const conToken = (payload: JwtPayload) => ({
  Authorization: `Bearer ${jwt.sign(payload, SECRETO_DE_PRUEBA)}`,
});
const dueno = () => conToken(payloadDePrueba("DUENO", randomUUID()));

const sinPermiso: { rol: string; payload: JwtPayload }[] = [
  { rol: "JUGADOR", payload: payloadDePrueba("JUGADOR", randomUUID()) },
  { rol: "SUPER_ADMIN", payload: { userId: randomUUID(), role: "SUPER_ADMIN" } },
];

describe("Política de cobro del negocio del dueño (ADM-023)", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    buscarNegocio.mockReset();
    actualizarNegocio.mockReset();
    buscarNegocio.mockResolvedValue({ politicaCobro: "SENA" });
    actualizarNegocio.mockImplementation(
      async ({ data }: { data: { politicaCobro: string } }) => ({
        politicaCobro: data.politicaCobro,
      }),
    );
  });

  describe("control de acceso", () => {
    it("sin token, GET y PATCH reciben 401 y no tocan la base", async () => {
      const lectura = await request(app).get(RUTA);
      const escritura = await request(app).patch(RUTA).send({ politicaCobro: "EN_EL_LUGAR" });

      expect(lectura.status).toBe(401);
      expect(escritura.status).toBe(401);
      expect(buscarNegocio).not.toHaveBeenCalled();
      expect(actualizarNegocio).not.toHaveBeenCalled();
    });

    it.each(sinPermiso)("con $rol, GET y PATCH reciben 403 y no tocan la base", async ({ payload }) => {
      const lectura = await request(app).get(RUTA).set(conToken(payload));
      const escritura = await request(app)
        .patch(RUTA)
        .set(conToken(payload))
        .send({ politicaCobro: "EN_EL_LUGAR" });

      expect(lectura.status).toBe(403);
      expect(lectura.body.detail).toBe(MENSAJE_PROHIBIDO);
      expect(escritura.status).toBe(403);
      expect(escritura.body.detail).toBe(MENSAJE_PROHIBIDO);
      expect(buscarNegocio).not.toHaveBeenCalled();
      expect(actualizarNegocio).not.toHaveBeenCalled();
    });
  });

  describe("GET", () => {
    it.each(["SENA", "EN_EL_LUGAR"])("responde 200 con la política vigente (%s)", async (politica) => {
      buscarNegocio.mockResolvedValue({ politicaCobro: politica });

      const respuesta = await request(app).get(RUTA).set(dueno());

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ politicaCobro: politica });
    });

    it("lee el negocio del token, no uno enviado por el cliente", async () => {
      const respuesta = await request(app)
        .get(RUTA)
        .query({ negocioId: ID_OTRO_NEGOCIO })
        .set(dueno());

      expect(respuesta.status).toBe(200);
      expect(buscarNegocio).toHaveBeenCalledWith({
        where: { id: ID_NEGOCIO_DE_PRUEBA },
        select: { politicaCobro: true },
      });
    });

    it("un negocio del token que ya no existe responde 404", async () => {
      buscarNegocio.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("No encontrado", {
          code: "P2025",
          clientVersion: Prisma.prismaVersion.client,
        }),
      );

      const respuesta = await request(app).get(RUTA).set(dueno());

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.detail).toBe("Negocio no encontrado.");
    });
  });

  describe("PATCH", () => {
    it.each(["TOTAL_ONLINE", "SENA", "EN_EL_LUGAR"])(
      "acepta %s y responde 200 con el valor guardado",
      async (politica) => {
        const respuesta = await request(app)
          .patch(RUTA)
          .set(dueno())
          .send({ politicaCobro: politica });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body).toEqual({ politicaCobro: politica });
      },
    );

    it("escribe solo en el negocio del token aunque el cuerpo traiga otro identificador", async () => {
      const respuesta = await request(app)
        .patch(RUTA)
        .set(dueno())
        .send({ politicaCobro: "EN_EL_LUGAR", id: ID_OTRO_NEGOCIO, negocioId: ID_OTRO_NEGOCIO });

      expect(respuesta.status).toBe(200);
      expect(actualizarNegocio).toHaveBeenCalledWith({
        where: { id: ID_NEGOCIO_DE_PRUEBA },
        data: { politicaCobro: "EN_EL_LUGAR" },
        select: { politicaCobro: true },
      });
    });

    // Resguardo sobre el comportamiento de T1c: el negocio sale del token, así que no hay uno ajeno que pedir.
    it("un negocio del token que ya no existe responde 404 sin detalle interno", async () => {
      actualizarNegocio.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError("No encontrado", {
          code: "P2025",
          clientVersion: Prisma.prismaVersion.client,
        }),
      );

      const respuesta = await request(app)
        .patch(RUTA)
        .set(dueno())
        .send({ politicaCobro: "TOTAL_ONLINE" });

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.detail).toBe("Negocio no encontrado.");
      expect(JSON.stringify(respuesta.body)).not.toContain("P2025");
    });

    it.each([
      { descripcion: "un valor ajeno", cuerpo: { politicaCobro: "AL_CONTADO" } },
      { descripcion: "un valor en minúsculas", cuerpo: { politicaCobro: "sena" } },
      { descripcion: "un valor nulo", cuerpo: { politicaCobro: null } },
      { descripcion: "un cuerpo sin política", cuerpo: {} },
    ])("responde 400 con errors ante $descripcion y no escribe", async ({ cuerpo }) => {
      const respuesta = await request(app).patch(RUTA).set(dueno()).send(cuerpo);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([
        {
          field: "politicaCobro",
          message: "La política de cobro debe ser TOTAL_ONLINE, SENA o EN_EL_LUGAR",
        },
      ]);
      expect(actualizarNegocio).not.toHaveBeenCalled();
    });
  });
});
