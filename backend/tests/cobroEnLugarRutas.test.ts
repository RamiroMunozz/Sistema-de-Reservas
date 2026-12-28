import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { JwtPayload } from "../src/core/config/security.js";
import { payloadDePrueba, buscarDuenoActivo } from "./ayudantes/tokens.js";

// Ruta del cobro en el lugar (PAG-030, PAG-031): control de acceso y validación del pedido, sin base.
// Ninguno de estos pedidos debe llegar a la base: Prisma se simula para comprobarlo.

const { buscarReserva, ejecutarEnTransaccion } = vi.hoisted(() => ({
  buscarReserva: vi.fn(),
  ejecutarEnTransaccion: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    booking: { findFirst: buscarReserva },
    user: { findUnique: buscarDuenoActivo },
    $transaction: ejecutarEnTransaccion,
  },
}));

const { default: app } = await import("../src/app.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";

const rutaCobro = (idReserva: string) => `/api/v1/bookings/admin/${idReserva}/cobro`;

const conToken = (payload: JwtPayload) => ({
  Authorization: `Bearer ${jwt.sign(payload, SECRETO_DE_PRUEBA)}`,
});
const dueno = () => conToken(payloadDePrueba("DUENO", randomUUID()));

const sinPermiso: { rol: string; payload: JwtPayload }[] = [
  { rol: "JUGADOR", payload: payloadDePrueba("JUGADOR", randomUUID()) },
  { rol: "SUPER_ADMIN", payload: { userId: randomUUID(), role: "SUPER_ADMIN" } },
];

const noTocoLaBase = () => {
  expect(buscarReserva).not.toHaveBeenCalled();
  expect(ejecutarEnTransaccion).not.toHaveBeenCalled();
};

describe("Ruta del cobro en el lugar (PAG-030, PAG-031)", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    buscarReserva.mockReset();
    ejecutarEnTransaccion.mockReset();
  });

  describe("control de acceso", () => {
    it("sin token responde 401 y no toca la base", async () => {
      const respuesta = await request(app)
        .put(rutaCobro(randomUUID()))
        .send({ medio: "EFECTIVO" });

      expect(respuesta.status).toBe(401);
      noTocoLaBase();
    });

    it.each(sinPermiso)("$rol recibe 403 y no toca la base", async ({ payload }) => {
      const respuesta = await request(app)
        .put(rutaCobro(randomUUID()))
        .set(conToken(payload))
        .send({ medio: "EFECTIVO" });

      expect(respuesta.status).toBe(403);
      expect(respuesta.body.detail).toBe(MENSAJE_PROHIBIDO);
      noTocoLaBase();
    });
  });

  describe("validación del pedido", () => {
    it.each([
      { caso: "CASH", cuerpo: { medio: "CASH" } },
      { caso: "TRANSFER", cuerpo: { medio: "TRANSFER" } },
      { caso: "en minúsculas", cuerpo: { medio: "efectivo" } },
      { caso: "ausente", cuerpo: {} },
    ])("un medio $caso responde 400 y no registra nada", async ({ cuerpo }) => {
      const respuesta = await request(app)
        .put(rutaCobro(randomUUID()))
        .set(dueno())
        .send(cuerpo);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([
        expect.objectContaining({ field: "medio" }),
      ]);
      noTocoLaBase();
    });

    it("un identificador que no es UUID responde 400 y no registra nada", async () => {
      const respuesta = await request(app)
        .put(rutaCobro("no-es-un-uuid"))
        .set(dueno())
        .send({ medio: "EFECTIVO" });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: "id" })]);
      noTocoLaBase();
    });
  });

  // Borrar el cobro (PAG-031) rige con los mismos permisos que registrarlo.
  describe("borrado", () => {
    it("sin token responde 401 y no toca la base", async () => {
      const respuesta = await request(app).delete(rutaCobro(randomUUID()));

      expect(respuesta.status).toBe(401);
      noTocoLaBase();
    });

    it.each(sinPermiso)("$rol recibe 403 y no toca la base", async ({ payload }) => {
      const respuesta = await request(app)
        .delete(rutaCobro(randomUUID()))
        .set(conToken(payload));

      expect(respuesta.status).toBe(403);
      expect(respuesta.body.detail).toBe(MENSAJE_PROHIBIDO);
      noTocoLaBase();
    });

    it("un identificador que no es UUID responde 400 y no borra nada", async () => {
      const respuesta = await request(app).delete(rutaCobro("no-es-un-uuid")).set(dueno());

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: "id" })]);
      noTocoLaBase();
    });
  });
});
