import React from "react";
import { VentanaDialogo } from "./VentanaDialogo";
import type { ResumenDeCobro } from "../utils/cobroPanel";
import {
  TONO_INVITADO,
  TONO_RESUMEN_COBRO,
  clasesInsignia,
} from "../utils/estilosEstado";

interface DetalleReservaProps {
  /** "Reserva de Ana Pérez": también es el nombre accesible de la ventana. */
  titulo: string;
  esInvitado: boolean;
  cancha: string;
  turno: string;
  estado: string;
  /** El mismo chip de cobro de la tarjeta. */
  resumen: ResumenDeCobro | null;
  /** `null`: "Sin teléfono de contacto." */
  telefono: string | null;
  /** Botón de contacto por WhatsApp (o `null` sin contacto). */
  contacto: React.ReactNode;
  sena: React.ReactNode;
  precio: string;
  /** Datos de cobro y sus acciones (`CobroReserva`). */
  cobro: React.ReactNode;
  onCerrar: () => void;
}

const Fila: React.FC<{ rotulo: string; children: React.ReactNode }> = ({
  rotulo,
  children,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
    <dt className="text-xs font-semibold uppercase text-texto-suave">{rotulo}</dt>
    <dd className="min-w-0 text-sm text-texto">{children}</dd>
  </div>
);

/** Detalle completo de una reserva de la grilla en una ventana modal (ADM-045). */
export const DetalleReserva: React.FC<DetalleReservaProps> = ({
  titulo,
  esInvitado,
  cancha,
  turno,
  estado,
  resumen,
  telefono,
  contacto,
  sena,
  precio,
  cobro,
  onCerrar,
}) => (
  <VentanaDialogo titulo={titulo} onCerrar={onCerrar}>
    <div className="space-y-4">
      {esInvitado && (
        <span
          className={`inline-block rounded-control px-1.5 py-0.5 text-[9px] font-bold uppercase ${clasesInsignia(TONO_INVITADO)}`}
        >
          Invitado
        </span>
      )}

      <dl className="space-y-2.5">
        <Fila rotulo="Cancha">{cancha}</Fila>
        <Fila rotulo="Turno">{turno}</Fila>
        <Fila rotulo="Estado">{estado}</Fila>
        <Fila rotulo="Precio">
          <span className="font-semibold text-texto-fuerte">{precio}</span>
        </Fila>
        {resumen && (
          <Fila rotulo="Cobro">
            <span
              className={`inline-block rounded-control px-1.5 py-0.5 text-xs font-semibold ${clasesInsignia(TONO_RESUMEN_COBRO[resumen.tono])}`}
            >
              {resumen.texto}
            </span>
          </Fila>
        )}
        <Fila rotulo="Contacto">
          {telefono ? (
            <span className="flex flex-wrap items-center gap-2">
              <span>{telefono}</span>
              {contacto}
            </span>
          ) : (
            "Sin teléfono de contacto."
          )}
        </Fila>
        {sena && <Fila rotulo="Seña">{sena}</Fila>}
      </dl>

      {cobro && <div className="border-t border-borde pt-3">{cobro}</div>}
    </div>
  </VentanaDialogo>
);
