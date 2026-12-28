import { randomBytes, randomUUID } from "node:crypto";
import {
  MPAuthenticationError,
  MPBadRequestError,
  MPForbiddenError,
  MPNotFoundError,
  MPServerError,
} from "mercadopago";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cifrarToken, descifrarToken } from "../src/core/config/cifrado.js";
import { AppError, ServiceUnavailableError } from "../src/core/errors/AppError.js";

const {
  eventos,
  opcionesDeTransaccion,
  buscarConexion,
  actualizarConexion,
  actualizarVarias,
  guardarConexion,
  buscarNegocio,
  borrarStates,
  verificarAplicacion,
  renovarTokens,
} = vi.hoisted(() => ({
  eventos: [] as string[],
  opcionesDeTransaccion: [] as unknown[],
  buscarConexion: vi.fn(),
  actualizarConexion: vi.fn(),
  actualizarVarias: vi.fn(),
  guardarConexion: vi.fn(),
  buscarNegocio: vi.fn(),
  borrarStates: vi.fn(),
  verificarAplicacion: vi.fn(),
  renovarTokens: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  const conexionMercadoPago = {
    findUnique: buscarConexion,
    update: actualizarConexion,
    updateMany: actualizarVarias,
    upsert: guardarConexion,
  };
  const transaccion = {
    $executeRaw: async (partes: TemplateStringsArray, ...valores: unknown[]) => {
      eventos.push(`sql:${partes.join("?")}:${valores.join(",")}`);
      return 0;
    },
    conexionMercadoPago,
    negocio: { findUnique: buscarNegocio },
    estadoOAuthMercadoPago: { deleteMany: borrarStates },
  };

  return {
    prisma: {
      conexionMercadoPago,
      negocio: { findUnique: buscarNegocio },
      $transaction: async (
        operacion: (tx: typeof transaccion) => Promise<unknown>,
        opciones: unknown,
      ) => {
        opcionesDeTransaccion.push(opciones);
        const resultado = await operacion(transaccion);
        eventos.push("commit");
        return resultado;
      },
    },
  };
});

// Se simula la red (renovar tokens) y la configuración; la clasificación de errores por estado HTTP es la real.
vi.mock("../src/core/integraciones/mercadoPago.js", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()),
  verificarAplicacionConfigurada: verificarAplicacion,
  renovarTokens,
  crearCliente: (accessToken: string) => ({ accessToken }),
}));

const { ConexionMercadoPagoService } = await import(
  "../src/modules/mercadopago/conexionMercadoPago.service.js"
);
const { SinConexionMercadoPagoError, StateNoDisponibleError } = await import(
  "../src/modules/mercadopago/errores.js"
);

const AHORA = new Date("2031-06-01T12:00:00.000Z");
const MS_POR_DIA = 24 * 60 * 60 * 1000;
const ID_NEGOCIO = randomUUID();
const ID_ESTADO = randomUUID();
const CLAVE_DE_CIFRADO = randomBytes(32).toString("base64");
const MENSAJE_SIN_CONEXION =
  "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.";
const MENSAJE_SIN_CONFIGURAR = "Los pagos con Mercado Pago no están configurados.";

const dentroDe = (dias: number) => new Date(AHORA.getTime() + dias * MS_POR_DIA);
const cifrarAcceso = (token: string, idNegocio = ID_NEGOCIO) =>
  cifrarToken(token, { idNegocio, campo: "access" });
const cifrarRefresco = (token: string, idNegocio = ID_NEGOCIO) =>
  cifrarToken(token, { idNegocio, campo: "refresh" });

// Fila de una conexión vigente, tal como la devuelve el `select` del servicio.
const conexion = (cambios: Record<string, unknown> = {}) => ({
  estado: "CONECTADA",
  mpUserId: "100200300",
  accessTokenCifrado: cifrarAcceso("APP_USR-acceso-viejo"),
  refreshTokenCifrado: cifrarRefresco("TG-refresco-viejo"),
  venceEn: dentroDe(60),
  conectadoEn: new Date("2031-01-01T10:00:00.000Z"),
  ...cambios,
});

const sinTokens = (estado: "REVOCADA" | "DESCONECTADA") =>
  conexion({
    estado,
    accessTokenCifrado: null,
    refreshTokenCifrado: null,
    venceEn: null,
  });

// Todo lo que el servicio escribe o registra se revisa para que nunca contenga un token.
const TOKENS_SENSIBLES = [
  "APP_USR-acceso-viejo",
  "TG-refresco-viejo",
  "APP_USR-acceso-nuevo",
  "TG-refresco-nuevo",
];

const textoDeLosRegistros = (): string =>
  [console.error, console.warn, console.log]
    .flatMap((simulado) => vi.mocked(simulado).mock.calls)
    .map((argumentos) => JSON.stringify(argumentos, (_clave, valor: unknown) =>
      valor instanceof Error ? { nombre: valor.name, mensaje: valor.message } : valor,
    ))
    .join("\n");

