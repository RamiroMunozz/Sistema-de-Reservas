import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { PoliticaCobro } from "@prisma/client";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceUnavailableError } from "../src/core/errors/AppError.js";
import { horaDelNegocio } from "../src/core/tiempo/horaNegocio.js";
import {
  conectarNegocioFalso,
  reiniciarConexionesFalsas,
  solicitudesDeConexionFalsa,
} from "./ayudantes/conexionMercadoPagoFalsa.js";
import { filaDeReservaDePrueba } from "./ayudantes/reservasDePrueba.js";
import { type RolDePrueba, payloadDePrueba, buscarDuenoActivo } from "./ayudantes/tokens.js";

// Reserva con cuenta según la política de cobro del negocio (RES-001, RES-003, RES-006, RES-037).
// Prisma, Mercado Pago y la conexión del negocio se simulan: no usa la base.

const { buscarCancha, crearReserva, transaccionIniciada, verificarMercadoPago } = vi.hoisted(
  () => ({
    buscarCancha: vi.fn(),
    crearReserva: vi.fn(),
    transaccionIniciada: vi.fn(),
    verificarMercadoPago: vi.fn(),
  }),
);

vi.mock("../src/core/config/prisma.js", () => {
  const transaccion = {
    $executeRaw: async () => 0,
    booking: {
      updateMany: async () => ({ count: 0 }),
      // El titular no tiene otras reservas: el tope nunca rechaza.
      count: async () => 0,
      create: crearReserva,
    },
  };

  return {
    prisma: {
      court: { findFirst: buscarCancha },
      user: { findUnique: buscarDuenoActivo },
      $transaction: async (operacion: (tx: typeof transaccion) => Promise<unknown>) => {
        transaccionIniciada();
        return operacion(transaccion);
      },
    },
  };
});

vi.mock("../src/core/integraciones/mercadoPago.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()),
  verificarAplicacionConfigurada: verificarMercadoPago,
  crearPreferencia: vi.fn(),
}));

// El servicio de conexión se reemplaza por el ayudante: un cliente por negocio, sin base ni cifrado.
vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import(
    "./ayudantes/conexionMercadoPagoFalsa.js"
  );
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});

