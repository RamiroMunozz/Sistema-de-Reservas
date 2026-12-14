import type { OcupacionPorFecha, RecaudacionPorFecha } from "../types/index.js";
import { porcentajeDe } from "./graficos";
import { desplazarMes, rangoDelMes } from "./meses";

const formateadorDeNombreDeMes = new Intl.DateTimeFormat("es-AR", {
  month: "long",
  timeZone: "UTC",
});

/** Nombre del mes sin año, por ejemplo "noviembre". */
const nombreDelMes = (mes: string): string => {
  const [anio, numero] = mes.split("-").map(Number);
  return formateadorDeNombreDeMes.format(new Date(Date.UTC(anio, numero - 1, 1)));
};

export interface PeriodoDeComparacion {
  /** Primer día del período de comparación, `YYYY-MM-DD`. */
  inicio: string;
  /** Último día del período de comparación, `YYYY-MM-DD`. */
  fin: string;
  /** Texto del rótulo, por ejemplo "vs. noviembre" o "vs. 1 al 12 de noviembre". */
  rotulo: string;
  /** El mismo texto sin "vs.", para el nombre accesible: "noviembre". */
  descripcion: string;
  /** Hasta qué día del mes mostrado se suma el valor actual; `null` si se muestra el mes completo. */
  diaActual: number | null;
}

/**
 * Período del mes anterior contra el que se compara el mes mostrado (ADM-040). `hoy` es la fecha del
 * negocio (`YYYY-MM-DD`). Un mes pasado o futuro se compara con el mes anterior completo; el mes en
 * curso, solo con los mismos días (del 1 al día de hoy, recortado al último día del mes anterior).
 */
export const periodoDeComparacion = (
  mes: string,
  hoy: string,
): PeriodoDeComparacion => {
  const anterior = desplazarMes(mes, -1);
  const { startDate, endDate } = rangoDelMes(anterior);
  if (mes !== hoy.slice(0, 7)) {
    const descripcion = nombreDelMes(anterior);
    return {
      inicio: startDate,
      fin: endDate,
      rotulo: `vs. ${descripcion}`,
      descripcion,
      diaActual: null,
    };
  }
  const diaDeHoy = Number(hoy.slice(8));
  const ultimoDia = Number(endDate.slice(8));
  const diaFinal = Math.min(diaDeHoy, ultimoDia);
  const descripcion = `1 al ${diaFinal} de ${nombreDelMes(anterior)}`;
  return {
    inicio: startDate,
    fin: `${anterior}-${String(diaFinal).padStart(2, "0")}`,
    rotulo: `vs. ${descripcion}`,
    descripcion,
    diaActual: diaDeHoy,
  };
};

export type SentidoDeVariacion = "mas" | "menos" | "igual";

export interface Variacion {
  sentido: SentidoDeVariacion;
  /** Diferencia absoluta con signo (en puntos porcentuales para la ocupación). */
  diferencia: number;
  /** Variación porcentual entera; solo si el valor anterior es mayor que 0. */
  porcentaje: number | null;
}

/** Variación contra el período anterior; `null` ("Sin datos para comparar") si no hay valor anterior o es 0 (ADM-040). */
export const variacion = (
  actual: number,
  anterior: number | null,
): Variacion | null => {
  if (anterior === null || anterior === 0) return null;
  const diferencia = actual - anterior;
  return {
    sentido: diferencia > 0 ? "mas" : diferencia < 0 ? "menos" : "igual",
    diferencia,
    porcentaje: anterior > 0 ? Math.round((diferencia / anterior) * 100) : null,
  };
};

/** Número con el signo adelante ("+5", "-3"); el cero queda sin signo. */
export const conSigno = (valor: number, formatear: (n: number) => string): string =>
  valor > 0 ? `+${formatear(valor)}` : valor < 0 ? `-${formatear(-valor)}` : formatear(0);

/** Suma `campo` de los elementos de `porDia` del día 1 al día `hastaDia` del mes (`null`: todos). */
export const sumarHasta = <T extends { fecha: string }>(
  porDia: T[],
  hastaDia: number | null,
  campo: (elemento: T) => number,
): number =>
  porDia
    .filter((d) => hastaDia === null || Number(d.fecha.slice(8)) <= hastaDia)
    .reduce((suma, d) => suma + campo(d), 0);

/** Ocupación entera de 0 a 100; `null` si no hay capacidad (ADM-040). */
export const porcentajeOcupacion = (
  minutosEnHorario: number,
  minutosOfrecidos: number,
): number | null => {
  const porcentaje = porcentajeDe(minutosEnHorario, minutosOfrecidos);
  return porcentaje === null ? null : Math.min(porcentaje, 100);
};

/** Tasa de cancelación: `cancelados / (turnos + cancelados)`; `null` si no hay ninguno. */
export const tasaDeCancelacion = (
  cancelados: number,
  turnos: number,
): number | null => porcentajeDe(cancelados, turnos + cancelados);

/** "N % del mes" del neto de un día; `null` si el neto del mes no es mayor que 0. */
export const porcentajeDelMes = (
  netoDelDia: number,
  netoDelMes: number,
): number | null =>
  netoDelMes > 0 ? Math.round((netoDelDia / netoDelMes) * 100) : null;

/** Cifras de un período para las tarjetas (suma de `porDia` de ambos pedidos). */
export interface CifrasDelPeriodo {
  neto: number;
  enLinea: number;
  enLugar: number;
  devuelto: number;
  turnos: number;
  minutosReservados: number;
  minutosEnHorario: number;
  minutosOfrecidos: number;
  cancelados: number;
}

/** Cifras del día 1 al día `hastaDia` (`null`: todo el período pedido). */
export const cifrasDelPeriodo = (
  recaudacion: RecaudacionPorFecha,
  ocupacion: OcupacionPorFecha,
  hastaDia: number | null,
): CifrasDelPeriodo => ({
  neto: sumarHasta(recaudacion.porDia, hastaDia, (d) => d.neto),
  enLinea: sumarHasta(recaudacion.porDia, hastaDia, (d) => d.enLinea),
  enLugar: sumarHasta(recaudacion.porDia, hastaDia, (d) => d.enLugar),
  devuelto: sumarHasta(recaudacion.porDia, hastaDia, (d) => d.devuelto),
  turnos: sumarHasta(ocupacion.porDia, hastaDia, (d) => d.turnos),
  minutosReservados: sumarHasta(ocupacion.porDia, hastaDia, (d) => d.minutosReservados),
  minutosEnHorario: sumarHasta(ocupacion.porDia, hastaDia, (d) => d.minutosEnHorario),
  minutosOfrecidos: sumarHasta(ocupacion.porDia, hastaDia, (d) => d.minutosOfrecidos),
  cancelados: sumarHasta(ocupacion.porDia, hastaDia, (d) => d.estados.cancelados),
});

/** Datos de un mes ya cargados; `clave` identifica el pedido para saber si siguen vigentes (ADM-043). */
export interface DatosDelTablero {
  clave: string;
  recaudacion: RecaudacionPorFecha;
  ocupacion: OcupacionPorFecha;
  /** Comparación opcional: `null` si el pedido falló (se muestra sin comparación, ADM-040). */
  comparacion: {
    recaudacion: RecaudacionPorFecha;
    ocupacion: OcupacionPorFecha;
  } | null;
}
