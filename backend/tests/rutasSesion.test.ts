import { randomUUID } from "node:crypto";
import type { Express } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { renovar, cerrar, crearSesion, buscarUsuario, crearUsuario, bloquearUsuario } = vi.hoisted(
  () => ({
    renovar: vi.fn(),
    cerrar: vi.fn(),
    crearSesion: vi.fn(),
    buscarUsuario: vi.fn(),
    crearUsuario: vi.fn(),
    bloquearUsuario: vi.fn(),
  }),
);

vi.mock("../src/core/config/prisma.js", () => {
  const cliente = { user: { findUnique: buscarUsuario, create: crearUsuario } };
  return {
    prisma: {
      ...cliente,
      $transaction: <T>(operacion: (transaccion: typeof cliente) => Promise<T>) => operacion(cliente),
    },
  };
});

vi.mock("../src/modules/auth/bloqueoUsuario.js", () => ({ bloquearUsuario }));

vi.mock("../src/modules/auth/sesion.service.js", () => ({
  OPCIONES_DE_TRANSACCION: { maxWait: 5000, timeout: 10000 },
  SesionService: class {
    renovar = renovar;
    cerrar = cerrar;
    crearSesion = crearSesion;
  },
}));

const RUTA_RENOVACION = "/api/v1/auth/refresh";
const RUTA_CIERRE = "/api/v1/auth/logout";
const RUTA_INGRESO = "/api/v1/auth/login";
const MENSAJE_DE_RECHAZO = "La sesión no es válida. Iniciá sesión de nuevo.";
const TOKEN = "t".repeat(43);

let app: Express;
let rechazo: () => Error;

const emitida = {
  user: {
    id: randomUUID(),
    email: "jugador@example.com",
    firstName: "Jugador",
    lastName: "Uno",
    role: "JUGADOR",
  },
  accessToken: "token-de-acceso",
  refreshToken: "r".repeat(43),
};

const enviarJsonCrudo = (ruta: string, cuerpo: string) =>
  request(app).post(ruta).set("Content-Type", "application/json").send(cuerpo);

