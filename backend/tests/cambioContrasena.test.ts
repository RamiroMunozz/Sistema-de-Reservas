import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import type { Rol } from "../src/core/config/security.js";
import { MENSAJE_SESION_INVALIDA } from "../src/modules/auth/mensajes.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "../src/modules/auth/sesion.service.js";
import {
  CambioContrasenaService,
  type DatosDeCambio,
} from "../src/modules/perfil/cambioContrasena.service.js";
import { generarToken, hashearToken } from "../src/modules/public/tokenAcceso.js";
import { borrarNegocioDePrueba, crearNegocioDePrueba } from "./ayudantes/negociosDePrueba.js";
import { enOrden } from "./ayudantes/retencionDeFilas.js";

// Cambio de contraseña contra la base (AUT-034, AUT-035), por el servicio y por HTTP. Solo corre
// contra la base descartable: crea sus usuarios y negocios y los borra al final.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const CONTRASENA = "ClaveSegura123";
const NUEVA = "OtraClave456";
const INCORRECTA = "Incorrecta999";
// Supera los 72 bytes que usa bcrypt: solo puede existir en cuentas anteriores a ese límite.
const LARGA = `Clave1${"a".repeat(80)}`;
// Pocas rondas para preparar los datos; el hash que escribe el servicio se comprueba con 12.
const RONDAS_DE_PRUEBA = 4;
const RONDAS_DEL_SISTEMA = 12;
const MS_POR_MINUTO = 60_000;

const ACTUAL_INCORRECTA = "La contraseña actual es incorrecta.";
const NUEVA_IGUAL = "La contraseña nueva debe ser distinta de la actual.";

type TokenPresentado = "vigente" | "desconocido" | "ajeno" | "cerrado" | "vencido";

interface Rechazo {
  caso: string;
  passwordActual?: string;
  passwordNueva?: string;
  token?: TokenPresentado;
  mensaje: string;
}

// Cada fila que combina dos fallas fija cuál se informa primero.
const RECHAZOS: Rechazo[] = [
  { caso: "actual incorrecta", passwordActual: INCORRECTA, mensaje: ACTUAL_INCORRECTA },
  {
    caso: "actual incorrecta antes que nueva igual",
    passwordActual: INCORRECTA,
    passwordNueva: CONTRASENA,
    mensaje: ACTUAL_INCORRECTA,
  },
  {
    caso: "actual incorrecta antes que token desconocido",
    passwordActual: INCORRECTA,
    token: "desconocido",
    mensaje: ACTUAL_INCORRECTA,
  },
  { caso: "nueva igual a la actual", passwordNueva: CONTRASENA, mensaje: NUEVA_IGUAL },
  {
    caso: "nueva igual antes que token desconocido",
    passwordNueva: CONTRASENA,
    token: "desconocido",
    mensaje: NUEVA_IGUAL,
  },
  { caso: "token desconocido", token: "desconocido", mensaje: MENSAJE_SESION_INVALIDA },
  { caso: "token de otro usuario", token: "ajeno", mensaje: MENSAJE_SESION_INVALIDA },
  { caso: "token de una sesión cerrada", token: "cerrado", mensaje: MENSAJE_SESION_INVALIDA },
  { caso: "token de una sesión vencida", token: "vencido", mensaje: MENSAJE_SESION_INVALIDA },
];

