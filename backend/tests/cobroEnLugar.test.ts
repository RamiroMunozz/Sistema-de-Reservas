import { createHmac, randomUUID } from "node:crypto";
import type { BookingStatus, MedioCobro, PoliticaCobro } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { horaDelNegocio } from "../src/core/tiempo/horaNegocio.js";
import { derivarMedioFinal, saldoPendiente } from "../src/modules/bookings/politicaCobro.js";
import { generarToken, hashearToken } from "../src/modules/public/tokenAcceso.js";
import {
  borrarNegocioDePrueba,
  crearDuenoDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import {
  conectarNegocioFalso,
  reiniciarConexionesFalsas,
  revocarNegocioFalso,
} from "./ayudantes/conexionMercadoPagoFalsa.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Registro, cambio y borrado del cobro en el lugar (PAG-030, PAG-031) y su orden frente al webhook
// (PAG-012, D12), contra la base. Mercado Pago y la conexión del negocio se simulan. Solo corre
// contra la base descartable; usa negocios propios, nunca `principal`.

const { obtenerPago, expirarPreferencia } = vi.hoisted(() => ({
  obtenerPago: vi.fn(),
  expirarPreferencia: vi.fn(),
}));

// `estadoHttpDeMercadoPago` es el real: lo usa el registro del error cuando falla el vencimiento del link.
vi.mock("../src/core/integraciones/mercadoPago.js", async (importOriginal) => ({
  verificarAplicacionConfigurada: vi.fn(),
  crearPreferencia: vi.fn(),
  expirarPreferencia,
  obtenerPago,
  reembolsarPago: vi.fn(),
  estadoHttpDeMercadoPago: (
    await importOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()
  ).estadoHttpDeMercadoPago,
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
const SECRETO_WEBHOOK = "secreto_webhook_cobro_en_lugar";
const COLECTOR = "444000444";
const PRECIO = 1000;
const MS_POR_HORA = 60 * 60 * 1000;
const MS_POR_DIA = 24 * MS_POR_HORA;

interface ReservaACrear {
  status: BookingStatus;
  politicaCobro?: PoliticaCobro | null;
  depositAmount?: number | null;
  expiresAt?: Date | null;
  mpPreferenceId?: string | null;
  medioCobroLugar?: MedioCobro | null;
  /** Monto de un pago válido ya registrado; sin él, la reserva no tiene pagos. */
  pagoValido?: number;
  /** Token de acceso del invitado; solo se guarda su hash. */
  token?: string;
}

// Datos de cobro que agrega la vista del dueño (PAG-032); las vistas del jugador y del invitado no los tienen.
const CLAVES_DE_COBRO = [
  "cobradoOnline",
  "saldoPendiente",
  "medioCobroLugar",
  "cobradoEnLugarEn",
  "medioFinal",
];

// `instance` repite la ruta pedida, que cambia con el id; el resto de la respuesta debe ser idéntico.
const sinInstancia = (cuerpo: Record<string, unknown>): Record<string, unknown> => {
  const { instance: _instancia, ...resto } = cuerpo;
  return resto;
};

const esperar = (milisegundos: number) =>
  new Promise<void>((resolver) => setTimeout(resolver, milisegundos));

const idDePagoMp = () => String(Math.floor(Math.random() * 1e12) + 1e12);

describe.skipIf(!URL_BASE_DE_PRUEBA)("Cobro en el lugar (PAG-030, PAG-031)", () => {
  let negocioA: NegocioDePrueba;
  let negocioB: NegocioDePrueba;
  let canchaA: string;
  let canchaB: string;
  // Cada reserva ocupa un turno propio: el contador avanza una hora por reserva.
  let turnosUsados = 0;

  // Dueño real de cada negocio de la prueba (AUT-039).
  const idsDuenos = new Map<string, string>();

  const tokenDueno = (idNegocio: string) => ({
    Authorization: `Bearer ${firmarToken(
      SECRETO_DE_PRUEBA,
      payloadDePrueba("DUENO", idsDuenos.get(idNegocio) as string, idNegocio),
    )}`,
  });

  const crearCancha = async (idNegocio: string): Promise<string> => {
    const complejo = await prisma.complex.create({
      data: { name: "Complejo de prueba", address: "Calle 1", negocioId: idNegocio },
    });
    const cancha = await prisma.court.create({
      data: {
        complexId: complejo.id,
        name: "Cancha de prueba",
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: PRECIO,
      },
    });
    return cancha.id;
  };

  // Reserva de invitado insertada directo en la base, con el estado y los pagos que pide cada caso.
  const crearReserva = async (
    datos: ReservaACrear,
    idCancha = canchaA,
    idNegocio = negocioA.id,
  ): Promise<string> => {
    const inicio = new Date(Date.UTC(2035, 0, 10, 0, 0, 0) + turnosUsados * MS_POR_HORA);
    turnosUsados += 1;
    const reserva = await prisma.booking.create({
      data: {
        courtId: idCancha,
        negocioId: idNegocio,
        guestFirstName: "Ana",
        guestLastName: "Pérez",
        guestPhone: "5491100000000",
        startTime: inicio,
        endTime: new Date(inicio.getTime() + MS_POR_HORA),
        totalPrice: PRECIO,
        status: datos.status,
        politicaCobro: datos.politicaCobro === undefined ? "SENA" : datos.politicaCobro,
        depositAmount: datos.depositAmount ?? null,
        expiresAt: datos.expiresAt ?? null,
        mpPreferenceId: datos.mpPreferenceId ?? null,
        accessTokenHash: datos.token ? hashearToken(datos.token) : null,
        medioCobroLugar: datos.medioCobroLugar ?? null,
        cobradoEnLugarEn: datos.medioCobroLugar ? new Date() : null,
      },
    });

    if (datos.pagoValido !== undefined) {
      await prisma.bookingPayment.create({
        data: {
          bookingId: reserva.id,
          mpPaymentId: idDePagoMp(),
          amount: datos.pagoValido,
          isValid: true,
        },
      });
    }

    return reserva.id;
  };

  const leerReserva = (id: string) =>
    prisma.booking.findUniqueOrThrow({
      where: { id },
      include: { payments: { orderBy: { createdAt: "asc" } } },
    });

  const registrarCobro = (idReserva: string, medio: MedioCobro, idNegocio = negocioA.id) =>
    request(app)
      .put(`/api/v1/bookings/admin/${idReserva}/cobro`)
      .set(tokenDueno(idNegocio))
      .send({ medio });

  const borrarCobro = (idReserva: string, idNegocio = negocioA.id) =>
    request(app)
      .delete(`/api/v1/bookings/admin/${idReserva}/cobro`)
      .set(tokenDueno(idNegocio));

  const enviarPagoAprobado = (idReserva: string, monto: number) => {
    const idPagoMp = idDePagoMp();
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
      .post(`/api/v1/payments/webhook?data.id=${idPagoMp}&type=payment&negocio=${negocioA.id}`)
      .set({ "x-signature": `ts=${ts},v1=${firma}`, "x-request-id": idPedido })
      .send({ type: "payment" });
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", SECRETO_WEBHOOK);

    negocioA = await crearNegocioDePrueba();
    negocioB = await crearNegocioDePrueba();
    for (const { id } of [negocioA, negocioB]) {
      idsDuenos.set(id, await crearDuenoDePrueba(id));
    }
    canchaA = await crearCancha(negocioA.id);
    canchaB = await crearCancha(negocioB.id);
  });

  beforeEach(() => {
    reiniciarConexionesFalsas();
    conectarNegocioFalso(negocioA.id, { mpUserId: COLECTOR });
    expirarPreferencia.mockReset().mockResolvedValue(undefined);
    obtenerPago.mockClear();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (negocioA) await borrarNegocioDePrueba(negocioA.id);
    if (negocioB) await borrarNegocioDePrueba(negocioB.id);
  });

  describe("registro", () => {
    it("cubre el saldo después de la seña sin cambiar el estado, los pagos ni paymentMethod", async () => {
      const id = await crearReserva({ status: "CONFIRMED", depositAmount: 300, pagoValido: 300 });
      const antes = await leerReserva(id);
      const desde = new Date();

      const respuesta = await registrarCobro(id, "EFECTIVO");

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.id).toBe(id);
      expect(respuesta.body.status).toBe("CONFIRMED");
      const despues = await leerReserva(id);
      expect(respuesta.body).toMatchObject({
        cobradoOnline: 300,
        saldoPendiente: 0,
        medioCobroLugar: "EFECTIVO",
        cobradoEnLugarEn: despues.cobradoEnLugarEn?.toISOString(),
        medioFinal: "EFECTIVO",
      });
      expect(despues.medioCobroLugar).toBe("EFECTIVO");
      expect(despues.cobradoEnLugarEn?.getTime()).toBeGreaterThanOrEqual(desde.getTime());
      expect(despues.cobradoEnLugarEn?.getTime()).toBeLessThanOrEqual(Date.now());
      expect(despues.status).toBe("CONFIRMED");
      expect(despues.paymentMethod).toBe(antes.paymentMethod);
      expect(despues.totalPrice).toEqual(antes.totalPrice);
      expect(despues.depositAmount).toEqual(antes.depositAmount);
      expect(despues.payments).toEqual(antes.payments);
    });

    it("cubre el total de una reserva jugada sin pagos y la deja COMPLETED", async () => {
      const id = await crearReserva({ status: "COMPLETED", politicaCobro: "EN_EL_LUGAR" });

      const respuesta = await registrarCobro(id, "MERCADOPAGO");

      expect(respuesta.status).toBe(200);
      const despues = await leerReserva(id);
      expect(despues.medioCobroLugar).toBe("MERCADOPAGO");
      expect(despues.status).toBe("COMPLETED");
      expect(despues.payments).toHaveLength(0);
    });

    it("acepta una reserva anterior al cambio, sin política ni pagos", async () => {
      const id = await crearReserva({ status: "CONFIRMED", politicaCobro: null });

      const respuesta = await registrarCobro(id, "EFECTIVO");

      expect(respuesta.status).toBe(200);
      const despues = await leerReserva(id);
      expect(despues.medioCobroLugar).toBe("EFECTIVO");
      expect(despues.politicaCobro).toBeNull();
      expect(despues.paymentMethod).toBe("CASH");
    });

    const enUnaHora = () => new Date(Date.now() + MS_POR_HORA);
    const haceUnaHora = () => new Date(Date.now() - MS_POR_HORA);

    it.each([
      {
        caso: "PENDING vigente",
        datos: { status: "PENDING", depositAmount: 300, expiresAt: enUnaHora() },
      },
      { caso: "CANCELLED", datos: { status: "CANCELLED" } },
      {
        caso: "EXPIRED",
        datos: { status: "EXPIRED", depositAmount: 300, expiresAt: haceUnaHora() },
      },
      {
        caso: "PENDING vencida sin barrer",
        datos: { status: "PENDING", depositAmount: 300, expiresAt: haceUnaHora() },
      },
      {
        caso: "CONFIRMED pagada por completo en línea",
        datos: {
          status: "CONFIRMED",
          politicaCobro: "TOTAL_ONLINE",
          depositAmount: PRECIO,
          pagoValido: PRECIO,
        },
      },
    ] satisfies { caso: string; datos: ReservaACrear }[])(
      "responde 409 y no registra nada: $caso",
      async ({ datos }) => {
        const id = await crearReserva(datos);

        const respuesta = await registrarCobro(id, "EFECTIVO");

        expect(respuesta.status).toBe(409);
        const despues = await leerReserva(id);
        expect(despues.medioCobroLugar).toBeNull();
        expect(despues.cobradoEnLugarEn).toBeNull();
        expect(expirarPreferencia).not.toHaveBeenCalled();
      },
    );
  });

  describe("cambio de medio (PAG-031)", () => {
    it("cambia el medio conservando el instante del cobro, sin un segundo cobro ni llamar a Mercado Pago", async () => {
      const id = await crearReserva({
        status: "CONFIRMED",
        depositAmount: 300,
        pagoValido: 300,
        mpPreferenceId: `preferencia-${randomUUID()}`,
      });
      expect((await registrarCobro(id, "EFECTIVO")).status).toBe(200);
      const primero = await leerReserva(id);
      expirarPreferencia.mockClear();

      const respuesta = await registrarCobro(id, "MERCADOPAGO");

      expect(respuesta.status).toBe(200);
      const despues = await leerReserva(id);
      expect(despues.medioCobroLugar).toBe("MERCADOPAGO");
      expect(despues.cobradoEnLugarEn).toEqual(primero.cobradoEnLugarEn);
      expect(despues.status).toBe("CONFIRMED");
      expect(despues.payments).toEqual(primero.payments);
      expect(expirarPreferencia).not.toHaveBeenCalled();
    });

    it("cambiar el medio dos veces no mueve el instante del primer registro", async () => {
      const id = await crearReserva({ status: "CONFIRMED", depositAmount: 300, pagoValido: 300 });
      expect((await registrarCobro(id, "EFECTIVO")).status).toBe(200);
      const primero = await leerReserva(id);
      await esperar(5);

      expect((await registrarCobro(id, "MERCADOPAGO")).status).toBe(200);
      await esperar(5);
      expect((await registrarCobro(id, "EFECTIVO")).status).toBe(200);

      const despues = await leerReserva(id);
      expect(despues.medioCobroLugar).toBe("EFECTIVO");
      expect(despues.cobradoEnLugarEn).toEqual(primero.cobradoEnLugarEn);
    });

    it("borrar y volver a registrar el cobro fija un instante nuevo, posterior al primero", async () => {
      const id = await crearReserva({ status: "CONFIRMED", depositAmount: 300, pagoValido: 300 });
      expect((await registrarCobro(id, "EFECTIVO")).status).toBe(200);
      const primero = await leerReserva(id);
      await esperar(5);

      expect((await borrarCobro(id)).status).toBe(200);
      expect((await registrarCobro(id, "EFECTIVO")).status).toBe(200);

      const despues = await leerReserva(id);
      expect(despues.cobradoEnLugarEn?.getTime()).toBeGreaterThan(
        primero.cobradoEnLugarEn?.getTime() ?? Number.POSITIVE_INFINITY,
      );
    });

    it("en una reserva cancelada con cobro responde 409 y conserva el cobro", async () => {
      const id = await crearReserva({ status: "CANCELLED", medioCobroLugar: "EFECTIVO" });

      const respuesta = await registrarCobro(id, "MERCADOPAGO");

      expect(respuesta.status).toBe(409);
      expect((await leerReserva(id)).medioCobroLugar).toBe("EFECTIVO");
    });
  });

  describe("borrado (PAG-031)", () => {
    it("devuelve el saldo sin cambiar el estado ni los pagos, sin Mercado Pago, y permite registrar de nuevo", async () => {
      const id = await crearReserva({
        status: "COMPLETED",
        depositAmount: 300,
        pagoValido: 300,
        mpPreferenceId: `preferencia-${randomUUID()}`,
        medioCobroLugar: "EFECTIVO",
      });
      const antes = await leerReserva(id);

      const respuesta = await borrarCobro(id);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.id).toBe(id);
      expect(respuesta.body.status).toBe("COMPLETED");
      expect(respuesta.body).toMatchObject({
        cobradoOnline: 300,
        saldoPendiente: 700,
        medioCobroLugar: null,
        cobradoEnLugarEn: null,
        medioFinal: null,
      });
      const despues = await leerReserva(id);
      expect(despues.medioCobroLugar).toBeNull();
      expect(despues.cobradoEnLugarEn).toBeNull();
      expect(saldoPendiente(despues, despues.payments).toNumber()).toBe(700);
      expect(derivarMedioFinal(despues, despues.payments)).toBeNull();
      expect(despues.status).toBe("COMPLETED");
      expect(despues.paymentMethod).toBe(antes.paymentMethod);
      expect(despues.payments).toEqual(antes.payments);
      expect(expirarPreferencia).not.toHaveBeenCalled();
      expect(obtenerPago).not.toHaveBeenCalled();

      expect((await registrarCobro(id, "MERCADOPAGO")).status).toBe(200);
      expect((await leerReserva(id)).medioCobroLugar).toBe("MERCADOPAGO");
    });

    it("sin cobro registrado responde 409 y no cambia nada", async () => {
      const id = await crearReserva({ status: "CONFIRMED", depositAmount: 300, pagoValido: 300 });

      const respuesta = await borrarCobro(id);

      expect(respuesta.status).toBe(409);
      const despues = await leerReserva(id);
      expect(despues.medioCobroLugar).toBeNull();
      expect(despues.status).toBe("CONFIRMED");
    });

    it.each(["CANCELLED", "EXPIRED"] satisfies BookingStatus[])(
      "en una reserva %s con cobro responde 409 y conserva el cobro",
      async (estado) => {
        const id = await crearReserva({ status: estado, medioCobroLugar: "EFECTIVO" });
        const antes = await leerReserva(id);

        const respuesta = await borrarCobro(id);

        expect(respuesta.status).toBe(409);
        const despues = await leerReserva(id);
        expect(despues.medioCobroLugar).toBe("EFECTIVO");
        expect(despues.cobradoEnLugarEn).toEqual(antes.cobradoEnLugarEn);
        expect(despues.status).toBe(estado);
      },
    );

    it("un pago que llegó con el cobro registrado conserva DUPLICATE_PAYMENT al borrarlo (D12)", async () => {
      const id = await crearReserva({ status: "CONFIRMED", depositAmount: 300 });
      expect((await registrarCobro(id, "EFECTIVO")).status).toBe(200);
      expect((await enviarPagoAprobado(id, 300)).status).toBe(200);
      obtenerPago.mockClear();

      const respuesta = await borrarCobro(id);

      expect(respuesta.status).toBe(200);
      const despues = await leerReserva(id);
      expect(despues.medioCobroLugar).toBeNull();
      expect(despues.payments).toHaveLength(1);
      expect(despues.payments[0].isValid).toBe(false);
      expect(despues.payments[0].refundReason).toBe("DUPLICATE_PAYMENT");
      expect(saldoPendiente(despues, despues.payments).toNumber()).toBe(PRECIO);
      expect(obtenerPago).not.toHaveBeenCalled();
    });
  });

  describe("vistas con el cobro registrado (PAG-032, RES-016)", () => {
    it("la agenda y el listado del dueño informan el cobro, el saldo y el medio final", async () => {
      const id = await crearReserva({ status: "CONFIRMED", depositAmount: 300, pagoValido: 300 });
      expect((await registrarCobro(id, "MERCADOPAGO")).status).toBe(200);
      const reserva = await leerReserva(id);
      const dia = reserva.startTime.toISOString().slice(0, 10);
      const esperado = {
        cobradoOnline: 300,
        saldoPendiente: 0,
        medioCobroLugar: "MERCADOPAGO",
        cobradoEnLugarEn: reserva.cobradoEnLugarEn?.toISOString(),
        medioFinal: "MERCADOPAGO",
      };

      for (const ruta of [`/api/v1/bookings/admin/daily?date=${dia}`, "/api/v1/bookings/admin/all"]) {
        const respuesta = await request(app).get(ruta).set(tokenDueno(negocioA.id));

        expect(respuesta.status).toBe(200);
        const enLaLista = respuesta.body.find((fila: { id: string }) => fila.id === id);
        expect(enLaLista).toMatchObject(esperado);
      }
    });

    it("el reembolso de un pago duplicado responde con el cobro en el lugar intacto", async () => {
      const id = await crearReserva({ status: "CONFIRMED", depositAmount: 300 });
      expect((await registrarCobro(id, "EFECTIVO")).status).toBe(200);
      expect((await enviarPagoAprobado(id, 300)).status).toBe(200);
      const [duplicado] = (await leerReserva(id)).payments;

      const respuesta = await request(app)
        .post(`/api/v1/payments/admin/payments/${duplicado.id}/refund`)
        .set(tokenDueno(negocioA.id));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.payments[0].refundedAt).not.toBeNull();
      expect(respuesta.body).toMatchObject({
        cobradoOnline: 0,
        saldoPendiente: 0,
        medioCobroLugar: "EFECTIVO",
        medioFinal: "EFECTIVO",
      });
    });

    it("la vista pública del invitado no incluye el cobro en el lugar", async () => {
      const token = generarToken();
      const id = await crearReserva({ status: "CONFIRMED", politicaCobro: "EN_EL_LUGAR", token });
      expect((await registrarCobro(id, "EFECTIVO")).status).toBe(200);

      const respuesta = await request(app).get(`/api/v1/public/bookings/${token}`);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.status).toBe("CONFIRMED");
      for (const clave of CLAVES_DE_COBRO) {
        expect(respuesta.body).not.toHaveProperty(clave);
      }
      expect(JSON.stringify(respuesta.body)).not.toContain("EFECTIVO");
    });
  });

  describe("pertenencia (NEG-010)", () => {
    it("una reserva de otro negocio responde igual que una inexistente y no cambia", async () => {
      const ajena = await crearReserva({ status: "CONFIRMED" }, canchaB, negocioB.id);

      const conAjena = await registrarCobro(ajena, "EFECTIVO");
      const conInexistente = await registrarCobro(randomUUID(), "EFECTIVO");

      expect(conAjena.status).toBe(404);
      expect(conInexistente.status).toBe(404);
      expect(sinInstancia(conAjena.body)).toEqual(sinInstancia(conInexistente.body));
      const despues = await leerReserva(ajena);
      expect(despues.medioCobroLugar).toBeNull();
      expect(despues.cobradoEnLugarEn).toBeNull();
      expect(expirarPreferencia).not.toHaveBeenCalled();
    });

    it("borrar el cobro de otro negocio responde igual que una inexistente y lo conserva", async () => {
      const ajena = await crearReserva(
        { status: "CONFIRMED", medioCobroLugar: "EFECTIVO" },
        canchaB,
        negocioB.id,
      );
      const antes = await leerReserva(ajena);

      const conAjena = await borrarCobro(ajena);
      const conInexistente = await borrarCobro(randomUUID());

      expect(conAjena.status).toBe(404);
      expect(conInexistente.status).toBe(404);
      expect(sinInstancia(conAjena.body)).toEqual(sinInstancia(conInexistente.body));
      const despues = await leerReserva(ajena);
      expect(despues.medioCobroLugar).toBe("EFECTIVO");
      expect(despues.cobradoEnLugarEn).toEqual(antes.cobradoEnLugarEn);
    });
  });

  describe("link de pago (PAG-025)", () => {
    it("vence el link guardado después del COMMIT, con el cobro ya visible", async () => {
      const idPreferencia = `preferencia-${randomUUID()}`;
      const id = await crearReserva({
        status: "CONFIRMED",
        depositAmount: 300,
        mpPreferenceId: idPreferencia,
      });
      let medioVistoAlVencer: MedioCobro | null | undefined;
      expirarPreferencia.mockImplementation(async () => {
        // Otra conexión del pool: solo ve el cobro si la transacción ya terminó.
        medioVistoAlVencer = (await leerReserva(id)).medioCobroLugar;
      });

      const respuesta = await registrarCobro(id, "EFECTIVO");

      expect(respuesta.status).toBe(200);
      expect(expirarPreferencia).toHaveBeenCalledOnce();
      expect(expirarPreferencia.mock.calls[0][1]).toBe(idPreferencia);
      expect(medioVistoAlVencer).toBe("EFECTIVO");
    });

    it("una falla de Mercado Pago al vencer el link no deshace el cobro y queda en el log", async () => {
      const id = await crearReserva({
        status: "CONFIRMED",
        depositAmount: 300,
        mpPreferenceId: `preferencia-${randomUUID()}`,
      });
      expirarPreferencia.mockRejectedValue(new Error("Mercado Pago no responde"));
      const errores = vi.spyOn(console, "error").mockImplementation(() => undefined);

      try {
        const respuesta = await registrarCobro(id, "MERCADOPAGO");

        expect(respuesta.status).toBe(200);
        expect((await leerReserva(id)).medioCobroLugar).toBe("MERCADOPAGO");
        expect(errores).toHaveBeenCalledWith(expect.stringContaining("[PAGO]"));
      } finally {
        errores.mockRestore();
      }
    });

    it("sin conexión vigente el cobro queda registrado igual", async () => {
      revocarNegocioFalso(negocioA.id);
      const id = await crearReserva({
        status: "CONFIRMED",
        depositAmount: 300,
        mpPreferenceId: `preferencia-${randomUUID()}`,
      });
      const errores = vi.spyOn(console, "error").mockImplementation(() => undefined);

      try {
        const respuesta = await registrarCobro(id, "EFECTIVO");

        expect(respuesta.status).toBe(200);
        expect((await leerReserva(id)).medioCobroLugar).toBe("EFECTIVO");
        expect(expirarPreferencia).not.toHaveBeenCalled();
      } finally {
        errores.mockRestore();
      }
    });
  });

  describe("orden frente al webhook (D12)", () => {
    it("pago de la seña primero: queda válido y el cobro cubre el saldo", async () => {
      const id = await crearReserva({
        status: "PENDING",
        depositAmount: 300,
        expiresAt: new Date(Date.now() + MS_POR_HORA),
      });

      expect((await enviarPagoAprobado(id, 300)).status).toBe(200);
      const respuesta = await registrarCobro(id, "EFECTIVO");

      expect(respuesta.status).toBe(200);
      const despues = await leerReserva(id);
      expect(despues.status).toBe("CONFIRMED");
      expect(despues.medioCobroLugar).toBe("EFECTIVO");
      expect(despues.payments).toHaveLength(1);
      expect(despues.payments[0].isValid).toBe(true);
    });

    it("pago del total primero: el cobro responde 409 sin registrar nada", async () => {
      const id = await crearReserva({
        status: "PENDING",
        politicaCobro: "TOTAL_ONLINE",
        depositAmount: PRECIO,
        expiresAt: new Date(Date.now() + MS_POR_HORA),
      });

      expect((await enviarPagoAprobado(id, PRECIO)).status).toBe(200);
      const respuesta = await registrarCobro(id, "EFECTIVO");

      expect(respuesta.status).toBe(409);
      expect((await leerReserva(id)).medioCobroLugar).toBeNull();
    });

    it("cobro primero: el pago posterior queda DUPLICATE_PAYMENT sin cambiar la reserva", async () => {
      const id = await crearReserva({ status: "CONFIRMED", depositAmount: 300 });

      expect((await registrarCobro(id, "EFECTIVO")).status).toBe(200);
      expect((await enviarPagoAprobado(id, 300)).status).toBe(200);

      const despues = await leerReserva(id);
      expect(despues.status).toBe("CONFIRMED");
      expect(despues.medioCobroLugar).toBe("EFECTIVO");
      expect(despues.paymentMethod).toBe("CASH");
      expect(despues.payments).toHaveLength(1);
      expect(despues.payments[0].isValid).toBe(false);
      expect(despues.payments[0].refundReason).toBe("DUPLICATE_PAYMENT");
    });
  });

  describe("borrado y webhook (D12)", () => {
    it("cobro borrado primero: el pago posterior queda válido y baja el saldo", async () => {
      const id = await crearReserva({ status: "CONFIRMED", depositAmount: 300 });
      expect((await registrarCobro(id, "EFECTIVO")).status).toBe(200);
      expect((await borrarCobro(id)).status).toBe(200);

      expect((await enviarPagoAprobado(id, 300)).status).toBe(200);

      const despues = await leerReserva(id);
      expect(despues.status).toBe("CONFIRMED");
      expect(despues.medioCobroLugar).toBeNull();
      expect(despues.payments).toHaveLength(1);
      expect(despues.payments[0].isValid).toBe(true);
      expect(despues.payments[0].refundReason).toBeNull();
      expect(saldoPendiente(despues, despues.payments).toNumber()).toBe(PRECIO - 300);
    });
  });

  describe("recaudación de la carga manual (ADM-006)", () => {
    // Período de las métricas: del día anterior al siguiente del negocio, para cubrir el createdAt
    // de la reserva recién cargada aunque la prueba cruce la medianoche.
    const periodoAlrededorDeHoy = () => {
      const hoy = horaDelNegocio(new Date()).getTime();
      const fecha = (instante: number) => new Date(instante).toISOString().slice(0, 10);
      return { startDate: fecha(hoy - MS_POR_DIA), endDate: fecha(hoy + MS_POR_DIA) };
    };

    it("suma 0 antes del cobro, el total después y 0 otra vez al borrarlo", async () => {
      // Negocio propio: las reservas de los demás casos alterarían la suma.
      const negocio = await crearNegocioDePrueba();
      try {
        const cancha = await crearCancha(negocio.id);
        // La carga manual guarda al dueño como titular: debe existir en la base.
        const dueno = await prisma.user.create({
          data: {
            email: `${randomUUID()}@prueba.test`,
            passwordHash: "hash",
            firstName: "Dueño",
            lastName: "Recaudación",
            role: "DUENO",
            negocioId: negocio.id,
          },
        });
        idsDuenos.set(negocio.id, dueno.id);
        const token = {
          Authorization: `Bearer ${firmarToken(
            SECRETO_DE_PRUEBA,
            payloadDePrueba("DUENO", dueno.id, negocio.id),
          )}`,
        };
        const recaudacion = async (): Promise<number> => {
          const respuesta = await request(app)
            .get("/api/v1/admin/metrics")
            .query(periodoAlrededorDeHoy())
            .set(token);
          expect(respuesta.status).toBe(200);
          return respuesta.body.summary.totalRevenueARS;
        };

        const alta = await request(app)
          .post("/api/v1/bookings/admin/create")
          .set(token)
          .send({
            courtId: cancha,
            startTime: "2035-02-10T10:00:00.000Z",
            endTime: "2035-02-10T11:00:00.000Z",
          });
        expect(alta.status).toBe(201);
        expect(alta.body.status).toBe("CONFIRMED");

        expect(await recaudacion()).toBe(0);

        expect((await registrarCobro(alta.body.id, "EFECTIVO", negocio.id)).status).toBe(200);
        expect(await recaudacion()).toBe(PRECIO);

        expect((await borrarCobro(alta.body.id, negocio.id)).status).toBe(200);
        expect(await recaudacion()).toBe(0);
      } finally {
        await borrarNegocioDePrueba(negocio.id);
      }
    });
  });

  describe("registro y cancelación simultáneos (RES-008)", () => {
    it("se serializan: el cobro solo queda si ocurrió antes de la cancelación", async () => {
      for (let intento = 0; intento < 4; intento += 1) {
        const id = await crearReserva({ status: "CONFIRMED" });

        const [cobro, cancelacion] = await Promise.all([
          registrarCobro(id, "EFECTIVO"),
          request(app)
            .patch(`/api/v1/bookings/admin/${id}/status`)
            .set(tokenDueno(negocioA.id))
            .send({ status: "CANCELLED" }),
        ]);

        expect(cancelacion.status).toBe(200);
        expect([200, 409]).toContain(cobro.status);
        const despues = await leerReserva(id);
        expect(despues.status).toBe("CANCELLED");
        // Cancelar no borra el cobro (PAG-031); un cobro rechazado no deja rastro.
        expect(despues.medioCobroLugar).toBe(cobro.status === 200 ? "EFECTIVO" : null);
      }
    });
  });
});
