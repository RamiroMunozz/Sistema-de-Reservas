import { randomUUID } from "node:crypto";
import type { PoliticaCobro } from "@prisma/client";
import jwt from "jsonwebtoken";
import request from "supertest";
import { crearDuenoDePrueba, fijarPoliticaDeCobro } from "./ayudantes/negociosDePrueba.js";
import { type RolDePrueba, payloadDePrueba } from "./ayudantes/tokens.js";
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";

// Solo corre contra una base descartable: escribe y borra reservas.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const MENSAJE_OCUPADO = "El turno seleccionado ya fue reservado.";

const horario = (horaInicio: number, horaFin: number) => ({
  startTime: `2030-01-15T${String(horaInicio).padStart(2, "0")}:00:00.000Z`,
  endTime: `2030-01-15T${String(horaFin).padStart(2, "0")}:00:00.000Z`,
});

const fechasDe = (datos: { startTime: string; endTime: string }) => ({
  startTime: new Date(datos.startTime),
  endTime: new Date(datos.endTime),
});

describe.skipIf(!URL_BASE_DE_PRUEBA)("Concurrencia de reservas", () => {
  let idUsuario: string;
  let idDueno: string;
  let idComplejo: string;
  let idNegocio: string;
  let idCancha: string;
  let idOtraCancha: string;
  let politicaAnterior: PoliticaCobro = "SENA";

  const conToken = (rol: RolDePrueba = "JUGADOR") => {
    const idCuenta = rol === "DUENO" ? idDueno : idUsuario;
    return {
      Authorization: `Bearer ${jwt.sign(payloadDePrueba(rol, idCuenta, idNegocio), SECRETO_DE_PRUEBA)}`,
    };
  };

  const crearCancha = async (nombre: string) => {
    const cancha = await prisma.court.create({
      data: {
        complexId: idComplejo,
        name: nombre,
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      },
    });
    return cancha.id;
  };

  const reservar = (
    datos: { startTime: string; endTime: string },
    courtId = idCancha,
  ) =>
    request(app)
      .post("/api/v1/bookings")
      .set(conToken())
      .send({ courtId, ...datos, paymentMethod: "CASH" });

  const reservarComoAdmin = (datos: { startTime: string; endTime: string }) =>
    request(app)
      .post("/api/v1/bookings/admin/create")
      .set(conToken("DUENO"))
      .send({ courtId: idCancha, ...datos, paymentMethod: "CASH" });

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    // El mismo jugador reserva varias veces: el tope de futuras (RES-039) no debe convertir en
    // 429 un pedido que estas pruebas esperan ver como 201 o 409.
    vi.stubEnv("TOPE_FUTURAS_POR_TITULAR", "1000");

    const usuario = await prisma.user.create({
      data: {
        email: `concurrencia-${randomUUID()}@example.com`,
        passwordHash: "sin_uso",
        firstName: "Prueba",
        lastName: "Concurrencia",
      },
    });
    idUsuario = usuario.id;

    const negocio = await prisma.negocio.findUniqueOrThrow({ where: { slug: "principal" } });
    idNegocio = negocio.id;
    idDueno = await crearDuenoDePrueba(idNegocio);
    // Pago en el lugar: la reserva con cuenta nace CONFIRMED sin Mercado Pago (RES-037).
    politicaAnterior = negocio.politicaCobro;
    await fijarPoliticaDeCobro(idNegocio, "EN_EL_LUGAR");

    const complejo = await prisma.complex.create({
      data: { name: "Complejo de prueba", address: "Sin dirección", negocioId: idNegocio },
    });
    idComplejo = complejo.id;

    idCancha = await crearCancha("Cancha A");
    idOtraCancha = await crearCancha("Cancha B");
  });

  // Por cancha, no por titular: las cargas del dueño quedan a su nombre y no al del jugador.
  const borrarReservas = () =>
    prisma.booking.deleteMany({ where: { courtId: { in: [idCancha, idOtraCancha] } } });

  afterEach(async () => {
    await borrarReservas();
  });

  afterAll(async () => {
    try {
      await prisma.court.deleteMany({ where: { complexId: idComplejo } });
      await prisma.complex.delete({ where: { id: idComplejo } });
      await prisma.user.delete({ where: { id: idUsuario } });
    } finally {
      // Los archivos comparten la base: `principal` vuelve a la política que tenía, aunque falle
      // la limpieza. Sin negocio leído (falló el beforeAll antes), no hay nada que restaurar.
      if (idNegocio) {
        await fijarPoliticaDeCobro(idNegocio, politicaAnterior);
      }
      await prisma.$disconnect();
      vi.unstubAllEnvs();
    }
  });

  it("de 20 pedidos simultáneos por el mismo turno, solo uno reserva", async () => {
    const respuestas = await Promise.all(
      Array.from({ length: 20 }, () => reservar(horario(10, 11))),
    );

    const estados = respuestas.map((respuesta) => respuesta.status);
    expect(estados.filter((estado) => estado === 201)).toHaveLength(1);
    expect(estados.filter((estado) => estado === 409)).toHaveLength(19);
    expect(
      await prisma.booking.count({
        where: { courtId: idCancha, status: { not: "CANCELLED" } },
      }),
    ).toBe(1);
  });

  it("usuario y admin simultáneos: siempre una reserva y nueve 409, sin deadlocks", async () => {
    for (let ronda = 0; ronda < 30; ronda++) {
      const respuestas = await Promise.all([
        ...Array.from({ length: 5 }, () => reservar(horario(10, 11))),
        ...Array.from({ length: 5 }, () => reservarComoAdmin(horario(10, 11))),
      ]);

      expect(respuestas.filter((r) => r.status === 201)).toHaveLength(1);
      expect(respuestas.filter((r) => r.status === 409)).toHaveLength(9);
      await borrarReservas();
    }
  });

  it("responde 404 al cambiar el estado de una reserva inexistente", async () => {
    const respuesta = await request(app)
      .patch(`/api/v1/bookings/admin/${randomUUID()}/status`)
      .set(conToken("DUENO"))
      .send({ status: "CONFIRMED" });

    expect(respuesta.status).toBe(404);
  });

  it("responde 409 con el mensaje de turno ocupado", async () => {
    await reservar(horario(10, 11));

    const respuesta = await reservar(horario(10, 11));

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.detail).toBe(MENSAJE_OCUPADO);
  });

  it("rechaza un solapamiento parcial", async () => {
    // La primera dura dos horas: la cancha ofrece turnos de 60 minutos (RES-004), así que se inserta
    // directo. El pedido siguiente cae sobre la segunda hora de esa reserva.
    await prisma.booking.create({
      data: {
        courtId: idCancha,
        userId: idUsuario,
        negocioId: idNegocio,
        ...fechasDe(horario(10, 12)),
        totalPrice: 2000,
        status: "CONFIRMED",
        politicaCobro: "EN_EL_LUGAR",
      },
    });

    const respuesta = await reservar(horario(11, 12));

    expect(respuesta.status).toBe(409);
  });

  it("permite turnos contiguos", async () => {
    await reservar(horario(10, 11));

    const respuesta = await reservar(horario(11, 12));

    expect(respuesta.status).toBe(201);
  });

  it("permite el mismo horario en otra cancha", async () => {
    await reservar(horario(10, 11));

    const respuesta = await reservar(horario(10, 11), idOtraCancha);

    expect(respuesta.status).toBe(201);
  });

  it("libera el turno al cancelar la reserva", async () => {
    const primera = await reservar(horario(10, 11));
    await request(app)
      .patch(`/api/v1/bookings/${primera.body.id}/cancel`)
      .set(conToken());

    const respuesta = await reservar(horario(10, 11));

    expect(respuesta.status).toBe(201);
  });

  it("no deja reconfirmar una reserva cancelada aunque el turno ya sea de otra", async () => {
    const cancelada = await reservar(horario(10, 11));
    await request(app)
      .patch(`/api/v1/bookings/${cancelada.body.id}/cancel`)
      .set(conToken());
    await reservar(horario(10, 11));

    const respuesta = await request(app)
      .patch(`/api/v1/bookings/admin/${cancelada.body.id}/status`)
      .set(conToken("DUENO"))
      .send({ status: "CONFIRMED" });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.detail).toBe(
      "No se puede cambiar una reserva de CANCELLED a CONFIRMED.",
    );
    const original = await prisma.booking.findUnique({
      where: { id: cancelada.body.id },
    });
    expect(original?.status).toBe("CANCELLED");
  });

  it("no marca libre un turno completado en la disponibilidad", async () => {
    const reserva = await reservar(horario(10, 11));
    await request(app)
      .patch(`/api/v1/bookings/admin/${reserva.body.id}/status`)
      .set(conToken("DUENO"))
      .send({ status: "COMPLETED" });

    const respuesta = await request(app).get(
      `/api/v1/negocios/principal/bookings/availability?courtId=${idCancha}&date=2030-01-15`,
    );

    expect(respuesta.body).toEqual(["10:00"]);
  });

  it("corta la espera si otra transacción retiene el bloqueo de la cancha", async () => {
    const inicio = Date.now();
    let respuestaEnEspera;

    await prisma.$transaction(
      async (transaccion) => {
        await transaccion.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${idCancha}))`;
        vi.spyOn(console, "error").mockImplementation(() => undefined);
        respuestaEnEspera = await reservar(horario(10, 11));
      },
      { timeout: 9000 },
    );

    vi.mocked(console.error).mockRestore();
    expect(respuestaEnEspera).toMatchObject({ status: 500 });
    expect(Date.now() - inicio).toBeLessThan(8000);
  });

  it("la base rechaza un horario con fin anterior al inicio", async () => {
    await expect(
      prisma.booking.create({
        data: {
          userId: idUsuario,
          courtId: idCancha,
          negocioId: idNegocio,
          startTime: new Date("2030-01-15T12:00:00.000Z"),
          endTime: new Date("2030-01-15T11:00:00.000Z"),
          totalPrice: 1000,
        },
      }),
    ).rejects.toThrow();
  });
});
