import React, { useState } from "react";
import { editarNegocioDelDueno } from "../api/negocios";
import { useNegocio } from "../context/useNegocio";
import { clasesAviso } from "../utils/estilosEstado";
import type { CambiosDeNegocio, NegocioDelDueno } from "../types/index";
import {
  avisosDeDireccion,
  erroresDeGuardado,
  type ErroresDeGuardado,
} from "../utils/datosNegocio";
import { PieDeFormulario } from "./PieDeFormulario";

interface Borrador {
  nombre: string;
  slug: string;
}

interface CampoDeTextoProps {
  id: string;
  rotulo: string;
  ayuda: string;
  valor: string;
  error?: string;
  disabled: boolean;
  /** La dirección no admite mayúsculas ni corrector, y muestra el origen como prefijo. */
  esDireccion?: boolean;
  onCambio: (valor: string) => void;
}

const CampoDeTexto: React.FC<CampoDeTextoProps> = ({
  id,
  rotulo,
  ayuda,
  valor,
  error,
  disabled,
  esDireccion = false,
  onCambio,
}) => {
  const claseBorde = error !== undefined ? "border-error" : "border-borde-fuerte";

  return (
    <div className="grid grid-cols-1 gap-1 md:grid-cols-[14rem_minmax(0,1fr)] md:gap-4">
      <div>
        <label htmlFor={id} className="block text-xs font-semibold text-texto">
          {rotulo}
        </label>
        <p id={`${id}-ayuda`} className="text-xs text-texto-suave">
          {ayuda}
        </p>
      </div>
      <div className="min-w-0 space-y-1">
        <div className="flex min-w-0">
          {esDireccion && (
            // Solo visual: la URL completa está en "Enlace público".
            <span
              aria-hidden="true"
              className={`hidden md:block shrink-0 max-w-[60%] truncate min-h-11 px-3 py-3 bg-superficie-alta border border-r-0 rounded-l-control text-xs text-texto-suave ${claseBorde}`}
            >
              {window.location.origin}/
            </span>
          )}
          <input
            id={id}
            type="text"
            value={valor}
            onChange={(e) => onCambio(e.target.value)}
            disabled={disabled}
            autoCapitalize={esDireccion ? "none" : undefined}
            spellCheck={!esDireccion}
            aria-invalid={error !== undefined}
            aria-describedby={
              error !== undefined ? `${id}-ayuda ${id}-error` : `${id}-ayuda`
            }
            className={`w-full min-w-0 min-h-11 px-3 py-2 bg-campo border rounded-control text-sm text-texto-fuerte focus:outline-none focus:border-acento disabled:opacity-50 ${
              esDireccion ? "md:rounded-l-none" : ""
            } ${claseBorde}`}
          />
        </div>
        {error !== undefined && (
          <p id={`${id}-error`} role="alert" className="text-xs text-error">
            {error}
          </p>
        )}
      </div>
    </div>
  );
};

interface FormularioDatosNegocioProps {
  vigente: NegocioDelDueno;
  onGuardado: (datos: NegocioDelDueno) => void;
}

const FormularioDatosNegocio: React.FC<FormularioDatosNegocioProps> = ({
  vigente,
  onGuardado,
}) => {
  // `null` es "sin edición": los campos muestran los datos vigentes.
  const [borrador, setBorrador] = useState<Borrador | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errores, setErrores] = useState<ErroresDeGuardado>({});
  const [guardado, setGuardado] = useState(false);

  const { nombre, slug } = borrador ?? vigente;
  const cambios: CambiosDeNegocio = {};
  if (nombre.trim() !== vigente.nombre) cambios.nombre = nombre;
  if (slug !== vigente.slug) cambios.slug = slug;
  const sinCambios = Object.keys(cambios).length === 0;
  const avisos = avisosDeDireccion(
    vigente.slug,
    slug,
    vigente.direccionesAnteriores,
  );

  const editar = (campo: keyof Borrador, valor: string) => {
    setBorrador({ nombre, slug, [campo]: valor });
    setErrores({});
    setGuardado(false);
  };

  const descartar = () => {
    setBorrador(null);
    setErrores({});
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (sinCambios || guardando) return;

    setGuardando(true);
    setErrores({});
    setGuardado(false);
    try {
      onGuardado(await editarNegocioDelDueno(cambios));
      setBorrador(null);
      setGuardado(true);
    } catch (err: unknown) {
      // Se conserva lo escrito y la barra no cambia (ADM-055).
      setErrores(erroresDeGuardado(err));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={guardar} className="space-y-3">
      <div className="space-y-4">
        <CampoDeTexto
          id="nombreNegocio"
          rotulo="Nombre"
          ayuda="Se muestra en la barra de navegación."
          valor={nombre}
          error={errores.nombre}
          disabled={guardando}
          onCambio={(valor) => editar("nombre", valor)}
        />
        <CampoDeTexto
          id="slugNegocio"
          rotulo="Dirección"
          ayuda="Es la parte final del enlace público del negocio."
          valor={slug}
          error={errores.slug}
          disabled={guardando}
          esDireccion
          onCambio={(valor) => editar("slug", valor)}
        />
      </div>

      <p className="text-xs text-texto-suave break-all">
        Enlace público: {window.location.origin}/{slug}
      </p>

      {avisos.length > 0 && (
        <div
          role="status"
          className={`p-3 rounded-panel text-xs space-y-1 break-words ${clasesAviso("aviso")}`}
        >
          {avisos.map((aviso) => (
            <p key={aviso}>{aviso}</p>
          ))}
        </div>
      )}

      {errores.general !== undefined && (
        <div
          role="alert"
          className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}
        >
          {errores.general}
        </div>
      )}

      <PieDeFormulario
        hayCambios={!sinCambios}
        guardando={guardando}
        guardado={guardado}
        rotuloGuardar="Guardar"
        onDescartar={descartar}
      />
    </form>
  );
};

// Nombre y dirección del negocio del dueño, con la misma consulta que usa la barra (ADM-055).
export const SeccionDatosNegocio: React.FC = () => {
  const {
    negocioDelDueno,
    recargarNegocioDelDueno,
    actualizarNegocioDelDueno,
  } = useNegocio();

  return (
    <div className="bg-superficie border border-borde rounded-panel p-6 space-y-4">
      {negocioDelDueno.estado === "listo" ? (
        <FormularioDatosNegocio
          vigente={negocioDelDueno.datos}
          onGuardado={actualizarNegocioDelDueno}
        />
      ) : negocioDelDueno.estado === "error" ? (
        <div className="space-y-3">
          <div
            role="alert"
            className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}
          >
            No se pudieron cargar los datos del negocio.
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
        <p className="text-texto-suave text-sm">Cargando datos del negocio...</p>
      )}
    </div>
  );
};
