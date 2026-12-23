import { z } from "zod";
import { telefonoSchema } from "../../core/validacion/telefono.js";
import { contrasenaSchema, nombreDeCuentaSchema, tokenRefrescoSchema } from "../auth/auth.dto.js";

// Las reglas del registro, para los tres roles (AUT-033). `z.object` descarta los campos ajenos.
export const edicionPerfilSchema = z.object({
  firstName: nombreDeCuentaSchema("El nombre"),
  lastName: nombreDeCuentaSchema("El apellido"),
  phone: telefonoSchema("phone"),
});

const MENSAJE_ACTUAL_REQUERIDA = "La contraseña actual es requerida";

// La actual solo debe venir: las reglas vigentes se exigen a la nueva (AUT-034).
export const cambioContrasenaSchema = z.object({
  passwordActual: z.string(MENSAJE_ACTUAL_REQUERIDA).min(1, MENSAJE_ACTUAL_REQUERIDA),
  passwordNueva: contrasenaSchema,
  refreshToken: tokenRefrescoSchema.shape.refreshToken,
});

export type EdicionPerfilDTO = z.infer<typeof edicionPerfilSchema>;