describe.skipIf(!URL_BASE_DE_PRUEBA)("Cambio de contraseña (base descartable)", () => {
  const idsUsuarios: string[] = [];
  const idsNegocios: string[] = [];
  const servicio = new CambioContrasenaService();
  const sesiones = new SesionService();
  let hashDeContrasena: string;

  const crearUsuario = async ({
    role = "JUGADOR",
    phone = null,
    passwordHash = hashDeContrasena,
  }: { role?: Rol; phone?: string | null; passwordHash?: string } = {}) => {
    const id = randomUUID();
    idsUsuarios.push(id);
    let negocioId: string | null = null;
    if (role === "DUENO") {
      negocioId = (await crearNegocioDePrueba()).id;
      idsNegocios.push(negocioId);
    }
    await prisma.user.create({
      data: {
        id,
        email: `cambio-${id}@prueba.test`,
        passwordHash,
        firstName: "Cambio",
        lastName: "Prueba",
        phone,
        role,
        negocioId,
      },
    });
    return id;
  };

  // Un ingreso real: devuelve el token de refresco de la sesión creada.
  const abrirSesion = (idUsuario: string) =>
    prisma.$transaction((tx) => sesiones.crearSesion(tx, idUsuario), OPCIONES_DE_TRANSACCION);

  const hashDe = async (id: string) =>
    (await prisma.user.findUniqueOrThrow({ where: { id } })).passwordHash;

  // Todo lo que un cambio puede escribir: un rechazo tiene que dejarlo igual.
  const estadoDe = async (...ids: string[]) => ({
    hashes: await Promise.all(ids.map(hashDe)),
    sesiones: await prisma.sesionUsuario.findMany({
      where: { usuarioId: { in: ids } },
      include: { tokens: { orderBy: { id: "asc" } } },
      orderBy: { id: "asc" },
    }),
  });

  const datos = (refreshToken: string, cambios: Partial<DatosDeCambio> = {}): DatosDeCambio => ({
    passwordActual: CONTRASENA,
    passwordNueva: NUEVA,
    refreshToken,
    ...cambios,
  });

  const rechazo = (statusCode: number, message: string) => ({ statusCode, message });

  const lineasDelLog = () => vi.mocked(console.info).mock.calls;

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
    hashDeContrasena = await bcrypt.hash(CONTRASENA, RONDAS_DE_PRUEBA);
  });

  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
    for (const idNegocio of idsNegocios) {
      await borrarNegocioDePrueba(idNegocio);
    }
    vi.unstubAllEnvs();
  });

  describe("cambio correcto", () => {
    it("guarda el hash nuevo con 12 rondas, conserva la sesión actual y cierra las demás", async () => {
      const [usuario, otro] = [await crearUsuario(), await crearUsuario()];
      const actual = await abrirSesion(usuario);
      const demas = [await abrirSesion(usuario), await abrirSesion(usuario)];
      await abrirSesion(otro);
      const ajeno = await estadoDe(otro);

      await servicio.cambiar(usuario, datos(actual));

      const hash = await hashDe(usuario);
      expect(bcrypt.getRounds(hash)).toBe(RONDAS_DEL_SISTEMA);
      expect(await bcrypt.compare(NUEVA, hash)).toBe(true);
      expect(await bcrypt.compare(CONTRASENA, hash)).toBe(false);
      await expect(sesiones.renovar(actual)).resolves.toMatchObject({ user: { id: usuario } });
      for (const token of demas) {
        await expect(sesiones.renovar(token)).rejects.toMatchObject(
          rechazo(401, MENSAJE_SESION_INVALIDA),
        );
      }
      expect(await estadoDe(otro)).toStrictEqual(ajeno);
    });

    it("escribe una línea con el usuario y la cantidad de sesiones cerradas, sin secretos", async () => {
      const usuario = await crearUsuario();
      const actual = await abrirSesion(usuario);
      await abrirSesion(usuario);
      await abrirSesion(usuario);

      await servicio.cambiar(usuario, datos(actual));

      expect(lineasDelLog()).toStrictEqual([
        [`[PERFIL] El usuario ${usuario} cambió su contraseña y se cerraron 2 sesiones.`],
      ]);
    });

    it.each<[Rol, string | null]>([
      ["JUGADOR", "5491155551234"],
      ["JUGADOR", null],
      ["DUENO", "5491155551234"],
      ["DUENO", null],
      ["SUPER_ADMIN", "5491155551234"],
      ["SUPER_ADMIN", null],
    ])("vale para el rol %s con teléfono %s", async (role, phone) => {
      const usuario = await crearUsuario({ role, phone });
      const actual = await abrirSesion(usuario);

      await servicio.cambiar(usuario, datos(actual));

      expect(await bcrypt.compare(NUEVA, await hashDe(usuario))).toBe(true);
    });

    it.each([
      ["recién rotado", 0],
      ["rotado hace 5 minutos, con su reemplazo usado", 5],
    ])("acepta un token %s y el más reciente sigue renovando", async (_caso, haceMinutos) => {
      const usuario = await crearUsuario();
      const anterior = await abrirSesion(usuario);
      const atrasado = new SesionService(() => new Date(Date.now() - haceMinutos * MS_POR_MINUTO));
      const { refreshToken } = await atrasado.renovar(anterior);
      const { refreshToken: ultimo } = await atrasado.renovar(refreshToken);

      await servicio.cambiar(usuario, datos(anterior));

      await expect(sesiones.renovar(ultimo)).resolves.toMatchObject({ user: { id: usuario } });
    });

    it("permite salir de una contraseña antigua de más de 72 bytes", async () => {
      const usuario = await crearUsuario({
        passwordHash: await bcrypt.hash(LARGA, RONDAS_DE_PRUEBA),
      });
      const actual = await abrirSesion(usuario);

      await servicio.cambiar(usuario, datos(actual, { passwordActual: LARGA }));

      expect(await bcrypt.compare(NUEVA, await hashDe(usuario))).toBe(true);
    });
  });

  describe("rechazos, sin escribir nada ni dejar registro", () => {
    const prepararTokens = async () => {
      const [usuario, otro] = [await crearUsuario(), await crearUsuario()];
      const [vigente, cerrado, vencido] = [
        await abrirSesion(usuario),
        await abrirSesion(usuario),
        await abrirSesion(usuario),
      ];
      await sesiones.cerrar(cerrado);
      await prisma.sesionUsuario.updateMany({
        where: { usuarioId: usuario, tokens: { some: { hashToken: hashearToken(vencido) } } },
        data: { venceEn: new Date(Date.now() - MS_POR_MINUTO) },
      });
      const tokens: Record<TokenPresentado, string> = {
        vigente,
        desconocido: generarToken(),
        ajeno: await abrirSesion(otro),
        cerrado,
        vencido,
      };
      return { usuario, otro, tokens };
    };

    it.each(RECHAZOS)("$caso: responde 400", async (fila) => {
      const { caso: _caso, token = "vigente", mensaje, ...contrasenas } = fila;
      const { usuario, otro, tokens } = await prepararTokens();
      const antes = await estadoDe(usuario, otro);

      await expect(
        servicio.cambiar(usuario, datos(tokens[token], contrasenas)),
      ).rejects.toMatchObject(rechazo(400, mensaje));

      expect(await estadoDe(usuario, otro)).toStrictEqual(antes);
      expect(lineasDelLog()).toStrictEqual([]);
    });

    it("trata como igual a los primeros 72 bytes de una contraseña antigua más larga", async () => {
      const usuario = await crearUsuario({
        passwordHash: await bcrypt.hash(LARGA, RONDAS_DE_PRUEBA),
      });
      const actual = await abrirSesion(usuario);

      await expect(
        servicio.cambiar(
          usuario,
          datos(actual, { passwordActual: LARGA, passwordNueva: LARGA.slice(0, 72) }),
        ),
      ).rejects.toMatchObject(rechazo(400, NUEVA_IGUAL));
    });

    it("un usuario que ya no existe recibe 401", async () => {
      await expect(servicio.cambiar(randomUUID(), datos(generarToken()))).rejects.toMatchObject(
        rechazo(401, MENSAJE_SESION_INVALIDA),
      );
    });

    // La fila cambia entre la lectura inicial y el bloqueo: se decide con lo que hay bajo el bloqueo.
    const mientrasEspera = async (
      usuario: string,
      refreshToken: string,
      escribir: (tx: Prisma.TransactionClient) => Promise<unknown>,
    ) => {
      const [resultado] = await enOrden(escribir, [
        () => servicio.cambiar(usuario, datos(refreshToken)),
      ]);
      return resultado;
    };

    it("si el usuario se borra mientras espera el bloqueo recibe 401", async () => {
      const usuario = await crearUsuario();
      const actual = await abrirSesion(usuario);

      const resultado = await mientrasEspera(usuario, actual, (tx) =>
        tx.user.delete({ where: { id: usuario } }),
      );

      expect(resultado).toMatchObject({
        status: "rejected",
        reason: rechazo(401, MENSAJE_SESION_INVALIDA),
      });
    });

    it("si el hash cambió mientras esperaba, la actual es incorrecta, antes de mirar el token", async () => {
      const usuario = await crearUsuario();
      await abrirSesion(usuario);
      await abrirSesion(usuario);
      const otroHash = await bcrypt.hash("TerceraClave789", RONDAS_DE_PRUEBA);
      const { sesiones: antes } = await estadoDe(usuario);

      const resultado = await mientrasEspera(usuario, generarToken(), (tx) =>
        tx.user.update({ where: { id: usuario }, data: { passwordHash: otroHash } }),
      );

      expect(resultado).toMatchObject({
        status: "rejected",
        reason: rechazo(400, ACTUAL_INCORRECTA),
      });
      expect(await estadoDe(usuario)).toStrictEqual({ hashes: [otroHash], sesiones: antes });
    });

    it("una falla después de revocar deshace las sesiones cerradas y la contraseña", async () => {
      let revocadas: number | null = null;
      class SesionQueFallaAlTerminar extends SesionService {
        override async cerrarDemas(
          ...argumentos: Parameters<SesionService["cerrarDemas"]>
        ): Promise<number | null> {
          revocadas = await super.cerrarDemas(...argumentos);
          throw new Error("Falla provocada después de revocar.");
        }
      }
      const usuario = await crearUsuario();
      const actual = await abrirSesion(usuario);
      await abrirSesion(usuario);
      const antes = await estadoDe(usuario);

      await expect(
        new CambioContrasenaService(new SesionQueFallaAlTerminar()).cambiar(usuario, datos(actual)),
      ).rejects.toThrow("Falla provocada después de revocar.");

      expect(revocadas).toBe(1);
      expect(await estadoDe(usuario)).toStrictEqual(antes);
      expect(lineasDelLog()).toStrictEqual([]);
    });
  });

  describe("por HTTP, con ingresos reales", () => {
    const ingresar = (id: string, password: string) =>
      request(app)
        .post("/api/v1/auth/login")
        .send({ email: `cambio-${id}@prueba.test`, password });

    const renovar = (refreshToken: string) =>
      request(app).post("/api/v1/auth/refresh").send({ refreshToken });

    const conAcceso = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` });

    const cambiarPorHttp = (accessToken: string, refreshToken: string) =>
      request(app)
        .put("/api/v1/perfil/contrasena")
        .set(conAcceso(accessToken))
        .send(datos(refreshToken));

    it("sin teléfono: 204, la contraseña anterior ya no ingresa y la nueva sí", async () => {
      const usuario = await crearUsuario({ phone: null });
      const { body: actual } = await ingresar(usuario, CONTRASENA);

      const respuesta = await cambiarPorHttp(actual.accessToken, actual.refreshToken);

      expect(respuesta.status).toBe(204);
      expect(respuesta.text).toBe("");
      const anterior = await ingresar(usuario, CONTRASENA);
      expect(anterior.status).toBe(401);
      expect(anterior.body.detail).toBe("Credenciales inválidas");
      expect((await ingresar(usuario, NUEVA)).status).toBe(200);
    });

    it("la sesión actual renueva y las demás responden 401", async () => {
      const usuario = await crearUsuario();
      const { body: actual } = await ingresar(usuario, CONTRASENA);
      const { body: segunda } = await ingresar(usuario, CONTRASENA);
      const { body: tercera } = await ingresar(usuario, CONTRASENA);

      expect((await cambiarPorHttp(actual.accessToken, actual.refreshToken)).status).toBe(204);

      expect((await renovar(actual.refreshToken)).status).toBe(200);
      expect((await renovar(segunda.refreshToken)).status).toBe(401);
      expect((await renovar(tercera.refreshToken)).status).toBe(401);
      expect(lineasDelLog()).toStrictEqual([
        [`[PERFIL] El usuario ${usuario} cambió su contraseña y se cerraron 2 sesiones.`],
      ]);
    });

    it("el token de acceso de una sesión cerrada se acepta hasta vencer, pero no renueva", async () => {
      const usuario = await crearUsuario();
      const { body: actual } = await ingresar(usuario, CONTRASENA);
      const { body: segunda } = await ingresar(usuario, CONTRASENA);

      expect((await cambiarPorHttp(actual.accessToken, actual.refreshToken)).status).toBe(204);

      const consulta = await request(app).get("/api/v1/perfil").set(conAcceso(segunda.accessToken));
      expect(consulta.status).toBe(200);
      expect((await renovar(segunda.refreshToken)).status).toBe(401);
    });
  });
});
