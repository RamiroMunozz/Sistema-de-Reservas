import { randomUUID } from "node:crypto";
import type { PermisoEmpleado, Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { SesionService } from "../src/modules/auth/sesion.service.js";
import { generarToken, hashearToken } from "../src/modules/public/tokenAcceso.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Eliminación de la cuenta de un empleado con datos reales (NEG-038, NEG-040). Solo corre contra la
// base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/admin/empleados";
const RUTA_HISTORIAL = "/api/v1/bookings/admin/all";
const RUTA_AGENDA = "/api/v1/bookings/admin/daily";
const RUTA_RECAUDACION = "/api/v1/admin/recaudacion";
const CONTRASENA = "ClaveSegura123";
// Pocas rondas: el costo real del hash no es parte de lo que se prueba.
const RONDAS_DE_PRUEBA = 4;
const CORREO_INTERNO =
  /^eliminado-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}@cuenta\.invalid$/;
const TODOS: PermisoEmpleado[] = [
  "COBRAR",
  "BLOQUEAR_TURNOS",
  "VER_RESERVAS",
  "ADMINISTRAR_CANCHAS",
  "VER_ESTADISTICAS",
  "REEMBOLSAR",
];
const DIA = "2033-05-05";

type Rol = "JUGADOR" | "DUENO" | "EMPLEADO";

interface Cuenta {
  id: string;
  email: string;
  token: { Authorization: string };
}

interface ReservaDevuelta {
  id: string;
  user: { email: string | null; firstName: string; lastName: string } | null;
}

const sinRuta = ({ instance: _instance, ...cuerpo }: Record<string, unknown>) => cuerpo;

