import { BookingStatus } from "@prisma/client";
import { fechaDelNegocio } from "../../core/tiempo/horaNegocio.js";
import { MINUTOS_POR_DIA, ventanasDelDia, type FilaHorario } from "../courts/horarios.js";
import { diasDelRango } from "./recaudacionPorFecha.js";

// Ocupación por fecha del turno (ADM-036 a ADM-038, D19 y D20): funciones puras sobre turnos y canchas.
// `startTime` y `endTime` son hora de reloj del negocio con rótulo UTC: se leen con getUTC*, sin convertir.
// Los turnos que llegan ya excluyen las reservas vencidas; eso lo resuelve la consulta del servicio.

export interface TurnoParaOcupacion {
  courtId: string;
  startTime: Date;
  endTime: Date;
  status: BookingStatus;
}

export interface CanchaParaOcupacion {
  id: string;
  name: string;
  isActive: boolean;
  /** Instante real de creación de la cancha. */
  createdAt: Date;
  schedules: ReadonlyArray<FilaHorario>;
}

export interface EstadosDeTurnos {
  confirmados: number;
  jugados: number;
  pendientes: number;
  cancelados: number;
}

export interface OcupacionDelDia {
  /** `YYYY-MM-DD` (hora de reloj del negocio). */
  fecha: string;
  turnos: number;
  minutosReservados: number;
  minutosEnHorario: number;
  minutosOfrecidos: number;
  estados: EstadosDeTurnos;
}

export interface OcupacionDeCancha {
  idCancha: string;
  nombre: string;
  activa: boolean;
  turnos: number;
  minutosReservados: number;
  minutosEnHorario: number;
  /** Capacidad del período; `null` en una cancha inactiva. */
  minutosOfrecidos: number | null;
}

export interface OcupacionPorFecha {
  periodo: { desde: string; hasta: string };
  total: Omit<OcupacionDelDia, "fecha">;
  porDia: OcupacionDelDia[];
  porCancha: OcupacionDeCancha[];
  porHora: { hora: number; turnos: number }[];
  porDiaSemana: { dia: number; turnos: number }[];
}

const MS_POR_MINUTO = 60_000;

const estadosVacios = (): EstadosDeTurnos => ({
  confirmados: 0,
  jugados: 0,
  pendientes: 0,
  cancelados: 0,
});

const sumarEstados = (destino: EstadosDeTurnos, origen: EstadosDeTurnos): void => {
  destino.confirmados += origen.confirmados;
  destino.jugados += origen.jugados;
  destino.pendientes += origen.pendientes;
  destino.cancelados += origen.cancelados;
};

/** Suma el turno en el contador de su estado. `true` si el turno está ocupado (no cancelado). */
const contarEstado = (estados: EstadosDeTurnos, estado: BookingStatus): boolean => {
  if (estado === BookingStatus.CANCELLED) {
    estados.cancelados += 1;
    return false;
  }

  if (estado === BookingStatus.COMPLETED) {
    estados.jugados += 1;
  } else if (estado === BookingStatus.PENDING) {
    estados.pendientes += 1;
  } else {
    estados.confirmados += 1;
  }

  return true;
};

const MS_POR_DIA = MINUTOS_POR_DIA * MS_POR_MINUTO;

/** Fecha `YYYY-MM-DD` desplazada `dias` días (puede ser negativo). */
const desplazarFecha = (fecha: string, dias: number): string =>
  new Date(Date.parse(`${fecha}T00:00:00.000Z`) + dias * MS_POR_DIA).toISOString().slice(0, 10);

/**
 * Minutos que la cancha ofrece en `fecha`: `null` si está inactiva (no hay historial de activación),
 * 0 antes del día de su creación en el negocio y, desde entonces, los minutos de las ventanas abiertas
 * del día calendario, con la madrugada de la fila del día anterior que cruza la medianoche (ADM-038, D8).
 */
