import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import {
  MENSAJE_CUENTA_DESACTIVADA,
  MENSAJE_SESION_INVALIDA,
} from "../src/modules/auth/mensajes.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "../src/modules/auth/sesion.service.js";
import { EmpleadosService } from "../src/modules/empleados/empleados.service.js";
import { CambioContrasenaService } from "../src/modules/perfil/cambioContrasena.service.js";
import { hashearToken } from "../src/modules/public/tokenAcceso.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { enOrden } from "./ayudantes/retencionDeFilas.js";

// Carreras de la desactivación de un empleado (AUT-039, NEG-037). Una transacción retiene una fila y
// el orden de la cola decide quién gana. Solo corre contra la base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const CONTRASENA = "ClaveSegura123";
const NUEVA = "OtraClave456";
// Pocas rondas: el costo real del hash no es parte de lo que se prueba.
const RONDAS_DE_PRUEBA = 4;

const SESION_INVALIDA = { statusCode: 401, message: MENSAJE_SESION_INVALIDA };
const RECHAZADA_POR_SESION = { status: "rejected", reason: SESION_INVALIDA };
const CUMPLIDA = { status: "fulfilled" };

describe.skipIf(!URL_BASE_DE_PRUEBA)("Carreras de la desactivación (base descartable)", () => {
  let negocio: NegocioDePrueba;
  const idDueno = randomUUID();
  const empleados = new EmpleadosService();
  const sesiones = new SesionService();
  const ingresos = new AuthService();
  const cambios = new CambioContrasenaService();

  const crearEmpleado = async (activo = true) => {
    const id = randomUUID();
    return prisma.user.create({
      data: {
        id,
        email: `carrera-${id}@prueba.test`,
        passwordHash: await bcrypt.hash(CONTRASENA, RONDAS_DE_PRUEBA),
        firstName: "Carrera",
        lastName: "Prueba",
        role: "EMPLEADO",
        negocioId: negocio.id,
        activo,
      },
    });
  };

  const abrirSesion = (idUsuario: string) =>
    prisma.$transaction((tx) => sesiones.crearSesion(tx, idUsuario), OPCIONES_DE_TRANSACCION);

  const sesionDe = async (token: string) =>
    (await prisma.tokenRefresco.findUniqueOrThrow({ where: { hashToken: hashearToken(token) } }))
      .sesionId;

  const contarActivas = (usuarioId: string) =>
    prisma.sesionUsuario.count({ where: { usuarioId, revocadaEn: null } });

  const contarSesiones = (usuarioId: string) =>
    prisma.sesionUsuario.count({ where: { usuarioId } });

  const cuentaDe = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });

  const cambiarEstado = (id: string, activo: boolean) => () =>
    empleados.cambiarEstado(negocio.id, idDueno, id, activo);

  // Con SQL propio: la retención no depende del bloqueo que usa la aplicación.
  const filaDelUsuario = (idUsuario: string) => (tx: Prisma.TransactionClient) =>
    tx.$queryRaw`SELECT id FROM users WHERE id = ${idUsuario}::uuid FOR NO KEY UPDATE`;

  const filaDeLaSesion = (idSesion: string) => (tx: Prisma.TransactionClient) =>
    tx.$queryRaw`SELECT id FROM sesiones_usuario WHERE id = ${idSesion}::uuid FOR UPDATE`;

  // Guarda el token entregado: `enOrden` devuelve los resultados sin tipo.
  const conToken = (emitir: () => Promise<{ refreshToken: string }>) => {
    let entregado = "";
    return {
      operar: async () => {
        entregado = (await emitir()).refreshToken;
      },
      entregado: () => entregado,
    };
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
    negocio = await crearNegocioDePrueba();
  });

  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await borrarNegocioDePrueba(negocio.id);
    vi.unstubAllEnvs();
  });

  describe("ingreso", () => {
    it("si termina antes que la desactivación, su sesión queda cerrada", async () => {
      const empleado = await crearEmpleado();
      const ingreso = conToken(() => ingresos.login({ email: empleado.email, password: CONTRASENA }));

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        ingreso.operar,
        cambiarEstado(empleado.id, false),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      expect(await contarSesiones(empleado.id)).toBe(1);
      expect(await contarActivas(empleado.id)).toBe(0);
      await expect(sesiones.renovar(ingreso.entregado())).rejects.toMatchObject(SESION_INVALIDA);
    });

    it("si va detrás de la desactivación, se rechaza sin crear sesión", async () => {
      const empleado = await crearEmpleado();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        cambiarEstado(empleado.id, false),
        () => ingresos.login({ email: empleado.email, password: CONTRASENA }),
      ]);

      expect(resultados).toMatchObject([
        CUMPLIDA,
        { status: "rejected", reason: { statusCode: 401, message: MENSAJE_CUENTA_DESACTIVADA } },
      ]);
      expect(await contarSesiones(empleado.id)).toBe(0);
    });
  });

  describe("renovación", () => {
    it("si termina antes que la desactivación, el token recién entregado tampoco renueva", async () => {
      const empleado = await crearEmpleado();
      const token = await abrirSesion(empleado.id);
      const renovacion = conToken(() => sesiones.renovar(token));

      const resultados = await enOrden(filaDeLaSesion(await sesionDe(token)), [
        renovacion.operar,
        cambiarEstado(empleado.id, false),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      expect(await contarActivas(empleado.id)).toBe(0);
      for (const emitido of [token, renovacion.entregado()]) {
        await expect(sesiones.renovar(emitido)).rejects.toMatchObject(SESION_INVALIDA);
      }
    });

    it("si va detrás de la desactivación, se rechaza sin entregar un token", async () => {
      const empleado = await crearEmpleado();
      const token = await abrirSesion(empleado.id);

      const resultados = await enOrden(filaDeLaSesion(await sesionDe(token)), [
        cambiarEstado(empleado.id, false),
        () => sesiones.renovar(token),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, RECHAZADA_POR_SESION]);
      expect(await prisma.tokenRefresco.count({ where: { sesion: { usuarioId: empleado.id } } })).toBe(1);
      expect(await contarActivas(empleado.id)).toBe(0);
    });
  });

  describe("cambio de contraseña", () => {
    const preparar = async () => {
      const empleado = await crearEmpleado();
      const refreshToken = await abrirSesion(empleado.id);
      await abrirSesion(empleado.id);
      const cambiar = () =>
        cambios.cambiar(empleado.id, { passwordActual: CONTRASENA, passwordNueva: NUEVA, refreshToken });
      return { empleado, cambiar };
    };

    it("si termina antes que la desactivación, después se cierran todas las sesiones", async () => {
      const { empleado, cambiar } = await preparar();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        cambiar,
        cambiarEstado(empleado.id, false),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      expect(await bcrypt.compare(NUEVA, (await cuentaDe(empleado.id)).passwordHash)).toBe(true);
      expect(await contarActivas(empleado.id)).toBe(0);
    });

    it("si va detrás de la desactivación, se rechaza sin cambiarla", async () => {
      const { empleado, cambiar } = await preparar();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        cambiarEstado(empleado.id, false),
        cambiar,
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, RECHAZADA_POR_SESION]);
      expect((await cuentaDe(empleado.id)).passwordHash).toBe(empleado.passwordHash);
      expect(await contarActivas(empleado.id)).toBe(0);
    });
  });

  describe("reactivación: en serie, vale la última confirmada", () => {
    it.each([
      ["desactivar y después reactivar", true, [false, true]],
      ["reactivar y después desactivar", false, [true, false]],
    ])("%s", async (_caso, activoInicial, pedidos) => {
      const empleado = await crearEmpleado(activoInicial);
      await abrirSesion(empleado.id);

      const resultados = await enOrden(
        filaDelUsuario(empleado.id),
        pedidos.map((activo) => cambiarEstado(empleado.id, activo)),
      );

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      expect((await cuentaDe(empleado.id)).activo).toBe(pedidos[1]);
      expect(await contarActivas(empleado.id)).toBe(0);
    });
  });
});
