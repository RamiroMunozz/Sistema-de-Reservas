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

const medioDePagoSchema = z.enum(["CASH", "TRANSFER"]);

// Sin paymentMethod (RES-003): Zod descarta las claves desconocidas, así que un cliente que
// todavía lo envíe no recibe error.
export const createBookingSchema = z.object({
  courtId: uuidSchema("El courtId"),
  startTime: fechaHoraSchema("startTime"),
  endTime: fechaHoraSchema("endTime"),
});

// La carga del dueño conserva el medio de pago obligatorio hasta la tarea 5.19.
export const crearReservaAdminSchema = createBookingSchema.extend({
  paymentMethod: medioDePagoSchema,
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

export type CreateBookingDTO = z.infer<typeof createBookingSchema>;
export type CrearReservaAdminDTO = z.infer<typeof crearReservaAdminSchema>;
