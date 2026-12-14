import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { listadoAdminSchema } from "../src/modules/bookings/booking.dto.js";
import { rangoDelListado } from "../src/modules/bookings/filtrosReserva.js";

// Filtros del listado del dueño (ADM-008): esquema de la consulta y rango sobre `startTime`, que es
// hora de reloj del negocio con rótulo UTC (se filtra en UTC directo, sin convertir zonas).

describe("listadoAdminSchema (ADM-008)", () => {
  it("acepta la consulta sin parámetros", () => {
    expect(listadoAdminSchema.safeParse({}).success).toBe(true);
  });

  it("acepta solo date", () => {
    const resultado = listadoAdminSchema.safeParse({ date: "2026-12-15" });

    expect(resultado.success).toBe(true);
    expect(resultado.data).toEqual({ date: "2026-12-15" });
  });

  it("acepta solo month", () => {
    const resultado = listadoAdminSchema.safeParse({ month: "2026-12" });

    expect(resultado.success).toBe(true);
    expect(resultado.data).toEqual({ month: "2026-12" });
  });

  it("rechaza date y month juntos", () => {
    const resultado = listadoAdminSchema.safeParse({ date: "2026-12-15", month: "2026-12" });

    expect(resultado.success).toBe(false);
  });

  it.each(["2026-13", "2026-00", "2026-1", "26-12", "2026-12-01", "diciembre"])(
    "rechaza el mes %s",
    (month) => {
      expect(listadoAdminSchema.safeParse({ month }).success).toBe(false);
    },
  );

  it.each(["2026-02-31", "15/12/2026", "2026-12-1", "2026-13-01", "hoy"])(
    "rechaza la fecha %s",
    (date) => {
      expect(listadoAdminSchema.safeParse({ date }).success).toBe(false);
    },
  );

  it("rechaza un parámetro repetido (llega como arreglo)", () => {
    expect(listadoAdminSchema.safeParse({ date: ["2026-12-15", "2026-12-16"] }).success).toBe(false);
    expect(listadoAdminSchema.safeParse({ month: ["2026-11", "2026-12"] }).success).toBe(false);
  });

  describe("filtro por cancha (courtId)", () => {
    const courtId = randomUUID();

    it("acepta solo courtId", () => {
      const resultado = listadoAdminSchema.safeParse({ courtId });

      expect(resultado.success).toBe(true);
      expect(resultado.data).toEqual({ courtId });
    });

    it("acepta courtId con date", () => {
      const resultado = listadoAdminSchema.safeParse({ courtId, date: "2026-12-15" });

      expect(resultado.success).toBe(true);
      expect(resultado.data).toEqual({ courtId, date: "2026-12-15" });
    });

    it("acepta courtId con month", () => {
      const resultado = listadoAdminSchema.safeParse({ courtId, month: "2026-12" });

      expect(resultado.success).toBe(true);
      expect(resultado.data).toEqual({ courtId, month: "2026-12" });
    });

    it.each(["cancha-1", ""])("rechaza el courtId %j y señala el campo", (valor) => {
      const resultado = listadoAdminSchema.safeParse({ courtId: valor });

      expect(resultado.success).toBe(false);
      expect(resultado.error?.issues.some((problema) => problema.path[0] === "courtId")).toBe(true);
    });

    it("rechaza un courtId repetido (llega como arreglo) y señala el campo", () => {
      const resultado = listadoAdminSchema.safeParse({ courtId: [randomUUID(), randomUUID()] });

      expect(resultado.success).toBe(false);
      expect(resultado.error?.issues.some((problema) => problema.path[0] === "courtId")).toBe(true);
    });

    it("rechaza date y month juntos aunque venga courtId", () => {
      const resultado = listadoAdminSchema.safeParse({
        courtId,
        date: "2026-12-15",
        month: "2026-12",
      });

      expect(resultado.success).toBe(false);
    });
  });
});

describe("rangoDelListado (ADM-008)", () => {
  it("un día va de las 00:00:00.000 a las 23:59:59.999 en UTC", () => {
    expect(rangoDelListado({ date: "2026-12-15" })).toEqual({
      gte: new Date("2026-12-15T00:00:00.000Z"),
      lte: new Date("2026-12-15T23:59:59.999Z"),
    });
  });

  it("un mes va del día 1 hasta antes del día 1 del mes siguiente", () => {
    expect(rangoDelListado({ month: "2026-11" })).toEqual({
      gte: new Date("2026-11-01T00:00:00.000Z"),
      lt: new Date("2026-12-01T00:00:00.000Z"),
    });
  });

  it("febrero bisiesto termina el 1 de marzo a las 00:00", () => {
    expect(rangoDelListado({ month: "2028-02" })).toEqual({
      gte: new Date("2028-02-01T00:00:00.000Z"),
      lt: new Date("2028-03-01T00:00:00.000Z"),
    });
  });

  it("diciembre pasa a enero del año siguiente", () => {
    expect(rangoDelListado({ month: "2026-12" })).toEqual({
      gte: new Date("2026-12-01T00:00:00.000Z"),
      lt: new Date("2027-01-01T00:00:00.000Z"),
    });
  });

  it("sin filtro no hay rango", () => {
    expect(rangoDelListado({})).toBeUndefined();
  });
});
