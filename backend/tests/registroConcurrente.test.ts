import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { hashPassword } from "../src/core/config/security.js";

// Solo corre contra la base descartable: crea y borra cuentas reales.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

describe.skipIf(!URL_BASE_DE_PRUEBA)("Registro contra la base (base descartable)", () => {
  const correos: string[] = [];

  const correoNuevo = (prefijo: string): string => {
    const correo = `${prefijo}-${randomUUID()}@prueba.test`;
    correos.push(correo);
    return correo;
  };

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", "secreto_de_prueba");
  });

  afterAll(async () => {
    // Las sesiones se borran en cascada con cada usuario.
    await prisma.user.deleteMany({ where: { email: { in: correos } } });
    vi.unstubAllEnvs();
  });

  it("dos registros simultáneos con el mismo correo dan un 201, un 409 y una sola cuenta (AUT-001)", async () => {
    const email = correoNuevo("simultaneo");
    const registrar = () =>
      request(app).post("/api/v1/auth/register").send({
        email,
        password: "ClaveSegura123",
        firstName: "Registro",
        lastName: "Simultáneo",
        phone: "5491155551234",
      });

    const respuestas = await Promise.all([registrar(), registrar()]);

    expect(respuestas.map((respuesta) => respuesta.status).sort()).toEqual([201, 409]);
    expect(respuestas.find((respuesta) => respuesta.status === 409)?.body.detail).toBe(
      "El correo electrónico ya se encuentra en uso",
    );
    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });

  it("una cuenta con una contraseña de más de 72 bytes sigue ingresando (AUT-002, AUT-004)", async () => {
    const email = correoNuevo("contrasena-larga");
    const password = `A1${"a".repeat(80)}`;
    await prisma.user.create({
      data: {
        email,
        passwordHash: await hashPassword(password),
        firstName: "Cuenta",
        lastName: "Anterior",
        role: "JUGADOR",
      },
    });

    const respuesta = await request(app).post("/api/v1/auth/login").send({ email, password });

    expect(respuesta.status).toBe(200);
  });
});
