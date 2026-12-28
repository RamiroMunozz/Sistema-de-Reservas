import { randomUUID } from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ID_NEGOCIO_DE_PRUEBA,
  cuentaDeDuenoActivo,
  payloadDePrueba,
  type RolDePrueba,
} from "./ayudantes/tokens.js";

// Confirmación en la base de la cuenta del personal en cada pedido (AUT-039, decisión D1).

const { buscarCuenta, buscarNegocio } = vi.hoisted(() => ({
  buscarCuenta: vi.fn(),
  buscarNegocio: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    user: { findUnique: buscarCuenta },
    negocio: { findUnique: buscarNegocio },
  },
}));

const { default: app } = await import("../src/app.js");
const { authenticate } = await import("../src/core/middlewares/auth.js");
const { errorHandler } = await import("../src/core/middlewares/errorHandler.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const MENSAJE_SESION_INVALIDA = "La sesión no es válida. Iniciá sesión de nuevo.";

type RolDelPersonal = "DUENO" | "EMPLEADO";
const PERSONAL: readonly RolDelPersonal[] = ["DUENO", "EMPLEADO"];

// Lo que ve una ruta después de `authenticate`: solo llega acá un pedido confirmado.
const leerDatos = vi.fn<(pedido: express.Request) => void>();
const aplicacion = express();
aplicacion.get("/prueba", authenticate, (req, res) => {
  leerDatos(req);
  res.json({
    permisos: req.permisos ?? null,
    negocioSuspendido: req.negocioSuspendido ?? null,
  });
});
aplicacion.use(errorHandler);

const conToken = (rol: RolDePrueba, idUsuario: string = randomUUID()) => ({
  Authorization: `Bearer ${jwt.sign(payloadDePrueba(rol, idUsuario), SECRETO_DE_PRUEBA)}`,
});

/** La cuenta vigente que coincide con un token del rol dado. */
const cuentaDe = (role: RolDelPersonal) => ({
  ...cuentaDeDuenoActivo(),
  role,
  permisos: role === "EMPLEADO" ? ["COBRAR"] : [],
});

describe("Confirmación del personal en la base (AUT-039)", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    buscarCuenta.mockReset();
    buscarNegocio.mockReset();
    leerDatos.mockClear();
  });

  describe.each(PERSONAL)("con un token de %s", (rol) => {
    const otroRol = rol === "DUENO" ? "EMPLEADO" : "DUENO";

    it.each<[string, object | null]>([
      ["no existe", null],
      ["está dada de baja", { ...cuentaDe(rol), activo: false }],
      [`ahora es ${otroRol}`, { ...cuentaDe(rol), role: otroRol }],
      ["ahora es un cliente", { ...cuentaDe(rol), role: "JUGADOR", negocioId: null, negocio: null }],
      ["es de otro negocio", { ...cuentaDe(rol), negocioId: randomUUID() }],
    ])("responde 401 sin leer datos si la cuenta %s", async (_caso, cuenta) => {
      buscarCuenta.mockResolvedValue(cuenta);

      const respuesta = await request(aplicacion).get("/prueba").set(conToken(rol));

      expect(respuesta.status).toBe(401);
      expect(respuesta.body).toEqual({ message: MENSAJE_SESION_INVALIDA });
      expect(leerDatos).not.toHaveBeenCalled();
    });

    it("responde 500, sin dejar pasar, si la base falla", async () => {
      buscarCuenta.mockRejectedValue(new Error("sin conexión"));

      const respuesta = await request(aplicacion).get("/prueba").set(conToken(rol));

      expect(respuesta.status).toBe(500);
      expect(leerDatos).not.toHaveBeenCalled();
    });

    it("lee la cuenta una sola vez por pedido, con el estado de su negocio", async () => {
      const idUsuario = randomUUID();
      buscarCuenta.mockResolvedValue(cuentaDe(rol));

      const respuesta = await request(aplicacion).get("/prueba").set(conToken(rol, idUsuario));

      expect(respuesta.status).toBe(200);
      expect(buscarCuenta).toHaveBeenCalledExactlyOnceWith({
        where: { id: idUsuario },
        select: {
          activo: true,
          role: true,
          negocioId: true,
          permisos: true,
          negocio: { select: { activo: true } },
        },
      });
    });

    it.each([
      ["activo", true, false],
      ["suspendido", false, true],
    ])("con el negocio %s deja pasar e informa la suspensión", async (_caso, activo, suspendido) => {
      buscarCuenta.mockResolvedValue({ ...cuentaDe(rol), negocio: { activo } });

      const respuesta = await request(aplicacion).get("/prueba").set(conToken(rol));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        permisos: rol === "EMPLEADO" ? ["COBRAR"] : null,
        negocioSuspendido: suspendido,
      });
    });
  });

  it.each(["JUGADOR", "SUPER_ADMIN"] as const)(
    "no consulta la base ni anota nada en el pedido de un %s",
    async (rol) => {
      const respuesta = await request(aplicacion).get("/prueba").set(conToken(rol));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ permisos: null, negocioSuspendido: null });
      expect(buscarCuenta).not.toHaveBeenCalled();
    },
  );

  it("un dueño dado de baja no llega a los datos de una ruta del panel", async () => {
    buscarCuenta.mockResolvedValue({ ...cuentaDeDuenoActivo(ID_NEGOCIO_DE_PRUEBA), activo: false });

    const respuesta = await request(app).get("/api/v1/admin/negocio").set(conToken("DUENO"));

    expect(respuesta.status).toBe(401);
    expect(respuesta.body).toEqual({ message: MENSAJE_SESION_INVALIDA });
    expect(buscarNegocio).not.toHaveBeenCalled();
  });
});
