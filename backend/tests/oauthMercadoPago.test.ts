import { createHash, randomUUID } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { MockInstance } from "vitest";
import { AppError, ForbiddenError, ServiceUnavailableError } from "../src/core/errors/AppError.js";

const {
  buscarNegocio,
  borrarEstados,
  crearEstado,
  buscarEstado,
  buscarEstados,
  guardarConexion,
  verificarAplicacion,
  armarUrlAutorizacion,
  canjearCodigo,
} = vi.hoisted(() => ({
  buscarNegocio: vi.fn(),
  borrarEstados: vi.fn(),
  crearEstado: vi.fn(),
  buscarEstado: vi.fn(),
  buscarEstados: vi.fn(),
  guardarConexion: vi.fn(),
  verificarAplicacion: vi.fn(),
  armarUrlAutorizacion: vi.fn(),
  canjearCodigo: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    negocio: { findUnique: buscarNegocio },
    estadoOAuthMercadoPago: {
      deleteMany: borrarEstados,
      create: crearEstado,
      findUnique: buscarEstado,
      findMany: buscarEstados,
    },
  },
}));

// Se simulan la red y la configuración; la clasificación de errores por estado HTTP es la real.
vi.mock("../src/core/integraciones/mercadoPago.js", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()),
  verificarAplicacionConfigurada: verificarAplicacion,
  armarUrlAutorizacion,
  canjearCodigo,
}));

vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", () => ({
  ConexionMercadoPagoService: class {
    guardarConexion = guardarConexion;
  },
}));

const { OAuthMercadoPagoService } = await import(
  "../src/modules/mercadopago/oauthMercadoPago.service.js"
);
const { StateNoDisponibleError } = await import("../src/modules/mercadopago/errores.js");

const AHORA = new Date("2031-06-01T12:00:00.000Z");
const DIEZ_MINUTOS_MS = 10 * 60 * 1000;
const ID_NEGOCIO = randomUUID();
const ID_ESTADO = randomUUID();
const STATE_VALIDO = "A".repeat(43);
const HASH_DEL_STATE_VALIDO = createHash("sha256").update(STATE_VALIDO).digest("hex");
const CODIGO_SECRETO = "TG-codigo-de-un-solo-uso-8841";
const MENSAJE_SIN_CONFIGURAR = "Los pagos con Mercado Pago no están configurados.";

const TOKENS = {
  accessToken: "APP_USR-acceso-secreto-1234",
  refreshToken: "TG-refresco-secreto-5678",
  mpUserId: "100200300",
  expiraEnSegundos: 15552000,
};

const ESTADO_VIGENTE = {
  id: ID_ESTADO,
  negocioId: ID_NEGOCIO,
  venceEn: new Date(AHORA.getTime() + DIEZ_MINUTOS_MS),
};

const ESTADO_VENCIDO = {
  ...ESTADO_VIGENTE,
  venceEn: new Date(AHORA.getTime() - 1000),
};

// Todo borrado de un state concreto filtra también por su negocio.
const BORRADO_DEL_STATE = { where: { id: ID_ESTADO, negocioId: ID_NEGOCIO } };

let espias: MockInstance[] = [];

const textoRegistrado = (): string =>
  espias.flatMap((espia) => espia.mock.calls.map((llamada: unknown[]) => llamada.map(String).join(" "))).join("\n");

