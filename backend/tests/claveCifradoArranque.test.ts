import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { validarConfiguracionDeSeguridad } from "../src/core/config/security.js";

describe("Clave de cifrado de Mercado Pago al arrancar (NEG-014, PAG-008)", () => {
  beforeEach(() => {
    vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("no lanza con una clave válida de 32 bytes en base64", () => {
    vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", randomBytes(32).toString("base64"));

    expect(() => validarConfiguracionDeSeguridad()).not.toThrow();
  });

  it("lanza si la clave definida tiene una longitud distinta de 32 bytes", () => {
    vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", randomBytes(16).toString("base64"));

    expect(() => validarConfiguracionDeSeguridad()).toThrow(
      /MERCADOPAGO_CLAVE_CIFRADO/,
    );
  });

  it("lanza si la clave definida tiene caracteres inválidos", () => {
    vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", `${"!".repeat(43)}=`);

    expect(() => validarConfiguracionDeSeguridad()).toThrow(
      /MERCADOPAGO_CLAVE_CIFRADO/,
    );
  });

  it("no lanza si la clave no está definida (rige el aviso de PAG-008)", () => {
    vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", undefined);

    expect(() => validarConfiguracionDeSeguridad()).not.toThrow();
  });

  it("no lanza si la variable está vacía (cuenta como ausente)", () => {
    vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", "");

    expect(() => validarConfiguracionDeSeguridad()).not.toThrow();
  });

  it("sigue lanzando si falta JWT_SECRET, aunque la clave sea válida", () => {
    vi.stubEnv("JWT_SECRET", "");
    vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", randomBytes(32).toString("base64"));

    expect(() => validarConfiguracionDeSeguridad()).toThrow(/JWT_SECRET/);
  });
});
