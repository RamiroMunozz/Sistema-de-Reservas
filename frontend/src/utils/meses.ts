import { fechaDelNegocio } from "./horaNegocio";

/** Mes (`YYYY-MM`) del calendario del negocio en el instante real recibido. */
export const mesDelNegocio = (instante: Date): string =>
  fechaDelNegocio(instante).slice(0, 7);

const partesDelMes = (mes: string): { anio: number; mes: number } => {
  const [anio, numero] = mes.split("-").map(Number);
  return { anio, mes: numero };
};

/** Desplaza un mes `YYYY-MM` en `delta` meses, cambiando el año si hace falta. */
export const desplazarMes = (mes: string, delta: number): string => {
  const { anio, mes: numero } = partesDelMes(mes);
  const fecha = new Date(Date.UTC(anio, numero - 1 + delta, 1));
  const anioNuevo = fecha.getUTCFullYear();
  const mesNuevo = String(fecha.getUTCMonth() + 1).padStart(2, "0");
  return `${anioNuevo}-${mesNuevo}`;
};

/** Primer y último día (`YYYY-MM-DD`) del mes, con febrero bisiesto incluido. */
export const rangoDelMes = (
  mes: string,
): { startDate: string; endDate: string } => {
  const { anio, mes: numero } = partesDelMes(mes);
  // El día 0 del mes siguiente es el último día de este.
  const ultimoDia = new Date(Date.UTC(anio, numero, 0)).getUTCDate();
  return {
    startDate: `${mes}-01`,
    endDate: `${mes}-${String(ultimoDia).padStart(2, "0")}`,
  };
};

const formateadorDeFecha = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Etiqueta legible de un día `YYYY-MM-DD`, por ejemplo "sábado, 12 de diciembre de 2026", sin pasar por la zona del navegador. */
export const etiquetaDelDia = (fecha: string): string => {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return formateadorDeFecha.format(new Date(Date.UTC(anio, mes - 1, dia)));
};

const formateadorDeMes =new Intl.DateTimeFormat("es-AR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** Etiqueta legible del mes, por ejemplo "diciembre de 2026". */
export const etiquetaDelMes = (mes: string): string => {
  const { anio, mes: numero } = partesDelMes(mes);
  return formateadorDeMes.format(new Date(Date.UTC(anio, numero - 1, 1)));
};
