import React from "react";

interface EncabezadoSeccionProps {
  titulo: string;
  descripcion: string;
  /** Botón principal de la sección, a la derecha del título. */
  accion?: React.ReactNode;
}

export const EncabezadoSeccion: React.FC<EncabezadoSeccionProps> = ({
  titulo,
  descripcion,
  accion,
}) => (
  <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
    <div className="min-w-0">
      <h2 className="text-xl font-bold text-texto-fuerte">{titulo}</h2>
      <p className="text-sm text-texto-suave">{descripcion}</p>
    </div>
    {accion}
  </div>
);
