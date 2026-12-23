/**
 * Estilos de estado del sistema de temas (ADM-013 y ADM-060). Módulo puro: sin React.
 * Las clases van completas y literales: Tailwind solo detecta lo que ve escrito.
 */
import type { BookingStatus, EstadoAgenda } from "../types/index.js";
import type { EstadoSenaPanel, TonoResumenCobro } from "./cobroPanel";
import type { EtiquetaDePago } from "./filtroEstadoPago";

export type TonoEstado =
  | "exito"
  | "aviso"
  | "error"
  | "info"
  | "bloqueo"
  | "devuelto"
  | "neutro";

/** ADM-013: tono de cada estado de reserva; el bloqueo solo aparece en la grilla del dueño. */
export const TONO_ESTADO_RESERVA: Record<EstadoAgenda, TonoEstado> = {
  PENDING: "aviso",
  CONFIRMED: "exito",
  CANCELLED: "error",
  COMPLETED: "info",
  EXPIRED: "neutro",
  BLOCKED: "bloqueo",
};

/** ADM-060: tono de la seña del historial del dueño. */
export const TONO_SENA: Record<EstadoSenaPanel, TonoEstado> = {
  PENDING: "aviso",
  PAID: "exito",
  COBRADO_EN_LUGAR: "exito",
  REFUNDED: "devuelto",
};

/** ADM-060: tono del chip de cobro de la tarjeta y del resumen del detalle. */
export const TONO_RESUMEN_COBRO: Record<TonoResumenCobro, TonoEstado> = {
  pendiente: "aviso",
  saldo: "info",
  pagada: "exito",
};

/** La insignia "Invitado" es un atributo de la reserva, no un estado: va en neutro. */
export const TONO_INVITADO: TonoEstado = "neutro";

// Línea fina de 2 px y palabra, sin fondo (ADM-060). Quien la usa no agrega radio ni relleno horizontal:
// con radio, la línea izquierda se dibuja curva.
const INSIGNIA: Record<TonoEstado, string> = {
  exito: "border-l-2 border-exito bg-transparent pl-1.5 text-exito",
  aviso: "border-l-2 border-aviso bg-transparent pl-1.5 text-aviso",
  error: "border-l-2 border-error bg-transparent pl-1.5 text-error",
  info: "border-l-2 border-info bg-transparent pl-1.5 text-info",
  bloqueo: "border-l-2 border-bloqueo bg-transparent pl-1.5 text-bloqueo",
  devuelto: "border-l-2 border-devuelto bg-transparent pl-1.5 text-devuelto",
  neutro: "border-l-2 border-neutro bg-transparent pl-1.5 text-neutro",
};

const ICONO: Record<TonoEstado, string> = {
  exito: "border border-borde bg-transparent text-exito",
  aviso: "border border-borde bg-transparent text-aviso",
  error: "border border-borde bg-transparent text-error",
  info: "border border-borde bg-transparent text-info",
  bloqueo: "border border-borde bg-transparent text-bloqueo",
  devuelto: "border border-borde bg-transparent text-devuelto",
  neutro: "border border-borde bg-transparent text-neutro",
};

const AVISO: Record<TonoEstado, string> = {
  exito: "border border-exito bg-superficie text-exito",
  aviso: "border border-aviso bg-superficie text-aviso",
  error: "border border-error bg-superficie text-error",
  info: "border border-info bg-superficie text-info",
  bloqueo: "border border-bloqueo bg-superficie text-bloqueo",
  devuelto: "border border-devuelto bg-superficie text-devuelto",
  neutro: "border border-neutro bg-superficie text-neutro",
};

/**
 * ADM-013 y ADM-063: fondo y borde de la tarjeta de una reserva, en la grilla y en las listas. Cada
 * tema define colores propios y opacos por estado (`--tema-tarjeta-*` en `index.css`), medidos por
 * `scripts/contraste.mjs`.
 */
const TARJETA: Partial<Record<EstadoAgenda, string>> = {
  PENDING: "border-tarjeta-pendiente-borde bg-tarjeta-pendiente",
  CONFIRMED: "border-tarjeta-confirmada-borde bg-tarjeta-confirmada",
  COMPLETED: "border-tarjeta-jugada-borde bg-tarjeta-jugada",
  CANCELLED: "border-tarjeta-cancelada-borde bg-tarjeta-cancelada",
  EXPIRED: "border-tarjeta-vencida-borde bg-tarjeta-vencida",
};

export const clasesTarjetaReserva = (estado: EstadoAgenda): string =>
  TARJETA[estado] ?? "border-borde bg-superficie";

