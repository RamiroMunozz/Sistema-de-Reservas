import { createHash, randomBytes, randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { payloadDePrueba, cuentaDeDuenoActivo } from "./ayudantes/tokens.js";

const {
  buscarNegocio,
  buscarEstado,
  buscarEstados,
  borrarEstados,
  crearEstado,
  buscarConexion,
  guardarConexion,
  actualizarVarias,
  canjearCodigo,
} = vi.hoisted(() => ({
  buscarNegocio: vi.fn(),
  buscarEstado: vi.fn(),
  buscarEstados: vi.fn(),
  borrarEstados: vi.fn(),
  crearEstado: vi.fn(),
  buscarConexion: vi.fn(),
  guardarConexion: vi.fn(),
  actualizarVarias: vi.fn(),
  canjearCodigo: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  const conexionMercadoPago = {
    findUnique: buscarConexion,
    upsert: guardarConexion,
    updateMany: actualizarVarias,
  };
  const transaccion = {
    $executeRaw: async () => 0,
    conexionMercadoPago,
    negocio: { findUnique: buscarNegocio },
    estadoOAuthMercadoPago: { deleteMany: borrarEstados },
  };

  return {
    prisma: {
      user: { findUnique: async () => cuentaDeDuenoActivo(ID_NEGOCIO) },
      negocio: { findUnique: buscarNegocio },
      estadoOAuthMercadoPago: {
        findUnique: buscarEstado,
        findMany: buscarEstados,
        deleteMany: borrarEstados,
        create: crearEstado,
      },
      conexionMercadoPago,
      $transaction: async (operacion: (tx: typeof transaccion) => Promise<unknown>) =>
        operacion(transaccion),
    },
  };
});

// Solo se simula la red del canje del code; la URL de autorización y la configuración son las reales.
vi.mock("../src/core/integraciones/mercadoPago.js", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()),
  canjearCodigo,
}));

const { default: app } = await import("../src/app.js");

const SECRETO_JWT = "secreto_de_prueba";
const BACKEND_URL = "https://api.ejemplo.test";
const FRONTEND_URL = "https://panel.ejemplo.test";
const ID_NEGOCIO = randomUUID();
const STATE_VALIDO = "B".repeat(43);
const CODIGO_SECRETO = "TG-codigo-secreto-7731";
const MENSAJE_SIN_CONFIGURAR = "Los pagos con Mercado Pago no están configurados.";
const AHORA = new Date();

const TOKENS = {
  accessToken: "APP_USR-acceso-secreto-9988",
  refreshToken: "TG-refresco-secreto-7766",
  mpUserId: "100200300",
  expiraEnSegundos: 15552000,
};

const VARIABLES_DE_LA_APLICACION = {
  MERCADOPAGO_CLIENT_ID: "app-1234",
  MERCADOPAGO_CLIENT_SECRET: "secreto_de_la_aplicacion",
  MERCADOPAGO_WEBHOOK_SECRET: "secreto_webhook_de_prueba",
  MERCADOPAGO_CLAVE_CIFRADO: randomBytes(32).toString("base64"),
};

const tokenDueno = (): string =>
  jwt.sign(payloadDePrueba("DUENO", randomUUID(), ID_NEGOCIO), SECRETO_JWT);
const tokenJugador = (): string => jwt.sign(payloadDePrueba("JUGADOR", randomUUID()), SECRETO_JWT);
const tokenSuperAdmin = (): string =>
  jwt.sign({ userId: randomUUID(), role: "SUPER_ADMIN" }, SECRETO_JWT);

const como = (token: string) => ({ Authorization: `Bearer ${token}` });

const RUTAS_DEL_DUENO = [
  ["POST", "/api/v1/negocio/mercadopago/conectar"],
  ["GET", "/api/v1/negocio/mercadopago"],
  ["DELETE", "/api/v1/negocio/mercadopago"],
] as const;

const llamar = (metodo: "POST" | "GET" | "DELETE", ruta: string) => {
  const pedido = request(app);

  if (metodo === "POST") return pedido.post(ruta);
  if (metodo === "GET") return pedido.get(ruta);

  return pedido.delete(ruta);
};

const ESTADO_VIGENTE = {
  id: randomUUID(),
  negocioId: ID_NEGOCIO,
  venceEn: new Date(AHORA.getTime() + 10 * 60 * 1000),
};

