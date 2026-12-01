import { z } from "zod";
import { TOKEN_VALIDO } from "../public/tokenAcceso.js";

/** Consulta del callback de autorización (NEG-017): el `state` tiene el formato de `generarToken`. */
export const consultaCallbackSchema = z.object({
  state: z.string().regex(TOKEN_VALIDO),
  code: z.string().min(1).max(512).optional(),
  error: z.string().max(100).optional(),
});

export type ConsultaCallback = z.infer<typeof consultaCallbackSchema>;
