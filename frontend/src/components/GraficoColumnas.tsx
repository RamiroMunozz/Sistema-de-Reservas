import React, { useId, useState } from "react";
import {
  COLORES_DE_GRAFICO,
  calcularEje,
  dibujarColumnas,
  esRotuloPrincipal,
  posicionY,
  tieneMovimientos,
  type ColorDeGrafico,
  type DatosDeColumna,
  type GeometriaDelGrafico,
} from "../utils/graficos";
import { TablaDelGrafico } from "./TablaDelGrafico";
import {
  clasesDeEntrada,
  useEntradaEnPantalla,
} from "../hooks/useEntradaEnPantalla";

export interface SerieDeColumnas {
  nombre: string;
  color: ColorDeGrafico;
}

interface GraficoColumnasProps {
  titulo: string;
  /** Criterio de fecha: "por fecha de ingreso" o "por fecha del turno" (ADM-041). */
  criterio: string;
  /** Una serie por parte apilada, en el orden fijo de apilado. */
  series: SerieDeColumnas[];
  columnas: DatosDeColumna[];
  /** Encabezado de la primera columna de la tabla ("Día", "Hora"). */
  rotuloDeFilas: string;
  /** Si hay columnas negativas bajo el eje (devoluciones), su nombre; agrega también el "Neto" a la tabla. */
  nombreDelNegativo?: string;
  formatear: (valor: number) => string;
  /** Igual que `formatear` pero con el signo adelante ("-$1.500"); por defecto, `formatear`. */
  formatearConSigno?: (valor: number) => string;
  /** Resumen textual: nombre accesible del dibujo (ADM-042). */
  resumen: string;
  indiceResaltado?: number;
  etiquetaResaltada?: string;
  /** Mostrar todos los rótulos del eje X, también en pantallas angostas. */
  rotularTodos?: boolean;
  /** Mensaje en lugar del dibujo cuando no hay datos propios. */
  mensajeVacio?: string;
  /** La leyenda oculta y muestra series en el dibujo (ADM-041). */
  seriesOcultables?: boolean;
  /** Rótulo del control; con él, la tabla parte solo de las filas con movimientos (ADM-042). */
  rotuloVerTodas?: string;
}

const GEOMETRIA: GeometriaDelGrafico = {
  ancho: 640,
  alto: 240,
  margenIzquierdo: 64,
  margenSuperior: 22,
  margenInferior: 28,
};

/** Medio ancho aproximado del rótulo del día resaltado, en unidades del dibujo: no lo deja salirse. */
const MEDIO_ROTULO_RESALTADO = 32;
/** El marco y su rótulo se deslizan de un día a otro (ADM-065). */
const DESLIZAMIENTO = "motion-safe:transition-transform motion-safe:duration-300";

const sumar = (valores: number[]): number =>
  valores.reduce((suma, valor) => suma + valor, 0);

