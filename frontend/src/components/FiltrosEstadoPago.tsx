import { useId } from "react";
import {
  OPCIONES_ESTADO,
  OPCIONES_PAGO,
  type FiltroEstadoPanel,
  type FiltroPago,
  type OpcionDeFiltro,
} from "../utils/filtroEstadoPago";

interface GrupoDeOpcionesProps<T extends string> {
  rotulo: string;
  opciones: ReadonlyArray<OpcionDeFiltro<T>>;
  valor: T;
  onCambio: (valor: T) => void;
}

/** Selección única con botones `aria-pressed`; el rótulo visible nombra al grupo. */
const GrupoDeOpciones = <T extends string>({
  rotulo,
  opciones,
  valor,
  onCambio,
}: GrupoDeOpcionesProps<T>) => {
  const idRotulo = useId();
  return (
    <div className="flex flex-col gap-2">
      <span id={idRotulo} className="text-xs font-semibold text-texto-suave">
        {rotulo}
      </span>
      <div role="group" aria-labelledby={idRotulo} className="flex flex-wrap gap-2">
        {opciones.map((opcion) => (
          <button
            key={opcion.valor}
            type="button"
            aria-pressed={valor === opcion.valor}
            onClick={() => onCambio(opcion.valor)}
            className={`min-h-11 px-4 rounded-control border text-sm font-medium motion-safe:transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-acento ${
              valor === opcion.valor
                ? "bg-acento border-acento text-sobre-acento"
                : "bg-fondo border-borde-fuerte text-texto-suave hover:text-texto-fuerte"
            }`}
          >
            {opcion.rotulo}
          </button>
        ))}
      </div>
    </div>
  );
};

interface FiltrosEstadoPagoProps {
  estado: FiltroEstadoPanel;
  pago: FiltroPago;
  onEstado: (estado: FiltroEstadoPanel) => void;
  onPago: (pago: FiltroPago) => void;
}

/** Filtros del historial por estado y por pago (ADM-064). */
export const FiltrosEstadoPago = ({
  estado,
  pago,
  onEstado,
  onPago,
}: FiltrosEstadoPagoProps) => (
  <div className="mb-6 space-y-3">
    <GrupoDeOpciones
      rotulo="Estado"
      opciones={OPCIONES_ESTADO}
      valor={estado}
      onCambio={onEstado}
    />
    <GrupoDeOpciones
      rotulo="Pago"
      opciones={OPCIONES_PAGO}
      valor={pago}
      onCambio={onPago}
    />
  </div>
);
