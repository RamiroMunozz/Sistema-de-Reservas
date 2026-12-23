import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { JwtPayload } from "../src/core/config/security.js";
import { ID_NEGOCIO_DE_PRUEBA, payloadDePrueba } from "./ayudantes/tokens.js";

const { buscarUsuario } = vi.hoisted(() => ({ buscarUsuario: vi.fn() }));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: { user: { findUnique: buscarUsuario } },
}));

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
  ...cambios,
});

const jugador = fila();
const dueno = fila({
  email: "dueno@example.com",
  role: "DUENO",
  negocioId: ID_NEGOCIO_DE_PRUEBA,
});
const superAdmin = fila({ email: "admin@example.com", role: "SUPER_ADMIN" });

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

const perfilDe = ({ id, email, firstName, lastName, phone, role }: FilaDeUsuario) => ({
  id,
  email,
  firstName,
  lastName,
  phone,
  role,
});

describe("Perfil propio", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    filas = [jugador, dueno, superAdmin];
    buscarUsuario.mockReset();
    buscarUsuario.mockImplementation(
      async ({ where, select }: { where: { id: string }; select?: Record<string, boolean> }) => {
        const hallado = filas.find((usuario) => usuario.id === where.id);
        return hallado ? elegir(hallado, select) : null;
      },
    );
  });

  describe("GET /perfil (AUT-032)", () => {
    it.each([
      ["JUGADOR", jugador],
      ["DUENO", dueno],
      ["SUPER_ADMIN", superAdmin],
    ])("un %s obtiene sus datos, con esa forma exacta y sin el hash (AUT-003)", async (_rol, usuario) => {
      const respuesta = await request(app).get(RUTA).set(conToken(payloadDe(usuario)));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toStrictEqual(perfilDe(usuario));
    });

    it("pide a la base solo las columnas del perfil", async () => {
      await request(app).get(RUTA).set(conToken(payloadDe(jugador)));

      expect(buscarUsuario).toHaveBeenCalledWith({
        where: { id: jugador.id },
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          phone: true,
          role: true,
        },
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
});
