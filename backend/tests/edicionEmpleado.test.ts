import { randomUUID } from "node:crypto";
import type { PermisoEmpleado, Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { MENSAJE_CUENTA_DESACTIVADA } from "../src/modules/auth/mensajes.js";
import { SesionService } from "../src/modules/auth/sesion.service.js";
import { generarToken, hashearToken } from "../src/modules/public/tokenAcceso.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Edición de la cuenta de un empleado con datos reales (NEG-038, NEG-039). Solo corre contra la base
// descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/admin/empleados";
const RUTA_HISTORIAL = "/api/v1/bookings/admin/all";
const MENSAJE_CORREO_EN_USO = "El correo electrónico ya se encuentra en uso";
const CONTRASENA = "ClaveSegura123";
const NUEVA = "OtraClave456";
// Pocas rondas: el costo real del hash no es parte de lo que se prueba.
const RONDAS_DE_PRUEBA = 4;

type Rol = "JUGADOR" | "DUENO" | "EMPLEADO";

interface Cuenta {
  id: string;
  email: string;
  token: { Authorization: string };
}

interface Edicion {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  permisos: PermisoEmpleado[];
  password?: string;
}

const correoNuevo = (prefijo: string): string => `${prefijo}-${randomUUID()}@prueba.test`;

const sinRuta = ({ instance: _instance, ...cuerpo }: Record<string, unknown>) => cuerpo;

describe.skipIf(!URL_BASE_DE_PRUEBA)("Empleados del negocio: edición de la cuenta (NEG-039)", () => {
  let negocio: NegocioDePrueba;
  let otroNegocio: NegocioDePrueba;
  let dueno: Cuenta;
  let duenoAjeno: Cuenta;
  let hash: string;
  const idsDeClientes: string[] = [];

  const crearCuenta = async (
    role: Rol,
    negocioId: string | null,
    cambios: Partial<Prisma.UserUncheckedCreateInput> = {},
  ): Promise<Cuenta> => {
    const id = randomUUID();
    const email = correoNuevo(role.toLowerCase());
    await prisma.user.create({
      data: {
        id,
        email,
        passwordHash: hash,
        firstName: "Cuenta",
        lastName: "Prueba",
        phone: "1155550000",
        role,
        negocioId,
        ...cambios,
      },
    });
    if (role === "JUGADOR") idsDeClientes.push(id);
    const token = firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba(role, id, negocioId ?? undefined));
    return { id, email, token: { Authorization: `Bearer ${token}` } };
  };

  const crearEmpleado = (cambios: Partial<Prisma.UserUncheckedCreateInput> = {}) =>
    crearCuenta("EMPLEADO", negocio.id, { permisos: ["COBRAR"], ...cambios });

  const abrirSesion = async (usuarioId: string): Promise<string> => {
    const refreshToken = generarToken();
    await prisma.sesionUsuario.create({
      data: {
        usuarioId,
        venceEn: new Date(Date.now() + 60 * 60 * 1000),
        tokens: { create: { hashToken: hashearToken(refreshToken) } },
      },
    });
    return refreshToken;
  };

  const cuentaDe = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });

  const sesionesDe = (usuarioId: string) =>
    prisma.sesionUsuario.findMany({ where: { usuarioId }, orderBy: { id: "asc" } });

  const fotoDe = async (id: string) => ({ cuenta: await cuentaDe(id), sesiones: await sesionesDe(id) });

  // Los mismos valores que ya tiene la cuenta, sin contraseña: enviados tal cual, no cambian nada.
  const cuerpoDe = async (id: string, cambios: Partial<Edicion> = {}): Promise<Edicion> => {
    const { firstName, lastName, email, phone, permisos } = await cuentaDe(id);
    return { firstName, lastName, email, phone: phone ?? "1155550000", permisos, ...cambios };
  };

  const editar = (id: string, cuerpo: object, cuenta: Cuenta = dueno) =>
    request(app).put(`${RUTA}/${id}`).set(cuenta.token).send(cuerpo);

  const ingresar = (email: string, password = CONTRASENA) =>
    request(app).post("/api/v1/auth/login").send({ email, password });

  const renovar = (refreshToken: string) =>
    request(app).post("/api/v1/auth/refresh").send({ refreshToken });

  const registro = (metodo: "info" | "error") =>
    vi.mocked(console[metodo]).mock.calls.map((argumentos) => argumentos.map(String).join(" "));

  const lineasDeEmpleados = () => registro("info").filter((linea) => linea.startsWith("[EMPLEADOS]"));

  const lineaDeEdicion = (id: string, cambios: string, sesiones: number) =>
    `[EMPLEADOS] El dueño ${dueno.id} editó la cuenta de empleado ${id}. Cambios: ${cambios}. Sesiones cerradas: ${sesiones}.`;

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    hash = await bcrypt.hash(CONTRASENA, RONDAS_DE_PRUEBA);
    negocio = await crearNegocioDePrueba();
    otroNegocio = await crearNegocioDePrueba();
    dueno = await crearCuenta("DUENO", negocio.id);
    duenoAjeno = await crearCuenta("DUENO", otroNegocio.id);
  });

  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await borrarNegocioDePrueba(negocio.id);
    await borrarNegocioDePrueba(otroNegocio.id);
    await prisma.user.deleteMany({ where: { id: { in: idsDeClientes } } });
    vi.unstubAllEnvs();
  });

  describe("lo que se guarda", () => {
    it("guarda datos y accesos sin cerrar sesiones ni tocar la contraseña", async () => {
      const empleado = await crearEmpleado();
      const refreshToken = await abrirSesion(empleado.id);
      const email = correoNuevo("corregido");

      const respuesta = await editar(empleado.id, {
        firstName: "  Ana  ",
        lastName: "Gómez",
        email: ` ${email.toUpperCase()} `,
        phone: "+54 9 11 5555-1234",
        permisos: ["VER_RESERVAS", "COBRAR"],
      });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toStrictEqual({
        id: empleado.id,
        firstName: "Ana",
        lastName: "Gómez",
        email,
        phone: "5491155551234",
        activo: true,
        permisos: ["COBRAR", "VER_RESERVAS"],
      });
      const cuenta = await cuentaDe(empleado.id);
      expect(cuenta).toMatchObject({ firstName: "Ana", email, permisos: ["COBRAR", "VER_RESERVAS"] });
      expect(cuenta.passwordHash).toBe(hash);
      expect((await renovar(refreshToken)).status).toBe(200);
      expect(lineasDeEmpleados()).toEqual([
        lineaDeEdicion(empleado.id, "nombre, apellido, correo, teléfono, accesos", 0),
      ]);
    });

    it("sin cambios responde 200 sin escribir, registrar ni cerrar sesiones", async () => {
      const empleado = await crearEmpleado({ permisos: ["COBRAR", "VER_RESERVAS"] });
      await abrirSesion(empleado.id);
      const antes = await fotoDe(empleado.id);

      // El correo en otras mayúsculas y los accesos en otro orden son los mismos valores.
      const respuesta = await editar(empleado.id, {
        ...(await cuerpoDe(empleado.id)),
        email: empleado.email.toUpperCase(),
        permisos: ["VER_RESERVAS", "COBRAR"],
        password: "",
      });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.permisos).toStrictEqual(["COBRAR", "VER_RESERVAS"]);
      expect(await fotoDe(empleado.id)).toStrictEqual(antes);
      expect(lineasDeEmpleados()).toEqual([]);
    });

    it("conserva el correo propio en otras mayúsculas junto con otro nombre", async () => {
      const empleado = await crearEmpleado();

      const respuesta = await editar(
        empleado.id,
        await cuerpoDe(empleado.id, { email: empleado.email.toUpperCase(), firstName: "Otro" }),
      );

      expect(respuesta.status).toBe(200);
      expect(await cuentaDe(empleado.id)).toMatchObject({ email: empleado.email, firstName: "Otro" });
      expect(lineasDeEmpleados()).toEqual([lineaDeEdicion(empleado.id, "nombre", 0)]);
    });

    it("con un correo nuevo ingresa con ese y no con el anterior", async () => {
      const empleado = await crearEmpleado();
      const email = correoNuevo("nuevo");

      expect((await editar(empleado.id, await cuerpoDe(empleado.id, { email }))).status).toBe(200);

      expect((await ingresar(email)).status).toBe(200);
      const anterior = await ingresar(empleado.email);
      expect(anterior.status).toBe(401);
      expect(anterior.body.detail).toBe("Credenciales inválidas");
    });

    it("con una contraseña nueva cierra solo las sesiones del empleado editado", async () => {
      const empleado = await crearEmpleado();
      const tokens = [await abrirSesion(empleado.id), await abrirSesion(empleado.id)];
      const colega = await crearEmpleado();
      const demas = [colega.id, dueno.id, duenoAjeno.id];
      for (const id of demas) await abrirSesion(id);
      const antes = await Promise.all(demas.map(sesionesDe));

      const respuesta = await editar(empleado.id, await cuerpoDe(empleado.id, { password: NUEVA }));

      expect(respuesta.status).toBe(200);
      expect(Object.keys(respuesta.body).sort()).toEqual(
        ["activo", "email", "firstName", "id", "lastName", "permisos", "phone"],
      );
      for (const token of tokens) expect((await renovar(token)).status).toBe(401);
      expect(await Promise.all(demas.map(sesionesDe))).toStrictEqual(antes);
      expect((await ingresar(empleado.email, NUEVA)).status).toBe(200);
      expect((await ingresar(empleado.email)).status).toBe(401);
      expect((await cuentaDe(empleado.id)).passwordHash).not.toContain(NUEVA);
      expect(lineasDeEmpleados()).toEqual([lineaDeEdicion(empleado.id, "contraseña", 2)]);
    });

    it("una contraseña igual a la actual cuenta como cambio y cierra las sesiones", async () => {
      const empleado = await crearEmpleado();
      const refreshToken = await abrirSesion(empleado.id);

      const respuesta = await editar(empleado.id, await cuerpoDe(empleado.id, { password: CONTRASENA }));

      expect(respuesta.status).toBe(200);
      expect((await renovar(refreshToken)).status).toBe(401);
      expect(lineasDeEmpleados()).toEqual([lineaDeEdicion(empleado.id, "contraseña", 1)]);
    });

    it("edita a un desactivado sin activarlo", async () => {
      const empleado = await crearEmpleado({ activo: false });

      const respuesta = await editar(
        empleado.id,
        await cuerpoDe(empleado.id, { firstName: "Otro", password: NUEVA }),
      );

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.activo).toBe(false);
      const ingreso = await ingresar(empleado.email, NUEVA);
      expect(ingreso.status).toBe(401);
      expect(ingreso.body.detail).toBe(MENSAJE_CUENTA_DESACTIVADA);
    });

    it("descarta role, negocioId y activo del cuerpo (NEG-039)", async () => {
      const empleado = await crearEmpleado();

      const respuesta = await editar(empleado.id, {
        ...(await cuerpoDe(empleado.id, { firstName: "Otro" })),
        role: "DUENO",
        negocioId: otroNegocio.id,
        activo: false,
      });

      expect(respuesta.status).toBe(200);
      expect(await cuentaDe(empleado.id)).toMatchObject({
        firstName: "Otro",
        role: "EMPLEADO",
        negocioId: negocio.id,
        activo: true,
      });
    });

    it("los accesos rigen en el pedido siguiente con el mismo token (AUT-042)", async () => {
      const empleado = await crearEmpleado();
      const refreshToken = await abrirSesion(empleado.id);
      const historial = () => request(app).get(RUTA_HISTORIAL).set(empleado.token);
      expect((await historial()).status).toBe(403);

      await editar(empleado.id, await cuerpoDe(empleado.id, { permisos: ["VER_RESERVAS"] }));
      expect((await historial()).status).toBe(200);

      await editar(empleado.id, await cuerpoDe(empleado.id, { permisos: [] }));
      expect((await historial()).status).toBe(403);
      expect((await renovar(refreshToken)).status).toBe(200);
    });
  });

  describe("rechazos", () => {
    it.each([
      ["sin firstName", "firstName", { firstName: undefined }],
      ["con un apellido de una letra", "lastName", { lastName: "a" }],
      ["con un correo mal formado", "email", { email: "sin-arroba" }],
      ["sin phone", "phone", { phone: undefined }],
      ["con una contraseña débil", "password", { password: "clavedebil1" }],
      ["sin permisos", "permisos", { permisos: undefined }],
      ["con un acceso desconocido", "permisos", { permisos: ["CONFIGURAR"] }],
      ["con un acceso repetido", "permisos", { permisos: ["COBRAR", "COBRAR"] }],
      ["con REEMBOLSAR sin VER_RESERVAS", "permisos", { permisos: ["REEMBOLSAR"] }],
    ])("responde 400 %s y no cambia nada", async (_caso, campo, cambios) => {
      const empleado = await crearEmpleado();
      await abrirSesion(empleado.id);
      const antes = await fotoDe(empleado.id);

      const respuesta = await editar(empleado.id, {
        ...(await cuerpoDe(empleado.id, { firstName: "Otro" })),
        ...cambios,
      });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: campo })]);
      expect(await fotoDe(empleado.id)).toStrictEqual(antes);
    });

    it("responde 400 si el id no es un UUID", async () => {
      const respuesta = await editar("no-es-un-uuid", {});

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: "id" })]);
    });

    it.each(["un cliente", "el dueño propio", "el dueño de B", "un empleado propio", "un empleado de B"])(
      "responde 409 con el correo de %s y no cambia nada",
      async (titular) => {
        const titulares: Record<string, () => Promise<Cuenta>> = {
          "un cliente": () => crearCuenta("JUGADOR", null),
          "el dueño propio": async () => dueno,
          "el dueño de B": async () => duenoAjeno,
          "un empleado propio": () => crearEmpleado(),
          "un empleado de B": () => crearCuenta("EMPLEADO", otroNegocio.id),
        };
        const ajena = await titulares[titular]();
        const empleado = await crearEmpleado();
        await abrirSesion(empleado.id);
        const antes = await fotoDe(empleado.id);
        const otraAntes = await cuentaDe(ajena.id);

        const respuesta = await editar(empleado.id, {
          firstName: "Otro",
          lastName: "Nombre",
          email: ajena.email.toUpperCase(),
          phone: "5491155559999",
          permisos: ["VER_ESTADISTICAS"],
          password: NUEVA,
        });

        expect(respuesta.status).toBe(409);
        expect(respuesta.body.detail).toBe(MENSAJE_CORREO_EN_USO);
        expect(await fotoDe(empleado.id)).toStrictEqual(antes);
        expect(await cuentaDe(ajena.id)).toStrictEqual(otraAntes);
        expect(lineasDeEmpleados()).toEqual([]);
      },
    );

    it("responde el mismo 404 ante toda cuenta que no es un empleado propio, sin tocarla (NEG-038)", async () => {
      const ajenas = [
        (await crearCuenta("EMPLEADO", otroNegocio.id)).id,
        duenoAjeno.id,
        dueno.id,
        (await crearCuenta("JUGADOR", null)).id,
        (await crearEmpleado({ activo: false, eliminadoEn: new Date(), permisos: [] })).id,
      ];
      for (const id of ajenas) await abrirSesion(id);
      // Con un correo en uso: el 404 va antes, así el 409 no revela nada de una cuenta ajena.
      const cuerpo = {
        firstName: "Otro",
        lastName: "Nombre",
        email: duenoAjeno.email,
        phone: "5491155559999",
        permisos: [],
        password: NUEVA,
      };
      const inexistente = await editar(randomUUID(), cuerpo);
      expect(inexistente.status).toBe(404);
      expect(inexistente.body.detail).toBe("Empleado no encontrado.");

      for (const id of ajenas) {
        const antes = await fotoDe(id);
        const respuesta = await editar(id, cuerpo);

        expect(respuesta.status).toBe(404);
        expect(sinRuta(respuesta.body)).toStrictEqual(sinRuta(inexistente.body));
        expect(await fotoDe(id)).toStrictEqual(antes);
      }
      expect(lineasDeEmpleados()).toEqual([]);
    });

    it.each([true, false])("responde 404 al `PATCH` `activo` %s de una cuenta eliminada", async (activo) => {
      const eliminado = await crearEmpleado({ activo: false, eliminadoEn: new Date(), permisos: [] });
      const antes = await fotoDe(eliminado.id);

      const respuesta = await request(app)
        .patch(`${RUTA}/${eliminado.id}`)
        .set(dueno.token)
        .send({ activo });

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.detail).toBe("Empleado no encontrado.");
      expect(await fotoDe(eliminado.id)).toStrictEqual(antes);
    });

    it("el empleado con los seis accesos recibe 403 y nada cambia", async () => {
      const empleado = await crearEmpleado({
        permisos: [
          "COBRAR",
          "BLOQUEAR_TURNOS",
          "VER_RESERVAS",
          "ADMINISTRAR_CANCHAS",
          "VER_ESTADISTICAS",
          "REEMBOLSAR",
        ],
      });
      const colega = await crearEmpleado();
      const antes = await fotoDe(colega.id);

      const respuesta = await editar(colega.id, await cuerpoDe(colega.id, { firstName: "Otro" }), empleado);

      expect(respuesta.status).toBe(403);
      expect(await fotoDe(colega.id)).toStrictEqual(antes);
    });

    it("si falla el cierre de sesiones responde 500 y deshace todo", async () => {
      const empleado = await crearEmpleado();
      await abrirSesion(empleado.id);
      const antes = await fotoDe(empleado.id);
      const cerrarTodas = SesionService.prototype.cerrarTodas;
      // Cierra de verdad y recién después falla: lo escrito tiene que deshacerse.
      const falla = vi
        .spyOn(SesionService.prototype, "cerrarTodas")
        .mockImplementationOnce(async function (this: SesionService, tx, idUsuario) {
          await cerrarTodas.call(this, tx, idUsuario);
          throw new Error("falla inyectada");
        });

      const respuesta = await editar(empleado.id, {
        firstName: "Otro",
        lastName: "Nombre",
        email: correoNuevo("fallida"),
        phone: "5491155559999",
        permisos: ["VER_ESTADISTICAS"],
        password: NUEVA,
      });

      expect(respuesta.status).toBe(500);
      expect(falla).toHaveBeenCalledOnce();
      expect(await fotoDe(empleado.id)).toStrictEqual(antes);
      expect(lineasDeEmpleados()).toEqual([]);
    });

    it("el registro no lleva datos personales ni la contraseña", async () => {
      const empleado = await crearEmpleado();
      const email = correoNuevo("secreto");

      await editar(empleado.id, {
        firstName: "Nombrepropio",
        lastName: "Apellidopropio",
        email,
        phone: "5491155557777",
        permisos: ["COBRAR"],
        password: NUEVA,
      });

      const lineas = [...registro("info"), ...registro("error")].join("\n");
      expect(lineas).toContain("[EMPLEADOS]");
      const { passwordHash } = await cuentaDe(empleado.id);
      for (const dato of ["Nombrepropio", "Apellidopropio", email, empleado.email, "5491155557777", NUEVA, passwordHash]) {
        expect(lineas).not.toContain(dato);
      }
    });
  });
});
