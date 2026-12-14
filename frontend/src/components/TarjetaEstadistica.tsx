import React from "react";

interface TarjetaEstadisticaProps {
  /** Ícono ya dibujado (por ejemplo `<DollarSign className="w-6 h-6" />`). */
  icono: React.ReactNode;
  /** Clases de color del recuadro del ícono. */
  colorIcono: string;
  etiqueta: string;
  valor: React.ReactNode;
  /** Clases de color del valor; por defecto, blanco. */
  colorValor?: string;
  /** Línea opcional debajo de la fila principal; no mueve el ícono, la etiqueta ni el valor. */
  desglose?: React.ReactNode;
  /** Comparación con el período anterior (ADM-040); debajo del desglose, sin mover el ícono, la etiqueta ni el valor. */
  comparacion?: React.ReactNode;
}

/** Tarjeta de estadística del panel: ícono, etiqueta y valor arriba, y el desglose y la comparación opcionales abajo (ADM-011, ADM-032, ADM-040). */
export const TarjetaEstadistica: React.FC<TarjetaEstadisticaProps> = ({
  icono,
  colorIcono,
  etiqueta,
  valor,
  colorValor = "text-white",
  desglose,
  comparacion,
}) => (
  <div className="h-full bg-slate-900 border border-slate-800 p-6 rounded-2xl flex flex-col justify-start gap-3 shadow-lg">
    <div className="flex items-center gap-4">
      <div className={`p-3.5 rounded-xl border ${colorIcono}`}>{icono}</div>
      <div>
        <span className="text-xs text-slate-400 font-semibold block uppercase">
          {etiqueta}
        </span>
        <span className={`text-2xl font-bold ${colorValor}`}>{valor}</span>
      </div>
    </div>
    {desglose && (
      <span className="text-[11px] text-slate-400 block">{desglose}</span>
    )}
    {comparacion && (
      <span className="text-[11px] text-slate-300 block">{comparacion}</span>
    )}
  </div>
);
