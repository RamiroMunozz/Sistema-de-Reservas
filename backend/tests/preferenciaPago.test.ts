import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { leerRespetandoUsuario } from "./ayudantes/lecturaPorUsuario.js";
import { type RolDePrueba, payloadDePrueba } from "./ayudantes/tokens.js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  conectarNegocioFalso,
  reiniciarConexionesFalsas,
  solicitudesDeConexionFalsa,
} from "./ayudantes/conexionMercadoPagoFalsa.js";

const {
  buscarReserva,
  actualizarReservas,
  crearPreferencia,
  obtenerPreferencia,
  actualizarPreferencia,
  clientesDelSdk,
} = vi.hoisted(() => ({
  buscarReserva: vi.fn(),
  actualizarReservas: vi.fn(),
  crearPreferencia: vi.fn(),
  obtenerPreferencia: vi.fn(),
  actualizarPreferencia: vi.fn(),
  // Configuración con que se construyó cada `Preference`: permite ver con qué token se llamó a Mercado Pago.
  clientesDelSdk: [] as Array<{ accessToken?: string }>,
}));

// `findFirst` es la lectura de la preferencia (por id y usuario); `findUnique`, la relectura del link.
vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    booking: {
      findFirst: buscarReserva,
      findUnique: buscarReserva,
      updateMany: actualizarReservas,
    },
  },
}));

vi.mock("mercadopago", () => ({
  MercadoPagoConfig: class {},
  Preference: class {
    constructor(cliente: { accessToken?: string }) {
      clientesDelSdk.push(cliente);
    }
    create = crearPreferencia;
    get = obtenerPreferencia;
    update = actualizarPreferencia;
  },
  Payment: class {},
}));

// El servicio de conexión se reemplaza por el ayudante: un cliente por negocio, sin base ni cifrado.
vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import(
    "./ayudantes/conexionMercadoPagoFalsa.js"
  );
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});

