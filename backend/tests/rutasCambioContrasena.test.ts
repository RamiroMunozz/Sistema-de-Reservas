import { randomUUID } from "node:crypto";
import express, { type ErrorRequestHandler, type Express } from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ID_NEGOCIO_DE_PRUEBA, cuentaDeDuenoActivo } from "./ayudantes/tokens.js";

// Ruta del cambio de contraseña y su límite por usuario (AUT-034, AUT-036), sin base: el servicio
// del cambio se reemplaza, así que acá solo se prueba lo que hace la petición HTTP.
const { cambiar, buscarUsuario, editarUsuario, renovar } = vi.hoisted(() => ({
  cambiar: vi.fn(),
  buscarUsuario: vi.fn(),
  editarUsuario: vi.fn(),
  renovar: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  // `PATCH /perfil` escribe en una transacción que primero bloquea una cuenta activa (AUT-033).
  const transaccion = {
    $executeRaw: vi.fn(),
    $queryRaw: async () => [{ passwordHash: "hash", activo: true }],
    user: { update: editarUsuario },
  };
  return {
    prisma: {
      user: { findUnique: buscarUsuario },
      $transaction: (operacion: (tx: typeof transaccion) => Promise<unknown>) =>
        operacion(transaccion),
    },
  };
});

vi.mock("../src/modules/perfil/cambioContrasena.service.js", () => ({
  CambioContrasenaService: class {
    cambiar = cambiar;
  },
}));

vi.mock("../src/modules/auth/sesion.service.js", () => ({
  OPCIONES_DE_TRANSACCION: { maxWait: 5000, timeout: 10000 },
  SesionService: class {
    renovar = renovar;
  },
}));

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA_PERFIL = "/api/v1/perfil";
const RUTA = `${RUTA_PERFIL}/contrasena`;
const RUTA_INGRESO = "/api/v1/auth/login";
const MENSAJE_LIMITE = "Demasiados intentos. Probá de nuevo más tarde.";
const ACTUAL_INCORRECTA = "La contraseña actual es incorrecta.";
const ACTUAL_REQUERIDA = "La contraseña actual es requerida";
const TOKEN_REQUERIDO = "El token de refresco es requerido";
const MAXIMO_DE_FALLOS = 10;

let app: Express;

const datosValidos = {
  passwordActual: "ClaveSegura123",
  passwordNueva: "OtraClave456",
  refreshToken: "r".repeat(43),
};

const tokenDe = (userId: string, role: "JUGADOR" | "DUENO" | "SUPER_ADMIN" = "JUGADOR") => ({
  Authorization: `Bearer ${jwt.sign(
    role === "DUENO" ? { userId, role, negocioId: ID_NEGOCIO_DE_PRUEBA } : { userId, role },
    SECRETO_DE_PRUEBA,
  )}`,
});

const cambiarCon = (userId: string, cuerpo: Record<string, unknown> = datosValidos) =>
  request(app).put(RUTA).set(tokenDe(userId)).send(cuerpo);

// Un cuerpo vacío es un intento fallido que no llega al servicio.
const fallar = async (userId: string, veces: number) => {
  const estados: number[] = [];
  for (let intento = 0; intento < veces; intento += 1) {
    estados.push((await cambiarCon(userId, {})).status);
  }
  return estados;
};

const nuevaApp = async () => (await import("../src/app.js")).default;

describe("PUT /perfil/contrasena", () => {
  beforeEach(async () => {
    // Una aplicación nueva por caso: los contadores de los límites no se arrastran (D12).
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.resetModules();
    cambiar.mockReset().mockResolvedValue(undefined);
    buscarUsuario.mockReset().mockResolvedValue(null);
    editarUsuario.mockReset();
    renovar.mockReset();
    app = await nuevaApp();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe("validación del cuerpo (AUT-034)", () => {
    it.each([
      ["sin passwordActual", { passwordActual: undefined }, "passwordActual", ACTUAL_REQUERIDA],
      ["con passwordActual vacía", { passwordActual: "" }, "passwordActual", ACTUAL_REQUERIDA],
      ["con passwordActual numérica", { passwordActual: 1 }, "passwordActual", ACTUAL_REQUERIDA],
      [
        "con passwordNueva corta",
        { passwordNueva: "Abc1" },
        "passwordNueva",
        "La contraseña debe tener al menos 8 caracteres",
      ],
      [
        "con passwordNueva sin mayúscula",
        { passwordNueva: "otraclave456" },
        "passwordNueva",
        "La contraseña debe tener al menos una letra mayúscula",
      ],
      [
        "con passwordNueva sin número",
        { passwordNueva: "OtraClaveLarga" },
        "passwordNueva",
        "La contraseña debe tener al menos un número",
      ],
      [
        "con passwordNueva de 73 bytes",
        { passwordNueva: `A1${"a".repeat(71)}` },
        "passwordNueva",
        "La contraseña no puede superar los 72 bytes",
      ],
      ["sin refreshToken", { refreshToken: undefined }, "refreshToken", TOKEN_REQUERIDO],
      ["con refreshToken vacío", { refreshToken: "" }, "refreshToken", TOKEN_REQUERIDO],
    ])("responde 400 con errors %s", async (_caso, cambios, field, message) => {
      const respuesta = await cambiarCon(randomUUID(), { ...datosValidos, ...cambios });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toStrictEqual([{ field, message }]);
      expect(cambiar).not.toHaveBeenCalled();
    });

    it("sin passwordNueva indica el campo", async () => {
      const respuesta = await cambiarCon(randomUUID(), {
        ...datosValidos,
        passwordNueva: undefined,
      });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([
        expect.objectContaining({ field: "passwordNueva" }),
      ]);
      expect(cambiar).not.toHaveBeenCalled();
    });

    it("sin cuerpo responde 400 con los tres campos y no 500", async () => {
      const respuesta = await request(app).put(RUTA).set(tokenDe(randomUUID()));

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([
        { field: "passwordActual", message: ACTUAL_REQUERIDA },
        expect.objectContaining({ field: "passwordNueva" }),
        { field: "refreshToken", message: TOKEN_REQUERIDO },
      ]);
      expect(cambiar).not.toHaveBeenCalled();
    });
  });

  describe("cambio aceptado (AUT-034)", () => {
    it.each(["JUGADOR", "DUENO", "SUPER_ADMIN"] as const)(
      "responde 204 sin cuerpo para el rol %s",
      async (role) => {
        const userId = randomUUID();
        if (role === "DUENO") buscarUsuario.mockResolvedValue(cuentaDeDuenoActivo());

        const respuesta = await request(app)
          .put(RUTA)
          .set(tokenDe(userId, role))
          .send(datosValidos);

        expect(respuesta.status).toBe(204);
        expect(respuesta.text).toBe("");
        expect(cambiar).toHaveBeenCalledExactlyOnceWith(userId, datosValidos);
      },
    );

    it("usa el usuario del token aunque el pedido envíe otro", async () => {
      const userId = randomUUID();
      const ajeno = randomUUID();

      const respuesta = await request(app)
        .put(`${RUTA}?userId=${ajeno}`)
        .set(tokenDe(userId))
        .send({ ...datosValidos, id: ajeno, userId: ajeno });

      expect(respuesta.status).toBe(204);
      expect(cambiar).toHaveBeenCalledExactlyOnceWith(userId, datosValidos);
    });

    it("responde el rechazo del servicio con su detalle", async () => {
      const { AppError } = await import("../src/core/errors/AppError.js");
      cambiar.mockRejectedValue(new AppError(ACTUAL_INCORRECTA, 400));

      const respuesta = await cambiarCon(randomUUID());

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe(ACTUAL_INCORRECTA);
    });
  });

  describe("límite de intentos fallidos por usuario (AUT-036)", () => {
    it("los pedidos sin token de acceso válido responden 401 y no cuentan", async () => {
      const userId = randomUUID();
      for (let intento = 0; intento < MAXIMO_DE_FALLOS; intento += 1) {
        expect((await request(app).put(RUTA).send(datosValidos)).status).toBe(401);
        const invalido = await request(app)
          .put(RUTA)
          .set("Authorization", "Bearer token-invalido")
          .send(datosValidos);
        expect(invalido.status).toBe(401);
      }

      expect((await cambiarCon(userId)).status).toBe(204);
    });

    it("tras 10 rechazos de validación responde 429 también a un pedido correcto", async () => {
      const userId = randomUUID();

      expect(await fallar(userId, MAXIMO_DE_FALLOS)).toStrictEqual(
        Array<number>(MAXIMO_DE_FALLOS).fill(400),
      );
      const respuesta = await cambiarCon(userId);

      expect(respuesta.status).toBe(429);
      expect(respuesta.body.detail).toBe(MENSAJE_LIMITE);
      expect(cambiar).not.toHaveBeenCalled();
    });

    it("cuentan también los rechazos del servicio", async () => {
      const { AppError } = await import("../src/core/errors/AppError.js");
      cambiar.mockRejectedValue(new AppError(ACTUAL_INCORRECTA, 400));
      const userId = randomUUID();
      for (let intento = 0; intento < MAXIMO_DE_FALLOS; intento += 1) {
        expect((await cambiarCon(userId)).status).toBe(400);
      }

      expect((await cambiarCon(userId)).status).toBe(429);
      expect(cambiar).toHaveBeenCalledTimes(MAXIMO_DE_FALLOS);
    });

    it("otro usuario desde la misma dirección no queda limitado", async () => {
      const [limitado, otro] = [randomUUID(), randomUUID()];
      await fallar(limitado, MAXIMO_DE_FALLOS);

      expect((await cambiarCon(limitado)).status).toBe(429);
      expect((await cambiarCon(otro)).status).toBe(204);
    });

    it("el mismo usuario desde otra dirección sigue limitado", async () => {
      vi.stubEnv("TRUST_PROXY", "1");
      vi.resetModules();
      app = await nuevaApp();
      const userId = randomUUID();
      const desde = (ip: string) => cambiarCon(userId).set("X-Forwarded-For", ip);
      cambiar.mockRejectedValue(new Error("Falla simulada."));
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      for (let intento = 0; intento < MAXIMO_DE_FALLOS; intento += 1) {
        // Un 500 es una respuesta de error: también cuenta.
        expect((await desde("198.51.100.1")).status).toBe(500);
      }

      expect((await desde("198.51.100.2")).status).toBe(429);
    });

    it("los éxitos no cuentan: con 9 fallos, un éxito y un fallo, el siguiente es 429", async () => {
      const userId = randomUUID();
      await fallar(userId, MAXIMO_DE_FALLOS - 1);

      expect((await cambiarCon(userId)).status).toBe(204);
      expect(await fallar(userId, 2)).toStrictEqual([400, 429]);
    });

    it("agotado el límite, ingresar, renovar, consultar y editar siguen respondiendo", async () => {
      const userId = randomUUID();
      const perfil = { id: userId, firstName: "Ana", lastName: "Pérez", phone: "5491155551234" };
      await fallar(userId, MAXIMO_DE_FALLOS);
      expect((await cambiarCon(userId)).status).toBe(429);
      renovar.mockResolvedValue({ accessToken: "a", refreshToken: "b" });

      const ingreso = await request(app)
        .post(RUTA_INGRESO)
        .send({ email: "jugador@example.com", password: "ClaveSegura123" });
      const renovacion = await request(app)
        .post("/api/v1/auth/refresh")
        .send({ refreshToken: datosValidos.refreshToken });
      buscarUsuario.mockResolvedValue(perfil);
      editarUsuario.mockResolvedValue(perfil);
      const consulta = await request(app).get(RUTA_PERFIL).set(tokenDe(userId));
      const edicion = await request(app).patch(RUTA_PERFIL).set(tokenDe(userId)).send(perfil);

      expect(ingreso.status).toBe(401);
      expect(renovacion.status).toBe(200);
      expect(consulta.status).toBe(200);
      expect(edicion.status).toBe(200);
    });

    it("el límite de ingreso agotado no consume el del cambio", async () => {
      const ingresar = () =>
        request(app)
          .post(RUTA_INGRESO)
          .send({ email: "jugador@example.com", password: "ClaveSegura123" });
      for (let intento = 0; intento < MAXIMO_DE_FALLOS; intento += 1) {
        expect((await ingresar()).status).toBe(401);
      }

      expect((await ingresar()).status).toBe(429);
      expect((await cambiarCon(randomUUID())).status).toBe(204);
    });

    it("montado sin sesión falla en lugar de compartir un contador por IP", async () => {
      const { limitadorCambioContrasena } = await import(
        "../src/core/middlewares/limitadorCambioContrasena.js"
      );
      const sinSesion = express();
      const capturar: ErrorRequestHandler = (err: Error, _req, res, _next) => {
        res.status(500).json({ message: err.message });
      };
      sinSesion.put("/ruta", limitadorCambioContrasena, (_req, res) => {
        res.status(204).end();
      });
      sinSesion.use(capturar);

      const respuesta = await request(sinSesion).put("/ruta");

      expect(respuesta.status).toBe(500);
      expect(respuesta.body.message).toBe("El límite por usuario exige una sesión autenticada.");
    });
  });
});
