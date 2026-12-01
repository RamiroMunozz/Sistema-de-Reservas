import { afterEach, describe, expect, it, vi } from "vitest";
import {
  mensajeDeConfiguracionMercadoPago,
  VARIABLES_APLICACION_MERCADOPAGO,
} from "../src/core/integraciones/mercadoPago.js";

// PAG-008: el aviso de arranque lista solo las variables de la aplicación que faltan.
describe("aviso de arranque de Mercado Pago (PAG-008)", () => {
  const definirTodas = () => {
    for (const nombre of VARIABLES_APLICACION_MERCADOPAGO) {
      vi.stubEnv(nombre, "valor_de_prueba");
    }
  };

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("la aplicación se compone de las cuatro variables y no incluye el token global", () => {
    expect(VARIABLES_APLICACION_MERCADOPAGO).toEqual([
      "MERCADOPAGO_CLIENT_ID",
      "MERCADOPAGO_CLIENT_SECRET",
      "MERCADOPAGO_WEBHOOK_SECRET",
      "MERCADOPAGO_CLAVE_CIFRADO",
    ]);
  });

  it("lista solo las variables que faltan, con el texto acordado", () => {
    definirTodas();
    vi.stubEnv("MERCADOPAGO_CLIENT_SECRET", "");
    vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", "");

    expect(mensajeDeConfiguracionMercadoPago()).toBe(
      "Mercado Pago no está configurado (faltan: MERCADOPAGO_CLIENT_SECRET, MERCADOPAGO_CLAVE_CIFRADO). Los pagos online responderán 503.",
    );
  });

  it("con MERCADOPAGO_ACCESS_TOKEN como única definida lista las cuatro y no la menciona", () => {
    for (const nombre of VARIABLES_APLICACION_MERCADOPAGO) {
      vi.stubEnv(nombre, "");
    }
    vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token_global");

    const mensaje = mensajeDeConfiguracionMercadoPago();

    expect(mensaje).toBe(
      "Mercado Pago no está configurado (faltan: MERCADOPAGO_CLIENT_ID, MERCADOPAGO_CLIENT_SECRET, MERCADOPAGO_WEBHOOK_SECRET, MERCADOPAGO_CLAVE_CIFRADO). Los pagos online responderán 503.",
    );
    expect(mensaje).not.toContain("MERCADOPAGO_ACCESS_TOKEN");
  });

  it("sin faltantes no emite nada", () => {
    definirTodas();

    expect(mensajeDeConfiguracionMercadoPago()).toBeUndefined();
  });
});
