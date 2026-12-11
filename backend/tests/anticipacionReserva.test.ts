import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../src/core/errors/AppError.js";
import { validarAnticipacion } from "../src/modules/bookings/anticipacion.js";
import { filaDeReservaDePrueba } from "./ayudantes/reservasDePrueba.js";
import { type RolDePrueba, payloadDePrueba } from "./ayudantes/tokens.js";

const { buscarCancha, crearReserva } = vi.hoisted(() => ({
  buscarCancha: vi.fn(),
  crearReserva: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  // `count`: el titular no tiene otras reservas, así que el tope nunca rechaza (RES-039).
  const booking = {
    create: crearReserva,
    updateMany: async () => ({ count: 0 }),
    count: async () => 0,
  };

  return {
    prisma: {
      booking,
      court: { findFirst: buscarCancha },
      $transaction: (operacion: (transaccion: unknown) => Promise<unknown>) =>
        operacion({ $executeRaw: async () => 0, booking }),
    },
  };
});

const { default: app } = await import("../src/app.js");

const MENSAJE_PASADO = "No se puede reservar un turno pasado.";
const MENSAJE_ANTICIPACION = "Los turnos se pueden reservar hasta 1 hora antes de su inicio.";

// Ahora y turno ya expresados como hora de reloj del negocio con rótulo UTC.
const AHORA = "2030-01-15T16:00:00.000Z";

const errorDe = (accion: () => void): unknown => {
  try {
    accion();
  } catch (error) {
    return error;
  }
  return undefined;
};

describe("validarAnticipacion (RES-004, RES-005)", () => {
  const validar = (inicio: string, regla: "PUBLICA" | "DUENO", ahora = AHORA) => () =>
    validarAnticipacion(new Date(inicio), regla, new Date(ahora));

  describe("regla PUBLICA (jugador e invitado)", () => {
    it("permite exactamente 60 minutos de anticipación", () => {
      expect(validar("2030-01-15T17:00:00.000Z", "PUBLICA")).not.toThrow();
    });

    it("rechaza con 400 un turno a 1 ms menos de 60 minutos", () => {
      const error = errorDe(
        validar("2030-01-15T17:00:00.000Z", "PUBLICA", "2030-01-15T16:00:00.001Z"),
      );

      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({ statusCode: 400, message: MENSAJE_ANTICIPACION });
    });

    it.each([
      ["igual a ahora", AHORA],
      ["anterior a ahora", "2030-01-15T15:00:00.000Z"],
    ])("informa turno pasado con un inicio %s", (_caso, inicio) => {
      expect(validar(inicio, "PUBLICA")).toThrow(MENSAJE_PASADO);
    });
  });

  describe("regla DUENO (carga manual desde el panel)", () => {
    it.each([
      ["10 minutos", "2030-01-15T16:10:00.000Z"],
      ["1 ms", "2030-01-15T16:00:00.001Z"],
    ])("permite un turno que empieza en %s", (_caso, inicio) => {
      expect(validar(inicio, "DUENO")).not.toThrow();
    });

    it("informa turno pasado si el inicio es igual a ahora", () => {
      expect(validar(AHORA, "DUENO")).toThrow(MENSAJE_PASADO);
    });
  });

  describe("cruce de medianoche y de año", () => {
    const antes = "2030-12-31T23:30:00.000Z";
    const turno = "2031-01-01T00:00:00.000Z";

    it("la regla PUBLICA rechaza el turno de la medianoche siguiente", () => {
      expect(validar(turno, "PUBLICA", antes)).toThrow(MENSAJE_ANTICIPACION);
    });

    it("la regla DUENO lo permite", () => {
      expect(validar(turno, "DUENO", antes)).not.toThrow();
    });
  });
});

describe("regla de anticipación por vía (RES-004, RES-005, RES-016, RES-019)", () => {
  const SECRETO_DE_PRUEBA = "secreto_de_prueba";
  const RUTA_JUGADOR = "/api/v1/bookings";
  const RUTA_DUENO = "/api/v1/bookings/admin/create";
  const ID_CANCHA = randomUUID();

  const conToken = (rol: RolDePrueba) => ({
    Authorization: `Bearer ${jwt.sign(payloadDePrueba(rol, randomUUID()), SECRETO_DE_PRUEBA)}`,
  });

  /** Pide, en el instante real indicado, un turno de una hora que empieza en `inicio`. */
  const pedirTurno = (ruta: string, rol: RolDePrueba, instante: string, inicio: string) => {
    vi.setSystemTime(new Date(instante));

    return request(app)
      .post(ruta)
      .set(conToken(rol))
      .send({
        courtId: ID_CANCHA,
        startTime: inicio,
        // Sin medio de pago: ninguna de las dos vías lo exige (RES-003).
        endTime: new Date(new Date(inicio).getTime() + 60 * 60 * 1000).toISOString(),
      });
  };

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    buscarCancha.mockReset().mockResolvedValue({
      id: ID_CANCHA,
      isActive: true,
      pricePerSlot: 1000,
      // Pago en el lugar: la reserva nace sin Mercado Pago (RES-037).
      complex: {
        negocioId: randomUUID(),
        depositPercent: 30,
        negocio: { politicaCobro: "EN_EL_LUGAR" },
      },
    });
    crearReserva.mockReset().mockResolvedValue(filaDeReservaDePrueba());
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  describe("jugador (POST /bookings)", () => {
    // Las 16:00 del negocio son las 19:00 UTC.
    const A_LAS_16 = "2030-01-15T19:00:00.000Z";

    it.each([
      ["a 2 horas, aunque sea anterior al instante real", A_LAS_16, "2030-01-15T18:00:00.000Z"],
      ["a 60 minutos exactos", A_LAS_16, "2030-01-15T17:00:00.000Z"],
      ["a las 23:00 cuando el día UTC ya cambió", "2030-01-16T01:00:00.000Z", "2030-01-15T23:00:00.000Z"],
    ])("crea la reserva de un turno %s", async (_caso, instante, inicio) => {
      const respuesta = await pedirTurno(RUTA_JUGADOR, "JUGADOR", instante, inicio);

      expect(respuesta.status).toBe(201);
      expect(crearReserva.mock.calls[0]?.[0].data.startTime.toISOString()).toBe(inicio);
    });

    it.each([
      ["a menos de 60 minutos", "2030-01-15T16:30:00.000Z", MENSAJE_ANTICIPACION],
      ["ya iniciado", "2030-01-15T15:00:00.000Z", MENSAJE_PASADO],
      ["que empieza en este momento", "2030-01-15T16:00:00.000Z", MENSAJE_PASADO],
    ])("rechaza con 400 un turno %s y no crea la reserva", async (_caso, inicio, mensaje) => {
      const respuesta = await pedirTurno(RUTA_JUGADOR, "JUGADOR", A_LAS_16, inicio);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe(mensaje);
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("un dueño que reserva como jugador recibe la regla del jugador", async () => {
      const respuesta = await pedirTurno(RUTA_JUGADOR, "DUENO", A_LAS_16, "2030-01-15T16:30:00.000Z");

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe(MENSAJE_ANTICIPACION);
      expect(crearReserva).not.toHaveBeenCalled();
    });
  });

  describe("dueño desde el panel (POST /bookings/admin/create)", () => {
    // Las 16:50 del negocio son las 19:50 UTC.
    const A_LAS_16_50 = "2030-01-15T19:50:00.000Z";

    it.each([
      ["a 10 minutos", A_LAS_16_50, "2030-01-15T17:00:00.000Z"],
      ["a 30 minutos, que el jugador no puede tomar", "2030-01-15T19:00:00.000Z", "2030-01-15T16:30:00.000Z"],
    ])("crea CONFIRMED la reserva de un turno %s", async (_caso, instante, inicio) => {
      const respuesta = await pedirTurno(RUTA_DUENO, "DUENO", instante, inicio);

      expect(respuesta.status).toBe(201);
      expect(crearReserva.mock.calls[0]?.[0].data.status).toBe("CONFIRMED");
    });

    it("con política total online y sin Mercado Pago crea CONFIRMED sin seña ni vencimiento (RES-006, RES-016)", async () => {
      // El Prisma simulado no tiene la tabla de conexiones: pedir la conexión haría fallar el alta.
      buscarCancha.mockResolvedValue({
        id: ID_CANCHA,
        isActive: true,
        pricePerSlot: 1000,
        complex: {
          negocioId: randomUUID(),
          depositPercent: 30,
          negocio: { politicaCobro: "TOTAL_ONLINE" },
        },
      });

      const respuesta = await pedirTurno(RUTA_DUENO, "DUENO", A_LAS_16_50, "2030-01-15T17:00:00.000Z");

      expect(respuesta.status).toBe(201);
      const datos = crearReserva.mock.calls[0]?.[0].data;
      expect(datos.status).toBe("CONFIRMED");
      expect(datos.depositAmount).toBeUndefined();
      expect(datos.expiresAt).toBeUndefined();
      expect(datos.politicaCobro).toBe("EN_EL_LUGAR");
    });

    it.each([
      ["que empezó hace 1 minuto", "2030-01-15T16:49:00.000Z"],
      ["que empieza en este momento", "2030-01-15T16:50:00.000Z"],
    ])("rechaza con 400 un turno %s y no crea la reserva", async (_caso, inicio) => {
      const respuesta = await pedirTurno(RUTA_DUENO, "DUENO", A_LAS_16_50, inicio);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe(MENSAJE_PASADO);
      expect(crearReserva).not.toHaveBeenCalled();
    });
  });
});
