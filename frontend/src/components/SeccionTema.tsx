import React, { useState } from "react";
import { cambiarTemaDelNegocio } from "../api/negocios";
import { useNegocio } from "../context/useNegocio";
import { clasesAviso, clasesInsignia } from "../utils/estilosEstado";
import { mensajeDeError } from "../utils/mensajeDeError";
import { normalizarTema, TEMAS, type IdTema } from "../utils/tema";
import type { NegocioDelDueno } from "../types/index";
import { PieDeFormulario } from "./PieDeFormulario";
import { VistaPreviaTema } from "./VistaPreviaTema";

// Muestra decorativa con los colores reales del tema: fondo, superficie, texto fuerte y acento.
const MuestraDeColores: React.FC<{ tema: IdTema }> = ({ tema }) => (
  <span
    data-theme={tema}
    aria-hidden="true"
    className="flex shrink-0 overflow-hidden rounded-control border border-borde-fuerte bg-fondo text-texto"
  >
    <span className="h-5 w-3.5 bg-fondo" />
    <span className="h-5 w-3.5 bg-superficie" />
    <span className="h-5 w-3.5 bg-texto-fuerte" />
    <span className="h-5 w-3.5 bg-acento" />
  </span>
);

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
  const nombreElegido = TEMAS.find((tema) => tema.id === elegido)?.nombre;

  // Elegir no publica: el tema del panel cambia solo al guardar (ADM-062).
  const elegir = (tema: IdTema) => {
    setSeleccion(tema);
    setError(null);
    setGuardado(false);
  };

  const descartar = () => {
    setSeleccion(null);
    setError(null);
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
    <form onSubmit={guardar} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-[18rem_minmax(0,1fr)] md:items-start">
        <fieldset disabled={guardando} className="min-w-0">
          <legend className="sr-only">Tema</legend>
          <div className="space-y-2">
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
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2">
                  <span className="text-sm font-semibold text-texto-fuerte">
                    {tema.nombre}
                  </span>
                  {temaGuardado === tema.id && (
                    <span className={`text-[10px] py-0.5 font-bold uppercase ${clasesInsignia("exito")}`}>
                      Vigente
                    </span>
                  )}
                </span>
                <MuestraDeColores tema={tema.id} />
              </label>
            ))}
          </div>
        </fieldset>

        <div className="min-w-0 space-y-2">
          <p className="text-xs font-semibold text-texto-suave">
            Vista previa: {nombreElegido}
          </p>
          <VistaPreviaTema tema={elegido} />
        </div>
      </div>

      {error !== null && (
        <div
          role="alert"
          className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}
        >
          {error}
        </div>
      )}

      <PieDeFormulario
        hayCambios={!sinCambios}
        guardando={guardando}
        guardado={guardado}
        rotuloGuardar="Guardar tema"
        onDescartar={descartar}
      />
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
    <div className="bg-superficie border border-borde rounded-panel p-6 space-y-4">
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
