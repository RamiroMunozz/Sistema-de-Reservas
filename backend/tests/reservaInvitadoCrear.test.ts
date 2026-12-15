import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ServiceUnavailableError } from "../src/core/errors/AppError.js";
import { hashearToken } from "../src/modules/public/tokenAcceso.js";
import {
  conectarNegocioFalso,
  reiniciarConexionesFalsas,
  revocarNegocioFalso,
  solicitudesDeConexionFalsa,
} from "./ayudantes/conexionMercadoPagoFalsa.js";

const {
  eventos,
  buscarCancha,
  actualizarVarias,
  contarPendientes,
  crearReserva,
  guardarPreferencia,
  transaccionIniciada,
  crearPreferencia,
  verificarMercadoPago,
  expirarPreferencia,
  alBloquearTelefono,
} = vi.hoisted(() => ({
  eventos: [] as string[],
  buscarCancha: vi.fn(),
  actualizarVarias: vi.fn(),
  contarPendientes: vi.fn(),
  crearReserva: vi.fn(),
  guardarPreferencia: vi.fn(),
  transaccionIniciada: vi.fn(),
  crearPreferencia: vi.fn(),
  verificarMercadoPago: vi.fn(),
  expirarPreferencia: vi.fn(),
  alBloquearTelefono: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  const transaccion = {
    $executeRaw: async (partes: TemplateStringsArray, ...valores: unknown[]) => {
      const sql = partes.join("?");
      if (sql.includes("pg_advisory_xact_lock")) {
        eventos.push(sql.includes("(2,") ? "bloqueo-telefono" : "bloqueo-cancha");
        if (sql.includes("(2,")) {
          alBloquearTelefono();
        }
        void valores;
      }
      return 0;
    },
    booking: {
      updateMany: actualizarVarias,
      count: contarPendientes,
      create: crearReserva,
    },
  };

  return {
    prisma: {
      court: { findFirst: buscarCancha },
      // Resolutor por slug: devuelve el negocio de la cancha simulada.
      negocio: {
        findFirst: async () => ({ id: ID_NEGOCIO, nombre: "Negocio principal", slug: "principal" }),
      },
      booking: { update: guardarPreferencia },
      $transaction: async (
        operacion: (tx: typeof transaccion) => Promise<unknown>,
      ) => {
        transaccionIniciada();
        return operacion(transaccion);
      },
    },
  };
});

vi.mock("../src/core/integraciones/mercadoPago.js", async (importOriginal) => ({
  crearPreferencia,
  verificarAplicacionConfigurada: verificarMercadoPago,
  expirarPreferencia,
  obtenerPago: vi.fn(),
  reembolsarPago: vi.fn(),
  estadoHttpDeMercadoPago: (
    await importOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()
  ).estadoHttpDeMercadoPago,
}));

// El servicio de conexión se reemplaza por el ayudante: un cliente por negocio, sin base ni cifrado.
vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import(
    "./ayudantes/conexionMercadoPagoFalsa.js"
  );
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});

// El límite por IP se lee al cargar la app: se sube para que no interfiera aquí.
vi.stubEnv("LIMITE_CREACION_PUBLICA_MAXIMO", "1000");

const { default: app } = await import("../src/app.js");

const MENSAJE_SIN_CONEXION =
  "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.";
const ID_OTRO_NEGOCIO = randomUUID();
const CLIENTE_DEL_NEGOCIO = (id: string) =>
  expect.objectContaining({ accessToken: `token-del-negocio-${id}` });

const RUTA = "/api/v1/negocios/principal/bookings";
const ID_CANCHA = randomUUID();
const ID_NEGOCIO = randomUUID();
const ID_RESERVA = randomUUID();
const INICIO = "2031-03-10T18:00:00.000Z";
const FIN = "2031-03-10T19:00:00.000Z";
const URL_FRONTEND = "https://front.ejemplo.test";
const QUINCE_MINUTOS = 15 * 60 * 1000;

const cuerpo = (cambios: Record<string, unknown> = {}) => ({
  courtId: ID_CANCHA,
  startTime: INICIO,
  endTime: FIN,
  guestFirstName: "Ana",
  guestLastName: "Pérez",
  guestPhone: "+54 9 11 5555-1234",
  ...cambios,
});

