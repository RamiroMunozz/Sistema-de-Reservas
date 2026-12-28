import { randomUUID } from "node:crypto";
import type { BookingStatus } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearDuenoDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// GET /api/v1/admin/ocupacion (ADM-036 a ADM-038), contra la base. Solo corre contra la base descartable;
// usa negocios propios y fechas de 2031 y 2032, nunca `principal`. Cada prueba parte sin reservas.

const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";
const MS_POR_HORA = 60 * 60 * 1000;
const MINUTOS_POR_DIA_SIN_HORARIO = 900;

interface EstadosDeTurnos {
  confirmados: number;
  jugados: number;
  pendientes: number;
  cancelados: number;
}

interface TotalDeOcupacion {
  turnos: number;
  minutosReservados: number;
  minutosEnHorario: number;
  minutosOfrecidos: number;
  estados: EstadosDeTurnos;
}

interface CanchaDeOcupacion {
  idCancha: string;
  nombre: string;
  activa: boolean;
  turnos: number;
  minutosReservados: number;
  minutosEnHorario: number;
  minutosOfrecidos: number | null;
}

interface RespuestaOcupacion {
  periodo: { desde: string; hasta: string };
  total: TotalDeOcupacion;
  porDia: (TotalDeOcupacion & { fecha: string })[];
  porCancha: CanchaDeOcupacion[];
  porHora: { hora: number; turnos: number }[];
  porDiaSemana: { dia: number; turnos: number }[];
}

interface TurnoACrear {
  idCancha: string;
  idNegocio: string;
  /** `startTime`: hora de reloj del negocio con rótulo UTC. */
  inicio: string;
  /** Sin indicar, el turno dura una hora. */
  fin?: string;
  status?: BookingStatus;
  /** Instante real de creación de la reserva. */
  createdAt?: string;
  expiresAt?: string;
}

interface CanchaACrear {
  nombre?: string;
  activa?: boolean;
}

const horaDelDia = (hora: number) => new Date(Date.UTC(1970, 0, 1, hora, 0, 0));

