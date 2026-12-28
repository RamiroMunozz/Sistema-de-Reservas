import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearDuenoDePrueba,
  crearNegocioDePrueba,
  firmarToken,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Alta de un negocio con su dueño por el SUPER_ADMIN (NEG-002 a NEG-004, NEG-007 a NEG-009,
// AUT-015). Solo corre contra la base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/plataforma/negocios";
const CONTRASENA = "Clave1234";
const COMPLEJO = { nombre: "Complejo Central", direccion: "Calle Falsa 123", telefono: "11 4444-5555" };

describe.skipIf(!URL_BASE_DE_PRUEBA)("Alta de negocio y dueño por SUPER_ADMIN", () => {
  const sufijo = randomUUID().slice(0, 8);
  const idsNegocios: string[] = [];
  let tokenSuperAdmin: { Authorization: string };
  let tokenDueno: { Authorization: string };
  let tokenJugador: { Authorization: string };

  // Un cambio con valor `undefined` quita el campo: JSON no lo envía.
  const cuerpo = (
    slug: string,
    email: string,
    cambios: { dueno?: Record<string, unknown>; complejo?: Record<string, unknown> } = {},
  ) => ({
    negocio: { nombre: `Negocio ${slug}`, slug },
    dueno: {
      email,
      password: CONTRASENA,
      firstName: "Ana",
      lastName: "Pérez",
      phone: "+54 9 11 5555-1234",
      ...cambios.dueno,
    },
    complejo: { ...COMPLEJO, ...cambios.complejo },
  });

  const slugNuevo = (etiqueta: string) => `alta-${etiqueta}-${sufijo}`;
  const correoNuevo = (etiqueta: string) => `${etiqueta}-${sufijo}@alta.test`;

  const firmarComo = (payload: Parameters<typeof firmarToken>[1]) => ({
    Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payload)}`,
  });

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    tokenSuperAdmin = firmarComo({ userId: randomUUID(), role: "SUPER_ADMIN" });
    const negocioDelDueno = await crearNegocioDePrueba();
    idsNegocios.push(negocioDelDueno.id);
    tokenDueno = firmarComo(
      payloadDePrueba("DUENO", await crearDuenoDePrueba(negocioDelDueno.id), negocioDelDueno.id),
    );
    tokenJugador = firmarComo(payloadDePrueba("JUGADOR", randomUUID()));
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    const negocios = await prisma.negocio.findMany({
      where: { slug: { endsWith: sufijo } },
      select: { id: true },
    });
    for (const negocio of [...negocios.map((n) => n.id), ...idsNegocios]) {
      await borrarNegocioDePrueba(negocio);
    }
    await prisma.user.deleteMany({ where: { email: { endsWith: `${sufijo}@alta.test` } } });
  });

  it("el SUPER_ADMIN crea el negocio y su dueño: 201 sin passwordHash", async () => {
    const slug = slugNuevo("ok");
    const email = correoNuevo("ok");

    const respuesta = await request(app).post(RUTA).set(tokenSuperAdmin).send(cuerpo(slug, email));

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.negocio).toMatchObject({ slug, activo: true });
    expect(respuesta.body.dueno).toMatchObject({ email, firstName: "Ana", role: "DUENO" });
    expect(JSON.stringify(respuesta.body)).not.toContain("passwordHash");
    expect(JSON.stringify(respuesta.body)).not.toContain("password");

    const dueno = await prisma.user.findUnique({ where: { email } });
    expect(dueno?.negocioId).toBe(respuesta.body.negocio.id);
    expect(dueno?.role).toBe("DUENO");

    const negocio = await prisma.negocio.findUnique({ where: { slug } });
    expect(negocio?.politicaCobro).toBe("SENA"); // NEG-001, NEG-007: política por defecto
  });

  it("el dueño creado inicia sesión con su negocio en el token", async () => {
    const slug = slugNuevo("login");
    const email = correoNuevo("login");
    const alta = await request(app).post(RUTA).set(tokenSuperAdmin).send(cuerpo(slug, email));
    expect(alta.status).toBe(201);

    const sesion = await request(app).post("/api/v1/auth/login").send({ email, password: CONTRASENA });

    expect(sesion.status).toBe(200);
    const payload = JSON.parse(
      Buffer.from(sesion.body.accessToken.split(".")[1], "base64url").toString("utf8"),
    ) as { role: string; negocioId?: string };
    expect(payload.role).toBe("DUENO");
    expect(payload.negocioId).toBe(alta.body.negocio.id);
  });

  it("crea el primer complejo del negocio y lo devuelve (NEG-007)", async () => {
    const slug = slugNuevo("complejo");
    const email = correoNuevo("complejo");

    const respuesta = await request(app).post(RUTA).set(tokenSuperAdmin).send(cuerpo(slug, email));

    expect(respuesta.status).toBe(201);
    const complejos = await prisma.complex.findMany({
      where: { negocioId: respuesta.body.negocio.id as string },
    });
    expect(complejos).toHaveLength(1);
    expect(complejos[0]).toMatchObject({
      name: COMPLEJO.nombre,
      address: COMPLEJO.direccion,
      phone: COMPLEJO.telefono,
      depositPercent: 30,
    });
    expect(respuesta.body.complejo).toEqual({
      id: complejos[0]?.id,
      name: COMPLEJO.nombre,
      address: COMPLEJO.direccion,
    });

    const dueno = await prisma.user.findUnique({ where: { email } });
    expect(dueno?.phone).toBe("5491155551234");
  });

  it("el dueño nuevo ingresa y carga una cancha en su complejo (NEG-007)", async () => {
    const email = correoNuevo("cancha");
    const alta = await request(app)
      .post(RUTA)
      .set(tokenSuperAdmin)
      .send(cuerpo(slugNuevo("cancha"), email));
    expect(alta.status).toBe(201);
    const sesion = await request(app).post("/api/v1/auth/login").send({ email, password: CONTRASENA });
    expect(sesion.status).toBe(200);

    const cancha = await request(app)
      .post("/api/v1/admin/courts")
      .set({ Authorization: `Bearer ${sesion.body.accessToken as string}` })
      .send({
        complexId: alta.body.complejo?.id,
        name: "Cancha 1",
        sport: "fútbol 5",
        surface: "SINTETICO",
        pricePerSlot: 1000,
      });

    expect(cancha.status).toBe(201);
    expect(cancha.body.complexId).toBe(alta.body.complejo.id);
  });

  it.each([
    { etiqueta: "vacío", telefono: "   " },
    { etiqueta: "ausente", telefono: undefined },
  ])("un teléfono del complejo $etiqueta queda nulo", async ({ telefono }) => {
    const respuesta = await request(app)
      .post(RUTA)
      .set(tokenSuperAdmin)
      .send(
        cuerpo(slugNuevo(`sintel-${randomUUID().slice(0, 4)}`), correoNuevo(`sintel-${randomUUID().slice(0, 4)}`), {
          complejo: { telefono },
        }),
      );

    expect(respuesta.status).toBe(201);
    const complejo = await prisma.complex.findFirstOrThrow({
      where: { negocioId: respuesta.body.negocio.id as string },
    });
    expect(complejo.phone).toBeNull();
  });

  it("recorta el correo del dueño y lo pasa a minúsculas (AUT-002)", async () => {
    const email = correoNuevo("recorte");

    const respuesta = await request(app)
      .post(RUTA)
      .set(tokenSuperAdmin)
      .send(cuerpo(slugNuevo("recorte"), `  ${email.toUpperCase()}  `));

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.dueno.email).toBe(email);
  });

  it.each([
    { caso: "dueño sin teléfono", campo: "dueno.phone", cambios: { dueno: { phone: undefined } } },
    { caso: "teléfono del dueño no numérico", campo: "dueno.phone", cambios: { dueno: { phone: "abc" } } },
    { caso: "nombre del dueño en blanco", campo: "dueno.firstName", cambios: { dueno: { firstName: "  " } } },
    {
      caso: "contraseña de 73 bytes",
      campo: "dueno.password",
      cambios: { dueno: { password: `Aa1${"x".repeat(70)}` } },
    },
    { caso: "complejo sin dirección", campo: "complejo.direccion", cambios: { complejo: { direccion: undefined } } },
    { caso: "dirección en blanco", campo: "complejo.direccion", cambios: { complejo: { direccion: "  " } } },
    { caso: "nombre del complejo en blanco", campo: "complejo.nombre", cambios: { complejo: { nombre: "  " } } },
  ])("$caso: 400 con el campo $campo y sin crear nada (NEG-007)", async ({ campo, cambios }) => {
    const slug = slugNuevo(`inv-${randomUUID().slice(0, 4)}`);
    const email = correoNuevo(`inv-${randomUUID().slice(0, 4)}`);

    const respuesta = await request(app).post(RUTA).set(tokenSuperAdmin).send(cuerpo(slug, email, cambios));

    expect(respuesta.status).toBe(400);
    expect((respuesta.body.errors as { field: string }[]).map((e) => e.field)).toContain(campo);
    expect(await prisma.negocio.count({ where: { slug } })).toBe(0);
    expect(await prisma.user.count({ where: { email } })).toBe(0);
  });

  it("sin complejo: 400 y sin crear nada (NEG-007)", async () => {
    const slug = slugNuevo("sincomplejo");
    const email = correoNuevo("sincomplejo");

    const respuesta = await request(app)
      .post(RUTA)
      .set(tokenSuperAdmin)
      .send({ ...cuerpo(slug, email), complejo: undefined });

    expect(respuesta.status).toBe(400);
    expect((respuesta.body.errors as { field: string }[]).map((e) => e.field)).toContain("complejo");
    expect(await prisma.negocio.count({ where: { slug } })).toBe(0);
    expect(await prisma.user.count({ where: { email } })).toBe(0);
  });

  it("si falla la escritura del complejo no queda el negocio ni el dueño (NEG-007)", async () => {
    const slug = slugNuevo("atomica");
    const email = correoNuevo("atomica");
    const nombreRechazado = `Rechazado ${sufijo}`;
    // Restricción temporal de la base descartable: hace fallar solo el complejo de esta prueba.
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "complexes" ADD CONSTRAINT "prueba_alta_complejo_rechazado" CHECK ("name" <> '${nombreRechazado}') NOT VALID`,
    );

    try {
      const respuesta = await request(app)
        .post(RUTA)
        .set(tokenSuperAdmin)
        .send(cuerpo(slug, email, { complejo: { nombre: nombreRechazado } }));

      expect(respuesta.status).toBe(500);
      expect(await prisma.negocio.count({ where: { slug } })).toBe(0);
      expect(await prisma.user.count({ where: { email } })).toBe(0);
    } finally {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "complexes" DROP CONSTRAINT IF EXISTS "prueba_alta_complejo_rechazado"`,
      );
    }
  });

  it.each(["Cancha Norte", "ab", "-norte", "cancha--norte", "admin", "login", "mis-reservas"])(
    "slug %j: 400 con el campo del slug y no crea negocio ni dueño",
    async (slug) => {
      const email = correoNuevo(`mal-${randomUUID().slice(0, 4)}`);

      const respuesta = await request(app).post(RUTA).set(tokenSuperAdmin).send(cuerpo(slug, email));

      expect(respuesta.status).toBe(400);
      expect(
        (respuesta.body.errors as { field: string }[]).some((e) => e.field === "negocio.slug"),
      ).toBe(true);
      expect(await prisma.user.count({ where: { email } })).toBe(0);
      expect(await prisma.negocio.count({ where: { slug } })).toBe(0);
    },
  );

  it("slug repetido: 409 sin crear el segundo dueño", async () => {
    const slug = slugNuevo("repe");
    const primero = await request(app)
      .post(RUTA)
      .set(tokenSuperAdmin)
      .send(cuerpo(slug, correoNuevo("repe1")));
    expect(primero.status).toBe(201);

    const segundo = await request(app)
      .post(RUTA)
      .set(tokenSuperAdmin)
      .send(cuerpo(slug, correoNuevo("repe2")));

    expect(segundo.status).toBe(409);
    expect(segundo.body.detail).toBe("El slug ya está en uso.");
    expect(await prisma.user.count({ where: { email: correoNuevo("repe2") } })).toBe(0);
  });

  it.each([
    { etiqueta: "activo", activo: true },
    { etiqueta: "inactivo", activo: false },
  ])(
    "un slug que es dirección anterior de un negocio $etiqueta: 409 sin crear negocio ni dueño (NEG-004, NEG-028)",
    async ({ etiqueta, activo }) => {
      const propietario = await prisma.negocio.create({
        data: { nombre: `Dueño del alias ${etiqueta}`, slug: slugNuevo(`prop-${etiqueta}`), activo },
        select: { id: true },
      });
      idsNegocios.push(propietario.id);
      const alias = slugNuevo(`alias-${etiqueta}`);
      await prisma.direccionAnteriorNegocio.create({ data: { negocioId: propietario.id, slug: alias } });
      const email = correoNuevo(`alias-${etiqueta}`);

      const respuesta = await request(app).post(RUTA).set(tokenSuperAdmin).send(cuerpo(alias, email));

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe("El slug ya está en uso.");
      expect(await prisma.negocio.count({ where: { slug: alias } })).toBe(0);
      expect(await prisma.user.count({ where: { email } })).toBe(0);
    },
  );

  it("un slug libre sigue dando 201 con direcciones anteriores de otros negocios en la base", async () => {
    const slug = slugNuevo("libre");

    const respuesta = await request(app)
      .post(RUTA)
      .set(tokenSuperAdmin)
      .send(cuerpo(slug, correoNuevo("libre")));

    expect(respuesta.status).toBe(201);
    expect(respuesta.body.negocio.slug).toBe(slug);
  });

  it("email en uso: 409 y no deja un negocio huérfano", async () => {
    const email = correoNuevo("mail");
    const primero = await request(app)
      .post(RUTA)
      .set(tokenSuperAdmin)
      .send(cuerpo(slugNuevo("mail1"), email));
    expect(primero.status).toBe(201);

    const segundo = await request(app)
      .post(RUTA)
      .set(tokenSuperAdmin)
      .send(cuerpo(slugNuevo("mail2"), email));

    expect(segundo.status).toBe(409);
    expect(segundo.body.detail).toBe("El correo electrónico ya se encuentra en uso");
    expect(await prisma.negocio.count({ where: { slug: slugNuevo("mail2") } })).toBe(0);
  });

  it("dos altas simultáneas con el mismo slug: una 201 y la otra 409, un solo negocio", async () => {
    const slug = slugNuevo("carrera");

    const [a, b] = await Promise.all([
      request(app).post(RUTA).set(tokenSuperAdmin).send(cuerpo(slug, correoNuevo("carrera1"))),
      request(app).post(RUTA).set(tokenSuperAdmin).send(cuerpo(slug, correoNuevo("carrera2"))),
    ]);

    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect(await prisma.negocio.count({ where: { slug } })).toBe(1);
  });

  it("DUENO y JUGADOR reciben 403 y no crean nada", async () => {
    const slug = slugNuevo("rol");

    const dueno = await request(app).post(RUTA).set(tokenDueno).send(cuerpo(slug, correoNuevo("rol1")));
    const jugador = await request(app)
      .post(RUTA)
      .set(tokenJugador)
      .send(cuerpo(slug, correoNuevo("rol2")));

    expect(dueno.status).toBe(403);
    expect(jugador.status).toBe(403);
    expect(await prisma.negocio.count({ where: { slug } })).toBe(0);
  });

  it("sin token responde 401", async () => {
    const respuesta = await request(app)
      .post(RUTA)
      .send(cuerpo(slugNuevo("sintoken"), correoNuevo("sintoken")));

    expect(respuesta.status).toBe(401);
  });

  it("la base rechaza un segundo dueño para el mismo negocio", async () => {
    const alta = await request(app)
      .post(RUTA)
      .set(tokenSuperAdmin)
      .send(cuerpo(slugNuevo("dos"), correoNuevo("dos1")));
    expect(alta.status).toBe(201);

    await expect(
      prisma.user.create({
        data: {
          email: correoNuevo("dos2"),
          passwordHash: "hash",
          firstName: "Otro",
          lastName: "Dueño",
          role: "DUENO",
          negocioId: alta.body.negocio.id as string,
        },
      }),
    ).rejects.toThrow();
  });
});
