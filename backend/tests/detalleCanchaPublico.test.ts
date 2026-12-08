import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { buscarCancha, listarCanchas } = vi.hoisted(() => ({
  buscarCancha: vi.fn(),
  listarCanchas: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    negocio: {
      findFirst: async () => ({
        id: "5c0a1f0e-7d1b-4a3e-9b52-0c2f6a1d8e47",
        nombre: "Negocio principal",
        slug: "principal",
      }),
    },
    court: { findFirst: buscarCancha, findMany: listarCanchas },
  },
}));

const { default: app } = await import("../src/app.js");

const ID_CANCHA = randomUUID();

const complejoCompleto = {
  id: randomUUID(),
  negocioId: "5c0a1f0e-7d1b-4a3e-9b52-0c2f6a1d8e47",
  name: "Complejo Norte",
  address: "Calle 1",
  phone: "3764000000",
  depositPercent: 30,
  createdAt: "2026-01-01T00:00:00.000Z",
};

const SELECCION_PUBLICA = {
  id: true,
  name: true,
  address: true,
  phone: true,
  depositPercent: true,
};

interface ConsultaDeCancha {
  include: { complex: true | { select: Record<string, boolean> } };
}

// Como Prisma: sin `select`, la relación sale completa; con `select`, solo los campos pedidos.
const leerCancha = ({ include }: ConsultaDeCancha) => {
  const seleccion = include.complex === true ? null : include.complex.select;
  const complex = seleccion
    ? Object.fromEntries(Object.entries(complejoCompleto).filter(([campo]) => seleccion[campo]))
    : complejoCompleto;

  return { id: ID_CANCHA, name: "Cancha 1", isActive: true, complex, schedules: [] };
};

describe("Datos del complejo en el catálogo público (CAN-001, CAN-004)", () => {
  beforeEach(() => {
    buscarCancha.mockReset();
    listarCanchas.mockReset();
    buscarCancha.mockImplementation(async (consulta: ConsultaDeCancha) => leerCancha(consulta));
    listarCanchas.mockImplementation(async (consulta: ConsultaDeCancha) => [leerCancha(consulta)]);
  });

  it("el detalle limita el complejo a id, name, address, phone y depositPercent", async () => {
    const respuesta = await request(app).get(`/api/v1/negocios/principal/courts/${ID_CANCHA}`);

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.complex).toEqual({
      id: complejoCompleto.id,
      name: "Complejo Norte",
      address: "Calle 1",
      phone: "3764000000",
      depositPercent: 30,
    });
    expect(buscarCancha).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          complex: { select: SELECCION_PUBLICA },
          schedules: { orderBy: { dayOfWeek: "asc" } },
        },
      }),
    );
  });

  it("el listado limita el complejo a los mismos campos", async () => {
    const respuesta = await request(app).get("/api/v1/negocios/principal/courts");

    expect(respuesta.status).toBe(200);
    expect(Object.keys(respuesta.body[0].complex).sort()).toEqual([
      "address",
      "depositPercent",
      "id",
      "name",
      "phone",
    ]);
    expect(listarCanchas).toHaveBeenCalledWith(
      expect.objectContaining({ include: { complex: { select: SELECCION_PUBLICA } } }),
    );
  });
});
