// Módulo puro del bloqueo de turnos (RES-041 a RES-043; D7 y D8): fechas del pedido, fin y tope de
// 12 meses, expansión de los turnos seleccionados y clasificación en libres y omitidos.
// Sin Prisma ni reloj: trabaja sobre fechas de calendario del negocio `YYYY-MM-DD`, con aritmética
// UTC y sin zona horaria; `ahora` llega como parámetro.
import { BookingStatus } from "@prisma/client";
import { minutosDeTexto, turnosDelDia, type FilasDeHorario } from "../courts/horarios.js";

export type TipoRepeticion = "NINGUNA" | "SEMANAL" | "DIARIA";

export interface Repeticion {
  tipo: TipoRepeticion;
  hasta?: string;
  cantidad?: number;
}

const MS_POR_DIA = 24 * 60 * 60 * 1000;
const DIAS_POR_SEMANA = 7;

const instanteDeFecha = (fecha: string): number => {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return Date.UTC(anio, mes - 1, dia);
};

const fechaDeInstante = (instante: number): string => new Date(instante).toISOString().slice(0, 10);

/** Días que separan dos fechas de calendario (positivo si `hasta` es posterior). */
const diasEntre = (desde: string, hasta: string): number =>
  Math.round((instanteDeFecha(hasta) - instanteDeFecha(desde)) / MS_POR_DIA);

/** Días entre una repetición y la siguiente: 7 si es semanal, 1 si es diaria. */
const pasoEnDias = (tipo: TipoRepeticion): number => (tipo === "SEMANAL" ? DIAS_POR_SEMANA : 1);

/** `fecha` más `dias` días (puede ser negativo). */
export const sumarDias = (fecha: string, dias: number): string =>
  fechaDeInstante(instanteDeFecha(fecha) + dias * MS_POR_DIA);

/** Mismo día 12 meses después; si no existe en el mes de destino, el último día de ese mes (RES-041). */
export const sumarDoceMeses = (fecha: string): string => {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const anioDestino = anio + 1;
  // El día 0 del mes siguiente es el último día del mes de destino (`mes` ya es de 1 a 12).
  const ultimoDiaDelMes = new Date(Date.UTC(anioDestino, mes, 0)).getUTCDate();
  return fechaDeInstante(Date.UTC(anioDestino, mes - 1, Math.min(dia, ultimoDiaDelMes)));
};

/**
 * Última fecha posible del pedido: `hasta` tal como vino, o la que resulta de `cantidad`
 * (fecha + (cantidad - 1) × paso, sin iterar). Con una `cantidad` fuera del rango de `Date` no es
 * calculable: quien la llama verifica antes `pasaDeDoceMeses`.
 */
export const finDelPedido = (fecha: string, repeticion: Repeticion): string => {
  if (repeticion.tipo === "NINGUNA") return fecha;
  if (repeticion.hasta !== undefined) return repeticion.hasta;
  if (repeticion.cantidad !== undefined) {
    return sumarDias(fecha, (repeticion.cantidad - 1) * pasoEnDias(repeticion.tipo));
  }
  return fecha;
};

/** `fecha` y sus repeticiones hasta `finDelPedido` inclusive (paso 1 o 7; NINGUNA es solo `fecha`). */
export const fechasDelPedido = (fecha: string, repeticion: Repeticion): string[] => {
  const fin = finDelPedido(fecha, repeticion);
  const paso = pasoEnDias(repeticion.tipo);
  const fechas: string[] = [];
  for (let actual = fecha; actual <= fin; actual = sumarDias(actual, paso)) {
    fechas.push(actual);
    if (repeticion.tipo === "NINGUNA") break;
  }
  return fechas;
};

/**
 * Indica si el fin del pedido supera los 12 meses desde `fecha` (RES-041). Con `hasta` compara el
 * texto tal como se envió; con `cantidad` compara en días, para que una cantidad enorme no salga del
 * rango de `Date`.
 */
export const pasaDeDoceMeses = (fecha: string, repeticion: Repeticion): boolean => {
  if (repeticion.tipo === "NINGUNA") return false;
  const limite = sumarDoceMeses(fecha);
  if (repeticion.hasta !== undefined) return repeticion.hasta > limite;
  if (repeticion.cantidad !== undefined) {
    return (repeticion.cantidad - 1) * pasoEnDias(repeticion.tipo) > diasEntre(fecha, limite);
  }
  return false;
};

/** Tope de turnos reales (existentes, de todas las canchas y fechas) por pedido (RES-041). */
export const TOPE_TURNOS_POR_PEDIDO = 200;

/** Turno seleccionado en el pedido: cancha y hora de inicio `HH:MM` de la fecha base. */
export interface TurnoPedido {
  idCancha: string;
  horaInicio: string;
}

export type MotivoOmision =
  | "FUERA_DE_HORARIO"
  | "YA_INICIADO"
  | "OCUPADO_POR_RESERVA"
  | "OCUPADO_POR_BLOQUEO";

