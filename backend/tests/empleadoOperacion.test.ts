import { randomInt, randomUUID } from "node:crypto";
import type { PermisoEmpleado } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { fechaDelNegocio } from "../src/core/tiempo/horaNegocio.js";
import { generarToken, hashearToken } from "../src/modules/public/tokenAcceso.js";
import { conectarNegocioFalso } from "./ayudantes/conexionMercadoPagoFalsa.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Operación del empleado sobre su negocio, con datos reales (AUT-040 y AUT-042): las 15 rutas de la
// operación diaria, los accesos, el aislamiento entre negocios y los límites del rol. Solo corre contra
// la base descartable. Mercado Pago es un doble: nada llama al servicio real.
const { obtenerPago, reembolsarPago } = vi.hoisted(() => ({
  obtenerPago: vi.fn(),
  reembolsarPago: vi.fn(),
}));

vi.mock("../src/core/integraciones/mercadoPago.js", async (importOriginal) => ({
  crearPreferencia: vi.fn(),
  verificarAplicacionConfigurada: vi.fn(),
  expirarPreferencia: vi.fn(),
  obtenerPago,
  reembolsarPago,
  estadoHttpDeMercadoPago: (
    await importOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()
  ).estadoHttpDeMercadoPago,
}));

vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import(
    "./ayudantes/conexionMercadoPagoFalsa.js"
  );
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});

const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA_ADMIN = "/api/v1/admin";
const RUTA_RESERVAS = "/api/v1/bookings/admin";
const RUTA_BLOQUEOS = `${RUTA_RESERVAS}/bloqueos`;
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";

// Los accesos operativos que reciben los empleados anteriores al cambio (AUT-042).
const ACCESOS_INICIALES: PermisoEmpleado[] = [
  "COBRAR",
  "BLOQUEAR_TURNOS",
  "VER_RESERVAS",
  "ADMINISTRAR_CANCHAS",
];

// Fechas lejanas: ningún caso depende de la hora en que corren las pruebas.
const DIA = "2033-03-07";
const MES = "2033-03";

type Autorizacion = { Authorization: string };

interface Lado {
  negocio: NegocioDePrueba;
  idComplejo: string;
  idDueno: string;
  idEmpleado: string;
  dueno: Autorizacion;
  empleado: Autorizacion;
}

// Ruta que recibe un id: `preparar` crea el recurso en un negocio y `pedir` lo usa el empleado de A.
interface CasoConId {
  ruta: string;
  estado: number;
  detalle: string;
  exito: number;
  preparar: (lado: Lado) => Promise<string>;
  pedir: (id: string) => request.Test;
}

const hora = (dia: string, h: number) => new Date(`${dia}T${String(h).padStart(2, "0")}:00:00.000Z`);

const turno = (courtId: string, h: number) => ({
  courtId,
  startTime: hora(DIA, h).toISOString(),
  endTime: hora(DIA, h + 1).toISOString(),
});

const semana = () =>
  Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    openTime: "09:00",
    closeTime: "22:00",
    slotDurationMinutes: 60,
  }));

// `instance` repite la ruta pedida, que cambia con el id; el resto de la respuesta debe ser idéntico.
const sinInstancia = (cuerpo: Record<string, unknown>): Record<string, unknown> => {
  const { instance: _instancia, ...resto } = cuerpo;
  return resto;
};

const idsDe = (filas: { id: string }[]): string[] => filas.map((fila) => fila.id);

