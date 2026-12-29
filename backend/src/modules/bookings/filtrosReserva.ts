import { BookingStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { horaDelNegocio } from "../../core/tiempo/horaNegocio.js";
import type { ListadoAdminDTO } from "./booking.dto.js";

// Una PENDING con vencimiento pasado todavía puede no haber sido barrida: las
// lecturas la tratan como vencida. El OR explícito evita que un expiresAt nulo
// (lógica de tres valores de SQL) excluya por error las PENDING sin vencimiento.
const noVencidaPendiente = (ahora: Date): Prisma.BookingWhereInput[] => [
  { status: { not: BookingStatus.PENDING } },
  { expiresAt: null },
  { expiresAt: { gt: ahora } },
];

/** Reservas que ocupan el turno: disponibilidad, agenda y verificación de turno libre. */
export const filtroOcupaTurno = (ahora: Date): Prisma.BookingWhereInput => ({
  status: { notIn: [BookingStatus.CANCELLED, BookingStatus.EXPIRED] },
  OR: noVencidaPendiente(ahora),
});

/** Reservas que cuentan en las métricas: excluye las vencidas, barridas o no. */
export const filtroNoVencida = (ahora: Date): Prisma.BookingWhereInput => ({
  status: { not: BookingStatus.EXPIRED },
  OR: noVencidaPendiente(ahora),
});

/**
 * Reservas de clientes: excluye los bloqueos de turnos (RES-045). Usa la clave `NOT` para componerse por
 * expansión con los otros filtros, que ya ocupan `status` y `OR`: un segundo `status` en el mismo objeto
 * pisaría al primero. Un `where` futuro con otro `NOT` lo pisaría a él; la prueba de consumidores lo detecta.
 */
export const filtroReservaReal = (): Prisma.BookingWhereInput => ({
  NOT: { status: BookingStatus.BLOCKED },
});

/**
 * Rango del listado del dueño sobre `startTime` (ADM-008). `startTime` es hora de reloj del negocio
 * con rótulo UTC: el día y el mes se arman en UTC directo, sin convertir zonas. Sin filtro no hay rango.
 */
export const rangoDelListado = (filtro: ListadoAdminDTO): Prisma.DateTimeFilter | undefined => {
  if (filtro.date) {
    return {
      gte: new Date(`${filtro.date}T00:00:00.000Z`),
      lte: new Date(`${filtro.date}T23:59:59.999Z`),
    };
  }
  if (filtro.month) {
    const [anio, mes] = filtro.month.split("-").map(Number);
    return {
      gte: new Date(Date.UTC(anio, mes - 1, 1)),
      // Con el mes de 1 a 12, `mes` es el índice del mes siguiente: diciembre pasa a enero.
      lt: new Date(Date.UTC(anio, mes, 1)),
    };
  }
  return undefined;
};

/**
 * Reservas futuras de una cancha: PENDING no vencida o CONFIRMED cuyo turno no
 * empezó. startTime es hora de reloj del negocio y expiresAt un instante real.
 */
export const filtroReservaFutura = (ahora: Date): Prisma.BookingWhereInput => ({
  status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
  startTime: { gt: horaDelNegocio(ahora) },
  OR: noVencidaPendiente(ahora),
});

/**
 * Turnos por jugar (NEG-042): PENDING no vencida o CONFIRMED cuyo turno todavía no terminó, incluido el
 * que está en curso. endTime es hora de reloj del negocio y expiresAt un instante real.
 */
export const filtroTurnoPorJugar = (ahora: Date): Prisma.BookingWhereInput => ({
  status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
  endTime: { gt: horaDelNegocio(ahora) },
  OR: noVencidaPendiente(ahora),
});
