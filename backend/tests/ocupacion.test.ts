import { BookingStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  agruparOcupacion,
  minutosOfrecidosDelDia,
  type CanchaParaOcupacion,
  type TurnoParaOcupacion,
} from "../src/modules/admin/ocupacion.js";

// Ocupación por fecha del turno (ADM-036 a ADM-038): funciones puras sobre turnos con hora de reloj
// del negocio rotulada UTC. Los turnos que llegan ya excluyen las reservas vencidas (lo hace la consulta).

const CANCHA_A = "cancha-a";
const CANCHA_B = "cancha-b";

const cancha = (datos: Partial<CanchaParaOcupacion> = {}): CanchaParaOcupacion => ({
  id: CANCHA_A,
  name: "Cancha A",
  isActive: true,
  createdAt: new Date("2026-01-01T12:00:00.000Z"),
  schedules: [],
  ...datos,
});

const turno = (
  inicio: string,
  minutos = 60,
  datos: Partial<TurnoParaOcupacion> = {},
): TurnoParaOcupacion => ({
  courtId: CANCHA_A,
  startTime: new Date(`${inicio}.000Z`),
  endTime: new Date(new Date(`${inicio}.000Z`).getTime() + minutos * 60_000),
  status: BookingStatus.CONFIRMED,
  ...datos,
});

const conEstado = (inicio: string, status: BookingStatus): TurnoParaOcupacion =>
  turno(inicio, 60, { status });

const horario = (dayOfWeek: number, abre: string, cierra: string, slotDurationMinutes = 60) => ({
  dayOfWeek,
  openTime: new Date(`1970-01-01T${abre}:00.000Z`),
  closeTime: new Date(`1970-01-01T${cierra}:00.000Z`),
  slotDurationMinutes,
});

const dia = (resultado: ReturnType<typeof agruparOcupacion>, fecha: string) => {
  const encontrado = resultado.porDia.find((elemento) => elemento.fecha === fecha);

  if (encontrado === undefined) {
    throw new Error(`Falta el día ${fecha}`);
  }

  return encontrado;
};

const suma = (valores: number[]): number => valores.reduce((acumulado, valor) => acumulado + valor, 0);

