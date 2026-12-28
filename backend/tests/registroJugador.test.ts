import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { Express } from "express";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { buscarUsuario, crearUsuario, crearSesion } = vi.hoisted(() => ({
  buscarUsuario: vi.fn(),
  crearUsuario: vi.fn(),
  crearSesion: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  const cliente = { user: { findUnique: buscarUsuario, create: crearUsuario } };
  return {
    prisma: {
      ...cliente,
      $transaction: <T>(operacion: (transaccion: typeof cliente) => Promise<T>) => operacion(cliente),
    },
  };
});

vi.mock("../src/modules/auth/sesion.service.js", () => ({
  OPCIONES_DE_TRANSACCION: { maxWait: 5000, timeout: 10000 },
  SesionService: class {
    crearSesion = crearSesion;
  },
}));

const { loginSchema, registerSchema } = await import("../src/modules/auth/auth.dto.js");
const { altaNegocioSchema } = await import("../src/modules/negocios/negocio.dto.js");
const { AuthService } = await import("../src/modules/auth/auth.service.js");
const { ConflictError } = await import("../src/core/errors/AppError.js");

const MENSAJE_CORREO_EN_USO = "El correo electrónico ya se encuentra en uso";
const MENSAJE_CONTRASENA_LARGA = "La contraseña no puede superar los 72 bytes";

// "A1" cumple la mayúscula y el número; el resto fija la cantidad de bytes.
const CONTRASENA_DE_72_BYTES = `A1${"a".repeat(70)}`;
const CONTRASENA_DE_73_BYTES = `A1${"a".repeat(71)}`;
// 38 caracteres que ocupan 74 bytes: cada "ñ" son dos bytes en UTF-8.
const CONTRASENA_DE_38_CARACTERES_Y_74_BYTES = `A1${"ñ".repeat(36)}`;
const CONTRASENA_DE_37_CARACTERES_Y_72_BYTES = `A1${"ñ".repeat(35)}`;

const correoDeLargo = (largo: number): string => `${"a".repeat(largo - "@b.com".length)}@b.com`;

const cuerpo = (cambios: Record<string, unknown> = {}) => ({
  email: "juan@example.com",
  password: "ClaveSegura123",
  firstName: "Juan",
  lastName: "Pérez",
  phone: "5491155551234",
  ...cambios,
});

const mensajesDe = (datos: unknown, campo: string): string[] => {
  const resultado = registerSchema.safeParse(datos);
  if (resultado.success) return [];
  return resultado.error.issues
    .filter((problema) => problema.path.join(".") === campo)
    .map((problema) => problema.message);
};

describe("registerSchema (AUT-002)", () => {
  it("recorta y pasa a minúsculas el correo antes de validarlo", () => {
    const resultado = registerSchema.safeParse(cuerpo({ email: "  Juan@Example.COM " }));

    expect(resultado.success).toBe(true);
    expect(resultado.data?.email).toBe("juan@example.com");
  });

  it("guarda el nombre y el apellido sin los espacios de los extremos", () => {
    const resultado = registerSchema.safeParse(
      cuerpo({ firstName: "  Ana ", lastName: " Gómez  " }),
    );

    expect(resultado.data).toMatchObject({ firstName: "Ana", lastName: "Gómez" });
  });

  it.each([
    ["firstName", "  ", "El nombre debe tener al menos 2 caracteres"],
    ["firstName", " a ", "El nombre debe tener al menos 2 caracteres"],
    ["lastName", "  ", "El apellido debe tener al menos 2 caracteres"],
    ["lastName", " a ", "El apellido debe tener al menos 2 caracteres"],
  ])("rechaza %s igual a %j", (campo, valor, mensaje) => {
    expect(mensajesDe(cuerpo({ [campo]: valor }), campo)).toEqual([mensaje]);
  });

  it.each([
    ["firstName", "El nombre no puede superar los 100 caracteres"],
    ["lastName", "El apellido no puede superar los 100 caracteres"],
  ])("rechaza %s de 101 caracteres y acepta uno de 100", (campo, mensaje) => {
    expect(mensajesDe(cuerpo({ [campo]: "a".repeat(101) }), campo)).toEqual([mensaje]);
    expect(registerSchema.safeParse(cuerpo({ [campo]: "a".repeat(100) })).success).toBe(true);
  });

  it("rechaza un correo de más de 255 caracteres y acepta uno de 255", () => {
    expect(mensajesDe(cuerpo({ email: correoDeLargo(256) }), "email")).toEqual([
      "El correo electrónico no puede superar los 255 caracteres",
    ]);
    expect(registerSchema.safeParse(cuerpo({ email: correoDeLargo(255) })).success).toBe(true);
  });

  it.each([
    ["ausente", undefined, "phone es obligatorio"],
    ["con letras", "abc", "phone debe tener entre 8 y 15 dígitos"],
    ["de 5 dígitos", "12345", "phone debe tener entre 8 y 15 dígitos"],
    ["de 16 dígitos", "1".repeat(16), "phone debe tener entre 8 y 15 dígitos"],
  ])("rechaza un teléfono %s nombrando phone", (_caso, phone, mensaje) => {
    expect(mensajesDe(cuerpo({ phone }), "phone")).toEqual([mensaje]);
  });

  it("normaliza un teléfono escrito con formato libre", () => {
    const resultado = registerSchema.safeParse(cuerpo({ phone: "+54 9 11 5555-1234" }));

    expect(resultado.data?.phone).toBe("5491155551234");
  });

  it.each([
    ["de 72 bytes", CONTRASENA_DE_72_BYTES],
    ["de 37 caracteres y 72 bytes", CONTRASENA_DE_37_CARACTERES_Y_72_BYTES],
  ])("acepta una contraseña %s", (_caso, password) => {
    expect(registerSchema.safeParse(cuerpo({ password })).success).toBe(true);
  });

  it.each([
    ["de 73 bytes", CONTRASENA_DE_73_BYTES],
    ["de 38 caracteres y 74 bytes", CONTRASENA_DE_38_CARACTERES_Y_74_BYTES],
  ])("rechaza una contraseña %s", (_caso, password) => {
    expect(mensajesDe(cuerpo({ password }), "password")).toEqual([MENSAJE_CONTRASENA_LARGA]);
  });
});

describe("máximo de la contraseña fuera del registro (NEG-007, AUT-004)", () => {
  it("el alta de dueño rechaza 73 bytes con el mismo mensaje que el registro", () => {
    const resultado = altaNegocioSchema.safeParse({
      negocio: { nombre: "Padel Norte", slug: "padel-norte" },
      dueno: {
        email: "dueno@padelnorte.com",
        password: CONTRASENA_DE_73_BYTES,
        firstName: "Ana",
        lastName: "Pérez",
        phone: "5491155551234",
      },
      complejo: { nombre: "Complejo Norte", direccion: "Calle Falsa 123" },
    });

    expect(resultado.success).toBe(false);
    expect(
      resultado.error?.issues.map((problema) => [problema.path.join("."), problema.message]),
    ).toEqual([["dueno.password", MENSAJE_CONTRASENA_LARGA]]);
  });

  it("el inicio de sesión no limita la longitud de la contraseña", () => {
    const resultado = loginSchema.safeParse({
      email: "juan@example.com",
      password: CONTRASENA_DE_73_BYTES,
    });

    expect(resultado.data?.password).toBe(CONTRASENA_DE_73_BYTES);
  });
});

const errorDeUnicidad = (destino: string | string[]) =>
  new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: Prisma.prismaVersion.client,
    meta: { target: destino },
  });

