import { z } from "zod";
import { uuidSchema } from "../../core/validacion/esquemas.js";
import { registerSchema } from "../auth/auth.dto.js";

// Las mismas reglas que el registro (AUT-002). Zod descarta las claves no declaradas: `role`,
// `negocioId` y `activo` del cuerpo no llegan al servicio (NEG-035).
export const altaEmpleadoSchema = registerSchema;

export type AltaEmpleadoDTO = z.infer<typeof altaEmpleadoSchema>;

export const idEmpleadoSchema = z.object({ id: uuidSchema("El ID del empleado") });

// El dueño solo cambia el estado: cualquier otra clave del cuerpo se descarta (NEG-037).
export const cambioDeEstadoSchema = z.object({ activo: z.boolean() });
