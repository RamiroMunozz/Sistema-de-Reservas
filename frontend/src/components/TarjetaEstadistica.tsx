import React from "react";
import { clasesIcono, type TonoEstado } from "../utils/estilosEstado";
import {
  clasesDeEntrada,
  useEntradaEnPantalla,
} from "../hooks/useEntradaEnPantalla";

interface TarjetaEstadisticaProps {
  /** Ícono ya dibujado (por ejemplo `<DollarSign className="w-6 h-6" />`). */
  icono: React.ReactNode;
  /** Tono de estado del recuadro del ícono (ADM-060). */
  tono: TonoEstado;
  etiqueta: string;
  valor: React.ReactNode;
  /** Clases de color del valor; por defecto, texto fuerte. */
  colorValor?: string;
  /** Línea opcional debajo de la fila principal; no mueve el ícono, la etiqueta ni el valor. */
  desglose?: React.ReactNode;
  /** Comparación con el período anterior (ADM-040); debajo del desglose, sin mover el ícono, la etiqueta ni el valor. */
  comparacion?: React.ReactNode;
  /** Con ella, la tarjeta aparece al entrar en pantalla (ADM-065); sin ella no se anima. */
  claveDeEntrada?: string;
}

/** Tarjeta de estadística del panel: ícono, etiqueta y valor arriba, y el desglose y la comparación opcionales abajo (ADM-011, ADM-032, ADM-040). */
export const TarjetaEstadistica: React.FC<TarjetaEstadisticaProps> = ({
  icono,
  tono,
  etiqueta,
  valor,
  colorValor = "text-texto-fuerte",
  desglose,
  comparacion,
  claveDeEntrada,
}) => {
  const [referencia, fase] = useEntradaEnPantalla<HTMLDivElement>(
    claveDeEntrada ?? null,
  );

  return (
    <div
      ref={referencia}
      className={`h-full bg-superficie border border-borde p-6 rounded-panel flex flex-col justify-start gap-3 ${clasesDeEntrada(fase, "aparecer")}`}
    >
      <div className="flex items-center gap-4">
        <div className={`p-3.5 rounded-control ${clasesIcono(tono)}`}>{icono}</div>
        <div>
          <span className="text-xs text-texto-suave font-semibold block uppercase">
            {etiqueta}
          </span>
          <span className={`text-2xl font-bold ${colorValor}`}>{valor}</span>
        </div>
      </div>
      {desglose && (
        <span className="text-[11px] text-texto-suave block">{desglose}</span>
      )}
      {comparacion && (
        <span className="text-[11px] text-texto block">{comparacion}</span>
      )}
    </div>
  );
};
