import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const {
  crearConfiguracion,
  usarServicio,
  crearPref,
  obtenerPref,
  actualizarPref,
  obtenerPagoMp,
  crearReembolso,
  crearOAuth,
  renovarOAuth,
  armarUrlOAuth,
} = vi.hoisted(() => ({
  crearConfiguracion: vi.fn(),
  usarServicio: vi.fn(),
  crearPref: vi.fn(),
  obtenerPref: vi.fn(),
  actualizarPref: vi.fn(),
  obtenerPagoMp: vi.fn(),
  crearReembolso: vi.fn(),
  crearOAuth: vi.fn(),
  renovarOAuth: vi.fn(),
  armarUrlOAuth: vi.fn(),
}));

// Cada servicio simulado registra la configuración con la que se construyó: así se comprueba
// qué token usa cada operación.
vi.mock("mercadopago", () => ({
  MercadoPagoConfig: class {
    accessToken: string;
    constructor(opciones: { accessToken: string }) {
      this.accessToken = opciones.accessToken;
      crearConfiguracion(opciones);
    }
  },
  Preference: class {
    constructor(configuracion: unknown) {
      usarServicio("Preference", configuracion);
    }
    create = crearPref;
    get = obtenerPref;
    update = actualizarPref;
  },
  Payment: class {
    constructor(configuracion: unknown) {
      usarServicio("Payment", configuracion);
    }
    get = obtenerPagoMp;
  },
  PaymentRefund: class {
    constructor(configuracion: unknown) {
      usarServicio("PaymentRefund", configuracion);
    }
    create = crearReembolso;
  },
  OAuth: class {
    constructor(configuracion: unknown) {
      usarServicio("OAuth", configuracion);
    }
    create = crearOAuth;
    refresh = renovarOAuth;
    getAuthorizationURL = armarUrlOAuth;
  },
}));

const {
  armarUrlAutorizacion,
  canjearCodigo,
  crearCliente,
  crearPreferencia,
  estadoHttpDeMercadoPago,
  expirarPreferencia,
  obtenerPago,
  reembolsarPago,
  renovarTokens,
  urlCallbackMercadoPago,
  verificarAplicacionConfigurada,
  VARIABLES_APLICACION_MERCADOPAGO,
} = await import("../src/core/integraciones/mercadoPago.js");

const AHORA = new Date("2026-12-01T12:00:00.000Z");
const ID_NEGOCIO = "0c9f6f5e-1b1c-4a53-9c1d-6a1f2f5d9a10";

const datosBase = {
  idReserva: "reserva-1",
  titulo: "Reserva - Cancha 1",
  descripcion: "Turno para deporte: PADEL",
  monto: 1000,
  urlRetorno: "https://reservas.ejemplo.test/mis-reservas",
};

const VARIABLES_DE_LA_APLICACION = {
  MERCADOPAGO_CLIENT_ID: "app-1234",
  MERCADOPAGO_CLIENT_SECRET: "secreto_de_la_aplicacion",
  MERCADOPAGO_WEBHOOK_SECRET: "secreto_webhook_de_prueba",
  MERCADOPAGO_CLAVE_CIFRADO: "clave_de_cifrado_de_prueba",
};

const definirAplicacion = () => {
  for (const [nombre, valor] of Object.entries(VARIABLES_DE_LA_APLICACION)) {
    vi.stubEnv(nombre, valor);
  }
};

const respuestaOAuth = {
  access_token: "APP_USR-acceso-nuevo",
  refresh_token: "TG-refresco-nuevo",
  user_id: 100200300,
  expires_in: 15552000,
  token_type: "bearer",
  scope: "offline_access read write",
};