export const minutosOfrecidosDelDia = (cancha: CanchaParaOcupacion, fecha: string): number | null => {
  if (!cancha.isActive) {
    return null;
  }

  if (fecha < fechaDelNegocio(cancha.createdAt)) {
    return 0;
  }

  return ventanasDelDia(cancha.schedules, fecha).reduce(
    (total, ventana) => total + ventana.hasta - ventana.desde,
    0,
  );
};

/**
 * Minutos de `[desde, hasta)` (desde la medianoche de `fecha`) que caen dentro de las ventanas abiertas de
 * la cancha ese día. 0 si la cancha está inactiva, no existía todavía o su capacidad del día es 0.
 */
const minutosEnVentanas = (cancha: CanchaParaOcupacion, fecha: string, desde: number, hasta: number): number => {
  if ((minutosOfrecidosDelDia(cancha, fecha) ?? 0) === 0) {
    return 0;
  }

  return ventanasDelDia(cancha.schedules, fecha).reduce(
    (total, ventana) => total + Math.max(Math.min(hasta, ventana.hasta) - Math.max(desde, ventana.desde), 0),
    0,
  );
};

/**
 * Reparto del turno por día calendario (ADM-038, D8): la parte antes de las 24:00 va al día de inicio y la
 * que pasa de las 24:00, corrida −1440, al día siguiente. Cada parte cuenta solo dentro de su día.
 */
const repartirEnHorario = (
  cancha: CanchaParaOcupacion,
  fecha: string,
  inicio: Date,
  minutos: number,
): { propio: number; siguiente: number } => {
  const desdeMinuto = inicio.getUTCHours() * 60 + inicio.getUTCMinutes();
  const finMinuto = desdeMinuto + minutos;

  return {
    propio: minutosEnVentanas(cancha, fecha, desdeMinuto, Math.min(finMinuto, MINUTOS_POR_DIA)),
    siguiente:
      finMinuto > MINUTOS_POR_DIA
        ? minutosEnVentanas(cancha, desplazarFecha(fecha, 1), 0, finMinuto - MINUTOS_POR_DIA)
        : 0,
  };
};

