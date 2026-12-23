import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const leer = (rutaRelativa: string): string =>
  readFileSync(fileURLToPath(new URL(rutaRelativa, import.meta.url)), "utf8").replace(/\r\n/g, "\n");

describe("copia del módulo de deporte en el frontend (CAN-023)", () => {
  it("es igual a la del backend, salvo los finales de línea", () => {
    const original = leer("../src/modules/courts/deporte.ts");
    const copia = leer("../../frontend/src/utils/deporte.ts");

    expect(copia).toBe(original);
  });
});
