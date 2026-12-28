import { randomUUID } from "node:crypto";
import type { BookingStatus, MedioCobro, PoliticaCobro, RefundReason } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { fechaDelNegocio } from "../src/core/tiempo/horaNegocio.js";
import {
  borrarNegocioDePrueba,
  crearDuenoDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// GET /api/v1/admin/recaudacion (ADM-026 a ADM-030, PAG-031), contra la base. Solo corre contra la base
// descartable; usa negocios propios y fechas de 2031, nunca `principal`. Cada prueba parte sin reservas.

const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";
const PRECIO = 1000;
const MS_POR_HORA = 60 * 60 * 1000;

interface ReservaACrear {
  status?: BookingStatus;
  /** `null` es una reserva anterior a `politica-cobro`; sin indicar queda en `SENA`. */
  politicaCobro?: PoliticaCobro | null;
  depositAmount?: number | null;
  medioCobroLugar?: MedioCobro | null;
  cobradoEnLugarEn?: string | null;
  /** Instante real de creación de la reserva. */
  createdAt?: string;
  idNegocio?: string;
  idCancha?: string;
}

interface PagoACrear {
  idReserva: string;
  monto?: number;
  isValid?: boolean;
  refundReason?: RefundReason | null;
  /** Instante real en que se registró el pago. */
  createdAt: string;
  refundedAt?: string | null;
}

interface MontosDelDia {
  enLinea: number;
  enLugar: number;
  devuelto: number;
  neto: number;
}

interface RespuestaRecaudacion {
  periodo: { desde: string; hasta: string };
  total: MontosDelDia;
  porDia: (MontosDelDia & { fecha: string })[];
}

const SIN_MOVIMIENTOS: MontosDelDia = { enLinea: 0, enLugar: 0, devuelto: 0, neto: 0 };

const idDePagoMp = () => String(Math.floor(Math.random() * 1e12) + 1e12);

describe.skipIf(!URL_BASE_DE_PRUEBA)("GET /admin/recaudacion (ADM-026 a ADM-030)", () => {
  let negocioA: NegocioDePrueba;
  let negocioB: NegocioDePrueba;
  let canchaA: string;
  let canchaB: string;
  // Cada reserva ocupa un turno propio de su cancha: el contador avanza una hora por reserva.
  let turnosUsados = 0;

  let idDuenoA: string;
  let idDuenoB: string;

  const tokenDueno = (idNegocio: string) => ({
    Authorization: `Bearer ${firmarToken(
      SECRETO_DE_PRUEBA,
      payloadDePrueba("DUENO", idNegocio === negocioB.id ? idDuenoB : idDuenoA, idNegocio),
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

  const crearReserva = async (datos: ReservaACrear = {}): Promise<string> => {
    const idNegocio = datos.idNegocio ?? negocioA.id;
    const inicio = new Date(Date.UTC(2035, 0, 10, 0, 0, 0) + turnosUsados * MS_POR_HORA);
    turnosUsados += 1;
    const reserva = await prisma.booking.create({
      data: {
        courtId: datos.idCancha ?? (idNegocio === negocioB.id ? canchaB : canchaA),
        negocioId: idNegocio,
        guestFirstName: "Ana",
        guestLastName: "Pérez",
        guestPhone: "5491100000000",
        startTime: inicio,
        endTime: new Date(inicio.getTime() + MS_POR_HORA),
        totalPrice: PRECIO,
        status: datos.status ?? "CONFIRMED",
        politicaCobro: datos.politicaCobro === undefined ? "SENA" : datos.politicaCobro,
        depositAmount: datos.depositAmount ?? null,
        medioCobroLugar: datos.medioCobroLugar ?? null,
        cobradoEnLugarEn: datos.cobradoEnLugarEn ? new Date(datos.cobradoEnLugarEn) : null,
        createdAt: datos.createdAt ? new Date(datos.createdAt) : undefined,
      },
    });

    return reserva.id;
  };

  const crearPago = async (datos: PagoACrear): Promise<void> => {
    const isValid = datos.isValid ?? true;
    await prisma.bookingPayment.create({
      data: {
        bookingId: datos.idReserva,
        mpPaymentId: idDePagoMp(),
        amount: datos.monto ?? 300,
        isValid,
        // El CHECK de la tabla pide un motivo para un pago no válido y ninguno (o el del dueño) para uno válido.
        refundReason:
          datos.refundReason === undefined
            ? isValid
              ? null
              : "DUPLICATE_PAYMENT"
            : datos.refundReason,
        createdAt: new Date(datos.createdAt),
        refundedAt: datos.refundedAt ? new Date(datos.refundedAt) : null,
      },
    });
  };

  const pedir = (desde: string, hasta: string, idNegocio = negocioA.id, extra = "") =>
    request(app)
      .get(`/api/v1/admin/recaudacion?startDate=${desde}&endDate=${hasta}${extra}`)
      .set(tokenDueno(idNegocio));

  const consultar = async (
    desde: string,
    hasta: string,
    idNegocio = negocioA.id,
  ): Promise<RespuestaRecaudacion> => {
    const respuesta = await pedir(desde, hasta, idNegocio);
    expect(respuesta.status).toBe(200);
    return respuesta.body as RespuestaRecaudacion;
  };

  const delDia = (respuesta: RespuestaRecaudacion, fecha: string): MontosDelDia => {
    const dia = respuesta.porDia.find((elemento) => elemento.fecha === fecha);
    expect(dia, `falta el día ${fecha}`).toBeDefined();
    const { fecha: _fecha, ...montos } = dia as MontosDelDia & { fecha: string };
    return montos;
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);

    negocioA = await crearNegocioDePrueba();
    negocioB = await crearNegocioDePrueba();
    idDuenoA = await crearDuenoDePrueba(negocioA.id);
    idDuenoB = await crearDuenoDePrueba(negocioB.id);
    canchaA = await crearCancha(negocioA.id);
    canchaB = await crearCancha(negocioB.id);
  });

  beforeEach(async () => {
    const negocios = { in: [negocioA.id, negocioB.id] };
    await prisma.bookingPayment.deleteMany({ where: { booking: { negocioId: negocios } } });
    await prisma.booking.deleteMany({ where: { negocioId: negocios } });
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (negocioA) await borrarNegocioDePrueba(negocioA.id);
    if (negocioB) await borrarNegocioDePrueba(negocioB.id);
  });

  describe("control de acceso (ADM-026)", () => {
    it("sin token responde 401", async () => {
      const respuesta = await request(app).get(
        "/api/v1/admin/recaudacion?startDate=2031-12-01&endDate=2031-12-31",
      );

      expect(respuesta.status).toBe(401);
    });

    it.each([
      { rol: "JUGADOR", payload: payloadDePrueba("JUGADOR", randomUUID()) },
      { rol: "SUPER_ADMIN", payload: { userId: randomUUID(), role: "SUPER_ADMIN" as const } },
    ])("$rol recibe 403", async ({ payload }) => {
      const respuesta = await request(app)
        .get("/api/v1/admin/recaudacion?startDate=2031-12-01&endDate=2031-12-31")
        .set({ Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payload)}` });

      expect(respuesta.status).toBe(403);
      expect(respuesta.body.detail).toBe(MENSAJE_PROHIBIDO);
    });
  });

  describe("validación del pedido (ADM-026)", () => {
    it.each([
      { caso: "formato incorrecto", desde: "01/12/2031", hasta: "2031-12-31", campo: "startDate" },
      { caso: "fecha inexistente", desde: "2026-02-31", hasta: "2026-03-15", campo: "startDate" },
      { caso: "29 de febrero sin año bisiesto", desde: "2026-02-29", hasta: "2026-03-15", campo: "startDate" },
      { caso: "rango invertido", desde: "2031-12-31", hasta: "2031-12-01", campo: "endDate" },
      { caso: "32 días", desde: "2031-12-01", hasta: "2032-01-01", campo: "endDate" },
    ])("$caso responde 400 con el campo $campo", async ({ desde, hasta, campo }) => {
      const respuesta = await pedir(desde, hasta);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual(
        expect.arrayContaining([expect.objectContaining({ field: campo })]),
      );
    });

    it("sin endDate responde 400 con el campo faltante", async () => {
      const respuesta = await request(app)
        .get("/api/v1/admin/recaudacion?startDate=2031-12-01")
        .set(tokenDueno(negocioA.id));

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: "endDate" })]);
    });

    it("sin parámetros responde 400 con los dos campos", async () => {
      const respuesta = await request(app)
        .get("/api/v1/admin/recaudacion")
        .set(tokenDueno(negocioA.id));

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ field: "startDate" }),
          expect.objectContaining({ field: "endDate" }),
        ]),
      );
    });

    it("31 días, ambos extremos incluidos, responde 200", async () => {
      const respuesta = await pedir("2031-12-01", "2031-12-31");

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.porDia).toHaveLength(31);
    });
  });

  describe("forma de la respuesta (ADM-026)", () => {
    it("un mes con una seña y un saldo suma el neto y el desglose, con un elemento por día", async () => {
      const id = await crearReserva({ depositAmount: 300 });
      await crearPago({ idReserva: id, monto: 300, createdAt: "2031-12-02T15:00:00.000Z" });
      await prisma.booking.update({
        where: { id },
        data: { medioCobroLugar: "EFECTIVO", cobradoEnLugarEn: new Date("2031-12-05T15:00:00.000Z") },
      });

      const respuesta = await consultar("2031-12-01", "2031-12-31");

      expect(respuesta.periodo).toEqual({ desde: "2031-12-01", hasta: "2031-12-31" });
      expect(respuesta.porDia).toHaveLength(31);
      expect(respuesta.porDia[0]?.fecha).toBe("2031-12-01");
      expect(respuesta.porDia[30]?.fecha).toBe("2031-12-31");
      expect(respuesta.total).toEqual({ enLinea: 300, enLugar: 700, devuelto: 0, neto: 1000 });
      expect(delDia(respuesta, "2031-12-02")).toEqual({ ...SIN_MOVIMIENTOS, enLinea: 300, neto: 300 });
      expect(delDia(respuesta, "2031-12-05")).toEqual({ ...SIN_MOVIMIENTOS, enLugar: 700, neto: 700 });
    });

    it("un negocio sin movimientos devuelve una semana con 7 días en cero", async () => {
      const respuesta = await consultar("2031-12-01", "2031-12-07");

      expect(respuesta.porDia).toHaveLength(7);
      expect(respuesta.porDia.every((dia) => dia.neto === 0 && dia.enLinea === 0)).toBe(true);
      expect(respuesta.total).toEqual(SIN_MOVIMIENTOS);
    });

    it("un mes bisiesto devuelve 29 elementos y termina el 29 de febrero", async () => {
      const respuesta = await consultar("2032-02-01", "2032-02-29");

      expect(respuesta.porDia).toHaveLength(29);
      expect(respuesta.porDia[28]?.fecha).toBe("2032-02-29");
    });

    it("un solo día devuelve un único elemento", async () => {
      const respuesta = await consultar("2031-12-05", "2031-12-05");

      expect(respuesta.porDia).toEqual([{ fecha: "2031-12-05", ...SIN_MOVIMIENTOS }]);
    });

    it("la devolución de un pago de otro mes deja el día en negativo (neto negativo)", async () => {
      const id = await crearReserva({ status: "CANCELLED", depositAmount: 300 });
      await crearPago({
        idReserva: id,
        monto: 300,
        createdAt: "2031-11-28T15:00:00.000Z",
        refundReason: "OWNER_DISCRETION",
        refundedAt: "2031-12-03T15:00:00.000Z",
      });

      const diciembre = await consultar("2031-12-01", "2031-12-31");
      const noviembre = await consultar("2031-11-01", "2031-11-30");

      expect(delDia(diciembre, "2031-12-03")).toEqual({ ...SIN_MOVIMIENTOS, devuelto: 300, neto: -300 });
      expect(diciembre.total).toEqual({ enLinea: 0, enLugar: 0, devuelto: 300, neto: -300 });
      expect(delDia(noviembre, "2031-11-28")).toEqual({ ...SIN_MOVIMIENTOS, enLinea: 300, neto: 300 });
      expect(noviembre.total.devuelto).toBe(0);
    });
  });

  describe("aislamiento entre negocios (ADM-026)", () => {
    it("los pagos, cobros y reservas anteriores de B no aparecen para A, aunque el pedido traiga su id", async () => {
      const conPago = await crearReserva({ idNegocio: negocioB.id, depositAmount: 300 });
      await crearPago({ idReserva: conPago, monto: 300, createdAt: "2031-12-02T15:00:00.000Z" });
      await crearReserva({
        idNegocio: negocioB.id,
        medioCobroLugar: "EFECTIVO",
        cobradoEnLugarEn: "2031-12-05T15:00:00.000Z",
      });
      await crearReserva({
        idNegocio: negocioB.id,
        politicaCobro: null,
        createdAt: "2031-12-10T15:00:00.000Z",
      });

      const respuesta = await pedir("2031-12-01", "2031-12-31", negocioA.id, `&negocioId=${negocioB.id}`);
      const deB = await consultar("2031-12-01", "2031-12-31", negocioB.id);

      expect(respuesta.status).toBe(200);
      expect((respuesta.body as RespuestaRecaudacion).total).toEqual(SIN_MOVIMIENTOS);
      expect(deB.total).toEqual({ enLinea: 300, enLugar: 2000, devuelto: 0, neto: 2300 });
    });
  });

  describe("imputación al día del ingreso (ADM-027, ADM-028, ADM-030, PAG-031)", () => {
    it("la seña de una reserva cancelada sin devolver suma y su cobro en el lugar no", async () => {
      const conSena = await crearReserva({ status: "CANCELLED", depositAmount: 300 });
      await crearPago({ idReserva: conSena, monto: 300, createdAt: "2031-12-02T15:00:00.000Z" });
      await crearReserva({
        status: "CANCELLED",
        medioCobroLugar: "EFECTIVO",
        cobradoEnLugarEn: "2031-12-05T15:00:00.000Z",
      });

      const respuesta = await consultar("2031-12-01", "2031-12-31");

      expect(respuesta.total).toEqual({ enLinea: 300, enLugar: 0, devuelto: 0, neto: 300 });
    });

    it("el cobro en el lugar de una reserva jugada suma el total en el día del cobro", async () => {
      await crearReserva({
        status: "COMPLETED",
        medioCobroLugar: "EFECTIVO",
        cobradoEnLugarEn: "2031-12-20T15:00:00.000Z",
      });

      const respuesta = await consultar("2031-12-01", "2031-12-31");

      expect(delDia(respuesta, "2031-12-20")).toEqual({ ...SIN_MOVIMIENTOS, enLugar: 1000, neto: 1000 });
    });

    it.each<RefundReason>(["DUPLICATE_PAYMENT", "AMOUNT_MISMATCH"])(
      "un pago %s devuelto no suma ni resta",
      async (motivo) => {
        const id = await crearReserva({ status: "CANCELLED" });
        await crearPago({
          idReserva: id,
          monto: 300,
          isValid: false,
          refundReason: motivo,
          createdAt: "2031-12-02T15:00:00.000Z",
          refundedAt: "2031-12-04T15:00:00.000Z",
        });

        const respuesta = await consultar("2031-12-01", "2031-12-31");

        expect(respuesta.total).toEqual(SIN_MOVIMIENTOS);
      },
    );

    it("una seña pagada en noviembre por un turno de diciembre suma en noviembre", async () => {
      const id = await crearReserva({ depositAmount: 300 });
      await crearPago({ idReserva: id, monto: 300, createdAt: "2031-11-28T15:00:00.000Z" });

      const noviembre = await consultar("2031-11-01", "2031-11-30");
      const diciembre = await consultar("2031-12-01", "2031-12-31");

      expect(noviembre.total.enLinea).toBe(300);
      expect(diciembre.total).toEqual(SIN_MOVIMIENTOS);
    });

    it("el borde del día se decide por el createdAt del pago en la hora del negocio", async () => {
      const antes = await crearReserva({ depositAmount: 300 });
      await crearPago({ idReserva: antes, monto: 300, createdAt: "2031-09-01T02:59:59.999Z" });
      const despues = await crearReserva({ depositAmount: 700 });
      await crearPago({ idReserva: despues, monto: 700, createdAt: "2031-09-01T03:00:00.000Z" });

      const respuesta = await consultar("2031-08-31", "2031-09-01");

      expect(delDia(respuesta, "2031-08-31")).toEqual({ ...SIN_MOVIMIENTOS, enLinea: 300, neto: 300 });
      expect(delDia(respuesta, "2031-09-01")).toEqual({ ...SIN_MOVIMIENTOS, enLinea: 700, neto: 700 });
    });

    it("cambiar el medio del cobro conserva su día", async () => {
      const id = await crearReserva({
        medioCobroLugar: "EFECTIVO",
        cobradoEnLugarEn: "2031-12-05T15:00:00.000Z",
      });
      // El instante del cobro registrado en 2031 no se renueva al cambiar el medio (PAG-031).
      const cambio = await request(app)
        .put(`/api/v1/bookings/admin/${id}/cobro`)
        .set(tokenDueno(negocioA.id))
        .send({ medio: "MERCADOPAGO" });
      expect(cambio.status).toBe(200);

      const respuesta = await consultar("2031-12-01", "2031-12-31");

      expect(delDia(respuesta, "2031-12-05")).toEqual({ ...SIN_MOVIMIENTOS, enLugar: 1000, neto: 1000 });
      expect(respuesta.total.enLugar).toBe(1000);
    });

    it("un cobro borrado deja de sumar y, vuelto a registrar, suma el día nuevo", async () => {
      const id = await crearReserva({
        medioCobroLugar: "EFECTIVO",
        cobradoEnLugarEn: "2031-12-05T15:00:00.000Z",
      });
      const borrado = await request(app)
        .delete(`/api/v1/bookings/admin/${id}/cobro`)
        .set(tokenDueno(negocioA.id));
      expect(borrado.status).toBe(200);
      expect((await consultar("2031-12-01", "2031-12-31")).total).toEqual(SIN_MOVIMIENTOS);

      const hoyAntes = fechaDelNegocio(new Date());
      const registrado = await request(app)
        .put(`/api/v1/bookings/admin/${id}/cobro`)
        .set(tokenDueno(negocioA.id))
        .send({ medio: "EFECTIVO" });
      const hoyDespues = fechaDelNegocio(new Date());
      expect(registrado.status).toBe(200);

      expect((await consultar("2031-12-01", "2031-12-31")).total).toEqual(SIN_MOVIMIENTOS);
      // El rango cubre los dos extremos por si el registro cruzó la medianoche del negocio.
      const ahora = await consultar(hoyAntes, hoyDespues);
      expect(ahora.total).toEqual({ enLinea: 0, enLugar: 1000, devuelto: 0, neto: 1000 });
    });
  });

  describe("sin doble conteo de las reservas anteriores (ADM-029)", () => {
    it("una anterior con seña cuenta una vez, por el createdAt de la reserva", async () => {
      const id = await crearReserva({
        politicaCobro: null,
        depositAmount: 300,
        createdAt: "2031-12-10T15:00:00.000Z",
      });
      await crearPago({ idReserva: id, monto: 300, createdAt: "2031-12-20T15:00:00.000Z" });

      const respuesta = await consultar("2031-12-01", "2031-12-31");

      expect(delDia(respuesta, "2031-12-10")).toEqual({ ...SIN_MOVIMIENTOS, enLinea: 300, neto: 300 });
      expect(delDia(respuesta, "2031-12-20")).toEqual(SIN_MOVIMIENTOS);
      expect(respuesta.total).toEqual({ enLinea: 300, enLugar: 0, devuelto: 0, neto: 300 });
    });

    it("una anterior sin seña suma el total en el lugar el día de su creación", async () => {
      await crearReserva({ politicaCobro: null, createdAt: "2031-12-10T15:00:00.000Z" });

      const respuesta = await consultar("2031-12-01", "2031-12-31");

      expect(delDia(respuesta, "2031-12-10")).toEqual({ ...SIN_MOVIMIENTOS, enLugar: 1000, neto: 1000 });
    });

    it("una anterior pagada por completo en línea suma solo en línea", async () => {
      const id = await crearReserva({ politicaCobro: null, createdAt: "2031-12-10T15:00:00.000Z" });
      await crearPago({ idReserva: id, monto: 1000, createdAt: "2031-12-10T15:05:00.000Z" });

      const respuesta = await consultar("2031-12-01", "2031-12-31");

      expect(respuesta.total).toEqual({ enLinea: 1000, enLugar: 0, devuelto: 0, neto: 1000 });
    });

    it("una anterior con el cobro registrado cuenta por el libro y vuelve al criterio anterior al borrarlo", async () => {
      const id = await crearReserva({
        politicaCobro: null,
        depositAmount: 300,
        createdAt: "2031-12-10T15:00:00.000Z",
        medioCobroLugar: "EFECTIVO",
        cobradoEnLugarEn: "2031-12-20T15:00:00.000Z",
      });
      await crearPago({ idReserva: id, monto: 300, createdAt: "2031-12-12T15:00:00.000Z" });

      const conCobro = await consultar("2031-12-01", "2031-12-31");

      expect(delDia(conCobro, "2031-12-10")).toEqual(SIN_MOVIMIENTOS);
      expect(delDia(conCobro, "2031-12-12")).toEqual({ ...SIN_MOVIMIENTOS, enLinea: 300, neto: 300 });
      expect(delDia(conCobro, "2031-12-20")).toEqual({ ...SIN_MOVIMIENTOS, enLugar: 700, neto: 700 });
      expect(conCobro.total).toEqual({ enLinea: 300, enLugar: 700, devuelto: 0, neto: 1000 });

      const borrado = await request(app)
        .delete(`/api/v1/bookings/admin/${id}/cobro`)
        .set(tokenDueno(negocioA.id));
      expect(borrado.status).toBe(200);

      const sinCobro = await consultar("2031-12-01", "2031-12-31");

      expect(delDia(sinCobro, "2031-12-10")).toEqual({ ...SIN_MOVIMIENTOS, enLinea: 300, neto: 300 });
      expect(delDia(sinCobro, "2031-12-12")).toEqual(SIN_MOVIMIENTOS);
      expect(delDia(sinCobro, "2031-12-20")).toEqual(SIN_MOVIMIENTOS);
      expect(sinCobro.total).toEqual({ enLinea: 300, enLugar: 0, devuelto: 0, neto: 300 });
    });

    it("una anterior con el pago devuelto no suma ni resta", async () => {
      const id = await crearReserva({
        politicaCobro: null,
        depositAmount: 300,
        createdAt: "2031-12-10T15:00:00.000Z",
      });
      await crearPago({
        idReserva: id,
        monto: 300,
        createdAt: "2031-12-10T15:05:00.000Z",
        refundReason: "OWNER_DISCRETION",
        refundedAt: "2031-12-15T15:00:00.000Z",
      });

      const respuesta = await consultar("2031-12-01", "2031-12-31");

      expect(respuesta.total).toEqual(SIN_MOVIMIENTOS);
    });

    it.each<BookingStatus>(["COMPLETED", "CANCELLED"])(
      "una anterior %s sin cobro registrado no suma",
      async (status) => {
        await crearReserva({ politicaCobro: null, status, createdAt: "2031-12-10T15:00:00.000Z" });

        const respuesta = await consultar("2031-12-01", "2031-12-31");

        expect(respuesta.total).toEqual(SIN_MOVIMIENTOS);
      },
    );
  });
});
