import React, { useId, useState } from "react";
import { isAxiosError } from "axios";
import api from "../api/axios";
import { VentanaDialogo } from "./VentanaDialogo";
import type { RespuestaHorarios, VistaHorario } from "../types/index.js";
import { clasesAviso } from "../utils/estilosEstado";
import { mensajeDeError } from "../utils/mensajeDeError";
import {
  DURACIONES_PERMITIDAS,
  HORARIO_POR_DEFECTO,
  HORAS_DEL_DIA,
  cruzaLaMedianoche,
  minutosDeTexto,
  textoDeMinutos,
  validarSemana,
} from "../utils/horarios";

interface EditorHorariosProps {
  cancha: { id: string; name: string; schedules: VistaHorario[] };
  /** El contenedor aplica la respuesta (`reemplazarHorarios`) para que el panel la refleje. */
  onGuardado: (respuesta: RespuestaHorarios) => void;
  onCerrar: () => void;
}

/** Estado editable de un día; `apertura` y `cierre` se conservan aunque el día esté cerrado. */
interface DiaEditable {
  dayOfWeek: number;
  cerrado: boolean;
  apertura: string;
  cierre: string;
  duracion: number;
}

// Orden de la pantalla: de lunes a domingo (dayOfWeek 0 es domingo).
const ORDEN_DE_DIAS: readonly number[] = [1, 2, 3, 4, 5, 6, 0];
const NOMBRES_DE_DIAS: readonly string[] = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
];
const HORA_CERRADO = "00:00";

const textoDeDuracion = (minutos: number): string => {
  if (minutos < 60) return `${minutos} min`;
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
};

const diaInicial = (
  schedules: ReadonlyArray<VistaHorario>,
  dayOfWeek: number,
): DiaEditable => {
  const fila = schedules.find((candidata) => candidata.dayOfWeek === dayOfWeek);
  const apertura = textoDeMinutos(HORARIO_POR_DEFECTO.apertura);
  const cierre = textoDeMinutos(HORARIO_POR_DEFECTO.cierre);
  if (!fila) {
    return {
      dayOfWeek,
      cerrado: false,
      apertura,
      cierre,
      duracion: HORARIO_POR_DEFECTO.duracion,
    };
  }
  const cerrado = fila.openTime === fila.closeTime;
  return {
    dayOfWeek,
    cerrado,
    // Un día cerrado vuelve al defecto al destildar la casilla.
    apertura: cerrado ? apertura : fila.openTime,
    cierre: cerrado ? cierre : fila.closeTime,
    duracion: fila.slotDurationMinutes,
  };
};

/** Aviso tras guardar (ADM-047): una frase por cada cantidad mayor que 0, primero las reservas y aparte los bloqueos. */
const textoDelAviso = (reservasFuera: number, bloqueosFuera: number): string => {
  const frases = ["Horario guardado."];
  if (reservasFuera === 1) {
    frases.push("1 reserva futura queda fuera del nuevo horario: se conserva sin cambios.");
  } else if (reservasFuera > 1) {
    frases.push(`${reservasFuera} reservas futuras quedan fuera del nuevo horario: se conservan sin cambios.`);
  }
  if (bloqueosFuera === 1) {
    frases.push("1 bloqueo futuro queda fuera del nuevo horario: se conserva sin cambios.");
  } else if (bloqueosFuera > 1) {
    frases.push(`${bloqueosFuera} bloqueos futuros quedan fuera del nuevo horario: se conservan sin cambios.`);
  }
  if (bloqueosFuera > 0) {
    frases.push("Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él.");
  }
  return frases.join(" ");
};

/** Índice del día del cuerpo enviado en un `field` como `schedules.3.closeTime`. */
const indiceDelCampo = (campo: string): number | null => {
  const coincidencia = /^schedules\.(\d+)\./.exec(campo);
  return coincidencia ? Number(coincidencia[1]) : null;
};

interface FilaDelDiaProps {
  dia: DiaEditable;
  errores: string[];
  deshabilitado: boolean;
  onCambio: (cambios: Partial<DiaEditable>) => void;
}

const CLASE_SELECTOR =
  "w-full rounded-control border border-borde-fuerte bg-campo px-2 py-1.5 text-sm text-texto-fuerte focus:border-acento focus:outline-none disabled:opacity-50";