describe.skipIf(!URL_BASE_DE_PRUEBA)("GET /admin/ocupacion (ADM-036 a ADM-038)", () => {
  let negocioA: NegocioDePrueba;
  let negocioB: NegocioDePrueba;
  let complejoA: string;
  let complejoB: string;
  let canchaA: string;
  let canchaB: string;

  let idDuenoA: string;
  let idDuenoB: string;

  const tokenDueno = (idNegocio: string) => ({
    Authorization: `Bearer ${firmarToken(
      SECRETO_DE_PRUEBA,
      payloadDePrueba("DUENO", idNegocio === negocioB.id ? idDuenoB : idDuenoA, idNegocio),
    )}`,
  });

  const crearComplejo = async (idNegocio: string): Promise<string> => {
    const complejo = await prisma.complex.create({
      data: { name: "Complejo de prueba", address: "Calle 1", negocioId: idNegocio },
    });
    return complejo.id;
  };

  const crearCancha = async (idComplejo: string, datos: CanchaACrear = {}): Promise<string> => {
    const cancha = await prisma.court.create({
      data: {
        complexId: idComplejo,
        name: datos.nombre ?? "Cancha de prueba",
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
        isActive: datos.activa ?? true,
      },
    });
    return cancha.id;
  };

  const crearTurno = async (datos: TurnoACrear): Promise<string> => {
    const inicio = new Date(datos.inicio);
    const reserva = await prisma.booking.create({
      data: {
        courtId: datos.idCancha,
        negocioId: datos.idNegocio,
        guestFirstName: "Ana",
        guestLastName: "Pérez",
        guestPhone: "5491100000000",
        startTime: inicio,
        endTime: datos.fin ? new Date(datos.fin) : new Date(inicio.getTime() + MS_POR_HORA),
        totalPrice: 1000,
        status: datos.status ?? "CONFIRMED",
        createdAt: datos.createdAt ? new Date(datos.createdAt) : undefined,
        expiresAt: datos.expiresAt ? new Date(datos.expiresAt) : undefined,
      },
    });
    return reserva.id;
  };

  const turnoDeA = (inicio: string, extra: Partial<TurnoACrear> = {}) =>
    crearTurno({ idCancha: canchaA, idNegocio: negocioA.id, inicio, ...extra });

  const pedir = (desde: string, hasta: string, idNegocio = negocioA.id, extra = "") =>
    request(app)
      .get(`/api/v1/admin/ocupacion?startDate=${desde}&endDate=${hasta}${extra}`)
      .set(tokenDueno(idNegocio));

  const consultar = async (
    desde: string,
    hasta: string,
    idNegocio = negocioA.id,
  ): Promise<RespuestaOcupacion> => {
    const respuesta = await pedir(desde, hasta, idNegocio);
    expect(respuesta.status).toBe(200);
    return respuesta.body as RespuestaOcupacion;
  };

  const delDia = (respuesta: RespuestaOcupacion, fecha: string) => {
    const dia = respuesta.porDia.find((elemento) => elemento.fecha === fecha);
    expect(dia, `falta el día ${fecha}`).toBeDefined();
    return dia as RespuestaOcupacion["porDia"][number];
  };

  const deCancha = (respuesta: RespuestaOcupacion, idCancha: string) => {
    const cancha = respuesta.porCancha.find((elemento) => elemento.idCancha === idCancha);
    expect(cancha, `falta la cancha ${idCancha}`).toBeDefined();
    return cancha as CanchaDeOcupacion;
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);

    negocioA = await crearNegocioDePrueba();
    negocioB = await crearNegocioDePrueba();
    idDuenoA = await crearDuenoDePrueba(negocioA.id);
    idDuenoB = await crearDuenoDePrueba(negocioB.id);
    complejoA = await crearComplejo(negocioA.id);
    complejoB = await crearComplejo(negocioB.id);
    canchaA = await crearCancha(complejoA, { nombre: "Cancha A" });
    canchaB = await crearCancha(complejoB, { nombre: "Cancha B" });
  });

  beforeEach(async () => {
    const negocios = { in: [negocioA.id, negocioB.id] };
    await prisma.booking.deleteMany({ where: { negocioId: negocios } });
    // Las canchas extra de cada prueba se borran; las dos canchas base se conservan.
    await prisma.court.deleteMany({
      where: { complex: { negocioId: negocios }, id: { notIn: [canchaA, canchaB] } },
    });
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (negocioA) await borrarNegocioDePrueba(negocioA.id);
    if (negocioB) await borrarNegocioDePrueba(negocioB.id);
  });

  describe("control de acceso (ADM-036)", () => {
    it("sin token responde 401", async () => {
      const respuesta = await request(app).get(
        "/api/v1/admin/ocupacion?startDate=2031-12-01&endDate=2031-12-31",
      );

      expect(respuesta.status).toBe(401);
    });

    it.each([
      { rol: "JUGADOR", payload: payloadDePrueba("JUGADOR", randomUUID()) },
      { rol: "SUPER_ADMIN", payload: { userId: randomUUID(), role: "SUPER_ADMIN" as const } },
    ])("$rol recibe 403", async ({ payload }) => {
      const respuesta = await request(app)
        .get("/api/v1/admin/ocupacion?startDate=2031-12-01&endDate=2031-12-31")
        .set({ Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payload)}` });

      expect(respuesta.status).toBe(403);
      expect(respuesta.body.detail).toBe(MENSAJE_PROHIBIDO);
    });
  });

  describe("validación del pedido (ADM-036)", () => {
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
        .get("/api/v1/admin/ocupacion?startDate=2031-12-01")
        .set(tokenDueno(negocioA.id));

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: "endDate" })]);
    });

    it("31 días, ambos extremos incluidos, responde 200", async () => {
      const respuesta = await pedir("2031-12-01", "2031-12-31");

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.porDia).toHaveLength(31);
    });

    it("un mes bisiesto devuelve 29 elementos y termina el 29 de febrero", async () => {
      const respuesta = await consultar("2032-02-01", "2032-02-29");

      expect(respuesta.porDia).toHaveLength(29);
      expect(respuesta.porDia[28]?.fecha).toBe("2032-02-29");
    });

    it("un solo día devuelve un único elemento", async () => {
      const respuesta = await consultar("2031-12-05", "2031-12-05");

      expect(respuesta.porDia).toHaveLength(1);
      expect(respuesta.porDia[0]?.fecha).toBe("2031-12-05");
    });
  });

  describe("forma de la respuesta y turnos (ADM-036, ADM-037)", () => {
    it("devuelve los seis bloques y los estados de un día con un turno de cada estado", async () => {
      await turnoDeA("2031-12-05T18:00:00.000Z");
      await turnoDeA("2031-12-05T19:00:00.000Z", { status: "COMPLETED" });
      await turnoDeA("2031-12-05T20:00:00.000Z", {
        status: "PENDING",
        expiresAt: "2099-01-01T00:00:00.000Z",
      });
      await turnoDeA("2031-12-05T21:00:00.000Z", { status: "CANCELLED" });

      const respuesta = await consultar("2031-12-01", "2031-12-31");

      expect(respuesta.periodo).toEqual({ desde: "2031-12-01", hasta: "2031-12-31" });
      expect(respuesta.porDia).toHaveLength(31);
      expect(respuesta.porHora).toHaveLength(24);
      expect(respuesta.porDiaSemana).toHaveLength(7);
      expect(delDia(respuesta, "2031-12-05")).toMatchObject({
        turnos: 3,
        minutosReservados: 180,
        minutosEnHorario: 180,
        minutosOfrecidos: MINUTOS_POR_DIA_SIN_HORARIO,
        estados: { confirmados: 1, jugados: 1, pendientes: 1, cancelados: 1 },
      });
      expect(respuesta.porHora[18]).toEqual({ hora: 18, turnos: 1 });
      expect(respuesta.porHora[21]).toEqual({ hora: 21, turnos: 0 });
      expect(respuesta.porDiaSemana[5]).toEqual({ dia: 5, turnos: 3 });
    });

    it("el total es la suma de los días y los turnos de cada agrupado suman el total", async () => {
      await turnoDeA("2031-12-05T18:00:00.000Z");
      await turnoDeA("2031-12-06T10:00:00.000Z", { status: "COMPLETED" });
      await crearTurno({
        idCancha: await crearCancha(complejoA, { nombre: "Cancha extra" }),
        idNegocio: negocioA.id,
        inicio: "2031-12-06T10:00:00.000Z",
      });

      const respuesta = await consultar("2031-12-01", "2031-12-31");
      const suma = (campo: "turnos" | "minutosReservados" | "minutosEnHorario" | "minutosOfrecidos") =>
        respuesta.porDia.reduce((acumulado, dia) => acumulado + dia[campo], 0);

      expect(respuesta.total.turnos).toBe(3);
      expect(respuesta.total.turnos).toBe(suma("turnos"));
      expect(respuesta.total.minutosReservados).toBe(suma("minutosReservados"));
      expect(respuesta.total.minutosEnHorario).toBe(suma("minutosEnHorario"));
      expect(respuesta.total.minutosOfrecidos).toBe(suma("minutosOfrecidos"));
      expect(respuesta.total.minutosOfrecidos).toBe(2 * 31 * MINUTOS_POR_DIA_SIN_HORARIO);
      expect(respuesta.porCancha.reduce((acumulado, cancha) => acumulado + cancha.turnos, 0)).toBe(3);
      expect(respuesta.porHora.reduce((acumulado, hora) => acumulado + hora.turnos, 0)).toBe(3);
      expect(respuesta.porDiaSemana.reduce((acumulado, dia) => acumulado + dia.turnos, 0)).toBe(3);
    });

    it("un período sin turnos incluye la cancha activa con 0 y toda la capacidad", async () => {
      const respuesta = await consultar("2031-12-01", "2031-12-07");

      expect(respuesta.total.turnos).toBe(0);
      expect(respuesta.total.minutosOfrecidos).toBe(7 * MINUTOS_POR_DIA_SIN_HORARIO);
      expect(respuesta.porDia).toHaveLength(7);
      expect(respuesta.porDia.every((dia) => dia.turnos === 0 && dia.minutosReservados === 0)).toBe(true);
      expect(respuesta.porCancha).toEqual([
        {
          idCancha: canchaA,
          nombre: "Cancha A",
          activa: true,
          turnos: 0,
          minutosReservados: 0,
          minutosEnHorario: 0,
          minutosOfrecidos: 7 * MINUTOS_POR_DIA_SIN_HORARIO,
        },
      ]);
    });

    it("una EXPIRED y una PENDING vencida sin barrer no suman y el resultado es el mismo tras barrerla", async () => {
      await turnoDeA("2031-12-05T18:00:00.000Z", { status: "EXPIRED" });
      const sinBarrer = await turnoDeA("2031-12-05T19:00:00.000Z", {
        status: "PENDING",
        expiresAt: "2020-01-01T00:00:00.000Z",
      });

      const antes = await consultar("2031-12-01", "2031-12-31");
      await prisma.booking.update({ where: { id: sinBarrer }, data: { status: "EXPIRED" } });
      const despues = await consultar("2031-12-01", "2031-12-31");

      expect(antes.total).toEqual({
        turnos: 0,
        minutosReservados: 0,
        minutosEnHorario: 0,
        minutosOfrecidos: 31 * MINUTOS_POR_DIA_SIN_HORARIO,
        estados: { confirmados: 0, jugados: 0, pendientes: 0, cancelados: 0 },
      });
      expect(despues).toEqual(antes);
    });

    it("una PENDING vigente suma en pendientes y una CANCELLED solo en cancelados", async () => {
      await turnoDeA("2031-12-05T18:00:00.000Z", {
        status: "PENDING",
        expiresAt: "2099-01-01T00:00:00.000Z",
      });
      await turnoDeA("2031-12-05T19:00:00.000Z", { status: "CANCELLED" });

      const respuesta = await consultar("2031-12-05", "2031-12-05");

      expect(respuesta.total.estados).toEqual({
        confirmados: 0,
        jugados: 0,
        pendientes: 1,
        cancelados: 1,
      });
      expect(respuesta.total.turnos).toBe(1);
      expect(respuesta.porHora[19]).toEqual({ hora: 19, turnos: 0 });
      expect(deCancha(respuesta, canchaA).turnos).toBe(1);
    });

    it("el período incluye 23:59:59.999 del último día y deja fuera la medianoche siguiente", async () => {
      await turnoDeA("2031-12-31T23:59:59.999Z", { fin: "2032-01-01T00:00:00.000Z" });
      await turnoDeA("2032-01-01T00:00:00.000Z");
      await turnoDeA("2031-12-01T00:00:00.000Z");

      const diciembre = await consultar("2031-12-01", "2031-12-31");
      const enero = await consultar("2032-01-01", "2032-01-31");

      expect(diciembre.total.turnos).toBe(2);
      expect(delDia(diciembre, "2031-12-31").turnos).toBe(1);
      expect(delDia(diciembre, "2031-12-01").turnos).toBe(1);
      expect(diciembre.porHora[23]).toEqual({ hora: 23, turnos: 1 });
      expect(enero.total.turnos).toBe(1);
      expect(delDia(enero, "2032-01-01").turnos).toBe(1);
    });

    it("una reserva creada en noviembre para un turno de diciembre cuenta en diciembre", async () => {
      await turnoDeA("2031-12-15T18:00:00.000Z", { createdAt: "2031-11-28T15:00:00.000Z" });

      const diciembre = await consultar("2031-12-01", "2031-12-31");
      const noviembre = await consultar("2031-11-01", "2031-11-30");

      expect(diciembre.total.turnos).toBe(1);
      expect(delDia(diciembre, "2031-12-15").turnos).toBe(1);
      expect(noviembre.total.turnos).toBe(0);
    });
  });

  describe("capacidad ofrecida (ADM-038)", () => {
    it("una cancha inactiva con turno figura con activa falso y sin capacidad, y la inactiva sin turnos no figura", async () => {
      const conTurno = await crearCancha(complejoA, { nombre: "Inactiva con turno", activa: false });
      const sinTurno = await crearCancha(complejoA, { nombre: "Inactiva sin turno", activa: false });
      await crearTurno({ idCancha: conTurno, idNegocio: negocioA.id, inicio: "2031-12-05T18:00:00.000Z" });

      const respuesta = await consultar("2031-12-01", "2031-12-07");

      expect(deCancha(respuesta, conTurno)).toEqual({
        idCancha: conTurno,
        nombre: "Inactiva con turno",
        activa: false,
        turnos: 1,
        minutosReservados: 60,
        minutosEnHorario: 0,
        minutosOfrecidos: null,
      });
      expect(respuesta.porCancha.map((cancha) => cancha.idCancha)).not.toContain(sinTurno);
      expect(respuesta.total.turnos).toBe(1);
      expect(respuesta.total.minutosOfrecidos).toBe(7 * MINUTOS_POR_DIA_SIN_HORARIO);
    });

    it("una cancha con horario propio ofrece ese horario y la que no tiene ofrece 900 minutos por día", async () => {
      const conHorario = await crearCancha(complejoA, { nombre: "Con horario" });
      // El sábado 6 de diciembre de 2031 (día 6) solo abre de 10:00 a 14:00.
      await prisma.courtSchedule.create({
        data: { courtId: conHorario, dayOfWeek: 6, openTime: horaDelDia(10), closeTime: horaDelDia(14) },
      });

      const respuesta = await consultar("2031-12-01", "2031-12-07");

      expect(deCancha(respuesta, conHorario).minutosOfrecidos).toBe(240 + 6 * MINUTOS_POR_DIA_SIN_HORARIO);
      expect(deCancha(respuesta, canchaA).minutosOfrecidos).toBe(7 * MINUTOS_POR_DIA_SIN_HORARIO);
      expect(delDia(respuesta, "2031-12-06").minutosOfrecidos).toBe(240 + MINUTOS_POR_DIA_SIN_HORARIO);
      expect(delDia(respuesta, "2031-12-05").minutosOfrecidos).toBe(2 * MINUTOS_POR_DIA_SIN_HORARIO);
    });

    it("una cancha con horario de 08:30 a 22:30 ofrece 840 minutos por día", async () => {
      const conMinutos = await crearCancha(complejoA, { nombre: "Con minutos" });
      await prisma.courtSchedule.createMany({
        data: Array.from({ length: 7 }, (_, dayOfWeek) => ({
          courtId: conMinutos,
          dayOfWeek,
          openTime: new Date(Date.UTC(1970, 0, 1, 8, 30, 0)),
          closeTime: new Date(Date.UTC(1970, 0, 1, 22, 30, 0)),
          slotDurationMinutes: 90,
        })),
      });

      const respuesta = await consultar("2031-12-01", "2031-12-07");

      expect(deCancha(respuesta, conMinutos).minutosOfrecidos).toBe(7 * 840);
      expect(delDia(respuesta, "2031-12-03").minutosOfrecidos).toBe(840 + MINUTOS_POR_DIA_SIN_HORARIO);
    });

    it("una reserva del día anterior al período que cruza la medianoche aporta su madrugada en horario y nada más", async () => {
      const nocturna = await crearCancha(complejoA, { nombre: "Nocturna" });
      // El viernes 5 de diciembre de 2031 (día 5) abre de 19:00 a 01:00 y el sábado queda cerrado.
      await prisma.courtSchedule.createMany({
        data: [
          {
            courtId: nocturna,
            dayOfWeek: 5,
            openTime: horaDelDia(19),
            closeTime: horaDelDia(1),
            slotDurationMinutes: 120,
          },
          { courtId: nocturna, dayOfWeek: 6, openTime: horaDelDia(10), closeTime: horaDelDia(10) },
        ],
      });
      await crearTurno({
        idCancha: nocturna,
        idNegocio: negocioA.id,
        inicio: "2031-12-05T23:00:00.000Z",
        fin: "2031-12-06T01:00:00.000Z",
      });

      const respuesta = await consultar("2031-12-06", "2031-12-06");

      expect(delDia(respuesta, "2031-12-06")).toMatchObject({
        turnos: 0,
        minutosReservados: 0,
        minutosEnHorario: 60,
        minutosOfrecidos: 60 + MINUTOS_POR_DIA_SIN_HORARIO,
      });
      expect(deCancha(respuesta, nocturna)).toMatchObject({
        turnos: 0,
        minutosReservados: 0,
        minutosEnHorario: 60,
      });
      expect(respuesta.total.turnos).toBe(0);
    });
  });

  describe("aislamiento entre negocios (ADM-036)", () => {
    it("las canchas y los turnos de B no aparecen para A, aunque el pedido traiga su id", async () => {
      await crearTurno({ idCancha: canchaB, idNegocio: negocioB.id, inicio: "2031-12-05T18:00:00.000Z" });
      await crearTurno({
        idCancha: canchaB,
        idNegocio: negocioB.id,
        inicio: "2031-12-06T10:00:00.000Z",
        status: "CANCELLED",
      });
      await crearCancha(complejoB, { nombre: "Otra de B" });

      const respuesta = await pedir(
        "2031-12-01",
        "2031-12-31",
        negocioA.id,
        `&negocioId=${negocioB.id}&courtId=${canchaB}`,
      );
      const deB = await consultar("2031-12-01", "2031-12-31", negocioB.id);

      expect(respuesta.status).toBe(200);
      const cuerpo = respuesta.body as RespuestaOcupacion;
      expect(cuerpo.porCancha.map((cancha) => cancha.idCancha)).toEqual([canchaA]);
      expect(cuerpo.total.turnos).toBe(0);
      expect(cuerpo.total.estados).toEqual({ confirmados: 0, jugados: 0, pendientes: 0, cancelados: 0 });
      expect(cuerpo.porHora.every((hora) => hora.turnos === 0)).toBe(true);
      expect(cuerpo.porDiaSemana.every((dia) => dia.turnos === 0)).toBe(true);
      expect(cuerpo.total.minutosOfrecidos).toBe(31 * MINUTOS_POR_DIA_SIN_HORARIO);
      expect(deB.total.turnos).toBe(1);
      expect(deB.total.estados.cancelados).toBe(1);
      expect(deB.porCancha).toHaveLength(2);
    });

    it("los turnos de A no aparecen para B", async () => {
      await turnoDeA("2031-12-05T18:00:00.000Z");

      const deB = await consultar("2031-12-01", "2031-12-31", negocioB.id);

      expect(deB.total.turnos).toBe(0);
      expect(deCancha(deB, canchaB).turnos).toBe(0);
      expect(deB.porCancha.map((cancha) => cancha.idCancha)).toEqual([canchaB]);
    });
  });
});
