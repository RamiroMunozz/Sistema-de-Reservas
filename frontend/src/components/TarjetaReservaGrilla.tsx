import React from "react";
import { CheckCircle2, RotateCcw, User, XCircle } from "lucide-react";
import { ALTO_TARJETA_GRILLA } from "../utils/canchasPanel";
import {
  CLASES_RESUMEN_COBRO,
  type ResumenDeCobro,
} from "../utils/cobroPanel";

interface TarjetaReservaGrillaProps {
  /** Titular completo: también va en `title` porque la línea se recorta. */
  nombre: string;
  esInvitado: boolean;
  resumen: ResumenDeCobro | null;
  precio: string;
  /** `COMPLETED`: se atenúa con fondo y borde, no con `opacity`. */
  completada: boolean;
  /** "18:00", para los nombres accesibles. */
  hora: string;
  /** Botón de contacto compacto, o `null` sin contacto. */
  contacto: React.ReactNode;
  /** "marcar" en `CONFIRMED`, "desmarcar" en `COMPLETED`, `null` en `PENDING`. */
  jugado: "marcar" | "desmarcar" | null;
  puedeCancelar: boolean;
  onAbrir: () => void;
  onJugado: () => void;
  onCancelar: () => void;
}

const CLASES_ACCION =
  "relative z-[1] inline-flex size-6 items-center justify-center rounded transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400";

/**
 * Tarjeta compacta de tamaño fijo de la grilla del día (ADM-012 y ADM-044). El detalle completo
 * y el cobro están en la ventana de detalle (ADM-045). El bloque principal es un botón estirado
 * sobre toda la tarjeta y las acciones van por encima, así que no hay controles anidados.
 */
export const TarjetaReservaGrilla: React.FC<TarjetaReservaGrillaProps> = ({
  nombre,
  esInvitado,
  resumen,
  precio,
  completada,
  hora,
  contacto,
  jugado,
  puedeCancelar,
  onAbrir,
  onJugado,
  onCancelar,
}) => {
  const etiquetaPrincipal = `Ver detalle: ${nombre}, ${hora} hs${resumen ? `, ${resumen.texto}` : ""}`;

  return (
    <div
      style={{ height: ALTO_TARJETA_GRILLA }}
      className={`relative isolate flex min-w-0 flex-col justify-between overflow-hidden rounded-xl border p-2 text-xs transition ${
        completada
          ? "border-slate-800 bg-slate-950/80 text-slate-400"
          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      }`}
    >
      <button
        type="button"
        onClick={onAbrir}
        aria-label={etiquetaPrincipal}
        className="flex min-w-0 flex-col gap-1 text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-emerald-400"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold leading-4">
          <User className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate" title={nombre}>
            {nombre}
          </span>
          {esInvitado && (
            <span className="shrink-0 rounded bg-violet-500/20 px-1.5 text-[9px] font-bold uppercase leading-4 text-violet-300">
              Invitado
            </span>
          )}
        </span>
        {resumen && (
          <span
            title={resumen.texto}
            className={`max-w-full truncate whitespace-nowrap rounded px-1.5 text-[10px] leading-4 ${CLASES_RESUMEN_COBRO[resumen.tono]}`}
          >
            {resumen.texto}
          </span>
        )}
      </button>

      <div className="flex items-center justify-between gap-2">
        <span className="whitespace-nowrap text-xs font-semibold">{precio}</span>
        <div className="flex items-center gap-1">
          {contacto}
          {jugado === "marcar" && (
            <button
              type="button"
              onClick={onJugado}
              title="Marcar como jugado"
              aria-label="Marcar como jugado"
              className={`${CLASES_ACCION} text-emerald-400 hover:bg-emerald-500/30`}
            >
              <CheckCircle2 className="size-3.5" aria-hidden="true" />
            </button>
          )}
          {jugado === "desmarcar" && (
            <button
              type="button"
              onClick={onJugado}
              title="Desmarcar jugado"
              aria-label="Desmarcar jugado"
              className={`${CLASES_ACCION} text-slate-300 hover:bg-slate-500/30`}
            >
              <RotateCcw className="size-3.5" aria-hidden="true" />
            </button>
          )}
          {jugado === "desmarcar" && !puedeCancelar && (
            // Hueco del botón "Cancelar turno": mantiene "Desmarcar jugado" donde estaba "Marcar como jugado".
            <span className="size-6 shrink-0" aria-hidden="true" />
          )}
          {puedeCancelar && (
            <button
              type="button"
              onClick={onCancelar}
              title="Cancelar turno"
              aria-label="Cancelar turno"
              className={`${CLASES_ACCION} text-rose-400 hover:bg-rose-500/30`}
            >
              <XCircle className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
