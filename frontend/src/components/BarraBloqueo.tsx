import React, { useEffect, useId, useRef, useState } from "react";
import axios from "axios";
import { Lock } from "lucide-react";
import api from "../api/axios";
import CampoFecha from "./CampoFecha";
import type {
  PedidoBloqueo,
  RepeticionBloqueo,
  ResultadoBloqueo,
  VistaPreviaBloqueo,
} from "../types";
import { mensajeDeError } from "../utils/mensajeDeError";
import {
  textoDeBotonBloquear,
  textoDeOmitido,
  textoDeVistaPrevia,
  tituloDeOmitidosDeVistaPrevia,
  type TurnoSeleccionado,
} from "../utils/seleccionGrilla";

const MAX_CARACTERES_NOTA = 200;
const RETARDO_DE_VISTA_PREVIA_MS = 300;

type TipoDeRepeticion = RepeticionBloqueo["tipo"];
type FinDeRepeticion = "fecha" | "cantidad";

/** Resultado de la última vista previa pedida, atado a la clave del pedido que la originó (D20). */
type EstadoDeVistaPrevia =
  | { clave: string; resultado: VistaPreviaBloqueo }
  | { clave: string; error: string };

interface BarraBloqueoProps {
  /** Fecha de la grilla, `YYYY-MM-DD`. */
  fecha: string;
  turnos: TurnoSeleccionado[];
  nombreDeCancha: (idCancha: string) => string;
  /** Con la selección completa por teclado, el foco pasa al campo de nota (D18). */
  enfocarNota: boolean;
  /** El alto de la barra, para que el panel deje un espaciador y no tape el final de la página. */
  onAlto: (alto: number) => void;
  onCancelar: () => void;
  onConfirmado: (resultado: ResultadoBloqueo) => void;
}

/**
 * Barra flotante del modo "Bloquear turnos" (ADM-050): nota, repetición, vista previa y confirmación. La vista
 * previa se pide solo con repetición completa y sin la nota; cambiarla no la vuelve a pedir.
 */
