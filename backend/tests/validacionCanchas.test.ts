import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import jwt from "jsonwebtoken";
import request from "supertest";
import {
  ID_NEGOCIO_DE_PRUEBA,
  type RolDePrueba,
  payloadDePrueba,
  buscarDuenoActivo,
} from "./ayudantes/tokens.js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const { buscarCancha, crearCancha, actualizarCancha, buscarComplejo } = vi.hoisted(() => ({
  buscarComplejo: vi.fn(),
  buscarCancha: vi.fn(),
  crearCancha: vi.fn(),
  actualizarCancha: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    complex: { findFirst: buscarComplejo },
    user: { findUnique: buscarDuenoActivo },
    negocio: {
      findFirst: async () => ({
        id: "5c0a1f0e-7d1b-4a3e-9b52-0c2f6a1d8e47",
        nombre: "Negocio principal",
        slug: "principal",
      }),
    },
    court: {
      findUnique: buscarCancha,
      findFirst: buscarCancha,
      create: crearCancha,
      update: actualizarCancha,
    },
  },
}));

const { default: app } = await import("../src/app.js");

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const ID_CANCHA = randomUUID();
const ID_INEXISTENTE = randomUUID();

const conToken = (rol: RolDePrueba) => ({
  Authorization: `Bearer ${jwt.sign(
    payloadDePrueba(rol, randomUUID()),
    SECRETO_DE_PRUEBA,
  )}`,
});

const canchaInactiva = {
  id: ID_CANCHA,
  name: "Cancha 1",
  isActive: false,
  isIndoor: true,
};

