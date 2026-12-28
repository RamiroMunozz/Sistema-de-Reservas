import { randomUUID } from "node:crypto";
import bcrypt from "bcrypt";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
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
import { enOrden } from "./ayudantes/retencionDeFilas.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Cuenta de empleado desactivada: sin acceso desde el primer pedido (AUT-039). `activo` se fija
// directamente en la base. Solo corre contra la base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const CONTRASENA = "ClaveSegura123";
// Pocas rondas: el costo real del hash no es parte de lo que se prueba.
const RONDAS_DE_PRUEBA = 4;

const RUTA_INGRESO = "/api/v1/auth/login";
const RUTA_RENOVACION = "/api/v1/auth/refresh";
const RUTA_PERFIL = "/api/v1/perfil";
const RUTA_CONTRASENA = `${RUTA_PERFIL}/contrasena`;
const RUTA_EMPLEADOS = "/api/v1/admin/empleados";
const RUTA_AGENDA = "/api/v1/bookings/admin/daily?date=2033-03-07";

const MENSAJE_SESION_INVALIDA = "La sesión no es válida. Iniciá sesión de nuevo.";
const MENSAJE_CREDENCIALES = "Credenciales inválidas";
const MENSAJE_DESACTIVADA = "Tu cuenta está desactivada. Consulta con el dueño del negocio.";

type Rol = "JUGADOR" | "DUENO" | "EMPLEADO";

