import { z } from "zod";
import { uuidSchema } from "../../core/validacion/esquemas.js";
import { errorDeDeporte, normalizarDeporte } from "./deporte.js";

export const idCanchaSchema = z.object({
  id: uuidSchema("El ID de la cancha"),
});

/** Deporte escrito por una persona: se normaliza y después se valida (CAN-023). */
export const deporteSchema = z
  .string("El deporte es obligatorio y debe ser un texto.")
  .transform(normalizarDeporte)
  .superRefine((deporte, contexto) => {
    const mensaje = errorDeDeporte(deporte);
    if (mensaje !== null) contexto.addIssue({ code: "custom", message: mensaje });
  });

export const getCourtsQuerySchema = z.object({
  sport: z.enum(["FUTBOL_5", "FUTBOL_7", "PADEL", "TENIS"]).optional(),
  surface: z
    .enum(["SINTETICO", "CEMENTO", "POLVO_LADRILLO", "PARQUET"])
    .optional(),
  isIndoor: z
    .string()
    .transform((val) => val === "true")
    .optional(),
  maxPrice: z
    .string()
    .transform((val) => Number(val))
    .refine(
      (val) => !isNaN(val) && val > 0,
      "El precio debe ser un número positivo",
    )
    .optional(),
  complexId: z.string().uuid("El complexId debe ser un UUID válido").optional(),
});

export const getCourtAvailabilityQuerySchema = z.object({
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "El formato de fecha debe ser YYYY-MM-DD"),
});

export type GetCourtsQueryDTO = z.infer<typeof getCourtsQuerySchema>;
export type GetCourtAvailabilityQueryDTO = z.infer<
  typeof getCourtAvailabilityQuerySchema
>;
