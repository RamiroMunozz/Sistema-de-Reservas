import { createHmac, randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { conectarNegocioFalso, reiniciarConexionesFalsas } from "./ayudantes/conexionMercadoPagoFalsa.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Mercado Pago, simulado: el link de pago sobre un bloqueo nunca debe llegar a él (RES-045).
const { obtenerPago, crearPreferencia } = vi.hoisted(() => ({
  obtenerPago: vi.fn(),
  crearPreferencia: vi.fn(),
}));

vi.mock("../src/core/integraciones/mercadoPago.js", () => ({
  verificarAplicacionConfigurada: vi.fn(),
  crearPreferencia,
  expirarPreferencia: vi.fn(),
  obtenerPago,
  reembolsarPago: vi.fn(),
}));

vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import("./ayudantes/conexionMercadoPagoFalsa.js");
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});

// El límite por IP de la reserva de invitado se lee al cargar la app: se sube para que no interfiera.
vi.hoisted(() => {
  process.env.LIMITE_CREACION_PUBLICA_MAXIMO = "1000";
});

// Un bloqueo de turno no es una reserva (RES-045, D5 y D6): ningún consumidor que cuenta reservas, las lista
// o las opera lo ve, y los que ocupan el turno (disponibilidad, agenda, pago tardío) sí. Contra la base: se toma
// la respuesta de cada consumidor, se insertan bloqueos y se vuelve a pedir. Solo corre contra la base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const SECRETO_WEBHOOK = "secreto_webhook_bloqueos";
const COLECTOR = "111000111";

const DIA = "2030-02-12";
const OTRO_DIA = "2030-02-19";
const DIA_TOPES = "2030-02-14";
const MES = "2030-02";

const hoy = (desplazamientoEnDias: number): string =>
  new Date(Date.now() + desplazamientoEnDias * 86_400_000).toISOString().slice(0, 10);

const hora = (dia: string, h: number) => new Date(`${dia}T${String(h).padStart(2, "0")}:00:00.000Z`);
const turno = (dia: string, h: number) => ({
  startTime: hora(dia, h).toISOString(),
  endTime: hora(dia, h + 1).toISOString(),
});

// `instance` repite la ruta pedida, que cambia con el id; el resto de la respuesta debe ser idéntico.
const sinInstancia = (cuerpo: Record<string, unknown>): Record<string, unknown> => {
  const { instance: _instancia, ...resto } = cuerpo;
  return resto;
};

