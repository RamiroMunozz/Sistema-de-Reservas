import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { BookingPayment } from "@prisma/client";
import jwt from "jsonwebtoken";
import request from "supertest";
import { conectarCualquierNegocioFalso } from "./ayudantes/conexionMercadoPagoFalsa.js";
import { type FilaDeReservaDePrueba, filaDeReservaDePrueba } from "./ayudantes/reservasDePrueba.js";
import { type RolDePrueba, payloadDePrueba, buscarDuenoActivo } from "./ayudantes/tokens.js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { buscarCanchaFuera, leerDentro, leerFinal, buscarCancha, crearReserva, listarReservas } =
  vi.hoisted(() => ({
    buscarCanchaFuera: vi.fn(),
    leerDentro: vi.fn(),
    leerFinal: vi.fn(),
    buscarCancha: vi.fn(),
    crearReserva: vi.fn(),
    listarReservas: vi.fn(),
  }));

vi.mock("../src/core/config/prisma.js", () => {
  const transaccion = {
    $executeRaw: async () => 0,
    booking: {
      updateMany: async () => ({ count: 0 }),
      findUnique: leerDentro,
      findFirst: leerDentro,
      findUniqueOrThrow: leerFinal,
      update: async () => ({}),
      create: crearReserva,
      // El titular no tiene otras reservas: el tope nunca rechaza (RES-039).
      count: async () => 0,
    },
    bookingPayment: { updateMany: async () => ({ count: 0 }) },
  };

  return {
    prisma: {
      booking: {
        findUnique: buscarCanchaFuera,
        findFirst: buscarCanchaFuera,
        findMany: listarReservas,
      },
      court: { findFirst: buscarCancha },
      user: { findUnique: buscarDuenoActivo },
      $transaction: (operacion: (tx: typeof transaccion) => Promise<unknown>) =>
        operacion(transaccion),
    },
  };
});

vi.mock("../src/core/integraciones/mercadoPago.js", () => ({
  expirarPreferencia: vi.fn(),
  crearPreferencia: vi.fn(),
  obtenerPago: vi.fn(),
  reembolsarPago: vi.fn(),
  verificarAplicacionConfigurada: vi.fn(),
}));

// El servicio de conexión se reemplaza por el ayudante: aquí no se prueba la conexión, así que
// todo negocio figura conectado.
vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import(
    "./ayudantes/conexionMercadoPagoFalsa.js"
  );
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});
conectarCualquierNegocioFalso();

