import React, { useId, useState } from "react";
import { clasesAviso } from "../utils/estilosEstado";
import type {
  ComplejoAdmin,
  DatosCancha,
  Surface,
} from "../types/index.js";
import {
  LARGO_MAXIMO_NOMBRE_CANCHA,
  PRECIO_MAXIMO_CANCHA,
  PRECIO_MINIMO_CANCHA,
  validarFormularioCancha,
} from "../utils/canchasPanel";
import { normalizarDeporte } from "../utils/deporte";
import { rotuloDeporte } from "../utils/rotuloDeporte";

export interface ValoresFormularioCancha {
  complexId: string;
  name: string;
  sport: string;
  surface: Surface;
  /** Texto del campo; se valida antes de enviar. */
  precio: string;
  isIndoor: boolean;
}

// Selector de transición: los valores que admite el servidor anterior al deporte libre.
const DEPORTES_ANTERIORES = ["FUTBOL_5", "FUTBOL_7", "PADEL", "TENIS"];

// Mapa completo: el tipo obliga a rotular cada valor del enumerado (CAN-014).
const ETIQUETAS_SUPERFICIE: Record<Surface, string> = {
  SINTETICO: "Sintético",
  CEMENTO: "Cemento",
  POLVO_LADRILLO: "Polvo Ladrillo",
  PARQUET: "Parquet",
};

const CLASES_ETIQUETA =
  "block text-xs font-semibold text-texto uppercase mb-2";
const CLASES_CAMPO =
  "w-full bg-campo border border-borde-fuerte rounded-control py-2.5 px-3 text-texto-fuerte text-sm focus:outline-none focus:border-acento transition";
const CLASES_SELECTOR =
  "w-full bg-campo border border-borde-fuerte rounded-control py-2.5 px-2 text-texto-fuerte text-xs focus:outline-none focus:border-acento transition cursor-pointer";

interface FormularioCanchaProps {
  modo: "alta" | "edicion";
  /** Complejos del negocio, para el selector de la edición. */
  complejos: ComplejoAdmin[];
  valoresIniciales: ValoresFormularioCancha;
  enviando: boolean;
  /** Mensaje del servidor, ya armado por el padre. */
  error: string | null;
  /** Devuelve `true` si la cancha se guardó. */
  onEnviar: (datos: DatosCancha) => Promise<boolean>;
  /** Solo en la edición. */
  onCancelar?: () => void;
}

/**
 * Formulario de cancha, compartido por el alta (CAN-014) y la edición (CAN-018).
 * Los valores iniciales solo se leen al montar: para cambiar de cancha, el padre
 * lo monta con otra `key`.
 */
export const FormularioCancha: React.FC<FormularioCanchaProps> = ({
  modo,
  complejos,
  valoresIniciales,
  enviando,
  error,
  onEnviar,
  onCancelar,
}) => {
  const [valores, setValores] = useState(valoresIniciales);
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);
  const id = useId();
  const errorVisible = errorValidacion ?? error;
  const esEdicion = modo === "edicion";
  // Se compara normalizado para reconocer los dos formatos, "PADEL" y "pádel" (CAN-018).
  const deporteNormalizado = normalizarDeporte(valores.sport);
  const opcionDeDeporte =
    DEPORTES_ANTERIORES.find(
      (anterior) => normalizarDeporte(anterior) === deporteNormalizado,
    ) ?? valores.sport;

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
    if (guardada && !esEdicion) {
      cambiar({ name: "", precio: "", isIndoor: false });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {errorVisible && (
        <div
          role="alert"
          className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}
        >
          {errorVisible}
        </div>
      )}

      {esEdicion && complejos.length > 1 && (
        <div>
          <label htmlFor={`${id}-complejo`} className={CLASES_ETIQUETA}>
            Complejo
          </label>
          <select
            id={`${id}-complejo`}
            value={valores.complexId}
            onChange={(e) => cambiar({ complexId: e.target.value })}
            className={CLASES_SELECTOR}
          >
            {complejos.map((complejo) => (
              <option key={complejo.id} value={complejo.id}>
                {complejo.name}
              </option>
            ))}
          </select>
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
            value={opcionDeDeporte}
            onChange={(e) => cambiar({ sport: e.target.value })}
            className={CLASES_SELECTOR}
          >
            {DEPORTES_ANTERIORES.map((valor) => (
              <option key={valor} value={valor}>
                {rotuloDeporte(valor)}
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
          className="w-4 h-4 rounded text-acento focus:ring-0 bg-campo border-borde-fuerte cursor-pointer"
        />
        <label
          htmlFor={`${id}-techada`}
          className="text-xs text-texto cursor-pointer"
        >
          Cancha Techada (Indoor)
        </label>
      </div>

      <div className="flex gap-2 mt-4">
        {onCancelar && (
          <button
            type="button"
            onClick={onCancelar}
            disabled={enviando}
            className="w-full bg-superficie border border-borde-fuerte hover:bg-superficie-alta text-texto font-semibold py-2.5 rounded-control text-sm transition disabled:opacity-50"
          >
            Cancelar
          </button>
        )}
        <button
          type="submit"
          disabled={enviando}
          className="w-full bg-acento hover:bg-acento-hover text-sobre-acento font-bold py-2.5 rounded-control text-sm transition disabled:opacity-50"
        >
          {enviando
            ? "Guardando..."
            : esEdicion
              ? "Guardar Cambios"
              : "Registrar Cancha"}
        </button>
      </div>
    </form>
  );
};
