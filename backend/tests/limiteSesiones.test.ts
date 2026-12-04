import { describe, expect, it } from "vitest";
import {
  MAXIMO_SESIONES_ACTIVAS,
  elegirSesionesACerrar,
  type SesionActiva,
} from "../src/modules/auth/limiteSesiones.js";

const BASE = Date.parse("2026-12-04T12:00:00.000Z");
const MINUTO = 60_000;

// `venceEn` y `createdAt` en minutos desde una base común.
const sesion = (id: string, venceEn: number, createdAt = 0): SesionActiva => ({
  id,
  venceEn: new Date(BASE + venceEn * MINUTO),
  createdAt: new Date(BASE + createdAt * MINUTO),
});

// Sesiones "s01", "s02"...: cuanto mayor el número, más reciente la actividad.
const sesiones = (cantidad: number): SesionActiva[] =>
  Array.from({ length: cantidad }, (_, indice) =>
    sesion(`s${String(indice + 1).padStart(2, "0")}`, indice + 1),
  );

describe("máximo de sesiones activas (AUT-030)", () => {
  it("admite 10 sesiones activas por usuario", () => {
    expect(MAXIMO_SESIONES_ACTIVAS).toBe(10);
  });

  it.each([
    [0, []],
    [9, []],
    [10, ["s01"]],
    [12, ["s01", "s02", "s03"]],
  ])("con %i activas cierra las que sobran, empezando por la más vieja", (cantidad, esperadas) => {
    expect(elegirSesionesACerrar(sesiones(cantidad), MAXIMO_SESIONES_ACTIVAS)).toEqual(esperadas);
  });

  it("no depende del orden de entrada ni lo modifica", () => {
    const desordenadas = sesiones(12).reverse();
    const original = desordenadas.map(({ id }) => id);

    expect(elegirSesionesACerrar(desordenadas, MAXIMO_SESIONES_ACTIVAS)).toEqual([
      "s01",
      "s02",
      "s03",
    ]);
    expect(desordenadas.map(({ id }) => id)).toEqual(original);
  });

  it("elige por última actividad aunque la sesión se haya creado antes", () => {
    const activas = [sesion("antigua-en-uso", 100, -500), sesion("nueva-sin-uso", 50, 50)];

    expect(elegirSesionesACerrar(activas, 2)).toEqual(["nueva-sin-uso"]);
  });

  it("ante el mismo vencimiento cierra primero la creada antes", () => {
    const activas = [sesion("a", 5, 2), sesion("b", 5, 1)];

    expect(elegirSesionesACerrar(activas, 2)).toEqual(["b"]);
  });

  it("ante el mismo vencimiento y la misma creación desempata por id", () => {
    const activas = [sesion("b", 5, 1), sesion("a", 5, 1)];

    expect(elegirSesionesACerrar(activas, 2)).toEqual(["a"]);
  });
});
