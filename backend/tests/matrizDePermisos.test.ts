import { randomUUID } from "node:crypto";
import { $Enums } from "@prisma/client";
import express from "express";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  ID_NEGOCIO_DE_PRUEBA,
  payloadDePrueba,
  type RolDePrueba,
  cuentaDeDuenoActivo,
} from "./ayudantes/tokens.js";

// Recorre las rutas registradas y comprueba la matriz de permisos (AUT-040, decisión D7). Verifica la
// autorización, no el resultado: con Prisma simulado, un pedido autorizado puede responder 400, 404 o 500.

const { buscarCuenta, permisosPorCuenta, duenos } = vi.hoisted(() => ({
  buscarCuenta: vi.fn(),
  // Cuentas firmadas como dueño; las demás se responden como empleado.
  duenos: new Set<string>(),
  // Accesos de cada empleado simulado; una cuenta sin entrada no tiene ninguno.
  permisosPorCuenta: new Map<string, readonly string[]>(),
}));

// Solo se simula la lectura que confirma la cuenta del personal (AUT-039).
vi.mock("../src/core/config/prisma.js", () => ({
  prisma: { user: { findUnique: buscarCuenta } },
}));

const { default: app } = await import("../src/app.js");
const { asignarNegocioDelPersonal, obtenerIdNegocio, personalDelNegocio } = await import(
  "../src/core/middlewares/negocio.js"
);
const { errorHandler } = await import("../src/core/middlewares/errorHandler.js");
const { authRoutes } = await import("../src/modules/auth/auth.routes.js");
const { authenticate } = await import("../src/core/middlewares/auth.js");
const { exigirPermiso, requireRole } = await import("../src/core/middlewares/role.middleware.js");
const { DEPENDENCIAS, PERMISOS, ordenarPermisos } = await import("../src/modules/auth/permisos.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const MENSAJE_SIN_TOKEN = "Token no proporcionado o inválido.";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";
const MENSAJE_SESION_INVALIDA = "La sesión no es válida. Iniciá sesión de nuevo.";
const ID_DESACTIVADO = randomUUID();

// Los seis accesos de AUT-042, escritos a mano.
type Permiso =
  | "COBRAR"
  | "BLOQUEAR_TURNOS"
  | "VER_RESERVAS"
  | "ADMINISTRAR_CANCHAS"
  | "VER_ESTADISTICAS"
  | "REEMBOLSAR";

const TODOS_LOS_PERMISOS: readonly Permiso[] = [
  "COBRAR",
  "BLOQUEAR_TURNOS",
  "VER_RESERVAS",
  "ADMINISTRAR_CANCHAS",
  "VER_ESTADISTICAS",
  "REEMBOLSAR",
];

type ClaseFija = "personal" | "dueno" | "cuenta" | "plataforma";
type Clase = ClaseFija | { permiso: Permiso };
type Metodo = "get" | "post" | "put" | "patch" | "delete";

const ROLES: readonly RolDePrueba[] = ["DUENO", "EMPLEADO", "JUGADOR", "SUPER_ADMIN"];

// Roles que pasan sin accesos: un empleado nuevo no entra en las rutas que piden uno.
const ROLES_PERMITIDOS: Record<ClaseFija, readonly RolDePrueba[]> = {
  personal: ["DUENO", "EMPLEADO"],
  dueno: ["DUENO"],
  cuenta: ROLES,
  plataforma: ["SUPER_ADMIN"],
};

const rolesPermitidos = (clase: Clase): readonly RolDePrueba[] =>
  typeof clase === "string" ? ROLES_PERMITIDOS[clase] : ["DUENO"];

const nombreDe = (clase: Clase): string => (typeof clase === "string" ? clase : clase.permiso);

// "Con el necesario" incluye su dependencia; "con todos menos ese" quita también al que depende (AUT-042).
const necesarios = (permiso: Permiso): readonly Permiso[] =>
  permiso === "REEMBOLSAR" ? ["VER_RESERVAS", "REEMBOLSAR"] : [permiso];

const todosMenos = (permiso: Permiso): readonly Permiso[] =>
  TODOS_LOS_PERMISOS.filter(
    (otro) => otro !== permiso && !(permiso === "VER_RESERVAS" && otro === "REEMBOLSAR"),
  );

// Matriz de AUT-040 para las rutas existentes: toda ruta con sesión tiene aquí su fila.
const MATRIZ: Record<string, Clase> = {
  "POST /api/v1/admin/courts": { permiso: "ADMINISTRAR_CANCHAS" },
  "PATCH /api/v1/admin/courts/:id": { permiso: "ADMINISTRAR_CANCHAS" },
  "PUT /api/v1/admin/courts/:id/horarios": { permiso: "ADMINISTRAR_CANCHAS" },
  "GET /api/v1/admin/complexes": "personal",
  "GET /api/v1/admin/negocio": "personal",
  "GET /api/v1/bookings/admin/daily": "personal",
  "GET /api/v1/bookings/admin/all": { permiso: "VER_RESERVAS" },
  "POST /api/v1/bookings/admin/create": "personal",
  "PATCH /api/v1/bookings/admin/:id/status": "personal",
  "PUT /api/v1/bookings/admin/:id/cobro": { permiso: "COBRAR" },
  "DELETE /api/v1/bookings/admin/:id/cobro": { permiso: "COBRAR" },
  "POST /api/v1/bookings/admin/bloqueos/vista-previa": { permiso: "BLOQUEAR_TURNOS" },
  "POST /api/v1/bookings/admin/bloqueos": { permiso: "BLOQUEAR_TURNOS" },
  "DELETE /api/v1/bookings/admin/bloqueos/:id": { permiso: "BLOQUEAR_TURNOS" },
  "DELETE /api/v1/bookings/admin/bloqueos/:id/serie": { permiso: "BLOQUEAR_TURNOS" },
  "PATCH /api/v1/admin/negocio": "dueno",
  "PATCH /api/v1/admin/tema": "dueno",
  "GET /api/v1/admin/politica-cobro": "dueno",
  "PATCH /api/v1/admin/politica-cobro": "dueno",
  "GET /api/v1/admin/complexes/:id/deposit-percent": "dueno",
  "PATCH /api/v1/admin/complexes/:id/deposit-percent": "dueno",
  "GET /api/v1/admin/metrics": { permiso: "VER_ESTADISTICAS" },
  "GET /api/v1/admin/recaudacion": { permiso: "VER_ESTADISTICAS" },
  "GET /api/v1/admin/ocupacion": { permiso: "VER_ESTADISTICAS" },
  "GET /api/v1/admin/empleados": "dueno",
  "POST /api/v1/admin/empleados": "dueno",
  "PATCH /api/v1/admin/empleados/:id": "dueno",
  "PUT /api/v1/admin/empleados/:id": "dueno",
  "DELETE /api/v1/admin/empleados/:id": "dueno",
  "POST /api/v1/payments/admin/payments/:paymentId/refund": { permiso: "REEMBOLSAR" },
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
  handle: { stack?: Capa[]; name: string; toString(): string };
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

// Middlewares que pueden montarse con `use`: ninguno responde por una ruta. Los de terceros se reconocen
// por nombre, los propios por referencia y `requireRole`, que crea uno en cada llamada, por su código.
const MIDDLEWARES_DE_TERCEROS: readonly string[] = ["helmetMiddleware", "corsMiddleware", "jsonParser"];
const MIDDLEWARES_PROPIOS: readonly unknown[] = [
  authenticate,
  asignarNegocioDelPersonal,
  errorHandler,
  // El manejador de errores que acompaña al router de `auth` (AUT-022).
  authRoutes[1],
];
const CODIGO_DE_REQUIRE_ROLE = requireRole([]).toString();

const esMiddlewareConocido = (manejador: Capa["handle"]): boolean =>
  MIDDLEWARES_DE_TERCEROS.includes(manejador.name) ||
  MIDDLEWARES_PROPIOS.includes(manejador) ||
  manejador.toString() === CODIGO_DE_REQUIRE_ROLE;

const inventariar = (capas: readonly Capa[], base = ""): string[] =>
  capas.flatMap((capa) => {
    if (capa.route) {
      const { path, methods } = capa.route;
      const ruta = path === "/" && base ? base : `${base}${path}`;

      return Object.keys(methods).map((metodo) => `${metodo.toUpperCase()} ${ruta}`);
    }

    if (capa.handle.stack) {
      return inventariar(capa.handle.stack, `${base}${prefijoDe(capa)}`);
    }

    if (!esMiddlewareConocido(capa.handle)) {
      throw new Error(`Middleware sin clasificar en "${base || "la aplicación"}": ${capa.handle.name || "sin nombre"}.`);
    }

    return [];
  });

const rutasRegistradas = (): string[] =>
  inventariar((app as unknown as { router: { stack: Capa[] } }).router.stack);

const conToken = (rol: RolDePrueba, idUsuario: string = randomUUID()) => {
  if (rol === "DUENO") duenos.add(idUsuario);
  return { Authorization: `Bearer ${jwt.sign(payloadDePrueba(rol, idUsuario), SECRETO_DE_PRUEBA)}` };
};

const conPermisos = (permisos: readonly Permiso[]) => {
  const idUsuario = randomUUID();
  permisosPorCuenta.set(idUsuario, permisos);
  return conToken("EMPLEADO", idUsuario);
};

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
    buscarCuenta.mockImplementation(async ({ where }: { where: { id: string } }) => {
      if (duenos.has(where.id)) return cuentaDeDuenoActivo();
      return {
        activo: where.id !== ID_DESACTIVADO,
        role: "EMPLEADO",
        negocioId: ID_NEGOCIO_DE_PRUEBA,
        permisos: permisosPorCuenta.get(where.id) ?? [],
        negocio: { activo: true },
      };
    });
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

    // Un manejador montado con `use` responde pedidos sin aparecer en el inventario.
    it.each<[string, express.RequestHandler]>([
      ["con nombre", function manejador(_req, res) { res.end(); }],
      ["sin nombre", (() => (_req, res) => { res.end(); })()],
    ])("un middleware %s que no conoce lo hace fallar", (_caso, desconocido) => {
      const router = express.Router();
      router.use("/x", desconocido);

      expect(() => inventariar((router as unknown as { stack: Capa[] }).stack)).toThrow(
        "Middleware sin clasificar",
      );
    });
  });

  const FILAS = Object.entries(MATRIZ).map(([fila, clase]) => ({ fila, clase, nombre: nombreDe(clase) }));

  const esperarProhibido = (respuesta: request.Response) => {
    expect(respuesta.status).toBe(403);
    expect(respuesta.body.detail).toBe(MENSAJE_PROHIBIDO);
  };

  describe.each(FILAS)("$fila ($nombre)", ({ fila, clase }) => {
    it("responde 401 sin token, antes de evaluar el rol", async () => {
      const respuesta = await pedir(fila);

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.message).toBe(MENSAJE_SIN_TOKEN);
    });

    // El empleado de esta columna no tiene accesos.
    it.each(ROLES)("aplica la matriz al rol %s", async (rol) => {
      const respuesta = await pedir(fila, conToken(rol));

      if (rolesPermitidos(clase).includes(rol)) {
        expect([401, 403]).not.toContain(respuesta.status);
      } else {
        esperarProhibido(respuesta);
      }
    });
  });

  const FILAS_CON_PERMISO = Object.entries(MATRIZ).flatMap(([fila, clase]) =>
    typeof clase === "string" ? [] : [{ fila, permiso: clase.permiso }],
  );

  describe.each(FILAS_CON_PERMISO)("$fila pide $permiso (AUT-042)", ({ fila, permiso }) => {
    it("deja pasar al empleado que solo tiene lo necesario", async () => {
      const respuesta = await pedir(fila, conPermisos(necesarios(permiso)));

      expect([401, 403]).not.toContain(respuesta.status);
    });

    it("responde 403 al empleado con todos los demás accesos", async () => {
      esperarProhibido(await pedir(fila, conPermisos(todosMenos(permiso))));
    });
  });

  const FILAS_CERRADAS = Object.entries(MATRIZ).flatMap(([fila, clase]) =>
    clase === "dueno" || clase === "plataforma" ? [fila] : [],
  );

  describe.each(FILAS_CERRADAS)("%s no se abre con ningún acceso", (fila) => {
    it("responde 403 al empleado con los seis", async () => {
      esperarProhibido(await pedir(fila, conPermisos(TODOS_LOS_PERMISOS)));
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
    it.each(["JUGADOR", "SUPER_ADMIN"] as const)(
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

    it("deja pasar al DUENO solo después de confirmarlo en la base", async () => {
      const pedido = { headers: { authorization: conToken("DUENO").Authorization } };
      const siguiente = vi.fn();
      buscarCuenta.mockClear();

      const confirmacion = authenticate(pedido as express.Request, {} as express.Response, siguiente);

      expect(siguiente).not.toHaveBeenCalled();
      await confirmacion;
      expect(siguiente).toHaveBeenCalledExactlyOnceWith();
      expect(buscarCuenta).toHaveBeenCalledTimes(1);
    });
  });

  describe("la lista de accesos del backend (AUT-042, D29)", () => {
    it("tiene los mismos valores que el enum de la base, en el mismo orden", () => {
      expect(PERMISOS).toStrictEqual(Object.values($Enums.PermisoEmpleado));
      expect(PERMISOS).toStrictEqual(TODOS_LOS_PERMISOS);
    });

    it("declara que solo REEMBOLSAR necesita otro acceso", () => {
      expect(DEPENDENCIAS).toStrictEqual({ REEMBOLSAR: "VER_RESERVAS" });
    });

    it("ordena una lista según el orden de la lista completa", () => {
      expect(ordenarPermisos(["REEMBOLSAR", "COBRAR", "VER_RESERVAS"])).toStrictEqual([
        "COBRAR",
        "VER_RESERVAS",
        "REEMBOLSAR",
      ]);
    });
  });

  describe("exigirPermiso (D30)", () => {
    // Sin el resto de la cadena: así se prueba qué hace con un pedido al que le faltan los accesos.
    const ejecutar = (pedido: Partial<express.Request>) => {
      const siguiente = vi.fn();
      exigirPermiso("COBRAR")(pedido as express.Request, {} as express.Response, siguiente);
      return siguiente;
    };
    const empleado = payloadDePrueba("EMPLEADO", randomUUID());

    it.each([
      ["no trae accesos", undefined],
      ["trae una lista vacía", []],
      ["trae otros accesos", ["VER_RESERVAS"] as const],
    ])("rechaza con 403 al empleado cuyo pedido %s", (_caso, permisos) => {
      const siguiente = ejecutar({ user: empleado, permisos });

      expect(siguiente).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ statusCode: 403, message: MENSAJE_PROHIBIDO }),
      );
    });

    it("deja pasar al empleado que tiene el acceso", () => {
      expect(ejecutar({ user: empleado, permisos: ["COBRAR"] })).toHaveBeenCalledExactlyOnceWith(undefined);
    });

    it("deja pasar al dueño sin accesos", () => {
      expect(ejecutar({ user: payloadDePrueba("DUENO", randomUUID()) })).toHaveBeenCalledExactlyOnceWith(undefined);
    });
  });

  describe("lectura de la cuenta en una ruta con acceso (D29)", () => {
    const FILA = "PUT /api/v1/bookings/admin/:id/cobro";

    it("el empleado provoca una sola lectura, que trae sus accesos", async () => {
      const idUsuario = randomUUID();
      permisosPorCuenta.set(idUsuario, ["COBRAR"]);
      buscarCuenta.mockClear();

      // El cuerpo vacío se rechaza después de autorizar, así que ninguna otra lectura se suma.
      const respuesta = await pedir(FILA, conToken("EMPLEADO", idUsuario));

      expect(respuesta.status).toBe(400);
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

    it("el dueño provoca una sola lectura", async () => {
      buscarCuenta.mockClear();

      const respuesta = await pedir(FILA, conToken("DUENO"));

      expect(respuesta.status).toBe(400);
      expect(buscarCuenta).toHaveBeenCalledTimes(1);
    });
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
