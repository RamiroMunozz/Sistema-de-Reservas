import { createContext } from "react";
import type { NegocioDelDueno, NegocioVisible } from "../types/index";
import type { EstadoNegocioDelDueno } from "../utils/negocioActual";

export interface NegocioContextType {
  /** Lo que muestra la barra; `null` es la marca (NEG-029). */
  negocioMostrado: NegocioVisible | null;
  /** Destino de "Turnos Disponibles", del logo y de `/`; `null` mientras no se puede decidir. */
  destinoTurnos: string | null;
  negocioDelDueno: EstadoNegocioDelDueno;
  recargarNegocioDelDueno: () => void;
  actualizarNegocioDelDueno: (datos: NegocioDelDueno) => void;
  /** Cada página informa el negocio de su ruta; `null` es inexistente o inactivo. */
  informarNegocioDeLaPantalla: (
    ruta: string,
    negocio: NegocioVisible | null,
  ) => void;
}

export const NegocioContext = createContext<NegocioContextType | undefined>(
  undefined,
);
