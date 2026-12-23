import { z } from "zod";
import { telefonoSchema } from "../../core/validacion/telefono.js";
import { nombreDeCuentaSchema } from "../auth/auth.dto.js";

// Las reglas del registro, para los tres roles (AUT-033). `z.object` descarta los campos ajenos.
export const edicionPerfilSchema = z.object({
  firstName: nombreDeCuentaSchema("El nombre"),
  lastName: nombreDeCuentaSchema("El apellido"),
  phone: telefonoSchema("phone"),
});

export type EdicionPerfilDTO = z.infer<typeof edicionPerfilSchema>;
