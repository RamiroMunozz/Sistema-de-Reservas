import { createHmac, randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  fijarPoliticaDeCobro,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { conectarNegocioFalso, reiniciarConexionesFalsas } from "./ayudantes/conexionMercadoPagoFalsa.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Cobro de la reserva con cuenta creada según la política (PAG-012, PAG-022, PAG-023, RES-037,
// NEG-024): de la creación por la API al webhook, contra la base. Mercado Pago y la conexión del
// negocio se simulan. Solo corre contra la base descartable.

const { obtenerPago, crearPreferencia, expirarPreferencia } = vi.hoisted(() => ({
  obtenerPago: vi.fn(),
  crearPreferencia: vi.fn(),
  expirarPreferencia: vi.fn(),
}));

vi.mock("../src/core/integraciones/mercadoPago.js", () => ({
  verificarAplicacionConfigurada: vi.fn(),
  crearPreferencia,
  expirarPreferencia,
  obtenerPago,
  reembolsarPago: vi.fn(),
}));

// El servicio de conexión se reemplaza por el ayudante: un cliente por negocio, sin base ni cifrado.
vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import(
    "./ayudantes/conexionMercadoPagoFalsa.js"
  );
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});

const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const SECRETO_WEBHOOK = "secreto_webhook_cobro_politica";
const COLECTOR = "333000333";
const DIA = "2034-05-10";

const turno = (hora: number) => ({
  startTime: `${DIA}T${String(hora).padStart(2, "0")}:00:00.000Z`,
  endTime: `${DIA}T${String(hora + 1).padStart(2, "0")}:00:00.000Z`,
});

