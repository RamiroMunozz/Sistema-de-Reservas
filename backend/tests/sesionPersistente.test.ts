import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { hashPassword, verifyAccessToken } from "../src/core/config/security.js";
import { prisma } from "../src/core/config/prisma.js";
import { AppError, UnauthorizedError } from "../src/core/errors/AppError.js";
import { SesionService } from "../src/modules/auth/sesion.service.js";
import { TOKEN_VALIDO, generarToken, hashearToken } from "../src/modules/public/tokenAcceso.js";
import { borrarNegocioDePrueba, crearNegocioDePrueba } from "./ayudantes/negociosDePrueba.js";

// Solo corre contra una base descartable con la migración 20261203120000_sesiones_usuario aplicada:
// escribe y borra los usuarios y negocios que crea.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const MENSAJE_DE_RECHAZO = "La sesión no es válida. Iniciá sesión de nuevo.";
const MENSAJE_DE_CUPO = "Demasiados intentos. Probá de nuevo más tarde.";
const INICIO = new Date("2026-12-03T12:00:00.000Z");
const SEGUNDO = 1000;
const MINUTO = 60 * SEGUNDO;
const DIA = 24 * 60 * MINUTO;

describe.skipIf(!URL_BASE_DE_PRUEBA)("Sesión persistente (base descartable)", () => {
  let ahora = INICIO;
  const servicio = new SesionService(() => ahora);
  const idsUsuarios: string[] = [];
  const idsNegocios: string[] = [];

  const avanzarHasta = (milisegundos: number): void => {
    ahora = new Date(INICIO.getTime() + milisegundos);
  };

  const crearUsuario = async () => {
    const id = randomUUID();
    idsUsuarios.push(id);
    return prisma.user.create({
      data: {
        id,
        email: `sesion-${id}@prueba.test`,
        passwordHash: "hash-que-no-se-usa",
        firstName: "Sesión",
        lastName: "Prueba",
        role: "JUGADOR",
      },
    });
  };

  const abrirSesion = (usuarioId: string): Promise<string> =>
    prisma.$transaction((transaccion) => servicio.crearSesion(transaccion, usuarioId));

  const leerToken = (token: string) =>
    prisma.tokenRefresco.findUnique({
      where: { hashToken: hashearToken(token) },
      include: { sesion: true },
    });

  const leerSesiones = (usuarioId: string) =>
    prisma.sesionUsuario.findMany({ where: { usuarioId }, include: { tokens: true } });

  // Agrega a la sesión un reemplazo de `padre` creado hace `antiguedad` milisegundos.
  const agregarReemplazo = async (
    padre: string,
    antiguedad: number,
    usadoEn: Date | null = null,
  ): Promise<string> => {
    const fila = await prisma.tokenRefresco.findUniqueOrThrow({
      where: { hashToken: hashearToken(padre) },
    });
    const token = generarToken();
    await prisma.tokenRefresco.create({
      data: {
        sesionId: fila.sesionId,
        padreId: fila.id,
        hashToken: hashearToken(token),
        createdAt: new Date(ahora.getTime() - antiguedad),
        usadoEn,
      },
    });
    return token;
  };

  const esperarRechazo = async (token: string): Promise<void> => {
    const error: unknown = await servicio.renovar(token).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(UnauthorizedError);
    expect(error).toMatchObject({ statusCode: 401, message: MENSAJE_DE_RECHAZO });
  };

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  beforeEach(() => {
    ahora = INICIO;
    vi.mocked(console.warn).mockClear();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
    for (const idNegocio of idsNegocios) {
      await borrarNegocioDePrueba(idNegocio);
    }
    await prisma.$disconnect();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe("creación de la sesión (AUT-016)", () => {
    it("guarda solo el hash del token, con vencimiento a 30 días", async () => {
      const usuario = await crearUsuario();

      const token = await abrirSesion(usuario.id);

      expect(token).toMatch(TOKEN_VALIDO);
      const sesiones = await leerSesiones(usuario.id);
      expect(sesiones).toHaveLength(1);
      expect(sesiones[0].venceEn).toEqual(new Date(INICIO.getTime() + 30 * DIA));
      expect(sesiones[0].revocadaEn).toBeNull();
      expect(sesiones[0].tokens.map((fila) => fila.hashToken)).toEqual([hashearToken(token)]);
      expect(JSON.stringify(sesiones)).not.toContain(token);
    });

    it("fecha la sesión y sus tokens con el reloj del servicio (AUT-019)", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      avanzarHasta(MINUTO);

      const renovada = await servicio.renovar(inicial);

      const primero = await leerToken(inicial);
      expect(primero?.sesion.createdAt).toEqual(INICIO);
      expect(primero?.createdAt).toEqual(INICIO);
      expect((await leerToken(renovada.refreshToken))?.createdAt).toEqual(ahora);
    });

    it("las sesiones de un mismo usuario son independientes", async () => {
      const usuario = await crearUsuario();
      const primera = await abrirSesion(usuario.id);
      const segunda = await abrirSesion(usuario.id);

      await servicio.cerrar(primera);

      await esperarRechazo(primera);
      await expect(servicio.renovar(segunda)).resolves.toMatchObject({
        user: { id: usuario.id },
      });
    });

    it("borrar el usuario borra sus sesiones y tokens", async () => {
      const usuario = await crearUsuario();
      const token = await abrirSesion(usuario.id);

      await prisma.user.delete({ where: { id: usuario.id } });

      expect(await leerSesiones(usuario.id)).toEqual([]);
      expect(await leerToken(token)).toBeNull();
      await esperarRechazo(token);
    });

    it("borra las sesiones revocadas o vencidas del mismo usuario y respeta las demás (D6)", async () => {
      const usuario = await crearUsuario();
      const otro = await crearUsuario();
      const vencida = await abrirSesion(usuario.id);
      const deOtroUsuario = await abrirSesion(otro.id);
      avanzarHasta(10 * DIA);
      const revocada = await abrirSesion(usuario.id);
      const vigente = await abrirSesion(usuario.id);
      await servicio.cerrar(revocada);
      avanzarHasta(31 * DIA);

      const nueva = await abrirSesion(usuario.id);

      expect(await leerToken(vencida)).toBeNull();
      expect(await leerToken(revocada)).toBeNull();
      expect(await leerSesiones(usuario.id)).toHaveLength(2);
      expect(await leerToken(vigente)).not.toBeNull();
      expect(await leerToken(nueva)).not.toBeNull();
      expect(await leerToken(deOtroUsuario)).not.toBeNull();
    });
  });

  describe("renovación (AUT-006, AUT-017)", () => {
    it("devuelve el usuario sin passwordHash, un JWT HS256 de 15 minutos y otro token de refresco", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);

      const renovada = await servicio.renovar(inicial);

      expect(renovada.user).toStrictEqual({
        id: usuario.id,
        email: usuario.email,
        firstName: "Sesión",
        lastName: "Prueba",
        role: "JUGADOR",
      });
      expect(renovada.refreshToken).toMatch(TOKEN_VALIDO);
      expect(renovada.refreshToken).not.toBe(inicial);
      expect(verifyAccessToken(renovada.accessToken)).toEqual({
        userId: usuario.id,
        role: "JUGADOR",
      });
      const decodificado = jwt.decode(renovada.accessToken, { complete: true });
      expect(decodificado?.header.alg).toBe("HS256");
      const carga = decodificado?.payload as jwt.JwtPayload;
      expect((carga.exp ?? 0) - (carga.iat ?? 0)).toBe(15 * 60);

      const siguiente = await servicio.renovar(renovada.refreshToken);

      expect(siguiente.refreshToken).not.toBe(renovada.refreshToken);
      const usado = await leerToken(renovada.refreshToken);
      const hijo = await leerToken(siguiente.refreshToken);
      expect(usado?.usadoEn).toEqual(INICIO);
      expect(hijo?.padreId).toBe(usado?.id);
      expect(hijo?.sesionId).toBe(usado?.sesionId);
    });

    it("refleja el rol y el negocio actuales del usuario", async () => {
      const usuario = await crearUsuario();
      const token = await abrirSesion(usuario.id);
      const negocio = await crearNegocioDePrueba();
      idsNegocios.push(negocio.id);
      await prisma.user.update({
        where: { id: usuario.id },
        data: { role: "DUENO", negocioId: negocio.id },
      });

      const renovada = await servicio.renovar(token);

      expect(renovada.user.role).toBe("DUENO");
      expect(verifyAccessToken(renovada.accessToken)).toEqual({
        userId: usuario.id,
        role: "DUENO",
        negocioId: negocio.id,
      });
    });

    it("el dueño de un negocio inactivo renueva igual que al iniciar sesión", async () => {
      const usuario = await crearUsuario();
      const negocio = await crearNegocioDePrueba();
      idsNegocios.push(negocio.id);
      await prisma.user.update({
        where: { id: usuario.id },
        data: { role: "DUENO", negocioId: negocio.id },
      });
      const token = await abrirSesion(usuario.id);
      await prisma.negocio.update({ where: { id: negocio.id }, data: { activo: false } });

      await expect(servicio.renovar(token)).resolves.toMatchObject({ user: { role: "DUENO" } });
    });

    it("rechaza un valor nunca emitido, con o sin el formato de un token", async () => {
      await esperarRechazo("A".repeat(43));
      await esperarRechazo("no-es-un-token");
    });
  });

  describe("gracia y respuesta perdida (AUT-018, AUT-019)", () => {
    it("repetir el token a los 30 segundos emite otro reemplazo sin revocar", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const primero = await servicio.renovar(inicial);
      avanzarHasta(30 * SEGUNDO);

      const segundo = await servicio.renovar(inicial);

      expect(segundo.refreshToken).not.toBe(primero.refreshToken);
      const fila = await leerToken(inicial);
      expect(fila?.usadoEn).toEqual(INICIO);
      expect(fila?.sesion.revocadaEn).toBeNull();
      expect((await leerToken(primero.refreshToken))?.invalidadoEn).toBeNull();
    });

    it("la gracia no se extiende: pasados 60 segundos del primer uso, con un hijo usado, es reúso", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const primero = await servicio.renovar(inicial);
      avanzarHasta(50 * SEGUNDO);
      await servicio.renovar(inicial);
      await servicio.renovar(primero.refreshToken);
      avanzarHasta(61 * SEGUNDO);

      await esperarRechazo(inicial);

      expect((await leerToken(inicial))?.sesion.revocadaEn).toEqual(ahora);
    });

    it("ante una respuesta perdida acepta el token viejo, invalida el hijo y el reemplazo nuevo funciona", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const perdido = await servicio.renovar(inicial);
      avanzarHasta(5 * MINUTO);

      const recuperado = await servicio.renovar(inicial);

      expect(recuperado.refreshToken).not.toBe(perdido.refreshToken);
      expect((await leerToken(perdido.refreshToken))?.invalidadoEn).toEqual(ahora);
      expect((await leerToken(recuperado.refreshToken))?.invalidadoEn).toBeNull();
      expect((await leerToken(inicial))?.usadoEn).toEqual(INICIO);
      await expect(servicio.renovar(recuperado.refreshToken)).resolves.toMatchObject({
        user: { id: usuario.id },
      });
    });
  });

  describe("reemplazos recientes ante una respuesta perdida (AUT-019)", () => {
    // Deja un token usado al inicio cuyo reemplazo se perdió, con el reloj 5 minutos después.
    const perderRespuesta = async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const perdido = (await servicio.renovar(inicial)).refreshToken;
      avanzarHasta(5 * MINUTO);
      return { usuario, inicial, perdido };
    };

    it("dos renovaciones tras una respuesta perdida dejan utilizables los dos reemplazos", async () => {
      const { usuario, inicial, perdido } = await perderRespuesta();

      const primero = (await servicio.renovar(inicial)).refreshToken;
      const segundo = (await servicio.renovar(inicial)).refreshToken;

      expect((await leerToken(perdido))?.invalidadoEn).toEqual(ahora);
      await expect(servicio.renovar(primero)).resolves.toMatchObject({ user: { id: usuario.id } });
      await expect(servicio.renovar(segundo)).resolves.toMatchObject({ user: { id: usuario.id } });
      expect((await leerToken(inicial))?.sesion.revocadaEn).toBeNull();
    });

    it.each([
      ["conserva un reemplazo emitido hace exactamente 60 segundos", 60 * SEGUNDO, false],
      ["anula un reemplazo emitido hace 60 segundos y 1 milisegundo", 60 * SEGUNDO + 1, true],
    ])("%s", async (_caso, antiguedad, seAnula) => {
      const { inicial } = await perderRespuesta();
      const reemplazo = (await servicio.renovar(inicial)).refreshToken;
      avanzarHasta(5 * MINUTO + antiguedad);

      await servicio.renovar(inicial);

      expect((await leerToken(reemplazo))?.invalidadoEn).toEqual(seAnula ? ahora : null);
    });

    it("anula el reemplazo antiguo y conserva el emitido hace 30 segundos", async () => {
      const { usuario, inicial, perdido } = await perderRespuesta();
      const padre = await prisma.tokenRefresco.findUniqueOrThrow({
        where: { hashToken: hashearToken(inicial) },
      });
      const reciente = generarToken();
      await prisma.tokenRefresco.create({
        data: {
          sesionId: padre.sesionId,
          padreId: padre.id,
          hashToken: hashearToken(reciente),
          createdAt: new Date(ahora.getTime() - 30 * SEGUNDO),
        },
      });

      await servicio.renovar(inicial);

      expect((await leerToken(perdido))?.invalidadoEn).toEqual(ahora);
      expect((await leerToken(reciente))?.invalidadoEn).toBeNull();
      await expect(servicio.renovar(reciente)).resolves.toMatchObject({ user: { id: usuario.id } });
    });
  });

  describe("reúso y revocación (AUT-020)", () => {
    it("el reúso revoca la sesión de forma permanente y no toca las otras", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const otraSesion = await abrirSesion(usuario.id);
      const segundo = await servicio.renovar(inicial);
      const tercero = await servicio.renovar(segundo.refreshToken);
      avanzarHasta(5 * MINUTO);

      await esperarRechazo(inicial);

      expect((await leerToken(inicial))?.sesion.revocadaEn).toEqual(ahora);
      await esperarRechazo(tercero.refreshToken);
      await expect(servicio.renovar(otraSesion)).resolves.toMatchObject({
        user: { id: usuario.id },
      });
    });

    it("presentar un token invalidado revoca la sesión, incluido el token vigente", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const invalidado = await servicio.renovar(inicial);
      avanzarHasta(5 * MINUTO);
      const vigente = await servicio.renovar(inicial);

      await esperarRechazo(invalidado.refreshToken);

      expect((await leerToken(inicial))?.sesion.revocadaEn).toEqual(ahora);
      await esperarRechazo(vigente.refreshToken);
    });

    it("la advertencia de revocación nombra la sesión y nunca el token", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const segundo = await servicio.renovar(inicial);
      await servicio.renovar(segundo.refreshToken);
      const fila = await leerToken(inicial);
      avanzarHasta(5 * MINUTO);

      await esperarRechazo(inicial);

      expect(console.warn).toHaveBeenCalledTimes(1);
      const advertencia = vi.mocked(console.warn).mock.calls[0].join(" ");
      expect(advertencia).toContain(fila?.sesionId);
      expect(advertencia).not.toContain(inicial);
      expect(advertencia).not.toContain(hashearToken(inicial));
    });
  });

  describe("cupo de renovaciones por sesión (AUT-028)", () => {
    // Renueva en cadena y devuelve el último token, todavía sin usar.
    const renovarEnCadena = async (token: string, veces: number): Promise<string> => {
      let actual = token;
      for (let vez = 0; vez < veces; vez += 1) {
        actual = (await servicio.renovar(actual)).refreshToken;
      }
      return actual;
    };

    const esperarCupoAgotado = async (token: string): Promise<void> => {
      const error: unknown = await servicio.renovar(token).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({ statusCode: 429, message: MENSAJE_DE_CUPO });
    };

    const leerSesionDe = async (token: string) => {
      const fila = await prisma.tokenRefresco.findUniqueOrThrow({
        where: { hashToken: hashearToken(token) },
      });
      return prisma.sesionUsuario.findUniqueOrThrow({
        where: { id: fila.sesionId },
        include: { tokens: { orderBy: { id: "asc" } } },
      });
    };

    it("admite 30 renovaciones sin contar el token del ingreso y rechaza la 31 sin efectos", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const ultimo = await renovarEnCadena(inicial, 30);
      const antes = await leerSesionDe(ultimo);
      expect(antes.tokens).toHaveLength(31);
      avanzarHasta(MINUTO);

      await esperarCupoAgotado(ultimo);

      expect(await leerSesionDe(ultimo)).toEqual(antes);
      expect((await leerToken(ultimo))?.usadoEn).toBeNull();
      expect(antes.revocadaEn).toBeNull();
    });

    it("la advertencia del cupo nombra la sesión y nunca el token", async () => {
      const usuario = await crearUsuario();
      const ultimo = await renovarEnCadena(await abrirSesion(usuario.id), 30);
      const { id } = await leerSesionDe(ultimo);

      await esperarCupoAgotado(ultimo);

      expect(console.warn).toHaveBeenCalledTimes(1);
      const advertencia = vi.mocked(console.warn).mock.calls[0].join(" ");
      expect(advertencia).toContain(id);
      expect(advertencia).not.toContain(ultimo);
      expect(advertencia).not.toContain(hashearToken(ultimo));
    });

    it("el mismo token sirve cuando se libera el cupo, a los 15 minutos", async () => {
      const usuario = await crearUsuario();
      const ultimo = await renovarEnCadena(await abrirSesion(usuario.id), 30);
      avanzarHasta(15 * MINUTO - 1);
      await esperarCupoAgotado(ultimo);
      avanzarHasta(15 * MINUTO);

      await expect(servicio.renovar(ultimo)).resolves.toMatchObject({ user: { id: usuario.id } });
    });

    it("el cupo agotado de una sesión no afecta a otra del mismo usuario", async () => {
      const usuario = await crearUsuario();
      const agotada = await abrirSesion(usuario.id);
      const otra = await abrirSesion(usuario.id);
      const ultimo = await renovarEnCadena(agotada, 30);

      await esperarCupoAgotado(ultimo);

      await expect(servicio.renovar(otra)).resolves.toMatchObject({ user: { id: usuario.id } });
    });

    it("con el cupo agotado, un reúso responde 401 y revoca la sesión (AUT-020)", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      await renovarEnCadena(inicial, 30);
      avanzarHasta(5 * MINUTO);

      await esperarRechazo(inicial);

      expect((await leerToken(inicial))?.sesion.revocadaEn).toEqual(ahora);
    });

    it("con el cupo agotado, un token invalidado responde 401 y revoca la sesión (AUT-020)", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const invalidado = (await servicio.renovar(inicial)).refreshToken;
      avanzarHasta(5 * MINUTO);
      const recuperado = (await servicio.renovar(inicial)).refreshToken;
      await renovarEnCadena(recuperado, 28);

      await esperarRechazo(invalidado);

      expect((await leerToken(inicial))?.sesion.revocadaEn).toEqual(ahora);
    });

    it("una respuesta perdida con el cupo agotado no anula ningún reemplazo (AUT-019)", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      // Dentro de la gracia, el mismo token entrega 30 reemplazos sin usar.
      for (let vez = 0; vez < 30; vez += 1) {
        await servicio.renovar(inicial);
      }
      const antes = await leerSesionDe(inicial);
      avanzarHasta(5 * MINUTO);

      await esperarCupoAgotado(inicial);

      expect(await leerSesionDe(inicial)).toEqual(antes);
      expect(antes.tokens.filter((fila) => fila.invalidadoEn !== null)).toEqual([]);
      expect(antes.tokens).toHaveLength(31);
    });

    it("una renovación con el cupo agotado no purga (AUT-029)", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const ultimo = await renovarEnCadena(inicial, 30);
      const viejo = await agregarReemplazo(inicial, 31 * DIA);

      await esperarCupoAgotado(ultimo);

      expect(await leerToken(viejo)).not.toBeNull();
    });
  });

  describe("purga de tokens viejos (AUT-029)", () => {
    it.each([
      ["conserva un reemplazo sin usar de 29 días", 29 * DIA, true],
      ["conserva un reemplazo sin usar de exactamente 30 días", 30 * DIA, true],
      ["borra un reemplazo sin usar de 30 días y 1 milisegundo", 30 * DIA + 1, false],
      ["borra un reemplazo sin usar de 31 días", 31 * DIA, false],
    ])("al rotar %s", async (_caso, antiguedad, seConserva) => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const hermano = await agregarReemplazo(inicial, antiguedad);

      await servicio.renovar(inicial);

      expect((await leerToken(hermano)) !== null).toBe(seConserva);
    });

    it("conserva el token presentado aunque tenga más de 30 días", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const viejo = await agregarReemplazo(inicial, 31 * DIA);

      const renovada = await servicio.renovar(viejo);

      const presentado = await leerToken(viejo);
      expect(presentado?.usadoEn).toEqual(INICIO);
      expect((await leerToken(renovada.refreshToken))?.padreId).toBe(presentado?.id);
    });

    it("conserva el token presentado en una respuesta perdida de hace más de 30 días", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const usadoHaceMucho = new Date(ahora.getTime() - 31 * DIA);
      const viejo = await agregarReemplazo(inicial, 31 * DIA, usadoHaceMucho);

      const renovada = await servicio.renovar(viejo);

      const presentado = await leerToken(viejo);
      expect(presentado?.usadoEn).toEqual(usadoHaceMucho);
      expect((await leerToken(renovada.refreshToken))?.padreId).toBe(presentado?.id);
    });

    it("presentar un token borrado responde 401 sin revocar la sesión", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const viejo = await agregarReemplazo(inicial, 31 * DIA);
      const vigente = (await servicio.renovar(inicial)).refreshToken;

      await esperarRechazo(viejo);

      expect((await leerToken(vigente))?.sesion.revocadaEn).toBeNull();
      await expect(servicio.renovar(vigente)).resolves.toMatchObject({ user: { id: usuario.id } });
    });

    it("no borra los tokens viejos de otra sesión del mismo usuario", async () => {
      const usuario = await crearUsuario();
      const renovada = await abrirSesion(usuario.id);
      const otra = await abrirSesion(usuario.id);
      const propio = await agregarReemplazo(renovada, 31 * DIA);
      const ajeno = await agregarReemplazo(otra, 31 * DIA);

      await servicio.renovar(renovada);

      expect(await leerToken(propio)).toBeNull();
      expect(await leerToken(ajeno)).not.toBeNull();
    });

    it("una renovación rechazada no purga", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const viejo = await agregarReemplazo(inicial, 31 * DIA);
      await servicio.cerrar(inicial);

      await esperarRechazo(inicial);

      expect(await leerToken(viejo)).not.toBeNull();
    });
  });

  describe("vencimiento y limpieza (AUT-021, D6)", () => {
    it("con uso continuado la sesión sigue viva y el plazo vuelve a contar 30 días", async () => {
      const usuario = await crearUsuario();
      let token = await abrirSesion(usuario.id);
      for (const dia of [29, 31]) {
        avanzarHasta(dia * DIA);
        token = (await servicio.renovar(token)).refreshToken;
      }
      avanzarHasta(60 * DIA);

      const renovada = await servicio.renovar(token);

      expect((await leerToken(renovada.refreshToken))?.sesion.venceEn).toEqual(
        new Date(ahora.getTime() + 30 * DIA),
      );
    });

    it("rechaza una sesión sin renovaciones desde hace más de 30 días", async () => {
      const usuario = await crearUsuario();
      const token = await abrirSesion(usuario.id);
      avanzarHasta(30 * DIA + 1);

      await esperarRechazo(token);

      const fila = await leerToken(token);
      expect(fila?.usadoEn).toBeNull();
      expect(fila?.sesion.revocadaEn).toBeNull();
    });

    it("al rotar borra los tokens de la sesión creados hace más de 30 días (AUT-029)", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      avanzarHasta(1 * DIA);
      const segundo = await servicio.renovar(inicial);
      avanzarHasta(20 * DIA);
      const tercero = await servicio.renovar(segundo.refreshToken);
      avanzarHasta(40 * DIA);

      await servicio.renovar(tercero.refreshToken);

      expect(await leerToken(inicial)).toBeNull();
      expect(await leerToken(segundo.refreshToken)).toBeNull();
      const presentado = await leerToken(tercero.refreshToken);
      expect(presentado?.padreId).toBeNull();
      expect((await leerSesiones(usuario.id))[0].tokens).toHaveLength(2);
    });
  });

  describe("flujo HTTP (AUT-016, AUT-017, AUT-022)", () => {
    const CONTRASENA = "ClaveSegura123";

    const crearUsuarioConContrasena = async () => {
      const usuario = await crearUsuario();
      return prisma.user.update({
        where: { id: usuario.id },
        data: { passwordHash: await hashPassword(CONTRASENA) },
      });
    };

    const ingresar = async (email: string): Promise<string> => {
      const respuesta = await request(app)
        .post("/api/v1/auth/login")
        .send({ email, password: CONTRASENA });
      expect(respuesta.status).toBe(200);
      return respuesta.body.refreshToken;
    };

    const renovarPorHttp = (refreshToken: string) =>
      request(app).post("/api/v1/auth/refresh").send({ refreshToken });

    const cerrarPorHttp = (refreshToken: string) =>
      request(app).post("/api/v1/auth/logout").send({ refreshToken });

    it("inicia, renueva dos veces, cierra y la renovación posterior responde 401", async () => {
      const usuario = await crearUsuarioConContrasena();
      const inicial = await ingresar(usuario.email);

      const primera = await renovarPorHttp(inicial);
      expect(primera.status).toBe(200);
      const segunda = await renovarPorHttp(primera.body.refreshToken);
      expect(segunda.status).toBe(200);
      expect(segunda.body.user).toMatchObject({ id: usuario.id, role: "JUGADOR" });

      expect((await cerrarPorHttp(segunda.body.refreshToken)).status).toBe(204);

      const rechazada = await renovarPorHttp(segunda.body.refreshToken);
      expect(rechazada.status).toBe(401);
      expect(rechazada.body.detail).toBe(MENSAJE_DE_RECHAZO);
    });

    it("la renovación 31 de una sesión responde 429 con el detalle del cupo (AUT-028)", async () => {
      const usuario = await crearUsuarioConContrasena();
      let token = await ingresar(usuario.email);
      for (let vez = 0; vez < 30; vez += 1) {
        const respuesta = await renovarPorHttp(token);
        expect(respuesta.status).toBe(200);
        token = respuesta.body.refreshToken;
      }

      const rechazada = await renovarPorHttp(token);

      expect(rechazada.status).toBe(429);
      expect(rechazada.body.detail).toBe(MENSAJE_DE_CUPO);
    });

    it("el registro abre una sesión que se puede renovar", async () => {
      const email = `registro-${randomUUID()}@prueba.test`;

      const registro = await request(app)
        .post("/api/v1/auth/register")
        .send({ email, password: CONTRASENA, firstName: "Registro", lastName: "Prueba" });

      expect(registro.status).toBe(201);
      idsUsuarios.push(registro.body.user.id);
      expect((await renovarPorHttp(registro.body.refreshToken)).status).toBe(200);
    });

    it("dos inicios de sesión dan sesiones independientes", async () => {
      const usuario = await crearUsuarioConContrasena();
      const primera = await ingresar(usuario.email);
      const segunda = await ingresar(usuario.email);

      await cerrarPorHttp(primera);

      expect((await renovarPorHttp(primera)).status).toBe(401);
      expect((await renovarPorHttp(segunda)).status).toBe(200);
    });

    it("el inicio de sesión borra las sesiones vencidas y revocadas del usuario (D6)", async () => {
      const usuario = await crearUsuarioConContrasena();
      const ayer = new Date(Date.now() - DIA);
      const manana = new Date(Date.now() + DIA);
      await prisma.sesionUsuario.createMany({
        data: [
          { usuarioId: usuario.id, venceEn: ayer },
          { usuarioId: usuario.id, venceEn: manana, revocadaEn: ayer },
        ],
      });

      const token = await ingresar(usuario.email);

      const sesiones = await leerSesiones(usuario.id);
      expect(sesiones).toHaveLength(1);
      expect(sesiones[0].tokens[0].hashToken).toBe(hashearToken(token));
    });
  });

  describe("cierre de sesión (AUT-022)", () => {
    it("cierra la sesión con el token más reciente y admite repetir el cierre", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const reciente = (await servicio.renovar(inicial)).refreshToken;

      await servicio.cerrar(reciente);
      avanzarHasta(MINUTO);
      await servicio.cerrar(reciente);

      expect((await leerToken(reciente))?.sesion.revocadaEn).toEqual(INICIO);
      await esperarRechazo(reciente);
    });

    it("cierra la sesión también con un token anterior", async () => {
      const usuario = await crearUsuario();
      const inicial = await abrirSesion(usuario.id);
      const reciente = (await servicio.renovar(inicial)).refreshToken;

      await servicio.cerrar(inicial);

      await esperarRechazo(reciente);
    });

    it("no falla ni cambia sesiones ante un token desconocido", async () => {
      const usuario = await crearUsuario();
      await abrirSesion(usuario.id);

      await expect(servicio.cerrar("B".repeat(43))).resolves.toBeUndefined();

      expect((await leerSesiones(usuario.id))[0].revocadaEn).toBeNull();
    });
  });
});
