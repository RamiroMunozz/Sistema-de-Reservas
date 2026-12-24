import React, { useEffect, useRef } from "react";
import {
  Calendar,
  ChartColumn,
  Layers,
  LayoutGrid,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { IdPestana, Pestana } from "../utils/pestanasPanel";

const ICONOS: Record<IdPestana, LucideIcon> = {
  estadisticas: ChartColumn,
  grid: LayoutGrid,
  courts: Layers,
  bookings: Calendar,
  configuracion: Settings,
};

interface BarraPestanasProps {
  pestanas: readonly Pestana[];
  activa: IdPestana;
  onElegir: (pestana: IdPestana) => void;
}

export const BarraPestanas: React.FC<BarraPestanasProps> = ({
  pestanas,
  activa,
  onElegir,
}) => {
  const barraRef = useRef<HTMLDivElement | null>(null);
  const botonActivoRef = useRef<HTMLButtonElement | null>(null);

  // Deja a la vista la pestaña activa moviendo solo la barra (D18): `scrollIntoView` también
  // puede desplazar la página.
  useEffect(() => {
    const barra = barraRef.current;
    const boton = botonActivoRef.current;
    if (!barra || !boton) return;
    const limites = barra.getBoundingClientRect();
    const posicion = boton.getBoundingClientRect();
    if (posicion.left < limites.left) barra.scrollLeft -= limites.left - posicion.left;
    else if (posicion.right > limites.right) barra.scrollLeft += posicion.right - limites.right;
  }, [activa]);

  return (
    <div
      ref={barraRef}
      className="flex min-w-0 max-w-full overflow-x-auto bg-superficie border border-borde p-1 rounded-panel"
    >
      {pestanas.map(({ id, rotulo }) => {
        const Icono = ICONOS[id];
        return (
          <button
            key={id}
            type="button"
            ref={activa === id ? botonActivoRef : null}
            onClick={() => onElegir(id)}
            className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-control text-xs font-bold transition flex items-center gap-2 ${
              activa === id
                ? "bg-acento text-sobre-acento"
                : "text-texto-suave hover:text-texto-fuerte"
            }`}
          >
            <Icono className="w-4 h-4" />
            {rotulo}
          </button>
        );
      })}
    </div>
  );
};