const { default: app } = await import("../src/app.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/bookings";
const ID_NEGOCIO = randomUUID();
const ID_CANCHA = randomUUID();
const QUINCE_MINUTOS = 15 * 60 * 1000;
const MENSAJE_SIN_CONEXION =
  "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.";
const MENSAJE_SIN_CONFIGURAR = "Los pagos con Mercado Pago no están configurados.";

const conToken = (rol: RolDePrueba = "JUGADOR") => ({
  Authorization: `Bearer ${jwt.sign(payloadDePrueba(rol, randomUUID()), SECRETO_DE_PRUEBA)}`,
});

const turnoValido = () => ({
  courtId: ID_CANCHA,
  startTime: "2031-03-10T18:00:00.000Z",
  endTime: "2031-03-10T19:00:00.000Z",
});

// La política viaja con la cancha: el complejo trae el negocio, el porcentaje y la política (D7).
const canchaConPolitica = (politicaCobro: PoliticaCobro, depositPercent = 30) => ({
  id: ID_CANCHA,
  name: "Cancha 1",
  sport: "pádel",
  isActive: true,
  pricePerSlot: new Prisma.Decimal(1000),
  complex: { negocioId: ID_NEGOCIO, depositPercent, negocio: { politicaCobro } },
});

const datosCreados = () => crearReserva.mock.calls[0][0].data;

describe("Reserva con cuenta según la política (RES-037)", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    for (const simulado of [buscarCancha, crearReserva, transaccionIniciada, verificarMercadoPago]) {
      simulado.mockReset();
    }
    reiniciarConexionesFalsas();
    conectarNegocioFalso(ID_NEGOCIO);
    buscarCancha.mockResolvedValue(canchaConPolitica("SENA"));
    // La fila creada refleja lo que se escribió: la respuesta es la vista del jugador de esa fila.
    crearReserva.mockImplementation(
      async ({ data }: { data: Partial<Prisma.BookingUncheckedCreateInput> }) =>
        filaDeReservaDePrueba({
          courtId: ID_CANCHA,
          status: data.status,
          depositAmount:
            data.depositAmount === undefined || data.depositAmount === null
              ? null
              : new Prisma.Decimal(data.depositAmount.toString()),
          expiresAt:
            data.expiresAt === undefined || data.expiresAt === null
              ? null
              : new Date(data.expiresAt),
          totalPrice: new Prisma.Decimal(1000),
        }),
    );
  });

  it("lee la política del negocio junto con la cancha", async () => {
    await request(app).post(RUTA).set(conToken()).send(turnoValido());

    expect(buscarCancha.mock.calls[0][0].include).toEqual({
      complex: {
        select: {
          negocioId: true,
          depositPercent: true,
          negocio: { select: { politicaCobro: true } },
        },
      },
      schedules: {
        select: { dayOfWeek: true, openTime: true, closeTime: true, slotDurationMinutes: true },
      },
    });
  });

  it("con seña nace PENDING, con la seña del complejo, vencimiento a 15 minutos y la política guardada", async () => {
    const antes = Date.now();
    const respuesta = await request(app).post(RUTA).set(conToken()).send(turnoValido());
    const despues = Date.now();

    expect(respuesta.status).toBe(201);
    const datos = datosCreados();
    expect(datos.status).toBe("PENDING");
    expect(new Prisma.Decimal(datos.depositAmount).toString()).toBe("300");
    expect(datos.politicaCobro).toBe("SENA");
    expect(datos.totalPrice.toString()).toBe("1000");
    const vence = new Date(datos.expiresAt).getTime();
    expect(vence).toBeGreaterThanOrEqual(antes + QUINCE_MINUTOS);
    expect(vence).toBeLessThanOrEqual(despues + QUINCE_MINUTOS);
    expect(respuesta.body.status).toBe("PENDING");
    expect(respuesta.body.depositAmount).toBe(300);
    expect(respuesta.body.expiresAt).toBe(new Date(vence).toISOString());
  });

  it("con total online nace PENDING y cobra en línea el precio completo", async () => {
    buscarCancha.mockResolvedValue(canchaConPolitica("TOTAL_ONLINE"));

    const respuesta = await request(app).post(RUTA).set(conToken()).send(turnoValido());

    expect(respuesta.status).toBe(201);
    const datos = datosCreados();
    expect(datos.status).toBe("PENDING");
    expect(new Prisma.Decimal(datos.depositAmount).toString()).toBe("1000");
    expect(datos.expiresAt).toBeInstanceOf(Date);
    expect(datos.politicaCobro).toBe("TOTAL_ONLINE");
  });

  it("con pago en el lugar nace CONFIRMED, sin monto ni vencimiento y sin consultar Mercado Pago", async () => {
    reiniciarConexionesFalsas();
    buscarCancha.mockResolvedValue(canchaConPolitica("EN_EL_LUGAR"));

    const respuesta = await request(app).post(RUTA).set(conToken()).send(turnoValido());

    expect(respuesta.status).toBe(201);
    const datos = datosCreados();
    expect(datos.status).toBe("CONFIRMED");
    expect(datos.depositAmount ?? null).toBeNull();
    expect(datos.expiresAt ?? null).toBeNull();
    expect(datos.politicaCobro).toBe("EN_EL_LUGAR");
    expect(verificarMercadoPago).not.toHaveBeenCalled();
    expect(solicitudesDeConexionFalsa()).toHaveLength(0);
  });

  it("con política online y sin conexión responde 503 antes de escribir", async () => {
    reiniciarConexionesFalsas();

    const respuesta = await request(app).post(RUTA).set(conToken()).send(turnoValido());

    expect(respuesta.status).toBe(503);
    expect(respuesta.body.detail).toBe(MENSAJE_SIN_CONEXION);
    expect(solicitudesDeConexionFalsa()).toEqual([
      { metodo: "obtenerCliente", idNegocio: ID_NEGOCIO },
    ]);
    expect(transaccionIniciada).not.toHaveBeenCalled();
    expect(crearReserva).not.toHaveBeenCalled();
  });

  it("con la plataforma sin configurar responde 503 sin pedir la conexión del negocio", async () => {
    buscarCancha.mockResolvedValue(canchaConPolitica("TOTAL_ONLINE"));
    verificarMercadoPago.mockImplementation(() => {
      throw new ServiceUnavailableError(MENSAJE_SIN_CONFIGURAR);
    });

    const respuesta = await request(app).post(RUTA).set(conToken()).send(turnoValido());

    expect(respuesta.status).toBe(503);
    expect(respuesta.body.detail).toBe(MENSAJE_SIN_CONFIGURAR);
    expect(solicitudesDeConexionFalsa()).toHaveLength(0);
    expect(transaccionIniciada).not.toHaveBeenCalled();
  });

  it("un turno dentro de 30 minutos responde 400 y no 503, aunque falte la conexión", async () => {
    reiniciarConexionesFalsas();
    // Reloj fijo a las 16:30 del negocio: el turno en punto de las 17:00 queda a 30 minutos (D5).
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2030-01-15T19:30:00.000Z"));
    const inicio = new Date(horaDelNegocio(new Date()).getTime() + 30 * 60 * 1000);
    const fin = new Date(inicio.getTime() + 60 * 60 * 1000);

    let respuesta;
    try {
      respuesta = await request(app)
        .post(RUTA)
        .set(conToken())
        .send({ courtId: ID_CANCHA, startTime: inicio.toISOString(), endTime: fin.toISOString() });
    } finally {
      vi.useRealTimers();
    }

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.detail).toBe(
      "Los turnos se pueden reservar hasta 1 hora antes de su inicio.",
    );
    expect(solicitudesDeConexionFalsa()).toHaveLength(0);
  });

  it("un DUENO que reserva como jugador sigue la política de la vía: nace PENDING", async () => {
    const respuesta = await request(app).post(RUTA).set(conToken("DUENO")).send(turnoValido());

    expect(respuesta.status).toBe(201);
    expect(datosCreados().status).toBe("PENDING");
  });

  it("ignora el paymentMethod enviado: no lo rechaza ni lo escribe (RES-003)", async () => {
    buscarCancha.mockResolvedValue(canchaConPolitica("EN_EL_LUGAR"));

    const respuesta = await request(app)
      .post(RUTA)
      .set(conToken())
      .send({ ...turnoValido(), paymentMethod: "TRANSFER" });

    expect(respuesta.status).toBe(201);
    expect(datosCreados().status).toBe("CONFIRMED");
    expect(datosCreados()).not.toHaveProperty("paymentMethod");
  });
});
