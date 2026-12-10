import { randomUUID } from "node:crypto";
import type { BookingStatus, PoliticaCobro } from "@prisma/client";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { horaDelNegocio } from "../src/core/tiempo/horaNegocio.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  fijarPoliticaDeCobro,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import {
  conectarNegocioFalso,
  reiniciarConexionesFalsas,
} from "./ayudantes/conexionMercadoPagoFalsa.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Topes por titular en la reserva del jugador y en la del invitado (RES-031, RES-038 y RES-039),
// contra la base: los pedidos simultáneos se serializan con la clave del titular. Mercado Pago y
// la conexión del negocio se simulan. Solo corre contra la base descartable.

vi.mock("../src/core/integraciones/mercadoPago.js", () => ({
  verificarAplicacionConfigurada: vi.fn(),
  crearPreferencia: vi.fn(async () => ({
    id: "preferencia-de-prueba",
    initPoint: "https://mp.ejemplo.test/checkout/preferencia-de-prueba",
  })),
  expirarPreferencia: vi.fn(),
  obtenerPago: vi.fn(),
  reembolsarPago: vi.fn(),
}));

vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import(
    "./ayudantes/conexionMercadoPagoFalsa.js"
  );
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});

// El límite por IP de la reserva de invitado se lee al cargar la app: se sube para que no interfiera.
vi.hoisted(() => {
  process.env.LIMITE_CREACION_PUBLICA_MAXIMO = "1000";
});

const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const DIA = "2034-06-12";
const CANTIDAD_DE_CANCHAS = 5;
const MENSAJE_PENDIENTES =
  "Ya tienes reservas pendientes de pago en este negocio. Completa el pago o espera a que venzan.";
const MENSAJE_FUTURAS = "Ya tienes el máximo de reservas futuras en este negocio.";
const MENSAJE_FUTURAS_TELEFONO =
  "Este teléfono ya tiene el máximo de reservas futuras en este negocio.";
const MENSAJE_SIN_CONEXION =
  "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.";
const QUINCE_MINUTOS = 15 * 60 * 1000;

const turno = (hora: number) => ({
  startTime: `${DIA}T${String(hora).padStart(2, "0")}:00:00.000Z`,
  endTime: `${DIA}T${String(hora + 1).padStart(2, "0")}:00:00.000Z`,
});

interface Jugador {
  id: string;
  telefono: string;
  cabecera: { Authorization: string };
}

interface ReservaInsertada {
  negocioId: string;
  courtId: string;
  hora: number;
  status: BookingStatus;
  userId?: string;
  guestPhone?: string;
  expiresAt?: Date;
  politicaCobro?: PoliticaCobro;
  startTime?: Date;
}

const TITULO = "Topes por titular en la reserva pública (RES-031, RES-038, RES-039)";

