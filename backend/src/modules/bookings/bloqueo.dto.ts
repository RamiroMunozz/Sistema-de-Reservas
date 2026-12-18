import { z } from "zod";
import { esFechaExistente } from "../../core/validacion/esquemas.js";
import { FORMATO_HORA } from "../admin/admin.dto.js";
import { GRANULARIDAD_MINUTOS, minutosDeTexto } from "../courts/horarios.js";
import { pasaDeDoceMeses, type Repeticion } from "./bloqueos.js";

// Cuerpo común de la vista previa y la creación del bloqueo de turnos (RES-041; D9). Los mensajes son
// los exactos de la spec; el campo que falla lo informa `errorHandler` con el `path` (CAN-003).
const MENSAJE_PEDIDO = "El pedido de bloqueo no es válido.";
const MENSAJE_HORA_MULTIPLO = `La hora debe ser múltiplo de ${GRANULARIDAD_MINUTOS} minutos.`;
const MENSAJE_MAX_TURNOS = "El pedido no puede seleccionar más de 200 turnos a la vez.";
const MENSAJE_NOTA = "La nota no puede superar los 200 caracteres.";
const MENSAJE_FIN_EXCLUSIVO =
  "La repetición debe terminar en una fecha o en una cantidad de veces, pero no en las dos.";
const MENSAJE_NINGUNA_CON_FIN = "Sin repetición no se indica una fecha final ni una cantidad.";
const MENSAJE_HASTA_ANTERIOR = "La fecha final no puede ser anterior a la fecha del bloqueo.";
const MENSAJE_CANTIDAD = "La cantidad de repeticiones debe ser un entero mayor que 0.";
const MENSAJE_DOCE_MESES = "El bloqueo no puede extenderse más de 12 meses.";

/** Tope técnico sobre el tamaño del cuerpo (elementos de `turnos`); no es el tope de turnos reales. */
const MAX_ELEMENTOS_TURNOS = 200;
const MAX_CARACTERES_NOTA = 200;
const FORMATO_FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Cada `refine` repite la comprobación de forma de su `regex`: Zod 4 corre los refinamientos aunque el
// `regex` anterior haya fallado, y así cada valor inválido informa un único error.
const fechaSchema = z
  .string(MENSAJE_PEDIDO)
  .regex(FORMATO_FECHA, MENSAJE_PEDIDO)
  .refine((fecha) => !FORMATO_FECHA.test(fecha) || esFechaExistente(fecha), MENSAJE_PEDIDO);

const horaInicioSchema = z
  .string(MENSAJE_PEDIDO)
  .regex(FORMATO_HORA, MENSAJE_PEDIDO)
  .refine(
    (texto) => !FORMATO_HORA.test(texto) || minutosDeTexto(texto) % GRANULARIDAD_MINUTOS === 0,
    MENSAJE_HORA_MULTIPLO,
  );

const turnoSchema = z.object({
  idCancha: z.uuid(MENSAJE_PEDIDO),
  horaInicio: horaInicioSchema,
});

const repeticionSchema = z.object({
  tipo: z.enum(["NINGUNA", "SEMANAL", "DIARIA"], MENSAJE_PEDIDO),
  hasta: fechaSchema.optional(),
  cantidad: z.number(MENSAJE_CANTIDAD).optional(),
});

const esCantidadValida = (cantidad: number): boolean => Number.isInteger(cantidad) && cantidad >= 1;

/** Nota recortada; vacía o solo de espacios equivale a no enviar nota (RES-041). */
const normalizarNota = (nota: string | undefined): string | null => {
  const recortada = nota?.trim() ?? "";
  return recortada === "" ? null : recortada;
};

export const pedidoBloqueoSchema = z
  .object({
    fecha: fechaSchema,
    turnos: z.array(turnoSchema, MENSAJE_PEDIDO).min(1, MENSAJE_PEDIDO).max(MAX_ELEMENTOS_TURNOS, MENSAJE_MAX_TURNOS),
    nota: z.string(MENSAJE_PEDIDO).optional(),
    repeticion: repeticionSchema.optional(),
  })
  .superRefine((pedido, ctx) => {
    const claves = pedido.turnos.map((turno) => `${turno.idCancha}|${turno.horaInicio}`);
    if (new Set(claves).size !== claves.length) {
      ctx.addIssue({ code: "custom", message: MENSAJE_PEDIDO, path: ["turnos"] });
    }

    if (pedido.nota !== undefined && pedido.nota.trim().length > MAX_CARACTERES_NOTA) {
      ctx.addIssue({ code: "custom", message: MENSAJE_NOTA, path: ["nota"] });
    }

    const { repeticion } = pedido;
    if (repeticion === undefined) return;

    const { hasta, cantidad } = repeticion;
    const tieneFin = hasta !== undefined || cantidad !== undefined;
    if (repeticion.tipo === "NINGUNA") {
      if (tieneFin) ctx.addIssue({ code: "custom", message: MENSAJE_NINGUNA_CON_FIN, path: ["repeticion"] });
      return;
    }
    if ((hasta !== undefined) === (cantidad !== undefined)) {
      ctx.addIssue({ code: "custom", message: MENSAJE_FIN_EXCLUSIVO, path: ["repeticion"] });
      return;
    }

    // Solo se comparan fechas y cantidades de forma válida: un valor inválido ya informó su error.
    const fechaValida = fechaSchema.safeParse(pedido.fecha).success;
    const finValido =
      cantidad !== undefined ? esCantidadValida(cantidad) : hasta !== undefined && fechaSchema.safeParse(hasta).success;
    if (cantidad !== undefined && !esCantidadValida(cantidad)) {
      ctx.addIssue({ code: "custom", message: MENSAJE_CANTIDAD, path: ["repeticion", "cantidad"] });
    }
    if (!fechaValida || !finValido) return;

    if (hasta !== undefined && hasta < pedido.fecha) {
      ctx.addIssue({ code: "custom", message: MENSAJE_HASTA_ANTERIOR, path: ["repeticion", "hasta"] });
      return;
    }
    const pedida: Repeticion = { tipo: repeticion.tipo, hasta, cantidad };
    if (pasaDeDoceMeses(pedido.fecha, pedida)) {
      ctx.addIssue({ code: "custom", message: MENSAJE_DOCE_MESES, path: ["repeticion"] });
    }
  })
  .transform((pedido) => ({
    ...pedido,
    nota: normalizarNota(pedido.nota),
    repeticion: pedido.repeticion ?? { tipo: "NINGUNA" as const },
  }));

export type PedidoBloqueoDTO = z.output<typeof pedidoBloqueoSchema>;
