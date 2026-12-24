import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { generarToken, hashearToken } from "../src/modules/public/tokenAcceso.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { enOrden } from "./ayudantes/retencionDeFilas.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Cuenta de empleado desactivada: sin acceso desde el primer pedido (AUT-039). `activo` se fija
// directamente en la base. Solo corre contra la base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const CONTRASENA = "ClaveSegura123";
// Pocas rondas: el costo real del hash no es parte de lo que se prueba.
const RONDAS_DE_PRUEBA = 4;

const RUTA_INGRESO = "/api/v1/auth/login";
const RUTA_RENOVACION = "/api/v1/auth/refresh";
const RUTA_PERFIL = "/api/v1/perfil";
const RUTA_CONTRASENA = `${RUTA_PERFIL}/contrasena`;
const RUTA_AGENDA = "/api/v1/bookings/admin/daily?date=2033-03-07";

const MENSAJE_SESION_INVALIDA = "La sesión no es válida. Iniciá sesión de nuevo.";
const MENSAJE_CREDENCIALES = "Credenciales inválidas";
const MENSAJE_DESACTIVADA = "Tu cuenta está desactivada. Consulta con el dueño del negocio.";

type Rol = "JUGADOR" | "DUENO" | "EMPLEADO";

interface Cuenta {
  id: string;
  email: string;
  token: { Authorization: string };
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("Empleado desactivado sin acceso (AUT-039)", () => {
  let negocio: NegocioDePrueba;
  let idCancha: string;
  const idsDeClientes: string[] = [];

  const crearCuenta = async (role: Rol, activo = true): Promise<Cuenta> => {
    const negocioId = role === "JUGADOR" ? null : negocio.id;
    const { id, email } = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: await bcrypt.hash(CONTRASENA, RONDAS_DE_PRUEBA),
        firstName: "Cuenta",
        lastName: "Prueba",
        phone: "1155550000",
        role,
        negocioId,
        activo,
      },
    });
    if (role === "JUGADOR") {
      idsDeClientes.push(id);
    }
    const token = firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba(role, id, negocio.id));
    return { id, email, token: { Authorization: `Bearer ${token}` } };
  };

  const cambiarActivo = (id: string, activo: boolean) =>
    prisma.user.update({ where: { id }, data: { activo } });

  const abrirSesion = async (usuarioId: string): Promise<string> => {
    const refreshToken = generarToken();
    await prisma.sesionUsuario.create({
      data: {
        usuarioId,
        venceEn: new Date(Date.now() + 60 * 60 * 1000),
        tokens: { create: { hashToken: hashearToken(refreshToken) } },
      },
    });
    return refreshToken;
  };

  const sesionesDe = (usuarioId: string) =>
    prisma.sesionUsuario.findMany({
      where: { usuarioId },
      include: { tokens: { orderBy: { id: "asc" } } },
      orderBy: { id: "asc" },
    });

  const ingresar = (email: string, password = CONTRASENA) =>
    request(app).post(RUTA_INGRESO).send({ email, password });

  const cambiarContrasena = (cuenta: Cuenta, refreshToken: string) =>
    request(app)
      .put(RUTA_CONTRASENA)
      .set(cuenta.token)
      .send({ passwordActual: CONTRASENA, passwordNueva: "OtraClave456", refreshToken });

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    negocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    const complejo = await prisma.complex.create({
      data: { name: "Complejo", address: "Calle 1", negocioId: negocio.id },
    });
    const cancha = await prisma.court.create({
      data: {
        complexId: complejo.id,
        name: "Cancha 1",
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      },
    });
    idCancha = cancha.id;
  });

  afterAll(async () => {
    await borrarNegocioDePrueba(negocio.id);
    await prisma.user.deleteMany({ where: { id: { in: idsDeClientes } } });
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe("token de acceso todavía vigente (AUT-008, AUT-032)", () => {
    it("responde 401 en el panel y en la cuenta propia, sin escribir nada", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const reserva = await prisma.booking.create({
        data: {
          userId: empleado.id,
          negocioId: negocio.id,
          courtId: idCancha,
          startTime: new Date("2033-03-07T10:00:00.000Z"),
          endTime: new Date("2033-03-07T11:00:00.000Z"),
          totalPrice: 1000,
          status: "CONFIRMED",
        },
      });
      const refreshToken = await abrirSesion(empleado.id);
      expect((await request(app).get(RUTA_AGENDA).set(empleado.token)).status).toBe(200);
      await cambiarActivo(empleado.id, false);
      const estado = async () => ({
        cuenta: await prisma.user.findUniqueOrThrow({ where: { id: empleado.id } }),
        cancha: await prisma.court.findUniqueOrThrow({ where: { id: idCancha } }),
        reservas: await prisma.booking.findMany({ where: { negocioId: negocio.id } }),
        sesiones: await sesionesDe(empleado.id),
      });
      const antes = await estado();

      const respuestas = [
        await request(app).get(RUTA_AGENDA).set(empleado.token),
        await request(app).patch(`/api/v1/admin/courts/${idCancha}`).set(empleado.token).send({ name: "Otra" }),
        await request(app).get(RUTA_PERFIL).set(empleado.token),
        await request(app).patch(RUTA_PERFIL).set(empleado.token).send({ firstName: "Otro", lastName: "Nombre", phone: "5491155559999" }),
        await cambiarContrasena(empleado, refreshToken),
        await request(app).post("/api/v1/bookings").set(empleado.token).send({
          courtId: idCancha,
          startTime: "2033-03-07T12:00:00.000Z",
          endTime: "2033-03-07T13:00:00.000Z",
        }),
        await request(app).get("/api/v1/bookings/my-bookings").set(empleado.token),
        await request(app).patch(`/api/v1/bookings/${reserva.id}/cancel`).set(empleado.token),
      ];

      for (const respuesta of respuestas) {
        expect(respuesta.status).toBe(401);
        expect(respuesta.body).toEqual({ message: MENSAJE_SESION_INVALIDA });
      }
      expect(await estado()).toStrictEqual(antes);
    });

    it.each([
      ["se borró", (id: string) => prisma.user.delete({ where: { id } })],
      [
        "dejó de ser empleado",
        (id: string) => prisma.user.update({ where: { id }, data: { role: "JUGADOR", negocioId: null } }),
      ],
    ])("responde 401 si la cuenta %s", async (_caso, alterar) => {
      const empleado = await crearCuenta("EMPLEADO");
      idsDeClientes.push(empleado.id);
      await alterar(empleado.id);

      const respuesta = await request(app).get(RUTA_PERFIL).set(empleado.token);

      expect(respuesta.status).toBe(401);
      expect(respuesta.body).toEqual({ message: MENSAJE_SESION_INVALIDA });
    });

    it("responde 500, sin leer el panel, si la base falla al confirmar la cuenta", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const registro = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const lectura = vi
        .spyOn(prisma.user, "findUnique")
        .mockRejectedValueOnce(new Error("sin conexión"));
      const agenda = vi.spyOn(prisma.booking, "findMany");

      try {
        const respuesta = await request(app).get(RUTA_AGENDA).set(empleado.token);

        expect(respuesta.status).toBe(500);
        expect(agenda).not.toHaveBeenCalled();
      } finally {
        // Si la falla inyectada no se consume, no puede alcanzar al caso siguiente.
        lectura.mockRestore();
        agenda.mockRestore();
        registro.mockRestore();
      }
    });
  });

  describe("renovación (AUT-017)", () => {
    it("rechaza la de un desactivado sin emitir ni escribir tokens", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const refreshToken = await abrirSesion(empleado.id);
      await cambiarActivo(empleado.id, false);
      const antes = await sesionesDe(empleado.id);

      const respuesta = await request(app).post(RUTA_RENOVACION).send({ refreshToken });

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.detail).toBe(MENSAJE_SESION_INVALIDA);
      expect(respuesta.body).not.toHaveProperty("accessToken");
      expect(await sesionesDe(empleado.id)).toStrictEqual(antes);
    });

    it("la de un empleado activo responde el usuario sin `activo`", async () => {
      const empleado = await crearCuenta("EMPLEADO");

      const respuesta = await request(app)
        .post(RUTA_RENOVACION)
        .send({ refreshToken: await abrirSesion(empleado.id) });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.user).toStrictEqual({
        id: empleado.id,
        email: empleado.email,
        firstName: "Cuenta",
        lastName: "Prueba",
        role: "EMPLEADO",
      });
    });
  });

  describe("ingreso (AUT-004, AUT-005)", () => {
    it("con la contraseña correcta avisa que la cuenta está desactivada y no crea sesión", async () => {
      const empleado = await crearCuenta("EMPLEADO", false);

      const respuesta = await ingresar(empleado.email);

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.detail).toBe(MENSAJE_DESACTIVADA);
      expect(respuesta.body).not.toHaveProperty("accessToken");
      expect(await sesionesDe(empleado.id)).toEqual([]);
    });

    it("con la incorrecta responde lo mismo que una cuenta activa, con la misma comparación", async () => {
      const activo = await crearCuenta("EMPLEADO");
      const desactivado = await crearCuenta("EMPLEADO", false);
      const comparar = vi.spyOn(bcrypt, "compare");

      for (const cuenta of [activo, desactivado]) {
        comparar.mockClear();
        const respuesta = await ingresar(cuenta.email, "ClaveEquivocada1");

        expect(respuesta.status).toBe(401);
        expect(respuesta.body.detail).toBe(MENSAJE_CREDENCIALES);
        expect(comparar).toHaveBeenCalledTimes(1);
      }
      comparar.mockRestore();
    });

    it("decide con el estado leído bajo el bloqueo de la fila", async () => {
      const empleado = await crearCuenta("EMPLEADO");

      // El ingreso ve la cuenta activa (la desactivación no está confirmada) y queda en cola.
      const [ingreso] = await enOrden(
        (tx) => tx.user.update({ where: { id: empleado.id }, data: { activo: false } }),
        [() => ingresar(empleado.email)],
      );

      expect(ingreso).toMatchObject({
        status: "fulfilled",
        value: { status: 401, body: { detail: MENSAJE_DESACTIVADA } },
      });
      expect(await sesionesDe(empleado.id)).toEqual([]);
    });

    it("después de reactivarlo vuelve a ingresar y a operar", async () => {
      const empleado = await crearCuenta("EMPLEADO", false);
      await cambiarActivo(empleado.id, true);

      const respuesta = await ingresar(empleado.email);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.user).not.toHaveProperty("activo");
      const panel = await request(app)
        .get(RUTA_AGENDA)
        .set({ Authorization: `Bearer ${respuesta.body.accessToken}` });
      expect(panel.status).toBe(200);
    });
  });

  describe("cambio de contraseña", () => {
    it("responde 401 sin cambiarla si la cuenta se desactivó mientras esperaba", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const refreshToken = await abrirSesion(empleado.id);
      const hashDe = async () =>
        (await prisma.user.findUniqueOrThrow({ where: { id: empleado.id } })).passwordHash;
      const anterior = await hashDe();

      const [cambio] = await enOrden(
        (tx) => tx.user.update({ where: { id: empleado.id }, data: { activo: false } }),
        [() => cambiarContrasena(empleado, refreshToken)],
      );

      expect(cambio).toMatchObject({
        status: "fulfilled",
        value: { status: 401, body: { detail: MENSAJE_SESION_INVALIDA } },
      });
      expect(await hashDe()).toBe(anterior);
    });
  });

  describe("las demás cuentas no cambian", () => {
    it.each(["DUENO", "JUGADOR"] as const)("el %s sigue operando su cuenta", async (rol) => {
      await crearCuenta("EMPLEADO", false);
      const cuenta = rol === "DUENO" ? await crearCuenta("DUENO") : await crearCuenta("JUGADOR");

      expect((await request(app).get(RUTA_PERFIL).set(cuenta.token)).status).toBe(200);
      expect((await ingresar(cuenta.email)).status).toBe(200);
    });
  });
});
