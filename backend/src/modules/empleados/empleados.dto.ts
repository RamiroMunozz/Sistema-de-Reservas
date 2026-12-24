import { z } from "zod";
import { uuidSchema } from "../../core/validacion/esquemas.js";
import { contrasenaSchema, registerSchema } from "../auth/auth.dto.js";
import { errorDePermisos, esPermiso, ordenarPermisos } from "../auth/permisos.js";

// Un solo error y siempre en `permisos`: con `z.array(z.enum())` un valor desconocido saldría en
// `permisos.0`. La lista se entrega en el orden de AUT-042, que es el que se guarda.
const permisosSchema = z
  .array(z.unknown(), "Los accesos son obligatorios.")
  .transform((lista, ctx) => {
    const error = errorDePermisos(lista);
    if (error) {
      ctx.addIssue({ code: "custom", message: error });
      return z.NEVER;
    }
    return ordenarPermisos(lista.filter(esPermiso));
  });

// Las mismas reglas que el registro (AUT-002). Zod descarta las claves no declaradas: `role`,
// `negocioId` y `activo` del cuerpo no llegan al servicio (NEG-035).
export const altaEmpleadoSchema = registerSchema.extend({ permisos: permisosSchema });

// La contraseña vacía equivale a ausente (NEG-039).
export const edicionEmpleadoSchema = altaEmpleadoSchema.extend({
  password: z
    .preprocess((valor) => (valor === "" ? undefined : valor), contrasenaSchema.optional())
    .optional(),
});

export type AltaEmpleadoDTO = z.infer<typeof altaEmpleadoSchema>;
export type EdicionEmpleadoDTO = z.infer<typeof edicionEmpleadoSchema>;

export const idEmpleadoSchema = z.object({ id: uuidSchema("El ID del empleado") });

// El dueño solo cambia el estado: cualquier otra clave del cuerpo se descarta (NEG-037).
export const cambioDeEstadoSchema = z.object({ activo: z.boolean() });