// Complejo de la cancha: el negocio y el porcentaje de seña viajan con ella (T-1.9).
// Sin otra indicación, la política es la de seña (RES-037).
const complejo = (depositPercent = 30, negocioId = ID_NEGOCIO, politicaCobro = "SENA") => ({
  negocioId,
  depositPercent,
  negocio: { politicaCobro },
});

const cancha = (cambios: Record<string, unknown> = {}) => ({
  id: ID_CANCHA,
  complexId: randomUUID(),
  name: "Cancha 1",
  sport: "PADEL",
  isActive: true,
  pricePerSlot: new Prisma.Decimal("1000"),
  complex: complejo(),
  ...cambios,
});

const datosDeCreacion = () => crearReserva.mock.calls[0][0].data;

describe("POST /negocios/:slug/bookings (RES-023 a RES-025, RES-030 a RES-032, PAG-020)", () => {
  beforeAll(() => {
    vi.stubEnv("FRONTEND_URL", URL_FRONTEND);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    eventos.length = 0;
    reiniciarConexionesFalsas();
    conectarNegocioFalso(ID_NEGOCIO);
    for (const simulado of [
      buscarCancha,
      actualizarVarias,
      contarPendientes,
      crearReserva,
      guardarPreferencia,
      transaccionIniciada,
      crearPreferencia,
      verificarMercadoPago,
      expirarPreferencia,
      alBloquearTelefono,
    ]) {
      simulado.mockReset();
    }
    buscarCancha.mockResolvedValue(cancha());
    actualizarVarias.mockImplementation(
      async (args: { data: { status: string } }) => {
        eventos.push(
          args.data.status === "EXPIRED" ? "liberar" : `estado-${args.data.status}`,
        );
        return { count: 0 };
      },
    );
    contarPendientes.mockImplementation(async () => {
      eventos.push("contar");
      return 0;
    });
    crearReserva.mockImplementation(async () => {
      eventos.push("crear");
      return { id: ID_RESERVA };
    });
    guardarPreferencia.mockResolvedValue({ id: ID_RESERVA });
    crearPreferencia.mockResolvedValue({
      id: "preferencia-1",
      initPoint: "https://mp.ejemplo.test/checkout/preferencia-1",
      sandboxInitPoint: "https://sandbox.mp.ejemplo.test/preferencia-1",
    });
    expirarPreferencia.mockResolvedValue(undefined);
  });

  describe("creación válida (RES-023, RES-025, RES-006, PAG-022)", () => {
    it("responde 201 con token e initPoint, sin Authorization", async () => {
      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(201);
      expect(respuesta.body.initPoint).toBe(
        "https://mp.ejemplo.test/checkout/preferencia-1",
      );
      expect(respuesta.body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(Object.keys(respuesta.body).sort()).toEqual(["initPoint", "token"]);
    });

    it("crea la reserva PENDING sin usuario, con el precio de la cancha y la seña", async () => {
      await request(app).post(RUTA).send(cuerpo());

      const datos = datosDeCreacion();

      expect(datos.status).toBe("PENDING");
      expect(datos.userId).toBeUndefined();
      expect(datos.courtId).toBe(ID_CANCHA);
      expect(datos.negocioId).toBe(ID_NEGOCIO);
      expect(datos.startTime).toEqual(new Date(INICIO));
      expect(datos.endTime).toEqual(new Date(FIN));
      expect(datos.totalPrice.toFixed(2)).toBe("1000.00");
      expect(datos.depositAmount.toFixed(2)).toBe("300.00");
    });

    it("guarda los datos del invitado con el teléfono normalizado", async () => {
      await request(app)
        .post(RUTA)
        .send(cuerpo({ guestFirstName: "  Ana ", guestEmail: "ana@ejemplo.test" }));

      const datos = datosDeCreacion();

      expect(datos.guestFirstName).toBe("Ana");
      expect(datos.guestLastName).toBe("Pérez");
      expect(datos.guestPhone).toBe("5491155551234");
      expect(datos.guestEmail).toBe("ana@ejemplo.test");
    });

    it("persiste el hash del token y nunca el token en claro (RES-025)", async () => {
      const respuesta = await request(app).post(RUTA).send(cuerpo());

      const datos = datosDeCreacion();

      expect(datos.accessTokenHash).toBe(hashearToken(respuesta.body.token));
      expect(JSON.stringify(crearReserva.mock.calls)).not.toContain(
        respuesta.body.token,
      );
      expect(JSON.stringify(guardarPreferencia.mock.calls)).not.toContain(
        respuesta.body.token,
      );
    });

    it("fija expiresAt 15 minutos después de la creación", async () => {
      const antes = Date.now();
      await request(app).post(RUTA).send(cuerpo());
      const despues = Date.now();

      const vence = (datosDeCreacion().expiresAt as Date).getTime();

      expect(vence).toBeGreaterThanOrEqual(antes + QUINCE_MINUTOS);
      expect(vence).toBeLessThanOrEqual(despues + QUINCE_MINUTOS);
    });

    it("usa el porcentaje del complejo de la cancha y redondea la mitad hacia arriba", async () => {
      buscarCancha.mockResolvedValue(
        cancha({ pricePerSlot: new Prisma.Decimal("10.05"), complex: complejo(33) }),
      );

      await request(app).post(RUTA).send(cuerpo());

      expect(datosDeCreacion().depositAmount.toFixed(2)).toBe("3.32");
    });

    it("con depositPercent 100 la seña es el precio total", async () => {
      buscarCancha.mockResolvedValue(cancha({ complex: complejo(100) }));

      await request(app).post(RUTA).send(cuerpo());

      expect(datosDeCreacion().depositAmount.toFixed(2)).toBe("1000.00");
    });

    it("guarda en la reserva el id de la preferencia vigente", async () => {
      await request(app).post(RUTA).send(cuerpo());

      expect(guardarPreferencia).toHaveBeenCalledWith({
        where: { id: ID_RESERVA },
        data: { mpPreferenceId: "preferencia-1" },
      });
    });
  });

  describe("preferencia de seña (PAG-020)", () => {
    it("cobra la seña de la base, vence con la reserva y vuelve a /reserva/<token>", async () => {
      const respuesta = await request(app)
        .post(RUTA)
        .send(cuerpo({ guestEmail: "ana@ejemplo.test" }));

      const [cliente, idNegocio, datos] = crearPreferencia.mock.calls[0];
      expect(cliente).toEqual(CLIENTE_DEL_NEGOCIO(ID_NEGOCIO));
      expect(idNegocio).toBe(ID_NEGOCIO);

      expect(datos.idReserva).toBe(ID_RESERVA);
      expect(datos.titulo).toBe("Seña - Cancha 1");
      expect(datos.monto).toBe(300);
      expect(datos.venceEn).toEqual(datosDeCreacion().expiresAt);
      expect(datos.urlRetorno).toBe(
        `${URL_FRONTEND}/reserva/${respuesta.body.token}`,
      );
      expect(datos.emailPagador).toBe("ana@ejemplo.test");
    });

    it("no envía el correo del pagador si el invitado no lo dio", async () => {
      await request(app).post(RUTA).send(cuerpo());

      expect(crearPreferencia.mock.calls[0][2].emailPagador).toBeUndefined();
    });
  });

  describe("según la política del negocio (RES-023, RES-032, RES-039, PAG-020)", () => {
    const conPolitica = (politicaCobro: string, depositPercent = 30) =>
      buscarCancha.mockResolvedValue(
        cancha({ complex: complejo(depositPercent, ID_NEGOCIO, politicaCobro) }),
      );

    it("con total en línea nace PENDING por el total y la preferencia se titula como reserva", async () => {
      conPolitica("TOTAL_ONLINE");

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(201);
      expect(respuesta.body.initPoint).toBe("https://mp.ejemplo.test/checkout/preferencia-1");
      const datos = datosDeCreacion();
      expect(datos.status).toBe("PENDING");
      expect(datos.depositAmount.toFixed(2)).toBe("1000.00");
      expect(datos.politicaCobro).toBe("TOTAL_ONLINE");
      const preferencia = crearPreferencia.mock.calls[0][2];
      expect(preferencia.monto).toBe(1000);
      expect(preferencia.titulo).toBe("Reserva - Cancha 1");
      expect(preferencia.venceEn).toEqual(datos.expiresAt);
    });

    it("con seña guarda la política y titula la preferencia como seña", async () => {
      conPolitica("SENA");

      await request(app).post(RUTA).send(cuerpo());

      expect(datosDeCreacion().politicaCobro).toBe("SENA");
      expect(crearPreferencia.mock.calls[0][2].titulo).toBe("Seña - Cancha 1");
    });

    it("con seña del 100 % el monto es el total y la preferencia se titula como reserva", async () => {
      conPolitica("SENA", 100);

      await request(app).post(RUTA).send(cuerpo());

      expect(crearPreferencia.mock.calls[0][2].monto).toBe(1000);
      expect(crearPreferencia.mock.calls[0][2].titulo).toBe("Reserva - Cancha 1");
    });

    it("con pago en el lugar nace CONFIRMED sin monto ni vencimiento y responde initPoint nulo", async () => {
      conPolitica("EN_EL_LUGAR");

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(201);
      expect(respuesta.body.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(respuesta.body.initPoint).toBeNull();
      const datos = datosDeCreacion();
      expect(datos.status).toBe("CONFIRMED");
      expect(datos.depositAmount).toBeNull();
      expect(datos.expiresAt).toBeNull();
      expect(datos.politicaCobro).toBe("EN_EL_LUGAR");
      expect(datos.accessTokenHash).toBe(hashearToken(respuesta.body.token));
    });

    it("con pago en el lugar no consulta la conexión ni la configuración y no crea preferencia", async () => {
      conPolitica("EN_EL_LUGAR");
      reiniciarConexionesFalsas();
      verificarMercadoPago.mockImplementation(() => {
        throw new ServiceUnavailableError("Los pagos con Mercado Pago no están configurados.");
      });

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(201);
      expect(verificarMercadoPago).not.toHaveBeenCalled();
      expect(solicitudesDeConexionFalsa()).toHaveLength(0);
      expect(crearPreferencia).not.toHaveBeenCalled();
      expect(guardarPreferencia).not.toHaveBeenCalled();
    });

    it("con pago en el lugar cuenta las futuras del teléfono y responde 429 al llegar al tope", async () => {
      conPolitica("EN_EL_LUGAR");
      contarPendientes.mockResolvedValue(2);

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(429);
      expect(respuesta.body.detail).toBe(
        "Este teléfono ya tiene el máximo de reservas futuras en este negocio.",
      );
      const { where } = contarPendientes.mock.calls[0][0];
      expect(where.guestPhone).toBe("5491155551234");
      expect(where.status).toEqual({ in: ["PENDING", "CONFIRMED"] });
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("con pago en el lugar, un turno ocupado responde 409", async () => {
      conPolitica("EN_EL_LUGAR");
      reiniciarConexionesFalsas();
      crearReserva.mockRejectedValue(
        new Error('violates exclusion constraint "bookings_sin_solapamiento"'),
      );

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe("El turno seleccionado ya fue reservado.");
    });

    it("con total en línea sin conexión, un turno ocupado responde 503 y uno pasado 400", async () => {
      conPolitica("TOTAL_ONLINE");
      reiniciarConexionesFalsas();
      crearReserva.mockRejectedValue(
        new Error('violates exclusion constraint "bookings_sin_solapamiento"'),
      );

      const ocupado = await request(app).post(RUTA).send(cuerpo());
      const pasado = await request(app)
        .post(RUTA)
        .send(
          cuerpo({
            startTime: "2020-03-10T18:00:00.000Z",
            endTime: "2020-03-10T19:00:00.000Z",
          }),
        );

      expect(ocupado.status).toBe(503);
      expect(ocupado.body.detail).toBe(MENSAJE_SIN_CONEXION);
      expect(pasado.status).toBe(400);
      expect(transaccionIniciada).not.toHaveBeenCalled();
    });

    it("con total en línea, si falla la preferencia cancela la reserva y responde 502", async () => {
      conPolitica("TOTAL_ONLINE");
      crearPreferencia.mockRejectedValue(Object.assign(new Error("caído"), { status: 500 }));

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(502);
      expect(JSON.stringify(respuesta.body)).not.toContain("token");
      expect(eventos.slice(-2)).toEqual(["bloqueo-cancha", "estado-CANCELLED"]);
    });
  });

  describe("validación (RES-023, RES-024)", () => {
    it("responde 400 con errors ante datos inválidos y no escribe", async () => {
      const respuesta = await request(app)
        .post(RUTA)
        .send(cuerpo({ guestPhone: "abc", guestLastName: "  " }));

      expect(respuesta.status).toBe(400);
      expect(
        respuesta.body.errors.map((e: { field: string }) => e.field).sort(),
      ).toEqual(["guestLastName", "guestPhone"]);
      expect(transaccionIniciada).not.toHaveBeenCalled();
      expect(crearPreferencia).not.toHaveBeenCalled();
    });

    it("responde 400 si la cancha está inactiva", async () => {
      buscarCancha.mockResolvedValue(cancha({ isActive: false }));

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("La cancha no está disponible.");
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("responde 400 si el turno ya pasó", async () => {
      const respuesta = await request(app)
        .post(RUTA)
        .send(
          cuerpo({
            startTime: "2020-03-10T18:00:00.000Z",
            endTime: "2020-03-10T19:00:00.000Z",
          }),
        );

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("No se puede reservar un turno pasado.");
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("responde 400 si la cancha no existe", async () => {
      buscarCancha.mockResolvedValue(null);

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(400);
      expect(crearReserva).not.toHaveBeenCalled();
    });

    // 2031-03-10 es lunes. Horario del lunes: de 08:30 a 22:30 con turnos de 90 minutos (RES-004).
    const lunesDe90 = [
      {
        dayOfWeek: 1,
        openTime: new Date("1970-01-01T08:30:00.000Z"),
        closeTime: new Date("1970-01-01T22:30:00.000Z"),
        slotDurationMinutes: 90,
      },
      // Martes cerrado: apertura igual al cierre.
      {
        dayOfWeek: 2,
        openTime: new Date("1970-01-01T00:00:00.000Z"),
        closeTime: new Date("1970-01-01T00:00:00.000Z"),
        slotDurationMinutes: 60,
      },
    ];

    it.each([
      ["día cerrado", "2031-03-11T10:00:00.000Z", "2031-03-11T11:30:00.000Z"],
      ["turno desalineado", "2031-03-10T18:00:00.000Z", "2031-03-10T19:30:00.000Z"],
    ])("responde 400 fuera del horario de la cancha (%s) y no crea reserva ni preferencia", async (_caso, startTime, endTime) => {
      buscarCancha.mockResolvedValue(cancha({ schedules: lunesDe90 }));

      const respuesta = await request(app).post(RUTA).send(cuerpo({ startTime, endTime }));

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("El turno está fuera del horario de la cancha.");
      expect(crearReserva).not.toHaveBeenCalled();
      expect(crearPreferencia).not.toHaveBeenCalled();
    });
  });

  describe("solapamiento y orden del bloqueo (RES-007, RES-025, RES-026, RES-031)", () => {
    it("responde 409 ante un solapamiento y no pide la preferencia", async () => {
      crearReserva.mockRejectedValue(
        new Error('violates exclusion constraint "bookings_sin_solapamiento"'),
      );

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe("El turno seleccionado ya fue reservado.");
      expect(crearPreferencia).not.toHaveBeenCalled();
    });

    it("dentro del bloqueo: libera vencidas, bloquea el teléfono, cuenta y crea, en ese orden", async () => {
      await request(app).post(RUTA).send(cuerpo());

      expect(eventos).toEqual([
        "bloqueo-cancha",
        "liberar",
        "bloqueo-telefono",
        "contar",
        "crear",
      ]);
    });

    it("libera las vencidas de la cancha pedida", async () => {
      await request(app).post(RUTA).send(cuerpo());

      expect(actualizarVarias.mock.calls[0][0].where.courtId).toBe(ID_CANCHA);
      expect(actualizarVarias.mock.calls[0][0].data).toEqual({ status: "EXPIRED" });
    });

    it("responde 429 con el mensaje del diseño si el teléfono alcanzó el tope", async () => {
      contarPendientes.mockResolvedValue(2);

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(429);
      expect(respuesta.body.detail).toBe(
        "Este teléfono ya tiene reservas pendientes de pago. Completa el pago o espera a que venzan.",
      );
      expect(crearReserva).not.toHaveBeenCalled();
      expect(crearPreferencia).not.toHaveBeenCalled();
    });

    it("cuenta con el teléfono normalizado", async () => {
      await request(app).post(RUTA).send(cuerpo());

      expect(contarPendientes.mock.calls[0][0].where.guestPhone).toBe(
        "5491155551234",
      );
    });

    it("cuenta las pendientes vigentes al instante posterior al bloqueo del teléfono", async () => {
      // Si la espera del bloqueo es larga, una PENDING que vence mientras tanto ya no cuenta.
      const ANTES_DEL_BLOQUEO = new Date("2031-03-01T12:00:00.000Z");
      const DESPUES_DEL_BLOQUEO = new Date("2031-03-01T12:00:07.000Z");
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(ANTES_DEL_BLOQUEO);
      alBloquearTelefono.mockImplementation(() => {
        vi.setSystemTime(DESPUES_DEL_BLOQUEO);
      });

      try {
        const respuesta = await request(app).post(RUTA).send(cuerpo());

        expect(respuesta.status).toBe(201);
        expect(contarPendientes.mock.calls[0][0].where.expiresAt).toEqual({
          gt: DESPUES_DEL_BLOQUEO,
        });
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe("Mercado Pago sin configurar (PAG-007, RES-032)", () => {
    it("responde 503 antes de escribir cualquier cosa", async () => {
      verificarMercadoPago.mockImplementation(() => {
        throw new ServiceUnavailableError(
          "Los pagos con Mercado Pago no están configurados.",
        );
      });

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(503);
      expect(respuesta.body.detail).toBe(
        "Los pagos con Mercado Pago no están configurados.",
      );
      expect(transaccionIniciada).not.toHaveBeenCalled();
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("verifica la configuración de la aplicación una vez, antes de pedir la conexión del negocio", async () => {
      await request(app).post(RUTA).send(cuerpo());

      expect(verificarMercadoPago).toHaveBeenCalledTimes(1);
      expect(verificarMercadoPago.mock.invocationCallOrder[0]).toBeLessThan(
        crearReserva.mock.invocationCallOrder[0],
      );
    });

    it("con la aplicación sin configurar no le pide el cliente al negocio", async () => {
      verificarMercadoPago.mockImplementation(() => {
        throw new ServiceUnavailableError(
          "Los pagos con Mercado Pago no están configurados.",
        );
      });

      await request(app).post(RUTA).send(cuerpo());

      expect(solicitudesDeConexionFalsa()).toHaveLength(0);
    });
  });

  describe("negocio sin conexión de Mercado Pago (RES-023, RES-031, RES-032, PAG-020)", () => {
    it("responde 503 con el texto aprobado y no escribe ni llama a Mercado Pago", async () => {
      reiniciarConexionesFalsas();

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(503);
      expect(respuesta.body.detail).toBe(MENSAJE_SIN_CONEXION);
      expect(transaccionIniciada).not.toHaveBeenCalled();
      expect(crearReserva).not.toHaveBeenCalled();
      expect(crearPreferencia).not.toHaveBeenCalled();
    });

    it("no consume el tope de reservas PENDING del teléfono", async () => {
      reiniciarConexionesFalsas();

      await request(app).post(RUTA).send(cuerpo());

      expect(contarPendientes).not.toHaveBeenCalled();
      expect(eventos).toEqual([]);
    });

    it("una conexión revocada responde igual que un negocio sin conexión", async () => {
      revocarNegocioFalso(ID_NEGOCIO);

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(503);
      expect(respuesta.body.detail).toBe(MENSAJE_SIN_CONEXION);
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("un turno ocupado en un negocio sin conexión responde 503 y no 409", async () => {
      reiniciarConexionesFalsas();
      crearReserva.mockRejectedValue(
        new Error('violates exclusion constraint "bookings_sin_solapamiento"'),
      );

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(503);
    });

    it("un turno pasado en un negocio sin conexión responde 400 (la validación del turno va primero)", async () => {
      reiniciarConexionesFalsas();

      const respuesta = await request(app)
        .post(RUTA)
        .send(
          cuerpo({
            startTime: "2020-03-10T18:00:00.000Z",
            endTime: "2020-03-10T19:00:00.000Z",
          }),
        );

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("No se puede reservar un turno pasado.");
    });

    it("la preferencia del negocio B usa el token de B y le pide el cliente a B", async () => {
      conectarNegocioFalso(ID_OTRO_NEGOCIO);
      buscarCancha.mockResolvedValue(
        cancha({ complex: complejo(30, ID_OTRO_NEGOCIO) }),
      );

      await request(app).post(RUTA).send(cuerpo());

      expect(crearPreferencia.mock.calls[0][0]).toEqual(CLIENTE_DEL_NEGOCIO(ID_OTRO_NEGOCIO));
      expect(crearPreferencia.mock.calls[0][1]).toBe(ID_OTRO_NEGOCIO);
      expect(solicitudesDeConexionFalsa().every((s) => s.idNegocio === ID_OTRO_NEGOCIO)).toBe(true);
    });

    it("verifica la conexión antes de tomar el bloqueo de la cancha", async () => {
      await request(app).post(RUTA).send(cuerpo());

      expect(solicitudesDeConexionFalsa()[0]).toEqual({
        metodo: "obtenerCliente",
        idNegocio: ID_NEGOCIO,
      });
      expect(eventos[0]).toBe("bloqueo-cancha");
    });

    it("si la conexión se revoca durante la creación, cancela la reserva, libera el turno y responde 503", async () => {
      // La renovación que sigue al 401 es rechazada: el negocio queda sin conexión vigente.
      crearPreferencia.mockImplementation(async () => {
        revocarNegocioFalso(ID_NEGOCIO);
        throw Object.assign(new Error("no autorizado"), { status: 401 });
      });

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(503);
      expect(respuesta.body.detail).toBe(MENSAJE_SIN_CONEXION);
      expect(crearPreferencia).toHaveBeenCalledTimes(1);
      expect(eventos.slice(-2)).toEqual(["bloqueo-cancha", "estado-CANCELLED"]);
      expect(guardarPreferencia).not.toHaveBeenCalled();
    });

    it("dos 401 con la conexión vigente cancelan la reserva y responden 502 sin revocar (NEG-023)", async () => {
      crearPreferencia.mockRejectedValue(Object.assign(new Error("no autorizado"), { status: 401 }));

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(502);
      expect(crearPreferencia).toHaveBeenCalledTimes(2);
      expect(eventos.slice(-2)).toEqual(["bloqueo-cancha", "estado-CANCELLED"]);
      expect(guardarPreferencia).not.toHaveBeenCalled();

      crearPreferencia.mockReset();
      crearPreferencia.mockResolvedValue({ id: "pref-2", initPoint: "https://mp.test/2" });
      expect((await request(app).post(RUTA).send(cuerpo())).status).toBe(201);
    });

    it("una falla de Mercado Pago ajena a las credenciales responde 502 y cancela, sin revocar la conexión", async () => {
      crearPreferencia.mockRejectedValue(Object.assign(new Error("caído"), { status: 500 }));

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(502);
      expect(crearPreferencia).toHaveBeenCalledTimes(1);
      expect(eventos.at(-1)).toBe("estado-CANCELLED");
      expect(solicitudesDeConexionFalsa().at(-1)?.idNegocio).toBe(ID_NEGOCIO);
    });

    it("el registro de la falla no vuelca el error crudo del SDK, solo su nombre y estado", async () => {
      crearPreferencia.mockRejectedValue(
        Object.assign(new Error("caído (token APP_USR-secreto)"), { status: 500 }),
      );

      await request(app).post(RUTA).send(cuerpo());

      const registros = vi.mocked(console.error).mock.calls;
      expect(registros.length).toBeGreaterThan(0);
      expect(registros.every((llamada) => llamada.length === 1)).toBe(true);
      expect(JSON.stringify(registros)).not.toContain("APP_USR-secreto");
      expect(JSON.stringify(registros)).toContain("Error (500)");
    });
  });

  describe("anticipación de 1 hora según la hora del negocio (RES-023)", () => {
    // INICIO es el turno de las 18:00 del negocio; las 18:00 del negocio son las 21:00 UTC.
    const A_30_MINUTOS = "2031-03-10T20:30:00.000Z";
    const A_60_MINUTOS = "2031-03-10T20:00:00.000Z";
    const YA_INICIADO = "2031-03-10T21:00:00.000Z";
    const MENSAJE_ANTICIPACION = "Los turnos se pueden reservar hasta 1 hora antes de su inicio.";

    const pedirEn = (instante: string) => {
      vi.setSystemTime(new Date(instante));
      return request(app).post(RUTA).send(cuerpo());
    };

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it("rechaza con 400 un turno a 30 minutos, sin crear la reserva ni llamar a Mercado Pago", async () => {
      const respuesta = await pedirEn(A_30_MINUTOS);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe(MENSAJE_ANTICIPACION);
      expect(crearReserva).not.toHaveBeenCalled();
      expect(crearPreferencia).not.toHaveBeenCalled();
    });

    it("en un negocio sin conexión, un turno a 30 minutos responde 400 y no 503", async () => {
      reiniciarConexionesFalsas();

      const respuesta = await pedirEn(A_30_MINUTOS);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe(MENSAJE_ANTICIPACION);
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("crea la reserva de un turno a 60 minutos exactos", async () => {
      const respuesta = await pedirEn(A_60_MINUTOS);

      expect(respuesta.status).toBe(201);
      expect(datosDeCreacion().startTime).toEqual(new Date(INICIO));
    });

    it("en un negocio sin conexión, un turno ya iniciado responde 400 y no 503", async () => {
      reiniciarConexionesFalsas();

      const respuesta = await pedirEn(YA_INICIADO);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("No se puede reservar un turno pasado.");
    });
  });

  describe("compensación ante una falla de Mercado Pago (RES-032, PAG-020)", () => {
    it("si crearPreferencia falla, cancela la reserva bajo el bloqueo y responde 5xx sin token ni detalle", async () => {
      crearPreferencia.mockRejectedValue(
        new Error("secreto interno: access_token=APP_USR-123"),
      );

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBeGreaterThanOrEqual(500);
      expect(respuesta.status).toBeLessThan(600);
      expect(JSON.stringify(respuesta.body)).not.toContain("token");
      expect(JSON.stringify(respuesta.body)).not.toContain("APP_USR");
      expect(eventos.slice(-2)).toEqual(["bloqueo-cancha", "estado-CANCELLED"]);
      expect(actualizarVarias).toHaveBeenLastCalledWith({
        where: { id: ID_RESERVA, status: "PENDING" },
        data: { status: "CANCELLED", depositPaidAtCancel: false },
      });
      expect(guardarPreferencia).not.toHaveBeenCalled();
    });

    it("no invalida ninguna preferencia si nunca llegó a crearse", async () => {
      crearPreferencia.mockRejectedValue(new Error("falla"));

      await request(app).post(RUTA).send(cuerpo());

      expect(expirarPreferencia).not.toHaveBeenCalled();
    });

    it("si Mercado Pago no está configurado al crear la preferencia, responde 503 y cancela", async () => {
      crearPreferencia.mockRejectedValue(
        new ServiceUnavailableError(
          "Los pagos con Mercado Pago no están configurados.",
        ),
      );

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBe(503);
      expect(eventos.at(-1)).toBe("estado-CANCELLED");
    });

    it("si Mercado Pago no devuelve el id o el initPoint, cancela y responde 5xx", async () => {
      crearPreferencia.mockResolvedValue({
        id: undefined,
        initPoint: undefined,
        sandboxInitPoint: undefined,
      });

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBeGreaterThanOrEqual(500);
      expect(JSON.stringify(respuesta.body)).not.toContain("token");
      expect(eventos.at(-1)).toBe("estado-CANCELLED");
    });

    it("si falla guardar la preferencia, cancela, invalida el link creado y responde 5xx", async () => {
      guardarPreferencia.mockRejectedValue(new Error("base caída"));

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBeGreaterThanOrEqual(500);
      expect(eventos.at(-1)).toBe("estado-CANCELLED");
      expect(expirarPreferencia).toHaveBeenCalledWith(
        CLIENTE_DEL_NEGOCIO(ID_NEGOCIO),
        "preferencia-1",
      );
    });

    it("si la compensación también falla, responde igual con el error original y lo registra", async () => {
      crearPreferencia.mockRejectedValue(new Error("falla de Mercado Pago"));
      actualizarVarias.mockImplementation(
        async (args: { data: { status: string } }) => {
          if (args.data.status === "CANCELLED") {
            throw new Error("base caída");
          }
          return { count: 0 };
        },
      );

      const respuesta = await request(app).post(RUTA).send(cuerpo());

      expect(respuesta.status).toBeGreaterThanOrEqual(500);
      expect(JSON.stringify(respuesta.body)).not.toContain("token");
      expect(console.error).toHaveBeenCalled();
    });
  });
});
