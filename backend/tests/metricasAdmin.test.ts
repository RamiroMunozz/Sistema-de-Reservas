import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { MedioCobro, PoliticaCobro, Prisma } from "@prisma/client";
import request from "supertest";
import { ID_NEGOCIO_DE_PRUEBA, payloadDePrueba, buscarDuenoActivo } from "./ayudantes/tokens.js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { filtroNoVencida } from "../src/modules/bookings/filtrosReserva.js";

const { buscarReservas } = vi.hoisted(() => ({
  buscarReservas: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    booking: { findMany: buscarReservas },
    user: { findUnique: buscarDuenoActivo },
  },
}));

const { default: app } = await import("../src/app.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA_METRICAS = "/api/v1/admin/metrics";

const tokenAdmin = {
  Authorization: `Bearer ${jwt.sign(
    payloadDePrueba("DUENO", randomUUID()),
    SECRETO_DE_PRUEBA,
  )}`,
};

describe("Métricas de administración", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.stubEnv("FRONTEND_URL", "https://reservas.ejemplo.test");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    buscarReservas.mockReset();
    buscarReservas.mockResolvedValue([]);
  });

  describe("NEG-010: aislamiento por negocio", () => {
    it("consulta solo las reservas del negocio firmado en el token", async () => {
      await request(app)
        .get(RUTA_METRICAS)
        .query({ startDate: "2026-08-01", endDate: "2026-08-31" })
        .set(tokenAdmin);

      expect(buscarReservas.mock.calls[0]?.[0].where).toMatchObject({
        negocioId: ID_NEGOCIO_DE_PRUEBA,
      });
    });
  });

  describe("ADM-003: validación de las fechas", () => {
    it.each([
      { startDate: "2026-02-31", endDate: "2026-03-31", campo: "startDate" },
      { startDate: "2026-08-01", endDate: "2026-13-01", campo: "endDate" },
      { startDate: "2026-02-32", endDate: "2026-03-31", campo: "startDate" },
      { startDate: "2026-02-29", endDate: "2026-03-31", campo: "startDate" },
    ])(
      "responde 400 sin consultar la base si $campo no existe ($startDate, $endDate)",
      async ({ startDate, endDate, campo }) => {
        const respuesta = await request(app)
          .get(RUTA_METRICAS)
          .query({ startDate, endDate })
          .set(tokenAdmin);

        expect(respuesta.status).toBe(400);
        expect(respuesta.body.errors).toContainEqual(
          expect.objectContaining({ field: campo }),
        );
        expect(buscarReservas).not.toHaveBeenCalled();
      },
    );

    it("responde 400 con 'Formato YYYY-MM-DD' si el formato es incorrecto", async () => {
      const respuesta = await request(app)
        .get(RUTA_METRICAS)
        .query({ startDate: "01/08/2026", endDate: "2026-08-31" })
        .set(tokenAdmin);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toContainEqual({
        field: "startDate",
        message: "Formato YYYY-MM-DD",
      });
    });

    it("acepta el 29 de febrero de un año bisiesto", async () => {
      const respuesta = await request(app)
        .get(RUTA_METRICAS)
        .query({ startDate: "2028-02-29", endDate: "2028-03-31" })
        .set(tokenAdmin);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.period.from).toBe("2028-02-29");
    });

    it("acepta un período con las fechas límite del mes", async () => {
      const respuesta = await request(app)
        .get(RUTA_METRICAS)
        .query({ startDate: "2026-08-01", endDate: "2026-08-31" })
        .set(tokenAdmin);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toHaveProperty("period");
      expect(respuesta.body).toHaveProperty("summary");
      expect(respuesta.body).toHaveProperty("details");
    });

    it("acepta un rango invertido y devuelve los contadores en cero", async () => {
      const respuesta = await request(app)
        .get(RUTA_METRICAS)
        .query({ startDate: "2026-08-31", endDate: "2026-08-01" })
        .set(tokenAdmin);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.summary).toEqual({
        totalBookings: 0,
        confirmedCount: 0,
        cancelledCount: 0,
        totalRevenueARS: 0,
      });
    });
  });

  describe("ADM-002: resumen y detalle", () => {
    // El detalle (court, sport, status, price) es de caracterización: pasa antes y
    // después del cambio. Lo que cambia es la suma exacta de importes con centavos.
    it("suma la recaudación confirmada sin error de coma flotante", async () => {
      const inicio = new Date("2026-08-10T12:00:00.000Z");
      const reserva = (
        estado: "CONFIRMED" | "CANCELLED" | "PENDING",
        precio: string,
      ) => ({
        id: randomUUID(),
        status: estado,
        totalPrice: new Prisma.Decimal(precio),
        depositAmount: null,
        politicaCobro: null,
        medioCobroLugar: null,
        payments: [],
        startTime: inicio,
        court: { name: "Cancha 1", sport: "pádel" },
      });

      buscarReservas.mockResolvedValue([
        reserva("CONFIRMED", "0.10"),
        reserva("CONFIRMED", "0.20"),
        reserva("CANCELLED", "5.00"),
        reserva("PENDING", "7.00"),
      ]);

      const respuesta = await request(app)
        .get(RUTA_METRICAS)
        .query({ startDate: "2026-08-01", endDate: "2026-08-31" })
        .set(tokenAdmin);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.summary).toEqual({
        totalBookings: 4,
        confirmedCount: 2,
        cancelledCount: 1,
        totalRevenueARS: 0.3,
      });
      expect(respuesta.body.details).toHaveLength(4);
      expect(respuesta.body.details[0]).toMatchObject({
        court: "Cancha 1",
        sport: "pádel",
        status: "CONFIRMED",
        price: 0.1,
      });
    });
  });

  describe("ADM-004: período según el mes local del negocio", () => {
    // gte y lte son inclusivos: las 22:00 del 31 de agosto (2026-09-01T01:00Z) quedan en agosto.
    it.each([
      {
        mes: "agosto",
        startDate: "2026-08-01",
        endDate: "2026-08-31",
        desde: "2026-08-01T03:00:00.000Z",
        hasta: "2026-09-01T02:59:59.999Z",
      },
      {
        mes: "diciembre, con cruce de año",
        startDate: "2026-12-01",
        endDate: "2026-12-31",
        desde: "2026-12-01T03:00:00.000Z",
        hasta: "2027-01-01T02:59:59.999Z",
      },
    ])("filtra createdAt entre los límites de $mes", async ({ startDate, endDate, desde, hasta }) => {
      const respuesta = await request(app)
        .get(RUTA_METRICAS)
        .query({ startDate, endDate })
        .set(tokenAdmin);

      expect(respuesta.status).toBe(200);
      expect(buscarReservas.mock.calls[0]?.[0].where.createdAt).toEqual({
        gte: new Date(desde),
        lte: new Date(hasta),
      });
    });
  });

  describe("ADM-004, ADM-005 y decisión 12: recaudación con pagos", () => {
    const INICIO = new Date("2031-08-10T12:00:00.000Z");
    const consultar = () =>
      request(app)
        .get(RUTA_METRICAS)
        .query({ startDate: "2031-08-01", endDate: "2031-08-31" })
        .set(tokenAdmin);

    // Sin `politica` ni `cobro`, la reserva es anterior al cambio y no tiene cobro registrado.
    const reserva = (datos: {
      estado: "CONFIRMED" | "PENDING" | "CANCELLED" | "EXPIRED" | "COMPLETED";
      precio: string;
      seña: string | null;
      pagos: string[];
      politica?: PoliticaCobro;
      cobro?: MedioCobro;
    }) => ({
      id: randomUUID(),
      status: datos.estado,
      totalPrice: new Prisma.Decimal(datos.precio),
      depositAmount: datos.seña === null ? null : new Prisma.Decimal(datos.seña),
      politicaCobro: datos.politica ?? null,
      medioCobroLugar: datos.cobro ?? null,
      // La consulta trae solo los pagos válidos sin reembolso.
      payments: datos.pagos.map((monto) => ({
        amount: new Prisma.Decimal(monto),
        isValid: true,
        refundReason: null,
        refundedAt: null,
      })),
      startTime: INICIO,
      court: { name: "Cancha 1", sport: "pádel" },
    });

    it("consulta con filtroNoVencida, la fotografía, el cobro y solo los pagos válidos sin reembolso", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2031-08-15T00:00:00.000Z"));
      try {
        await consultar();
      } finally {
        vi.useRealTimers();
      }

      const consulta = buscarReservas.mock.calls[0]?.[0];
      expect(consulta.where).toMatchObject({
        createdAt: expect.any(Object),
        ...filtroNoVencida(new Date("2031-08-15T00:00:00.000Z")),
      });
      expect(consulta.include.payments).toEqual({
        where: { isValid: true, refundedAt: null },
        select: { amount: true, isValid: true, refundReason: true, refundedAt: true },
      });
    });

    it("una reserva de invitado confirmada aporta el monto de su pago válido, no el precio total", async () => {
      buscarReservas.mockResolvedValue([
        reserva({ estado: "CONFIRMED", precio: "300.00", seña: "90.00", pagos: ["90.00"] }),
      ]);

      const respuesta = await consultar();

      expect(respuesta.body.summary.totalRevenueARS).toBe(90);
    });

    it("una reserva de invitado confirmada a mano, sin pago, aporta 0", async () => {
      buscarReservas.mockResolvedValue([
        reserva({ estado: "CONFIRMED", precio: "300.00", seña: "90.00", pagos: [] }),
      ]);

      const respuesta = await consultar();

      expect(respuesta.body.summary).toMatchObject({ confirmedCount: 1, totalRevenueARS: 0 });
    });

    it("una reserva con cuenta aporta su precio total", async () => {
      buscarReservas.mockResolvedValue([
        reserva({ estado: "CONFIRMED", precio: "1200.50", seña: null, pagos: [] }),
      ]);

      const respuesta = await consultar();

      expect(respuesta.body.summary.totalRevenueARS).toBe(1200.5);
    });

    it("suma con decimales exactos una mezcla de invitado y cuenta; PENDING y CANCELLED no aportan", async () => {
      buscarReservas.mockResolvedValue([
        reserva({ estado: "CONFIRMED", precio: "300.00", seña: "0.10", pagos: ["0.10"] }),
        reserva({ estado: "CONFIRMED", precio: "0.20", seña: null, pagos: [] }),
        reserva({ estado: "PENDING", precio: "500.00", seña: "150.00", pagos: [] }),
        reserva({ estado: "CANCELLED", precio: "500.00", seña: "150.00", pagos: ["150.00"] }),
      ]);

      const respuesta = await consultar();

      expect(respuesta.body.summary).toEqual({
        totalBookings: 4,
        confirmedCount: 2,
        cancelledCount: 1,
        totalRevenueARS: 0.3,
      });
      expect(respuesta.body.details).toHaveLength(4);
    });

    it("ADM-005: cuenta cada estado por separado y COMPLETED solo suma al total", async () => {
      buscarReservas.mockResolvedValue([
        reserva({ estado: "CONFIRMED", precio: "100.00", seña: null, pagos: [] }),
        reserva({ estado: "CONFIRMED", precio: "100.00", seña: null, pagos: [] }),
        reserva({ estado: "CANCELLED", precio: "100.00", seña: null, pagos: [] }),
        reserva({ estado: "COMPLETED", precio: "100.00", seña: null, pagos: [] }),
      ]);

      const respuesta = await consultar();

      expect(respuesta.body.summary).toMatchObject({
        totalBookings: 4,
        confirmedCount: 2,
        cancelledCount: 1,
      });
    });

    it("ADM-006: una reserva COMPLETED anterior al cambio no aporta a la recaudación ni a las confirmadas", async () => {
      buscarReservas.mockResolvedValue([
        reserva({ estado: "COMPLETED", precio: "25000.00", seña: null, pagos: [] }),
        reserva({ estado: "COMPLETED", precio: "300.00", seña: "90.00", pagos: ["90.00"] }),
      ]);

      const respuesta = await consultar();

      expect(respuesta.body.summary).toMatchObject({
        totalBookings: 2,
        confirmedCount: 0,
        totalRevenueARS: 0,
      });
    });

    it("ADM-006: mezcla de reservas anteriores y nuevas suma lo efectivamente cobrado", async () => {
      buscarReservas.mockResolvedValue([
        // Anteriores sin cobro: solo la CONFIRMED suma su total.
        reserva({ estado: "CONFIRMED", precio: "25000.00", seña: null, pagos: [] }),
        reserva({ estado: "COMPLETED", precio: "25000.00", seña: null, pagos: [] }),
        // Anterior jugada con cobro registrado: suma el total una sola vez.
        reserva({
          estado: "COMPLETED",
          precio: "25000.00",
          seña: null,
          pagos: [],
          cobro: "EFECTIVO",
        }),
        // Nuevas: seña más saldo en el lugar, jugada y cobrada, y en el lugar sin cobrar.
        reserva({
          estado: "CONFIRMED",
          precio: "25000.00",
          seña: "7500.00",
          pagos: ["7500.00"],
          politica: "SENA",
          cobro: "EFECTIVO",
        }),
        reserva({
          estado: "COMPLETED",
          precio: "25000.00",
          seña: null,
          pagos: [],
          politica: "EN_EL_LUGAR",
          cobro: "MERCADOPAGO",
        }),
        reserva({
          estado: "CONFIRMED",
          precio: "25000.00",
          seña: null,
          pagos: [],
          politica: "EN_EL_LUGAR",
        }),
        // Solo la seña cobrada, y una cancelada con cobro que lo conserva sin sumar.
        reserva({
          estado: "CONFIRMED",
          precio: "25000.00",
          seña: "7500.00",
          pagos: ["7500.00"],
          politica: "SENA",
        }),
        reserva({
          estado: "CANCELLED",
          precio: "25000.00",
          seña: null,
          pagos: [],
          politica: "EN_EL_LUGAR",
          cobro: "EFECTIVO",
        }),
      ]);

      const respuesta = await consultar();

      expect(respuesta.body.summary).toEqual({
        totalBookings: 8,
        confirmedCount: 4,
        cancelledCount: 1,
        totalRevenueARS: 107500,
      });
    });

    it("la forma JSON de la respuesta no incluye pagos", async () => {
      buscarReservas.mockResolvedValue([
        reserva({ estado: "CONFIRMED", precio: "300.00", seña: "90.00", pagos: ["90.00"] }),
      ]);

      const respuesta = await consultar();

      expect(Object.keys(respuesta.body.details[0]).sort()).toEqual(
        ["court", "id", "price", "sport", "startTime", "status"],
      );
    });
  });
});
