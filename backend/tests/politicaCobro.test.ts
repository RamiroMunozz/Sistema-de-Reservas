import {
  BookingStatus,
  MedioCobro,
  PaymentMethod,
  PoliticaCobro,
  Prisma,
  RefundReason,
} from "@prisma/client";
import { describe, expect, it } from "vitest";
import type { PagoDeReserva } from "../src/modules/bookings/estadoSena.js";
import {
  calcularSena,
  cobradoOnline,
  condicionesDeCobro,
  derivarMedioFinal,
  montoCobrado,
  saldoPendiente,
} from "../src/modules/bookings/politicaCobro.js";

const AHORA = new Date("2026-12-08T12:00:00.000Z");
const EN_15_MINUTOS = "2026-12-08T12:15:00.000Z";

describe("condicionesDeCobro (RES-037, PAG-022)", () => {
  /** Resumen comparable: el monto como texto y el vencimiento en UTC. */
  const condiciones = (politica: PoliticaCobro, porcentaje: number, precio = "1000") => {
    const resultado = condicionesDeCobro(politica, porcentaje, new Prisma.Decimal(precio), AHORA);

    return {
      ...resultado,
      montoOnline: resultado.montoOnline?.toFixed(2) ?? null,
      venceEn: resultado.venceEn?.toISOString() ?? null,
    };
  };

  const enLinea = {
    estadoInicial: BookingStatus.PENDING,
    venceEn: EN_15_MINUTOS,
    requiereMercadoPago: true,
    tope: "PENDIENTES",
  };

  it("con seña nace PENDING, cobra la seña y vence en 15 minutos", () => {
    expect(condiciones(PoliticaCobro.SENA, 30)).toEqual({ ...enLinea, montoOnline: "300.00" });
  });

  it("con total online cobra el precio completo, cualquiera sea el porcentaje", () => {
    expect(condiciones(PoliticaCobro.TOTAL_ONLINE, 30)).toEqual({
      ...enLinea,
      montoOnline: "1000.00",
    });
  });

  it("con pago en el lugar nace CONFIRMED, sin monto, vencimiento ni Mercado Pago", () => {
    expect(condiciones(PoliticaCobro.EN_EL_LUGAR, 30)).toEqual({
      estadoInicial: BookingStatus.CONFIRMED,
      montoOnline: null,
      venceEn: null,
      requiereMercadoPago: false,
      tope: "FUTURAS",
    });
  });

  it("redondea la seña a 2 decimales", () => {
    expect(condiciones(PoliticaCobro.SENA, 33, "10.05").montoOnline).toBe("3.32");
  });

  it("no modifica el instante recibido", () => {
    condiciones(PoliticaCobro.SENA, 30);

    expect(AHORA.toISOString()).toBe("2026-12-08T12:00:00.000Z");
  });

  it("rechaza una política sin regla en lugar de elegir una por defecto", () => {
    expect(() => condiciones("OTRA" as PoliticaCobro, 30)).toThrow(
      "Política de cobro sin regla: OTRA",
    );
  });
});

describe("calcularSena (PAG-022)", () => {
  const sena = (total: string, porcentaje: number): string =>
    calcularSena(new Prisma.Decimal(total), porcentaje).toFixed(2);

  it("300.00 al 30 % es 90.00", () => {
    expect(sena("300.00", 30)).toBe("90.00");
  });

  it("1000 al 30 % (porcentaje por defecto) es 300.00", () => {
    expect(sena("1000", 30)).toBe("300.00");
  });

  it("redondea a 2 decimales: 10.05 al 33 % es 3.32", () => {
    expect(sena("10.05", 33)).toBe("3.32");
  });

  it("redondea la mitad hacia arriba: 0.05 al 50 % es 0.03", () => {
    expect(sena("0.05", 50)).toBe("0.03");
  });

  it("redondea hacia abajo por debajo de la mitad: 10.01 al 33 % es 3.30", () => {
    expect(sena("10.01", 33)).toBe("3.30");
  });

  it("al 100 % la seña es el precio total", () => {
    expect(sena("1250.50", 100)).toBe("1250.50");
  });

  it("devuelve un Prisma.Decimal", () => {
    expect(calcularSena(new Prisma.Decimal("300"), 30)).toBeInstanceOf(
      Prisma.Decimal,
    );
  });
});

