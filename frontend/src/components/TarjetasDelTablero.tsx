import React from "react";
import {
  ArrowDown,
  ArrowUp,
  Ban,
  CalendarCheck,
  DollarSign,
  Percent,
} from "lucide-react";
import type { FiltroDePeriodo } from "../utils/filtroReservas";
import { formatearMonto, formatearNeto } from "../utils/cobroPanel";
import { formatearHoras, formatearPorcentaje } from "../utils/graficos";
import { etiquetaDelDia, etiquetaDelMes } from "../utils/meses";
import {
  cifrasDelPeriodo,
  conSigno,
  porcentajeDelMes,
  porcentajeOcupacion,
  tasaDeCancelacion,
  variacion,
  type DatosDelTablero,
  type PeriodoDeComparacion,
  type Variacion,
} from "../utils/tablero";
import { Contador } from "./Contador";
import { TarjetaEstadistica } from "./TarjetaEstadistica";

export type EstadoDelTablero = "cargando" | "error" | "listo";

interface TarjetasDelTableroProps {
  filtro: FiltroDePeriodo;
  /** Mes del tablero, `YYYY-MM`. */
  mes: string;
  estado: EstadoDelTablero;
  /** Datos del mes pedido; solo se usan con `estado` "listo". */
  datos: DatosDelTablero | null;
  periodo: PeriodoDeComparacion;
}

const NOTA_DEL_HORARIO =
  "Con el horario de cada cancha, o 08:00 a 23:00 si no tiene.";
const CRITERIO =
  "Dinero por fecha de ingreso; turnos y ocupación por fecha del turno.";
const GRILLA = "grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 items-stretch gap-6";

const TEXTO_DEL_SENTIDO: Record<Variacion["sentido"], string> = {
  mas: "más que",
  menos: "menos que",
  igual: "igual que",
};

/** Marcador de carga de un valor; solo se anima si el usuario no pidió movimiento reducido (ADM-043). */
const Esqueleto: React.FC = () => (
  <span
    aria-hidden="true"
    className="inline-block h-7 w-20 rounded bg-borde-fuerte align-middle motion-safe:animate-pulse"
  />
);

interface ComparacionProps {
  variacion: Variacion | null;
  formatear: (valor: number) => string;
  periodo: PeriodoDeComparacion;
  /** La ocupación se compara en puntos, sin porcentaje. */
  sinPorcentaje?: boolean;
}

/** Comparación con flecha, signo y texto, y el sentido en el nombre accesible (ADM-040). */
const Comparacion: React.FC<ComparacionProps> = ({
  variacion: v,
  formatear,
  periodo,
  sinPorcentaje = false,
}) => (
  <span className="flex flex-wrap items-center gap-x-1.5">
    {v ? (
      <>
        {v.sentido === "mas" && <ArrowUp aria-hidden="true" className="w-3 h-3" />}
        {v.sentido === "menos" && <ArrowDown aria-hidden="true" className="w-3 h-3" />}
        <span>{conSigno(v.diferencia, formatear)}</span>
        {!sinPorcentaje && v.porcentaje !== null && (
          <span>{conSigno(v.porcentaje, (n) => `${n} %`)}</span>
        )}
        <span className="sr-only">
          {TEXTO_DEL_SENTIDO[v.sentido]} {periodo.descripcion}
        </span>
      </>
    ) : (
      <span>Sin datos para comparar</span>
    )}
    <span aria-hidden="true">{periodo.rotulo}</span>
  </span>
);

const Bloque: React.FC<{
  titulo: string;
  children: React.ReactNode;
}> = ({ titulo, children }) => (
  <section className="space-y-3">
    <div>
      <h2 className="text-sm font-bold text-texto-fuerte uppercase">{titulo}</h2>
      <p className="text-xs text-texto-suave">{CRITERIO}</p>
    </div>
    <div className={GRILLA}>{children}</div>
  </section>
);

const ICONO = "w-6 h-6";

