import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { comparePassword } from "../src/core/config/security.js";
import { cargaInicialSchema } from "../src/modules/negocios/cargaInicial.dto.js";
import {
  CargaNegada,
  cargarBaseNueva,
  motivoDeNegativa,
} from "../src/modules/negocios/cargaInicial.service.js";

// Carga inicial de una base nueva (NEG-041). La semilla impide usar la base de pruebas como base
// recién migrada: se crea una temporal en el mismo servidor y se borra al terminar.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const PATRON_DE_BASE_TEMPORAL = /^carga_inicial_[0-9a-f]{32}$/;
const PRINCIPAL = { nombre: "Negocio principal", slug: "principal" };

const cuenta = (email: string) => ({
  email,
  password: "ClaveSegura1",
  firstName: "Ana",
  lastName: "Pérez",
  phone: "1123456789",
});

const datosDeCarga = (sufijo: string) =>
  cargaInicialSchema.parse({
    plataforma: cuenta(`plataforma${sufijo}@ejemplo.test`),
    dueno: cuenta(`dueno${sufijo}@ejemplo.test`),
    negocio: { nombre: `Los Pinos ${sufijo}` },
    complejo: { nombre: "Sede Centro", direccion: "Calle 1" },
  });

const DATOS = datosDeCarga("");

