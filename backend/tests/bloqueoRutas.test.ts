import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { ConflictError } from "../src/core/errors/AppError.js";
import * as bloqueoCancha from "../src/modules/bookings/bloqueoCancha.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// El límite por IP de la reserva de invitado se lee al cargar la app: se sube para que no interfiera.
vi.hoisted(() => {
  process.env.LIMITE_CREACION_PUBLICA_MAXIMO = "1000";
});

// Mercado Pago, simulado: crear un bloqueo nunca debe tocar el pago de una reserva ocupada (RES-043).
const { crearPreferencia, expirarPreferencia, reembolsarPago } = vi.hoisted(() => ({
  crearPreferencia: vi.fn(),
  expirarPreferencia: vi.fn(),
  reembolsarPago: vi.fn(),
}));

vi.mock("../src/core/integraciones/mercadoPago.js", () => ({
  verificarAplicacionConfigurada: vi.fn(),
  crearPreferencia,
  expirarPreferencia,
  obtenerPago: vi.fn(),
  reembolsarPago,
}));

// Vista previa y creación en lote del bloqueo de turnos (RES-041 a RES-043, RES-007; D9 y D10). Contra la base
// descartable: escribe y borra reservas y bloqueos. Con solo DATABASE_URL estas pruebas se omiten.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA_VISTA_PREVIA = "/api/v1/bookings/admin/bloqueos/vista-previa";
const RUTA_CREAR = "/api/v1/bookings/admin/bloqueos";

// El martes de las specs: 2030-02-12 (dayOfWeek 2).
const DIA = "2030-02-12";

const hora = (dia: string, h: number, minutos = 0) =>
  new Date(`${dia}T${String(h).padStart(2, "0")}:${String(minutos).padStart(2, "0")}:00.000Z`);

const horaDeTabla = (texto: string) => new Date(`1970-01-01T${texto}:00.000Z`);

// `instance` repite la ruta pedida; el resto de un 404 debe ser idéntico para una cancha ajena e inexistente.
const sinInstancia = (cuerpo: Record<string, unknown>): Record<string, unknown> => {
  const { instance: _instancia, ...resto } = cuerpo;
  return resto;
};

interface FilaDePrueba {
  dia: number;
  apertura: string;
  cierre: string;
}

// Un día cerrado: igual apertura y cierre (CAN-022).
const SABADO_CERRADO: FilaDePrueba[] = [{ dia: 6, apertura: "08:00", cierre: "08:00" }];

interface Omitido {
  idCancha: string;
  fecha: string;
  horaInicio: string;
  motivo: string;
}

interface CuerpoPedido {
  fecha: string;
  turnos: Array<{ idCancha: string; horaInicio: string }>;
  nota?: string;
  repeticion?: { tipo: string; hasta?: string; cantidad?: number };
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("Vista previa y creación del bloqueo de turnos (RES-041 a RES-043)", () => {
  let negocio: NegocioDePrueba;
  let otroNegocio: NegocioDePrueba;
  let idComplejo: string;
  let idComplejoOtro: string;
  let idDueno: string;
  let idDuenoOtro: string;
  let idJugador: string;
  let tokenDueno: { Authorization: string };
  let tokenJugador: { Authorization: string };
  const idsUsuarios: string[] = [];

  const crearUsuario = async (rol: "JUGADOR" | "DUENO", idNegocio: string | null): Promise<string> => {
    const usuario = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Prueba",
        lastName: "Bloqueo",
        phone: `11${String(Math.floor(Math.random() * 1e8)).padStart(8, "0")}`,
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

  // Una cancha por escenario, para que ningún caso vea los datos de otro. Sin filas rige el horario por defecto.
  const crearCancha = async (
    opciones: { idDelComplejo?: string; isActive?: boolean; filas?: FilaDePrueba[] } = {},
  ): Promise<string> => {
    const cancha = await prisma.court.create({
      data: {
        complexId: opciones.idDelComplejo ?? idComplejo,
        name: `Cancha ${randomUUID().slice(0, 6)}`,
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
        isActive: opciones.isActive ?? true,
      },
    });
    for (const fila of opciones.filas ?? []) {
      await prisma.courtSchedule.create({
        data: {
          courtId: cancha.id,
          dayOfWeek: fila.dia,
          openTime: horaDeTabla(fila.apertura),
          closeTime: horaDeTabla(fila.cierre),
          slotDurationMinutes: 60,
        },
      });
    }
    return cancha.id;
  };

  const insertarReserva = async (
    courtId: string,
    estado: "CONFIRMED" | "PENDING",
    inicio: Date,
    fin: Date,
    vencida = false,
  ): Promise<string> => {
    const reserva = await prisma.booking.create({
      data: {
        userId: estado === "PENDING" ? idJugador : idDueno,
        courtId,
        negocioId: negocio.id,
        startTime: inicio,
        endTime: fin,
        totalPrice: 1000,
        status: estado,
        depositAmount: estado === "PENDING" ? 300 : null,
        expiresAt: estado === "PENDING" ? new Date(vencida ? Date.now() - 3_600_000 : Date.now() + 3_600_000) : null,
        politicaCobro: estado === "PENDING" ? "SENA" : null,
      },
    });
    return reserva.id;
  };

  const insertarBloqueo = async (courtId: string, inicio: Date, fin: Date): Promise<string> => {
    const bloqueo = await prisma.booking.create({
      data: {
        userId: idDueno,
        courtId,
        negocioId: negocio.id,
        startTime: inicio,
        endTime: fin,
        totalPrice: 0,
        status: "BLOCKED",
      },
    });
    return bloqueo.id;
  };

  const turnoDe = (courtId: string, h: number) => ({ idCancha: courtId, horaInicio: `${String(h).padStart(2, "0")}:00` });

  const vistaPrevia = (cuerpo: unknown, token: { Authorization: string } = tokenDueno) =>
    request(app).post(RUTA_VISTA_PREVIA).set(token).send(cuerpo as object);

  const cuerpoDe = (res: request.Response) => res.body as { aBloquear: number; omitidos: Omitido[] };

  // Fija el "ahora": `horaDelNegocio` resta 3 horas al instante real (`HH:MM` del negocio = instante real - 3 h).
  const fijarAhoraDelNegocio = (dia: string, h: number, minutos: number): void => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(hora(dia, h, minutos).getTime() + 3 * 3_600_000));
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    negocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    otroNegocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    idComplejo = (
      await prisma.complex.create({ data: { name: "Complejo", address: "Calle 1", negocioId: negocio.id, depositPercent: 30 } })
    ).id;
    idComplejoOtro = (
      await prisma.complex.create({ data: { name: "Otro", address: "Calle 2", negocioId: otroNegocio.id, depositPercent: 30 } })
    ).id;
    idDueno = await crearUsuario("DUENO", negocio.id);
    idDuenoOtro = await crearUsuario("DUENO", otroNegocio.id);
    idJugador = await crearUsuario("JUGADOR", null);
    tokenDueno = conToken(payloadDePrueba("DUENO", idDueno, negocio.id));
    tokenJugador = conToken(payloadDePrueba("JUGADOR", idJugador));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await borrarNegocioDePrueba(negocio.id);
    await borrarNegocioDePrueba(otroNegocio.id);
    await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
  });