describe.skipIf(!URL_BASE_DE_PRUEBA)("Operación del empleado en su negocio (AUT-040)", () => {
  let a: Lado;
  let b: Lado;
  let idJugador: string;
  // Cancha propia que acompaña a la del caso en los pedidos de bloqueo (RES-041).
  let idCanchaFija: string;
  // Aparte de la anterior: si el filtro fallara, esta se mudaría de complejo y no debe afectar a otros casos.
  let idCanchaQueSeMuda: string;

  const crearUsuario = async (
    role: "JUGADOR" | "DUENO" | "EMPLEADO",
    negocioId: string | null,
    permisos: PermisoEmpleado[] = role === "EMPLEADO" ? ACCESOS_INICIALES : [],
  ): Promise<string> => {
    const usuario = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Prueba",
        lastName: "Operacion",
        phone: "1155550000",
        role,
        negocioId,
        permisos,
      },
    });
    return usuario.id;
  };

  const conToken = (rol: "DUENO" | "EMPLEADO", userId: string, negocioId: string): Autorizacion => ({
    Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba(rol, userId, negocioId))}`,
  });

  const crearLado = async (): Promise<Lado> => {
    const negocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    const { id: idComplejo } = await prisma.complex.create({
      data: { name: "Complejo", address: "Calle 1", negocioId: negocio.id, depositPercent: 40 },
    });
    const idDueno = await crearUsuario("DUENO", negocio.id);
    const idEmpleado = await crearUsuario("EMPLEADO", negocio.id);
    return {
      negocio,
      idComplejo,
      idDueno,
      idEmpleado,
      dueno: conToken("DUENO", idDueno, negocio.id),
      empleado: conToken("EMPLEADO", idEmpleado, negocio.id),
    };
  };

  // Una cancha por recurso: así ningún caso ocupa el turno de otro. Sin filas rige el horario por defecto.
  const crearCancha = async (lado: Lado): Promise<string> => {
    const cancha = await prisma.court.create({
      data: {
        complexId: lado.idComplejo,
        name: `Cancha ${randomUUID().slice(0, 6)}`,
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      },
    });
    return cancha.id;
  };

  const crearReserva = async (
    lado: Lado,
    estado: "CONFIRMED" | "COMPLETED" = "CONFIRMED",
    cobrada = false,
  ): Promise<string> => {
    const reserva = await prisma.booking.create({
      data: {
        userId: idJugador,
        courtId: await crearCancha(lado),
        negocioId: lado.negocio.id,
        startTime: hora(DIA, 10),
        endTime: hora(DIA, 11),
        totalPrice: 1000,
        status: estado,
        politicaCobro: "EN_EL_LUGAR",
        ...(cobrada ? { medioCobroLugar: "EFECTIVO" as const, cobradoEnLugarEn: new Date() } : {}),
      },
    });
    return reserva.id;
  };

  const crearBloqueo = async (lado: Lado, serieId: string | null = null): Promise<string> => {
    const courtId = await crearCancha(lado);
    // Con serie son dos lunes seguidos, para que "esta y las siguientes" libere más de uno.
    const dias = serieId ? [DIA, "2033-03-14"] : [DIA];
    const ids: string[] = [];
    for (const dia of dias) {
      const bloqueo = await prisma.booking.create({
        data: {
          userId: lado.idDueno,
          courtId,
          negocioId: lado.negocio.id,
          startTime: hora(dia, 12),
          endTime: hora(dia, 13),
          totalPrice: 0,
          status: "BLOCKED",
          serieId,
        },
      });
      ids.push(bloqueo.id);
    }
    return ids[0];
  };

  // Todo lo que pertenece a un negocio, leído de la base: cualquier escritura ajena cambia la foto.
  const fotoDe = (lado: Lado) =>
    prisma.negocio.findUniqueOrThrow({
      where: { id: lado.negocio.id },
      include: {
        complejos: {
          orderBy: { id: "asc" },
          include: {
            courts: {
              orderBy: { id: "asc" },
              include: { schedules: { orderBy: { dayOfWeek: "asc" } } },
            },
          },
        },
        reservas: { orderBy: { id: "asc" }, include: { payments: true } },
        usuarios: { orderBy: { id: "asc" } },
      },
    });

  const reservaEnBase = (id: string) => prisma.booking.findUniqueOrThrow({ where: { id } });

  const pedidoDeBloqueo = (idsCanchas: string[], horaInicio = "10:00") => ({
    fecha: DIA,
    turnos: idsCanchas.map((idCancha) => ({ idCancha, horaInicio })),
  });

  const agenda = async (token: Autorizacion) => {
    const respuesta = await request(app).get(`${RUTA_RESERVAS}/daily?date=${DIA}`).set(token);
    expect(respuesta.status).toBe(200);
    return respuesta.body as { id: string; status: string; userId: string; nota: string | null }[];
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    obtenerPago.mockResolvedValue({ status: "approved" });
    reembolsarPago.mockResolvedValue({ id: 1 });
    a = await crearLado();
    b = await crearLado();
    conectarNegocioFalso(a.negocio.id);
    conectarNegocioFalso(b.negocio.id);
    idJugador = await crearUsuario("JUGADOR", null);
    idCanchaFija = await crearCancha(a);
    idCanchaQueSeMuda = await crearCancha(a);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    for (const lado of [a, b]) {
      if (lado) await borrarNegocioDePrueba(lado.negocio.id);
    }
    if (idJugador) await prisma.user.delete({ where: { id: idJugador } });
  });

  it("las 15 rutas del personal responden 2xx sobre su negocio (CAN-011, CAN-016, ADM-008, RES-016)", async () => {
    const pedir = () => request(app);
    const token = a.empleado;
    const estados: [string, number][] = [];
    const anotar = (ruta: string, respuesta: request.Response) => {
      estados.push([ruta, respuesta.status]);
      return respuesta.body;
    };

    const cancha = anotar(
      "POST courts",
      await pedir().post(`${RUTA_ADMIN}/courts`).set(token).send({
        complexId: a.idComplejo,
        name: "Cancha del empleado",
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      }),
    ) as { id: string };
    anotar("PATCH courts/:id", await pedir().patch(`${RUTA_ADMIN}/courts/${cancha.id}`).set(token).send({ pricePerSlot: 1500 }));
    anotar(
      "PUT courts/:id/horarios",
      await pedir().put(`${RUTA_ADMIN}/courts/${cancha.id}/horarios`).set(token).send({ schedules: semana() }),
    );
    anotar("GET complexes", await pedir().get(`${RUTA_ADMIN}/complexes`).set(token));
    anotar("GET negocio", await pedir().get(`${RUTA_ADMIN}/negocio`).set(token));

    const reserva = anotar(
      "POST create",
      await pedir().post(`${RUTA_RESERVAS}/create`).set(token).send(turno(cancha.id, 10)),
    ) as { id: string };
    const rutaCobro = `${RUTA_RESERVAS}/${reserva.id}/cobro`;
    anotar("PUT cobro", await pedir().put(rutaCobro).set(token).send({ medio: "EFECTIVO" }));
    anotar("DELETE cobro", await pedir().delete(rutaCobro).set(token));
    anotar("PATCH status", await pedir().patch(`${RUTA_RESERVAS}/${reserva.id}/status`).set(token).send({ status: "COMPLETED" }));
    anotar("GET daily", await pedir().get(`${RUTA_RESERVAS}/daily?date=${DIA}`).set(token));
    anotar("GET all", await pedir().get(`${RUTA_RESERVAS}/all?courtId=${cancha.id}`).set(token));

    // Dos turnos por dos semanas: una serie de cuatro bloqueos.
    const pedido = {
      ...pedidoDeBloqueo([cancha.id], "14:00"),
      turnos: ["14:00", "15:00"].map((horaInicio) => ({ idCancha: cancha.id, horaInicio })),
      repeticion: { tipo: "SEMANAL", cantidad: 2 },
    };
    anotar("POST vista-previa", await pedir().post(`${RUTA_BLOQUEOS}/vista-previa`).set(token).send(pedido));
    const { creados } = anotar("POST bloqueos", await pedir().post(RUTA_BLOQUEOS).set(token).send(pedido)) as {
      creados: { id: string }[];
    };
    expect(creados).toHaveLength(4);
    // La respuesta viene ordenada por inicio: [0] es el primer turno de las 14 y [1] el de las 15.
    const porTurno = anotar("DELETE bloqueo", await pedir().delete(`${RUTA_BLOQUEOS}/${creados[0].id}`).set(token));
    const porSerie = anotar("DELETE serie", await pedir().delete(`${RUTA_BLOQUEOS}/${creados[1].id}/serie`).set(token));
    expect([porTurno, porSerie]).toEqual([{ liberados: 1 }, { liberados: 2 }]);

    expect(estados).toEqual([
      ["POST courts", 201],
      ["PATCH courts/:id", 200],
      ["PUT courts/:id/horarios", 200],
      ["GET complexes", 200],
      ["GET negocio", 200],
      ["POST create", 201],
      ["PUT cobro", 200],
      ["DELETE cobro", 200],
      ["PATCH status", 200],
      ["GET daily", 200],
      ["GET all", 200],
      ["POST vista-previa", 200],
      ["POST bloqueos", 201],
      ["DELETE bloqueo", 200],
      ["DELETE serie", 200],
    ]);

    // Desactivar la cancha también es del personal; queda listada como inactiva (CAN-011, CAN-016).
    const baja = await pedir().patch(`${RUTA_ADMIN}/courts/${cancha.id}`).set(token).send({ isActive: false });
    expect(baja.status).toBe(200);
    const complejos = await pedir().get(`${RUTA_ADMIN}/complexes`).set(token);
    expect(complejos.body[0].courts).toContainEqual(
      expect.objectContaining({ id: cancha.id, isActive: false, reservasFuturas: 0 }),
    );
  });

  const casos: CasoConId[] = [
    {
      ruta: "POST courts (complexId)",
      estado: 404,
      detalle: "El complejo especificado no existe",
      exito: 201,
      preparar: async (lado) => lado.idComplejo,
      pedir: (complexId) =>
        request(app)
          .post(`${RUTA_ADMIN}/courts`)
          .set(a.empleado)
          .send({ complexId, name: "Cancha nueva", sport: "pádel", surface: "CEMENTO", pricePerSlot: 1000 }),
    },
    {
      ruta: "PATCH courts/:id",
      estado: 404,
      detalle: "Cancha no encontrada",
      exito: 200,
      preparar: (lado) => crearCancha(lado),
      pedir: (id) => request(app).patch(`${RUTA_ADMIN}/courts/${id}`).set(a.empleado).send({ name: "Renombrada" }),
    },
    {
      ruta: "PATCH courts/:id (complexId del cuerpo)",
      estado: 404,
      detalle: "El complejo especificado no existe",
      exito: 200,
      preparar: async (lado) => lado.idComplejo,
      pedir: (complexId) =>
        request(app).patch(`${RUTA_ADMIN}/courts/${idCanchaQueSeMuda}`).set(a.empleado).send({ complexId }),
    },
    {
      ruta: "PUT courts/:id/horarios",
      estado: 404,
      detalle: "Cancha no encontrada",
      exito: 200,
      preparar: (lado) => crearCancha(lado),
      pedir: (id) =>
        request(app).put(`${RUTA_ADMIN}/courts/${id}/horarios`).set(a.empleado).send({ schedules: semana() }),
    },
    {
      ruta: "GET all?courtId",
      estado: 404,
      detalle: "Cancha no encontrada",
      exito: 200,
      preparar: (lado) => crearCancha(lado),
      pedir: (id) => request(app).get(`${RUTA_RESERVAS}/all?courtId=${id}`).set(a.empleado),
    },
    {
      ruta: "POST create (courtId)",
      estado: 400,
      detalle: "La cancha no existe.",
      exito: 201,
      preparar: (lado) => crearCancha(lado),
      pedir: (courtId) => request(app).post(`${RUTA_RESERVAS}/create`).set(a.empleado).send(turno(courtId, 10)),
    },
    {
      ruta: "PATCH :id/status",
      estado: 404,
      detalle: "Reserva no encontrada.",
      exito: 200,
      preparar: (lado) => crearReserva(lado),
      pedir: (id) =>
        request(app).patch(`${RUTA_RESERVAS}/${id}/status`).set(a.empleado).send({ status: "CANCELLED" }),
    },
    {
      ruta: "PUT :id/cobro",
      estado: 404,
      detalle: "Reserva no encontrada.",
      exito: 200,
      preparar: (lado) => crearReserva(lado),
      pedir: (id) => request(app).put(`${RUTA_RESERVAS}/${id}/cobro`).set(a.empleado).send({ medio: "EFECTIVO" }),
    },
    {
      ruta: "DELETE :id/cobro",
      estado: 404,
      detalle: "Reserva no encontrada.",
      exito: 200,
      preparar: (lado) => crearReserva(lado, "CONFIRMED", true),
      pedir: (id) => request(app).delete(`${RUTA_RESERVAS}/${id}/cobro`).set(a.empleado),
    },
    {
      ruta: "POST bloqueos/vista-previa (junto a una cancha propia)",
      estado: 404,
      detalle: "Cancha no encontrada",
      exito: 200,
      preparar: (lado) => crearCancha(lado),
      pedir: (id) =>
        request(app)
          .post(`${RUTA_BLOQUEOS}/vista-previa`)
          .set(a.empleado)
          .send(pedidoDeBloqueo([idCanchaFija, id])),
    },
    {
      ruta: "POST bloqueos (junto a una cancha propia)",
      estado: 404,
      detalle: "Cancha no encontrada",
      exito: 201,
      preparar: (lado) => crearCancha(lado),
      pedir: (id) =>
        request(app).post(RUTA_BLOQUEOS).set(a.empleado).send(pedidoDeBloqueo([idCanchaFija, id])),
    },
    {
      ruta: "DELETE bloqueos/:id",
      estado: 404,
      detalle: "Bloqueo no encontrado.",
      exito: 200,
      preparar: (lado) => crearBloqueo(lado),
      pedir: (id) => request(app).delete(`${RUTA_BLOQUEOS}/${id}`).set(a.empleado),
    },
    {
      ruta: "DELETE bloqueos/:id/serie",
      estado: 404,
      detalle: "Bloqueo no encontrado.",
      exito: 200,
      preparar: (lado) => crearBloqueo(lado, randomUUID()),
      pedir: (id) => request(app).delete(`${RUTA_BLOQUEOS}/${id}/serie`).set(a.empleado),
    },
  ];

  it.each(casos)(
    "$ruta: un id de otro negocio responde igual que uno inexistente y nada cambia (NEG-010)",
    async ({ preparar, pedir, estado, detalle, exito }) => {
      const idAjeno = await preparar(b);
      const idPropio = await preparar(a);
      const antes = [await fotoDe(a), await fotoDe(b)];

      const ajeno = await pedir(idAjeno);
      const inexistente = await pedir(randomUUID());

      expect(ajeno.status).toBe(estado);
      expect(ajeno.body.detail).toBe(detalle);
      expect(inexistente.status).toBe(estado);
      expect(sinInstancia(ajeno.body)).toEqual(sinInstancia(inexistente.body));
      expect([await fotoDe(a), await fotoDe(b)]).toEqual(antes);

      // Control: el mismo pedido con un recurso propio funciona, así que el rechazo se debe al id.
      expect((await pedir(idPropio)).status).toBe(exito);
    },
  );

  it("las listas sin id solo traen datos del propio negocio (CAN-016, ADM-008, ADM-019, ADM-052, RES-013)", async () => {
    const [propia, ajena] = [await crearReserva(a), await crearReserva(b)];
    await crearBloqueo(b);
    const consultar = async (ruta: string) => {
      const respuesta = await request(app).get(ruta).set(a.empleado);
      expect(respuesta.status).toBe(200);
      return respuesta.body;
    };

    const complejos = (await consultar(`${RUTA_ADMIN}/complexes`)) as { id: string }[];
    expect(idsDe(complejos)).toEqual([a.idComplejo]);

    const idsDeB = (await fotoDe(b)).reservas.map((reserva) => reserva.id);
    expect(idsDeB).toContain(ajena);
    for (const consulta of [`daily?date=${DIA}`, "all", `all?date=${DIA}`, `all?month=${MES}`]) {
      const ids = idsDe(await consultar(`${RUTA_RESERVAS}/${consulta}`));
      expect(ids).toContain(propia);
      expect(ids.filter((id) => idsDeB.includes(id))).toEqual([]);
    }

    // El negocio sale del token: pedir el de B por consulta no tiene efecto.
    const negocio = await consultar(`${RUTA_ADMIN}/negocio?negocioId=${b.negocio.id}&slug=${b.negocio.slug}`);
    expect(negocio).toEqual({
      nombre: `Negocio ${a.negocio.slug}`,
      slug: a.negocio.slug,
      direccionesAnteriores: [],
      tema: "oscuro",
      suspendido: false,
    });
  });

  it("la carga y el bloqueo quedan a nombre del empleado y el dueño los ve (RES-016, RES-043)", async () => {
    const courtId = await crearCancha(a);

    const carga = await request(app).post(`${RUTA_RESERVAS}/create`).set(a.empleado).send(turno(courtId, 10));
    const bloqueo = await request(app)
      .post(RUTA_BLOQUEOS)
      .set(a.empleado)
      .send({ ...pedidoDeBloqueo([courtId], "11:00"), nota: "Mantenimiento" });

    expect(carga.status).toBe(201);
    expect(bloqueo.status).toBe(201);
    expect(await reservaEnBase(carga.body.id)).toMatchObject({
      userId: a.idEmpleado,
      negocioId: a.negocio.id,
      status: "CONFIRMED",
    });
    const idBloqueo = bloqueo.body.creados[0].id as string;
    expect(await reservaEnBase(idBloqueo)).toMatchObject({ userId: a.idEmpleado, status: "BLOCKED" });

    expect(await agenda(a.dueno)).toContainEqual(
      expect.objectContaining({ id: idBloqueo, status: "BLOCKED", userId: a.idEmpleado, nota: "Mantenimiento" }),
    );
    // El bloqueo está en la agenda, pero no en el historial (ADM-008).
    const historial = await request(app).get(`${RUTA_RESERVAS}/all?courtId=${courtId}`).set(a.empleado);
    expect(idsDe(historial.body)).toEqual([carga.body.id]);
  });

  it.each([
    ["el dueño", "el empleado", "dueno", "empleado"],
    ["el empleado", "el dueño", "empleado", "dueno"],
  ] as const)(
    "un bloqueo creado por %s lo libera %s, por turno y por serie (RES-044)",
    async (_quienCrea, _quienLibera, creador, liberador) => {
      const courtId = await crearCancha(a);
      const creacion = await request(app)
        .post(RUTA_BLOQUEOS)
        .set(a[creador])
        .send({ ...pedidoDeBloqueo([courtId]), repeticion: { tipo: "DIARIA", cantidad: 3 } });
      expect(creacion.status).toBe(201);
      const [primero, segundo] = idsDe(creacion.body.creados);

      const porTurno = await request(app).delete(`${RUTA_BLOQUEOS}/${primero}`).set(a[liberador]);
      const porSerie = await request(app).delete(`${RUTA_BLOQUEOS}/${segundo}/serie`).set(a[liberador]);

      expect([porTurno.status, porTurno.body]).toEqual([200, { liberados: 1 }]);
      expect([porSerie.status, porSerie.body]).toEqual([200, { liberados: 2 }]);
      expect(await prisma.booking.count({ where: { courtId } })).toBe(0);
    },
  );

  it("desmarca un turno jugado sin tocar el cobro, el monto ni el horario (RES-014)", async () => {
    const id = await crearReserva(a, "COMPLETED", true);
    const antes = await reservaEnBase(id);

    const respuesta = await request(app)
      .patch(`${RUTA_RESERVAS}/${id}/status`)
      .set(a.empleado)
      .send({ status: "CONFIRMED" });

    expect(respuesta.status).toBe(200);
    expect(await reservaEnBase(id)).toEqual({ ...antes, status: "CONFIRMED", updatedAt: expect.any(Date) });
  });

  it("la vista previa informa los turnos ocupados y no crea nada (RES-042)", async () => {
    const courtId = await crearCancha(a);
    await request(app).post(`${RUTA_RESERVAS}/create`).set(a.dueno).send(turno(courtId, 10)).expect(201);

    const respuesta = await request(app)
      .post(`${RUTA_BLOQUEOS}/vista-previa`)
      .set(a.empleado)
      .send({
        fecha: DIA,
        turnos: ["10:00", "11:00"].map((horaInicio) => ({ idCancha: courtId, horaInicio })),
      });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toEqual({
      aBloquear: 1,
      omitidos: [{ idCancha: courtId, fecha: DIA, horaInicio: "10:00", motivo: "OCUPADO_POR_RESERVA" }],
    });
    expect(await prisma.booking.count({ where: { courtId } })).toBe(1);
  });

  it("'Mis reservas' del empleado trae sus cargas y ningún bloqueo (RES-045)", async () => {
    const idEmpleado = await crearUsuario("EMPLEADO", a.negocio.id);
    const token = conToken("EMPLEADO", idEmpleado, a.negocio.id);
    const courtId = await crearCancha(a);
    const carga = await request(app).post(`${RUTA_RESERVAS}/create`).set(token).send(turno(courtId, 10));
    await request(app).post(RUTA_BLOQUEOS).set(token).send(pedidoDeBloqueo([courtId], "11:00")).expect(201);

    const respuesta = await request(app).get("/api/v1/bookings/my-bookings").set(token);

    expect(respuesta.status).toBe(200);
    expect(idsDe(respuesta.body)).toEqual([carga.body.id]);
  });

  it("recibe 403 en la seña, las métricas y la edición del negocio, sin cambios (ADM-054, AUT-040)", async () => {
    const antes = await fotoDe(a);
    const rutaSena = `${RUTA_ADMIN}/complexes/${a.idComplejo}/deposit-percent`;

    const respuestas = [
      await request(app).get(rutaSena).set(a.empleado),
      await request(app).patch(rutaSena).set(a.empleado).send({ depositPercent: 90 }),
      await request(app).get(`${RUTA_ADMIN}/metrics?startDate=${DIA}&endDate=${DIA}`).set(a.empleado),
      await request(app).patch(`${RUTA_ADMIN}/negocio`).set(a.empleado).send({ nombre: "Otro nombre" }),
    ];

    expect(respuestas.map((r) => [r.status, r.body.detail])).toEqual(
      Array.from({ length: 4 }, () => [403, MENSAJE_PROHIBIDO]),
    );
    expect(await fotoDe(a)).toEqual(antes);
  });

  it("consulta y edita su propio perfil, sin cambiar de rol ni de negocio (AUT-032, AUT-033)", async () => {
    const consulta = await request(app).get("/api/v1/perfil").set(a.empleado);
    const edicion = await request(app).patch("/api/v1/perfil").set(a.empleado).send({
      firstName: "  Ana  ",
      lastName: "Pérez",
      phone: "+54 9 11 5555-1234",
      role: "DUENO",
      negocioId: b.negocio.id,
    });

    const perfil = {
      id: a.idEmpleado,
      role: "EMPLEADO",
      email: expect.any(String),
      permisos: ACCESOS_INICIALES,
    };
    expect(consulta.status).toBe(200);
    expect(consulta.body).toEqual({ ...perfil, firstName: "Prueba", lastName: "Operacion", phone: "1155550000" });
    expect(edicion.status).toBe(200);
    expect(edicion.body).toEqual({ ...perfil, firstName: "Ana", lastName: "Pérez", phone: "5491155551234" });
    expect(await prisma.user.findUniqueOrThrow({ where: { id: a.idEmpleado } })).toMatchObject({
      role: "EMPLEADO",
      negocioId: a.negocio.id,
    });
  });

  describe("accesos del empleado (AUT-040, AUT-042)", () => {
    const empleadoCon = async (lado: Lado, permisos: PermisoEmpleado[]) => {
      const id = await crearUsuario("EMPLEADO", lado.negocio.id, permisos);
      return { id, token: conToken("EMPLEADO", id, lado.negocio.id) };
    };

    // Un pago a devolver, sobre una reserva propia del negocio.
    const crearPago = async (lado: Lado): Promise<string> => {
      const pago = await prisma.bookingPayment.create({
        data: {
          bookingId: await crearReserva(lado),
          mpPaymentId: String(randomInt(1_000_000_000, 9_999_999_999)),
          amount: 300,
          isValid: false,
          refundReason: "DUPLICATE_PAYMENT",
        },
      });
      return pago.id;
    };

    const rutaReembolso = (idPago: string) => `/api/v1/payments/admin/payments/${idPago}/refund`;

    const estadosDe = async (pedidos: request.Test[]): Promise<number[]> => {
      const estados: number[] = [];
      // De a uno: varios pedidos escriben sobre el mismo recurso.
      for (const pedido of pedidos) {
        estados.push((await pedido).status);
      }
      return estados;
    };

    it("sin accesos opera la agenda, los turnos y su perfil, y recibe 403 en lo demás sin cambios", async () => {
      const { token } = await empleadoCon(a, []);
      const courtId = await crearCancha(a);
      const carga = await request(app).post(`${RUTA_RESERVAS}/create`).set(token).send(turno(courtId, 10));
      expect(carga.status).toBe(201);
      const cambiar = (status: string) =>
        request(app).patch(`${RUTA_RESERVAS}/${carga.body.id}/status`).set(token).send({ status });

      expect(
        await estadosDe([
          request(app).get(`${RUTA_RESERVAS}/daily?date=${DIA}`).set(token),
          cambiar("COMPLETED"),
          cambiar("CONFIRMED"),
          cambiar("CANCELLED"),
          request(app).get(`${RUTA_ADMIN}/complexes`).set(token),
          request(app).get(`${RUTA_ADMIN}/negocio`).set(token),
          request(app).get("/api/v1/perfil").set(token),
          request(app)
            .patch("/api/v1/perfil")
            .set(token)
            .send({ firstName: "Sin", lastName: "Accesos", phone: "5491155551234" }),
        ]),
      ).toEqual(Array.from({ length: 8 }, () => 200));

      // Con recursos propios y reales: el rechazo se debe al acceso y no a los datos.
      const reserva = await crearReserva(a, "CONFIRMED", true);
      const bloqueo = await crearBloqueo(a, randomUUID());
      const idPago = await crearPago(a);
      const libre = await crearCancha(a);
      obtenerPago.mockClear();
      reembolsarPago.mockClear();
      const antes = [await fotoDe(a), await fotoDe(b)];
      const negados = [
        request(app)
          .post(`${RUTA_ADMIN}/courts`)
          .set(token)
          .send({ complexId: a.idComplejo, name: "Cancha negada", sport: "pádel", surface: "CEMENTO", pricePerSlot: 1000 }),
        request(app).patch(`${RUTA_ADMIN}/courts/${libre}`).set(token).send({ pricePerSlot: 1500 }),
        request(app).put(`${RUTA_ADMIN}/courts/${libre}/horarios`).set(token).send({ schedules: semana() }),
        request(app).get(`${RUTA_RESERVAS}/all`).set(token),
        request(app).put(`${RUTA_RESERVAS}/${reserva}/cobro`).set(token).send({ medio: "EFECTIVO" }),
        request(app).delete(`${RUTA_RESERVAS}/${reserva}/cobro`).set(token),
        request(app).post(`${RUTA_BLOQUEOS}/vista-previa`).set(token).send(pedidoDeBloqueo([libre])),
        request(app).post(RUTA_BLOQUEOS).set(token).send(pedidoDeBloqueo([libre])),
        request(app).delete(`${RUTA_BLOQUEOS}/${bloqueo}`).set(token),
        request(app).delete(`${RUTA_BLOQUEOS}/${bloqueo}/serie`).set(token),
        request(app).get(`${RUTA_ADMIN}/metrics?startDate=${DIA}&endDate=${DIA}`).set(token),
        request(app).get(`${RUTA_ADMIN}/recaudacion?startDate=${DIA}&endDate=${DIA}`).set(token),
        request(app).get(`${RUTA_ADMIN}/ocupacion?startDate=${DIA}&endDate=${DIA}`).set(token),
        request(app).post(rutaReembolso(idPago)).set(token),
      ];
      for (const pedido of negados) {
        const respuesta = await pedido;
        expect([respuesta.status, respuesta.body.detail]).toEqual([403, MENSAJE_PROHIBIDO]);
      }
      expect([await fotoDe(a), await fotoDe(b)]).toEqual(antes);
      expect(obtenerPago).not.toHaveBeenCalled();
      expect(reembolsarPago).not.toHaveBeenCalled();
    });

    it("con solo ADMINISTRAR_CANCHAS crea, edita y cambia horarios", async () => {
      const { token } = await empleadoCon(a, ["ADMINISTRAR_CANCHAS"]);
      const alta = await request(app)
        .post(`${RUTA_ADMIN}/courts`)
        .set(token)
        .send({ complexId: a.idComplejo, name: "Cancha con acceso", sport: "pádel", surface: "CEMENTO", pricePerSlot: 1000 });

      expect(alta.status).toBe(201);
      expect(
        await estadosDe([
          request(app).patch(`${RUTA_ADMIN}/courts/${alta.body.id}`).set(token).send({ pricePerSlot: 1500 }),
          request(app).put(`${RUTA_ADMIN}/courts/${alta.body.id}/horarios`).set(token).send({ schedules: semana() }),
        ]),
      ).toEqual([200, 200]);
    });

    it("con solo COBRAR registra y borra el cobro", async () => {
      const { token } = await empleadoCon(a, ["COBRAR"]);
      const ruta = `${RUTA_RESERVAS}/${await crearReserva(a)}/cobro`;

      expect(
        await estadosDe([
          request(app).put(ruta).set(token).send({ medio: "EFECTIVO" }),
          request(app).delete(ruta).set(token),
        ]),
      ).toEqual([200, 200]);
    });

    it("con solo BLOQUEAR_TURNOS ve la vista previa, bloquea y libera", async () => {
      const { token } = await empleadoCon(a, ["BLOQUEAR_TURNOS"]);
      const pedido = {
        ...pedidoDeBloqueo([await crearCancha(a)]),
        repeticion: { tipo: "DIARIA", cantidad: 3 },
      };

      const vista = await request(app).post(`${RUTA_BLOQUEOS}/vista-previa`).set(token).send(pedido);
      const creacion = await request(app).post(RUTA_BLOQUEOS).set(token).send(pedido);

      expect([vista.status, creacion.status]).toEqual([200, 201]);
      const [primero, segundo] = idsDe(creacion.body.creados);
      expect(
        await estadosDe([
          request(app).delete(`${RUTA_BLOQUEOS}/${primero}`).set(token),
          request(app).delete(`${RUTA_BLOQUEOS}/${segundo}/serie`).set(token),
        ]),
      ).toEqual([200, 200]);
    });

    it("con solo VER_RESERVAS ve el historial de su negocio", async () => {
      const { token } = await empleadoCon(a, ["VER_RESERVAS"]);
      const [propia, ajena] = [await crearReserva(a), await crearReserva(b)];

      const respuesta = await request(app).get(`${RUTA_RESERVAS}/all`).set(token);

      expect(respuesta.status).toBe(200);
      expect(idsDe(respuesta.body)).toContain(propia);
      expect(idsDe(respuesta.body)).not.toContain(ajena);
    });

    it("con solo VER_ESTADISTICAS ve métricas, recaudación y ocupación de su negocio (ADM-002, ADM-026, ADM-036)", async () => {
      // Negocios nuevos: los montos esperados no dependen de lo que cargaron los demás casos.
      const x = await crearLado();
      const y = await crearLado();
      try {
        const desde = fechaDelNegocio(new Date());
        const propia = await crearReserva(x, "CONFIRMED", true);
        const ajena = await crearReserva(y, "CONFIRMED", true);
        await prisma.booking.update({ where: { id: ajena }, data: { totalPrice: 7000 } });
        const hasta = fechaDelNegocio(new Date());
        const { token } = await empleadoCon(x, ["VER_ESTADISTICAS"]);
        const consultar = async (ruta: string) => {
          const respuesta = await request(app).get(ruta).set(token);
          expect(respuesta.status).toBe(200);
          return respuesta.body;
        };

        const metricas = await consultar(`${RUTA_ADMIN}/metrics?startDate=${desde}&endDate=${hasta}`);
        const recaudacion = await consultar(`${RUTA_ADMIN}/recaudacion?startDate=${desde}&endDate=${hasta}`);
        const ocupacion = await consultar(`${RUTA_ADMIN}/ocupacion?startDate=${DIA}&endDate=${DIA}`);

        expect(metricas.summary).toMatchObject({ totalBookings: 1, totalRevenueARS: 1000 });
        expect(idsDe(metricas.details)).toEqual([propia]);
        expect(recaudacion.total).toEqual({ enLinea: 0, enLugar: 1000, devuelto: 0, neto: 1000 });
        const { courtId } = await reservaEnBase(propia);
        const { courtId: canchaAjena } = await reservaEnBase(ajena);
        expect(JSON.stringify(ocupacion.porCancha)).toContain(courtId);
        expect(JSON.stringify(ocupacion)).not.toContain(canchaAjena);
      } finally {
        await borrarNegocioDePrueba(x.negocio.id);
        await borrarNegocioDePrueba(y.negocio.id);
      }
    });

    it("con REEMBOLSAR devuelve un pago de su negocio (ADM-017)", async () => {
      const { token } = await empleadoCon(a, ["VER_RESERVAS", "REEMBOLSAR"]);
      const idPago = await crearPago(a);
      reembolsarPago.mockClear();

      const respuesta = await request(app).post(rutaReembolso(idPago)).set(token);

      expect(respuesta.status).toBe(200);
      expect(reembolsarPago).toHaveBeenCalledTimes(1);
      expect((await prisma.bookingPayment.findUniqueOrThrow({ where: { id: idPago } })).refundedAt).toBeInstanceOf(Date);
    });

    it("el reembolso de un pago de otro negocio responde 404, sin llamar a Mercado Pago (NEG-010)", async () => {
      const { token } = await empleadoCon(a, ["VER_RESERVAS", "REEMBOLSAR"]);
      const idAjeno = await crearPago(b);
      obtenerPago.mockClear();
      reembolsarPago.mockClear();
      const antes = [await fotoDe(a), await fotoDe(b)];

      const ajeno = await request(app).post(rutaReembolso(idAjeno)).set(token);
      const inexistente = await request(app).post(rutaReembolso(randomUUID())).set(token);

      expect([ajeno.status, ajeno.body.detail]).toEqual([404, "Pago no encontrado."]);
      expect(inexistente.status).toBe(404);
      expect(sinInstancia(ajeno.body)).toEqual(sinInstancia(inexistente.body));
      expect([await fotoDe(a), await fotoDe(b)]).toEqual(antes);
      expect(obtenerPago).not.toHaveBeenCalled();
      expect(reembolsarPago).not.toHaveBeenCalled();
    });

    it("un cambio de accesos rige en el pedido siguiente, con el mismo token y sin cerrar la sesión", async () => {
      const { id, token } = await empleadoCon(a, ["COBRAR"]);
      const refreshToken = generarToken();
      await prisma.sesionUsuario.create({
        data: {
          usuarioId: id,
          venceEn: new Date(Date.now() + 60 * 60 * 1000),
          tokens: { create: { hashToken: hashearToken(refreshToken) } },
        },
      });
      const idReserva = await crearReserva(a);
      const cobrar = () =>
        request(app).put(`${RUTA_RESERVAS}/${idReserva}/cobro`).set(token).send({ medio: "EFECTIVO" });
      const historial = () => request(app).get(`${RUTA_RESERVAS}/all`).set(token);
      const darAccesos = (permisos: PermisoEmpleado[]) => prisma.user.update({ where: { id }, data: { permisos } });
      expect((await historial()).status).toBe(403);

      await darAccesos(["VER_RESERVAS"]);
      const antes = await reservaEnBase(idReserva);
      const cobro = await cobrar();

      expect([cobro.status, cobro.body.detail]).toEqual([403, MENSAJE_PROHIBIDO]);
      expect(await reservaEnBase(idReserva)).toEqual(antes);
      expect((await historial()).status).toBe(200);

      await darAccesos(["COBRAR"]);
      expect((await cobrar()).status).toBe(200);
      expect((await historial()).status).toBe(403);

      expect((await request(app).post("/api/v1/auth/refresh").send({ refreshToken })).status).toBe(200);
    });

    it("el cliente tipado devuelve los accesos como textos y en el orden guardado (Prisma 5.22)", async () => {
      // Orden distinto al del enum, para distinguir "conserva el orden" de "ordena por el enum".
      const { id } = await empleadoCon(a, ["REEMBOLSAR", "COBRAR", "VER_RESERVAS"]);

      const cuenta = await prisma.user.findUniqueOrThrow({ where: { id }, select: { permisos: true } });

      expect(cuenta.permisos).toStrictEqual(["REEMBOLSAR", "COBRAR", "VER_RESERVAS"]);
    });
  });
});
