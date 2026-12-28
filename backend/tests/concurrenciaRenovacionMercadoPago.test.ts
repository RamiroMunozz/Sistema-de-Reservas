import { randomBytes } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { descifrarToken } from "../src/core/config/cifrado.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  crearStateDePrueba,
} from "./ayudantes/negociosDePrueba.js";

const { eventos, refrescarOAuth } = vi.hoisted(() => ({
  eventos: [] as string[],
  refrescarOAuth: vi.fn(),
}));

// Solo se simula la red: el servicio, el adaptador, el cifrado y la base son los reales.
vi.mock("mercadopago", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("mercadopago")>()),
  OAuth: class {
    refresh = refrescarOAuth;
  },
}));

const { ConexionMercadoPagoService } = await import(
  "../src/modules/mercadopago/conexionMercadoPago.service.js"
);
const { SinConexionMercadoPagoError } = await import(
  "../src/modules/mercadopago/errores.js"
);

// Solo corre contra una base descartable con la migración 20261130120000_conexion_mercadopago aplicada:
// escribe y borra filas de los negocios que crea.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

const DEMORA_DE_MERCADO_PAGO_MS = 300;
const VIGENCIA_CORTA_SEGUNDOS = 60;

const esperar = (ms: number) => new Promise<void>((resolver) => setTimeout(resolver, ms));

