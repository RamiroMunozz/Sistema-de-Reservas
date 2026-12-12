import { BookingStatus, MedioCobro, PoliticaCobro, Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  agruparPorDia,
  diasDelRango,
  movimientoDeCobroEnLugar,
  movimientosDePago,
  movimientosDeReservaAnterior,
  type Movimiento,
  type PagoDelLibro,
  type ReservaAnteriorConPagos,
  type ReservaCobradaEnLugar,
} from "../src/modules/admin/recaudacionPorFecha.js";
import { esReservaAnterior } from "../src/modules/admin/recaudacion.js";
import type { PagoDeReserva } from "../src/modules/bookings/estadoSena.js";

// Recaudación por fecha de ingreso (ADM-026 a ADM-030): funciones puras sobre movimientos con un
// instante real, imputados al día del calendario del negocio (Buenos Aires, UTC-3).

const dec = (monto: string | number): Prisma.Decimal => new Prisma.Decimal(monto);

const instante = (iso: string): Date => new Date(iso);

const pago = (monto: string, datos: Partial<PagoDelLibro> = {}): PagoDelLibro => ({
  amount: dec(monto),
  isValid: true,
  refundReason: null,
  createdAt: instante("2026-12-10T15:00:00.000Z"),
  refundedAt: null,
  ...datos,
});

const montosDe = (movimientos: Movimiento[]) =>
  movimientos.map((m) => ({
    instante: m.instante.toISOString(),
    tipo: m.tipo,
    monto: m.monto.toNumber(),
  }));

describe("diasDelRango (ADM-026)", () => {
  it("un solo día devuelve ese día", () => {
    expect(diasDelRango("2026-12-07", "2026-12-07")).toEqual(["2026-12-07"]);
  });

  it("febrero de 28 días", () => {
    const dias = diasDelRango("2026-02-01", "2026-02-28");

    expect(dias).toHaveLength(28);
    expect(dias[27]).toBe("2026-02-28");
  });

  it("febrero de 29 días (año bisiesto)", () => {
    const dias = diasDelRango("2028-02-01", "2028-02-29");

    expect(dias).toHaveLength(29);
    expect(dias[28]).toBe("2028-02-29");
  });

  it("de diciembre a enero cambia de año", () => {
    expect(diasDelRango("2026-12-30", "2027-01-02")).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
  });
});

describe("movimientosDePago (ADM-027, ADM-030)", () => {
  it("un pago válido suma en el instante del pago", () => {
    const movimientos = movimientosDePago(pago("7500"));

    expect(montosDe(movimientos)).toEqual([
      { instante: "2026-12-10T15:00:00.000Z", tipo: "EN_LINEA", monto: 7500 },
    ]);
  });

  it("una devolución resta en el instante de la devolución, además del pago", () => {
    const movimientos = movimientosDePago(
      pago("7500", { refundedAt: instante("2026-12-20T13:00:00.000Z") }),
    );

    expect(montosDe(movimientos)).toEqual([
      { instante: "2026-12-10T15:00:00.000Z", tipo: "EN_LINEA", monto: 7500 },
      { instante: "2026-12-20T13:00:00.000Z", tipo: "DEVOLUCION", monto: 7500 },
    ]);
  });

  it("un pago no válido no produce nada, devuelto o no", () => {
    expect(movimientosDePago(pago("7500", { isValid: false }))).toEqual([]);
    expect(
      movimientosDePago(
        pago("7500", { isValid: false, refundedAt: instante("2026-12-20T13:00:00.000Z") }),
      ),
    ).toEqual([]);
  });
});

