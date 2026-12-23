import React, { useState } from "react";
import { BotonDeFiltro } from "./BotonDeFiltro";

export interface FilaDeTabla {
  /** Clave estable y única de la fila; si falta, se combina el rótulo con la posición. */
  clave?: string;
  rotulo: string;
  celdas: string[];
}

interface TablaDelGraficoProps {
  /** Título del gráfico; es el `<caption>` de la tabla. */
  titulo: string;
  /** Encabezado de la primera columna (por ejemplo "Día" u "Hora"). */
  rotuloDeFilas: string;
  columnas: string[];
  filas: FilaDeTabla[];
  /** Con esto, la tabla parte de `filas` reducidas y ofrece un botón para verlas todas (ADM-042). */
  resumida?: {
    filas: FilaDeTabla[];
    rotuloVerTodas: string;
    mensajeVacio: string;
  };
}

/** Alternativa en tabla de un gráfico: `<details>` accesible por teclado con una tabla real (ADM-042). */
export const TablaDelGrafico: React.FC<TablaDelGraficoProps> = ({
  titulo,
  rotuloDeFilas,
  columnas,
  filas,
  resumida,
}) => {
  const [verTodas, setVerTodas] = useState(false);
  const filasVisibles = resumida && !verTodas ? resumida.filas : filas;

  return (
    <details className="mt-4">
      <summary className="cursor-pointer text-xs font-semibold text-texto-suave hover:text-texto-fuerte rounded focus-visible:outline-2 focus-visible:outline-acento">
        Ver datos en tabla
      </summary>
      {resumida && (
        <div className="mt-2">
          <BotonDeFiltro
            rotulo={resumida.rotuloVerTodas}
            elegido={verTodas}
            onElegir={() => setVerTodas((previo) => !previo)}
          />
        </div>
      )}
      {resumida && filasVisibles.length === 0 ? (
        <p className="mt-2 text-xs text-texto-suave">{resumida.mensajeVacio}</p>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-xs text-left text-texto">
            <caption className="sr-only">{titulo}</caption>
            <thead>
              <tr className="border-b border-borde text-texto-suave">
                <th scope="col" className="py-1.5 pr-4 font-semibold">
                  {rotuloDeFilas}
                </th>
                {columnas.map((columna) => (
                  <th
                    key={columna}
                    scope="col"
                    className="py-1.5 pr-4 font-semibold text-right"
                  >
                    {columna}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filasVisibles.map((fila, indice) => (
                <tr key={fila.clave ?? `${fila.rotulo}-${indice}`} className="border-b border-borde/60">
                  <th scope="row" className="py-1.5 pr-4 font-medium text-texto">
                    {fila.rotulo}
                  </th>
                  {fila.celdas.map((celda, i) => (
                    <td key={columnas[i]} className="py-1.5 pr-4 text-right">
                      {celda}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
};
