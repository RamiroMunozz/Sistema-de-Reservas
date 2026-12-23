import React, { useEffect, useState } from "react";
import api from "../api/axios";
import type { OcupacionPorFecha, RecaudacionPorFecha } from "../types/index.js";
import { fechaDelNegocio } from "../utils/horaNegocio";
import type { FiltroDePeriodo } from "../utils/filtroReservas";
import { etiquetaDelMes, rangoDelMes } from "../utils/meses";
import { clasesAviso } from "../utils/estilosEstado";
import { clasesDeAtenuado, useConservado } from "../hooks/useConservado";
import { periodoDeComparacion, type DatosDelTablero } from "../utils/tablero";
import FiltroReservas from "./FiltroReservas";
import { GraficosDelTablero } from "./GraficosDelTablero";
import {
  TarjetasDelTablero,
  type EstadoDelTablero,
} from "./TarjetasDelTablero";

interface TableroEstadisticasProps {
  filtro: FiltroDePeriodo;
  onCambioFiltro: (filtro: FiltroDePeriodo) => void;
  /** Cambia tras una acción del dueño que mueve dinero o estados: se vuelve a pedir sin esqueleto (ADM-033). */
  version: number;
}

const consulta = (inicio: string, fin: string): string =>
  `startDate=${inicio}&endDate=${fin}`;

/**
 * Pestaña "Estadísticas": un filtro de día o mes, las tarjetas del día y del mes con su comparación y
 * los gráficos del mes (ADM-039 a ADM-043). Pide siempre el mes completo; cambiar de día dentro del
 * mismo mes no vuelve a pedir.
 */
