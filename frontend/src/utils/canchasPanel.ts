import type {
  CambiosCancha,
  CanchaAdmin,
  ComplejoAdmin,
  Court,
  DatosCancha,
  VistaHorario,
} from "../types/index.js";
import type { ValoresFormularioCancha } from "../components/FormularioCancha";
import { errorDeDeporte, normalizarDeporte } from "./deporte";

interface ReservaConCancha {
  courtId?: string;
  court?: { id?: string };
}

// Mismos límites que valida el backend (CAN-009).
export const LARGO_MINIMO_NOMBRE_CANCHA = 3;
export const LARGO_MAXIMO_NOMBRE_CANCHA = 100;
export const PRECIO_MINIMO_CANCHA = 1;
export const PRECIO_MAXIMO_CANCHA = 99_999_999.99;
const PRECIO_CON_HASTA_DOS_DECIMALES = /^\d+(\.\d{1,2})?$/;

// Medidas de la grilla del día: todas las canchas comparten el mismo ancho (ADM-012).
export const ANCHO_COLUMNA_HORARIO = 96;
export const ANCHO_MINIMO_CANCHA = 200;
// Alto de la tarjeta y del marcador "Libre" o "No disponible" (ADM-044): la fila mide
// ALTO_TARJETA_GRILLA + 2 × RELLENO_CELDA_GRILLA + 1 de borde = 113 px, ocupe lo que ocupe.
export const ALTO_TARJETA_GRILLA = 96;
export const RELLENO_CELDA_GRILLA = 8;

/** Ancho mínimo de la grilla: bajo ese ancho se desplaza en horizontal. */
export const anchoMinimoDeLaGrilla = (cantidad: number): number =>
  ANCHO_COLUMNA_HORARIO + cantidad * ANCHO_MINIMO_CANCHA;

/** Opción del selector de cancha del historial (ADM-013). */
export interface OpcionCancha {
  id: string;
  /** "Cancha 1", "Cancha 1 · Complejo Norte" (varios complejos) y " (inactiva)". */
  etiqueta: string;
}

/**
 * Opciones del selector de cancha: todas las canchas del negocio, en el orden del listado, con el
 * complejo si el negocio tiene más de uno y el rótulo "(inactiva)" donde corresponde (ADM-013).
 */
export const opcionesDeCancha = (complejos: ComplejoAdmin[]): OpcionCancha[] => {
  const conComplejo = complejos.length > 1;
  return complejos.flatMap((complejo) =>
    complejo.courts.map((cancha) => ({
      id: cancha.id,
      etiqueta:
        `${cancha.name}${conComplejo ? ` · ${complejo.name}` : ""}` +
        `${cancha.isActive ? "" : " (inactiva)"}`,
    })),
  );
};

/** Las únicas canchas que se ofrecen para reservar (ADM-012). */
export const canchasActivas = (canchas: CanchaAdmin[]): CanchaAdmin[] =>
  canchas.filter((cancha) => cancha.isActive);

/**
 * Columnas de la grilla del día: las canchas activas y las inactivas con alguna
 * reserva ese día (ADM-012). La agenda ya no trae canceladas ni vencidas.
 */
export const columnasDeLaGrilla = (
  canchas: CanchaAdmin[],
  reservasDelDia: ReadonlyArray<ReservaConCancha>,
): CanchaAdmin[] =>
  canchas.filter(
    (cancha) =>
      cancha.isActive ||
      reservasDelDia.some(
        (reserva) => (reserva.courtId || reserva.court?.id) === cancha.id,
      ),
  );

/**
 * Aplica la cancha devuelta por el servidor: la ubica en su complejo, ordenada
 * por nombre. La respuesta no trae `reservasFuturas` ni `schedules`, así que se
 * conservan los anteriores (CAN-019, ADM-046).
 */
export const reemplazarCancha = (
  complejos: ComplejoAdmin[],
  cancha: Court,
): ComplejoAdmin[] => {
  const anterior = complejos
    .flatMap((complejo) => complejo.courts)
    .find((existente) => existente.id === cancha.id);
  const reservasFuturas = anterior?.reservasFuturas ?? 0;
  const schedules = anterior?.schedules ?? [];

  return complejos.map((complejo) => {
    const otras = complejo.courts.filter((c) => c.id !== cancha.id);
    return {
      ...complejo,
      courts:
        complejo.id === cancha.complexId
          ? [...otras, { ...cancha, reservasFuturas, schedules }].sort((a, b) =>
              a.name.localeCompare(b.name, "es"),
            )
          : otras,
    };
  });
};

