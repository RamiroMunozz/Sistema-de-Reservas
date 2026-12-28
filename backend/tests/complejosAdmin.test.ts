import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { JwtPayload } from "../src/core/config/security.js";
import { ID_NEGOCIO_DE_PRUEBA, payloadDePrueba, buscarDuenoActivo } from "./ayudantes/tokens.js";

const { buscarComplejos } = vi.hoisted(() => ({ buscarComplejos: vi.fn() }));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    complex: { findMany: buscarComplejos },
    user: { findUnique: buscarDuenoActivo },
  },
}));

const { default: app } = await import("../src/app.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/admin/complexes";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";

const conToken = (payload: JwtPayload) => ({
  Authorization: `Bearer ${jwt.sign(payload, SECRETO_DE_PRUEBA)}`,
});

describe("GET /admin/complexes: matriz de roles (ADM-019)", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    buscarComplejos.mockReset();
    buscarComplejos.mockResolvedValue([]);
  });

  it("sin token recibe 401", async () => {
    const respuesta = await request(app).get(RUTA);

    expect(respuesta.status).toBe(401);
    expect(buscarComplejos).not.toHaveBeenCalled();
  });

  it.each([
    { rol: "JUGADOR", payload: payloadDePrueba("JUGADOR", randomUUID()) },
    { rol: "SUPER_ADMIN", payload: { userId: randomUUID(), role: "SUPER_ADMIN" } as JwtPayload },
  ])("$rol recibe 403 sin consultar la base", async ({ payload }) => {
    const respuesta = await request(app).get(RUTA).set(conToken(payload));

    expect(respuesta.status).toBe(403);
    expect(respuesta.body.detail).toBe(MENSAJE_PROHIBIDO);
    expect(buscarComplejos).not.toHaveBeenCalled();
  });

  it("un DUENO recibe 200 y la consulta filtra por el negocio firmado en su token", async () => {
    const respuesta = await request(app)
      .get(RUTA)
      .set(conToken(payloadDePrueba("DUENO", randomUUID())));

    expect(respuesta.status).toBe(200);
    expect(buscarComplejos).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { negocioId: ID_NEGOCIO_DE_PRUEBA },
        orderBy: { createdAt: "asc" },
      }),
    );
  });
});

describe("GET /admin/complexes: canchas del panel (CAN-016)", () => {
  const complejo = { id: randomUUID(), name: "Complejo", address: "Calle", depositPercent: 30 };
  const canchaActiva = { id: randomUUID(), name: "Cancha 1", isActive: true };
  const canchaInactiva = { id: randomUUID(), name: "Cancha 2", isActive: false };
  // Filas guardadas: llegan de la base con `Date` en las horas y salen como `HH:MM` (ADM-046).
  const filaDelViernes = {
    dayOfWeek: 5,
    openTime: new Date("1970-01-01T18:00:00.000Z"),
    closeTime: new Date("1970-01-01T01:00:00.000Z"),
    slotDurationMinutes: 60,
  };
  const vistaDelViernes = { dayOfWeek: 5, openTime: "18:00", closeTime: "01:00", slotDurationMinutes: 60 };

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    buscarComplejos.mockReset();
    buscarComplejos.mockResolvedValue([
      {
        ...complejo,
        courts: [
          { ...canchaActiva, _count: { bookings: 2 }, schedules: [filaDelViernes] },
          { ...canchaInactiva, _count: { bookings: 0 }, schedules: [] },
        ],
      },
    ]);
  });

  const consultar = () =>
    request(app)
      .get(RUTA)
      .set(conToken(payloadDePrueba("DUENO", randomUUID())));

  it("pide todas las canchas por nombre y cuenta las reservas futuras del negocio", async () => {
    await consultar();

    const [consulta] = buscarComplejos.mock.calls[0] ?? [];
    expect(consulta.select.courts).toEqual({
      orderBy: { name: "asc" },
      include: {
        schedules: {
          select: { dayOfWeek: true, openTime: true, closeTime: true, slotDurationMinutes: true },
          orderBy: { dayOfWeek: "asc" },
        },
        _count: {
          select: {
            bookings: {
              where: expect.objectContaining({
                negocioId: ID_NEGOCIO_DE_PRUEBA,
                status: { in: ["PENDING", "CONFIRMED"] },
                startTime: { gt: expect.any(Date) },
              }),
            },
          },
        },
      },
    });
  });

  it("devuelve reservasFuturas y schedules en HH:MM en cada cancha, sin _count", async () => {
    const respuesta = await consultar();

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual([
      {
        ...complejo,
        courts: [
          { ...canchaActiva, reservasFuturas: 2, schedules: [vistaDelViernes] },
          { ...canchaInactiva, reservasFuturas: 0, schedules: [] },
        ],
      },
    ]);
  });
});
