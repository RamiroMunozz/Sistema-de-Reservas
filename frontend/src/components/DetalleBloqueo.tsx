import React, { useEffect, useRef, useState } from "react";
import { Repeat } from "lucide-react";
import { VentanaDialogo } from "./VentanaDialogo";

export type AlcanceLiberacion = "turno" | "serie";

interface DetalleBloqueoProps {
  cancha: string;
  /** Inicio y fin del turno: hora de reloj del negocio con rótulo UTC. */
  inicio: string;
  fin: string;
  nota: string | null;
  enSerie: boolean;
  /** El turno ya empezó: no se puede liberar (RES-044). */
  yaEmpezo: boolean;
  /**
   * Libera el turno o la serie. Devuelve el mensaje de error si falla y la ventana debe seguir abierta, o `null`
   * si salió bien (el contenedor la cierra). Sin el acceso no llega y no hay acciones.
   */
  onLiberar?: (alcance: AlcanceLiberacion) => Promise<string | null>;
  onCerrar: () => void;
}

const dosDigitos = (valor: number): string => String(valor).padStart(2, "0");

const horaUTC = (iso: string): string => {
  const fecha = new Date(iso);
  return `${dosDigitos(fecha.getUTCHours())}:${dosDigitos(fecha.getUTCMinutes())}`;
};

const fechaUTC = (iso: string): string => {
  const fecha = new Date(iso);
  return `${dosDigitos(fecha.getUTCDate())}/${dosDigitos(fecha.getUTCMonth() + 1)}/${fecha.getUTCFullYear()}`;
};

const Fila: React.FC<{ rotulo: string; children: React.ReactNode }> = ({ rotulo, children }) => (
  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
    <dt className="text-xs font-semibold uppercase text-texto-suave">{rotulo}</dt>
    <dd className="min-w-0 break-words text-sm text-texto">{children}</dd>
  </div>
);

const CLASES_BOTON =
  "min-h-11 rounded-control px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acento disabled:cursor-not-allowed disabled:opacity-50";

const TEXTO_CONFIRMACION: Record<AlcanceLiberacion, string> = {
  turno: "Se libera este turno.",
  serie:
    "Se liberan este turno y los siguientes de la serie en la misma cancha y a la misma hora. Los anteriores se conservan.",
};

/** Detalle de un bloqueo de la grilla y su liberación con confirmación en la misma ventana (ADM-051). */
export const DetalleBloqueo: React.FC<DetalleBloqueoProps> = ({
  cancha,
  inicio,
  fin,
  nota,
  enSerie,
  yaEmpezo,
  onLiberar,
  onCerrar,
}) => {
  const [confirmando, setConfirmando] = useState<AlcanceLiberacion | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const botonTurnoRef = useRef<HTMLButtonElement>(null);
  const botonSerieRef = useRef<HTMLButtonElement>(null);
  // Alcance del botón que abrió la confirmación: al volver, el foco regresa a ese botón.
  const origenRef = useRef<AlcanceLiberacion | null>(null);

  useEffect(() => {
    if (confirmando !== null || origenRef.current === null) return;
    const boton = origenRef.current === "serie" ? botonSerieRef.current : botonTurnoRef.current;
    origenRef.current = null;
    boton?.focus();
  }, [confirmando]);

  const confirmar = async (alcance: AlcanceLiberacion) => {
    if (!onLiberar) return;
    setEnviando(true);
    setError(null);
    const mensaje = await onLiberar(alcance);
    // Con `null` el contenedor cierra la ventana: no se toca más el estado.
    if (mensaje !== null) {
      setError(mensaje);
      setEnviando(false);
    }
  };

  return (
    <VentanaDialogo titulo={`Detalle del bloqueo de ${cancha}`} onCerrar={onCerrar}>
      <div className="space-y-4">
        <dl className="space-y-2.5">
          <Fila rotulo="Cancha">{cancha}</Fila>
          <Fila rotulo="Fecha">{fechaUTC(inicio)}</Fila>
          <Fila rotulo="Turno">
            {horaUTC(inicio)} a {horaUTC(fin)} hs
          </Fila>
          <Fila rotulo="Nota">{nota ?? "Sin nota"}</Fila>
          {enSerie && (
            <Fila rotulo="Serie">
              <span className="inline-flex items-center gap-1.5">
                <Repeat className="size-3.5" aria-hidden="true" />
                Parte de una serie
              </span>
            </Fila>
          )}
        </dl>

        {!onLiberar ? null : yaEmpezo ? (
          <p className="border-t border-borde pt-3 text-sm text-texto-suave">
            Este turno ya empezó y no se puede liberar.
          </p>
        ) : (
          <div className="space-y-3 border-t border-borde pt-3">
            {confirmando ? (
              <>
                <p className="text-sm text-texto">{TEXTO_CONFIRMACION[confirmando]}</p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={enviando}
                    onClick={() => confirmar(confirmando)}
                    className={`${CLASES_BOTON} bg-error text-sobre-acento hover:opacity-90`}
                  >
                    Confirmar
                  </button>
                  <button
                    type="button"
                    disabled={enviando}
                    onClick={() => {
                      origenRef.current = confirmando;
                      setConfirmando(null);
                      setError(null);
                    }}
                    className={`${CLASES_BOTON} border border-borde-fuerte bg-superficie text-texto hover:bg-superficie-alta`}
                  >
                    Volver
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  ref={botonTurnoRef}
                  onClick={() => setConfirmando("turno")}
                  className={`${CLASES_BOTON} border border-error text-error hover:bg-error/10`}
                >
                  Liberar turno
                </button>
                {enSerie && (
                  <button
                    type="button"
                    ref={botonSerieRef}
                    onClick={() => setConfirmando("serie")}
                    className={`${CLASES_BOTON} border border-error text-error hover:bg-error/10`}
                  >
                    Liberar esta y las siguientes de la serie
                  </button>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className="text-sm text-error">
                {error}
              </p>
            )}
          </div>
        )}
        {/* Sin el acceso no hay acciones, pero el mensaje de un 403 sigue a la vista. */}
        {!onLiberar && error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
      </div>
    </VentanaDialogo>
  );
};
