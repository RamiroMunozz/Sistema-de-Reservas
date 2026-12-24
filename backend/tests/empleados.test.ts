import { randomUUID } from "node:crypto";
import type { PermisoEmpleado } from "@prisma/client";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi, type MockInstance } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Alta y listado de empleados con datos reales (NEG-035, NEG-036, NEG-038). Solo corre contra la
// base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/admin/empleados";
const MENSAJE_CORREO_EN_USO = "El correo electrónico ya se encuentra en uso";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";
const CONTRASENA = "ClaveSegura123";

type Autorizacion = { Authorization: string };

interface Lado {
  negocio: NegocioDePrueba;
  idDueno: string;
  correoDueno: string;
  dueno: Autorizacion;
}

interface Alta {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  permisos: string[];
}

interface Empleado {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  activo: boolean;
  permisos: PermisoEmpleado[];
}

const correoNuevo = (prefijo: string): string => `${prefijo}-${randomUUID()}@prueba.test`;

const datosDeAlta = (cambios: Partial<Alta> = {}): Alta => ({
  firstName: "Ana",
  lastName: "Gómez",
  email: correoNuevo("empleado"),
  phone: "5491155551234",
  password: CONTRASENA,
  permisos: [],
  ...cambios,
});

describe.skipIf(!URL_BASE_DE_PRUEBA)("Empleados del negocio: alta y listado", () => {
  let a: Lado;
  let b: Lado;
  const idsDeClientes: string[] = [];

  const crearUsuario = async (
    role: "JUGADOR" | "DUENO" | "EMPLEADO",
    negocioId: string | null,
    cambios: {
      email?: string;
      activo?: boolean;
      createdAt?: Date;
      permisos?: PermisoEmpleado[];
      eliminadoEn?: Date;
    } = {},
  ) =>
    prisma.user.create({
      data: {
        email: correoNuevo(role.toLowerCase()),
        passwordHash: "hash",
        firstName: "Cuenta",
        lastName: "Existente",
        phone: "1155550000",
        role,
        negocioId,
        ...cambios,
      },
    });

  const crearLado = async (): Promise<Lado> => {
    const negocio = await crearNegocioDePrueba();
    const dueno = await crearUsuario("DUENO", negocio.id);
    return {
      negocio,
      idDueno: dueno.id,
      correoDueno: dueno.email,
      dueno: {
        Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("DUENO", dueno.id, negocio.id))}`,
      },
    };
  };

  const alta = (lado: Lado, cuerpo: object) => request(app).post(RUTA).set(lado.dueno).send(cuerpo);
  const listar = (lado: Lado) => request(app).get(RUTA).set(lado.dueno);
  const ingresar = (email: string, password = CONTRASENA) =>
    request(app).post("/api/v1/auth/login").send({ email, password });
  const empleadosDe = (lado: Lado) =>
    prisma.user.count({ where: { negocioId: lado.negocio.id, role: "EMPLEADO" } });

  // Los lados propios de un caso se registran para borrarlos al final.
  const ladosCreados: Lado[] = [];
  const nuevoLado = async (): Promise<Lado> => {
    const lado = await crearLado();
    ladosCreados.push(lado);
    return lado;
  };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    a = await nuevoLado();
    b = await nuevoLado();
  });

  afterAll(async () => {
    for (const lado of ladosCreados) await borrarNegocioDePrueba(lado.negocio.id);
    await prisma.user.deleteMany({ where: { id: { in: idsDeClientes } } });
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe("POST /admin/empleados (NEG-035)", () => {
    it("responde 201 sin contraseña ni hash y crea un empleado activo del negocio del token", async () => {
      const datos = datosDeAlta({
        firstName: "  Ana  ",
        email: ` ${correoNuevo("Nueva").toUpperCase()} `,
        phone: "+54 9 11 5555-1234",
        permisos: ["REEMBOLSAR", "COBRAR", "VER_RESERVAS"],
      });
      const email = datos.email.trim().toLowerCase();

      const respuesta = await alta(a, datos);

      expect(respuesta.status).toBe(201);
      expect(respuesta.body).toEqual({
        id: expect.any(String),
        firstName: "Ana",
        lastName: "Gómez",
        email,
        phone: "5491155551234",
        activo: true,
        // En el orden de AUT-042, no en el del pedido.
        permisos: ["COBRAR", "VER_RESERVAS", "REEMBOLSAR"],
      });
      const cuenta = await prisma.user.findUniqueOrThrow({
        where: { id: respuesta.body.id },
        include: { sesiones: true },
      });
      expect(cuenta).toMatchObject({ role: "EMPLEADO", negocioId: a.negocio.id, activo: true });
      expect(cuenta.permisos).toStrictEqual(["COBRAR", "VER_RESERVAS", "REEMBOLSAR"]);
      expect(cuenta.passwordHash).not.toBe(CONTRASENA);
      // El alta no abre sesión: el empleado ingresa por su cuenta.
      expect(cuenta.sesiones).toEqual([]);
    });

    it("el empleado creado ingresa con su contraseña y su token identifica el negocio (AUT-004, AUT-006)", async () => {
      const datos = datosDeAlta();
      const creado = await alta(a, datos);

      const respuesta = await ingresar(datos.email);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.user).toStrictEqual({
        id: creado.body.id,
        email: datos.email,
        firstName: "Ana",
        lastName: "Gómez",
        role: "EMPLEADO",
      });
      expect(jwt.verify(respuesta.body.accessToken, SECRETO_DE_PRUEBA)).toMatchObject({
        userId: creado.body.id,
        role: "EMPLEADO",
        negocioId: a.negocio.id,
      });
    });

    it.each([
      ["sin firstName", "firstName", { firstName: undefined }],
      ["con un nombre de una letra", "firstName", { firstName: " a " }],
      ["sin lastName", "lastName", { lastName: undefined }],
      ["con un apellido de 101 caracteres", "lastName", { lastName: "a".repeat(101) }],
      ["sin email", "email", { email: undefined }],
      ["con un correo mal formado", "email", { email: "sin-arroba" }],
      ["sin phone", "phone", { phone: undefined }],
      ["con un teléfono con letras", "phone", { phone: "abc" }],
      ["sin password", "password", { password: undefined }],
      ["con una contraseña sin mayúscula ni número", "password", { password: "clavedebil" }],
      ["sin permisos", "permisos", { permisos: undefined }],
      ["con un acceso desconocido", "permisos", { permisos: ["TODO"] }],
      ["con un acceso repetido", "permisos", { permisos: ["COBRAR", "COBRAR"] }],
      ["con REEMBOLSAR sin VER_RESERVAS", "permisos", { permisos: ["REEMBOLSAR"] }],
    ])("responde 400 %s y no crea la cuenta", async (_caso, campo, cambios) => {
      const antes = await empleadosDe(a);

      const respuesta = await alta(a, { ...datosDeAlta(), ...cambios });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors.map((error: { field: string }) => error.field)).toContain(campo);
      expect(await empleadosDe(a)).toBe(antes);
    });

    it.each(["un cliente", "el dueño propio", "el dueño de B", "un empleado de B"])(
      "responde 409 con el correo de %s en otras mayúsculas y no modifica la cuenta",
      async (titular) => {
        const correos: Record<string, () => Promise<string>> = {
          "un cliente": async () => {
            const cliente = await crearUsuario("JUGADOR", null);
            idsDeClientes.push(cliente.id);
            return cliente.email;
          },
          "el dueño propio": async () => a.correoDueno,
          "el dueño de B": async () => b.correoDueno,
          "un empleado de B": async () => (await crearUsuario("EMPLEADO", b.negocio.id)).email,
        };
        const email = await correos[titular]();
        const antes = await prisma.user.findUniqueOrThrow({ where: { email } });
        const empleados = await empleadosDe(a);

        const respuesta = await alta(a, datosDeAlta({ email: email.toUpperCase() }));

        expect(respuesta.status).toBe(409);
        expect(respuesta.body.detail).toBe(MENSAJE_CORREO_EN_USO);
        expect(await prisma.user.findUniqueOrThrow({ where: { email } })).toEqual(antes);
        expect(await empleadosDe(a)).toBe(empleados);
      },
    );

    it("crea la cuenta sin accesos con la lista vacía (AUT-042)", async () => {
      const respuesta = await alta(a, datosDeAlta({ permisos: [] }));

      expect(respuesta.status).toBe(201);
      expect(respuesta.body.permisos).toStrictEqual([]);
    });

    it("el ingreso, la renovación y el registro no llevan accesos en `user` (AUT-032)", async () => {
      const datos = datosDeAlta({ permisos: ["COBRAR"] });
      const creado = await alta(a, datos);
      const registro = await request(app).post("/api/v1/auth/register").send({
        firstName: "Cliente",
        lastName: "Nuevo",
        email: correoNuevo("cliente"),
        phone: "1155550000",
        password: CONTRASENA,
      });
      idsDeClientes.push(registro.body.user.id);

      const ingreso = await ingresar(datos.email);
      const renovacion = await request(app)
        .post("/api/v1/auth/refresh")
        .send({ refreshToken: ingreso.body.refreshToken });

      expect([creado.status, registro.status, ingreso.status, renovacion.status]).toEqual([201, 201, 200, 200]);
      for (const respuesta of [registro, ingreso, renovacion]) {
        expect(respuesta.body.user).not.toHaveProperty("permisos");
      }
    });

    it("descarta role, negocioId y activo del cuerpo (NEG-035, AUT-015)", async () => {
      const respuesta = await alta(a, {
        ...datosDeAlta(),
        role: "DUENO",
        negocioId: b.negocio.id,
        activo: false,
      });

      expect(respuesta.status).toBe(201);
      expect(respuesta.body.activo).toBe(true);
      expect(await prisma.user.findUniqueOrThrow({ where: { id: respuesta.body.id } })).toMatchObject(
        { role: "EMPLEADO", negocioId: a.negocio.id, activo: true },
      );
    });

    it("permite varios empleados y todos ingresan", async () => {
      const lado = await nuevoLado();
      const altas = [datosDeAlta(), datosDeAlta(), datosDeAlta()];

      for (const datos of altas) {
        expect((await alta(lado, datos)).status).toBe(201);
      }

      expect(await empleadosDe(lado)).toBe(3);
      for (const datos of altas) {
        expect((await ingresar(datos.email)).status).toBe(200);
      }
    });

    it("dos altas simultáneas con el mismo correo dan un 201, un 409 y una sola cuenta", async () => {
      const email = correoNuevo("simultaneo");

      const respuestas = await Promise.all([
        alta(a, datosDeAlta({ email })),
        alta(b, datosDeAlta({ email })),
      ]);

      expect(respuestas.map((respuesta) => respuesta.status).sort()).toEqual([201, 409]);
      expect(respuestas.find((respuesta) => respuesta.status === 409)?.body.detail).toBe(
        MENSAJE_CORREO_EN_USO,
      );
      expect(await prisma.user.count({ where: { email } })).toBe(1);
    });
  });

  describe("GET /admin/empleados (NEG-036)", () => {
    it("devuelve los activos y los inactivos del propio negocio, del más antiguo al más nuevo", async () => {
      const lado = await nuevoLado();
      const nuevo = await crearUsuario("EMPLEADO", lado.negocio.id, {
        createdAt: new Date("2026-02-01T00:00:00.000Z"),
        permisos: ["COBRAR", "VER_RESERVAS"],
      });
      // Una cuenta eliminada, marcada en la base: no se lista (NEG-040).
      await crearUsuario("EMPLEADO", lado.negocio.id, {
        activo: false,
        eliminadoEn: new Date("2026-03-01T00:00:00.000Z"),
      });
      const inactivo = await crearUsuario("EMPLEADO", lado.negocio.id, {
        activo: false,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      });
      await crearUsuario("EMPLEADO", b.negocio.id);

      const respuesta = await listar(lado);

      expect(respuesta.status).toBe(200);
      // Ni el dueño, ni los empleados de B, ni las eliminadas, ni hashes o sesiones.
      const esperado = (cuenta: typeof nuevo): Empleado => ({
        id: cuenta.id,
        firstName: cuenta.firstName,
        lastName: cuenta.lastName,
        email: cuenta.email,
        phone: cuenta.phone,
        activo: cuenta.activo,
        permisos: cuenta.permisos,
      });
      expect(respuesta.body).toEqual([esperado(inactivo), esperado(nuevo)]);
    });

    it("responde 200 con una lista vacía si el negocio no tiene empleados", async () => {
      const lado = await nuevoLado();

      const respuesta = await listar(lado);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual([]);
    });
  });

  describe("acceso y registro (NEG-038, AUT-040)", () => {
    it("un empleado recibe 403 al listar y al crear, y nada cambia", async () => {
      const empleado = await crearUsuario("EMPLEADO", a.negocio.id);
      const cabecera = {
        Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("EMPLEADO", empleado.id, a.negocio.id))}`,
      };
      const antes = await empleadosDe(a);

      const lista = await request(app).get(RUTA).set(cabecera);
      const creacion = await request(app).post(RUTA).set(cabecera).send(datosDeAlta());

      for (const respuesta of [lista, creacion]) {
        expect(respuesta.status).toBe(403);
        expect(respuesta.body.detail).toBe(MENSAJE_PROHIBIDO);
      }
      expect(await empleadosDe(a)).toBe(antes);
    });

    it("registra el alta confirmada sin correo, teléfono ni contraseña", async () => {
      const consola: MockInstance[] = [
        vi.spyOn(console, "info"),
        vi.spyOn(console, "log"),
        vi.spyOn(console, "warn"),
        vi.spyOn(console, "error"),
      ];
      for (const espia of consola) espia.mockImplementation(() => undefined).mockClear();
      const datos = datosDeAlta({ phone: "5491177778888" });

      const creado = await alta(a, datos);
      await alta(a, datos); // 409: no registra nada.

      expect(consola.flatMap((espia) => espia.mock.calls)).toEqual([
        [`[EMPLEADOS] El dueño ${a.idDueno} creó la cuenta de empleado ${creado.body.id}.`],
      ]);
    });
  });
});