/** Bloque del día (solo con "Día") y bloque del mes con su comparación (ADM-040). */
export const TarjetasDelTablero: React.FC<TarjetasDelTableroProps> = ({
  filtro,
  mes,
  estado,
  datos,
  periodo,
}) => {
  const d = estado === "listo" ? datos : null;
  const valor = (f: (datos: DatosDelTablero) => React.ReactNode): React.ReactNode =>
    d ? f(d) : estado === "cargando" ? <Esqueleto /> : "—";
  const porcentaje = (p: number | null): string =>
    p === null ? "—" : formatearPorcentaje(p);
  // Un porcentaje nulo ("—") no cuenta.
  const porcentajeContado = (clave: string, p: number | null): React.ReactNode =>
    p === null ? (
      "—"
    ) : (
      <Contador clave={clave} valor={p} formatear={formatearPorcentaje} />
    );

  const actual = d && cifrasDelPeriodo(d.recaudacion, d.ocupacion, periodo.diaActual);
  const anterior =
    d?.comparacion &&
    cifrasDelPeriodo(d.comparacion.recaudacion, d.comparacion.ocupacion, null);
  const ocupacionActual = actual && porcentajeOcupacion(actual.minutosEnHorario, actual.minutosOfrecidos);
  const ocupacionAnterior = anterior && porcentajeOcupacion(anterior.minutosEnHorario, anterior.minutosOfrecidos);

  const fecha = filtro.modo === "dia" ? filtro.fecha : null;
  const dineroDelDia = d?.recaudacion.porDia.find((x) => x.fecha === fecha);
  const turnosDelDia = d?.ocupacion.porDia.find((x) => x.fecha === fecha);
  const ocupacionDelDia =
    turnosDelDia && porcentajeOcupacion(turnosDelDia.minutosEnHorario, turnosDelDia.minutosOfrecidos);
  const delMes = d && porcentajeDelMes(dineroDelDia?.neto ?? 0, d.recaudacion.total.neto);

  return (
    <>
      {filtro.modo === "dia" && (
        <Bloque titulo={`Día: ${etiquetaDelDia(filtro.fecha)}`}>
          <TarjetaEstadistica
            icono={<DollarSign className={ICONO} />}
            tono="exito"
            etiqueta="Recaudación del día"
            claveDeEntrada="tarjeta:dia:recaudacion"
            valor={valor(() => (
              <Contador
                clave="contador:dia:recaudacion"
                valor={dineroDelDia?.neto ?? 0}
                formatear={formatearNeto}
              />
            ))}
            desglose={
              d && (
                <>
                  En línea {formatearMonto(dineroDelDia?.enLinea ?? 0)} · En el lugar{" "}
                  {formatearMonto(dineroDelDia?.enLugar ?? 0)} · Devuelto{" "}
                  {formatearMonto(dineroDelDia?.devuelto ?? 0)}
                  {delMes !== null && ` · ${delMes} % del mes`}
                </>
              )
            }
          />
          <TarjetaEstadistica
            icono={<CalendarCheck className={ICONO} />}
            tono="info"
            etiqueta="Turnos del día"
            claveDeEntrada="tarjeta:dia:turnos"
            valor={valor(() => (
              <Contador
                clave="contador:dia:turnos"
                valor={turnosDelDia?.turnos ?? 0}
                formatear={String}
              />
            ))}
            desglose={d && `${formatearHoras(turnosDelDia?.minutosReservados ?? 0)} reservadas`}
          />
          <TarjetaEstadistica
            icono={<Percent className={ICONO} />}
            tono="aviso"
            etiqueta="Ocupación del día"
            claveDeEntrada="tarjeta:dia:ocupacion"
            valor={valor(() =>
              porcentajeContado("contador:dia:ocupacion", ocupacionDelDia ?? null),
            )}
            desglose={d && NOTA_DEL_HORARIO}
          />
          <TarjetaEstadistica
            icono={<Ban className={ICONO} />}
            tono="error"
            etiqueta="Cancelaciones del día"
            claveDeEntrada="tarjeta:dia:cancelaciones"
            valor={valor(() => (
              <Contador
                clave="contador:dia:cancelaciones"
                valor={turnosDelDia?.estados.cancelados ?? 0}
                formatear={String}
              />
            ))}
          />
        </Bloque>
      )}

      <Bloque
        titulo={`Mes: ${etiquetaDelMes(mes)}${periodo.diaActual === null ? "" : `, del 1 al ${periodo.diaActual}`}`}
      >
        <TarjetaEstadistica
          icono={<DollarSign className={ICONO} />}
          tono="exito"
          etiqueta="Recaudación"
          claveDeEntrada="tarjeta:mes:recaudacion"
          valor={valor(() => (
            <Contador
              clave="contador:mes:recaudacion"
              valor={actual?.neto ?? 0}
              formatear={formatearNeto}
            />
          ))}
          desglose={
            actual && (
              <>
                En línea {formatearMonto(actual.enLinea)} · En el lugar{" "}
                {formatearMonto(actual.enLugar)} · Devuelto {formatearMonto(actual.devuelto)}
              </>
            )
          }
          comparacion={
            actual && anterior && (
              <Comparacion
                variacion={variacion(actual.neto, anterior.neto)}
                formatear={formatearMonto}
                periodo={periodo}
              />
            )
          }
        />
        <TarjetaEstadistica
          icono={<CalendarCheck className={ICONO} />}
          tono="info"
          etiqueta="Turnos"
          claveDeEntrada="tarjeta:mes:turnos"
          valor={valor(() => (
            <Contador
              clave="contador:mes:turnos"
              valor={actual?.turnos ?? 0}
              formatear={String}
            />
          ))}
          desglose={actual && `${formatearHoras(actual.minutosReservados)} reservadas`}
          comparacion={
            actual && anterior && (
              <Comparacion
                variacion={variacion(actual.turnos, anterior.turnos)}
                formatear={String}
                periodo={periodo}
              />
            )
          }
        />
        <TarjetaEstadistica
          icono={<Percent className={ICONO} />}
          tono="aviso"
          etiqueta="Ocupación"
          claveDeEntrada="tarjeta:mes:ocupacion"
          valor={valor(() =>
            porcentajeContado("contador:mes:ocupacion", ocupacionActual ?? null),
          )}
          desglose={actual && NOTA_DEL_HORARIO}
          comparacion={
            actual && anterior && (
              <Comparacion
                variacion={
                  ocupacionActual === null
                    ? null
                    : variacion(ocupacionActual, ocupacionAnterior ?? null)
                }
                formatear={(n) => `${n} ${n === 1 ? "punto" : "puntos"}`}
                periodo={periodo}
                sinPorcentaje
              />
            )
          }
        />
        <TarjetaEstadistica
          icono={<Ban className={ICONO} />}
          tono="error"
          etiqueta="Cancelaciones"
          claveDeEntrada="tarjeta:mes:cancelaciones"
          valor={valor(() => (
            <Contador
              clave="contador:mes:cancelaciones"
              valor={actual?.cancelados ?? 0}
              formatear={String}
            />
          ))}
          desglose={
            actual &&
            `Tasa de cancelación ${porcentaje(tasaDeCancelacion(actual.cancelados, actual.turnos))}`
          }
          comparacion={
            actual && anterior && (
              <Comparacion
                variacion={variacion(actual.cancelados, anterior.cancelados)}
                formatear={String}
                periodo={periodo}
              />
            )
          }
        />
      </Bloque>
    </>
  );
};
