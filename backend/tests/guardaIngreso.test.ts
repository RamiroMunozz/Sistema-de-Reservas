import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { bloquearUsuario } from "../src/modules/auth/bloqueoUsuario.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "../src/modules/auth/sesion.service.js";
import { generarToken, hashearToken } from "../src/modules/public/tokenAcceso.js";
import { enOrden } from "./ayudantes/retencionDeFilas.js";

// Guarda del ingreso y revocación de las demás sesiones (AUT-034, AUT-035). Solo corre contra la
// base descartable: crea sus usuarios y los borra al terminar, con sus sesiones en cascada.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const RUTA_INGRESO = "/api/v1/auth/login";
const CONTRASENA = "ClaveSegura123";
// Pocas rondas: el costo real del hash no es parte de lo que se prueba.
const RONDAS_DE_PRUEBA = 4;
const MS_POR_MINUTO = 60_000;

describe.skipIf(!URL_BASE_DE_PRUEBA)("Guarda del ingreso y revocación (base descartable)", () => {
  const idsUsuarios: string[] = [];

  const crearUsuario = async () => {
    const id = randomUUID();
    idsUsuarios.push(id);
    return prisma.user.create({
      data: {
        id,
        email: `guarda-${id}@prueba.test`,
        passwordHash: await bcrypt.hash(CONTRASENA, RONDAS_DE_PRUEBA),
        firstName: "Guarda",
        lastName: "Prueba",
        role: "JUGADOR",
      },
    });
  };

  const ingresar = async (email: string) =>
    request(app).post(RUTA_INGRESO).send({ email, password: CONTRASENA });

  const contarSesiones = (usuarioId: string) =>
    prisma.sesionUsuario.count({ where: { usuarioId } });

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
    vi.unstubAllEnvs();
  });

  describe("bloqueo de la fila del usuario", () => {
    it("la lectura que esperó el bloqueo devuelve el hash confirmado por quien lo retenía", async () => {
      const usuario = await crearUsuario();

      const [lectura] = await enOrden(
        (tx) => tx.user.update({ where: { id: usuario.id }, data: { passwordHash: "hash-nuevo" } }),
        [() => prisma.$transaction((tx) => bloquearUsuario(tx, usuario.id), OPCIONES_DE_TRANSACCION)],
      );

      expect(lectura).toStrictEqual({
        status: "fulfilled",
        value: { passwordHash: "hash-nuevo", activo: true },
      });
    });

    it("dos esperas se atienden en el orden en que entraron a la cola", async () => {
      const usuario = await crearUsuario();
      const enTransaccion = <T>(tarea: (tx: Prisma.TransactionClient) => Promise<T>) =>
        prisma.$transaction(tarea, OPCIONES_DE_TRANSACCION);

      // La segunda espera a la primera y no a quien retiene: solo así ve lo que ella escribió.
      const resultados = await enOrden(
        (tx) => tx.user.update({ where: { id: usuario.id }, data: { passwordHash: "retenido" } }),
        [
          () =>
            enTransaccion(async (tx) => {
              const visto = await bloquearUsuario(tx, usuario.id);
              await tx.user.update({ where: { id: usuario.id }, data: { passwordHash: "primera" } });
              return visto;
            }),
          () => enTransaccion((tx) => bloquearUsuario(tx, usuario.id)),
        ],
      );

      expect(resultados).toStrictEqual([
        { status: "fulfilled", value: { passwordHash: "retenido", activo: true } },
        { status: "fulfilled", value: { passwordHash: "primera", activo: true } },
      ]);
    });

    it("devuelve null si el usuario no existe", async () => {
      const hallado = await prisma.$transaction(
        (tx) => bloquearUsuario(tx, randomUUID()),
        OPCIONES_DE_TRANSACCION,
      );

      expect(hallado).toBeNull();
    });
  });

  describe("ingreso que espera la fila del usuario (AUT-035)", () => {
    it("si la contraseña cambió mientras esperaba responde 401, sin sesión ni tokens", async () => {
      const usuario = await crearUsuario();
      const otroHash = await bcrypt.hash("OtraClave456", RONDAS_DE_PRUEBA);

      // El ingreso lee el hash anterior (el cambio no está confirmado) y queda en cola.
      const [ingreso] = await enOrden(
        (tx) => tx.user.update({ where: { id: usuario.id }, data: { passwordHash: otroHash } }),
        [() => ingresar(usuario.email)],
      );

      expect(ingreso).toMatchObject({
        status: "fulfilled",
        value: { status: 401, body: { detail: "Credenciales inválidas" } },
      });
      expect(ingreso).not.toHaveProperty("value.body.accessToken");
      expect(ingreso).not.toHaveProperty("value.body.refreshToken");
      expect(await contarSesiones(usuario.id)).toBe(0);
    });

    it("si la fila cambió sin tocar la contraseña, ingresa al soltarse", async () => {
      const usuario = await crearUsuario();

      const [ingreso] = await enOrden(
        (tx) => tx.user.update({ where: { id: usuario.id }, data: { firstName: "Otro" } }),
        [() => ingresar(usuario.email)],
      );

      expect(ingreso).toMatchObject({
        status: "fulfilled",
        value: {
          status: 200,
          body: { accessToken: expect.any(String), refreshToken: expect.any(String) },
        },
      });
      expect(await contarSesiones(usuario.id)).toBe(1);
    });

    it("si el usuario se borró entre las dos lecturas responde 401", async () => {
      const usuario = await crearUsuario();

      const [ingreso] = await enOrden(
        (tx) => tx.user.delete({ where: { id: usuario.id } }),
        [() => ingresar(usuario.email)],
      );

      expect(ingreso).toMatchObject({
        status: "fulfilled",
        value: { status: 401, body: { detail: "Credenciales inválidas" } },
      });
      expect(await contarSesiones(usuario.id)).toBe(0);
    });
  });

  describe("cierre de las demás sesiones (AUT-034, AUT-035)", () => {
    const AHORA = new Date();
    const servicio = new SesionService(() => AHORA);
    const enMinutos = (minutos: number) => new Date(AHORA.getTime() + minutos * MS_POR_MINUTO);

    interface EstadoDeSesion {
      venceEn?: Date;
      revocadaEn?: Date;
      invalidadoEn?: Date;
    }

    // Crea una sesión con un solo token y devuelve el token en claro.
    const abrirSesion = async (
      usuarioId: string,
      { venceEn = enMinutos(60), revocadaEn, invalidadoEn }: EstadoDeSesion = {},
    ) => {
      const token = generarToken();
      const { id } = await prisma.sesionUsuario.create({
        data: {
          usuarioId,
          venceEn,
          revocadaEn,
          tokens: { create: { hashToken: hashearToken(token), invalidadoEn } },
        },
      });
      return { id, token };
    };

    const cerrarDemas = (usuarioId: string, token: string) =>
      prisma.$transaction(async (tx) => {
        await bloquearUsuario(tx, usuarioId);
        return servicio.cerrarDemas(tx, usuarioId, token);
      }, OPCIONES_DE_TRANSACCION);

    const sesionesDe = (...usuarios: string[]) =>
      prisma.sesionUsuario.findMany({
        where: { usuarioId: { in: usuarios } },
        include: { tokens: { orderBy: { id: "asc" } } },
        orderBy: { id: "asc" },
      });

    const revocadaEn = async (idSesion: string) =>
      (await prisma.sesionUsuario.findUniqueOrThrow({ where: { id: idSesion } })).revocadaEn;

    const tokensDe = (usuarioId: string) =>
      prisma.tokenRefresco.findMany({
        where: { sesion: { usuarioId } },
        orderBy: { id: "asc" },
      });

    it("conserva la del token, cierra las demás activas, las cuenta y no toca a otros usuarios", async () => {
      const [{ id: usuario }, { id: otro }] = [await crearUsuario(), await crearUsuario()];
      const actual = await abrirSesion(usuario);
      const demas = [await abrirSesion(usuario), await abrirSesion(usuario)];
      const cerrada = await abrirSesion(usuario, { revocadaEn: enMinutos(-10) });
      const vencida = await abrirSesion(usuario, { venceEn: enMinutos(-1) });
      await abrirSesion(otro);
      const [ajenas, tokens] = [await sesionesDe(otro), await tokensDe(usuario)];

      expect(await cerrarDemas(usuario, actual.token)).toBe(2);

      expect(await revocadaEn(actual.id)).toBeNull();
      for (const { id } of demas) {
        expect(await revocadaEn(id)).toStrictEqual(AHORA);
      }
      // Las que ya no servían quedan como estaban.
      expect(await revocadaEn(cerrada.id)).toStrictEqual(enMinutos(-10));
      expect(await revocadaEn(vencida.id)).toBeNull();
      expect(await sesionesDe(otro)).toStrictEqual(ajenas);
      expect(tokens).toHaveLength(5);
      expect(await tokensDe(usuario)).toStrictEqual(tokens);
    });

    it("con una sola sesión no cierra ninguna y devuelve 0", async () => {
      const { id: usuario } = await crearUsuario();
      const actual = await abrirSesion(usuario);

      expect(await cerrarDemas(usuario, actual.token)).toBe(0);
      expect(await revocadaEn(actual.id)).toBeNull();
    });

    // Rota el token dos veces en el pasado: el primero queda usado y con su reemplazo ya usado.
    const rotar = async (token: string, haceMinutos: number) => {
      const atrasado = new SesionService(() => enMinutos(-haceMinutos));
      const { refreshToken } = await atrasado.renovar(token);
      await atrasado.renovar(refreshToken);
    };

    it.each([
      ["recién rotado", 0],
      ["rotado hace 5 minutos, con su reemplazo usado", 5],
    ])("acepta un token %s sin consumirlo ni revocar su sesión", async (_caso, haceMinutos) => {
      const { id: usuario } = await crearUsuario();
      const actual = await abrirSesion(usuario);
      const demas = await abrirSesion(usuario);
      await rotar(actual.token, haceMinutos);
      const tokens = await tokensDe(usuario);

      expect(await cerrarDemas(usuario, actual.token)).toBe(1);

      expect(await revocadaEn(actual.id)).toBeNull();
      expect(await revocadaEn(demas.id)).toStrictEqual(AHORA);
      expect(tokens).toHaveLength(4);
      expect(await tokensDe(usuario)).toStrictEqual(tokens);
    });

    it("acepta un token invalidado de una sesión activa sin modificarlo", async () => {
      const { id: usuario } = await crearUsuario();
      const actual = await abrirSesion(usuario, { invalidadoEn: enMinutos(-1) });
      const demas = await abrirSesion(usuario);
      const tokens = await tokensDe(usuario);

      expect(await cerrarDemas(usuario, actual.token)).toBe(1);

      expect(await revocadaEn(actual.id)).toBeNull();
      expect(await revocadaEn(demas.id)).toStrictEqual(AHORA);
      expect(await tokensDe(usuario)).toStrictEqual(tokens);
    });

    it.each(["de otro usuario", "desconocido", "de una sesión cerrada", "de una sesión vencida"])(
      "con un token %s devuelve null sin escribir nada",
      async (caso) => {
        const [{ id: usuario }, { id: otro }] = [await crearUsuario(), await crearUsuario()];
        await abrirSesion(usuario);
        await abrirSesion(usuario);
        const ajena = await abrirSesion(otro);
        const cerrada = await abrirSesion(usuario, { revocadaEn: enMinutos(-10) });
        const vencida = await abrirSesion(usuario, { venceEn: enMinutos(-1) });
        const presentados: Record<string, string> = {
          "de otro usuario": ajena.token,
          desconocido: generarToken(),
          "de una sesión cerrada": cerrada.token,
          "de una sesión vencida": vencida.token,
        };
        const antes = await sesionesDe(usuario, otro);

        expect(await cerrarDemas(usuario, presentados[caso])).toBeNull();

        expect(antes).toHaveLength(5);
        expect(await sesionesDe(usuario, otro)).toStrictEqual(antes);
      },
    );
  });
});
