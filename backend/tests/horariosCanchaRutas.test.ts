import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { AdminService } from "../src/modules/admin/admin.service.js";
import type { HorariosDTO } from "../src/modules/admin/admin.dto.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Horario de una cancha desde el panel del dueño: `PUT /admin/courts/:id/horarios` (CAN-020), el aviso de
// reservas fuera del nuevo horario (CAN-021) y `schedules` en `GET /admin/complexes` (ADM-046), contra la
// base. Solo corre contra la base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";

const MENSAJE_SIETE_DIAS = "Se debe enviar el horario de los 7 días de la semana, uno por día.";
const MENSAJE_FORMATO_HORA = "La hora debe tener el formato HH:MM.";
const MENSAJE_HORA_MULTIPLO = "La hora debe ser múltiplo de 15 minutos.";
const MENSAJE_DURACION =
  "La duración del turno debe ser un múltiplo de 15 minutos entre 15 minutos y 4 horas.";
const MENSAJE_VENTANA_CORTA = "La ventana de apertura es más corta que la duración del turno.";
const MENSAJE_SUPERPOSICION = "El cierre no puede pasar de la apertura del día siguiente.";

interface Dia {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  slotDurationMinutes: number;
}

interface RespuestaHorarios {
  schedules: Dia[];
  reservasFueraDelHorario: number;
  bloqueosFueraDelHorario: number;
}

const hora = (texto: string) => new Date(`1970-01-01T${texto}:00.000Z`);

// Semana igual al horario por defecto (08:00 a 23:00 de a 60) con los cambios indicados por `dayOfWeek`.
const semana = (cambios: Record<number, Partial<Dia>> = {}): Dia[] =>
  [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    openTime: "08:00",
    closeTime: "23:00",
    slotDurationMinutes: 60,
    ...cambios[dayOfWeek],
  }));

// Lunes de 2031: dayOfWeek 1. Las reservas de prueba van en fechas lejanas para ser siempre futuras.
const LUNES = ["2031-03-03", "2031-03-10", "2031-03-17", "2031-03-24", "2031-03-31", "2031-04-07"];