describe("Adaptador de Mercado Pago", () => {
  beforeAll(() => {
    vi.stubEnv("BACKEND_URL", "https://api.ejemplo.test");
    definirAplicacion();
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    for (const simulado of [
      crearConfiguracion,
      usarServicio,
      crearPref,
      obtenerPref,
      actualizarPref,
      obtenerPagoMp,
      crearReembolso,
      crearOAuth,
      renovarOAuth,
      armarUrlOAuth,
    ]) {
      simulado.mockReset();
    }
    crearPref.mockResolvedValue({
      id: "preferencia-1",
      init_point: "https://mp.test/pago",
      sandbox_init_point: "https://mp.test/sandbox",
    });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(AHORA);
  });

  describe("crearCliente", () => {
    it("construye la configuración con el token recibido y no lee el del entorno", () => {
      vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token_global_que_no_se_usa");

      const cliente = crearCliente("token_del_negocio_A");

      expect(cliente.accessToken).toBe("token_del_negocio_A");
      expect(crearConfiguracion).toHaveBeenCalledWith({ accessToken: "token_del_negocio_A" });
      vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "");
    });
  });

  describe("crearPreferencia", () => {
    it("usa el token del cliente recibido, arma el ítem y las URLs, y con retorno https envía auto_return approved (PAG-005, PAG-006)", async () => {
      const cliente = crearCliente("token_del_negocio_A");

      const resultado = await crearPreferencia(cliente, ID_NEGOCIO, {
        ...datosBase,
        emailPagador: "dueno@example.com",
      });

      expect(usarServicio).toHaveBeenCalledWith("Preference", cliente);
      expect(usarServicio.mock.calls[0][1]).toBe(cliente);
      const cuerpo = crearPref.mock.calls[0][0].body;
      expect(cuerpo.items).toEqual([
        {
          id: "reserva-1",
          title: "Reserva - Cancha 1",
          description: "Turno para deporte: PADEL",
          quantity: 1,
          unit_price: 1000,
          currency_id: "ARS",
        },
      ]);
      expect(cuerpo.external_reference).toBe("reserva-1");
      expect(cuerpo.payer).toEqual({ email: "dueno@example.com" });
      expect(cuerpo.back_urls).toEqual({
        success: datosBase.urlRetorno,
        failure: datosBase.urlRetorno,
        pending: datosBase.urlRetorno,
      });
      expect(cuerpo.auto_return).toBe("approved");
      expect(resultado).toEqual({
        id: "preferencia-1",
        initPoint: "https://mp.test/pago",
        sandboxInitPoint: "https://mp.test/sandbox",
      });
    });

    it("la notification_url lleva el negocio y la solicitud no incluye marketplace_fee (PAG-006, PAG-020)", async () => {
      await crearPreferencia(crearCliente("token_A"), ID_NEGOCIO, datosBase);

      const cuerpo = crearPref.mock.calls[0][0].body;
      expect(cuerpo.notification_url).toBe(
        `https://api.ejemplo.test/api/v1/payments/webhook?source_news=webhooks&negocio=${ID_NEGOCIO}`,
      );
      expect(cuerpo).not.toHaveProperty("marketplace_fee");
    });

    it("la notification_url usa el negocio de cada llamada", async () => {
      const otroNegocio = "7b1f1a4e-3d52-4b0e-8f6a-2c9d1e7a4b55";

      await crearPreferencia(crearCliente("token_B"), otroNegocio, datosBase);

      expect(crearPref.mock.calls[0][0].body.notification_url).toBe(
        `https://api.ejemplo.test/api/v1/payments/webhook?source_news=webhooks&negocio=${otroNegocio}`,
      );
    });

    it("con retorno http no envía auto_return pero sí las back_urls (PAG-006)", async () => {
      const urlRetorno = "http://localhost:5173/reserva/token";

      await crearPreferencia(crearCliente("token_A"), ID_NEGOCIO, { ...datosBase, urlRetorno });

      const cuerpo = crearPref.mock.calls[0][0].body;
      expect(cuerpo).not.toHaveProperty("auto_return");
      expect(cuerpo.back_urls).toEqual({
        success: urlRetorno,
        failure: urlRetorno,
        pending: urlRetorno,
      });
    });

    it("no envía datos de vencimiento ni pagador sin venceEn ni correo", async () => {
      await crearPreferencia(crearCliente("token_A"), ID_NEGOCIO, datosBase);

      const cuerpo = crearPref.mock.calls[0][0].body;
      expect(cuerpo).not.toHaveProperty("expires");
      expect(cuerpo).not.toHaveProperty("expiration_date_from");
      expect(cuerpo).not.toHaveProperty("expiration_date_to");
      expect(cuerpo.payer).toBeUndefined();
    });

    it("con venceEn envía expires y expiration_date_to, pero nunca expiration_date_from (PAG-020)", async () => {
      const venceEn = new Date("2026-12-01T12:15:00.000Z");

      await crearPreferencia(crearCliente("token_A"), ID_NEGOCIO, { ...datosBase, venceEn });

      const cuerpo = crearPref.mock.calls[0][0].body;
      expect(cuerpo.expires).toBe(true);
      expect(cuerpo.expiration_date_to).toBe("2026-12-01T12:15:00.000Z");
      expect(cuerpo).not.toHaveProperty("expiration_date_from");
    });
  });

  describe("expirarPreferencia", () => {
    it("usa el cliente recibido, lee la preferencia y la actualiza reenviando los ítems para que expire una hora antes de ahora (PAG-025)", async () => {
      const cliente = crearCliente("token_del_negocio_A");
      const items = [{ id: "reserva-1", title: "Reserva", quantity: 1, unit_price: 1000 }];
      obtenerPref.mockResolvedValue({ id: "preferencia-1", items });
      actualizarPref.mockResolvedValue({});

      await expirarPreferencia(cliente, "preferencia-1");

      expect(usarServicio.mock.calls[0][1]).toBe(cliente);
      expect(obtenerPref).toHaveBeenCalledWith({ preferenceId: "preferencia-1" });
      expect(actualizarPref).toHaveBeenCalledWith({
        id: "preferencia-1",
        updatePreferenceRequest: {
          items,
          expires: true,
          // Una hora de margen: Mercado Pago compara con su propio reloj.
          expiration_date_to: "2026-12-01T11:00:00.000Z",
        },
      });
    });

    it("propaga el error de Mercado Pago al leer la preferencia", async () => {
      obtenerPref.mockRejectedValue(new Error("falla de red"));

      await expect(expirarPreferencia(crearCliente("token_A"), "preferencia-1")).rejects.toThrow(
        "falla de red",
      );
      expect(actualizarPref).not.toHaveBeenCalled();
    });
  });

  describe("obtenerPago", () => {
    it("consulta el pago por su id con el cliente recibido", async () => {
      const cliente = crearCliente("token_del_negocio_A");
      const pago = { id: 123, status: "approved", transaction_amount: 1000 };
      obtenerPagoMp.mockResolvedValue(pago);

      const resultado = await obtenerPago(cliente, "123");

      expect(usarServicio.mock.calls[0][1]).toBe(cliente);
      expect(obtenerPagoMp).toHaveBeenCalledWith({ id: "123" });
      expect(resultado).toBe(pago);
    });
  });

  describe("reembolsarPago", () => {
    it("crea el reembolso sin monto y con la clave de idempotencia, con el cliente recibido", async () => {
      const cliente = crearCliente("token_del_negocio_A");
      crearReembolso.mockResolvedValue({ id: 1 });

      await reembolsarPago(cliente, "123", "reembolso-abc");

      expect(usarServicio.mock.calls[0][1]).toBe(cliente);
      expect(crearReembolso).toHaveBeenCalledOnce();
      expect(crearReembolso).toHaveBeenCalledWith({
        payment_id: "123",
        requestOptions: { idempotencyKey: "reembolso-abc" },
      });
      expect(crearReembolso.mock.calls[0][0]).not.toHaveProperty("body");
    });

    it("propaga el error de Mercado Pago", async () => {
      crearReembolso.mockRejectedValue(new Error("rechazado"));

      await expect(
        reembolsarPago(crearCliente("token_A"), "123", "reembolso-abc"),
      ).rejects.toThrow("rechazado");
    });
  });

  describe("OAuth: URL de autorización", () => {
    it("armarUrlAutorizacion lleva el client_id, el state y la redirect_uri fija (NEG-015)", () => {
      armarUrlOAuth.mockReturnValue("https://auth.mercadopago.test/authorization?x=1");

      const url = armarUrlAutorizacion("state-de-prueba");

      expect(url).toBe("https://auth.mercadopago.test/authorization?x=1");
      expect(armarUrlOAuth).toHaveBeenCalledWith({
        options: {
          client_id: "app-1234",
          state: "state-de-prueba",
          redirect_uri: "https://api.ejemplo.test/api/v1/mercadopago/callback",
        },
      });
    });

    it("urlCallbackMercadoPago sale de BACKEND_URL y es la misma en la autorización y en el canje", async () => {
      armarUrlOAuth.mockReturnValue("https://auth.test");
      crearOAuth.mockResolvedValue(respuestaOAuth);

      armarUrlAutorizacion("state-1");
      await canjearCodigo("codigo-1");

      const esperada = "https://api.ejemplo.test/api/v1/mercadopago/callback";
      expect(urlCallbackMercadoPago()).toBe(esperada);
      expect(armarUrlOAuth.mock.calls[0][0].options.redirect_uri).toBe(esperada);
      expect(crearOAuth.mock.calls[0][0].body.redirect_uri).toBe(esperada);
    });

    it("armarUrlAutorizacion responde 503 sin MERCADOPAGO_CLIENT_ID y sin armar la URL", () => {
      vi.stubEnv("MERCADOPAGO_CLIENT_ID", "");

      try {
        expect(() => armarUrlAutorizacion("state-1")).toThrowError(
          expect.objectContaining({ statusCode: 503 }),
        );
      } finally {
        vi.stubEnv("MERCADOPAGO_CLIENT_ID", VARIABLES_DE_LA_APLICACION.MERCADOPAGO_CLIENT_ID);
      }

      expect(armarUrlOAuth).not.toHaveBeenCalled();
    });
  });

  describe("OAuth: canjearCodigo", () => {
    it("canjea el código con las credenciales de la aplicación y devuelve los tokens con el user_id como texto", async () => {
      crearOAuth.mockResolvedValue(respuestaOAuth);

      const tokens = await canjearCodigo("codigo-de-un-solo-uso");

      expect(crearOAuth).toHaveBeenCalledOnce();
      expect(crearOAuth.mock.calls[0][0].body).toEqual({
        client_id: "app-1234",
        client_secret: "secreto_de_la_aplicacion",
        code: "codigo-de-un-solo-uso",
        redirect_uri: "https://api.ejemplo.test/api/v1/mercadopago/callback",
      });
      expect(tokens).toEqual({
        accessToken: "APP_USR-acceso-nuevo",
        refreshToken: "TG-refresco-nuevo",
        mpUserId: "100200300",
        expiraEnSegundos: 15552000,
      });
    });

    it("canjea sin reintentos del SDK y con 8 s de espera: el code es de un solo uso", async () => {
      crearOAuth.mockResolvedValue(respuestaOAuth);

      await canjearCodigo("codigo-de-un-solo-uso");

      expect(crearOAuth.mock.calls[0][0].requestOptions).toEqual({
        maxRetries: 0,
        timeout: 8000,
      });
    });

    it("sin expires_in devuelve expiraEnSegundos indefinido", async () => {
      const { expires_in: _omitido, ...sinVencimiento } = respuestaOAuth;
      crearOAuth.mockResolvedValue(sinVencimiento);

      const tokens = await canjearCodigo("codigo-1");

      expect(tokens.expiraEnSegundos).toBeUndefined();
      expect(tokens.mpUserId).toBe("100200300");
    });

    it.each([
      ["sin access_token", { ...respuestaOAuth, access_token: undefined }],
      ["sin refresh_token", { ...respuestaOAuth, refresh_token: undefined }],
      ["sin user_id", { ...respuestaOAuth, user_id: undefined }],
      ["con access_token vacío", { ...respuestaOAuth, access_token: "" }],
    ])("una respuesta %s falla sin exponer el cuerpo", async (_nombre, respuesta) => {
      crearOAuth.mockResolvedValue(respuesta);

      const error: unknown = await canjearCodigo("codigo-1").catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).not.toContain("APP_USR");
      expect((error as Error).message).not.toContain("TG-refresco");
      expect((error as Error).message).not.toContain("100200300");
    });

    it("propaga el error del SDK sin cambiarlo", async () => {
      const falla = Object.assign(new Error("invalid_grant"), { status: 400 });
      crearOAuth.mockRejectedValue(falla);

      await expect(canjearCodigo("codigo-1")).rejects.toBe(falla);
    });
  });

  describe("OAuth: renovarTokens", () => {
    it("renueva con el refresh token y las credenciales de la aplicación, sin reintentos y con 8 s de espera (NEG-021)", async () => {
      renovarOAuth.mockResolvedValue({ ...respuestaOAuth, refresh_token: "TG-refresco-rotado" });

      const tokens = await renovarTokens("TG-refresco-viejo");

      expect(renovarOAuth).toHaveBeenCalledOnce();
      expect(renovarOAuth).toHaveBeenCalledWith({
        body: {
          client_id: "app-1234",
          client_secret: "secreto_de_la_aplicacion",
          refresh_token: "TG-refresco-viejo",
        },
        requestOptions: { maxRetries: 0, timeout: 8000 },
      });
      expect(tokens).toEqual({
        accessToken: "APP_USR-acceso-nuevo",
        refreshToken: "TG-refresco-rotado",
        mpUserId: "100200300",
        expiraEnSegundos: 15552000,
      });
    });

    it.each([
      ["sin access_token", { ...respuestaOAuth, access_token: undefined }],
      ["sin refresh_token", { ...respuestaOAuth, refresh_token: undefined }],
      ["sin user_id", { ...respuestaOAuth, user_id: undefined }],
    ])("una respuesta %s falla sin exponer el cuerpo", async (_nombre, respuesta) => {
      renovarOAuth.mockResolvedValue(respuesta);

      const error: unknown = await renovarTokens("TG-refresco-viejo").catch((e: unknown) => e);

      expect(error).toBeInstanceOf(Error);
      expect((error as Error).message).not.toContain("APP_USR");
      expect((error as Error).message).not.toContain("TG-refresco");
    });

    it("propaga el error del SDK sin cambiarlo", async () => {
      const falla = Object.assign(new Error("invalid_grant"), { status: 400 });
      renovarOAuth.mockRejectedValue(falla);

      await expect(renovarTokens("TG-refresco-viejo")).rejects.toBe(falla);
    });
  });

  describe("estadoHttpDeMercadoPago", () => {
    it.each([[400], [401], [403], [429], [500]])(
      "devuelve el estado %s de un error del SDK",
      (status) => {
        const error = Object.assign(new Error("rechazo de Mercado Pago"), { status });

        expect(estadoHttpDeMercadoPago(error)).toBe(status);
      },
    );

    it.each([
      ["un Error sin estado", new Error("falla de red")],
      ["un estado en texto", Object.assign(new Error("x"), { status: "401" })],
      ["un error propio con statusCode", Object.assign(new Error("x"), { statusCode: 401 })],
      ["un texto", "401"],
      ["null", null],
      ["undefined", undefined],
    ])("devuelve undefined con %s", (_nombre, error) => {
      expect(estadoHttpDeMercadoPago(error)).toBeUndefined();
    });
  });

  describe("verificarAplicacionConfigurada (PAG-007)", () => {
    it("exige las cuatro variables de la aplicación", () => {
      expect([...VARIABLES_APLICACION_MERCADOPAGO]).toEqual([
        "MERCADOPAGO_CLIENT_ID",
        "MERCADOPAGO_CLIENT_SECRET",
        "MERCADOPAGO_WEBHOOK_SECRET",
        "MERCADOPAGO_CLAVE_CIFRADO",
      ]);
    });

    it("no lanza con las cuatro variables definidas", () => {
      expect(() => verificarAplicacionConfigurada()).not.toThrow();
    });

    it.each([
      ["MERCADOPAGO_CLIENT_ID"],
      ["MERCADOPAGO_CLIENT_SECRET"],
      ["MERCADOPAGO_WEBHOOK_SECRET"],
      ["MERCADOPAGO_CLAVE_CIFRADO"],
    ])("responde 503 sin %s", (nombre) => {
      vi.stubEnv(nombre, "");

      try {
        expect(() => verificarAplicacionConfigurada()).toThrowError(
          expect.objectContaining({
            statusCode: 503,
            message: "Los pagos con Mercado Pago no están configurados.",
          }),
        );
      } finally {
        vi.stubEnv(nombre, VARIABLES_DE_LA_APLICACION[nombre as keyof typeof VARIABLES_DE_LA_APLICACION]);
      }
    });

    it("MERCADOPAGO_ACCESS_TOKEN definida no reemplaza a la aplicación sin configurar", () => {
      vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token_global");
      vi.stubEnv("MERCADOPAGO_CLIENT_ID", "");

      try {
        expect(() => verificarAplicacionConfigurada()).toThrowError(
          expect.objectContaining({ statusCode: 503 }),
        );
      } finally {
        vi.stubEnv("MERCADOPAGO_CLIENT_ID", VARIABLES_DE_LA_APLICACION.MERCADOPAGO_CLIENT_ID);
        vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "");
      }
    });
  });

  describe("sin credenciales (PAG-007)", () => {
    it("crearPreferencia responde 503 sin MERCADOPAGO_WEBHOOK_SECRET", async () => {
      vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "");

      try {
        await expect(
          crearPreferencia(crearCliente("token_A"), ID_NEGOCIO, datosBase),
        ).rejects.toMatchObject({ statusCode: 503 });
      } finally {
        vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "secreto_webhook_de_prueba");
      }

      expect(crearPref).not.toHaveBeenCalled();
    });

    it("crearPreferencia falla sin BACKEND_URL y no genera el cobro", async () => {
      vi.stubEnv("BACKEND_URL", "");

      try {
        await expect(
          crearPreferencia(crearCliente("token_A"), ID_NEGOCIO, datosBase),
        ).rejects.toThrow("BACKEND_URL no está definido.");
      } finally {
        vi.stubEnv("BACKEND_URL", "https://api.ejemplo.test");
      }

      expect(crearPref).not.toHaveBeenCalled();
    });
  });

  // PAG-029: la cuenta global ya no existe; el adaptador no exporta un cliente sin negocio.
  it("no exporta un cliente de la cuenta global", async () => {
    const modulo = await import("../src/core/integraciones/mercadoPago.js");

    expect(modulo).not.toHaveProperty("crearClienteGlobalTransitorio");
    expect(modulo).not.toHaveProperty("obtenerVariableMercadoPago");
  });
});
