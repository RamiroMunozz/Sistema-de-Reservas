import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import type { Booking, BookingPayment, Court, Negocio, User } from "@prisma/client";

// Ayudante de las pruebas que simulan Prisma: arma una fila de reserva completa, con los campos
// privados y las relaciones que leen las vistas del jugador y del dueño. No termina en
// `.test.ts`, así que no es una prueba.

export type FilaDeReservaDePrueba = Booking & {
  court: Court;
  negocio: Pick<Negocio, "nombre" | "slug">;
  user: Pick<User, "id" | "firstName" | "lastName" | "email" | "phone"> | null;
  payments: BookingPayment[];
};

export const filaDeReservaDePrueba = (
  cambios: Partial<FilaDeReservaDePrueba> = {},
): FilaDeReservaDePrueba => {
  const courtId = cambios.courtId ?? randomUUID();
  const userId = cambios.userId === undefined ? randomUUID() : cambios.userId;
  const creada = new Date("2031-03-01T10:00:00.000Z");

  return {
    id: randomUUID(),
    userId,
    courtId,
    negocioId: randomUUID(),
    startTime: new Date("2031-03-10T18:00:00.000Z"),
    endTime: new Date("2031-03-10T19:00:00.000Z"),
    totalPrice: new Prisma.Decimal(25000),
    status: "CONFIRMED",
    paymentMethod: "CASH",
    guestFirstName: null,
    guestLastName: null,
    guestPhone: null,
    guestEmail: null,
    expiresAt: null,
    depositAmount: null,
    accessTokenHash: "b".repeat(64),
    mpPreferenceId: "preferencia-de-prueba",
    depositPaidAtCancel: false,
    politicaCobro: null,
    medioCobroLugar: null,
    cobradoEnLugarEn: null,
    nota: null,
    serieId: null,
    createdAt: creada,
    updatedAt: creada,
    court: {
      id: courtId,
      complexId: randomUUID(),
      name: "Cancha 1",
      sport: "fútbol 5",
      surface: "SINTETICO",
      pricePerSlot: new Prisma.Decimal(25000),
      isIndoor: false,
      isActive: true,
      createdAt: creada,
    },
    negocio: { nombre: "Negocio principal", slug: "principal" },
    user:
      userId === null
        ? null
        : {
            id: userId,
            firstName: "Ana",
            lastName: "Pérez",
            email: "ana@ejemplo.test",
            phone: null,
          },
    payments: [],
    ...cambios,
  };
};
