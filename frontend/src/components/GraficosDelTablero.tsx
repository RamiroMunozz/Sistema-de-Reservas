import React from "react";
import type { OcupacionPorFecha, RecaudacionPorFecha } from "../types/index.js";
import { formatearMonto, formatearNeto } from "../utils/cobroPanel";
import {
  NOMBRES_DE_LA_SEMANA,
  etiquetaDeHora,
  formatearHoras,
  ordenarSemana,
  rangoDeHoras,
  resumenDeSerie,
  rotuloDelDia,
} from "../utils/graficos";
import type { FiltroDePeriodo } from "../utils/filtroReservas";
import { etiquetaDelDia, etiquetaDelMes } from "../utils/meses";
import { porcentajeOcupacion } from "../utils/tablero";
import { BarraComposicion } from "./BarraComposicion";
import { GraficoBarrasHorizontales } from "./GraficoBarrasHorizontales";
import { GraficoColumnas } from "./GraficoColumnas";

interface GraficosDelTableroProps {
  filtro: FiltroDePeriodo;
  mes: string;
  recaudacion: RecaudacionPorFecha;
  ocupacion: OcupacionPorFecha;
}

const POR_INGRESO = "por fecha de ingreso";
const POR_TURNO = "por fecha del turno";
const NOTA_DEL_HORARIO =
  "La ocupación usa el horario de cada cancha, o 08:00 a 23:00 si no tiene.";

const cantidad = (valor: number): string => valor.toLocaleString("es-AR");

