import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import { UnauthorizedError } from "../src/core/errors/AppError.js";
import { SesionService } from "../src/modules/auth/sesion.service.js";
import { hashearToken } from "../src/modules/public/tokenAcceso.js";

// Solo corre contra una base descartable con la migración 20261203120000_sesiones_usuario aplicada:
// escribe y borra los usuarios que crea.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

const RENOVACIONES_SIMULTANEAS = 5;
const REPETICIONES = 5;
const DEMORA_CON_EL_BLOQUEO_TOMADO_MS = 300;
const ATRASO_DE_LA_RESPUESTA_PERDIDA_MS = 5 * 60_000;
const RENOVACIONES_ANTES_DEL_BORDE_DEL_CUPO = 29;

const esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

describe.skipIf(!URL_BASE_DE_PRUEBA)("Renovación concurrente de la sesión (base descartable)", () => {
  const servicio = new SesionService();
  const idsUsuarios: string[] = [];

  const abrirSesion = async (): Promise<string> => {
    const id = randomUUID();
    idsUsuarios.push(id);
    await prisma.user.create({
      data: {
        id,
        email: `concurrencia-${id}@prueba.test`,
        passwordHash: "hash-que-no-se-usa",
        firstName: "Concurrencia",
        lastName: "Prueba",
        role: "JUGADOR",
      },
    });
    return prisma.$transaction((transaccion) => servicio.crearSesion(transaccion, id));
  };

  const leerToken = (token: string) =>
    prisma.tokenRefresco.findUniqueOrThrow({
      where: { hashToken: hashearToken(token) },
      include: { sesion: true },
    });

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
    await prisma.$disconnect();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("varias renovaciones simultáneas del mismo token terminan bien y la sesión sigue vigente (AUT-018, AUT-025)", async () => {
    const inicial = await abrirSesion();

    const renovadas = await Promise.all(
      Array.from({ length: RENOVACIONES_SIMULTANEAS }, () => servicio.renovar(inicial)),
    );

    const tokens = renovadas.map(({ refreshToken }) => refreshToken);
    expect(new Set(tokens).size).toBe(RENOVACIONES_SIMULTANEAS);
    const padre = await leerToken(inicial);
    expect(padre.sesion.revocadaEn).toBeNull();
    const hijos = await prisma.tokenRefresco.findMany({ where: { padreId: padre.id } });
    expect(hijos).toHaveLength(RENOVACIONES_SIMULTANEAS);
    expect(hijos.map((hijo) => hijo.invalidadoEn)).toEqual(
      Array.from({ length: RENOVACIONES_SIMULTANEAS }, () => null),
    );
    await expect(servicio.renovar(tokens[0])).resolves.toHaveProperty("refreshToken");
  });

  it("dos renovaciones simultáneas tras una respuesta perdida conservan la sesión de ambas (AUT-019, AUT-025)", async () => {
    const atrasado = new SesionService(() => new Date(Date.now() - ATRASO_DE_LA_RESPUESTA_PERDIDA_MS));

    for (let repeticion = 0; repeticion < REPETICIONES; repeticion += 1) {
      const inicial = await abrirSesion();
      const perdido = (await atrasado.renovar(inicial)).refreshToken;

      const renovadas = await Promise.all([servicio.renovar(inicial), servicio.renovar(inicial)]);

      expect((await leerToken(perdido)).invalidadoEn).not.toBeNull();
      // Cualquiera de los dos puede ser el que quedó guardado en el navegador.
      for (const { refreshToken } of renovadas) {
        await expect(servicio.renovar(refreshToken)).resolves.toHaveProperty("refreshToken");
      }
      expect((await leerToken(inicial)).sesion.revocadaEn).toBeNull();
    }
  });

  it("en el borde del cupo, dos renovaciones simultáneas dan una 200 y otra 429 (AUT-028)", async () => {
    let token = await abrirSesion();
    for (let vez = 0; vez < RENOVACIONES_ANTES_DEL_BORDE_DEL_CUPO; vez += 1) {
      token = (await servicio.renovar(token)).refreshToken;
    }

    const resultados = await Promise.allSettled([servicio.renovar(token), servicio.renovar(token)]);

    expect(resultados.map((resultado) => resultado.status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(resultados.find((resultado) => resultado.status === "rejected")).toMatchObject({
      reason: { statusCode: 429 },
    });
    const { sesionId, sesion } = await leerToken(token);
    expect(sesion.revocadaEn).toBeNull();
    expect(await prisma.tokenRefresco.count({ where: { sesionId, padreId: { not: null } } })).toBe(
      RENOVACIONES_ANTES_DEL_BORDE_DEL_CUPO + 1,
    );
  });

  it("una renovación y un cierre en paralelo dejan la sesión revocada (AUT-022)", async () => {
    for (let repeticion = 0; repeticion < REPETICIONES; repeticion += 1) {
      const inicial = await abrirSesion();

      const [renovacion] = await Promise.allSettled([
        servicio.renovar(inicial),
        servicio.cerrar(inicial),
      ]);

      expect((await leerToken(inicial)).sesion.revocadaEn).not.toBeNull();
      // Si la renovación llegó antes del cierre, el token que entregó tampoco sirve.
      if (renovacion.status === "fulfilled") {
        await expect(servicio.renovar(renovacion.value.refreshToken)).rejects.toBeInstanceOf(
          UnauthorizedError,
        );
      } else {
        expect(renovacion.reason).toBeInstanceOf(UnauthorizedError);
      }
    }
  });

  it("una renovación que espera el bloqueo de la sesión decide con el estado posterior", async () => {
    const inicial = await abrirSesion();
    const { sesionId } = await leerToken(inicial);
    let avisarBloqueoTomado: () => void = () => undefined;
    const bloqueoTomado = new Promise<void>((resolver) => {
      avisarBloqueoTomado = resolver;
    });

    // Otra transacción retiene la fila de la sesión y la revoca antes de soltarla.
    const revocacion = prisma.$transaction(async (transaccion) => {
      await transaccion.$queryRaw`SELECT id FROM sesiones_usuario WHERE id = ${sesionId}::uuid FOR UPDATE`;
      avisarBloqueoTomado();
      await esperar(DEMORA_CON_EL_BLOQUEO_TOMADO_MS);
      await transaccion.sesionUsuario.update({
        where: { id: sesionId },
        data: { revocadaEn: new Date() },
      });
    });
    await bloqueoTomado;

    const renovacion: unknown = await servicio.renovar(inicial).catch((e: unknown) => e);
    await revocacion;

    expect(renovacion).toBeInstanceOf(UnauthorizedError);
    expect((await leerToken(inicial)).usadoEn).toBeNull();
  });
});