describe("derivaciones del cobro (PAG-032)", () => {
  const pago = (amount: number, cambios: Partial<PagoDeReserva> = {}): PagoDeReserva => ({
    amount: new Prisma.Decimal(amount),
    isValid: true,
    refundReason: null,
    refundedAt: null,
    ...cambios,
  });

  const reserva = (medioCobroLugar: MedioCobro | null = null) => ({
    totalPrice: new Prisma.Decimal(1000),
    medioCobroLugar,
  });

  const derivar = (datos: ReturnType<typeof reserva>, pagos: PagoDeReserva[]) => ({
    cobradoOnline: cobradoOnline(pagos).toNumber(),
    saldoPendiente: saldoPendiente(datos, pagos).toNumber(),
    medioFinal: derivarMedioFinal(datos, pagos),
    montoCobrado: montoCobrado(datos, pagos).toNumber(),
  });

  const sinCobrar = { cobradoOnline: 0, saldoPendiente: 1000, medioFinal: null, montoCobrado: 0 };
  const totalEnLinea = {
    cobradoOnline: 1000,
    saldoPendiente: 0,
    medioFinal: MedioCobro.MERCADOPAGO,
    montoCobrado: 1000,
  };

  it("con el total pagado en línea no queda saldo y el medio es Mercado Pago", () => {
    expect(derivar(reserva(), [pago(1000)])).toEqual(totalEnLinea);
  });

  it("con solo la seña queda el resto como saldo y el medio sin registrar", () => {
    expect(derivar(reserva(), [pago(300)])).toEqual({
      cobradoOnline: 300,
      saldoPendiente: 700,
      medioFinal: null,
      montoCobrado: 300,
    });
  });

  it("un pago reembolsado no cuenta", () => {
    const reembolsado = pago(300, { refundedAt: new Date("2026-12-08T12:00:00.000Z") });

    expect(derivar(reserva(), [reembolsado])).toEqual(sinCobrar);
  });

  it("un pago con monto distinto (AMOUNT_MISMATCH) no cuenta", () => {
    const distinto = pago(1000, { isValid: false, refundReason: RefundReason.AMOUNT_MISMATCH });

    expect(derivar(reserva(), [distinto])).toEqual(sinCobrar);
  });

  it("cuenta el pago válido aunque otro anterior no lo sea", () => {
    const duplicado = pago(300, { isValid: false, refundReason: RefundReason.DUPLICATE_PAYMENT });

    expect(derivar(reserva(), [duplicado, pago(300)]).cobradoOnline).toBe(300);
  });

  it.each([MedioCobro.EFECTIVO, MedioCobro.MERCADOPAGO])(
    "con el saldo cobrado en el lugar (%s) no queda saldo y se informa ese medio",
    (medio) => {
      expect(derivar(reserva(medio), [pago(300)])).toEqual({
        cobradoOnline: 300,
        saldoPendiente: 0,
        medioFinal: medio,
        montoCobrado: 1000,
      });
    },
  );

  it("el pago en línea por el total manda sobre el medio del cobro en el lugar", () => {
    expect(derivar(reserva(MedioCobro.EFECTIVO), [pago(1000)])).toEqual(totalEnLinea);
  });

  it("el saldo nunca es negativo", () => {
    expect(saldoPendiente(reserva(), [pago(1200)]).toNumber()).toBe(0);
  });

  it("acepta el monto del pago como número", () => {
    expect(cobradoOnline([{ ...pago(0), amount: 300 }]).toNumber()).toBe(300);
  });

  it("no usa paymentMethod: una reserva heredada CASH queda sin registrar", () => {
    const heredada = { ...reserva(), paymentMethod: PaymentMethod.CASH };

    expect(derivar(heredada, [])).toEqual(sinCobrar);
  });
});