describe("ConexionMercadoPagoService", () => {
  const servicio = new ConexionMercadoPagoService();

  beforeAll(() => {
    vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", CLAVE_DE_CIFRADO);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    eventos.length = 0;
    opcionesDeTransaccion.length = 0;
    for (const simulado of [
      buscarConexion,
      actualizarConexion,
      actualizarVarias,
      guardarConexion,
      buscarNegocio,
      borrarStates,
      verificarAplicacion,
      renovarTokens,
    ]) {
      simulado.mockReset();
    }
    buscarNegocio.mockResolvedValue({ activo: true });
    borrarStates.mockResolvedValue({ count: 0 });
    actualizarConexion.mockResolvedValue(undefined);
    actualizarVarias.mockResolvedValue({ count: 1 });
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(AHORA);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    vi.spyOn(console, "log").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("obtenerCliente (NEG-013, NEG-021, NEG-023, PAG-007, PAG-029)", () => {
    it("sin fila de conexión responde 503 con el texto aprobado y no llama a Mercado Pago", async () => {
      buscarConexion.mockResolvedValue(null);

      const error: unknown = await servicio.obtenerCliente(ID_NEGOCIO).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(SinConexionMercadoPagoError);
      expect(error).toMatchObject({ statusCode: 503, message: MENSAJE_SIN_CONEXION });
      expect(renovarTokens).not.toHaveBeenCalled();
    });

    it.each([["REVOCADA"], ["DESCONECTADA"]] as const)(
      "con la conexión %s responde 503 sin renovar ni llamar a Mercado Pago",
      async (estado) => {
        buscarConexion.mockResolvedValue(sinTokens(estado));

        const error: unknown = await servicio.obtenerCliente(ID_NEGOCIO).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(SinConexionMercadoPagoError);
        expect(error).toMatchObject({ statusCode: 503, message: MENSAJE_SIN_CONEXION });
        expect(renovarTokens).not.toHaveBeenCalled();
        expect(opcionesDeTransaccion).toHaveLength(0);
      },
    );

    it("con la aplicación sin configurar responde 503 con el mensaje de no configurado y no consulta la base", async () => {
      verificarAplicacion.mockImplementation(() => {
        throw new ServiceUnavailableError(MENSAJE_SIN_CONFIGURAR);
      });

      const error: unknown = await servicio.obtenerCliente(ID_NEGOCIO).catch((e: unknown) => e);

      expect(error).not.toBeInstanceOf(SinConexionMercadoPagoError);
      expect(error).toMatchObject({ statusCode: 503, message: MENSAJE_SIN_CONFIGURAR });
      expect(buscarConexion).not.toHaveBeenCalled();
    });

    it("con el token lejos de vencer devuelve el cliente del negocio sin renovar", async () => {
      buscarConexion.mockResolvedValue(conexion({ venceEn: dentroDe(60) }));

      const { cliente, mpUserId } = await servicio.obtenerCliente(ID_NEGOCIO);

      expect(cliente).toEqual({ accessToken: "APP_USR-acceso-viejo" });
      expect(mpUserId).toBe("100200300");
      expect(renovarTokens).not.toHaveBeenCalled();
      expect(opcionesDeTransaccion).toHaveLength(0);
    });

    it("usa el token de cada negocio, no el de otro", async () => {
      const otroNegocio = randomUUID();
      buscarConexion.mockResolvedValue(
        conexion({ accessTokenCifrado: cifrarAcceso("APP_USR-acceso-de-B", otroNegocio) }),
      );

      const error: unknown = await servicio.obtenerCliente(ID_NEGOCIO).catch((e: unknown) => e);

      // El token de B copiado a la fila de A no se descifra (NEG-014): 502 sin detalle.
      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({ statusCode: 502 });
      expect(textoDeLosRegistros()).not.toContain("APP_USR-acceso-de-B");
    });

    it("lee la fila con un select explícito por negocio y devuelve solo cliente y mpUserId", async () => {
      buscarConexion.mockResolvedValue(conexion());

      const resultado = await servicio.obtenerCliente(ID_NEGOCIO);

      const consulta = buscarConexion.mock.calls[0][0];
      expect(consulta.where).toEqual({ negocioId: ID_NEGOCIO });
      expect(consulta.select).toBeDefined();
      expect(consulta).not.toHaveProperty("include");
      expect(Object.keys(resultado).sort()).toEqual(["cliente", "mpUserId"]);
    });
  });

  describe("renovar bajo demanda (NEG-021, NEG-022, NEG-023)", () => {
    const TOKENS_NUEVOS = {
      accessToken: "APP_USR-acceso-nuevo",
      refreshToken: "TG-refresco-nuevo",
      mpUserId: "100200300",
      expiraEnSegundos: 15552000,
    };

    const SQL_LOCK_TIMEOUT = "sql:SET LOCAL lock_timeout = '5s':";
    const SQL_BLOQUEO = `sql:SELECT pg_advisory_xact_lock(3, hashtext(?)):${ID_NEGOCIO}`;

    // La primera lectura es la de fuera del bloqueo; la segunda, la de adentro.
    const leerDosVeces = (fuera: unknown, dentro: unknown = fuera) => {
      buscarConexion.mockResolvedValueOnce(fuera).mockResolvedValueOnce(dentro);
    };

    beforeEach(() => {
      renovarTokens.mockImplementation(async () => {
        eventos.push("mp:renovar");
        return TOKENS_NUEVOS;
      });
      actualizarConexion.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => {
          eventos.push(`update:${String(data.estado ?? "tokens")}`);
          return conexion(data);
        },
      );
      actualizarVarias.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => {
          eventos.push(`ultimoError:${String(data.ultimoError)}`);
          return { count: 1 };
        },
      );
    });

    it.each([[6], [1], [-2]])(
      "con el token a %s días de vencer (o vencido) renueva y guarda los dos tokens cifrados, el vencimiento y renovadoEn",
      async (dias) => {
        leerDosVeces(conexion({ venceEn: dentroDe(dias) }));

        const { cliente, mpUserId } = await servicio.obtenerCliente(ID_NEGOCIO);

        expect(renovarTokens).toHaveBeenCalledExactlyOnceWith("TG-refresco-viejo");
        expect(cliente).toEqual({ accessToken: "APP_USR-acceso-nuevo" });
        expect(mpUserId).toBe("100200300");
        const { where, data } = actualizarConexion.mock.calls[0][0];
        expect(where).toEqual({ negocioId: ID_NEGOCIO });
        expect(descifrarToken(data.accessTokenCifrado, { idNegocio: ID_NEGOCIO, campo: "access" })).toBe(
          "APP_USR-acceso-nuevo",
        );
        expect(descifrarToken(data.refreshTokenCifrado, { idNegocio: ID_NEGOCIO, campo: "refresh" })).toBe(
          "TG-refresco-nuevo",
        );
        expect(data.venceEn).toEqual(new Date(AHORA.getTime() + 15552000 * 1000));
        expect(data.renovadoEn).toEqual(AHORA);
        expect(data.ultimoError).toBeNull();
        expect(JSON.stringify(data)).not.toContain("APP_USR-acceso-nuevo");
        expect(JSON.stringify(data)).not.toContain("TG-refresco-nuevo");
      },
    );

    it("con exactamente 7 días de vigencia no renueva; con menos de 7 días sí (umbral)", async () => {
      buscarConexion.mockResolvedValue(conexion({ venceEn: dentroDe(7) }));
      await servicio.obtenerCliente(ID_NEGOCIO);
      expect(renovarTokens).not.toHaveBeenCalled();

      buscarConexion.mockReset();
      leerDosVeces(conexion({ venceEn: new Date(dentroDe(7).getTime() - 1) }));
      await servicio.obtenerCliente(ID_NEGOCIO);
      expect(renovarTokens).toHaveBeenCalledOnce();
    });

    it("sin expires_in asume 180 días de vigencia", async () => {
      renovarTokens.mockResolvedValue({ ...TOKENS_NUEVOS, expiraEnSegundos: undefined });
      leerDosVeces(conexion({ venceEn: dentroDe(2) }));

      await servicio.obtenerCliente(ID_NEGOCIO);

      expect(actualizarConexion.mock.calls[0][0].data.venceEn).toEqual(dentroDe(180));
    });

    it("renueva bajo el bloqueo (3, negocio) con lock_timeout y las opciones de la transacción", async () => {
      leerDosVeces(conexion({ venceEn: dentroDe(2) }));

      await servicio.obtenerCliente(ID_NEGOCIO);

      const posicionTimeout = eventos.indexOf(SQL_LOCK_TIMEOUT);
      const posicionBloqueo = eventos.indexOf(SQL_BLOQUEO);
      expect(posicionTimeout).toBeGreaterThanOrEqual(0);
      expect(posicionBloqueo).toBeGreaterThan(posicionTimeout);
      expect(eventos.indexOf("mp:renovar")).toBeGreaterThan(posicionBloqueo);
      expect(eventos.indexOf("update:tokens")).toBeGreaterThan(eventos.indexOf("mp:renovar"));
      expect(eventos.indexOf("commit")).toBeGreaterThan(eventos.indexOf("update:tokens"));
      expect(opcionesDeTransaccion).toEqual([{ maxWait: 5000, timeout: 15000 }]);
    });

    it("si otro pedido ya renovó (el access token cifrado cambió), usa esos tokens sin llamar a Mercado Pago", async () => {
      leerDosVeces(
        conexion({ venceEn: dentroDe(2) }),
        conexion({
          accessTokenCifrado: cifrarAcceso("APP_USR-acceso-nuevo"),
          refreshTokenCifrado: cifrarRefresco("TG-refresco-nuevo"),
          venceEn: dentroDe(180),
        }),
      );

      const { cliente } = await servicio.obtenerCliente(ID_NEGOCIO);

      expect(cliente).toEqual({ accessToken: "APP_USR-acceso-nuevo" });
      expect(renovarTokens).not.toHaveBeenCalled();
      expect(actualizarConexion).not.toHaveBeenCalled();
    });

    it("si otro pedido ya revocó o desconectó la conexión, responde 503 sin llamar a Mercado Pago", async () => {
      leerDosVeces(conexion({ venceEn: dentroDe(2) }), sinTokens("DESCONECTADA"));

      const error: unknown = await servicio.obtenerCliente(ID_NEGOCIO).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(SinConexionMercadoPagoError);
      expect(renovarTokens).not.toHaveBeenCalled();
      expect(actualizarConexion).not.toHaveBeenCalled();
    });

    it.each([[2], [-1]])(
      "negocio inactivo con el token a %s días de vencer: renueva, guarda los dos tokens y devuelve el cliente nuevo (NEG-022)",
      async (dias) => {
        buscarNegocio.mockResolvedValue({ activo: false });
        leerDosVeces(conexion({ venceEn: dentroDe(dias) }));

        const { cliente } = await servicio.obtenerCliente(ID_NEGOCIO);

        expect(renovarTokens).toHaveBeenCalledExactlyOnceWith("TG-refresco-viejo");
        expect(cliente).toEqual({ accessToken: "APP_USR-acceso-nuevo" });
        const { data } = actualizarConexion.mock.calls[0][0];
        expect(descifrarToken(data.accessTokenCifrado, { idNegocio: ID_NEGOCIO, campo: "access" })).toBe(
          "APP_USR-acceso-nuevo",
        );
        expect(descifrarToken(data.refreshTokenCifrado, { idNegocio: ID_NEGOCIO, campo: "refresh" })).toBe(
          "TG-refresco-nuevo",
        );
      },
    );

    it("negocio inactivo cuyo refresh token es rechazado: la conexión queda REVOCADA y responde 503 (NEG-022, NEG-023)", async () => {
      buscarNegocio.mockResolvedValue({ activo: false });
      leerDosVeces(conexion({ venceEn: dentroDe(2) }));
      renovarTokens.mockRejectedValue(
        new MPBadRequestError({ status: 400, message: "invalid_grant" }),
      );

      const error: unknown = await servicio.obtenerCliente(ID_NEGOCIO).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(SinConexionMercadoPagoError);
      expect(actualizarConexion.mock.calls[0][0].data).toMatchObject({
        estado: "REVOCADA",
        accessTokenCifrado: null,
        refreshTokenCifrado: null,
        ultimoError: "renovacion_rechazada",
      });
    });

    it("negocio inactivo con el token todavía vigente no se ve afectado (NEG-022)", async () => {
      buscarNegocio.mockResolvedValue({ activo: false });
      buscarConexion.mockResolvedValue(conexion({ venceEn: dentroDe(60) }));

      const { cliente } = await servicio.obtenerCliente(ID_NEGOCIO);

      expect(cliente).toEqual({ accessToken: "APP_USR-acceso-viejo" });
      expect(buscarNegocio).not.toHaveBeenCalled();
    });

    it("negocio reactivado con el token vencido renueva con normalidad (NEG-022)", async () => {
      buscarNegocio.mockResolvedValue({ activo: true });
      leerDosVeces(conexion({ venceEn: dentroDe(-1) }));

      const { cliente } = await servicio.obtenerCliente(ID_NEGOCIO);

      expect(cliente).toEqual({ accessToken: "APP_USR-acceso-nuevo" });
    });

    it.each([
      ["400", () => new MPBadRequestError({ status: 400, message: "invalid_grant TG-refresco-viejo" })],
      ["401", () => new MPAuthenticationError({ status: 401, message: "invalid_token" })],
      ["403", () => new MPForbiddenError({ status: 403, message: "forbidden" })],
    ])(
      "renovación rechazada con %s: la conexión queda REVOCADA, sin tokens, y responde 503 después del commit (NEG-023)",
      async (_estado, crearError) => {
        leerDosVeces(conexion({ venceEn: dentroDe(2) }));
        renovarTokens.mockRejectedValue(crearError());

        const error: unknown = await servicio.obtenerCliente(ID_NEGOCIO).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(SinConexionMercadoPagoError);
        expect(error).toMatchObject({ statusCode: 503, message: MENSAJE_SIN_CONEXION });
        expect(actualizarConexion).toHaveBeenCalledExactlyOnceWith({
          where: { negocioId: ID_NEGOCIO },
          data: {
            estado: "REVOCADA",
            accessTokenCifrado: null,
            refreshTokenCifrado: null,
            venceEn: null,
            ultimoError: "renovacion_rechazada",
          },
        });
        // El cambio se confirma antes de lanzar el 503: la transacción no lo revierte.
        expect(eventos.indexOf("update:REVOCADA")).toBeLessThan(eventos.indexOf("commit"));
        expect(textoDeLosRegistros()).not.toContain("TG-refresco-viejo");
      },
    );

    it.each([
      ["5xx", () => new MPServerError({ status: 503, message: "unavailable" })],
      ["red", () => new Error("ECONNRESET en la renovación con TG-refresco-viejo")],
      ["429", () => Object.assign(new Error("too many requests"), { status: 429 })],
    ])(
      "falla transitoria (%s): la fila no cambia, queda renovacion_fallida fuera de la transacción y responde 502 sin detalle (NEG-021)",
      async (_tipo, crearError) => {
        leerDosVeces(conexion({ venceEn: dentroDe(2) }));
        renovarTokens.mockRejectedValue(crearError());

        const error: unknown = await servicio.obtenerCliente(ID_NEGOCIO).catch((e: unknown) => e);

        expect(error).toBeInstanceOf(AppError);
        expect(error).not.toBeInstanceOf(SinConexionMercadoPagoError);
        expect(error).toMatchObject({ statusCode: 502 });
        expect((error as Error).message).not.toContain("ECONNRESET");
        expect((error as Error).message).not.toContain("TG-refresco");
        expect(actualizarConexion).not.toHaveBeenCalled();
        expect(actualizarVarias).toHaveBeenCalledExactlyOnceWith({
          where: { negocioId: ID_NEGOCIO, estado: "CONECTADA" },
          data: { ultimoError: "renovacion_fallida" },
        });
        expect(eventos.indexOf("ultimoError:renovacion_fallida")).toBeGreaterThan(
          eventos.indexOf("commit"),
        );
        expect(textoDeLosRegistros()).not.toContain("TG-refresco-viejo");
      },
    );

    it("si no puede registrar el último error igual responde 502 y no propaga la falla del registro", async () => {
      leerDosVeces(conexion({ venceEn: dentroDe(2) }));
      renovarTokens.mockRejectedValue(new Error("red caída"));
      actualizarVarias.mockRejectedValue(new Error("base caída"));

      const error: unknown = await servicio.obtenerCliente(ID_NEGOCIO).catch((e: unknown) => e);

      expect(error).toMatchObject({ statusCode: 502 });
    });
  });

  describe("ejecutar y recuperación de un rechazo por credenciales (NEG-023)", () => {
    const rechazo401 = () => new MPAuthenticationError({ status: 401, message: "invalid_token" });

    beforeEach(() => {
      renovarTokens.mockResolvedValue({
        accessToken: "APP_USR-acceso-nuevo",
        refreshToken: "TG-refresco-nuevo",
        mpUserId: "100200300",
        expiraEnSegundos: 15552000,
      });
      actualizarConexion.mockImplementation(async ({ data }: { data: Record<string, unknown> }) =>
        conexion(data),
      );
    });

    it("una operación exitosa devuelve su resultado con el cliente del negocio y no renueva", async () => {
      buscarConexion.mockResolvedValue(conexion());
      const operacion = vi.fn().mockResolvedValue("preferencia-creada");

      const resultado = await servicio.ejecutar(ID_NEGOCIO, operacion);

      expect(resultado).toBe("preferencia-creada");
      expect(operacion).toHaveBeenCalledExactlyOnceWith({
        cliente: { accessToken: "APP_USR-acceso-viejo" },
        mpUserId: "100200300",
      });
      expect(renovarTokens).not.toHaveBeenCalled();
    });

    it("un 401 renueva una vez, reintenta con el token nuevo y termina bien sin cambiar el estado", async () => {
      buscarConexion.mockResolvedValue(conexion());
      const operacion = vi
        .fn()
        .mockRejectedValueOnce(rechazo401())
        .mockResolvedValueOnce("hecho");

      const resultado = await servicio.ejecutar(ID_NEGOCIO, operacion);

      expect(resultado).toBe("hecho");
      expect(operacion).toHaveBeenCalledTimes(2);
      expect(operacion.mock.calls[0][0].cliente).toEqual({ accessToken: "APP_USR-acceso-viejo" });
      expect(operacion.mock.calls[1][0].cliente).toEqual({ accessToken: "APP_USR-acceso-nuevo" });
      expect(renovarTokens).toHaveBeenCalledExactlyOnceWith("TG-refresco-viejo");
      expect(actualizarConexion.mock.calls[0][0].data).not.toHaveProperty("estado");
      expect(actualizarVarias).not.toHaveBeenCalled();
    });

    it("un 401 cuando otro pedido ya renovó reintenta con ese token sin llamar a Mercado Pago", async () => {
      buscarConexion.mockResolvedValueOnce(conexion()).mockResolvedValueOnce(
        conexion({
          accessTokenCifrado: cifrarAcceso("APP_USR-acceso-nuevo"),
          refreshTokenCifrado: cifrarRefresco("TG-refresco-nuevo"),
          venceEn: dentroDe(180),
        }),
      );
      const operacion = vi
        .fn()
        .mockRejectedValueOnce(rechazo401())
        .mockResolvedValueOnce("hecho");

      await expect(servicio.ejecutar(ID_NEGOCIO, operacion)).resolves.toBe("hecho");

      expect(operacion.mock.calls[1][0].cliente).toEqual({ accessToken: "APP_USR-acceso-nuevo" });
      expect(renovarTokens).not.toHaveBeenCalled();
    });

    it("un segundo 401 tras una renovación exitosa conserva la conexión y propaga el error de la operación", async () => {
      buscarConexion.mockResolvedValue(conexion());
      const segundoRechazo = rechazo401();
      const operacion = vi
        .fn()
        .mockRejectedValueOnce(rechazo401())
        .mockRejectedValueOnce(segundoRechazo);

      await expect(servicio.ejecutar(ID_NEGOCIO, operacion)).rejects.toBe(segundoRechazo);

      expect(operacion).toHaveBeenCalledTimes(2);
      expect(renovarTokens).toHaveBeenCalledOnce();
      // La única escritura es la de la renovación: no cambia el estado ni borra los tokens.
      expect(actualizarConexion).toHaveBeenCalledOnce();
      expect(actualizarConexion.mock.calls[0][0].data).not.toHaveProperty("estado");
      expect(actualizarVarias).not.toHaveBeenCalled();
      expect(textoDeLosRegistros()).not.toContain("APP_USR-acceso");
    });

    it("un segundo 401 registra los códigos de Mercado Pago sin su mensaje ni textos libres (NEG-014)", async () => {
      buscarConexion.mockResolvedValue(conexion());
      const operacion = vi.fn().mockRejectedValue(
        new MPAuthenticationError({
          status: 401,
          message: "mensaje-secreto",
          error: "unauthorized",
          cause: [
            { code: 7, description: "descripcion-secreta" },
            { code: "APP_USR-codigo-secreto" },
            null,
          ],
        }),
      );

      await servicio.ejecutar(ID_NEGOCIO, operacion).catch((e: unknown) => e);

      const registros = textoDeLosRegistros();
      expect(registros).toContain("MPAuthenticationError (401), error: unauthorized, causas: 7");
      expect(registros).toContain(ID_NEGOCIO);
      expect(registros).not.toContain("secret");
    });

    it("un segundo 401 con un código de error que no es un identificador simple no lo registra (NEG-014)", async () => {
      buscarConexion.mockResolvedValue(conexion());
      const operacion = vi
        .fn()
        .mockRejectedValue(
          new MPAuthenticationError({ status: 401, error: "APP_USR-123-secreto" }),
        );

      await servicio.ejecutar(ID_NEGOCIO, operacion).catch((e: unknown) => e);

      expect(textoDeLosRegistros()).toContain("MPAuthenticationError (401)");
      expect(textoDeLosRegistros()).not.toContain("secreto");
    });

    it("un 401 cuya renovación es rechazada deja la conexión REVOCADA, responde 503 y no reintenta", async () => {
      buscarConexion.mockResolvedValue(conexion());
      renovarTokens.mockRejectedValue(new MPBadRequestError({ status: 400, message: "invalid_grant" }));
      const operacion = vi.fn().mockRejectedValue(rechazo401());

      const error: unknown = await servicio.ejecutar(ID_NEGOCIO, operacion).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(SinConexionMercadoPagoError);
      expect(operacion).toHaveBeenCalledOnce();
      expect(actualizarConexion.mock.calls[0][0].data.ultimoError).toBe("renovacion_rechazada");
    });

    it("un 401 con una renovación que falla por red responde 502 y no reintenta ni revoca", async () => {
      buscarConexion.mockResolvedValue(conexion());
      renovarTokens.mockRejectedValue(new MPServerError({ status: 500, message: "caído" }));
      const operacion = vi.fn().mockRejectedValue(rechazo401());

      const error: unknown = await servicio.ejecutar(ID_NEGOCIO, operacion).catch((e: unknown) => e);

      expect(error).toMatchObject({ statusCode: 502 });
      expect(operacion).toHaveBeenCalledOnce();
      expect(actualizarConexion).not.toHaveBeenCalled();
    });

    it("un 403 en la operación no revoca ni renueva y se propaga con su error propio", async () => {
      buscarConexion.mockResolvedValue(conexion());
      const rechazo = new MPForbiddenError({ status: 403, message: "política del vendedor" });
      const operacion = vi.fn().mockRejectedValue(rechazo);

      await expect(servicio.ejecutar(ID_NEGOCIO, operacion)).rejects.toBe(rechazo);

      expect(operacion).toHaveBeenCalledOnce();
      expect(renovarTokens).not.toHaveBeenCalled();
      expect(actualizarConexion).not.toHaveBeenCalled();
      expect(actualizarVarias).not.toHaveBeenCalled();
    });

    it.each([
      ["400", () => new MPBadRequestError({ status: 400, message: "datos inválidos" })],
      ["404", () => new MPNotFoundError({ status: 404, message: "no existe" })],
      ["5xx", () => new MPServerError({ status: 500, message: "caído" })],
      ["red", () => new Error("ECONNRESET")],
    ])("un error %s ajeno a las credenciales no revoca y se propaga sin cambios", async (_tipo, crearError) => {
      buscarConexion.mockResolvedValue(conexion());
      const rechazo = crearError();
      const operacion = vi.fn().mockRejectedValue(rechazo);

      await expect(servicio.ejecutar(ID_NEGOCIO, operacion)).rejects.toBe(rechazo);

      expect(operacion).toHaveBeenCalledOnce();
      expect(renovarTokens).not.toHaveBeenCalled();
      expect(actualizarConexion).not.toHaveBeenCalled();
      expect(actualizarVarias).not.toHaveBeenCalled();
    });

    it("un error ajeno en el reintento tras renovar se propaga sin revocar", async () => {
      buscarConexion.mockResolvedValue(conexion());
      const falla = new MPServerError({ status: 500, message: "caído" });
      const operacion = vi
        .fn()
        .mockRejectedValueOnce(rechazo401())
        .mockRejectedValueOnce(falla);

      await expect(servicio.ejecutar(ID_NEGOCIO, operacion)).rejects.toBe(falla);

      expect(actualizarVarias).not.toHaveBeenCalled();
    });

    it("sin conexión vigente se propaga SinConexionMercadoPagoError sin ejecutar la operación ni llamar a Mercado Pago", async () => {
      buscarConexion.mockResolvedValue(null);
      const operacion = vi.fn();

      const error: unknown = await servicio.ejecutar(ID_NEGOCIO, operacion).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(SinConexionMercadoPagoError);
      expect(operacion).not.toHaveBeenCalled();
      expect(renovarTokens).not.toHaveBeenCalled();
    });

    it("una operación que lanza SinConexionMercadoPagoError la propaga sin renovar", async () => {
      buscarConexion.mockResolvedValue(conexion());
      const sinConexion = new SinConexionMercadoPagoError();
      const operacion = vi.fn().mockRejectedValue(sinConexion);

      await expect(servicio.ejecutar(ID_NEGOCIO, operacion)).rejects.toBe(sinConexion);

      expect(renovarTokens).not.toHaveBeenCalled();
    });
  });

  describe("guardarConexion (NEG-014, NEG-017, NEG-020)", () => {
    const SQL_BLOQUEO = `sql:SELECT pg_advisory_xact_lock(3, hashtext(?)):${ID_NEGOCIO}`;
    const TOKENS_DEL_CALLBACK = {
      accessToken: "APP_USR-acceso-nuevo",
      refreshToken: "TG-refresco-nuevo",
      mpUserId: "222",
      expiraEnSegundos: 3600,
    };

    beforeEach(() => {
      buscarConexion.mockResolvedValue(null);
      borrarStates.mockImplementation(async () => {
        eventos.push("consumirState");
        return { count: 1 };
      });
      guardarConexion.mockImplementation(async () => {
        eventos.push("upsert");
        return undefined;
      });
    });

    it("hace upsert bajo el bloqueo (3, negocio) con estado CONECTADA, tokens cifrados con su AAD, conectadoEn y sin error previo", async () => {
      await servicio.guardarConexion(ID_NEGOCIO, TOKENS_DEL_CALLBACK, AHORA, ID_ESTADO);

      expect(eventos.indexOf(SQL_BLOQUEO)).toBeGreaterThanOrEqual(0);
      expect(eventos.indexOf("upsert")).toBeGreaterThan(eventos.indexOf(SQL_BLOQUEO));
      expect(eventos.indexOf("commit")).toBeGreaterThan(eventos.indexOf("upsert"));
      expect(opcionesDeTransaccion).toEqual([{ maxWait: 5000, timeout: 15000 }]);
      const { where, create, update } = guardarConexion.mock.calls[0][0];
      expect(where).toEqual({ negocioId: ID_NEGOCIO });
      expect(create.negocioId).toBe(ID_NEGOCIO);
      for (const datos of [create, update]) {
        expect(datos.estado).toBe("CONECTADA");
        expect(datos.mpUserId).toBe("222");
        expect(datos.conectadoEn).toEqual(AHORA);
        expect(datos.venceEn).toEqual(new Date(AHORA.getTime() + 3600 * 1000));
        expect(datos.renovadoEn).toBeNull();
        expect(datos.ultimoError).toBeNull();
        expect(descifrarToken(datos.accessTokenCifrado, { idNegocio: ID_NEGOCIO, campo: "access" })).toBe(
          "APP_USR-acceso-nuevo",
        );
        expect(descifrarToken(datos.refreshTokenCifrado, { idNegocio: ID_NEGOCIO, campo: "refresh" })).toBe(
          "TG-refresco-nuevo",
        );
        expect(JSON.stringify(datos)).not.toContain("APP_USR-acceso-nuevo");
        expect(JSON.stringify(datos)).not.toContain("TG-refresco-nuevo");
      }
    });

    it("cada token queda atado a su negocio y a su campo", async () => {
      await servicio.guardarConexion(ID_NEGOCIO, TOKENS_DEL_CALLBACK, AHORA, ID_ESTADO);

      const { accessTokenCifrado, refreshTokenCifrado } = guardarConexion.mock.calls[0][0].update;
      expect(() =>
        descifrarToken(accessTokenCifrado, { idNegocio: randomUUID(), campo: "access" }),
      ).toThrow();
      expect(() =>
        descifrarToken(accessTokenCifrado, { idNegocio: ID_NEGOCIO, campo: "refresh" }),
      ).toThrow();
      expect(() =>
        descifrarToken(refreshTokenCifrado, { idNegocio: ID_NEGOCIO, campo: "access" }),
      ).toThrow();
    });

    it("sin expires_in asume 180 días de vigencia", async () => {
      await servicio.guardarConexion(
        ID_NEGOCIO,
        { ...TOKENS_DEL_CALLBACK, expiraEnSegundos: undefined },
        AHORA,
        ID_ESTADO,
      );

      expect(guardarConexion.mock.calls[0][0].update.venceEn).toEqual(dentroDe(180));
    });

    it("al reconectar con otra cuenta reemplaza todo y registra el cambio de cuenta sin tokens después del commit (D11)", async () => {
      buscarConexion.mockResolvedValue({ mpUserId: "111" });

      await servicio.guardarConexion(ID_NEGOCIO, TOKENS_DEL_CALLBACK, AHORA, ID_ESTADO);

      expect(guardarConexion.mock.calls[0][0].update.mpUserId).toBe("222");
      expect(console.warn).toHaveBeenCalledExactlyOnceWith(
        `[MERCADOPAGO] El negocio ${ID_NEGOCIO} cambió de cuenta de Mercado Pago (111 → 222).`,
      );
      expect(textoDeLosRegistros()).not.toContain("APP_USR-acceso-nuevo");
      expect(textoDeLosRegistros()).not.toContain("TG-refresco-nuevo");
    });

    it("al reconectar con la misma cuenta o por primera vez no registra un cambio de cuenta", async () => {
      buscarConexion.mockResolvedValue({ mpUserId: "222" });
      await servicio.guardarConexion(ID_NEGOCIO, TOKENS_DEL_CALLBACK, AHORA, ID_ESTADO);

      buscarConexion.mockResolvedValue(null);
      await servicio.guardarConexion(ID_NEGOCIO, TOKENS_DEL_CALLBACK, AHORA, ID_ESTADO);

      expect(console.warn).not.toHaveBeenCalled();
    });

    it("S1: relee que el negocio siga activo dentro del bloqueo y antes del upsert", async () => {
      buscarNegocio.mockImplementation(async () => {
        eventos.push("leerNegocio");
        return { activo: true };
      });

      await servicio.guardarConexion(ID_NEGOCIO, TOKENS_DEL_CALLBACK, AHORA, ID_ESTADO);

      expect(buscarNegocio).toHaveBeenCalledExactlyOnceWith({
        where: { id: ID_NEGOCIO },
        select: { activo: true },
      });
      expect(eventos.indexOf("leerNegocio")).toBeGreaterThan(eventos.indexOf(SQL_BLOQUEO));
      expect(eventos.indexOf("upsert")).toBeGreaterThan(eventos.indexOf("leerNegocio"));
    });

    it("consume el state bajo el bloqueo, después de releer el negocio y antes del upsert, sin exigir vigencia (NEG-017)", async () => {
      buscarNegocio.mockImplementation(async () => {
        eventos.push("leerNegocio");
        return { activo: true };
      });

      await servicio.guardarConexion(ID_NEGOCIO, TOKENS_DEL_CALLBACK, AHORA, ID_ESTADO);

      // Sin `venceEn`: un state que vence durante el canje del code no se rechaza.
      expect(borrarStates).toHaveBeenCalledExactlyOnceWith({
        where: { id: ID_ESTADO, negocioId: ID_NEGOCIO },
      });
      expect(eventos.indexOf("leerNegocio")).toBeGreaterThan(eventos.indexOf(SQL_BLOQUEO));
      expect(eventos.indexOf("consumirState")).toBeGreaterThan(eventos.indexOf("leerNegocio"));
      expect(eventos.indexOf("upsert")).toBeGreaterThan(eventos.indexOf("consumirState"));
    });

    it("si el state ya no existe no guarda ni confirma la transacción (NEG-017, NEG-019)", async () => {
      buscarConexion.mockResolvedValue({ mpUserId: "111" });
      borrarStates.mockResolvedValue({ count: 0 });

      await expect(
        servicio.guardarConexion(ID_NEGOCIO, TOKENS_DEL_CALLBACK, AHORA, ID_ESTADO),
      ).rejects.toBeInstanceOf(StateNoDisponibleError);

      expect(guardarConexion).not.toHaveBeenCalled();
      expect(console.warn).not.toHaveBeenCalled();
      expect(eventos).not.toContain("commit");
    });

    it.each([
      ["inactivo", { activo: false }],
      ["inexistente", null],
    ])(
      "S1: un negocio %s al guardar no guarda tokens y responde 403 (NEG-017, D3)",
      async (_caso, negocio) => {
        buscarNegocio.mockResolvedValue(negocio);

        await expect(
          servicio.guardarConexion(ID_NEGOCIO, TOKENS_DEL_CALLBACK, AHORA, ID_ESTADO),
        ).rejects.toMatchObject({ statusCode: 403 });

        expect(guardarConexion).not.toHaveBeenCalled();
        expect(console.warn).not.toHaveBeenCalled();
        expect(textoDeLosRegistros()).not.toContain("APP_USR-acceso-nuevo");
        expect(textoDeLosRegistros()).not.toContain("TG-refresco-nuevo");
      },
    );

    it("sin la clave de cifrado responde 503 y no guarda nada", async () => {
      vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", "");

      try {
        await expect(
          servicio.guardarConexion(ID_NEGOCIO, TOKENS_DEL_CALLBACK, AHORA, ID_ESTADO),
        ).rejects.toMatchObject({ statusCode: 503, message: MENSAJE_SIN_CONFIGURAR });
      } finally {
        vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", CLAVE_DE_CIFRADO);
      }

      expect(guardarConexion).not.toHaveBeenCalled();
    });
  });

  describe("desconectar (NEG-019)", () => {
    const SQL_BLOQUEO = `sql:SELECT pg_advisory_xact_lock(3, hashtext(?)):${ID_NEGOCIO}`;
    const ESTADO_DESCONECTADO = {
      conectado: false,
      estado: "DESCONECTADA",
      mpUserId: null,
      conectadoEn: null,
    };

    it("borra tokens y vencimiento bajo el bloqueo, deja DESCONECTADA, conserva la fila y devuelve el estado", async () => {
      actualizarVarias.mockResolvedValue({ count: 1 });
      buscarConexion.mockResolvedValue({
        estado: "DESCONECTADA",
        mpUserId: "100200300",
        conectadoEn: new Date("2031-01-01T10:00:00.000Z"),
      });

      const estado = await servicio.desconectar(ID_NEGOCIO);

      expect(eventos).toContain(SQL_BLOQUEO);
      expect(actualizarVarias).toHaveBeenCalledExactlyOnceWith({
        where: { negocioId: ID_NEGOCIO, estado: { not: "DESCONECTADA" } },
        data: {
          estado: "DESCONECTADA",
          accessTokenCifrado: null,
          refreshTokenCifrado: null,
          venceEn: null,
          ultimoError: null,
        },
      });
      // La fila se conserva con su mpUserId y conectadoEn (D9); el estado informado no los muestra.
      expect(actualizarVarias.mock.calls[0][0].data).not.toHaveProperty("mpUserId");
      expect(actualizarVarias.mock.calls[0][0].data).not.toHaveProperty("conectadoEn");
      expect(estado).toEqual(ESTADO_DESCONECTADO);
    });

    it("S2: borra los state pendientes del negocio dentro del bloqueo, antes del commit", async () => {
      borrarStates.mockImplementation(async () => {
        eventos.push("borrarStates");
        return { count: 2 };
      });
      buscarConexion.mockResolvedValue(null);

      await servicio.desconectar(ID_NEGOCIO);

      expect(borrarStates).toHaveBeenCalledExactlyOnceWith({ where: { negocioId: ID_NEGOCIO } });
      expect(eventos.indexOf("borrarStates")).toBeGreaterThan(eventos.indexOf(SQL_BLOQUEO));
      expect(eventos.indexOf("commit")).toBeGreaterThan(eventos.indexOf("borrarStates"));
    });

    it("S2: borra los state también cuando no hay conexión que desconectar, y solo los del negocio indicado", async () => {
      const otroNegocio = randomUUID();
      actualizarVarias.mockResolvedValue({ count: 0 });
      buscarConexion.mockResolvedValue(null);

      await servicio.desconectar(otroNegocio);

      expect(borrarStates).toHaveBeenCalledExactlyOnceWith({ where: { negocioId: otroNegocio } });
    });

    it("es idempotente: sin fila o ya desconectada no cambia nada y responde DESCONECTADA", async () => {
      actualizarVarias.mockResolvedValue({ count: 0 });
      buscarConexion.mockResolvedValue(null);

      const sinFila = await servicio.desconectar(ID_NEGOCIO);

      buscarConexion.mockResolvedValue({
        estado: "DESCONECTADA",
        mpUserId: "100200300",
        conectadoEn: new Date("2031-01-01T10:00:00.000Z"),
      });
      const yaDesconectada = await servicio.desconectar(ID_NEGOCIO);

      expect(sinFila).toEqual(ESTADO_DESCONECTADO);
      expect(yaDesconectada).toEqual(ESTADO_DESCONECTADO);
      expect(actualizarVarias.mock.calls[0][0].where.estado).toEqual({ not: "DESCONECTADA" });
    });

    it("solo actúa sobre el negocio indicado", async () => {
      const otroNegocio = randomUUID();
      actualizarVarias.mockResolvedValue({ count: 1 });
      buscarConexion.mockResolvedValue(null);

      await servicio.desconectar(otroNegocio);

      expect(actualizarVarias.mock.calls[0][0].where.negocioId).toBe(otroNegocio);
      expect(buscarConexion.mock.calls[0][0].where).toEqual({ negocioId: otroNegocio });
    });
  });

  describe("consultarEstado (NEG-018)", () => {
    const CLAVES = ["conectado", "conectadoEn", "estado", "mpUserId"];

    it("con la conexión CONECTADA devuelve exactamente cuatro claves, con conectadoEn en ISO UTC", async () => {
      buscarConexion.mockResolvedValue({
        estado: "CONECTADA",
        mpUserId: "100200300",
        conectadoEn: new Date("2031-01-01T10:00:00.000Z"),
      });

      const estado = await servicio.consultarEstado(ID_NEGOCIO);

      expect(estado).toEqual({
        conectado: true,
        estado: "CONECTADA",
        mpUserId: "100200300",
        conectadoEn: "2031-01-01T10:00:00.000Z",
      });
      expect(Object.keys(estado).sort()).toEqual(CLAVES);
    });

    it("lee solo estado, mpUserId y conectadoEn con un select explícito por negocio", async () => {
      buscarConexion.mockResolvedValue(null);

      await servicio.consultarEstado(ID_NEGOCIO);

      const consulta = buscarConexion.mock.calls[0][0];
      expect(consulta.where).toEqual({ negocioId: ID_NEGOCIO });
      expect(consulta.select).toEqual({ estado: true, mpUserId: true, conectadoEn: true });
    });

    it("sin fila informa DESCONECTADA con mpUserId y conectadoEn nulos", async () => {
      buscarConexion.mockResolvedValue(null);

      const estado = await servicio.consultarEstado(ID_NEGOCIO);

      expect(estado).toEqual({
        conectado: false,
        estado: "DESCONECTADA",
        mpUserId: null,
        conectadoEn: null,
      });
      expect(Object.keys(estado).sort()).toEqual(CLAVES);
    });

    it("con la fila DESCONECTADA oculta mpUserId y conectadoEn", async () => {
      buscarConexion.mockResolvedValue({
        estado: "DESCONECTADA",
        mpUserId: "100200300",
        conectadoEn: new Date("2031-01-01T10:00:00.000Z"),
      });

      const estado = await servicio.consultarEstado(ID_NEGOCIO);

      expect(estado).toEqual({
        conectado: false,
        estado: "DESCONECTADA",
        mpUserId: null,
        conectadoEn: null,
      });
    });

    it("con la conexión REVOCADA conserva mpUserId y conectadoEn de la última conexión", async () => {
      buscarConexion.mockResolvedValue({
        estado: "REVOCADA",
        mpUserId: "100200300",
        conectadoEn: new Date("2031-01-01T10:00:00.000Z"),
      });

      const estado = await servicio.consultarEstado(ID_NEGOCIO);

      expect(estado).toEqual({
        conectado: false,
        estado: "REVOCADA",
        mpUserId: "100200300",
        conectadoEn: "2031-01-01T10:00:00.000Z",
      });
    });

    it("nunca devuelve un token aunque la fila lo traiga", async () => {
      buscarConexion.mockResolvedValue({
        estado: "CONECTADA",
        mpUserId: "100200300",
        conectadoEn: new Date("2031-01-01T10:00:00.000Z"),
        accessTokenCifrado: cifrarAcceso("APP_USR-acceso-viejo"),
        refreshTokenCifrado: cifrarRefresco("TG-refresco-viejo"),
      });

      const estado = await servicio.consultarEstado(ID_NEGOCIO);

      expect(Object.keys(estado).sort()).toEqual(CLAVES);
      expect(JSON.stringify(estado)).not.toContain("v1.");
    });
  });
});
