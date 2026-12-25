import { randomInt, randomUUID } from "node:crypto";
import type { Prisma } from "@prisma/client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { conectarNegocioFalso } from "./ayudantes/conexionMercadoPagoFalsa.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Teléfono de las reservas cargadas por el personal (RES-049, D15), por HTTP y con datos reales en
// las siete operaciones que devuelven la vista de administrador. Solo corre contra la base
// descartable. Mercado Pago es el doble de las pruebas de reembolso: nada llama al servicio real.
const { obtenerPago, reembolsarPago } = vi.hoisted(() => ({
  obtenerPago: vi.fn(),
  reembolsarPago: vi.fn(),
}));

vi.mock("../src/core/integraciones/mercadoPago.js", async (importOriginal) => ({
  crearPreferencia: vi.fn(),
  verificarAplicacionConfigurada: vi.fn(),
  expirarPreferencia: vi.fn(),
  obtenerPago,
  reembolsarPago,
  estadoHttpDeMercadoPago: (
    await importOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()
  ).estadoHttpDeMercadoPago,
}));

vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import(
    "./ayudantes/conexionMercadoPagoFalsa.js"
  );
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});

const { default: app } = await import("../src/app.js");
const { prisma } = await import("../src/core/config/prisma.js");

const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA_RESERVAS = "/api/v1/bookings/admin";

// Fecha lejana: ningún caso depende de la hora en que corren las pruebas.
const DIA = "2033-04-04";
const INICIO = new Date(`${DIA}T10:00:00.000Z`);
const FIN = new Date(`${DIA}T11:00:00.000Z`);

const TELEFONO_INVITADO = "5491170000009";

// Un teléfono distinto por cuenta, para poder buscarlo en el cuerpo completo de la respuesta.
const TELEFONOS = {
  duenoDeA: "5491170000001",
  empleadoDeA: "5491170000002",
  empleadoDesactivadoDeA: "5491170000003",
  duenoDeB: "5491170000004",
  empleadoDeB: "5491170000005",
  jugador: "5491170000006",
  superAdmin: "5491170000007",
} as const;

type Cuenta = keyof typeof TELEFONOS;
type Titular = Cuenta | "invitado";
type QuienMira = "dueño" | "empleado";

const CUENTAS_DEL_PERSONAL_DE_A: Cuenta[] = ["duenoDeA", "empleadoDeA", "empleadoDesactivadoDeA"];

/** Lo que se ve del contacto en una reserva devuelta. */
interface Contacto {
  usuario: string | null;
  invitado: string | null;
}

const sinTelefono = (invitado: string | null = null): Contacto => ({ usuario: null, invitado });
const conTelefono = (cuenta: Cuenta): Contacto => ({ usuario: TELEFONOS[cuenta], invitado: null });

const CONTACTOS_ESPERADOS: Record<Titular, Contacto> = {
  duenoDeA: sinTelefono(),
  empleadoDeA: sinTelefono(),
  empleadoDesactivadoDeA: sinTelefono(),
  duenoDeB: conTelefono("duenoDeB"),
  empleadoDeB: conTelefono("empleadoDeB"),
  jugador: conTelefono("jugador"),
  superAdmin: conTelefono("superAdmin"),
  invitado: { usuario: null, invitado: TELEFONO_INVITADO },
};

interface ReservaDevuelta {
  id: string;
  user: ({ phone: string | null } & Record<string, unknown>) | null;
  guestPhone: string | null;
}

interface Operacion {
  nombre: string;
  miran: QuienMira[];
  preparacion?: { conCobro?: boolean; conPago?: boolean };
  pedir: (reserva: { id: string; idPago: string | null }, mira: QuienMira) => Promise<request.Response>;
}

