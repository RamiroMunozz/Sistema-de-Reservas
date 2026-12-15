import type { Prisma } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import {
  NotFoundError,
  UnprocessableEntityError,
} from "../../core/errors/AppError.js";
import { filtroOcupaTurno } from "../bookings/filtrosReserva.js";
import { GetCourtsQueryDTO } from "./court.dto.js";
import { turnosDelDia, type TurnoGenerado } from "./horarios.js";

// Lo único que el público ve de un complejo, en el listado y en el detalle (CAN-001, CAN-004).
const SELECCION_COMPLEJO_PUBLICO = {
  id: true,
  name: true,
  address: true,
  phone: true,
  depositPercent: true,
} satisfies Prisma.ComplexSelect;

export interface TurnoDisponible {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

/**
 * Marca cada turno como disponible u ocupado según los intervalos ocupados que recibe, sin conocer su
 * origen (reservas hoy; el N.º 15 suma aquí los bloqueos de la cancha).
 */
export const marcarDisponibilidad = (
  turnos: ReadonlyArray<TurnoGenerado>,
  ocupados: ReadonlyArray<{ startTime: Date; endTime: Date }>,
): TurnoDisponible[] =>
  turnos.map(({ inicio, fin }) => ({
    startTime: inicio.toISOString(),
    endTime: fin.toISOString(),
    isAvailable: !ocupados.some(
      (ocupado) =>
        inicio.getTime() < ocupado.endTime.getTime() && fin.getTime() > ocupado.startTime.getTime(),
    ),
  }));

export class CourtService {
  async getAllCourts(idNegocio: string, filters: GetCourtsQueryDTO) {
    const whereClause: Prisma.CourtWhereInput = {
      isActive: true,
      complex: { negocioId: idNegocio },
    };

    if (filters.sport) whereClause.sport = filters.sport;
    if (filters.surface) whereClause.surface = filters.surface;
    if (filters.isIndoor !== undefined) whereClause.isIndoor = filters.isIndoor;
    if (filters.complexId) whereClause.complexId = filters.complexId;
    if (filters.maxPrice) {
      whereClause.pricePerSlot = { lte: filters.maxPrice };
    }

    return prisma.court.findMany({
      where: whereClause,
      include: {
        complex: { select: SELECCION_COMPLEJO_PUBLICO },
      },
      orderBy: { pricePerSlot: "asc" },
    });
  }

  async getCourtById(idNegocio: string, id: string) {
    // Una cancha de otro negocio responde igual que una inexistente (NEG-009).
    const court = await prisma.court.findFirst({
      where: { id, complex: { negocioId: idNegocio } },
      include: {
        complex: { select: SELECCION_COMPLEJO_PUBLICO },
        schedules: {
          orderBy: { dayOfWeek: "asc" },
        },
      },
    });

    if (!court || !court.isActive) {
      throw new NotFoundError(
        "La cancha solicitada no existe o se encuentra inactiva",
      );
    }

    return court;
  }

  async getCourtAvailability(idNegocio: string, courtId: string, dateStr: string) {
    const targetDate = new Date(`${dateStr}T00:00:00.000Z`);
    if (isNaN(targetDate.getTime())) {
      throw new UnprocessableEntityError("Fecha inválida");
    }

    // 1. Obtener la cancha con todas sus filas de horario: hace falta la del día anterior (madrugada).
    const court = await prisma.court.findFirst({
      where: { id: courtId, complex: { negocioId: idNegocio } },
      include: {
        schedules: {
          select: { dayOfWeek: true, openTime: true, closeTime: true, slotDurationMinutes: true },
        },
      },
    });

    if (!court || !court.isActive) {
      throw new NotFoundError("Cancha no encontrada");
    }

    // 2. Reservas que ocupan turnos: las que empiezan dentro del día calendario.
    const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
    const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);

    const existingBookings = await prisma.booking.findMany({
      where: {
        courtId,
        ...filtroOcupaTurno(new Date()),
        startTime: { gte: startOfDay, lte: endOfDay },
      },
      select: {
        startTime: true,
        endTime: true,
      },
    });

    // 3. Turnos del día según el horario de la cancha (CAN-005, CAN-022).
    const slots = marcarDisponibilidad(turnosDelDia(court.schedules, dateStr), existingBookings);

    return {
      courtId: court.id,
      courtName: court.name,
      pricePerSlot: court.pricePerSlot,
      date: dateStr,
      slots,
    };
  }
}