describe.skipIf(!URL_BASE_DE_PRUEBA)(
  "Renovación concurrente de tokens de Mercado Pago (base descartable)",
  () => {
    const servicio = new ConexionMercadoPagoService();
    const idsNegocios: string[] = [];
    let renovaciones = 0;

    // El refresh token inicial de cada cuenta termina en su user_id; la respuesta simulada lo
    // usa para devolver tokens propios de esa cuenta y rotar el refresh token en cada renovación.
    const refrescoInicial = (mpUserId: string) => `TG-inicial-${mpUserId}`;

    const nuevoNegocioConectado = async (mpUserId: string, activo = true): Promise<string> => {
      const negocio = await crearNegocioDePrueba();
      idsNegocios.push(negocio.id);
      // Vigencia de un minuto: menos que el umbral de 7 días, así que el primer uso renueva.
      await servicio.guardarConexion(
        negocio.id,
        {
          accessToken: `APP_USR-inicial-${mpUserId}`,
          refreshToken: refrescoInicial(mpUserId),
          mpUserId,
          expiraEnSegundos: VIGENCIA_CORTA_SEGUNDOS,
        },
        new Date(),
        await crearStateDePrueba(negocio.id),
      );
      // Se desactiva después de conectar: guardarConexion rechaza un negocio inactivo (S1).
      if (!activo) {
        await prisma.negocio.update({ where: { id: negocio.id }, data: { activo: false } });
      }
      return negocio.id;
    };

    const leerFila = (idNegocio: string) =>
      prisma.conexionMercadoPago.findUniqueOrThrow({ where: { negocioId: idNegocio } });

    beforeAll(() => {
      vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", randomBytes(32).toString("base64"));
      vi.stubEnv("MERCADOPAGO_CLIENT_ID", "app-prueba");
      vi.stubEnv("MERCADOPAGO_CLIENT_SECRET", "secreto-de-la-aplicacion-de-prueba");
      vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "secreto-del-webhook-de-prueba");
      vi.stubEnv("BACKEND_URL", "https://api.ejemplo.test");
      vi.spyOn(console, "error").mockImplementation(() => undefined);
    });

    afterAll(async () => {
      for (const idNegocio of idsNegocios) {
        await borrarNegocioDePrueba(idNegocio);
      }
      await prisma.$disconnect();
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    });

    beforeEach(() => {
      eventos.length = 0;
      renovaciones = 0;
      refrescarOAuth.mockReset();
      // Cada renovación demora: así las solicitudes simultáneas se superponen de verdad.
      refrescarOAuth.mockImplementation(
        async ({ body }: { body: { refresh_token: string } }) => {
          const cuenta = body.refresh_token.split("-").at(-1) ?? "";
          renovaciones += 1;
          const numero = renovaciones;
          eventos.push(`inicio:${cuenta}`);
          await esperar(DEMORA_DE_MERCADO_PAGO_MS);
          eventos.push(`fin:${cuenta}`);
          return {
            access_token: `APP_USR-nuevo-${cuenta}-${numero}`,
            refresh_token: `TG-rotado-${cuenta}-${numero}`,
            user_id: Number(cuenta),
            expires_in: 15552000,
          };
        },
      );
    });

    it("dos obtenerCliente simultáneos con el token vencido renuevan una sola vez y ambos usan el token nuevo (NEG-021)", async () => {
      const idNegocio = await nuevoNegocioConectado("111");

      const [primero, segundo] = await Promise.all([
        servicio.obtenerCliente(idNegocio),
        servicio.obtenerCliente(idNegocio),
      ]);

      expect(refrescarOAuth).toHaveBeenCalledTimes(1);
      expect(refrescarOAuth.mock.calls[0][0].body.refresh_token).toBe(refrescoInicial("111"));
      expect(primero.cliente.accessToken).toBe("APP_USR-nuevo-111-1");
      expect(segundo.cliente.accessToken).toBe("APP_USR-nuevo-111-1");
      // Queda un único refresh token válido guardado: el rotado por la única renovación.
      const fila = await leerFila(idNegocio);
      expect(fila.estado).toBe("CONECTADA");
      expect(descifrarToken(fila.refreshTokenCifrado ?? "", { idNegocio, campo: "refresh" })).toBe(
        "TG-rotado-111-1",
      );
      expect(descifrarToken(fila.accessTokenCifrado ?? "", { idNegocio, campo: "access" })).toBe(
        "APP_USR-nuevo-111-1",
      );
      expect(fila.venceEn?.getTime()).toBeGreaterThan(Date.now() + 100 * 24 * 60 * 60 * 1000);
      expect(fila.renovadoEn).not.toBeNull();
    });

    it("cinco solicitudes simultáneas del mismo negocio siguen renovando una sola vez", async () => {
      const idNegocio = await nuevoNegocioConectado("112");

      const clientes = await Promise.all(
        Array.from({ length: 5 }, () => servicio.obtenerCliente(idNegocio)),
      );

      expect(refrescarOAuth).toHaveBeenCalledTimes(1);
      expect(new Set(clientes.map(({ cliente }) => cliente.accessToken))).toEqual(
        new Set(["APP_USR-nuevo-112-1"]),
      );
    });

    it("dos negocios con el token vencido renuevan al mismo tiempo, cada uno con sus credenciales y sin bloquearse (NEG-021)", async () => {
      const idNegocioA = await nuevoNegocioConectado("211");
      const idNegocioB = await nuevoNegocioConectado("222");

      const [deA, deB] = await Promise.all([
        servicio.obtenerCliente(idNegocioA),
        servicio.obtenerCliente(idNegocioB),
      ]);

      expect(refrescarOAuth).toHaveBeenCalledTimes(2);
      const refrescosUsados = refrescarOAuth.mock.calls.map(
        ([argumento]) => argumento.body.refresh_token,
      );
      expect(refrescosUsados.sort()).toEqual([refrescoInicial("211"), refrescoInicial("222")]);
      // No se bloquean: ambas renovaciones empiezan antes de que termine cualquiera.
      expect(eventos.slice(0, 2).sort()).toEqual(["inicio:211", "inicio:222"]);
      expect(deA.cliente.accessToken).toContain("APP_USR-nuevo-211-");
      expect(deB.cliente.accessToken).toContain("APP_USR-nuevo-222-");
      expect(deA.mpUserId).toBe("211");
      expect(deB.mpUserId).toBe("222");
      const filaA = await leerFila(idNegocioA);
      const filaB = await leerFila(idNegocioB);
      expect(descifrarToken(filaA.refreshTokenCifrado ?? "", { idNegocio: idNegocioA, campo: "refresh" })).toContain(
        "TG-rotado-211-",
      );
      expect(descifrarToken(filaB.refreshTokenCifrado ?? "", { idNegocio: idNegocioB, campo: "refresh" })).toContain(
        "TG-rotado-222-",
      );
    });

    it("el REVOCADA persistido tras una renovación rechazada sobrevive al error 503 y no se vuelve a llamar a Mercado Pago (NEG-023)", async () => {
      const idNegocio = await nuevoNegocioConectado("311");
      refrescarOAuth.mockReset();
      refrescarOAuth.mockRejectedValue(
        Object.assign(new Error("invalid_grant"), { status: 400 }),
      );

      const error: unknown = await servicio.obtenerCliente(idNegocio).catch((e: unknown) => e);

      expect(error).toBeInstanceOf(SinConexionMercadoPagoError);
      const fila = await leerFila(idNegocio);
      expect(fila.estado).toBe("REVOCADA");
      expect(fila.accessTokenCifrado).toBeNull();
      expect(fila.refreshTokenCifrado).toBeNull();
      expect(fila.venceEn).toBeNull();
      expect(fila.ultimoError).toBe("renovacion_rechazada");
      expect(fila.mpUserId).toBe("311");

      const otra: unknown = await servicio.obtenerCliente(idNegocio).catch((e: unknown) => e);

      expect(otra).toBeInstanceOf(SinConexionMercadoPagoError);
      expect(refrescarOAuth).toHaveBeenCalledTimes(1);
    });

    it("una falla transitoria deja los tokens y el estado intactos y registra renovacion_fallida", async () => {
      const idNegocio = await nuevoNegocioConectado("411");
      const antes = await leerFila(idNegocio);
      refrescarOAuth.mockReset();
      refrescarOAuth.mockRejectedValue(new Error("ECONNRESET"));

      const error: unknown = await servicio.obtenerCliente(idNegocio).catch((e: unknown) => e);

      expect(error).toMatchObject({ statusCode: 502 });
      const despues = await leerFila(idNegocio);
      expect(despues.estado).toBe("CONECTADA");
      expect(despues.accessTokenCifrado).toBe(antes.accessTokenCifrado);
      expect(despues.refreshTokenCifrado).toBe(antes.refreshTokenCifrado);
      expect(despues.ultimoError).toBe("renovacion_fallida");
    });

    it("un negocio inactivo con el token vencido renueva y guarda los dos tokens nuevos (NEG-022)", async () => {
      const idNegocio = await nuevoNegocioConectado("511", false);

      const { cliente } = await servicio.obtenerCliente(idNegocio);

      expect(refrescarOAuth).toHaveBeenCalledTimes(1);
      expect(cliente.accessToken).toBe("APP_USR-nuevo-511-1");
      const fila = await leerFila(idNegocio);
      expect(fila.estado).toBe("CONECTADA");
      expect(descifrarToken(fila.accessTokenCifrado ?? "", { idNegocio, campo: "access" })).toBe(
        "APP_USR-nuevo-511-1",
      );
      expect(descifrarToken(fila.refreshTokenCifrado ?? "", { idNegocio, campo: "refresh" })).toBe(
        "TG-rotado-511-1",
      );
      expect(fila.renovadoEn).not.toBeNull();
    });

    it("desconectar espera la renovación en curso y deja la fila DESCONECTADA sin tokens", async () => {
      const idNegocio = await nuevoNegocioConectado("611");

      const renovacion = servicio.obtenerCliente(idNegocio);
      await esperar(DEMORA_DE_MERCADO_PAGO_MS / 3);
      const estado = await servicio.desconectar(idNegocio);
      await renovacion;

      expect(estado).toEqual({
        conectado: false,
        estado: "DESCONECTADA",
        mpUserId: null,
        conectadoEn: null,
      });
      const fila = await leerFila(idNegocio);
      expect(fila.estado).toBe("DESCONECTADA");
      expect(fila.accessTokenCifrado).toBeNull();
      expect(fila.refreshTokenCifrado).toBeNull();
      expect(fila.venceEn).toBeNull();
    });
  },
);
