// Arrastre con Pointer Events para el modo "Bloquear turnos" (ADM-049, D19). El hook solo traduce el gesto
// a celdas de la grilla y llama a los callbacks; no conoce turnos ni reglas. Las posiciones y velocidades viven
// en `ref`s y todo `setState` del llamador ocurre en un manejador o en el cuadro de animación, nunca en el
// cuerpo de un efecto.
import { useEffect, useRef } from "react";
import type { PointerEvent as PointerEventDeReact, MouseEvent as MouseEventDeReact, RefObject } from "react";
import type { PuntoDeGrilla } from "../utils/seleccionGrilla";

/** Franja, en px, junto a cada borde del área de celdas donde el arrastre desplaza la grilla. */
const FRANJA_DE_DESPLAZAMIENTO = 48;
/** Velocidad máxima del desplazamiento automático, en px por cuadro. */
const VELOCIDAD_MAXIMA = 18;
/** Distancia mínima, en px, para considerar que el puntero se movió (el desplazamiento no arranca con un clic). */
const UMBRAL_DE_MOVIMIENTO = 6;

interface OpcionesDelArrastre {
  /** Contenedor con scroll de la grilla; su `thead` y su primera columna quedan fijos. */
  contenedorRef: RefObject<HTMLDivElement | null>;
  /** El modo está activo: con `false` el hook cancela cualquier arrastre y su bucle. */
  activo: boolean;
  /** El puntero pasó a otra celda durante el arrastre. */
  alCambiarCelda: (inicio: PuntoDeGrilla, actual: PuntoDeGrilla) => void;
  /** Se soltó el puntero tras salir de la celda inicial. */
  alCompletar: (inicio: PuntoDeGrilla, fin: PuntoDeGrilla) => void;
  /** Se soltó el puntero sin salir de la celda inicial: se trata como un clic (D18). */
  alClic: (punto: PuntoDeGrilla) => void;
  /** El gesto se canceló (`pointercancel` o pérdida de la captura) sin completar. */
  alCancelar: () => void;
}

export interface ManejadoresDelArrastre {
  onPointerDown: (evento: PointerEventDeReact<HTMLDivElement>) => void;
  onPointerMove: (evento: PointerEventDeReact<HTMLDivElement>) => void;
  onPointerUp: (evento: PointerEventDeReact<HTMLDivElement>) => void;
  onPointerCancel: () => void;
  onLostPointerCapture: () => void;
  onClickCapture: (evento: MouseEventDeReact<HTMLDivElement>) => void;
}

interface Gesto {
  pointerId: number;
  inicio: PuntoDeGrilla;
  ultima: PuntoDeGrilla;
  origenX: number;
  origenY: number;
  /** El puntero salió de la celda inicial. */
  salio: boolean;
  /** El puntero se alejó lo suficiente del punto de partida. */
  movido: boolean;
  x: number;
  y: number;
}

const celdaBajo = (x: number, y: number): PuntoDeGrilla | null => {
  const celda = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-fila]");
  if (!celda) return null;
  const fila = Number(celda.dataset.fila);
  const columna = Number(celda.dataset.columna);
  return Number.isInteger(fila) && Number.isInteger(columna) ? { fila, columna } : null;
};

/** Velocidad de un eje: 0 fuera de la franja y hasta `VELOCIDAD_MAXIMA` pegado al borde. */
const velocidadDelEje = (distanciaAlInicio: number, distanciaAlFin: number): number => {
  if (distanciaAlInicio < FRANJA_DE_DESPLAZAMIENTO) {
    return -VELOCIDAD_MAXIMA * (1 - Math.max(distanciaAlInicio, 0) / FRANJA_DE_DESPLAZAMIENTO);
  }
  if (distanciaAlFin < FRANJA_DE_DESPLAZAMIENTO) {
    return VELOCIDAD_MAXIMA * (1 - Math.max(distanciaAlFin, 0) / FRANJA_DE_DESPLAZAMIENTO);
  }
  return 0;
};