describe.skipIf(!URL_BASE_DE_PRUEBA)("Horario de la cancha desde el panel del dueño (CAN-020, CAN-021, ADM-046)", () => {
  let negocioA: NegocioDePrueba;
  let negocioB: NegocioDePrueba;
  let idComplejoA: string;
  let idComplejoB: string;
  let idJugador: string;
  let idDueno: string;
  let tokenDueno: { Authorization: string };
  const idsUsuarios: string[] = [];

  const crearCancha = async (idComplejo: string, nombre: string, isActive = true): Promise<string> => {
    const cancha = await prisma.court.create({
      data: {
        complexId: idComplejo,
        name: nombre,
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
        isActive,
      },
    });
    return cancha.id;
  };

  const crearUsuario = async (rol: "JUGADOR" | "DUENO", idNegocio: string | null): Promise<string> => {
    const usuario = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Prueba",
        lastName: "Horarios",
        role: rol,
        negocioId: idNegocio,
      },
    });
    idsUsuarios.push(usuario.id);
    return usuario.id;
  };

  const conToken = (payload: Parameters<typeof firmarToken>[1]) => ({
    Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payload)}`,
  });

  const guardar = (idCancha: string, cuerpo: unknown, token = tokenDueno) =>
    request(app).put(`/api/v1/admin/courts/${idCancha}/horarios`).set(token).send(cuerpo as object);

  const filasGuardadas = async (idCancha: string) =>
    (await prisma.courtSchedule.findMany({ where: { courtId: idCancha }, orderBy: { dayOfWeek: "asc" } })).map(
      (fila) => ({
        dayOfWeek: fila.dayOfWeek,
        openTime: fila.openTime.toISOString().slice(11, 16),
        closeTime: fila.closeTime.toISOString().slice(11, 16),
        slotDurationMinutes: fila.slotDurationMinutes,
      }),
    );

  const crearReserva = (
    idCancha: string,
    fecha: string,
    desde: string,
    hasta: string,
    estado: "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "EXPIRED" = "CONFIRMED",
    expiresAt: Date | null = null,
  ) =>
    prisma.booking.create({
      data: {
        userId: idJugador,
        courtId: idCancha,
        negocioId: negocioA.id,
        startTime: new Date(`${fecha}T${desde}:00.000Z`),
        endTime: new Date(`${fecha}T${hasta}:00.000Z`),
        totalPrice: 1000,
        status: estado,
        expiresAt,
      },
    });

  // Bloqueo de turno (RES-045): `BLOCKED` del dueño, sin precio, con nota y serie opcionales.
  const crearBloqueo = (idCancha: string, fecha: string, desde: string, hasta: string, nota: string | null = null, serieId: string | null = null) =>
    prisma.booking.create({
      data: {
        userId: idDueno,
        courtId: idCancha,
        negocioId: negocioA.id,
        startTime: new Date(`${fecha}T${desde}:00.000Z`),
        endTime: new Date(`${fecha}T${hasta}:00.000Z`),
        totalPrice: 0,
        status: "BLOCKED",
        nota,
        serieId,
      },
    });

  const complejosDelPanel = async (token = tokenDueno) => {
    const respuesta = await request(app).get("/api/v1/admin/complexes").set(token);
    expect(respuesta.status).toBe(200);
    return respuesta.body as Array<{ id: string; courts: Array<{ id: string; schedules: Dia[] }> }>;
  };

  const horariosDelPanel = async (idCancha: string, token = tokenDueno) =>
    (await complejosDelPanel(token)).flatMap((c) => c.courts).find((c) => c.id === idCancha)?.schedules;

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    negocioA = await crearNegocioDePrueba("EN_EL_LUGAR");
    negocioB = await crearNegocioDePrueba("EN_EL_LUGAR");
    const complejoA = await prisma.complex.create({
      data: { name: "Complejo A", address: "Calle A", negocioId: negocioA.id, depositPercent: 30 },
    });
    const complejoB = await prisma.complex.create({
      data: { name: "Complejo B", address: "Calle B", negocioId: negocioB.id, depositPercent: 30 },
    });
    idComplejoA = complejoA.id;
    idComplejoB = complejoB.id;
    idJugador = await crearUsuario("JUGADOR", null);
    idDueno = await crearUsuario("DUENO", negocioA.id);
    tokenDueno = conToken(payloadDePrueba("DUENO", idDueno, negocioA.id));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    const canchas = { courtId: { in: (await prisma.court.findMany({ where: { complex: { negocioId: { in: [negocioA.id, negocioB.id] } } }, select: { id: true } })).map((c) => c.id) } };
    await prisma.courtSchedule.deleteMany({ where: canchas });
    await borrarNegocioDePrueba(negocioA.id);
    await borrarNegocioDePrueba(negocioB.id);
    await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
  });

  describe("PUT /admin/courts/:id/horarios (CAN-020)", () => {
    it("guarda los 7 días con 200, ordenados por dayOfWeek, y la disponibilidad lo refleja", async () => {
      const idCancha = await crearCancha(idComplejoA, "Guarda semana");
      // Cuerpo desordenado: el domingo (0) va al final y queda con apertura igual al cierre (cerrado).
      const cuerpo = semana({ 0: { openTime: "00:00", closeTime: "00:00" }, 1: { openTime: "10:00", closeTime: "13:00" } });
      const respuesta = await guardar(idCancha, { schedules: [...cuerpo.slice(1), cuerpo[0]] });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ schedules: cuerpo, reservasFueraDelHorario: 0, bloqueosFueraDelHorario: 0 });
      expect(await filasGuardadas(idCancha)).toEqual(cuerpo);

      const lunes = await request(app).get(
        `/api/v1/negocios/${negocioA.slug}/courts/${idCancha}/availability?date=${LUNES[0]}`,
      );
      expect(lunes.status).toBe(200);
      expect((lunes.body as { slots: unknown[] }).slots).toHaveLength(3);
      const domingo = await request(app).get(
        `/api/v1/negocios/${negocioA.slug}/courts/${idCancha}/availability?date=2031-03-02`,
      );
      expect((domingo.body as { slots: unknown[] }).slots).toHaveLength(0);
    });

    it("reemplaza el horario previo: quedan exactamente las 7 filas nuevas", async () => {
      const idCancha = await crearCancha(idComplejoA, "Reemplaza");
      await prisma.courtSchedule.create({
        data: { courtId: idCancha, dayOfWeek: 3, openTime: hora("09:00"), closeTime: hora("12:00"), slotDurationMinutes: 30 },
      });

      const respuesta = await guardar(idCancha, { schedules: semana() });

      expect(respuesta.status).toBe(200);
      expect(await filasGuardadas(idCancha)).toEqual(semana());
    });

    it("guarda un día cerrado como fila, sin turnos y sin aplicar el defecto", async () => {
      const idCancha = await crearCancha(idComplejoA, "Cerrado");
      await guardar(idCancha, { schedules: semana({ 1: { openTime: "08:00", closeTime: "08:00" } }) });

      const filas = await filasGuardadas(idCancha);
      expect(filas).toHaveLength(7);
      expect(filas.find((f) => f.dayOfWeek === 1)).toMatchObject({ openTime: "08:00", closeTime: "08:00" });
      const lunes = await request(app).get(
        `/api/v1/negocios/${negocioA.slug}/courts/${idCancha}/availability?date=${LUNES[0]}`,
      );
      expect((lunes.body as { slots: unknown[] }).slots).toHaveLength(0);
    });

    it.each<[string, Record<number, Partial<Dia>>]>([
      ["cierre pasada la medianoche", { 5: { openTime: "18:00", closeTime: "01:00" }, 6: { openTime: "18:00", closeTime: "23:00" } }],
      ["cierre 00:00", { 2: { openTime: "18:00", closeTime: "00:00" } }],
      ["cierre igual a la apertura del día siguiente", { 5: { openTime: "18:00", closeTime: "03:00" }, 6: { openTime: "03:00", closeTime: "23:00" } }],
      ["ventana igual a la duración", { 3: { openTime: "10:00", closeTime: "11:30", slotDurationMinutes: 90 } }],
    ])("acepta con 200: %s", async (_caso, cambios) => {
      const idCancha = await crearCancha(idComplejoA, "Válido");
      const respuesta = await guardar(idCancha, { schedules: semana(cambios) });

      expect(respuesta.status).toBe(200);
      expect(await filasGuardadas(idCancha)).toEqual(semana(cambios));
    });

    it("la ventana igual a la duración genera un único turno", async () => {
      const idCancha = await crearCancha(idComplejoA, "Un turno");
      await guardar(idCancha, { schedules: semana({ 1: { openTime: "10:00", closeTime: "11:30", slotDurationMinutes: 90 } }) });

      const lunes = await request(app).get(
        `/api/v1/negocios/${negocioA.slug}/courts/${idCancha}/availability?date=${LUNES[0]}`,
      );
      expect((lunes.body as { slots: unknown[] }).slots).toHaveLength(1);
    });

    describe("cuerpos inválidos: 400 y el horario anterior sin cambios", () => {
      const anterior = semana({ 2: { openTime: "09:00", closeTime: "21:00" } });

      it.each<[string, unknown, string, string]>([
        ["cierre que pasa de la apertura del día siguiente", { schedules: semana({ 5: { openTime: "18:00", closeTime: "03:00" }, 6: { openTime: "02:00", closeTime: "23:00" } }) }, "schedules.5.closeTime", MENSAJE_SUPERPOSICION],
        ["sábado a domingo", { schedules: semana({ 6: { openTime: "20:00", closeTime: "05:00" }, 0: { openTime: "04:00", closeTime: "23:00" } }) }, "schedules.6.closeTime", MENSAJE_SUPERPOSICION],
        ["faltan días", { schedules: semana().slice(0, 5) }, "schedules", MENSAJE_SIETE_DIAS],
        ["hora no múltiplo de 15", { schedules: semana({ 1: { openTime: "08:10" } }) }, "schedules.1.openTime", MENSAJE_HORA_MULTIPLO],
        ["hora con formato inválido", { schedules: semana({ 1: { closeTime: "8:00" } }) }, "schedules.1.closeTime", MENSAJE_FORMATO_HORA],
        ["duración fuera de rango", { schedules: semana({ 1: { slotDurationMinutes: 250 } }) }, "schedules.1.slotDurationMinutes", MENSAJE_DURACION],
        ["ventana más corta que el turno", { schedules: semana({ 1: { openTime: "10:00", closeTime: "10:45" } }) }, "schedules.1.slotDurationMinutes", MENSAJE_VENTANA_CORTA],
        ["ventana corta con cruce de la medianoche", { schedules: semana({ 3: { openTime: "23:30", closeTime: "00:15" } }) }, "schedules.3.slotDurationMinutes", MENSAJE_VENTANA_CORTA],
      ])("%s", async (_caso, cuerpo, campo, mensaje) => {
        const idCancha = await crearCancha(idComplejoA, "Inválido");
        await guardar(idCancha, { schedules: anterior });

        const respuesta = await guardar(idCancha, cuerpo);

        expect(respuesta.status).toBe(400);
        expect(respuesta.body.errors).toEqual(expect.arrayContaining([expect.objectContaining({ field: campo, message: mensaje })]));
        expect(await filasGuardadas(idCancha)).toEqual(anterior);
      });
    });

    it("es atómico: si createMany falla, las 7 filas anteriores siguen", async () => {
      const idCancha = await crearCancha(idComplejoA, "Atómico");
      const anterior = semana({ 4: { openTime: "09:00", closeTime: "20:00" } });
      await guardar(idCancha, { schedules: anterior });
      // Un `dayOfWeek` repetido viola `@@unique([courtId, dayOfWeek])`; el DTO lo impediría, así que va directo al servicio.
      const repetido = { schedules: semana().map((d, i) => (i === 6 ? { ...d, dayOfWeek: 0 } : d)) } as HorariosDTO;

      await expect(new AdminService().reemplazarHorarios(negocioA.id, idCancha, repetido)).rejects.toThrow();

      expect(await filasGuardadas(idCancha)).toEqual(anterior);
    });

    it("una cancha de otro negocio y un UUID inexistente responden el mismo 404, sin tocar el horario de B", async () => {
      const idCanchaB = await crearCancha(idComplejoB, "De B");
      const propio = await guardar(idCanchaB, { schedules: semana() });
      const inexistente = await guardar(randomUUID(), { schedules: semana() });

      expect(propio.status).toBe(404);
      expect(inexistente.status).toBe(404);
      const { instance: _a, ...cuerpoAjeno } = propio.body;
      const { instance: _b, ...cuerpoInexistente } = inexistente.body;
      expect(cuerpoAjeno).toEqual(cuerpoInexistente);
      expect(await filasGuardadas(idCanchaB)).toEqual([]);
    });

    it("un id mal formado responde 400 con el campo id", async () => {
      const respuesta = await guardar("abc", { schedules: semana() });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual(expect.arrayContaining([expect.objectContaining({ field: "id" })]));
    });

    it("una cancha inactiva admite el horario y sigue inactiva", async () => {
      const idCancha = await crearCancha(idComplejoA, "Inactiva", false);
      const respuesta = await guardar(idCancha, { schedules: semana() });

      expect(respuesta.status).toBe(200);
      expect((await prisma.court.findUniqueOrThrow({ where: { id: idCancha } })).isActive).toBe(false);
    });

    it("sin token responde 401; un JUGADOR y un SUPER_ADMIN responden 403", async () => {
      const idCancha = await crearCancha(idComplejoA, "Roles");
      const sinToken = await request(app).put(`/api/v1/admin/courts/${idCancha}/horarios`).send({ schedules: semana() });
      const jugador = await guardar(idCancha, { schedules: semana() }, conToken(payloadDePrueba("JUGADOR", idJugador)));
      const superAdmin = await guardar(idCancha, { schedules: semana() }, conToken({ userId: idJugador, role: "SUPER_ADMIN" }));

      expect(sinToken.status).toBe(401);
      expect(jugador.status).toBe(403);
      expect(superAdmin.status).toBe(403);
      expect(await filasGuardadas(idCancha)).toEqual([]);
    });
  });

  describe("reservasFueraDelHorario (CAN-021)", () => {
    // Lunes de 10:00 a 20:00 con turnos de 60: una reserva de 08:00 a 09:00 queda fuera.
    const horarioDesdeLas10 = semana({ 1: { openTime: "10:00", closeTime: "20:00" } });

    it("cuenta la reserva futura fuera del horario y no la modifica", async () => {
      const idCancha = await crearCancha(idComplejoA, "Aviso");
      const reserva = await crearReserva(idCancha, LUNES[0], "08:00", "09:00");

      const respuesta = await guardar(idCancha, { schedules: horarioDesdeLas10 });

      expect((respuesta.body as RespuestaHorarios).reservasFueraDelHorario).toBe(1);
      const despues = await prisma.booking.findUniqueOrThrow({ where: { id: reserva.id } });
      expect(despues).toEqual(reserva);
    });

    it("una reserva dentro del horario no cuenta", async () => {
      const idCancha = await crearCancha(idComplejoA, "Dentro");
      await crearReserva(idCancha, LUNES[0], "10:00", "11:00");

      const respuesta = await guardar(idCancha, { schedules: horarioDesdeLas10 });

      expect((respuesta.body as RespuestaHorarios).reservasFueraDelHorario).toBe(0);
    });

    it("otra duración cuenta: 10:00 a 11:00 con turnos de 90", async () => {
      const idCancha = await crearCancha(idComplejoA, "Duración");
      await crearReserva(idCancha, LUNES[0], "10:00", "11:00");

      const respuesta = await guardar(idCancha, { schedules: semana({ 1: { openTime: "10:00", closeTime: "20:00", slotDurationMinutes: 90 } }) });

      expect((respuesta.body as RespuestaHorarios).reservasFueraDelHorario).toBe(1);
    });

    it("solo cuentan las futuras: PENDING vencida, COMPLETED, CANCELLED, EXPIRED y CONFIRMED ya empezada no suman", async () => {
      const idCancha = await crearCancha(idComplejoA, "Estados");
      await crearReserva(idCancha, LUNES[0], "08:00", "09:00", "CONFIRMED");
      await crearReserva(idCancha, LUNES[1], "08:00", "09:00", "PENDING", new Date(Date.now() - 60_000));
      await crearReserva(idCancha, LUNES[2], "08:00", "09:00", "COMPLETED");
      await crearReserva(idCancha, LUNES[3], "08:00", "09:00", "CANCELLED");
      await crearReserva(idCancha, LUNES[4], "08:00", "09:00", "EXPIRED");
      await crearReserva(idCancha, "2020-01-06", "08:00", "09:00", "CONFIRMED");

      const respuesta = await guardar(idCancha, { schedules: horarioDesdeLas10 });

      expect((respuesta.body as RespuestaHorarios).reservasFueraDelHorario).toBe(1);
    });

    it("la frontera de la hora del negocio: solo cuenta la que empieza después de 'ahora' en hora de Buenos Aires", async () => {
      const idCancha = await crearCancha(idComplejoA, "Frontera");
      // Martes 2030-01-15. Son las 16:00 en Buenos Aires: la de las 16:00 ya empezó y la de las 17:00 no.
      await crearReserva(idCancha, "2030-01-15", "16:00", "17:00");
      await crearReserva(idCancha, "2030-01-15", "17:00", "18:00");
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2030-01-15T19:00:00.000Z"));

      const respuesta = await guardar(idCancha, { schedules: semana({ 2: { openTime: "08:00", closeTime: "08:00" } }) });

      expect((respuesta.body as RespuestaHorarios).reservasFueraDelHorario).toBe(1);
    });

    it("la madrugada del sábado: de 00:00 a 01:00 entra con el viernes hasta 01:00 y no con el viernes hasta 23:00", async () => {
      const idCancha = await crearCancha(idComplejoA, "Madrugada");
      // Sábado 2031-03-08 de 00:00 a 01:00.
      await crearReserva(idCancha, "2031-03-08", "00:00", "01:00");

      const cruza = await guardar(idCancha, { schedules: semana({ 5: { openTime: "18:00", closeTime: "01:00" } }) });
      const noCruza = await guardar(idCancha, { schedules: semana({ 5: { openTime: "18:00", closeTime: "23:00" }, 6: { openTime: "08:00", closeTime: "23:00" } }) });

      expect((cruza.body as RespuestaHorarios).reservasFueraDelHorario).toBe(0);
      expect((noCruza.body as RespuestaHorarios).reservasFueraDelHorario).toBe(1);
    });

    it("sin reservas es 0 y no cuenta las de otra cancha del mismo negocio", async () => {
      const idCancha = await crearCancha(idComplejoA, "Sin reservas");
      const idOtra = await crearCancha(idComplejoA, "Otra");
      const otraReserva = await crearReserva(idOtra, LUNES[0], "08:00", "09:00");
      await prisma.courtSchedule.createMany({
        data: semana().map((d) => ({ courtId: idOtra, dayOfWeek: d.dayOfWeek, openTime: hora(d.openTime), closeTime: hora(d.closeTime), slotDurationMinutes: 60 })),
      });

      const respuesta = await guardar(idCancha, { schedules: horarioDesdeLas10 });

      expect((respuesta.body as RespuestaHorarios).reservasFueraDelHorario).toBe(0);
      expect(await filasGuardadas(idOtra)).toEqual(semana());
      expect(await prisma.booking.findUniqueOrThrow({ where: { id: otraReserva.id } })).toEqual(otraReserva);
    });
  });

  describe("bloqueosFueraDelHorario (CAN-021)", () => {
    const horarioDesdeLas10 = semana({ 1: { openTime: "10:00", closeTime: "20:00" } });
    const bloqueosDe = (respuesta: { body: unknown }) => (respuesta.body as RespuestaHorarios).bloqueosFueraDelHorario;
    const reservasDe = (respuesta: { body: unknown }) => (respuesta.body as RespuestaHorarios).reservasFueraDelHorario;

    it("cuenta el bloqueo futuro fuera del horario aparte de las reservas y lo conserva con su turno, nota y serie", async () => {
      const idCancha = await crearCancha(idComplejoA, "Bloqueo fuera");
      const bloqueo = await crearBloqueo(idCancha, LUNES[0], "08:00", "09:00", "Torneo", randomUUID());

      const respuesta = await guardar(idCancha, { schedules: horarioDesdeLas10 });

      expect(bloqueosDe(respuesta)).toBe(1);
      expect(reservasDe(respuesta)).toBe(0);
      expect(await prisma.booking.findUniqueOrThrow({ where: { id: bloqueo.id } })).toEqual(bloqueo);
    });

    it("cuenta por separado 2 reservas y 3 bloqueos fuera del nuevo horario", async () => {
      const idCancha = await crearCancha(idComplejoA, "Mezcla");
      await crearReserva(idCancha, LUNES[0], "08:00", "09:00");
      await crearReserva(idCancha, LUNES[1], "08:00", "09:00");
      await crearBloqueo(idCancha, LUNES[2], "08:00", "09:00");
      await crearBloqueo(idCancha, LUNES[3], "08:00", "09:00");
      await crearBloqueo(idCancha, LUNES[4], "08:00", "09:00");

      const respuesta = await guardar(idCancha, { schedules: horarioDesdeLas10 });

      expect(reservasDe(respuesta)).toBe(2);
      expect(bloqueosDe(respuesta)).toBe(3);
    });

    it("un bloqueo dentro del nuevo horario no cuenta", async () => {
      const idCancha = await crearCancha(idComplejoA, "Bloqueo dentro");
      await crearBloqueo(idCancha, LUNES[0], "10:00", "11:00");

      const respuesta = await guardar(idCancha, { schedules: horarioDesdeLas10 });

      expect(bloqueosDe(respuesta)).toBe(0);
    });

    it("un bloqueo que ya empezó y otro de una fecha pasada no cuentan", async () => {
      const idCancha = await crearCancha(idComplejoA, "Bloqueo pasado");
      // Martes 2030-01-15, 16:00 en Buenos Aires: el de las 16:00 ya empezó y el de 2020 es pasado.
      await crearBloqueo(idCancha, "2030-01-15", "16:00", "17:00");
      await crearBloqueo(idCancha, "2020-01-06", "08:00", "09:00");
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2030-01-15T19:00:00.000Z"));

      const respuesta = await guardar(idCancha, { schedules: semana({ 2: { openTime: "08:00", closeTime: "08:00" }, 1: { openTime: "10:00", closeTime: "20:00" } }) });

      expect(bloqueosDe(respuesta)).toBe(0);
    });

    it("un bloqueo de otra cancha no cuenta", async () => {
      const idCancha = await crearCancha(idComplejoA, "Sin bloqueos");
      const idOtra = await crearCancha(idComplejoA, "Con bloqueo");
      await crearBloqueo(idOtra, LUNES[0], "08:00", "09:00");

      const respuesta = await guardar(idCancha, { schedules: horarioDesdeLas10 });

      expect(bloqueosDe(respuesta)).toBe(0);
    });

    it("la madrugada del sábado: el bloqueo de 00:00 a 01:00 entra con el viernes hasta 01:00 y no con el viernes hasta 23:00", async () => {
      const idCancha = await crearCancha(idComplejoA, "Bloqueo madrugada");
      await crearBloqueo(idCancha, "2031-03-08", "00:00", "01:00");

      const cruza = await guardar(idCancha, { schedules: semana({ 5: { openTime: "18:00", closeTime: "01:00" } }) });
      const noCruza = await guardar(idCancha, { schedules: semana({ 5: { openTime: "18:00", closeTime: "23:00" }, 6: { openTime: "08:00", closeTime: "23:00" } }) });

      expect(bloqueosDe(cruza)).toBe(0);
      expect(bloqueosDe(noCruza)).toBe(1);
    });
  });

  describe("horas @db.Time (ADM-046)", () => {
    it("guarda 08:30 a 01:00 y 18:45 a 23:15 y el listado las devuelve en HH:MM", async () => {
      const idCancha = await crearCancha(idComplejoA, "Horas");
      const cuerpo = semana({
        5: { openTime: "08:30", closeTime: "01:00", slotDurationMinutes: 30 },
        6: { openTime: "18:45", closeTime: "23:15", slotDurationMinutes: 30 },
      });
      const respuesta = await guardar(idCancha, { schedules: cuerpo });
      expect(respuesta.status).toBe(200);

      const crudas = await prisma.$queryRaw<Array<{ open_time: string; close_time: string }>>`
        SELECT open_time::text, close_time::text FROM court_schedules
        WHERE court_id = ${idCancha}::uuid AND day_of_week IN (5, 6) ORDER BY day_of_week`;
      expect(crudas).toEqual([
        { open_time: "08:30:00", close_time: "01:00:00" },
        { open_time: "18:45:00", close_time: "23:15:00" },
      ]);
      const listado = await horariosDelPanel(idCancha);
      expect(listado?.filter((d) => d.dayOfWeek === 5 || d.dayOfWeek === 6)).toEqual([cuerpo[5], cuerpo[6]]);
    });
  });

  describe("schedules en GET /admin/complexes (ADM-046)", () => {
    it("devuelve las filas guardadas ordenadas por dayOfWeek, sin inventar las que faltan", async () => {
      const idCompleta = await crearCancha(idComplejoA, "Completa");
      const idSinFilas = await crearCancha(idComplejoA, "Sin filas");
      const idParcial = await crearCancha(idComplejoA, "Parcial");
      const idInactiva = await crearCancha(idComplejoA, "Inactiva con filas", false);
      const completa = semana({ 5: { openTime: "18:00", closeTime: "01:00" } });
      await guardar(idCompleta, { schedules: completa });
      await guardar(idInactiva, { schedules: completa });
      await prisma.courtSchedule.createMany({
        data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({ courtId: idParcial, dayOfWeek, openTime: hora("08:30"), closeTime: hora("22:00"), slotDurationMinutes: 60 })),
      });

      expect(await horariosDelPanel(idCompleta)).toEqual(completa);
      expect((await horariosDelPanel(idCompleta))?.[5]).toEqual({ dayOfWeek: 5, openTime: "18:00", closeTime: "01:00", slotDurationMinutes: 60 });
      expect(await horariosDelPanel(idSinFilas)).toEqual([]);
      const parcial = await horariosDelPanel(idParcial);
      expect(parcial?.map((d) => d.dayOfWeek)).toEqual([1, 2, 3, 4, 5]);
      expect(parcial?.[0]).toEqual({ dayOfWeek: 1, openTime: "08:30", closeTime: "22:00", slotDurationMinutes: 60 });
      expect(await horariosDelPanel(idInactiva)).toEqual(completa);
    });

    it("no muestra los horarios de las canchas de otro negocio", async () => {
      const idCanchaB = await crearCancha(idComplejoB, "Horario de B");
      await prisma.courtSchedule.create({
        data: { courtId: idCanchaB, dayOfWeek: 1, openTime: hora("09:00"), closeTime: hora("12:00"), slotDurationMinutes: 60 },
      });

      const complejos = await complejosDelPanel();

      expect(JSON.stringify(complejos)).not.toContain(idCanchaB);
    });
  });
});
