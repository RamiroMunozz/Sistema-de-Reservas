import { randomUUID } from "node:crypto";
import type { PermisoEmpleado } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearDuenoDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";
import { conectarNegocioFalso } from "./ayudantes/conexionMercadoPagoFalsa.js";
import { generarToken, hashearToken } from "../src/modules/public/tokenAcceso.js";

// Negocio suspendido con datos reales (ADM-052, NEG-043, NEG-044). Solo corre contra la base
// descartable. Todos los negocios son propios de la prueba. Mercado Pago es un doble.
const { obtenerPago, reembolsarPago, armarUrlAutorizacion } = vi.hoisted(() => ({
  obtenerPago: vi.fn(),
  reembolsarPago: vi.fn(),
  armarUrlAutorizacion: vi.fn(),
}));

vi.mock("../src/core/integraciones/mercadoPago.js", async (importOriginal) => ({
  crearPreferencia: vi.fn(),
  verificarAplicacionConfigurada: vi.fn(),
  expirarPreferencia: vi.fn(),
  armarUrlAutorizacion,
  obtenerPago,
  reembolsarPago,
  estadoHttpDeMercadoPago: (
    await importOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()
  ).estadoHttpDeMercadoPago,
}));

// Los cobros usan el cliente del doble; conectar y desconectar siguen siendo los reales, para poder
// observar la fila de la conexión en la base.
vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async (importOriginal) => {
  const real =
    await importOriginal<typeof import("../src/modules/mercadopago/conexionMercadoPago.service.js")>();
  const { ConexionMercadoPagoServiceFalso } = await import("./ayudantes/conexionMercadoPagoFalsa.js");
  const doble = new ConexionMercadoPagoServiceFalso();

  class ConexionConClienteFalso extends real.ConexionMercadoPagoService {
    obtenerCliente(idNegocio: string) {
      return doble.obtenerCliente(idNegocio);
    }
    ejecutar<T>(...argumentos: Parameters<typeof doble.ejecutar<T>>): Promise<T> {
      return doble.ejecutar<T>(...argumentos);
    }
  }

  return { ...real, ConexionMercadoPagoService: ConexionConClienteFalso };
});

const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA_ADMIN = "/api/v1/admin";
const RUTA_RESERVAS = "/api/v1/bookings/admin";
const RUTA_BLOQUEOS = `${RUTA_RESERVAS}/bloqueos`;
const RUTA_MERCADOPAGO = "/api/v1/negocio/mercadopago";
const MENSAJE_SUSPENDIDO =
  "El negocio está suspendido. Solo puedes atender las reservas existentes.";
// Fecha lejana: ningún caso depende de la hora en que corren las pruebas.
const DIA = "2033-03-07";

const TODOS_LOS_PERMISOS: PermisoEmpleado[] = [
  "COBRAR",
  "BLOQUEAR_TURNOS",
  "VER_RESERVAS",
  "ADMINISTRAR_CANCHAS",
  "VER_ESTADISTICAS",
  "REEMBOLSAR",
];

type Autorizacion = { Authorization: string };

interface Lado {
  negocio: NegocioDePrueba;
  idComplejo: string;
  idDueno: string;
  idEmpleado: string;
  dueno: Autorizacion;
  empleado: Autorizacion;
}

const hora = (dia: string, h: number) => new Date(`${dia}T${String(h).padStart(2, "0")}:00:00.000Z`);

const semana = () =>
  Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    openTime: "09:00",
    closeTime: "22:00",
    slotDurationMinutes: 60,
  }));

