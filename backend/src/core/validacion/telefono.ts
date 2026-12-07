import { z } from "zod";

const SEPARADORES_DE_TELEFONO = /[\s\-()]/g;
const TELEFONO_INTERNACIONAL = /^\d{8,15}$/;

/** Quita espacios, guiones, paréntesis y un `+` inicial (RES-024). */
export const normalizarTelefono = (telefono: string): string =>
  telefono.replace(SEPARADORES_DE_TELEFONO, "").replace(/^\+/, "");

/**
 * Teléfono normalizado de 8 a 15 dígitos (RES-024, AUT-002). Los mensajes nombran el campo
 * del cuerpo que se está validando.
 */
export const telefonoSchema = (campo: string) =>
  z
    .string(`${campo} es obligatorio`)
    .transform(normalizarTelefono)
    .pipe(
      z
        .string()
        .regex(TELEFONO_INTERNACIONAL, `${campo} debe tener entre 8 y 15 dígitos`),
    );
