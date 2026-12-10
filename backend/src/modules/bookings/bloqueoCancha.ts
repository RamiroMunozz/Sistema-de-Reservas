import { BookingStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { leerEnteroPositivo } from "../../core/config/entorno.js";
import { prisma } from "../../core/config/prisma.js";
import { AppError } from "../../core/errors/AppError.js";
import { convertirReservaSolapada } from "../../core/errors/reservaSolapada.js";
import { filtroReservaFutura } from "./filtrosReserva.js";
import type { TipoDeTope } from "./politicaCobro.js";

const OPCIONES_DE_TRANSACCION = { maxWait: 5000, timeout: 10000 };
const TOPE_POR_DEFECTO = 2;

/**
 * Serializa las escrituras que ocupan turnos de una misma cancha.
 * Sin este bloqueo, los inserts simultáneos pueden caer en deadlock al validar
 * la restricción bookings_sin_solapamiento, que sigue siendo la garantía final.
 */
export const conBloqueoDeCancha = async <T>(
  idCancha: string,
  operacion: (transaccion: Prisma.TransactionClient) => Promise<T>,
): Promise<T> => {
  try {
    return await prisma.$transaction(async (transaccion) => {
      await transaccion.$executeRaw`SET LOCAL lock_timeout = '5s'`;
      await transaccion.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${idCancha}))`;
      return operacion(transaccion);
    }, OPCIONES_DE_TRANSACCION);
  } catch (error) {
    throw convertirReservaSolapada(error);
  }
};

export type Titular =
  | { tipo: "CUENTA"; idUsuario: string }
  | { tipo: "TELEFONO"; telefono: string };

const MENSAJES_DE_TOPE: Record<Titular["tipo"], Record<TipoDeTope, string>> = {
  TELEFONO: {
    PENDIENTES:
      "Este teléfono ya tiene reservas pendientes de pago. Completa el pago o espera a que venzan.",
    FUTURAS: "Este teléfono ya tiene el máximo de reservas futuras en este negocio.",
  },
  CUENTA: {
    PENDIENTES:
      "Ya tienes reservas pendientes de pago en este negocio. Completa el pago o espera a que venzan.",
    FUTURAS: "Ya tienes el máximo de reservas futuras en este negocio.",
  },
};

const leerTope = (tope: TipoDeTope): number =>
  tope === "PENDIENTES"
    ? leerEnteroPositivo("TOPE_PENDIENTES_POR_TELEFONO", TOPE_POR_DEFECTO)
    : leerEnteroPositivo("TOPE_FUTURAS_POR_TITULAR", TOPE_POR_DEFECTO);

/**
 * Serializa las reservas públicas de un mismo titular en un negocio y aplica su tope
 * (RES-031, RES-038 y RES-039): el mismo titular en otro negocio no comparte clave ni tope, y
 * la cuenta y el teléfono de invitado se cuentan por separado aunque el número coincida.
 * Debe llamarse dentro de conBloqueoDeCancha, después de liberarReservasVencidas: el orden fijo
 * (cancha y luego titular) evita deadlocks. El primer entero de la clave separa los espacios:
 * 2 para el teléfono y 4 para la cuenta (la 3 es de la conexión de Mercado Pago).
 * PENDIENTES cuenta las PENDING no vencidas; FUTURAS, las PENDING no vencidas o CONFIRMED que
 * todavía no empezaron (filtroReservaFutura), con cualquier política.
 * El instante del conteo se toma después de obtener la clave del titular: si la espera es larga,
 * una PENDING que vence mientras tanto ya no cuenta.
 */
export const bloquearTitular = async (
  transaccion: Prisma.TransactionClient,
  idNegocio: string,
  titular: Titular,
  tope: TipoDeTope,
): Promise<void> => {
  // Claves literales: cada espacio queda visible en el SQL.
  if (titular.tipo === "TELEFONO") {
    await transaccion.$executeRaw`SELECT pg_advisory_xact_lock(2, hashtext(${idNegocio} || ':' || ${titular.telefono}))`;
  } else {
    await transaccion.$executeRaw`SELECT pg_advisory_xact_lock(4, hashtext(${idNegocio} || ':' || ${titular.idUsuario}))`;
  }

  const ahora = new Date();
  const delTitular: Prisma.BookingWhereInput =
    titular.tipo === "TELEFONO"
      ? { negocioId: idNegocio, guestPhone: titular.telefono }
      : { negocioId: idNegocio, userId: titular.idUsuario };

  const reservas = await transaccion.booking.count({
    where:
      tope === "PENDIENTES"
        ? { ...delTitular, status: BookingStatus.PENDING, expiresAt: { gt: ahora } }
        : { ...delTitular, ...filtroReservaFutura(ahora) },
  });

  if (reservas >= leerTope(tope)) {
    throw new AppError(MENSAJES_DE_TOPE[titular.tipo][tope], 429);
  }
};
