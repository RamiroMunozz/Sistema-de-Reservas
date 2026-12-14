import { useId } from "react";
import type { OpcionCancha } from "../utils/canchasPanel";

interface SelectorCanchaProps {
  /** Id de la cancha elegida; "" = todas las canchas. */
  valor: string;
  opciones: OpcionCancha[];
  onCambio: (idCancha: string) => void;
  /** Falló la carga de las canchas: el selector queda deshabilitado y se muestra el aviso. */
  sinLista: boolean;
}

/**
 * Selector de cancha del historial (ADM-013): "Todas las canchas" y cada cancha del negocio,
 * activa o inactiva. Es presentacional: la consulta y el estado los lleva el panel.
 */
export default function SelectorCancha({
  valor,
  opciones,
  onCambio,
  sinLista,
}: SelectorCanchaProps) {
  const idSelector = useId();

  return (
    <div className="flex flex-col gap-1 mb-4">
      <div className="flex items-center gap-2">
        <label htmlFor={idSelector} className="text-sm text-slate-400">
          Cancha
        </label>
        <select
          id={idSelector}
          value={sinLista ? "" : valor}
          disabled={sinLista}
          onChange={(evento) => onCambio(evento.target.value)}
          className="min-w-0 max-w-full bg-slate-950 border border-slate-800 text-slate-200 text-sm rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500 disabled:opacity-60"
        >
          <option value="">Todas las canchas</option>
          {!sinLista &&
            opciones.map((opcion) => (
              <option key={opcion.id} value={opcion.id}>
                {opcion.etiqueta}
              </option>
            ))}
        </select>
      </div>
      {sinLista && (
        <p role="status" className="text-xs text-amber-400">
          No se pudieron cargar las canchas.
        </p>
      )}
    </div>
  );
}
