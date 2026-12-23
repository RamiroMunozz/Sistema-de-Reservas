import React from "react";
import { Lock, Repeat } from "lucide-react";
import { ALTO_TARJETA_GRILLA } from "../utils/canchasPanel";

interface CeldaBloqueoGrillaProps {
  /** Nombre de la cancha, para el nombre accesible. */
  cancha: string;
  /** "18:00", para el nombre accesible. */
  hora: string;
  nota: string | null;
  /** Hay `serieId`: el bloqueo es parte de una serie. */
  enSerie: boolean;
  onAbrir: () => void;
}

/**
 * Celda de un turno bloqueado en la grilla del día (ADM-012). Se distingue sin depender del color: el rótulo
 * "Bloqueado", el candado y el borde doble; el violeta solo refuerza. No muestra nombre, teléfono, precio ni
 * acciones de reserva: abre el detalle del bloqueo (ADM-051).
 */
export const CeldaBloqueoGrilla: React.FC<CeldaBloqueoGrillaProps> = ({
  cancha,
  hora,
  nota,
  enSerie,
  onAbrir,
}) => (
  <button
    type="button"
    onClick={onAbrir}
    aria-label={`Bloqueado, ${cancha}, ${hora} hs${enSerie ? ". Parte de una serie" : ""}${nota ? `. ${nota}` : ""}`}
    style={{ height: ALTO_TARJETA_GRILLA }}
    className="group flex w-full min-w-0 flex-col justify-center gap-1 overflow-hidden rounded-control border-4 border-double border-bloqueo bg-bloqueo/10 p-2 text-left text-xs text-texto transition hover:bg-bloqueo/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acento"
  >
    <span className="flex min-w-0 items-center gap-1.5 font-semibold leading-4">
      <Lock className="size-3.5 shrink-0" aria-hidden="true" />
      <span>Bloqueado</span>
      {enSerie && <Repeat className="size-3.5 shrink-0" aria-hidden="true" />}
    </span>
    {nota && (
      <span className="block min-w-0 truncate text-[11px] leading-4 text-texto-suave group-hover:text-texto" title={nota}>
        {nota}
      </span>
    )}
  </button>
);
