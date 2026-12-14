import { fechaDelNegocio } from "./horaNegocio";
import {
  etiquetaDelDia,
  etiquetaDelMes,
  mesDelNegocio,
  rangoDelMes,
} from "./meses";

/** Filtro de "Todas las reservas" (ADM-013): todo el historial, un día o un mes del turno. */
export type FiltroReservas =
  | { modo: "todas" }
  | { modo: "dia"; fecha: string }
  | { modo: "mes"; mes: string };

export type ModoFiltroReservas = FiltroReservas["modo"];

/** Filtro de la pestaña "Estadísticas" (ADM-039): un día o un mes, nunca "Todas". */
export type FiltroDePeriodo = Exclude<FiltroReservas, { modo: "todas" }>;

export const FILTRO_TODAS: FiltroReservas = { modo: "todas" };

/** Filtro de un modo con su valor inicial: el día o el mes actual del negocio. */
export const filtroInicialDelModo = (
  modo: ModoFiltroReservas,
  ahora: Date = new Date(),
): FiltroReservas => {
  if (modo === "dia") return { modo, fecha: fechaDelNegocio(ahora) };
  if (modo === "mes") return { modo, mes: mesDelNegocio(ahora) };
  return FILTRO_TODAS;
};

/** Parámetros de consulta de `GET /bookings/admin/all` (ADM-008); vacío en "Todas". */
export const consultaDelFiltro = (filtro: FiltroReservas): string => {
  if (filtro.modo === "dia") return `?date=${filtro.fecha}`;
  if (filtro.modo === "mes") return `?month=${filtro.mes}`;
  return "";
};

/** Mensaje de la lista vacía según el modo (ADM-013). */
export const mensajeSinReservas = (modo: ModoFiltroReservas): string => {
  if (modo === "dia") return "No hay reservas para este día.";
  if (modo === "mes") return "No hay reservas para este mes.";
  return "No hay reservas registradas en el sistema.";
};

/** Período de las estadísticas que acompañan al filtro (ADM-035); `null` en "Todas", donde no se muestran. */
export const periodoDelFiltro = (
  filtro: FiltroReservas,
): { inicio: string; fin: string; titulo: string } | null => {
  if (filtro.modo === "dia") {
    return {
      inicio: filtro.fecha,
      fin: filtro.fecha,
      titulo: `Resumen del día: ${etiquetaDelDia(filtro.fecha)}`,
    };
  }
  if (filtro.modo === "mes") {
    const { startDate, endDate } = rangoDelMes(filtro.mes);
    return {
      inicio: startDate,
      fin: endDate,
      titulo: `Resumen de ${etiquetaDelMes(filtro.mes)}`,
    };
  }
  return null;
};
