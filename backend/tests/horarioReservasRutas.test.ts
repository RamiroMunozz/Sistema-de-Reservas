import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Turno dentro del horario de la cancha (RES-004, CAN-022) en las tres vías de creación (jugador,
// invitado y dueño), contra la base. Política EN_EL_LUGAR: no interviene Mercado Pago. Solo corre
// contra la base descartable.

// El límite por IP se lee al cargar la app: se sube para que no interfiera aquí.
vi.stubEnv("LIMITE_CREACION_PUBLICA_MAXIMO", "1000");
const { default: app } = await import("../src/app.js");

const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const MENSAJE = "El turno está fuera del horario de la cancha.";

// Semana del 2031-01-06 (lunes): cada vía usa una semana distinta para no chocar entre sí.
const FECHAS_BASE = { viernes: "2031-01-03", sabado: "2031-01-04", domingo: "2031-01-05", lunes: "2031-01-06" };
type Dia = keyof typeof FECHAS_BASE;

const sumarDias = (fecha: string, dias: number) => {
  const d = new Date(`${fecha}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

type Via = "jugador" | "invitado" | "dueno";
const SEMANA_DE: Record<Via, number> = { jugador: 0, invitado: 1, dueno: 2 };

interface Turno {
  dia: Dia;
  desde: string;
  hasta: string; // "24:00" es la medianoche del día siguiente
}

const instantes = (via: Via, { dia, desde, hasta }: Turno) => {
  const fecha = sumarDias(FECHAS_BASE[dia], SEMANA_DE[via] * 7);
  const finTermina24 = hasta === "24:00";
  const finFecha = finTermina24 ? sumarDias(fecha, 1) : fecha;
  const horaFin = finTermina24 ? "00:00" : hasta;
  return { startTime: `${fecha}T${desde}:00.000Z`, endTime: `${finFecha}T${horaFin}:00.000Z` };
};

const hora = (texto: string) => new Date(`1970-01-01T${texto}:00.000Z`);

describe.skipIf(!URL_BASE_DE_PRUEBA)("Turno dentro del horario de la cancha, por las tres vías (RES-004)", () => {
  let negocio: NegocioDePrueba;
  let otroNegocio: NegocioDePrueba;
  let idCanchaConHorario: string;
  let idCanchaSinFilas: string;
  let idCanchaAjena: string;
  let idDueno: string;
  const idsUsuarios: string[] = [];

  const crearCancha = async (idNegocio: string, nombre: string) => {
    const complejo = await prisma.complex.create({
      data: { name: `Complejo ${nombre}`, address: "Calle 1", negocioId: idNegocio, depositPercent: 30 },
    });
    const cancha = await prisma.court.create({
      data: {
        complexId: complejo.id,
        name: nombre,
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
      },
    });
    return cancha.id;
  };

  const crearUsuario = async (rol: "JUGADOR" | "DUENO", idNegocio: string | null) => {
    const usuario = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Prueba",
        lastName: "Horario",
        role: rol,
        negocioId: idNegocio,
      },
    });
    idsUsuarios.push(usuario.id);
    return usuario.id;
  };

  const reservar = async (via: Via, idCancha: string, turno: Turno) => {
    const fechas = instantes(via, turno);
    if (via === "invitado") {
      return request(app)
        .post(`/api/v1/negocios/${negocio.slug}/bookings`)
        .send({
          courtId: idCancha,
          ...fechas,
          guestFirstName: "Ana",
          guestLastName: "Pérez",
          // Un teléfono distinto por pedido: el tope por teléfono no interviene.
          guestPhone: `+54 9 11 ${Math.floor(1000 + Math.random() * 8999)}-${Math.floor(1000 + Math.random() * 8999)}`,
        });
    }
    if (via === "dueno") {
      const token = firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("DUENO", idDueno, negocio.id));
      return request(app)
        .post("/api/v1/bookings/admin/create")
        .set({ Authorization: `Bearer ${token}` })
        .send({ courtId: idCancha, ...fechas });
    }
    // Un jugador por pedido: el tope por cuenta no interviene.
    const idJugador = await crearUsuario("JUGADOR", null);
    const token = firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("JUGADOR", idJugador));
    return request(app)
      .post("/api/v1/bookings")
      .set({ Authorization: `Bearer ${token}` })
      .send({ courtId: idCancha, ...fechas });
  };

  const contarReservas = (idCancha: string) => prisma.booking.count({ where: { courtId: idCancha } });

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);

    negocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    otroNegocio = await crearNegocioDePrueba("EN_EL_LUGAR");
    idCanchaConHorario = await crearCancha(negocio.id, "Con horario");
    idCanchaSinFilas = await crearCancha(negocio.id, "Sin filas");
    idCanchaAjena = await crearCancha(otroNegocio.id, "Ajena");
    idDueno = await crearUsuario("DUENO", negocio.id);

    const filas = (idCancha: string) => [
      // Viernes 18:00 a 01:00 (madrugada del sábado), sábado 18:00 a 23:00, domingo cerrado (apertura igual al cierre), lunes 08:30 a 22:30 de a 90.
      { courtId: idCancha, dayOfWeek: 5, openTime: hora("18:00"), closeTime: hora("01:00"), slotDurationMinutes: 60 },
      { courtId: idCancha, dayOfWeek: 6, openTime: hora("18:00"), closeTime: hora("23:00"), slotDurationMinutes: 60 },
      { courtId: idCancha, dayOfWeek: 0, openTime: hora("00:00"), closeTime: hora("00:00"), slotDurationMinutes: 60 },
      { courtId: idCancha, dayOfWeek: 1, openTime: hora("08:30"), closeTime: hora("22:30"), slotDurationMinutes: 90 },
    ];
    await prisma.courtSchedule.createMany({ data: [...filas(idCanchaConHorario), ...filas(idCanchaAjena)] });
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (negocio) await borrarNegocioDePrueba(negocio.id);
    if (otroNegocio) {
      await prisma.courtSchedule.deleteMany({ where: { courtId: idCanchaAjena } });
      await borrarNegocioDePrueba(otroNegocio.id);
    }
    if (idsUsuarios.length > 0) {
      await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
    }
  });

  describe.each<Via>(["jugador", "invitado", "dueno"])("vía %s", (via) => {
    it.each<[string, Turno]>([
      ["día cerrado", { dia: "domingo", desde: "10:00", hasta: "11:00" }],
      ["inicio desalineado", { dia: "lunes", desde: "09:00", hasta: "10:30" }],
      ["otra duración", { dia: "viernes", desde: "18:00", hasta: "19:30" }],
      ["fin pasado el cierre", { dia: "lunes", desde: "22:00", hasta: "23:30" }],
      ["sábado de 01:00 a 02:00 (la madrugada ya cerró)", { dia: "sabado", desde: "01:00", hasta: "02:00" }],
      ["sábado de 05:00 a 06:00", { dia: "sabado", desde: "05:00", hasta: "06:00" }],
    ])("rechaza con 400 y no crea reserva: %s", async (_caso, turno) => {
      const antes = await contarReservas(idCanchaConHorario);

      const respuesta = await reservar(via, idCanchaConHorario, turno);

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe(MENSAJE);
      expect(await contarReservas(idCanchaConHorario)).toBe(antes);
    });

    it.each<[string, Turno]>([
      ["turno válido de 90 minutos del lunes", { dia: "lunes", desde: "10:00", hasta: "11:30" }],
      ["viernes de 18:00 a 19:00", { dia: "viernes", desde: "18:00", hasta: "19:00" }],
      ["madrugada del sábado de 00:00 a 01:00", { dia: "sabado", desde: "00:00", hasta: "01:00" }],
    ])("acepta con 201: %s", async (_caso, turno) => {
      const respuesta = await reservar(via, idCanchaConHorario, turno);

      expect(respuesta.status).toBe(201);
    });

    it("cancha sin filas: 18:00 a 19:00 da 201; 18:30 a 19:30 y 23:00 a 24:00 dan 400", async () => {
      const valido = await reservar(via, idCanchaSinFilas, { dia: "lunes", desde: "18:00", hasta: "19:00" });
      const desalineado = await reservar(via, idCanchaSinFilas, { dia: "lunes", desde: "18:30", hasta: "19:30" });
      const pasadoElCierre = await reservar(via, idCanchaSinFilas, { dia: "lunes", desde: "23:00", hasta: "24:00" });

      expect(valido.status).toBe(201);
      expect(desalineado.status).toBe(400);
      expect(desalineado.body.detail).toBe(MENSAJE);
      expect(pasadoElCierre.status).toBe(400);
      expect(pasadoElCierre.body.detail).toBe(MENSAJE);
    });
  });

  it.each<Via>(["invitado", "dueno"])(
    "vía %s: la cancha de otro negocio sigue con 'La cancha no existe.' sin revelar su horario",
    async (via) => {
      // Turno fuera del horario de la cancha ajena: el mensaje es el de la cancha inexistente.
      const respuesta = await reservar(via, idCanchaAjena, { dia: "domingo", desde: "10:00", hasta: "11:00" });

      expect(respuesta.status).toBe(400);
      expect(respuesta.body.detail).toBe("La cancha no existe.");
    },
  );
});
