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

const simulacion = vi.hoisted(() => ({
  buscarCuenta: vi.fn(),
  // Cuentas del personal cuyo negocio se responde como suspendido.
  suspendidos: new Set<string>(),
  // Todo lo que un pedido hace contra la base después de confirmar la cuenta, y contra Mercado Pago.
  operaciones: [] as string[],
  llamadasMercadoPago: [] as string[],
  // Respuestas puntuales; una operación sin respuesta queda anotada y falla.
  respuestas: new Map<string, unknown>(),
  // Cuentas firmadas como dueño; las demás se responden como empleado.
  duenos: new Set<string>(),
  // Accesos de cada empleado simulado; una cuenta sin entrada no tiene ninguno.
  permisosPorCuenta: new Map<string, readonly string[]>(),
}));
const { buscarCuenta, permisosPorCuenta, duenos, suspendidos, operaciones, respuestas, llamadasMercadoPago } =
  simulacion;

// Se simula la lectura que confirma la cuenta del personal (AUT-039). Cualquier otra operación queda
// anotada: así "no lee ni escribe nada" se observa y no depende de que falte la simulación.
vi.mock("../src/core/config/prisma.js", () => {
  const operacion = (nombre: string) => async () => {
    operaciones.push(nombre);
    if (respuestas.has(nombre)) return respuestas.get(nombre);
    throw new Error(`Operación sin simular: ${nombre}`);
  };
  const modelo = (nombre: string, propias: Record<string, unknown> = {}) =>
    new Proxy(propias, {
      get: (destino, metodo) => destino[String(metodo)] ?? operacion(`${nombre}.${String(metodo)}`),
    });
  const prisma = new Proxy(
    {},
    {
      get: (_destino, clave) => {
        const nombre = String(clave);
        if (nombre.startsWith("$")) return operacion(nombre);
        return modelo(nombre, nombre === "user" ? { findUnique: buscarCuenta } : {});
      },
    },
  );

  return { prisma };
});

// El adaptador es el único punto de contacto con Mercado Pago: cada llamada queda anotada.
vi.mock("../src/core/integraciones/mercadoPago.js", async (importarOriginal) => {
  const original = await importarOriginal<Record<string, unknown>>();

  return Object.fromEntries(
    Object.entries(original).map(([nombre, valor]) => [
      nombre,
      typeof valor !== "function"
        ? valor
        : (...argumentos: unknown[]) => {
            llamadasMercadoPago.push(nombre);
            return (valor as (...args: unknown[]) => unknown)(...argumentos);
          },
    ]),
  );
});

