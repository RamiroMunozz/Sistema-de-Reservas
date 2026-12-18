// Selección de turnos libres en la grilla del día para el modo "Bloquear turnos" (ADM-049, D18).
// Todo es puro y sin DOM: las filas son índices sobre las filas visibles de la grilla y las columnas,
// índices sobre sus canchas; así "contiguas en el orden de la grilla" sale solo, también con filas de
// minutos mezclados. El ahora del negocio es hora de reloj con rótulo UTC, igual que los turnos.
import type { CeldaDeLaGrilla } from "./grillaDelDia";
import { textoDeMinutos } from "./horarios";
import type { MotivoOmision, ResultadoBloqueo, TurnoOmitido } from "../types";

/** Posición de una celda en la grilla visible (índices, no minutos ni ids). */
export interface PuntoDeGrilla {
  fila: number;
  columna: number;
}

export interface Rectangulo {
  filaDesde: number;
  filaHasta: number;
  columnaDesde: number;
  columnaHasta: number;
}

export type EstadoSeleccion =
  | { fase: "vacia" }
  | { fase: "inicioFijado"; inicio: PuntoDeGrilla; actual: PuntoDeGrilla }
  | { fase: "arrastrando"; inicio: PuntoDeGrilla; actual: PuntoDeGrilla }
  | { fase: "completa"; rectangulo: Rectangulo };

export interface TurnoSeleccionado {
  idCancha: string;
  /** "HH:MM", hora de reloj del negocio. */
  horaInicio: string;
}

export type MarcaDeCelda = "incluida" | "omitida" | "fuera";

export const SELECCION_VACIA: EstadoSeleccion = { fase: "vacia" };

export const rectanguloEntre = (a: PuntoDeGrilla, b: PuntoDeGrilla): Rectangulo => ({
  filaDesde: Math.min(a.fila, b.fila),
  filaHasta: Math.max(a.fila, b.fila),
  columnaDesde: Math.min(a.columna, b.columna),
  columnaHasta: Math.max(a.columna, b.columna),
});

/** Celda "Libre" cuyo turno todavía no empezó (inicio posterior al ahora del negocio). */
export const esSeleccionable = (celda: CeldaDeLaGrilla<unknown>, ahora: Date): boolean =>
  celda.tipo === "libre" && new Date(celda.turno.inicio).getTime() > ahora.getTime();

/** Rectángulo que se ve resaltado: el elegido o, con el inicio fijado, el que va hasta el puntero o el foco. */
export const rectanguloDeLaSeleccion = (estado: EstadoSeleccion): Rectangulo | null => {
  if (estado.fase === "vacia") return null;
  if (estado.fase === "completa") return estado.rectangulo;
  return rectanguloEntre(estado.inicio, estado.actual);
};

/**
 * "incluida" (celda "Libre" seleccionable dentro del rectángulo), "omitida" (cualquier otra celda dentro del
 * rectángulo) o "fuera".
 */
export const marcaDeCelda = (
  rectangulo: Rectangulo | null,
  punto: PuntoDeGrilla,
  seleccionable: boolean,
): MarcaDeCelda => {
  if (
    !rectangulo ||
    punto.fila < rectangulo.filaDesde ||
    punto.fila > rectangulo.filaHasta ||
    punto.columna < rectangulo.columnaDesde ||
    punto.columna > rectangulo.columnaHasta
  ) {
    return "fuera";
  }
  return seleccionable ? "incluida" : "omitida";
};

/** Turnos del rectángulo, fila por fila: solo las celdas que cumplen `seleccionable`. */
export const turnosDelRectangulo = (
  rectangulo: Rectangulo,
  filas: ReadonlyArray<number>,
  columnas: ReadonlyArray<{ id: string }>,
  seleccionable: (punto: PuntoDeGrilla) => boolean,
): TurnoSeleccionado[] => {
  const turnos: TurnoSeleccionado[] = [];
  for (let fila = rectangulo.filaDesde; fila <= rectangulo.filaHasta; fila++) {
    for (let columna = rectangulo.columnaDesde; columna <= rectangulo.columnaHasta; columna++) {
      const columnaDeLaGrilla = columnas[columna];
      const minutos = filas[fila];
      if (columnaDeLaGrilla && minutos !== undefined && seleccionable({ fila, columna })) {
        turnos.push({ idCancha: columnaDeLaGrilla.id, horaInicio: textoDeMinutos(minutos) });
      }
    }
  }
  return turnos;
};

export const textoDeCantidad = (cantidad: number): string =>
  cantidad === 1 ? "1 turno seleccionado" : `${cantidad} turnos seleccionados`;

