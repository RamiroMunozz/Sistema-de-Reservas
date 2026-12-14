import { z } from "zod";
import {
  esFechaExistente,
  fechaHoraSchema,
  uuidSchema,
} from "../../core/validacion/esquemas.js";

const fechaSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha debe tener el formato YYYY-MM-DD")
  .refine(esFechaExistente, "La fecha no existe");

// Sin paymentMethod (RES-003): Zod descarta las claves desconocidas, así que un cliente que
// todavía lo envíe no recibe error.
export const createBookingSchema = z.object({
  courtId: uuidSchema("El courtId"),
  startTime: fechaHoraSchema("startTime"),
  endTime: fechaHoraSchema("endTime"),
});

// Carga del dueño (RES-016): esquema propio, también sin paymentMethod (RES-003). El panel que
// todavía lo envía no recibe error porque Zod descarta las claves desconocidas.
export const crearReservaAdminSchema = z.object({
  courtId: uuidSchema("El courtId"),
  startTime: fechaHoraSchema("startTime"),
  endTime: fechaHoraSchema("endTime"),
});

export const idReservaSchema = z.object({
  id: uuidSchema("El ID de la reserva"),
});

export const actualizarEstadoSchema = z.object({
  status: z.enum(["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED"]),
});

// Registro o cambio del cobro en el lugar (PAG-030, PAG-031): solo el medio; el monto es siempre el saldo.
export const registrarCobroSchema = z.object({
  medio: z.enum(["EFECTIVO", "MERCADOPAGO"]),
});

export const consultaDisponibilidadSchema = z.object({
  courtId: uuidSchema("El courtId"),
  date: fechaSchema,
});

export const consultaDiariaSchema = z.object({
  date: fechaSchema,
});

const mesSchema = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "El mes debe tener el formato YYYY-MM");

// Filtros del listado del dueño (ADM-008): por el día o por el mes del turno, nunca los dos, y
// opcionalmente por cancha. Un parámetro repetido llega como arreglo y falla el `string`.
export const listadoAdminSchema = z
  .object({
    date: fechaSchema.optional(),
    month: mesSchema.optional(),
    courtId: uuidSchema("El courtId").optional(),
  })
  .refine((consulta) => !(consulta.date && consulta.month), {
    message: "Usá date o month, no los dos a la vez.",
    path: ["month"],
  });

export type ListadoAdminDTO = z.infer<typeof listadoAdminSchema>;

export type CreateBookingDTO = z.infer<typeof createBookingSchema>;
export type CrearReservaAdminDTO = z.infer<typeof crearReservaAdminSchema>;
