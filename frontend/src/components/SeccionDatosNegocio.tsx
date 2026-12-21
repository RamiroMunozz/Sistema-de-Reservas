import React, { useState } from "react";
import { Store } from "lucide-react";
import { editarNegocioDelDueno } from "../api/negocios";
import { useNegocio } from "../context/useNegocio";
import type { CambiosDeNegocio, NegocioDelDueno } from "../types/index";
import {
  avisosDeDireccion,
  erroresDeGuardado,
  type ErroresDeGuardado,
} from "../utils/datosNegocio";

interface Borrador {
  nombre: string;
  slug: string;
}

interface CampoDeTextoProps {
  id: string;
  rotulo: string;
  valor: string;
  error?: string;
  disabled: boolean;
  /** La dirección no admite mayúsculas ni corrector del navegador. */
  esDireccion?: boolean;
  onCambio: (valor: string) => void;
}

const CampoDeTexto: React.FC<CampoDeTextoProps> = ({
  id,
  rotulo,
  valor,
  error,
  disabled,
  esDireccion = false,
  onCambio,
}) => (
  <div className="space-y-1">
    <label htmlFor={id} className="block text-xs font-semibold text-slate-300">
      {rotulo}
    </label>
    <input
      id={id}
      type="text"
      value={valor}
      onChange={(e) => onCambio(e.target.value)}
      disabled={disabled}
      autoCapitalize={esDireccion ? "none" : undefined}
      spellCheck={!esDireccion}
      aria-invalid={error !== undefined}
      aria-describedby={error !== undefined ? `${id}-error` : undefined}
      className={`w-full min-h-11 px-3 py-2 bg-slate-950 border rounded-xl text-sm text-white focus:outline-none focus:border-emerald-500 disabled:opacity-50 ${
        error !== undefined ? "border-red-500/60" : "border-slate-800"
      }`}
    />
    {error !== undefined && (
      <p id={`${id}-error`} role="alert" className="text-xs text-red-400">
        {error}
      </p>
    )}
  </div>
);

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
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <CampoDeTexto
          id="nombreNegocio"
          rotulo="Nombre"
          valor={nombre}
          error={errores.nombre}
          disabled={guardando}
          onCambio={(valor) => editar("nombre", valor)}
        />
        <CampoDeTexto
          id="slugNegocio"
          rotulo="Dirección"
          valor={slug}
          error={errores.slug}
          disabled={guardando}
          esDireccion
          onCambio={(valor) => editar("slug", valor)}
        />
      </div>

      <p className="text-xs text-slate-400 break-all">
        Enlace público: {window.location.origin}/{slug}
      </p>

      {avisos.length > 0 && (
        <div
          role="status"
          className="p-3 rounded-xl text-xs border bg-amber-500/10 border-amber-500/30 text-amber-400 space-y-1 break-words"
        >
          {avisos.map((aviso) => (
            <p key={aviso}>{aviso}</p>
          ))}
        </div>
      )}

      {errores.general !== undefined && (
        <div
          role="alert"
          className="p-3 rounded-xl text-xs border bg-red-500/10 border-red-500/30 text-red-400"
        >
          {errores.general}
        </div>
      )}

      {guardado && (
        <div
          role="status"
          className="p-3 rounded-xl text-xs border bg-emerald-500/10 border-emerald-500/30 text-emerald-400"
        >
          Datos del negocio actualizados.
        </div>
      )}

      <button
        type="submit"
        disabled={guardando || sinCambios}
        className="min-h-11 px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold rounded-xl text-sm transition disabled:opacity-50"
      >
        {guardando ? "Guardando..." : "Guardar"}
      </button>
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
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-lg space-y-4">
      <div className="flex items-center gap-2">
        <Store className="w-5 h-5 text-emerald-400" />
        <h2 className="text-lg font-bold text-white">Datos del negocio</h2>
      </div>

      {negocioDelDueno.estado === "listo" ? (
        <FormularioDatosNegocio
          vigente={negocioDelDueno.datos}
          onGuardado={actualizarNegocioDelDueno}
        />
      ) : negocioDelDueno.estado === "error" ? (
        <div className="space-y-3">
          <div
            role="alert"
            className="p-3 rounded-xl text-xs border bg-red-500/10 border-red-500/30 text-red-400"
          >
            No se pudieron cargar los datos del negocio.
          </div>
          <button
            type="button"
            onClick={recargarNegocioDelDueno}
            className="min-h-11 px-4 py-2 bg-slate-950 border border-slate-800 text-slate-300 hover:text-white font-bold rounded-xl text-sm transition"
          >
            Reintentar
          </button>
        </div>
      ) : (
        <p className="text-slate-400 text-sm">Cargando datos del negocio...</p>
      )}
    </div>
  );
};