const { default: app } = await import("../src/app.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/payments/create-preference";
const ID_DUENO = randomUUID();
const ID_RESERVA = randomUUID();
const ID_NEGOCIO = randomUUID();
const ID_OTRO_NEGOCIO = randomUUID();
const MENSAJE_SIN_CONEXION =
  "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.";
const MENSAJE_NO_CONFIGURADO = "Los pagos con Mercado Pago no están configurados.";

const conToken = (userId: string, rol: RolDePrueba = "JUGADOR") => ({
  Authorization: `Bearer ${jwt.sign(payloadDePrueba(rol, userId), SECRETO_DE_PRUEBA)}`,
});

interface PagoSimulado {
  isValid: boolean;
  refundReason: string | null;
  refundedAt: Date | null;
  amount: number;
}

interface ReservaSimulada {
  id: string;
  userId: string | null;
  negocioId: string;
  status: string;
  mpPreferenceId: string | null;
  totalPrice: number;
  politicaCobro: string | null;
  depositAmount: number | null;
  expiresAt: Date | null;
  medioCobroLugar: string | null;
  payments: PagoSimulado[];
  court: { name: string; sport: string };
  user: { email: string };
}

// Reserva anterior al cambio: sin fotografía de la política, sin seña, sin vencimiento y sin pagos.
const reserva = (
  status: string,
  mpPreferenceId: string | null = null,
  negocioId: string = ID_NEGOCIO,
): ReservaSimulada => ({
  id: ID_RESERVA,
  userId: ID_DUENO,
  negocioId,
  status,
  mpPreferenceId,
  totalPrice: 1000,
  politicaCobro: null,
  depositAmount: null,
  expiresAt: null,
  medioCobroLugar: null,
  payments: [],
  court: { name: "Cancha 1", sport: "PADEL" },
  user: { email: "dueno@example.com" },
});

// Instante real de vencimiento de las pendientes: en el futuro respecto de cada prueba.
const VENCE_EN = new Date(Date.now() + 10 * 60 * 1000);
const VENCIDA_EN = new Date(Date.now() - 60 * 1000);

// Reserva con cuenta nacida con seña, todavía pendiente de pago (PAG-004).
const pendienteConSena = (
  cambios: Partial<ReservaSimulada> = {},
): ReservaSimulada => ({
  ...reserva("PENDING"),
  politicaCobro: "SENA",
  depositAmount: 300,
  expiresAt: VENCE_EN,
  ...cambios,
});

const pagoAceptado: PagoSimulado = {
  isValid: true,
  refundReason: null,
  refundedAt: null,
  amount: 300,
};

const CONDICION_SIN_PAGO_VALIDO = { none: { isValid: true, refundedAt: null } };

// Filtros que admite la escritura condicional simulada: los que usa el reemplazo de la preferencia.
interface FiltroDeReemplazo {
  id?: string;
  mpPreferenceId?: string | null;
  status?: string;
  politicaCobro?: string | null | { not: string };
  medioCobroLugar?: null;
  depositAmount?: { not: null };
  expiresAt?: { gt: Date };
  payments?: typeof CONDICION_SIN_PAGO_VALIDO;
  OR?: FiltroDeReemplazo[];
}

const CAMPOS_SIMULADOS = new Set([
  "id",
  "mpPreferenceId",
  "status",
  "politicaCobro",
  "medioCobroLugar",
  "depositAmount",
  "expiresAt",
  "payments",
  "OR",
]);

const cumplePolitica = (valor: string | null, filtro: FiltroDeReemplazo["politicaCobro"]) =>
  filtro === undefined ||
  // Igual que en SQL, `not` no admite el nulo.
  (typeof filtro === "object" && filtro !== null ? valor !== null && valor !== filtro.not : valor === filtro);

// Evalúa el `where` del updateMany contra la fila tal como está al escribir, como lo haría Postgres.
// Un filtro desconocido hace fallar la prueba, para que la simulación no apruebe por omisión.
const cumpleFiltro = (fila: ReservaSimulada, filtro: FiltroDeReemplazo): boolean => {
  const desconocidos = Object.keys(filtro).filter((campo) => !CAMPOS_SIMULADOS.has(campo));
  if (desconocidos.length > 0) {
    throw new Error(`Filtro sin simular: ${desconocidos.join(", ")}`);
  }

  return (
    (filtro.id === undefined || fila.id === filtro.id) &&
    (filtro.mpPreferenceId === undefined || fila.mpPreferenceId === filtro.mpPreferenceId) &&
    (filtro.status === undefined || fila.status === filtro.status) &&
    cumplePolitica(fila.politicaCobro, filtro.politicaCobro) &&
    (filtro.medioCobroLugar === undefined || fila.medioCobroLugar === null) &&
    (filtro.depositAmount === undefined || fila.depositAmount !== null) &&
    (filtro.expiresAt === undefined ||
      (fila.expiresAt !== null && fila.expiresAt > filtro.expiresAt.gt)) &&
    (filtro.payments === undefined ||
      !fila.payments.some((pago) => pago.isValid && pago.refundedAt === null)) &&
    (filtro.OR === undefined || filtro.OR.some((alternativa) => cumpleFiltro(fila, alternativa)))
  );
};

// La reserva cambia mientras Mercado Pago crea la preferencia: la escritura ve la fila nueva.
const escribirSobre = (filaAlEscribir: ReservaSimulada) => {
  actualizarReservas.mockImplementation(({ where }: { where: FiltroDeReemplazo }) =>
    Promise.resolve({ count: cumpleFiltro(filaAlEscribir, where) ? 1 : 0 }),
  );
};

describe("POST /payments/create-preference", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.stubEnv("BACKEND_URL", "https://api.ejemplo.test");
    vi.stubEnv("MERCADOPAGO_CLIENT_ID", "app-1234");
    vi.stubEnv("MERCADOPAGO_CLIENT_SECRET", "secreto_de_la_aplicacion");
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "secreto_webhook_de_prueba");
    vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", "clave_de_cifrado_de_prueba");
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    buscarReserva.mockReset();
    actualizarReservas.mockReset();
    crearPreferencia.mockReset();
    obtenerPreferencia.mockReset();
    actualizarPreferencia.mockReset();
    clientesDelSdk.length = 0;
    reiniciarConexionesFalsas();
    conectarNegocioFalso(ID_NEGOCIO);
    actualizarReservas.mockResolvedValue({ count: 1 });
    obtenerPreferencia.mockResolvedValue({ id: "vieja", items: [] });
    actualizarPreferencia.mockResolvedValue({});
    crearPreferencia.mockResolvedValue({
      id: "preferencia-1",
      init_point: "https://mp.test/pago",
      sandbox_init_point: "https://mp.test/sandbox",
    });
  });

  it("rechaza con 401 un pedido sin token y no genera el cobro", async () => {
    buscarReserva.mockResolvedValue(reserva("CONFIRMED"));

    const respuesta = await request(app)
      .post(RUTA)
      .send({ bookingId: ID_RESERVA });

    expect(respuesta.status).toBe(401);
    expect(crearPreferencia).not.toHaveBeenCalled();
  });

  // El negocio de la reserva no tiene conexión: el 404 va antes que el 503, igual que antes que el 409.
  it.each<[string, string | null, string, RolDePrueba]>([
    ["de otro usuario", ID_DUENO, "CONFIRMED", "JUGADOR"],
    ["de invitado", null, "CONFIRMED", "JUGADOR"],
    ["ajena en estado terminal (CANCELLED)", ID_DUENO, "CANCELLED", "JUGADOR"],
    ["ajena pedida con rol DUENO", ID_DUENO, "CONFIRMED", "DUENO"],
  ])(
    "responde 404 igual que una inexistente a una reserva %s y no genera el cobro (PAG-003, PAG-018)",
    async (_caso, idTitular, estado, rol) => {
      const idSolicitante = randomUUID();
      const pagar = () =>
        request(app).post(RUTA).set(conToken(idSolicitante, rol)).send({ bookingId: ID_RESERVA });

      buscarReserva.mockResolvedValue(null);
      const inexistente = await pagar();
      buscarReserva.mockImplementation(
        leerRespetandoUsuario({ ...reserva(estado, null, ID_OTRO_NEGOCIO), userId: idTitular }),
      );
      const ajena = await pagar();

      expect(ajena.status).toBe(404);
      expect(ajena.body).toEqual({
        type: expect.any(String),
        title: expect.any(String),
        status: 404,
        detail: "Reserva no encontrada",
        instance: RUTA,
      });
      expect(ajena.body).toEqual(inexistente.body);
      expect(solicitudesDeConexionFalsa()).toHaveLength(0);
      expect(crearPreferencia).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
    },
  );

  it("busca la reserva por id y por el usuario del token (PAG-003)", async () => {
    buscarReserva.mockImplementation(leerRespetandoUsuario(reserva("CONFIRMED")));

    const respuesta = await request(app)
      .post(RUTA)
      .set(conToken(ID_DUENO))
      .send({ bookingId: ID_RESERVA });

    expect(respuesta.status).toBe(200);
    expect(buscarReserva).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: ID_RESERVA, userId: ID_DUENO } }),
    );
  });

  it("rechaza con 409 una reserva CANCELLED, indica reservar de nuevo y no genera el cobro (PAG-004)", async () => {
    buscarReserva.mockResolvedValue(reserva("CANCELLED"));

    const respuesta = await request(app)
      .post(RUTA)
      .set(conToken(ID_DUENO))
      .send({ bookingId: ID_RESERVA });

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.detail).toBe(
      "Esta reserva fue cancelada y no se puede pagar. Realiza una reserva nueva.",
    );
    expect(crearPreferencia).not.toHaveBeenCalled();
    expect(actualizarReservas).not.toHaveBeenCalled();
  });

  it.each(["COMPLETED", "EXPIRED"])(
    "rechaza con 409 una reserva en estado %s y no genera el cobro (PAG-004)",
    async (estado) => {
      buscarReserva.mockResolvedValue(reserva(estado));

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe("Esta reserva no se puede pagar.");
      expect(crearPreferencia).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
    },
  );

  it("responde 404 si la reserva no existe", async () => {
    buscarReserva.mockResolvedValue(null);

    const respuesta = await request(app)
      .post(RUTA)
      .set(conToken(ID_DUENO))
      .send({ bookingId: ID_RESERVA });

    expect(respuesta.status).toBe(404);
    expect(respuesta.body.detail).toBe("Reserva no encontrada");
  });

  it("responde 400 si el bookingId no es un UUID", async () => {
    const respuesta = await request(app)
      .post(RUTA)
      .set(conToken(ID_DUENO))
      .send({ bookingId: "no-es-uuid" });

    expect(respuesta.status).toBe(400);
    expect(buscarReserva).not.toHaveBeenCalled();
  });

  it("responde 400 si falta el bookingId", async () => {
    const respuesta = await request(app)
      .post(RUTA)
      .set(conToken(ID_DUENO))
      .send({});

    expect(respuesta.status).toBe(400);
  });

  it.each<[string, ReservaSimulada]>([
    ["CONFIRMED anterior al cambio (admisión transitoria)", reserva("CONFIRMED")],
    ["PENDING con seña", pendienteConSena()],
  ])(
    "genera el cobro para el dueño de una reserva %s",
    async (_caso, fila) => {
      buscarReserva.mockResolvedValue(fila);

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        initPoint: "https://mp.test/pago",
        sandboxInitPoint: "https://mp.test/sandbox",
        preferenceId: "preferencia-1",
      });
      expect(crearPreferencia).toHaveBeenCalledOnce();
    },
  );

  it("arma notification_url desde BACKEND_URL con el negocio de la reserva (PAG-006)", async () => {
    buscarReserva.mockResolvedValue(reserva("CONFIRMED"));

    await request(app)
      .post(RUTA)
      .set(conToken(ID_DUENO))
      .send({ bookingId: ID_RESERVA });

    expect(crearPreferencia.mock.calls[0][0].body.notification_url).toBe(
      `https://api.ejemplo.test/api/v1/payments/webhook?source_news=webhooks&negocio=${ID_NEGOCIO}`,
    );
  });

  it("no genera el cobro si falta BACKEND_URL", async () => {
    vi.stubEnv("BACKEND_URL", "");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    buscarReserva.mockResolvedValue(reserva("CONFIRMED"));

    const respuesta = await request(app)
      .post(RUTA)
      .set(conToken(ID_DUENO))
      .send({ bookingId: ID_RESERVA });

    vi.stubEnv("BACKEND_URL", "https://api.ejemplo.test");
    // Con W1 el fallo de configuración se traduce igual que el del SDK: 502 sin detalle (como reservaInvitado).
    expect(respuesta.status).toBe(502);
    expect(crearPreferencia).not.toHaveBeenCalled();
  });

  it.each([
    "MERCADOPAGO_CLIENT_ID",
    "MERCADOPAGO_WEBHOOK_SECRET",
    "MERCADOPAGO_CLAVE_CIFRADO",
  ])("no genera el cobro si falta %s (PAG-007)", async (variable) => {
    const valor = process.env[variable] ?? "";
    vi.stubEnv(variable, "");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    buscarReserva.mockResolvedValue(reserva("CONFIRMED"));

    const respuesta = await request(app)
      .post(RUTA)
      .set(conToken(ID_DUENO))
      .send({ bookingId: ID_RESERVA });

    vi.stubEnv(variable, valor);
    expect(respuesta.status).toBe(503);
    expect(respuesta.body.detail).toBe(MENSAJE_NO_CONFIGURADO);
    expect(crearPreferencia).not.toHaveBeenCalled();
    expect(actualizarReservas).not.toHaveBeenCalled();
  });

  describe("token del negocio de la reserva (PAG-001, PAG-005, PAG-029)", () => {
    it("crea la preferencia con el monto, la referencia y el pagador de la reserva, sin comisión", async () => {
      buscarReserva.mockResolvedValue(reserva("CONFIRMED"));

      await request(app).post(RUTA).set(conToken(ID_DUENO)).send({ bookingId: ID_RESERVA });

      const { items, external_reference, payer } = crearPreferencia.mock.calls[0][0].body;
      expect(items[0].unit_price).toBe(1000);
      expect(external_reference).toBe(ID_RESERVA);
      expect(payer).toEqual({ email: "dueno@example.com" });
      expect(JSON.stringify(crearPreferencia.mock.calls[0][0])).not.toContain("marketplace_fee");
    });

    it("usa el token del negocio de la reserva y le pide el cliente a ese negocio", async () => {
      buscarReserva.mockResolvedValue(reserva("CONFIRMED"));

      await request(app).post(RUTA).set(conToken(ID_DUENO)).send({ bookingId: ID_RESERVA });

      expect(clientesDelSdk[0].accessToken).toBe(`token-del-negocio-${ID_NEGOCIO}`);
      expect(solicitudesDeConexionFalsa().map((s) => s.idNegocio)).toEqual([ID_NEGOCIO]);
    });

    it("con dos negocios conectados, cada preferencia usa su token y su notification_url", async () => {
      conectarNegocioFalso(ID_OTRO_NEGOCIO);
      buscarReserva.mockResolvedValueOnce(reserva("CONFIRMED", null, ID_NEGOCIO));
      buscarReserva.mockResolvedValueOnce(reserva("CONFIRMED", null, ID_OTRO_NEGOCIO));

      await request(app).post(RUTA).set(conToken(ID_DUENO)).send({ bookingId: ID_RESERVA });
      await request(app).post(RUTA).set(conToken(ID_DUENO)).send({ bookingId: ID_RESERVA });

      expect(clientesDelSdk.map((c) => c.accessToken)).toEqual([
        `token-del-negocio-${ID_NEGOCIO}`,
        `token-del-negocio-${ID_OTRO_NEGOCIO}`,
      ]);
      expect(crearPreferencia.mock.calls[0][0].body.notification_url).toContain(
        `negocio=${ID_NEGOCIO}`,
      );
      expect(crearPreferencia.mock.calls[1][0].body.notification_url).toContain(
        `negocio=${ID_OTRO_NEGOCIO}`,
      );
    });

    it("sin conexión responde 503 con el texto aprobado y no llama a Mercado Pago ni cambia la reserva", async () => {
      buscarReserva.mockResolvedValue(reserva("CONFIRMED", null, ID_OTRO_NEGOCIO));

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(503);
      expect(respuesta.body.detail).toBe(MENSAJE_SIN_CONEXION);
      expect(crearPreferencia).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
    });

    it("sin conexión no usa el token del entorno aunque esté definido", async () => {
      vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "token_global_que_no_se_usa");
      buscarReserva.mockResolvedValue(reserva("CONFIRMED", null, ID_OTRO_NEGOCIO));

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      vi.stubEnv("MERCADOPAGO_ACCESS_TOKEN", "");
      expect(respuesta.status).toBe(503);
      expect(respuesta.body.detail).toBe(MENSAJE_SIN_CONEXION);
      expect(clientesDelSdk).toHaveLength(0);
    });

    it("el 409 de una reserva CANCELLED va antes que el 503 del negocio sin conexión", async () => {
      buscarReserva.mockResolvedValue(reserva("CANCELLED", null, ID_OTRO_NEGOCIO));

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(409);
      expect(solicitudesDeConexionFalsa()).toHaveLength(0);
    });
  });

  describe("monto y vencimiento de la reserva con cuenta (PAG-005)", () => {
    const pedirPreferencia = () =>
      request(app).post(RUTA).set(conToken(ID_DUENO)).send({ bookingId: ID_RESERVA });

    it("lee la reserva con sus pagos para decidir si se puede pagar", async () => {
      buscarReserva.mockResolvedValue(pendienteConSena());

      await pedirPreferencia();

      expect(buscarReserva).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining({
            payments: {
              select: { isValid: true, refundReason: true, refundedAt: true, amount: true },
            },
          }),
        }),
      );
    });

    it.each<[string, ReservaSimulada, number]>([
      ["con seña: el depositAmount", pendienteConSena(), 300],
      [
        "total online: el depositAmount igual al total",
        pendienteConSena({ politicaCobro: "TOTAL_ONLINE", depositAmount: 1000 }),
        1000,
      ],
      ["anterior al cambio (admisión transitoria): el totalPrice", reserva("CONFIRMED"), 1000],
    ])("cobra el monto en línea de la reserva %s", async (_caso, fila, monto) => {
      buscarReserva.mockResolvedValue(fila);

      const respuesta = await pedirPreferencia();

      expect(respuesta.status).toBe(200);
      const { items } = crearPreferencia.mock.calls[0][0].body;
      expect(items).toHaveLength(1);
      expect(items[0]).toEqual(
        expect.objectContaining({ unit_price: monto, quantity: 1, currency_id: "ARS" }),
      );
      expect(items[0].title).toBe("Reserva - Cancha 1");
    });

    it("vence la preferencia en el expiresAt de la reserva, sin extenderlo", async () => {
      buscarReserva.mockResolvedValue(pendienteConSena());

      await pedirPreferencia();

      const { expires, expiration_date_to } = crearPreferencia.mock.calls[0][0].body;
      expect(expires).toBe(true);
      expect(expiration_date_to).toBe(VENCE_EN.toISOString());
      expect(actualizarReservas.mock.calls[0][0].data).toEqual({
        mpPreferenceId: "preferencia-1",
      });
    });

    it("sin expiresAt (admisión transitoria) la preferencia no vence", async () => {
      buscarReserva.mockResolvedValue(reserva("CONFIRMED"));

      await pedirPreferencia();

      const { expires, expiration_date_to } = crearPreferencia.mock.calls[0][0].body;
      expect(expires).toBeUndefined();
      expect(expiration_date_to).toBeUndefined();
    });
  });

  // Las reservas de este bloque son de un negocio sin conexión: el 409 va antes que el 503 (PAG-001).
  describe("reservas no pagables, en el orden de PAG-004", () => {
    const MENSAJE_NO_PAGABLE = "Esta reserva no se puede pagar.";
    const MENSAJE_EN_EL_LUGAR = "Esta reserva se paga en el lugar.";
    const MENSAJE_YA_PAGADA = "Esta reserva ya está pagada.";

    const sinConexion = (fila: ReservaSimulada): ReservaSimulada => ({
      ...fila,
      negocioId: ID_OTRO_NEGOCIO,
    });

    it.each<[string, ReservaSimulada, string]>([
      ["PENDING vencida sin barrer", pendienteConSena({ expiresAt: VENCIDA_EN }), MENSAJE_NO_PAGABLE],
      [
        "nacida con pago en el lugar",
        { ...reserva("CONFIRMED"), politicaCobro: "EN_EL_LUGAR" },
        MENSAJE_EN_EL_LUGAR,
      ],
      [
        "con la seña pagada",
        pendienteConSena({ status: "CONFIRMED", payments: [pagoAceptado] }),
        MENSAJE_YA_PAGADA,
      ],
      [
        "anterior al cambio con un pago aceptado",
        { ...reserva("CONFIRMED"), payments: [{ ...pagoAceptado, amount: 1000 }] },
        MENSAJE_YA_PAGADA,
      ],
      [
        "con un cobro en el lugar registrado",
        { ...reserva("CONFIRMED"), medioCobroLugar: "EFECTIVO" },
        MENSAJE_YA_PAGADA,
      ],
      [
        "con seña confirmada a mano por el dueño, sin pago",
        pendienteConSena({ status: "CONFIRMED" }),
        MENSAJE_NO_PAGABLE,
      ],
      ["PENDING sin depositAmount", pendienteConSena({ depositAmount: null }), MENSAJE_NO_PAGABLE],
      ["PENDING sin expiresAt", pendienteConSena({ expiresAt: null }), MENSAJE_NO_PAGABLE],
    ])(
      "rechaza con 409 una reserva %s, sin llamar a Mercado Pago (PAG-004)",
      async (_caso, fila, mensaje) => {
        buscarReserva.mockResolvedValue(sinConexion(fila));

        const respuesta = await request(app)
          .post(RUTA)
          .set(conToken(ID_DUENO))
          .send({ bookingId: ID_RESERVA });

        expect(respuesta.status).toBe(409);
        expect(respuesta.body.detail).toBe(mensaje);
        expect(solicitudesDeConexionFalsa()).toHaveLength(0);
        expect(crearPreferencia).not.toHaveBeenCalled();
        expect(actualizarReservas).not.toHaveBeenCalled();
      },
    );

    it.each<[string, ReservaSimulada, string]>([
      [
        "el estado terminal va antes que el pago en el lugar",
        { ...reserva("CANCELLED"), politicaCobro: "EN_EL_LUGAR", medioCobroLugar: "EFECTIVO" },
        "Esta reserva fue cancelada y no se puede pagar. Realiza una reserva nueva.",
      ],
      [
        "el pago en el lugar va antes que el pago registrado",
        {
          ...reserva("CONFIRMED"),
          politicaCobro: "EN_EL_LUGAR",
          medioCobroLugar: "MERCADOPAGO",
          payments: [pagoAceptado],
        },
        MENSAJE_EN_EL_LUGAR,
      ],
      [
        "el pago registrado va antes que la confirmada sin pago",
        pendienteConSena({ status: "CONFIRMED", medioCobroLugar: "EFECTIVO" }),
        MENSAJE_YA_PAGADA,
      ],
    ])("responde el primer motivo que corresponde: %s (PAG-004)", async (_caso, fila, mensaje) => {
      buscarReserva.mockResolvedValue(sinConexion(fila));

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe(mensaje);
      expect(crearPreferencia).not.toHaveBeenCalled();
    });

    it("un pago reembolsado no cuenta como pagada: la pendiente se puede pagar", async () => {
      buscarReserva.mockResolvedValue(
        pendienteConSena({ payments: [{ ...pagoAceptado, refundedAt: new Date() }] }),
      );

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(200);
      expect(crearPreferencia).toHaveBeenCalledOnce();
    });
  });

  describe("preferencia vigente de la reserva (PAG-025)", () => {
    // La condición de la escritura repite las guardas de la lectura (PAG-004).
    it("guarda el id de la preferencia solo si la reserva sigue pendiente en línea, vigente, sin pago válido ni cobro registrado", async () => {
      buscarReserva.mockResolvedValue(pendienteConSena());

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(200);
      expect(actualizarReservas).toHaveBeenCalledWith({
        where: {
          id: ID_RESERVA,
          mpPreferenceId: null,
          status: "PENDING",
          OR: [{ politicaCobro: null }, { politicaCobro: { not: "EN_EL_LUGAR" } }],
          medioCobroLugar: null,
          depositAmount: { not: null },
          expiresAt: { gt: expect.any(Date) },
          payments: CONDICION_SIN_PAGO_VALIDO,
        },
        data: { mpPreferenceId: "preferencia-1" },
      });
      expect(actualizarPreferencia).not.toHaveBeenCalled();
    });

    it("en la admisión transitoria guarda el id solo si la reserva sigue CONFIRMED, sin política, sin pago válido ni cobro registrado", async () => {
      buscarReserva.mockResolvedValue(reserva("CONFIRMED"));

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(200);
      expect(actualizarReservas).toHaveBeenCalledWith({
        where: {
          id: ID_RESERVA,
          mpPreferenceId: null,
          status: "CONFIRMED",
          politicaCobro: null,
          medioCobroLugar: null,
          payments: CONDICION_SIN_PAGO_VALIDO,
        },
        data: { mpPreferenceId: "preferencia-1" },
      });
    });

    // Control de la simulación: sin cambios durante la creación, la misma escritura sí guarda.
    it.each<[string, ReservaSimulada]>([
      ["pendiente con seña", pendienteConSena()],
      ["anterior al cambio (admisión transitoria)", reserva("CONFIRMED")],
    ])("si la reserva %s no cambió, la escritura condicional guarda la nueva", async (_caso, fila) => {
      buscarReserva.mockResolvedValue(fila);
      escribirSobre(fila);

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(200);
      expect(actualizarPreferencia).not.toHaveBeenCalled();
    });

    it("si se registró un cobro en el lugar mientras se generaba el pago, vence la nueva y responde 409 (PAG-004)", async () => {
      const leida = reserva("CONFIRMED");
      const alEscribir = { ...leida, medioCobroLugar: "EFECTIVO" };
      buscarReserva
        .mockResolvedValueOnce(leida)
        .mockResolvedValueOnce({ status: alEscribir.status });
      escribirSobre(alEscribir);

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(409);
      expect(actualizarPreferencia).toHaveBeenCalledOnce();
      expect(actualizarPreferencia.mock.calls[0][0].id).toBe("preferencia-1");
    });

    // Sin barrido: la fila sigue PENDING, pero su expiresAt ya pasó cuando se escribe.
    it("si la pendiente venció mientras se generaba el pago, vence la nueva y responde 409 (PAG-004)", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        const venceEn = new Date(Date.now() + 1000);
        const fila = pendienteConSena({ expiresAt: venceEn });
        buscarReserva.mockResolvedValueOnce(fila).mockResolvedValueOnce({ status: fila.status });
        escribirSobre(fila);
        crearPreferencia.mockImplementation(() => {
          vi.setSystemTime(venceEn.getTime() + 1000);
          return Promise.resolve({ id: "preferencia-1", init_point: "https://mp.test/pago" });
        });

        const respuesta = await request(app)
          .post(RUTA)
          .set(conToken(ID_DUENO))
          .send({ bookingId: ID_RESERVA });

        expect(respuesta.status).toBe(409);
        expect(actualizarPreferencia).toHaveBeenCalledOnce();
        expect(actualizarPreferencia.mock.calls[0][0].id).toBe("preferencia-1");
      } finally {
        vi.useRealTimers();
      }
    });

    it("guarda la preferencia nueva y vence la anterior", async () => {
      buscarReserva.mockResolvedValue(reserva("CONFIRMED", "vieja"));

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.preferenceId).toBe("preferencia-1");
      expect(actualizarReservas.mock.calls[0][0].where.mpPreferenceId).toBe(
        "vieja",
      );
      expect(actualizarPreferencia.mock.calls[0][0].id).toBe("vieja");
    });

    it("vence la anterior con el token del negocio de la reserva", async () => {
      buscarReserva.mockResolvedValue(reserva("CONFIRMED", "vieja"));

      await request(app).post(RUTA).set(conToken(ID_DUENO)).send({ bookingId: ID_RESERVA });

      // El primer cliente crea la preferencia nueva; el segundo vence la anterior: los dos son del negocio.
      expect(clientesDelSdk.map((c) => c.accessToken)).toEqual([
        `token-del-negocio-${ID_NEGOCIO}`,
        `token-del-negocio-${ID_NEGOCIO}`,
      ]);
    });

    it("entrega la preferencia nueva aunque falle al vencer la anterior", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      buscarReserva.mockResolvedValue(reserva("CONFIRMED", "vieja"));
      actualizarPreferencia.mockRejectedValue(new Error("Mercado Pago caído"));

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.preferenceId).toBe("preferencia-1");
      expect(console.error).toHaveBeenCalled();
    });

    // La condición del reemplazo deja de cumplirse si la reserva se paga: el webhook la pasa a CONFIRMED.
    it("si la reserva se pagó mientras se generaba el pago, vence la nueva y responde 409 (PAG-004)", async () => {
      buscarReserva
        .mockResolvedValueOnce(pendienteConSena())
        .mockResolvedValueOnce({ status: "CONFIRMED" });
      actualizarReservas.mockResolvedValue({ count: 0 });

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe(
        "La reserva cambió mientras se generaba el pago. Intenta de nuevo.",
      );
      expect(actualizarPreferencia).toHaveBeenCalledOnce();
      expect(actualizarPreferencia.mock.calls[0][0].id).toBe("preferencia-1");
    });

    it("si el barrido venció la reserva mientras se generaba el pago, vence la nueva y responde 409 (PAG-004)", async () => {
      buscarReserva
        .mockResolvedValueOnce(pendienteConSena())
        .mockResolvedValueOnce({ status: "EXPIRED" });
      actualizarReservas.mockResolvedValue({ count: 0 });

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe("Esta reserva no se puede pagar.");
      expect(actualizarPreferencia.mock.calls[0][0].id).toBe("preferencia-1");
    });

    it("si la reserva cambió mientras se generaba el pago, invalida la nueva y responde 409", async () => {
      buscarReserva
        .mockResolvedValueOnce(pendienteConSena({ mpPreferenceId: "vieja" }))
        .mockResolvedValueOnce({ status: "PENDING" });
      actualizarReservas.mockResolvedValue({ count: 0 });

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe(
        "La reserva cambió mientras se generaba el pago. Intenta de nuevo.",
      );
      expect(actualizarPreferencia.mock.calls[0][0].id).toBe("preferencia-1");
    });

    it("si la reserva se canceló mientras se generaba el pago, responde 409 con el mensaje de cancelada", async () => {
      buscarReserva
        .mockResolvedValueOnce(reserva("CONFIRMED"))
        .mockResolvedValueOnce({ status: "CANCELLED" });
      actualizarReservas.mockResolvedValue({ count: 0 });

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe(
        "Esta reserva fue cancelada y no se puede pagar. Realiza una reserva nueva.",
      );
    });
  });

  describe("error del SDK al crear la preferencia (T-7.7 W1)", () => {
    it("responde 502 sin detalle y el error crudo no llega a ningún log, porque puede traer el token del negocio", async () => {
      buscarReserva.mockResolvedValue(reserva("CONFIRMED"));
      crearPreferencia.mockRejectedValue(
        Object.assign(new Error("fallo del SDK"), {
          status: 500,
          headers: { authorization: "Bearer TOKEN_SECRETO_DEL_NEGOCIO" },
        }),
      );
      const registro = vi.spyOn(console, "error").mockImplementation(() => undefined);

      const respuesta = await request(app)
        .post(RUTA)
        .set(conToken(ID_DUENO))
        .send({ bookingId: ID_RESERVA });

      expect(respuesta.status).toBe(502);
      expect(respuesta.body.detail).toBe("No se pudo generar el link de pago. Intenta de nuevo.");
      expect(JSON.stringify(respuesta.body)).not.toContain("TOKEN_SECRETO_DEL_NEGOCIO");
      expect(registro).toHaveBeenCalled();
      expect(registro).not.toHaveBeenCalledWith("[UNHANDLED_ERROR]:", expect.anything());
      expect(JSON.stringify(registro.mock.calls)).not.toContain("TOKEN_SECRETO_DEL_NEGOCIO");
      expect(actualizarReservas).not.toHaveBeenCalled();
      registro.mockRestore();
    });
  });
});
