import React from "react";
import { Check } from "lucide-react";
import { ALTO_TARJETA_GRILLA } from "../utils/canchasPanel";
import type { MarcaDeCelda } from "../utils/seleccionGrilla";

interface CeldaLibreSeleccionableProps {
  /** Nombre de la cancha, para el nombre accesible. */
  cancha: string;
  /** "18:00", para el nombre accesible. */
  hora: string;
  marca: MarcaDeCelda;
  fila: number;
  columna: number;
  /** `porTeclado` es verdadero con `Enter` o `Espacio` (un clic de ratón o de dedo trae `detail` mayor que 0). */
  onElegir: (porTeclado: boolean) => void;
  /** El puntero entra en la celda o recibe el foco: el rectángulo se actualiza antes de completar. */
  onMover: () => void;
}

/**
 * Celda "Libre" dentro del modo "Bloquear turnos" (ADM-048, ADM-049): un botón nativo, así se recorre con
 * `Tab` y se elige con `Enter` o `Espacio`. Incluida se ve con anillo y un check (no depende del color).
 */
export const CeldaLibreSeleccionable: React.FC<CeldaLibreSeleccionableProps> = ({
  cancha,
  hora,
  marca,
  fila,
  columna,
  onElegir,
  onMover,
}) => (
  <button
    type="button"
    aria-pressed={marca === "incluida"}
    aria-label={`Libre, ${cancha}, ${hora} hs`}
    data-fila={fila}
    data-columna={columna}
    onClick={(evento) => onElegir(evento.detail === 0)}
    onPointerEnter={onMover}
    onFocus={onMover}
    style={{ height: ALTO_TARJETA_GRILLA }}
    className={`touch-none select-none flex w-full min-w-0 items-center justify-center gap-1 overflow-hidden rounded-lg border border-dashed border-slate-700 text-[10px] font-medium text-slate-300 transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
      marca === "incluida" ? "bg-emerald-500/10 ring-2 ring-emerald-400" : ""
    }`}
  >
    {marca === "incluida" && <Check className="size-3.5 shrink-0" aria-hidden="true" />}
    Libre
  </button>
);