describe.skipIf(!URL_BASE_DE_PRUEBA)("Empleados del negocio: eliminación de la cuenta (NEG-040)", () => {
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
    const email = `${role.toLowerCase()}-${randomUUID()}@prueba.test`;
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

  const eliminar = (id: string, cuenta: Cuenta = dueno) =>
    request(app).delete(`${RUTA}/${id}`).set(cuenta.token);

  const ingresar = (email: string, password = CONTRASENA) =>
    request(app).post("/api/v1/auth/login").send({ email, password });

  const renovar = (refreshToken: string) =>
    request(app).post("/api/v1/auth/refresh").send({ refreshToken });

  const registro = (metodo: "info" | "error") =>
    vi.mocked(console[metodo]).mock.calls.map((argumentos) => argumentos.map(String).join(" "));

  const lineasDeEmpleados = () => registro("info").filter((linea) => linea.startsWith("[EMPLEADOS]"));

  const lineaDeEliminacion = (id: string, sesiones: number) =>
    `[EMPLEADOS] El dueño ${dueno.id} eliminó la cuenta de empleado ${id}. Sesiones cerradas: ${sesiones}.`;

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    hash = await bcrypt.hash(CONTRASENA, RONDAS_DE_PRUEBA);
    negocio = await crearNegocioDePrueba("EN_EL_LUGAR");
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

  describe("lo que queda de la cuenta", () => {
    it("responde 204 sin cuerpo, borra el acceso y conserva quién era", async () => {
      const empleado = await crearEmpleado({ permisos: TODOS, firstName: "Nora", lastName: "Sosa" });
      await abrirSesion(empleado.id);
      await abrirSesion(empleado.id);

      const respuesta = await eliminar(empleado.id);

      expect(respuesta.status).toBe(204);
      expect(respuesta.text).toBe("");
      const cuenta = await cuentaDe(empleado.id);
      expect(cuenta).toMatchObject({
        firstName: "Nora",
        lastName: "Sosa",
        role: "EMPLEADO",
        negocioId: negocio.id,
        activo: false,
        permisos: [],
        phone: null,
        passwordHash: "!",
      });
      expect(cuenta.eliminadoEn).toBeInstanceOf(Date);
      expect(cuenta.email).toMatch(CORREO_INTERNO);
      // Al azar: nadie puede registrar antes ese correo conociendo la cuenta.
      expect(cuenta.email).not.toContain(empleado.id);
      expect((await sesionesDe(empleado.id)).every((sesion) => sesion.revocadaEn !== null)).toBe(true);
      expect(lineasDeEmpleados()).toEqual([lineaDeEliminacion(empleado.id, 2)]);
    });

    it("elimina a un desactivado y lo saca del listado", async () => {
      const empleado = await crearEmpleado({ activo: false });

      expect((await eliminar(empleado.id)).status).toBe(204);

      const listado = await request(app).get(RUTA).set(dueno.token);
      expect(listado.status).toBe(200);
      expect((listado.body as { id: string }[]).map(({ id }) => id)).not.toContain(empleado.id);
    });

    it("cierra solo las sesiones de la cuenta eliminada", async () => {
      const empleado = await crearEmpleado();
      const colega = await crearEmpleado();
      const demas = [colega.id, dueno.id, duenoAjeno.id];
      for (const id of demas) await abrirSesion(id);
      const antes = await Promise.all(demas.map(sesionesDe));

      expect((await eliminar(empleado.id)).status).toBe(204);

      expect(await Promise.all(demas.map(sesionesDe))).toStrictEqual(antes);
    });

    it("conserva reservas, bloqueos, cobros y recaudación con su nombre", async () => {
      const empleado = await crearEmpleado({ firstName: "Nora", lastName: "Sosa" });
      const complejo = await prisma.complex.create({
        data: { name: "Complejo", address: "Calle 1", negocioId: negocio.id },
      });
      const cancha = await prisma.court.create({
        data: {
          complexId: complejo.id,
          name: "Cancha",
          sport: "pádel",
          surface: "CEMENTO",
          pricePerSlot: 1000,
        },
      });
      const turno = (hora: number) => ({
        userId: empleado.id,
        courtId: cancha.id,
        negocioId: negocio.id,
        startTime: new Date(`${DIA}T${hora}:00:00.000Z`),
        endTime: new Date(`${DIA}T${hora + 1}:00:00.000Z`),
      });
      await prisma.booking.create({
        data: {
          ...turno(10),
          totalPrice: 1000,
          status: "CONFIRMED",
          politicaCobro: "EN_EL_LUGAR",
          medioCobroLugar: "EFECTIVO",
          cobradoEnLugarEn: new Date(),
        },
      });
      await prisma.booking.create({ data: { ...turno(12), totalPrice: 0, status: "BLOCKED" } });
      const reservas = () =>
        prisma.booking.findMany({ where: { courtId: cancha.id }, orderBy: { startTime: "asc" } });
      const [desde, hasta] = [-1, 1].map((corrimiento) =>
        new Date(Date.now() + corrimiento * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      );
      const vistas = async () => {
        const [recaudacion, historial, agenda] = await Promise.all([
          request(app).get(`${RUTA_RECAUDACION}?startDate=${desde}&endDate=${hasta}`).set(dueno.token),
          request(app).get(`${RUTA_HISTORIAL}?date=${DIA}`).set(dueno.token),
          request(app).get(`${RUTA_AGENDA}?date=${DIA}`).set(dueno.token),
        ]);
        expect([recaudacion.status, historial.status, agenda.status]).toEqual([200, 200, 200]);
        return {
          recaudacion: recaudacion.body,
          historial: historial.body as ReservaDevuelta[],
          agenda: agenda.body as ReservaDevuelta[],
        };
      };
      const [filasAntes, antes] = [await reservas(), await vistas()];
      expect(antes.recaudacion.total.enLugar).toBe(1000);

      expect((await eliminar(empleado.id)).status).toBe(204);

      expect(await reservas()).toStrictEqual(filasAntes);
      const despues = await vistas();
      expect(despues.recaudacion).toStrictEqual(antes.recaudacion);
      expect(despues.historial.map(({ id }) => id)).toEqual(antes.historial.map(({ id }) => id));
      expect(despues.agenda.map(({ id }) => id)).toEqual(antes.agenda.map(({ id }) => id));
      expect(despues.agenda).toHaveLength(2);
      for (const reserva of [...despues.historial, ...despues.agenda]) {
        expect(reserva.user).toMatchObject({ firstName: "Nora", lastName: "Sosa", email: null });
      }
      expect(JSON.stringify(despues)).not.toContain("cuenta.invalid");
      expect(JSON.stringify(despues)).not.toContain("eliminadoEn");
    });
  });

  describe("el acceso después de eliminar", () => {
    it("el token sin vencer, el ingreso y la renovación anteriores responden 401", async () => {
      const empleado = await crearEmpleado({ permisos: ["VER_RESERVAS"] });
      const refreshToken = await abrirSesion(empleado.id);
      const historial = () => request(app).get(RUTA_HISTORIAL).set(empleado.token);
      const perfil = () => request(app).get("/api/v1/perfil").set(empleado.token);
      expect([(await historial()).status, (await perfil()).status]).toEqual([200, 200]);

      expect((await eliminar(empleado.id)).status).toBe(204);

      expect([(await historial()).status, (await perfil()).status]).toEqual([401, 401]);
      expect((await renovar(refreshToken)).status).toBe(401);
      const ingreso = await ingresar(empleado.email);
      expect(ingreso.status).toBe(401);
      expect(ingreso.body.detail).toBe("Credenciales inválidas");
    });

    it("el correo anterior sirve para una cuenta nueva y solo para ella", async () => {
      const empleado = await crearEmpleado();
      await eliminar(empleado.id);

      const alta = await request(app).post(RUTA).set(dueno.token).send({
        firstName: "Nueva",
        lastName: "Persona",
        email: empleado.email,
        phone: "5491155551111",
        password: CONTRASENA,
        permisos: [],
      });

      expect(alta.status).toBe(201);
      expect(alta.body.id).not.toBe(empleado.id);
      const ingreso = await ingresar(empleado.email);
      expect(ingreso.status).toBe(200);
      expect(ingreso.body.user.id).toBe(alta.body.id);
    });

    it("ninguna operación vuelve a alcanzar la cuenta eliminada", async () => {
      const empleado = await crearEmpleado();
      await eliminar(empleado.id);
      const antes = await fotoDe(empleado.id);
      const ruta = `${RUTA}/${empleado.id}`;

      const respuestas = [
        await eliminar(empleado.id),
        await request(app).patch(ruta).set(dueno.token).send({ activo: true }),
        await request(app).put(ruta).set(dueno.token).send({
          firstName: "Otro",
          lastName: "Nombre",
          email: empleado.email,
          phone: "5491155551111",
          permisos: [],
        }),
      ];

      for (const respuesta of respuestas) {
        expect(respuesta.status).toBe(404);
        expect(respuesta.body.detail).toBe("Empleado no encontrado.");
      }
      expect(await fotoDe(empleado.id)).toStrictEqual(antes);
      expect(lineasDeEmpleados()).toHaveLength(1);
    });
  });

  describe("rechazos", () => {
    it("responde el mismo 404 ante toda cuenta que no es un empleado propio, sin tocarla (NEG-038)", async () => {
      const ajenas = [
        (await crearCuenta("EMPLEADO", otroNegocio.id)).id,
        duenoAjeno.id,
        dueno.id,
        (await crearCuenta("JUGADOR", null)).id,
        (await crearEmpleado({ activo: false, eliminadoEn: new Date(), permisos: [] })).id,
      ];
      for (const id of ajenas) await abrirSesion(id);
      const inexistente = await eliminar(randomUUID());
      expect(inexistente.status).toBe(404);
      expect(inexistente.body.detail).toBe("Empleado no encontrado.");

      for (const id of ajenas) {
        const antes = await fotoDe(id);
        const respuesta = await eliminar(id);

        expect(respuesta.status).toBe(404);
        expect(sinRuta(respuesta.body)).toStrictEqual(sinRuta(inexistente.body));
        expect(await fotoDe(id)).toStrictEqual(antes);
      }
      expect(lineasDeEmpleados()).toEqual([]);
    });

    it("responde 400 si el id no es un UUID", async () => {
      const respuesta = await eliminar("no-es-un-uuid");

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: "id" })]);
    });

    it("el empleado con los seis accesos recibe 403 y nada cambia", async () => {
      const empleado = await crearEmpleado({ permisos: TODOS });
      const colega = await crearEmpleado();
      const antes = await fotoDe(colega.id);

      const respuesta = await eliminar(colega.id, empleado);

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

      const respuesta = await eliminar(empleado.id);

      expect(respuesta.status).toBe(500);
      expect(falla).toHaveBeenCalledOnce();
      expect(await fotoDe(empleado.id)).toStrictEqual(antes);
      expect(lineasDeEmpleados()).toEqual([]);
    });

    it("el registro no lleva datos personales", async () => {
      const empleado = await crearEmpleado({
        firstName: "Nombrepropio",
        lastName: "Apellidopropio",
        phone: "5491155557777",
      });

      await eliminar(empleado.id);

      const lineas = [...registro("info"), ...registro("error")].join("\n");
      expect(lineas).toContain("[EMPLEADOS]");
      const { email } = await cuentaDe(empleado.id);
      for (const dato of ["Nombrepropio", "Apellidopropio", "5491155557777", empleado.email, email]) {
        expect(lineas).not.toContain(dato);
      }
    });
  });
});