const MOTIVOS_DE_OMISION: Record<MotivoOmision, string> = {
  OCUPADO_POR_RESERVA: "Reserva existente",
  OCUPADO_POR_BLOQUEO: "Bloqueo existente",
  FUERA_DE_HORARIO: "Fuera de horario",
  YA_INICIADO: "Ya empezó",
};

/** Línea de un turno omitido: "dd/mm/aaaa, HH:MM hs, <cancha>: <motivo>" (ADM-050). */
export const textoDeOmitido = (omitido: TurnoOmitido, nombreCancha: string): string => {
  const [anio, mes, dia] = omitido.fecha.split("-");
  return `${dia}/${mes}/${anio}, ${omitido.horaInicio} hs, ${nombreCancha}: ${MOTIVOS_DE_OMISION[omitido.motivo]}`;
};

/** Texto del botón de confirmación de la barra: "Bloquear 1 turno" o "Bloquear N turnos". */
export const textoDeBotonBloquear = (cantidad: number): string =>
  cantidad === 1 ? "Bloquear 1 turno" : `Bloquear ${cantidad} turnos`;

/** Vista previa: "Se bloquearán X turnos." (ADM-050). */
export const textoDeVistaPrevia = (aBloquear: number): string =>
  aBloquear === 1 ? "Se bloqueará 1 turno." : `Se bloquearán ${aBloquear} turnos.`;

/** Encabezado de la lista de omitidos de la vista previa. */
export const tituloDeOmitidosDeVistaPrevia = (omitidos: number): string =>
  omitidos === 1
    ? "No se bloqueará 1 turno porque ya está ocupado o fuera de horario:"
    : `No se bloquearán ${omitidos} turnos porque ya están ocupados o fuera de horario:`;

/** Resumen del aviso del panel tras crear el lote: lo creado y, si hubo, la lista de omitidos (una por línea). */
export const resumenDelBloqueo = (
  resultado: ResultadoBloqueo,
  nombreDeCancha: (idCancha: string) => string,
): string => {
  const creados = resultado.creados.length;
  const lineas = [creados === 1 ? "Se bloqueó 1 turno." : `Se bloquearon ${creados} turnos.`];
  const omitidos = resultado.omitidos.length;
  if (omitidos > 0) {
    lineas.push(
      omitidos === 1
        ? "Se omitió 1 turno ocupado o fuera de horario:"
        : `Se omitieron ${omitidos} turnos ocupados o fuera de horario:`,
    );
    for (const omitido of resultado.omitidos) {
      lineas.push(textoDeOmitido(omitido, nombreDeCancha(omitido.idCancha)));
    }
  }
  return lineas.join("\n");
};

export interface ResultadoDeElegir {
  estado: EstadoSeleccion;
  /** Se completó un rectángulo sin ningún turno libre: la selección vuelve a vacía y se avisa. */
  sinTurnos: boolean;
}

/**
 * Clic, toque sin arrastre, Shift+clic o `Enter`/`Espacio` sobre una celda "Libre". Con la selección vacía o
 * completa fija el inicio (una selección nueva reemplaza a la anterior); con el inicio fijado completa el
 * rectángulo (la misma celda dos veces da un solo turno). `cantidadDeTurnos` cuenta los turnos libres del
 * rectángulo.
 */
export const elegirCelda = (
  estado: EstadoSeleccion,
  punto: PuntoDeGrilla,
  cantidadDeTurnos: (rectangulo: Rectangulo) => number,
): ResultadoDeElegir => {
  if (estado.fase === "inicioFijado") {
    const rectangulo = rectanguloEntre(estado.inicio, punto);
    return cantidadDeTurnos(rectangulo) === 0
      ? { estado: SELECCION_VACIA, sinTurnos: true }
      : { estado: { fase: "completa", rectangulo }, sinTurnos: false };
  }
  if (estado.fase === "arrastrando") return { estado, sinTurnos: false };
  return { estado: { fase: "inicioFijado", inicio: punto, actual: punto }, sinTurnos: false };
};

/** Mover el puntero o el foco con el inicio fijado actualiza el rectángulo; si no cambia, devuelve el mismo estado. */
export const moverSobre = (estado: EstadoSeleccion, punto: PuntoDeGrilla): EstadoSeleccion => {
  if (estado.fase !== "inicioFijado" && estado.fase !== "arrastrando") return estado;
  if (estado.actual.fila === punto.fila && estado.actual.columna === punto.columna) return estado;
  return { ...estado, actual: punto };
};
