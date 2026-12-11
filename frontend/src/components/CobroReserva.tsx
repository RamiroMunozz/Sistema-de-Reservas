import React, { useState } from "react";
import { Repeat, Trash2, Wallet, X } from "lucide-react";
import type {
  BookingStatus,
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
  estado: BookingStatus;
  cobro: CobroReservaAdmin;
  /** Hay una acción de cobro en curso en el panel: se bloquean los botones. */
  ocupado: boolean;
  /** La acción en curso es de esta reserva. */
  procesando: boolean;
  /** Error de la última acción de cobro de esta reserva. */
  error: string | null;
  /** Registra el cobro del saldo o cambia el medio del registrado. */
  onRegistrar: (medio: MedioCobro) => void;
  onBorrar: () => void;
}

const CLASE_BOTON =
  "px-1.5 py-0.5 rounded border text-[10px] font-semibold transition inline-flex items-center gap-1 disabled:opacity-50";

/**
 * Datos de cobro de una reserva y sus acciones (ADM-025): lo cobrado en línea,
 * el saldo y el medio final; registrar el cobro sin campo de monto (cubre
 * siempre el saldo exacto), cambiar el medio y borrarlo. Las llamadas a la API
 * y la confirmación del borrado las hace el contenedor.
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
    onRegistrar(medio);
  };

  return (
    <div className="flex flex-col gap-1 text-[10px] text-slate-300">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
        {cobro.cobradoOnline > 0 && (
          <span>En línea {formatearMonto(cobro.cobradoOnline)}</span>
        )}
        <span>Saldo {formatearMonto(cobro.saldoPendiente)}</span>
        <span className="font-semibold text-white">
          {etiquetaMedioFinal(cobro.medioFinal)}
        </span>
      </div>

      {medioLugar && cobro.cobradoEnLugarEn && (
        <span className="text-slate-400">
          Cobrado en el lugar ({ETIQUETAS_MEDIO_COBRO[medioLugar]})
          el {formatearInstanteDelNegocio(cobro.cobradoEnLugarEn)}
        </span>
      )}

      {puedeRegistrarCobro(estado, cobro) &&
        (eligiendoMedio ? (
          <div className="flex flex-wrap items-center gap-1">
            {MEDIOS_COBRO.map((medio) => (
              <button
                key={medio}
                type="button"
                onClick={() => registrar(medio)}
                disabled={ocupado}
                className={`${CLASE_BOTON} border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/30`}
              >
                {ETIQUETAS_MEDIO_COBRO[medio]}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setEligiendoMedio(false)}
              className="p-0.5 text-slate-400 hover:text-white rounded transition"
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
            className={`${CLASE_BOTON} self-start border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/30`}
          >
            <Wallet className="w-3 h-3" />
            {procesando ? "Registrando..." : "Registrar cobro"}
          </button>
        ))}

      {puedeCorregirCobro(estado, cobro) && medioLugar && (
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => onRegistrar(otroMedio(medioLugar))}
            disabled={ocupado}
            className={`${CLASE_BOTON} border-sky-500/30 bg-sky-500/10 text-sky-400 hover:bg-sky-500/30`}
          >
            <Repeat className="w-3 h-3" />
            Cambiar a {ETIQUETAS_MEDIO_COBRO[otroMedio(medioLugar)]}
          </button>
          <button
            type="button"
            onClick={onBorrar}
            disabled={ocupado}
            className={`${CLASE_BOTON} border-rose-500/30 bg-rose-500/10 text-rose-400 hover:bg-rose-500/30`}
          >
            <Trash2 className="w-3 h-3" />
            Borrar cobro
          </button>
          {procesando && <span className="text-slate-400">Guardando...</span>}
        </div>
      )}

      {error && <span className="text-red-400">{error}</span>}
    </div>
  );
};
