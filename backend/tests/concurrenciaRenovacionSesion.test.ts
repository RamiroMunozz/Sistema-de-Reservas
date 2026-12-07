import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import type { Prisma } from "@prisma/client";
import { AppError, UnauthorizedError } from "../src/core/errors/AppError.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "../src/modules/auth/sesion.service.js";
import { hashearToken } from "../src/modules/public/tokenAcceso.js";

// Solo corre contra una base descartable con la migración 20261203120000_sesiones_usuario aplicada:
// escribe y borra los usuarios que crea.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

const RENOVACIONES_SIMULTANEAS = 5;
const REPETICIONES = 5;
const DEMORA_CON_EL_BLOQUEO_TOMADO_MS = 300;
const ATRASO_DE_LA_RESPUESTA_PERDIDA_MS = 5 * 60_000;
const RENOVACIONES_ANTES_DEL_BORDE_DEL_CUPO = 29;
const MAXIMO_DE_SESIONES = 10;
// El lock_timeout es de 5 s; se asevera solo una cota inferior holgada.
const ESPERA_MINIMA_POR_LOCK_TIMEOUT_MS = 4_000;
const PLAZO_DE_LA_PRUEBA_MS = 20_000;

const esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

describe.skipIf(!URL_BASE_DE_PRUEBA)("Renovación concurrente de la sesión (base descartable)", () => {
  const servicio = new SesionService();
  const idsUsuarios: string[] = [];

  const crearUsuario = async (): Promise<string> => {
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
    return id;
  };

  // Con las mismas opciones que el ingreso: un ingreso puede esperar los bloqueos de otro.
  const abrirSesionDe = (usuarioId: string, sesiones: SesionService = servicio): Promise<string> =>
    prisma.$transaction(
      (transaccion) => sesiones.crearSesion(transaccion, usuarioId),
      OPCIONES_DE_TRANSACCION,
    );

  const abrirSesion = async (): Promise<string> => abrirSesionDe(await crearUsuario());

  // Abre sesiones con un minuto de diferencia en el pasado y devuelve sus tokens, la más vieja primero.
  const prepararSesiones = async (usuarioId: string, cantidad: number): Promise<string[]> => {
    const tokens: string[] = [];
    for (let indice = 0; indice < cantidad; indice += 1) {
      const instante = new Date(Date.now() - (cantidad - indice) * 60_000);
      tokens.push(await abrirSesionDe(usuarioId, new SesionService(() => instante)));
    }
    return tokens;
  };

  const contarActivas = (usuarioId: string): Promise<number> =>
    prisma.sesionUsuario.count({
      where: { usuarioId, revocadaEn: null, venceEn: { gt: new Date() } },
    });

  const estaRevocada = async (token: string): Promise<boolean> =>
    (await leerToken(token)).sesion.revocadaEn !== null;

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

  it("con 10 activas, dos ingresos simultáneos dejan exactamente 10 con las dos nuevas (AUT-030)", async () => {
    for (let repeticion = 0; repeticion < REPETICIONES; repeticion += 1) {
      const usuarioId = await crearUsuario();
      const previas = await prepararSesiones(usuarioId, MAXIMO_DE_SESIONES);

      const nuevas = await Promise.all([abrirSesionDe(usuarioId), abrirSesionDe(usuarioId)]);

      expect(await contarActivas(usuarioId)).toBe(MAXIMO_DE_SESIONES);
      expect(await Promise.all(nuevas.map(estaRevocada))).toEqual([false, false]);
      // Cada ingreso cierra una. El segundo, además, borra la que cerró el primero (D6).
      const [masVieja, segunda, tercera] = previas;
      expect(
        await prisma.tokenRefresco.findUnique({ where: { hashToken: hashearToken(masVieja) } }),
      ).toBeNull();
      expect(await Promise.all([segunda, tercera].map(estaRevocada))).toEqual([true, false]);
    }
  });

  it("con 9 activas, tres ingresos simultáneos dejan exactamente 10 (AUT-030)", async () => {
    const usuarioId = await crearUsuario();
    await prepararSesiones(usuarioId, MAXIMO_DE_SESIONES - 1);

    await Promise.all(Array.from({ length: 3 }, () => abrirSesionDe(usuarioId)));

    expect(await contarActivas(usuarioId)).toBe(MAXIMO_DE_SESIONES);
  });

  it("un ingreso espera a otro sin confirmar aunque el usuario no tenga sesiones previas (AUT-030)", async () => {
    const usuarioId = await crearUsuario();
    let avisarSesionesCreadas: () => void = () => undefined;
    const sesionesCreadas = new Promise<void>((resolver) => {
      avisarSesionesCreadas = resolver;
    });

    // Sin filas de sesión confirmadas que bloquear, solo el bloqueo del usuario ordena los ingresos.
    const primero = prisma.$transaction(async (transaccion) => {
      for (let vez = 0; vez < MAXIMO_DE_SESIONES; vez += 1) {
        await servicio.crearSesion(transaccion, usuarioId);
      }
      avisarSesionesCreadas();
      await esperar(DEMORA_CON_EL_BLOQUEO_TOMADO_MS);
    }, OPCIONES_DE_TRANSACCION);
    await sesionesCreadas;

    await abrirSesionDe(usuarioId);
    await primero;

    expect(await contarActivas(usuarioId)).toBe(MAXIMO_DE_SESIONES);
  });

  it("un ingreso y la renovación de la sesión más vieja en paralelo terminan sin error de bloqueo (AUT-030)", async () => {
    for (let repeticion = 0; repeticion < REPETICIONES; repeticion += 1) {
      const usuarioId = await crearUsuario();
      const [masVieja] = await prepararSesiones(usuarioId, MAXIMO_DE_SESIONES);

      const [renovacion, ingreso] = await Promise.allSettled([
        servicio.renovar(masVieja),
        abrirSesionDe(usuarioId),
      ]);

      expect(ingreso.status).toBe("fulfilled");
      expect(await contarActivas(usuarioId)).toBe(MAXIMO_DE_SESIONES);
      // Si la renovación llegó antes, la sesión ya no es la más vieja; si no, quedó cerrada.
      expect(await estaRevocada(masVieja)).toBe(renovacion.status === "rejected");
      if (renovacion.status === "rejected") {
        expect(renovacion.reason).toBeInstanceOf(UnauthorizedError);
      }
    }
  });

  it("un ingreso espera la renovación en curso y elige con la actividad posterior (AUT-030)", async () => {
    const usuarioId = await crearUsuario();
    const [masVieja, segunda] = await prepararSesiones(usuarioId, MAXIMO_DE_SESIONES);
    const { sesionId } = await leerToken(masVieja);
    let avisarBloqueoTomado: () => void = () => undefined;
    const bloqueoTomado = new Promise<void>((resolver) => {
      avisarBloqueoTomado = resolver;
    });

    // Otra transacción retiene la fila de la sesión más vieja y extiende su vencimiento, como una
    // renovación, antes de soltarla.
    const renovacion = prisma.$transaction(async (transaccion) => {
      await transaccion.$queryRaw`SELECT id FROM sesiones_usuario WHERE id = ${sesionId}::uuid FOR UPDATE`;
      avisarBloqueoTomado();
      await esperar(DEMORA_CON_EL_BLOQUEO_TOMADO_MS);
      await transaccion.sesionUsuario.update({
        where: { id: sesionId },
        data: { venceEn: new Date(Date.now() + 30 * 24 * 60 * 60_000) },
      });
    });
    await bloqueoTomado;

    await abrirSesionDe(usuarioId);
    await renovacion;

    expect(await Promise.all([masVieja, segunda].map(estaRevocada))).toEqual([false, true]);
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

  describe("espera mayor a lock_timeout (AUT-030)", () => {
    interface Retencion {
      soltar: () => Promise<void>;
    }

    // Toma el bloqueo en otra transacción y lo conserva hasta que la prueba lo suelte.
    const retenerFila = async (
      bloquear: (transaccion: Prisma.TransactionClient) => Promise<unknown>,
    ): Promise<Retencion> => {
      let avisarTomado: () => void = () => undefined;
      let avisarFalla: (error: unknown) => void = () => undefined;
      let liberar: () => void = () => undefined;
      const tomado = new Promise<void>((resolver, rechazar) => {
        avisarTomado = resolver;
        avisarFalla = rechazar;
      });
      const liberada = new Promise<void>((resolver) => {
        liberar = resolver;
      });
      const transaccion = prisma
        .$transaction(
          async (cliente) => {
            await bloquear(cliente);
            avisarTomado();
            await liberada;
          },
          { maxWait: 5000, timeout: PLAZO_DE_LA_PRUEBA_MS },
        )
        // Solo informa una falla anterior al bloqueo; una posterior se ignora a propósito:
        // la prueba ya tiene el bloqueo y lo suelta en `soltar`.
        .catch((error: unknown) => avisarFalla(error));
      await tomado;
      return {
        soltar: async () => {
          liberar();
          await transaccion;
        },
      };
    };

    const rechazoDe = async (operacion: () => Promise<unknown>): Promise<{ error: unknown; ms: number }> => {
      const inicio = Date.now();
      try {
        await operacion();
      } catch (error: unknown) {
        return { error, ms: Date.now() - inicio };
      }
      throw new Error("La operación debía rechazarse por lock_timeout");
    };

    const bloquearSesion = (sesionId: string) => (transaccion: Prisma.TransactionClient) =>
      transaccion.$queryRaw`SELECT id FROM sesiones_usuario WHERE id = ${sesionId}::uuid FOR UPDATE`;

    it(
      "un ingreso que espera más que lock_timeout se rechaza sin efectos y funciona al soltar la fila",
      { timeout: PLAZO_DE_LA_PRUEBA_MS },
      async () => {
        const usuarioId = await crearUsuario();
        const activa = await abrirSesionDe(usuarioId);
        const revocada = await abrirSesionDe(usuarioId);
        const { sesionId: idRevocada } = await leerToken(revocada);
        await prisma.sesionUsuario.update({ where: { id: idRevocada }, data: { revocadaEn: new Date() } });
        const { sesionId: idActiva } = await leerToken(activa);
        const retencion = await retenerFila(bloquearSesion(idActiva));

        let rechazo: { error: unknown; ms: number };
        try {
          rechazo = await rechazoDe(() => abrirSesionDe(usuarioId));
        } finally {
          await retencion.soltar();
        }

        expect(rechazo.error).toBeInstanceOf(Error);
        expect(rechazo.error).not.toBeInstanceOf(AppError);
        expect((rechazo.error as Error).message).toContain("55P03");
        expect(rechazo.ms).toBeGreaterThanOrEqual(ESPERA_MINIMA_POR_LOCK_TIMEOUT_MS);
        expect(await prisma.sesionUsuario.count({ where: { id: idRevocada } })).toBe(1);
        expect(await prisma.sesionUsuario.count({ where: { usuarioId } })).toBe(2);

        await expect(abrirSesionDe(usuarioId)).resolves.toEqual(expect.any(String));
        expect(await prisma.sesionUsuario.count({ where: { id: idRevocada } })).toBe(0);
        expect(await contarActivas(usuarioId)).toBe(2);
      },
    );

    it(
      "una renovación que espera más que lock_timeout se rechaza sin efectos y funciona al soltar la fila",
      { timeout: PLAZO_DE_LA_PRUEBA_MS },
      async () => {
        const inicial = await abrirSesion();
        const { id: tokenId, sesionId, sesion } = await leerToken(inicial);
        const retencion = await retenerFila(bloquearSesion(sesionId));

        let rechazo: { error: unknown; ms: number };
        try {
          rechazo = await rechazoDe(() => servicio.renovar(inicial));
        } finally {
          await retencion.soltar();
        }

        expect(rechazo.error).toBeInstanceOf(Error);
        expect(rechazo.error).not.toBeInstanceOf(AppError);
        expect(rechazo.error).not.toBeInstanceOf(UnauthorizedError);
        expect((rechazo.error as Error).message).toContain("55P03");
        expect(rechazo.ms).toBeGreaterThanOrEqual(ESPERA_MINIMA_POR_LOCK_TIMEOUT_MS);
        const despues = await leerToken(inicial);
        expect(despues.usadoEn).toBeNull();
        expect(await prisma.tokenRefresco.count({ where: { padreId: tokenId } })).toBe(0);
        expect(despues.sesion.revocadaEn).toBeNull();
        expect(despues.sesion.venceEn).toEqual(sesion.venceEn);

        await expect(servicio.renovar(inicial)).resolves.toHaveProperty("refreshToken");
      },
    );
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
