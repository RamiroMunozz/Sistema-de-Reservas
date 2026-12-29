import { describe, expect, it } from "vitest";
import {
  filtroNoVencida,
  filtroOcupaTurno,
  filtroReservaFutura,
  filtroTurnoPorJugar,
} from "../src/modules/bookings/filtrosReserva.js";

const AHORA = new Date("2031-03-10T12:00:00.000Z");

const ramasEsperadas = [
  { status: { not: "PENDING" } },
  { expiresAt: null },
  { expiresAt: { gt: AHORA } },
];

describe("filtroOcupaTurno (RES-012, RES-013, CAN-006)", () => {
  it("excluye CANCELLED y EXPIRED", () => {
    expect(filtroOcupaTurno(AHORA).status).toEqual({ notIn: ["CANCELLED", "EXPIRED"] });
  });

  it("arma el OR de tres ramas: no PENDING, sin vencimiento o con vencimiento futuro", () => {
    expect(filtroOcupaTurno(AHORA).OR).toEqual(ramasEsperadas);
  });

  it("no excluye una PENDING con expiresAt nulo (rama explícita)", () => {
    const ramas = filtroOcupaTurno(AHORA).OR ?? [];

    expect(ramas).toContainEqual({ expiresAt: null });
  });

  it("usa el instante recibido como límite del vencimiento", () => {
    const otro = new Date("2032-01-01T00:00:00.000Z");

    expect(filtroOcupaTurno(otro).OR).toContainEqual({ expiresAt: { gt: otro } });
  });
});

describe("filtroNoVencida (ADM-004, ADM-005)", () => {
  it("excluye solo EXPIRED y conserva las CANCELLED", () => {
    expect(filtroNoVencida(AHORA).status).toEqual({ not: "EXPIRED" });
  });

  it("comparte las tres ramas del OR con filtroOcupaTurno", () => {
    expect(filtroNoVencida(AHORA).OR).toEqual(ramasEsperadas);
  });
});

describe("filtroReservaFutura (CAN-016)", () => {
  // Instante real; en Buenos Aires son las 16:00 de ese día.
  const instante = new Date("2030-01-15T19:00:00.000Z");

  it("exige que el turno empiece después de la hora del negocio, no del instante real", () => {
    // Estricto: quedan fuera los turnos de las 15:00 y las 16:00; entra el de las 17:00.
    expect(filtroReservaFutura(instante).startTime).toEqual({
      gt: new Date("2030-01-15T16:00:00.000Z"),
    });
  });

  it("convierte también cuando la hora del negocio cae en el día anterior", () => {
    const madrugadaUtc = new Date("2030-01-16T01:30:00.000Z");

    expect(filtroReservaFutura(madrugadaUtc).startTime).toEqual({
      gt: new Date("2030-01-15T22:30:00.000Z"),
    });
  });

  it("cuenta solo las PENDING y las CONFIRMED", () => {
    expect(filtroReservaFutura(instante).status).toEqual({ in: ["PENDING", "CONFIRMED"] });
  });

  it("compara el vencimiento con el instante real, con las mismas ramas que filtroOcupaTurno", () => {
    expect(filtroReservaFutura(instante).OR).toEqual(filtroOcupaTurno(instante).OR);
    expect(filtroReservaFutura(instante).OR).toContainEqual({ expiresAt: { gt: instante } });
  });
});

describe("filtroTurnoPorJugar (NEG-042)", () => {
  // Instante real; en Buenos Aires son las 16:00 de ese día.
  const instante = new Date("2030-01-15T19:00:00.000Z");

  it("cuenta solo las PENDING y las CONFIRMED: ni bloqueos, ni canceladas, ni vencidas, ni jugadas", () => {
    expect(filtroTurnoPorJugar(instante).status).toEqual({ in: ["PENDING", "CONFIRMED"] });
  });

  it("mira el fin del turno contra la hora del negocio: un turno en curso cuenta", () => {
    expect(filtroTurnoPorJugar(instante).endTime).toEqual({ gt: new Date("2030-01-15T16:00:00.000Z") });
    expect(filtroTurnoPorJugar(instante).startTime).toBeUndefined();
  });

  it("compara el vencimiento de la PENDING con el instante real", () => {
    expect(filtroTurnoPorJugar(instante).OR).toEqual(filtroOcupaTurno(instante).OR);
    expect(filtroTurnoPorJugar(instante).OR).toContainEqual({ expiresAt: { gt: instante } });
  });
});
