import { z } from "zod";
import { telefonoSchema } from "../../core/validacion/telefono.js";
import { TOKEN_VALIDO } from "../public/tokenAcceso.js";

// bcrypt solo usa los primeros 72 bytes: se limitan al crear la contraseña, no al ingresar.
const BYTES_MAXIMOS_DE_CONTRASENA = 72;
// Largos de las columnas de `users`: un valor mayor haría fallar a la base con un 500.
const LARGO_MAXIMO_DE_CORREO = 255;
const LARGO_MAXIMO_DE_NOMBRE = 100;

export const contrasenaSchema = z
  .string()
  .min(8, "La contraseña debe tener al menos 8 caracteres")
  .regex(/[A-Z]/, "La contraseña debe tener al menos una letra mayúscula")
  .regex(/[0-9]/, "La contraseña debe tener al menos un número")
  .refine(
    (valor) => Buffer.byteLength(valor, "utf8") <= BYTES_MAXIMOS_DE_CONTRASENA,
    `La contraseña no puede superar los ${BYTES_MAXIMOS_DE_CONTRASENA} bytes`,
  );

// El recorte va primero: las reglas de largo miden lo que se va a guardar (AUT-002).
export const nombreDeCuentaSchema = (sujeto: string) =>
  z
    .string()
    .trim()
    .min(2, `${sujeto} debe tener al menos 2 caracteres`)
    .max(
      LARGO_MAXIMO_DE_NOMBRE,
      `${sujeto} no puede superar los ${LARGO_MAXIMO_DE_NOMBRE} caracteres`,
    );

export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(
      LARGO_MAXIMO_DE_CORREO,
      `El correo electrónico no puede superar los ${LARGO_MAXIMO_DE_CORREO} caracteres`,
    )
    .email("Formato de correo electrónico inválido"),
  password: contrasenaSchema,
  firstName: nombreDeCuentaSchema("El nombre"),
  lastName: nombreDeCuentaSchema("El apellido"),
  phone: telefonoSchema("phone"),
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
