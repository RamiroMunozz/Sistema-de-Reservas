import { randomUUID } from "node:crypto";
import type { PermisoEmpleado, Role } from "@prisma/client";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { PlataformaService } from "../src/modules/negocios/plataforma.service.js";
import { borrarNegocioDePrueba, crearNegocioDePrueba, firmarToken } from "./ayudantes/negociosDePrueba.js";

// Lista de negocios de la plataforma (NEG-042, NEG-008, NEG-010). Solo corre contra la base descartable,
// compartida con otras pruebas: las aserciones se limitan a los negocios propios.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/plataforma/negocios";
const HASH_DE_PRUEBA = "hash_que_no_debe_salir";
const TOKEN_CIFRADO = "token_que_no_debe_salir";

interface NegocioListado {
  id: string;
  nombre: string;
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("Lista de negocios de la plataforma (NEG-042)", () => {
  const sufijo = randomUUID().slice(0, 8);
  const idsNegocios: string[] = [];
  let tokenSuperAdmin: { Authorization: string };

  const crearNegocio = async (nombre: string, activo = true) => {
    const { id, slug } = await crearNegocioDePrueba();
    idsNegocios.push(id);
    const { createdAt } = await prisma.negocio.update({
      where: { id },
      data: { nombre: `${nombre} ${sufijo}`, activo },
      select: { createdAt: true },
    });
    return { id, slug, nombre: `${nombre} ${sufijo}`, createdAt };
  };

  const crearPersona = (
    negocioId: string,
    role: Role,
    datos: {
      firstName: string;
      phone?: string;
      activo?: boolean;
      eliminadoEn?: Date;
      permisos?: PermisoEmpleado[];
    },
  ) =>
    prisma.user.create({
      data: {
        email: `${datos.firstName.toLowerCase()}-${randomUUID()}@lista.test`,
        passwordHash: HASH_DE_PRUEBA,
        lastName: "Prueba",
        role,
        negocioId,
        ...datos,
      },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true },
    });

  const crearCanchas = async (negocioId: string, activas: readonly boolean[]) => {
    const { id: complexId } = await prisma.complex.create({
      data: { name: "Complejo", address: "Calle 1", negocioId },
    });
    for (const [indice, isActive] of activas.entries()) {
      await prisma.court.create({
        data: {
          complexId,
          name: `Cancha ${indice}`,
          sport: "pádel",
          surface: "CEMENTO",
          pricePerSlot: 1000,
          isActive,
        },
      });
    }
  };

  const crearConexion = (negocioId: string, estado: "CONECTADA" | "REVOCADA" | "DESCONECTADA") =>
    prisma.conexionMercadoPago.create({
      data: {
        negocioId,
        estado,
        mpUserId: "987654321987",
        conectadoEn: new Date(),
        ...(estado === "CONECTADA"
          ? { accessTokenCifrado: TOKEN_CIFRADO, refreshTokenCifrado: TOKEN_CIFRADO, venceEn: new Date() }
          : {}),
      },
    });

  const listar = async () => {
    const respuesta = await request(app).get(RUTA).set(tokenSuperAdmin);
    expect(respuesta.status).toBe(200);
    return respuesta.body as NegocioListado[];
  };

  const elegir = (lista: readonly NegocioListado[], id: string) => lista.find((negocio) => negocio.id === id);

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    tokenSuperAdmin = {
      Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, { userId: randomUUID(), role: "SUPER_ADMIN" })}`,
    };
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    for (const id of idsNegocios) {
      await borrarNegocioDePrueba(id);
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("devuelve cada negocio con sus datos, sin claves de más", async () => {
    const negocio = await crearNegocio("Completo");
    const dueno = await crearPersona(negocio.id, "DUENO", { firstName: "Dora", phone: "1155550000" });
    const empleado = await crearPersona(negocio.id, "EMPLEADO", {
      firstName: "Elena",
      phone: "1155550002",
      permisos: ["COBRAR"],
    });
    await crearPersona(negocio.id, "EMPLEADO", { firstName: "Inactivo", activo: false });
    await crearPersona(negocio.id, "EMPLEADO", { firstName: "Borrado", activo: false, eliminadoEn: new Date() });
    // Dos complejos: las canchas activas del negocio se suman.
    await crearCanchas(negocio.id, [true, false]);
    await crearCanchas(negocio.id, [true]);
    await crearConexion(negocio.id, "CONECTADA");

    const listado = elegir(await listar(), negocio.id);

    expect(listado).toStrictEqual({
      id: negocio.id,
      nombre: negocio.nombre,
      slug: negocio.slug,
      activo: true,
      createdAt: negocio.createdAt.toISOString(),
      dueno: {
        id: dueno.id,
        firstName: "Dora",
        lastName: "Prueba",
        email: dueno.email,
        phone: "1155550000",
      },
      canchasActivas: 2,
      mercadoPagoConectado: true,
      empleadosActivos: [{ id: empleado.id, firstName: "Elena", lastName: "Prueba", email: empleado.email }],
    });
    const texto = JSON.stringify(listado);
    for (const secreto of [HASH_DE_PRUEBA, TOKEN_CIFRADO, "987654321987"]) {
      expect(texto).not.toContain(secreto);
    }
  });

  it("incluye el suspendido sin dueño, canchas, empleados ni conexión", async () => {
    const negocio = await crearNegocio("Suspendido", false);

    expect(elegir(await listar(), negocio.id)).toStrictEqual({
      id: negocio.id,
      nombre: negocio.nombre,
      slug: negocio.slug,
      activo: false,
      createdAt: negocio.createdAt.toISOString(),
      dueno: null,
      canchasActivas: 0,
      mercadoPagoConectado: false,
      empleadosActivos: [],
    });
  });

  it("las cantidades y las personas de un negocio no incluyen las de otro (NEG-010)", async () => {
    const a = await crearNegocio("Aislado A");
    const b = await crearNegocio("Aislado B");
    const duenoB = await crearPersona(b.id, "DUENO", { firstName: "Beto" });
    const empleadoB = await crearPersona(b.id, "EMPLEADO", { firstName: "Bruno" });
    await crearCanchas(a.id, [true]);
    await crearCanchas(b.id, [true, true, true]);
    await crearConexion(b.id, "CONECTADA");

    const lista = await listar();

    expect(elegir(lista, a.id)).toMatchObject({
      dueno: null,
      canchasActivas: 1,
      mercadoPagoConectado: false,
      empleadosActivos: [],
    });
    expect(elegir(lista, b.id)).toMatchObject({
      dueno: { id: duenoB.id, phone: null },
      canchasActivas: 3,
      mercadoPagoConectado: true,
      empleadosActivos: [{ id: empleadoB.id }],
    });
  });

  it.each(["REVOCADA", "DESCONECTADA"] as const)("una conexión %s no cuenta como conectada", async (estado) => {
    const negocio = await crearNegocio(`Conexion ${estado}`);
    await crearConexion(negocio.id, estado);

    expect(elegir(await listar(), negocio.id)).toMatchObject({ mercadoPagoConectado: false });
  });

  it("ordena por nombre y, con el mismo nombre, por id", async () => {
    const ultimo = await crearNegocio("Orden C");
    const gemelos = [await crearNegocio("Orden B"), await crearNegocio("Orden B")];
    const primero = await crearNegocio("Orden A");
    const propios = [primero, ...gemelos, ultimo].map((negocio) => negocio.id);

    const orden = (await listar()).map((negocio) => negocio.id).filter((id) => propios.includes(id));

    expect(orden).toEqual([primero.id, ...gemelos.map((negocio) => negocio.id).sort(), ultimo.id]);
  });

  it("consulta las conexiones de todos los negocios en una sola lectura", async () => {
    await crearNegocio("Una consulta A");
    await crearNegocio("Una consulta B");
    const variasFilas = vi.spyOn(prisma.conexionMercadoPago, "findMany");
    const unaFila = vi.spyOn(prisma.conexionMercadoPago, "findUnique");

    await listar();

    expect(variasFilas).toHaveBeenCalledTimes(1);
    expect(unaFila).not.toHaveBeenCalled();
  });

  // La base es compartida y no se puede vaciar: se simula solo la lectura de negocios.
  it("sin negocios responde una lista vacía", async () => {
    const lectura = vi.spyOn(prisma.negocio, "findMany").mockResolvedValueOnce([]);

    expect(await listar()).toEqual([]);
    expect(lectura).toHaveBeenCalledTimes(1);
  });

  // Lo usan las operaciones de la plataforma para responder con el mismo armado (D10).
  it("obtener devuelve un negocio con el armado de la lista", async () => {
    const negocio = await crearNegocio("Uno solo");
    await crearCanchas(negocio.id, [true]);
    await crearConexion(negocio.id, "CONECTADA");

    const obtenido = await new PlataformaService().obtener(negocio.id);

    expect(obtenido).toStrictEqual(elegir(await listar(), negocio.id));
    expect(obtenido).toMatchObject({ id: negocio.id, canchasActivas: 1, mercadoPagoConectado: true });
  });

  it("obtener de un negocio inexistente responde 404 (NEG-008)", async () => {
    await expect(new PlataformaService().obtener(randomUUID())).rejects.toMatchObject({
      statusCode: 404,
      message: "Negocio no encontrado.",
    });
  });
});
