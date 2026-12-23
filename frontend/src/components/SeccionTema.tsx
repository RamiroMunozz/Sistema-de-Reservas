import React, { useState } from "react";
import { Palette } from "lucide-react";
import { cambiarTemaDelNegocio } from "../api/negocios";
import { useNegocio } from "../context/useNegocio";
import { clasesAviso } from "../utils/estilosEstado";
import { mensajeDeError } from "../utils/mensajeDeError";
import { normalizarTema, TEMAS, type IdTema } from "../utils/tema";
import type { NegocioDelDueno } from "../types/index";

interface FormularioTemaProps {
  vigente: NegocioDelDueno;
  onGuardado: (datos: NegocioDelDueno) => void;
}

const FormularioTema: React.FC<FormularioTemaProps> = ({
  vigente,
  onGuardado,
}) => {
  // `null` es "sin elección": queda marcado el tema guardado.
  const [seleccion, setSeleccion] = useState<IdTema | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);

  const temaGuardado = normalizarTema(vigente.tema);
  const elegido = seleccion ?? temaGuardado;
  const sinCambios = elegido === temaGuardado;

  // Elegir no publica: el tema del panel cambia solo al guardar (ADM-062).
  const elegir = (tema: IdTema) => {
    setSeleccion(tema);
    setError(null);
    setGuardado(false);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sinCambios || guardando) return;

    setGuardando(true);
    setError(null);
    setGuardado(false);
    try {
      const respuesta = await cambiarTemaDelNegocio(elegido);
      onGuardado({ ...vigente, tema: respuesta.tema });
      setSeleccion(null);
      setGuardado(true);
    } catch (err: unknown) {
      // Se conserva la selección y el panel sigue con su tema (ADM-062).
      setError(mensajeDeError(err, "No se pudo guardar el tema."));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="space-y-3">
      <fieldset disabled={guardando}>
        <legend className="sr-only">Tema</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {TEMAS.map((tema) => (
            <label
              key={tema.id}
              className={`min-h-11 flex items-center gap-2 px-3 py-2 rounded-panel border cursor-pointer transition ${
                elegido === tema.id
                  ? "border-acento bg-acento/10"
                  : "border-borde-fuerte bg-fondo hover:border-texto-tenue"
              }`}
            >
              <input
                type="radio"
                name="tema"
                value={tema.id}
                checked={elegido === tema.id}
                onChange={() => elegir(tema.id)}
                className="accent-acento"
              />
              <span className="text-sm font-semibold text-texto-fuerte">
                {tema.nombre}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {error !== null && (
        <div
          role="alert"
          className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}
        >
          {error}
        </div>
      )}

      {guardado && (
        <div
          role="status"
          className={`p-3 rounded-panel text-xs ${clasesAviso("exito")}`}
        >
          Tema guardado.
        </div>
      )}

      <button
        type="submit"
        disabled={guardando || sinCambios}
        className="min-h-11 px-4 py-2 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition disabled:opacity-50"
      >
        {guardando ? "Guardando..." : "Guardar tema"}
      </button>
    </form>
  );
};

// Tema del negocio del dueño, con la misma consulta que usa la barra (ADM-062).
export const SeccionTema: React.FC = () => {
  const {
    negocioDelDueno,
    recargarNegocioDelDueno,
    actualizarNegocioDelDueno,
  } = useNegocio();

  return (
    <div className="bg-superficie border border-borde rounded-panel p-6 shadow-lg space-y-4">
      <div className="flex items-center gap-2">
        <Palette className="w-5 h-5 text-acento-texto" />
        <h2 className="text-lg font-bold text-texto-fuerte">Tema</h2>
      </div>

      {negocioDelDueno.estado === "listo" ? (
        <FormularioTema
          vigente={negocioDelDueno.datos}
          onGuardado={actualizarNegocioDelDueno}
        />
      ) : negocioDelDueno.estado === "error" ? (
        <div className="space-y-3">
          <div
            role="alert"
            className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}
          >
            No se pudo cargar el tema del negocio.
          </div>
          <button
            type="button"
            onClick={recargarNegocioDelDueno}
            className="min-h-11 px-4 py-2 bg-superficie border border-borde-fuerte text-texto hover:text-texto-fuerte font-bold rounded-control text-sm transition"
          >
            Reintentar
          </button>
        </div>
      ) : (
        <p className="text-texto-suave text-sm">Cargando tema...</p>
      )}
    </div>
  );
};
