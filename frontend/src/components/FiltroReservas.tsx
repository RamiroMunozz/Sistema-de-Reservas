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
  /** Modos que se ofrecen; por defecto los tres del historial. El tablero pasa `["dia", "mes"]` (ADM-039). */
  modos?: ModoFiltroReservas[];
  /** Nombre accesible del grupo de botones. */
  etiqueta?: string;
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
export default function FiltroReservas({
  filtro,
  onCambio,
  modos = ["todas", "dia", "mes"],
  etiqueta = "Filtrar reservas por fecha del turno",
}: FiltroReservasProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 mb-4">
      <div
        role="group"
        aria-label={etiqueta}
        className="inline-flex rounded-control border border-borde-fuerte bg-campo p-0.5"
      >
        {MODOS.filter(({ modo }) => modos.includes(modo)).map(
          ({ modo, etiqueta: rotulo }) => (
            <button
              key={modo}
              type="button"
              aria-pressed={filtro.modo === modo}
              onClick={() => {
                if (filtro.modo !== modo) onCambio(filtroInicialDelModo(modo));
              }}
              className={`px-3 py-1.5 rounded-control text-sm font-medium transition-colors focus:outline-none focus:ring-1 focus:ring-acento ${
                filtro.modo === modo
                  ? "bg-acento text-sobre-acento"
                  : "text-texto-suave hover:text-texto-fuerte"
              }`}
            >
              {rotulo}
            </button>
          ),
        )}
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
