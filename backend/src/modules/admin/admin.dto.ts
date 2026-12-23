import { PoliticaCobro } from "@prisma/client";
import { z } from "zod";
import { esFechaExistente, uuidSchema } from "../../core/validacion/esquemas.js";
import { deporteSchema } from "../courts/court.dto.js";
import {
  DURACION_MAXIMA_MINUTOS,
  DURACION_MINIMA_MINUTOS,
  GRANULARIDAD_MINUTOS,
  minutosDeTexto,
  validarSemana,
  type DiaDeLaSemana,
} from "../courts/horarios.js";
import { TEMAS_NEGOCIO } from "../negocios/tema.js";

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
  sport: deporteSchema,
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

export const temaSchema = z.object({
  tema: z.enum(TEMAS_NEGOCIO, "El tema debe ser oscuro, claro, lino, bosque-suave o cacao"),
});

// Horario semanal de una cancha (CAN-020, D9). Mensajes exactos de la spec.
const MENSAJE_SIETE_DIAS = "Se debe enviar el horario de los 7 días de la semana, uno por día.";
const MENSAJE_FORMATO_HORA = "La hora debe tener el formato HH:MM.";
const MENSAJE_HORA_MULTIPLO = `La hora debe ser múltiplo de ${GRANULARIDAD_MINUTOS} minutos.`;
const MENSAJE_DURACION = "La duración del turno debe ser un múltiplo de 15 minutos entre 15 minutos y 4 horas.";
export const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const DIAS_DE_LA_SEMANA = 7;

const horaSchema = z
  .string(MENSAJE_FORMATO_HORA)
  .regex(FORMATO_HORA, MENSAJE_FORMATO_HORA)
  .refine(
    (texto) => !FORMATO_HORA.test(texto) || minutosDeTexto(texto) % GRANULARIDAD_MINUTOS === 0,
    MENSAJE_HORA_MULTIPLO,
  );

const duracionSchema = z
  .number(MENSAJE_DURACION)
  .int(MENSAJE_DURACION)
  .min(DURACION_MINIMA_MINUTOS, MENSAJE_DURACION)
  .max(DURACION_MAXIMA_MINUTOS, MENSAJE_DURACION)
  // Solo cuando el valor ya es entero y está en rango: así cada valor inválido informa un único error.
  .refine(
    (duracion) =>
      !Number.isInteger(duracion) ||
      duracion < DURACION_MINIMA_MINUTOS ||
      duracion > DURACION_MAXIMA_MINUTOS ||
      duracion % GRANULARIDAD_MINUTOS === 0,
    MENSAJE_DURACION,
  );

const diaSchema = z.object({
  dayOfWeek: z
    .number(MENSAJE_SIETE_DIAS)
    .int(MENSAJE_SIETE_DIAS)
    .min(0, MENSAJE_SIETE_DIAS)
    .max(DIAS_DE_LA_SEMANA - 1, MENSAJE_SIETE_DIAS),
  openTime: horaSchema,
  closeTime: horaSchema,
  // También se valida en los días cerrados.
  slotDurationMinutes: duracionSchema,
});

type DiaDelCuerpo = z.infer<typeof diaSchema>;

/** Un día con forma válida: horas `HH:MM` múltiplos de 15 y duración permitida (sin depender del orden de Zod). */
const diaCompleto = (dia: DiaDelCuerpo): boolean =>
  Number.isInteger(dia.dayOfWeek) &&
  dia.dayOfWeek >= 0 &&
  dia.dayOfWeek < DIAS_DE_LA_SEMANA &&
  horaSchema.safeParse(dia.openTime).success &&
  horaSchema.safeParse(dia.closeTime).success &&
  duracionSchema.safeParse(dia.slotDurationMinutes).success;

const aDiaDeLaSemana = (dia: DiaDelCuerpo): DiaDeLaSemana => ({
  dayOfWeek: dia.dayOfWeek,
  apertura: minutosDeTexto(dia.openTime),
  cierre: minutosDeTexto(dia.closeTime),
  duracion: dia.slotDurationMinutes,
});

export const horariosSchema = z
  .object({
    // La cantidad de elementos la comprueba el `superRefine`: así un cuerpo con menos o más de 7 días
    // informa un único error.
    schedules: z.array(diaSchema, MENSAJE_SIETE_DIAS),
  })
  .superRefine(({ schedules }, contexto) => {
    if (
      schedules.length !== DIAS_DE_LA_SEMANA ||
      new Set(schedules.map((dia) => dia.dayOfWeek)).size !== DIAS_DE_LA_SEMANA
    ) {
      contexto.addIssue({ code: "custom", message: MENSAJE_SIETE_DIAS, path: ["schedules"] });
      return;
    }
    // Las reglas de la semana solo se evalúan sobre 7 días bien formados: si alguno no lo está, su error
    // ya está informado y no se suman errores derivados de un valor inválido.
    if (!schedules.every(diaCompleto)) return;
    for (const error of validarSemana(schedules.map(aDiaDeLaSemana))) {
      contexto.addIssue({
        code: "custom",
        message: error.mensaje,
        path: ["schedules", error.indice, error.campo],
      });
    }
  });

export type CambioPoliticaCobroDTO = z.infer<typeof politicaCobroSchema>;
export type CambioTemaDTO = z.infer<typeof temaSchema>;
export type HorariosDTO = z.infer<typeof horariosSchema>;
export type CreateCourtDTO = z.infer<typeof createCourtSchema>;
export type UpdateCourtDTO = z.infer<typeof updateCourtSchema>;
export type MetricsQueryDTO = z.infer<typeof metricsQuerySchema>;
export type RecaudacionQueryDTO = z.infer<typeof recaudacionQuerySchema>;
export type OcupacionQueryDTO = z.infer<typeof periodoAcotadoQuerySchema>;
export type PorcentajeSenaDTO = z.infer<typeof porcentajeSenaSchema>;