export const TableroEstadisticas: React.FC<TableroEstadisticasProps> = ({
  filtro,
  onCambioFiltro,
  version,
}) => {
  const mes = filtro.modo === "dia" ? filtro.fecha.slice(0, 7) : filtro.mes;
  const periodo = periodoDeComparacion(mes, fechaDelNegocio(new Date()));
  const { inicio: inicioPrevio, fin: finPrevio } = periodo;
  // La clave identifica el pedido: cambia con el mes o con el período de comparación.
  const clave = `${mes}|${inicioPrevio}|${finPrevio}`;
  const [datos, setDatos] = useState<DatosDelTablero | null>(null);
  // Clave cuyo último pedido obligatorio falló; con otra clave, el aviso desaparece.
  const [claveConError, setClaveConError] = useState<string | null>(null);
  // "Reintentar" sube esta versión para repetir el pedido sin cambiar de mes.
  const [reintentos, setReintentos] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const { startDate, endDate } = rangoDelMes(mes);
    const recaudacionDe = (inicio: string, fin: string) =>
      api.get<RecaudacionPorFecha>(`/admin/recaudacion?${consulta(inicio, fin)}`);
    const ocupacionDe = (inicio: string, fin: string) =>
      api.get<OcupacionPorFecha>(`/admin/ocupacion?${consulta(inicio, fin)}`);

    const obligatorios = Promise.all([
      recaudacionDe(startDate, endDate),
      ocupacionDe(startDate, endDate),
    ]);
    // La comparación es opcional: si falla, las tarjetas se muestran sin ella y sin aviso.
    const opcionales = Promise.allSettled([
      recaudacionDe(inicioPrevio, finPrevio),
      ocupacionDe(inicioPrevio, finPrevio),
    ]);

    Promise.all([obligatorios, opcionales])
      .then(([[recaudacion, ocupacion], [recaudacionPrevia, ocupacionPrevia]]) => {
        if (!isMounted) return;
        setDatos({
          clave,
          recaudacion: recaudacion.data,
          ocupacion: ocupacion.data,
          comparacion:
            recaudacionPrevia.status === "fulfilled" &&
            ocupacionPrevia.status === "fulfilled"
              ? {
                  recaudacion: recaudacionPrevia.value.data,
                  ocupacion: ocupacionPrevia.value.data,
                }
              : null,
        });
        setClaveConError(null);
      })
      .catch((err: unknown) => {
        if (isMounted) {
          console.error("Error al cargar las estadísticas del tablero:", err);
          setClaveConError(clave);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [mes, inicioPrevio, finPrevio, clave, version, reintentos]);

  // Sin estado de carga aparte: se carga mientras los datos no sean de la clave pedida y esta no
  // haya fallado. Mientras tanto se conserva el período anterior completo, con su filtro, así que
  // nunca se mezclan sus valores con el título de otro (ADM-043).
  const error = claveConError === clave;
  const vigentes = datos?.clave === clave ? datos : null;
  const mostrado = useConservado(
    vigentes && !error ? { filtro, datos: vigentes } : null,
    error,
  );
  const estado: EstadoDelTablero = error ? "error" : mostrado ? "listo" : "cargando";
  const atrasado = mostrado !== null && !vigentes;
  const filtroMostrado = mostrado?.filtro ?? filtro;
  const mesMostrado =
    filtroMostrado.modo === "dia" ? filtroMostrado.fecha.slice(0, 7) : filtroMostrado.mes;

  const handleReintentar = () => {
    setClaveConError(null);
    setReintentos((prev) => prev + 1);
  };

  const sinDatos =
    mostrado !== null &&
    mostrado.datos.ocupacion.total.turnos === 0 &&
    mostrado.datos.ocupacion.total.estados.cancelados === 0 &&
    mostrado.datos.recaudacion.total.enLinea === 0 &&
    mostrado.datos.recaudacion.total.enLugar === 0 &&
    mostrado.datos.recaudacion.total.devuelto === 0;

  return (
    <div aria-busy={!vigentes && !error} className="space-y-8">
      <FiltroReservas
        filtro={filtro}
        onCambio={(nuevo) => {
          if (nuevo.modo !== "todas") onCambioFiltro(nuevo);
        }}
        modos={["dia", "mes"]}
        etiqueta="Período de las estadísticas"
      />

      <p aria-live="polite" className="sr-only">
        {estado === "listo" && !atrasado && `Estadísticas de ${etiquetaDelMes(mes)} actualizadas`}
      </p>

      {error && (
        <div
          role="alert"
          className={`p-4 rounded-panel flex flex-wrap items-center justify-between gap-3 text-sm ${clasesAviso("error")}`}
        >
          <span>No se pudieron cargar las estadísticas.</span>
          <button
            type="button"
            onClick={handleReintentar}
            className="px-3 py-1.5 rounded-control border border-error text-error text-xs font-semibold hover:bg-error/10 transition"
          >
            Reintentar
          </button>
        </div>
      )}

      <div aria-busy={atrasado} className={`space-y-8 ${clasesDeAtenuado(atrasado)}`}>
        <TarjetasDelTablero
          filtro={filtroMostrado}
          mes={mesMostrado}
          estado={estado}
          datos={mostrado?.datos ?? null}
          periodo={atrasado ? periodoDeComparacion(mesMostrado, fechaDelNegocio(new Date())) : periodo}
        />

        {estado === "cargando" && (
          <div
            aria-hidden="true"
            className="grid grid-cols-1 lg:grid-cols-2 gap-6"
          >
            {Array.from({ length: 6 }, (_, i) => (
              <div
                key={i}
                className="h-64 rounded-panel bg-superficie border border-borde motion-safe:animate-pulse"
              />
            ))}
          </div>
        )}

        {mostrado &&
          (sinDatos ? (
            <p className="bg-superficie border border-borde rounded-panel p-8 text-center text-texto-suave text-sm">
              No hubo turnos ni ingresos en {etiquetaDelMes(mesMostrado)}.
            </p>
          ) : (
            <GraficosDelTablero
              filtro={filtroMostrado}
              mes={mesMostrado}
              recaudacion={mostrado.datos.recaudacion}
              ocupacion={mostrado.datos.ocupacion}
            />
          ))}
      </div>
    </div>
  );
};
