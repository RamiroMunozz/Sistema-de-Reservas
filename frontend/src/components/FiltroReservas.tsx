import CampoFecha from "./CampoFecha";
import SelectorMes from "./SelectorMes";
import {
  filtroInicialDelModo,
  type FiltroReservas as Filtro,
  type ModoFiltroReservas,
} from "../utils/filtroReservas";

interface FiltroReservasProps {
  filtro: Filtro;
  onCambio: (filtro: Filtro) => void;
}

const MODOS: { modo: ModoFiltroReservas; etiqueta: string }[] = [
  { modo: "todas", etiqueta: "Todas" },
  { modo: "dia", etiqueta: "Día" },
  { modo: "mes", etiqueta: "Mes" },
];

/**
 * Filtro del historial del dueño (ADM-013): "Todas" (inicial), "Día" con el campo de fecha y "Mes"
 * con el selector de mes, sin máximo porque hay turnos futuros. Al cambiar de modo, el valor
 * inicial es el día o el mes actual del negocio.
 */
export default function FiltroReservas({ filtro, onCambio }: FiltroReservasProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 mb-4">
      <div
        role="group"
        aria-label="Filtrar reservas por fecha del turno"
        className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-0.5"
      >
        {MODOS.map(({ modo, etiqueta }) => (
          <button
            key={modo}
            type="button"
            aria-pressed={filtro.modo === modo}
            onClick={() => {
              if (filtro.modo !== modo) onCambio(filtroInicialDelModo(modo));
            }}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors focus:outline-none focus:ring-1 focus:ring-emerald-500 ${
              filtro.modo === modo
                ? "bg-emerald-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {etiqueta}
          </button>
        ))}
      </div>
      {filtro.modo === "dia" && (
        <CampoFecha
          valor={filtro.fecha}
          etiqueta="Fecha del turno"
          onCambio={(fecha) => {
            if (fecha) onCambio({ modo: "dia", fecha });
          }}
        />
      )}
      {filtro.modo === "mes" && (
        <SelectorMes
          mes={filtro.mes}
          onCambio={(mes) => onCambio({ modo: "mes", mes })}
        />
      )}
    </div>
  );
}