describe("agruparPorDia con movimientos de pagos (ADM-027, ADM-030)", () => {
  const agrupar = (pagos: PagoDelLibro[], desde: string, hasta: string) =>
    agruparPorDia(pagos.flatMap(movimientosDePago), desde, hasta);

  it("el pago de un día del rango suma el día del pago", () => {
    const resultado = agrupar([pago("7500")], "2026-12-01", "2026-12-31");

    const dia = resultado.porDia.find((d) => d.fecha === "2026-12-10");
    expect(dia).toEqual({ fecha: "2026-12-10", enLinea: 7500, enLugar: 0, devuelto: 0, neto: 7500 });
  });

  it("una seña pagada a las 22:00 del 31 (01:00Z del 1) cae el 31", () => {
    const resultado = agrupar(
      [pago("7500", { createdAt: instante("2027-01-01T01:00:00.000Z") })],
      "2026-12-01",
      "2026-12-31",
    );

    expect(resultado.porDia.at(-1)).toMatchObject({ fecha: "2026-12-31", enLinea: 7500 });
    expect(resultado.total.neto).toBe(7500);
  });

  it("pago y devolución el mismo día dan neto 0", () => {
    const resultado = agrupar(
      [
        pago("7500", {
          createdAt: instante("2026-12-10T15:00:00.000Z"),
          refundedAt: instante("2026-12-10T18:00:00.000Z"),
        }),
      ],
      "2026-12-01",
      "2026-12-31",
    );

    const dia = resultado.porDia.find((d) => d.fecha === "2026-12-10");
    expect(dia).toEqual({ fecha: "2026-12-10", enLinea: 7500, enLugar: 0, devuelto: 7500, neto: 0 });
    expect(resultado.total.neto).toBe(0);
  });

  it("un pago de otro período devuelto dentro del rango resta sin sumar", () => {
    const resultado = agrupar(
      [
        pago("7500", {
          createdAt: instante("2026-11-20T15:00:00.000Z"),
          refundedAt: instante("2026-12-05T15:00:00.000Z"),
        }),
      ],
      "2026-12-01",
      "2026-12-31",
    );

    expect(resultado.total).toEqual({ enLinea: 0, enLugar: 0, devuelto: 7500, neto: -7500 });
    expect(resultado.porDia.find((d) => d.fecha === "2026-12-05")?.neto).toBe(-7500);
  });

  it("un pago no válido, devuelto o no, no aparece en la recaudación", () => {
    const resultado = agrupar(
      [
        pago("7500", { isValid: false }),
        pago("7500", { isValid: false, refundedAt: instante("2026-12-12T15:00:00.000Z") }),
      ],
      "2026-12-01",
      "2026-12-31",
    );

    expect(resultado.total).toEqual({ enLinea: 0, enLugar: 0, devuelto: 0, neto: 0 });
  });
});

const pagoVigente = (monto: string, datos: Partial<PagoDeReserva> = {}): PagoDeReserva => ({
  amount: dec(monto),
  isValid: true,
  refundReason: null,
  refundedAt: null,
  ...datos,
});

describe("movimientoDeCobroEnLugar (ADM-028)", () => {
  const COBRADO_EN = instante("2026-12-15T20:00:00.000Z");

  const cobrada = (datos: Partial<ReservaCobradaEnLugar> = {}): ReservaCobradaEnLugar => ({
    totalPrice: dec("1000"),
    cobradoEnLugarEn: COBRADO_EN,
    payments: [],
    ...datos,
  });

  const montoDe = (reserva: ReservaCobradaEnLugar): number | null =>
    movimientoDeCobroEnLugar(reserva)?.monto.toNumber() ?? null;

  it("un cobro de 1000 con una seña de 300 aporta el saldo de 700", () => {
    expect(montoDe(cobrada({ payments: [pagoVigente("300")] }))).toBe(700);
  });

  it("sin pagos aporta el precio total", () => {
    expect(montoDe(cobrada())).toBe(1000);
  });

  it("el movimiento es del tipo EN_LUGAR en el instante del cobro", () => {
    expect(movimientoDeCobroEnLugar(cobrada())).toMatchObject({
      tipo: "EN_LUGAR",
      instante: COBRADO_EN,
    });
  });

  it("una seña devuelta no se descuenta del saldo", () => {
    const devuelta = pagoVigente("300", { refundedAt: instante("2026-12-16T12:00:00.000Z") });

    expect(montoDe(cobrada({ payments: [devuelta] }))).toBe(1000);
  });

  it("un pago no válido no se descuenta del saldo", () => {
    expect(montoDe(cobrada({ payments: [pagoVigente("300", { isValid: false })] }))).toBe(1000);
  });

  it("nunca es negativo", () => {
    expect(montoDe(cobrada({ payments: [pagoVigente("1500")] }))).toBe(0);
  });

  it("sin instante de cobro devuelve null", () => {
    expect(movimientoDeCobroEnLugar(cobrada({ cobradoEnLugarEn: null }))).toBeNull();
  });
});

