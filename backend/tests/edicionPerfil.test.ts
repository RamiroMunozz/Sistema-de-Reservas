import { createHash, randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import type { JwtPayload } from "../src/core/config/security.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearDuenoDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Edición del perfil contra la base (AUT-033). Solo corre contra la base descartable: crea sus
// usuarios, su negocio y sus reservas, y los borra al terminar.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/perfil";
const RUTA_RESERVAS_DEL_DUENO = "/api/v1/bookings/admin/all";
const MS_POR_HORA = 60 * 60 * 1000;

interface ReservaDelDueno {
  id: string;
  user: { firstName: string; lastName: string; phone: string | null } | null;
  guestFirstName: string | null;
  guestLastName: string | null;
  guestPhone: string | null;
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("Edición del perfil en la base (AUT-033)", () => {
  const sufijo = randomUUID().slice(0, 8);
  let negocio: NegocioDePrueba;
  let cancha: string;

  const crearUsuario = (phone: string | null = "5491155551234") =>
    prisma.user.create({
      data: {
        email: `${randomUUID()}-${sufijo}@perfil.test`,
        passwordHash: "hash-de-prueba",
        firstName: "Ana",
        lastName: "Pérez",
        phone,
      },
    });

  const tokenDe = (payload: JwtPayload) => ({
    Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payload)}`,
  });

  const editar = (idUsuario: string, cuerpo: Record<string, unknown>) =>
    request(app)
      .patch(RUTA)
      .set(tokenDe(payloadDePrueba("JUGADOR", idUsuario)))
      .send(cuerpo);

  const guardado = (id: string) => prisma.user.findUniqueOrThrow({ where: { id } });

  const datosNuevos = { firstName: "Luisa", lastName: "Gómez", phone: "5491144443333" };

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    negocio = await crearNegocioDePrueba();
    const complejo = await prisma.complex.create({
      data: { name: "Complejo de prueba", address: "Calle 1", negocioId: negocio.id },
    });
    const creada = await prisma.court.create({
      data: {
        complexId: complejo.id,
        name: "Cancha de prueba",
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      },
    });
    cancha = creada.id;
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (negocio) await borrarNegocioDePrueba(negocio.id);
    await prisma.user.deleteMany({ where: { email: { endsWith: `-${sufijo}@perfil.test` } } });
  });

  it("guarda los datos normalizados y deja otra cuenta intacta", async () => {
    const [usuario, otro] = [await crearUsuario(), await crearUsuario()];

    const respuesta = await editar(usuario.id, {
      firstName: "  Luisa ",
      lastName: "Gómez",
      phone: "+54 9 11 4444-3333",
      id: otro.id,
      email: otro.email,
      role: "SUPER_ADMIN",
      negocioId: negocio.id,
      permisos: ["COBRAR"],
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body).toStrictEqual({
      id: usuario.id,
      email: usuario.email,
      ...datosNuevos,
      role: "JUGADOR",
      permisos: [],
    });
    expect(await guardado(usuario.id)).toMatchObject({
      ...datosNuevos,
      email: usuario.email,
      role: "JUGADOR",
      negocioId: null,
      passwordHash: usuario.passwordHash,
    });
    expect(await guardado(otro.id)).toStrictEqual(otro);
  });

  it("los accesos enviados por un empleado no tienen efecto y el perfil los muestra (AUT-042)", async () => {
    const creado = await crearUsuario();
    const empleado = await prisma.user.update({
      where: { id: creado.id },
      data: { role: "EMPLEADO", negocioId: negocio.id, permisos: ["COBRAR"] },
    });
    const token = tokenDe(payloadDePrueba("EMPLEADO", empleado.id, negocio.id));

    const edicion = await request(app)
      .patch(RUTA)
      .set(token)
      .send({ ...datosNuevos, permisos: ["COBRAR", "VER_RESERVAS", "REEMBOLSAR"] });
    const consulta = await request(app).get(RUTA).set(token);

    expect([edicion.status, consulta.status]).toEqual([200, 200]);
    expect(edicion.body.permisos).toStrictEqual(["COBRAR"]);
    expect(consulta.body.permisos).toStrictEqual(["COBRAR"]);
    expect((await guardado(empleado.id)).permisos).toStrictEqual(["COBRAR"]);
  });

  it("una cuenta ausente o inactiva responde 401 sin escribir", async () => {
    const creado = await crearUsuario();
    const inactivo = await prisma.user.update({
      where: { id: creado.id },
      data: { role: "EMPLEADO", negocioId: negocio.id, activo: false },
    });

    const ausente = await editar(randomUUID(), datosNuevos);
    const desactivado = await request(app)
      .patch(RUTA)
      .set(tokenDe(payloadDePrueba("EMPLEADO", inactivo.id, negocio.id)))
      .send(datosNuevos);

    expect([ausente.status, desactivado.status]).toEqual([401, 401]);
    expect(await guardado(inactivo.id)).toStrictEqual(inactivo);
  });

  it("una cuenta sin teléfono no guarda el nombre hasta enviar uno válido", async () => {
    const usuario = await crearUsuario(null);
    const { firstName, lastName } = datosNuevos;

    const sinTelefono = await editar(usuario.id, { firstName, lastName });
    expect(sinTelefono.status).toBe(400);
    expect(await guardado(usuario.id)).toStrictEqual(usuario);

    const conTelefono = await editar(usuario.id, datosNuevos);
    expect(conTelefono.status).toBe(200);
    expect(await guardado(usuario.id)).toMatchObject(datosNuevos);
  });

  it("un teléfono antiguo válido se guarda normalizado", async () => {
    const usuario = await crearUsuario("+5492604998877");

    const respuesta = await editar(usuario.id, {
      firstName: "Luisa",
      lastName: "Gómez",
      phone: "+5492604998877",
    });

    expect(respuesta.status).toBe(200);
    expect((await guardado(usuario.id)).phone).toBe("5492604998877");
  });

  it("un teléfono antiguo inválido se rechaza y no cambia nada", async () => {
    const usuario = await crearUsuario("s/n");

    const respuesta = await editar(usuario.id, {
      firstName: "Luisa",
      lastName: "Gómez",
      phone: "s/n",
    });

    expect(respuesta.status).toBe(400);
    expect(await guardado(usuario.id)).toStrictEqual(usuario);
  });

  it("no cierra sesiones ni cambia tokens", async () => {
    const usuario = await crearUsuario();
    await prisma.sesionUsuario.create({
      data: {
        usuarioId: usuario.id,
        venceEn: new Date(Date.now() + MS_POR_HORA),
        tokens: { create: { hashToken: createHash("sha256").update(randomUUID()).digest("hex") } },
      },
    });
    const sesiones = () =>
      prisma.sesionUsuario.findMany({
        where: { usuarioId: usuario.id },
        include: { tokens: true },
      });
    const antes = await sesiones();

    const respuesta = await editar(usuario.id, datosNuevos);

    expect(respuesta.status).toBe(200);
    expect(antes).toHaveLength(1);
    expect(await sesiones()).toStrictEqual(antes);
  });

  it("las reservas pasadas muestran los datos actuales y las de invitado no cambian", async () => {
    const jugador = await crearUsuario();
    const reservar = (hora: number, titular: Record<string, string>) =>
      prisma.booking.create({
        data: {
          ...titular,
          courtId: cancha,
          negocioId: negocio.id,
          startTime: new Date(Date.UTC(2020, 4, 4, hora)),
          endTime: new Date(Date.UTC(2020, 4, 4, hora + 1)),
          totalPrice: 1000,
          status: "COMPLETED",
          politicaCobro: "EN_EL_LUGAR",
        },
      });
    const conCuenta = await reservar(10, { userId: jugador.id });
    const invitado = {
      guestFirstName: "Ana",
      guestLastName: "Pérez",
      guestPhone: "5491155551234",
    };
    const deInvitado = await reservar(12, invitado);

    expect((await editar(jugador.id, datosNuevos)).status).toBe(200);
    const respuesta = await request(app)
      .get(RUTA_RESERVAS_DEL_DUENO)
      .set(tokenDe(payloadDePrueba("DUENO", await crearDuenoDePrueba(negocio.id), negocio.id)));

    expect(respuesta.status).toBe(200);
    const reservas = respuesta.body as ReservaDelDueno[];
    expect(reservas.find((reserva) => reserva.id === conCuenta.id)?.user).toMatchObject(datosNuevos);
    expect(reservas.find((reserva) => reserva.id === deInvitado.id)).toMatchObject({
      ...invitado,
      user: null,
    });
  });
});
