import { createHmac, randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { conectarNegocioFalso, reiniciarConexionesFalsas } from "./ayudantes/conexionMercadoPagoFalsa.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Mercado Pago, simulado: el aviso de un pago sobre un bloqueo no debe impedir liberarlo (RES-044, RES-045).
const { obtenerPago } = vi.hoisted(() => ({ obtenerPago: vi.fn() }));

vi.mock("../src/core/integraciones/mercadoPago.js", () => ({
  verificarAplicacionConfigurada: vi.fn(),
  crearPreferencia: vi.fn(),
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

// Liberación de bloqueos por turno y por serie (RES-044, CAN-021, NEG-010; D11 y D12). Contra la base
// descartable: escribe y borra reservas y bloqueos. Con solo DATABASE_URL estas pruebas se omiten.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const SECRETO_WEBHOOK = "secreto_webhook_liberacion";
const COLECTOR = "222000222";
const RUTA = "/api/v1/bookings/admin/bloqueos";

// Cuatro martes seguidos (dayOfWeek 2) en el futuro.
const DIAS_DE_LA_SERIE = ["2030-02-12", "2030-02-19", "2030-02-26", "2030-03-05"];
const SABADO = "2030-02-16";

const hora = (dia: string, h: number) => new Date(`${dia}T${String(h).padStart(2, "0")}:00:00.000Z`);
const horaDeTabla = (texto: string) => new Date(`1970-01-01T${texto}:00.000Z`);

// `instance` repite la ruta pedida; el resto de un 404 debe ser idéntico para cualquier id que no sea un bloqueo propio.
const sinInstancia = (cuerpo: Record<string, unknown>): Record<string, unknown> => {
  const { instance: _instancia, ...resto } = cuerpo;
  return resto;
};

describe.skipIf(!URL_BASE_DE_PRUEBA)("Liberación de bloqueos de turnos (RES-044)", () => {
  let negocio: NegocioDePrueba;
  let otroNegocio: NegocioDePrueba;
  let idDueno: string;
  let idDuenoOtro: string;
  let idJugador: string;
  let idComplejo: string;
  let idComplejoOtro: string;
  let tokenDueno: { Authorization: string };
  let tokenJugador: { Authorization: string };
  const idsUsuarios: string[] = [];

  const crearUsuario = async (rol: "JUGADOR" | "DUENO", idNegocio: string | null): Promise<string> => {
    const usuario = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Prueba",
        lastName: "Liberacion",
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
    opciones: { idDelComplejo?: string; isActive?: boolean; cerradoElSabado?: boolean } = {},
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
    if (opciones.cerradoElSabado) {
      await prisma.courtSchedule.create({
        data: {
          courtId: cancha.id,
          dayOfWeek: 6,
          openTime: horaDeTabla("08:00"),
          closeTime: horaDeTabla("08:00"),
          slotDurationMinutes: 60,
        },
      });
    }
    return cancha.id;
  };

  const insertarBloqueo = async (
    courtId: string,
    dia: string,
    h: number,
    serieId: string | null = null,
    negocioId: string = negocio.id,
  ): Promise<string> => {
    const bloqueo = await prisma.booking.create({
      data: {
        userId: negocioId === negocio.id ? idDueno : idDuenoOtro,
        courtId,
        negocioId,
        startTime: hora(dia, h),
        endTime: hora(dia, h + 1),
        totalPrice: 0,
        status: "BLOCKED",
        serieId,
      },
    });
    return bloqueo.id;
  };

  const existe = async (id: string): Promise<boolean> => (await prisma.booking.count({ where: { id } })) === 1;

  const liberar = (id: string, token: { Authorization: string } = tokenDueno) =>
    request(app).delete(`${RUTA}/${id}`).set(token);

  const liberarSerie = (id: string, token: { Authorization: string } = tokenDueno) =>
    request(app).delete(`${RUTA}/${id}/serie`).set(token);

  const reservarComoJugador = (courtId: string, dia: string, h: number) =>
    request(app)
      .post("/api/v1/bookings")
      .set(tokenJugador)
      .send({ courtId, startTime: hora(dia, h).toISOString(), endTime: hora(dia, h + 1).toISOString() });

  // Fija el "ahora": `horaDelNegocio` resta 3 horas al instante real (`HH:MM` del negocio = instante real - 3 h).
  const fijarAhoraDelNegocio = (dia: string, h: number): void => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(hora(dia, h).getTime() + 3 * 3_600_000));
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", SECRETO_WEBHOOK);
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

  beforeEach(() => {
    obtenerPago.mockReset();
    reiniciarConexionesFalsas();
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

  describe("por turno (D11)", () => {
    it("exige token y rol de dueño: 401 sin token y 403 para un jugador", async () => {
      const id = randomUUID();

      expect((await request(app).delete(`${RUTA}/${id}`)).status).toBe(401);
      expect((await liberar(id, tokenJugador)).status).toBe(403);
      expect((await request(app).delete(`${RUTA}/${id}/serie`)).status).toBe(401);
      expect((await liberarSerie(id, tokenJugador)).status).toBe(403);
    });

    it("libera un turno suelto: 200 con liberados 1, la fila desaparece y el turno vuelve a ser reservable", async () => {
      const idCancha = await crearCancha();
      const idBloqueo = await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[0], 20);
      const idVecino = await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[0], 21);

      expect((await reservarComoJugador(idCancha, DIAS_DE_LA_SERIE[0], 20)).status).toBe(409);
      const respuesta = await liberar(idBloqueo);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ liberados: 1 });
      expect(await existe(idBloqueo)).toBe(false);
      expect(await existe(idVecino)).toBe(true);
      expect((await reservarComoJugador(idCancha, DIAS_DE_LA_SERIE[0], 20)).status).toBe(201);
    });

    it("un bloqueo fuera del horario de la cancha o en una cancha inactiva se libera igual (CAN-021)", async () => {
      const idCerrada = await crearCancha({ cerradoElSabado: true });
      const idInactiva = await crearCancha({ isActive: false });
      const idFueraDeHorario = await insertarBloqueo(idCerrada, SABADO, 20);
      const idEnInactiva = await insertarBloqueo(idInactiva, DIAS_DE_LA_SERIE[0], 20);

      const primera = await liberar(idFueraDeHorario);
      const segunda = await liberar(idEnInactiva);

      expect([primera.status, segunda.status]).toEqual([200, 200]);
      expect(await existe(idFueraDeHorario)).toBe(false);
      expect(await existe(idEnInactiva)).toBe(false);
    });

    it("un bloqueo sobre el que llegó antes el aviso de un pago se libera sin chocar con la FK de pagos", async () => {
      const idCancha = await crearCancha();
      const idBloqueo = await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[0], 20);
      conectarNegocioFalso(negocio.id, { mpUserId: COLECTOR });
      obtenerPago.mockResolvedValue({
        status: "approved",
        transaction_amount: 1000,
        external_reference: idBloqueo,
        collector_id: Number(COLECTOR),
      });
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
      const idPagoMp = String(Math.floor(Math.random() * 1e12) + 1e12);
      const ts = "1704908010";
      const idPedido = `pedido-${idPagoMp}`;
      const firma = createHmac("sha256", SECRETO_WEBHOOK)
        .update(`id:${idPagoMp};request-id:${idPedido};ts:${ts};`)
        .digest("hex");

      const aviso = await request(app)
        .post(`/api/v1/payments/webhook?data.id=${idPagoMp}&type=payment&negocio=${negocio.id}`)
        .set({ "x-signature": `ts=${ts},v1=${firma}`, "x-request-id": idPedido })
        .send({ type: "payment" });
      const respuesta = await liberar(idBloqueo);

      expect(aviso.status).toBe(200);
      expect(respuesta.status).toBe(200);
      expect(await existe(idBloqueo)).toBe(false);
    });
  });

  describe("esta y las siguientes (D12)", () => {
    it("serie semanal: libera el elegido y los siguientes de la misma cancha y hora, y conserva los anteriores y los pasados", async () => {
      const idCancha = await crearCancha();
      const serieId = randomUUID();
      const idPasado = await insertarBloqueo(idCancha, "2020-02-11", 20, serieId);
      const ids: string[] = [];
      for (const dia of DIAS_DE_LA_SERIE) ids.push(await insertarBloqueo(idCancha, dia, 20, serieId));

      const respuesta = await liberarSerie(ids[1]);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ liberados: 3 });
      expect(await existe(idPasado)).toBe(true);
      expect(await existe(ids[0])).toBe(true);
      for (const id of ids.slice(1)) expect(await existe(id)).toBe(false);
      expect((await reservarComoJugador(idCancha, DIAS_DE_LA_SERIE[2], 20)).status).toBe(201);
    });

    it("serie de 2 canchas y 2 horas: solo se borran los de la cancha y la hora del elegido, de esa fecha en adelante", async () => {
      const canchaA = await crearCancha();
      const canchaB = await crearCancha();
      const serieId = randomUUID();
      const bloqueos = new Map<string, string>();
      for (const [nombre, idCancha] of [["A", canchaA], ["B", canchaB]] as const) {
        for (const dia of DIAS_DE_LA_SERIE.slice(0, 2)) {
          for (const h of [20, 21]) bloqueos.set(`${nombre}-${dia}-${h}`, await insertarBloqueo(idCancha, dia, h, serieId));
        }
      }
      const elegido = bloqueos.get(`A-${DIAS_DE_LA_SERIE[0]}-20`) as string;

      const respuesta = await liberarSerie(elegido);

      expect(respuesta.body).toEqual({ liberados: 2 });
      for (const [clave, id] of bloqueos) {
        const seLibera = clave.startsWith("A-") && clave.endsWith("-20");
        expect(await existe(id), clave).toBe(!seLibera);
      }
    });

    it("un bloqueo sin serie liberado por la ruta de la serie libera solo ese", async () => {
      const idCancha = await crearCancha();
      const idSolo = await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[0], 20);
      const idSiguiente = await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[1], 20);

      const respuesta = await liberarSerie(idSolo);

      expect(respuesta.body).toEqual({ liberados: 1 });
      expect(await existe(idSolo)).toBe(false);
      expect(await existe(idSiguiente)).toBe(true);
    });
  });

  describe("reglas y errores (RES-044, NEG-010)", () => {
    it("un bloqueo que ya empezó responde 409 por turno y por serie, y se conserva", async () => {
      const idCancha = await crearCancha();
      const serieId = randomUUID();
      const idEmpezado = await insertarBloqueo(idCancha, "2020-02-11", 20, serieId);
      const idFuturo = await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[0], 20, serieId);

      const porTurno = await liberar(idEmpezado);
      const porSerie = await liberarSerie(idEmpezado);

      for (const respuesta of [porTurno, porSerie]) {
        expect(respuesta.status).toBe(409);
        expect(JSON.stringify(respuesta.body)).toContain("El turno ya empezó y no se puede liberar.");
      }
      expect(await existe(idEmpezado)).toBe(true);
      expect(await existe(idFuturo)).toBe(true);
    });

    it("un bloqueo que empieza justo ahora también responde 409 y uno que empieza un minuto después se libera", async () => {
      const idCancha = await crearCancha();
      const idAhora = await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[0], 20);
      const idDespues = await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[0], 21);
      fijarAhoraDelNegocio(DIAS_DE_LA_SERIE[0], 20);

      const igual = await liberar(idAhora);
      const posterior = await liberar(idDespues);

      expect(igual.status).toBe(409);
      expect(await existe(idAhora)).toBe(true);
      expect(posterior.status).toBe(200);
      expect(await existe(idDespues)).toBe(false);
    });

    it("un bloqueo ajeno, un id inexistente y el id de una reserva responden el mismo 404 sin modificar nada", async () => {
      const idCancha = await crearCancha();
      const idCanchaOtra = await crearCancha({ idDelComplejo: idComplejoOtro });
      const idAjeno = await insertarBloqueo(idCanchaOtra, DIAS_DE_LA_SERIE[0], 20, null, otroNegocio.id);
      const reserva = await prisma.booking.create({
        data: {
          userId: idDueno,
          courtId: idCancha,
          negocioId: negocio.id,
          startTime: hora(DIAS_DE_LA_SERIE[0], 20),
          endTime: hora(DIAS_DE_LA_SERIE[0], 21),
          totalPrice: 1000,
          status: "CONFIRMED",
        },
      });

      const respuestas = [];
      for (const id of [randomUUID(), idAjeno, reserva.id]) {
        respuestas.push(await liberar(id), await liberarSerie(id));
      }

      for (const respuesta of respuestas) {
        expect(respuesta.status).toBe(404);
        expect(JSON.stringify(respuesta.body)).toContain("Bloqueo no encontrado.");
        expect(sinInstancia(respuesta.body as Record<string, unknown>)).toEqual(
          sinInstancia(respuestas[0].body as Record<string, unknown>),
        );
      }
      expect(await existe(idAjeno)).toBe(true);
      expect(await prisma.booking.findUniqueOrThrow({ where: { id: reserva.id } })).toMatchObject({ status: "CONFIRMED" });
    });

    it("un id mal formado responde 400 con el campo id, después del token y del rol", async () => {
      const respuesta = await liberar("abc");
      const deSerie = await liberarSerie("abc");

      for (const mala of [respuesta, deSerie]) {
        expect(mala.status).toBe(400);
        const campos = (mala.body as { errors: Array<{ field: string }> }).errors.map((error) => error.field);
        expect(campos).toContain("id");
      }
      expect((await liberar("abc", tokenJugador)).status).toBe(403);
    });

    it("registra en el log la cuenta, el bloqueo o la serie y la cantidad liberada", async () => {
      const idCancha = await crearCancha();
      const serieId = randomUUID();
      const idSuelto = await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[3], 21);
      const idSerie = await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[0], 20, serieId);
      await insertarBloqueo(idCancha, DIAS_DE_LA_SERIE[1], 20, serieId);
      const info = vi.spyOn(console, "info").mockImplementation(() => undefined);

      await liberar(idSuelto);
      await liberarSerie(idSerie);

      const lineas = info.mock.calls.map((llamada) => String(llamada[0]));
      const deTurno = lineas.find((linea) => linea.includes(idSuelto));
      const deSerie = lineas.find((linea) => linea.includes(serieId));
      expect(deTurno).toContain("[BLOQUEO] La cuenta");
      expect(deTurno).toContain(idDueno);
      expect(deTurno).toContain("(1)");
      expect(deSerie).toContain("[BLOQUEO] La cuenta");
      expect(deSerie).toContain(idDueno);
      expect(deSerie).toContain(idSerie);
      expect(deSerie).toContain("2 bloqueos");
    });
  });
});
