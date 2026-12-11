import { BookingStatus, MedioCobro, PoliticaCobro, Prisma, RefundReason } from "@prisma/client";
import { describe, expect, it } from "vitest";
import type { PagoDeReserva } from "../src/modules/bookings/estadoSena.js";
import {
  recaudacionDeReserva,
  type ReservaParaRecaudacion,
} from "../src/modules/admin/recaudacion.js";

// Recaudación de una reserva (ADM-006, D14): criterio anterior para las reservas sin fotografía ni
// cobro registrado, y lo efectivamente cobrado para las demás.

const PRECIO = "25000";
const SENA = "7500";

const reserva = (datos: Partial<ReservaParaRecaudacion> = {}): ReservaParaRecaudacion => ({
  status: BookingStatus.CONFIRMED,
  totalPrice: new Prisma.Decimal(PRECIO),
  depositAmount: null,
  politicaCobro: null,
  medioCobroLugar: null,
  ...datos,
});

const pago = (monto: string, datos: Partial<PagoDeReserva> = {}): PagoDeReserva => ({
  amount: new Prisma.Decimal(monto),
  isValid: true,
  refundReason: null,
  refundedAt: null,
  ...datos,
});

const recaudar = (datos: Partial<ReservaParaRecaudacion>, pagos: PagoDeReserva[] = []): number =>
  recaudacionDeReserva(reserva(datos), pagos).toNumber();

const conSena = { depositAmount: new Prisma.Decimal(SENA) };

describe("recaudacionDeReserva (ADM-006, D14)", () => {
  describe("criterio anterior: sin fotografía ni cobro registrado", () => {
    it("una CONFIRMED sin seña suma su precio total", () => {
      expect(recaudar({})).toBe(25000);
    });

    it("una CONFIRMED con seña suma lo cobrado en línea", () => {
      expect(recaudar(conSena, [pago(SENA)])).toBe(7500);
    });

    it("una CONFIRMED con seña y sin pagos suma 0", () => {
      expect(recaudar(conSena)).toBe(0);
    });

    it.each([
      { caso: "sin seña", datos: {}, pagos: [] },
      { caso: "con la seña pagada", datos: conSena, pagos: [pago(SENA)] },
    ])("una COMPLETED $caso suma 0", ({ datos, pagos }) => {
      expect(recaudar({ ...datos, status: BookingStatus.COMPLETED }, pagos)).toBe(0);
    });
  });

  describe("criterio nuevo: con fotografía o con cobro registrado", () => {
    it("seña más saldo cobrado en el lugar suma el total", () => {
      expect(
        recaudar(
          { ...conSena, politicaCobro: PoliticaCobro.SENA, medioCobroLugar: MedioCobro.EFECTIVO },
          [pago(SENA)],
        ),
      ).toBe(25000);
    });

    it("una COMPLETED sin pagos y con el cobro registrado suma el total", () => {
      expect(
        recaudar({
          status: BookingStatus.COMPLETED,
          politicaCobro: PoliticaCobro.EN_EL_LUGAR,
          medioCobroLugar: MedioCobro.MERCADOPAGO,
        }),
      ).toBe(25000);
    });

    it("una CONFIRMED en el lugar sin cobro registrado suma 0", () => {
      expect(recaudar({ politicaCobro: PoliticaCobro.EN_EL_LUGAR })).toBe(0);
    });

    it.each([BookingStatus.CONFIRMED, BookingStatus.COMPLETED])(
      "una %s con solo la seña pagada suma la seña",
      (estado) => {
        expect(
          recaudar({ ...conSena, status: estado, politicaCobro: PoliticaCobro.SENA }, [pago(SENA)]),
        ).toBe(7500);
      },
    );

    it("una COMPLETED con el total pagado en línea suma el total", () => {
      expect(
        recaudar(
          {
            status: BookingStatus.COMPLETED,
            politicaCobro: PoliticaCobro.TOTAL_ONLINE,
            depositAmount: new Prisma.Decimal(PRECIO),
          },
          [pago(PRECIO)],
        ),
      ).toBe(25000);
    });

    it("la carga manual del dueño suma 0 antes del cobro y el total después", () => {
      const cargaManual = { politicaCobro: PoliticaCobro.EN_EL_LUGAR };

      expect(recaudar(cargaManual)).toBe(0);
      expect(recaudar({ ...cargaManual, medioCobroLugar: MedioCobro.EFECTIVO })).toBe(25000);
    });

    it("una reserva nueva con el cobro borrado y sin pagos suma 0", () => {
      expect(recaudar({ ...conSena, politicaCobro: PoliticaCobro.SENA, medioCobroLugar: null })).toBe(
        0,
      );
    });

    it.each([
      { caso: "COMPLETED sin seña", datos: { status: BookingStatus.COMPLETED }, pagos: [] },
      { caso: "CONFIRMED con la seña pagada", datos: conSena, pagos: [pago(SENA)] },
    ])("una anterior $caso con el cobro registrado suma el total una sola vez", ({ datos, pagos }) => {
      expect(recaudar({ ...datos, medioCobroLugar: MedioCobro.EFECTIVO }, pagos)).toBe(25000);
    });
  });

  describe("pagos que no suman", () => {
    const excluidos = [
      pago(SENA, { isValid: false, refundReason: RefundReason.DUPLICATE_PAYMENT }),
      pago("100", { isValid: false, refundReason: RefundReason.AMOUNT_MISMATCH }),
      pago(SENA, { refundedAt: new Date("2026-12-11T12:00:00.000Z") }),
    ];

    it.each([
      { criterio: "anterior", datos: conSena },
      { criterio: "nuevo", datos: { ...conSena, politicaCobro: PoliticaCobro.SENA } },
    ])("con el criterio $criterio solo suma el pago válido sin reembolso", ({ datos }) => {
      expect(recaudar(datos, [pago(SENA), ...excluidos])).toBe(7500);
    });

    it("sin un pago válido vigente, la reserva nueva suma 0", () => {
      expect(recaudar({ ...conSena, politicaCobro: PoliticaCobro.SENA }, excluidos)).toBe(0);
    });
  });

  describe("estados que no suman", () => {
    it.each([BookingStatus.CANCELLED, BookingStatus.PENDING, BookingStatus.EXPIRED])(
      "una %s suma 0 con cualquier criterio, aunque tenga pagos o cobro",
      (estado) => {
        expect(recaudar({ status: estado })).toBe(0);
        expect(recaudar({ ...conSena, status: estado }, [pago(SENA)])).toBe(0);
        expect(
          recaudar(
            { status: estado, politicaCobro: PoliticaCobro.SENA, medioCobroLugar: MedioCobro.EFECTIVO },
            [pago(SENA)],
          ),
        ).toBe(0);
      },
    );
  });
});
