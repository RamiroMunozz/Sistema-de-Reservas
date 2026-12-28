import { z } from "zod";
import { registerSchema } from "../auth/auth.dto.js";
import { complejoSchema } from "./complejo.dto.js";
import { nombreNegocioSchema } from "./negocio.dto.js";

// Datos de la carga inicial de una base nueva (NEG-041).
export const cargaInicialSchema = z
  .object({
    plataforma: registerSchema,
    dueno: registerSchema,
    negocio: z.object({ nombre: nombreNegocioSchema }),
    complejo: complejoSchema,
  })
  // Los correos ya llegan normalizados por registerSchema.
  .superRefine(({ plataforma, dueno }, contexto) => {
    if (plataforma.email === dueno.email) {
      contexto.addIssue({
        code: "custom",
        path: ["dueno", "email"],
        message: "El correo del dueño debe ser distinto del correo de la plataforma",
      });
    }
  });

export type CargaInicialDTO = z.infer<typeof cargaInicialSchema>;

/** Servidor y base de una cadena de PostgreSQL, sin credenciales; `null` si está mal formada. */
export const leerDestino = (cadena: string): { servidor: string; base: string } | null => {
  // El error de `new URL` incluye el texto recibido: se descarta.
  if (!URL.canParse(cadena)) return null;

  const { protocol, host, pathname, hash, searchParams } = new URL(cadena);
  const base = pathname.slice(1);
  const esPostgres = protocol === "postgresql:" || protocol === "postgres:";
  // Una barra o una arroba en la base delata una contraseña sin codificar: mostrarla la filtraría.
  if (!esPostgres || !host || !base || /[/@]/.test(base)) return null;
  // Con un fragmento o con `host`, lo que se muestra no sería el destino real o incluiría la clave.
  if (hash || searchParams.has("host")) return null;

  return { servidor: host, base };
};
