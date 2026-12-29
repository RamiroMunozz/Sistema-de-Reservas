import { randomUUID } from "node:crypto";
import type { BookingStatus, PermisoEmpleado, RefundReason, Role } from "@prisma/client";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { horaDelNegocio } from "../src/core/tiempo/horaNegocio.js";
import { filtroTurnoPorJugar } from "../src/modules/bookings/filtrosReserva.js";
import { PlataformaService } from "../src/modules/negocios/plataforma.service.js";
import { borrarNegocioDePrueba, crearNegocioDePrueba, firmarToken } from "./ayudantes/negociosDePrueba.js";

// Lista de negocios de la plataforma (NEG-042, NEG-008, NEG-010). Solo corre contra la base descartable,
// compartida con otras pruebas: las aserciones se limitan a los negocios propios.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/plataforma/negocios";
const HASH_DE_PRUEBA = "hash_que_no_debe_salir";
const TOKEN_CIFRADO = "token_que_no_debe_salir";
const INVITADO = {
  guestFirstName: "Invitado",
  guestLastName: "Secreto",
  guestPhone: "1166667777",
  guestEmail: "invitado.secreto@lista.test",
};
const IMPORTE_DEL_TURNO = 87654321;
const IMPORTE_DEL_PAGO = 43210987;
const HORA = 3_600_000;