describe.skipIf(!URL_BASE_DE_PRUEBA)(TITULO, () => {
  let negocio: NegocioDePrueba;
  let otroNegocio: NegocioDePrueba;
  const canchas: string[] = [];
  let canchaDelOtroNegocio: string;
  const idsUsuarios: string[] = [];

  const crearJugador = async (): Promise<Jugador> => {
    const telefono = `11${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`;
    const jugador = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Jugador",
        lastName: "Topes",
        phone: telefono,
        role: "JUGADOR",
      },
    });
    idsUsuarios.push(jugador.id);

    return {
      id: jugador.id,
      telefono,
      cabecera: {
        Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("JUGADOR", jugador.id))}`,
      },
    };
  };

  const reservar = (jugador: Jugador, idCancha: string, hora: number) =>
    request(app)
      .post("/api/v1/bookings")
      .set(jugador.cabecera)
      .send({ courtId: idCancha, ...turno(hora) });

  // Cinco pedidos simultáneos del mismo titular, cada uno en una cancha distinta a la misma hora.
  const reservarEnTodasLasCanchas = (jugador: Jugador, hora: number) =>
    Promise.all(canchas.map((idCancha) => reservar(jugador, idCancha, hora)));

  const insertarReserva = (datos: ReservaInsertada) => {
    const inicio = datos.startTime ?? new Date(turno(datos.hora).startTime);
    return prisma.booking.create({
      data: {
        negocioId: datos.negocioId,
        courtId: datos.courtId,
        userId: datos.userId ?? null,
        guestPhone: datos.guestPhone ?? null,
        guestFirstName: datos.guestPhone ? "Invitado" : null,
        guestLastName: datos.guestPhone ? "Topes" : null,
        startTime: inicio,
        endTime: new Date(inicio.getTime() + 60 * 60 * 1000),
        totalPrice: 1000,
        status: datos.status,
        expiresAt: datos.expiresAt ?? null,
        depositAmount: datos.status === "PENDING" ? 300 : null,
        politicaCobro: datos.politicaCobro ?? null,
      },
    });
  };

  // Reserva del jugador en la primera cancha del negocio.
  const insertarDelJugador = (
    jugador: Jugador,
    hora: number,
    status: BookingStatus,
    extras: Partial<ReservaInsertada> = {},
  ) =>
    insertarReserva({
      negocioId: negocio.id,
      courtId: canchas[0],
      userId: jugador.id,
      hora,
      status,
      ...extras,
    });

  // Teléfono de invitado nuevo: normalizado para la base y escrito con espacios y guiones.
  const nuevoTelefono = () => {
    const ocho = String(Math.floor(Math.random() * 1e8)).padStart(8, "0");
    return {
      normalizado: `54911${ocho}`,
      escrito: `+54 9 11 ${ocho.slice(0, 4)}-${ocho.slice(4)}`,
    };
  };

  const reservarComoInvitado = (telefono: string, idCancha: string, hora: number) =>
    request(app)
      .post(`/api/v1/negocios/${negocio.slug}/bookings`)
      .send({
        courtId: idCancha,
        ...turno(hora),
        guestFirstName: "Invitado",
        guestLastName: "Topes",
        guestPhone: telefono,
      });

  const reservasDelTelefono = (telefono: string) =>
    prisma.booking.findMany({ where: { guestPhone: telefono, negocioId: negocio.id } });

  const reservasDelJugador = (jugador: Jugador) =>
    prisma.booking.count({ where: { userId: jugador.id, negocioId: negocio.id } });

  const enUnCuartoDeHora = () => new Date(Date.now() + QUINCE_MINUTOS);
  const haceUnMinuto = () => new Date(Date.now() - 60 * 1000);

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.stubEnv("TOPE_PENDIENTES_POR_TELEFONO", "2");
    vi.stubEnv("TOPE_FUTURAS_POR_TITULAR", "2");

    negocio = await crearNegocioDePrueba();
    const complejo = await prisma.complex.create({
      data: {
        name: "Complejo de topes",
        address: "Calle 1",
        negocioId: negocio.id,
        depositPercent: 30,
      },
    });
    for (let indice = 0; indice < CANTIDAD_DE_CANCHAS; indice++) {
      const cancha = await prisma.court.create({
        data: {
          complexId: complejo.id,
          name: `Cancha ${indice + 1}`,
          sport: "PADEL",
          surface: "CEMENTO",
          pricePerSlot: 1000,
        },
      });
      canchas.push(cancha.id);
    }

    otroNegocio = await crearNegocioDePrueba();
    const otroComplejo = await prisma.complex.create({
      data: { name: "Complejo ajeno", address: "Calle 2", negocioId: otroNegocio.id },
    });
    const otraCancha = await prisma.court.create({
      data: {
        complexId: otroComplejo.id,
        name: "Cancha ajena",
        sport: "PADEL",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      },
    });
    canchaDelOtroNegocio = otraCancha.id;
  });

  beforeEach(async () => {
    reiniciarConexionesFalsas();
    conectarNegocioFalso(negocio.id);
    await fijarPoliticaDeCobro(negocio.id, "SENA");
  });

  afterEach(async () => {
    await prisma.booking.deleteMany({
      where: { negocioId: { in: [negocio.id, otroNegocio.id] } },
    });
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (negocio) await borrarNegocioDePrueba(negocio.id);
    if (otroNegocio) await borrarNegocioDePrueba(otroNegocio.id);
    if (idsUsuarios.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
    }
  });

  describe("con política en línea: pendientes por cuenta (RES-038)", () => {
    it("de 5 pedidos simultáneos en canchas distintas crea 2 y responde 429 a los otros 3", async () => {
      const jugador = await crearJugador();

      const respuestas = await reservarEnTodasLasCanchas(jugador, 10);

      const estados = respuestas.map((respuesta) => respuesta.status);
      expect(estados.filter((estado) => estado === 201)).toHaveLength(2);
      expect(estados.filter((estado) => estado === 429)).toHaveLength(3);
      for (const respuesta of respuestas.filter((r) => r.status === 429)) {
        expect(respuesta.body.detail).toBe(MENSAJE_PENDIENTES);
      }
      expect(await reservasDelJugador(jugador)).toBe(2);
    });

    it("con 2 pendientes vigentes, la tercera responde 429 y no se crea", async () => {
      const jugador = await crearJugador();
      expect((await reservar(jugador, canchas[0], 8)).status).toBe(201);
      expect((await reservar(jugador, canchas[0], 9)).status).toBe(201);

      const respuesta = await reservar(jugador, canchas[0], 10);

      expect(respuesta.status).toBe(429);
      expect(respuesta.body.detail).toBe(MENSAJE_PENDIENTES);
      expect(await reservasDelJugador(jugador)).toBe(2);
    });

    it("no cuentan las vencidas, EXPIRED, CONFIRMED, CANCELLED, COMPLETED, las de otro negocio ni las de invitado con su teléfono", async () => {
      const jugador = await crearJugador();
      const conSena = { politicaCobro: "SENA" } as const;
      await insertarDelJugador(jugador, 8, "PENDING", { ...conSena, expiresAt: enUnCuartoDeHora() });
      await insertarDelJugador(jugador, 9, "PENDING", { ...conSena, expiresAt: haceUnMinuto() });
      await insertarDelJugador(jugador, 10, "EXPIRED", { ...conSena, expiresAt: haceUnMinuto() });
      await insertarDelJugador(jugador, 11, "CONFIRMED");
      await insertarDelJugador(jugador, 12, "CANCELLED");
      await insertarDelJugador(jugador, 13, "COMPLETED");
      await insertarReserva({
        negocioId: otroNegocio.id,
        courtId: canchaDelOtroNegocio,
        userId: jugador.id,
        hora: 8,
        status: "PENDING",
        expiresAt: enUnCuartoDeHora(),
      });
      await insertarReserva({
        negocioId: negocio.id,
        courtId: canchas[1],
        guestPhone: jugador.telefono,
        hora: 8,
        status: "PENDING",
        expiresAt: enUnCuartoDeHora(),
      });

      // Solo la pendiente vigente cuenta: entra una más y la siguiente llega al tope.
      const segunda = await reservar(jugador, canchas[0], 14);
      const tercera = await reservar(jugador, canchas[0], 15);

      expect(segunda.status).toBe(201);
      expect(tercera.status).toBe(429);
    });

    it("el 503 por falta de conexión no consume el cupo", async () => {
      const jugador = await crearJugador();
      reiniciarConexionesFalsas();

      const sinConexion = await reservarEnTodasLasCanchas(jugador, 10);

      for (const respuesta of sinConexion) {
        expect(respuesta.status).toBe(503);
        expect(respuesta.body.detail).toBe(MENSAJE_SIN_CONEXION);
      }
      expect(await reservasDelJugador(jugador)).toBe(0);

      conectarNegocioFalso(negocio.id);
      const conConexion = await reservarEnTodasLasCanchas(jugador, 10);

      const estados = conConexion.map((respuesta) => respuesta.status);
      expect(estados.filter((estado) => estado === 201)).toHaveLength(2);
      expect(estados.filter((estado) => estado === 429)).toHaveLength(3);
    });
  });

  describe("con pago en el lugar: futuras por cuenta (RES-039)", () => {
    beforeEach(async () => {
      await fijarPoliticaDeCobro(negocio.id, "EN_EL_LUGAR");
    });

    it("de 5 pedidos simultáneos en canchas distintas crea 2 y responde 429 a los otros 3", async () => {
      const jugador = await crearJugador();

      const respuestas = await reservarEnTodasLasCanchas(jugador, 10);

      const estados = respuestas.map((respuesta) => respuesta.status);
      expect(estados.filter((estado) => estado === 201)).toHaveLength(2);
      expect(estados.filter((estado) => estado === 429)).toHaveLength(3);
      for (const respuesta of respuestas.filter((r) => r.status === 429)) {
        expect(respuesta.body.detail).toBe(MENSAJE_FUTURAS);
      }
      expect(await reservasDelJugador(jugador)).toBe(2);
    });

    it("no cuentan las iniciadas, COMPLETED, CANCELLED, EXPIRED, las pendientes vencidas ni las de otro negocio", async () => {
      const jugador = await crearJugador();
      const conSena = { politicaCobro: "SENA" } as const;
      // Iniciada hace media hora según el ahora del negocio (RES-004).
      const iniciada = new Date(horaDelNegocio(new Date()).getTime() - 30 * 60 * 1000);
      await insertarDelJugador(jugador, 0, "CONFIRMED", { startTime: iniciada });
      await insertarDelJugador(jugador, 8, "CONFIRMED");
      await insertarDelJugador(jugador, 9, "COMPLETED");
      await insertarDelJugador(jugador, 10, "CANCELLED");
      await insertarDelJugador(jugador, 11, "EXPIRED", { ...conSena, expiresAt: haceUnMinuto() });
      await insertarDelJugador(jugador, 12, "PENDING", { ...conSena, expiresAt: haceUnMinuto() });
      await insertarReserva({
        negocioId: otroNegocio.id,
        courtId: canchaDelOtroNegocio,
        userId: jugador.id,
        hora: 8,
        status: "CONFIRMED",
      });

      // Solo la CONFIRMED futura cuenta: entra una más y la siguiente llega al tope.
      const segunda = await reservar(jugador, canchas[0], 14);
      const tercera = await reservar(jugador, canchas[0], 15);

      expect(segunda.status).toBe(201);
      expect(tercera.status).toBe(429);
      expect(tercera.body.detail).toBe(MENSAJE_FUTURAS);
    });

    it("una PENDING vigente nacida con seña cuenta como futura", async () => {
      const jugador = await crearJugador();
      await insertarDelJugador(jugador, 8, "CONFIRMED", { politicaCobro: "EN_EL_LUGAR" });
      await insertarDelJugador(jugador, 9, "PENDING", {
        politicaCobro: "SENA",
        expiresAt: enUnCuartoDeHora(),
      });

      const respuesta = await reservar(jugador, canchas[0], 10);

      expect(respuesta.status).toBe(429);
      expect(respuesta.body.detail).toBe(MENSAJE_FUTURAS);
      expect(await reservasDelJugador(jugador)).toBe(2);
    });
  });

  describe("invitado según la política (RES-031, RES-039)", () => {
    it("con pago en el lugar, de 5 pedidos simultáneos del mismo teléfono crea 2 CONFIRMED y responde 429 a 3", async () => {
      await fijarPoliticaDeCobro(negocio.id, "EN_EL_LUGAR");
      const telefono = nuevoTelefono();

      const respuestas = await Promise.all(
        canchas.map((idCancha) => reservarComoInvitado(telefono.escrito, idCancha, 10)),
      );

      const estados = respuestas.map((respuesta) => respuesta.status);
      expect(estados.filter((estado) => estado === 201)).toHaveLength(2);
      expect(estados.filter((estado) => estado === 429)).toHaveLength(3);
      for (const respuesta of respuestas.filter((r) => r.status === 429)) {
        expect(respuesta.body.detail).toBe(MENSAJE_FUTURAS_TELEFONO);
      }
      const creadas = await reservasDelTelefono(telefono.normalizado);
      expect(creadas.map((reserva) => reserva.status)).toEqual(["CONFIRMED", "CONFIRMED"]);
    });

    it("con pago en el lugar, 2 futuras del teléfono bloquean la tercera aunque cambie el formato del número", async () => {
      await fijarPoliticaDeCobro(negocio.id, "EN_EL_LUGAR");
      const telefono = nuevoTelefono();
      for (const hora of [8, 9]) {
        await insertarReserva({
          negocioId: negocio.id,
          courtId: canchas[0],
          guestPhone: telefono.normalizado,
          hora,
          status: "CONFIRMED",
          politicaCobro: "EN_EL_LUGAR",
        });
      }

      const respuesta = await reservarComoInvitado(telefono.escrito, canchas[0], 10);

      expect(respuesta.status).toBe(429);
      expect(respuesta.body.detail).toBe(MENSAJE_FUTURAS_TELEFONO);
      expect(await reservasDelTelefono(telefono.normalizado)).toHaveLength(2);
    });

    it("con pago en el lugar, la cuenta y el teléfono de invitado se cuentan por separado", async () => {
      await fijarPoliticaDeCobro(negocio.id, "EN_EL_LUGAR");
      const jugador = await crearJugador();
      const telefono = nuevoTelefono();
      for (const hora of [8, 9]) {
        await insertarDelJugador(jugador, hora, "CONFIRMED", { politicaCobro: "EN_EL_LUGAR" });
        await insertarReserva({
          negocioId: negocio.id,
          courtId: canchas[1],
          guestPhone: telefono.normalizado,
          hora,
          status: "CONFIRMED",
          politicaCobro: "EN_EL_LUGAR",
        });
      }

      // La cuenta llegó a su tope, pero un invitado con su teléfono no; y a la inversa.
      const delInvitado = await reservarComoInvitado(jugador.telefono, canchas[2], 10);
      const deLaCuenta = await request(app)
        .post("/api/v1/bookings")
        .set(jugador.cabecera)
        .send({ courtId: canchas[3], ...turno(10) });
      const otroDelTelefono = await reservarComoInvitado(telefono.escrito, canchas[4], 10);

      expect(delInvitado.status).toBe(201);
      expect(delInvitado.body.initPoint).toBeNull();
      expect(deLaCuenta.status).toBe(429);
      expect(otroDelTelefono.status).toBe(429);
    });

    it("el tope de pendientes rige solo con política en línea: 2 CONFIRMED futuras no bloquean con seña", async () => {
      const telefono = nuevoTelefono();
      for (const hora of [8, 9]) {
        await insertarReserva({
          negocioId: negocio.id,
          courtId: canchas[0],
          guestPhone: telefono.normalizado,
          hora,
          status: "CONFIRMED",
          politicaCobro: "SENA",
        });
      }

      const conSena = await reservarComoInvitado(telefono.escrito, canchas[0], 10);
      await fijarPoliticaDeCobro(negocio.id, "EN_EL_LUGAR");
      const enElLugar = await reservarComoInvitado(telefono.escrito, canchas[0], 11);

      expect(conSena.status).toBe(201);
      expect(conSena.body.initPoint).toBe("https://mp.ejemplo.test/checkout/preferencia-de-prueba");
      expect(enElLugar.status).toBe(429);
      expect(enElLugar.body.detail).toBe(MENSAJE_FUTURAS_TELEFONO);
    });
  });
});
