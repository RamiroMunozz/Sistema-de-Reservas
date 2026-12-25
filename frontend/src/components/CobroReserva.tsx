import React, { useState } from "react";
import { Repeat, Trash2, Wallet, X } from "lucide-react";
import type {
  EstadoAgenda,
  CobroReservaAdmin,
  MedioCobro,
} from "../types/index.js";
import {
  ETIQUETAS_MEDIO_COBRO,
  MEDIOS_COBRO,
  etiquetaMedioFinal,
  formatearInstanteDelNegocio,
  formatearMonto,
  muestraCobro,
  otroMedio,
  puedeCorregirCobro,
  puedeRegistrarCobro,
} from "../utils/cobroPanel";

interface CobroReservaProps {
  estado: EstadoAgenda;
  cobro: CobroReservaAdmin;
  /** Hay una acción de cobro en curso en el panel: se bloquean los botones. */
  ocupado: boolean;
  /** La acción en curso es de esta reserva. */
  procesando: boolean;
  /** Error de la última acción de cobro de esta reserva. */
  error: string | null;
  /** Registra el cobro del saldo o cambia el medio del registrado. Sin el acceso no llega. */
  onRegistrar?: (medio: MedioCobro) => void;
  onBorrar?: () => void;
}

const CLASE_BOTON =
  "px-1.5 py-0.5 rounded-control border text-[10px] font-semibold transition inline-flex items-center gap-1 disabled:opacity-50";

/**
 * Datos de cobro de una reserva y sus acciones (ADM-025): lo cobrado en línea,
 * el saldo y el medio final; registrar el cobro sin campo de monto (cubre
 * siempre el saldo exacto), cambiar el medio y borrarlo. Las llamadas a la API
 * y la confirmación del borrado las hace el contenedor. Sin `onRegistrar` ni
 * `onBorrar` muestra los datos sin botones (ADM-067).
 */
export const CobroReserva: React.FC<CobroReservaProps> = ({
  estado,
  cobro,
  ocupado,
  procesando,
  error,
  onRegistrar,
  onBorrar,
}) => {
  const [eligiendoMedio, setEligiendoMedio] = useState(false);

  if (!muestraCobro(estado)) return null;

  const medioLugar = cobro.medioCobroLugar;
  const registrar = (medio: MedioCobro) => {
    setEligiendoMedio(false);
    onRegistrar?.(medio);
  };

  return (
    <div className="flex flex-col gap-1 text-[10px] text-texto">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        {cobro.cobradoOnline > 0 && (
          <span>En línea {formatearMonto(cobro.cobradoOnline)}</span>
        )}
        <span>Saldo {formatearMonto(cobro.saldoPendiente)}</span>
        <span className="font-semibold text-texto-fuerte">
          {etiquetaMedioFinal(cobro.medioFinal)}
        </span>
      </div>

      {medioLugar && cobro.cobradoEnLugarEn && (
        <span className="text-texto-suave">
          Cobrado en el lugar ({ETIQUETAS_MEDIO_COBRO[medioLugar]})
          el {formatearInstanteDelNegocio(cobro.cobradoEnLugarEn)}
        </span>
      )}

      {onRegistrar &&
        puedeRegistrarCobro(estado, cobro) &&
        (eligiendoMedio ? (
          <div className="flex flex-wrap items-center gap-1">
            {MEDIOS_COBRO.map((medio) => (
              <button
                key={medio}
                type="button"
                onClick={() => registrar(medio)}
                disabled={ocupado}
                className={`${CLASE_BOTON} border-neutro bg-superficie text-texto hover:bg-superficie-alta`}
              >
                {ETIQUETAS_MEDIO_COBRO[medio]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setEligiendoMedio(false)}
              className="p-0.5 text-texto-suave hover:text-texto-fuerte rounded-control transition"
              title="Volver"
              aria-label="Volver"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setEligiendoMedio(true)}
            disabled={ocupado}
            className={`${CLASE_BOTON} self-start border-neutro bg-superficie text-texto hover:bg-superficie-alta`}
          >
            <Wallet className="w-3 h-3" />
            {procesando ? "Registrando..." : "Registrar cobro"}
          </button>
        ))}

      {onRegistrar && onBorrar && puedeCorregirCobro(estado, cobro) && medioLugar && (
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onRegistrar(otroMedio(medioLugar))}
            disabled={ocupado}
            className={`${CLASE_BOTON} border-neutro bg-superficie text-texto hover:bg-superficie-alta`}
          >
            <Repeat className="w-3 h-3" />
            Cambiar a {ETIQUETAS_MEDIO_COBRO[otroMedio(medioLugar)]}
          </button>
          <button
            type="button"
            onClick={onBorrar}
            disabled={ocupado}
            className={`${CLASE_BOTON} border-error text-error hover:bg-fondo`}
          >
            <Trash2 className="w-3 h-3" />
            Borrar cobro
          </button>
          {procesando && <span className="text-texto-suave">Guardando...</span>}
        </div>
      )}

      {error && <span className="text-error">{error}</span>}
    </div>
  );
};
