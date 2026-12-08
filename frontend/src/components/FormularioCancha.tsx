import React, { useId, useState } from "react";
import type { DatosCancha, Sport, Surface } from "../types/index.js";
import {
  LARGO_MAXIMO_NOMBRE_CANCHA,
  PRECIO_MAXIMO_CANCHA,
  PRECIO_MINIMO_CANCHA,
  validarFormularioCancha,
} from "../utils/canchasPanel";

export interface ValoresFormularioCancha {
  complexId: string;
  name: string;
  sport: Sport;
  surface: Surface;
  /** Texto del campo; se valida antes de enviar. */
  precio: string;
  isIndoor: boolean;
}

// Mapas completos: el tipo obliga a rotular cada valor del enumerado (CAN-014).
const ETIQUETAS_DEPORTE: Record<Sport, string> = {
  FUTBOL_5: "Fútbol 5",
  FUTBOL_7: "Fútbol 7",
  PADEL: "Pádel",
  TENIS: "Tenis",
};

const ETIQUETAS_SUPERFICIE: Record<Surface, string> = {
  SINTETICO: "Sintético",
  CEMENTO: "Cemento",
  POLVO_LADRILLO: "Polvo Ladrillo",
  PARQUET: "Parquet",
};

const CLASES_ETIQUETA =
  "block text-xs font-semibold text-slate-300 uppercase mb-2";
const CLASES_CAMPO =
  "w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 px-3 text-white text-sm focus:outline-none focus:border-emerald-500 transition";
const CLASES_SELECTOR =
  "w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 px-2 text-white text-xs focus:outline-none focus:border-emerald-500 transition cursor-pointer";

interface FormularioCanchaProps {
  valoresIniciales: ValoresFormularioCancha;
  enviando: boolean;
  /** Mensaje del servidor, ya armado por el padre. */
  error: string | null;
  /** Devuelve `true` si la cancha se guardó. */
  onEnviar: (datos: DatosCancha) => Promise<boolean>;
}

/** Formulario de alta de cancha (CAN-014). */
export const FormularioCancha: React.FC<FormularioCanchaProps> = ({
  valoresIniciales,
  enviando,
  error,
  onEnviar,
}) => {
  const [valores, setValores] = useState(valoresIniciales);
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);
  const id = useId();
  const errorVisible = errorValidacion ?? error;

  const cambiar = (cambios: Partial<ValoresFormularioCancha>) =>
    setValores((prev) => ({ ...prev, ...cambios }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resultado = validarFormularioCancha(valores);
    if (!resultado.ok) {
      setErrorValidacion(resultado.mensaje);
      return;
    }

    setErrorValidacion(null);
    const guardada = await onEnviar(resultado.datos);
    // Deporte y superficie se conservan para cargar varias canchas seguidas.
    if (guardada) cambiar({ name: "", precio: "", isIndoor: false });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorVisible && (
        <div
          role="alert"
          className="p-3 rounded-xl text-xs border bg-red-500/10 border-red-500/30 text-red-400"
        >
          {errorVisible}
        </div>
      )}

      <div>
        <label htmlFor={`${id}-nombre`} className={CLASES_ETIQUETA}>
          Nombre de Cancha
        </label>
        <input
          id={`${id}-nombre`}
          type="text"
          required
          maxLength={LARGO_MAXIMO_NOMBRE_CANCHA}
          placeholder="Ej: Cancha 4 - Césped Sintético"
          value={valores.name}
          onChange={(e) => cambiar({ name: e.target.value })}
          className={CLASES_CAMPO}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor={`${id}-deporte`} className={CLASES_ETIQUETA}>
            Deporte
          </label>
          <select
            id={`${id}-deporte`}
            value={valores.sport}
            onChange={(e) => cambiar({ sport: e.target.value as Sport })}
            className={CLASES_SELECTOR}
          >
            {Object.entries(ETIQUETAS_DEPORTE).map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor={`${id}-superficie`} className={CLASES_ETIQUETA}>
            Superficie
          </label>
          <select
            id={`${id}-superficie`}
            value={valores.surface}
            onChange={(e) => cambiar({ surface: e.target.value as Surface })}
            className={CLASES_SELECTOR}
          >
            {Object.entries(ETIQUETAS_SUPERFICIE).map(([valor, etiqueta]) => (
              <option key={valor} value={valor}>
                {etiqueta}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-precio`} className={CLASES_ETIQUETA}>
          Precio por Turno ($)
        </label>
        <input
          id={`${id}-precio`}
          type="number"
          inputMode="decimal"
          required
          min={PRECIO_MINIMO_CANCHA}
          max={PRECIO_MAXIMO_CANCHA}
          step={0.01}
          placeholder="Ej: 25000"
          value={valores.precio}
          onChange={(e) => cambiar({ precio: e.target.value })}
          className={CLASES_CAMPO}
        />
      </div>

      <div className="flex items-center gap-2 pt-2">
        <input
          type="checkbox"
          id={`${id}-techada`}
          checked={valores.isIndoor}
          onChange={(e) => cambiar({ isIndoor: e.target.checked })}
          className="w-4 h-4 rounded text-emerald-500 focus:ring-0 bg-slate-950 border-slate-800 cursor-pointer"
        />
        <label
          htmlFor={`${id}-techada`}
          className="text-xs text-slate-300 cursor-pointer"
        >
          Cancha Techada (Indoor)
        </label>
      </div>

      <button
        type="submit"
        disabled={enviando}
        className="w-full bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold py-2.5 rounded-lg text-sm transition mt-4 disabled:opacity-50"
      >
        {enviando ? "Guardando..." : "Registrar Cancha"}
      </button>
    </form>
  );
};
