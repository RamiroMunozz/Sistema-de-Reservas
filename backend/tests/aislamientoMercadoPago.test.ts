import { createHash, randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { descifrarToken } from "../src/core/config/cifrado.js";
import { prisma } from "../src/core/config/prisma.js";
import type { TokensMercadoPago } from "../src/core/integraciones/mercadoPago.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  crearStateDePrueba,
} from "./ayudantes/negociosDePrueba.js";

const { canjearCodigo } = vi.hoisted(() => ({ canjearCodigo: vi.fn() }));

// Solo se simula la red del canje del code: el servicio OAuth, el de conexión, el cifrado, la URL de
// autorización y la base son los reales.
vi.mock("../src/core/integraciones/mercadoPago.js", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()),
  canjearCodigo,
}));

const { default: app } = await import("../src/app.js");
const { ConexionMercadoPagoService } = await import(
  "../src/modules/mercadopago/conexionMercadoPago.service.js"
);
const { OAuthMercadoPagoService } = await import(
  "../src/modules/mercadopago/oauthMercadoPago.service.js"
);

// Solo corre contra una base descartable con la migración 20261130120000_conexion_mercadopago aplicada:
// escribe y borra filas de los negocios que crea.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

const FRONTEND_URL = "https://panel.ejemplo.test";
const SECRETO_JWT = "secreto_de_prueba";

const tokensDe = (cuenta: string, variante = "1"): TokensMercadoPago => ({
  accessToken: `APP_USR-acceso-${cuenta}-${variante}`,
  refreshToken: `TG-refresco-${cuenta}-${variante}`,
  mpUserId: cuenta,
  expiraEnSegundos: 15552000,
});

const stateDe = (urlAutorizacion: string): string => {
  const state = new URL(urlAutorizacion).searchParams.get("state");

  if (!state) {
    throw new Error("La URL de autorización no lleva state.");
  }

  return state;
};

const esperar = (ms: number): Promise<void> =>
  new Promise<void>((resolver) => setTimeout(resolver, ms));

// Señal manual: fija el orden de dos pedidos concurrentes sin depender de tiempos.
const crearSenal = (): { senal: Promise<void>; avisar: () => void } => {
  let avisar: () => void = () => undefined;
  const senal = new Promise<void>((resolver) => {
    avisar = resolver;
  });

  return { senal, avisar };
};

// El plazo hace que la prueba falle con un mensaje claro, en lugar de colgarse, si no hay canje.
const esperarElCanje = (canjeEnCurso: Promise<void>): Promise<void> =>
  Promise.race([
    canjeEnCurso,
    esperar(5000).then(() => {
      throw new Error("El callback no llegó a canjear el code en 5 segundos.");
    }),
  ]);