describe("agruparOcupacion: conteo y agrupado de turnos (ADM-036, ADM-037)", () => {
  it("cuenta cada estado en su contador y los turnos son confirmados + jugados + pendientes", () => {
    const resultado = agruparOcupacion(
      [
        conEstado("2026-12-10T10:00:00", BookingStatus.CONFIRMED),
        conEstado("2026-12-10T11:00:00", BookingStatus.CONFIRMED),
        conEstado("2026-12-10T12:00:00", BookingStatus.COMPLETED),
        conEstado("2026-12-10T13:00:00", BookingStatus.PENDING),
        conEstado("2026-12-10T14:00:00", BookingStatus.CANCELLED),
      ],
      [cancha()],
      "2026-12-10",
      "2026-12-10",
    );

    expect(dia(resultado, "2026-12-10").estados).toEqual({
      confirmados: 2,
      jugados: 1,
      pendientes: 1,
      cancelados: 1,
    });
    expect(dia(resultado, "2026-12-10").turnos).toBe(4);
    expect(resultado.total.estados).toEqual({ confirmados: 2, jugados: 1, pendientes: 1, cancelados: 1 });
    expect(resultado.total.turnos).toBe(4);
  });

  it("una cancelada solo suma en cancelados y en nada más", () => {
    const resultado = agruparOcupacion(
      [conEstado("2026-12-10T18:00:00", BookingStatus.CANCELLED)],
      [cancha()],
      "2026-12-10",
      "2026-12-10",
    );

    expect(dia(resultado, "2026-12-10")).toMatchObject({
      turnos: 0,
      minutosReservados: 0,
      estados: { confirmados: 0, jugados: 0, pendientes: 0, cancelados: 1 },
    });
    expect(resultado.porHora.every((elemento) => elemento.turnos === 0)).toBe(true);
    expect(resultado.porDiaSemana.every((elemento) => elemento.turnos === 0)).toBe(true);
    expect(resultado.porCancha).toEqual([
      expect.objectContaining({ idCancha: CANCHA_A, turnos: 0, minutosReservados: 0 }),
    ]);
  });

  it("toma el día de la fecha de startTime sin convertir zonas", () => {
    const resultado = agruparOcupacion(
      [turno("2026-12-31T23:00:00")],
      [cancha()],
      "2026-12-01",
      "2026-12-31",
    );

    expect(dia(resultado, "2026-12-31").turnos).toBe(1);
    expect(resultado.porHora.find((elemento) => elemento.hora === 23)?.turnos).toBe(1);
  });

  it("agrupa por día de la semana con getUTCDay (domingo 0)", () => {
    const resultado = agruparOcupacion(
      [turno("2026-12-13T10:00:00"), turno("2026-12-14T10:00:00")],
      [cancha()],
      "2026-12-01",
      "2026-12-31",
    );

    expect(resultado.porDiaSemana.find((elemento) => elemento.dia === 0)?.turnos).toBe(1);
    expect(resultado.porDiaSemana.find((elemento) => elemento.dia === 1)?.turnos).toBe(1);
  });

  it("un turno de 90 minutos suma 90, un turno y cuenta en la hora de inicio", () => {
    const resultado = agruparOcupacion(
      [turno("2026-12-10T18:00:00", 90)],
      [cancha()],
      "2026-12-10",
      "2026-12-10",
    );

    expect(dia(resultado, "2026-12-10")).toMatchObject({ turnos: 1, minutosReservados: 90 });
    expect(resultado.porHora.find((elemento) => elemento.hora === 18)?.turnos).toBe(1);
    expect(resultado.porHora.find((elemento) => elemento.hora === 19)?.turnos).toBe(0);
  });

  it("porDia es denso y ascendente: 31 días, febrero bisiesto de 29 y un solo día", () => {
    const diciembre = agruparOcupacion([], [cancha()], "2026-12-01", "2026-12-31");
    const bisiesto = agruparOcupacion([], [cancha()], "2028-02-01", "2028-02-29");
    const unico = agruparOcupacion([], [cancha()], "2026-12-10", "2026-12-10");

    expect(diciembre.porDia).toHaveLength(31);
    expect(diciembre.porDia[0]?.fecha).toBe("2026-12-01");
    expect(diciembre.porDia[30]?.fecha).toBe("2026-12-31");
    expect(bisiesto.porDia).toHaveLength(29);
    expect(unico.porDia).toHaveLength(1);
    expect(diciembre.porDia.every((elemento) => elemento.turnos === 0)).toBe(true);
  });

  it("porHora tiene 24 elementos y porDiaSemana 7, todos con ceros", () => {
    const resultado = agruparOcupacion([], [cancha()], "2026-12-01", "2026-12-07");

    expect(resultado.porHora.map((elemento) => elemento.hora)).toEqual(
      Array.from({ length: 24 }, (_, hora) => hora),
    );
    expect(resultado.porDiaSemana.map((elemento) => elemento.dia)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(resultado.porHora.every((elemento) => elemento.turnos === 0)).toBe(true);
    expect(resultado.porDiaSemana.every((elemento) => elemento.turnos === 0)).toBe(true);
  });

  it("descarta los turnos fuera de desde y hasta, incluidos los extremos exactos", () => {
    const resultado = agruparOcupacion(
      [
        turno("2026-11-30T23:00:00"),
        turno("2026-12-01T00:00:00"),
        turno("2026-12-31T23:59:00", 1),
        turno("2027-01-01T00:00:00"),
      ],
      [cancha()],
      "2026-12-01",
      "2026-12-31",
    );

    expect(resultado.total.turnos).toBe(2);
    expect(dia(resultado, "2026-12-01").turnos).toBe(1);
    expect(dia(resultado, "2026-12-31").turnos).toBe(1);
  });

  it("el total es la suma de porDia y las sumas por cancha, hora y día de la semana coinciden", () => {
    const resultado = agruparOcupacion(
      [
        turno("2026-12-10T10:00:00"),
        turno("2026-12-10T18:00:00", 90),
        turno("2026-12-11T09:00:00", 60, { courtId: CANCHA_B }),
        conEstado("2026-12-12T09:00:00", BookingStatus.CANCELLED),
      ],
      [cancha(), cancha({ id: CANCHA_B, name: "Cancha B" })],
      "2026-12-01",
      "2026-12-31",
    );

    expect(resultado.total.turnos).toBe(suma(resultado.porDia.map((elemento) => elemento.turnos)));
    expect(resultado.total.minutosReservados).toBe(
      suma(resultado.porDia.map((elemento) => elemento.minutosReservados)),
    );
    expect(resultado.total.turnos).toBe(3);
    expect(suma(resultado.porCancha.map((elemento) => elemento.turnos))).toBe(3);
    expect(suma(resultado.porHora.map((elemento) => elemento.turnos))).toBe(3);
    expect(suma(resultado.porDiaSemana.map((elemento) => elemento.turnos))).toBe(3);
    expect(resultado.total.estados.cancelados).toBe(1);
  });

  it("porCancha: todas las activas (aunque tengan 0) y las inactivas solo con turnos, por nombre", () => {
    const resultado = agruparOcupacion(
      [turno("2026-12-10T10:00:00", 60, { courtId: "inactiva-con" })],
      [
        cancha({ id: "z", name: "Zeta" }),
        cancha({ id: "inactiva-sin", name: "Aaa sin turnos", isActive: false }),
        cancha({ id: "inactiva-con", name: "Beta", isActive: false }),
        cancha({ id: "a", name: "Alfa" }),
      ],
      "2026-12-10",
      "2026-12-10",
    );

    expect(resultado.porCancha.map((elemento) => elemento.nombre)).toEqual(["Alfa", "Beta", "Zeta"]);
    expect(resultado.porCancha.find((elemento) => elemento.idCancha === "inactiva-con")).toMatchObject({
      activa: false,
      turnos: 1,
      minutosReservados: 60,
    });
  });

  it("el período se copia tal cual", () => {
    expect(agruparOcupacion([], [], "2026-12-01", "2026-12-31").periodo).toEqual({
      desde: "2026-12-01",
      hasta: "2026-12-31",
    });
  });
});

describe("capacidad ofrecida (ADM-038)", () => {
  it("sin horario propio ofrece 900 minutos por día y 6300 en una semana", () => {
    const resultado = agruparOcupacion([], [cancha()], "2026-12-07", "2026-12-13");

    expect(minutosOfrecidosDelDia(cancha(), "2026-12-07")).toBe(900);
    expect(resultado.porCancha[0]?.minutosOfrecidos).toBe(6300);
    expect(resultado.total.minutosOfrecidos).toBe(6300);
    expect(dia(resultado, "2026-12-09").minutosOfrecidos).toBe(900);
  });

  it("un horario de 10:00 a 14:00 los sábados y sin horario el resto da 240 y 900 (5640 en la semana)", () => {
    const conSabado = cancha({ schedules: [horario(6, "10:00", "14:00")] });
    // 2026-12-12 es sábado.
    const resultado = agruparOcupacion([], [conSabado], "2026-12-07", "2026-12-13");

    expect(minutosOfrecidosDelDia(conSabado, "2026-12-12")).toBe(240);
    expect(minutosOfrecidosDelDia(conSabado, "2026-12-11")).toBe(900);
    expect(resultado.porCancha[0]?.minutosOfrecidos).toBe(5640);
  });

  it("un horario que cierra después de la medianoche (22:00 a 02:00) ofrece 120 el sábado y suma 120 de madrugada el domingo", () => {
    const nocturna = cancha({ schedules: [horario(6, "22:00", "02:00")] });

    // 2026-12-12 es sábado y 2026-12-13 domingo (sin fila propia: 08:00 a 23:00 más la madrugada).
    expect(minutosOfrecidosDelDia(nocturna, "2026-12-12")).toBe(120);
    expect(minutosOfrecidosDelDia(nocturna, "2026-12-13")).toBe(900 + 120);
  });

  it("la apertura con minutos (08:30 a 22:30) ofrece 840 minutos por día", () => {
    const conMinutos = cancha({ schedules: [horario(6, "08:30", "22:30", 90)] });

    expect(minutosOfrecidosDelDia(conMinutos, "2026-12-12")).toBe(840);
  });

  it("viernes 18:00 a 01:00 y sábado 18:00 a 23:00: viernes 360, sábado 360 y 5220 en la semana", () => {
    const filas = [horario(5, "18:00", "01:00"), horario(6, "18:00", "23:00")];
    const conCruce = cancha({ schedules: filas });
    const resultado = agruparOcupacion([], [conCruce], "2026-12-07", "2026-12-13");

    expect(minutosOfrecidosDelDia(conCruce, "2026-12-11")).toBe(360);
    expect(minutosOfrecidosDelDia(conCruce, "2026-12-12")).toBe(360);
    expect(resultado.porCancha[0]?.minutosOfrecidos).toBe(5220);
  });

  it("cierre 00:00 (08:00 a 00:00) ofrece 960 y el día siguiente no recibe madrugada", () => {
    const hastaMedianoche = cancha({ schedules: [horario(0, "08:00", "00:00")] });

    // 2026-12-13 es domingo y 2026-12-14 lunes.
    expect(minutosOfrecidosDelDia(hastaMedianoche, "2026-12-13")).toBe(960);
    expect(minutosOfrecidosDelDia(hastaMedianoche, "2026-12-14")).toBe(900);
  });

  it("un día cerrado con madrugada del día anterior ofrece solo esos 60 minutos", () => {
    const conMadrugada = cancha({ schedules: [horario(5, "18:00", "01:00"), horario(6, "10:00", "10:00")] });

    expect(minutosOfrecidosDelDia(conMadrugada, "2026-12-12")).toBe(60);
  });

  it("un horario que cierra a la hora que abre (10:00 a 10:00) ofrece 0", () => {
    const igual = cancha({ schedules: [horario(6, "10:00", "10:00")] });

    expect(minutosOfrecidosDelDia(igual, "2026-12-12")).toBe(0);
  });

  it("una cancha inactiva devuelve null y no suma al total", () => {
    const inactiva = cancha({ isActive: false });
    const resultado = agruparOcupacion(
      [turno("2026-12-10T10:00:00")],
      [inactiva],
      "2026-12-10",
      "2026-12-10",
    );

    expect(minutosOfrecidosDelDia(inactiva, "2026-12-10")).toBeNull();
    expect(resultado.porCancha[0]?.minutosOfrecidos).toBeNull();
    expect(resultado.total.minutosOfrecidos).toBe(0);
  });

  it("una cancha creada a las 10:00 del 11 de diciembre ofrece del 11 al 14 y 0 del 1 al 10", () => {
    const nueva = cancha({ createdAt: new Date("2026-12-11T13:00:00.000Z") });
    const resultado = agruparOcupacion([], [nueva], "2026-12-01", "2026-12-14");

    expect(resultado.porCancha[0]?.minutosOfrecidos).toBe(4 * 900);
    expect(dia(resultado, "2026-12-10").minutosOfrecidos).toBe(0);
    expect(dia(resultado, "2026-12-11").minutosOfrecidos).toBe(900);
  });

  it("el día de creación sale de la fecha del negocio: un createdAt de noche que cruza de día en UTC", () => {
    // 2026-12-11T01:30Z son las 22:30 del 10 de diciembre en Buenos Aires.
    const deNoche = cancha({ createdAt: new Date("2026-12-11T01:30:00.000Z") });

    expect(minutosOfrecidosDelDia(deNoche, "2026-12-09")).toBe(0);
    expect(minutosOfrecidosDelDia(deNoche, "2026-12-10")).toBe(900);
  });

  it("la capacidad del negocio de un día con dos canchas activas y una inactiva es 1800", () => {
    const resultado = agruparOcupacion(
      [],
      [
        cancha({ id: "a", name: "A" }),
        cancha({ id: "b", name: "B" }),
        cancha({ id: "c", name: "C", isActive: false }),
      ],
      "2026-12-10",
      "2026-12-10",
    );

    expect(dia(resultado, "2026-12-10").minutosOfrecidos).toBe(1800);
    expect(resultado.total.minutosOfrecidos).toBe(1800);
  });
});

describe("minutos en horario (ADM-038)", () => {
  const con = (abre: string, cierra: string, datos: Partial<CanchaParaOcupacion> = {}) =>
    cancha({ schedules: [horario(6, abre, cierra)], ...datos });
  // 2026-12-12 es sábado.
  const SABADO = "2026-12-12";

  it("un turno de las 23:00 con horario de 10:00 a 22:00 cuenta como turno pero no en horario", () => {
    const resultado = agruparOcupacion(
      [turno(`${SABADO}T23:00:00`)],
      [con("10:00", "22:00")],
      SABADO,
      SABADO,
    );

    expect(dia(resultado, SABADO)).toMatchObject({
      turnos: 1,
      minutosReservados: 60,
      minutosEnHorario: 0,
    });
    expect(resultado.porHora.find((elemento) => elemento.hora === 23)?.turnos).toBe(1);
  });

  it("un turno de 21:00 a 22:30 con horario hasta las 22:00 suma 90 reservados y 60 en horario", () => {
    const resultado = agruparOcupacion(
      [turno(`${SABADO}T21:00:00`, 90)],
      [con("10:00", "22:00")],
      SABADO,
      SABADO,
    );

    expect(dia(resultado, SABADO)).toMatchObject({ minutosReservados: 90, minutosEnHorario: 60 });
    expect(resultado.porCancha[0]).toMatchObject({ minutosReservados: 90, minutosEnHorario: 60 });
    expect(resultado.total.minutosEnHorario).toBe(60);
  });

  it("un turno que empieza antes de la apertura solo cuenta la parte dentro del horario", () => {
    const resultado = agruparOcupacion(
      [turno(`${SABADO}T09:30:00`, 60)],
      [con("10:00", "22:00")],
      SABADO,
      SABADO,
    );

    expect(dia(resultado, SABADO)).toMatchObject({ minutosReservados: 60, minutosEnHorario: 30 });
  });

  it("una cancha de 08:00 a 10:00 con turnos a las 08:00 y 09:00 da 120 de 120 (100 % exacto)", () => {
    const resultado = agruparOcupacion(
      [turno(`${SABADO}T08:00:00`), turno(`${SABADO}T09:00:00`)],
      [con("08:00", "10:00")],
      SABADO,
      SABADO,
    );

    expect(dia(resultado, SABADO).minutosEnHorario).toBe(120);
    expect(dia(resultado, SABADO).minutosOfrecidos).toBe(120);
  });

  it("un horario de 10:00 a 10:00 con un turno a las 10:00 cuenta el turno pero no está en horario", () => {
    const resultado = agruparOcupacion(
      [turno(`${SABADO}T10:00:00`)],
      [con("10:00", "10:00")],
      SABADO,
      SABADO,
    );

    expect(dia(resultado, SABADO)).toMatchObject({
      turnos: 1,
      minutosReservados: 60,
      minutosEnHorario: 0,
      minutosOfrecidos: 0,
    });
  });

  it("los turnos de una cancha inactiva suman en turnos y minutosReservados, no en horario ni capacidad", () => {
    const resultado = agruparOcupacion(
      [turno(`${SABADO}T10:00:00`)],
      [con("08:00", "22:00", { isActive: false })],
      SABADO,
      SABADO,
    );

    expect(dia(resultado, SABADO)).toMatchObject({
      turnos: 1,
      minutosReservados: 60,
      minutosEnHorario: 0,
      minutosOfrecidos: 0,
    });
    expect(resultado.porCancha[0]).toMatchObject({ minutosEnHorario: 0, minutosOfrecidos: null });
  });

  it("un turno de un día anterior a la creación de la cancha no suma en horario", () => {
    const resultado = agruparOcupacion(
      [turno("2026-12-10T10:00:00")],
      [cancha({ createdAt: new Date("2026-12-11T13:00:00.000Z") })],
      "2026-12-10",
      "2026-12-11",
    );

    expect(dia(resultado, "2026-12-10")).toMatchObject({ turnos: 1, minutosEnHorario: 0 });
  });

  it("los turnos de dos canchas suman cada uno en el horario de su propia cancha", () => {
    const resultado = agruparOcupacion(
      [
        turno(`${SABADO}T10:00:00`, 60, { courtId: CANCHA_A }),
        turno(`${SABADO}T10:00:00`, 60, { courtId: CANCHA_B }),
      ],
      [con("10:00", "11:00"), con("12:00", "14:00", { id: CANCHA_B, name: "Cancha B" })],
      SABADO,
      SABADO,
    );

    expect(resultado.porCancha.map((elemento) => elemento.minutosEnHorario)).toEqual([60, 0]);
    expect(resultado.total.minutosEnHorario).toBe(60);
  });

  it("minutosEnHorario nunca supera a minutosOfrecidos en ningún día, cancha ni total", () => {
    const resultado = agruparOcupacion(
      [
        turno(`${SABADO}T08:00:00`, 180),
        turno(`${SABADO}T23:00:00`, 120),
        turno("2026-12-13T09:00:00", 60),
      ],
      [con("08:00", "10:00")],
      "2026-12-11",
      "2026-12-13",
    );

    for (const elemento of resultado.porDia) {
      expect(elemento.minutosEnHorario).toBeLessThanOrEqual(elemento.minutosOfrecidos);
    }

    for (const elemento of resultado.porCancha) {
      expect(elemento.minutosEnHorario).toBeLessThanOrEqual(elemento.minutosOfrecidos ?? 0);
    }

    expect(resultado.total.minutosEnHorario).toBeLessThanOrEqual(resultado.total.minutosOfrecidos);
  });
});

describe("minutos en horario con el cruce de la medianoche (ADM-038, D8)", () => {
  // Viernes 19:00 a 01:00 con turnos de 120 y el sábado cerrado: el sábado solo ofrece la madrugada (60).
  const VIERNES = "2026-12-11";
  const SABADO = "2026-12-12";
  const conCruce = (datos: Partial<CanchaParaOcupacion> = {}) =>
    cancha({ schedules: [horario(5, "19:00", "01:00", 120), horario(6, "10:00", "10:00")], ...datos });

  it("un turno de madrugada del sábado cuenta en el sábado y no en el viernes, con ocupación del 100 %", () => {
    const resultado = agruparOcupacion(
      [turno(`${SABADO}T00:00:00`)],
      [conCruce()],
      VIERNES,
      SABADO,
    );

    expect(dia(resultado, SABADO)).toMatchObject({
      turnos: 1,
      minutosReservados: 60,
      minutosEnHorario: 60,
      minutosOfrecidos: 60,
    });
    expect(dia(resultado, VIERNES)).toMatchObject({ turnos: 0, minutosReservados: 0, minutosEnHorario: 0 });
  });

  it("un turno de 23:00 a 01:00 suma 120 en turnos del viernes y reparte 60 y 60 en horario", () => {
    const resultado = agruparOcupacion(
      [turno(`${VIERNES}T23:00:00`, 120)],
      [conCruce()],
      VIERNES,
      SABADO,
    );

    expect(dia(resultado, VIERNES)).toMatchObject({ turnos: 1, minutosReservados: 120, minutosEnHorario: 60 });
    expect(dia(resultado, SABADO)).toMatchObject({ turnos: 0, minutosReservados: 0, minutosEnHorario: 60 });
    expect(resultado.porCancha[0]).toMatchObject({ turnos: 1, minutosReservados: 120, minutosEnHorario: 120 });

    for (const elemento of resultado.porDia) {
      expect(elemento.minutosEnHorario).toBeLessThanOrEqual(elemento.minutosOfrecidos);
    }
  });

  it("un turno del día anterior al período que cruza a su primer día suma solo en minutos en horario", () => {
    const resultado = agruparOcupacion(
      [turno(`${VIERNES}T23:00:00`, 120)],
      [conCruce()],
      SABADO,
      SABADO,
    );

    expect(dia(resultado, SABADO)).toMatchObject({
      turnos: 0,
      minutosReservados: 0,
      minutosEnHorario: 60,
      estados: { confirmados: 0, jugados: 0, pendientes: 0, cancelados: 0 },
    });
    expect(resultado.total).toMatchObject({ turnos: 0, minutosReservados: 0, minutosEnHorario: 60 });
    expect(resultado.porHora.every((elemento) => elemento.turnos === 0)).toBe(true);
    expect(resultado.porDiaSemana.every((elemento) => elemento.turnos === 0)).toBe(true);
    expect(resultado.porCancha[0]).toMatchObject({ turnos: 0, minutosReservados: 0, minutosEnHorario: 60 });
  });

  it("un turno del último día que cruza la medianoche descarta la parte de afuera del período", () => {
    const resultado = agruparOcupacion(
      [turno(`${VIERNES}T23:00:00`, 120)],
      [conCruce()],
      VIERNES,
      VIERNES,
    );

    expect(resultado.total).toMatchObject({ turnos: 1, minutosReservados: 120, minutosEnHorario: 60 });
  });

  it("un turno cancelado del día anterior al período no aporta nada", () => {
    const resultado = agruparOcupacion(
      [turno(`${VIERNES}T23:00:00`, 120, { status: BookingStatus.CANCELLED })],
      [conCruce()],
      SABADO,
      SABADO,
    );

    expect(dia(resultado, SABADO)).toMatchObject({
      minutosEnHorario: 0,
      estados: { confirmados: 0, jugados: 0, pendientes: 0, cancelados: 0 },
    });
  });

  it("el cruce a un día anterior a la creación de la cancha no suma en horario", () => {
    const resultado = agruparOcupacion(
      [turno(`${VIERNES}T23:00:00`, 120)],
      [conCruce({ createdAt: new Date("2026-12-12T15:00:00.000Z") })],
      VIERNES,
      SABADO,
    );

    // El viernes la cancha todavía no existía: 0 en el viernes y 60 en el sábado (día de creación).
    expect(dia(resultado, VIERNES).minutosEnHorario).toBe(0);
    expect(dia(resultado, SABADO).minutosEnHorario).toBe(60);
  });
});

describe("agruparOcupacion: los bloqueos de turnos no cuentan (ADM-037, RES-045)", () => {
  const bloqueo = (inicio: string, minutos = 60, datos: Partial<TurnoParaOcupacion> = {}) =>
    turno(inicio, minutos, { status: BookingStatus.BLOCKED, ...datos });

  it("un BLOCKED no suma en turnos, minutos, estados, horas, días de la semana ni canchas", () => {
    const sinBloqueo = agruparOcupacion(
      [turno("2026-12-10T10:00:00"), turno("2026-12-10T11:00:00")],
      [cancha({ schedules: [horario(4, "08:00", "23:00")] })],
      "2026-12-10",
      "2026-12-10",
    );
    const conBloqueos = agruparOcupacion(
      [
        turno("2026-12-10T10:00:00"),
        bloqueo("2026-12-10T12:00:00"),
        turno("2026-12-10T11:00:00"),
        bloqueo("2026-12-10T13:00:00"),
        bloqueo("2026-12-10T14:00:00"),
      ],
      [cancha({ schedules: [horario(4, "08:00", "23:00")] })],
      "2026-12-10",
      "2026-12-10",
    );

    expect(conBloqueos).toEqual(sinBloqueo);
    expect(dia(conBloqueos, "2026-12-10").estados).toEqual({
      confirmados: 2,
      jugados: 0,
      pendientes: 0,
      cancelados: 0,
    });
    expect(dia(conBloqueos, "2026-12-10")).toMatchObject({ turnos: 2, minutosReservados: 120 });
  });

  it("la madrugada y la parte que cruza la medianoche de un bloqueo tampoco cuentan en horario", () => {
    const viernes = "2026-12-11";
    const sabado = "2026-12-12";
    const conCruce = cancha({ schedules: [horario(5, "18:00", "03:00")] });
    const resultado = agruparOcupacion([bloqueo(`${viernes}T23:00:00`, 120)], [conCruce], viernes, sabado);

    expect(resultado.total).toMatchObject({ turnos: 0, minutosReservados: 0, minutosEnHorario: 0 });
    expect(dia(resultado, sabado).minutosEnHorario).toBe(0);
  });

  it("un bloqueo del día anterior al período no aporta su madrugada al primer día", () => {
    const viernes = "2026-12-11";
    const sabado = "2026-12-12";
    const conCruce = cancha({ schedules: [horario(5, "18:00", "03:00")] });
    const resultado = agruparOcupacion([bloqueo(`${viernes}T23:00:00`, 120)], [conCruce], sabado, sabado);

    expect(dia(resultado, sabado).minutosEnHorario).toBe(0);
  });

  it("una cancha inactiva con solo un bloqueo no figura en porCancha", () => {
    const resultado = agruparOcupacion(
      [bloqueo("2026-12-10T10:00:00")],
      [cancha({ isActive: false })],
      "2026-12-10",
      "2026-12-10",
    );

    expect(resultado.porCancha).toEqual([]);
  });

  it("minutosOfrecidos no cambia con bloqueos", () => {
    const canchas = [cancha({ schedules: [horario(4, "08:00", "23:00")] })];
    const sin = agruparOcupacion([], canchas, "2026-12-10", "2026-12-10");
    const con = agruparOcupacion([bloqueo("2026-12-10T10:00:00")], canchas, "2026-12-10", "2026-12-10");

    expect(con.total.minutosOfrecidos).toBe(sin.total.minutosOfrecidos);
    expect(con.porCancha[0]?.minutosOfrecidos).toBe(sin.porCancha[0]?.minutosOfrecidos);
  });
});