const { default: app } = await import("../src/app.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const ID_USUARIO = randomUUID();
const ID_CANCHA = randomUUID();
const ID_RESERVA = randomUUID();
const HASH = "a".repeat(64);
const PREFERENCIA = "preferencia-interna";
const ID_NEGOCIO = randomUUID();
const NEGOCIO = { nombre: "Negocio principal", slug: "principal" };

const conToken = (rol: RolDePrueba) => ({
  Authorization: `Bearer ${jwt.sign(payloadDePrueba(rol, ID_USUARIO), SECRETO_DE_PRUEBA)}`,
});

const fecha = (iso: string) => new Date(iso);

const CLAVES_VISTA_JUGADOR = [
  "court",
  "courtId",
  "createdAt",
  "depositAmount",
  "endTime",
  "expiresAt",
  "id",
  "negocio",
  "paymentMethod",
  "startTime",
  "status",
  "totalPrice",
  "updatedAt",
  "userId",
];

const CLAVES_VISTA_DUENO = [
  "cobradoEnLugarEn",
  "cobradoOnline",
  "court",
  "courtId",
  "createdAt",
  "depositAmount",
  "depositStatus",
  "endTime",
  "expiresAt",
  "guestEmail",
  "guestFirstName",
  "guestLastName",
  "guestPhone",
  "id",
  "medioCobroLugar",
  "medioFinal",
  "nota",
  "paymentMethod",
  "payments",
  "refundDue",
  "saldoPendiente",
  "serieId",
  "startTime",
  "status",
  "totalPrice",
  "updatedAt",
  "user",
  "userId",
];

const INCLUDE_VISTA_JUGADOR = {
  court: { select: { name: true, sport: true } },
  negocio: { select: { nombre: true, slug: true } },
};

const claves = (objeto: object) => Object.keys(objeto).sort();

/** Pago válido sin reembolso por el monto indicado (PAG-026). */
const pagoValido = (monto: number): BookingPayment => ({
  id: randomUUID(),
  bookingId: ID_RESERVA,
  mpPaymentId: "1234567890",
  amount: new Prisma.Decimal(monto),
  isValid: true,
  refundReason: null,
  refundedAt: null,
  createdAt: fecha("2031-03-01T10:05:00.000Z"),
});

/** Fila con los datos privados cargados, para comprobar que no salen en la respuesta. */
const filaConDatosPrivados = (cambios: Partial<FilaDeReservaDePrueba> = {}) =>
  filaDeReservaDePrueba({
    userId: ID_USUARIO,
    courtId: ID_CANCHA,
    negocioId: ID_NEGOCIO,
    accessTokenHash: HASH,
    mpPreferenceId: PREFERENCIA,
    negocio: NEGOCIO,
    ...cambios,
  });

const turnoPedido = {
  courtId: ID_CANCHA,
  startTime: "2031-03-10T18:00:00.000Z",
  endTime: "2031-03-10T19:00:00.000Z",
  paymentMethod: "CASH",
};

/** Reserva tal como la devuelve Prisma, con los campos internos incluidos. */
const reservaCompleta = (cambios: Record<string, unknown> = {}) => ({
  id: ID_RESERVA,
  userId: null,
  courtId: ID_CANCHA,
  startTime: fecha("2031-03-10T18:00:00.000Z"),
  endTime: fecha("2031-03-10T19:00:00.000Z"),
  totalPrice: new Prisma.Decimal(1000),
  status: "CANCELLED",
  paymentMethod: "MERCADOPAGO",
  guestFirstName: "Ana",
  guestLastName: "Pérez",
  guestPhone: "5491155551234",
  guestEmail: null,
  expiresAt: null,
  depositAmount: 300,
  accessTokenHash: HASH,
  mpPreferenceId: PREFERENCIA,
  depositPaidAtCancel: false,
  politicaCobro: null,
  medioCobroLugar: null,
  cobradoEnLugarEn: null,
  nota: null,
  serieId: null,
  createdAt: fecha("2031-03-01T10:00:00.000Z"),
  updatedAt: fecha("2031-03-01T10:00:00.000Z"),
  negocioId: ID_NEGOCIO,
  court: { id: ID_CANCHA, name: "Cancha 1", sport: "fútbol 5" },
  negocio: NEGOCIO,
  user: null,
  payments: [],
  ...cambios,
});

describe("Respuestas con lista blanca de campos (RES-025, ADM-008)", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    for (const simulado of [
      buscarCanchaFuera,
      leerDentro,
      leerFinal,
      buscarCancha,
      crearReserva,
      listarReservas,
    ]) {
      simulado.mockReset();
    }
    buscarCanchaFuera.mockResolvedValue({ courtId: ID_CANCHA });
    buscarCancha.mockResolvedValue({
      id: ID_CANCHA,
      isActive: true,
      pricePerSlot: 25000,
      // Pago en el lugar: la reserva nace sin Mercado Pago (RES-037).
      complex: {
        negocioId: ID_NEGOCIO,
        depositPercent: 30,
        negocio: { politicaCobro: "EN_EL_LUGAR" },
      },
    });
  });

  describe("POST /bookings (RES-001)", () => {
    it("responde 201 con la vista del jugador, sin datos privados de la reserva", async () => {
      crearReserva.mockResolvedValue(filaConDatosPrivados());

      const respuesta = await request(app)
        .post("/api/v1/bookings")
        .set(conToken("JUGADOR"))
        .send(turnoPedido);

      expect(respuesta.status).toBe(201);
      expect(claves(respuesta.body)).toEqual(CLAVES_VISTA_JUGADOR);
      expect(respuesta.body.court).toEqual({ name: "Cancha 1", sport: "fútbol 5" });
      expect(respuesta.body.negocio).toEqual(NEGOCIO);
      expect(respuesta.body.userId).toBe(ID_USUARIO);
      expect(JSON.stringify(respuesta.body)).not.toContain(HASH);
      expect(JSON.stringify(respuesta.body)).not.toContain(PREFERENCIA);
      expect(crearReserva.mock.calls[0][0].include).toEqual(INCLUDE_VISTA_JUGADOR);
    });
  });

  describe("GET /bookings/my-bookings (RES-010)", () => {
    const pedirLista = () =>
      request(app).get("/api/v1/bookings/my-bookings").set(conToken("JUGADOR"));

    it("devuelve cada reserva en la vista del jugador, con su cancha y su negocio", async () => {
      const otroNegocio = { nombre: "Canchas Norte", slug: "canchas-norte" };
      listarReservas.mockResolvedValue([
        filaConDatosPrivados(),
        filaConDatosPrivados({ negocio: otroNegocio, status: "CANCELLED" }),
      ]);

      const respuesta = await pedirLista();

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toHaveLength(2);
      expect(claves(respuesta.body[0])).toEqual(CLAVES_VISTA_JUGADOR);
      expect(claves(respuesta.body[1])).toEqual(CLAVES_VISTA_JUGADOR);
      expect(respuesta.body[0].court).toEqual({ name: "Cancha 1", sport: "fútbol 5" });
      expect(respuesta.body[0].negocio).toEqual(NEGOCIO);
      expect(respuesta.body[1].negocio).toEqual(otroNegocio);
      expect(JSON.stringify(respuesta.body)).not.toContain(HASH);
      expect(JSON.stringify(respuesta.body)).not.toContain(PREFERENCIA);
    });

    it("informa la seña como número y el vencimiento de una pendiente vigente (RES-001)", async () => {
      const vence = "2099-01-01T12:15:00.000Z";
      listarReservas.mockResolvedValue([
        filaConDatosPrivados({
          status: "PENDING",
          depositAmount: new Prisma.Decimal(300),
          expiresAt: fecha(vence),
        }),
        filaConDatosPrivados(),
      ]);

      const respuesta = await pedirLista();

      expect(respuesta.status).toBe(200);
      expect(respuesta.body[0]).toMatchObject({
        status: "PENDING",
        depositAmount: 300,
        expiresAt: vence,
      });
      expect(respuesta.body[1]).toMatchObject({
        status: "CONFIRMED",
        depositAmount: null,
        expiresAt: null,
      });
    });

    it("informa EXPIRED para una pendiente vencida que el barrido no pasó (RES-001)", async () => {
      listarReservas.mockResolvedValue([
        filaConDatosPrivados({
          status: "PENDING",
          depositAmount: new Prisma.Decimal(300),
          expiresAt: fecha("2020-01-01T12:15:00.000Z"),
        }),
      ]);

      const respuesta = await pedirLista();

      expect(respuesta.status).toBe(200);
      expect(respuesta.body[0].status).toBe("EXPIRED");
      expect(respuesta.body[0].expiresAt).toBe("2020-01-01T12:15:00.000Z");
    });

    it("no expone la política ni el cobro en el lugar de la reserva (PAG-032)", async () => {
      listarReservas.mockResolvedValue([
        filaConDatosPrivados({
          politicaCobro: "EN_EL_LUGAR",
          medioCobroLugar: "EFECTIVO",
          cobradoEnLugarEn: fecha("2031-03-10T19:05:00.000Z"),
        }),
      ]);

      const respuesta = await pedirLista();

      expect(respuesta.status).toBe(200);
      expect(claves(respuesta.body[0])).toEqual(CLAVES_VISTA_JUGADOR);
      expect(JSON.stringify(respuesta.body)).not.toContain("EFECTIVO");
      expect(JSON.stringify(respuesta.body)).not.toContain("2031-03-10T19:05:00.000Z");
      expect(JSON.stringify(respuesta.body)).not.toContain("EN_EL_LUGAR");
    });

    it("consulta solo las reservas del usuario, la más reciente primero, con cancha y negocio", async () => {
      listarReservas.mockResolvedValue([]);

      const respuesta = await pedirLista();

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual([]);
      expect(listarReservas).toHaveBeenCalledWith({
        where: { userId: ID_USUARIO, NOT: { status: "BLOCKED" } },
        include: INCLUDE_VISTA_JUGADOR,
        orderBy: { startTime: "desc" },
      });
    });
  });

  describe("POST /bookings/admin/create (RES-016)", () => {
    /** El alta devuelve del titular solo los campos del `select` pedido, como Prisma. */
    const crearConTitular = (
      phone: string | null,
      idNegocioDelTitular: string = ID_NEGOCIO,
      eliminadoEn: Date | null = null,
    ) => {
      const titular = {
        id: ID_USUARIO,
        firstName: "Bruno",
        lastName: "Dueño",
        email: "bruno@ejemplo.test",
        phone,
        password: "hash-de-la-contrasena",
        role: "DUENO",
        negocioId: idNegocioDelTitular,
        eliminadoEn,
      };
      crearReserva.mockImplementation(
        async ({ include }: { include: { user: { select: Record<string, boolean> } } }) =>
          filaConDatosPrivados({
            user: Object.fromEntries(
              Object.entries(titular).filter(([campo]) => include.user.select[campo]),
            ) as FilaDeReservaDePrueba["user"],
          }),
      );
    };

    const crearComoDueno = () =>
      request(app).post("/api/v1/bookings/admin/create").set(conToken("DUENO")).send(turnoPedido);

    it("responde 201 en la vista del dueño, con los importes como número y sin datos privados", async () => {
      crearConTitular("5491155551234");

      const respuesta = await crearComoDueno();

      expect(respuesta.status).toBe(201);
      expect(claves(respuesta.body)).toEqual(CLAVES_VISTA_DUENO);
      expect(respuesta.body).toMatchObject({
        totalPrice: 25000,
        depositAmount: null,
        depositStatus: null,
        refundDue: null,
        payments: [],
        nota: null,
        serieId: null,
        cobradoOnline: 0,
        saldoPendiente: 25000,
        medioCobroLugar: null,
        cobradoEnLugarEn: null,
        medioFinal: null,
      });
      expect(claves(respuesta.body.user)).toEqual([
        "email",
        "firstName",
        "id",
        "lastName",
        "phone",
      ]);
      // El titular es el dueño del negocio: su teléfono no es un contacto del cliente (RES-049).
      expect(respuesta.body.user.phone).toBeNull();
      expect(JSON.stringify(respuesta.body)).not.toContain("5491155551234");
      expect(JSON.stringify(respuesta.body)).not.toContain("DUENO");
      expect(JSON.stringify(respuesta.body)).not.toContain(ID_NEGOCIO);
      expect(JSON.stringify(respuesta.body)).not.toContain(HASH);
      expect(JSON.stringify(respuesta.body)).not.toContain(PREFERENCIA);
      expect(crearReserva.mock.calls[0][0].include.user).toEqual({
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          role: true,
          negocioId: true,
          eliminadoEn: true,
        },
      });
      expect(crearReserva.mock.calls[0][0].include.payments).toEqual({
        orderBy: { createdAt: "asc" },
      });
    });

    it("conserva el teléfono de un titular de otro negocio, sin su rol ni su negocio", async () => {
      const idOtroNegocio = randomUUID();
      crearConTitular("5491155551234", idOtroNegocio);

      const respuesta = await crearComoDueno();

      expect(respuesta.status).toBe(201);
      expect(respuesta.body.user).toEqual({
        id: ID_USUARIO,
        firstName: "Bruno",
        lastName: "Dueño",
        email: "bruno@ejemplo.test",
        phone: "5491155551234",
      });
      expect(JSON.stringify(respuesta.body)).not.toContain(idOtroNegocio);
    });

    it("de una cuenta eliminada informa el nombre, sin correo ni la marca (RES-049)", async () => {
      crearConTitular(null, ID_NEGOCIO, new Date("2030-01-01T00:00:00.000Z"));

      const respuesta = await crearComoDueno();

      expect(respuesta.status).toBe(201);
      expect(respuesta.body.user).toStrictEqual({
        id: ID_USUARIO,
        firstName: "Bruno",
        lastName: "Dueño",
        email: null,
        phone: null,
      });
      expect(JSON.stringify(respuesta.body)).not.toContain("bruno@ejemplo.test");
      expect(JSON.stringify(respuesta.body)).not.toContain("eliminadoEn");
    });

    it("informa phone nulo cuando el dueño no tiene teléfono", async () => {
      crearConTitular(null);

      const respuesta = await crearComoDueno();

      expect(respuesta.status).toBe(201);
      expect(respuesta.body.user).toEqual({
        id: ID_USUARIO,
        firstName: "Bruno",
        lastName: "Dueño",
        email: "bruno@ejemplo.test",
        phone: null,
      });
    });
  });

  describe("PATCH /bookings/admin/:id/status", () => {
    it("responde con la vista de administrador de una reserva de invitado, sin el hash ni la preferencia", async () => {
      leerDentro.mockResolvedValue({
        status: "PENDING",
        mpPreferenceId: PREFERENCIA,
      });
      leerFinal.mockResolvedValue(reservaCompleta());

      const respuesta = await request(app)
        .patch(`/api/v1/bookings/admin/${ID_RESERVA}/status`)
        .set(conToken("DUENO"))
        .send({ status: "CANCELLED" });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).not.toHaveProperty("accessTokenHash");
      expect(respuesta.body).not.toHaveProperty("mpPreferenceId");
      expect(respuesta.body).not.toHaveProperty("depositPaidAtCancel");
      expect(JSON.stringify(respuesta.body)).not.toContain(HASH);
      expect(JSON.stringify(respuesta.body)).not.toContain(PREFERENCIA);
      expect(respuesta.body).toMatchObject({
        id: ID_RESERVA,
        status: "CANCELLED",
        guestFirstName: "Ana",
        depositAmount: 300,
        depositStatus: "PENDING",
        payments: [],
      });
    });

    it("pide a Prisma los pagos y el titular para armar la vista", async () => {
      leerDentro.mockResolvedValue({
        status: "PENDING",
        mpPreferenceId: PREFERENCIA,
      });
      leerFinal.mockResolvedValue(reservaCompleta());

      await request(app)
        .patch(`/api/v1/bookings/admin/${ID_RESERVA}/status`)
        .set(conToken("DUENO"))
        .send({ status: "CANCELLED" });

      const consulta = leerFinal.mock.calls[0][0];
      expect(consulta.include.payments).toBeDefined();
      expect(consulta.include.court).toBe(true);
    });

    it("informa lo cobrado en línea, el saldo, el cobro en el lugar y el medio final (PAG-032)", async () => {
      leerDentro.mockResolvedValue({ status: "CONFIRMED", mpPreferenceId: PREFERENCIA });
      leerFinal.mockResolvedValue(
        reservaCompleta({
          status: "COMPLETED",
          medioCobroLugar: "MERCADOPAGO",
          cobradoEnLugarEn: fecha("2031-03-10T19:05:00.000Z"),
          payments: [pagoValido(300)],
        }),
      );

      const respuesta = await request(app)
        .patch(`/api/v1/bookings/admin/${ID_RESERVA}/status`)
        .set(conToken("DUENO"))
        .send({ status: "COMPLETED" });

      expect(respuesta.status).toBe(200);
      expect(claves(respuesta.body)).toEqual(CLAVES_VISTA_DUENO);
      expect(respuesta.body).toMatchObject({
        cobradoOnline: 300,
        saldoPendiente: 0,
        medioCobroLugar: "MERCADOPAGO",
        cobradoEnLugarEn: "2031-03-10T19:05:00.000Z",
        medioFinal: "MERCADOPAGO",
      });
    });
  });

  describe("agenda y listado del dueño (RES-013, ADM-008, PAG-032)", () => {
    it.each([
      { ruta: "/api/v1/bookings/admin/daily?date=2031-03-10" },
      { ruta: "/api/v1/bookings/admin/all" },
    ])("$ruta informa los datos de cobro de cada reserva", async ({ ruta }) => {
      listarReservas.mockResolvedValue([
        filaConDatosPrivados({
          depositAmount: new Prisma.Decimal(7500),
          medioCobroLugar: "EFECTIVO",
          cobradoEnLugarEn: fecha("2031-03-10T19:05:00.000Z"),
          payments: [pagoValido(7500)],
        }),
        filaConDatosPrivados({
          depositAmount: new Prisma.Decimal(7500),
          payments: [pagoValido(7500)],
        }),
        filaConDatosPrivados({
          politicaCobro: "TOTAL_ONLINE",
          depositAmount: new Prisma.Decimal(25000),
          payments: [pagoValido(25000)],
        }),
        filaConDatosPrivados({ paymentMethod: "CASH" }),
      ]);

      const respuesta = await request(app).get(ruta).set(conToken("DUENO"));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toHaveLength(4);
      for (const reserva of respuesta.body) {
        expect(claves(reserva)).toEqual(CLAVES_VISTA_DUENO);
      }
      const datosDeCobro = respuesta.body.map(
        (reserva: Record<string, unknown>) => ({
          cobradoOnline: reserva.cobradoOnline,
          saldoPendiente: reserva.saldoPendiente,
          medioCobroLugar: reserva.medioCobroLugar,
          cobradoEnLugarEn: reserva.cobradoEnLugarEn,
          medioFinal: reserva.medioFinal,
        }),
      );
      expect(datosDeCobro).toEqual([
        {
          cobradoOnline: 7500,
          saldoPendiente: 0,
          medioCobroLugar: "EFECTIVO",
          cobradoEnLugarEn: "2031-03-10T19:05:00.000Z",
          medioFinal: "EFECTIVO",
        },
        {
          cobradoOnline: 7500,
          saldoPendiente: 17500,
          medioCobroLugar: null,
          cobradoEnLugarEn: null,
          medioFinal: null,
        },
        {
          cobradoOnline: 25000,
          saldoPendiente: 0,
          medioCobroLugar: null,
          cobradoEnLugarEn: null,
          medioFinal: "MERCADOPAGO",
        },
        {
          cobradoOnline: 0,
          saldoPendiente: 25000,
          medioCobroLugar: null,
          cobradoEnLugarEn: null,
          medioFinal: null,
        },
      ]);
      expect(JSON.stringify(respuesta.body)).not.toContain("TOTAL_ONLINE");
    });
  });

  describe("PATCH /bookings/:id/cancel", () => {
    it("responde con la vista del jugador, sin el hash del token ni la preferencia de pago", async () => {
      leerDentro.mockResolvedValue(
        reservaCompleta({ userId: ID_USUARIO, status: "CONFIRMED" }),
      );
      leerFinal.mockResolvedValue(reservaCompleta({ userId: ID_USUARIO }));

      const respuesta = await request(app)
        .patch(`/api/v1/bookings/${ID_RESERVA}/cancel`)
        .set(conToken("JUGADOR"));

      expect(respuesta.status).toBe(200);
      expect(claves(respuesta.body)).toEqual(CLAVES_VISTA_JUGADOR);
      expect(respuesta.body.court).toEqual({ name: "Cancha 1", sport: "fútbol 5" });
      expect(respuesta.body.negocio).toEqual(NEGOCIO);
      expect(JSON.stringify(respuesta.body)).not.toContain(HASH);
      expect(JSON.stringify(respuesta.body)).not.toContain(PREFERENCIA);
      expect(respuesta.body).toMatchObject({
        id: ID_RESERVA,
        status: "CANCELLED",
        userId: ID_USUARIO,
      });
      expect(leerFinal.mock.calls[0][0].include).toEqual(INCLUDE_VISTA_JUGADOR);
    });
  });
});
