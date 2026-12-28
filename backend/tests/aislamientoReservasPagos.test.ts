import { createHmac, randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { ejecutarBarridoDeVencidas } from "../src/modules/bookings/barridoVencidas.js";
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
  solicitudesDeConexionFalsa,
} from "./ayudantes/conexionMercadoPagoFalsa.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Mercado Pago, simulado: el aislamiento exige que un pago ajeno nunca llegue a él y que cada
// operación use el token de su negocio (PAG-029). Los mocks reciben el cliente, así que registran el token.
const { obtenerPago, reembolsarPago, crearPreferencia, expirarPreferencia } = vi.hoisted(() => ({
  obtenerPago: vi.fn(),
  reembolsarPago: vi.fn(),
  crearPreferencia: vi.fn(),
  expirarPreferencia: vi.fn(),
}));

vi.mock("../src/core/integraciones/mercadoPago.js", () => ({
  verificarAplicacionConfigurada: vi.fn(),
  crearPreferencia,
  expirarPreferencia,
  obtenerPago,
  reembolsarPago,
}));

// El servicio de conexión se reemplaza por el ayudante: un cliente por negocio, sin base ni cifrado.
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

// Aislamiento entre negocios en reservas y pagos (NEG-010, RES-005, RES-010, RES-013,
// RES-015, RES-016, RES-021, RES-036, PAG-024). El dueño A opera con ids de B: la respuesta es la
// misma que para un id inexistente y el recurso de B no cambia. Solo corre contra la base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";

const DIA_DUENO = "2033-03-10";
const DIA_JUGADOR = "2033-03-11";

// `instance` repite la ruta pedida, que cambia con el id; el resto de la respuesta debe ser idéntico.
const sinInstancia = (cuerpo: Record<string, unknown>): Record<string, unknown> => {
  const { instance: _instancia, ...resto } = cuerpo;
  return resto;
};

const turno = (dia: string, hora: number) => ({
  startTime: `${dia}T${String(hora).padStart(2, "0")}:00:00.000Z`,
  endTime: `${dia}T${String(hora + 1).padStart(2, "0")}:00:00.000Z`,
});

