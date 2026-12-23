import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import { bloquearUsuario } from "../src/modules/auth/bloqueoUsuario.js";
import { MENSAJE_SESION_INVALIDA } from "../src/modules/auth/mensajes.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "../src/modules/auth/sesion.service.js";
import { CambioContrasenaService } from "../src/modules/perfil/cambioContrasena.service.js";
import { hashearToken } from "../src/modules/public/tokenAcceso.js";
import { enOrden } from "./ayudantes/retencionDeFilas.js";

// Carreras del cambio de contraseña contra otras operaciones de la aplicación (AUT-035). Una
// transacción retiene una fila y el orden de la cola decide quién gana. Solo corre contra la base
// descartable: crea sus usuarios y los borra al terminar, con sus sesiones en cascada.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const CONTRASENA = "ClaveSegura123";
const NUEVA = "OtraClave456";
const OTRA_NUEVA = "TerceraClave789";
// Pocas rondas: el costo real del hash no es parte de lo que se prueba.
const RONDAS_DE_PRUEBA = 4;

const SESION_INVALIDA = { statusCode: 401, message: MENSAJE_SESION_INVALIDA };
const INGRESO_RECHAZADO = {
  status: "rejected",
  reason: { statusCode: 401, message: "Credenciales inválidas" },
};
const CUMPLIDA = { status: "fulfilled" };