interface NegocioListado {
  id: string;
  nombre: string;
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("Lista de negocios de la plataforma (NEG-042)", () => {
  const sufijo = randomUUID().slice(0, 8);
  const idsNegocios: string[] = [];
  const idsJugadores: string[] = [];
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
    const ids: string[] = [];
    const { id: complexId } = await prisma.complex.create({
      data: { name: "Complejo", address: "Calle 1", negocioId },
    });
    for (const [indice, isActive] of activas.entries()) {
      const { id } = await prisma.court.create({
        data: {
          complexId,
          name: `Cancha ${indice}`,
          sport: "pádel",
          surface: "CEMENTO",
          pricePerSlot: 1000,
          isActive,
        },
      });
      ids.push(id);
    }
    return ids;
  };

  // Turno de una hora en hora de reloj del negocio. Sin titular propio es de un invitado.
  const crearReserva = async (
    negocioId: string,
    courtId: string,
    datos: {
      endTime: Date;
      status?: BookingStatus;
      expiresAt?: Date;
      userId?: string;
    },
  ) => {
    const { endTime, userId, status = "CONFIRMED", expiresAt } = datos;
    const bloqueo = status === "BLOCKED";
    const { id } = await prisma.booking.create({
      data: {
        negocioId,
        courtId,
        startTime: new Date(endTime.getTime() - HORA),
        endTime,
        status,
        expiresAt,
        totalPrice: bloqueo ? 0 : IMPORTE_DEL_TURNO,
        ...(userId ? { userId } : INVITADO),
      },
      select: { id: true },
    });
    return id;
  };

  const crearPago = (bookingId: string, refundReason: RefundReason | null, refundedAt?: Date) =>
    prisma.bookingPayment.create({
      data: {
        bookingId,
        mpPaymentId: randomUUID().replaceAll("-", "").slice(0, 30),
        amount: IMPORTE_DEL_PAGO,
        isValid: refundReason === null || refundReason === "OWNER_DISCRETION",
        refundReason,
        refundedAt,
      },
      select: { mpPaymentId: true },
    });

  // Hora de reloj del negocio desplazada desde ahora.
  const enHoras = (horas: number) => new Date(horaDelNegocio(new Date()).getTime() + horas * HORA);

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
    // Después de los negocios: sus reservas ya no referencian a la cuenta.
    await prisma.user.deleteMany({ where: { id: { in: idsJugadores } } });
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
      proximasReservas: 0,
      mercadoPagoConectado: true,
      devoluciones: { obligatorias: 0, aCriterio: 0 },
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
      proximasReservas: 0,
      mercadoPagoConectado: false,
      devoluciones: { obligatorias: 0, aCriterio: 0 },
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

  it("cuenta como próximas reservas las confirmadas y las pendientes vigentes, incluido el turno en curso", async () => {
    const negocio = await crearNegocio("Por jugar");
    const [cancha] = await crearCanchas(negocio.id, [true]);
    await crearReserva(negocio.id, cancha, { endTime: enHoras(0.5) });
    await crearReserva(negocio.id, cancha, { endTime: enHoras(24) });
    await crearReserva(negocio.id, cancha, {
      endTime: enHoras(48),
      status: "PENDING",
      expiresAt: new Date(Date.now() + HORA),
    });

    expect(elegir(await listar(), negocio.id)).toMatchObject({ proximasReservas: 3 });
  });

  it("no cuenta bloqueos, canceladas, vencidas, jugadas ni turnos terminados", async () => {
    const negocio = await crearNegocio("Sin proximas");
    const [cancha] = await crearCanchas(negocio.id, [true]);
    const dueno = await crearPersona(negocio.id, "DUENO", { firstName: "Delia" });
    await crearReserva(negocio.id, cancha, { endTime: enHoras(24), status: "BLOCKED", userId: dueno.id });
    await crearReserva(negocio.id, cancha, { endTime: enHoras(48), status: "CANCELLED" });
    await crearReserva(negocio.id, cancha, { endTime: enHoras(72), status: "EXPIRED" });
    await crearReserva(negocio.id, cancha, { endTime: enHoras(96), status: "COMPLETED" });
    await crearReserva(negocio.id, cancha, { endTime: enHoras(-24) });
    await crearReserva(negocio.id, cancha, {
      endTime: enHoras(120),
      status: "PENDING",
      expiresAt: new Date(Date.now() - HORA),
    });

    expect(elegir(await listar(), negocio.id)).toMatchObject({ proximasReservas: 0 });
  });

  // Instante real fijo: en Buenos Aires son las 12:00. El fin del turno es hora de reloj del negocio
  // y el vencimiento es un instante real.
  const AHORA = new Date("2031-03-10T15:00:00.000Z");
  const reloj = (hora: string) => new Date(`2031-03-10T${hora}:00.000Z`);

  it.each([
    { caso: "termina justo ahora", endTime: reloj("12:00"), expiresAt: undefined, cuenta: 0 },
    { caso: "termina un minuto después", endTime: reloj("12:01"), expiresAt: undefined, cuenta: 1 },
    { caso: "pendiente sin vencimiento", endTime: reloj("18:00"), expiresAt: null, cuenta: 1 },
    { caso: "pendiente que vence después", endTime: reloj("18:00"), expiresAt: reloj("15:01"), cuenta: 1 },
    { caso: "pendiente que vence justo ahora", endTime: reloj("18:00"), expiresAt: AHORA, cuenta: 0 },
    { caso: "pendiente vencida hace dos horas", endTime: reloj("18:00"), expiresAt: reloj("13:00"), cuenta: 0 },
  ])("límite del turno por jugar: $caso", async ({ caso, endTime, expiresAt, cuenta }) => {
    const negocio = await crearNegocio(`Limite ${caso}`);
    const [cancha] = await crearCanchas(negocio.id, [true]);
    await crearReserva(negocio.id, cancha, {
      endTime,
      ...(expiresAt === undefined ? {} : { status: "PENDING", expiresAt: expiresAt ?? undefined }),
    });

    const contadas = await prisma.booking.count({
      where: { negocioId: negocio.id, ...filtroTurnoPorJugar(AHORA) },
    });

    expect(contadas).toBe(cuenta);
  });

  it("separa las devoluciones pendientes en obligatorias y a criterio, por pago", async () => {
    const negocio = await crearNegocio("Devoluciones");
    const [cancha] = await crearCanchas(negocio.id, [true]);
    const cancelada = await crearReserva(negocio.id, cancha, { endTime: enHoras(-48), status: "CANCELLED" });
    const jugada = await crearReserva(negocio.id, cancha, { endTime: enHoras(-24), status: "COMPLETED" });
    const sinDevolucion = await crearReserva(negocio.id, cancha, { endTime: enHoras(-72), status: "COMPLETED" });
    for (const motivo of ["AMOUNT_MISMATCH", "SLOT_TAKEN", "PAID_AFTER_CANCEL", "DUPLICATE_PAYMENT"] as const) {
      await crearPago(cancelada, motivo);
    }
    await crearPago(cancelada, "OWNER_DISCRETION");
    await crearPago(jugada, "OWNER_DISCRETION");
    // Ni las ya devueltas ni los pagos sin motivo de devolución están pendientes.
    await crearPago(cancelada, "SLOT_TAKEN", new Date());
    await crearPago(cancelada, "OWNER_DISCRETION", new Date());
    await crearPago(sinDevolucion, null);

    expect(elegir(await listar(), negocio.id)).toMatchObject({
      proximasReservas: 0,
      devoluciones: { obligatorias: 4, aCriterio: 2 },
    });
  });

  it("los turnos y las devoluciones de un negocio no incluyen los de otro (NEG-010)", async () => {
    const a = await crearNegocio("Conteos A");
    const b = await crearNegocio("Conteos B");
    const [canchaA] = await crearCanchas(a.id, [true]);
    const [canchaB] = await crearCanchas(b.id, [true]);
    const reservaA = await crearReserva(a.id, canchaA, { endTime: enHoras(24) });
    const reservaB = await crearReserva(b.id, canchaB, { endTime: enHoras(24) });
    await crearReserva(b.id, canchaB, { endTime: enHoras(48) });
    await crearPago(reservaA, "OWNER_DISCRETION");
    await crearPago(reservaB, "SLOT_TAKEN");
    await crearPago(reservaB, "DUPLICATE_PAYMENT");

    const lista = await listar();

    expect(elegir(lista, a.id)).toMatchObject({
      proximasReservas: 1,
      devoluciones: { obligatorias: 0, aCriterio: 1 },
    });
    expect(elegir(lista, b.id)).toMatchObject({
      proximasReservas: 2,
      devoluciones: { obligatorias: 2, aCriterio: 0 },
    });
  });

  it("no incluye datos de clientes, importes, pagos, tokens ni mpUserId", async () => {
    const negocio = await crearNegocio("Sin clientes");
    const [cancha] = await crearCanchas(negocio.id, [true]);
    const jugador = await prisma.user.create({
      data: {
        email: `jugador-secreto-${randomUUID()}@lista.test`,
        passwordHash: HASH_DE_PRUEBA,
        firstName: "Jugadora",
        lastName: "Reservada",
        phone: "1188889999",
        role: "JUGADOR",
      },
    });
    idsJugadores.push(jugador.id);
    const deInvitado = await crearReserva(negocio.id, cancha, { endTime: enHoras(24) });
    const deJugador = await crearReserva(negocio.id, cancha, { endTime: enHoras(48), userId: jugador.id });
    const pagos = [await crearPago(deInvitado, "SLOT_TAKEN"), await crearPago(deJugador, null)];
    await crearConexion(negocio.id, "CONECTADA");

    const texto = JSON.stringify(elegir(await listar(), negocio.id));

    expect(JSON.parse(texto)).toMatchObject({ proximasReservas: 2 });
    for (const dato of [
      ...Object.values(INVITADO),
      jugador.firstName,
      jugador.lastName,
      jugador.email,
      jugador.id,
      "1188889999",
      deInvitado,
      deJugador,
      ...pagos.map((pago) => pago.mpPaymentId),
      String(IMPORTE_DEL_TURNO),
      String(IMPORTE_DEL_PAGO),
      TOKEN_CIFRADO,
      "987654321987",
      HASH_DE_PRUEBA,
    ]) {
      expect(texto).not.toContain(dato);
    }
  });

  it("lee las devoluciones en una sola consulta, solo de los negocios que arma y sin importes", async () => {
    const negocio = await crearNegocio("Una devolucion");
    const lectura = vi.spyOn(prisma.bookingPayment, "findMany");

    await new PlataformaService().obtener(negocio.id);

    expect(lectura).toHaveBeenCalledTimes(1);
    expect(lectura).toHaveBeenCalledWith({
      where: { refundedAt: null, refundReason: { not: null }, booking: { negocioId: { in: [negocio.id] } } },
      select: { refundReason: true, booking: { select: { negocioId: true } } },
    });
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
