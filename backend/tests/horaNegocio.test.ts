import { describe, expect, it } from "vitest";
import {
  ZONA_HORARIA_NEGOCIO,
  horaDelNegocio,
  fechaDelNegocio,
  instanteDesdeHoraDelNegocio,
} from "../src/core/tiempo/horaNegocio.js";

const aHoraDelNegocio = (instante: string) => horaDelNegocio(new Date(instante)).toISOString();

describe("horaDelNegocio (RES-004, RES-019)", () => {
  it("usa la zona horaria de Buenos Aires", () => {
    expect(ZONA_HORARIA_NEGOCIO).toBe("America/Argentina/Buenos_Aires");
  });

  it.each([
    ["la tarde", "2026-12-03T19:00:00.000Z", "2026-12-03T16:00:00.000Z"],
    ["el día UTC ya cambió y el local no", "2026-12-04T01:30:00.000Z", "2026-12-03T22:30:00.000Z"],
    ["el último milisegundo del año local", "2027-01-01T02:59:59.999Z", "2026-12-31T23:59:59.999Z"],
    ["la medianoche local sale como hora 00", "2026-12-03T03:00:00.000Z", "2026-12-03T00:00:00.000Z"],
    ["se conservan los milisegundos", "2026-12-03T19:00:00.123Z", "2026-12-03T16:00:00.123Z"],
  ])("devuelve la hora de reloj con rótulo UTC: %s", (_caso, instante, esperado) => {
    expect(aHoraDelNegocio(instante)).toBe(esperado);
  });
});

describe("instanteDesdeHoraDelNegocio (ADM-004)", () => {
  it.each([
    ["inicio de mes", "2026-12-01T00:00:00.000Z", "2026-12-01T03:00:00.000Z"],
    ["fin de año", "2026-12-31T23:59:59.999Z", "2027-01-01T02:59:59.999Z"],
  ])("devuelve el instante real: %s", (_caso, reloj, esperado) => {
    expect(instanteDesdeHoraDelNegocio(new Date(reloj)).toISOString()).toBe(esperado);
  });

  it.each(["2026-08-31T22:00:00.000Z", "2026-12-03T00:00:00.000Z", "2027-01-01T02:59:59.999Z"])(
    "es la inversa de horaDelNegocio para el instante %s",
    (instante) => {
      const idaYVuelta = instanteDesdeHoraDelNegocio(horaDelNegocio(new Date(instante)));

      expect(idaYVuelta.toISOString()).toBe(instante);
    },
  );
});

describe("fechaDelNegocio (ADM-030)", () => {
  it.each([
    ["el último milisegundo del día anterior", "2026-09-01T02:59:59.999Z", "2026-08-31"],
    ["la medianoche local", "2026-09-01T03:00:00.000Z", "2026-09-01"],
    ["el último milisegundo del año local", "2027-01-01T02:59:59.999Z", "2026-12-31"],
    ["el primer instante del año local", "2027-01-01T03:00:00.000Z", "2027-01-01"],
    ["el día UTC ya cambió y el local no", "2026-12-04T01:30:00.000Z", "2026-12-03"],
  ])("devuelve el día del calendario del negocio: %s", (_caso, instante, esperado) => {
    expect(fechaDelNegocio(new Date(instante))).toBe(esperado);
  });
});
