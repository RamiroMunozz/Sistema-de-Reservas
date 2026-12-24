import { randomUUID } from "node:crypto";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ID_NEGOCIO_DE_PRUEBA, payloadDePrueba, type RolDePrueba } from "./ayudantes/tokens.js";

// Recorre las rutas registradas y comprueba la matriz de permisos (AUT-040, decisión D7). Verifica la
// autorización, no el resultado: con Prisma simulado, un pedido autorizado puede responder 400, 404 o 500.

const { buscarCuenta } = vi.hoisted(() => ({ buscarCuenta: vi.fn() }));

// Solo se simula la lectura que confirma la cuenta del empleado (AUT-039).
vi.mock("../src/core/config/prisma.js", () => ({
  prisma: { user: { findUnique: buscarCuenta } },
}));

const { default: app } = await import("../src/app.js");
const { obtenerIdNegocio, personalDelNegocio } = await import("../src/core/middlewares/negocio.js");
const { errorHandler } = await import("../src/core/middlewares/errorHandler.js");
const { authenticate } = await import("../src/core/middlewares/auth.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const MENSAJE_SIN_TOKEN = "Token no proporcionado o inválido.";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";
const MENSAJE_SESION_INVALIDA = "La sesión no es válida. Iniciá sesión de nuevo.";
const ID_DESACTIVADO = randomUUID();

type Clase = "personal" | "dueno" | "cuenta" | "plataforma";
type Metodo = "get" | "post" | "put" | "patch" | "delete";

const ROLES: readonly RolDePrueba[] = ["DUENO", "EMPLEADO", "JUGADOR", "SUPER_ADMIN"];

const ROLES_PERMITIDOS: Record<Clase, readonly RolDePrueba[]> = {
  personal: ["DUENO", "EMPLEADO"],
  dueno: ["DUENO"],
  cuenta: ROLES,
  plataforma: ["SUPER_ADMIN"],
};

// Matriz de AUT-040 para las rutas existentes: toda ruta con sesión tiene aquí su fila.
const MATRIZ: Record<string, Clase> = {
  "POST /api/v1/admin/courts": "personal",
  "PATCH /api/v1/admin/courts/:id": "personal",
  "PUT /api/v1/admin/courts/:id/horarios": "personal",
  "GET /api/v1/admin/complexes": "personal",
  "GET /api/v1/admin/negocio": "personal",
  "GET /api/v1/bookings/admin/daily": "personal",
  "GET /api/v1/bookings/admin/all": "personal",
  "POST /api/v1/bookings/admin/create": "personal",
  "PATCH /api/v1/bookings/admin/:id/status": "personal",
  "PUT /api/v1/bookings/admin/:id/cobro": "personal",
  "DELETE /api/v1/bookings/admin/:id/cobro": "personal",
  "POST /api/v1/bookings/admin/bloqueos/vista-previa": "personal",
  "POST /api/v1/bookings/admin/bloqueos": "personal",
  "DELETE /api/v1/bookings/admin/bloqueos/:id": "personal",
  "DELETE /api/v1/bookings/admin/bloqueos/:id/serie": "personal",
  "PATCH /api/v1/admin/negocio": "dueno",
  "PATCH /api/v1/admin/tema": "dueno",
  "GET /api/v1/admin/politica-cobro": "dueno",
  "PATCH /api/v1/admin/politica-cobro": "dueno",
  "GET /api/v1/admin/complexes/:id/deposit-percent": "dueno",
  "PATCH /api/v1/admin/complexes/:id/deposit-percent": "dueno",
  "GET /api/v1/admin/metrics": "dueno",
  "GET /api/v1/admin/recaudacion": "dueno",
  "GET /api/v1/admin/ocupacion": "dueno",
  "GET /api/v1/admin/empleados": "dueno",
  "POST /api/v1/admin/empleados": "dueno",
  "PATCH /api/v1/admin/empleados/:id": "dueno",
  "POST /api/v1/payments/admin/payments/:paymentId/refund": "dueno",
  "GET /api/v1/negocio/mercadopago": "dueno",
  "POST /api/v1/negocio/mercadopago/conectar": "dueno",
  "DELETE /api/v1/negocio/mercadopago": "dueno",
  "GET /api/v1/perfil": "cuenta",
  "PATCH /api/v1/perfil": "cuenta",
  "PUT /api/v1/perfil/contrasena": "cuenta",
  "POST /api/v1/bookings": "cuenta",
  "GET /api/v1/bookings/my-bookings": "cuenta",
  "PATCH /api/v1/bookings/:id/cancel": "cuenta",
  "POST /api/v1/payments/create-preference": "cuenta",
  "POST /api/v1/plataforma/negocios": "plataforma",
};

// Rutas sin sesión, una por una: una ruta nueva no queda pública por compartir prefijo.
const RUTAS_PUBLICAS: readonly string[] = [
  "GET /health",
  "POST /api/v1/auth/register",
  "POST /api/v1/auth/login",
  "POST /api/v1/auth/refresh",
  "POST /api/v1/auth/logout",
  "GET /api/v1/public/bookings/:token",
  "PATCH /api/v1/public/bookings/:token/cancel",
  "POST /api/v1/public/bookings/:token/payment",
  "GET /api/v1/negocios/:slug",
  "GET /api/v1/negocios/:slug/courts",
  "GET /api/v1/negocios/:slug/courts/:id",
  "GET /api/v1/negocios/:slug/courts/:id/availability",
  "GET /api/v1/negocios/:slug/bookings/availability",
  "POST /api/v1/negocios/:slug/bookings",
  "POST /api/v1/payments/webhook",
  "GET /api/v1/mercadopago/callback",
];

// Prefijos de los routers montados. `router` no guarda el prefijo como texto: se reconoce probándolos.
const PREFIJOS_DE_MONTAJE: readonly string[] = [
  "/api/v1/auth",
  "/api/v1/bookings",
  "/api/v1/admin",
  "/api/v1/payments",
  "/api/v1/public",
  "/api/v1/plataforma",
  "/api/v1/negocios",
  "/api/v1/perfil",
  "/api/v1/negocio/mercadopago",
  "/api/v1/mercadopago",
];

// Lo que se usa de las capas internas de `router`. Si cambian, el inventario deja de igualar a la matriz.
interface Capa {
  route?: { path: string; methods: Record<string, boolean> };
  handle: { stack?: Capa[] };
  path?: string;
  match(ruta: string): boolean;
}

const prefijoDe = (capa: Capa): string => {
  const reconocidos = PREFIJOS_DE_MONTAJE.filter(
    (prefijo) => capa.match(prefijo) && capa.path === prefijo,
  );

  if (reconocidos.length !== 1) {
    throw new Error(
      `Router montado sin un único prefijo reconocido (coinciden: ${reconocidos.join(", ") || "ninguno"}).`,
    );
  }

  return reconocidos[0];
};

const inventariar = (capas: readonly Capa[], base = ""): string[] =>
  capas.flatMap((capa) => {
    if (capa.route) {
      const { path, methods } = capa.route;
      const ruta = path === "/" && base ? base : `${base}${path}`;

      return Object.keys(methods).map((metodo) => `${metodo.toUpperCase()} ${ruta}`);
    }

    return capa.handle.stack ? inventariar(capa.handle.stack, `${base}${prefijoDe(capa)}`) : [];
  });

const rutasRegistradas = (): string[] =>
  inventariar((app as unknown as { router: { stack: Capa[] } }).router.stack);

const conToken = (rol: RolDePrueba, idUsuario: string = randomUUID()) => ({
  Authorization: `Bearer ${jwt.sign(payloadDePrueba(rol, idUsuario), SECRETO_DE_PRUEBA)}`,
});

const pedir = (fila: string, cabeceras: Record<string, string> = {}) => {
  const [metodo, plantilla] = fila.split(" ");
  const ruta = plantilla.replace(/:\w+/g, () => randomUUID());

  return request(app)[metodo.toLowerCase() as Metodo](ruta).set(cabeceras).send({});
};

describe("Matriz de permisos por ruta (AUT-009, AUT-040, ADM-001, ADM-052, ADM-054, CAN-011, RES-017)", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    // Con Prisma simulado, los pedidos autorizados fallan más adelante y el manejador lo registra.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    buscarCuenta.mockImplementation(async ({ where }: { where: { id: string } }) => ({
      activo: where.id !== ID_DESACTIVADO,
      role: "EMPLEADO",
      negocioId: ID_NEGOCIO_DE_PRUEBA,
    }));
  });

  afterAll(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe("inventario de rutas registradas", () => {
    it("toda ruta registrada está en la matriz o en la lista de públicas", () => {
      const clasificadas = new Set([...Object.keys(MATRIZ), ...RUTAS_PUBLICAS]);

      expect(rutasRegistradas().filter((ruta) => !clasificadas.has(ruta))).toEqual([]);
    });

    it("toda fila de la matriz y toda ruta pública existe en la aplicación", () => {
      const registradas = new Set(rutasRegistradas());
      const clasificadas = [...Object.keys(MATRIZ), ...RUTAS_PUBLICAS];

      expect(clasificadas.filter((ruta) => !registradas.has(ruta))).toEqual([]);
    });
  });

  describe.each(Object.entries(MATRIZ))("%s (%s)", (fila, clase) => {
    it("responde 401 sin token, antes de evaluar el rol", async () => {
      const respuesta = await pedir(fila);

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.message).toBe(MENSAJE_SIN_TOKEN);
    });

    it.each(ROLES)("aplica la matriz al rol %s", async (rol) => {
      const respuesta = await pedir(fila, conToken(rol));

      if (ROLES_PERMITIDOS[clase].includes(rol)) {
        expect([401, 403]).not.toContain(respuesta.status);
      } else {
        expect(respuesta.status).toBe(403);
        expect(respuesta.body.detail).toBe(MENSAJE_PROHIBIDO);
      }
    });
  });

  describe.each(Object.keys(MATRIZ))("%s con el empleado desactivado (AUT-039)", (fila) => {
    it("responde 401", async () => {
      const respuesta = await pedir(fila, conToken("EMPLEADO", ID_DESACTIVADO));

      expect(respuesta.status).toBe(401);
      expect(respuesta.body).toEqual({ message: MENSAJE_SESION_INVALIDA });
    });
  });

  describe("authenticate con los demás roles", () => {
    it.each(["DUENO", "JUGADOR", "SUPER_ADMIN"] as const)(
      "deja pasar al %s en el mismo turno, sin consultar la base",
      (rol) => {
        const pedido = { headers: { authorization: conToken(rol).Authorization } };
        const siguiente = vi.fn();
        buscarCuenta.mockClear();

        void authenticate(pedido as express.Request, {} as express.Response, siguiente);

        expect(siguiente).toHaveBeenCalledExactlyOnceWith();
        expect(buscarCuenta).not.toHaveBeenCalled();
      },
    );
  });

  describe("personalDelNegocio", () => {
    it.each(["DUENO", "EMPLEADO"] as const)("asigna al %s el negocio de su token", async (rol) => {
      const aplicacion = express();
      aplicacion.get("/prueba", ...personalDelNegocio, (req, res) => {
        res.json({ idNegocio: obtenerIdNegocio(req) });
      });
      aplicacion.use(errorHandler);

      const respuesta = await request(aplicacion).get("/prueba").set(conToken(rol));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ idNegocio: ID_NEGOCIO_DE_PRUEBA });
    });
  });
});
