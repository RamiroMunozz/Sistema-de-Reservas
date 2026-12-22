import React from "react";
import { CheckCircle2, RotateCcw, User, XCircle } from "lucide-react";
import { ALTO_TARJETA_GRILLA } from "../utils/canchasPanel";
import type { ResumenDeCobro } from "../utils/cobroPanel";
import {
  TONO_INVITADO,
  TONO_RESUMEN_COBRO,
  clasesInsignia,
} from "../utils/estilosEstado";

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
  "relative z-[1] inline-flex size-6 items-center justify-center rounded-control transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acento";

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
      className={`relative isolate flex min-w-0 flex-col justify-between overflow-hidden rounded-panel border p-2 text-xs transition ${
        completada
          ? "border-borde bg-fondo/80 text-texto-suave"
          : "border-acento/30 bg-acento/10 text-acento-texto"
      }`}
    >
      <button
        type="button"
        onClick={onAbrir}
        aria-label={etiquetaPrincipal}
        className="flex min-w-0 flex-col gap-1 text-left after:absolute after:inset-0 after:rounded-panel focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-acento"
      >
        <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold leading-4">
          <User className="size-3.5 shrink-0" aria-hidden="true" />
          <span className="min-w-0 truncate" title={nombre}>
            {nombre}
          </span>
          {esInvitado && (
            <span className={`shrink-0 rounded-control px-1.5 text-[9px] font-bold uppercase leading-4 ${clasesInsignia(TONO_INVITADO)}`}>
              Invitado
            </span>
          )}
        </span>
        {resumen && (
          <span
            title={resumen.texto}
            className={`max-w-full truncate whitespace-nowrap rounded-control px-1.5 text-[10px] leading-4 ${clasesInsignia(TONO_RESUMEN_COBRO[resumen.tono])}`}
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
              className={`${CLASES_ACCION} text-acento-texto hover:bg-acento/30`}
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
              className={`${CLASES_ACCION} text-texto hover:bg-neutro/30`}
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
              className={`${CLASES_ACCION} text-error hover:bg-error/10`}
            >
              <XCircle className="size-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
