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

// GET /api/v1/bookings/admin/all con los filtros `date` y `month` (ADM-008), contra la base. Solo corre
// contra la base descartable; usa negocios propios y fechas de 2031 y 2032, nunca `principal`. Las
// reservas no se tocan entre pruebas: cada una parte sin reservas.

const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/bookings/admin/all";
const MS_POR_HORA = 60 * 60 * 1000;

interface ReservaListada {
  id: string;
  status: BookingStatus;
  startTime: string;
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("GET /bookings/admin/all con filtros (ADM-008)", () => {
  let negocioA: NegocioDePrueba;
  let negocioB: NegocioDePrueba;
  let canchaA: string;
  let canchaA2: string;
  let canchaInactivaA: string;
  let canchaB: string;

  let idDuenoA: string;
  let idDuenoB: string;

  const tokenDueno = (idNegocio: string) => ({
    Authorization: `Bearer ${firmarToken(
      SECRETO_DE_PRUEBA,
      payloadDePrueba("DUENO", idNegocio === negocioB.id ? idDuenoB : idDuenoA, idNegocio),
    )}`,
  });

  const crearCancha = async (idNegocio: string, activa = true): Promise<string> => {
    const complejo = await prisma.complex.create({
      data: { name: "Complejo de prueba", address: "Calle 1", negocioId: idNegocio },
    });
    const cancha = await prisma.court.create({
      data: {
        complexId: complejo.id,
        name: "Cancha de prueba",
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
        isActive: activa,
      },
    });
    return cancha.id;
  };

  /**
   * Crea un turno de una hora que empieza en `inicio` (hora de reloj con rótulo UTC). Sin `cancha`,
   * usa la cancha principal del negocio.
   */
  const crearReserva = async (
    inicio: string,
    status: BookingStatus = "CONFIRMED",
    negocio: NegocioDePrueba = negocioA,
    cancha?: string,
  ): Promise<string> => {
    const comienzo = new Date(inicio);
    const reserva = await prisma.booking.create({
      data: {
        courtId: cancha ?? (negocio.id === negocioB.id ? canchaB : canchaA),
        negocioId: negocio.id,
        guestFirstName: "Ana",
        guestLastName: "Pérez",
        guestPhone: "5491100000000",
        startTime: comienzo,
        endTime: new Date(comienzo.getTime() + MS_POR_HORA),
        totalPrice: 1000,
        status,
        politicaCobro: "EN_EL_LUGAR",
      },
    });
    return reserva.id;
  };

  const pedir = (consulta = "", negocio: NegocioDePrueba = negocioA) =>
    request(app).get(`${RUTA}${consulta}`).set(tokenDueno(negocio.id));

  const listar = async (consulta = "", negocio: NegocioDePrueba = negocioA): Promise<string[]> => {
    const respuesta = await pedir(consulta, negocio);
    expect(respuesta.status).toBe(200);
    return (respuesta.body as ReservaListada[]).map((reserva) => reserva.id);
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);

    negocioA = await crearNegocioDePrueba();
    negocioB = await crearNegocioDePrueba();
    idDuenoA = await crearDuenoDePrueba(negocioA.id);
    idDuenoB = await crearDuenoDePrueba(negocioB.id);
    canchaA = await crearCancha(negocioA.id);
    canchaB = await crearCancha(negocioB.id);
    canchaA2 = await crearCancha(negocioA.id);
    canchaInactivaA = await crearCancha(negocioA.id, false);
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

  describe("filtro por día (?date=)", () => {
    it("devuelve los turnos de ese día, incluido el de las 23:00, y no los de los días vecinos", async () => {
      const anterior = await crearReserva("2031-12-14T23:00:00.000Z");
      const manana = await crearReserva("2031-12-15T08:00:00.000Z");
      const noche = await crearReserva("2031-12-15T23:00:00.000Z");
      const siguiente = await crearReserva("2031-12-16T00:00:00.000Z");

      const ids = await listar("?date=2031-12-15");

      expect(ids).toEqual([noche, manana]);
      expect(ids).not.toContain(anterior);
      expect(ids).not.toContain(siguiente);
    });

    it("un día sin reservas responde 200 con una lista vacía", async () => {
      await crearReserva("2031-12-15T08:00:00.000Z");

      expect(await listar("?date=2031-12-20")).toEqual([]);
    });

    it("conserva todos los estados, incluidas las canceladas y vencidas", async () => {
      const confirmada = await crearReserva("2031-12-15T08:00:00.000Z", "CONFIRMED");
      const cancelada = await crearReserva("2031-12-15T10:00:00.000Z", "CANCELLED");
      const vencida = await crearReserva("2031-12-15T12:00:00.000Z", "EXPIRED");

      const respuesta = await pedir("?date=2031-12-15");

      expect(respuesta.status).toBe(200);
      const reservas = respuesta.body as ReservaListada[];
      expect(reservas.map((reserva) => reserva.id)).toEqual([vencida, cancelada, confirmada]);
      expect(reservas.map((reserva) => reserva.status)).toEqual(["EXPIRED", "CANCELLED", "CONFIRMED"]);
    });

    it("no incluye reservas de otro negocio el mismo día", async () => {
      const propia = await crearReserva("2031-12-15T08:00:00.000Z", "CONFIRMED", negocioA);
      const ajena = await crearReserva("2031-12-15T09:00:00.000Z", "CONFIRMED", negocioB);

      expect(await listar("?date=2031-12-15", negocioA)).toEqual([propia]);
      expect(await listar("?date=2031-12-15", negocioB)).toEqual([ajena]);
    });
  });

  describe("filtro por mes (?month=)", () => {
    it("devuelve los turnos del mes y no los del 1 del mes siguiente ni los del mes anterior", async () => {
      const mesAnterior = await crearReserva("2031-11-30T23:00:00.000Z");
      const primero = await crearReserva("2031-12-01T00:00:00.000Z");
      const ultimo = await crearReserva("2031-12-31T23:00:00.000Z");
      const mesSiguiente = await crearReserva("2032-01-01T00:00:00.000Z");

      const ids = await listar("?month=2031-12");

      expect(ids).toEqual([ultimo, primero]);
      expect(ids).not.toContain(mesAnterior);
      expect(ids).not.toContain(mesSiguiente);
    });

    it("diciembre a enero: el 31 a las 23:00 es de diciembre y no de enero", async () => {
      const finDeAnio = await crearReserva("2031-12-31T23:00:00.000Z");

      expect(await listar("?month=2031-12")).toEqual([finDeAnio]);
      expect(await listar("?month=2032-01")).toEqual([]);
    });

    it("mes bisiesto: el 29 de febrero a las 23:00 entra y el 1 de marzo a las 00:00 no", async () => {
      const bisiesto = await crearReserva("2032-02-29T23:00:00.000Z");
      await crearReserva("2032-03-01T00:00:00.000Z");

      expect(await listar("?month=2032-02")).toEqual([bisiesto]);
    });

    it("conserva todos los estados y el aislamiento entre negocios", async () => {
      const vencida = await crearReserva("2031-12-05T08:00:00.000Z", "EXPIRED");
      const completada = await crearReserva("2031-12-06T08:00:00.000Z", "COMPLETED");
      await crearReserva("2031-12-05T09:00:00.000Z", "CONFIRMED", negocioB);

      expect(await listar("?month=2031-12", negocioA)).toEqual([completada, vencida]);
    });
  });

  describe("sin filtro", () => {
    it("devuelve todas, incluidas las vencidas, en orden descendente por turno", async () => {
      const vieja = await crearReserva("2031-10-05T08:00:00.000Z", "CONFIRMED");
      const vencida = await crearReserva("2031-12-05T08:00:00.000Z", "EXPIRED");
      const futura = await crearReserva("2032-02-10T08:00:00.000Z", "PENDING");

      expect(await listar()).toEqual([futura, vencida, vieja]);
    });
  });

  describe("filtro por cancha (?courtId=)", () => {
    it("solo courtId: todas las fechas y estados de esa cancha, en orden descendente, sin las de otra", async () => {
      const vieja = await crearReserva("2031-10-05T08:00:00.000Z", "CONFIRMED");
      const cancelada = await crearReserva("2031-11-05T08:00:00.000Z", "CANCELLED");
      const vencida = await crearReserva("2031-12-05T08:00:00.000Z", "EXPIRED");
      const futura = await crearReserva("2032-02-10T08:00:00.000Z", "PENDING");
      const deOtraCancha = await crearReserva("2031-12-05T10:00:00.000Z", "CONFIRMED", negocioA, canchaA2);

      const ids = await listar(`?courtId=${canchaA}`);

      expect(ids).toEqual([futura, vencida, cancelada, vieja]);
      expect(ids).not.toContain(deOtraCancha);
    });

    it("courtId con date: solo las de esa cancha y ese día", async () => {
      const buscada = await crearReserva("2031-12-15T08:00:00.000Z");
      await crearReserva("2031-12-15T09:00:00.000Z", "CONFIRMED", negocioA, canchaA2);
      await crearReserva("2031-12-16T08:00:00.000Z");

      expect(await listar(`?courtId=${canchaA}&date=2031-12-15`)).toEqual([buscada]);
    });

    it("courtId con month: solo las de esa cancha y ese mes", async () => {
      const diciembre = await crearReserva("2031-12-10T08:00:00.000Z");
      await crearReserva("2031-12-10T09:00:00.000Z", "CONFIRMED", negocioA, canchaA2);
      await crearReserva("2032-01-01T00:00:00.000Z");

      expect(await listar(`?courtId=${canchaA}&month=2031-12`)).toEqual([diciembre]);
    });

    it("una cancha propia inactiva es válida y devuelve sus reservas", async () => {
      const deLaInactiva = await crearReserva("2031-12-15T08:00:00.000Z", "CONFIRMED", negocioA, canchaInactivaA);
      await crearReserva("2031-12-15T09:00:00.000Z");

      expect(await listar(`?courtId=${canchaInactivaA}`)).toEqual([deLaInactiva]);
    });

    it("una cancha de otro negocio responde 404 sin reservas de ese negocio", async () => {
      const ajena = await crearReserva("2031-12-15T08:00:00.000Z", "CONFIRMED", negocioB);

      const respuesta = await pedir(`?courtId=${canchaB}`);

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.detail).toBe("Cancha no encontrada");
      expect(JSON.stringify(respuesta.body)).not.toContain(ajena);
    });

    it("una cancha inexistente responde lo mismo que una ajena", async () => {
      await crearReserva("2031-12-15T08:00:00.000Z", "CONFIRMED", negocioB);

      const ajena = await pedir(`?courtId=${canchaB}`);
      const inexistente = await pedir(`?courtId=${randomUUID()}`);

      // `instance` repite la URL pedida (distinta por el id); el resto del cuerpo debe coincidir.
      const sinInstancia = (cuerpo: Record<string, unknown>) => ({ ...cuerpo, instance: undefined });

      expect(inexistente.status).toBe(404);
      expect(inexistente.status).toBe(ajena.status);
      expect(sinInstancia(inexistente.body)).toEqual(sinInstancia(ajena.body));
    });

    it("una cancha de otro negocio con filtro de fecha también responde 404", async () => {
      const ajena = await crearReserva("2031-12-15T08:00:00.000Z", "CONFIRMED", negocioB);

      const respuesta = await pedir(`?courtId=${canchaB}&date=2031-12-15`);

      expect(respuesta.status).toBe(404);
      expect(JSON.stringify(respuesta.body)).not.toContain(ajena);
    });

    it("una cancha propia sin reservas responde 200 con una lista vacía", async () => {
      await crearReserva("2031-12-15T08:00:00.000Z");

      expect(await listar(`?courtId=${canchaA2}`)).toEqual([]);
    });

    it("sin courtId devuelve las reservas de todas las canchas del negocio", async () => {
      const enPrincipal = await crearReserva("2031-12-15T08:00:00.000Z");
      const enSegunda = await crearReserva("2031-12-15T09:00:00.000Z", "CONFIRMED", negocioA, canchaA2);
      const enInactiva = await crearReserva("2031-12-15T10:00:00.000Z", "CONFIRMED", negocioA, canchaInactivaA);

      expect(await listar()).toEqual([enInactiva, enSegunda, enPrincipal]);
    });
  });

  describe("pedidos inválidos (400)", () => {
    it.each([
      ["date y month juntos", "?date=2031-12-15&month=2031-12"],
      ["mes 13", "?month=2031-13"],
      ["fecha inexistente", "?date=2031-02-31"],
      ["formato dd/mm/aaaa", "?date=15/12/2031"],
      ["date repetido", "?date=2031-12-15&date=2031-12-16"],
      ["month repetido", "?month=2031-11&month=2031-12"],
      ["courtId que no es UUID", "?courtId=abc"],
      ["courtId vacío", "?courtId="],
      ["courtId repetido", `?courtId=${randomUUID()}&courtId=${randomUUID()}`],
      ["date, month y courtId juntos", `?courtId=${randomUUID()}&date=2031-12-15&month=2031-12`],
    ])("%s responde 400 sin reservas", async (_nombre, consulta) => {
      await crearReserva("2031-12-15T08:00:00.000Z");

      const respuesta = await pedir(consulta);

      expect(respuesta.status).toBe(400);
      expect(Array.isArray(respuesta.body)).toBe(false);
      expect(respuesta.body.errors).toBeDefined();
    });

    it.each([
      ["courtId que no es UUID", "?courtId=abc"],
      ["courtId vacío", "?courtId="],
      ["courtId repetido", `?courtId=${randomUUID()}&courtId=${randomUUID()}`],
    ])("%s: la lista errors contiene el campo courtId", async (_nombre, consulta) => {
      const respuesta = await pedir(consulta);

      expect(respuesta.status).toBe(400);
      const campos = (respuesta.body.errors as { field: string }[]).map((error) => error.field);
      expect(campos).toContain("courtId");
    });
  });
});
