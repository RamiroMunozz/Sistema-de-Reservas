import React from "react";
import {
  TONO_ESTADO_RESERVA,
  clasesInsignia,
  clasesTarjetaReserva,
} from "../utils/estilosEstado";
import type { IdTema } from "../utils/tema";
import type { EstadoAgenda } from "../types/index.js";

const HORARIOS = ["17:00", "18:00", "19:00"];

interface ReservaDeEjemplo {
  hora: string;
  estado: EstadoAgenda;
  palabra: string;
}

const RESERVAS: ReservaDeEjemplo[] = [
  { hora: "18:00", estado: "CONFIRMED", palabra: "Confirmada" },
  { hora: "19:00", estado: "PENDING", palabra: "Pendiente de pago" },
];

// Ejemplo del negocio pintado con otro tema (ADM-062, D26). `data-theme` vuelve a resolver los
// tokens en este bloque, así que fondo y texto se fijan aquí. Es decorativo: sin controles.
export const VistaPreviaTema: React.FC<{ tema: IdTema }> = ({ tema }) => (
  <div
    data-theme={tema}
    aria-hidden="true"
    className="overflow-hidden rounded-panel border border-borde-fuerte bg-fondo text-texto text-xs"
  >
    <div className="flex items-center justify-between gap-2 border-b border-borde bg-superficie px-3 py-2">
      <span className="min-w-0 truncate text-sm font-bold text-acento-texto">Tu negocio</span>
      <span className="shrink-0 font-semibold text-texto-suave">Mi Perfil</span>
    </div>

    <div className="space-y-3 p-3">
      <div className="grid grid-cols-3 gap-2">
        {HORARIOS.map((hora) => (
          <span
            key={hora}
            className="rounded-control border border-borde-fuerte bg-campo py-1.5 text-center font-semibold"
          >
            {hora}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {RESERVAS.map((reserva) => (
          <div
            key={reserva.hora}
            className={`flex min-w-0 flex-col items-start gap-1 rounded-panel border p-2 ${clasesTarjetaReserva(reserva.estado)}`}
          >
            <span className="max-w-full truncate font-semibold">
              {reserva.hora} · Cliente de ejemplo
            </span>
            <span
              className={`text-[10px] font-semibold ${clasesInsignia(TONO_ESTADO_RESERVA[reserva.estado])}`}
            >
              {reserva.palabra}
            </span>
          </div>
        ))}
      </div>

      <span className="block rounded-control bg-acento py-2 text-center text-sm font-bold text-sobre-acento">
        Reservar
      </span>
    </div>
  </div>
);
