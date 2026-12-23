import React, { useId } from "react";
import {
  formatearPorcentaje,
  ordenarPorOcupacion,
} from "../utils/graficos";
import { TablaDelGrafico } from "./TablaDelGrafico";
import {
  clasesDeEntrada,
  useEntradaEnPantalla,
} from "../hooks/useEntradaEnPantalla";

export interface FilaDeBarra {
  /** Clave estable y única de la fila (el id de la cancha): las etiquetas pueden repetirse. */
  clave: string;
  etiqueta: string;
  /** Horas ya formateadas ("12,5 h"). */
  textoDeHoras: string;
  /** Porcentaje de 0 a 100, o `null` si no hay capacidad (inactiva o sin horario). */
  porcentaje: number | null;
  /** Qué se muestra en lugar del porcentaje cuando es `null`: "Inactiva" o "—". */
  rotuloSinPorcentaje?: string;
}

interface GraficoBarrasHorizontalesProps {
  titulo: string;
  criterio: string;
  filas: FilaDeBarra[];
  /** Nota visible bajo el gráfico (por ejemplo, el horario usado para la capacidad). */
  nota?: string;
  resumen: string;
  mensajeVacio?: string;
}

/** Barras horizontales, una fila por elemento, ordenadas de mayor a menor porcentaje (ADM-041, ADM-042). */
export const GraficoBarrasHorizontales: React.FC<GraficoBarrasHorizontalesProps> = ({
  titulo,
  criterio,
  filas,
  nota,
  resumen,
  mensajeVacio,
}) => {
  const idResumen = useId();
  const [referencia, fase] = useEntradaEnPantalla<HTMLDivElement>(`grafico:${titulo}`);
  const ordenadas = ordenarPorOcupacion(filas);
  const textoDelPorcentaje = (fila: FilaDeBarra): string =>
    fila.porcentaje === null
      ? (fila.rotuloSinPorcentaje ?? "—")
      : formatearPorcentaje(fila.porcentaje);

  return (
    <figure className="bg-superficie border border-borde p-6 rounded-panel">
      <figcaption className="mb-3">
        <span className="block text-sm font-bold text-texto-fuerte">{titulo}</span>
        <span className="block text-xs text-texto-suave">{criterio}</span>
      </figcaption>

      {ordenadas.length === 0 && mensajeVacio ? (
        <p className="text-sm text-texto-suave py-8 text-center">{mensajeVacio}</p>
      ) : (
        <>
          <p id={idResumen} className="sr-only">
            {resumen}
          </p>
          <div
            ref={referencia}
            role="img"
            aria-labelledby={idResumen}
            className="flex flex-col gap-2.5"
          >
            {ordenadas.map((fila) => (
              <div
                key={fila.clave}
                title={`${fila.etiqueta}: ${fila.textoDeHoras}, ${textoDelPorcentaje(fila)}`}
                className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-3 text-xs sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]"
              >
                <span className="truncate text-texto">{fila.etiqueta}</span>
                <span className="h-3 rounded-full bg-superficie-alta overflow-hidden">
                  <span
                    className={`block h-full rounded-full bg-exito ${clasesDeEntrada(fase, "horizontal")}`}
                    style={{
                      width: `${Math.min(Math.max(fila.porcentaje ?? 0, 0), 100)}%`,
                    }}
                  />
                </span>
                <span className="text-right text-texto tabular-nums whitespace-nowrap">
                  {fila.textoDeHoras} · {textoDelPorcentaje(fila)}
                </span>
              </div>
            ))}
          </div>
        </>
      )}

      {nota && <p className="mt-3 text-xs text-texto-suave">{nota}</p>}

      <TablaDelGrafico
        titulo={titulo}
        rotuloDeFilas="Cancha"
        columnas={["Horas reservadas", "Ocupación"]}
        filas={ordenadas.map((fila) => ({
          clave: fila.clave,
          rotulo: fila.etiqueta,
          celdas: [fila.textoDeHoras, textoDelPorcentaje(fila)],
        }))}
      />
    </figure>
  );
};
