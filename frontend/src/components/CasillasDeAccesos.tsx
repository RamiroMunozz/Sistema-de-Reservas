import React from "react";
import { ACCESOS, alternarAcceso, type Permiso } from "../utils/accesos";

interface CasillasDeAccesosProps {
  marcados: Permiso[];
  error?: string;
  /** Las casillas no admiten `readOnly`: se ignora el cambio y conservan el foco. */
  soloLectura: boolean;
  refPrimera: React.Ref<HTMLInputElement>;
  onCambio: (permisos: Permiso[]) => void;
}

export const CasillasDeAccesos: React.FC<CasillasDeAccesosProps> = ({
  marcados,
  error,
  soloLectura,
  refPrimera,
  onCambio,
}) => (
  <fieldset className="min-w-0">
    <legend className="text-sm font-bold text-texto-fuerte">Accesos</legend>
    <p className="text-xs text-texto-suave mb-2">
      Siempre puede ver la grilla, cargar turnos y cambiar su estado.
    </p>
    {error && (
      <p id="empleado-permisos-error" role="alert" className="text-xs text-error mb-2">
        {error}
      </p>
    )}
    <div className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
      {ACCESOS.map((acceso, indice) => {
        const id = `empleado-acceso-${acceso.permiso}`;
        return (
          <div key={acceso.permiso} className="min-w-0">
            <label className="flex min-h-11 items-center gap-3 text-sm text-texto-fuerte">
              <input
                id={id}
                ref={indice === 0 ? refPrimera : undefined}
                type="checkbox"
                checked={marcados.includes(acceso.permiso)}
                onChange={() => {
                  if (!soloLectura) onCambio(alternarAcceso(marcados, acceso.permiso));
                }}
                aria-disabled={soloLectura || undefined}
                aria-invalid={error ? true : undefined}
                aria-describedby={
                  error ? `${id}-ayuda empleado-permisos-error` : `${id}-ayuda`
                }
                className="size-5 shrink-0 accent-acento"
              />
              <span className="min-w-0 break-words">{acceso.etiqueta}</span>
            </label>
            <p id={`${id}-ayuda`} className="pl-8 text-xs text-texto-suave break-words">
              {acceso.ayuda}
            </p>
          </div>
        );
      })}
    </div>
  </fieldset>
);
