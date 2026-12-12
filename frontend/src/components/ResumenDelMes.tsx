import React, { useEffect, useState } from "react";
import { Ban, CalendarCheck, DollarSign } from "lucide-react";
import api from "../api/axios";
import type { MetricsSummary, RecaudacionPorFecha } from "../types/index.js";
import { formatearMonto, formatearNeto } from "../utils/cobroPanel";
import { mesDelNegocio, rangoDelMes } from "../utils/meses";
import { RecaudacionPorDia } from "./RecaudacionPorDia";
import SelectorMes from "./SelectorMes";

interface ResumenDelMesProps {
  /** Cambia tras una acción del dueño que mueve dinero o estados: se vuelve a pedir sin indicador de carga (ADM-033). */
  version: number;
}

/** Resumen del mes elegido: tarjetas y lista por día, con su propia carga (ADM-011, ADM-031 a ADM-033). */
export const ResumenDelMes: React.FC<ResumenDelMesProps> = ({ version }) => {
  const mesActual = mesDelNegocio(new Date());
  const [mes, setMes] = useState(mesActual);
  const [metricas, setMetricas] = useState<MetricsSummary | null>(null);
  const [recaudacion, setRecaudacion] = useState<RecaudacionPorFecha | null>(
    null,
  );
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  // "Reintentar" sube esta versión para repetir el pedido sin cambiar de mes.
  const [reintentos, setReintentos] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const { startDate, endDate } = rangoDelMes(mes);
    const periodo = `startDate=${startDate}&endDate=${endDate}`;

    Promise.all([
      api.get<{ summary: MetricsSummary }>(`/admin/metrics?${periodo}`),
      api.get<RecaudacionPorFecha>(`/admin/recaudacion?${periodo}`),
    ])
      .then(([metricasRes, recaudacionRes]) => {
        if (isMounted) {
          setMetricas(metricasRes.data.summary);
          setRecaudacion(recaudacionRes.data);
          setError(false);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          console.error("Error al cargar el resumen del mes:", err);
          setError(true);
        }
      })
      .finally(() => {
        if (isMounted) {
          setCargando(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [mes, version, reintentos]);

  // El indicador de carga se activa aquí y no dentro del efecto (react-hooks).
  const handleCambioDeMes = (mesNuevo: string) => {
    setCargando(true);
    setMes(mesNuevo);
  };

  const handleReintentar = () => {
    setCargando(true);
    setReintentos((prev) => prev + 1);
  };

  const neto = recaudacion?.total.neto ?? 0;

  return (
    <div className="mb-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-white uppercase">
          Resumen del mes
        </h2>
        <SelectorMes mes={mes} onCambio={handleCambioDeMes} maximo={mesActual} />
      </div>

      {error && (
        <div
          role="alert"
          className="p-4 rounded-xl flex flex-wrap items-center justify-between gap-3 border text-sm bg-red-500/10 border-red-500/30 text-red-400"
        >
          <span>No se pudo cargar el resumen.</span>
          <button
            type="button"
            onClick={handleReintentar}
            disabled={cargando}
            className="px-3 py-1.5 rounded-lg border border-red-500/40 text-xs font-semibold hover:bg-red-500/20 transition disabled:opacity-50"
          >
            Reintentar
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex items-center gap-4 shadow-lg">
          <div className="p-3.5 bg-emerald-500/20 text-emerald-400 rounded-xl border border-emerald-500/30">
            <DollarSign className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-400 font-semibold block uppercase">
              Recaudación
            </span>
            <span className="text-2xl font-bold text-white">
              {cargando ? "..." : formatearNeto(neto)}
            </span>
            <span className="text-[11px] text-slate-400 block mt-1">
              En línea{" "}
              {cargando ? "..." : formatearMonto(recaudacion?.total.enLinea ?? 0)}
              {" · "}En el lugar{" "}
              {cargando ? "..." : formatearMonto(recaudacion?.total.enLugar ?? 0)}
              {" · "}Devuelto{" "}
              {cargando ? "..." : formatearMonto(recaudacion?.total.devuelto ?? 0)}
            </span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex items-center gap-4 shadow-lg">
          <div className="p-3.5 bg-blue-500/20 text-blue-400 rounded-xl border border-blue-500/30">
            <CalendarCheck className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-400 font-semibold block uppercase">
              Reservas Confirmadas
            </span>
            <span className="text-2xl font-bold text-white">
              {cargando ? "..." : metricas?.confirmedCount || 0}
            </span>
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl flex items-center gap-4 shadow-lg">
          <div className="p-3.5 bg-red-500/20 text-red-400 rounded-xl border border-red-500/30">
            <Ban className="w-6 h-6" />
          </div>
          <div>
            <span className="text-xs text-slate-400 font-semibold block uppercase">
              Reservas Canceladas
            </span>
            <span className="text-2xl font-bold text-white">
              {cargando ? "..." : metricas?.cancelledCount || 0}
            </span>
          </div>
        </div>
      </div>

      {recaudacion && <RecaudacionPorDia dias={recaudacion.porDia} />}
    </div>
  );
};
