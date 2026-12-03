import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { buscarUsuario, crearUsuario, borrarSesiones, crearSesion } = vi.hoisted(() => ({
  buscarUsuario: vi.fn(),
  crearUsuario: vi.fn(),
  borrarSesiones: vi.fn(),
  crearSesion: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  const cliente = {
    user: { findUnique: buscarUsuario, create: crearUsuario },
    sesionUsuario: { deleteMany: borrarSesiones, create: crearSesion },
  };
  return {
    prisma: {
      ...cliente,
      $transaction: <T>(operacion: (transaccion: typeof cliente) => Promise<T>) => operacion(cliente),
    },
  };
});

const { AuthService } = await import("../src/modules/auth/auth.service.js");
const { hashPassword, verifyAccessToken } = await import(
  "../src/core/config/security.js"
);
const { TOKEN_VALIDO, hashearToken } = await import("../src/modules/public/tokenAcceso.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const CONTRASENA = "ClaveSegura123";

// La sesión creada guarda el hash del token entregado, para el usuario indicado (AUT-016).
const esperarSesionAbierta = (usuarioId: string, refreshToken: string): void => {
  expect(refreshToken).toMatch(TOKEN_VALIDO);
  expect(crearSesion).toHaveBeenCalledTimes(1);
  expect(crearSesion.mock.calls[0][0].data).toMatchObject({
    usuarioId,
    tokens: { create: { hashToken: hashearToken(refreshToken) } },
  });
};

describe("AuthService con roles de negocio (AUT-001, AUT-006)", () => {
  const servicio = new AuthService();

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    buscarUsuario.mockReset();
    crearUsuario.mockReset();
    borrarSesiones.mockReset();
    crearSesion.mockReset();
  });

  it("register crea la cuenta con rol JUGADOR, firma un token sin negocio y abre una sesión", async () => {
    const id = randomUUID();
    buscarUsuario.mockResolvedValue(null);
    crearUsuario.mockImplementation(async ({ data }: { data: { role?: string } }) => ({
      id,
      email: "nuevo@example.com",
      firstName: "Nuevo",
      lastName: "Jugador",
      role: data.role ?? "JUGADOR",
      createdAt: new Date(),
    }));

    const { accessToken, refreshToken } = await servicio.register({
      email: "nuevo@example.com",
      password: CONTRASENA,
      firstName: "Nuevo",
      lastName: "Jugador",
    });

    esperarSesionAbierta(id, refreshToken);

    const datos = crearUsuario.mock.calls[0][0].data;
    expect(datos.role).toBe("JUGADOR");
    expect(datos).not.toHaveProperty("negocioId");
    expect(verifyAccessToken(accessToken)).toEqual({ userId: id, role: "JUGADOR" });
  });

  it("login de un dueño firma el negocioId en el token y abre una sesión (AUT-004)", async () => {
    const id = randomUUID();
    const negocioId = randomUUID();
    buscarUsuario.mockResolvedValue({
      id,
      email: "dueno@example.com",
      firstName: "Dueño",
      lastName: "Uno",
      role: "DUENO",
      negocioId,
      passwordHash: await hashPassword(CONTRASENA),
    });

    const { accessToken, refreshToken } = await servicio.login({
      email: "dueno@example.com",
      password: CONTRASENA,
    });

    esperarSesionAbierta(id, refreshToken);

    expect(verifyAccessToken(accessToken)).toEqual({
      userId: id,
      role: "DUENO",
      negocioId,
    });
  });

  it.each([
    ["con una contraseña incorrecta", true],
    ["con un correo desconocido", false],
  ])("login %s no crea ninguna sesión (AUT-016)", async (_caso, existe) => {
    buscarUsuario.mockResolvedValue(
      existe ? { id: randomUUID(), passwordHash: await hashPassword(CONTRASENA) } : null,
    );

    await expect(
      servicio.login({ email: "nadie@example.com", password: "OtraClave123" }),
    ).rejects.toThrow("Credenciales inválidas");
    expect(crearSesion).not.toHaveBeenCalled();
  });

  it("login de un jugador firma un token sin negocioId", async () => {
    const id = randomUUID();
    buscarUsuario.mockResolvedValue({
      id,
      email: "jugador@example.com",
      firstName: "Jugador",
      lastName: "Uno",
      role: "JUGADOR",
      negocioId: null,
      passwordHash: await hashPassword(CONTRASENA),
    });

    const { accessToken } = await servicio.login({
      email: "jugador@example.com",
      password: CONTRASENA,
    });

    expect(verifyAccessToken(accessToken)).toEqual({ userId: id, role: "JUGADOR" });
  });

  it("login de un SUPER_ADMIN firma un token sin negocioId", async () => {
    const id = randomUUID();
    buscarUsuario.mockResolvedValue({
      id,
      email: "plataforma@example.com",
      firstName: "Plataforma",
      lastName: "Admin",
      role: "SUPER_ADMIN",
      negocioId: null,
      passwordHash: await hashPassword(CONTRASENA),
    });

    const { accessToken } = await servicio.login({
      email: "plataforma@example.com",
      password: CONTRASENA,
    });

    expect(verifyAccessToken(accessToken)).toEqual({ userId: id, role: "SUPER_ADMIN" });
  });
});
