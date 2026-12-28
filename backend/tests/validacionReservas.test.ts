import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { leerRespetandoUsuario } from "./ayudantes/lecturaPorUsuario.js";
import { filaDeReservaDePrueba } from "./ayudantes/reservasDePrueba.js";
import {
  ID_NEGOCIO_DE_PRUEBA,
  type RolDePrueba,
  payloadDePrueba,
  buscarDuenoActivo,
} from "./ayudantes/tokens.js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const {
  buscarCancha,
  buscarReserva,
  crearReserva,
  actualizarReserva,
  buscarUsuario,
  contarReservas,
} = vi.hoisted(() => ({
  buscarCancha: vi.fn(),
  buscarReserva: vi.fn(),
  crearReserva: vi.fn(),
  actualizarReserva: vi.fn(),
  buscarUsuario: vi.fn(),
  contarReservas: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  const booking = {
    findUnique: buscarReserva,
    findFirst: buscarReserva,
    findMany: vi.fn().mockResolvedValue([]),
    create: crearReserva,
    update: actualizarReserva,
    updateMany: async () => ({ count: 0 }),
    // Por defecto el titular no tiene otras reservas: el tope nunca rechaza (RES-039).
    count: contarReservas,
    // Reserva completa: las vistas leen pagos, cancha, negocio y titular.
    findUniqueOrThrow: async () => filaDeReservaDePrueba({ status: "CANCELLED" }),
  };

  return {
    prisma: {
      booking,
      court: { findFirst: buscarCancha },
      negocio: {
        findFirst: async () => ({
          id: "5c0a1f0e-7d1b-4a3e-9b52-0c2f6a1d8e47",
          nombre: "Negocio principal",
          slug: "principal",
        }),
      },
      user: { findUnique: buscarUsuario },
      $transaction: (operacion: (transaccion: unknown) => Promise<unknown>) =>
        operacion({
          $executeRaw: async () => 0,
          booking,
          bookingPayment: { updateMany: async () => ({ count: 0 }) },
        }),
    },
  };
});

const { default: app } = await import("../src/app.js");
const horariosReales = await import("../src/modules/courts/horarios.js");
const { puedeTransicionar, validarTurnoReservable } = await import(
  "../src/modules/bookings/booking.service.js"
);

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA_RESERVAS = "/api/v1/bookings";
const RUTA_DISPONIBILIDAD = "/api/v1/negocios/principal/bookings";
const ID_USUARIO = randomUUID();
const ID_CANCHA = randomUUID();
const ID_RESERVA = randomUUID();

const conToken = (rol: RolDePrueba = "JUGADOR", userId = ID_USUARIO) => ({
  Authorization: `Bearer ${jwt.sign(payloadDePrueba(rol, userId), SECRETO_DE_PRUEBA)}`,
});

const enDias = (dias: number, hora: number) => {
  const fecha = new Date(Date.now() + dias * 24 * 60 * 60 * 1000);
  fecha.setUTCHours(hora, 0, 0, 0);
  return fecha.toISOString();
};

const reservaValida = () => ({
  courtId: ID_CANCHA,
  startTime: enDias(10, 10),
  endTime: enDias(10, 11),
  paymentMethod: "CASH",
});

const canchaActiva = {
  id: ID_CANCHA,
  isActive: true,
  pricePerSlot: 1000,
  // Pago en el lugar: la reserva nace CONFIRMED sin Mercado Pago, como hasta ahora (RES-037).
  complex: { negocioId: randomUUID(), negocio: { politicaCobro: "EN_EL_LUGAR" } },
};

describe("Validación de reservas", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.stubEnv("FRONTEND_URL", "https://reservas.ejemplo.test");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    for (const simulado of [
      buscarCancha,
      buscarReserva,
      crearReserva,
      actualizarReserva,
      buscarUsuario,
      contarReservas,
    ]) {
      simulado.mockReset();
    }
    contarReservas.mockResolvedValue(0);
    buscarUsuario.mockImplementation(buscarDuenoActivo);
    buscarCancha.mockResolvedValue(canchaActiva);
    crearReserva.mockResolvedValue(filaDeReservaDePrueba({ id: ID_RESERVA }));
  });

  describe("POST /bookings", () => {
    it.each([
      ["courtId que no es UUID", { courtId: "abc" }],
      ["startTime inválido", { startTime: "mañana" }],
      ["endTime faltante", { endTime: undefined }],
    ])("responde 400 con %s y no crea la reserva", async (_caso, cambios) => {
      const respuesta = await request(app)
        .post(RUTA_RESERVAS)
        .set(conToken())
        .send({ ...reservaValida(), ...cambios });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toBeDefined();
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("responde 400 si el inicio no es anterior al fin", async () => {
      const respuesta = await request(app)
        .post(RUTA_RESERVAS)
        .set(conToken())
        .send({
          ...reservaValida(),
          startTime: enDias(10, 11),
          endTime: enDias(10, 10),
        });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe(
        "La hora de inicio debe ser anterior a la hora de fin.",
      );
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("responde 400 si el turno ya pasó", async () => {
      const respuesta = await request(app)
        .post(RUTA_RESERVAS)
        .set(conToken())
        .send({
          ...reservaValida(),
          startTime: enDias(-1, 10),
          endTime: enDias(-1, 11),
        });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("No se puede reservar un turno pasado.");
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("responde 400 si la cancha está inactiva", async () => {
      buscarCancha.mockResolvedValue({ ...canchaActiva, isActive: false });

      const respuesta = await request(app)
        .post(RUTA_RESERVAS)
        .set(conToken())
        .send(reservaValida());

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("La cancha no está disponible.");
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("crea la reserva con datos válidos", async () => {
      const respuesta = await request(app)
        .post(RUTA_RESERVAS)
        .set(conToken())
        .send(reservaValida());

      expect(respuesta.status).toBe(201);
      expect(crearReserva).toHaveBeenCalledOnce();
      expect(crearReserva.mock.calls[0][0].data.negocioId).toBe(canchaActiva.complex.negocioId);
    });

    it("el jugador reserva en cualquier negocio activo: no filtra por negocio", async () => {
      await request(app).post(RUTA_RESERVAS).set(conToken()).send(reservaValida());

      expect(buscarCancha.mock.calls[0][0].where.complex).toEqual({ negocio: { activo: true } });
    });

    it("no exige el medio de pago: sin él responde 201 y no lo escribe (RES-003)", async () => {
      const { paymentMethod: _omitido, ...datos } = reservaValida();

      const respuesta = await request(app)
        .post(RUTA_RESERVAS)
        .set(conToken())
        .send(datos);

      expect(respuesta.status).toBe(201);
      expect(crearReserva.mock.calls[0][0].data).not.toHaveProperty("paymentMethod");
    });

    it("ignora un paymentMethod desconocido en lugar de rechazarlo (RES-003)", async () => {
      const respuesta = await request(app)
        .post(RUTA_RESERVAS)
        .set(conToken())
        .send({ ...reservaValida(), paymentMethod: "BITCOIN" });

      expect(respuesta.status).toBe(201);
      expect(crearReserva.mock.calls[0][0].data).not.toHaveProperty("paymentMethod");
    });

    it("no expone errores internos al cliente", async () => {
      crearReserva.mockRejectedValue(
        new Error("Invalid `prisma.booking.create()` en /ruta/interna.ts"),
      );

      const respuesta = await request(app)
        .post(RUTA_RESERVAS)
        .set(conToken())
        .send(reservaValida());

      expect(respuesta.status).toBe(500);
      expect(JSON.stringify(respuesta.body)).not.toContain("prisma");
      expect(JSON.stringify(respuesta.body)).not.toContain("/ruta/interna");
    });
  });

  describe("POST /bookings/admin/create", () => {
    it("responde 400 si el inicio no es anterior al fin", async () => {
      const respuesta = await request(app)
        .post(`${RUTA_RESERVAS}/admin/create`)
        .set(conToken("DUENO"))
        .send({
          ...reservaValida(),
          startTime: enDias(10, 11),
          endTime: enDias(10, 10),
        });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe(
        "La hora de inicio debe ser anterior a la hora de fin.",
      );
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("no exige el medio de pago: sin él responde 201 y no lo escribe (RES-003, RES-016)", async () => {
      const { paymentMethod: _omitido, ...datos } = reservaValida();

      const respuesta = await request(app)
        .post(`${RUTA_RESERVAS}/admin/create`)
        .set(conToken("DUENO"))
        .send(datos);

      expect(respuesta.status).toBe(201);
      expect(crearReserva.mock.calls[0][0].data).not.toHaveProperty("paymentMethod");
    });

    it("ignora un paymentMethod desconocido en lugar de rechazarlo (RES-003)", async () => {
      const respuesta = await request(app)
        .post(`${RUTA_RESERVAS}/admin/create`)
        .set(conToken("DUENO"))
        .send({ ...reservaValida(), paymentMethod: "BITCOIN" });

      expect(respuesta.status).toBe(201);
      expect(crearReserva.mock.calls[0][0].data).not.toHaveProperty("paymentMethod");
    });

    it.each(["TOTAL_ONLINE", "SENA", "EN_EL_LUGAR"])(
      "con política %s nace CONFIRMED sin seña ni vencimiento, con la marca EN_EL_LUGAR y sin el medio enviado (RES-003, RES-006, RES-016)",
      async (politica) => {
        // Sin conexión de Mercado Pago: el Prisma simulado no tiene la tabla de conexiones.
        buscarCancha.mockResolvedValue({
          ...canchaActiva,
          complex: { ...canchaActiva.complex, depositPercent: 30, negocio: { politicaCobro: politica } },
        });

        const respuesta = await request(app)
          .post(`${RUTA_RESERVAS}/admin/create`)
          .set(conToken("DUENO"))
          .send({ ...reservaValida(), paymentMethod: "TRANSFER" });

        expect(respuesta.status).toBe(201);
        const datos = crearReserva.mock.calls[0][0].data;
        expect(datos.status).toBe("CONFIRMED");
        expect(datos.depositAmount).toBeUndefined();
        expect(datos.expiresAt).toBeUndefined();
        expect(datos.politicaCobro).toBe("EN_EL_LUGAR");
        expect(datos).not.toHaveProperty("paymentMethod");
      },
    );

    it("no aplica el tope por titular aunque el dueño ya tenga reservas (RES-016)", async () => {
      contarReservas.mockResolvedValue(99);
      buscarCancha.mockResolvedValue({
        ...canchaActiva,
        complex: { ...canchaActiva.complex, depositPercent: 30, negocio: { politicaCobro: "SENA" } },
      });

      const respuesta = await request(app)
        .post(`${RUTA_RESERVAS}/admin/create`)
        .set(conToken("DUENO"))
        .send(reservaValida());

      expect(respuesta.status).toBe(201);
      expect(contarReservas).not.toHaveBeenCalled();
    });

    it("responde 400 si el turno ya pasó", async () => {
      const respuesta = await request(app)
        .post(`${RUTA_RESERVAS}/admin/create`)
        .set(conToken("DUENO"))
        .send({
          ...reservaValida(),
          startTime: enDias(-1, 10),
          endTime: enDias(-1, 11),
        });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("No se puede reservar un turno pasado.");
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("responde 400 si la cancha está inactiva", async () => {
      buscarCancha.mockResolvedValue({ ...canchaActiva, isActive: false });

      const respuesta = await request(app)
        .post(`${RUTA_RESERVAS}/admin/create`)
        .set(conToken("DUENO"))
        .send(reservaValida());

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("La cancha no está disponible.");
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("responde 400 si la cancha no existe", async () => {
      buscarCancha.mockResolvedValue(null);

      const respuesta = await request(app)
        .post(`${RUTA_RESERVAS}/admin/create`)
        .set(conToken("DUENO"))
        .send(reservaValida());

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("La cancha no existe.");
      expect(crearReserva).not.toHaveBeenCalled();
    });

    it("crea la reserva con datos válidos", async () => {
      const respuesta = await request(app)
        .post(`${RUTA_RESERVAS}/admin/create`)
        .set(conToken("DUENO"))
        .send(reservaValida());

      expect(respuesta.status).toBe(201);
      expect(crearReserva).toHaveBeenCalledOnce();
      expect(crearReserva.mock.calls[0][0].data.negocioId).toBe(canchaActiva.complex.negocioId);
    });

    it("busca la cancha con el negocio del token (una ajena responde como inexistente)", async () => {
      await request(app)
        .post(`${RUTA_RESERVAS}/admin/create`)
        .set(conToken("DUENO"))
        .send(reservaValida());

      expect(buscarCancha.mock.calls[0][0].where.complex.negocioId).toBe(ID_NEGOCIO_DE_PRUEBA);
    });
  });

  describe("PATCH /bookings/admin/:id/status", () => {
    it("responde 400 si se pide el estado EXPIRED: solo lo produce el vencimiento (RES-035)", async () => {
      const respuesta = await request(app)
        .patch(`${RUTA_RESERVAS}/admin/${ID_RESERVA}/status`)
        .set(conToken("DUENO"))
        .send({ status: "EXPIRED" });

      expect(respuesta.status).toBe(400);
      expect(buscarReserva).not.toHaveBeenCalled();
      expect(actualizarReserva).not.toHaveBeenCalled();
    });

    it.each(["CONFIRMED", "CANCELLED", "COMPLETED"])(
      "responde 409 al cambiar una reserva EXPIRED a %s",
      async (nuevo) => {
        buscarReserva.mockResolvedValue({ courtId: ID_CANCHA, status: "EXPIRED" });

        const respuesta = await request(app)
          .patch(`${RUTA_RESERVAS}/admin/${ID_RESERVA}/status`)
          .set(conToken("DUENO"))
          .send({ status: nuevo });

        expect(respuesta.status).toBe(409);
        expect(respuesta.body.detail).toContain("No se puede cambiar");
        expect(actualizarReserva).not.toHaveBeenCalled();
      },
    );

    it("responde 400 con un estado desconocido", async () => {
      const respuesta = await request(app)
        .patch(`${RUTA_RESERVAS}/admin/${ID_RESERVA}/status`)
        .set(conToken("DUENO"))
        .send({ status: "BORRADA" });

      expect(respuesta.status).toBe(400);
      expect(actualizarReserva).not.toHaveBeenCalled();
    });

    it("responde 400 con un ID que no es UUID", async () => {
      const respuesta = await request(app)
        .patch(`${RUTA_RESERVAS}/admin/abc/status`)
        .set(conToken("DUENO"))
        .send({ status: "CONFIRMED" });

      expect(respuesta.status).toBe(400);
      expect(buscarReserva).not.toHaveBeenCalled();
    });

    it("responde 404 si la reserva no existe", async () => {
      buscarReserva.mockResolvedValue(null);

      const respuesta = await request(app)
        .patch(`${RUTA_RESERVAS}/admin/${ID_RESERVA}/status`)
        .set(conToken("DUENO"))
        .send({ status: "CANCELLED" });

      expect(respuesta.status).toBe(404);
      expect(actualizarReserva).not.toHaveBeenCalled();
    });

    it.each([
      ["PENDING", "CONFIRMED"],
      ["PENDING", "CANCELLED"],
      ["CONFIRMED", "COMPLETED"],
      ["CONFIRMED", "CANCELLED"],
    ])("permite la transición %s a %s", async (actual, nuevo) => {
      buscarReserva.mockResolvedValue({ courtId: ID_CANCHA, status: actual });
      actualizarReserva.mockResolvedValue({ id: ID_RESERVA, status: nuevo });

      const respuesta = await request(app)
        .patch(`${RUTA_RESERVAS}/admin/${ID_RESERVA}/status`)
        .set(conToken("DUENO"))
        .send({ status: nuevo });

      expect(respuesta.status).toBe(200);
      expect(actualizarReserva).toHaveBeenCalledOnce();
    });

    it("permite desmarcar jugado (COMPLETED a CONFIRMED) sin tocar el cobro registrado (RES-014)", async () => {
      buscarReserva.mockResolvedValue({
        courtId: ID_CANCHA,
        status: "COMPLETED",
        medioCobroLugar: "EFECTIVO",
        cobradoEnLugarEn: new Date("2026-12-10T21:00:00.000Z"),
      });
      actualizarReserva.mockResolvedValue({ id: ID_RESERVA, status: "CONFIRMED" });

      const respuesta = await request(app)
        .patch(`${RUTA_RESERVAS}/admin/${ID_RESERVA}/status`)
        .set(conToken("DUENO"))
        .send({ status: "CONFIRMED" });

      expect(respuesta.status).toBe(200);
      // Solo cambia el estado: el cobro, los pagos, el monto y el horario se conservan.
      expect(actualizarReserva).toHaveBeenCalledExactlyOnceWith({
        where: { id: ID_RESERVA },
        data: { status: "CONFIRMED" },
      });
    });

    it("responde 404 igual que una inexistente al desmarcar una reserva de otro negocio (RES-014)", async () => {
      const desmarcar = () =>
        request(app)
          .patch(`${RUTA_RESERVAS}/admin/${ID_RESERVA}/status`)
          .set(conToken("DUENO"))
          .send({ status: "CONFIRMED" });
      const reservaAjena = {
        courtId: ID_CANCHA,
        status: "COMPLETED",
        negocioId: randomUUID(),
      };

      buscarReserva.mockResolvedValue(null);
      const inexistente = await desmarcar();
      // La lectura respeta el negocio pedido: la reserva de otro negocio no aparece.
      buscarReserva.mockImplementation(
        async ({ where }: { where: { negocioId?: string } }) =>
          where.negocioId === undefined || where.negocioId === reservaAjena.negocioId
            ? reservaAjena
            : null,
      );
      const ajena = await desmarcar();

      expect(ajena.status).toBe(404);
      expect(ajena.body).toEqual(inexistente.body);
      expect(actualizarReserva).not.toHaveBeenCalled();
    });

    it.each([
      ["CANCELLED", "COMPLETED"],
      ["CANCELLED", "CONFIRMED"],
      ["COMPLETED", "CANCELLED"],
      ["COMPLETED", "PENDING"],
      ["COMPLETED", "COMPLETED"],
      ["CONFIRMED", "PENDING"],
      ["CONFIRMED", "CONFIRMED"],
      ["PENDING", "COMPLETED"],
    ])("responde 409 en la transición %s a %s", async (actual, nuevo) => {
      buscarReserva.mockResolvedValue({ courtId: ID_CANCHA, status: actual });

      const respuesta = await request(app)
        .patch(`${RUTA_RESERVAS}/admin/${ID_RESERVA}/status`)
        .set(conToken("DUENO"))
        .send({ status: nuevo });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toContain("No se puede cambiar");
      expect(actualizarReserva).not.toHaveBeenCalled();
    });
  });

  describe("PATCH /bookings/:id/cancel", () => {
    it("responde 400 con un ID que no es UUID", async () => {
      const respuesta = await request(app)
        .patch(`${RUTA_RESERVAS}/abc/cancel`)
        .set(conToken());

      expect(respuesta.status).toBe(400);
    });

    it("responde 404 si la reserva no existe", async () => {
      buscarReserva.mockResolvedValue(null);

      const respuesta = await request(app)
        .patch(`${RUTA_RESERVAS}/${ID_RESERVA}/cancel`)
        .set(conToken());

      expect(respuesta.status).toBe(404);
    });

    it.each<[string, string | null, string, RolDePrueba]>([
      ["de otro usuario", randomUUID(), "CONFIRMED", "JUGADOR"],
      ["de invitado", null, "CONFIRMED", "JUGADOR"],
      ["ajena en estado terminal (CANCELLED)", randomUUID(), "CANCELLED", "JUGADOR"],
      ["ajena pedida con rol DUENO", randomUUID(), "CONFIRMED", "DUENO"],
    ])(
      "responde 404 igual que una inexistente a una reserva %s (RES-011)",
      async (_caso, idTitular, estado, rol) => {
        const cancelar = () =>
          request(app).patch(`${RUTA_RESERVAS}/${ID_RESERVA}/cancel`).set(conToken(rol));

        buscarReserva.mockResolvedValue(null);
        const inexistente = await cancelar();
        buscarReserva.mockImplementation(
          leerRespetandoUsuario({ id: ID_RESERVA, userId: idTitular, status: estado }),
        );
        const ajena = await cancelar();

        expect(ajena.status).toBe(404);
        expect(ajena.body.detail).toBe("Reserva no encontrada.");
        expect(ajena.body).toEqual(inexistente.body);
        expect(actualizarReserva).not.toHaveBeenCalled();
      },
    );

    it.each(["CANCELLED", "COMPLETED"])(
      "responde 409 si la reserva está en estado %s",
      async (estado) => {
        buscarReserva.mockResolvedValue({
          id: ID_RESERVA,
          userId: ID_USUARIO,
          status: estado,
        });

        const respuesta = await request(app)
          .patch(`${RUTA_RESERVAS}/${ID_RESERVA}/cancel`)
          .set(conToken());

        expect(respuesta.status).toBe(409);
        expect(actualizarReserva).not.toHaveBeenCalled();
      },
    );

    it("cancela la reserva propia", async () => {
      buscarReserva.mockImplementation(
        leerRespetandoUsuario({ id: ID_RESERVA, userId: ID_USUARIO, status: "CONFIRMED" }),
      );
      actualizarReserva.mockResolvedValue({ id: ID_RESERVA, status: "CANCELLED" });

      const respuesta = await request(app)
        .patch(`${RUTA_RESERVAS}/${ID_RESERVA}/cancel`)
        .set(conToken());

      expect(respuesta.status).toBe(200);
    });
  });

  describe("consultas por fecha", () => {
    it("responde 400 con una fecha inválida en /availability", async () => {
      const respuesta = await request(app).get(
        `${RUTA_DISPONIBILIDAD}/availability?courtId=${ID_CANCHA}&date=2026-13-99`,
      );

      expect(respuesta.status).toBe(400);
    });

    it("responde 400 con un courtId inválido en /availability", async () => {
      const respuesta = await request(app).get(
        `${RUTA_DISPONIBILIDAD}/availability?courtId=abc&date=2026-12-01`,
      );

      expect(respuesta.status).toBe(400);
    });

    it("responde 400 con una fecha inválida en /admin/daily", async () => {
      const respuesta = await request(app)
        .get(`${RUTA_RESERVAS}/admin/daily?date=hoy`)
        .set(conToken("DUENO"));

      expect(respuesta.status).toBe(400);
    });

    it("acepta una consulta válida en /availability", async () => {
      const respuesta = await request(app).get(
        `${RUTA_DISPONIBILIDAD}/availability?courtId=${ID_CANCHA}&date=2026-12-01`,
      );

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual([]);
    });
  });

  describe("CORS", () => {
    it("permite el origen de FRONTEND_URL", async () => {
      const respuesta = await request(app)
        .get("/health")
        .set("Origin", "https://reservas.ejemplo.test");

      expect(respuesta.headers["access-control-allow-origin"]).toBe(
        "https://reservas.ejemplo.test",
      );
    });

    it("no permite otros orígenes", async () => {
      const respuesta = await request(app)
        .get("/health")
        .set("Origin", "https://atacante.ejemplo.test");

      expect(respuesta.headers["access-control-allow-origin"]).toBeUndefined();
    });
  });

  describe("límite de intentos de autenticación", () => {
    const credenciales = { email: "nadie@example.com", password: "Clave1234" };

    it("responde 429 al superar 10 intentos de login", async () => {
      buscarUsuario.mockResolvedValue(null);

      for (let intento = 0; intento < 10; intento++) {
        const respuesta = await request(app)
          .post("/api/v1/auth/login")
          .send(credenciales);
        expect(respuesta.status).toBe(401);
      }

      const bloqueada = await request(app)
        .post("/api/v1/auth/login")
        .send(credenciales);

      expect(bloqueada.status).toBe(429);
      expect(bloqueada.body.detail).toBe(
        "Demasiados intentos. Probá de nuevo más tarde.",
      );
    });
  });
});

describe("Transiciones de estado de una reserva (RES-014, RES-035)", () => {
  const ESTADOS = ["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED", "EXPIRED"] as const;

  it.each([
    ["PENDING", "CONFIRMED"],
    ["PENDING", "CANCELLED"],
    ["CONFIRMED", "COMPLETED"],
    ["CONFIRMED", "CANCELLED"],
    ["COMPLETED", "CONFIRMED"],
  ] as const)("permite pasar de %s a %s", (actual, nuevo) => {
    expect(puedeTransicionar(actual, nuevo)).toBe(true);
  });

  it.each(["CANCELLED", "EXPIRED"] as const)(
    "%s es terminal: no se sale de ese estado",
    (terminal) => {
      for (const destino of ESTADOS) {
        expect(puedeTransicionar(terminal, destino)).toBe(false);
      }
    },
  );

  it("no se puede entrar a EXPIRED por la API desde ningún estado", () => {
    for (const origen of ESTADOS) {
      expect(puedeTransicionar(origen, "EXPIRED")).toBe(false);
    }
  });

  it("desde COMPLETED solo se vuelve a CONFIRMED (desmarcar jugado)", () => {
    for (const destino of ESTADOS) {
      expect(puedeTransicionar("COMPLETED", destino)).toBe(destino === "CONFIRMED");
    }
  });

  describe("un bloqueo de turno no tiene transiciones (RES-014)", () => {
    const TODOS = [...ESTADOS, "BLOCKED"] as const;

    it("BLOCKED no pasa a ningún estado, ni siquiera a BLOCKED", () => {
      for (const destino of TODOS) {
        expect(puedeTransicionar("BLOCKED", destino)).toBe(false);
      }
    });

    it("ningún estado pasa a BLOCKED", () => {
      for (const origen of TODOS) {
        expect(puedeTransicionar(origen, "BLOCKED")).toBe(false);
      }
    });
  });

  it("validarTurnoReservable está exportada", () => {
    expect(typeof validarTurnoReservable).toBe("function");
  });
});

describe("validarTurnoReservable y el negocio de la cancha (NEG-010, RES-036)", () => {
  const inicio = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  // En punto, dentro del horario por defecto (D5), como `enDias`.
  inicio.setUTCHours(10, 0, 0, 0);
  const fin = new Date(inicio.getTime() + 60 * 60 * 1000);

  beforeEach(() => {
    buscarCancha.mockReset().mockResolvedValue(canchaActiva);
  });

  it("con un negocio exige que la cancha sea de ese negocio y que esté activo", async () => {
    await validarTurnoReservable(ID_CANCHA, inicio, fin, ID_NEGOCIO_DE_PRUEBA, "PUBLICA");

    expect(buscarCancha.mock.calls[0]?.[0].where).toEqual({
      id: ID_CANCHA,
      complex: { negocioId: ID_NEGOCIO_DE_PRUEBA, negocio: { activo: true } },
    });
  });

  it("con null acepta cualquier negocio, pero exige que esté activo", async () => {
    await validarTurnoReservable(ID_CANCHA, inicio, fin, null, "PUBLICA");

    expect(buscarCancha.mock.calls[0]?.[0].where).toEqual({
      id: ID_CANCHA,
      complex: { negocio: { activo: true } },
    });
  });

  it("una cancha ajena, de un negocio inactivo o inexistente responde lo mismo", async () => {
    buscarCancha.mockResolvedValue(null);

    await expect(
      validarTurnoReservable(ID_CANCHA, inicio, fin, ID_NEGOCIO_DE_PRUEBA, "PUBLICA"),
    ).rejects.toThrow("La cancha no existe.");
  });
});

describe("validarTurnoReservable: turno dentro del horario de la cancha (RES-004, D4)", () => {
  const MENSAJE = "El turno está fuera del horario de la cancha.";
  const { horaDeMinutos } = horariosReales;

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.stubEnv("FRONTEND_URL", "https://reservas.ejemplo.test");
    buscarUsuario.mockReset().mockImplementation(buscarDuenoActivo);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  // Fechas de 2031 (futuras): 2031-01-03 es viernes, 04 sábado, 05 domingo y 06 lunes.
  const VIERNES = "2031-01-03";
  const SABADO = "2031-01-04";
  const DOMINGO = "2031-01-05";
  const LUNES = "2031-01-06";

  const fila = (dayOfWeek: number, apertura: string, cierre: string, duracion: number) => {
    const [ha = 0, ma = 0] = apertura.split(":").map(Number);
    const [hc = 0, mc = 0] = cierre.split(":").map(Number);
    return {
      dayOfWeek,
      openTime: horaDeMinutos(ha * 60 + ma),
      closeTime: horaDeMinutos(hc * 60 + mc),
      slotDurationMinutes: duracion,
    };
  };
  const turno = (dia: string, desde: string, hasta: string) => {
    const hasta24 = hasta === "24:00";
    const finDia = hasta24 ? new Date(`${dia}T00:00:00.000Z`) : new Date(`${dia}T${hasta}:00.000Z`);
    if (hasta24) finDia.setUTCDate(finDia.getUTCDate() + 1);
    return [new Date(`${dia}T${desde}:00.000Z`), finDia] as const;
  };
  const reservar = (schedules: unknown, dia: string, desde: string, hasta: string) => {
    buscarCancha.mockReset().mockResolvedValue({ ...canchaActiva, schedules });
    const [inicio, fin] = turno(dia, desde, hasta);
    return validarTurnoReservable(ID_CANCHA, inicio, fin, ID_NEGOCIO_DE_PRUEBA, "PUBLICA");
  };

  const lunes = [fila(1, "08:30", "22:30", 90)];
  const noche = [fila(5, "18:00", "01:00", 60), fila(6, "00:00", "00:00", 60)];

  it.each([
    ["día cerrado (fila con apertura igual al cierre)", [fila(0, "00:00", "00:00", 60)], DOMINGO, "10:00", "11:00"],
    ["inicio desalineado", lunes, LUNES, "09:00", "10:30"],
    ["duración distinta", [fila(1, "18:00", "23:00", 60)], LUNES, "18:00", "19:30"],
    ["fin pasado el cierre", [fila(1, "10:00", "12:00", 90)], LUNES, "11:30", "13:00"],
    ["madrugada fuera de la fila", noche, SABADO, "01:00", "02:00"],
    ["sin filas, desalineado", undefined, LUNES, "18:30", "19:30"],
    ["sin filas, antes de abrir", [], LUNES, "03:10", "04:10"],
    ["sin filas, pasado el cierre", [], LUNES, "23:00", "24:00"],
  ])("rechaza con 400 y el mensaje exacto: %s", async (_caso, filas, dia, desde, hasta) => {
    await expect(reservar(filas, dia, desde, hasta)).rejects.toMatchObject({
      message: MENSAJE,
      statusCode: 400,
    });
  });

  it.each([
    ["turno válido de 90", [fila(1, "08:30", "22:30", 90)], LUNES, "10:00", "11:30"],
    ["madrugada del viernes en el sábado cerrado", noche, SABADO, "00:00", "01:00"],
    ["sin filas (indefinido)", undefined, LUNES, "18:00", "19:00"],
    ["sin filas (vacío) hasta las 23:00", [], LUNES, "22:00", "23:00"],
    ["cierre 00:00", [fila(1, "08:00", "00:00", 60)], LUNES, "23:00", "24:00"],
  ])("acepta: %s", async (_caso, filas, dia, desde, hasta) => {
    await expect(reservar(filas, dia, desde, hasta)).resolves.toMatchObject({ idNegocio: expect.any(String) });
  });

  it("una cancha inexistente o ajena sigue con 'La cancha no existe.' aunque el turno esté fuera de horario", async () => {
    buscarCancha.mockReset().mockResolvedValue(null);
    const [inicio, fin] = turno(DOMINGO, "03:10", "04:10");

    await expect(
      validarTurnoReservable(ID_CANCHA, inicio, fin, ID_NEGOCIO_DE_PRUEBA, "PUBLICA"),
    ).rejects.toThrow("La cancha no existe.");
  });

  it("una cancha inactiva sigue con 'La cancha no está disponible.' aunque el turno esté fuera de horario", async () => {
    buscarCancha.mockReset().mockResolvedValue({ ...canchaActiva, isActive: false, schedules: [] });
    const [inicio, fin] = turno(DOMINGO, "03:10", "04:10");

    await expect(
      validarTurnoReservable(ID_CANCHA, inicio, fin, ID_NEGOCIO_DE_PRUEBA, "PUBLICA"),
    ).rejects.toThrow("La cancha no está disponible.");
  });

  it("un turno fuera de horario y pasado recibe el mensaje de horario (va antes que la regla temporal)", async () => {
    await expect(reservar([], "2020-01-06", "03:10", "04:10")).rejects.toThrow(MENSAJE);
  });

  it("un turno dentro del horario y pasado sigue con 'No se puede reservar un turno pasado.'", async () => {
    await expect(reservar([], "2020-01-06", "10:00", "11:00")).rejects.toThrow(
      "No se puede reservar un turno pasado.",
    );
  });

  it("el dueño (POST /bookings/admin/create) también es rechazado fuera del horario", async () => {
    buscarCancha
      .mockReset()
      .mockResolvedValue({ ...canchaActiva, schedules: [...lunes, fila(0, "00:00", "00:00", 60)] });

    const respuesta = await request(app)
      .post(`${RUTA_RESERVAS}/admin/create`)
      .set(conToken("DUENO"))
      .send({
        courtId: ID_CANCHA,
        startTime: `${DOMINGO}T10:00:00.000Z`,
        endTime: `${DOMINGO}T11:00:00.000Z`,
      });

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.detail).toBe(MENSAJE);
    expect(crearReserva).not.toHaveBeenCalled();
  });
});
