import React, { useState } from "react";
import { mesDelNegocio, rangoDelMes } from "../utils/meses";
import { EstadisticasDelPeriodo } from "./EstadisticasDelPeriodo";
import SelectorMes from "./SelectorMes";

interface ResumenDelMesProps {
  /** Cambia tras una acción del dueño que mueve dinero o estados: se vuelve a pedir sin indicador de carga (ADM-033). */
  version: number;
}

/** Resumen del mes elegido: selector de mes y las tarjetas del mes (ADM-011, ADM-031, ADM-033). */
export const ResumenDelMes: React.FC<ResumenDelMesProps> = ({ version }) => {
  const mesActual = mesDelNegocio(new Date());
  const [mes, setMes] = useState(mesActual);
  const { startDate, endDate } = rangoDelMes(mes);

  return (
    <div className="mb-10 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-white uppercase">
          Resumen del mes
        </h2>
        <SelectorMes mes={mes} onCambio={setMes} maximo={mesActual} />
      </div>
      <EstadisticasDelPeriodo
        inicio={startDate}
        fin={endDate}
        version={version}
      />
    </div>
  );
};