describe.skipIf(!URL_BASE_DE_PRUEBA)("Cobro de la reserva con cuenta según la política", () => {
  let negocio: NegocioDePrueba;
  let idComplejo: string;
  let idCancha: string;
  const idsUsuarios: string[] = [];

  // Un jugador por reserva: el tope por cuenta no debe intervenir en estas pruebas.
  const tokenDeJugadorNuevo = async (): Promise<{ Authorization: string }> => {
    const jugador = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Jugador",
        lastName: "Cobro",
        role: "JUGADOR",
      },
    });
    idsUsuarios.push(jugador.id);

    return {
      Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("JUGADOR", jugador.id))}`,
    };
  };

  const reservarConCuenta = async (hora: number) => {
    const respuesta = await request(app)
      .post("/api/v1/bookings")
      .set(await tokenDeJugadorNuevo())
      .send({ courtId: idCancha, ...turno(hora) });

    expect(respuesta.status).toBe(201);
    return respuesta.body as { id: string; status: string; depositAmount: number | null };
  };

  const enviarPagoAprobado = (idReserva: string, monto: number) => {
    const idPagoMp = String(Math.floor(Math.random() * 1e12) + 1e12);
    obtenerPago.mockReset().mockResolvedValue({
      status: "approved",
      transaction_amount: monto,
      external_reference: idReserva,
      collector_id: Number(COLECTOR),
    });
    const ts = "1704908010";
    const idPedido = `pedido-${idPagoMp}`;
    const firma = createHmac("sha256", SECRETO_WEBHOOK)
      .update(`id:${idPagoMp};request-id:${idPedido};ts:${ts};`)
      .digest("hex");

    return request(app)
      .post(`/api/v1/payments/webhook?data.id=${idPagoMp}&type=payment&negocio=${negocio.id}`)
      .set({ "x-signature": `ts=${ts},v1=${firma}`, "x-request-id": idPedido })
      .send({ type: "payment" });
  };

  const leerReserva = (id: string) =>
    prisma.booking.findUniqueOrThrow({ where: { id }, include: { payments: true } });

  // La preferencia la pide el titular de la reserva.
  const tokenDelTitular = async (idReserva: string) => {
    const { userId } = await prisma.booking.findUniqueOrThrow({ where: { id: idReserva } });
    return {
      Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("JUGADOR", userId ?? ""))}`,
    };
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", SECRETO_WEBHOOK);

    // Negocio propio con la política por defecto (seña) y un complejo al 30 %.
    negocio = await crearNegocioDePrueba();
    const complejo = await prisma.complex.create({
      data: {
        name: "Complejo de prueba",
        address: "Calle 1",
        negocioId: negocio.id,
        depositPercent: 30,
      },
    });
    idComplejo = complejo.id;
    const cancha = await prisma.court.create({
      data: {
        complexId: idComplejo,
        name: "Cancha de prueba",
        sport: "PADEL",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      },
    });
    idCancha = cancha.id;
  });

  beforeEach(() => {
    reiniciarConexionesFalsas();
    conectarNegocioFalso(negocio.id, { mpUserId: COLECTOR });
    crearPreferencia.mockReset().mockImplementation(async () => ({
      id: `preferencia-${randomUUID()}`,
      initPoint: "https://pago.test/init",
      sandboxInitPoint: undefined,
    }));
    expirarPreferencia.mockReset().mockResolvedValue(undefined);
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (negocio) await borrarNegocioDePrueba(negocio.id);
    if (idsUsuarios.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
    }
  });

  it("el pago exacto de la seña confirma la reserva sin motivo de reembolso (PAG-012)", async () => {
    const creada = await reservarConCuenta(8);
    expect(creada.status).toBe("PENDING");
    expect(creada.depositAmount).toBe(300);

    const respuesta = await enviarPagoAprobado(creada.id, 300);

    expect(respuesta.status).toBe(200);
    const reserva = await leerReserva(creada.id);
    expect(reserva.status).toBe("CONFIRMED");
    expect(reserva.paymentMethod).toBe("MERCADOPAGO");
    expect(reserva.payments).toHaveLength(1);
    expect(reserva.payments[0].isValid).toBe(true);
    expect(reserva.payments[0].refundReason).toBeNull();
  });

  it("un pago por el total de una reserva con seña queda con AMOUNT_MISMATCH y la reserva sigue PENDING", async () => {
    const creada = await reservarConCuenta(10);

    const respuesta = await enviarPagoAprobado(creada.id, 1000);

    expect(respuesta.status).toBe(200);
    const reserva = await leerReserva(creada.id);
    expect(reserva.status).toBe("PENDING");
    expect(reserva.payments).toHaveLength(1);
    expect(reserva.payments[0].refundReason).toBe("AMOUNT_MISMATCH");
    expect(reserva.payments[0].isValid).toBe(false);
  });

  it("una PENDING con cuenta vencida libera el turno para otro pedido (RES-037)", async () => {
    const vencida = await reservarConCuenta(12);
    await prisma.booking.update({
      where: { id: vencida.id },
      data: { expiresAt: new Date(Date.now() - 60 * 1000) },
    });

    const nueva = await reservarConCuenta(12);

    expect(nueva.status).toBe("PENDING");
    expect((await leerReserva(vencida.id)).status).toBe("EXPIRED");
  });

  it("cambiar la política o el porcentaje no altera la reserva creada, que sigue pagable (NEG-024, PAG-022)", async () => {
    const creada = await reservarConCuenta(14);
    const antes = await leerReserva(creada.id);

    try {
      await fijarPoliticaDeCobro(negocio.id, "EN_EL_LUGAR");
      await prisma.complex.update({ where: { id: idComplejo }, data: { depositPercent: 50 } });

      const despues = await leerReserva(creada.id);
      expect(despues.status).toBe("PENDING");
      expect(despues.depositAmount?.toString()).toBe("300");
      expect(despues.expiresAt).toEqual(antes.expiresAt);
      expect(despues.politicaCobro).toBe("SENA");

      const respuesta = await request(app)
        .post("/api/v1/payments/create-preference")
        .set(await tokenDelTitular(creada.id))
        .send({ bookingId: creada.id });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.initPoint).toBe("https://pago.test/init");
      expect(crearPreferencia.mock.calls[0][2].monto).toBe(300);
    } finally {
      await fijarPoliticaDeCobro(negocio.id, "SENA");
      await prisma.complex.update({ where: { id: idComplejo }, data: { depositPercent: 30 } });
    }
  });

});
