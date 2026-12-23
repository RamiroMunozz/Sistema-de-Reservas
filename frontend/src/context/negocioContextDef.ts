import { createContext } from "react";
import type {
  NegocioDelDueno,
  NegocioDeLaPantalla,
  NegocioVisible,
} from "../types/index";
import type { EstadoNegocioDelDueno } from "../utils/negocioActual";
import type { IdTema } from "../utils/tema";

export interface NegocioContextType {
  /** Lo que muestra la barra; `null` es la marca (NEG-029). */
  negocioMostrado: NegocioVisible | null;
  /** Destino de "Turnos Disponibles", del logo y de `/`; `null` mientras no se puede decidir. */
  destinoTurnos: string | null;
  negocioDelDueno: EstadoNegocioDelDueno;
  recargarNegocioDelDueno: () => void;
  actualizarNegocioDelDueno: (datos: NegocioDelDueno) => void;
  /**
   * Cada página informa el negocio de su ruta; `null` es inexistente o inactivo y `"error"`,
   * una falla de red o del servidor.
   */
  informarNegocioDeLaPantalla: (
    ruta: string,
    negocio: NegocioDeLaPantalla | null | "error",
  ) => void;
  /** Tema aplicado a la pantalla actual (ADM-059). */
  temaVigente: IdTema;
}

export const NegocioContext = createContext<NegocioContextType | undefined>(
  undefined,
);