/** Los seis gráficos del mes de la pestaña "Estadísticas" (ADM-041, ADM-042), en 1 columna y 2 desde `lg`. */
export const GraficosDelTablero: React.FC<GraficosDelTableroProps> = ({
  filtro,
  mes,
  recaudacion,
  ocupacion,
}) => {
  const nombreDelMes = etiquetaDelMes(mes);
  const sinIngresos = `Sin ingresos en ${nombreDelMes}.`;
  const sinTurnos = `Sin turnos en ${nombreDelMes}.`;
  const indiceResaltado =
    filtro.modo === "dia"
      ? recaudacion.porDia.findIndex((d) => d.fecha === filtro.fecha)
      : -1;
  const { desde, hasta } = rangoDeHoras(ocupacion.porHora);
  const horas = ocupacion.porHora.filter((h) => h.hora >= desde && h.hora <= hasta);
  const estados = ocupacion.total.estados;
  const filasDeCancha = ocupacion.porCancha.map((c) => ({
    clave: c.idCancha,
    etiqueta: c.nombre,
    textoDeHoras: formatearHoras(c.minutosReservados),
    porcentaje: c.activa ? porcentajeOcupacion(c.minutosEnHorario, c.minutosOfrecidos ?? 0) : null,
    rotuloSinPorcentaje: c.activa ? "—" : "Inactiva",
  }));
  const conPorcentaje = filasDeCancha.filter((f) => f.porcentaje !== null);
  const mayor = conPorcentaje.reduce<(typeof conPorcentaje)[number] | null>(
    (m, f) => (m === null || (f.porcentaje ?? 0) > (m.porcentaje ?? 0) ? f : m),
    null,
  );

  return (
    // Otro mes crea de nuevo los gráficos: las barras vuelven a crecer (ADM-065) y "Ingresos por día"
    // recupera sus tres series y la tabla reducida (ADM-041, ADM-042).
    <div key={mes} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <GraficoColumnas
        titulo="Ingresos por día"
        criterio={POR_INGRESO}
        series={[
          { nombre: "En línea", color: "exito" },
          { nombre: "En el lugar", color: "info" },
        ]}
        columnas={recaudacion.porDia.map((d) => ({
          rotulo: etiquetaDelDia(d.fecha),
          rotuloCorto: String(Number(d.fecha.slice(8))),
          partes: [d.enLinea, d.enLugar],
          negativo: d.devuelto,
        }))}
        rotuloDeFilas="Día"
        nombreDelNegativo="Devuelto"
        formatear={formatearMonto}
        formatearConSigno={formatearNeto}
        resumen={resumenDeSerie({
          nombreDelMaximo: "Ingreso neto máximo",
          nombreDelTotal: "Total del mes",
          elementos: recaudacion.porDia.map((d) => ({
            rotulo: rotuloDelDia(d.fecha),
            valor: d.neto,
          })),
          formatear: formatearNeto,
        })}
        indiceResaltado={indiceResaltado}
        etiquetaResaltada="Día elegido"
        mensajeVacio={sinIngresos}
        seriesOcultables
        rotuloVerTodas="Ver todos los días"
      />

      <BarraComposicion
        titulo="Composición de ingresos"
        criterio={POR_INGRESO}
        partes={[
          { nombre: "En línea", valor: recaudacion.total.enLinea, color: "exito" },
          { nombre: "En el lugar", valor: recaudacion.total.enLugar, color: "info" },
        ]}
        formatear={formatearMonto}
        textoAdicional={`Devuelto ${formatearMonto(recaudacion.total.devuelto)}`}
        mensajeVacio={sinIngresos}
      />

      <BarraComposicion
        titulo="Turnos por estado"
        criterio={POR_TURNO}
        partes={[
          { nombre: "Jugados", valor: estados.jugados, color: "info" },
          { nombre: "Confirmados", valor: estados.confirmados, color: "exito" },
          { nombre: "Pendientes", valor: estados.pendientes, color: "aviso" },
          { nombre: "Cancelados", valor: estados.cancelados, color: "error" },
        ]}
        formatear={cantidad}
        mensajeVacio={sinTurnos}
      />

      <GraficoBarrasHorizontales
        titulo="Ocupación por cancha"
        criterio={POR_TURNO}
        filas={ocupacion.total.turnos === 0 ? [] : filasDeCancha}
        nota={NOTA_DEL_HORARIO}
        resumen={
          mayor
            ? `Mayor ocupación: ${mayor.etiqueta} con ${mayor.porcentaje} %. Canchas: ${filasDeCancha.length}.`
            : `Ocupación por cancha: sin porcentajes. Canchas: ${filasDeCancha.length}.`
        }
        mensajeVacio={sinTurnos}
      />

      <GraficoColumnas
        titulo="Horarios con más demanda"
        criterio={POR_TURNO}
        series={[{ nombre: "Turnos", color: "exito" }]}
        columnas={horas.map((h) => ({
          rotulo: etiquetaDeHora(h.hora),
          rotuloCorto: String(h.hora).padStart(2, "0"),
          partes: [h.turnos],
          negativo: 0,
        }))}
        rotuloDeFilas="Hora"
        formatear={cantidad}
        resumen={resumenDeSerie({
          nombreDelMaximo: "Hora con más turnos",
          nombreDelTotal: "Total de turnos",
          elementos: horas.map((h) => ({
            rotulo: `a las ${etiquetaDeHora(h.hora)}`,
            valor: h.turnos,
          })),
          formatear: cantidad,
        })}
        rotularTodos
        mensajeVacio={sinTurnos}
      />

      <GraficoColumnas
        titulo="Turnos por día de la semana"
        criterio={POR_TURNO}
        series={[{ nombre: "Turnos", color: "exito" }]}
        columnas={ordenarSemana(ocupacion.porDiaSemana).map((s) => ({
          rotulo: NOMBRES_DE_LA_SEMANA[s.dia],
          rotuloCorto: NOMBRES_DE_LA_SEMANA[s.dia].slice(0, 3),
          partes: [s.turnos],
          negativo: 0,
        }))}
        rotuloDeFilas="Día"
        formatear={cantidad}
        resumen={resumenDeSerie({
          nombreDelMaximo: "Día con más turnos",
          nombreDelTotal: "Total de turnos",
          elementos: ordenarSemana(ocupacion.porDiaSemana).map((s) => ({
            rotulo: `el ${NOMBRES_DE_LA_SEMANA[s.dia]}`,
            valor: s.turnos,
          })),
          formatear: cantidad,
        })}
        rotularTodos
        mensajeVacio={sinTurnos}
      />
    </div>
  );
};
