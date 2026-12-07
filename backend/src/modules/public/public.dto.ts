import { z } from "zod";
import { fechaHoraSchema, uuidSchema } from "../../core/validacion/esquemas.js";
import { telefonoSchema } from "../../core/validacion/telefono.js";

export { normalizarTelefono } from "../../core/validacion/telefono.js";

const LARGO_MAXIMO_DE_NOMBRE = 100;

const nombreSchema = (campo: string) =>
  z
    .string(`${campo} es obligatorio`)
    .trim()
    .min(1, `${campo} es obligatorio`)
    .max(
      LARGO_MAXIMO_DE_NOMBRE,
      `${campo} no puede superar los ${LARGO_MAXIMO_DE_NOMBRE} caracteres`,
    );

export const crearReservaInvitadoSchema = z.object({
  courtId: uuidSchema("El courtId"),
  startTime: fechaHoraSchema("startTime"),
  endTime: fechaHoraSchema("endTime"),
  guestFirstName: nombreSchema("guestFirstName"),
  guestLastName: nombreSchema("guestLastName"),
  guestPhone: telefonoSchema("guestPhone"),
  guestEmail: z.email("guestEmail debe ser un correo válido").optional(),
});

export type CrearReservaInvitadoDTO = z.infer<typeof crearReservaInvitadoSchema>;