describe("esReservaAnterior (ADM-029)", () => {
  it("es anterior solo con la política y el medio de cobro nulos", () => {
    expect(esReservaAnterior({ politicaCobro: null, medioCobroLugar: null })).toBe(true);
    expect(
      esReservaAnterior({ politicaCobro: PoliticaCobro.SENA, medioCobroLugar: null }),
    ).toBe(false);
    expect(
      esReservaAnterior({ politicaCobro: null, medioCobroLugar: MedioCobro.EFECTIVO }),
    ).toBe(false);
  });
});

describe("movimientosDeReservaAnterior (ADM-029)", () => {
  const CREADA_EN = instante("2026-10-05T14:00:00.000Z");

  const anterior = (datos: Partial<ReservaAnteriorConPagos> = {}): ReservaAnteriorConPagos => ({
    status: BookingStatus.CONFIRMED,
    totalPrice: dec("25000"),
    depositAmount: null,
    politicaCobro: null,
    medioCobroLugar: null,
    createdAt: CREADA_EN,
    payments: [],
    ...datos,
  });

  it("sin seña, CONFIRMED y sin pagos aporta el total en el lugar", () => {
    expect(montosDe(movimientosDeReservaAnterior(anterior()))).toEqual([
      { instante: CREADA_EN.toISOString(), tipo: "EN_LUGAR", monto: 25000 },
    ]);
  });

  it("con seña aporta los pagos en línea", () => {
    const reserva = anterior({ depositAmount: dec("7500"), payments: [pagoVigente("7500")] });

    expect(montosDe(movimientosDeReservaAnterior(reserva))).toEqual([
      { instante: CREADA_EN.toISOString(), tipo: "EN_LINEA", monto: 7500 },
    ]);
  });

  it("con seña y sin pagos no aporta nada", () => {
    expect(movimientosDeReservaAnterior(anterior({ depositAmount: dec("7500") }))).toEqual([]);
  });

  it("una COMPLETED aporta 0", () => {
    const reserva = anterior({ status: BookingStatus.COMPLETED });

    expect(movimientosDeReservaAnterior(reserva)).toEqual([]);
  });

  it("sin seña y con un pago del total aporta en línea", () => {
    const reserva = anterior({ payments: [pagoVigente("25000")] });

    expect(montosDe(movimientosDeReservaAnterior(reserva))).toEqual([
      { instante: CREADA_EN.toISOString(), tipo: "EN_LINEA", monto: 25000 },
    ]);
  });

  it("un pago devuelto no suma ni resta", () => {
    const reserva = anterior({
      depositAmount: dec("7500"),
      payments: [pagoVigente("7500", { refundedAt: instante("2026-10-10T12:00:00.000Z") })],
    });

    expect(movimientosDeReservaAnterior(reserva)).toEqual([]);
  });
});