  describe("vista previa (RES-042)", () => {
    it("exige token y rol de dueño: 401 sin token y 403 para un jugador", async () => {
      const cuerpo = { fecha: DIA, turnos: [turnoDe(randomUUID(), 20)] };

      expect((await request(app).post(RUTA_VISTA_PREVIA).send(cuerpo)).status).toBe(401);
      expect((await vistaPrevia(cuerpo, tokenJugador)).status).toBe(403);
    });

    it("todo libre: cuenta los turnos, no omite nada y no escribe", async () => {
      const idCancha = await crearCancha();
      const antes = await prisma.booking.count({ where: { negocioId: negocio.id } });

      const respuesta = await vistaPrevia({ fecha: DIA, turnos: [turnoDe(idCancha, 20), turnoDe(idCancha, 21)] });
      await vistaPrevia({ fecha: DIA, turnos: [turnoDe(idCancha, 20)] });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ aBloquear: 2, omitidos: [] });
      expect(await prisma.booking.count({ where: { negocioId: negocio.id } })).toBe(antes);
    });

    it("semanal con una reserva en una de las fechas: la omite como OCUPADO_POR_RESERVA", async () => {
      const idCancha = await crearCancha();
      await insertarReserva(idCancha, "CONFIRMED", hora("2030-02-26", 20), hora("2030-02-26", 21));

      const respuesta = await vistaPrevia({
        fecha: DIA,
        turnos: [turnoDe(idCancha, 20)],
        repeticion: { tipo: "SEMANAL", cantidad: 4 },
      });

      expect(cuerpoDe(respuesta)).toEqual({
        aBloquear: 3,
        omitidos: [{ idCancha, fecha: "2030-02-26", horaInicio: "20:00", motivo: "OCUPADO_POR_RESERVA" }],
      });
    });

    it("un turno ocupado por otro bloqueo se omite como OCUPADO_POR_BLOQUEO", async () => {
      const idCancha = await crearCancha();
      await insertarBloqueo(idCancha, hora(DIA, 20), hora(DIA, 21));

      const respuesta = await vistaPrevia({ fecha: DIA, turnos: [turnoDe(idCancha, 20), turnoDe(idCancha, 21)] });

      expect(cuerpoDe(respuesta)).toEqual({
        aBloquear: 1,
        omitidos: [{ idCancha, fecha: DIA, horaInicio: "20:00", motivo: "OCUPADO_POR_BLOQUEO" }],
      });
    });

    it("una cancha cerrada el sábado informa FUERA_DE_HORARIO y no es un error", async () => {
      const idCancha = await crearCancha({ filas: SABADO_CERRADO });

      const respuesta = await vistaPrevia({
        fecha: "2030-02-14",
        turnos: [turnoDe(idCancha, 20)],
        repeticion: { tipo: "DIARIA", cantidad: 3 },
      });

      expect(cuerpoDe(respuesta)).toEqual({
        aBloquear: 2,
        omitidos: [{ idCancha, fecha: "2030-02-16", horaInicio: "20:00", motivo: "FUERA_DE_HORARIO" }],
      });
    });

    it("un turno ya iniciado se omite como YA_INICIADO y las fechas futuras se evalúan normalmente", async () => {
      const idCancha = await crearCancha();
      fijarAhoraDelNegocio(DIA, 21, 30);

      const respuesta = await vistaPrevia({
        fecha: DIA,
        turnos: [turnoDe(idCancha, 20)],
        repeticion: { tipo: "DIARIA", cantidad: 2 },
      });

      expect(cuerpoDe(respuesta)).toEqual({
        aBloquear: 1,
        omitidos: [{ idCancha, fecha: DIA, horaInicio: "20:00", motivo: "YA_INICIADO" }],
      });
    });

