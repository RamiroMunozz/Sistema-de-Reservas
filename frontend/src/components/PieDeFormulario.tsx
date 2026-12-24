import React, { useEffect, useRef } from "react";

interface PieDeFormularioProps {
  hayCambios: boolean;
  guardando: boolean;
  /** El último guardado salió bien y no se volvió a modificar. */
  guardado: boolean;
  rotuloGuardar: string;
  onDescartar: () => void;
}

// Pie común de los formularios de Configuración (ADM-066, D25): estado, "Descartar" y guardar.
export const PieDeFormulario: React.FC<PieDeFormularioProps> = ({
  hayCambios,
  guardando,
  guardado,
  rotuloGuardar,
  onDescartar,
}) => {
  const refEstado = useRef<HTMLParagraphElement>(null);
  const refGuardar = useRef<HTMLButtonElement>(null);
  const guardandoAntes = useRef(guardando);

  // Al deshabilitarse, el control con el foco lo pierde. Cuando termina el pedido vuelve al botón de
  // guardar o, si quedó deshabilitado, al estado; así con teclado no se empieza desde el principio.
  useEffect(() => {
    const termino = guardandoAntes.current && !guardando;
    guardandoAntes.current = guardando;
    if (!termino) return;

    const enfocado = document.activeElement;
    const sinFoco =
      enfocado === null || enfocado === document.body || enfocado.matches(":disabled");
    if (!sinFoco) return;

    const boton = refGuardar.current;
    (boton !== null && !boton.disabled ? boton : refEstado.current)?.focus();
  }, [guardando]);

  const descartar = () => {
    onDescartar();
    // "Descartar" queda deshabilitado: el foco pasa al estado, que además anuncia el resultado.
    refEstado.current?.focus();
  };

  const estado = hayCambios
    ? "Cambios sin guardar"
    : guardado
      ? "Cambios guardados"
      : "Sin cambios";

  return (
    <div className="flex flex-col gap-3 border-t border-borde pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p
        ref={refEstado}
        role="status"
        tabIndex={-1}
        className="-mx-1 px-1 rounded-control text-xs text-texto-suave focus:outline-none focus-visible:ring-2 focus-visible:ring-acento"
      >
        {estado}
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <button
          type="button"
          onClick={descartar}
          disabled={!hayCambios || guardando}
          className="min-h-11 px-4 py-2 bg-superficie border border-borde-fuerte text-texto hover:text-texto-fuerte font-bold rounded-control text-sm transition disabled:opacity-50"
        >
          Descartar
        </button>
        <button
          ref={refGuardar}
          type="submit"
          disabled={!hayCambios || guardando}
          className="min-h-11 px-4 py-2 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition disabled:opacity-50"
        >
          {guardando ? "Guardando..." : rotuloGuardar}
        </button>
      </div>
    </div>
  );
};