export const BarraBloqueo: React.FC<BarraBloqueoProps> = ({
  fecha,
  turnos,
  nombreDeCancha,
  enfocarNota,
  onAlto,
  onCancelar,
  onConfirmado,
}) => {
  const idBase = useId();
  const barraRef = useRef<HTMLDivElement>(null);
  const notaRef = useRef<HTMLTextAreaElement>(null);
  const enviandoRef = useRef(false);

  const [nota, setNota] = useState("");
  const [tipo, setTipo] = useState<TipoDeRepeticion>("NINGUNA");
  const [fin, setFin] = useState<FinDeRepeticion>("fecha");
  const [hasta, setHasta] = useState("");
  const [cantidadTexto, setCantidadTexto] = useState("");
  const [intento, setIntento] = useState(0);
  const [vistaPrevia, setVistaPrevia] = useState<EstadoDeVistaPrevia | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cantidad = Number(cantidadTexto);
  const finCompleto =
    fin === "fecha" ? hasta !== "" : cantidadTexto !== "" && Number.isInteger(cantidad) && cantidad >= 1;
  const conRepeticion = tipo !== "NINGUNA";
  const repeticionCompleta = conRepeticion && finCompleto;

  const repeticion: RepeticionBloqueo | undefined = !conRepeticion
    ? undefined
    : fin === "fecha"
      ? { tipo, hasta }
      : { tipo, cantidad };
  const pedido: PedidoBloqueo = { fecha, turnos, ...(repeticion ? { repeticion } : {}) };
  // La clave serializa fecha, turnos y repetición (no la nota) más el contador de "Reintentar"; el efecto
  // depende solo de ella y rearma el pedido a partir de ella.
  const clave = JSON.stringify({ intento, pedido });
  const cargando = repeticionCompleta && vistaPrevia?.clave !== clave;

  useEffect(() => {
    if (enfocarNota) notaRef.current?.focus();
  }, [enfocarNota]);

  useEffect(() => {
    const barra = barraRef.current;
    if (!barra) return;
    const observador = new ResizeObserver(() => onAlto(barra.offsetHeight));
    observador.observe(barra);
    return () => observador.disconnect();
  }, [onAlto]);

  useEffect(() => {
    if (!repeticionCompleta) return;
    const { pedido: pedidoDeLaClave } = JSON.parse(clave) as { pedido: PedidoBloqueo };
    const control = new AbortController();
    const temporizador = setTimeout(() => {
      api
        .post<VistaPreviaBloqueo>("/bookings/admin/bloqueos/vista-previa", pedidoDeLaClave, {
          signal: control.signal,
        })
        .then((res) => setVistaPrevia({ clave, resultado: res.data }))
        .catch((err: unknown) => {
          if (axios.isCancel(err)) return;
          setVistaPrevia({ clave, error: mensajeDeError(err, "") });
        });
    }, RETARDO_DE_VISTA_PREVIA_MS);
    return () => {
      clearTimeout(temporizador);
      control.abort();
    };
  }, [clave, repeticionCompleta]);

  const actual = vistaPrevia?.clave === clave ? vistaPrevia : null;
  const resultadoPrevio = actual && "resultado" in actual ? actual.resultado : null;
  const falloLaVistaPrevia = actual !== null && "error" in actual;

  const cantidadAConfirmar = conRepeticion ? (resultadoPrevio?.aBloquear ?? 0) : turnos.length;
  const puedeConfirmar =
    !enviando && !cargando && !falloLaVistaPrevia && cantidadAConfirmar > 0 && (!conRepeticion || repeticionCompleta);

  const confirmar = async () => {
    if (enviandoRef.current || !puedeConfirmar) return;
    enviandoRef.current = true;
    setEnviando(true);
    setError(null);
    const notaRecortada = nota.trim();
    try {
      const res = await api.post<ResultadoBloqueo>("/bookings/admin/bloqueos", {
        ...pedido,
        ...(notaRecortada ? { nota: notaRecortada } : {}),
      });
      onConfirmado(res.data);
    } catch (err: unknown) {
      console.error("Error al bloquear los turnos:", err);
      setError(mensajeDeError(err, "No se pudieron bloquear los turnos."));
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  };

  const omitidosDeVistaPrevia = resultadoPrevio?.omitidos ?? [];
  const claseCampo =
    "w-full rounded-lg border border-slate-800 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none disabled:opacity-50";

  return (
    <div
      ref={barraRef}
      role="region"
      aria-label="Bloquear turnos seleccionados"
      className="fixed inset-x-0 bottom-0 z-40 mx-auto max-h-[75dvh] w-full max-w-3xl overflow-y-auto rounded-t-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl shadow-black/50 pb-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor={`${idBase}-nota`} className="mb-1 block text-xs font-semibold text-slate-300">
              Nota (opcional)
            </label>
            <textarea
              id={`${idBase}-nota`}
              ref={notaRef}
              rows={2}
              maxLength={MAX_CARACTERES_NOTA}
              value={nota}
              disabled={enviando}
              onChange={(e) => setNota(e.target.value)}
              className={`${claseCampo} resize-none`}
            />
            <p className="mt-1 text-right text-[11px] text-slate-400">
              {nota.length}/{MAX_CARACTERES_NOTA}
            </p>
          </div>
          <div className="sm:w-56">
            <label htmlFor={`${idBase}-repeticion`} className="mb-1 block text-xs font-semibold text-slate-300">
              Repetición
            </label>
            <select
              id={`${idBase}-repeticion`}
              value={tipo}
              disabled={enviando}
              onChange={(e) => setTipo(e.target.value as TipoDeRepeticion)}
              className={claseCampo}
            >
              <option value="NINGUNA">No repetir</option>
              <option value="SEMANAL">Cada semana</option>
              <option value="DIARIA">Todos los días</option>
            </select>
          </div>
        </div>

        {conRepeticion && (
          <fieldset className="flex flex-col gap-2 rounded-xl border border-slate-800 p-3">
            <legend className="px-1 text-xs font-semibold text-slate-300">Fin de la repetición</legend>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-10 items-center gap-2 py-2 text-sm text-slate-200">
                <input
                  type="radio"
                  className="size-5"
                  name={`${idBase}-fin`}
                  checked={fin === "fecha"}
                  disabled={enviando}
                  onChange={() => setFin("fecha")}
                />
                Hasta una fecha
              </label>
              {fin === "fecha" && (
                <CampoFecha valor={hasta} etiqueta="Repetir hasta la fecha" onCambio={setHasta} />
              )}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex min-h-10 items-center gap-2 py-2 text-sm text-slate-200">
                <input
                  type="radio"
                  className="size-5"
                  name={`${idBase}-fin`}
                  checked={fin === "cantidad"}
                  disabled={enviando}
                  onChange={() => setFin("cantidad")}
                />
                Cantidad de veces
              </label>
              {fin === "cantidad" && (
                <input
                  type="number"
                  min={1}
                  inputMode="numeric"
                  aria-label="Cantidad de veces"
                  value={cantidadTexto}
                  disabled={enviando}
                  onChange={(e) => setCantidadTexto(e.target.value)}
                  className={`${claseCampo} !w-24`}
                />
              )}
            </div>
          </fieldset>
        )}

        {repeticionCompleta && (
          <div aria-live="polite" className="space-y-2 text-sm">
            {cargando && <p className="text-slate-400">Calculando la vista previa...</p>}
            {actual && "error" in actual && (
              <div role="alert" className="space-y-1 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
                <p>No se pudo calcular la vista previa.</p>
                {actual.error && <p>{actual.error}</p>}
                <button
                  type="button"
                  onClick={() => setIntento((anterior) => anterior + 1)}
                  className="min-h-10 rounded-lg border border-red-400/50 px-3 py-1 font-semibold text-red-200 hover:bg-red-500/20"
                >
                  Reintentar
                </button>
              </div>
            )}
            {resultadoPrevio && (
              <div className="space-y-1">
                <p className="font-semibold text-slate-100">{textoDeVistaPrevia(resultadoPrevio.aBloquear)}</p>
                {omitidosDeVistaPrevia.length > 0 && (
                  <>
                    <p className="text-slate-300">{tituloDeOmitidosDeVistaPrevia(omitidosDeVistaPrevia.length)}</p>
                    <ul className="max-h-32 list-disc space-y-0.5 overflow-y-auto pl-5 text-xs text-slate-300">
                      {omitidosDeVistaPrevia.map((omitido) => (
                        <li key={`${omitido.idCancha}|${omitido.fecha}|${omitido.horaInicio}`}>
                          {textoDeOmitido(omitido, nombreDeCancha(omitido.idCancha))}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400">
            {error}
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onCancelar}
            disabled={enviando}
            className="min-h-11 rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-300 transition hover:bg-slate-700 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void confirmar()}
            disabled={!puedeConfirmar}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-violet-500 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            {conRepeticion && resultadoPrevio === null ? "Bloquear turnos" : textoDeBotonBloquear(cantidadAConfirmar)}
          </button>
        </div>
      </div>
    </div>
  );
};