export const agruparOcupacion = (
  turnos: TurnoParaOcupacion[],
  canchas: CanchaParaOcupacion[],
  desde: string,
  hasta: string,
): OcupacionPorFecha => {
  const dias = new Map<string, OcupacionDelDia>(
    diasDelRango(desde, hasta).map((fecha) => [
      fecha,
      {
        fecha,
        turnos: 0,
        minutosReservados: 0,
        minutosEnHorario: 0,
        minutosOfrecidos: 0,
        estados: estadosVacios(),
      },
    ]),
  );
  const porCancha = new Map<string, OcupacionDeCancha>(
    canchas.map((cancha) => [
      cancha.id,
      {
        idCancha: cancha.id,
        nombre: cancha.name,
        activa: cancha.isActive,
        turnos: 0,
        minutosReservados: 0,
        minutosEnHorario: 0,
        minutosOfrecidos: cancha.isActive ? 0 : null,
      },
    ]),
  );
  const canchasPorId = new Map(canchas.map((cancha) => [cancha.id, cancha]));
  const porHora = Array.from({ length: 24 }, (_, hora) => ({ hora, turnos: 0 }));
  const porDiaSemana = Array.from({ length: 7 }, (_, dia) => ({ dia, turnos: 0 }));

  const diaAnteriorAlPeriodo = desplazarFecha(desde, -1);

  for (const turno of turnos) {
    // Un bloqueo de turno no es una reserva: no cuenta en nada, ni su madrugada ni sus estados (RES-045).
    // La consulta ya lo excluye; esta guarda evita que `contarEstado` lo cuente como confirmado.
    if (turno.status === BookingStatus.BLOCKED) {
      continue;
    }

    const fechaDelTurno = turno.startTime.toISOString().slice(0, 10);
    const elementoDelDia = dias.get(fechaDelTurno);
    const minutos = (turno.endTime.getTime() - turno.startTime.getTime()) / MS_POR_MINUTO;
    const canchaDelTurno = canchasPorId.get(turno.courtId);
    const delaCancha = porCancha.get(turno.courtId);

    if (elementoDelDia === undefined) {
      // Un turno del día anterior al período que cruza la medianoche aporta solo su madrugada a los minutos
      // en horario del primer día; no suma en turnos, minutos reservados, estados ni agrupados.
      const primerDia = dias.get(desde);

      if (
        fechaDelTurno === diaAnteriorAlPeriodo &&
        turno.status !== BookingStatus.CANCELLED &&
        canchaDelTurno !== undefined &&
        primerDia !== undefined
      ) {
        const { siguiente } = repartirEnHorario(canchaDelTurno, fechaDelTurno, turno.startTime, minutos);
        primerDia.minutosEnHorario += siguiente;

        if (delaCancha !== undefined) {
          delaCancha.minutosEnHorario += siguiente;
        }
      }

      continue;
    }

    if (!contarEstado(elementoDelDia.estados, turno.status)) {
      continue;
    }

    elementoDelDia.turnos += 1;
    elementoDelDia.minutosReservados += minutos;

    const hora = porHora[turno.startTime.getUTCHours()];
    const diaDeLaSemana = porDiaSemana[turno.startTime.getUTCDay()];

    if (hora !== undefined) {
      hora.turnos += 1;
    }

    if (diaDeLaSemana !== undefined) {
      diaDeLaSemana.turnos += 1;
    }

    if (delaCancha !== undefined) {
      delaCancha.turnos += 1;
      delaCancha.minutosReservados += minutos;
    }

    if (canchaDelTurno === undefined) {
      continue;
    }

    const { propio, siguiente } = repartirEnHorario(canchaDelTurno, fechaDelTurno, turno.startTime, minutos);
    // La parte del día siguiente solo cuenta si ese día está en el período; si no, se descarta.
    const diaSiguiente = dias.get(desplazarFecha(fechaDelTurno, 1));
    const enElPeriodo = propio + (diaSiguiente === undefined ? 0 : siguiente);

    elementoDelDia.minutosEnHorario += propio;

    if (diaSiguiente !== undefined) {
      diaSiguiente.minutosEnHorario += siguiente;
    }

    if (delaCancha !== undefined) {
      delaCancha.minutosEnHorario += enElPeriodo;
    }
  }

  for (const elemento of dias.values()) {
    for (const cancha of canchas) {
      const ofrecidos = minutosOfrecidosDelDia(cancha, elemento.fecha);
      const delaCancha = porCancha.get(cancha.id);

      if (ofrecidos === null || delaCancha === undefined) {
        continue;
      }

      elemento.minutosOfrecidos += ofrecidos;
      delaCancha.minutosOfrecidos = (delaCancha.minutosOfrecidos ?? 0) + ofrecidos;
    }
  }

  const total: Omit<OcupacionDelDia, "fecha"> = {
    turnos: 0,
    minutosReservados: 0,
    minutosEnHorario: 0,
    minutosOfrecidos: 0,
    estados: estadosVacios(),
  };

  for (const elemento of dias.values()) {
    total.turnos += elemento.turnos;
    total.minutosReservados += elemento.minutosReservados;
    total.minutosEnHorario += elemento.minutosEnHorario;
    total.minutosOfrecidos += elemento.minutosOfrecidos;
    sumarEstados(total.estados, elemento.estados);
  }

  const canchasDelResultado = [...porCancha.values()]
    .filter((elemento) => elemento.activa || elemento.turnos > 0)
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  return {
    periodo: { desde, hasta },
    total,
    porDia: [...dias.values()],
    porCancha: canchasDelResultado,
    porHora,
    porDiaSemana,
  };
};
