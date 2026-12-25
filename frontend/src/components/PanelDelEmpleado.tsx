import React from "react";
import { AlertCircle, X } from "lucide-react";
import { MENSAJE_SIN_PERMISOS } from "../api/faltaDePermiso";
import { useAccesos } from "../hooks/useAccesos";
import type { Permiso } from "../utils/accesos";
import { clasesAviso } from "../utils/estilosEstado";

interface PanelDelEmpleadoProps {
  /** Dibuja el panel con los accesos vigentes; `aviso` es el del último pedido negado. */
  children: (accesos: readonly Permiso[], aviso: React.ReactNode) => React.ReactNode;
}

/** Consulta los accesos del empleado y recién entonces monta el panel (ADM-067). */
export const PanelDelEmpleado: React.FC<PanelDelEmpleadoProps> = ({ children }) => {
  const { carga, faltoPermiso, reintentar, cerrarAviso } = useAccesos();

  if (carga.estado === "cargando") {
    return (
      <p role="status" className="py-16 text-center text-texto-suave text-sm">
        Cargando tus accesos...
      </p>
    );
  }

  if (carga.estado === "error") {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div
          role="alert"
          className={`p-4 rounded-panel flex flex-wrap items-center justify-between gap-3 text-sm ${clasesAviso("error")}`}
        >
          <span className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 shrink-0" />
            No se pudieron cargar tus accesos.
          </span>
          <button
            type="button"
            onClick={reintentar}
            className="min-h-11 px-3 py-1.5 rounded-control border border-error text-error text-xs font-semibold hover:bg-error/10 transition"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  return children(
    carga.accesos,
    faltoPermiso && (
      <div
        role="alert"
        className={`mb-6 p-4 rounded-panel flex items-center justify-between gap-3 text-sm ${clasesAviso("error")}`}
      >
        <span className="min-w-0 break-words">{MENSAJE_SIN_PERMISOS}</span>
        <button
          type="button"
          onClick={cerrarAviso}
          aria-label="Cerrar aviso"
          title="Cerrar aviso"
          className="flex size-11 shrink-0 items-center justify-center rounded-control transition hover:bg-error/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    ),
  );
};