describe("Rutas de renovación y cierre de la sesión", () => {
  beforeEach(async () => {
    // Una aplicación nueva por caso: el contador del limitador no se arrastra entre pruebas.
    vi.resetModules();
    renovar.mockReset();
    cerrar.mockReset();
    cerrar.mockResolvedValue(undefined);
    app = (await import("../src/app.js")).default;
    const { UnauthorizedError } = await import("../src/core/errors/AppError.js");
    rechazo = () => new UnauthorizedError(MENSAJE_DE_RECHAZO);
  });

  describe("POST /auth/refresh (AUT-017)", () => {
    it("responde 200 con el usuario y los dos tokens sin exigir Authorization", async () => {
      renovar.mockResolvedValue(emitida);

      const respuesta = await request(app).post(RUTA_RENOVACION).send({ refreshToken: TOKEN });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toStrictEqual(emitida);
      expect(renovar).toHaveBeenCalledWith(TOKEN);
    });

    it.each([
      ["sin refreshToken", {}],
      ["con refreshToken vacío", { refreshToken: "" }],
      ["con refreshToken numérico", { refreshToken: 123 }],
      ["con refreshToken nulo", { refreshToken: null }],
    ])("responde 400 con la lista errors %s", async (_caso, cuerpo) => {
      const respuesta = await request(app).post(RUTA_RENOVACION).send(cuerpo);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([
        expect.objectContaining({ field: "refreshToken" }),
      ]);
      expect(renovar).not.toHaveBeenCalled();
    });

    it("responde 400 con la lista errors sin cuerpo", async () => {
      const respuesta = await request(app).post(RUTA_RENOVACION);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toHaveLength(1);
      expect(renovar).not.toHaveBeenCalled();
    });

    it.each([TOKEN, "no-es-un-token", "   "])(
      "responde 401 con un único detalle ante el texto rechazado %j",
      async (refreshToken) => {
        renovar.mockRejectedValue(rechazo());

        const respuesta = await request(app).post(RUTA_RENOVACION).send({ refreshToken });

        expect(respuesta.status).toBe(401);
        expect(respuesta.body.detail).toBe(MENSAJE_DE_RECHAZO);
        expect(renovar).toHaveBeenCalledWith(refreshToken);
      },
    );
  });

  describe("cupo de renovaciones de la sesión (AUT-028)", () => {
    it("responde 429 con el detalle cuando el servicio rechaza por el cupo", async () => {
      const { AppError } = await import("../src/core/errors/AppError.js");
      renovar.mockRejectedValue(new AppError("Demasiados intentos. Probá de nuevo más tarde.", 429));

      const respuesta = await request(app).post(RUTA_RENOVACION).send({ refreshToken: TOKEN });

      expect(respuesta.status).toBe(429);
      expect(respuesta.body.detail).toBe("Demasiados intentos. Probá de nuevo más tarde.");
      expect(renovar).toHaveBeenCalledWith(TOKEN);
    });
  });

  describe("POST /auth/logout (AUT-022)", () => {
    it("responde 204 sin cuerpo y cierra la sesión del token, sin exigir Authorization", async () => {
      const respuesta = await request(app).post(RUTA_CIERRE).send({ refreshToken: TOKEN });

      expect(respuesta.status).toBe(204);
      expect(respuesta.text).toBe("");
      expect(cerrar).toHaveBeenCalledExactlyOnceWith(TOKEN);
    });

    it.each([
      ["vacío", {}],
      ["con refreshToken numérico", { refreshToken: 123 }],
      ["con refreshToken vacío", { refreshToken: "" }],
      ["con refreshToken de otro formato", { refreshToken: "corto" }],
    ])("responde 204 sin llamar al servicio con un cuerpo %s", async (_caso, cuerpo) => {
      const respuesta = await request(app).post(RUTA_CIERRE).send(cuerpo);

      expect(respuesta.status).toBe(204);
      expect(cerrar).not.toHaveBeenCalled();
    });

    it("responde 204 sin llamar al servicio sin cuerpo", async () => {
      const respuesta = await request(app).post(RUTA_CIERRE);

      expect(respuesta.status).toBe(204);
      expect(cerrar).not.toHaveBeenCalled();
    });

    it("responde 204 sin llamar al servicio con otro tipo de contenido", async () => {
      const respuesta = await request(app)
        .post(RUTA_CIERRE)
        .set("Content-Type", "text/plain")
        .send(TOKEN);

      expect(respuesta.status).toBe(204);
      expect(cerrar).not.toHaveBeenCalled();
    });

    it.each([
      ["no es JSON válido", "{no-json"],
      ["es demasiado grande", JSON.stringify({ refreshToken: "x".repeat(200_000) })],
    ])("responde 204 sin cuerpo si el cuerpo %s", async (_caso, cuerpo) => {
      const respuesta = await enviarJsonCrudo(RUTA_CIERRE, cuerpo);

      expect(respuesta.status).toBe(204);
      expect(respuesta.text).toBe("");
      expect(cerrar).not.toHaveBeenCalled();
    });

    it("absorbe el JSON inválido también con barra final y mayúsculas, como acepta la ruta", async () => {
      const respuesta = await enviarJsonCrudo("/api/v1/auth/LOGOUT/", "{no-json");

      expect(respuesta.status).toBe(204);
    });

    it("una falla del servicio sigue respondiendo 500", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      cerrar.mockRejectedValue(new Error("base caída"));

      const respuesta = await request(app).post(RUTA_CIERRE).send({ refreshToken: TOKEN });

      expect(respuesta.status).toBe(500);
    });

    it.each([RUTA_INGRESO, RUTA_RENOVACION])(
      "un JSON inválido en %s sigue siendo un error",
      async (ruta) => {
        vi.spyOn(console, "error").mockImplementation(() => undefined);

        const respuesta = await enviarJsonCrudo(ruta, "{no-json");

        expect(respuesta.status).toBe(400);
      },
    );
  });

  describe("registro e inicio de sesión (AUT-001, AUT-004)", () => {
    const CONTRASENA = "ClaveSegura123";
    const usuario = { ...emitida.user, negocioId: null };

    beforeEach(() => {
      vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
      buscarUsuario.mockReset();
      crearUsuario.mockReset();
      crearSesion.mockReset();
      crearSesion.mockResolvedValue(emitida.refreshToken);
      // Sin cambios concurrentes: bajo el bloqueo se lee el mismo hash que al verificar.
      bloquearUsuario.mockReset();
      bloquearUsuario.mockImplementation(async () => {
        const hallado = await buscarUsuario.mock.results.at(-1)?.value;
        return hallado ? { passwordHash: hallado.passwordHash, activo: true } : null;
      });
    });

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    it("el registro responde 201 con refreshToken y no deja fijar el rol ni el negocio", async () => {
      buscarUsuario.mockResolvedValue(null);
      crearUsuario.mockResolvedValue(usuario);

      const respuesta = await request(app).post("/api/v1/auth/register").send({
        email: usuario.email,
        password: CONTRASENA,
        firstName: usuario.firstName,
        lastName: usuario.lastName,
        phone: "5491155551234",
        role: "SUPER_ADMIN",
        negocioId: randomUUID(),
      });

      expect(respuesta.status).toBe(201);
      expect(respuesta.body).toStrictEqual({
        user: emitida.user,
        accessToken: expect.any(String),
        refreshToken: emitida.refreshToken,
      });
      expect(crearUsuario.mock.calls[0][0].data.role).toBe("JUGADOR");
      expect(crearUsuario.mock.calls[0][0].data).not.toHaveProperty("negocioId");
      expect(crearSesion).toHaveBeenCalledExactlyOnceWith(expect.anything(), usuario.id);
    });

    it("el inicio de sesión responde 200 con refreshToken", async () => {
      const { hashPassword } = await import("../src/core/config/security.js");
      buscarUsuario.mockResolvedValue({ ...usuario, passwordHash: await hashPassword(CONTRASENA) });

      const respuesta = await request(app)
        .post(RUTA_INGRESO)
        .send({ email: usuario.email, password: CONTRASENA });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toStrictEqual({
        user: emitida.user,
        accessToken: expect.any(String),
        refreshToken: emitida.refreshToken,
      });
      expect(crearSesion).toHaveBeenCalledExactlyOnceWith(expect.anything(), usuario.id);
    });

    it("si el hash cambió antes del bloqueo responde 401, sin sesión ni token (AUT-035)", async () => {
      const { hashPassword } = await import("../src/core/config/security.js");
      const { default: jwt } = await import("jsonwebtoken");
      const firmar = vi.spyOn(jwt, "sign");
      buscarUsuario.mockResolvedValue({ ...usuario, passwordHash: await hashPassword(CONTRASENA) });
      bloquearUsuario.mockResolvedValue({ passwordHash: "hash-de-otra-contrasena", activo: true });

      const respuesta = await request(app)
        .post(RUTA_INGRESO)
        .send({ email: usuario.email, password: CONTRASENA });

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.detail).toBe("Credenciales inválidas");
      expect(respuesta.body).not.toHaveProperty("accessToken");
      expect(bloquearUsuario).toHaveBeenCalledExactlyOnceWith(expect.anything(), usuario.id);
      expect(crearSesion).not.toHaveBeenCalled();
      expect(firmar).not.toHaveBeenCalled();
      firmar.mockRestore();
    });
  });

  describe("límite de renovaciones fallidas (AUT-023, AUT-010)", () => {
    const renovarConToken = () => request(app).post(RUTA_RENOVACION).send({ refreshToken: TOKEN });

    afterEach(() => {
      vi.unstubAllEnvs();
    });

    const agotarLimite = async (): Promise<void> => {
      renovar.mockRejectedValue(rechazo());
      for (let intento = 0; intento < 30; intento += 1) {
        expect((await renovarConToken()).status).toBe(401);
      }
    };

    it("responde 429 en el fallo 31", async () => {
      await agotarLimite();

      const respuesta = await renovarConToken();

      expect(respuesta.status).toBe(429);
      expect(respuesta.body.detail).toBe("Demasiados intentos. Probá de nuevo más tarde.");
      expect(renovar).toHaveBeenCalledTimes(30);
    });

    it("las renovaciones exitosas no cuentan", async () => {
      renovar.mockResolvedValue(emitida);
      for (let intento = 0; intento < 35; intento += 1) {
        await renovarConToken();
      }

      expect((await renovarConToken()).status).toBe(200);
    });

    it("las respuestas 429 del cupo por sesión cuentan como fallos y la siguiente la corta el limitador", async () => {
      const { AppError } = await import("../src/core/errors/AppError.js");
      const mensaje = "Demasiados intentos. Probá de nuevo más tarde.";
      renovar.mockRejectedValue(new AppError(mensaje, 429));
      for (let intento = 0; intento < 30; intento += 1) {
        const respuesta = await renovarConToken();
        expect(respuesta.status).toBe(429);
        expect(respuesta.body.detail).toBe(mensaje);
      }

      const respuesta = await renovarConToken();

      expect(respuesta.status).toBe(429);
      expect(respuesta.body.detail).toBe(mensaje);
      // Los dos textos son idénticos: solo la cantidad de llamadas dice quién cortó la 31.
      expect(renovar).toHaveBeenCalledTimes(30);
    });

    it("con el límite agotado el ingreso correcto sigue disponible (contadores separados)", async () => {
      vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
      const { hashPassword } = await import("../src/core/config/security.js");
      const contrasena = "ClaveSegura123";
      const usuario = { ...emitida.user, negocioId: null };
      buscarUsuario.mockReset();
      const passwordHash = await hashPassword(contrasena);
      buscarUsuario.mockResolvedValue({ ...usuario, passwordHash });
      bloquearUsuario.mockResolvedValue({ passwordHash, activo: true });
      crearSesion.mockReset();
      crearSesion.mockResolvedValue(emitida.refreshToken);
      await agotarLimite();

      const ingreso = await request(app)
        .post(RUTA_INGRESO)
        .send({ email: usuario.email, password: contrasena });

      expect(ingreso.status).toBe(200);
      expect(crearSesion).toHaveBeenCalledTimes(1);
    });

    it("el cierre de sesión no tiene límite", async () => {
      await agotarLimite();

      const respuesta = await request(app).post(RUTA_CIERRE).send({ refreshToken: TOKEN });

      expect(respuesta.status).toBe(204);
    });
  });
});