describe.skipIf(!URL_BASE_DE_PRUEBA)("Aislamiento de reservas y pagos entre negocios", () => {
  let negocioA: NegocioDePrueba;
  let negocioB: NegocioDePrueba;
  let negocioInactivo: NegocioDePrueba;
  let idCanchaA: string;
  let idCanchaB: string;
  let idCanchaInactivo: string;
  let idJugador: string;
  let idReservaB: string;
  let idPagoA: string;
  let idPagoB: string;
  let tokenDuenoA: { Authorization: string };
  let tokenJugador: { Authorization: string };
  const idsUsuarios: string[] = [];

  const crearCancha = async (idComplejo: string): Promise<string> => {
    const cancha = await prisma.court.create({
      data: {
        complexId: idComplejo,
        name: "Cancha de prueba",
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      },
    });
    return cancha.id;
  };

  const crearComplejoConCancha = async (idNegocio: string): Promise<string> => {
    const complejo = await prisma.complex.create({
      data: { name: "Complejo de prueba", address: "Calle 1", negocioId: idNegocio },
    });
    return crearCancha(complejo.id);
  };

  const crearReserva = async (
    courtId: string,
    negocioId: string,
    userId: string,
    hora: number,
  ): Promise<string> => {
    const reserva = await prisma.booking.create({
      data: {
        userId,
        courtId,
        negocioId,
        startTime: new Date(turno("2033-04-01", hora).startTime),
        endTime: new Date(turno("2033-04-01", hora).endTime),
        totalPrice: 1000,
        status: "CONFIRMED",
      },
    });
    return reserva.id;
  };

  const crearPago = async (bookingId: string): Promise<string> => {
    const pago = await prisma.bookingPayment.create({
      data: {
        bookingId,
        mpPaymentId: String(Math.floor(Math.random() * 1e12)),
        amount: 1000,
        isValid: false,
        refundReason: "SLOT_TAKEN",
      },
    });
    return pago.id;
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);

    negocioA = await crearNegocioDePrueba();
    negocioB = await crearNegocioDePrueba();
    negocioInactivo = await crearNegocioDePrueba();
    await prisma.negocio.update({ where: { id: negocioInactivo.id }, data: { activo: false } });

    idCanchaA = await crearComplejoConCancha(negocioA.id);
    idCanchaB = await crearComplejoConCancha(negocioB.id);
    idCanchaInactivo = await crearComplejoConCancha(negocioInactivo.id);

    const jugador = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Jugador",
        lastName: "Global",
        role: "JUGADOR",
      },
    });
    idJugador = jugador.id;
    idsUsuarios.push(jugador.id);

    idReservaB = await crearReserva(idCanchaB, negocioB.id, idJugador, 10);
    const idReservaA = await crearReserva(idCanchaA, negocioA.id, idJugador, 12);
    idPagoA = await crearPago(idReservaA);
    idPagoB = await crearPago(idReservaB);

    // El dueño de A existe en la base: la reserva manual guarda su id como titular.
    const duenoA = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Dueño",
        lastName: "A",
        role: "DUENO",
        negocioId: negocioA.id,
      },
    });
    tokenDuenoA = {
      Authorization: `Bearer ${firmarToken(
        SECRETO_DE_PRUEBA,
        payloadDePrueba("DUENO", duenoA.id, negocioA.id),
      )}`,
    };
    tokenJugador = {
      Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("JUGADOR", idJugador))}`,
    };
  });

  beforeEach(() => {
    reiniciarConexionesFalsas();
    conectarNegocioFalso(negocioA.id);
    conectarNegocioFalso(negocioB.id);
    obtenerPago.mockReset().mockResolvedValue({ id: "1", status: "approved" });
    reembolsarPago.mockReset().mockResolvedValue({ id: 1 });
    crearPreferencia.mockReset().mockImplementation(async () => ({
      id: `preferencia-${randomUUID()}`,
      initPoint: "https://pago.test/init",
      sandboxInitPoint: undefined,
    }));
    expirarPreferencia.mockReset().mockResolvedValue(undefined);
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (negocioA) await borrarNegocioDePrueba(negocioA.id);
    if (negocioB) await borrarNegocioDePrueba(negocioB.id);
    if (negocioInactivo) await borrarNegocioDePrueba(negocioInactivo.id);
    if (idsUsuarios.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
    }
  });

  describe("cambio de estado (RES-013, RES-015)", () => {
    it("sobre una reserva de B responde igual que sobre una inexistente y no la modifica", async () => {
      const ajena = await request(app)
        .patch(`/api/v1/bookings/admin/${idReservaB}/status`)
        .set(tokenDuenoA)
        .send({ status: "CANCELLED" });
      const inexistente = await request(app)
        .patch(`/api/v1/bookings/admin/${randomUUID()}/status`)
        .set(tokenDuenoA)
        .send({ status: "CANCELLED" });

      expect(ajena.status).toBe(404);
      expect(ajena.status).toBe(inexistente.status);
      expect(sinInstancia(ajena.body)).toEqual(sinInstancia(inexistente.body));
      const reserva = await prisma.booking.findUniqueOrThrow({ where: { id: idReservaB } });
      expect(reserva.status).toBe("CONFIRMED");
    });
  });

  describe("cancelación del jugador (RES-011)", () => {
    it("sobre una reserva de otra cuenta o de invitado responde igual que sobre una inexistente y no la modifica", async () => {
      const otroJugador = await prisma.user.create({
        data: {
          email: `${randomUUID()}@prueba.test`,
          passwordHash: "hash",
          firstName: "Otro",
          lastName: "Jugador",
          role: "JUGADOR",
        },
      });
      idsUsuarios.push(otroJugador.id);
      const idAjena = await crearReserva(idCanchaB, negocioB.id, otroJugador.id, 8);
      const invitada = await prisma.booking.create({
        data: {
          courtId: idCanchaA,
          negocioId: negocioA.id,
          startTime: new Date(turno("2033-04-01", 8).startTime),
          endTime: new Date(turno("2033-04-01", 8).endTime),
          totalPrice: 1000,
          status: "CONFIRMED",
          guestFirstName: "Ana",
          guestLastName: "Pérez",
          guestPhone: "+5491155550009",
          accessTokenHash: randomUUID(),
        },
      });
      const cancelar = (id: string) =>
        request(app).patch(`/api/v1/bookings/${id}/cancel`).set(tokenJugador);

      const inexistente = await cancelar(randomUUID());

      for (const id of [idAjena, invitada.id]) {
        const respuesta = await cancelar(id);

        expect(respuesta.status).toBe(404);
        expect(respuesta.status).toBe(inexistente.status);
        expect(sinInstancia(respuesta.body)).toEqual(sinInstancia(inexistente.body));
        const reserva = await prisma.booking.findUniqueOrThrow({ where: { id } });
        expect(reserva.status).toBe("CONFIRMED");
      }
    });
  });

  describe("creación por el dueño (RES-010)", () => {
    const cuerpoDe = (courtId: string, hora: number) => ({
      courtId,
      ...turno(DIA_DUENO, hora),
      paymentMethod: "CASH",
    });

    it("con un courtId de B responde igual que con uno inexistente y no crea nada", async () => {
      const ajena = await request(app)
        .post("/api/v1/bookings/admin/create")
        .set(tokenDuenoA)
        .send(cuerpoDe(idCanchaB, 9));
      const inexistente = await request(app)
        .post("/api/v1/bookings/admin/create")
        .set(tokenDuenoA)
        .send(cuerpoDe(randomUUID(), 9));

      expect(ajena.status).toBe(400);
      expect(ajena.body.detail).toBe("La cancha no existe.");
      expect(ajena.status).toBe(inexistente.status);
      expect(sinInstancia(ajena.body)).toEqual(sinInstancia(inexistente.body));
      expect(await prisma.booking.count({ where: { courtId: idCanchaB, startTime: new Date(turno(DIA_DUENO, 9).startTime) } })).toBe(0);
    });

    it("con una cancha propia crea la reserva con el negocio de A", async () => {
      const respuesta = await request(app)
        .post("/api/v1/bookings/admin/create")
        .set(tokenDuenoA)
        .send(cuerpoDe(idCanchaA, 9));

      expect(respuesta.status).toBe(201);
      const reserva = await prisma.booking.findUniqueOrThrow({ where: { id: respuesta.body.id } });
      expect(reserva.negocioId).toBe(negocioA.id);
    });
  });

  describe("reembolso (PAG-024)", () => {
    const ruta = (id: string) => `/api/v1/payments/admin/payments/${id}/refund`;

    it("de un pago de B responde igual que uno inexistente y no llama a Mercado Pago", async () => {
      const ajeno = await request(app).post(ruta(idPagoB)).set(tokenDuenoA);
      const inexistente = await request(app).post(ruta(randomUUID())).set(tokenDuenoA);

      expect(ajeno.status).toBe(404);
      expect(ajeno.body.detail).toBe("Pago no encontrado.");
      expect(sinInstancia(ajeno.body)).toEqual(sinInstancia(inexistente.body));
      expect(obtenerPago).not.toHaveBeenCalled();
      expect(reembolsarPago).not.toHaveBeenCalled();
      const pago = await prisma.bookingPayment.findUniqueOrThrow({ where: { id: idPagoB } });
      expect(pago.refundedAt).toBeNull();
    });

    it("de un pago propio lo reembolsa en Mercado Pago", async () => {
      const respuesta = await request(app).post(ruta(idPagoA)).set(tokenDuenoA);

      expect(respuesta.status).toBe(200);
      expect(reembolsarPago).toHaveBeenCalledTimes(1);
      const pago = await prisma.bookingPayment.findUniqueOrThrow({ where: { id: idPagoA } });
      expect(pago.refundedAt).not.toBeNull();
    });
  });

  describe("token de cada negocio en los cobros (PAG-029)", () => {
    const tokenDe = (idNegocio: string) => `token-del-negocio-${idNegocio}`;

    const reservarComoInvitado = (slug: string, idCancha: string, telefono: string, hora = 10) =>
      request(app)
        .post(`/api/v1/negocios/${slug}/bookings`)
        .send({
          courtId: idCancha,
          ...turno("2033-05-02", hora),
          guestFirstName: "Ana",
          guestLastName: "Pérez",
          guestPhone: telefono,
        });

    it("la preferencia de cada reserva de invitado usa el token de su negocio y nunca el de otro", async () => {
      const enA = await reservarComoInvitado(negocioA.slug, idCanchaA, "+54 9 11 5555-0001");
      const enB = await reservarComoInvitado(negocioB.slug, idCanchaB, "+54 9 11 5555-0002");

      expect(enA.status).toBe(201);
      expect(enB.status).toBe(201);
      const clientes = crearPreferencia.mock.calls.map(
        (llamada) => [llamada[0].accessToken, llamada[1]] as [string, string],
      );
      expect(clientes).toEqual([
        [tokenDe(negocioA.id), negocioA.id],
        [tokenDe(negocioB.id), negocioB.id],
      ]);
    });

    it("al cancelar, el link se vence con el token del negocio de la reserva", async () => {
      // Otra hora: el turno de las 10 en B sigue ocupado por la reserva PENDING de la prueba anterior.
      const enB = await reservarComoInvitado(negocioB.slug, idCanchaB, "+54 9 11 5555-0003", 11);
      expect(enB.status).toBe(201);
      expirarPreferencia.mockClear();

      const cancelada = await request(app).patch(`/api/v1/public/bookings/${enB.body.token}/cancel`);

      expect(cancelada.status).toBe(200);
      expect(expirarPreferencia).toHaveBeenCalledTimes(1);
      expect(expirarPreferencia.mock.calls[0][0].accessToken).toBe(tokenDe(negocioB.id));
    });

    it("la consulta y la cancelación por token informan el slug de su negocio y el plazo (RES-028)", async () => {
      const enB = await reservarComoInvitado(negocioB.slug, idCanchaB, "+54 9 11 5555-0004", 12);
      expect(enB.status).toBe(201);
      const ruta = `/api/v1/public/bookings/${enB.body.token}`;

      const consultada = await request(app).get(ruta);
      const cancelada = await request(app).patch(`${ruta}/cancel`);

      expect(consultada.body.negocio).toEqual({ slug: negocioB.slug });
      // La reserva nace con 15 minutos de plazo.
      expect(consultada.body.segundosRestantes).toBeGreaterThan(14 * 60);
      expect(consultada.body.segundosRestantes).toBeLessThanOrEqual(15 * 60);
      expect(cancelada.body.negocio).toEqual({ slug: negocioB.slug });
      expect(cancelada.body.segundosRestantes).toBeNull();
    });

    it("el reembolso del dueño de A usa el token de A", async () => {
      const idReservaNueva = await crearReserva(idCanchaA, negocioA.id, idJugador, 16);
      const idPagoNuevo = await crearPago(idReservaNueva);

      const respuesta = await request(app)
        .post(`/api/v1/payments/admin/payments/${idPagoNuevo}/refund`)
        .set(tokenDuenoA);

      expect(respuesta.status).toBe(200);
      expect(obtenerPago.mock.calls.map((llamada) => llamada[0].accessToken)).toEqual([
        tokenDe(negocioA.id),
      ]);
      expect(reembolsarPago.mock.calls.map((llamada) => llamada[0].accessToken)).toEqual([
        tokenDe(negocioA.id),
      ]);
    });

    it("un negocio desconectado no reembolsa con el token de otro: 503 y el pago sigue pendiente", async () => {
      reiniciarConexionesFalsas();
      conectarNegocioFalso(negocioB.id);
      const idReservaNueva = await crearReserva(idCanchaA, negocioA.id, idJugador, 15);
      const idPagoNuevo = await crearPago(idReservaNueva);

      const respuesta = await request(app)
        .post(`/api/v1/payments/admin/payments/${idPagoNuevo}/refund`)
        .set(tokenDuenoA);

      expect(respuesta.status).toBe(503);
      expect(obtenerPago).not.toHaveBeenCalled();
      expect(reembolsarPago).not.toHaveBeenCalled();
      const pago = await prisma.bookingPayment.findUniqueOrThrow({ where: { id: idPagoNuevo } });
      expect(pago.refundedAt).toBeNull();
    });
  });

  describe("webhook: pertenencia del pago (PAG-027, PAG-028)", () => {
    const SECRETO_WEBHOOK = "secreto_webhook_aislamiento";
    const COLECTOR_A = "111000111";
    const COLECTOR_B = "222000222";
    let siguienteHora = 17;

    beforeAll(() => {
      vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", SECRETO_WEBHOOK);
    });

    // Una reserva PENDING de B con su pago aprobado simulado en Mercado Pago.
    const prepararPagoAprobadoDeB = async (colector: string) => {
      const hora = siguienteHora;
      siguienteHora += 1;
      const reserva = await prisma.booking.create({
        data: {
          userId: idJugador,
          courtId: idCanchaB,
          negocioId: negocioB.id,
          startTime: new Date(turno("2033-04-02", hora).startTime),
          endTime: new Date(turno("2033-04-02", hora).endTime),
          totalPrice: 1000,
          status: "PENDING",
        },
      });
      const idPagoMp = String(Math.floor(Math.random() * 1e12) + 1e12);
      obtenerPago.mockReset().mockResolvedValue({
        status: "approved",
        transaction_amount: 1000,
        external_reference: reserva.id,
        collector_id: Number(colector),
      });
      return { idReserva: reserva.id, idPagoMp };
    };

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

    const leerResultado = async (idReserva: string, idPagoMp: string) => ({
      reserva: await prisma.booking.findUniqueOrThrow({ where: { id: idReserva } }),
      pagos: await prisma.bookingPayment.count({ where: { mpPaymentId: idPagoMp } }),
    });

    it("con ?negocio=A falsificado, el pago aprobado de una reserva de B responde 200 y no cambia nada", async () => {
      conectarNegocioFalso(negocioA.id, { mpUserId: COLECTOR_A });
      conectarNegocioFalso(negocioB.id, { mpUserId: COLECTOR_B });
      // El pago es de la cuenta de B: consultado con el token de A, Mercado Pago lo informaría así.
      const { idReserva, idPagoMp } = await prepararPagoAprobadoDeB(COLECTOR_B);

      const respuesta = await enviarWebhook(idPagoMp, negocioA.id);

      expect(respuesta.status).toBe(200);
      const { reserva, pagos } = await leerResultado(idReserva, idPagoMp);
      expect(reserva.status).toBe("PENDING");
      expect(pagos).toBe(0);
    });

    it("A y B con el mismo mpUserId: ?negocio=A para una reserva de B no registra el pago", async () => {
      conectarNegocioFalso(negocioA.id, { mpUserId: COLECTOR_B });
      conectarNegocioFalso(negocioB.id, { mpUserId: COLECTOR_B });
      const { idReserva, idPagoMp } = await prepararPagoAprobadoDeB(COLECTOR_B);

      const respuesta = await enviarWebhook(idPagoMp, negocioA.id);

      expect(respuesta.status).toBe(200);
      const { reserva, pagos } = await leerResultado(idReserva, idPagoMp);
      expect(reserva.status).toBe("PENDING");
      expect(pagos).toBe(0);
    });

    it("con ?negocio=B y el collector_id de B registra el pago y confirma la reserva", async () => {
      conectarNegocioFalso(negocioA.id, { mpUserId: COLECTOR_A });
      conectarNegocioFalso(negocioB.id, { mpUserId: COLECTOR_B });
      const { idReserva, idPagoMp } = await prepararPagoAprobadoDeB(COLECTOR_B);

      const respuesta = await enviarWebhook(idPagoMp, negocioB.id);

      expect(respuesta.status).toBe(200);
      const { reserva, pagos } = await leerResultado(idReserva, idPagoMp);
      expect(reserva.status).toBe("CONFIRMED");
      expect(pagos).toBe(1);
      expect(obtenerPago.mock.calls.map((llamada) => llamada[0].accessToken)).toEqual([
        `token-del-negocio-${negocioB.id}`,
      ]);
    });

    it("un negocio sin conexión responde 200 sin registrar el pago", async () => {
      reiniciarConexionesFalsas();
      const { idReserva, idPagoMp } = await prepararPagoAprobadoDeB(COLECTOR_B);

      const respuesta = await enviarWebhook(idPagoMp, negocioB.id);

      expect(respuesta.status).toBe(200);
      expect(obtenerPago).not.toHaveBeenCalled();
      const { reserva, pagos } = await leerResultado(idReserva, idPagoMp);
      expect(reserva.status).toBe("PENDING");
      expect(pagos).toBe(0);
    });
  });

  describe("reserva del jugador (RES-005, NEG-010)", () => {
    const cuerpoDe = (courtId: string, hora: number) => ({
      courtId,
      ...turno(DIA_JUGADOR, hora),
      paymentMethod: "CASH",
    });

    it("en un negocio inactivo responde igual que con una cancha inexistente", async () => {
      const inactivo = await request(app)
        .post("/api/v1/bookings")
        .set(tokenJugador)
        .send(cuerpoDe(idCanchaInactivo, 9));
      const inexistente = await request(app)
        .post("/api/v1/bookings")
        .set(tokenJugador)
        .send(cuerpoDe(randomUUID(), 9));

      expect(inactivo.status).toBe(400);
      expect(inactivo.body.detail).toBe("La cancha no existe.");
      expect(sinInstancia(inactivo.body)).toEqual(sinInstancia(inexistente.body));
      expect(await prisma.booking.count({ where: { courtId: idCanchaInactivo } })).toBe(0);
    });

    it("en un negocio inactivo con cobro en línea y conexión no crea reserva ni preferencia, con cuenta ni como invitado (NEG-022)", async () => {
      await fijarPoliticaDeCobro(negocioInactivo.id, "TOTAL_ONLINE");
      conectarNegocioFalso(negocioInactivo.id);
      const { courtId, startTime, endTime } = cuerpoDe(idCanchaInactivo, 9);

      const conCuenta = await request(app)
        .post("/api/v1/bookings")
        .set(tokenJugador)
        .send({ courtId, startTime, endTime });
      const comoInvitado = await request(app)
        .post(`/api/v1/negocios/${negocioInactivo.slug}/bookings`)
        .send({
          courtId,
          startTime,
          endTime,
          guestFirstName: "Invitado",
          guestLastName: "Suspendido",
          guestPhone: "5492604000222",
        });

      expect(conCuenta.status).toBe(400);
      expect(comoInvitado.status).toBe(404);
      expect(solicitudesDeConexionFalsa()).toHaveLength(0);
      expect(crearPreferencia).not.toHaveBeenCalled();
      expect(await prisma.booking.count({ where: { courtId: idCanchaInactivo } })).toBe(0);
    });

    it("en cualquier negocio activo funciona con la misma cuenta (cuenta global)", async () => {
      const enA = await request(app)
        .post("/api/v1/bookings")
        .set(tokenJugador)
        .send(cuerpoDe(idCanchaA, 9));
      const enB = await request(app)
        .post("/api/v1/bookings")
        .set(tokenJugador)
        .send(cuerpoDe(idCanchaB, 9));

      expect(enA.status).toBe(201);
      expect(enB.status).toBe(201);
      expect(enA.body.negocio.slug).toBe(negocioA.slug);
      expect(enB.body.negocio.slug).toBe(negocioB.slug);
    });
  });

  describe("Mis reservas (RES-021)", () => {
    it("incluye el negocio { nombre, slug } de cada reserva, de negocios distintos", async () => {
      const respuesta = await request(app).get("/api/v1/bookings/my-bookings").set(tokenJugador);

      expect(respuesta.status).toBe(200);
      const reservas = respuesta.body as Array<{
        courtId: string;
        negocio: { nombre: string; slug: string };
      }>;
      const deA = reservas.filter((r) => r.courtId === idCanchaA);
      const deB = reservas.filter((r) => r.courtId === idCanchaB);
      expect(deA.length).toBeGreaterThan(0);
      expect(deB.length).toBeGreaterThan(0);
      expect(deA.every((r) => r.negocio.slug === negocioA.slug)).toBe(true);
      expect(deB.every((r) => r.negocio.slug === negocioB.slug)).toBe(true);
      expect(deA[0]?.negocio.nombre).toBe(`Negocio ${negocioA.slug}`);
    });
  });

  describe("barrido de vencidas (NEG-010, RES-027)", () => {
    const DIA_BARRIDO = "2033-06-01";

    const crearReservaDeInvitado = async (
      courtId: string,
      negocioId: string,
      hora: number,
      expiresAt: Date,
    ): Promise<string> => {
      const reserva = await prisma.booking.create({
        data: {
          courtId,
          negocioId,
          startTime: new Date(turno(DIA_BARRIDO, hora).startTime),
          endTime: new Date(turno(DIA_BARRIDO, hora).endTime),
          totalPrice: 1000,
          status: "PENDING",
          guestFirstName: "Invitado",
          guestLastName: "Barrido",
          guestPhone: "5492604000111",
          expiresAt,
        },
      });
      return reserva.id;
    };

    it("pasa a EXPIRED las vencidas de los dos negocios y no toca la vigente", async () => {
      const haceUnMinuto = new Date(Date.now() - 60_000);
      const enQuinceMinutos = new Date(Date.now() + 15 * 60_000);
      const idVencidaA = await crearReservaDeInvitado(idCanchaA, negocioA.id, 10, haceUnMinuto);
      const idVencidaB = await crearReservaDeInvitado(idCanchaB, negocioB.id, 10, haceUnMinuto);
      const idVigenteA = await crearReservaDeInvitado(idCanchaA, negocioA.id, 12, enQuinceMinutos);
      const estados = async (): Promise<string[]> => {
        const filas = await prisma.booking.findMany({
          where: { id: { in: [idVencidaA, idVencidaB, idVigenteA] } },
        });
        return [idVencidaA, idVencidaB, idVigenteA].map(
          (id) => filas.find((fila) => fila.id === id)?.status ?? "AUSENTE",
        );
      };
      expect(await estados()).toEqual(["PENDING", "PENDING", "PENDING"]);

      await ejecutarBarridoDeVencidas();

      expect(await estados()).toEqual(["EXPIRED", "EXPIRED", "PENDING"]);
    });
  });
});
