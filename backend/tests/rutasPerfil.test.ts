import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { JwtPayload } from "../src/core/config/security.js";
import { ID_NEGOCIO_DE_PRUEBA, payloadDePrueba, cuentaDeDuenoActivo } from "./ayudantes/tokens.js";

const { buscarUsuario, editarUsuario, bloquearFila } = vi.hoisted(() => ({
  buscarUsuario: vi.fn(),
  editarUsuario: vi.fn(),
  // La lectura con bloqueo de la edición: recibe la plantilla SQL y el id.
  bloquearFila: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  const transaccion = {
    $executeRaw: vi.fn(),
    $queryRaw: bloquearFila,
    user: { update: editarUsuario },
  };
  return {
    prisma: {
      user: { findUnique: buscarUsuario },
      $transaction: (operacion: (tx: typeof transaccion) => Promise<unknown>) =>
        operacion(transaccion),
    },
  };
});

const { default: app } = await import("../src/app.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/perfil";
const MENSAJE_SESION_INVALIDA = "La sesión no es válida. Iniciá sesión de nuevo.";

const conToken = (payload: JwtPayload) => ({
  Authorization: `Bearer ${jwt.sign(payload, SECRETO_DE_PRUEBA)}`,
});

interface FilaDeUsuario {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: JwtPayload["role"];
  negocioId: string | null;
  createdAt: Date;
  activo: boolean;
  permisos: string[];
  // La relación que se lee al confirmar al personal (AUT-039).
  negocio?: { activo: boolean };
}

const fila = (cambios: Partial<FilaDeUsuario> = {}): FilaDeUsuario => ({
  id: randomUUID(),
  email: "jugador@example.com",
  passwordHash: "hash-que-no-debe-salir",
  firstName: "Ana",
  lastName: "Pérez",
  phone: "5491155551234",
  role: "JUGADOR",
  negocioId: null,
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  activo: true,
  permisos: [],
  ...cambios,
});

const jugador = fila();
const dueno = fila({
  ...cuentaDeDuenoActivo(),
  email: "dueno@example.com",
});
const superAdmin = fila({ email: "admin@example.com", role: "SUPER_ADMIN" });
const empleado = fila({
  email: "empleado@example.com",
  role: "EMPLEADO",
  negocioId: ID_NEGOCIO_DE_PRUEBA,
  permisos: ["COBRAR", "VER_RESERVAS"],
  negocio: { activo: true },
});

let filas: FilaDeUsuario[] = [];

/** Lo que la base entrega: solo las columnas pedidas en `select`, o todas si no se pide ninguna. */
const elegir = (
  usuario: FilaDeUsuario,
  select?: Record<string, boolean>,
): Record<string, unknown> =>
  Object.fromEntries(Object.entries(usuario).filter(([campo]) => !select || select[campo]));

const payloadDe = (usuario: FilaDeUsuario): JwtPayload =>
  usuario.role === "SUPER_ADMIN"
    ? { userId: usuario.id, role: "SUPER_ADMIN" }
    : payloadDePrueba(usuario.role, usuario.id);

const CAMPOS_PEDIDOS = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  permisos: true,
};

const errorDePrisma = (codigo: string) =>
  new Prisma.PrismaClientKnownRequestError("falla simulada", {
    code: codigo,
    clientVersion: "5.22.0",
  });

const datosValidos = { firstName: "Luisa", lastName: "Gómez", phone: "5491144443333" };

interface ErrorDeCampo {
  field: string;
  message: string;
}

const perfilDe = ({ id, email, firstName, lastName, phone, role, permisos }: FilaDeUsuario) => ({
  id,
  email,
  firstName,
  lastName,
  phone,
  role,
  permisos,
});

describe("Perfil propio", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    filas = [jugador, dueno, superAdmin, empleado];
    buscarUsuario.mockReset();
    buscarUsuario.mockImplementation(
      async ({ where, select }: { where: { id: string }; select?: Record<string, boolean> }) => {
        const hallado = filas.find((usuario) => usuario.id === where.id);
        return hallado ? elegir(hallado, select) : null;
      },
    );
    bloquearFila.mockReset();
    bloquearFila.mockImplementation(async (_sql: TemplateStringsArray, id: string) =>
      filas
        .filter((usuario) => usuario.id === id)
        .map(({ passwordHash, activo }) => ({ passwordHash, activo })),
    );
    editarUsuario.mockReset();
    // Como la base: sin fila que cumpla el `where`, Prisma lanza P2025.
    editarUsuario.mockImplementation(
      async ({
        where,
        data,
        select,
      }: {
        where: { id: string };
        data: Partial<FilaDeUsuario>;
        select?: Record<string, boolean>;
      }) => {
        const hallado = filas.find((usuario) => usuario.id === where.id);
        if (!hallado) throw errorDePrisma("P2025");
        return elegir({ ...hallado, ...data }, select);
      },
    );
  });

  describe("GET /perfil (AUT-032)", () => {
    it.each([
      ["JUGADOR", jugador],
      ["DUENO", dueno],
      ["SUPER_ADMIN", superAdmin],
      ["EMPLEADO", empleado],
    ])("un %s obtiene sus datos, con esa forma exacta y sin el hash (AUT-003)", async (_rol, usuario) => {
      const respuesta = await request(app).get(RUTA).set(conToken(payloadDe(usuario)));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toStrictEqual(perfilDe(usuario));
    });

    it.each([
      ["EMPLEADO", empleado, ["COBRAR", "VER_RESERVAS"]],
      ["DUENO", dueno, []],
      ["JUGADOR", jugador, []],
      ["SUPER_ADMIN", superAdmin, []],
    ])("un %s recibe sus accesos vigentes (AUT-032)", async (_rol, usuario, permisos) => {
      const respuesta = await request(app).get(RUTA).set(conToken(payloadDe(usuario)));

      expect(respuesta.body.permisos).toStrictEqual(permisos);
    });

    it("pide a la base solo las columnas del perfil", async () => {
      await request(app).get(RUTA).set(conToken(payloadDe(jugador)));

      expect(buscarUsuario).toHaveBeenCalledWith({
        where: { id: jugador.id },
        select: CAMPOS_PEDIDOS,
      });
    });

    it.each([
      ["sin teléfono", null],
      ["con un teléfono antiguo sin normalizar", "+5492604998877"],
    ])("una cuenta %s recibe el valor guardado tal cual", async (_caso, phone) => {
      const usuario = fila({ phone });
      filas = [usuario];

      const respuesta = await request(app).get(RUTA).set(conToken(payloadDe(usuario)));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.phone).toBe(phone);
    });

    it.each([
      ["sin token", undefined],
      ["con un token inválido", "Bearer no-es-un-token"],
      [
        "con un token vencido",
        `Bearer ${jwt.sign({ ...payloadDe(jugador), exp: 1 }, SECRETO_DE_PRUEBA)}`,
      ],
    ])("%s responde 401 y no consulta la base", async (_caso, encabezado) => {
      const pedido = request(app).get(RUTA);
      const respuesta = await (encabezado ? pedido.set("Authorization", encabezado) : pedido);

      expect(respuesta.status).toBe(401);
      expect(buscarUsuario).not.toHaveBeenCalled();
    });

    it("con el usuario borrado y el token vigente responde 401", async () => {
      filas = [];

      const respuesta = await request(app).get(RUTA).set(conToken(payloadDe(jugador)));

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.detail).toBe(MENSAJE_SESION_INVALIDA);
    });

    it("un identificador ajeno en la dirección no tiene efecto", async () => {
      const conConsulta = await request(app)
        .get(`${RUTA}?id=${dueno.id}&userId=${dueno.id}`)
        .set(conToken(payloadDe(jugador)));
      const conRuta = await request(app)
        .get(`${RUTA}/${dueno.id}`)
        .set(conToken(payloadDe(jugador)));

      expect(conConsulta.body).toStrictEqual(perfilDe(jugador));
      expect(conRuta.status).toBe(404);
      expect(buscarUsuario).toHaveBeenCalledTimes(1);
    });
  });

  describe("PATCH /perfil (AUT-033)", () => {
    const editar = (usuario: FilaDeUsuario, cuerpo: Record<string, unknown>) =>
      request(app).patch(RUTA).set(conToken(payloadDe(usuario))).send(cuerpo);

    const camposConError = (errores: ErrorDeCampo[]) => errores.map((error) => error.field);

    it("recorta el nombre, normaliza el teléfono y responde el perfil actualizado", async () => {
      const respuesta = await editar(jugador, {
        firstName: "  Luisa  ",
        lastName: " Gómez ",
        phone: "+54 9 (11) 4444-3333",
      });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toStrictEqual({ ...perfilDe(jugador), ...datosValidos });
      expect(editarUsuario).toHaveBeenCalledWith({
        where: { id: jugador.id },
        data: datosValidos,
        select: CAMPOS_PEDIDOS,
      });
    });

    it.each(["firstName", "lastName", "phone"])(
      "sin %s responde 400 que señala ese campo y no escribe",
      async (campo) => {
        const cuerpo = Object.fromEntries(
          Object.entries(datosValidos).filter(([clave]) => clave !== campo),
        );

        const respuesta = await editar(jugador, cuerpo);

        expect(respuesta.status).toBe(400);
        expect(camposConError(respuesta.body.errors)).toStrictEqual([campo]);
        expect(editarUsuario).not.toHaveBeenCalled();
      },
    );

    const CORTO = "debe tener al menos 2 caracteres";
    const LARGO = "no puede superar los 100 caracteres";
    const DIGITOS = "phone debe tener entre 8 y 15 dígitos";

    it.each([
      ["firstName", null, undefined],
      ["firstName", "", `El nombre ${CORTO}`],
      ["firstName", "    ", `El nombre ${CORTO}`],
      ["firstName", "A", `El nombre ${CORTO}`],
      ["firstName", "a".repeat(101), `El nombre ${LARGO}`],
      ["lastName", null, undefined],
      ["lastName", "", `El apellido ${CORTO}`],
      ["lastName", "    ", `El apellido ${CORTO}`],
      ["lastName", "B", `El apellido ${CORTO}`],
      ["lastName", "b".repeat(101), `El apellido ${LARGO}`],
      ["phone", null, "phone es obligatorio"],
      ["phone", "", DIGITOS],
      ["phone", "abc", DIGITOS],
      ["phone", "12345", DIGITOS],
      ["phone", "1234567890123456", DIGITOS],
    ])("%s con %j responde 400 con su error y no escribe", async (campo, valor, mensaje) => {
      const respuesta = await editar(jugador, { ...datosValidos, [campo]: valor });

      expect(respuesta.status).toBe(400);
      expect(camposConError(respuesta.body.errors)).toStrictEqual([campo]);
      if (mensaje) expect(respuesta.body.errors[0].message).toBe(mensaje);
      expect(editarUsuario).not.toHaveBeenCalled();
    });

    it.each([
      ["JUGADOR", jugador],
      ["DUENO", dueno],
      ["SUPER_ADMIN", superAdmin],
    ])("un %s no puede guardar sin teléfono", async (_rol, usuario) => {
      const { firstName, lastName } = datosValidos;
      const cuerpos = [{}, { phone: null }, { phone: "" }, { phone: "abc" }].map((telefono) => ({
        firstName,
        lastName,
        ...telefono,
      }));

      for (const cuerpo of cuerpos) {
        const respuesta = await editar(usuario, cuerpo);

        expect(respuesta.status).toBe(400);
        expect(camposConError(respuesta.body.errors)).toStrictEqual(["phone"]);
      }
      expect(editarUsuario).not.toHaveBeenCalled();
    });

    it.each([
      ["DUENO", dueno],
      ["SUPER_ADMIN", superAdmin],
    ])("un %s edita sus propios datos", async (_rol, usuario) => {
      const respuesta = await editar(usuario, datosValidos);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toStrictEqual({ ...perfilDe(usuario), ...datosValidos });
    });

    it("ignora los campos ajenos: solo cambian los tres datos del usuario del token", async () => {
      const respuesta = await editar(jugador, {
        ...datosValidos,
        email: "otro@example.com",
        role: "SUPER_ADMIN",
        negocioId: ID_NEGOCIO_DE_PRUEBA,
        id: dueno.id,
        userId: dueno.id,
        password: "Clave1234",
        passwordHash: "hash-ajeno",
        permisos: ["COBRAR"],
      });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toStrictEqual({ ...perfilDe(jugador), ...datosValidos });
      expect(editarUsuario).toHaveBeenCalledTimes(1);
      expect(editarUsuario).toHaveBeenCalledWith({
        where: { id: jugador.id },
        data: datosValidos,
        select: CAMPOS_PEDIDOS,
      });
    });

    it("un empleado no puede darse accesos: responde los que tenía y no los escribe (AUT-042)", async () => {
      const respuesta = await editar(empleado, {
        ...datosValidos,
        permisos: ["ADMINISTRAR_CANCHAS", "VER_ESTADISTICAS"],
      });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toStrictEqual({ ...perfilDe(empleado), ...datosValidos });
      expect(editarUsuario).toHaveBeenCalledExactlyOnceWith({
        where: { id: empleado.id },
        data: datosValidos,
        select: CAMPOS_PEDIDOS,
      });
    });

    it("sin cuerpo responde 400 con los tres campos y no 500", async () => {
      const respuesta = await request(app).patch(RUTA).set(conToken(payloadDe(jugador)));

      expect(respuesta.status).toBe(400);
      expect(camposConError(respuesta.body.errors)).toStrictEqual([
        "firstName",
        "lastName",
        "phone",
      ]);
      expect(editarUsuario).not.toHaveBeenCalled();
    });

    it("sin token responde 401 y no escribe", async () => {
      const respuesta = await request(app).patch(RUTA).send(datosValidos);

      expect(respuesta.status).toBe(401);
      expect(editarUsuario).not.toHaveBeenCalled();
    });

    it("con el usuario borrado y el token vigente responde 401 sin escribir", async () => {
      filas = [];

      const respuesta = await editar(jugador, datosValidos);

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.detail).toBe(MENSAJE_SESION_INVALIDA);
      expect(editarUsuario).not.toHaveBeenCalled();
    });

    it.each([
      ["JUGADOR", jugador],
      ["DUENO", dueno],
      ["SUPER_ADMIN", superAdmin],
      ["EMPLEADO", empleado],
    ])("un %s inactivo al momento de guardar responde 401 sin escribir", async (_rol, usuario) => {
      // Solo la lectura con bloqueo lo ve inactivo: `authenticate` ya había dejado pasar al empleado.
      bloquearFila.mockResolvedValue([{ passwordHash: usuario.passwordHash, activo: false }]);

      const respuesta = await editar(usuario, datosValidos);

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.detail).toBe(MENSAJE_SESION_INVALIDA);
      expect(editarUsuario).not.toHaveBeenCalled();
    });

    it("otra falla de la base no se confunde con un usuario borrado", async () => {
      const registro = vi.spyOn(console, "error").mockImplementation(() => undefined);
      editarUsuario.mockRejectedValue(errorDePrisma("P2000"));

      const respuesta = await editar(jugador, datosValidos);

      expect(respuesta.status).toBe(500);
      registro.mockRestore();
    });
  });
});