describe.skipIf(!URL_BASE_DE_PRUEBA)(
  "Aislamiento de la conexión de Mercado Pago entre negocios (base descartable)",
  () => {
    const conexion = new ConexionMercadoPagoService();
    const oauth = new OAuthMercadoPagoService();
    const idsNegocios: string[] = [];

    const nuevoNegocio = async (): Promise<string> => {
      const negocio = await crearNegocioDePrueba();
      idsNegocios.push(negocio.id);

      return negocio.id;
    };

    const leerFila = (idNegocio: string) =>
      prisma.conexionMercadoPago.findUniqueOrThrow({ where: { negocioId: idNegocio } });

    // Inicia la conexión y devuelve el state (lo único que el navegador del dueño ve de él).
    const iniciar = async (idNegocio: string): Promise<string> =>
      stateDe((await oauth.iniciarConexion(idNegocio)).urlAutorizacion);

    // Guardar consume un state (NEG-017): estas pruebas lo crean, salvo las que miran el callback.
    const guardar = async (idNegocio: string, tokens: TokensMercadoPago): Promise<void> =>
      conexion.guardarConexion(idNegocio, tokens, new Date(), await crearStateDePrueba(idNegocio));

    beforeAll(() => {
      vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", randomBytes(32).toString("base64"));
      vi.stubEnv("MERCADOPAGO_CLIENT_ID", "app-prueba");
      vi.stubEnv("MERCADOPAGO_CLIENT_SECRET", "secreto-de-la-aplicacion-de-prueba");
      vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "secreto-del-webhook-de-prueba");
      vi.stubEnv("BACKEND_URL", "https://api.ejemplo.test");
      vi.stubEnv("FRONTEND_URL", FRONTEND_URL);
      vi.stubEnv("JWT_SECRET", SECRETO_JWT);
      vi.spyOn(console, "warn").mockImplementation(() => undefined);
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
      canjearCodigo.mockReset();
    });

    it("dos callbacks simultáneos cuyos canjes prosperan: solo uno guarda la conexión (NEG-017)", async () => {
      const idNegocio = await nuevoNegocio();
      const state = await iniciar(idNegocio);
      const barrera = crearSenal();
      let canjes = 0;
      // Cada code devuelve su propia cuenta: un segundo guardado quedaría registrado como cambio de cuenta.
      canjearCodigo.mockImplementation(async (code: string) => {
        canjes += 1;

        if (canjes === 2) {
          barrera.avisar();
        }

        // La barrera se abre sola a los 2 s para que la prueba falle en las aserciones y no se cuelgue.
        await Promise.race([barrera.senal, esperar(2000)]);

        return tokensDe(code === "codigo-1" ? "701" : "702");
      });
      const avisos = vi.mocked(console.warn);
      avisos.mockClear();

      const resultados = await Promise.allSettled([
        oauth.procesarCallback({ state, code: "codigo-1" }),
        oauth.procesarCallback({ state, code: "codigo-2" }),
      ]);

      expect(
        resultados.map((r) => (r.status === "fulfilled" ? r.value : "rechazado")).sort(),
      ).toEqual(["conectado", "error"]);
      expect(canjearCodigo).toHaveBeenCalledTimes(2);
      expect(await prisma.conexionMercadoPago.count({ where: { negocioId: idNegocio } })).toBe(1);
      expect(await prisma.estadoOAuthMercadoPago.count({ where: { negocioId: idNegocio } })).toBe(0);
      expect(avisos.mock.calls.join("\n")).not.toContain("cambió de cuenta");
    });

    it("una desconexión durante un callback en curso prevalece: no se guarda la conexión (NEG-017, NEG-019)", async () => {
      const idNegocio = await nuevoNegocio();
      await guardar(idNegocio, tokensDe("711", "previa"));
      const state = await iniciar(idNegocio);
      const canjeEnCurso = crearSenal();
      const soltarCanje = crearSenal();
      canjearCodigo.mockImplementation(async () => {
        canjeEnCurso.avisar();
        await soltarCanje.senal;

        return tokensDe("711", "del-callback");
      });
      const avisos = vi.mocked(console.warn);
      const errores = vi.mocked(console.error);
      avisos.mockClear();
      errores.mockClear();

      const callback = oauth.procesarCallback({ state, code: "codigo-en-vuelo" });
      await esperarElCanje(canjeEnCurso.senal);
      await conexion.desconectar(idNegocio);
      soltarCanje.avisar();

      expect(await callback).toBe("error");
      expect(await leerFila(idNegocio)).toMatchObject({
        estado: "DESCONECTADA",
        accessTokenCifrado: null,
        refreshTokenCifrado: null,
        venceEn: null,
      });
      expect(await prisma.estadoOAuthMercadoPago.count({ where: { negocioId: idNegocio } })).toBe(0);
      const registro = [...avisos.mock.calls, ...errores.mock.calls].join("\n");
      expect(registro).toContain(idNegocio);
      for (const secreto of ["codigo-en-vuelo", state, "APP_USR", "TG-refresco"]) {
        expect(registro).not.toContain(secreto);
      }
    });

    it("si el canje rechazado termina antes de que el otro guarde, ninguno conecta (NEG-017)", async () => {
      const idNegocio = await nuevoNegocio();
      const state = await iniciar(idNegocio);
      const canjeEnCurso = crearSenal();
      const soltarCanje = crearSenal();
      // El primer canje prospera, pero espera; el segundo, con el mismo code, Mercado Pago lo rechaza.
      canjearCodigo
        .mockImplementationOnce(async () => {
          canjeEnCurso.avisar();
          await soltarCanje.senal;

          return tokensDe("712");
        })
        .mockRejectedValueOnce(new Error("invalid_grant"));

      const aceptado = oauth.procesarCallback({ state, code: "codigo-repetido" });
      await esperarElCanje(canjeEnCurso.senal);
      const rechazado = await oauth.procesarCallback({ state, code: "codigo-repetido" });
      soltarCanje.avisar();

      expect([rechazado, await aceptado]).toEqual(["error", "error"]);
      expect(canjearCodigo).toHaveBeenCalledTimes(2);
      expect(await prisma.conexionMercadoPago.count({ where: { negocioId: idNegocio } })).toBe(0);
      expect(await prisma.estadoOAuthMercadoPago.count({ where: { negocioId: idNegocio } })).toBe(0);
    });

    it("un state que vence durante el canje y es purgado por otro inicio no guarda la conexión (NEG-017)", async () => {
      const idNegocio = await nuevoNegocio();
      const idOtroNegocio = await nuevoNegocio();
      const state = await iniciar(idNegocio);
      const canjeEnCurso = crearSenal();
      const soltarCanje = crearSenal();
      canjearCodigo.mockImplementation(async () => {
        canjeEnCurso.avisar();
        await soltarCanje.senal;

        return tokensDe("713");
      });

      const callback = oauth.procesarCallback({ state, code: "codigo-lento" });
      await esperarElCanje(canjeEnCurso.senal);
      // El paso del tiempo se simula en la fila: ya se validó como vigente.
      await prisma.estadoOAuthMercadoPago.updateMany({
        where: { negocioId: idNegocio },
        data: { venceEn: new Date(Date.now() - 1000) },
      });
      await iniciar(idOtroNegocio);
      expect(await prisma.estadoOAuthMercadoPago.count({ where: { negocioId: idNegocio } })).toBe(0);
      soltarCanje.avisar();

      expect(await callback).toBe("error");
      expect(await prisma.conexionMercadoPago.count({ where: { negocioId: idNegocio } })).toBe(0);
    });

    it("desconectar A descarta sus state pendientes y no toca los de B (NEG-019)", async () => {
      const idNegocioA = await nuevoNegocio();
      const idNegocioB = await nuevoNegocio();
      const idsDeStates = async (idNegocio: string): Promise<string[]> => {
        const filas = await prisma.estadoOAuthMercadoPago.findMany({
          where: { negocioId: idNegocio },
          select: { id: true },
        });

        return filas.map(({ id }) => id).sort();
      };
      await iniciar(idNegocioA);
      await iniciar(idNegocioA);
      await iniciar(idNegocioB);
      await iniciar(idNegocioB);
      const statesDeB = await idsDeStates(idNegocioB);
      expect(statesDeB).toHaveLength(2);
      expect(await idsDeStates(idNegocioA)).toHaveLength(2);

      await conexion.desconectar(idNegocioA);

      expect(await idsDeStates(idNegocioA)).toEqual([]);
      expect(await idsDeStates(idNegocioB)).toEqual(statesDeB);
    });

    it("el sexto inicio deja los 5 state más nuevos del negocio y no toca otro negocio (NEG-015)", async () => {
      const idNegocioA = await nuevoNegocio();
      const idNegocioB = await nuevoNegocio();
      const hashDe = (state: string): string => createHash("sha256").update(state).digest("hex");
      const hashesGuardados = async (idNegocio: string): Promise<string[]> => {
        const filas = await prisma.estadoOAuthMercadoPago.findMany({
          where: { negocioId: idNegocio },
          select: { hashEstado: true },
        });

        return filas.map(({ hashEstado }) => hashEstado).sort();
      };
      // La pausa separa las fechas de creación, que se guardan con precisión de milisegundos.
      const iniciarVarias = async (idNegocio: string, veces: number): Promise<string[]> => {
        const states: string[] = [];

        for (let intento = 0; intento < veces; intento += 1) {
          states.push(await iniciar(idNegocio));
          await esperar(5);
        }

        return states;
      };
      const statesDeB = await iniciarVarias(idNegocioB, 3);
      const statesDeA = await iniciarVarias(idNegocioA, 5);
      expect(await hashesGuardados(idNegocioA)).toEqual(statesDeA.map(hashDe).sort());

      const sexto = await iniciar(idNegocioA);

      expect(await hashesGuardados(idNegocioA)).toEqual(
        [...statesDeA.slice(1), sexto].map(hashDe).sort(),
      );
      expect(await hashesGuardados(idNegocioB)).toEqual(statesDeB.map(hashDe).sort());
      await expect(
        oauth.procesarCallback({ state: statesDeA[0], code: "codigo-descartado" }),
      ).rejects.toMatchObject({ statusCode: 400 });
      expect(canjearCodigo).not.toHaveBeenCalled();
    });

    it("un state ya usado responde 400 y la conexión no cambia", async () => {
      const idNegocio = await nuevoNegocio();
      const state = await iniciar(idNegocio);
      canjearCodigo.mockResolvedValue(tokensDe("702"));
      await oauth.procesarCallback({ state, code: "codigo-1" });
      const antes = await leerFila(idNegocio);

      await expect(oauth.procesarCallback({ state, code: "codigo-2" })).rejects.toMatchObject({
        statusCode: 400,
      });

      expect(canjearCodigo).toHaveBeenCalledTimes(1);
      expect((await leerFila(idNegocio)).accessTokenCifrado).toBe(antes.accessTokenCifrado);
    });

    it("la base guarda solo el hash del state, con el negocio y un vencimiento", async () => {
      const idNegocio = await nuevoNegocio();
      const state = await iniciar(idNegocio);

      const filas = await prisma.estadoOAuthMercadoPago.findMany({ where: { negocioId: idNegocio } });

      expect(filas).toHaveLength(1);
      expect(filas[0].hashEstado).toBe(createHash("sha256").update(state).digest("hex"));
      expect(JSON.stringify(filas)).not.toContain(state);
      expect(filas[0].venceEn.getTime()).toBeGreaterThan(Date.now());
    });

    it("el state de A conecta A aunque lo use el dueño de B: el negocio sale de la fila del state (NEG-016)", async () => {
      const idNegocioA = await nuevoNegocio();
      const idNegocioB = await nuevoNegocio();
      const stateDeA = await iniciar(idNegocioA);
      await iniciar(idNegocioB);
      canjearCodigo.mockResolvedValue(tokensDe("703"));

      // El callback no pide autenticación ni lee un negocio del pedido: la sesión de B no cambia nada.
      const respuesta = await request(app)
        .get(`/api/v1/mercadopago/callback?state=${stateDeA}&code=codigo-de-a`)
        .set("Authorization", "Bearer token-de-otro-negocio");

      expect(respuesta.status).toBe(302);
      expect(respuesta.headers.location).toBe(`${FRONTEND_URL}/admin?mercadopago=conectado`);
      expect((await leerFila(idNegocioA)).estado).toBe("CONECTADA");
      expect(await prisma.conexionMercadoPago.count({ where: { negocioId: idNegocioB } })).toBe(0);
      // El state de B sigue sin consumir.
      expect(await prisma.estadoOAuthMercadoPago.count({ where: { negocioId: idNegocioB } })).toBe(1);
    });

    it("consultar y desconectar A no toca B (NEG-018, NEG-019)", async () => {
      const idNegocioA = await nuevoNegocio();
      const idNegocioB = await nuevoNegocio();
      await guardar(idNegocioB, tokensDe("704"));
      const filaDeB = await leerFila(idNegocioB);

      expect(await conexion.consultarEstado(idNegocioA)).toEqual({
        conectado: false,
        estado: "DESCONECTADA",
        mpUserId: null,
        conectadoEn: null,
      });

      await guardar(idNegocioA, tokensDe("705"));
      const estadoDeA = await conexion.desconectar(idNegocioA);

      expect(estadoDeA.estado).toBe("DESCONECTADA");
      expect((await leerFila(idNegocioA)).accessTokenCifrado).toBeNull();
      const despuesDeB = await leerFila(idNegocioB);
      expect(despuesDeB.estado).toBe("CONECTADA");
      expect(despuesDeB.accessTokenCifrado).toBe(filaDeB.accessTokenCifrado);
      expect((await conexion.consultarEstado(idNegocioB)).mpUserId).toBe("704");
    });

    it("A y B conectados con el mismo mpUserId se guardan sin error y con tokens distintos (NEG-013, D12)", async () => {
      const idNegocioA = await nuevoNegocio();
      const idNegocioB = await nuevoNegocio();

      await guardar(idNegocioA, tokensDe("706", "a"));
      await guardar(idNegocioB, tokensDe("706", "b"));

      const filaA = await leerFila(idNegocioA);
      const filaB = await leerFila(idNegocioB);

      expect(filaA.mpUserId).toBe("706");
      expect(filaB.mpUserId).toBe("706");
      expect(filaA.accessTokenCifrado).not.toBe(filaB.accessTokenCifrado);
      expect(descifrarToken(filaA.accessTokenCifrado ?? "", { idNegocio: idNegocioA, campo: "access" })).toBe(
        "APP_USR-acceso-706-a",
      );
      expect(descifrarToken(filaB.accessTokenCifrado ?? "", { idNegocio: idNegocioB, campo: "access" })).toBe(
        "APP_USR-acceso-706-b",
      );
    });

    it("el valor guardado no contiene el token en claro (NEG-014)", async () => {
      const idNegocio = await nuevoNegocio();
      const tokens = tokensDe("707");

      await guardar(idNegocio, tokens);
      const fila = await leerFila(idNegocio);

      expect(fila.accessTokenCifrado).toMatch(/^v1\./);
      expect(fila.refreshTokenCifrado).toMatch(/^v1\./);
      expect(JSON.stringify(fila)).not.toContain(tokens.accessToken);
      expect(JSON.stringify(fila)).not.toContain(tokens.refreshToken);
    });

    it("un access token copiado a la fila de B, o a la columna del refresh token, no se descifra (NEG-014)", async () => {
      const idNegocioA = await nuevoNegocio();
      const idNegocioB = await nuevoNegocio();
      await guardar(idNegocioA, tokensDe("708"));
      await guardar(idNegocioB, tokensDe("709"));
      const filaDeA = await leerFila(idNegocioA);

      // Copiado de la fila de A a la de B.
      expect(() =>
        descifrarToken(filaDeA.accessTokenCifrado ?? "", { idNegocio: idNegocioB, campo: "access" }),
      ).toThrow();
      await prisma.conexionMercadoPago.update({
        where: { negocioId: idNegocioB },
        data: { accessTokenCifrado: filaDeA.accessTokenCifrado },
      });
      await expect(conexion.obtenerCliente(idNegocioB)).rejects.toMatchObject({ statusCode: 502 });

      // Puesto en la columna del refresh token de su propio negocio.
      expect(() =>
        descifrarToken(filaDeA.accessTokenCifrado ?? "", { idNegocio: idNegocioA, campo: "refresh" }),
      ).toThrow();
    });

    it("reconectar estando CONECTADA con otra cuenta deja una sola fila con los datos nuevos (NEG-020, D11)", async () => {
      const idNegocio = await nuevoNegocio();
      await guardar(idNegocio, tokensDe("111", "viejo"));
      const avisos = vi.mocked(console.warn);
      avisos.mockClear();

      await guardar(idNegocio, tokensDe("222", "nuevo"));

      expect(await prisma.conexionMercadoPago.count({ where: { negocioId: idNegocio } })).toBe(1);
      const fila = await leerFila(idNegocio);
      expect(fila.mpUserId).toBe("222");
      expect(
        descifrarToken(fila.accessTokenCifrado ?? "", { idNegocio, campo: "access" }),
      ).toBe("APP_USR-acceso-222-nuevo");
      const registro = avisos.mock.calls.map((llamada) => llamada.join(" ")).join("\n");
      expect(registro).toContain("111 → 222");
      expect(registro).not.toContain("APP_USR");
      expect(registro).not.toContain("TG-refresco");
    });

    it("una conexión REVOCADA se reconecta y se limpia el último error (NEG-020)", async () => {
      const idNegocio = await nuevoNegocio();
      await guardar(idNegocio, tokensDe("710"));
      await prisma.conexionMercadoPago.update({
        where: { negocioId: idNegocio },
        data: {
          estado: "REVOCADA",
          accessTokenCifrado: null,
          refreshTokenCifrado: null,
          venceEn: null,
          ultimoError: "renovacion_rechazada",
        },
      });
      expect((await conexion.consultarEstado(idNegocio)).estado).toBe("REVOCADA");
      const state = await iniciar(idNegocio);
      canjearCodigo.mockResolvedValue(tokensDe("710", "reconectado"));

      const resultado = await oauth.procesarCallback({ state, code: "codigo-1" });

      expect(resultado).toBe("conectado");
      const fila = await leerFila(idNegocio);
      expect(fila.estado).toBe("CONECTADA");
      expect(fila.ultimoError).toBeNull();
      expect(await prisma.conexionMercadoPago.count({ where: { negocioId: idNegocio } })).toBe(1);
    });
  },
);
