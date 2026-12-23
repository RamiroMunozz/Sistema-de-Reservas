import React, { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

interface VentanaDialogoProps {
  titulo: string;
  /** Lo llaman el botón "Cerrar", Esc (evento `close`) y el clic en el fondo. */
  onCerrar: () => void;
  children: React.ReactNode;
  /** "normal" (28 rem, por defecto) o "ancha" (48 rem). */
  ancho?: keyof typeof ANCHOS;
}

const ANCHOS = {
  normal: "w-[min(28rem,calc(100vw-2rem))]",
  ancha: "w-[min(48rem,calc(100vw-2rem))]",
} as const;

/**
 * Ventana modal sobre el `<dialog>` nativo (ADM-045): `showModal()` deja el resto del
 * documento inerte, atrapa el foco y da Esc y `::backdrop`. Se monta solo cuando hay
 * algo que mostrar. El foco inicial va en "Cerrar" y al desmontarse vuelve al
 * elemento que la abrió.
 */
export const VentanaDialogo: React.FC<VentanaDialogoProps> = ({
  titulo,
  onCerrar,
  children,
  ancho = "normal",
}) => {
  const idTitulo = useId();
  const dialogo = useRef<HTMLDialogElement>(null);
  const botonCerrar = useRef<HTMLButtonElement>(null);
  // El clic en el fondo solo cierra si el `pointerdown` también empezó ahí (una
  // selección de texto arrastrada hacia afuera no cierra la ventana).
  const pulsoEnElFondo = useRef(false);
  // Elemento que tenía el foco al abrir. Se guarda una sola vez: con el doble montaje
  // de StrictMode la segunda pasada del efecto vería el botón "Cerrar" como anterior.
  const origenDelFoco = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const elemento = dialogo.current;
    if (!elemento) return;
    if (origenDelFoco.current === null) {
      origenDelFoco.current =
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : null;
    }
    const anterior = origenDelFoco.current;
    // Guarda contra el doble montaje de StrictMode: `showModal()` lanza si ya está abierto.
    if (!elemento.open) elemento.showModal();
    botonCerrar.current?.focus();
    return () => {
      // No se llama a `close()`: al quitarse del documento el navegador lo saca de la
      // capa superior, y un `close()` dispararía `onClose` (y `onCerrar`) tras el remontaje.
      if (anterior?.isConnected) anterior.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialogo}
      aria-modal="true"
      aria-labelledby={idTitulo}
      onClose={onCerrar}
      onPointerDown={(evento) => {
        pulsoEnElFondo.current = evento.target === evento.currentTarget;
      }}
      onClick={(evento) => {
        if (evento.target === evento.currentTarget && pulsoEnElFondo.current) {
          onCerrar();
        }
      }}
      className={`m-auto ${ANCHOS[ancho]} max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-panel border border-borde bg-superficie p-0 text-texto backdrop:bg-velo`}
    >
      <div className="w-full p-5">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={idTitulo} className="min-w-0 break-words text-lg font-bold text-texto-fuerte">
            {titulo}
          </h2>
          <button
            ref={botonCerrar}
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            title="Cerrar"
            className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-control text-texto-suave transition hover:text-texto-fuerte focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acento"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
};