// Etiqueta de pago rellena (ADM-013). El anillo de la opción elegida usa el color del texto: el borde
// coincide con el fondo en casi todos los temas y no se vería.
const PAGO: Record<EtiquetaDePago, { etiqueta: string; borde: string; punto: string; anillo: string }> = {
  PAGADAS: {
    etiqueta: "border-pago-pagada-borde bg-pago-pagada text-pago-pagada-texto",
    borde: "border-pago-pagada-borde",
    punto: "bg-pago-pagada-borde",
    anillo: "inset-ring inset-ring-pago-pagada-texto",
  },
  CON_SALDO: {
    etiqueta: "border-pago-saldo-borde bg-pago-saldo text-pago-saldo-texto",
    borde: "border-pago-saldo-borde",
    punto: "border border-pago-saldo-borde bg-pago-saldo",
    anillo: "inset-ring inset-ring-pago-saldo-texto",
  },
  DEVOLUCION_PENDIENTE: {
    etiqueta: "border-pago-devolucion-borde bg-pago-devolucion text-pago-devolucion-texto",
    borde: "border-pago-devolucion-borde",
    punto: "bg-pago-devolucion-borde",
    anillo: "inset-ring inset-ring-pago-devolucion-texto",
  },
};

/** Fondo, borde y texto de una etiqueta de pago; la forma y la tipografía las pone quien la usa. */
export const clasesEtiquetaDePago = (pago: EtiquetaDePago): string => PAGO[pago].etiqueta;

// Botón de filtro de un estado: borde y punto del color de su tarjeta. Elegido, suma el fondo de la
// tarjeta y un anillo interior (`inset-ring`, independiente del anillo de foco).
const FILTRO_DE_ESTADO: Record<BookingStatus, { borde: string; punto: string; anillo: string }> = {
  PENDING: {
    borde: "border-tarjeta-pendiente-borde",
    punto: "bg-tarjeta-pendiente-borde",
    anillo: "inset-ring inset-ring-tarjeta-pendiente-borde",
  },
  CONFIRMED: {
    borde: "border-tarjeta-confirmada-borde",
    punto: "bg-tarjeta-confirmada-borde",
    anillo: "inset-ring inset-ring-tarjeta-confirmada-borde",
  },
  COMPLETED: {
    borde: "border-tarjeta-jugada-borde",
    punto: "bg-tarjeta-jugada-borde",
    anillo: "inset-ring inset-ring-tarjeta-jugada-borde",
  },
  CANCELLED: {
    borde: "border-tarjeta-cancelada-borde",
    punto: "bg-tarjeta-cancelada-borde",
    anillo: "inset-ring inset-ring-tarjeta-cancelada-borde",
  },
  EXPIRED: {
    borde: "border-tarjeta-vencida-borde",
    punto: "bg-tarjeta-vencida-borde",
    anillo: "inset-ring inset-ring-tarjeta-vencida-borde",
  },
};

/** Lo que da color a un botón de filtro: un estado de reserva o una situación de pago. */
export type ColorDeFiltro = BookingStatus | EtiquetaDePago;

const esPago = (color: ColorDeFiltro): color is EtiquetaDePago => color in PAGO;

/**
 * ADM-064 y RES-046: colores de un botón de filtro. Con `color` nulo (una opción que no es un
 * estado ni un pago) la selección se marca con el acento.
 */
export const clasesBotonDeFiltro = (
  color: ColorDeFiltro | null,
  elegido: boolean,
): string => {
  if (color === null) {
    return elegido
      ? "bg-acento border-acento text-sobre-acento"
      : "bg-fondo border-borde-fuerte text-texto-suave hover:text-texto-fuerte";
  }
  const { borde, anillo } = esPago(color) ? PAGO[color] : FILTRO_DE_ESTADO[color];
  if (!elegido) return `bg-fondo ${borde} text-texto-suave hover:text-texto-fuerte`;
  return esPago(color)
    ? `${clasesEtiquetaDePago(color)} ${anillo}`
    : `${clasesTarjetaReserva(color)} ${anillo} text-texto-fuerte`;
};

/** Punto del color del estado o del pago en un botón de filtro sin elegir. */
export const clasesPuntoDeFiltro = (color: ColorDeFiltro): string =>
  esPago(color) ? PAGO[color].punto : FILTRO_DE_ESTADO[color].punto;

/** Recuadro del icono de una tarjeta de estadística (ADM-060). */
export const clasesIcono = (tono: TonoEstado): string => ICONO[tono];

/** Línea y color de una insignia de estado; la tipografía y el relleno vertical los pone quien la usa. */
export const clasesInsignia = (tono: TonoEstado): string => INSIGNIA[tono];

/** Caja de aviso (errores y confirmaciones). La tipografía y el relleno los pone quien la usa. */
export const clasesAviso = (tono: TonoEstado): string => AVISO[tono];