export const useArrastreSeleccion = ({
  contenedorRef,
  activo,
  alCambiarCelda,
  alCompletar,
  alClic,
  alCancelar,
}: OpcionesDelArrastre): ManejadoresDelArrastre => {
  const gesto = useRef<Gesto | null>(null);
  const velocidad = useRef({ x: 0, y: 0 });
  const cuadro = useRef<number | null>(null);
  const ignorarClic = useRef(false);
  // Los callbacks cierran sobre el estado del render; se guardan en un `ref` actualizado en un efecto.
  const callbacks = useRef({ alCambiarCelda, alCompletar, alClic, alCancelar });
  useEffect(() => {
    callbacks.current = { alCambiarCelda, alCompletar, alClic, alCancelar };
  });

  const detenerBucle = () => {
    if (cuadro.current !== null) cancelAnimationFrame(cuadro.current);
    cuadro.current = null;
    velocidad.current = { x: 0, y: 0 };
  };

  // Al salir del modo o desmontar: se corta el bucle y se olvida el gesto.
  useEffect(() => {
    if (!activo) return;
    return () => {
      if (cuadro.current !== null) cancelAnimationFrame(cuadro.current);
      cuadro.current = null;
      velocidad.current = { x: 0, y: 0 };
      gesto.current = null;
    };
  }, [activo]);

  const resolverCelda = () => {
    const actual = gesto.current;
    if (!actual) return;
    const celda = celdaBajo(actual.x, actual.y);
    if (!celda || (celda.fila === actual.ultima.fila && celda.columna === actual.ultima.columna)) return;
    actual.ultima = celda;
    if (celda.fila !== actual.inicio.fila || celda.columna !== actual.inicio.columna) actual.salio = true;
    callbacks.current.alCambiarCelda(actual.inicio, celda);
  };

  const cuadroDeAnimacion = () => {
    cuadro.current = null;
    const contenedor = contenedorRef.current;
    const { x, y } = velocidad.current;
    if (!gesto.current || !contenedor || (x === 0 && y === 0)) return;
    contenedor.scrollBy(x, y);
    resolverCelda();
    cuadro.current = requestAnimationFrame(cuadroDeAnimacion);
  };

  const actualizarVelocidad = () => {
    const contenedor = contenedorRef.current;
    const actual = gesto.current;
    if (!contenedor || !actual || !actual.movido) return;
    // Área visible de celdas: sin el encabezado fijo, la columna del horario ni las barras de desplazamiento.
    const caja = contenedor.getBoundingClientRect();
    const izquierda = caja.left + (contenedor.querySelector("thead th")?.getBoundingClientRect().width ?? 0);
    const arriba = caja.top + (contenedor.querySelector("thead")?.getBoundingClientRect().height ?? 0);
    const derecha = caja.left + contenedor.clientLeft + contenedor.clientWidth;
    const abajo = caja.top + contenedor.clientTop + contenedor.clientHeight;
    velocidad.current = {
      x: velocidadDelEje(actual.x - izquierda, derecha - actual.x),
      y: velocidadDelEje(actual.y - arriba, abajo - actual.y),
    };
    if ((velocidad.current.x !== 0 || velocidad.current.y !== 0) && cuadro.current === null) {
      cuadro.current = requestAnimationFrame(cuadroDeAnimacion);
    }
  };

  const terminar = () => {
    detenerBucle();
    gesto.current = null;
  };

  return {
    onPointerDown: (evento) => {
      if (!activo || !evento.isPrimary || evento.button !== 0) return;
      ignorarClic.current = false;
      const origen = evento.target instanceof Element ? evento.target.closest<HTMLElement>("[data-fila]") : null;
      if (!origen) return;
      const inicio = { fila: Number(origen.dataset.fila), columna: Number(origen.dataset.columna) };
      gesto.current = {
        pointerId: evento.pointerId,
        inicio,
        ultima: inicio,
        origenX: evento.clientX,
        origenY: evento.clientY,
        salio: false,
        movido: false,
        x: evento.clientX,
        y: evento.clientY,
      };
      evento.currentTarget.setPointerCapture(evento.pointerId);
    },
    onPointerMove: (evento) => {
      const actual = gesto.current;
      if (!activo || !actual || evento.pointerId !== actual.pointerId) return;
      actual.x = evento.clientX;
      actual.y = evento.clientY;
      if (
        !actual.movido &&
        Math.hypot(evento.clientX - actual.origenX, evento.clientY - actual.origenY) > UMBRAL_DE_MOVIMIENTO
      ) {
        actual.movido = true;
      }
      resolverCelda();
      actualizarVelocidad();
    },
    onPointerUp: (evento) => {
      const actual = gesto.current;
      if (!activo || !actual || evento.pointerId !== actual.pointerId) return;
      actual.x = evento.clientX;
      actual.y = evento.clientY;
      resolverCelda();
      const { inicio, ultima, salio } = actual;
      terminar();
      // Con la captura el `click` llega al contenedor y no al botón: este manejador ya lo resolvió.
      ignorarClic.current = true;
      if (salio) callbacks.current.alCompletar(inicio, ultima);
      else callbacks.current.alClic(inicio);
    },
    onPointerCancel: () => {
      const salio = gesto.current?.salio ?? false;
      terminar();
      if (salio) callbacks.current.alCancelar();
    },
    onLostPointerCapture: () => {
      // Tras `pointerup` el gesto ya se cerró; solo cuenta una pérdida de la captura en pleno arrastre.
      if (!gesto.current) return;
      const salio = gesto.current.salio;
      terminar();
      if (salio) callbacks.current.alCancelar();
    },
    onClickCapture: (evento) => {
      // Un clic de puntero ya resuelto en `pointerup` no debe contarse otra vez; el de teclado (detail 0) sí.
      if (ignorarClic.current && evento.detail > 0) {
        evento.stopPropagation();
        evento.preventDefault();
      }
      ignorarClic.current = false;
    },
  };
};