describe.skipIf(!URL_BASE_DE_PRUEBA)("Carreras del cambio de contraseña (base descartable)", () => {
  const idsUsuarios: string[] = [];
  const cambios = new CambioContrasenaService();
  const sesiones = new SesionService();
  const ingresos = new AuthService();

  const crearUsuario = async () => {
    const id = randomUUID();
    idsUsuarios.push(id);
    return prisma.user.create({
      data: {
        id,
        email: `carrera-${id}@prueba.test`,
        passwordHash: await bcrypt.hash(CONTRASENA, RONDAS_DE_PRUEBA),
        firstName: "Carrera",
        lastName: "Prueba",
        role: "JUGADOR",
      },
    });
  };

  const abrirSesion = (idUsuario: string) =>
    prisma.$transaction((tx) => sesiones.crearSesion(tx, idUsuario), OPCIONES_DE_TRANSACCION);

  // La sesión que se conserva en el cambio y otra del mismo usuario.
  const prepararDosSesiones = async () => {
    const usuario = await crearUsuario();
    const actual = await abrirSesion(usuario.id);
    const otra = await abrirSesion(usuario.id);
    return { usuario, actual, otra };
  };

  const sesionDe = async (token: string) =>
    (await prisma.tokenRefresco.findUniqueOrThrow({ where: { hashToken: hashearToken(token) } }))
      .sesionId;

  const sesionesActivas = async (usuarioId: string) =>
    (
      await prisma.sesionUsuario.findMany({
        where: { usuarioId, revocadaEn: null },
        select: { id: true },
        orderBy: { id: "asc" },
      })
    ).map(({ id }) => id);

  const contarSesiones = (usuarioId: string) =>
    prisma.sesionUsuario.count({ where: { usuarioId } });

  const contarTokens = (usuarioId: string) =>
    prisma.tokenRefresco.count({ where: { sesion: { usuarioId } } });

  const hashDe = async (id: string) =>
    (await prisma.user.findUniqueOrThrow({ where: { id } })).passwordHash;

  const cambiar = (usuarioId: string, refreshToken: string, passwordNueva = NUEVA) => () =>
    cambios.cambiar(usuarioId, { passwordActual: CONTRASENA, passwordNueva, refreshToken });

  // Guarda el token entregado: `enOrden` devuelve los resultados sin tipo.
  const renovacion = (token: string) => {
    let entregado = "";
    return {
      renovar: async () => {
        entregado = (await sesiones.renovar(token)).refreshToken;
      },
      entregado: () => entregado,
    };
  };

  const filaDelUsuario = (idUsuario: string) => (tx: Prisma.TransactionClient) =>
    bloquearUsuario(tx, idUsuario);

  const filaDeLaSesion = (idSesion: string) => (tx: Prisma.TransactionClient) =>
    tx.$queryRaw`SELECT id FROM sesiones_usuario WHERE id = ${idSesion}::uuid FOR UPDATE`;

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
  });

  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
    vi.unstubAllEnvs();
  });

  describe("ingreso con la contraseña anterior", () => {
    it("si termina antes que el cambio, su sesión queda cerrada", async () => {
      const usuario = await crearUsuario();
      const actual = await abrirSesion(usuario.id);
      let delIngreso = "";

      const resultados = await enOrden(filaDelUsuario(usuario.id), [
        async () => {
          const ingreso = await ingresos.login({ email: usuario.email, password: CONTRASENA });
          delIngreso = ingreso.refreshToken;
        },
        cambiar(usuario.id, actual),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      expect(await bcrypt.compare(NUEVA, await hashDe(usuario.id))).toBe(true);
      expect(await contarSesiones(usuario.id)).toBe(2);
      expect(await sesionesActivas(usuario.id)).toStrictEqual([await sesionDe(actual)]);
      await expect(sesiones.renovar(delIngreso)).rejects.toMatchObject(SESION_INVALIDA);
    });

    it("si va detrás del cambio, se rechaza sin crear sesión ni tokens", async () => {
      const usuario = await crearUsuario();
      const actual = await abrirSesion(usuario.id);

      const resultados = await enOrden(filaDelUsuario(usuario.id), [
        cambiar(usuario.id, actual),
        () => ingresos.login({ email: usuario.email, password: CONTRASENA }),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, INGRESO_RECHAZADO]);
      expect(await bcrypt.compare(NUEVA, await hashDe(usuario.id))).toBe(true);
      expect(await contarSesiones(usuario.id)).toBe(1);
      expect(await contarTokens(usuario.id)).toBe(1);
      expect(await sesionesActivas(usuario.id)).toStrictEqual([await sesionDe(actual)]);
    });
  });

  describe("dos cambios con la misma contraseña actual", () => {
    it.each(["la misma sesión", "sesiones distintas"])(
      "desde %s solo entra el primero",
      async (origen) => {
        const { usuario, actual, otra } = await prepararDosSesiones();
        const delSegundo = origen === "la misma sesión" ? actual : otra;

        const resultados = await enOrden(filaDelUsuario(usuario.id), [
          cambiar(usuario.id, actual),
          cambiar(usuario.id, delSegundo, OTRA_NUEVA),
        ]);

        expect(resultados).toMatchObject([
          CUMPLIDA,
          {
            status: "rejected",
            reason: { statusCode: 400, message: "La contraseña actual es incorrecta." },
          },
        ]);
        expect(await bcrypt.compare(NUEVA, await hashDe(usuario.id))).toBe(true);
        expect(await sesionesActivas(usuario.id)).toStrictEqual([await sesionDe(actual)]);
      },
    );
  });

  describe("renovación de otra sesión", () => {
    it("si termina antes que el cambio, el token recién entregado tampoco renueva", async () => {
      const { usuario, actual, otra } = await prepararDosSesiones();
      const deLaOtra = renovacion(otra);

      const resultados = await enOrden(filaDeLaSesion(await sesionDe(otra)), [
        deLaOtra.renovar,
        cambiar(usuario.id, actual),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      expect(await contarTokens(usuario.id)).toBe(3);
      expect(await sesionesActivas(usuario.id)).toStrictEqual([await sesionDe(actual)]);
      for (const token of [otra, deLaOtra.entregado()]) {
        await expect(sesiones.renovar(token)).rejects.toMatchObject(SESION_INVALIDA);
      }
    });

    it("si va detrás del cambio, se rechaza sin entregar un token", async () => {
      const { usuario, actual, otra } = await prepararDosSesiones();

      const resultados = await enOrden(filaDeLaSesion(await sesionDe(otra)), [
        cambiar(usuario.id, actual),
        renovacion(otra).renovar,
      ]);

      expect(resultados).toMatchObject([
        CUMPLIDA,
        { status: "rejected", reason: SESION_INVALIDA },
      ]);
      expect(await contarTokens(usuario.id)).toBe(2);
      expect(await sesionesActivas(usuario.id)).toStrictEqual([await sesionDe(actual)]);
    });
  });

  describe("renovación de la sesión actual", () => {
    it.each(["antes", "después"])(
      "si va %s del cambio, las dos terminan bien y el token entregado renueva",
      async (momento) => {
        const { usuario, actual } = await prepararDosSesiones();
        const deLaActual = renovacion(actual);
        const operaciones = [deLaActual.renovar, cambiar(usuario.id, actual)];
        if (momento === "después") operaciones.reverse();

        const resultados = await enOrden(filaDeLaSesion(await sesionDe(actual)), operaciones);

        expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
        expect(await bcrypt.compare(NUEVA, await hashDe(usuario.id))).toBe(true);
        expect(await sesionesActivas(usuario.id)).toStrictEqual([await sesionDe(actual)]);
        await expect(sesiones.renovar(deLaActual.entregado())).resolves.toMatchObject({
          user: { id: usuario.id },
        });
      },
    );
  });

  describe("cierre de la sesión actual", () => {
    it("si termina antes que el cambio, este se rechaza sin tocar la contraseña ni las demás", async () => {
      const { usuario, actual, otra } = await prepararDosSesiones();

      const resultados = await enOrden(filaDeLaSesion(await sesionDe(actual)), [
        () => sesiones.cerrar(actual),
        cambiar(usuario.id, actual),
      ]);

      expect(resultados).toMatchObject([
        CUMPLIDA,
        { status: "rejected", reason: { statusCode: 400, message: MENSAJE_SESION_INVALIDA } },
      ]);
      expect(await hashDe(usuario.id)).toBe(usuario.passwordHash);
      expect(await sesionesActivas(usuario.id)).toStrictEqual([await sesionDe(otra)]);
    });
  });

  describe("ingreso, renovación y cambio a la vez", () => {
    // La renovación no toca la fila del usuario: la cola se arma sobre la sesión que renueva.
    it.each(["ingreso", "cambio"])(
      "con el %s primero en tomar al usuario no hay error de bloqueo",
      async (primero) => {
        const { usuario, actual, otra } = await prepararDosSesiones();
        const ingreso = () => ingresos.login({ email: usuario.email, password: CONTRASENA });
        const cambio = cambiar(usuario.id, actual);

        const resultados = await enOrden(filaDeLaSesion(await sesionDe(otra)), [
          renovacion(otra).renovar,
          ...(primero === "ingreso" ? [ingreso, cambio] : [cambio, ingreso]),
        ]);

        expect(resultados).toMatchObject(
          primero === "ingreso"
            ? [CUMPLIDA, CUMPLIDA, CUMPLIDA]
            : [CUMPLIDA, CUMPLIDA, INGRESO_RECHAZADO],
        );
        expect(await bcrypt.compare(NUEVA, await hashDe(usuario.id))).toBe(true);
        expect(await contarSesiones(usuario.id)).toBe(primero === "ingreso" ? 3 : 2);
        expect(await sesionesActivas(usuario.id)).toStrictEqual([await sesionDe(actual)]);
      },
    );
  });
});
