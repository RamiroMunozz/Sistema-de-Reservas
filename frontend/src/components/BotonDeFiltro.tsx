import { Check } from "lucide-react";
import type { BookingStatus } from "../types/index.js";
import {
  clasesBotonDeFiltro,
  clasesPuntoDeFiltro,
} from "../utils/estilosEstado";
import type { EtiquetaDePago } from "../utils/filtroEstadoPago";

interface BotonDeFiltroProps {
  rotulo: string;
  /** Estado que la opción nombra; sin él ni `pago`, la opción no lleva color. */
  estado?: BookingStatus;
  /** Situación de pago que la opción nombra. */
  pago?: EtiquetaDePago;
  elegido: boolean;
  onElegir: () => void;
}

/** Opción de un filtro de selección única (ADM-064 y RES-046). */
export const BotonDeFiltro = ({
  rotulo,
  estado,
  pago,
  elegido,
  onElegir,
}: BotonDeFiltroProps) => {
  const color = estado ?? pago ?? null;
  return (
    <button
      type="button"
      aria-pressed={elegido}
      onClick={onElegir}
      className={`inline-flex min-h-11 items-center justify-center gap-1.5 px-4 rounded-control border text-sm font-medium motion-safe:transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-acento ${clasesBotonDeFiltro(color, elegido)}`}
    >
      {color && (
        // Punto y tilde ocupan el mismo hueco: el botón no cambia de ancho al elegirse.
        <span aria-hidden="true" className="flex size-3.5 items-center justify-center">
          {elegido ? (
            <Check className="size-3.5" />
          ) : (
            <span className={`size-2.5 rounded-full ${clasesPuntoDeFiltro(color)}`} />
          )}
        </span>
      )}
      {rotulo}
    </button>
  );
};
