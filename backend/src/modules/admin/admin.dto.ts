import { PoliticaCobro } from "@prisma/client";
import { z } from "zod";
import { esFechaExistente, uuidSchema } from "../../core/validacion/esquemas.js";

// Los máximos coinciden con las columnas de `Court` (VarChar(100) y Decimal(10,2)).
export const LARGO_MINIMO_NOMBRE_CANCHA = 3;
export const LARGO_MAXIMO_NOMBRE_CANCHA = 100;
export const PRECIO_MINIMO_CANCHA = 1;
export const PRECIO_MAXIMO_CANCHA = 99_999_999.99;

// Comparar tras redondear evita rechazar valores como 1.13, que no son exactos en binario.
const tieneHastaDosDecimales = (valor: number): boolean => Math.round(valor * 100) / 100 === valor;

const canchaBaseSchema = z.object({
  complexId: z.string().uuid("El complexId debe ser un UUID válido"),
  // `trim` va primero: el largo se mide y el nombre se guarda ya recortado.
  name: z
    .string()
    .trim()
    .min(
      LARGO_MINIMO_NOMBRE_CANCHA,
      `El nombre debe tener al menos ${LARGO_MINIMO_NOMBRE_CANCHA} caracteres`,
    )
    .max(
      LARGO_MAXIMO_NOMBRE_CANCHA,
      `El nombre no puede superar ${LARGO_MAXIMO_NOMBRE_CANCHA} caracteres`,
    ),
  sport: z.enum(["FUTBOL_5", "FUTBOL_7", "PADEL", "TENIS"]),
  surface: z.enum(["SINTETICO", "CEMENTO", "POLVO_LADRILLO", "PARQUET"]),
  pricePerSlot: z
    .number()
    .min(PRECIO_MINIMO_CANCHA, `El precio debe ser al menos ${PRECIO_MINIMO_CANCHA}`)
    .max(PRECIO_MAXIMO_CANCHA, `El precio no puede superar ${PRECIO_MAXIMO_CANCHA}`)
    .refine(tieneHastaDosDecimales, "El precio admite como máximo dos decimales"),
  isIndoor: z.boolean(),
  isActive: z.boolean(),
});

export const createCourtSchema = canchaBaseSchema.extend({
  isIndoor: z.boolean().default(false),
  isActive: z.boolean().default(true),
});

export const updateCourtSchema = canchaBaseSchema.partial();

const fechaMetricaSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Formato YYYY-MM-DD")
  .refine(esFechaExistente, "La fecha no existe");

export const metricsQuerySchema = z.object({
  startDate: fechaMetricaSchema,
  endDate: fechaMetricaSchema,
});

const MAXIMO_DIAS_RECAUDACION = 31;
const MS_POR_DIA = 24 * 60 * 60 * 1000;

const aMedianocheUtc = (fecha: string): number => Date.parse(`${fecha}T00:00:00.000Z`);

// A diferencia de `/admin/metrics`, un rango invertido es un error del cliente y no un período vacío
// (ADM-026 y ADM-036). Lo comparten `/admin/recaudacion` y `/admin/ocupacion`.
export const periodoAcotadoQuerySchema = metricsQuerySchema
  .refine((q) => q.startDate <= q.endDate, {
    message: "La fecha de inicio no puede ser posterior a la de fin.",
    path: ["endDate"],
  })
  .refine(
    (q) => (aMedianocheUtc(q.endDate) - aMedianocheUtc(q.startDate)) / MS_POR_DIA < MAXIMO_DIAS_RECAUDACION,
    { message: `El rango no puede superar ${MAXIMO_DIAS_RECAUDACION} días.`, path: ["endDate"] },
  );

export const recaudacionQuerySchema = periodoAcotadoQuerySchema;

export const idComplejoSchema = z.object({
  id: uuidSchema("El ID del complejo"),
});

export const porcentajeSenaSchema = z.object({
  depositPercent: z
    .number("El porcentaje de seña debe ser un número")
    .int("El porcentaje de seña debe ser un entero")
    .min(1, "El porcentaje de seña debe ser al menos 1")
    .max(100, "El porcentaje de seña no puede superar 100"),
});

export const politicaCobroSchema = z.object({
  politicaCobro: z.enum(
    PoliticaCobro,
    "La política de cobro debe ser TOTAL_ONLINE, SENA o EN_EL_LUGAR",
  ),
});

export type CambioPoliticaCobroDTO = z.infer<typeof politicaCobroSchema>;
export type CreateCourtDTO = z.infer<typeof createCourtSchema>;
export type UpdateCourtDTO = z.infer<typeof updateCourtSchema>;
export type MetricsQueryDTO = z.infer<typeof metricsQuerySchema>;
export type RecaudacionQueryDTO = z.infer<typeof recaudacionQuerySchema>;
export type OcupacionQueryDTO = z.infer<typeof periodoAcotadoQuerySchema>;
export type PorcentajeSenaDTO = z.infer<typeof porcentajeSenaSchema>;