describe("agruparPorDia (ADM-026, ADM-030)", () => {
  const mov = (iso: string, tipo: Movimiento["tipo"], monto: number): Movimiento => ({
    instante: instante(iso),
    tipo,
    monto: dec(monto),
  });

  it("agrupa por el día del negocio de cada instante", () => {
    const resultado = agruparPorDia(
      [
        mov("2026-12-03T15:00:00.000Z", "EN_LINEA", 1000),
        // 01:30Z del 4 es el 3 en Buenos Aires.
        mov("2026-12-04T01:30:00.000Z", "EN_LUGAR", 500),
        mov("2026-12-04T03:00:00.000Z", "EN_LUGAR", 200),
      ],
      "2026-12-01",
      "2026-12-05",
    );

    expect(resultado.porDia.find((d) => d.fecha === "2026-12-03")).toEqual({
      fecha: "2026-12-03",
      enLinea: 1000,
      enLugar: 500,
      devuelto: 0,
      neto: 1500,
    });
    expect(resultado.porDia.find((d) => d.fecha === "2026-12-04")).toMatchObject({ enLugar: 200 });
  });

  it("descarta los movimientos fuera del rango y los de monto 0", () => {
    const resultado = agruparPorDia(
      [
        mov("2026-11-30T14:00:00.000Z", "EN_LINEA", 9999),
        mov("2026-12-06T14:00:00.000Z", "EN_LINEA", 9999),
        mov("2026-12-02T14:00:00.000Z", "EN_LINEA", 0),
        mov("2026-12-02T15:00:00.000Z", "EN_LINEA", 100),
      ],
      "2026-12-01",
      "2026-12-05",
    );

    expect(resultado.total).toEqual({ enLinea: 100, enLugar: 0, devuelto: 0, neto: 100 });
  });

  it("devuelve un día por cada fecha del rango, en orden ascendente, con el período", () => {
    const resultado = agruparPorDia([], "2026-12-30", "2027-01-02");

    expect(resultado.periodo).toEqual({ desde: "2026-12-30", hasta: "2027-01-02" });
    expect(resultado.porDia.map((d) => d.fecha)).toEqual([
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(resultado.porDia.every((d) => d.neto === 0 && d.enLinea === 0)).toBe(true);
  });

  it("un día con solo devoluciones tiene neto negativo", () => {
    const resultado = agruparPorDia(
      [mov("2026-12-02T14:00:00.000Z", "DEVOLUCION", 300)],
      "2026-12-01",
      "2026-12-03",
    );

    expect(resultado.porDia[1]).toEqual({
      fecha: "2026-12-02",
      enLinea: 0,
      enLugar: 0,
      devuelto: 300,
      neto: -300,
    });
  });

  it("el total es la suma de los días", () => {
    const resultado = agruparPorDia(
      [
        mov("2026-12-01T14:00:00.000Z", "EN_LINEA", 1000.5),
        mov("2026-12-02T14:00:00.000Z", "EN_LUGAR", 2000.25),
        mov("2026-12-03T14:00:00.000Z", "DEVOLUCION", 500),
        mov("2026-12-03T15:00:00.000Z", "EN_LINEA", 100),
      ],
      "2026-12-01",
      "2026-12-03",
    );

    const suma = (clave: "enLinea" | "enLugar" | "devuelto" | "neto") =>
      resultado.porDia.reduce((acumulado, dia) => acumulado + dia[clave], 0);
    expect(resultado.total).toEqual({
      enLinea: suma("enLinea"),
      enLugar: suma("enLugar"),
      devuelto: suma("devuelto"),
      neto: suma("neto"),
    });
    expect(resultado.total.neto).toBe(2600.75);
  });

  it("los bordes del último día del mes: 21:00 a 24:00 locales caen en ese mes", () => {
    const resultado = agruparPorDia(
      [
        // 20:59:59.999 locales del 31: último instante de las 21:00 anteriores.
        mov("2026-12-31T23:59:59.999Z", "EN_LINEA", 1),
        // 21:00 locales del 31 es 00:00Z del 1.
        mov("2027-01-01T00:00:00.000Z", "EN_LINEA", 10),
        // 23:59:59.999 locales del 31.
        mov("2027-01-01T02:59:59.999Z", "EN_LINEA", 100),
        // 00:00 locales del 1 de enero: fuera del mes.
        mov("2027-01-01T03:00:00.000Z", "EN_LINEA", 1000),
      ],
      "2026-12-01",
      "2026-12-31",
    );

    expect(resultado.porDia.at(-1)).toMatchObject({ fecha: "2026-12-31", enLinea: 111 });
    expect(resultado.total.neto).toBe(111);
  });
});