const { default: app } = await import("../src/app.js");
const { asignarNegocioDelPersonal, obtenerIdNegocio, personalDelNegocio } = await import(
  "../src/core/middlewares/negocio.js"
);
const { errorHandler } = await import("../src/core/middlewares/errorHandler.js");
const { authRoutes } = await import("../src/modules/auth/auth.routes.js");
const { authenticate } = await import("../src/core/middlewares/auth.js");
const { exigirNegocioActivo } = await import("../src/core/middlewares/negocio.js");
const { exigirPermiso, requireRole } = await import("../src/core/middlewares/role.middleware.js");
const { DEPENDENCIAS, PERMISOS, ordenarPermisos } = await import("../src/modules/auth/permisos.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const MENSAJE_SIN_TOKEN = "Token no proporcionado o inválido.";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";
const MENSAJE_SUSPENDIDO = "El negocio está suspendido. Solo puedes atender las reservas existentes.";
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

// Qué pasa con la ruta cuando el negocio del personal está suspendido (NEG-044).
type Suspendido = "permitido" | "bloqueado";
type Fila =
  | { clase: "cuenta" | "plataforma" }
  | { clase: "personal" | "dueno" | { permiso: Permiso }; suspendido: Suspendido };

// Matriz de AUT-040 para las rutas existentes, escrita a mano: toda ruta con sesión tiene aquí su fila.
const MATRIZ: Record<string, Fila> = {
  "POST /api/v1/admin/courts": { clase: { permiso: "ADMINISTRAR_CANCHAS" }, suspendido: "bloqueado" },
  "PATCH /api/v1/admin/courts/:id": { clase: { permiso: "ADMINISTRAR_CANCHAS" }, suspendido: "bloqueado" },
  "PUT /api/v1/admin/courts/:id/horarios": { clase: { permiso: "ADMINISTRAR_CANCHAS" }, suspendido: "bloqueado" },
  "GET /api/v1/admin/complexes": { clase: "personal", suspendido: "permitido" },
  "GET /api/v1/admin/negocio": { clase: "personal", suspendido: "permitido" },
  "GET /api/v1/bookings/admin/daily": { clase: "personal", suspendido: "permitido" },
  "GET /api/v1/bookings/admin/all": { clase: { permiso: "VER_RESERVAS" }, suspendido: "permitido" },
  "POST /api/v1/bookings/admin/create": { clase: "personal", suspendido: "bloqueado" },
  "PATCH /api/v1/bookings/admin/:id/status": { clase: "personal", suspendido: "permitido" },
  "PUT /api/v1/bookings/admin/:id/cobro": { clase: { permiso: "COBRAR" }, suspendido: "permitido" },
  "DELETE /api/v1/bookings/admin/:id/cobro": { clase: { permiso: "COBRAR" }, suspendido: "permitido" },
  "POST /api/v1/bookings/admin/bloqueos/vista-previa": { clase: { permiso: "BLOQUEAR_TURNOS" }, suspendido: "bloqueado" },
  "POST /api/v1/bookings/admin/bloqueos": { clase: { permiso: "BLOQUEAR_TURNOS" }, suspendido: "bloqueado" },
  "DELETE /api/v1/bookings/admin/bloqueos/:id": { clase: { permiso: "BLOQUEAR_TURNOS" }, suspendido: "permitido" },
  "DELETE /api/v1/bookings/admin/bloqueos/:id/serie": { clase: { permiso: "BLOQUEAR_TURNOS" }, suspendido: "permitido" },
  "PATCH /api/v1/admin/negocio": { clase: "dueno", suspendido: "bloqueado" },
  "PATCH /api/v1/admin/tema": { clase: "dueno", suspendido: "bloqueado" },
  "GET /api/v1/admin/politica-cobro": { clase: "dueno", suspendido: "permitido" },
  "PATCH /api/v1/admin/politica-cobro": { clase: "dueno", suspendido: "bloqueado" },
  "GET /api/v1/admin/complexes/:id/deposit-percent": { clase: "dueno", suspendido: "permitido" },
  "PATCH /api/v1/admin/complexes/:id/deposit-percent": { clase: "dueno", suspendido: "bloqueado" },
  "GET /api/v1/admin/metrics": { clase: { permiso: "VER_ESTADISTICAS" }, suspendido: "permitido" },
  "GET /api/v1/admin/recaudacion": { clase: { permiso: "VER_ESTADISTICAS" }, suspendido: "permitido" },
  "GET /api/v1/admin/ocupacion": { clase: { permiso: "VER_ESTADISTICAS" }, suspendido: "permitido" },
  "GET /api/v1/admin/empleados": { clase: "dueno", suspendido: "permitido" },
  "POST /api/v1/admin/empleados": { clase: "dueno", suspendido: "bloqueado" },
  "PATCH /api/v1/admin/empleados/:id": { clase: "dueno", suspendido: "permitido" },
  "PUT /api/v1/admin/empleados/:id": { clase: "dueno", suspendido: "permitido" },
  "DELETE /api/v1/admin/empleados/:id": { clase: "dueno", suspendido: "permitido" },
  "POST /api/v1/payments/admin/payments/:paymentId/refund": { clase: { permiso: "REEMBOLSAR" }, suspendido: "permitido" },
  "GET /api/v1/negocio/mercadopago": { clase: "dueno", suspendido: "permitido" },
  "POST /api/v1/negocio/mercadopago/conectar": { clase: "dueno", suspendido: "bloqueado" },
  "DELETE /api/v1/negocio/mercadopago": { clase: "dueno", suspendido: "bloqueado" },
  "GET /api/v1/perfil": { clase: "cuenta" },
  "PATCH /api/v1/perfil": { clase: "cuenta" },
  "PUT /api/v1/perfil/contrasena": { clase: "cuenta" },
  "POST /api/v1/bookings": { clase: "cuenta" },
  "GET /api/v1/bookings/my-bookings": { clase: "cuenta" },
  "PATCH /api/v1/bookings/:id/cancel": { clase: "cuenta" },
  "POST /api/v1/payments/create-preference": { clase: "cuenta" },
  "GET /api/v1/plataforma/negocios": { clase: "plataforma" },
  "POST /api/v1/plataforma/negocios": { clase: "plataforma" },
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

const conPermisos = (permisos: readonly Permiso[], idUsuario: string = randomUUID()) => {
  permisosPorCuenta.set(idUsuario, permisos);
  return conToken("EMPLEADO", idUsuario);
};

const FUTURO = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
const TURNO = { courtId: randomUUID(), startTime: `${FUTURO}T10:00:00.000Z`, endTime: `${FUTURO}T11:00:00.000Z` };
const BLOQUEO = { fecha: FUTURO, turnos: [{ idCancha: randomUUID(), horaInicio: "10:00" }] };

// Un cuerpo válido por ruta bloqueada: sin la suspensión, cada pedido llega hasta la base.
const CUERPOS_VALIDOS: Record<string, object> = {
  "POST /api/v1/admin/courts": {
    complexId: randomUUID(),
    name: "Cancha 1",
    sport: "Fútbol",
    surface: "SINTETICO",
    pricePerSlot: 1000,
  },
  "PATCH /api/v1/admin/courts/:id": { name: "Cancha 2" },
  "PUT /api/v1/admin/courts/:id/horarios": {
    schedules: [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
      dayOfWeek,
      openTime: "08:00",
      closeTime: "23:00",
      slotDurationMinutes: 60,
    })),
  },
  "POST /api/v1/bookings/admin/create": TURNO,
  "POST /api/v1/bookings/admin/bloqueos/vista-previa": BLOQUEO,
  "POST /api/v1/bookings/admin/bloqueos": BLOQUEO,
  "PATCH /api/v1/admin/negocio": { nombre: "Nombre nuevo" },
  "PATCH /api/v1/admin/tema": { tema: "claro" },
  "PATCH /api/v1/admin/politica-cobro": { politicaCobro: "EN_EL_LUGAR" },
  "PATCH /api/v1/admin/complexes/:id/deposit-percent": { depositPercent: 30 },
  "POST /api/v1/admin/empleados": {
    firstName: "Ana",
    lastName: "Pérez",
    email: "ana@prueba.test",
    password: "Clave1234",
    phone: "3704123456",
    permisos: [],
  },
  "POST /api/v1/negocio/mercadopago/conectar": {},
  "DELETE /api/v1/negocio/mercadopago": {},
};