/** Turno que existe en su fecha, con su inicio y fin reales (hora del negocio con rótulo UTC). */
export interface TurnoCandidato {
  idCancha: string;
  fecha: string;
  horaInicio: string;
  inicio: Date;
  fin: Date;
}

export interface TurnoOmitido {
  idCancha: string;
  fecha: string;
  horaInicio: string;
  motivo: MotivoOmision;
}

/** Intervalo de una reserva o bloqueo vigente de la cancha. */
export interface IntervaloOcupado {
  startTime: Date;
  endTime: Date;
  status: BookingStatus;
}

/** Minutos desde la medianoche de un instante con rótulo UTC (hora de reloj del negocio). */
const minutosDelDia = (instante: Date): number => instante.getUTCHours() * 60 + instante.getUTCMinutes();

/**
 * Turnos equivalentes que existen y los inexistentes (`FUERA_DE_HORARIO`), por fecha y cancha (D8).
 * El turno equivalente de una fecha es el de `turnosDelDia` con la misma hora de inicio, con su fin real
 * de esa fecha. Un turno obtenido dos veces (filas de horario superpuestas) cuenta una sola vez.
 */
export const expandirPedido = (
  fechas: ReadonlyArray<string>,
  turnos: ReadonlyArray<TurnoPedido>,
  horarios: ReadonlyMap<string, FilasDeHorario>,
): { candidatos: TurnoCandidato[]; inexistentes: TurnoOmitido[] } => {
  const candidatos: TurnoCandidato[] = [];
  const inexistentes: TurnoOmitido[] = [];
  const vistos = new Set<string>();
  for (const fecha of fechas) {
    for (const { idCancha, horaInicio } of turnos) {
      const clave = `${idCancha}|${fecha}|${horaInicio}`;
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      const minutosPedidos = minutosDeTexto(horaInicio);
      const equivalente = turnosDelDia(horarios.get(idCancha), fecha).find(
        (turno) => minutosDelDia(turno.inicio) === minutosPedidos,
      );
      if (equivalente) {
        candidatos.push({ idCancha, fecha, horaInicio, inicio: equivalente.inicio, fin: equivalente.fin });
      } else {
        inexistentes.push({ idCancha, fecha, horaInicio, motivo: "FUERA_DE_HORARIO" });
      }
    }
  }
  return { candidatos, inexistentes };
};

/** Misma regla de solape que el `EXCLUDE` (`tstzrange` semiabierto): los turnos contiguos no se solapan. */
const seSolapan = (inicio: Date, fin: Date, otroInicio: Date, otroFin: Date): boolean =>
  inicio < otroFin && fin > otroInicio;

const omitir = (turno: TurnoCandidato, motivo: MotivoOmision): TurnoOmitido => ({
  idCancha: turno.idCancha,
  fecha: turno.fecha,
  horaInicio: turno.horaInicio,
  motivo,
});

/**
 * Separa libres de omitidos para UNA cancha (D8). `ahora` es la hora del negocio con rótulo UTC.
 * Precedencia de motivos: `YA_INICIADO` (inicio menor o igual que `ahora`), `OCUPADO_POR_RESERVA`
 * (solape con cualquier intervalo que no sea un bloqueo) y `OCUPADO_POR_BLOQUEO` (solape con un bloqueo
 * o con otro candidato libre del mismo pedido, para no chocar con el `EXCLUDE`). Se procesa por inicio.
 */
export const clasificarCandidatos = (
  candidatos: ReadonlyArray<TurnoCandidato>,
  ocupados: ReadonlyArray<IntervaloOcupado>,
  ahora: Date,
): { libres: TurnoCandidato[]; omitidos: TurnoOmitido[] } => {
  const libres: TurnoCandidato[] = [];
  const omitidos: TurnoOmitido[] = [];
  const porInicio = [...candidatos].sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
  for (const turno of porInicio) {
    const solapados = ocupados.filter((ocupado) =>
      seSolapan(turno.inicio, turno.fin, ocupado.startTime, ocupado.endTime),
    );
    if (turno.inicio <= ahora) {
      omitidos.push(omitir(turno, "YA_INICIADO"));
    } else if (solapados.some((ocupado) => ocupado.status !== BookingStatus.BLOCKED)) {
      omitidos.push(omitir(turno, "OCUPADO_POR_RESERVA"));
    } else if (
      solapados.length > 0 ||
      libres.some((libre) => seSolapan(turno.inicio, turno.fin, libre.inicio, libre.fin))
    ) {
      omitidos.push(omitir(turno, "OCUPADO_POR_BLOQUEO"));
    } else {
      libres.push(turno);
    }
  }
  return { libres, omitidos };
};

/** Omitidos ordenados por fecha, hora de inicio y cancha, ascendentes (RES-042). */
export const ordenarOmitidos = (omitidos: ReadonlyArray<TurnoOmitido>): TurnoOmitido[] =>
  [...omitidos].sort(
    (a, b) =>
      a.fecha.localeCompare(b.fecha) ||
      a.horaInicio.localeCompare(b.horaInicio) ||
      a.idCancha.localeCompare(b.idCancha),
  );