describe.skipIf(!URL_BASE_DE_PRUEBA)("Teléfono de las cargas del personal (RES-049)", () => {
  let a: NegocioDePrueba;
  let b: NegocioDePrueba;
  let idComplejo: string;
  const ids = {} as Record<Cuenta, string>;

  const autorizacion = (mira: QuienMira) => {
    const [rol, id] =
      mira === "dueño"
        ? (["DUENO", ids.duenoDeA] as const)
        : (["EMPLEADO", ids.empleadoDeA] as const);
    return { Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba(rol, id, a.id))}` };
  };

  const crearCancha = async (): Promise<string> => {
    const cancha = await prisma.court.create({
      data: {
        complexId: idComplejo,
        name: `Cancha ${randomUUID().slice(0, 6)}`,
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      },
    });
    return cancha.id;
  };

  // Una cancha por reserva: todas comparten el turno sin solaparse.
  const crearReserva = async (
    titular: Titular,
    preparacion: Operacion["preparacion"] = {},
  ): Promise<{ id: string; idPago: string | null }> => {
    const reserva = await prisma.booking.create({
      data: {
        ...(titular === "invitado"
          ? { guestFirstName: "Ana", guestLastName: "Invitada", guestPhone: TELEFONO_INVITADO }
          : { userId: ids[titular] }),
        courtId: await crearCancha(),
        negocioId: a.id,
        startTime: INICIO,
        endTime: FIN,
        totalPrice: 1000,
        status: "CONFIRMED",
        politicaCobro: "EN_EL_LUGAR",
        ...(preparacion.conCobro
          ? { medioCobroLugar: "EFECTIVO" as const, cobradoEnLugarEn: new Date() }
          : {}),
        ...(preparacion.conPago
          ? {
              payments: {
                create: {
                  mpPaymentId: String(randomInt(1_000_000_000, 9_999_999_999)),
                  amount: 300,
                  isValid: false,
                  refundReason: "DUPLICATE_PAYMENT" as const,
                },
              },
            }
          : {}),
      },
      include: { payments: true },
    });
    return { id: reserva.id, idPago: reserva.payments[0]?.id ?? null };
  };

  const contactoDe = (reserva: ReservaDevuelta): Contacto => ({
    usuario: reserva.user?.phone ?? null,
    invitado: reserva.guestPhone,
  });

  const esperarSinTelefonosDelPersonal = (cuerpo: unknown) => {
    const texto = JSON.stringify(cuerpo);
    for (const cuenta of CUENTAS_DEL_PERSONAL_DE_A) {
      expect(texto).not.toContain(TELEFONOS[cuenta]);
    }
  };

  const esperarTitularSinDatosInternos = (reserva: ReservaDevuelta) => {
    if (!reserva.user) return;
    expect(Object.keys(reserva.user).sort()).toEqual(
      ["email", "firstName", "id", "lastName", "phone"],
    );
  };

  const listado = (ruta: string): Operacion["pedir"] =>
    async (_reserva, mira) => request(app).get(ruta).set(autorizacion(mira));

  const operaciones: Operacion[] = [
    {
      nombre: "el historial",
      miran: ["dueño", "empleado"],
      pedir: listado(`${RUTA_RESERVAS}/all?date=${DIA}`),
    },
    {
      nombre: "la agenda",
      miran: ["dueño", "empleado"],
      pedir: listado(`${RUTA_RESERVAS}/daily?date=${DIA}`),
    },
    {
      nombre: "el cambio de estado",
      miran: ["dueño", "empleado"],
      pedir: async ({ id }, mira) =>
        request(app)
          .patch(`${RUTA_RESERVAS}/${id}/status`)
          .set(autorizacion(mira))
          .send({ status: "COMPLETED" }),
    },
    {
      nombre: "el registro del cobro",
      miran: ["dueño", "empleado"],
      pedir: async ({ id }, mira) =>
        request(app)
          .put(`${RUTA_RESERVAS}/${id}/cobro`)
          .set(autorizacion(mira))
          .send({ medio: "EFECTIVO" }),
    },
    {
      nombre: "el borrado del cobro",
      miran: ["dueño", "empleado"],
      preparacion: { conCobro: true },
      pedir: async ({ id }, mira) =>
        request(app).delete(`${RUTA_RESERVAS}/${id}/cobro`).set(autorizacion(mira)),
    },
    {
      // El empleado lo hace con REEMBOLSAR (AUT-040).
      nombre: "el reembolso",
      miran: ["dueño", "empleado"],
      preparacion: { conPago: true },
      pedir: async ({ idPago }, mira) =>
        request(app).post(`/api/v1/payments/admin/payments/${idPago}/refund`).set(autorizacion(mira)),
    },
  ];

  const casos = operaciones.flatMap((operacion) =>
    operacion.miran.map((mira) => ({ ...operacion, mira })),
  );

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    obtenerPago.mockResolvedValue({ status: "approved" });
    reembolsarPago.mockResolvedValue({ id: 1 });
    a = await crearNegocioDePrueba("EN_EL_LUGAR");
    b = await crearNegocioDePrueba("EN_EL_LUGAR");
    conectarNegocioFalso(a.id);
    ({ id: idComplejo } = await prisma.complex.create({
      data: { name: "Complejo", address: "Calle 1", negocioId: a.id, depositPercent: 40 },
    }));

    const cuentas = {
      duenoDeA: { role: "DUENO", negocioId: a.id },
      // Con los accesos de las operaciones que se miran (AUT-042).
      empleadoDeA: {
        role: "EMPLEADO",
        negocioId: a.id,
        permisos: ["COBRAR", "BLOQUEAR_TURNOS", "VER_RESERVAS", "ADMINISTRAR_CANCHAS", "REEMBOLSAR"],
      },
      empleadoDesactivadoDeA: { role: "EMPLEADO", negocioId: a.id, activo: false },
      duenoDeB: { role: "DUENO", negocioId: b.id },
      empleadoDeB: { role: "EMPLEADO", negocioId: b.id },
      jugador: { role: "JUGADOR" },
      superAdmin: { role: "SUPER_ADMIN" },
    } satisfies Record<Cuenta, Omit<Prisma.UserUncheckedCreateInput, "email" | "passwordHash" | "firstName" | "lastName">>;
    for (const cuenta of Object.keys(cuentas) as Cuenta[]) {
      const usuario = await prisma.user.create({
        data: {
          email: `${randomUUID()}@prueba.test`,
          passwordHash: "hash",
          firstName: "Prueba",
          lastName: cuenta,
          phone: TELEFONOS[cuenta],
          ...cuentas[cuenta],
        },
      });
      ids[cuenta] = usuario.id;
    }
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    // Primero A: sus reservas apuntan a las cuentas de B.
    for (const negocio of [a, b]) {
      if (negocio) await borrarNegocioDePrueba(negocio.id);
    }
    const sueltas = [ids.jugador, ids.superAdmin].filter(Boolean);
    await prisma.user.deleteMany({ where: { id: { in: sueltas } } });
  });

  it.each(casos)(
    "$nombre visto por el $mira oculta solo el teléfono del personal del negocio",
    async ({ pedir, preparacion, mira }) => {
      const vistos: Partial<Record<Titular, Contacto>> = {};
      const reservas = new Map<Titular, { id: string; idPago: string | null }>();
      for (const titular of Object.keys(CONTACTOS_ESPERADOS) as Titular[]) {
        reservas.set(titular, await crearReserva(titular, preparacion));
      }

      for (const [titular, reserva] of reservas) {
        const respuesta = await pedir(reserva, mira);

        expect(respuesta.status).toBe(200);
        const devuelta = Array.isArray(respuesta.body)
          ? (respuesta.body as ReservaDevuelta[]).find((fila) => fila.id === reserva.id)
          : (respuesta.body as ReservaDevuelta);
        expect(devuelta?.id).toBe(reserva.id);
        if (!devuelta) continue;
        // Se oculta el teléfono, no a quien cargó el turno.
        expect(devuelta.user?.id).toBe(titular === "invitado" ? undefined : ids[titular]);
        vistos[titular] = contactoDe(devuelta);
        esperarTitularSinDatosInternos(devuelta);
        esperarSinTelefonosDelPersonal(respuesta.body);
      }

      expect(vistos).toEqual(CONTACTOS_ESPERADOS);
    },
  );

  // El alta manual no entra: una cuenta eliminada recibe 401 antes de poder cargar un turno. La forma
  // de esa respuesta se cubre en `respuestasListaBlanca.test.ts`.
  it.each(casos)(
    "$nombre visto por el $mira conserva el nombre de una cuenta eliminada, sin correo ni teléfono",
    async ({ pedir, preparacion, mira }) => {
      // Listados chicos: con las reservas de los casos anteriores la respuesta crece y en Windows,
      // contra el contenedor, a veces queda trabada hasta agotar el tiempo de la prueba.
      await prisma.bookingPayment.deleteMany({ where: { booking: { negocioId: a.id } } });
      await prisma.booking.deleteMany({ where: { negocioId: a.id } });
      const correoInterno = `eliminado-${randomUUID()}@cuenta.invalid`;
      const { id: idEliminado } = await prisma.user.create({
        data: {
          email: correoInterno,
          passwordHash: "!",
          firstName: "Nora",
          lastName: "Eliminada",
          role: "EMPLEADO",
          negocioId: a.id,
          activo: false,
          eliminadoEn: new Date(),
        },
      });
      const reserva = await crearReserva("jugador", preparacion);
      await prisma.booking.update({ where: { id: reserva.id }, data: { userId: idEliminado } });

      const respuesta = await pedir(reserva, mira);

      expect(respuesta.status).toBe(200);
      const devuelta = Array.isArray(respuesta.body)
        ? (respuesta.body as ReservaDevuelta[]).find((fila) => fila.id === reserva.id)
        : (respuesta.body as ReservaDevuelta);
      expect(devuelta?.user).toStrictEqual({
        id: idEliminado,
        firstName: "Nora",
        lastName: "Eliminada",
        email: null,
        phone: null,
      });
      const texto = JSON.stringify(respuesta.body);
      expect(texto).not.toContain("cuenta.invalid");
      expect(texto).not.toContain("eliminadoEn");
    },
  );

  it("la agenda informa el bloqueo de un empleado sin su teléfono (RES-013)", async () => {
    const bloqueo = await prisma.booking.create({
      data: {
        userId: ids.empleadoDeA,
        courtId: await crearCancha(),
        negocioId: a.id,
        startTime: INICIO,
        endTime: FIN,
        totalPrice: 0,
        status: "BLOCKED",
      },
    });

    const respuesta = await request(app)
      .get(`${RUTA_RESERVAS}/daily?date=${DIA}`)
      .set(autorizacion("dueño"));

    expect(respuesta.status).toBe(200);
    const devuelto = (respuesta.body as ReservaDevuelta[]).find((fila) => fila.id === bloqueo.id);
    expect(devuelto?.user).toMatchObject({ id: ids.empleadoDeA, phone: null });
    esperarSinTelefonosDelPersonal(respuesta.body);
  });

  it.each(["dueño", "empleado"] as const)(
    "el alta manual del %s responde sin su teléfono (RES-016)",
    async (mira) => {
      const respuesta = await request(app)
        .post(`${RUTA_RESERVAS}/create`)
        .set(autorizacion(mira))
        .send({
          courtId: await crearCancha(),
          startTime: INICIO.toISOString(),
          endTime: FIN.toISOString(),
        });

      expect(respuesta.status).toBe(201);
      const devuelta = respuesta.body as ReservaDevuelta;
      expect(devuelta.user?.id).toBe(mira === "dueño" ? ids.duenoDeA : ids.empleadoDeA);
      expect(contactoDe(devuelta)).toEqual(sinTelefono());
      esperarTitularSinDatosInternos(devuelta);
      esperarSinTelefonosDelPersonal(devuelta);
    },
  );
});