/**
 * Aplica la respuesta del `PUT` de horarios (ADM-047): reemplaza `schedules` de la cancha y conserva
 * el resto, incluido `reservasFuturas`.
 */
export const reemplazarHorarios = (
  complejos: ComplejoAdmin[],
  idCancha: string,
  schedules: VistaHorario[],
): ComplejoAdmin[] =>
  complejos.map((complejo) => ({
    ...complejo,
    courts: complejo.courts.map((cancha) =>
      cancha.id === idCancha ? { ...cancha, schedules } : cancha,
    ),
  }));

/** Confirmación de la desactivación: dice cuántas reservas conserva, también 0 (CAN-019). */
export const textoConfirmacionDesactivar = (
  nombre: string,
  reservasFuturas: number,
): string => {
  const detalle =
    reservasFuturas === 0
      ? "No tiene reservas futuras."
      : reservasFuturas === 1
        ? "Tiene 1 reserva futura, que se mantiene."
        : `Tiene ${reservasFuturas} reservas futuras, que se mantienen.`;
  return `¿Desactivar "${nombre}"? ${detalle} No se podrán hacer reservas nuevas.`;
};

/**
 * Valida el formulario antes de enviarlo (CAN-014). El backend sigue siendo la
 * autoridad: esto solo evita pedidos que ya se sabe que va a rechazar.
 */
export const validarFormularioCancha = (
  valores: ValoresFormularioCancha,
): { ok: true; datos: DatosCancha } | { ok: false; mensaje: string } => {
  const name = valores.name.trim();
  if (
    name.length < LARGO_MINIMO_NOMBRE_CANCHA ||
    name.length > LARGO_MAXIMO_NOMBRE_CANCHA
  ) {
    return {
      ok: false,
      mensaje: `El nombre debe tener entre ${LARGO_MINIMO_NOMBRE_CANCHA} y ${LARGO_MAXIMO_NOMBRE_CANCHA} caracteres.`,
    };
  }

  const sport = normalizarDeporte(valores.sport);
  // El campo vacío lo frena antes el `required`; aquí llega, por ejemplo, con solo espacios.
  const mensajeDeporte =
    sport === "" ? "Falta el deporte de la cancha." : errorDeDeporte(sport);
  if (mensajeDeporte !== null) {
    return { ok: false, mensaje: mensajeDeporte };
  }

  const pricePerSlot = Number(valores.precio);
  if (
    !PRECIO_CON_HASTA_DOS_DECIMALES.test(valores.precio) ||
    pricePerSlot < PRECIO_MINIMO_CANCHA ||
    pricePerSlot > PRECIO_MAXIMO_CANCHA
  ) {
    return {
      ok: false,
      mensaje: `El precio debe estar entre ${PRECIO_MINIMO_CANCHA} y ${PRECIO_MAXIMO_CANCHA}, con dos decimales como máximo.`,
    };
  }

  return {
    ok: true,
    datos: {
      complexId: valores.complexId,
      name,
      sport,
      surface: valores.surface,
      pricePerSlot,
      isIndoor: valores.isIndoor,
    },
  };
};

/**
 * Campos que la edición cambió respecto de la cancha con la que se abrió el
 * formulario (CAN-018). Nunca incluye `isActive`. El nombre se compara recortado
 * para que guardar sin tocar nada no envíe un pedido.
 */
export const cambiosDeCancha = (
  original: CanchaAdmin,
  datos: DatosCancha,
): CambiosCancha => {
  const cambios: CambiosCancha = {};
  if (datos.complexId !== original.complexId) {
    cambios.complexId = datos.complexId;
  }
  if (datos.name !== original.name.trim()) cambios.name = datos.name;
  // Escribir el mismo deporte de otra forma no es un cambio (CAN-018).
  if (normalizarDeporte(datos.sport) !== normalizarDeporte(original.sport)) {
    cambios.sport = datos.sport;
  }
  if (datos.surface !== original.surface) cambios.surface = datos.surface;
  // La API devuelve el precio como texto (Decimal).
  if (datos.pricePerSlot !== Number(original.pricePerSlot)) {
    cambios.pricePerSlot = datos.pricePerSlot;
  }
  if (datos.isIndoor !== original.isIndoor) cambios.isIndoor = datos.isIndoor;
  return cambios;
};
