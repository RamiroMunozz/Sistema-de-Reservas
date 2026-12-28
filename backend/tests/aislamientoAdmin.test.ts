import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import { horaDelNegocio } from "../src/core/tiempo/horaNegocio.js";
import * as pertenencia from "../src/modules/negocios/pertenencia.js";
import {
  borrarNegocioDePrueba,
  crearDuenoDePrueba,
  crearNegocioDePrueba,
  fijarPoliticaDeCobro,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Aislamiento entre negocios en la administración (NEG-010, ADM-001 a ADM-009, ADM-015, ADM-019,
// CAN-009 a CAN-011). El dueño A opera con ids de B: la respuesta es la misma que para un id
// inexistente y el recurso de B no cambia. Solo corre contra la base descartable.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";

const FECHA_RESERVA = "2032-05-10";

// Las lecturas de pertenencia son las reales; solo la carrera simulada las da por superadas una vez.
vi.mock("../src/modules/negocios/pertenencia.js", async (importarOriginal) => {
  const original = await importarOriginal<typeof pertenencia>();
  return {
    ...original,
    buscarCanchaPropia: vi.fn(original.buscarCanchaPropia),
    buscarComplejoPropio: vi.fn(original.buscarComplejoPropio),
  };
});

interface DatosCancha {
  complexId: string;
  name: string;
  isActive?: boolean;
}

// `instance` repite la ruta pedida, que cambia con el id; el resto de la respuesta debe ser idéntico.
const sinInstancia = (cuerpo: Record<string, unknown>): Record<string, unknown> => {
  const { instance: _instancia, ...resto } = cuerpo;
  return resto;
};

describe.skipIf(!URL_BASE_DE_PRUEBA)("Aislamiento de la administración entre negocios", () => {
  let negocioA: NegocioDePrueba;
  let negocioB: NegocioDePrueba;
  let idComplejoA: string;
  let idComplejoA2: string;
  let idComplejoB: string;
  let idCanchaA: string;
  let idCanchaAInactiva: string;
  let idCanchaB: string;
  let idReservaA: string;
  let idReservaB: string;
  let tokenDuenoA: { Authorization: string };
  let tokenDuenoB: { Authorization: string };
  let tokenJugador: { Authorization: string };
  const idsUsuarios: string[] = [];

  const crearCancha = async ({ complexId, name, isActive = true }: DatosCancha): Promise<string> => {
    const cancha = await prisma.court.create({
      data: {
        complexId,
        name,
        sport: "pádel",
        surface: "CEMENTO",
        pricePerSlot: 1000,
        isActive,
      },
    });
    return cancha.id;
  };

  // Reserva de un jugador sin negocio (cuenta global), el 2032-05-10, en la cancha y el negocio dados.
  const crearReserva = async (courtId: string, negocioId: string, precio: number): Promise<string> => {
    const jugador = await prisma.user.create({
      data: {
        email: `${randomUUID()}@prueba.test`,
        passwordHash: "hash",
        firstName: "Jugador",
        lastName: "Prueba",
        role: "JUGADOR",
      },
    });
    idsUsuarios.push(jugador.id);
    const reserva = await prisma.booking.create({
      data: {
        userId: jugador.id,
        courtId,
        negocioId,
        startTime: new Date(`${FECHA_RESERVA}T10:00:00.000Z`),
        endTime: new Date(`${FECHA_RESERVA}T11:00:00.000Z`),
        totalPrice: precio,
        status: "CONFIRMED",
      },
    });
    return reserva.id;
  };

  const conToken = (idDueno: string, negocioId: string) => ({
    Authorization: `Bearer ${firmarToken(
      SECRETO_DE_PRUEBA,
      payloadDePrueba("DUENO", idDueno, negocioId),
    )}`,
  });

  beforeAll(async () => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);

    negocioA = await crearNegocioDePrueba();
    negocioB = await crearNegocioDePrueba();

    idComplejoA = (
      await prisma.complex.create({
        data: { name: "Complejo A1", address: "Calle A", negocioId: negocioA.id, depositPercent: 40 },
      })
    ).id;
    idComplejoA2 = (
      await prisma.complex.create({
        data: { name: "Complejo A2", address: "Calle A2", negocioId: negocioA.id },
      })
    ).id;
    idComplejoB = (
      await prisma.complex.create({
        data: { name: "Complejo B", address: "Calle B", negocioId: negocioB.id, depositPercent: 55 },
      })
    ).id;

    idCanchaA = await crearCancha({ complexId: idComplejoA, name: "Cancha A activa" });
    idCanchaAInactiva = await crearCancha({
      complexId: idComplejoA,
      name: "Cancha A inactiva",
      isActive: false,
    });
    idCanchaB = await crearCancha({ complexId: idComplejoB, name: "Cancha B" });

    idReservaA = await crearReserva(idCanchaA, negocioA.id, 1000);
    idReservaB = await crearReserva(idCanchaB, negocioB.id, 2500);

    tokenDuenoA = conToken(await crearDuenoDePrueba(negocioA.id), negocioA.id);
    tokenDuenoB = conToken(await crearDuenoDePrueba(negocioB.id), negocioB.id);
    tokenJugador = {
      Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payloadDePrueba("JUGADOR", randomUUID()))}`,
    };
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    if (idsUsuarios.length > 0) {
      await prisma.booking.deleteMany({ where: { userId: { in: idsUsuarios } } });
      await prisma.user.deleteMany({ where: { id: { in: idsUsuarios } } });
    }
    if (negocioA) await borrarNegocioDePrueba(negocioA.id);
    if (negocioB) await borrarNegocioDePrueba(negocioB.id);
  });

  describe("createCourt (CAN-009)", () => {
    const cuerpoDe = (complexId: string) => ({
      complexId,
      name: "Cancha nueva",
      sport: "pádel",
      surface: "CEMENTO",
      pricePerSlot: 1500,
    });

    it("con un complexId de B responde igual que con uno inexistente y no crea nada", async () => {
      const ajeno = await request(app)
        .post("/api/v1/admin/courts")
        .set(tokenDuenoA)
        .send(cuerpoDe(idComplejoB));
      const inexistente = await request(app)
        .post("/api/v1/admin/courts")
        .set(tokenDuenoA)
        .send(cuerpoDe(randomUUID()));

      expect(ajeno.status).toBe(404);
      expect(ajeno.status).toBe(inexistente.status);
      expect(sinInstancia(ajeno.body)).toEqual(sinInstancia(inexistente.body));
      expect(await prisma.court.count({ where: { name: "Cancha nueva" } })).toBe(0);
    });

    it("con un complejo propio crea la cancha", async () => {
      const respuesta = await request(app)
        .post("/api/v1/admin/courts")
        .set(tokenDuenoA)
        .send(cuerpoDe(idComplejoA2));

      expect(respuesta.status).toBe(201);
      expect(respuesta.body.complexId).toBe(idComplejoA2);
    });
  });

  describe("updateCourt (CAN-010)", () => {
    it("sobre una cancha de B responde igual que sobre una inexistente y no la modifica", async () => {
      const ajena = await request(app)
        .patch(`/api/v1/admin/courts/${idCanchaB}`)
        .set(tokenDuenoA)
        .send({ name: "Cancha robada" });
      const inexistente = await request(app)
        .patch(`/api/v1/admin/courts/${randomUUID()}`)
        .set(tokenDuenoA)
        .send({ name: "Cancha robada" });

      expect(ajena.status).toBe(404);
      expect(sinInstancia(ajena.body)).toEqual(sinInstancia(inexistente.body));
      const sinCambios = await prisma.court.findUniqueOrThrow({ where: { id: idCanchaB } });
      expect(sinCambios.name).toBe("Cancha B");
    });

    it("un complexId de B responde igual que uno inexistente (404 del complejo) y la cancha no cambia", async () => {
      const ajeno = await request(app)
        .patch(`/api/v1/admin/courts/${idCanchaA}`)
        .set(tokenDuenoA)
        .send({ name: "Cancha movida", complexId: idComplejoB });
      const inexistente = await request(app)
        .patch(`/api/v1/admin/courts/${idCanchaA}`)
        .set(tokenDuenoA)
        .send({ name: "Cancha movida", complexId: randomUUID() });

      expect(ajeno.status).toBe(404);
      expect(ajeno.body.detail).toBe("El complejo especificado no existe");
      expect(sinInstancia(ajeno.body)).toEqual(sinInstancia(inexistente.body));
      const cancha = await prisma.court.findUniqueOrThrow({ where: { id: idCanchaA } });
      expect(cancha.complexId).toBe(idComplejoA);
      expect(cancha.name).toBe("Cancha A activa");
    });

    it("un complexId de otro complejo propio mueve la cancha y sus reservas conservan el negocio", async () => {
      const respuesta = await request(app)
        .patch(`/api/v1/admin/courts/${idCanchaA}`)
        .set(tokenDuenoA)
        .send({ complexId: idComplejoA2 });

      try {
        expect(respuesta.status).toBe(200);
        const cancha = await prisma.court.findUniqueOrThrow({ where: { id: idCanchaA } });
        expect(cancha.complexId).toBe(idComplejoA2);
        const reserva = await prisma.booking.findUniqueOrThrow({ where: { id: idReservaA } });
        expect(reserva.negocioId).toBe(negocioA.id);
      } finally {
        await prisma.court.update({ where: { id: idCanchaA }, data: { complexId: idComplejoA } });
      }
    });

    it("cambiar precio, deporte y superficie y desactivar conserva las reservas (CAN-017)", async () => {
      const idCancha = await crearCancha({ complexId: idComplejoA2, name: "Cancha A con reserva" });
      const reserva = await prisma.booking.create({
        data: {
          courtId: idCancha,
          negocioId: negocioA.id,
          startTime: new Date(`${FECHA_RESERVA}T18:00:00.000Z`),
          endTime: new Date(`${FECHA_RESERVA}T19:00:00.000Z`),
          totalPrice: 25000,
          depositAmount: 7500,
          status: "CONFIRMED",
          guestFirstName: "Invitado",
          guestLastName: "Conservado",
          guestPhone: "5492604000333",
        },
      });
      try {
        const modificada = await request(app)
          .patch(`/api/v1/admin/courts/${idCancha}`)
          .set(tokenDuenoA)
          .send({ pricePerSlot: 30000, sport: "tenis", surface: "POLVO_LADRILLO" });
        const desactivada = await request(app)
          .patch(`/api/v1/admin/courts/${idCancha}`)
          .set(tokenDuenoA)
          .send({ isActive: false });

        expect(modificada.status).toBe(200);
        expect(desactivada.status).toBe(200);
        expect(desactivada.body).toMatchObject({
          pricePerSlot: "30000",
          sport: "tenis",
          surface: "POLVO_LADRILLO",
          isActive: false,
        });
        // La fila completa: estado, turno, total y seña quedan como estaban.
        expect(await prisma.booking.findUniqueOrThrow({ where: { id: reserva.id } })).toEqual(reserva);
      } finally {
        // Las pruebas de métricas y de listado de A cuentan sus reservas y canchas: no deben quedar.
        await prisma.booking.delete({ where: { id: reserva.id } });
        await prisma.court.delete({ where: { id: idCancha } });
      }
    });
  });

  describe("seña del complejo (ADM-015)", () => {
    const ruta = (id: string) => `/api/v1/admin/complexes/${id}/deposit-percent`;

    it("GET de un complejo de B responde igual que uno inexistente", async () => {
      const ajeno = await request(app).get(ruta(idComplejoB)).set(tokenDuenoA);
      const inexistente = await request(app).get(ruta(randomUUID())).set(tokenDuenoA);

      expect(ajeno.status).toBe(404);
      expect(sinInstancia(ajeno.body)).toEqual(sinInstancia(inexistente.body));
    });

    it("PATCH de un complejo de B responde 404 y no cambia la seña de B", async () => {
      const respuesta = await request(app)
        .patch(ruta(idComplejoB))
        .set(tokenDuenoA)
        .send({ depositPercent: 99 });

      expect(respuesta.status).toBe(404);
      const complejoB = await prisma.complex.findUniqueOrThrow({ where: { id: idComplejoB } });
      expect(complejoB.depositPercent).toBe(55);
    });

    it("GET y PATCH de un complejo propio funcionan", async () => {
      const lectura = await request(app).get(ruta(idComplejoA)).set(tokenDuenoA);
      expect(lectura.status).toBe(200);
      expect(lectura.body).toEqual({ id: idComplejoA, depositPercent: 40 });

      const escritura = await request(app)
        .patch(ruta(idComplejoA))
        .set(tokenDuenoA)
        .send({ depositPercent: 45 });
      expect(escritura.status).toBe(200);
      expect(escritura.body.depositPercent).toBe(45);
    });

    it("un porcentaje posterior no cambia la seña ya guardada de las reservas creadas (PAG-022)", async () => {
      const reserva = await prisma.booking.create({
        data: {
          courtId: idCanchaA,
          negocioId: negocioA.id,
          startTime: new Date(`${FECHA_RESERVA}T12:00:00.000Z`),
          endTime: new Date(`${FECHA_RESERVA}T13:00:00.000Z`),
          totalPrice: 1000,
          depositAmount: 400,
          status: "CONFIRMED",
          guestFirstName: "Invitado",
          guestLastName: "Seña",
          guestPhone: "5492604000222",
        },
      });
      try {
        const actual = await request(app).get(ruta(idComplejoA)).set(tokenDuenoA);
        const nuevo = actual.body.depositPercent === 70 ? 80 : 70;

        const escritura = await request(app)
          .patch(ruta(idComplejoA))
          .set(tokenDuenoA)
          .send({ depositPercent: nuevo });
        const lectura = await request(app).get(ruta(idComplejoA)).set(tokenDuenoA);

        expect(escritura.status).toBe(200);
        expect(lectura.body.depositPercent).toBe(nuevo);
        const sinCambios = await prisma.booking.findUniqueOrThrow({ where: { id: reserva.id } });
        expect(sinCambios.depositAmount?.toNumber()).toBe(400);
        expect(sinCambios.totalPrice.toNumber()).toBe(1000);
      } finally {
        // Las pruebas de métricas y de listado de A cuentan sus reservas: esta no debe quedar.
        await prisma.booking.delete({ where: { id: reserva.id } });
      }
    });
  });

  describe("política de cobro (ADM-023, NEG-024)", () => {
    const RUTA = "/api/v1/admin/politica-cobro";
    const politicaDe = async (id: string): Promise<string> =>
      (await prisma.negocio.findUniqueOrThrow({ where: { id } })).politicaCobro;

    // El resto de las pruebas de A y B cuenta con la política por defecto.
    afterEach(async () => {
      await fijarPoliticaDeCobro(negocioA.id, "SENA");
    });

    it("un negocio que nunca la cambió responde la seña", async () => {
      const respuesta = await request(app).get(RUTA).set(tokenDuenoA);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ politicaCobro: "SENA" });
    });

    it("el cambio de A no toca B aunque el cuerpo traiga un identificador de B", async () => {
      const respuesta = await request(app)
        .patch(RUTA)
        .set(tokenDuenoA)
        .send({ politicaCobro: "EN_EL_LUGAR", id: negocioB.id, negocioId: negocioB.id });
      const lecturaDeB = await request(app).get(RUTA).set(tokenDuenoB);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ politicaCobro: "EN_EL_LUGAR" });
      expect(await politicaDe(negocioA.id)).toBe("EN_EL_LUGAR");
      expect(await politicaDe(negocioB.id)).toBe("SENA");
      expect(lecturaDeB.body).toEqual({ politicaCobro: "SENA" });
    });

    it("acepta una política en línea sin conexión de Mercado Pago", async () => {
      expect(await prisma.conexionMercadoPago.count({ where: { negocioId: negocioA.id } })).toBe(0);

      const respuesta = await request(app)
        .patch(RUTA)
        .set(tokenDuenoA)
        .send({ politicaCobro: "TOTAL_ONLINE" });

      expect(respuesta.status).toBe(200);
      expect(await politicaDe(negocioA.id)).toBe("TOTAL_ONLINE");
    });
  });

  describe("escritura filtrada por negocio, aunque la lectura previa pase (NEG-010)", () => {
    it("PATCH de una cancha de B responde 404 y no la modifica", async () => {
      const canchaB = await prisma.court.findUniqueOrThrow({ where: { id: idCanchaB } });
      vi.mocked(pertenencia.buscarCanchaPropia).mockResolvedValueOnce(canchaB);

      const respuesta = await request(app)
        .patch(`/api/v1/admin/courts/${idCanchaB}`)
        .set(tokenDuenoA)
        .send({ name: "Cancha robada" });

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.detail).toBe("Cancha no encontrada");
      expect(await prisma.court.findUniqueOrThrow({ where: { id: idCanchaB } })).toEqual(canchaB);
    });

    it("PATCH de la seña de un complejo de B responde 404 y no la cambia", async () => {
      const complejoB = await prisma.complex.findUniqueOrThrow({ where: { id: idComplejoB } });
      vi.mocked(pertenencia.buscarComplejoPropio).mockResolvedValueOnce(complejoB);

      const respuesta = await request(app)
        .patch(`/api/v1/admin/complexes/${idComplejoB}/deposit-percent`)
        .set(tokenDuenoA)
        .send({ depositPercent: 99 });

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.detail).toBe("Complejo no encontrado");
      expect(await prisma.complex.findUniqueOrThrow({ where: { id: idComplejoB } })).toEqual(complejoB);
    });
  });

  describe("GET /admin/complexes (ADM-019)", () => {
    it("devuelve solo los complejos de A, con la seña y todas sus canchas por nombre (CAN-016)", async () => {
      const respuesta = await request(app).get("/api/v1/admin/complexes").set(tokenDuenoA);

      expect(respuesta.status).toBe(200);
      const complejos = respuesta.body as Array<{
        id: string;
        name: string;
        address: string;
        depositPercent: number;
        courts: Array<{ id: string; isActive: boolean; reservasFuturas: number }>;
      }>;
      expect(complejos.map((c) => c.id)).toEqual([idComplejoA, idComplejoA2]);
      expect(complejos[0]).toMatchObject({ name: "Complejo A1", address: "Calle A" });
      expect(complejos[0]?.depositPercent).toEqual(expect.any(Number));
      const canchasDelPrimero = complejos[0]?.courts ?? [];
      expect(canchasDelPrimero.map((c) => [c.id, c.isActive])).toEqual([
        [idCanchaA, true],
        [idCanchaAInactiva, false],
      ]);
      // La cancha activa es compartida: otras pruebas pueden sumarle reservas.
      expect(canchasDelPrimero[0]?.reservasFuturas).toBeGreaterThanOrEqual(1);
      expect(canchasDelPrimero[1]?.reservasFuturas).toBe(0);
      expect(JSON.stringify(respuesta.body)).not.toContain(idComplejoB);
      expect(JSON.stringify(respuesta.body)).not.toContain(idCanchaB);
    });

    it("un dueño de otro negocio no ve los complejos de A", async () => {
      const respuesta = await request(app)
        .get("/api/v1/admin/complexes")
        .set(tokenDuenoB);

      expect(respuesta.status).toBe(200);
      expect((respuesta.body as Array<{ id: string }>).map((c) => c.id)).toEqual([idComplejoB]);
    });

    it("un JUGADOR recibe 403", async () => {
      const respuesta = await request(app).get("/api/v1/admin/complexes").set(tokenJugador);

      expect(respuesta.status).toBe(403);
    });
  });

  describe("reservasFuturas de GET /admin/complexes (CAN-016)", () => {
    const MINUTO = 60_000;
    let idCancha: string;

    interface TurnoRelativo {
      // Inicio del turno, en minutos respecto del ahora del negocio.
      desde: number;
      status: "PENDING" | "CONFIRMED" | "COMPLETED" | "CANCELLED" | "EXPIRED";
      // Vencimiento, en minutos respecto del instante real.
      venceEn?: number;
    }

    const turnos: TurnoRelativo[] = [
      // Cuentan: 3.
      { desde: 120, status: "CONFIRMED" },
      { desde: 240, status: "PENDING" },
      { desde: 360, status: "PENDING", venceEn: 10 },
      // No cuentan: en curso, pasada, vencida sin barrer y estados fuera del filtro.
      { desde: -30, status: "CONFIRMED" },
      { desde: -300, status: "CONFIRMED" },
      { desde: 480, status: "PENDING", venceEn: -10 },
      { desde: 600, status: "COMPLETED" },
      { desde: 720, status: "CANCELLED" },
      { desde: 840, status: "EXPIRED" },
    ];

    beforeAll(async () => {
      idCancha = await crearCancha({ complexId: idComplejoA2, name: "Cancha A contador" });
      const ahora = new Date();
      const ahoraDelNegocio = horaDelNegocio(ahora).getTime();
      await prisma.booking.createMany({
        data: turnos.map(({ desde, status, venceEn }) => ({
          courtId: idCancha,
          negocioId: negocioA.id,
          startTime: new Date(ahoraDelNegocio + desde * MINUTO),
          endTime: new Date(ahoraDelNegocio + (desde + 60) * MINUTO),
          expiresAt: venceEn === undefined ? null : new Date(ahora.getTime() + venceEn * MINUTO),
          totalPrice: 1000,
          depositAmount: 300,
          status,
          guestFirstName: "Invitado",
          guestLastName: "Contador",
          guestPhone: "5492604000444",
        })),
      });
    });

    // Las pruebas de métricas y de listado de A cuentan sus reservas: no deben quedar.
    afterAll(async () => {
      await prisma.booking.deleteMany({ where: { courtId: idCancha } });
      await prisma.court.delete({ where: { id: idCancha } });
    });

    const contadorDe = async (token: { Authorization: string }, id: string) => {
      const respuesta = await request(app).get("/api/v1/admin/complexes").set(token);
      const complejos = respuesta.body as Array<{
        courts: Array<{ id: string; reservasFuturas: number }>;
      }>;
      return complejos.flatMap((c) => c.courts).find((c) => c.id === id)?.reservasFuturas;
    };

    it("cuenta solo las PENDING no vencidas y las CONFIRMED que aún no empezaron", async () => {
      expect(await contadorDe(tokenDuenoA, idCancha)).toBe(3);
    });

    it("la reserva futura de B cuenta para B y no para la cancha de A", async () => {
      expect(await contadorDe(tokenDuenoB, idCanchaB)).toBe(1);
      expect(await contadorDe(tokenDuenoA, idCancha)).toBe(3);
      expect(await contadorDe(tokenDuenoA, idCanchaB)).toBeUndefined();
    });
  });

  describe("métricas, listado y agenda (ADM-001 a ADM-008)", () => {
    const hoy = new Date();
    const desde = new Date(hoy.getTime() - 86_400_000).toISOString().slice(0, 10);
    const hasta = new Date(hoy.getTime() + 86_400_000).toISOString().slice(0, 10);

    it("las métricas de A no incluyen reservas ni recaudación de B", async () => {
      const respuesta = await request(app)
        .get("/api/v1/admin/metrics")
        .query({ startDate: desde, endDate: hasta })
        .set(tokenDuenoA);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.summary).toMatchObject({
        totalBookings: 1,
        confirmedCount: 1,
        totalRevenueARS: 1000,
      });
      const detalle = respuesta.body.details as Array<{ id: string }>;
      expect(detalle.map((d) => d.id)).toEqual([idReservaA]);
    });

    it("el listado completo de A no contiene reservas de B", async () => {
      const respuesta = await request(app).get("/api/v1/bookings/admin/all").set(tokenDuenoA);

      expect(respuesta.status).toBe(200);
      const ids = (respuesta.body as Array<{ id: string }>).map((r) => r.id);
      expect(ids).toEqual([idReservaA]);
    });

    it("la agenda diaria de A no contiene reservas de B", async () => {
      const respuesta = await request(app)
        .get("/api/v1/bookings/admin/daily")
        .query({ date: FECHA_RESERVA })
        .set(tokenDuenoA);

      expect(respuesta.status).toBe(200);
      const ids = (respuesta.body as Array<{ id: string }>).map((r) => r.id);
      expect(ids).toEqual([idReservaA]);
      expect(ids).not.toContain(idReservaB);
    });
  });
});
