import React, { useEffect, useState } from "react";
import { Ban, CalendarCheck, DollarSign } from "lucide-react";
import api from "../api/axios";
import type { MetricsSummary, RecaudacionPorFecha } from "../types/index.js";
import { formatearMonto, formatearNeto } from "../utils/cobroPanel";
import { clasesAviso } from "../utils/estilosEstado";
import { clasesDeAtenuado, useConservado } from "../hooks/useConservado";
import { TarjetaEstadistica } from "./TarjetaEstadistica";

interface EstadisticasDelPeriodoProps {
  /** Primer día del período, `YYYY-MM-DD`. */
  inicio: string;
  /** Último día del período, `YYYY-MM-DD` (igual a `inicio` para un solo día). */
  fin: string;
  /** Título opcional sobre las tarjetas; sin título solo se dibujan las tarjetas. */
  titulo?: string;
  /** Cambia tras una acción del dueño que mueve dinero o estados: se vuelve a pedir sin indicador de carga (ADM-033). */
  version: number;
}

interface DatosDelPeriodo {
  /** Período al que pertenecen los datos, para saber si siguen vigentes. */
  clave: string;
  metricas: MetricsSummary;
  recaudacion: RecaudacionPorFecha;
}

/**
 * Tarjetas de estadísticas de un período (Recaudación con su desglose, Reservas Confirmadas y
 * Reservas Canceladas) con su propia carga: un día, un mes o cualquier rango de hasta 31 días
 * (ADM-011, ADM-035). Se usa en el resumen del mes, en la grilla del día y en "Todas las Reservas".
 */
export const EstadisticasDelPeriodo: React.FC<EstadisticasDelPeriodoProps> = ({
  inicio,
  fin,
  titulo,
  version,
}) => {
  const clave = `${inicio}|${fin}`;
  const [datos, setDatos] = useState<DatosDelPeriodo | null>(null);
  // Período cuyo último pedido falló; con otro período, el aviso desaparece.
  const [claveConError, setClaveConError] = useState<string | null>(null);
  // "Reintentar" sube esta versión para repetir el pedido sin cambiar de período.
  const [reintentos, setReintentos] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const periodo = `startDate=${inicio}&endDate=${fin}`;
    const claveDelPedido = `${inicio}|${fin}`;

    Promise.all([
      api.get<{ summary: MetricsSummary }>(`/admin/metrics?${periodo}`),
      api.get<RecaudacionPorFecha>(`/admin/recaudacion?${periodo}`),
    ])
      .then(([metricasRes, recaudacionRes]) => {
        if (isMounted) {
          setDatos({
            clave: claveDelPedido,
            metricas: metricasRes.data.summary,
            recaudacion: recaudacionRes.data,
          });
          setClaveConError(null);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          console.error("Error al cargar las estadísticas del período:", err);
          setClaveConError(claveDelPedido);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [inicio, fin, version, reintentos]);

  // No hay estado de carga aparte: se carga mientras los datos no sean del período pedido y
  // este no haya fallado. Así ni el cambio de período ni "Reintentar" tocan estado en el efecto.
  const vigentes = datos?.clave === clave ? datos : null;
  const error = claveConError === clave;
  const cargando = !vigentes && !error;
  // Mientras carga se conservan el título y los valores del período anterior (ADM-035).
  const conservado = useConservado(vigentes && !error ? { titulo, datos: vigentes } : null);
  const anterior = cargando ? conservado : null;
  const sinValores = cargando && !anterior;
  const tituloMostrado = anterior ? anterior.titulo : titulo;

  const handleReintentar = () => {
    setClaveConError(null);
    setReintentos((prev) => prev + 1);
  };

  const mostrados = anterior ? anterior.datos : datos;
  const recaudacion = mostrados?.recaudacion;
  const metricas = mostrados?.metricas;

  return (
    <div aria-busy={cargando} className={`space-y-6 ${clasesDeAtenuado(anterior !== null)}`}>
      {tituloMostrado && (
        <h2 className="text-sm font-bold text-texto-fuerte uppercase">{tituloMostrado}</h2>
      )}

      {error && (
        <div
          role="alert"
          className={`p-4 rounded-panel flex flex-wrap items-center justify-between gap-3 text-sm ${clasesAviso("error")}`}
        >
          <span>No se pudo cargar el resumen.</span>
          <button
            type="button"
            onClick={handleReintentar}
            className="px-3 py-1.5 rounded-control border border-error text-error text-xs font-semibold hover:bg-error/10 transition"
          >
            Reintentar
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 items-stretch gap-6">
        <TarjetaEstadistica
          icono={<DollarSign className="w-6 h-6" />}
          tono="exito"
          etiqueta="Recaudación"
          valor={sinValores ? "..." : formatearNeto(recaudacion?.total.neto ?? 0)}
          desglose={
            <>
              En línea{" "}
              {sinValores ? "..." : formatearMonto(recaudacion?.total.enLinea ?? 0)}
              {" · "}En el lugar{" "}
              {sinValores ? "..." : formatearMonto(recaudacion?.total.enLugar ?? 0)}
              {" · "}Devuelto{" "}
              {sinValores ? "..." : formatearMonto(recaudacion?.total.devuelto ?? 0)}
            </>
          }
        />
        <TarjetaEstadistica
          icono={<CalendarCheck className="w-6 h-6" />}
          tono="info"
          etiqueta="Reservas Confirmadas"
          valor={sinValores ? "..." : metricas?.confirmedCount || 0}
        />
        <TarjetaEstadistica
          icono={<Ban className="w-6 h-6" />}
          tono="error"
          etiqueta="Reservas Canceladas"
          valor={sinValores ? "..." : metricas?.cancelledCount || 0}
        />
      </div>
    </div>
  );
};
