import React from "react";
import { DollarSign } from "lucide-react";
import type { RecaudacionDelDia } from "../types/index.js";
import { formatearMonto, formatearNeto } from "../utils/cobroPanel";
import { TarjetaEstadistica } from "./TarjetaEstadistica";

interface RecaudacionPorDiaProps {
  /** Un elemento por día del mes, en orden ascendente (ADM-026). */
  dias: RecaudacionDelDia[];
}

const formateadorDeFecha = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** "lun 7 dic" a partir de un día `YYYY-MM-DD`, sin pasar por la zona del navegador. */
const etiquetaDelDia = (fecha: string): string => {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  return formateadorDeFecha
    .format(new Date(Date.UTC(anio, mes - 1, dia)))
    .replace(/[.,]/g, "");
};

const tieneMovimiento = (dia: RecaudacionDelDia): boolean =>
  dia.enLinea !== 0 || dia.enLugar !== 0 || dia.devuelto !== 0;

/** Lista "Por día" del resumen del mes: solo los días con movimientos, del más reciente al más antiguo (ADM-032). */
export const RecaudacionPorDia: React.FC<RecaudacionPorDiaProps> = ({
  dias,
}) => {
  const conMovimiento = dias.filter(tieneMovimiento).reverse();

  return (
    <section className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg">
      <h2 className="text-sm font-bold text-white uppercase mb-1">Por día</h2>
      <p className="text-xs text-slate-400 mb-4">
        Una misma reserva puede sumar en dos días: la seña el día del pago y el
        saldo el día del cobro. Las devoluciones restan el día en que se hacen.
      </p>
      {conMovimiento.length === 0 ? (
        <p className="text-sm text-slate-400">No hubo ingresos en este mes.</p>
      ) : (
        <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 items-stretch gap-4">
          {conMovimiento.map((dia) => (
            <li key={dia.fecha}>
              <TarjetaEstadistica
                icono={<DollarSign className="w-6 h-6" />}
                colorIcono="bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
                etiqueta={etiquetaDelDia(dia.fecha)}
                valor={formatearNeto(dia.neto)}
                colorValor={dia.neto < 0 ? "text-red-400" : "text-white"}
                desglose={
                  <>
                    En línea {formatearMonto(dia.enLinea)} · En el lugar{" "}
                    {formatearMonto(dia.enLugar)} · Devuelto{" "}
                    {formatearMonto(dia.devuelto)}
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