describe.skipIf(!URL_BASE_DE_PRUEBA)("Límites del negocio suspendido", () => {
  const idsNegocios: string[] = [];

  const conToken = (rol: "DUENO" | "EMPLEADO", userId: string, negocioId: string): Autorizacion => ({
    Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba(rol, userId, negocioId))}`,
  });

  const crearEmpleado = async (negocioId: string): Promise<string> => {
    const empleado = await prisma.user.create({
      data: {
        email: `empleado-${randomUUID()}@prueba.test`,
        passwordHash: "sin_uso",
        firstName: "Empleado",
        lastName: "Prueba",
        phone: "1155550000",
        role: "EMPLEADO",
        negocioId,
        permisos: TODOS_LOS_PERMISOS,
      },
    });
    return empleado.id;
  };

  const crearLado = async (): Promise<Lado> => {
    const negocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    idsNegocios.push(negocio.id);
    const { id: idComplejo } = await prisma.complex.create({
      data: { name: "Complejo", address: "Calle 1", negocioId: negocio.id, depositPercent: 40 },
    });
    const idDueno = await crearDuenoDePrueba(negocio.id);
    const idEmpleado = await crearEmpleado(negocio.id);
    return {
      negocio,
      idComplejo,
      idDueno,
      idEmpleado,
      dueno: conToken("DUENO", idDueno, negocio.id),
      empleado: conToken("EMPLEADO", idEmpleado, negocio.id),
    };
  };

  // Todavía no existe la ruta para suspender (es T5c): se cambia la columna directamente.
  const suspender = (lado: Lado, activo = false) =>
    prisma.negocio.update({ where: { id: lado.negocio.id }, data: { activo } });

  const negocioDe = (token: Autorizacion) => request(app).get(`${RUTA_ADMIN}/negocio`).set(token);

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
    titular: { userId: string } | { accessTokenHash: string },
  ): Promise<string> => {
    const reserva = await prisma.booking.create({
      data: {
        ...("userId" in titular
          ? titular
          : { ...titular, guestFirstName: "Ana", guestLastName: "Invitada", guestPhone: "1155550001" }),
        courtId: await crearCancha(lado),
        negocioId: lado.negocio.id,
        startTime: hora(DIA, 10),
        endTime: hora(DIA, 11),
        totalPrice: 1000,
        status: "CONFIRMED",
        politicaCobro: "EN_EL_LUGAR",
      },
    });
    return reserva.id;
  };

  const crearBloqueo = async (lado: Lado, serieId: string | null = null): Promise<string[]> => {
    const courtId = await crearCancha(lado);
    const ids: string[] = [];
    for (const dia of serieId ? [DIA, "2033-03-14"] : [DIA]) {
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
    return ids;
  };

  const conectarEnLaBase = async (lado: Lado) => {
    conectarNegocioFalso(lado.negocio.id);
    await prisma.conexionMercadoPago.create({
      data: {
        negocioId: lado.negocio.id,
        estado: "CONECTADA",
        mpUserId: randomUUID().slice(0, 20),
        accessTokenCifrado: "cifrado_de_prueba",
        refreshTokenCifrado: "cifrado_de_prueba",
        conectadoEn: new Date(),
        venceEn: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000),
      },
    });
  };

  // Todo lo que pertenece a un negocio, leído de la base: cualquier escritura cambia la foto.
  const fotoDe = (lado: Lado) =>
    prisma.negocio.findUniqueOrThrow({
      where: { id: lado.negocio.id },
      include: {
        complejos: {
          include: {
            courts: {
              orderBy: { id: "asc" },
              include: { schedules: { orderBy: { dayOfWeek: "asc" } } },
            },
          },
        },
        reservas: { orderBy: { id: "asc" }, include: { payments: true } },
        usuarios: { orderBy: { id: "asc" } },
        conexionMercadoPago: true,
        estadosOAuthMercadoPago: true,
        direccionesAnteriores: true,
      },
    });

  const reservaEnBase = (id: string) => prisma.booking.findUniqueOrThrow({ where: { id } });
  const usuarioEnBase = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });

  // Pedidos válidos de las rutas cerradas al negocio suspendido (NEG-044). El orden importa: conectar
  // va antes de desconectar.
  const accionesDelPersonal = (lado: Lado, idCancha: string, token: Autorizacion) => {
    const bloqueo = { fecha: DIA, turnos: [{ idCancha, horaInicio: "15:00" }] };
    return [
      () =>
        request(app)
          .post(`${RUTA_ADMIN}/courts`)
          .set(token)
          .send({ complexId: lado.idComplejo, name: "Nueva", sport: "pádel", surface: "CEMENTO", pricePerSlot: 1000 }),
      () => request(app).patch(`${RUTA_ADMIN}/courts/${idCancha}`).set(token).send({ pricePerSlot: 1500 }),
      () => request(app).put(`${RUTA_ADMIN}/courts/${idCancha}/horarios`).set(token).send({ schedules: semana() }),
      () => request(app).post(`${RUTA_BLOQUEOS}/vista-previa`).set(token).send(bloqueo),
      () => request(app).post(RUTA_BLOQUEOS).set(token).send(bloqueo),
      () =>
        request(app)
          .post(`${RUTA_RESERVAS}/create`)
          .set(token)
          .send({ courtId: idCancha, startTime: hora(DIA, 17), endTime: hora(DIA, 18) }),
    ];
  };

  const accionesDelDueno = (lado: Lado, token: Autorizacion) => [
    () => request(app).patch(`${RUTA_ADMIN}/politica-cobro`).set(token).send({ politicaCobro: "TOTAL_ONLINE" }),
    () => request(app).patch(`${RUTA_ADMIN}/tema`).set(token).send({ tema: "lino" }),
    () => request(app).patch(`${RUTA_ADMIN}/negocio`).set(token).send({ nombre: "Nombre nuevo" }),
    () =>
      request(app)
        .patch(`${RUTA_ADMIN}/complexes/${lado.idComplejo}/deposit-percent`)
        .set(token)
        .send({ depositPercent: 90 }),
    () =>
      request(app)
        .post(`${RUTA_ADMIN}/empleados`)
        .set(token)
        .send({
          email: `alta-${randomUUID()}@prueba.test`,
          password: "ClaveSegura123",
          firstName: "Alta",
          lastName: "Nueva",
          phone: "1155550002",
          permisos: [],
        }),
    () => request(app).post(`${RUTA_MERCADOPAGO}/conectar`).set(token),
    () => request(app).delete(RUTA_MERCADOPAGO).set(token),
  ];

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    obtenerPago.mockResolvedValue({ status: "approved" });
    reembolsarPago.mockResolvedValue({ id: 1 });
    armarUrlAutorizacion.mockReturnValue("https://mp.prueba.test/autorizacion");
    vi.spyOn(console, "info").mockImplementation(() => undefined);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    for (const id of idsNegocios) await borrarNegocioDePrueba(id);
  });

  describe("el panel sabe que está suspendido (ADM-052)", () => {
    it.each([
      ["activo", false],
      ["suspendido", true],
    ])("con el negocio %s, dueño y empleado reciben suspendido %s", async (_estado, suspendido) => {
      const lado = await crearLado();
      await suspender(lado, !suspendido);

      for (const token of [lado.dueno, lado.empleado]) {
        const respuesta = await negocioDe(token);

        expect(respuesta.status).toBe(200);
        // Cuerpo exacto: sin `activo` ni el identificador del negocio.
        expect(respuesta.body).toEqual({
          nombre: `Negocio ${lado.negocio.slug}`,
          slug: lado.negocio.slug,
          direccionesAnteriores: [],
          tema: "oscuro",
          suspendido,
        });
      }
    });

    it("la página pública de un negocio suspendido sigue en 404 (NEG-005)", async () => {
      const lado = await crearLado();
      const ruta = `/api/v1/negocios/${lado.negocio.slug}`;
      expect((await request(app).get(ruta)).status).toBe(200);

      await suspender(lado);

      expect((await request(app).get(ruta)).status).toBe(404);
    });
  });

  it("cada acción bloqueada responde 403 sin escribir ni llamar a Mercado Pago (NEG-044)", async () => {
    const lado = await crearLado();
    await conectarEnLaBase(lado);
    const idCancha = await crearCancha(lado);
    const acciones = [
      ...accionesDelPersonal(lado, idCancha, lado.dueno),
      ...accionesDelDueno(lado, lado.dueno),
      ...accionesDelPersonal(lado, idCancha, lado.empleado),
    ];
    await suspender(lado);
    const antes = await fotoDe(lado);

    for (const accion of acciones) {
      const respuesta = await accion();
      expect([respuesta.status, respuesta.body.detail]).toEqual([403, MENSAJE_SUSPENDIDO]);
    }

    expect(await fotoDe(lado)).toEqual(antes);
    expect(antes.conexionMercadoPago?.estado).toBe("CONECTADA");
    expect(armarUrlAutorizacion).not.toHaveBeenCalled();

    // Control: tras reactivar, los mismos pedidos funcionan, así que el rechazo se debía a la suspensión.
    await suspender(lado, true);
    const estados: number[] = [];
    for (const accion of [
      ...accionesDelPersonal(lado, idCancha, lado.dueno),
      ...accionesDelDueno(lado, lado.dueno),
    ]) {
      estados.push((await accion()).status);
    }
    expect(estados).toEqual([201, 200, 200, 200, 201, 201, 200, 200, 200, 200, 201, 200, 200]);
    expect((await fotoDe(lado)).conexionMercadoPago?.estado).toBe("DESCONECTADA");
  });

  it("atiende lo ya reservado: cobros, estados, reembolso y bloqueos (NEG-044)", async () => {
    const lado = await crearLado();
    conectarNegocioFalso(lado.negocio.id);
    const idReserva = await crearReserva(lado, { userId: lado.idDueno });
    const { id: idPago } = await prisma.bookingPayment.create({
      data: {
        bookingId: await crearReserva(lado, { userId: lado.idDueno }),
        mpPaymentId: randomUUID().slice(0, 20),
        amount: 300,
        isValid: false,
        refundReason: "DUPLICATE_PAYMENT",
      },
    });
    const [idBloqueo] = await crearBloqueo(lado);
    const serie = await crearBloqueo(lado, randomUUID());
    await suspender(lado);

    const agenda = await request(app).get(`${RUTA_RESERVAS}/daily?date=${DIA}`).set(lado.dueno);
    expect(agenda.status).toBe(200);
    expect(agenda.body).toContainEqual(expect.objectContaining({ id: idReserva }));

    const rutaCobro = `${RUTA_RESERVAS}/${idReserva}/cobro`;
    // El empleado registra el cobro y el dueño lo cambia y lo borra.
    await request(app).put(rutaCobro).set(lado.empleado).send({ medio: "EFECTIVO" }).expect(200);
    expect(await reservaEnBase(idReserva)).toMatchObject({
      medioCobroLugar: "EFECTIVO",
      cobradoEnLugarEn: expect.any(Date),
    });
    await request(app).put(rutaCobro).set(lado.dueno).send({ medio: "MERCADOPAGO" }).expect(200);
    expect(await reservaEnBase(idReserva)).toMatchObject({ medioCobroLugar: "MERCADOPAGO" });
    await request(app).delete(rutaCobro).set(lado.dueno).expect(200);
    expect(await reservaEnBase(idReserva)).toMatchObject({ medioCobroLugar: null, cobradoEnLugarEn: null });

    for (const status of ["COMPLETED", "CONFIRMED", "CANCELLED"]) {
      await request(app)
        .patch(`${RUTA_RESERVAS}/${idReserva}/status`)
        .set(lado.dueno)
        .send({ status })
        .expect(200);
      expect((await reservaEnBase(idReserva)).status).toBe(status);
    }

    reembolsarPago.mockClear();
    await request(app).post(`/api/v1/payments/admin/payments/${idPago}/refund`).set(lado.dueno).expect(200);
    expect(reembolsarPago).toHaveBeenCalledTimes(1);
    expect(reembolsarPago.mock.calls[0]).toContainEqual(
      expect.objectContaining({ accessToken: `token-del-negocio-${lado.negocio.id}` }),
    );
    expect((await prisma.bookingPayment.findUniqueOrThrow({ where: { id: idPago } })).refundedAt).toBeInstanceOf(Date);

    await request(app).delete(`${RUTA_BLOQUEOS}/${idBloqueo}`).set(lado.dueno).expect(200, { liberados: 1 });
    expect(await prisma.booking.count({ where: { id: idBloqueo } })).toBe(0);
    await request(app).delete(`${RUTA_BLOQUEOS}/${serie[0]}/serie`).set(lado.empleado).expect(200, { liberados: 2 });
    expect(await prisma.booking.count({ where: { id: { in: serie } } })).toBe(0);
  });

  it("el dueño edita, desactiva, reactiva y elimina empleados (NEG-044)", async () => {
    const lado = await crearLado();
    const ruta = `${RUTA_ADMIN}/empleados/${lado.idEmpleado}`;
    const { email } = await usuarioEnBase(lado.idEmpleado);
    await suspender(lado);

    await request(app)
      .put(ruta)
      .set(lado.dueno)
      .send({ email, firstName: "Editado", lastName: "Prueba", phone: "1155550003", permisos: ["COBRAR"] })
      .expect(200);
    expect(await usuarioEnBase(lado.idEmpleado)).toMatchObject({ firstName: "Editado", permisos: ["COBRAR"] });

    for (const activo of [false, true]) {
      await request(app).patch(ruta).set(lado.dueno).send({ activo }).expect(200);
      expect((await usuarioEnBase(lado.idEmpleado)).activo).toBe(activo);
    }

    await request(app).delete(ruta).set(lado.dueno).expect(204);
    const eliminado = await usuarioEnBase(lado.idEmpleado);
    expect(eliminado.activo).toBe(false);
    expect(eliminado.email).not.toBe(email);
  });

  it("un token emitido antes de la suspensión responde 403 sin cerrar la sesión (NEG-044)", async () => {
    const lado = await crearLado();
    const idCancha = await crearCancha(lado);
    const refreshToken = generarToken();
    const { id: idSesion } = await prisma.sesionUsuario.create({
      data: {
        usuarioId: lado.idDueno,
        venceEn: new Date(Date.now() + 60 * 60 * 1000),
        tokens: { create: { hashToken: hashearToken(refreshToken) } },
      },
    });
    await suspender(lado);

    const carga = await request(app)
      .post(`${RUTA_RESERVAS}/create`)
      .set(lado.dueno)
      .send({ courtId: idCancha, startTime: hora(DIA, 10), endTime: hora(DIA, 11) });

    expect([carga.status, carga.body.detail]).toEqual([403, MENSAJE_SUSPENDIDO]);
    expect(await prisma.booking.count({ where: { courtId: idCancha } })).toBe(0);
    expect((await prisma.sesionUsuario.findUniqueOrThrow({ where: { id: idSesion } })).revocadaEn).toBeNull();
    await request(app).get("/api/v1/perfil").set(lado.dueno).expect(200);
    await request(app).post("/api/v1/auth/refresh").send({ refreshToken }).expect(200);
  });

  it("la suspensión de un negocio no afecta a otro (NEG-044)", async () => {
    const [a, b] = [await crearLado(), await crearLado()];
    await suspender(a);

    const alta = await accionesDelPersonal(b, await crearCancha(b), b.dueno)[0]();

    expect(alta.status).toBe(201);
    expect(await prisma.court.count({ where: { complexId: b.idComplejo, name: "Nueva" } })).toBe(1);
    expect((await negocioDe(b.dueno)).body.suspendido).toBe(false);
  });

  describe("clientes de un negocio suspendido (NEG-043)", () => {
    let idJugador: string | undefined;

    afterAll(async () => {
      if (!idJugador) return;
      await prisma.booking.deleteMany({ where: { userId: idJugador } });
      await prisma.user.delete({ where: { id: idJugador } });
    });

    it("el jugador consulta y cancela su reserva", async () => {
      const lado = await crearLado();
      idJugador = (
        await prisma.user.create({
          data: {
            email: `jugador-${randomUUID()}@prueba.test`,
            passwordHash: "sin_uso",
            firstName: "Jugador",
            lastName: "Prueba",
            role: "JUGADOR",
          },
        })
      ).id;
      const idReserva = await crearReserva(lado, { userId: idJugador });
      const token = {
        Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("JUGADOR", idJugador))}`,
      };
      await suspender(lado);

      const lista = await request(app).get("/api/v1/bookings/my-bookings").set(token);
      expect(lista.status).toBe(200);
      expect(lista.body).toContainEqual(expect.objectContaining({ id: idReserva, status: "CONFIRMED" }));

      await request(app).patch(`/api/v1/bookings/${idReserva}/cancel`).set(token).expect(200);
      expect((await reservaEnBase(idReserva)).status).toBe("CANCELLED");
    });

    it("el invitado consulta y cancela su reserva con el enlace", async () => {
      const lado = await crearLado();
      const token = generarToken();
      const idReserva = await crearReserva(lado, { accessTokenHash: hashearToken(token) });
      const ruta = `/api/v1/public/bookings/${token}`;
      await suspender(lado);

      const vista = await request(app).get(ruta);
      expect(vista.status).toBe(200);
      expect(vista.body.status).toBe("CONFIRMED");

      await request(app).patch(`${ruta}/cancel`).expect(200);
      expect((await reservaEnBase(idReserva)).status).toBe("CANCELLED");
    });
  });
});