interface Cuenta {
  id: string;
  email: string;
  token: { Authorization: string };
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("Empleado desactivado sin acceso (AUT-039)", () => {
  let negocio: NegocioDePrueba;
  let idCancha: string;
  const idsDeClientes: string[] = [];

  const crearCuenta = async (role: Rol, activo = true): Promise<Cuenta> => {
    const negocioId = role === "JUGADOR" ? null : negocio.id;
    const { id, email } = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: await bcrypt.hash(CONTRASENA, RONDAS_DE_PRUEBA),
        firstName: "Cuenta",
        lastName: "Prueba",
        phone: "1155550000",
        role,
        negocioId,
        activo,
        // Con accesos: el 401 se debe a la desactivación y no a un acceso que falte.
        permisos:
          role === "EMPLEADO" ? ["COBRAR", "BLOQUEAR_TURNOS", "VER_RESERVAS", "ADMINISTRAR_CANCHAS"] : [],
      },
    });
    if (role === "JUGADOR") {
      idsDeClientes.push(id);
    }
    const token = firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba(role, id, negocio.id));
    return { id, email, token: { Authorization: `Bearer ${token}` } };
  };

  const cambiarActivo = (id: string, activo: boolean) =>
    prisma.user.update({ where: { id }, data: { activo } });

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

  const sesionesDe = (usuarioId: string) =>
    prisma.sesionUsuario.findMany({
      where: { usuarioId },
      include: { tokens: { orderBy: { id: "asc" } } },
      orderBy: { id: "asc" },
    });

  const ingresar = (email: string, password = CONTRASENA) =>
    request(app).post(RUTA_INGRESO).send({ email, password });

  const cambiarContrasena = (cuenta: Cuenta, refreshToken: string) =>
    request(app)
      .put(RUTA_CONTRASENA)
      .set(cuenta.token)
      .send({ passwordActual: CONTRASENA, passwordNueva: "OtraClave456", refreshToken });

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.spyOn(console, "info").mockImplementation(() => undefined);
    negocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    const complejo = await prisma.complex.create({
      data: { name: "Complejo", address: "Calle 1", negocioId: negocio.id },
    });
    const cancha = await prisma.court.create({
      data: {
        complexId: complejo.id,
        name: "Cancha 1",
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      },
    });
    idCancha = cancha.id;
  });

  afterAll(async () => {
    await borrarNegocioDePrueba(negocio.id);
    await prisma.user.deleteMany({ where: { id: { in: idsDeClientes } } });
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  describe("token de acceso todavía vigente (AUT-008, AUT-032)", () => {
    it("responde 401 en el panel y en la cuenta propia, sin escribir nada", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const reserva = await prisma.booking.create({
        data: {
          userId: empleado.id,
          negocioId: negocio.id,
          courtId: idCancha,
          startTime: new Date("2033-03-07T10:00:00.000Z"),
          endTime: new Date("2033-03-07T11:00:00.000Z"),
          totalPrice: 1000,
          status: "CONFIRMED",
        },
      });
      const refreshToken = await abrirSesion(empleado.id);
      expect((await request(app).get(RUTA_AGENDA).set(empleado.token)).status).toBe(200);
      await cambiarActivo(empleado.id, false);
      const estado = async () => ({
        cuenta: await prisma.user.findUniqueOrThrow({ where: { id: empleado.id } }),
        cancha: await prisma.court.findUniqueOrThrow({ where: { id: idCancha } }),
        reservas: await prisma.booking.findMany({ where: { negocioId: negocio.id } }),
        sesiones: await sesionesDe(empleado.id),
      });
      const antes = await estado();

      const respuestas = [
        await request(app).get(RUTA_AGENDA).set(empleado.token),
        await request(app).patch(`/api/v1/admin/courts/${idCancha}`).set(empleado.token).send({ name: "Otra" }),
        await request(app).get(RUTA_PERFIL).set(empleado.token),
        await request(app).patch(RUTA_PERFIL).set(empleado.token).send({ firstName: "Otro", lastName: "Nombre", phone: "5491155559999" }),
        await cambiarContrasena(empleado, refreshToken),
        await request(app).post("/api/v1/bookings").set(empleado.token).send({
          courtId: idCancha,
          startTime: "2033-03-07T12:00:00.000Z",
          endTime: "2033-03-07T13:00:00.000Z",
        }),
        await request(app).get("/api/v1/bookings/my-bookings").set(empleado.token),
        await request(app).patch(`/api/v1/bookings/${reserva.id}/cancel`).set(empleado.token),
      ];

      for (const respuesta of respuestas) {
        expect(respuesta.status).toBe(401);
        expect(respuesta.body).toEqual({ message: MENSAJE_SESION_INVALIDA });
      }
      expect(await estado()).toStrictEqual(antes);
    });

    it("responde 401 en el panel al dueño dado de baja, sin crear nada", async () => {
      const dueno = await crearCuenta("DUENO");

      try {
        expect((await request(app).get(RUTA_AGENDA).set(dueno.token)).status).toBe(200);
        // La base no admite un dueño inactivo: la baja lo deja como empleado eliminado (NEG-040).
        await prisma.user.update({
          where: { id: dueno.id },
          data: { role: "EMPLEADO", activo: false, eliminadoEn: new Date() },
        });
        const cuentas = () => prisma.user.count({ where: { negocioId: negocio.id } });
        const antes = await cuentas();

        const respuestas = [
          await request(app).get(RUTA_AGENDA).set(dueno.token),
          await request(app).post(RUTA_EMPLEADOS).set(dueno.token).send({
            email: `${randomUUID()}@prueba.test`,
            password: CONTRASENA,
            firstName: "Empleado",
            lastName: "Nuevo",
            phone: "1155550001",
            permisos: [],
          }),
          await request(app).get(RUTA_PERFIL).set(dueno.token),
        ];

        for (const respuesta of respuestas) {
          expect(respuesta.status).toBe(401);
          expect(respuesta.body).toEqual({ message: MENSAJE_SESION_INVALIDA });
        }
        expect(await cuentas()).toBe(antes);
      } finally {
        await prisma.user.delete({ where: { id: dueno.id } });
      }
    });

    it.each([
      ["se borró", (id: string) => prisma.user.delete({ where: { id } })],
      [
        "dejó de ser empleado",
        (id: string) => prisma.user.update({ where: { id }, data: { role: "JUGADOR", negocioId: null, permisos: [] } }),
      ],
    ])("responde 401 si la cuenta %s", async (_caso, alterar) => {
      const empleado = await crearCuenta("EMPLEADO");
      idsDeClientes.push(empleado.id);
      await alterar(empleado.id);

      const respuesta = await request(app).get(RUTA_PERFIL).set(empleado.token);

      expect(respuesta.status).toBe(401);
      expect(respuesta.body).toEqual({ message: MENSAJE_SESION_INVALIDA });
    });

    // Cada caso cambia un solo dato de la cuenta, para que ninguna comprobación tape a la otra.
    it.each(["el negocio", "el rol"])("responde 401 si solo cambió %s de la cuenta", async (dato) => {
      const empleado = await crearCuenta("EMPLEADO");
      const otro = await crearNegocioDePrueba();

      try {
        await prisma.user.update({
          where: { id: empleado.id },
          // Un rol sin accesos los pierde: la base solo los admite en un empleado.
          data: dato === "el negocio" ? { negocioId: otro.id } : { role: "DUENO", permisos: [] },
        });

        for (const ruta of [RUTA_PERFIL, RUTA_AGENDA]) {
          const respuesta = await request(app).get(ruta).set(empleado.token);
          expect(respuesta.status).toBe(401);
          expect(respuesta.body).toEqual({ message: MENSAJE_SESION_INVALIDA });
        }
      } finally {
        await prisma.user.delete({ where: { id: empleado.id } });
        await borrarNegocioDePrueba(otro.id);
      }
    });

    it("responde 500, sin leer el panel, si la base falla al confirmar la cuenta", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const registro = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const lectura = vi
        .spyOn(prisma.user, "findUnique")
        .mockRejectedValueOnce(new Error("sin conexión"));
      const agenda = vi.spyOn(prisma.booking, "findMany");

      try {
        const respuesta = await request(app).get(RUTA_AGENDA).set(empleado.token);

        expect(respuesta.status).toBe(500);
        expect(agenda).not.toHaveBeenCalled();
      } finally {
        // Si la falla inyectada no se consume, no puede alcanzar al caso siguiente.
        lectura.mockRestore();
        agenda.mockRestore();
        registro.mockRestore();
      }
    });
  });

  describe("renovación (AUT-017)", () => {
    it("rechaza la de un desactivado sin emitir ni escribir tokens", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const refreshToken = await abrirSesion(empleado.id);
      await cambiarActivo(empleado.id, false);
      const antes = await sesionesDe(empleado.id);

      const respuesta = await request(app).post(RUTA_RENOVACION).send({ refreshToken });

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.detail).toBe(MENSAJE_SESION_INVALIDA);
      expect(respuesta.body).not.toHaveProperty("accessToken");
      expect(await sesionesDe(empleado.id)).toStrictEqual(antes);
    });

    it("la de un empleado activo responde el usuario sin `activo`", async () => {
      const empleado = await crearCuenta("EMPLEADO");

      const respuesta = await request(app)
        .post(RUTA_RENOVACION)
        .send({ refreshToken: await abrirSesion(empleado.id) });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.user).toStrictEqual({
        id: empleado.id,
        email: empleado.email,
        firstName: "Cuenta",
        lastName: "Prueba",
        role: "EMPLEADO",
      });
    });
  });

  describe("ingreso (AUT-004, AUT-005)", () => {
    it("con la contraseña correcta avisa que la cuenta está desactivada y no crea sesión", async () => {
      const empleado = await crearCuenta("EMPLEADO", false);

      const respuesta = await ingresar(empleado.email);

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.detail).toBe(MENSAJE_DESACTIVADA);
      expect(respuesta.body).not.toHaveProperty("accessToken");
      expect(await sesionesDe(empleado.id)).toEqual([]);
    });

    it("con la incorrecta responde lo mismo que una cuenta activa, con la misma comparación", async () => {
      const activo = await crearCuenta("EMPLEADO");
      const desactivado = await crearCuenta("EMPLEADO", false);
      const comparar = vi.spyOn(bcrypt, "compare");

      for (const cuenta of [activo, desactivado]) {
        comparar.mockClear();
        const respuesta = await ingresar(cuenta.email, "ClaveEquivocada1");

        expect(respuesta.status).toBe(401);
        expect(respuesta.body.detail).toBe(MENSAJE_CREDENCIALES);
        expect(comparar).toHaveBeenCalledTimes(1);
      }
      comparar.mockRestore();
    });

    it("decide con el estado leído bajo el bloqueo de la fila", async () => {
      const empleado = await crearCuenta("EMPLEADO");

      // El ingreso ve la cuenta activa (la desactivación no está confirmada) y queda en cola.
      const [ingreso] = await enOrden(
        (tx) => tx.user.update({ where: { id: empleado.id }, data: { activo: false } }),
        [() => ingresar(empleado.email)],
      );

      expect(ingreso).toMatchObject({
        status: "fulfilled",
        value: { status: 401, body: { detail: MENSAJE_DESACTIVADA } },
      });
      expect(await sesionesDe(empleado.id)).toEqual([]);
    });

    it("después de reactivarlo vuelve a ingresar y a operar", async () => {
      const empleado = await crearCuenta("EMPLEADO", false);
      await cambiarActivo(empleado.id, true);

      const respuesta = await ingresar(empleado.email);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.user).not.toHaveProperty("activo");
      const panel = await request(app)
        .get(RUTA_AGENDA)
        .set({ Authorization: `Bearer ${respuesta.body.accessToken}` });
      expect(panel.status).toBe(200);
    });
  });

  describe("cambio de contraseña", () => {
    it("responde 401 sin cambiarla si la cuenta se desactivó mientras esperaba", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const refreshToken = await abrirSesion(empleado.id);
      const hashDe = async () =>
        (await prisma.user.findUniqueOrThrow({ where: { id: empleado.id } })).passwordHash;
      const anterior = await hashDe();

      const [cambio] = await enOrden(
        (tx) => tx.user.update({ where: { id: empleado.id }, data: { activo: false } }),
        [() => cambiarContrasena(empleado, refreshToken)],
      );

      expect(cambio).toMatchObject({
        status: "fulfilled",
        value: { status: 401, body: { detail: MENSAJE_SESION_INVALIDA } },
      });
      expect(await hashDe()).toBe(anterior);
    });
  });

  describe("desactivar y reactivar (NEG-037, NEG-038)", () => {
    let dueno: Cuenta;

    beforeAll(async () => {
      dueno = await crearCuenta("DUENO");
    });

    // Un negocio tiene un solo dueño: los casos de abajo crean el suyo.
    afterAll(async () => {
      await prisma.user.delete({ where: { id: dueno.id } });
    });

    const cambiarEstado = (id: string, cuerpo: object, cuenta: Cuenta = dueno) =>
      request(app).patch(`${RUTA_EMPLEADOS}/${id}`).set(cuenta.token).send(cuerpo);

    const cuentaDe = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });

    const fotoDe = async (id: string) => ({
      cuenta: await cuentaDe(id),
      sesiones: await sesionesDe(id),
    });

    const lineasDeEmpleados = () =>
      vi.mocked(console.info).mock.calls
        .map(([linea]) => String(linea))
        .filter((linea) => linea.startsWith("[EMPLEADOS]"));

    const renovar = (refreshToken: string) =>
      request(app).post(RUTA_RENOVACION).send({ refreshToken });

    it("cierra sus sesiones, conserva sus reservas y responde sin datos internos", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const tokens = [await abrirSesion(empleado.id), await abrirSesion(empleado.id)];
      const reserva = await prisma.booking.create({
        data: {
          userId: empleado.id,
          negocioId: negocio.id,
          courtId: idCancha,
          startTime: new Date("2033-03-08T10:00:00.000Z"),
          endTime: new Date("2033-03-08T11:00:00.000Z"),
          totalPrice: 1000,
          status: "CONFIRMED",
        },
      });
      vi.mocked(console.info).mockClear();

      const respuesta = await cambiarEstado(empleado.id, { activo: false });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toStrictEqual({
        id: empleado.id,
        firstName: "Cuenta",
        lastName: "Prueba",
        email: empleado.email,
        phone: "1155550000",
        activo: false,
        permisos: ["COBRAR", "BLOQUEAR_TURNOS", "VER_RESERVAS", "ADMINISTRAR_CANCHAS"],
      });
      expect((await sesionesDe(empleado.id)).map((sesion) => sesion.revocadaEn)).toEqual([
        expect.any(Date),
        expect.any(Date),
      ]);
      expect((await request(app).get(RUTA_PERFIL).set(empleado.token)).status).toBe(401);
      for (const token of tokens) {
        expect((await renovar(token)).status).toBe(401);
      }
      expect(await prisma.booking.findUnique({ where: { id: reserva.id } })).toStrictEqual(reserva);
      expect(lineasDeEmpleados()).toEqual([
        `[EMPLEADOS] El dueño ${dueno.id} desactivó la cuenta de empleado ${empleado.id}. Sesiones cerradas: 2.`,
      ]);
    });

    it("al reactivar deja ingresar y las sesiones cerradas siguen sin servir", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const anterior = await abrirSesion(empleado.id);
      await cambiarEstado(empleado.id, { activo: false });
      vi.mocked(console.info).mockClear();

      const respuesta = await cambiarEstado(empleado.id, { activo: true });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.activo).toBe(true);
      expect((await renovar(anterior)).status).toBe(401);
      expect((await ingresar(empleado.email)).status).toBe(200);
      expect(lineasDeEmpleados()).toEqual([
        `[EMPLEADOS] El dueño ${dueno.id} reactivó la cuenta de empleado ${empleado.id}. Sesiones cerradas: 0.`,
      ]);
    });

    it.each([true, false])("repetir `activo` %s responde 200 sin escribir ni registrar", async (activo) => {
      const empleado = await crearCuenta("EMPLEADO", activo);
      await abrirSesion(empleado.id);
      const antes = await fotoDe(empleado.id);
      vi.mocked(console.info).mockClear();

      const respuesta = await cambiarEstado(empleado.id, { activo });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.activo).toBe(activo);
      expect(await fotoDe(empleado.id)).toStrictEqual(antes);
      expect(lineasDeEmpleados()).toEqual([]);
    });

    it("los demás campos del cuerpo no tienen efecto", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const { updatedAt: _antes, ...antes } = await cuentaDe(empleado.id);

      // Con un cambio de estado real: si no hubiera nada que escribir, el caso pasaría siempre.
      const respuesta = await cambiarEstado(empleado.id, {
        activo: false,
        email: "otro@prueba.test",
        password: "nueva12345",
        firstName: "Otro",
        role: "DUENO",
        negocioId: randomUUID(),
      });

      expect(respuesta.status).toBe(200);
      const { updatedAt: _despues, ...despues } = await cuentaDe(empleado.id);
      expect(despues).toStrictEqual({ ...antes, activo: false });
    });

    it("no cierra las sesiones de las demás cuentas", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      const demas = [await crearCuenta("EMPLEADO"), await crearCuenta("JUGADOR"), dueno];
      for (const { id } of [empleado, ...demas]) {
        await abrirSesion(id);
      }
      const antes = await Promise.all(demas.map(({ id }) => sesionesDe(id)));

      expect((await cambiarEstado(empleado.id, { activo: false })).status).toBe(200);

      expect(await Promise.all(demas.map(({ id }) => sesionesDe(id)))).toStrictEqual(antes);
    });

    it.each([
      ["sin `activo`", {}],
      ["con `activo` como texto", { activo: "false" }],
      ["con `activo` nulo", { activo: null }],
    ])("responde 400 %s y no cambia nada", async (_caso, cuerpo) => {
      const empleado = await crearCuenta("EMPLEADO");
      const antes = await fotoDe(empleado.id);

      const respuesta = await cambiarEstado(empleado.id, cuerpo);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: "activo" })]);
      expect(await fotoDe(empleado.id)).toStrictEqual(antes);
    });

    it("responde 400 si el id no es un UUID", async () => {
      const respuesta = await cambiarEstado("no-es-un-uuid", { activo: false });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: "id" })]);
    });

    it("responde el mismo 404 ante toda cuenta que no es un empleado propio, sin tocarla", async () => {
      const otro = await crearNegocioDePrueba();
      const crearEnOtro = async (role: "DUENO" | "EMPLEADO") =>
        prisma.user.create({
          data: {
            email: `${randomUUID()}@prueba.test`,
            passwordHash: "!",
            firstName: "Ajena",
            lastName: "Prueba",
            role,
            negocioId: otro.id,
          },
        });

      try {
        const ajenas = [
          (await crearEnOtro("EMPLEADO")).id,
          (await crearEnOtro("DUENO")).id,
          dueno.id,
          (await crearCuenta("JUGADOR")).id,
        ];
        for (const id of ajenas) {
          await abrirSesion(id);
        }
        vi.mocked(console.info).mockClear();
        const inexistente = await cambiarEstado(randomUUID(), { activo: false });
        const sinRuta = ({ instance: _instance, ...cuerpo }: Record<string, unknown>) => cuerpo;

        expect(inexistente.status).toBe(404);
        expect(inexistente.body.detail).toBe("Empleado no encontrado.");
        for (const id of ajenas) {
          const antes = await fotoDe(id);
          const respuesta = await cambiarEstado(id, { activo: false });

          expect(respuesta.status).toBe(404);
          expect(sinRuta(respuesta.body)).toStrictEqual(sinRuta(inexistente.body));
          expect(await fotoDe(id)).toStrictEqual(antes);
        }

        // Tampoco se reactiva a un empleado ajeno.
        await cambiarActivo(ajenas[0], false);
        const desactivado = await fotoDe(ajenas[0]);
        const reactivacion = await cambiarEstado(ajenas[0], { activo: true });
        expect(reactivacion.status).toBe(404);
        expect(sinRuta(reactivacion.body)).toStrictEqual(sinRuta(inexistente.body));
        expect(await fotoDe(ajenas[0])).toStrictEqual(desactivado);
        expect(lineasDeEmpleados()).toEqual([]);
      } finally {
        await borrarNegocioDePrueba(otro.id);
      }
    });

    it("el empleado recibe 403 y nada cambia", async () => {
      const [empleado, colega] = [await crearCuenta("EMPLEADO"), await crearCuenta("EMPLEADO")];
      const antes = await fotoDe(colega.id);

      const respuesta = await cambiarEstado(colega.id, { activo: false }, empleado);

      expect(respuesta.status).toBe(403);
      expect(await fotoDe(colega.id)).toStrictEqual(antes);
    });

    it("si falla el cierre de sesiones responde 500 y deshace todo", async () => {
      const empleado = await crearCuenta("EMPLEADO");
      await abrirSesion(empleado.id);
      const antes = await fotoDe(empleado.id);
      vi.mocked(console.info).mockClear();
      const errores = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const cerrarTodas = SesionService.prototype.cerrarTodas;
      // Cierra de verdad y recién después falla: lo escrito tiene que deshacerse.
      const falla = vi
        .spyOn(SesionService.prototype, "cerrarTodas")
        .mockImplementationOnce(async function (this: SesionService, tx, idUsuario) {
          await cerrarTodas.call(this, tx, idUsuario);
          throw new Error("falla inyectada");
        });

      try {
        const respuesta = await cambiarEstado(empleado.id, { activo: false });

        expect(respuesta.status).toBe(500);
        expect(await fotoDe(empleado.id)).toStrictEqual(antes);
        expect(lineasDeEmpleados()).toEqual([]);
      } finally {
        falla.mockRestore();
        errores.mockRestore();
      }
    });
  });

  describe("las demás cuentas no cambian", () => {
    it.each(["DUENO", "JUGADOR"] as const)("el %s sigue operando su cuenta", async (rol) => {
      await crearCuenta("EMPLEADO", false);
      const cuenta = rol === "DUENO" ? await crearCuenta("DUENO") : await crearCuenta("JUGADOR");

      expect((await request(app).get(RUTA_PERFIL).set(cuenta.token)).status).toBe(200);
      expect((await ingresar(cuenta.email)).status).toBe(200);
    });
  });
});