describe("Rutas de Mercado Pago del dueño y callback", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_JWT);
    vi.stubEnv("BACKEND_URL", BACKEND_URL);
    vi.stubEnv("FRONTEND_URL", FRONTEND_URL);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    for (const simulado of [
      buscarNegocio,
      buscarEstado,
      buscarEstados,
      borrarEstados,
      crearEstado,
      buscarConexion,
      guardarConexion,
      actualizarVarias,
      canjearCodigo,
    ]) {
      simulado.mockReset();
    }

    for (const [nombre, valor] of Object.entries(VARIABLES_DE_LA_APLICACION)) {
      vi.stubEnv(nombre, valor);
    }

    buscarNegocio.mockResolvedValue({ activo: true });
    borrarEstados.mockResolvedValue({ count: 0 });
    crearEstado.mockResolvedValue({});
    buscarEstados.mockResolvedValue([]);
    buscarConexion.mockResolvedValue(null);
    guardarConexion.mockResolvedValue({});
    actualizarVarias.mockResolvedValue({ count: 0 });
  });

  describe("acceso a las rutas del dueño", () => {
    it.each(RUTAS_DEL_DUENO)("%s %s sin token responde 401", async (metodo, ruta) => {
      const respuesta = await llamar(metodo, ruta);

      expect(respuesta.status).toBe(401);
    });

    it.each(RUTAS_DEL_DUENO)("%s %s con un JUGADOR responde 403", async (metodo, ruta) => {
      const respuesta = await llamar(metodo, ruta).set(como(tokenJugador()));

      expect(respuesta.status).toBe(403);
    });

    it.each(RUTAS_DEL_DUENO)("%s %s con un SUPER_ADMIN responde 403", async (metodo, ruta) => {
      const respuesta = await llamar(metodo, ruta).set(como(tokenSuperAdmin()));

      expect(respuesta.status).toBe(403);
    });

    it("un rol sin permiso no genera ningún state ni toca la conexión", async () => {
      await llamar("POST", "/api/v1/negocio/mercadopago/conectar").set(como(tokenJugador()));
      await llamar("POST", "/api/v1/negocio/mercadopago/conectar").set(como(tokenSuperAdmin()));
      await llamar("DELETE", "/api/v1/negocio/mercadopago").set(como(tokenJugador()));

      expect(crearEstado).not.toHaveBeenCalled();
      expect(borrarEstados).not.toHaveBeenCalled();
      expect(actualizarVarias).not.toHaveBeenCalled();
    });
  });

  describe("POST /api/v1/negocio/mercadopago/conectar", () => {
    it("responde 200 con la URL de autorización que lleva el state y la redirect_uri fija", async () => {
      const respuesta = await request(app)
        .post("/api/v1/negocio/mercadopago/conectar")
        .set(como(tokenDueno()));

      expect(respuesta.status).toBe(200);
      expect(Object.keys(respuesta.body)).toEqual(["urlAutorizacion"]);

      const url = new URL(respuesta.body.urlAutorizacion as string);
      const state = url.searchParams.get("state") ?? "";

      expect(state).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(url.searchParams.get("client_id")).toBe("app-1234");
      expect(url.searchParams.get("redirect_uri")).toBe(`${BACKEND_URL}/api/v1/mercadopago/callback`);
      expect(crearEstado).toHaveBeenCalledWith({
        data: {
          hashEstado: createHash("sha256").update(state).digest("hex"),
          negocioId: ID_NEGOCIO,
          venceEn: expect.any(Date),
        },
      });
    });

    it("el negocio sale del token del dueño", async () => {
      await request(app).post("/api/v1/negocio/mercadopago/conectar").set(como(tokenDueno()));

      expect(buscarNegocio).toHaveBeenCalledWith({
        where: { id: ID_NEGOCIO },
        select: { activo: true },
      });
    });

    it("con el negocio inactivo responde 403 sin generar ningún state", async () => {
      buscarNegocio.mockResolvedValue({ activo: false });

      const respuesta = await request(app)
        .post("/api/v1/negocio/mercadopago/conectar")
        .set(como(tokenDueno()));

      expect(respuesta.status).toBe(403);
      expect(borrarEstados).not.toHaveBeenCalled();
      expect(crearEstado).not.toHaveBeenCalled();
    });

    it("con la aplicación sin configurar responde 503 con el mensaje de PAG-007 y sin state", async () => {
      vi.stubEnv("MERCADOPAGO_CLIENT_ID", "");

      const respuesta = await request(app)
        .post("/api/v1/negocio/mercadopago/conectar")
        .set(como(tokenDueno()));

      expect(respuesta.status).toBe(503);
      expect(respuesta.body.detail).toBe(MENSAJE_SIN_CONFIGURAR);
      expect(crearEstado).not.toHaveBeenCalled();
    });
  });

  describe("GET /api/v1/negocio/mercadopago", () => {
    it("un negocio sin conexión informa DESCONECTADA con las cuatro claves", async () => {
      const respuesta = await request(app)
        .get("/api/v1/negocio/mercadopago")
        .set(como(tokenDueno()));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        conectado: false,
        estado: "DESCONECTADA",
        mpUserId: null,
        conectadoEn: null,
      });
      expect(buscarConexion).toHaveBeenCalledWith(
        expect.objectContaining({ where: { negocioId: ID_NEGOCIO } }),
      );
    });

    it("CONECTADA informa exactamente cuatro claves y ningún token", async () => {
      buscarConexion.mockResolvedValue({
        estado: "CONECTADA",
        mpUserId: "100200300",
        conectadoEn: new Date("2031-06-01T12:00:00.000Z"),
        accessTokenCifrado: TOKENS.accessToken,
        refreshTokenCifrado: TOKENS.refreshToken,
      });

      const respuesta = await request(app)
        .get("/api/v1/negocio/mercadopago")
        .set(como(tokenDueno()));

      expect(respuesta.status).toBe(200);
      expect(Object.keys(respuesta.body).sort()).toEqual([
        "conectadoEn",
        "conectado",
        "estado",
        "mpUserId",
      ].sort());
      expect(respuesta.body).toEqual({
        conectado: true,
        estado: "CONECTADA",
        mpUserId: "100200300",
        conectadoEn: "2031-06-01T12:00:00.000Z",
      });
      expect(JSON.stringify(respuesta.body)).not.toContain(TOKENS.accessToken);
      expect(JSON.stringify(respuesta.body)).not.toContain(TOKENS.refreshToken);
    });

    it("REVOCADA conserva el mpUserId y la fecha de la última conexión", async () => {
      buscarConexion.mockResolvedValue({
        estado: "REVOCADA",
        mpUserId: "100200300",
        conectadoEn: new Date("2031-06-01T12:00:00.000Z"),
      });

      const respuesta = await request(app)
        .get("/api/v1/negocio/mercadopago")
        .set(como(tokenDueno()));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        conectado: false,
        estado: "REVOCADA",
        mpUserId: "100200300",
        conectadoEn: "2031-06-01T12:00:00.000Z",
      });
    });
  });

  describe("DELETE /api/v1/negocio/mercadopago", () => {
    it("desconecta el negocio del token y responde 200 con DESCONECTADA", async () => {
      actualizarVarias.mockResolvedValue({ count: 1 });
      buscarConexion.mockResolvedValue({
        estado: "DESCONECTADA",
        mpUserId: "100200300",
        conectadoEn: new Date("2031-06-01T12:00:00.000Z"),
      });

      const respuesta = await request(app)
        .delete("/api/v1/negocio/mercadopago")
        .set(como(tokenDueno()));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        conectado: false,
        estado: "DESCONECTADA",
        mpUserId: null,
        conectadoEn: null,
      });
      expect(actualizarVarias).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ negocioId: ID_NEGOCIO }),
        }),
      );
    });

    it("es idempotente: sin conexión responde 200 igual", async () => {
      const primera = await request(app)
        .delete("/api/v1/negocio/mercadopago")
        .set(como(tokenDueno()));
      const segunda = await request(app)
        .delete("/api/v1/negocio/mercadopago")
        .set(como(tokenDueno()));

      expect(primera.status).toBe(200);
      expect(segunda.status).toBe(200);
      expect(segunda.body).toEqual(primera.body);
      expect(segunda.body.estado).toBe("DESCONECTADA");
    });
  });

  describe("GET /api/v1/mercadopago/callback", () => {
    const callback = (consulta: string) => request(app).get(`/api/v1/mercadopago/callback?${consulta}`);

    beforeEach(() => {
      buscarEstado.mockResolvedValue(ESTADO_VIGENTE);
      borrarEstados.mockResolvedValue({ count: 1 });
      canjearCodigo.mockResolvedValue(TOKENS);
    });

    it("no pide autenticación de usuario: éxito redirige con 302 al panel", async () => {
      const respuesta = await callback(`state=${STATE_VALIDO}&code=${CODIGO_SECRETO}`);

      expect(respuesta.status).toBe(302);
      expect(respuesta.headers.location).toBe(`${FRONTEND_URL}/admin?mercadopago=conectado`);
      expect(canjearCodigo).toHaveBeenCalledWith(CODIGO_SECRETO);
      expect(guardarConexion).toHaveBeenCalledOnce();
    });

    it("guarda los tokens cifrados y atados al negocio del state, nunca en claro", async () => {
      await callback(`state=${STATE_VALIDO}&code=${CODIGO_SECRETO}`);

      const consulta = guardarConexion.mock.calls[0][0] as {
        where: { negocioId: string };
        create: { negocioId: string; accessTokenCifrado: string; refreshTokenCifrado: string };
      };

      expect(consulta.where).toEqual({ negocioId: ID_NEGOCIO });
      expect(consulta.create.negocioId).toBe(ID_NEGOCIO);
      expect(consulta.create.accessTokenCifrado).toMatch(/^v1\./);
      expect(JSON.stringify(consulta)).not.toContain(TOKENS.accessToken);
      expect(JSON.stringify(consulta)).not.toContain(TOKENS.refreshToken);
    });

    it.each([
      ["sin state", `code=${CODIGO_SECRETO}`],
      ["con un state de formato inválido", `state=corto&code=${CODIGO_SECRETO}`],
    ])("%s responde 400 con el formato de error habitual y sin consultar la base", async (_nombre, consulta) => {
      const respuesta = await callback(consulta);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.status).toBe(400);
      expect(typeof respuesta.body.detail).toBe("string");
      expect(buscarEstado).not.toHaveBeenCalled();
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("un state inexistente responde 400 sin canjear ni guardar", async () => {
      buscarEstado.mockResolvedValue(null);

      const respuesta = await callback(`state=${STATE_VALIDO}&code=${CODIGO_SECRETO}`);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.status).toBe(400);
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("un state vencido responde 400 sin canjear ni guardar", async () => {
      buscarEstado.mockResolvedValue({
        ...ESTADO_VIGENTE,
        venceEn: new Date(AHORA.getTime() - 60 * 1000),
      });
      borrarEstados.mockResolvedValue({ count: 0 });

      const respuesta = await callback(`state=${STATE_VALIDO}&code=${CODIGO_SECRETO}`);

      expect(respuesta.status).toBe(400);
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("un state reutilizado responde 400 sin canjear ni guardar", async () => {
      // El guardado del primer uso lo consumió: al llegar de nuevo ya no existe.
      buscarEstado.mockResolvedValue(null);

      const respuesta = await callback(`state=${STATE_VALIDO}&code=${CODIGO_SECRETO}`);

      expect(respuesta.status).toBe(400);
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("la autorización rechazada (error de Mercado Pago) redirige con error sin guardar", async () => {
      const respuesta = await callback(`state=${STATE_VALIDO}&error=access_denied`);

      expect(respuesta.status).toBe(302);
      expect(respuesta.headers.location).toBe(`${FRONTEND_URL}/admin?mercadopago=error`);
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("sin code redirige con error sin guardar", async () => {
      const respuesta = await callback(`state=${STATE_VALIDO}`);

      expect(respuesta.status).toBe(302);
      expect(respuesta.headers.location).toBe(`${FRONTEND_URL}/admin?mercadopago=error`);
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("un canje fallido redirige con error sin guardar y sin exponer el detalle ni el code", async () => {
      canjearCodigo.mockRejectedValue(
        Object.assign(new Error(`invalid_grant ${CODIGO_SECRETO}`), { status: 400 }),
      );
      const errores = vi.spyOn(console, "error").mockImplementation(() => undefined);

      const respuesta = await callback(`state=${STATE_VALIDO}&code=${CODIGO_SECRETO}`);

      expect(respuesta.status).toBe(302);
      expect(respuesta.headers.location).toBe(`${FRONTEND_URL}/admin?mercadopago=error`);
      expect(guardarConexion).not.toHaveBeenCalled();
      expect(JSON.stringify(respuesta.headers)).not.toContain(CODIGO_SECRETO);
      expect(JSON.stringify(errores.mock.calls)).not.toContain(CODIGO_SECRETO);
      errores.mockRestore();
    });

    it("con el negocio inactivo al volver redirige con error sin guardar", async () => {
      buscarNegocio.mockResolvedValue({ activo: false });

      const respuesta = await callback(`state=${STATE_VALIDO}&code=${CODIGO_SECRETO}`);

      expect(respuesta.status).toBe(302);
      expect(respuesta.headers.location).toBe(`${FRONTEND_URL}/admin?mercadopago=error`);
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("ninguna respuesta incluye tokens ni el code", async () => {
      const respuesta = await callback(`state=${STATE_VALIDO}&code=${CODIGO_SECRETO}`);
      const visible = JSON.stringify({ cabeceras: respuesta.headers, cuerpo: respuesta.text });

      for (const secreto of [CODIGO_SECRETO, TOKENS.accessToken, TOKENS.refreshToken]) {
        expect(visible).not.toContain(secreto);
      }
    });
  });
});
