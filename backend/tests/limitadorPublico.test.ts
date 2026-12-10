import express from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Titular } from "../src/modules/bookings/bloqueoCancha.js";
import { filtroReservaFutura } from "../src/modules/bookings/filtrosReserva.js";
import type { TipoDeTope } from "../src/modules/bookings/politicaCobro.js";

const { eventos, contarPendientes, alBloquearTitular } = vi.hoisted(() => ({
  eventos: [] as string[],
  contarPendientes: vi.fn(),
  alBloquearTitular: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  const transaccion = {
    $executeRaw: async (partes: TemplateStringsArray, ...valores: unknown[]) => {
      const sql = partes.join("?");
      eventos.push(`sql:${sql}:${valores.join(",")}`);
      if (/pg_advisory_xact_lock\((2|4),/.test(sql)) {
        alBloquearTitular();
      }
      return 0;
    },
    booking: { count: contarPendientes },
  };

  return {
    prisma: {
      $transaction: async (
        operacion: (tx: typeof transaccion) => Promise<unknown>,
      ) => operacion(transaccion),
    },
  };
});

const cargarLimitadores = async (entorno: Record<string, string>) => {
  vi.resetModules();
  for (const [nombre, valor] of Object.entries(entorno)) {
    vi.stubEnv(nombre, valor);
  }
  // Mismo registro de módulos que los limitadores: así comparten la clase AppError.
  const { errorHandler } = await import(
    "../src/core/middlewares/errorHandler.js"
  );
  const limitadores = await import("../src/core/middlewares/limitadorPublico.js");
  return { ...limitadores, errorHandler };
};

const montar = (
  middleware: express.RequestHandler,
  errorHandler: express.ErrorRequestHandler,
  confianzaProxy: number | false = false,
) => {
  const app = express();
  app.set("trust proxy", confianzaProxy);
  app.post("/ruta", middleware, (_req, res) => {
    res.status(200).json({ ok: true });
  });
  app.use(errorHandler);
  return app;
};

const repetir = async (
  app: express.Express,
  veces: number,
  cabecera?: (indice: number) => string,
) => {
  const estados: number[] = [];
  for (let indice = 0; indice < veces; indice += 1) {
    const pedido = request(app).post("/ruta");
    if (cabecera) {
      pedido.set("X-Forwarded-For", cabecera(indice));
    }
    estados.push((await pedido).status);
  }
  return estados;
};

describe("limitadores públicos (RES-030)", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("limitadorCreacionPublica: con el máximo por defecto la solicitud 11 responde 429", async () => {
    const { limitadorCreacionPublica, errorHandler } = await cargarLimitadores({});
    const estados = await repetir(montar(limitadorCreacionPublica, errorHandler), 11);

    expect(estados.slice(0, 10)).toEqual(Array(10).fill(200));
    expect(estados[10]).toBe(429);
  });

  it("limitadorCreacionPublica: el 429 lleva el mensaje del límite", async () => {
    const { limitadorCreacionPublica, errorHandler } = await cargarLimitadores({
      LIMITE_CREACION_PUBLICA_MAXIMO: "1",
    });
    const app = montar(limitadorCreacionPublica, errorHandler);

    await request(app).post("/ruta");
    const respuesta = await request(app).post("/ruta");

    expect(respuesta.status).toBe(429);
    expect(respuesta.body.detail).toBe(
      "Demasiadas solicitudes. Intenta de nuevo más tarde.",
    );
  });

  it("limitadorCreacionPublica: lee el máximo de LIMITE_CREACION_PUBLICA_MAXIMO", async () => {
    const { limitadorCreacionPublica, errorHandler } = await cargarLimitadores({
      LIMITE_CREACION_PUBLICA_MAXIMO: "3",
    });
    const estados = await repetir(montar(limitadorCreacionPublica, errorHandler), 4);

    expect(estados).toEqual([200, 200, 200, 429]);
  });

  it("limitadorCreacionPublica: cuenta también las solicitudes rechazadas aguas abajo", async () => {
    const { limitadorCreacionPublica, errorHandler } = await cargarLimitadores({
      LIMITE_CREACION_PUBLICA_MAXIMO: "2",
    });
    const app = express();
    app.post("/ruta", limitadorCreacionPublica, (_req, res) => {
      res.status(400).json({ ok: false });
    });
    app.use(errorHandler);

    const estados: number[] = [];
    for (let indice = 0; indice < 3; indice += 1) {
      estados.push((await request(app).post("/ruta")).status);
    }

    expect(estados).toEqual([400, 400, 429]);
  });

  it("limitadorConsultaPublica: aplica su propio máximo, más permisivo por defecto", async () => {
    const { limitadorConsultaPublica, errorHandler } = await cargarLimitadores({});
    const estados = await repetir(montar(limitadorConsultaPublica, errorHandler), 61);

    expect(estados.slice(0, 60)).toEqual(Array(60).fill(200));
    expect(estados[60]).toBe(429);
  });

  it("limitadorConsultaPublica: lee el máximo de LIMITE_CONSULTA_PUBLICA_MAXIMO", async () => {
    const { limitadorConsultaPublica, errorHandler } = await cargarLimitadores({
      LIMITE_CONSULTA_PUBLICA_MAXIMO: "2",
    });
    const estados = await repetir(montar(limitadorConsultaPublica, errorHandler), 3);

    expect(estados).toEqual([200, 200, 429]);
  });

  it("los dos limitadores llevan contadores separados", async () => {
    const { limitadorCreacionPublica, limitadorConsultaPublica, errorHandler } =
      await cargarLimitadores({ LIMITE_CREACION_PUBLICA_MAXIMO: "1" });
    const creacion = montar(limitadorCreacionPublica, errorHandler);
    const consulta = montar(limitadorConsultaPublica, errorHandler);

    await request(creacion).post("/ruta");

    expect((await request(creacion).post("/ruta")).status).toBe(429);
    expect((await request(consulta).post("/ruta")).status).toBe(200);
  });

  it("limitadorLecturaPublica: con el máximo por defecto la consulta 121 responde 429", async () => {
    const { limitadorLecturaPublica, errorHandler } = await cargarLimitadores({});
    const estados = await repetir(montar(limitadorLecturaPublica, errorHandler), 121);

    expect(estados.slice(0, 120)).toEqual(Array(120).fill(200));
    expect(estados[120]).toBe(429);
  });

  it("limitadorLecturaPublica: lee el máximo de LIMITE_LECTURA_PUBLICA_MAXIMO", async () => {
    const { limitadorLecturaPublica, errorHandler } = await cargarLimitadores({
      LIMITE_LECTURA_PUBLICA_MAXIMO: "2",
    });
    const estados = await repetir(montar(limitadorLecturaPublica, errorHandler), 3);

    expect(estados).toEqual([200, 200, 429]);
  });

  it("agotar la lectura no consume el cupo de pagar y cancelar, ni al revés", async () => {
    const { limitadorLecturaPublica, limitadorConsultaPublica, errorHandler } =
      await cargarLimitadores({
        LIMITE_LECTURA_PUBLICA_MAXIMO: "1",
        LIMITE_CONSULTA_PUBLICA_MAXIMO: "2",
      });
    const lectura = montar(limitadorLecturaPublica, errorHandler);
    const acciones = montar(limitadorConsultaPublica, errorHandler);

    expect(await repetir(lectura, 2)).toEqual([200, 429]);
    expect(await repetir(acciones, 3)).toEqual([200, 200, 429]);

    const nuevos = await cargarLimitadores({
      LIMITE_LECTURA_PUBLICA_MAXIMO: "2",
      LIMITE_CONSULTA_PUBLICA_MAXIMO: "1",
    });
    const otraLectura = montar(nuevos.limitadorLecturaPublica, nuevos.errorHandler);
    const otrasAcciones = montar(nuevos.limitadorConsultaPublica, nuevos.errorHandler);

    expect(await repetir(otrasAcciones, 2)).toEqual([200, 429]);
    expect(await repetir(otraLectura, 3)).toEqual([200, 200, 429]);
  });

  it("una cabecera X-Forwarded-For falsificada no elude el límite sin proxy de confianza", async () => {
    const { limitadorCreacionPublica, errorHandler } = await cargarLimitadores({
      LIMITE_CREACION_PUBLICA_MAXIMO: "2",
    });
    const estados = await repetir(
      montar(limitadorCreacionPublica, errorHandler, false),
      3,
      (indice) => `203.0.113.${indice + 1}`,
    );

    expect(estados).toEqual([200, 200, 429]);
  });

  it("con un salto de proxy de confianza, cada IP del cliente lleva su contador", async () => {
    const { limitadorCreacionPublica, errorHandler } = await cargarLimitadores({
      LIMITE_CREACION_PUBLICA_MAXIMO: "1",
    });
    const app = montar(limitadorCreacionPublica, errorHandler, 1);
    const desde = async (ip: string) =>
      (await request(app).post("/ruta").set("X-Forwarded-For", ip)).status;

    expect(await desde("198.51.100.1")).toBe(200);
    expect(await desde("198.51.100.1")).toBe(429);
    expect(await desde("198.51.100.2")).toBe(200);
  });
});

describe("bloquearTitular: topes por titular (RES-031, RES-038, RES-039)", () => {
  // El reloj avanza mientras se espera la clave del titular: el conteo debe usar el instante
  // posterior (AHORA), no el previo al bloqueo.
  const ANTES_DEL_BLOQUEO = new Date("2026-12-10T14:59:53.000Z");
  const AHORA = new Date("2026-12-10T15:00:00.000Z");

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(ANTES_DEL_BLOQUEO);
    alBloquearTitular.mockReset();
    alBloquearTitular.mockImplementation(() => {
      vi.setSystemTime(AHORA);
    });
    eventos.length = 0;
    contarPendientes.mockReset();
    contarPendientes.mockImplementation(async () => {
      eventos.push("contar");
      return 0;
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  const ID_NEGOCIO = "negocio-1";
  const TELEFONO = "5491155551234";
  const telefono = (numero = TELEFONO): Titular => ({ tipo: "TELEFONO", telefono: numero });
  const cuenta: Titular = { tipo: "CUENTA", idUsuario: "usuario-1" };

  const ejecutar = async (
    titular: Titular = telefono(),
    tope: TipoDeTope = "PENDIENTES",
    idNegocio = ID_NEGOCIO,
  ) => {
    const { conBloqueoDeCancha, bloquearTitular } = await import(
      "../src/modules/bookings/bloqueoCancha.js"
    );
    return conBloqueoDeCancha("cancha-1", (tx) =>
      bloquearTitular(tx, idNegocio, titular, tope),
    );
  };

  const filtroContado = () => contarPendientes.mock.calls[0][0].where;

  it("toma pg_advisory_xact_lock(2, hashtext(negocio || ':' || telefono)) después del bloqueo de cancha", async () => {
    await ejecutar();

    const bloqueos = eventos.filter((e) => e.includes("pg_advisory_xact_lock"));

    expect(bloqueos).toHaveLength(2);
    expect(bloqueos[0]).toContain("pg_advisory_xact_lock(hashtext(?))");
    expect(bloqueos[0]).toContain("cancha-1");
    expect(bloqueos[1]).toContain("pg_advisory_xact_lock(2, hashtext(? || ':' || ?))");
    expect(bloqueos[1]).toContain("negocio-1,5491155551234");
  });

  it("la cuenta toma la clave 4 con su id de usuario, no la del teléfono", async () => {
    await ejecutar(cuenta);

    const bloqueos = eventos.filter((e) => e.includes("pg_advisory_xact_lock"));

    expect(bloqueos).toHaveLength(2);
    expect(bloqueos[1]).toContain("pg_advisory_xact_lock(4, hashtext(? || ':' || ?))");
    expect(bloqueos[1]).toContain("negocio-1,usuario-1");
  });

  it("cuenta las reservas del titular después de tomar su bloqueo", async () => {
    await ejecutar(cuenta, "FUTURAS");

    const indiceBloqueo = eventos.findIndex((e) => e.includes("pg_advisory_xact_lock(4,"));
    const indiceConteo = eventos.indexOf("contar");

    expect(indiceBloqueo).toBeGreaterThan(-1);
    expect(indiceConteo).toBeGreaterThan(indiceBloqueo);
  });

  it("PENDIENTES del teléfono: solo PENDING no vencidas al instante posterior al bloqueo", async () => {
    await ejecutar();

    expect(filtroContado()).toEqual({
      negocioId: ID_NEGOCIO,
      guestPhone: TELEFONO,
      status: "PENDING",
      expiresAt: { gt: AHORA },
    });
  });

  it("PENDIENTES de la cuenta: cuenta por userId, sin mirar guestPhone", async () => {
    await ejecutar(cuenta);

    expect(filtroContado()).toEqual({
      negocioId: ID_NEGOCIO,
      userId: "usuario-1",
      status: "PENDING",
      expiresAt: { gt: AHORA },
    });
  });

  it("FUTURAS usa filtroReservaFutura con el instante posterior al bloqueo, para cuenta y teléfono", async () => {
    await ejecutar(cuenta, "FUTURAS");
    await ejecutar(telefono(), "FUTURAS");

    expect(contarPendientes.mock.calls[0][0].where).toEqual({
      negocioId: ID_NEGOCIO,
      userId: "usuario-1",
      ...filtroReservaFutura(AHORA),
    });
    expect(contarPendientes.mock.calls[1][0].where).toEqual({
      negocioId: ID_NEGOCIO,
      guestPhone: TELEFONO,
      ...filtroReservaFutura(AHORA),
    });
  });

  it("el mismo teléfono en otro negocio toma otra clave de bloqueo y cuenta con su propio negocioId", async () => {
    await ejecutar(telefono(), "PENDIENTES", "negocio-1");
    await ejecutar(telefono(), "PENDIENTES", "negocio-2");

    const claves = eventos.filter((e) => e.includes("pg_advisory_xact_lock(2,"));

    expect(claves).toHaveLength(2);
    expect(claves[0]).not.toEqual(claves[1]);
    expect(contarPendientes.mock.calls[1][0].where.negocioId).toBe("negocio-2");
  });

  it.each([
    [
      "teléfono con PENDIENTES",
      telefono(),
      "PENDIENTES",
      "Este teléfono ya tiene reservas pendientes de pago. Completa el pago o espera a que venzan.",
    ],
    [
      "cuenta con PENDIENTES",
      cuenta,
      "PENDIENTES",
      "Ya tienes reservas pendientes de pago en este negocio. Completa el pago o espera a que venzan.",
    ],
    [
      "teléfono con FUTURAS",
      telefono(),
      "FUTURAS",
      "Este teléfono ya tiene el máximo de reservas futuras en este negocio.",
    ],
    [
      "cuenta con FUTURAS",
      cuenta,
      "FUTURAS",
      "Ya tienes el máximo de reservas futuras en este negocio.",
    ],
  ] as const)("%s: con 2 (tope por defecto) responde 429 con su mensaje", async (_caso, titular, tope, mensaje) => {
    contarPendientes.mockResolvedValue(2);

    await expect(ejecutar(titular, tope)).rejects.toMatchObject({
      statusCode: 429,
      message: mensaje,
    });
  });

  it.each(["PENDIENTES", "FUTURAS"] as const)("%s: con 1 no supera el tope por defecto", async (tope) => {
    contarPendientes.mockResolvedValue(1);

    await expect(ejecutar(cuenta, tope)).resolves.toBeUndefined();
  });

  it("PENDIENTES lee el tope de TOPE_PENDIENTES_POR_TELEFONO, también para la cuenta", async () => {
    vi.stubEnv("TOPE_PENDIENTES_POR_TELEFONO", "3");
    contarPendientes.mockResolvedValue(2);

    await expect(ejecutar()).resolves.toBeUndefined();
    await expect(ejecutar(cuenta)).resolves.toBeUndefined();

    contarPendientes.mockResolvedValue(3);

    await expect(ejecutar()).rejects.toMatchObject({ statusCode: 429 });
    await expect(ejecutar(cuenta)).rejects.toMatchObject({ statusCode: 429 });
  });

  it("FUTURAS lee TOPE_FUTURAS_POR_TITULAR, con independencia del tope de pendientes", async () => {
    vi.stubEnv("TOPE_PENDIENTES_POR_TELEFONO", "5");
    contarPendientes.mockResolvedValue(2);

    await expect(ejecutar(cuenta, "FUTURAS")).rejects.toMatchObject({ statusCode: 429 });

    vi.stubEnv("TOPE_FUTURAS_POR_TITULAR", "3");

    await expect(ejecutar(cuenta, "FUTURAS")).resolves.toBeUndefined();
    await expect(ejecutar(telefono(), "PENDIENTES")).resolves.toBeUndefined();
  });

  it.each(["TOPE_PENDIENTES_POR_TELEFONO", "TOPE_FUTURAS_POR_TITULAR"] as const)(
    "usa el tope por defecto si %s no es un entero positivo",
    async (variable) => {
      vi.stubEnv(variable, "abc");
      contarPendientes.mockResolvedValue(2);
      const tope: TipoDeTope =
        variable === "TOPE_FUTURAS_POR_TITULAR" ? "FUTURAS" : "PENDIENTES";

      await expect(ejecutar(telefono(), tope)).rejects.toMatchObject({ statusCode: 429 });
    },
  );
});
