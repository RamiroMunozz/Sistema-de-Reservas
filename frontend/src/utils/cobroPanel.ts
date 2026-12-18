import type {
  CobroReservaAdmin,
  EstadoAgenda,
  EstadoSena,
  MedioCobro,
} from "../types/index.js";
import { horaDelNegocio } from "./horaNegocio";

/** Monto con el formato del panel: `$28.000`. */
export const formatearMonto = (monto: number): string =>
  `$${monto.toLocaleString("es-AR")}`;

/** Neto con el signo adelante ("-$1.500") en lugar de "$-1.500"; puede ser negativo por devoluciones (ADM-032). */
export const formatearNeto = (neto: number): string =>
  neto < 0 ? `-${formatearMonto(-neto)}` : formatearMonto(neto);

/** Rótulo de cada medio de cobro (ADM-025). */
export const ETIQUETAS_MEDIO_COBRO: Record<MedioCobro, string> = {
  EFECTIVO: "Efectivo",
  MERCADOPAGO: "Mercado Pago",
};

/** Orden en que se ofrecen los medios al registrar el cobro. */
export const MEDIOS_COBRO: MedioCobro[] = ["EFECTIVO", "MERCADOPAGO"];

/** Medio de cobro final, o "Sin registrar" cuando no hay ninguno (ADM-025). */
export const etiquetaMedioFinal = (medio: MedioCobro | null): string =>
  medio ? ETIQUETAS_MEDIO_COBRO[medio] : "Sin registrar";

/** Solo las reservas confirmadas o jugadas muestran y admiten el cobro (ADM-025, PAG-030); un bloqueo nunca. */
export const muestraCobro = (estado: EstadoAgenda): boolean =>
  estado === "CONFIRMED" || estado === "COMPLETED";

/** "Registrar cobro": estado cobrable, sin cobro en el lugar y con saldo pendiente (PAG-030). */
export const puedeRegistrarCobro = (
  estado: EstadoAgenda,
  cobro: CobroReservaAdmin,
): boolean =>
  muestraCobro(estado) &&
  cobro.medioCobroLugar === null &&
  cobro.saldoPendiente > 0;

/** Cambiar el medio y borrar: estado cobrable con un cobro en el lugar (PAG-031). */
export const puedeCorregirCobro = (
  estado: EstadoAgenda,
  cobro: CobroReservaAdmin,
): boolean => muestraCobro(estado) && cobro.medioCobroLugar !== null;

/** El otro medio, para cambiar el registrado (PAG-031). */
export const otroMedio = (medio: MedioCobro): MedioCobro =>
  medio === "EFECTIVO" ? "MERCADOPAGO" : "EFECTIVO";

/** Confirmación antes de borrar el cobro (ADM-025). */
export const textoConfirmacionBorrarCobro = (medio: MedioCobro): string =>
  `¿Borrar el cobro en ${ETIQUETAS_MEDIO_COBRO[medio]}? La reserva vuelve a tener el saldo pendiente.`;

/**
 * Estado de la seña que muestra el panel. Decisión de la 7.3: con un cobro en el
 * lugar registrado, una seña pendiente se muestra como cobrada en el lugar; la API
 * sigue informando `depositStatus` sin cambios (PAG-023).
 */
export type EstadoSenaPanel = EstadoSena | "COBRADO_EN_LUGAR";

export const estadoSenaPanel = (
  depositStatus: EstadoSena | null | undefined,
  medioCobroLugar: MedioCobro | null | undefined,
): EstadoSenaPanel | null => {
  if (!depositStatus) return null;
  if (depositStatus === "PENDING" && medioCobroLugar) return "COBRADO_EN_LUGAR";
  return depositStatus;
};

/** Reemplaza una reserva de la lista con la vista devuelta por el servidor. */
export const reemplazarReserva = <T extends { id: string }>(
  reservas: T[],
  actualizada: T,
): T[] =>
  reservas.map((reserva) =>
    reserva.id === actualizada.id ? { ...reserva, ...actualizada } : reserva,
  );

const dosDigitos = (valor: number): string => String(valor).padStart(2, "0");

/**
 * Fecha y hora de Buenos Aires de un instante real (`cobradoEnLugarEn`):
 * `dd/mm/aaaa HH:MM hs`. No depende de la zona horaria del navegador.
 */
export const formatearInstanteDelNegocio = (iso: string): string => {
  const hora = horaDelNegocio(new Date(iso));
  return `${dosDigitos(hora.getUTCDate())}/${dosDigitos(hora.getUTCMonth() + 1)}/${hora.getUTCFullYear()} ${dosDigitos(hora.getUTCHours())}:${dosDigitos(hora.getUTCMinutes())} hs`;
};

export type TonoResumenCobro = "pendiente" | "saldo" | "pagada";

export interface ResumenDeCobro {
  texto: string;
  tono: TonoResumenCobro;
}

/**
 * Chip de cobro de una línea (ADM-025): no muestra el medio ni la fecha del cobro,
 * eso está en el detalle (ADM-045). `null` en los estados que la agenda no muestra
 * (`CANCELLED` y `EXPIRED`).
 */
export const resumenDeCobro = (
  estado: EstadoAgenda,
  cobro: Pick<CobroReservaAdmin, "cobradoOnline" | "saldoPendiente">,
): ResumenDeCobro | null => {
  if (estado === "PENDING") {
    return { texto: "Pendiente de pago", tono: "pendiente" };
  }
  if (!muestraCobro(estado)) return null;
  if (cobro.saldoPendiente <= 0) return { texto: "Pagada", tono: "pagada" };
  if (cobro.cobradoOnline > 0) {
    return {
      texto: `Seña ${formatearMonto(cobro.cobradoOnline)} · Saldo ${formatearMonto(cobro.saldoPendiente)}`,
      tono: "saldo",
    };
  }
  return { texto: `Saldo ${formatearMonto(cobro.saldoPendiente)}`, tono: "saldo" };
};

/** Colores del chip de cobro sobre `bg-slate-900`; siempre va con texto, nunca solo color. */
export const CLASES_RESUMEN_COBRO: Record<TonoResumenCobro, string> = {
  pendiente: "bg-amber-500/20 text-amber-300",
  saldo: "bg-sky-500/20 text-sky-300",
  pagada: "bg-emerald-500/20 text-emerald-300",
};
