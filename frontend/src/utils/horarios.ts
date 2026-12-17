// Copia de backend/src/modules/courts/horarios.ts (CAN-022): si cambia una, cambia la otra.
// Solo lo que el frontend necesita; el backend es la autoridad y valida igual.
// Las horas son hora de reloj del negocio con rótulo UTC: se leen con getUTC*, sin conversión de zona.
import type { VistaHorario } from "../types/index.js";

export const GRANULARIDAD_MINUTOS = 15;
export const MINUTOS_POR_DIA = 1440;
/** CAN-022: sin fila para el día rige 08:00 a 23:00 con turnos de 60 minutos. */
export const HORARIO_POR_DEFECTO = {
  apertura: 8 * 60,
  cierre: 23 * 60,
  duracion: 60,
} as const;
/** Duraciones permitidas del turno: de 15 a 240 minutos, de a 15. */
export const DURACIONES_PERMITIDAS: readonly number[] = Array.from(
  { length: 16 },
  (_, i) => (i + 1) * GRANULARIDAD_MINUTOS,
);

const dosDigitos = (valor: number): string => String(valor).padStart(2, "0");

export const textoDeMinutos = (minutos: number): string =>
  `${dosDigitos(Math.floor(minutos / 60))}:${dosDigitos(minutos % 60)}`;

export const minutosDeTexto = (texto: string): number => {
  const [horas, minutos] = texto.split(":").map(Number);
  return horas * 60 + minutos;
};

/** Las 96 horas del día (de 00:00 a 23:45, de a 15 minutos) para los selectores del editor. */
export const HORAS_DEL_DIA: readonly string[] = Array.from(
  { length: MINUTOS_POR_DIA / GRANULARIDAD_MINUTOS },
  (_, i) => textoDeMinutos(i * GRANULARIDAD_MINUTOS),
);

/** Un cierre menor que la apertura cruza la medianoche (el cierre `00:00` es 24:00). */
export const cruzaLaMedianoche = (openTime: string, closeTime: string): boolean =>
  minutosDeTexto(closeTime) < minutosDeTexto(openTime);

/** Turno de un día calendario; `inicio` y `fin` son ISO con rótulo UTC (el fin puede ser del día siguiente). */
export interface TurnoDelDia {
  inicio: string;
  fin: string;
  /** Minutos desde la medianoche del día calendario pedido (0 a 1439). */
  minutoDeInicio: number;
}

interface HorarioAbierto {
  apertura: number;
  /** Corrido: más de 1440 significa que cruza la medianoche. */
  fin: number;
  duracion: number;
}

/** Horario efectivo de un día de la semana; `null` si está cerrado. */
const horarioDelDia = (
  schedules: ReadonlyArray<VistaHorario>,
  diaSemana: number,
): HorarioAbierto | null => {
  const fila = schedules.find((candidata) => candidata.dayOfWeek === diaSemana);
  if (!fila) {
    return {
      apertura: HORARIO_POR_DEFECTO.apertura,
      fin: HORARIO_POR_DEFECTO.cierre,
      duracion: HORARIO_POR_DEFECTO.duracion,
    };
  }
  const apertura = minutosDeTexto(fila.openTime);
  const cierre = minutosDeTexto(fila.closeTime);
  if (apertura === cierre) return null;
  return {
    apertura,
    fin: cierre < apertura ? cierre + MINUTOS_POR_DIA : cierre,
    duracion: fila.slotDurationMinutes,
  };
};

/**
 * Turnos de un día calendario `YYYY-MM-DD` (CAN-005, CAN-022): la madrugada de la fila del día anterior que
 * cruza la medianoche y los turnos de la fila del propio día que empiezan antes de las 24:00. Orden ascendente.
 */
export const turnosDelDia = (
  schedules: ReadonlyArray<VistaHorario>,
  fecha: string,
): TurnoDelDia[] => {
  const base = Date.parse(`${fecha}T00:00:00.000Z`);
  if (Number.isNaN(base)) return [];
  const dia = new Date(base).getUTCDay();
  const turnos: TurnoDelDia[] = [];
  const agregar = (horario: HorarioAbierto | null, desplazamiento: number): void => {
    // `desplazamiento`: minutos de la medianoche de la fila a la del día pedido (-1440 para el día anterior).
    if (!horario) return;
    for (let m = horario.apertura; m + horario.duracion <= horario.fin; m += horario.duracion) {
      const enElDia = m + desplazamiento;
      if (enElDia < 0 || enElDia >= MINUTOS_POR_DIA) continue;
      turnos.push({
        inicio: new Date(base + enElDia * 60_000).toISOString(),
        fin: new Date(base + (enElDia + horario.duracion) * 60_000).toISOString(),
        minutoDeInicio: enElDia,
      });
    }
  };
  agregar(horarioDelDia(schedules, (dia + 6) % 7), -MINUTOS_POR_DIA);
  agregar(horarioDelDia(schedules, dia), 0);
  return turnos.sort((a, b) => a.minutoDeInicio - b.minutoDeInicio);
};

export const MENSAJE_VENTANA_CORTA =
  "La ventana de apertura es más corta que la duración del turno.";
export const MENSAJE_SUPERPOSICION =
  "El cierre no puede pasar de la apertura del día siguiente.";

/** Un día del cuerpo del `PUT` de horarios, en minutos desde la medianoche (apertura igual a cierre: cerrado). */
export interface DiaDeLaSemana {
  dayOfWeek: number;
  apertura: number;
  cierre: number;
  duracion: number;
}

export interface ErrorDeSemana {
  /** Índice del día en la lista recibida (no el `dayOfWeek`). */
  indice: number;
  campo: "closeTime" | "slotDurationMinutes";
  mensaje: string;
}

/**
 * Copia de `validarSemana` del backend (CAN-020, D10): ventana más corta que el turno y cierre
 * contra la apertura del día siguiente. Precondición: los 7 días, un `dayOfWeek` de 0 a 6 cada uno.
 * El servidor sigue siendo la autoridad; esto solo evita pedidos que ya se sabe que va a rechazar.
 */
export const validarSemana = (
  dias: ReadonlyArray<DiaDeLaSemana>,
): ErrorDeSemana[] =>
  dias.flatMap((dia, indice) => {
    if (dia.apertura === dia.cierre) return [];
    const cruza = dia.cierre < dia.apertura;
    const ventana =
      (cruza ? dia.cierre + MINUTOS_POR_DIA : dia.cierre) - dia.apertura;
    const errores: ErrorDeSemana[] = [];
    if (ventana < dia.duracion) {
      errores.push({
        indice,
        campo: "slotDurationMinutes",
        mensaje: MENSAJE_VENTANA_CORTA,
      });
    }
    if (cruza) {
      const siguiente = dias.find(
        (candidato) => candidato.dayOfWeek === (dia.dayOfWeek + 1) % 7,
      );
      const siguienteCerrado =
        siguiente === undefined || siguiente.apertura === siguiente.cierre;
      if (!siguienteCerrado && dia.cierre > siguiente.apertura) {
        errores.push({
          indice,
          campo: "closeTime",
          mensaje: MENSAJE_SUPERPOSICION,
        });
      }
    }
    return errores;
  });