const suspender = (idUsuario: string = randomUUID()): string => {
  suspendidos.add(idUsuario);
  return idUsuario;
};

const pedir = (fila: string, cabeceras: Record<string, string> = {}, cuerpo: object = {}) => {
  const [metodo, plantilla] = fila.split(" ");
  const ruta = plantilla.replace(/:\w+/g, () => randomUUID());

  return request(app)[metodo.toLowerCase() as Metodo](ruta).set(cabeceras).send(cuerpo);
};

describe("Matriz de permisos por ruta (AUT-009, AUT-040, ADM-001, ADM-052, ADM-054, CAN-011, RES-017)", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    // Con Prisma simulado, los pedidos autorizados fallan más adelante y el manejador lo registra.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    buscarCuenta.mockImplementation(async ({ where, select }: { where: { id: string }; select?: object }) => {
      // La confirmación de la cuenta pide el negocio; cualquier otra lectura de usuarios se anota.
      if (!select || !("negocio" in select)) operaciones.push("user.findUnique");
      const negocio = { activo: !suspendidos.has(where.id) };
      if (duenos.has(where.id)) return { ...cuentaDeDuenoActivo(), negocio };
      return {
        activo: where.id !== ID_DESACTIVADO,
        role: "EMPLEADO",
        negocioId: ID_NEGOCIO_DE_PRUEBA,
        permisos: permisosPorCuenta.get(where.id) ?? [],
        negocio,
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

  const FILAS = Object.entries(MATRIZ).map(([fila, { clase }]) => ({ fila, clase, nombre: nombreDe(clase) }));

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

  const FILAS_CON_PERMISO = Object.entries(MATRIZ).flatMap(([fila, { clase }]) =>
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

  const FILAS_CERRADAS = Object.entries(MATRIZ).flatMap(([fila, { clase }]) =>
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

  const esperarSuspendido = (respuesta: request.Response) => {
    expect(respuesta.status).toBe(403);
    expect(respuesta.body.detail).toBe(MENSAJE_SUSPENDIDO);
  };

  const limpiarRegistro = () => {
    operaciones.length = 0;
    llamadasMercadoPago.length = 0;
    buscarCuenta.mockClear();
  };

  // El dueño siempre; además, el empleado que sin la suspensión podría usar la ruta.
  const DEL_PERSONAL = Object.entries(MATRIZ).flatMap(([fila, datos]) => {
    if (!("suspendido" in datos)) return [];
    const { clase, suspendido } = datos;
    const actores = [{ actor: "el dueño", firmar: () => conToken("DUENO", suspender()) }];

    if (clase !== "dueno") {
      actores.push({
        actor: "el empleado con el acceso",
        firmar: () => conPermisos(clase === "personal" ? [] : necesarios(clase.permiso), suspender()),
      });
    }

    return actores.map((actor) => ({ fila, clase, suspendido, ...actor }));
  });
  const BLOQUEADAS = DEL_PERSONAL.filter(({ suspendido }) => suspendido === "bloqueado");
  const PERMITIDAS = DEL_PERSONAL.filter(({ suspendido }) => suspendido === "permitido");

  describe("con el negocio suspendido (NEG-044, AUT-040)", () => {
    it("tiene un cuerpo válido para cada ruta bloqueada", () => {
      expect([...new Set(BLOQUEADAS.map(({ fila }) => fila))].sort()).toEqual(
        Object.keys(CUERPOS_VALIDOS).sort(),
      );
    });

    it.each(BLOQUEADAS)(
      "$fila responde 403 a $actor sin tocar la base ni Mercado Pago",
      async ({ fila, firmar }) => {
        const cabeceras = firmar();
        limpiarRegistro();

        esperarSuspendido(await pedir(fila, cabeceras, CUERPOS_VALIDOS[fila]));

        expect(buscarCuenta).toHaveBeenCalledTimes(1);
        expect(operaciones).toEqual([]);
        expect(llamadasMercadoPago).toEqual([]);
      },
    );

    it.each(BLOQUEADAS)("$fila responde 403 a $actor antes de validar el pedido", async ({ fila, firmar }) => {
      esperarSuspendido(await pedir(fila, firmar()));
    });

    // Control: el mismo pedido con el negocio activo sí llega a la base, así que el registro vacío
    // de arriba significa que la suspensión lo frenó.
    it.each(Object.keys(CUERPOS_VALIDOS))("%s con el negocio activo llega a la base", async (fila) => {
      const cabeceras = conToken("DUENO");
      limpiarRegistro();

      const respuesta = await pedir(fila, cabeceras, CUERPOS_VALIDOS[fila]);

      expect([401, 403]).not.toContain(respuesta.status);
      expect(operaciones.length).toBeGreaterThan(0);
    });

    it("conectar Mercado Pago con el negocio activo llega al adaptador", async () => {
      for (const variable of ["CLIENT_ID", "CLIENT_SECRET", "WEBHOOK_SECRET", "CLAVE_CIFRADO"]) {
        vi.stubEnv(`MERCADOPAGO_${variable}`, "valor-de-prueba");
      }
      vi.stubEnv("BACKEND_URL", "http://localhost:3000");
      respuestas.set("negocio.findUnique", { activo: true });
      limpiarRegistro();

      await pedir("POST /api/v1/negocio/mercadopago/conectar", conToken("DUENO"));
      respuestas.clear();

      expect(llamadasMercadoPago).toContain("armarUrlAutorizacion");
    });

    it.each(PERMITIDAS)("$fila sigue permitida para $actor", async ({ fila, firmar }) => {
      const respuesta = await pedir(fila, firmar());

      expect([401, 403]).not.toContain(respuesta.status);
    });

    const SIN_ACCESO = Object.entries(MATRIZ).flatMap(([fila, { clase }]) => {
      if (clase === "dueno") return [{ fila, permisos: TODOS_LOS_PERMISOS }];
      return typeof clase === "string" ? [] : [{ fila, permisos: todosMenos(clase.permiso) }];
    });

    it.each(SIN_ACCESO)("$fila responde al empleado sin el acceso el 403 de acceso", async ({ fila, permisos }) => {
      esperarProhibido(await pedir(fila, conPermisos(permisos, suspender())));
    });

    const DE_CUENTA = Object.entries(MATRIZ).flatMap(([fila, { clase }]) => (clase === "cuenta" ? [fila] : []));

    it.each(DE_CUENTA)("%s no cambia para el dueño ni para el empleado", async (fila) => {
      for (const cabeceras of [conToken("DUENO", suspender()), conToken("EMPLEADO", suspender())]) {
        const respuesta = await pedir(fila, cabeceras);

        expect([401, 403]).not.toContain(respuesta.status);
      }
    });
  });

  describe("exigirNegocioActivo (D2)", () => {
    const ejecutar = (pedido: Partial<express.Request>) => {
      const siguiente = vi.fn();
      exigirNegocioActivo(pedido as express.Request, {} as express.Response, siguiente);
      return siguiente;
    };

    it.each([
      ["está suspendido", { negocioSuspendido: true }],
      // Ante la duda, cerrado: sin el dato del negocio nadie pasa.
      ["no se conoce", {}],
    ])("rechaza con 403 cuando el estado del negocio %s", (_caso, pedido) => {
      expect(ejecutar(pedido)).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ statusCode: 403, message: MENSAJE_SUSPENDIDO }),
      );
    });

    it("deja pasar cuando el negocio está activo", () => {
      expect(ejecutar({ negocioSuspendido: false })).toHaveBeenCalledExactlyOnceWith(undefined);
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
