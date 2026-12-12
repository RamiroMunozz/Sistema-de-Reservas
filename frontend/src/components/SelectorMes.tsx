import { ChevronLeft, ChevronRight } from "lucide-react";
import { desplazarMes, etiquetaDelMes } from "../utils/meses";

interface SelectorMesProps {
  /** Mes mostrado, en formato `YYYY-MM`. */
  mes: string;
  onCambio: (mes: string) => void;
  /** Último mes al que se puede avanzar; el botón siguiente se deshabilita en él. */
  maximo?: string;
  deshabilitado?: boolean;
}

const CLASE_BOTON =
  "p-1.5 rounded-lg border border-slate-800 bg-slate-950 text-slate-300 hover:text-white hover:border-slate-600 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:text-slate-300 disabled:hover:border-slate-800 focus:outline-none focus:border-emerald-500";

/** Flechas y etiqueta para recorrer meses (ADM-031). */
export default function SelectorMes({
  mes,
  onCambio,
  maximo,
  deshabilitado = false,
}: SelectorMesProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Mes anterior"
        onClick={() => onCambio(desplazarMes(mes, -1))}
        disabled={deshabilitado}
        className={CLASE_BOTON}
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <span
        aria-live="polite"
        className="min-w-36 text-center text-sm font-medium capitalize text-white"
      >
        {etiquetaDelMes(mes)}
      </span>
      <button
        type="button"
        aria-label="Mes siguiente"
        onClick={() => onCambio(desplazarMes(mes, 1))}
        disabled={deshabilitado || mes === maximo}
        className={CLASE_BOTON}
      >
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}
