import { randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import bcrypt from "bcrypt";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import { AuthService } from "../src/modules/auth/auth.service.js";
import { MENSAJE_CORREO_EN_USO } from "../src/modules/auth/mensajes.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "../src/modules/auth/sesion.service.js";
import type { EdicionEmpleadoDTO } from "../src/modules/empleados/empleados.dto.js";
import { EmpleadosService } from "../src/modules/empleados/empleados.service.js";
import { CambioContrasenaService } from "../src/modules/perfil/cambioContrasena.service.js";
import { PerfilService } from "../src/modules/perfil/perfil.service.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { enOrden } from "./ayudantes/retencionDeFilas.js";

// Carreras de la edición y la eliminación de un empleado (NEG-039, NEG-040, AUT-016; diseño D36). Una
// transacción retiene la fila y el orden de la cola decide quién gana. Solo corre contra la base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const CONTRASENA = "ClaveSegura123";
const PROPIA = "ClavePropia456";
const DEL_DUENO = "ClaveDelDueno789";
// Pocas rondas: el costo real del hash no es parte de lo que se prueba.
const RONDAS_DE_PRUEBA = 4;

const CUMPLIDA = { status: "fulfilled" };
const rechazada = (statusCode: number, message: string) => ({
  status: "rejected",
  reason: { statusCode, message },
});

describe.skipIf(!URL_BASE_DE_PRUEBA)("Carreras de la cuenta de un empleado (base descartable)", () => {
  let negocio: NegocioDePrueba;
  const idDueno = randomUUID();
  const empleados = new EmpleadosService();
  const sesiones = new SesionService();
  const ingresos = new AuthService();
  const cambios = new CambioContrasenaService();
  const perfiles = new PerfilService();

  const crearEmpleado = async () => {
    const id = randomUUID();
    return prisma.user.create({
      data: {
        id,
        email: `edicion-${id}@prueba.test`,
        passwordHash: await bcrypt.hash(CONTRASENA, RONDAS_DE_PRUEBA),
        firstName: "Carrera",
        lastName: "Prueba",
        phone: "1155550000",
        role: "EMPLEADO",
        negocioId: negocio.id,
      },
    });
  };

  type Empleado = Awaited<ReturnType<typeof crearEmpleado>>;

  const abrirSesion = (idUsuario: string) =>
    prisma.$transaction((tx) => sesiones.crearSesion(tx, idUsuario), OPCIONES_DE_TRANSACCION);

  const contarActivas = (usuarioId: string) =>
    prisma.sesionUsuario.count({ where: { usuarioId, revocadaEn: null } });

  const contarSesiones = (usuarioId: string) =>
    prisma.sesionUsuario.count({ where: { usuarioId } });

  const cuentaDe = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });

  const editar = (empleado: Empleado, cambiosDeDatos: Partial<EdicionEmpleadoDTO>) => () =>
    empleados.editar(negocio.id, idDueno, empleado.id, {
      firstName: empleado.firstName,
      lastName: empleado.lastName,
      email: empleado.email,
      phone: "1155550000",
      permisos: [],
      ...cambiosDeDatos,
    });

  const eliminar = (empleado: Empleado) => () => empleados.eliminar(negocio.id, idDueno, empleado.id);

  // Con SQL propio: la retención no depende del bloqueo que usa la aplicación.
  const filaDelUsuario = (idUsuario: string) => (tx: Prisma.TransactionClient) =>
    tx.$queryRaw`SELECT id FROM users WHERE id = ${idUsuario}::uuid FOR NO KEY UPDATE`;

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
    negocio = await crearNegocioDePrueba();
  });

  beforeEach(() => {
    vi.spyOn(console, "info").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    await borrarNegocioDePrueba(negocio.id);
    vi.unstubAllEnvs();
  });

  describe("ingreso contra una edición con contraseña nueva", () => {
    it("si termina antes que la edición, su sesión queda cerrada", async () => {
      const empleado = await crearEmpleado();
      let token = "";

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        async () => {
          token = (await ingresos.login({ email: empleado.email, password: CONTRASENA })).refreshToken;
        },
        editar(empleado, { password: DEL_DUENO }),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      expect(await contarSesiones(empleado.id)).toBe(1);
      expect(await contarActivas(empleado.id)).toBe(0);
      await expect(sesiones.renovar(token)).rejects.toMatchObject({ statusCode: 401 });
    });

    it("si va detrás de la edición, se rechaza sin crear sesión", async () => {
      const empleado = await crearEmpleado();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        editar(empleado, { password: DEL_DUENO }),
        () => ingresos.login({ email: empleado.email, password: CONTRASENA }),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, rechazada(401, "Credenciales inválidas")]);
      expect(await contarSesiones(empleado.id)).toBe(0);
    });
  });

  describe("cambio de contraseña propio contra una edición con contraseña", () => {
    const preparar = async () => {
      const empleado = await crearEmpleado();
      const refreshToken = await abrirSesion(empleado.id);
      await abrirSesion(empleado.id);
      const cambiar = () =>
        cambios.cambiar(empleado.id, { passwordActual: CONTRASENA, passwordNueva: PROPIA, refreshToken });
      return { empleado, cambiar };
    };

    const quedaLaDelDueno = async (id: string) => {
      expect(await bcrypt.compare(DEL_DUENO, (await cuentaDe(id)).passwordHash)).toBe(true);
      expect(await contarActivas(id)).toBe(0);
    };

    it("si termina antes que la edición, vale la del dueño y se cierran todas las sesiones", async () => {
      const { empleado, cambiar } = await preparar();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        cambiar,
        editar(empleado, { password: DEL_DUENO }),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      await quedaLaDelDueno(empleado.id);
    });

    it("si va detrás de la edición, se rechaza y vale la del dueño", async () => {
      const { empleado, cambiar } = await preparar();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        editar(empleado, { password: DEL_DUENO }),
        cambiar,
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, rechazada(400, "La contraseña actual es incorrecta.")]);
      await quedaLaDelDueno(empleado.id);
    });
  });

  describe("dos ediciones al mismo correo", () => {
    const correoLibre = () => `disputado-${randomUUID()}@prueba.test`;

    it("lanzadas a la vez, una se cumple y la otra responde 409", async () => {
      const [primero, segundo] = [await crearEmpleado(), await crearEmpleado()];
      const email = correoLibre();

      const resultados = await Promise.allSettled([
        editar(primero, { email })(),
        editar(segundo, { email })(),
      ]);

      expect(resultados.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
      expect(resultados.find(({ status }) => status === "rejected")).toMatchObject(
        rechazada(409, MENSAJE_CORREO_EN_USO),
      );
      expect(await prisma.user.count({ where: { email } })).toBe(1);
    });

    // Las dos pasan la consulta previa antes de escribir: el 409 sale del índice único.
    it("si las dos vieron el correo libre, la segunda no guarda ni cierra nada", async () => {
      const [primero, segundo] = [await crearEmpleado(), await crearEmpleado()];
      await abrirSesion(segundo.id);
      const email = correoLibre();
      const filas = (tx: Prisma.TransactionClient) =>
        tx.$queryRaw`SELECT id FROM users WHERE id IN (${primero.id}::uuid, ${segundo.id}::uuid) FOR NO KEY UPDATE`;

      const resultados = await enOrden(filas, [
        editar(primero, { email }),
        editar(segundo, { email, firstName: "Perdedor", permisos: ["COBRAR"], password: DEL_DUENO }),
      ]);

      // El orden en que se reanudan no está fijado: se mira cuál perdió.
      const perdio = resultados[0].status === "rejected" ? primero : segundo;
      expect(resultados.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
      expect(resultados.find(({ status }) => status === "rejected")).toMatchObject(
        rechazada(409, MENSAJE_CORREO_EN_USO),
      );
      expect(await cuentaDe(perdio.id)).toStrictEqual(perdio);
      expect(await contarActivas(segundo.id)).toBe(perdio.id === segundo.id ? 1 : 0);
    });
  });

  it("si la cuenta se elimina mientras la edición espera, responde 404 sin escribir", async () => {
    const empleado = await crearEmpleado();
    const marcarEliminada = async (tx: Prisma.TransactionClient) => {
      await tx.user.update({
        where: { id: empleado.id },
        data: { activo: false, eliminadoEn: new Date() },
      });
    };

    const resultados = await enOrden(marcarEliminada, [editar(empleado, { firstName: "Otro" })]);

    expect(resultados).toMatchObject([rechazada(404, "Empleado no encontrado.")]);
    expect((await cuentaDe(empleado.id)).firstName).toBe("Carrera");
  });

  describe("renovación contra una edición con contraseña", () => {
    // La renovación bloquea la sesión y no la cuenta: la cola se forma sobre la sesión.
    const preparar = async () => {
      const empleado = await crearEmpleado();
      const refreshToken = await abrirSesion(empleado.id);
      const { id } = await prisma.sesionUsuario.findFirstOrThrow({
        where: { usuarioId: empleado.id },
        select: { id: true },
      });
      const filaDeLaSesion = (tx: Prisma.TransactionClient) =>
        tx.$queryRaw`SELECT id FROM sesiones_usuario WHERE id = ${id}::uuid FOR UPDATE`;
      return { empleado, refreshToken, filaDeLaSesion };
    };

    it("si termina antes que la edición, el token que emitió queda cerrado", async () => {
      const { empleado, refreshToken, filaDeLaSesion } = await preparar();
      let emitido = "";

      const resultados = await enOrden(filaDeLaSesion, [
        async () => {
          emitido = (await sesiones.renovar(refreshToken)).refreshToken;
        },
        editar(empleado, { password: DEL_DUENO }),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      expect(await contarActivas(empleado.id)).toBe(0);
      await expect(sesiones.renovar(emitido)).rejects.toMatchObject({ statusCode: 401 });
    });

    it("si va detrás de la edición, se rechaza", async () => {
      const { empleado, refreshToken, filaDeLaSesion } = await preparar();

      const resultados = await enOrden(filaDeLaSesion, [
        editar(empleado, { password: DEL_DUENO }),
        () => sesiones.renovar(refreshToken),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, { status: "rejected", reason: { statusCode: 401 } }]);
      expect(await contarActivas(empleado.id)).toBe(0);
    });
  });

  describe("ingreso contra la eliminación", () => {
    const ingresar = (empleado: Empleado) => () =>
      ingresos.login({ email: empleado.email, password: CONTRASENA });

    it("si termina antes, su sesión queda cerrada", async () => {
      const empleado = await crearEmpleado();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        ingresar(empleado),
        eliminar(empleado),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      expect(await contarSesiones(empleado.id)).toBe(1);
      expect(await contarActivas(empleado.id)).toBe(0);
    });

    it("si va detrás, se rechaza sin crear sesión", async () => {
      const empleado = await crearEmpleado();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        eliminar(empleado),
        ingresar(empleado),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, rechazada(401, "Credenciales inválidas")]);
      expect(await contarSesiones(empleado.id)).toBe(0);
    });
  });

  describe("edición del perfil propio contra la eliminación", () => {
    const datos = { firstName: "Propio", lastName: "Nombre", phone: "5491155556666" };
    const editarPerfil = (empleado: Empleado) => () => perfiles.editar(empleado.id, datos);

    it("si termina antes, la eliminación borra el teléfono que guardó", async () => {
      const empleado = await crearEmpleado();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        editarPerfil(empleado),
        eliminar(empleado),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      expect(await cuentaDe(empleado.id)).toMatchObject({ firstName: "Propio", phone: null, activo: false });
    });

    it("si va detrás, responde 401 sin escribir", async () => {
      const empleado = await crearEmpleado();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        eliminar(empleado),
        editarPerfil(empleado),
      ]);

      expect(resultados).toMatchObject([
        CUMPLIDA,
        rechazada(401, "La sesión no es válida. Iniciá sesión de nuevo."),
      ]);
      expect(await cuentaDe(empleado.id)).toMatchObject({
        firstName: "Carrera",
        lastName: "Prueba",
        phone: null,
      });
    });
  });

  describe("edición del dueño contra la eliminación", () => {
    it("si termina antes, la cuenta queda eliminada", async () => {
      const empleado = await crearEmpleado();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        editar(empleado, { firstName: "Otro" }),
        eliminar(empleado),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, CUMPLIDA]);
      const cuenta = await cuentaDe(empleado.id);
      expect(cuenta).toMatchObject({ firstName: "Otro", activo: false, phone: null });
      expect(cuenta.eliminadoEn).toBeInstanceOf(Date);
    });

    it("si va detrás, responde 404 sin escribir", async () => {
      const empleado = await crearEmpleado();

      const resultados = await enOrden(filaDelUsuario(empleado.id), [
        eliminar(empleado),
        editar(empleado, { firstName: "Otro", password: DEL_DUENO }),
      ]);

      expect(resultados).toMatchObject([CUMPLIDA, rechazada(404, "Empleado no encontrado.")]);
      expect(await cuentaDe(empleado.id)).toMatchObject({ firstName: "Carrera", passwordHash: "!" });
    });
  });
});
