import { z } from "zod";
import { TOKEN_VALIDO } from "../public/tokenAcceso.js";

export const contrasenaSchema = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .regex(/[A-Z]/, "La contraseña debe tener al menos una letra mayúscula")
  .regex(/[0-9]/, "La contraseña debe tener al menos un número");

export const registerSchema = z.object({
  email: z
    .string()
    .email("Formato de correo electrónico inválido")
    .toLowerCase()
    .trim(),
  password: contrasenaSchema,
  firstName: z
    .string()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .trim(),
  lastName: z
    .string()
    .min(2, "El apellido debe tener al menos 2 caracteres")
    .trim(),
  phone: z.string().optional(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .email("Formato de correo electrónico inválido")
    .toLowerCase()
    .trim(),
  password: z.string().min(1, "La contraseña es requerida"),
});

// La renovación solo exige un texto no vacío: cualquier valor nunca emitido responde 401 (AUT-017).
export const tokenRefrescoSchema = z.object({
  refreshToken: z
    .string("El token de refresco es requerido")
    .min(1, "El token de refresco es requerido"),
});

// En el cierre, un valor sin el formato de un token no puede pertenecer a ninguna sesión (AUT-022).
export const cierreSesionSchema = z.object({
  refreshToken: z.string().regex(TOKEN_VALIDO),
});

export type RegisterDTO = z.infer<typeof registerSchema>;
export type LoginDTO = z.infer<typeof loginSchema>;
