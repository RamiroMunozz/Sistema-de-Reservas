import { useRef } from "react";
import { Calendar } from "lucide-react";

interface CampoFechaProps {
  /** Fecha en formato `YYYY-MM-DD`. */
  valor: string;
  onCambio: (valor: string) => void;
  /** Etiqueta accesible del campo. */
  etiqueta: string;
  id?: string;
  className?: string;
  /** Con `true`, un campo vaciado emite `""`; por defecto se conserva la última fecha válida. */
  permitirVacio?: boolean;
}

/**
 * Campo de fecha según el tema (ADM-034): el calendario nativo toma el `color-scheme`
 * del tema vigente (heredado de `<html>`) y el icono nativo se oculta para mostrar uno
 * propio, siempre visible.
 */
export default function CampoFecha({
  valor,
  onCambio,
  etiqueta,
  id,
  className = "",
  permitirVacio = false,
}: CampoFechaProps) {
  const referencia = useRef<HTMLInputElement>(null);

  const abrirCalendario = () => {
    const campo = referencia.current;
    if (!campo) return;
    try {
      // Requiere activación del usuario: el clic del botón la da.
      campo.showPicker();
    } catch {
      // Sin soporte o bloqueado por el navegador: queda el teclado.
      campo.focus();
    }
  };

  return (
    <div className="relative inline-flex items-center">
      <input
        ref={referencia}
        id={id}
        type="date"
        value={valor}
        aria-label={etiqueta}
        onChange={(e) => {
          // Un campo borrado o a medio escribir emite "": salvo con `permitirVacio`, se ignora y el campo conserva la última fecha válida.
          if (e.target.value || permitirVacio) {
            onCambio(e.target.value);
          }
        }}
        className={`bg-campo border border-borde-fuerte rounded-control pl-3 pr-11 py-2.5 text-sm text-texto-fuerte [&::-webkit-calendar-picker-indicator]:hidden focus:outline-none focus:border-acento ${className}`}
      />
      <button
        type="button"
        aria-label="Abrir calendario"
        onClick={abrirCalendario}
        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-acento-texto hover:text-acento-hover focus:outline-none focus:text-texto-fuerte"
      >
        <Calendar className="w-4 h-4" />
      </button>
    </div>
  );
}