/** Columnas del renglón en pantallas anchas, compartidas por el encabezado y cada día. */
const COLUMNAS =
  "md:grid-cols-[7rem_5rem_repeat(3,minmax(0,1fr))] md:items-center md:gap-3";

/** Con los rótulos en el encabezado, en pantallas anchas quedan solo para lectores de pantalla. */
const CLASE_ROTULO = "mb-1 block text-xs text-texto-suave md:sr-only";

const FilaDelDia: React.FC<FilaDelDiaProps> = ({
  dia,
  errores,
  deshabilitado,
  onCambio,
}) => {
  const id = useId();
  const cruza = !dia.cerrado && cruzaLaMedianoche(dia.apertura, dia.cierre);
  const controles = deshabilitado || dia.cerrado;

  return (
    <div
      role="group"
      aria-labelledby={`${id}-dia`}
      className={`rounded-panel border p-3 md:rounded-none md:border-0 md:border-b md:px-0 md:py-1.5 ${
        errores.length > 0 ? "border-error" : "border-borde"
      }`}
    >
      <div className={`grid grid-cols-3 gap-2 ${COLUMNAS}`}>
        <span id={`${id}-dia`} className="col-span-3 text-sm font-bold text-texto-fuerte md:col-span-1">
          {NOMBRES_DE_DIAS[dia.dayOfWeek]}
        </span>
        <label className="col-span-3 flex items-center gap-2 text-xs text-texto md:col-span-1 md:min-h-9">
          <input
            type="checkbox"
            checked={dia.cerrado}
            disabled={deshabilitado}
            onChange={(evento) => onCambio({ cerrado: evento.target.checked })}
            className="h-4 w-4 accent-acento"
          />
          <span className="md:sr-only">Cerrado</span>
        </label>
        <div>
          <label htmlFor={`${id}-apertura`} className={CLASE_ROTULO}>
            Apertura
          </label>
          <select
            id={`${id}-apertura`}
            value={dia.apertura}
            disabled={controles}
            onChange={(evento) => onCambio({ apertura: evento.target.value })}
            className={CLASE_SELECTOR}
          >
            {HORAS_DEL_DIA.map((hora) => (
              <option key={hora} value={hora}>
                {hora}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-cierre`} className={CLASE_ROTULO}>
            Cierre
          </label>
          <select
            id={`${id}-cierre`}
            value={dia.cierre}
            disabled={controles}
            onChange={(evento) => onCambio({ cierre: evento.target.value })}
            className={CLASE_SELECTOR}
          >
            {HORAS_DEL_DIA.map((hora) => (
              <option key={hora} value={hora}>
                {hora}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`${id}-duracion`} className={CLASE_ROTULO}>
            Turno
          </label>
          <select
            id={`${id}-duracion`}
            value={dia.duracion}
            disabled={controles}
            onChange={(evento) => onCambio({ duracion: Number(evento.target.value) })}
            className={CLASE_SELECTOR}
          >
            {DURACIONES_PERMITIDAS.map((minutos) => (
              <option key={minutos} value={minutos}>
                {textoDeDuracion(minutos)}
              </option>
            ))}
          </select>
        </div>
      </div>
      {cruza && (
        <p className="mt-2 text-xs text-texto-suave">
          cierra al día siguiente a las {dia.cierre}
        </p>
      )}
      {errores.map((mensaje) => (
        <p key={mensaje} className="mt-2 text-xs text-error">
          {mensaje}
        </p>
      ))}
    </div>
  );
};

/**
 * Editor del horario semanal de una cancha (ADM-047): apertura, cierre y duración del turno por día,
 * sobre `VentanaDialogo`. Se monta solo al abrirse, así que el estado se inicializa una vez.
 */
export const EditorHorarios: React.FC<EditorHorariosProps> = ({
  cancha,
  onGuardado,
  onCerrar,
}) => {
  const [dias, setDias] = useState<DiaEditable[]>(() =>
    ORDEN_DE_DIAS.map((dayOfWeek) => diaInicial(cancha.schedules, dayOfWeek)),
  );
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  // Errores por posición del día en el cuerpo enviado (igual al orden de la pantalla).
  const [erroresPorDia, setErroresPorDia] = useState<Record<number, string[]>>({});
  const [aviso, setAviso] = useState<string | null>(null);

  const cambiarDia = (indice: number, cambios: Partial<DiaEditable>): void => {
    setDias((anteriores) =>
      anteriores.map((dia, posicion) =>
        posicion === indice ? { ...dia, ...cambios } : dia,
      ),
    );
  };

  const handleGuardar = async (): Promise<void> => {
    setErrorGeneral(null);
    setErroresPorDia({});
    setAviso(null);

    const cuerpo: VistaHorario[] = dias.map((dia) => ({
      dayOfWeek: dia.dayOfWeek,
      openTime: dia.cerrado ? HORA_CERRADO : dia.apertura,
      closeTime: dia.cerrado ? HORA_CERRADO : dia.cierre,
      slotDurationMinutes: dia.duracion,
    }));

    const errores = validarSemana(
      cuerpo.map((dia) => ({
        dayOfWeek: dia.dayOfWeek,
        apertura: minutosDeTexto(dia.openTime),
        cierre: minutosDeTexto(dia.closeTime),
        duracion: dia.slotDurationMinutes,
      })),
    );
    if (errores.length > 0) {
      const porDia: Record<number, string[]> = {};
      for (const error of errores) {
        porDia[error.indice] = [...(porDia[error.indice] ?? []), error.mensaje];
      }
      setErroresPorDia(porDia);
      return;
    }

    setGuardando(true);
    try {
      const respuesta = await api.put<RespuestaHorarios>(
        `/admin/courts/${cancha.id}/horarios`,
        { schedules: cuerpo },
      );
      onGuardado(respuesta.data);
      setAviso(
        textoDelAviso(respuesta.data.reservasFueraDelHorario, respuesta.data.bloqueosFueraDelHorario),
      );
    } catch (error) {
      setErrorGeneral(mensajeDeError(error, "No se pudo guardar el horario."));
      if (isAxiosError<{ errors?: { field: string; message: string }[] }>(error)) {
        const porDia: Record<number, string[]> = {};
        for (const detalle of error.response?.data?.errors ?? []) {
          const indice = indiceDelCampo(detalle.field);
          if (indice !== null) {
            porDia[indice] = [...(porDia[indice] ?? []), detalle.message];
          }
        }
        setErroresPorDia(porDia);
      }
    } finally {
      setGuardando(false);
    }
  };

  return (
    <VentanaDialogo titulo={`Horarios de ${cancha.name}`} onCerrar={onCerrar} ancho="ancha">
      <form
        className="space-y-3"
        onSubmit={(evento) => {
          evento.preventDefault();
          void handleGuardar();
        }}
      >
        <div className="space-y-3 md:space-y-0">
          <div aria-hidden="true" className={`hidden pb-2 text-xs text-texto-suave md:grid ${COLUMNAS}`}>
            <span>Día</span>
            <span>Cerrado</span>
            <span>Apertura</span>
            <span>Cierre</span>
            <span>Turno</span>
          </div>
          {dias.map((dia, indice) => (
            <FilaDelDia
              key={dia.dayOfWeek}
              dia={dia}
              errores={erroresPorDia[indice] ?? []}
              deshabilitado={guardando}
              onCambio={(cambios) => cambiarDia(indice, cambios)}
            />
          ))}
        </div>
        {errorGeneral && (
          <p role="alert" className={`rounded-panel p-3 text-xs ${clasesAviso("error")}`}>
            {errorGeneral}
          </p>
        )}
        {aviso && (
          <p role="status" className={`rounded-panel p-3 text-xs ${clasesAviso("exito")}`}>
            {aviso}
          </p>
        )}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCerrar}
            className="rounded-control border border-borde-fuerte bg-superficie px-4 py-2 text-sm font-semibold text-texto transition hover:bg-superficie-alta"
          >
            Cerrar
          </button>
          <button
            type="submit"
            disabled={guardando}
            className="rounded-control bg-acento px-4 py-2 text-sm font-bold text-sobre-acento transition hover:bg-acento-hover disabled:opacity-50"
          >
            {guardando ? "Guardando..." : "Guardar horario"}
          </button>
        </div>
      </form>
    </VentanaDialogo>
  );
};