    it("una PENDING vencida no ocupa el turno y la vista previa no la pasa a EXPIRED", async () => {
      const idCancha = await crearCancha();
      const idReserva = await insertarReserva(idCancha, "PENDING", hora(DIA, 20), hora(DIA, 21), true);

      const respuesta = await vistaPrevia({ fecha: DIA, turnos: [turnoDe(idCancha, 20)] });

      expect(respuesta.body).toEqual({ aBloquear: 1, omitidos: [] });
      expect((await prisma.booking.findUniqueOrThrow({ where: { id: idReserva } })).status).toBe("PENDING");
    });

    it("una reserva de 20:00 a 21:30 ocupa el turno de las 21:00 pero no los contiguos", async () => {
      const idCancha = await crearCancha();
      await insertarReserva(idCancha, "CONFIRMED", hora(DIA, 20), hora(DIA, 21, 30));

      const respuesta = await vistaPrevia({
        fecha: DIA,
        turnos: [turnoDe(idCancha, 19), turnoDe(idCancha, 21), turnoDe(idCancha, 22)],
      });

      expect(cuerpoDe(respuesta)).toEqual({
        aBloquear: 2,
        omitidos: [{ idCancha, fecha: DIA, horaInicio: "21:00", motivo: "OCUPADO_POR_RESERVA" }],
      });
    });

    it("precedencia de motivos: FUERA_DE_HORARIO, YA_INICIADO y reserva", async () => {
      const idCancha = await crearCancha();
      // 07:00 no existe; 20:30 no existe aunque una reserva de 20:00 a 21:30 lo cubra; 10:00 es una reserva
      // y 11:00 un bloqueo ya iniciados; 15:00 es una reserva futura. La base no admite una reserva y un bloqueo
      // en el mismo turno: esa precedencia la cubre `bloqueos.test.ts`.
      await insertarReserva(idCancha, "CONFIRMED", hora(DIA, 20), hora(DIA, 21, 30));
      await insertarReserva(idCancha, "CONFIRMED", hora(DIA, 10), hora(DIA, 11));
      await insertarBloqueo(idCancha, hora(DIA, 11), hora(DIA, 12));
      await insertarReserva(idCancha, "CONFIRMED", hora(DIA, 15), hora(DIA, 16));
      fijarAhoraDelNegocio(DIA, 12, 0);

      const respuesta = await vistaPrevia({
        fecha: DIA,
        turnos: [
          turnoDe(idCancha, 7),
          { idCancha, horaInicio: "20:30" },
          turnoDe(idCancha, 10),
          turnoDe(idCancha, 11),
          turnoDe(idCancha, 15),
        ],
      });

      expect(cuerpoDe(respuesta).omitidos.map((o) => [o.horaInicio, o.motivo])).toEqual([
        ["07:00", "FUERA_DE_HORARIO"],
        ["10:00", "YA_INICIADO"],
        ["11:00", "YA_INICIADO"],
        ["15:00", "OCUPADO_POR_RESERVA"],
        ["20:30", "FUERA_DE_HORARIO"],
      ]);
      expect(cuerpoDe(respuesta).aBloquear).toBe(0);
    });