describe("Validación de canchas", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.stubEnv("FRONTEND_URL", "https://reservas.ejemplo.test");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    buscarCancha.mockReset();
    crearCancha.mockReset();
    actualizarCancha.mockReset();
    buscarComplejo.mockReset();
    buscarCancha.mockResolvedValue(undefined);
    crearCancha.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: ID_CANCHA,
      ...data,
    }));
    actualizarCancha.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        ...canchaInactiva,
        ...data,
      }),
    );
  });

  describe("CAN-015: validación del id de cancha", () => {
    it.each([
      { descripcion: "GET /negocios/:slug/courts/:id",
        metodo: "get",
        ruta: "/api/v1/negocios/principal/courts/abc", },
      {
        descripcion: "GET /negocios/:slug/courts/:id/availability",
        metodo: "get",
        ruta: "/api/v1/negocios/principal/courts/abc/availability?date=2026-12-01",
      },
      {
        descripcion: "PATCH /admin/courts/:id",
        metodo: "patch",
        ruta: "/api/v1/admin/courts/abc",
      },
    ] as const)(
      "responde 400 con el campo id y sin consultar la base en $descripcion",
      async ({ metodo, ruta }) => {
        const solicitud =
          metodo === "patch"
            ? request(app).patch(ruta).set(conToken("DUENO")).send({ name: "Cancha 1" })
            : request(app).get(ruta);

        const respuesta = await solicitud;

        expect(respuesta.status).toBe(400);
        expect(respuesta.body.errors).toContainEqual(
          expect.objectContaining({ field: "id" }),
        );
        expect(buscarCancha).not.toHaveBeenCalled();
        expect(actualizarCancha).not.toHaveBeenCalled();
      },
    );

    it("responde 403 (no 400) a un JUGADOR en PATCH con id mal formado", async () => {
      const respuesta = await request(app)
        .patch("/api/v1/admin/courts/abc")
        .set(conToken("JUGADOR"))
        .send({ name: "Cancha 1" });

      expect(respuesta.status).toBe(403);
    });

    it("responde 404 ante un UUID válido de una cancha inexistente", async () => {
      const respuesta = await request(app).get(`/api/v1/negocios/principal/courts/${ID_INEXISTENTE}`);

      expect(respuesta.status).toBe(404);
      expect(JSON.stringify(respuesta.body)).toContain(
        "La cancha solicitada no existe o se encuentra inactiva",
      );
    });

    it("responde 404 en la disponibilidad ante un UUID válido de una cancha inexistente", async () => {
      const respuesta = await request(app).get(
        `/api/v1/negocios/principal/courts/${ID_INEXISTENTE}/availability?date=2026-12-01`,
      );

      expect(respuesta.status).toBe(404);
      expect(JSON.stringify(respuesta.body)).toContain("Cancha no encontrada");
    });
  });

  describe("CAN-010: PATCH de cancha sin valores por defecto", () => {
    const modificar = (cuerpo: Record<string, unknown>) =>
      request(app)
        .patch(`/api/v1/admin/courts/${ID_CANCHA}`)
        .set(conToken("DUENO"))
        .send(cuerpo);

    beforeEach(() => {
      buscarCancha.mockResolvedValue(canchaInactiva);
    });

    it.each([
      { descripcion: "solo name", cuerpo: { name: "Cancha Central" } },
      { descripcion: "cuerpo vacío", cuerpo: {} },
      {
        descripcion: "isActive e isIndoor explícitos en true",
        cuerpo: { isActive: true, isIndoor: true },
      },
      { descripcion: "isIndoor explícito en false", cuerpo: { isIndoor: false } },
    ])(
      "envía a la base solo los campos recibidos ($descripcion)",
      async ({ cuerpo }) => {
        const respuesta = await modificar(cuerpo);

        expect(respuesta.status).toBe(200);
        expect(actualizarCancha).toHaveBeenCalledWith({
          where: { id: ID_CANCHA, complex: { negocioId: ID_NEGOCIO_DE_PRUEBA } },
          data: cuerpo,
        });
      },
    );

    it("desactiva una cancha activa y responde 200 con la cancha actualizada", async () => {
      buscarCancha.mockResolvedValue({ ...canchaInactiva, isActive: true });
      actualizarCancha.mockImplementation(
        async ({ data }: { data: Record<string, unknown> }) => ({
          ...canchaInactiva,
          isActive: true,
          ...data,
        }),
      );

      const respuesta = await modificar({ isActive: false });

      expect(respuesta.status).toBe(200);
      expect(actualizarCancha).toHaveBeenCalledWith({
        where: { id: ID_CANCHA, complex: { negocioId: ID_NEGOCIO_DE_PRUEBA } },
        data: { isActive: false },
      });
      expect(respuesta.body).toEqual(
        expect.objectContaining({
          id: ID_CANCHA,
          name: "Cancha 1",
          isActive: false,
          isIndoor: true,
        }),
      );
    });

    it("responde 400 con el campo pricePerSlot si el precio no es positivo", async () => {
      const respuesta = await modificar({ pricePerSlot: 0 });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toContainEqual(
        expect.objectContaining({ field: "pricePerSlot" }),
      );
    });

    it("busca la cancha por id y por el negocio del token", async () => {
      const respuesta = await modificar({ name: "Cancha Central" });

      expect(respuesta.status).toBe(200);
      expect(buscarCancha).toHaveBeenCalledWith({
        where: { id: ID_CANCHA, complex: { negocioId: ID_NEGOCIO_DE_PRUEBA } },
      });
    });

    it("con un complexId verifica que el complejo sea del negocio del token y lo envía", async () => {
      const idComplejo = randomUUID();
      buscarComplejo.mockResolvedValue({ id: idComplejo });

      const respuesta = await modificar({ complexId: idComplejo });

      expect(respuesta.status).toBe(200);
      expect(buscarComplejo).toHaveBeenCalledWith({
        where: { id: idComplejo, negocioId: ID_NEGOCIO_DE_PRUEBA },
      });
      expect(actualizarCancha).toHaveBeenCalledWith({
        where: { id: ID_CANCHA, complex: { negocioId: ID_NEGOCIO_DE_PRUEBA } },
        data: { complexId: idComplejo },
      });
    });

    it("con un complexId ajeno o inexistente responde 404 del complejo y no escribe", async () => {
      buscarComplejo.mockResolvedValue(null);

      const respuesta = await modificar({ complexId: randomUUID() });

      expect(respuesta.status).toBe(404);
      expect(JSON.stringify(respuesta.body)).toContain("El complejo especificado no existe");
      expect(actualizarCancha).not.toHaveBeenCalled();
    });

    it("responde 404 'Cancha no encontrada' ante un UUID inexistente", async () => {
      buscarCancha.mockResolvedValue(null);

      const respuesta = await request(app)
        .patch(`/api/v1/admin/courts/${ID_INEXISTENTE}`)
        .set(conToken("DUENO"))
        .send({ name: "Cancha Central" });

      expect(respuesta.status).toBe(404);
      expect(JSON.stringify(respuesta.body)).toContain("Cancha no encontrada");
    });

    const errorDePrisma = (codigo: string) =>
      new Prisma.PrismaClientKnownRequestError("error simulado", {
        code: codigo,
        clientVersion: "5",
      });

    it("responde 404 si la cancha deja de ser del negocio entre la lectura y la escritura (NEG-010)", async () => {
      // La fila ya no es del negocio: solo una escritura filtrada por negocio deja de encontrarla.
      actualizarCancha.mockImplementation(
        async ({ where }: { where: { complex?: { negocioId?: string } } }) => {
          if (where.complex?.negocioId === ID_NEGOCIO_DE_PRUEBA) throw errorDePrisma("P2025");
          return canchaInactiva;
        },
      );

      const respuesta = await modificar({ name: "Cancha Central" });

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.detail).toBe("Cancha no encontrada");
    });

    it("otro error de Prisma en la escritura sigue respondiendo 500", async () => {
      actualizarCancha.mockRejectedValue(errorDePrisma("P2003"));

      const respuesta = await modificar({ name: "Cancha Central" });

      expect(respuesta.status).toBe(500);
    });
  });

  describe("CAN-009 y CAN-010: deporte normalizado", () => {
    const idComplejo = randomUUID();

    const crear = (campos: Record<string, unknown>) =>
      request(app)
        .post("/api/v1/admin/courts")
        .set(conToken("DUENO"))
        .send({
          complexId: idComplejo,
          name: "Cancha 1",
          surface: "CEMENTO",
          pricePerSlot: 1500,
          ...campos,
        });

    const modificar = (campos: Record<string, unknown>) =>
      request(app)
        .patch(`/api/v1/admin/courts/${ID_CANCHA}`)
        .set(conToken("DUENO"))
        .send(campos);

    beforeEach(() => {
      buscarCancha.mockResolvedValue(canchaInactiva);
      buscarComplejo.mockResolvedValue({ id: idComplejo });
    });

    const VARIANTES = [
      { sport: "Futbol 8", guardado: "fútbol 8" },
      { sport: "FÚTBOL  8", guardado: "fútbol 8" },
      { sport: "futbol8", guardado: "fútbol 8" },
      { sport: "fútbol 8", guardado: "fútbol 8" },
      { sport: "FUTBOL_5", guardado: "fútbol 5" },
      { sport: "Hockey", guardado: "hockey" },
      { sport: "ab", guardado: "ab" },
      { sport: "a".repeat(40), guardado: "a".repeat(40) },
    ];

    const INVALIDOS: unknown[] = ["", "   ", "a", "11", "fútbol/8", "a".repeat(41), null, 5];

    const esperarRechazo = (respuesta: request.Response) => {
      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toEqual([expect.objectContaining({ field: "sport" })]);
      expect(crearCancha).not.toHaveBeenCalled();
      expect(actualizarCancha).not.toHaveBeenCalled();
    };

    it.each(VARIANTES)("el alta guarda '$sport' como '$guardado'", async ({ sport, guardado }) => {
      const respuesta = await crear({ sport });

      expect(respuesta.status).toBe(201);
      expect(respuesta.body.sport).toBe(guardado);
      expect(crearCancha).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ sport: guardado }) }),
      );
    });

    it.each(VARIANTES)(
      "la modificación guarda '$sport' como '$guardado'",
      async ({ sport, guardado }) => {
        const respuesta = await modificar({ sport });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body.sport).toBe(guardado);
        expect(actualizarCancha).toHaveBeenCalledWith(
          expect.objectContaining({ data: { sport: guardado } }),
        );
      },
    );

    it.each([undefined, ...INVALIDOS])("el alta rechaza el deporte %j sin escribir", async (sport) => {
      esperarRechazo(await crear({ sport }));
    });

    it.each(INVALIDOS)("la modificación rechaza el deporte %j sin escribir", async (sport) => {
      esperarRechazo(await modificar({ sport }));
    });

    it("la modificación con un deporte inválido tampoco cambia el nombre", async () => {
      esperarRechazo(await modificar({ name: "Otro nombre", sport: "11" }));
    });

    it("la modificación sin deporte no lo envía a la base", async () => {
      const respuesta = await modificar({ name: "Cancha Central" });

      expect(respuesta.status).toBe(200);
      expect(actualizarCancha).toHaveBeenCalledWith(
        expect.objectContaining({ data: { name: "Cancha Central" } }),
      );
    });
  });

  describe.each([
    { via: "alta (CAN-009)", esAlta: true, exito: 201 },
    { via: "modificación (CAN-010)", esAlta: false, exito: 200 },
  ])("límites de nombre y precio en la $via", ({ esAlta, exito }) => {
    const idComplejo = randomUUID();
    const cuerpoDeAlta = {
      complexId: idComplejo,
      name: "Cancha 1",
      sport: "pádel",
      surface: "CEMENTO",
      pricePerSlot: 1500,
    };

    // El alta necesita el cuerpo completo; la modificación, solo el campo bajo prueba.
    const enviar = (campos: Record<string, unknown>) =>
      esAlta
        ? request(app)
            .post("/api/v1/admin/courts")
            .set(conToken("DUENO"))
            .send({ ...cuerpoDeAlta, ...campos })
        : request(app)
            .patch(`/api/v1/admin/courts/${ID_CANCHA}`)
            .set(conToken("DUENO"))
            .send(campos);

    const escritura = () => (esAlta ? crearCancha : actualizarCancha);

    const esperarRechazo = async (campos: Record<string, unknown>, campo: string) => {
      const respuesta = await enviar(campos);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.errors).toContainEqual(expect.objectContaining({ field: campo }));
      expect(crearCancha).not.toHaveBeenCalled();
      expect(actualizarCancha).not.toHaveBeenCalled();
    };

    const esperarEscritura = async (
      campos: Record<string, unknown>,
      guardado: Record<string, unknown>,
    ) => {
      const respuesta = await enviar(campos);

      expect(respuesta.status).toBe(exito);
      expect(escritura()).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining(guardado) }),
      );
    };

    beforeEach(() => {
      buscarCancha.mockResolvedValue(canchaInactiva);
      buscarComplejo.mockResolvedValue({ id: idComplejo });
    });

    it.each([
      { descripcion: "101 caracteres", name: "a".repeat(101) },
      { descripcion: "solo espacios", name: "   " },
      { descripcion: "2 caracteres tras recortar", name: "  ab  " },
    ])("rechaza un nombre de $descripcion sin escribir", async ({ name }) => {
      await esperarRechazo({ name }, "name");
    });

    it.each([
      { descripcion: "100 caracteres", name: "a".repeat(100), guardado: "a".repeat(100) },
      { descripcion: "3 caracteres tras recortar", name: "  abc  ", guardado: "abc" },
      { descripcion: "espacios en los extremos", name: "  Cancha 1  ", guardado: "Cancha 1" },
      {
        descripcion: "100 caracteres tras recortar",
        name: `  ${"a".repeat(100)}  `,
        guardado: "a".repeat(100),
      },
    ])("acepta un nombre de $descripcion y lo guarda recortado", async ({ name, guardado }) => {
      await esperarEscritura({ name }, { name: guardado });
    });

    it.each([0.001, 0.99, 1.005, 10.001, 25000.555, 99999999.991, 100000000])(
      "rechaza el precio %s sin escribir",
      async (pricePerSlot) => {
        await esperarRechazo({ pricePerSlot }, "pricePerSlot");
      },
    );

    // 1.13 y 19.99 no son exactos en binario: no deben contarse como más de dos decimales.
    it.each([1, 1.13, 19.99, 25000.5, 99999999.99])(
      "acepta el precio %s sin alterar su valor",
      async (pricePerSlot) => {
        await esperarEscritura({ pricePerSlot }, { pricePerSlot });
      },
    );
  });
});