describe("AuthService.register ante una carrera por el correo (AUT-001)", () => {
  const servicio = new AuthService();

  beforeEach(() => {
    buscarUsuario.mockReset();
    crearUsuario.mockReset();
    // La consulta previa no ve la otra cuenta: la detecta recién el índice único.
    buscarUsuario.mockResolvedValue(null);
  });

  it.each([
    ["como arreglo", ["email"]],
    ["como nombre del índice", "users_email_key"],
  ])("traduce el P2002 del correo (destino %s) a un 409", async (_caso, destino) => {
    crearUsuario.mockRejectedValue(errorDeUnicidad(destino));

    const registro = servicio.register(cuerpo());

    await expect(registro).rejects.toBeInstanceOf(ConflictError);
    await expect(registro).rejects.toMatchObject({
      statusCode: 409,
      message: MENSAJE_CORREO_EN_USO,
    });
  });

  it.each([
    ["un P2002 de otro campo", errorDeUnicidad(["hash_token"])],
    ["un error que no es de unicidad", new Error("base caída")],
  ])("relanza %s sin cambiarlo", async (_caso, error) => {
    crearUsuario.mockRejectedValue(error);

    await expect(servicio.register(cuerpo())).rejects.toBe(error);
  });
});

describe("POST /auth/register (AUT-001, AUT-002)", () => {
  const RUTA = "/api/v1/auth/register";
  let app: Express;

  beforeEach(async () => {
    // Una aplicación nueva por caso: el contador del limitador no se arrastra entre pruebas.
    vi.resetModules();
    vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
    buscarUsuario.mockReset();
    buscarUsuario.mockResolvedValue(null);
    crearUsuario.mockReset();
    crearUsuario.mockResolvedValue({
      id: randomUUID(),
      email: "juan@example.com",
      firstName: "Juan",
      lastName: "Pérez",
      role: "JUGADOR",
      negocioId: null,
    });
    crearSesion.mockReset();
    crearSesion.mockResolvedValue("r".repeat(43));
    app = (await import("../src/app.js")).default;
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ["firstName", "a".repeat(101)],
    ["lastName", "a".repeat(101)],
    ["email", correoDeLargo(256)],
    ["phone", "1".repeat(31)],
    ["phone", "abc"],
  ])("responde 400, no 500, con errors sobre %s y no crea el usuario", async (campo, valor) => {
    const respuesta = await request(app)
      .post(RUTA)
      .send(cuerpo({ [campo]: valor }));

    expect(respuesta.status).toBe(400);
    expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: campo })]);
    expect(buscarUsuario).not.toHaveBeenCalled();
    expect(crearUsuario).not.toHaveBeenCalled();
  });

  it("responde 201 y guarda el teléfono normalizado", async () => {
    const respuesta = await request(app)
      .post(RUTA)
      .send(cuerpo({ phone: "+54 9 11 5555-1234" }));

    expect(respuesta.status).toBe(201);
    expect(crearUsuario.mock.calls[0][0].data.phone).toBe("5491155551234");
  });

  it("responde 409 con el detalle cuando el correo se ocupó entre la consulta y el alta", async () => {
    crearUsuario.mockRejectedValue(errorDeUnicidad(["email"]));

    const respuesta = await request(app).post(RUTA).send(cuerpo());

    expect(respuesta.status).toBe(409);
    expect(respuesta.body.detail).toBe(MENSAJE_CORREO_EN_USO);
  });
});