    it("sin turnos libres responde 200 con aBloquear 0 y todo en omitidos, ordenado por fecha, hora y cancha", async () => {
      const [idA, idB] = [await crearCancha(), await crearCancha()];
      for (const id of [idA, idB]) {
        await insertarReserva(id, "CONFIRMED", hora(DIA, 20), hora(DIA, 21));
        await insertarReserva(id, "CONFIRMED", hora("2030-02-13", 20), hora("2030-02-13", 21));
      }

      const respuesta = await vistaPrevia({
        fecha: DIA,
        turnos: [turnoDe(idB, 20), turnoDe(idA, 20)],
        repeticion: { tipo: "DIARIA", cantidad: 2 },
      });

      const esperadas = [
        [DIA, idA],
        [DIA, idB],
        ["2030-02-13", idA],
        ["2030-02-13", idB],
      ].map(([fecha, idCancha]) => ({ idCancha, fecha, horaInicio: "20:00", motivo: "OCUPADO_POR_RESERVA" }));
      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        aBloquear: 0,
        omitidos: [...esperadas].sort(
          (a, b) => a.fecha.localeCompare(b.fecha) || a.idCancha.localeCompare(b.idCancha),
        ),
      });
    });

    it("tope de 200 turnos: 200 es válido, 201 o más responde 400 y los inexistentes no cuentan", async () => {
      const idCancha = await crearCancha({ filas: SABADO_CERRADO });
      const turnos = [turnoDe(idCancha, 16), turnoDe(idCancha, 17), turnoDe(idCancha, 18), turnoDe(idCancha, 19)];
      const otraCancha = await crearCancha();

      const justo = await vistaPrevia({ fecha: DIA, turnos: turnos.map((t) => ({ ...t, idCancha: otraCancha })), repeticion: { tipo: "DIARIA", cantidad: 50 } });
      const pasado = await vistaPrevia({ fecha: DIA, turnos: turnos.map((t) => ({ ...t, idCancha: otraCancha })), repeticion: { tipo: "DIARIA", cantidad: 51 } });
      const conInexistentes = await vistaPrevia({ fecha: DIA, turnos, repeticion: { tipo: "DIARIA", cantidad: 52 } });

      expect(cuerpoDe(justo).aBloquear).toBe(200);
      expect(pasado.status).toBe(400);
      expect(pasado.body).toHaveProperty("detail", "El pedido no puede superar los 200 turnos.");
      // 52 días desde el martes incluyen 7 sábados cerrados: 7 por 4 turnos inexistentes y 180 candidatos.
      expect(conInexistentes.status).toBe(200);
      expect(cuerpoDe(conInexistentes).aBloquear).toBe(180);
      expect(cuerpoDe(conInexistentes).omitidos).toHaveLength(28);
    });

    it("una cancha de otro negocio o inexistente responde 404 con el mismo cuerpo y no crea nada", async () => {
      const propia = await crearCancha();
      const ajena = await crearCancha({ idDelComplejo: idComplejoOtro });
      const antes = await prisma.booking.count({ where: { negocioId: { in: [negocio.id, otroNegocio.id] } } });

      const deOtro = await vistaPrevia({ fecha: DIA, turnos: [turnoDe(propia, 20), turnoDe(ajena, 20)] });
      const inexistente = await vistaPrevia({ fecha: DIA, turnos: [turnoDe(propia, 20), turnoDe(randomUUID(), 20)] });

      expect(deOtro.status).toBe(404);
      expect(deOtro.body).toHaveProperty("detail", "Cancha no encontrada");
      expect(inexistente.status).toBe(404);
      expect(sinInstancia(deOtro.body as Record<string, unknown>)).toEqual(
        sinInstancia(inexistente.body as Record<string, unknown>),
      );
      expect(await prisma.booking.count({ where: { negocioId: { in: [negocio.id, otroNegocio.id] } } })).toBe(antes);
    });

    it("una cancha inactiva responde 400 'La cancha no está disponible.'", async () => {
      const inactiva = await crearCancha({ isActive: false });

      const respuesta = await vistaPrevia({ fecha: DIA, turnos: [turnoDe(inactiva, 20)] });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body).toHaveProperty("detail", "La cancha no está disponible.");
    });

    it("el 400 del DTO con 201 elementos no consulta canchas", async () => {
      const consulta = vi.spyOn(prisma.court, "findMany");
      const turnos = Array.from({ length: 201 }, (_, i) => ({
        idCancha: randomUUID(),
        horaInicio: `${String(Math.floor(i / 4) % 24).padStart(2, "0")}:${String((i % 4) * 15).padStart(2, "0")}`,
      }));

      const respuesta = await vistaPrevia({ fecha: DIA, turnos });

      expect(respuesta.status).toBe(400);
      expect(consulta).not.toHaveBeenCalled();
    });
  });

  describe("creación en lote (RES-043)", () => {
    interface Creado {
      id: string;
      idCancha: string;
      startTime: string;
      endTime: string;
    }
    interface Resultado {
      serieId: string | null;
      creados: Creado[];
      omitidos: Omitido[];
    }

    const crear = (cuerpo: unknown, token: { Authorization: string } = tokenDueno) =>
      request(app).post(RUTA_CREAR).set(token).send(cuerpo as object);

    const resultadoDe = (res: request.Response) => res.body as Resultado;

    const bloqueosDe = (courtId: string) =>
      prisma.booking.findMany({ where: { courtId, status: "BLOCKED" }, orderBy: { startTime: "asc" } });

    const disponibilidad = async (courtId: string, dia: string) => {
      const respuesta = await request(app).get(
        `/api/v1/negocios/${negocio.slug}/courts/${courtId}/availability?date=${dia}`,
      );
      return (respuesta.body as { slots: Array<{ startTime: string; isAvailable: boolean }> }).slots;
    };

    const reservarComoJugador = (courtId: string, h: number, token = tokenJugador) =>
      request(app)
        .post("/api/v1/bookings")
        .set(token)
        .send({ courtId, startTime: hora(DIA, h).toISOString(), endTime: hora(DIA, h + 1).toISOString() });

    afterEach(() => {
      crearPreferencia.mockReset();
      expirarPreferencia.mockReset();
      reembolsarPago.mockReset();
    });

    it("un turno suelto con nota: 201, un creado y la fila queda BLOCKED sin datos de cobro", async () => {
      const idCancha = await crearCancha();

      const respuesta = await crear({ fecha: DIA, turnos: [turnoDe(idCancha, 20)], nota: "Torneo" });

      expect(respuesta.status).toBe(201);
      expect(resultadoDe(respuesta)).toEqual({
        serieId: null,
        creados: [
          {
            id: expect.any(String),
            idCancha,
            startTime: "2030-02-12T20:00:00.000Z",
            endTime: "2030-02-12T21:00:00.000Z",
          },
        ],
        omitidos: [],
      });
      const fila = await prisma.booking.findUniqueOrThrow({ where: { id: resultadoDe(respuesta).creados[0].id } });
      expect(fila).toMatchObject({
        status: "BLOCKED",
        userId: idDueno,
        negocioId: negocio.id,
        courtId: idCancha,
        nota: "Torneo",
        serieId: null,
        depositAmount: null,
        expiresAt: null,
        politicaCobro: null,
      });
      expect(Number(fila.totalPrice)).toBe(0);
    });

    it("exige token y rol de dueño: 401 sin token y 403 para un jugador, sin crear nada", async () => {
      const idCancha = await crearCancha();
      const cuerpo = { fecha: DIA, turnos: [turnoDe(idCancha, 20)] };

      expect((await request(app).post(RUTA_CREAR).send(cuerpo)).status).toBe(401);
      expect((await crear(cuerpo, tokenJugador)).status).toBe(403);
      expect(await bloqueosDe(idCancha)).toHaveLength(0);
    });

    it("un rectángulo de 2 canchas por 3 horas crea 6 bloqueos ordenados y ocupa la disponibilidad pública", async () => {
      const [idA, idB] = [await crearCancha(), await crearCancha()];

      const respuesta = await crear({
        fecha: DIA,
        turnos: [turnoDe(idB, 19), turnoDe(idA, 21), turnoDe(idA, 19), turnoDe(idB, 20), turnoDe(idA, 20), turnoDe(idB, 21)],
        nota: "Torneo",
      });

      const { creados } = resultadoDe(respuesta);
      expect(respuesta.status).toBe(201);
      expect(creados).toHaveLength(6);
      expect(creados.map((c) => [c.startTime.slice(11, 16), c.idCancha])).toEqual(
        [19, 20, 21].flatMap((h) => [idA, idB].sort().map((id) => [`${h}:00`, id])),
      );
      for (const id of [idA, idB]) {
        const slots = await disponibilidad(id, DIA);
        for (const h of [19, 20, 21]) {
          expect(slots.find((s) => s.startTime === hora(DIA, h).toISOString())?.isAvailable).toBe(false);
        }
        expect(slots.find((s) => s.startTime === hora(DIA, 18).toISOString())?.isAvailable).toBe(true);
        expect(JSON.stringify(slots)).not.toMatch(/Torneo|BLOCKED|nota/);
      }
    });

    it("la nota solo la ve el dueño: el jugador no la recibe en sus reservas", async () => {
      const idCancha = await crearCancha();
      await crear({ fecha: DIA, turnos: [turnoDe(idCancha, 20)], nota: "Torneo" });

      const mias = await request(app).get("/api/v1/bookings/my-bookings").set(tokenJugador);

      expect(JSON.stringify(mias.body)).not.toMatch(/Torneo|BLOCKED/);
    });

    it("una nota vacía o de solo espacios queda en null", async () => {
      const idCancha = await crearCancha();

      await crear({ fecha: DIA, turnos: [turnoDe(idCancha, 20)], nota: "   " });

      expect((await bloqueosDe(idCancha))[0].nota).toBeNull();
    });

    it("semanal con cantidad 4: 4 bloqueos con el mismo serieId y las fechas intermedias libres", async () => {
      const idCancha = await crearCancha();

      const respuesta = await crear({
        fecha: DIA,
        turnos: [turnoDe(idCancha, 20)],
        repeticion: { tipo: "SEMANAL", cantidad: 4 },
      });

      const { serieId, creados } = resultadoDe(respuesta);
      expect(respuesta.status).toBe(201);
      expect(serieId).toEqual(expect.any(String));
      expect(creados.map((c) => c.startTime.slice(0, 10))).toEqual([DIA, "2030-02-19", "2030-02-26", "2030-03-05"]);
      const filas = await bloqueosDe(idCancha);
      expect(filas.map((f) => f.serieId)).toEqual([serieId, serieId, serieId, serieId]);
      expect((await disponibilidad(idCancha, "2030-02-13")).every((s) => s.isAvailable)).toBe(true);
    });

    it("registra en el log la creación: cuenta, cantidad y serie (o sin serie)", async () => {
      const idCancha = await crearCancha();
      const info = vi.spyOn(console, "info").mockImplementation(() => undefined);

      await crear({ fecha: DIA, turnos: [turnoDe(idCancha, 20)] });
      const conSerie = await crear({
        fecha: DIA,
        turnos: [turnoDe(idCancha, 21)],
        repeticion: { tipo: "SEMANAL", cantidad: 2 },
      });

      const lineas = info.mock.calls.map((llamada) => String(llamada[0]));
      const sinSerie = lineas.find((linea) => linea.includes("creó 1 bloqueos"));
      expect(sinSerie).toContain("[BLOQUEO] La cuenta");
      expect(sinSerie).toContain(idDueno);
      expect(sinSerie).toContain("sin serie");
      const serieId = resultadoDe(conSerie).serieId as string;
      const deSerie = lineas.find((linea) => linea.includes(serieId));
      expect(deSerie).toContain("[BLOQUEO] La cuenta");
      expect(deSerie).toContain(idDueno);
      expect(deSerie).toContain("creó 2 bloqueos");
    });

    it("diaria hasta una fecha: un bloqueo por día con el mismo serieId", async () => {
      const idCancha = await crearCancha();

      const respuesta = await crear({
        fecha: DIA,
        turnos: [turnoDe(idCancha, 20)],
        repeticion: { tipo: "DIARIA", hasta: "2030-02-14" },
      });

      expect(resultadoDe(respuesta).creados).toHaveLength(3);
      expect(new Set((await bloqueosDe(idCancha)).map((f) => f.serieId)).size).toBe(1);
    });

    it("una reserva confirmada en una de las fechas se omite y queda intacta", async () => {
      const idCancha = await crearCancha();
      const idReserva = await insertarReserva(idCancha, "CONFIRMED", hora("2030-02-26", 20), hora("2030-02-26", 21));
      const antes = await prisma.booking.findUniqueOrThrow({ where: { id: idReserva } });

      const respuesta = await crear({
        fecha: DIA,
        turnos: [turnoDe(idCancha, 20)],
        repeticion: { tipo: "SEMANAL", cantidad: 4 },
      });

      expect(respuesta.status).toBe(201);
      expect(resultadoDe(respuesta).creados).toHaveLength(3);
      expect(resultadoDe(respuesta).omitidos).toEqual([
        { idCancha, fecha: "2030-02-26", horaInicio: "20:00", motivo: "OCUPADO_POR_RESERVA" },
      ]);
      expect(await prisma.booking.findUniqueOrThrow({ where: { id: idReserva } })).toEqual(antes);
    });

    it("una reserva con seña pagada en un turno del pedido no cambia ni toca Mercado Pago", async () => {
      const idCancha = await crearCancha();
      const idReserva = await insertarReserva(idCancha, "CONFIRMED", hora(DIA, 20), hora(DIA, 21));
      await prisma.bookingPayment.create({
        data: { bookingId: idReserva, mpPaymentId: `bq${Date.now()}`.slice(0, 30), amount: 300, isValid: true },
      });
      const antes = await prisma.booking.findUniqueOrThrow({ where: { id: idReserva }, include: { payments: true } });

      const respuesta = await crear({ fecha: DIA, turnos: [turnoDe(idCancha, 20), turnoDe(idCancha, 21)] });

      expect(resultadoDe(respuesta).omitidos.map((o) => o.motivo)).toEqual(["OCUPADO_POR_RESERVA"]);
      expect(await prisma.booking.findUniqueOrThrow({ where: { id: idReserva }, include: { payments: true } })).toEqual(antes);
      expect(crearPreferencia).not.toHaveBeenCalled();
      expect(expirarPreferencia).not.toHaveBeenCalled();
      expect(reembolsarPago).not.toHaveBeenCalled();
    });

    it("una reserva de invitado creada entre la vista previa y la creación se omite", async () => {
      const idCancha = await crearCancha();
      const pedido = {
        fecha: DIA,
        turnos: [turnoDe(idCancha, 20)],
        repeticion: { tipo: "SEMANAL", cantidad: 4 },
      };
      expect(cuerpoDe(await vistaPrevia(pedido)).aBloquear).toBe(4);

      const invitado = await request(app)
        .post(`/api/v1/negocios/${negocio.slug}/bookings`)
        .send({
          courtId: idCancha,
          startTime: hora("2030-02-19", 20).toISOString(),
          endTime: hora("2030-02-19", 21).toISOString(),
          guestFirstName: "Ana",
          guestLastName: "Pérez",
          guestPhone: "+54 9 11 5555-1234",
        });
      const respuesta = await crear(pedido);

      expect(invitado.status).toBe(201);
      expect(resultadoDe(respuesta).creados).toHaveLength(3);
      expect(resultadoDe(respuesta).omitidos).toEqual([
        { idCancha, fecha: "2030-02-19", horaInicio: "20:00", motivo: "OCUPADO_POR_RESERVA" },
      ]);
    });

    it("con todo ocupado responde 200, serieId nulo, sin creados y todo en omitidos", async () => {
      const idCancha = await crearCancha();
      await insertarReserva(idCancha, "CONFIRMED", hora(DIA, 20), hora(DIA, 21));

      const respuesta = await crear({
        fecha: DIA,
        turnos: [turnoDe(idCancha, 20)],
        repeticion: { tipo: "SEMANAL", cantidad: 1 },
      });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        serieId: null,
        creados: [],
        omitidos: [{ idCancha, fecha: DIA, horaInicio: "20:00", motivo: "OCUPADO_POR_RESERVA" }],
      });
    });

    it("un turno ya iniciado de la fecha base responde 200 con YA_INICIADO", async () => {
      const idCancha = await crearCancha();
      fijarAhoraDelNegocio(DIA, 21, 30);

      const respuesta = await crear({ fecha: DIA, turnos: [turnoDe(idCancha, 20)] });

      expect(respuesta.status).toBe(200);
      expect(resultadoDe(respuesta).omitidos).toEqual([
        { idCancha, fecha: DIA, horaInicio: "20:00", motivo: "YA_INICIADO" },
      ]);
    });

    it("un domingo cerrado en una repetición diaria no recibe bloqueo", async () => {
      const idCancha = await crearCancha({ filas: [{ dia: 0, apertura: "08:00", cierre: "08:00" }] });

      const respuesta = await crear({
        fecha: "2030-02-16",
        turnos: [turnoDe(idCancha, 20)],
        repeticion: { tipo: "DIARIA", cantidad: 3 },
      });

      expect(resultadoDe(respuesta).creados.map((c) => c.startTime.slice(0, 10))).toEqual(["2030-02-16", "2030-02-18"]);
      expect(resultadoDe(respuesta).omitidos).toEqual([
        { idCancha, fecha: "2030-02-17", horaInicio: "20:00", motivo: "FUERA_DE_HORARIO" },
      ]);
    });

    it("madrugada: con el viernes de 18:00 a 01:00, el turno de las 00:00 del sábado empieza a las 00:00 del sábado", async () => {
      const idCancha = await crearCancha({ filas: [{ dia: 5, apertura: "18:00", cierre: "01:00" }] });

      const respuesta = await crear({ fecha: "2030-02-16", turnos: [{ idCancha, horaInicio: "00:00" }] });

      expect(resultadoDe(respuesta).creados[0].startTime).toBe("2030-02-16T00:00:00.000Z");
      expect(resultadoDe(respuesta).creados[0].endTime).toBe("2030-02-16T01:00:00.000Z");
    });

    it("sobre una PENDING vencida crea el bloqueo y la reserva queda EXPIRED", async () => {
      const idCancha = await crearCancha();
      const idReserva = await insertarReserva(idCancha, "PENDING", hora(DIA, 20), hora(DIA, 21), true);

      const respuesta = await crear({ fecha: DIA, turnos: [turnoDe(idCancha, 20)] });

      expect(respuesta.status).toBe(201);
      expect((await prisma.booking.findUniqueOrThrow({ where: { id: idReserva } })).status).toBe("EXPIRED");
    });

    it("una cancha ajena o inexistente responde 404 y una inactiva 400, sin crear nada", async () => {
      const propia = await crearCancha();
      const ajena = await crearCancha({ idDelComplejo: idComplejoOtro });
      const inactiva = await crearCancha({ isActive: false });

      const deOtro = await crear({ fecha: DIA, turnos: [turnoDe(propia, 20), turnoDe(ajena, 20)] });
      const inexistente = await crear({ fecha: DIA, turnos: [turnoDe(propia, 20), turnoDe(randomUUID(), 20)] });
      const deInactiva = await crear({ fecha: DIA, turnos: [turnoDe(propia, 20), turnoDe(inactiva, 20)] });

      expect(deOtro.status).toBe(404);
      expect(sinInstancia(deOtro.body as Record<string, unknown>)).toEqual(
        sinInstancia(inexistente.body as Record<string, unknown>),
      );
      expect(deInactiva.status).toBe(400);
      expect(await bloqueosDe(propia)).toHaveLength(0);
      expect(await bloqueosDe(ajena)).toHaveLength(0);
    });

    describe("concurrencia (RES-043, RES-007)", () => {
      it("dos pedidos simultáneos por el mismo turno: uno lo crea y el otro lo omite, sin 409 ni 500", async () => {
        for (const dia of ["2030-03-12", "2030-03-13", "2030-03-14", "2030-03-15", "2030-03-16"]) {
          const idCancha = await crearCancha();
          const pedido = { fecha: dia, turnos: [turnoDe(idCancha, 20)] };

          const respuestas = await Promise.all([crear(pedido), crear(pedido)]);

          expect(respuestas.map((r) => r.status).sort()).toEqual([200, 201]);
          const sinCreados = respuestas.find((r) => r.status === 200);
          expect(resultadoDe(sinCreados as request.Response).omitidos).toEqual([
            { idCancha, fecha: dia, horaInicio: "20:00", motivo: "OCUPADO_POR_BLOQUEO" },
          ]);
          expect(await bloqueosDe(idCancha)).toHaveLength(1);
        }
      });

      it("un pedido de bloqueo y una reserva de jugador simultáneos: exactamente uno ocupa el turno", async () => {
        for (let repeticion = 0; repeticion < 5; repeticion++) {
          const idCancha = await crearCancha();
          const idJugadorNuevo = await crearUsuario("JUGADOR", null);
          const token = conToken(payloadDePrueba("JUGADOR", idJugadorNuevo));

          const [bloqueo, reserva] = await Promise.all([
            crear({ fecha: DIA, turnos: [turnoDe(idCancha, 20)] }),
            reservarComoJugador(idCancha, 20, token),
          ]);

          expect([bloqueo.status, reserva.status]).not.toContain(500);
          const ocupantes = await prisma.booking.count({
            where: { courtId: idCancha, status: { in: ["BLOCKED", "CONFIRMED", "PENDING"] } },
          });
          expect(ocupantes).toBe(1);
          expect(resultadoDe(bloqueo).creados.length + (reserva.status === 201 ? 1 : 0)).toBe(1);
        }
      });

      it("pedidos por las mismas canchas en el mismo orden no se bloquean entre sí", async () => {
        const [idA, idB] = [await crearCancha(), await crearCancha()];

        const respuestas = await Promise.all(
          [19, 20, 21].map((h) => crear({ fecha: DIA, turnos: [turnoDe(idA, h), turnoDe(idB, h)] })),
        );

        expect(respuestas.map((r) => r.status)).toEqual([201, 201, 201]);
        expect(await bloqueosDe(idA)).toHaveLength(3);
        expect(await bloqueosDe(idB)).toHaveLength(3);
      });
    });

    describe("atomicidad por cancha y solape rechazado por el EXCLUDE (doble de conBloqueoDeCancha)", () => {
      type Operacion = (transaccion: Parameters<Parameters<typeof bloqueoCancha.conBloqueoDeCancha>[1]>[0]) => Promise<unknown>;
      const original = bloqueoCancha.conBloqueoDeCancha;

      // Reemplaza `conBloqueoDeCancha`: `comportamiento` decide por cancha y número de llamada si ejecuta lo real.
      const doble = (
        comportamiento: (idCancha: string, llamada: number, real: () => Promise<unknown>) => Promise<unknown>,
      ) => {
        const llamadas = new Map<string, number>();
        return vi.spyOn(bloqueoCancha, "conBloqueoDeCancha").mockImplementation(((idCancha: string, operacion: Operacion) => {
          const llamada = (llamadas.get(idCancha) ?? 0) + 1;
          llamadas.set(idCancha, llamada);
          return comportamiento(idCancha, llamada, () => original(idCancha, operacion));
        }) as unknown as typeof original);
      };

      it("un error inesperado en la segunda cancha responde 500 y no deja bloqueos de esa cancha", async () => {
        const [idPrimera, idSegunda] = [await crearCancha(), await crearCancha()].sort();
        doble(async (idCancha, _llamada, real) => {
          if (idCancha === idSegunda) throw new Error("falla inesperada");
          return real();
        });
        vi.spyOn(console, "error").mockImplementation(() => undefined);

        const respuesta = await crear({ fecha: DIA, turnos: [turnoDe(idSegunda, 20), turnoDe(idPrimera, 20)] });

        expect(respuesta.status).toBe(500);
        expect(await bloqueosDe(idSegunda)).toHaveLength(0);
        expect(await bloqueosDe(idPrimera)).toHaveLength(1);
      });

      it.each([
        ["una reserva", "OCUPADO_POR_RESERVA"],
        ["un bloqueo", "OCUPADO_POR_BLOQUEO"],
      ])("si el EXCLUDE rechaza una vez porque lo ocupó %s, reintenta y lo informa omitido", async (tipo, motivo) => {
        const idCancha = await crearCancha();
        doble(async (_idCancha, llamada, real) => {
          if (llamada > 1) return real();
          if (tipo === "una reserva") await insertarReserva(idCancha, "CONFIRMED", hora(DIA, 20), hora(DIA, 21));
          else await insertarBloqueo(idCancha, hora(DIA, 20), hora(DIA, 21));
          throw new ConflictError("El turno seleccionado ya fue reservado.");
        });

        const respuesta = await crear({ fecha: DIA, turnos: [turnoDe(idCancha, 19), turnoDe(idCancha, 20), turnoDe(idCancha, 21)] });

        expect(respuesta.status).toBe(201);
        expect(resultadoDe(respuesta).creados.map((c) => c.startTime.slice(11, 13))).toEqual(["19", "21"]);
        expect(resultadoDe(respuesta).omitidos).toEqual([{ idCancha, fecha: DIA, horaInicio: "20:00", motivo }]);
      });

      it("si el EXCLUDE rechaza dos veces sin explicación, no crea nada en esa cancha y sigue con las demás", async () => {
        const [idPrimera, idSegunda] = [await crearCancha(), await crearCancha()].sort();
        doble(async (idCancha, _llamada, real) => {
          if (idCancha === idPrimera) throw new ConflictError("El turno seleccionado ya fue reservado.");
          return real();
        });

        const respuesta = await crear({ fecha: DIA, turnos: [turnoDe(idPrimera, 20), turnoDe(idSegunda, 20)] });

        expect(respuesta.status).toBe(201);
        expect(await bloqueosDe(idPrimera)).toHaveLength(0);
        expect(await bloqueosDe(idSegunda)).toHaveLength(1);
        expect(resultadoDe(respuesta).omitidos).toEqual([
          { idCancha: idPrimera, fecha: DIA, horaInicio: "20:00", motivo: "OCUPADO_POR_RESERVA" },
        ]);
      });
    });

    describe("las vías de reserva sobre un turno bloqueado reciben 409 (RES-007)", () => {
      const MENSAJE_OCUPADO = "El turno seleccionado ya fue reservado.";

      it("el jugador, el invitado y el dueño no reservan el turno bloqueado, pero sí los contiguos y los de otra cancha", async () => {
        const [idCancha, idOtra] = [await crearCancha(), await crearCancha()];
        await crear({ fecha: DIA, turnos: [turnoDe(idCancha, 20)] });
        const turno = (h: number) => ({ startTime: hora(DIA, h).toISOString(), endTime: hora(DIA, h + 1).toISOString() });
        const invitado = (courtId: string, h: number) =>
          request(app)
            .post(`/api/v1/negocios/${negocio.slug}/bookings`)
            .send({ courtId, ...turno(h), guestFirstName: "Ana", guestLastName: "Pérez", guestPhone: `+54 9 11 5555-${1000 + h}` });
        const dueno = (courtId: string, h: number) =>
          request(app).post("/api/v1/bookings/admin/create").set(tokenDueno).send({ courtId, ...turno(h) });
        const jugador = async (courtId: string, h: number) =>
          reservarComoJugador(courtId, h, conToken(payloadDePrueba("JUGADOR", await crearUsuario("JUGADOR", null))));

        const bloqueadas = [await jugador(idCancha, 20), await invitado(idCancha, 20), await dueno(idCancha, 20)];

        for (const respuesta of bloqueadas) {
          expect(respuesta.status).toBe(409);
          expect(respuesta.body).toHaveProperty("detail", MENSAJE_OCUPADO);
        }
        expect(JSON.stringify(bloqueadas.map((r) => r.body))).not.toMatch(/bloqueo|BLOCKED/i);
        expect((await invitado(idCancha, 19)).status).toBe(201);
        expect((await dueno(idCancha, 21)).status).toBe(201);
        expect((await jugador(idOtra, 20)).status).toBe(201);
      });
    });
  });
});
