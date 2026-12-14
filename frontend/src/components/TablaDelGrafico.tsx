import React from "react";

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
}

/** Alternativa en tabla de un gráfico: `<details>` accesible por teclado con una tabla real (ADM-042). */
export const TablaDelGrafico: React.FC<TablaDelGraficoProps> = ({
  titulo,
  rotuloDeFilas,
  columnas,
  filas,
}) => (
  <details className="mt-4">
    <summary className="cursor-pointer text-xs font-semibold text-slate-400 hover:text-white rounded focus-visible:outline-2 focus-visible:outline-emerald-400">
      Ver datos en tabla
    </summary>
    <div className="mt-2 overflow-x-auto">
      <table className="w-full text-xs text-left text-slate-300">
        <caption className="sr-only">{titulo}</caption>
        <thead>
          <tr className="border-b border-slate-800 text-slate-400">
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
          {filas.map((fila, indice) => (
            <tr key={fila.clave ?? `${fila.rotulo}-${indice}`} className="border-b border-slate-800/60">
              <th scope="row" className="py-1.5 pr-4 font-medium text-slate-200">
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
  </details>
);
