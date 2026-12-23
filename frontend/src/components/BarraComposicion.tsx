import React, { useId } from "react";
import {
  COLORES_DE_GRAFICO,
  formatearPorcentaje,
  porcentajesQueSuman100,
  resumenDeComposicion,
  type ColorDeGrafico,
} from "../utils/graficos";
import { TablaDelGrafico } from "./TablaDelGrafico";
import {
  clasesDeEntrada,
  useEntradaEnPantalla,
} from "../hooks/useEntradaEnPantalla";

export interface ParteDeComposicion {
  nombre: string;
  valor: number;
  color: ColorDeGrafico;
}

interface BarraComposicionProps {
  titulo: string;
  criterio: string;
  partes: ParteDeComposicion[];
  /** Formato de la cantidad de cada parte; por defecto, número `es-AR`. */
  formatear?: (valor: number) => string;
  /** Texto adicional visible, por ejemplo "Devuelto $4.000". */
  textoAdicional?: string;
  mensajeVacio?: string;
}

const formatoPorDefecto = (valor: number): string =>
  valor.toLocaleString("es-AR");

/** Barra al 100 % de partes con leyenda en texto y cantidad, legible también en escala de grises (ADM-041, ADM-042). */
export const BarraComposicion: React.FC<BarraComposicionProps> = ({
  titulo,
  criterio,
  partes,
  formatear = formatoPorDefecto,
  textoAdicional,
  mensajeVacio,
}) => {
  const idResumen = useId();
  const [referencia, fase] = useEntradaEnPantalla<HTMLDivElement>(`grafico:${titulo}`);
  const porcentajes = porcentajesQueSuman100(partes.map((parte) => parte.valor));
  const vacia = partes.every((parte) => parte.valor === 0);
  const resumen = vacia
    ? `${titulo}: sin datos.`
    : resumenDeComposicion(partes, porcentajes, formatear);

  return (
    <figure className="bg-superficie border border-borde p-6 rounded-panel">
      <figcaption className="mb-3">
        <span className="block text-sm font-bold text-texto-fuerte">{titulo}</span>
        <span className="block text-xs text-texto-suave">{criterio}</span>
      </figcaption>

      {vacia && mensajeVacio ? (
        <p className="text-sm text-texto-suave py-4 text-center">{mensajeVacio}</p>
      ) : (
        <>
          <p id={idResumen} className="sr-only">
            {resumen}
          </p>
          <div
            ref={referencia}
            role="img"
            aria-labelledby={idResumen}
            className="h-4 w-full overflow-hidden rounded-full bg-superficie-alta"
          >
            <div className={`flex h-full w-full ${clasesDeEntrada(fase, "horizontal")}`}>
              {partes.map((parte, i) =>
                parte.valor > 0 ? (
                  <div
                    key={parte.nombre}
                    title={`${parte.nombre}: ${formatear(parte.valor)} (${formatearPorcentaje(porcentajes[i])})`}
                    className={`h-full border-r border-superficie last:border-r-0 ${COLORES_DE_GRAFICO[parte.color].fondo}`}
                    style={{ width: `${porcentajes[i]}%` }}
                  />
                ) : null,
              )}
            </div>
          </div>
        </>
      )}

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texto">
        {partes.map((parte, i) => (
          <li key={parte.nombre} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className={`inline-block w-3 h-3 rounded-sm ${COLORES_DE_GRAFICO[parte.color].fondo}`}
            />
            {parte.nombre}: {formatear(parte.valor)} ({formatearPorcentaje(porcentajes[i])})
          </li>
        ))}
      </ul>
      {textoAdicional && (
        <p className="mt-2 text-xs text-texto-suave">{textoAdicional}</p>
      )}

      <TablaDelGrafico
        titulo={titulo}
        rotuloDeFilas="Parte"
        columnas={["Cantidad", "Porcentaje"]}
        filas={partes.map((parte, i) => ({
          rotulo: parte.nombre,
          celdas: [formatear(parte.valor), formatearPorcentaje(porcentajes[i])],
        }))}
      />
    </figure>
  );
};