describe.skipIf(!URL_BASE_DE_PRUEBA)("Los bloqueos de turnos no son reservas (RES-045, ADM-004, ADM-005, ADM-037)", () => {
  let negocio: NegocioDePrueba;
  let otroNegocio: NegocioDePrueba;
  let idCancha: string;
  let idCanchaInactiva: string;
  let idCanchaOtroNegocio: string;
  let idDueno: string;
  let idDuenoOtroNegocio: string;
  let idJugador: string;
  let tokenDueno: { Authorization: string };
  let tokenDuenoOtroNegocio: { Authorization: string };
  let tokenJugador: { Authorization: string };
  let idBloqueoConNota: string;
  let idBloqueoSinNota: string;
  const idsUsuarios: string[] = [];
  const serieId = randomUUID();

  const crearUsuario = async (rol: "JUGADOR" | "DUENO", idNegocio: string | null): Promise<string> => {
    const usuario = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Prueba",
        lastName: "Bloqueos",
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

  const crearCancha = async (idComplejo: string, nombre: string, isActive = true): Promise<string> => {
    const cancha = await prisma.court.create({
      data: { complexId: idComplejo, name: nombre, sport: "pádel", surface: "CEMENTO", pricePerSlot: 1000, isActive },
    });
    return cancha.id;
  };

  const insertarReserva = async (
    estado: "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "EXPIRED",
    dia: string,
    h: number,
    userId: string,
    extras: { guestPhone?: string; courtId?: string } = {},
  ): Promise<string> => {
    const reserva = await prisma.booking.create({
      data: {
        userId: extras.guestPhone ? null : userId,
        guestPhone: extras.guestPhone ?? null,
        guestFirstName: extras.guestPhone ? "Invitado" : null,
        guestLastName: extras.guestPhone ? "Bloqueos" : null,
        courtId: extras.courtId ?? idCancha,
        negocioId: negocio.id,
        startTime: hora(dia, h),
        endTime: hora(dia, h + 1),
        totalPrice: 1000,
        status: estado,
        depositAmount: estado === "PENDING" ? 300 : null,
        expiresAt: estado === "PENDING" ? new Date(Date.now() + 86_400_000) : null,
        politicaCobro: estado === "PENDING" ? "SENA" : null,
      },
    });
    return reserva.id;
  };

  const insertarBloqueo = async (
    courtId: string,
    dia: string,
    h: number,
    datos: { nota?: string | null; serie?: string | null; negocioId?: string; userId?: string } = {},
  ): Promise<string> => {
    const bloqueo = await prisma.booking.create({
      data: {
        userId: datos.userId ?? idDueno,
        courtId,
        negocioId: datos.negocioId ?? negocio.id,
        startTime: hora(dia, h),
        endTime: hora(dia, h + 1),
        totalPrice: 0,
        status: "BLOCKED",
        nota: datos.nota ?? null,
        serieId: datos.serie ?? null,
      },
    });
    return bloqueo.id;
  };

  const pedir = async (ruta: string, token = tokenDueno): Promise<unknown> => {
    const respuesta = await request(app).get(ruta).set(token);
    expect(respuesta.status, ruta).toBe(200);
    return respuesta.body as unknown;
  };

  // La respuesta de cada consumidor que cuenta o lista reservas, para compararla con y sin bloqueos.
  const instantanea = async () => {
    const periodoActual = `startDate=${hoy(-1)}&endDate=${hoy(1)}`;
    return {
      metricas: await pedir(`/api/v1/admin/metrics?${periodoActual}`),
      recaudacion: await pedir(`/api/v1/admin/recaudacion?${periodoActual}`),
      ocupacion: await pedir(`/api/v1/admin/ocupacion?startDate=${MES}-01&endDate=${MES}-28`),
      todas: await pedir("/api/v1/bookings/admin/all"),
      todasPorDia: await pedir(`/api/v1/bookings/admin/all?date=${DIA}`),
      todasPorMes: await pedir(`/api/v1/bookings/admin/all?month=${MES}`),
      todasPorCancha: await pedir(`/api/v1/bookings/admin/all?courtId=${idCancha}`),
      todasPorCanchaInactiva: await pedir(`/api/v1/bookings/admin/all?courtId=${idCanchaInactiva}`),
      complejos: await pedir("/api/v1/admin/complexes"),
      misReservasDelDueno: await pedir("/api/v1/bookings/my-bookings"),
    };
  };

  let antes: Awaited<ReturnType<typeof instantanea>>;
  let despues: Awaited<ReturnType<typeof instantanea>>;

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", SECRETO_WEBHOOK);
    negocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    otroNegocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    const complejo = await prisma.complex.create({
      data: { name: "Complejo", address: "Calle 1", negocioId: negocio.id, depositPercent: 30 },
    });
    const complejoOtro = await prisma.complex.create({
      data: { name: "Complejo otro", address: "Calle 2", negocioId: otroNegocio.id, depositPercent: 30 },
    });
    idCancha = await crearCancha(complejo.id, "Cancha activa");
    idCanchaInactiva = await crearCancha(complejo.id, "Cancha inactiva", false);
    idCanchaOtroNegocio = await crearCancha(complejoOtro.id, "Cancha del otro negocio");
    idDueno = await crearUsuario("DUENO", negocio.id);
    idDuenoOtroNegocio = await crearUsuario("DUENO", otroNegocio.id);
    idJugador = await crearUsuario("JUGADOR", null);
    tokenDueno = conToken(payloadDePrueba("DUENO", idDueno, negocio.id));
    tokenDuenoOtroNegocio = conToken(payloadDePrueba("DUENO", idDuenoOtroNegocio, otroNegocio.id));
    tokenJugador = conToken(payloadDePrueba("JUGADOR", idJugador));

    // Reservas en varios estados, una carga manual del dueño y una futura del jugador.
    await insertarReserva("CONFIRMED", DIA, 10, idJugador);
    await insertarReserva("PENDING", DIA, 11, idJugador);
    await insertarReserva("COMPLETED", DIA, 12, idJugador);
    await insertarReserva("CANCELLED", DIA, 13, idJugador);
    await insertarReserva("CONFIRMED", DIA, 17, idDueno);
    await insertarReserva("CONFIRMED", DIA_TOPES, 18, idJugador);

    antes = await instantanea();

    idBloqueoConNota = await insertarBloqueo(idCancha, DIA, 15, { nota: "Torneo", serie: serieId });
    idBloqueoSinNota = await insertarBloqueo(idCancha, DIA, 16);
    await insertarBloqueo(idCanchaInactiva, DIA, 15, { nota: "Cancha cerrada" });
    await insertarBloqueo(idCancha, OTRO_DIA, 15, { nota: "Torneo", serie: serieId });
    await insertarBloqueo(idCancha, DIA_TOPES, 9);

    despues = await instantanea();
  });

  beforeEach(() => {
    obtenerPago.mockReset();
    crearPreferencia.mockReset();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    reiniciarConexionesFalsas();
    await borrarNegocioDePrueba(negocio.id);
    await borrarNegocioDePrueba(otroNegocio.id);
    await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
  });

  describe("estadísticas y listados del dueño: con bloqueos dan lo mismo que sin ellos", () => {
    it("GET /admin/metrics (ADM-004, ADM-005)", () => {
      expect(despues.metricas).toEqual(antes.metricas);
    });

    it("GET /admin/recaudacion (ADM-026)", () => {
      expect(despues.recaudacion).toEqual(antes.recaudacion);
    });

    it("GET /admin/ocupacion: turnos, estados, minutosOfrecidos y porCancha (ADM-037)", () => {
      expect(despues.ocupacion).toEqual(antes.ocupacion);
    });

    it("GET /bookings/admin/all, sin filtro y con date, month y courtId (ADM-008)", () => {
      expect(despues.todas).toEqual(antes.todas);
      expect(despues.todasPorDia).toEqual(antes.todasPorDia);
      expect(despues.todasPorMes).toEqual(antes.todasPorMes);
      expect(despues.todasPorCancha).toEqual(antes.todasPorCancha);
      expect(despues.todasPorCanchaInactiva).toEqual(antes.todasPorCanchaInactiva);
    });

    it("GET /admin/complexes: reservasFuturas no cuenta los bloqueos", () => {
      expect(despues.complejos).toEqual(antes.complejos);
    });
  });

  describe("el jugador y el dueño como jugador (RES-010, RES-011, RES-031)", () => {
    it("GET /bookings/my-bookings del dueño lista solo su reserva manual (RES-010)", () => {
      expect(despues.misReservasDelDueno).toEqual(antes.misReservasDelDueno);
      expect(despues.misReservasDelDueno as unknown[]).toHaveLength(1);
    });

    it("con solo bloqueos, my-bookings del dueño responde una lista vacía", async () => {
      await insertarBloqueo(idCanchaOtroNegocio, DIA, 9, { negocioId: otroNegocio.id, userId: idDuenoOtroNegocio });

      const respuesta = await request(app).get("/api/v1/bookings/my-bookings").set(tokenDuenoOtroNegocio);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual([]);
    });

    it("PATCH /bookings/:id/cancel sobre un bloqueo responde 404 como un id inexistente y no lo cambia (RES-011)", async () => {
      const idBloqueo = await insertarBloqueo(idCancha, "2030-02-20", 9);
      const inexistente = await request(app).patch(`/api/v1/bookings/${randomUUID()}/cancel`).set(tokenDueno);

      const delDueno = await request(app).patch(`/api/v1/bookings/${idBloqueo}/cancel`).set(tokenDueno);
      const delJugador = await request(app).patch(`/api/v1/bookings/${idBloqueo}/cancel`).set(tokenJugador);

      expect(inexistente.status).toBe(404);
      expect(delDueno.status).toBe(404);
      expect(delDueno.body).toHaveProperty("detail", "Reserva no encontrada.");
      expect(sinInstancia(delDueno.body as Record<string, unknown>)).toEqual(
        sinInstancia(inexistente.body as Record<string, unknown>),
      );
      expect(delJugador.status).toBe(404);
      expect(sinInstancia(delJugador.body as Record<string, unknown>)).toEqual(
        sinInstancia(inexistente.body as Record<string, unknown>),
      );
      const fila = await prisma.booking.findUniqueOrThrow({ where: { id: idBloqueo } });
      expect(fila.status).toBe("BLOCKED");
    });

    it("las vistas del jugador no contienen BLOCKED, nota ni serieId (RES-045)", async () => {
      const idCuenta = await crearUsuario("JUGADOR", null);
      const tokenCuenta = conToken(payloadDePrueba("JUGADOR", idCuenta));
      await insertarReserva("CONFIRMED", DIA_TOPES, 20, idCuenta);

      const creada = await request(app)
        .post("/api/v1/bookings")
        .set(tokenCuenta)
        .send({ courtId: idCancha, ...turno(DIA_TOPES, 19) });
      const mias = await request(app).get("/api/v1/bookings/my-bookings").set(tokenCuenta);

      expect(creada.status).toBe(201);
      expect(mias.status).toBe(200);
      for (const cuerpo of [creada.body as object, ...(mias.body as object[])]) {
        expect(cuerpo).not.toHaveProperty("nota");
        expect(cuerpo).not.toHaveProperty("serieId");
      }
      expect(JSON.stringify([creada.body, mias.body])).not.toContain("BLOCKED");
    });

    it("una cuenta con 1 reserva futura y bloqueos futuros del negocio no llega al tope de 2 (resguardo)", async () => {
      const idOtraCuenta = await crearUsuario("JUGADOR", null);
      await insertarReserva("CONFIRMED", "2030-03-05", 18, idOtraCuenta);
      await insertarBloqueo(idCancha, "2030-03-05", 9);
      await insertarBloqueo(idCancha, "2030-03-05", 10);

      const respuesta = await request(app)
        .post("/api/v1/bookings")
        .set(conToken(payloadDePrueba("JUGADOR", idOtraCuenta)))
        .send({ courtId: idCancha, ...turno("2030-03-05", 19) });

      expect(respuesta.status).toBe(201);
    });

    it("un teléfono de invitado con 1 reserva futura y bloqueos futuros del negocio no llega al tope (resguardo)", async () => {
      const ocho = String(Math.floor(Math.random() * 1e8)).padStart(8, "0");
      await insertarReserva("CONFIRMED", "2030-03-06", 18, idJugador, { guestPhone: `54911${ocho}` });
      await insertarBloqueo(idCancha, "2030-03-06", 9);

      const respuesta = await request(app)
        .post(`/api/v1/negocios/${negocio.slug}/bookings`)
        .send({
          courtId: idCancha,
          ...turno("2030-03-06", 19),
          guestFirstName: "Invitado",
          guestLastName: "Bloqueos",
          guestPhone: `+54 9 11 ${ocho.slice(0, 4)}-${ocho.slice(4)}`,
        });

      expect(respuesta.status).toBe(201);
    });
  });

  describe("operaciones del dueño sobre un bloqueo (RES-014, RES-045)", () => {
    it.each(["CANCELLED", "COMPLETED", "CONFIRMED", "PENDING"])(
      "PATCH /bookings/admin/:id/status con %s responde 409",
      async (destino) => {
        const respuesta = await request(app)
          .patch(`/api/v1/bookings/admin/${idBloqueoConNota}/status`)
          .set(tokenDueno)
          .send({ status: destino });

        expect(respuesta.status).toBe(409);
        expect(respuesta.body).toHaveProperty("detail", `No se puede cambiar una reserva de BLOCKED a ${destino}.`);
      },
    );

    it("PATCH /bookings/admin/:id/status con BLOCKED como destino responde 400", async () => {
      const respuesta = await request(app)
        .patch(`/api/v1/bookings/admin/${idBloqueoConNota}/status`)
        .set(tokenDueno)
        .send({ status: "BLOCKED" });

      expect(respuesta.status).toBe(400);
    });

    it("PUT y DELETE /bookings/admin/:id/cobro responden 409", async () => {
      const registrar = await request(app)
        .put(`/api/v1/bookings/admin/${idBloqueoConNota}/cobro`)
        .set(tokenDueno)
        .send({ medio: "EFECTIVO" });
      const borrar = await request(app).delete(`/api/v1/bookings/admin/${idBloqueoConNota}/cobro`).set(tokenDueno);

      expect(registrar.status).toBe(409);
      expect(borrar.status).toBe(409);
    });

    it("tras las operaciones rechazadas el bloqueo sigue BLOCKED", async () => {
      const fila = await prisma.booking.findUniqueOrThrow({ where: { id: idBloqueoConNota } });

      expect(fila.status).toBe("BLOCKED");
    });
  });

  describe("lo que ocupa el turno incluye al bloqueo (CAN-006, RES-007)", () => {
    it("la disponibilidad pública marca el turno bloqueado ocupado, sin claves nuevas ni la nota", async () => {
      const respuesta = await request(app).get(
        `/api/v1/negocios/${negocio.slug}/courts/${idCancha}/availability?date=${DIA}`,
      );

      expect(respuesta.status).toBe(200);
      const turnos = (respuesta.body as { slots: Array<Record<string, unknown>> }).slots;
      const por = (h: number) => turnos.find((t) => t.startTime === hora(DIA, h).toISOString());

      expect(por(15)?.isAvailable).toBe(false);
      expect(por(16)?.isAvailable).toBe(false);
      expect(por(14)?.isAvailable).toBe(true);
      expect(por(18)?.isAvailable).toBe(true);
      expect(Object.keys(por(15) ?? {}).sort()).toEqual(["endTime", "isAvailable", "startTime"]);
      expect(JSON.stringify(respuesta.body)).not.toContain("Torneo");
    });

    it("la agenda GET /bookings/admin/daily incluye el bloqueo con status BLOCKED y totalPrice 0", async () => {
      const agenda = (await pedir(`/api/v1/bookings/admin/daily?date=${DIA}`)) as Array<{
        id: string;
        status: string;
        totalPrice: number | string;
      }>;
      const bloqueo = agenda.find((fila) => fila.id === idBloqueoSinNota);

      expect(bloqueo?.status).toBe("BLOCKED");
      expect(Number(bloqueo?.totalPrice)).toBe(0);
    });

    it("la vista del dueño informa nota y serieId: del bloqueo con sus valores y de toda reserva en null (RES-013, RES-016)", async () => {
      // Un bloqueo de otro negocio y uno ya liberado (borrado) no figuran en la agenda del dueño.
      const idDeOtroNegocio = await insertarBloqueo(idCanchaOtroNegocio, DIA, 20, {
        nota: "Ajeno",
        negocioId: otroNegocio.id,
        userId: idDuenoOtroNegocio,
      });
      const idLiberado = await insertarBloqueo(idCancha, DIA, 21, { nota: "Liberado" });
      await prisma.booking.delete({ where: { id: idLiberado } });

      const agenda = (await pedir(`/api/v1/bookings/admin/daily?date=${DIA}`)) as Array<Record<string, unknown>>;
      const porId = (id: string) => agenda.find((fila) => fila.id === id);

      expect(porId(idBloqueoConNota)).toMatchObject({
        status: "BLOCKED",
        totalPrice: 0,
        nota: "Torneo",
        serieId,
        depositAmount: null,
        depositStatus: null,
        payments: [],
        saldoPendiente: 0,
      });
      expect(porId(idBloqueoSinNota)).toMatchObject({ status: "BLOCKED", nota: null, serieId: null });
      expect(porId(idDeOtroNegocio)).toBeUndefined();
      expect(porId(idLiberado)).toBeUndefined();
      const reservas = agenda.filter((fila) => fila.status !== "BLOCKED");
      expect(reservas.length).toBeGreaterThan(0);
      for (const reserva of reservas) {
        expect(reserva).toMatchObject({ nota: null, serieId: null });
      }
      await prisma.booking.delete({ where: { id: idDeOtroNegocio } });
    });
  });

  describe("pagos sobre un bloqueo (RES-045, PAG-003)", () => {
    const enviarWebhook = (idPagoMp: string, idNegocio: string) => {
      const ts = "1704908010";
      const idPedido = `pedido-${idPagoMp}`;
      const firma = createHmac("sha256", SECRETO_WEBHOOK)
        .update(`id:${idPagoMp};request-id:${idPedido};ts:${ts};`)
        .digest("hex");

      return request(app)
        .post(`/api/v1/payments/webhook?data.id=${idPagoMp}&type=payment&negocio=${idNegocio}`)
        .set({ "x-signature": `ts=${ts},v1=${firma}`, "x-request-id": idPedido })
        .send({ type: "payment" });
    };

    const pagoAprobadoDe = (idReserva: string) =>
      obtenerPago.mockResolvedValue({
        status: "approved",
        transaction_amount: 1000,
        external_reference: idReserva,
        collector_id: Number(COLECTOR),
      });

    it("POST /payments/create-preference sobre un bloqueo responde 404 como un id inexistente, sin llamar a Mercado Pago", async () => {
      const inexistente = await request(app)
        .post("/api/v1/payments/create-preference")
        .set(tokenDueno)
        .send({ bookingId: randomUUID() });
      const bloqueo = await request(app)
        .post("/api/v1/payments/create-preference")
        .set(tokenDueno)
        .send({ bookingId: idBloqueoConNota });

      expect(inexistente.status).toBe(404);
      expect(bloqueo.status).toBe(404);
      expect(bloqueo.body).toEqual(inexistente.body);
      expect(crearPreferencia).not.toHaveBeenCalled();
    });

    it("el webhook con un pago aprobado de un bloqueo responde 200, avisa que la reserva no existe y no registra el pago", async () => {
      conectarNegocioFalso(negocio.id, { mpUserId: COLECTOR });
      pagoAprobadoDe(idBloqueoConNota);
      const advertencia = vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const idPagoMp = String(Math.floor(Math.random() * 1e12) + 1e12);

      const respuesta = await enviarWebhook(idPagoMp, negocio.id);

      const avisos = advertencia.mock.calls.map((llamada) => String(llamada[0])).join("\n");
      advertencia.mockRestore();
      expect(respuesta.status).toBe(200);
      expect(avisos).toContain("requiere revisión manual: la reserva no existe en el sistema");
      expect(await prisma.bookingPayment.count({ where: { mpPaymentId: idPagoMp } })).toBe(0);
      expect(await prisma.bookingPayment.count({ where: { bookingId: idBloqueoConNota } })).toBe(0);
      const fila = await prisma.booking.findUniqueOrThrow({ where: { id: idBloqueoConNota } });
      expect(fila.status).toBe("BLOCKED");
    });

    it("un pago aprobado sobre una reserva EXPIRED cuyo turno quedó bloqueado deja la reserva EXPIRED y el pago SLOT_TAKEN (resguardo)", async () => {
      conectarNegocioFalso(negocio.id, { mpUserId: COLECTOR });
      const idVencida = await insertarReserva("EXPIRED", DIA, 20, idJugador);
      await insertarBloqueo(idCancha, DIA, 20);
      pagoAprobadoDe(idVencida);
      const idPagoMp = String(Math.floor(Math.random() * 1e12) + 1e12);

      const respuesta = await enviarWebhook(idPagoMp, negocio.id);

      expect(respuesta.status).toBe(200);
      const reserva = await prisma.booking.findUniqueOrThrow({ where: { id: idVencida } });
      const pago = await prisma.bookingPayment.findUniqueOrThrow({ where: { mpPaymentId: idPagoMp } });
      expect(reserva.status).toBe("EXPIRED");
      expect(pago.refundReason).toBe("SLOT_TAKEN");
    });
  });
});