/** Columnas simples o apiladas con eje, valor emergente, leyenda con valores y tabla alternativa (ADM-041, ADM-042). */
export const GraficoColumnas: React.FC<GraficoColumnasProps> = ({
  titulo,
  criterio,
  series,
  columnas,
  rotuloDeFilas,
  nombreDelNegativo,
  formatear,
  formatearConSigno = formatear,
  resumen,
  indiceResaltado,
  etiquetaResaltada,
  rotularTodos = false,
  mensajeVacio,
  seriesOcultables = false,
  rotuloVerTodas,
}) => {
  const idResumen = useId();
  const [referencia, fase] = useEntradaEnPantalla<SVGSVGElement>();
  // Índices de las series ocultas; -1 es el negativo, como en `TramoDeColumna`.
  const [ocultas, setOcultas] = useState<readonly number[]>([]);
  const estaVisible = (indice: number): boolean => !ocultas.includes(indice);
  const alternarSerie = (indice: number) =>
    setOcultas((previas) =>
      previas.includes(indice)
        ? previas.filter((otra) => otra !== indice)
        : [...previas, indice],
    );

  const sinDatos = !columnas.some(tieneMovimientos);
  // Las series ocultas valen 0 solo para el dibujo: no se quitan, porque el color depende del índice.
  const columnasDelDibujo = columnas.map((columna) => ({
    ...columna,
    partes: columna.partes.map((parte, i) => (estaVisible(i) ? parte : 0)),
    negativo: estaVisible(-1) ? columna.negativo : 0,
  }));
  // Sin nada visible se conserva el eje de los datos completos, para no dibujar uno de 0 a 1.
  const columnasDelEje = columnasDelDibujo.some(tieneMovimientos)
    ? columnasDelDibujo
    : columnas;
  const todosEnteros = columnasDelEje.every(
    (columna) =>
      Number.isInteger(columna.negativo) && columna.partes.every(Number.isInteger),
  );
  const eje = calcularEje(
    Math.max(0, ...columnasDelEje.map((columna) => sumar(columna.partes))),
    -Math.max(0, ...columnasDelEje.map((columna) => columna.negativo)),
    todosEnteros,
  );
  const dibujadas = dibujarColumnas(columnasDelDibujo, eje, GEOMETRIA);
  const yCero = posicionY(0, eje, GEOMETRIA);
  const anchoDeBanda = (GEOMETRIA.ancho - GEOMETRIA.margenIzquierdo) / columnas.length;
  // Un solo marco fuera de las columnas; `undefined` sin día elegido.
  const centroResaltado =
    indiceResaltado === undefined ? undefined : dibujadas[indiceResaltado]?.centro;
  const centroDelRotulo = Math.min(
    Math.max(centroResaltado ?? 0, GEOMETRIA.margenIzquierdo + MEDIO_ROTULO_RESALTADO),
    GEOMETRIA.ancho - MEDIO_ROTULO_RESALTADO,
  );

  const columnasDeLaTabla = [
    ...series.map((serie) => serie.nombre),
    ...(nombreDelNegativo ? [nombreDelNegativo, "Neto"] : []),
  ];
  const filaDeLaTabla = (columna: DatosDeColumna) => ({
    clave: columna.rotulo,
    rotulo: columna.rotulo,
    celdas: [
      ...columna.partes.map(formatear),
      ...(nombreDelNegativo
        ? [
            formatear(columna.negativo),
            formatearConSigno(sumar(columna.partes) - columna.negativo),
          ]
        : []),
    ],
  });

  // Los totales de la leyenda salen siempre de los datos completos.
  const leyenda: { indice: number; color: ColorDeGrafico; texto: string }[] = [
    ...series.map((serie, i) => ({
      indice: i,
      color: serie.color,
      texto: `${serie.nombre}: ${formatear(sumar(columnas.map((c) => c.partes[i])))}`,
    })),
    ...(nombreDelNegativo
      ? [
          {
            indice: -1,
            color: "devuelto" as const,
            texto: `${nombreDelNegativo} (bajo el eje): ${formatear(sumar(columnas.map((c) => c.negativo)))}`,
          },
        ]
      : []),
  ];

  return (
    <figure className="bg-superficie border border-borde p-6 rounded-panel">
      <figcaption className="mb-3">
        <span className="block text-sm font-bold text-texto-fuerte">{titulo}</span>
        <span className="block text-xs text-texto-suave">{criterio}</span>
      </figcaption>

      {sinDatos && mensajeVacio ? (
        <p className="text-sm text-texto-suave py-8 text-center">{mensajeVacio}</p>
      ) : (
        <>
          <p id={idResumen} className="sr-only">
            {resumen}
          </p>
          <svg
            ref={referencia}
            viewBox={`0 0 ${GEOMETRIA.ancho} ${GEOMETRIA.alto}`}
            width="100%"
            role="img"
            aria-labelledby={idResumen}
            className="block h-auto"
          >
            {eje.marcas.map((marca) => {
              const y = posicionY(marca, eje, GEOMETRIA);
              return (
                <g key={marca}>
                  <line
                    x1={GEOMETRIA.margenIzquierdo}
                    x2={GEOMETRIA.ancho}
                    y1={y}
                    y2={y}
                    className={marca === 0 ? "stroke-borde-fuerte" : "stroke-borde"}
                  />
                  <text
                    x={GEOMETRIA.margenIzquierdo - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-texto-suave text-[10px]"
                  >
                    {formatearConSigno(marca)}
                  </text>
                </g>
              );
            })}
            {dibujadas.map((dibujada, indice) => {
              const columna = columnas[indice];
              // Describe lo dibujado: solo las series visibles.
              const valorEmergente = [
                ...series.flatMap((serie, i) =>
                  estaVisible(i)
                    ? [`${serie.nombre} ${formatear(columna.partes[i])}`]
                    : [],
                ),
                ...(nombreDelNegativo && estaVisible(-1)
                  ? [`${nombreDelNegativo} ${formatear(columna.negativo)}`]
                  : []),
              ].join(", ");
              return (
                <g key={columna.rotulo}>
                  <title>
                    {valorEmergente
                      ? `${columna.rotulo}: ${valorEmergente}`
                      : columna.rotulo}
                  </title>
                  {/* Solo las barras crecen, desde el cero: hacia arriba y, las devoluciones, hacia abajo. */}
                  <g
                    className={clasesDeEntrada(fase, "vertical")}
                    style={{ transformOrigin: `0px ${yCero}px` }}
                  >
                    {dibujada.tramos.map((tramo) => (
                      <rect
                        key={tramo.indiceDeParte}
                        x={dibujada.x}
                        y={tramo.y}
                        width={dibujada.ancho}
                        height={Math.max(tramo.alto, 0)}
                        className={
                          COLORES_DE_GRAFICO[
                            tramo.indiceDeParte === -1
                              ? "devuelto"
                              : series[tramo.indiceDeParte].color
                          ].relleno
                        }
                      />
                    ))}
                  </g>
                  <text
                    x={dibujada.centro}
                    y={GEOMETRIA.alto - 10}
                    textAnchor="middle"
                    className={`fill-texto-suave text-[10px] ${
                      rotularTodos || esRotuloPrincipal(indice)
                        ? ""
                        : "hidden sm:inline"
                    }`}
                  >
                    {columna.rotuloCorto}
                  </text>
                </g>
              );
            })}
            {centroResaltado !== undefined && (
              // Sin eventos de puntero, para no tapar los textos emergentes de las columnas.
              <g className="pointer-events-none">
                <rect
                  x={-anchoDeBanda / 2}
                  y={GEOMETRIA.margenSuperior}
                  width={anchoDeBanda}
                  height={GEOMETRIA.alto - GEOMETRIA.margenSuperior - GEOMETRIA.margenInferior}
                  className={`fill-none stroke-texto-fuerte ${DESLIZAMIENTO}`}
                  style={{ transform: `translateX(${centroResaltado}px)` }}
                  strokeWidth={1.5}
                />
                {etiquetaResaltada && (
                  <text
                    y={GEOMETRIA.margenSuperior - 8}
                    textAnchor="middle"
                    className={`fill-texto-fuerte text-[10px] font-semibold ${DESLIZAMIENTO}`}
                    style={{ transform: `translateX(${centroDelRotulo}px)` }}
                  >
                    {etiquetaResaltada}
                  </text>
                )}
              </g>
            )}
            <line
              x1={GEOMETRIA.margenIzquierdo}
              x2={GEOMETRIA.ancho}
              y1={yCero}
              y2={yCero}
              className="stroke-borde-fuerte"
            />
          </svg>
        </>
      )}

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-texto">
        {leyenda.map(({ indice, color, texto }) => {
          const visible = estaVisible(indice);
          const { fondo, borde } = COLORES_DE_GRAFICO[color];
          const contenido = (
            <>
              <span
                aria-hidden="true"
                className={`inline-block w-3 h-3 rounded-sm ${visible ? fondo : `border-2 ${borde}`}`}
              />
              <span className={visible ? undefined : "line-through"}>{texto}</span>
            </>
          );
          return seriesOcultables ? (
            <li key={indice}>
              <button
                type="button"
                aria-pressed={visible}
                onClick={() => alternarSerie(indice)}
                className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-control border border-borde-fuerte px-2 focus-visible:outline-2 focus-visible:outline-acento"
              >
                {contenido}
              </button>
            </li>
          ) : (
            <li key={indice} className="flex items-center gap-1.5">
              {contenido}
            </li>
          );
        })}
      </ul>

      <TablaDelGrafico
        titulo={titulo}
        rotuloDeFilas={rotuloDeFilas}
        columnas={columnasDeLaTabla}
        filas={columnas.map(filaDeLaTabla)}
        resumida={
          rotuloVerTodas && mensajeVacio
            ? {
                filas: columnas.filter(tieneMovimientos).map(filaDeLaTabla),
                rotuloVerTodas,
                mensajeVacio,
              }
            : undefined
        }
      />
    </figure>
  );
};
