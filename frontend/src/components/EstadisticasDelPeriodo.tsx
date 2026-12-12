import React, { useEffect, useState } from "react";
import { Ban, CalendarCheck, DollarSign } from "lucide-react";
import api from "../api/axios";
import type { MetricsSummary, RecaudacionPorFecha } from "../types/index.js";
import { formatearMonto, formatearNeto } from "../utils/cobroPanel";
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
  const cargando = datos?.clave !== clave && claveConError !== clave;
  const error = claveConError === clave;

  const handleReintentar = () => {
    setClaveConError(null);
    setReintentos((prev) => prev + 1);
  };

  const recaudacion = datos?.recaudacion;
  const metricas = datos?.metricas;

  return (
    <div className="space-y-6">
      {titulo && (
        <h2 className="text-sm font-bold text-white uppercase">{titulo}</h2>
      )}

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl flex flex-wrap items-center justify-between gap-3 border text-sm bg-red-500/10 border-red-500/30 text-red-400"
        >
          <span>No se pudo cargar el resumen.</span>
          <button
            type="button"
            onClick={handleReintentar}
            className="px-3 py-1.5 rounded-lg border border-red-500/40 text-xs font-semibold hover:bg-red-500/20 transition"
          >
            Reintentar
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 items-stretch gap-6">
        <TarjetaEstadistica
          icono={<DollarSign className="w-6 h-6" />}
          colorIcono="bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
          etiqueta="Recaudación"
          valor={cargando ? "..." : formatearNeto(recaudacion?.total.neto ?? 0)}
          desglose={
            <>
              En línea{" "}
              {cargando ? "..." : formatearMonto(recaudacion?.total.enLinea ?? 0)}
              {" · "}En el lugar{" "}
              {cargando ? "..." : formatearMonto(recaudacion?.total.enLugar ?? 0)}
              {" · "}Devuelto{" "}
              {cargando ? "..." : formatearMonto(recaudacion?.total.devuelto ?? 0)}
            </>
          }
        />
        <TarjetaEstadistica
          icono={<CalendarCheck className="w-6 h-6" />}
          colorIcono="bg-blue-500/20 text-blue-400 border-blue-500/30"
          etiqueta="Reservas Confirmadas"
          valor={cargando ? "..." : metricas?.confirmedCount || 0}
        />
        <TarjetaEstadistica
          icono={<Ban className="w-6 h-6" />}
          colorIcono="bg-red-500/20 text-red-400 border-red-500/30"
          etiqueta="Reservas Canceladas"
          valor={cargando ? "..." : metricas?.cancelledCount || 0}
        />
      </div>
    </div>
  );
};
