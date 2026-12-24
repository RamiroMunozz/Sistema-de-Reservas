import { z } from "zod";
import { registerSchema } from "../auth/auth.dto.js";

// Las mismas reglas que el registro (AUT-002). Zod descarta las claves no declaradas: `role`,
// `negocioId` y `activo` del cuerpo no llegan al servicio (NEG-035).
export const altaEmpleadoSchema = registerSchema;

export type AltaEmpleadoDTO = z.infer<typeof altaEmpleadoSchema>;