describe("OAuthMercadoPagoService", () => {
  let servicio: InstanceType<typeof OAuthMercadoPagoService>;

  beforeAll(() => {
    vi.useFakeTimers();
    vi.setSystemTime(AHORA);
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    for (const simulado of [
      buscarNegocio,
      borrarEstados,
      crearEstado,
      buscarEstado,
      buscarEstados,
      guardarConexion,
      verificarAplicacion,
      armarUrlAutorizacion,
      canjearCodigo,
    ]) {
      simulado.mockReset();
    }

    espias = [
      vi.spyOn(console, "log").mockImplementation(() => undefined),
      vi.spyOn(console, "warn").mockImplementation(() => undefined),
      vi.spyOn(console, "error").mockImplementation(() => undefined),
    ];

    buscarNegocio.mockResolvedValue({ activo: true });
    borrarEstados.mockResolvedValue({ count: 0 });
    crearEstado.mockResolvedValue({});
    buscarEstados.mockResolvedValue([]);
    armarUrlAutorizacion.mockImplementation(
      (state: string) => `https://auth.mercadopago.test/authorization?state=${state}`,
    );
    guardarConexion.mockResolvedValue(undefined);
    servicio = new OAuthMercadoPagoService();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("iniciarConexion", () => {
    it("negocio inactivo: 403 sin borrar ni crear ningún state (NEG-015)", async () => {
      buscarNegocio.mockResolvedValue({ activo: false });

      const error: unknown = await servicio.iniciarConexion(ID_NEGOCIO).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ForbiddenError);
      expect(borrarEstados).not.toHaveBeenCalled();
      expect(crearEstado).not.toHaveBeenCalled();
      expect(buscarEstados).not.toHaveBeenCalled();
      expect(armarUrlAutorizacion).not.toHaveBeenCalled();
    });

    it("negocio inexistente: 403 sin tocar los state", async () => {
      buscarNegocio.mockResolvedValue(null);

      await expect(servicio.iniciarConexion(ID_NEGOCIO)).rejects.toBeInstanceOf(ForbiddenError);
      expect(borrarEstados).not.toHaveBeenCalled();
      expect(crearEstado).not.toHaveBeenCalled();
    });

    it("lee solo si el negocio está activo, por el id del dueño", async () => {
      await servicio.iniciarConexion(ID_NEGOCIO);

      expect(buscarNegocio).toHaveBeenCalledWith({
        where: { id: ID_NEGOCIO },
        select: { activo: true },
      });
    });

    it("aplicación sin configurar: 503 sin borrar ni crear ningún state (PAG-007)", async () => {
      verificarAplicacion.mockImplementation(() => {
        throw new ServiceUnavailableError(MENSAJE_SIN_CONFIGURAR);
      });

      const error: unknown = await servicio.iniciarConexion(ID_NEGOCIO).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ServiceUnavailableError);
      expect((error as AppError).message).toBe(MENSAJE_SIN_CONFIGURAR);
      expect(borrarEstados).not.toHaveBeenCalled();
      expect(crearEstado).not.toHaveBeenCalled();
      expect(buscarEstados).not.toHaveBeenCalled();
    });

    it("descarta los state vencidos de cualquier negocio antes de guardar el nuevo", async () => {
      await servicio.iniciarConexion(ID_NEGOCIO);

      expect(borrarEstados).toHaveBeenCalledWith({ where: { venceEn: { lt: AHORA } } });
      expect(borrarEstados.mock.invocationCallOrder[0]).toBeLessThan(
        crearEstado.mock.invocationCallOrder[0],
      );
    });

    it("guarda solo el hash SHA-256 del state con el negocio y un vencimiento a 10 minutos", async () => {
      const { urlAutorizacion } = await servicio.iniciarConexion(ID_NEGOCIO);

      const state = armarUrlAutorizacion.mock.calls[0][0] as string;
      const hash = createHash("sha256").update(state).digest("hex");

      expect(crearEstado).toHaveBeenCalledOnce();
      expect(crearEstado).toHaveBeenCalledWith({
        data: {
          hashEstado: hash,
          negocioId: ID_NEGOCIO,
          venceEn: new Date(AHORA.getTime() + DIEZ_MINUTOS_MS),
        },
      });
      expect(JSON.stringify(crearEstado.mock.calls[0][0])).not.toContain(state);
      expect(urlAutorizacion).toBe(`https://auth.mercadopago.test/authorization?state=${state}`);
    });

    it("el state tiene 43 caracteres base64url y es distinto en cada intento", async () => {
      await servicio.iniciarConexion(ID_NEGOCIO);
      await servicio.iniciarConexion(ID_NEGOCIO);

      const primero = armarUrlAutorizacion.mock.calls[0][0] as string;
      const segundo = armarUrlAutorizacion.mock.calls[1][0] as string;

      expect(primero).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(segundo).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(primero).not.toBe(segundo);
    });

    it("con la conexión ya CONECTADA igual devuelve la URL: no consulta la conexión (D11)", async () => {
      const { urlAutorizacion } = await servicio.iniciarConexion(ID_NEGOCIO);

      expect(urlAutorizacion).toContain("https://auth.mercadopago.test/authorization");
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("si no se puede armar la URL no deja ningún state guardado", async () => {
      armarUrlAutorizacion.mockImplementation(() => {
        throw new Error("BACKEND_URL no está definido.");
      });

      await expect(servicio.iniciarConexion(ID_NEGOCIO)).rejects.toThrow("BACKEND_URL");
      expect(crearEstado).not.toHaveBeenCalled();
      expect(buscarEstados).not.toHaveBeenCalled();
    });

    it("después de crear el nuevo busca los state del negocio más allá de los 5 más nuevos (NEG-015)", async () => {
      await servicio.iniciarConexion(ID_NEGOCIO);

      expect(buscarEstados).toHaveBeenCalledExactlyOnceWith({
        where: { negocioId: ID_NEGOCIO },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: 5,
        select: { id: true },
      });
      expect(crearEstado.mock.invocationCallOrder[0]).toBeLessThan(
        buscarEstados.mock.invocationCallOrder[0],
      );
    });

    it("borra solo los sobrantes leídos, filtrando también por el negocio (NEG-015)", async () => {
      const sobrantes = [{ id: randomUUID() }, { id: randomUUID() }];
      buscarEstados.mockResolvedValue(sobrantes);

      await servicio.iniciarConexion(ID_NEGOCIO);

      expect(borrarEstados).toHaveBeenCalledTimes(2);
      expect(borrarEstados).toHaveBeenLastCalledWith({
        where: { negocioId: ID_NEGOCIO, id: { in: sobrantes.map(({ id }) => id) } },
      });
    });

    it("sin sobrantes el único borrado es el de los vencidos (NEG-015)", async () => {
      await servicio.iniciarConexion(ID_NEGOCIO);

      expect(borrarEstados).toHaveBeenCalledExactlyOnceWith({ where: { venceEn: { lt: AHORA } } });
    });
  });

  describe("procesarCallback", () => {
    beforeEach(() => {
      buscarEstado.mockResolvedValue(ESTADO_VIGENTE);
      borrarEstados.mockResolvedValue({ count: 1 });
      canjearCodigo.mockResolvedValue(TOKENS);
    });

    it.each([
      ["más corto de 43 caracteres", "A".repeat(42)],
      ["más largo de 43 caracteres", "A".repeat(44)],
      ["con caracteres no válidos", `${"A".repeat(42)}+`],
      ["vacío", ""],
    ])("un state %s responde 400 sin consultar la base ni llamar a Mercado Pago", async (_nombre, state) => {
      const error: unknown = await servicio
        .procesarCallback({ state, code: CODIGO_SECRETO })
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(AppError);
      expect((error as AppError).statusCode).toBe(400);
      expect(buscarEstado).not.toHaveBeenCalled();
      expect(borrarEstados).not.toHaveBeenCalled();
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("busca el state por su hash, nunca en claro", async () => {
      await servicio.procesarCallback({ state: STATE_VALIDO, code: CODIGO_SECRETO });

      expect(buscarEstado).toHaveBeenCalledOnce();
      const consulta = buscarEstado.mock.calls[0][0] as { where: { hashEstado: string } };
      expect(consulta.where).toEqual({ hashEstado: HASH_DEL_STATE_VALIDO });
      expect(JSON.stringify(consulta)).not.toContain(STATE_VALIDO);
    });

    it("un state inexistente o ya consumido responde 400 sin guardar ni llamar a Mercado Pago", async () => {
      buscarEstado.mockResolvedValue(null);

      const error: unknown = await servicio
        .procesarCallback({ state: STATE_VALIDO, code: CODIGO_SECRETO })
        .catch((e: unknown) => e);

      expect((error as AppError).statusCode).toBe(400);
      expect(borrarEstados).not.toHaveBeenCalled();
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("un state vencido responde 400, se borra y no guarda ni llama a Mercado Pago", async () => {
      buscarEstado.mockResolvedValue(ESTADO_VENCIDO);

      const error: unknown = await servicio
        .procesarCallback({ state: STATE_VALIDO, code: CODIGO_SECRETO })
        .catch((e: unknown) => e);

      expect((error as AppError).statusCode).toBe(400);
      expect(borrarEstados).toHaveBeenCalledExactlyOnceWith(BORRADO_DEL_STATE);
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("el negocio sale siempre de la fila del state (NEG-016)", async () => {
      const otroNegocio = randomUUID();
      buscarEstado.mockResolvedValue({ ...ESTADO_VIGENTE, negocioId: otroNegocio });

      const resultado = await servicio.procesarCallback({
        state: STATE_VALIDO,
        code: CODIGO_SECRETO,
      });

      expect(resultado).toBe("conectado");
      expect(buscarNegocio).toHaveBeenCalledWith({
        where: { id: otroNegocio },
        select: { activo: true },
      });
      expect(guardarConexion).toHaveBeenCalledWith(otroNegocio, TOKENS, AHORA, ID_ESTADO);
    });

    it("éxito: canjea el code, guarda la conexión consumiendo el state y devuelve conectado (NEG-017)", async () => {
      const resultado = await servicio.procesarCallback({
        state: STATE_VALIDO,
        code: CODIGO_SECRETO,
      });

      expect(resultado).toBe("conectado");
      expect(canjearCodigo).toHaveBeenCalledWith(CODIGO_SECRETO);
      expect(guardarConexion).toHaveBeenCalledExactlyOnceWith(ID_NEGOCIO, TOKENS, AHORA, ID_ESTADO);
      // El state no se consume al llegar: lo consume el guardado, bajo el bloqueo del negocio.
      expect(borrarEstados).not.toHaveBeenCalled();
    });

    it.each<[string, { code?: string; error?: string }, () => void, number]>([
      ["la autorización rechazada", { error: "access_denied" }, () => undefined, 0],
      ["un callback sin code", {}, () => undefined, 0],
      [
        "el negocio inactivo",
        { code: CODIGO_SECRETO },
        () => buscarNegocio.mockResolvedValue({ activo: false }),
        0,
      ],
      [
        "el canje fallido",
        { code: CODIGO_SECRETO },
        () => canjearCodigo.mockRejectedValue(new Error("invalid_grant")),
        1,
      ],
      [
        "el guardado fallido",
        { code: CODIGO_SECRETO },
        () => guardarConexion.mockRejectedValue(new Error("sin base")),
        1,
      ],
    ])("con %s descarta el state una sola vez, después del canje si lo hubo (NEG-016)", async (_nombre, consulta, preparar, canjes) => {
      preparar();

      const resultado = await servicio.procesarCallback({ state: STATE_VALIDO, ...consulta });

      expect(resultado).toBe("error");
      expect(borrarEstados).toHaveBeenCalledExactlyOnceWith(BORRADO_DEL_STATE);
      expect(canjearCodigo).toHaveBeenCalledTimes(canjes);
      const ordenDelBorrado = borrarEstados.mock.invocationCallOrder[0];
      expect(canjearCodigo.mock.invocationCallOrder.every((orden) => orden < ordenDelBorrado)).toBe(true);
    });

    it("si el state ya no está disponible al guardar devuelve error con una advertencia sin datos sensibles (NEG-019)", async () => {
      guardarConexion.mockRejectedValue(new StateNoDisponibleError());

      const resultado = await servicio.procesarCallback({
        state: STATE_VALIDO,
        code: CODIGO_SECRETO,
      });

      expect(resultado).toBe("error");
      expect(console.warn).toHaveBeenCalledExactlyOnceWith(
        `[MERCADOPAGO] La autorización del negocio ${ID_NEGOCIO} no se guardó: el state ya no está disponible (desconexión o uso simultáneo).`,
      );
      expect(console.error).not.toHaveBeenCalled();
      expect(textoRegistrado()).not.toContain(CODIGO_SECRETO);
      expect(textoRegistrado()).not.toContain(STATE_VALIDO);
    });

    it("si falla la relectura del negocio la excepción se propaga y el state igual se descarta", async () => {
      buscarNegocio.mockRejectedValue(new Error("sin base"));

      await expect(
        servicio.procesarCallback({ state: STATE_VALIDO, code: CODIGO_SECRETO }),
      ).rejects.toThrow("sin base");

      expect(borrarEstados).toHaveBeenCalledExactlyOnceWith(BORRADO_DEL_STATE);
    });

    it("si además falla el descarte no tapa la excepción original ni cambia el resultado", async () => {
      borrarEstados.mockRejectedValue(new Error("falla al descartar"));

      await expect(servicio.procesarCallback({ state: STATE_VALIDO })).resolves.toBe("error");

      buscarNegocio.mockRejectedValue(new Error("sin base"));
      await expect(
        servicio.procesarCallback({ state: STATE_VALIDO, code: CODIGO_SECRETO }),
      ).rejects.toThrow("sin base");
      expect(textoRegistrado()).toContain("No se pudo descartar el state del negocio");
    });

    it("error de Mercado Pago (autorización rechazada): devuelve error y no canjea ni guarda", async () => {
      const resultado = await servicio.procesarCallback({
        state: STATE_VALIDO,
        error: "access_denied",
      });

      expect(resultado).toBe("error");
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("sin code ni error: devuelve error sin canjear ni guardar", async () => {
      const resultado = await servicio.procesarCallback({ state: STATE_VALIDO });

      expect(resultado).toBe("error");
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("negocio inactivo al volver: devuelve error sin canjear ni guardar (NEG-017)", async () => {
      buscarNegocio.mockResolvedValue({ activo: false });

      const resultado = await servicio.procesarCallback({
        state: STATE_VALIDO,
        code: CODIGO_SECRETO,
      });

      expect(resultado).toBe("error");
      expect(canjearCodigo).not.toHaveBeenCalled();
      expect(guardarConexion).not.toHaveBeenCalled();
    });

    it("canje fallido: devuelve error sin guardar y registra solo el nombre y el estado del error", async () => {
      const falla = Object.assign(new Error(`invalid_grant ${CODIGO_SECRETO} ${TOKENS.accessToken}`), {
        name: "MPBadRequestError",
        status: 400,
      });
      canjearCodigo.mockRejectedValue(falla);

      const resultado = await servicio.procesarCallback({
        state: STATE_VALIDO,
        code: CODIGO_SECRETO,
      });

      expect(resultado).toBe("error");
      expect(guardarConexion).not.toHaveBeenCalled();
      expect(textoRegistrado()).toContain("MPBadRequestError (400)");
      expect(textoRegistrado()).not.toContain(CODIGO_SECRETO);
      expect(textoRegistrado()).not.toContain(TOKENS.accessToken);
    });

    it("falla al guardar la conexión: devuelve error y no registra los tokens", async () => {
      guardarConexion.mockRejectedValue(
        new Error(`fallo con ${TOKENS.accessToken} y ${TOKENS.refreshToken}`),
      );

      const resultado = await servicio.procesarCallback({
        state: STATE_VALIDO,
        code: CODIGO_SECRETO,
      });

      expect(resultado).toBe("error");
      expect(textoRegistrado()).not.toContain(TOKENS.accessToken);
      expect(textoRegistrado()).not.toContain(TOKENS.refreshToken);
    });

    it("ni el code ni los tokens llegan nunca al log, tampoco en el éxito (NEG-014)", async () => {
      await servicio.procesarCallback({ state: STATE_VALIDO, code: CODIGO_SECRETO });
      await servicio.procesarCallback({ state: STATE_VALIDO, error: "access_denied" });

      const registro = textoRegistrado();

      for (const secreto of [
        CODIGO_SECRETO,
        TOKENS.accessToken,
        TOKENS.refreshToken,
        STATE_VALIDO,
        "access_denied",
      ]) {
        expect(registro).not.toContain(secreto);
      }
    });
  });
});
