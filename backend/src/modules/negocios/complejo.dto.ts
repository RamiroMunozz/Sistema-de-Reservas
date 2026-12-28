import { z } from "zod";

// Largos de las columnas de `complexes`.
const LARGO_MAXIMO_DE_NOMBRE_DE_COMPLEJO = 150;
const LARGO_MAXIMO_DE_DIRECCION = 255;
const LARGO_MAXIMO_DE_TELEFONO = 30;

const textoObligatorio = (sujeto: string, maximo: number) =>
  z
    .string(`${sujeto} es obligatorio`)
    .trim()
    .min(1, `${sujeto} no puede quedar vacío`)
    .max(maximo, `${sujeto} no puede superar los ${maximo} caracteres`);

// Primer complejo de un negocio: lo usan la carga inicial y el alta (NEG-007, NEG-041).
export const complejoSchema = z.object({
  nombre: textoObligatorio("El nombre del complejo", LARGO_MAXIMO_DE_NOMBRE_DE_COMPLEJO),
  direccion: textoObligatorio("La dirección del complejo", LARGO_MAXIMO_DE_DIRECCION),
  // Vacío equivale a ausente.
  telefono: z
    .string()
    .trim()
    .max(
      LARGO_MAXIMO_DE_TELEFONO,
      `El teléfono del complejo no puede superar los ${LARGO_MAXIMO_DE_TELEFONO} caracteres`,
    )
    .transform((telefono) => telefono || undefined)
    .optional(),
});