describe.skipIf(!URL_BASE_DE_PRUEBA)("Carga inicial de una base nueva (NEG-041)", () => {
  const nombre = `carga_inicial_${randomUUID().replaceAll("-", "")}`;
  let baseCreada: string | null = null;
  let url = "";
  let servidor: PrismaClient;
  let base: PrismaClient;

  const nuevoCliente = () => new PrismaClient({ datasourceUrl: url });

  const existeLaBase = async (): Promise<boolean> =>
    (await servidor.$queryRaw<unknown[]>`SELECT 1 FROM pg_database WHERE datname = ${nombre}`)
      .length > 0;

  const contenido = async () => ({
    usuarios: await base.user.findMany({ orderBy: { email: "asc" } }),
    complejos: await base.complex.findMany(),
    negocios: await base.negocio.findMany({ orderBy: { slug: "asc" } }),
  });

  beforeAll(async () => {
    servidor = new PrismaClient({ datasourceUrl: URL_BASE_DE_PRUEBA });
    await servidor.$executeRawUnsafe(`CREATE DATABASE "${nombre}"`);
    baseCreada = nombre;

    const destino = new URL(URL_BASE_DE_PRUEBA ?? "");
    destino.pathname = `/${nombre}`;
    url = destino.toString();

    execFileSync(
      process.execPath,
      [createRequire(import.meta.url).resolve("prisma/build/index.js"), "migrate", "deploy"],
      {
        cwd: fileURLToPath(new URL("..", import.meta.url)),
        env: { ...process.env, DATABASE_URL: url },
        stdio: "pipe",
      },
    );

    base = nuevoCliente();
    // Las pruebas vacían tablas: nada corre si el cliente no apunta a la base temporal.
    const [actual] = await base.$queryRaw<{ nombre: string }[]>`
      SELECT current_database()::text AS nombre`;
    if (actual?.nombre !== nombre) throw new Error("El cliente no apunta a la base temporal");
  }, 60_000);

  beforeEach(async () => {
    await base.$executeRawUnsafe(`TRUNCATE "users", "complexes", "negocios" CASCADE`);
    await base.negocio.create({ data: PRINCIPAL });
  });

  afterAll(async () => {
    await base?.$disconnect();
    if (baseCreada !== null) {
      // Solo se borra la base que creó este archivo.
      expect(baseCreada).toBe(nombre);
      expect(baseCreada).toMatch(PATRON_DE_BASE_TEMPORAL);
      await servidor.$executeRawUnsafe(`DROP DATABASE "${baseCreada}" WITH (FORCE)`);
      expect(await existeLaBase()).toBe(false);
    }
    await servidor?.$disconnect();
    vi.unstubAllEnvs();
  });

  it("crea las dos cuentas y el complejo, y solo cambia el nombre del negocio", async () => {
    const [antes] = (await contenido()).negocios;

    await expect(motivoDeNegativa(base)).resolves.toBeNull();
    await cargarBaseNueva(base, DATOS);

    const { usuarios, complejos, negocios } = await contenido();
    expect(negocios).toEqual([{ ...antes, nombre: DATOS.negocio.nombre }]);
    expect(negocios[0]).toMatchObject({
      slug: "principal",
      activo: true,
      politicaCobro: "SENA",
      tema: "oscuro",
    });
    expect(complejos).toEqual([
      expect.objectContaining({
        name: "Sede Centro",
        address: "Calle 1",
        phone: null,
        depositPercent: 30,
        negocioId: antes.id,
      }),
    ]);
    expect(usuarios.map(({ email, role, negocioId }) => ({ email, role, negocioId }))).toEqual([
      { email: DATOS.dueno.email, role: "DUENO", negocioId: antes.id },
      { email: DATOS.plataforma.email, role: "SUPER_ADMIN", negocioId: null },
    ]);
    for (const usuario of usuarios) {
      expect(usuario).toMatchObject({ firstName: "Ana", lastName: "Pérez", phone: "1123456789" });
      expect(usuario.passwordHash).not.toBe("ClaveSegura1");
      await expect(comparePassword("ClaveSegura1", usuario.passwordHash)).resolves.toBe(true);
    }
  });

  it("se niega en una segunda ejecución con otros datos y no cambia nada", async () => {
    await cargarBaseNueva(base, DATOS);
    const antes = await contenido();

    await expect(cargarBaseNueva(base, datosDeCarga("2"))).rejects.toThrow(CargaNegada);
    expect(await contenido()).toEqual(antes);
  });

  it.each<[string, string, () => Promise<unknown>]>([
    [
      "solo un usuario",
      "La base ya tiene usuarios.",
      () =>
        base.user.create({
          data: { email: "a@b.test", passwordHash: "x", firstName: "A", lastName: "B" },
        }),
    ],
    [
      "solo un complejo",
      "La base ya tiene complejos.",
      () =>
        base.complex.create({
          data: { name: "Sede", address: "Calle", negocio: { connect: { slug: "principal" } } },
        }),
    ],
    [
      "un segundo negocio",
      "La base tiene negocios distintos de «principal».",
      () => base.negocio.create({ data: { nombre: "Otro", slug: "otro" } }),
    ],
    [
      "sin el negocio principal",
      "Falta el negocio «principal»: aplique antes las migraciones.",
      () => base.negocio.deleteMany(),
    ],
  ])("se niega con %s, informa el motivo y no cambia nada", async (_caso, motivo, preparar) => {
    await preparar();
    const antes = await contenido();

    await expect(motivoDeNegativa(base)).resolves.toBe(motivo);
    await expect(cargarBaseNueva(base, DATOS)).rejects.toThrow(new CargaNegada(motivo));
    expect(await contenido()).toEqual(antes);
  });

  it("no guarda nada si falla la escritura del complejo", async () => {
    const antes = await contenido();
    const datos = { ...DATOS, complejo: { ...DATOS.complejo, nombre: "x".repeat(151) } };

    await expect(cargarBaseNueva(base, datos)).rejects.toThrow();
    expect(await contenido()).toEqual(antes);
  });

  it("con dos cargas simultáneas, una carga y la otra se niega", async () => {
    vi.stubEnv("DATABASE_URL", url);
    const { enOrden } = await import("./ayudantes/retencionDeFilas.js");
    const clientes = [nuevoCliente(), nuevoCliente()];

    try {
      // La fila retenida obliga a que ambas transacciones estén abiertas a la vez.
      const resultados = await enOrden(
        (tx) => tx.$queryRaw`SELECT "id" FROM "negocios" FOR UPDATE`,
        clientes.map((cliente, i) => () => cargarBaseNueva(cliente, datosDeCarga(String(i)))),
      );

      expect(resultados).toEqual([
        { status: "fulfilled", value: undefined },
        { status: "rejected", reason: new CargaNegada("La base ya tiene usuarios.") },
      ]);
      expect(resultados[1]).toHaveProperty("reason", expect.any(CargaNegada));
    } finally {
      await Promise.all(clientes.map((cliente) => cliente.$disconnect()));
    }

    const { usuarios, complejos } = await contenido();
    expect(usuarios.map((usuario) => usuario.role).sort()).toEqual(["DUENO", "SUPER_ADMIN"]);
    expect(complejos).toHaveLength(1);
  });

  it("deja dos cuentas que ingresan y un complejo donde el dueño da de alta una cancha", async () => {
    await cargarBaseNueva(base, DATOS);
    vi.stubEnv("DATABASE_URL", url);
    vi.stubEnv("JWT_SECRET", "secreto-de-la-prueba-de-carga-inicial");
    const { default: app } = await import("../src/app.js");
    const { prisma } = await import("../src/core/config/prisma.js");

    try {
      const ingresar = ({ email, password }: { email: string; password: string }) =>
        request(app).post("/api/v1/auth/login").send({ email, password });
      const plataforma = await ingresar(DATOS.plataforma);
      const dueno = await ingresar(DATOS.dueno);
      expect([plataforma.status, dueno.status]).toEqual([200, 200]);

      const { id: complexId } = await base.complex.findFirstOrThrow();
      const alta = await request(app)
        .post("/api/v1/admin/courts")
        .set("Authorization", `Bearer ${dueno.body.accessToken}`)
        .send({
          complexId,
          name: "Cancha 1",
          sport: "fútbol",
          surface: "SINTETICO",
          pricePerSlot: 1000,
        });
      expect(alta.status).toBe(201);
      expect(await base.court.count({ where: { complexId } })).toBe(1);
    } finally {
      await prisma.$disconnect();
    }
  });
});
