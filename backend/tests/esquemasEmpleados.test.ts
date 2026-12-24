import { describe, expect, it } from "vitest";
import {
  altaEmpleadoSchema,
  edicionEmpleadoSchema,
} from "../src/modules/empleados/empleados.dto.js";

// Cuerpos del alta y de la edición de un empleado (AUT-042, NEG-035, NEG-039, decisión D32).

const ACCESO_DESCONOCIDO = "Hay un acceso desconocido.";
const ACCESOS_REPETIDOS = "Hay accesos repetidos.";
const FALTA_VER_RESERVAS = "Para reembolsar pagos hace falta ver todas las reservas.";
const ACCESOS_OBLIGATORIOS = "Los accesos son obligatorios.";
const CONTRASENA_CORTA = "La contraseña debe tener al menos 8 caracteres";

const datos = {
  firstName: "Ana",
  lastName: "Gómez",
  email: "ana@prueba.test",
  phone: "5491155551234",
  password: "ClaveSegura123",
  permisos: ["COBRAR"],
};

/** Los errores tal como salen en la respuesta 400: campo y mensaje. Sin errores, una lista vacía. */
const erroresDe = (esquema: typeof altaEmpleadoSchema | typeof edicionEmpleadoSchema, cuerpo: object) => {
  const resultado = esquema.safeParse(cuerpo);
  return resultado.success
    ? []
    : resultado.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
};

describe.each([
  ["alta", altaEmpleadoSchema],
  ["edición", edicionEmpleadoSchema],
])("Accesos en la %s de un empleado (AUT-042)", (_nombre, esquema) => {
  it.each([
    ["ausentes", undefined, ACCESOS_OBLIGATORIOS],
    ["nulos", null, ACCESOS_OBLIGATORIOS],
    ["un texto y no una lista", "COBRAR", ACCESOS_OBLIGATORIOS],
    ["con un valor desconocido", ["COBRAR", "BORRAR_TODO"], ACCESO_DESCONOCIDO],
    ["con un valor que no es texto", [1], ACCESO_DESCONOCIDO],
    ["con un valor repetido", ["COBRAR", "COBRAR"], ACCESOS_REPETIDOS],
    ["con REEMBOLSAR sin VER_RESERVAS", ["COBRAR", "REEMBOLSAR"], FALTA_VER_RESERVAS],
    ["con varios defectos a la vez", ["REEMBOLSAR", "REEMBOLSAR", "OTRO"], ACCESO_DESCONOCIDO],
  ])("rechaza los accesos %s con un solo error en `permisos`", (_caso, permisos, message) => {
    expect(erroresDe(esquema, { ...datos, permisos })).toStrictEqual([{ field: "permisos", message }]);
  });

  it("acepta la lista vacía", () => {
    expect(esquema.parse({ ...datos, permisos: [] }).permisos).toStrictEqual([]);
  });

  it("devuelve los accesos en el orden de AUT-042, sin completar ni quitar ninguno", () => {
    const permisos = [
      "REEMBOLSAR",
      "VER_ESTADISTICAS",
      "ADMINISTRAR_CANCHAS",
      "VER_RESERVAS",
      "BLOQUEAR_TURNOS",
      "COBRAR",
    ];

    expect(esquema.parse({ ...datos, permisos }).permisos).toStrictEqual([...permisos].reverse());
    expect(esquema.parse({ ...datos, permisos: ["VER_RESERVAS", "COBRAR"] }).permisos).toStrictEqual([
      "COBRAR",
      "VER_RESERVAS",
    ]);
  });

  it("descarta role, negocioId y activo", () => {
    const leido = esquema.parse({ ...datos, role: "DUENO", negocioId: "otro", activo: false });

    expect(leido).toStrictEqual(datos);
  });
});

describe("Contraseña en la edición de un empleado (NEG-039)", () => {
  const { password: _sinUsar, ...sinContrasena } = datos;

  it.each([
    ["ausente", sinContrasena],
    ["vacía", { ...datos, password: "" }],
  ])("%s no es un error y no llega ningún valor", (_caso, cuerpo) => {
    expect(erroresDe(edicionEmpleadoSchema, cuerpo)).toStrictEqual([]);
    expect(edicionEmpleadoSchema.parse(cuerpo).password).toBeUndefined();
  });

  it("corta se rechaza en `password`", () => {
    expect(erroresDe(edicionEmpleadoSchema, { ...datos, password: "Ab1" })).toStrictEqual([
      { field: "password", message: CONTRASENA_CORTA },
    ]);
  });

  it("válida se conserva", () => {
    expect(edicionEmpleadoSchema.parse(datos).password).toBe("ClaveSegura123");
  });

  it("sigue siendo obligatoria en el alta", () => {
    expect(erroresDe(altaEmpleadoSchema, sinContrasena).map((error) => error.field)).toStrictEqual([
      "password",
    ]);
  });
});
