import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { filtroOcupaTurno } from "../src/modules/bookings/filtrosReserva.js";

const { buscarCancha, buscarReservas } = vi.hoisted(() => ({
  buscarCancha: vi.fn(),
  buscarReservas: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    court: { findFirst: buscarCancha },
    booking: { findMany: buscarReservas },
  },
}));

const { CourtService, marcarDisponibilidad } = await import("../src/modules/courts/court.service.js");
const { BookingService } = await import("../src/modules/bookings/booking.service.js");

const AHORA = new Date("2031-03-10T12:00:00.000Z");
const ID_NEGOCIO = "5c0a1f0e-7d1b-4a3e-9b52-0c2f6a1d8e47";
const FECHA = "2031-03-12";
const ID_CANCHA = "11111111-1111-4111-8111-111111111111";

const canchaConHorario = {
  id: ID_CANCHA,
  name: "Cancha 1",
  isActive: true,
  pricePerSlot: 1000,
  schedules: [
    {
      dayOfWeek: 3, // 2031-03-12 es miércoles
      openTime: new Date("1970-01-01T10:00:00.000Z"),
      closeTime: new Date("1970-01-01T12:00:00.000Z"),
      slotDurationMinutes: 60,
    },
  ],
};

describe("Lectura de turnos ocupados con filtros compartidos (RES-007, RES-012, RES-013, CAN-006)", () => {
  beforeAll(() => {
    vi.useFakeTimers();
    vi.setSystemTime(AHORA);
  });

  afterAll(() => {
    vi.useRealTimers();
  });

  beforeEach(() => {
    buscarCancha.mockReset().mockResolvedValue(canchaConHorario);
    buscarReservas.mockReset().mockResolvedValue([]);
  });

  describe("disponibilidad de una cancha", () => {
    it("busca la cancha por id y por el negocio en el mismo where", async () => {
      await new CourtService().getCourtAvailability(ID_NEGOCIO, ID_CANCHA, FECHA);

      expect(buscarCancha.mock.calls[0]?.[0].where).toEqual({
        id: ID_CANCHA,
        complex: { negocioId: ID_NEGOCIO },
      });
    });

    it("consulta las reservas con filtroOcupaTurno, que ignora EXPIRED y las PENDING vencidas", async () => {
      await new CourtService().getCourtAvailability(ID_NEGOCIO, ID_CANCHA, FECHA);

      const donde = buscarReservas.mock.calls[0]?.[0].where;
      expect(donde).toMatchObject({ courtId: ID_CANCHA, ...filtroOcupaTurno(AHORA) });
      expect(donde.status).toEqual({ notIn: ["CANCELLED", "EXPIRED"] });
    });

    it("libera el turno cuando la base no devuelve la reserva vencida", async () => {
      const respuesta = await new CourtService().getCourtAvailability(ID_NEGOCIO, ID_CANCHA, FECHA);

      expect(respuesta.slots.every((turno) => turno.isAvailable)).toBe(true);
    });

    it("sigue marcando ocupado un turno con una reserva vigente", async () => {
      buscarReservas.mockResolvedValue([
        {
          startTime: new Date(`${FECHA}T10:00:00.000Z`),
          endTime: new Date(`${FECHA}T11:00:00.000Z`),
        },
      ]);

      const respuesta = await new CourtService().getCourtAvailability(ID_NEGOCIO, ID_CANCHA, FECHA);

      expect(respuesta.slots.map((turno) => turno.isAvailable)).toEqual([false, true]);
    });
  });

  describe("turnos generados desde el horario de la cancha (CAN-005, CAN-022)", () => {
    const VIERNES = "2031-01-03";
    const SABADO = "2031-01-04";
    const DOMINGO = "2031-01-05";

    const hora = (texto: string): Date => new Date(`1970-01-01T${texto}:00.000Z`);
    const filaDe = (dayOfWeek: number, apertura: string, cierre: string, duracion = 60) => ({
      dayOfWeek,
      openTime: hora(apertura),
      closeTime: hora(cierre),
      slotDurationMinutes: duracion,
    });
    const conFilas = (schedules: ReturnType<typeof filaDe>[]) =>
      buscarCancha.mockResolvedValue({ ...canchaConHorario, schedules });
    const turnos = async (fecha: string) =>
      (await new CourtService().getCourtAvailability(ID_NEGOCIO, ID_CANCHA, fecha)).slots;
    const rotulo = (turno: { startTime: string; endTime: string }) =>
      `${turno.startTime.slice(11, 16)}-${turno.endTime.slice(11, 16)}`;
    const horas = (desde: number, hasta: number): string[] =>
      Array.from({ length: hasta - desde }, (_, i) => {
        const h = (n: number) => String(n % 24).padStart(2, "0");
        return `${h(desde + i)}:00-${h(desde + i + 1)}:00`;
      });

    it("trae todas las filas de la cancha, sin filtrar por día de la semana", async () => {
      await turnos(FECHA);

      expect(buscarCancha.mock.calls[0]?.[0].include.schedules.where).toBeUndefined();
    });

    it("con la fila de 08:00 a 23:00 con 60 ofrece 15 turnos", async () => {
      conFilas([filaDe(3, "08:00", "23:00")]);

      expect((await turnos(FECHA)).map(rotulo)).toEqual(horas(8, 23));
    });

    it("sin fila (o sin ninguna) ofrece los mismos 15 turnos", async () => {
      conFilas([]);
      expect((await turnos(FECHA)).map(rotulo)).toEqual(horas(8, 23));

      conFilas([filaDe(1, "10:00", "12:00")]);
      expect((await turnos(FECHA)).map(rotulo)).toEqual(horas(8, 23));
    });

    it("08:30 a 22:30 con 90: 9 turnos, cada uno con su endTime real", async () => {
      conFilas([filaDe(3, "08:30", "22:30", 90)]);

      const respuesta = await turnos(FECHA);

      expect(respuesta).toHaveLength(9);
      expect(respuesta[0]).toEqual({
        startTime: `${FECHA}T08:30:00.000Z`,
        endTime: `${FECHA}T10:00:00.000Z`,
        isAvailable: true,
      });
      expect(respuesta[8]?.endTime).toBe(`${FECHA}T22:00:00.000Z`);
    });

    it("10:00 a 11:00 con 15: 4 turnos", async () => {
      conFilas([filaDe(3, "10:00", "11:00", 15)]);

      expect(await turnos(FECHA)).toHaveLength(4);
    });

    it("día cerrado: responde con slots vacío", async () => {
      conFilas([filaDe(3, "10:00", "10:00")]);

      const respuesta = await new CourtService().getCourtAvailability(ID_NEGOCIO, ID_CANCHA, FECHA);

      expect(respuesta.slots).toEqual([]);
      expect(respuesta.courtId).toBe(ID_CANCHA);
    });

    describe("cruce de la medianoche", () => {
      const filas = [filaDe(5, "18:00", "01:00"), filaDe(6, "18:00", "23:00")];

      it("el sábado empieza con 00:00 a 01:00, sigue 18:00 a 22:00 y no hay nada entre las 01:00 y las 18:00", async () => {
        conFilas(filas);

        expect((await turnos(SABADO)).map(rotulo)).toEqual(["00:00-01:00", ...horas(18, 23)]);
      });

      it("el viernes no ofrece el turno de 00:00 y su último turno termina a las 00:00 del sábado", async () => {
        conFilas(filas);

        const respuesta = await turnos(VIERNES);

        expect(respuesta.map(rotulo)).toEqual(horas(18, 24));
        expect(respuesta[5]?.endTime).toBe(`${SABADO}T00:00:00.000Z`);
      });

      it("cierre 00:00: el último turno es de 23:00 a 00:00 y el día siguiente no recibe madrugada", async () => {
        conFilas([filaDe(0, "08:00", "00:00"), filaDe(1, "10:00", "10:00")]);

        expect((await turnos(DOMINGO)).map(rotulo)).toEqual(horas(8, 24));
        expect(await turnos("2031-01-06")).toEqual([]);
      });

      it("20:00 a 01:00 con 90: el último turno es de 23:00 a 00:30 y no figura en el día siguiente", async () => {
        conFilas([filaDe(5, "20:00", "01:00", 90), filaDe(6, "10:00", "10:00")]);

        const respuesta = await turnos(VIERNES);

        expect(respuesta.map(rotulo)).toEqual(["20:00-21:30", "21:30-23:00", "23:00-00:30"]);
        expect(respuesta[2]?.endTime).toBe(`${SABADO}T00:30:00.000Z`);
        expect(await turnos(SABADO)).toEqual([]);
      });

      it("el turno de madrugada se marca ocupado solo por reservas que empiezan ese día", async () => {
        conFilas(filas);
        buscarReservas.mockResolvedValue([
          { startTime: new Date(`${SABADO}T00:00:00.000Z`), endTime: new Date(`${SABADO}T01:00:00.000Z`) },
        ]);

        const respuesta = await turnos(SABADO);

        expect(respuesta[0]).toMatchObject({ startTime: `${SABADO}T00:00:00.000Z`, isAvailable: false });
        expect(respuesta.slice(1).every((turno) => turno.isAvailable)).toBe(true);
        expect(buscarReservas.mock.calls[0]?.[0].where.startTime).toEqual({
          gte: new Date(`${SABADO}T00:00:00.000Z`),
          lte: new Date(`${SABADO}T23:59:59.999Z`),
        });
      });
    });

    describe("marcarDisponibilidad", () => {
      const turno = (desde: string, hasta: string) => ({
        inicio: new Date(`${FECHA}T${desde}:00.000Z`),
        fin: new Date(`${FECHA}T${hasta}:00.000Z`),
      });

      it("marca ocupado el turno que se solapa con un intervalo ocupado y deja libres los demás", () => {
        const resultado = marcarDisponibilidad(
          [turno("10:00", "11:00"), turno("11:00", "12:00")],
          [{ startTime: new Date(`${FECHA}T10:30:00.000Z`), endTime: new Date(`${FECHA}T11:00:00.000Z`) }],
        );

        expect(resultado).toEqual([
          { startTime: `${FECHA}T10:00:00.000Z`, endTime: `${FECHA}T11:00:00.000Z`, isAvailable: false },
          { startTime: `${FECHA}T11:00:00.000Z`, endTime: `${FECHA}T12:00:00.000Z`, isAvailable: true },
        ]);
      });
    });
  });

  describe("turnos ocupados y agenda del administrador", () => {
    it("getOccupiedSlots usa filtroOcupaTurno", async () => {
      await new BookingService().getOccupiedSlots(ID_CANCHA, FECHA, null);

      expect(buscarReservas.mock.calls[0]?.[0].where).toMatchObject({
        courtId: ID_CANCHA,
        ...filtroOcupaTurno(AHORA),
      });
    });

    it("getOccupiedSlots filtra por negocioId cuando recibe el negocio", async () => {
      await new BookingService().getOccupiedSlots(ID_CANCHA, FECHA, ID_NEGOCIO);

      expect(buscarReservas.mock.calls[0]?.[0].where).toMatchObject({
        courtId: ID_CANCHA,
        negocioId: ID_NEGOCIO,
      });
    });

    it("getOccupiedSlots no agrega negocioId cuando el negocio es null", async () => {
      await new BookingService().getOccupiedSlots(ID_CANCHA, FECHA, null);

      expect(buscarReservas.mock.calls[0]?.[0].where).not.toHaveProperty("negocioId");
    });

    it("la agenda del día no muestra como ocupadas las vencidas (usa filtroOcupaTurno)", async () => {
      await new BookingService().getDailyBookingsForAdmin(ID_NEGOCIO, FECHA);

      const donde = buscarReservas.mock.calls[0]?.[0].where;
      expect(donde).toMatchObject({ negocioId: ID_NEGOCIO, ...filtroOcupaTurno(AHORA) });
      expect(donde.startTime).toEqual({
        gte: new Date(`${FECHA}T00:00:00.000Z`),
        lte: new Date(`${FECHA}T23:59:59.999Z`),
      });
    });
  });
});
