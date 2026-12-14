import { BookingStatus } from "@prisma/client";
import { fechaDelNegocio } from "../../core/tiempo/horaNegocio.js";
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
  schedules: { dayOfWeek: number; openTime: Date; closeTime: Date }[];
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

// Horario por defecto cuando la cancha no tiene horario para ese día de la semana: 08:00 a 23:00.
// REGLA DUPLICADA con la disponibilidad pública (`courts/court.service.ts`, `obtenerDisponibilidad`):
// si cambia una, cambia la otra, hasta que `horarios-por-cancha` (N.º 13) las unifique (D20).
const APERTURA_POR_DEFECTO = 8;
const CIERRE_POR_DEFECTO = 23;

/**
 * Horario de la cancha en `fecha` (`YYYY-MM-DD`), en minutos desde la medianoche. Si cierra a la hora
 * que abre o antes de abrir, la apertura y el cierre quedan iguales: no ofrece nada ese día.
 */
const horarioDelDia = (
  cancha: CanchaParaOcupacion,
  fecha: string,
): { apertura: number; cierre: number } => {
  const diaDeLaSemana = new Date(`${fecha}T00:00:00.000Z`).getUTCDay();
  const horario = cancha.schedules.find((elemento) => elemento.dayOfWeek === diaDeLaSemana);
  const apertura = (horario ? horario.openTime.getUTCHours() : APERTURA_POR_DEFECTO) * 60;
  const cierre = (horario ? horario.closeTime.getUTCHours() : CIERRE_POR_DEFECTO) * 60;

  return cierre > apertura ? { apertura, cierre } : { apertura, cierre: apertura };
};

/**
 * Minutos que la cancha ofrece en `fecha`: `null` si está inactiva (no hay historial de activación),
 * 0 antes del día de su creación en el negocio y, desde entonces, los minutos de su horario (ADM-038).
 */
export const minutosOfrecidosDelDia = (cancha: CanchaParaOcupacion, fecha: string): number | null => {
  if (!cancha.isActive) {
    return null;
  }

  if (fecha < fechaDelNegocio(cancha.createdAt)) {
    return 0;
  }

  const { apertura, cierre } = horarioDelDia(cancha, fecha);

  return cierre - apertura;
};

/**
 * Minutos del turno que caen dentro del horario de la cancha ese día (ADM-038). 0 si la cancha está
 * inactiva, no existía todavía o su capacidad del día es 0; la parte fuera del horario no cuenta.
 */
const minutosDelTurnoEnHorario = (
  cancha: CanchaParaOcupacion,
  fecha: string,
  inicio: Date,
  minutos: number,
): number => {
  if ((minutosOfrecidosDelDia(cancha, fecha) ?? 0) === 0) {
    return 0;
  }

  const { apertura, cierre } = horarioDelDia(cancha, fecha);
  const desdeMinuto = inicio.getUTCHours() * 60 + inicio.getUTCMinutes();
  const solapado = Math.min(desdeMinuto + minutos, cierre) - Math.max(desdeMinuto, apertura);

  return Math.max(solapado, 0);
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

  for (const turno of turnos) {
    const elementoDelDia = dias.get(turno.startTime.toISOString().slice(0, 10));

    if (elementoDelDia === undefined) {
      continue;
    }

    if (!contarEstado(elementoDelDia.estados, turno.status)) {
      continue;
    }

    const minutos = (turno.endTime.getTime() - turno.startTime.getTime()) / MS_POR_MINUTO;
    elementoDelDia.turnos += 1;
    elementoDelDia.minutosReservados += minutos;

    const hora = porHora[turno.startTime.getUTCHours()];
    const diaDeLaSemana = porDiaSemana[turno.startTime.getUTCDay()];
    const delaCancha = porCancha.get(turno.courtId);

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

    const canchaDelTurno = canchasPorId.get(turno.courtId);
    const enHorario =
      canchaDelTurno === undefined
        ? 0
        : minutosDelTurnoEnHorario(canchaDelTurno, elementoDelDia.fecha, turno.startTime, minutos);

    elementoDelDia.minutosEnHorario += enHorario;

    if (delaCancha !== undefined) {
      delaCancha.minutosEnHorario += enHorario;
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
