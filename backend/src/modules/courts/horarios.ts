// Horario de las canchas (CAN-022): regla única de qué turnos ofrece una cancha y cuándo un turno es válido.
// Copia mínima en `frontend/src/utils/horarios.ts`: si cambia una, cambia la otra.
// Módulo puro: no toca Prisma ni importa de `bookings`. Todo se expresa en minutos desde la medianoche del
// día de la fila; el fin de una fila que cruza la medianoche se guarda "corrido" (más de 1440).
// Las horas son hora de reloj del negocio con rótulo UTC: se leen con getUTC*, sin conversión de zona.

/** Paso de las horas y de las duraciones. Se puede bajar a 5 cambiando solo esta constante. */
export const GRANULARIDAD_MINUTOS = 15;
export const DURACION_MINIMA_MINUTOS = 15;
export const DURACION_MAXIMA_MINUTOS = 240;
export const MINUTOS_POR_DIA = 1440;
/** CAN-022: sin fila para el día rige 08:00 a 23:00 con turnos de 60 minutos. */
export const HORARIO_POR_DEFECTO = { apertura: 8 * 60, cierre: 23 * 60, duracion: 60 } as const;

/** Subconjunto de `CourtSchedule` que el módulo necesita (lo que devuelve Prisma). */
export interface FilaHorario {
  dayOfWeek: number;
  openTime: Date;
  closeTime: Date;
  slotDurationMinutes: number;
}

/** Fila de horario en el formato del contrato HTTP (`HH:MM`). */
export interface VistaHorario {
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  slotDurationMinutes: number;
}

/** Horario efectivo de un día de la semana (fila o defecto). */
export type HorarioDelDia =
  | { cerrado: true }
  | {
      cerrado: false;
      apertura: number;
      /** Corrido: apertura < fin < apertura + 1440; más de 1440 significa que cruza la medianoche. */
      fin: number;
      duracion: number;
    };

/** Fila que rige un inicio de turno y el inicio expresado en minutos corridos de esa fila. */
export interface FilaAplicable {
  diaSemana: number;
  horario: HorarioDelDia;
  minutoCorrido: number;
}

export type MotivoFueraDeHorario =
  | "DIA_CERRADO"
  | "ANTES_DE_LA_APERTURA"
  | "DESALINEADO"
  | "OTRA_DURACION"
  | "PASA_EL_CIERRE";

export type ResultadoTurno = { valido: true } | { valido: false; motivo: MotivoFueraDeHorario };

export type FilasDeHorario = ReadonlyArray<FilaHorario> | undefined;

/** Minutos desde la medianoche de una hora `@db.Time`; la fecha del `Date` se ignora. */
export const minutosDeHora = (hora: Date): number => hora.getUTCHours() * 60 + hora.getUTCMinutes();

/** Hora `@db.Time` con la fecha base 1970-01-01; segundos y milisegundos siempre en cero. */
export const horaDeMinutos = (minutos: number): Date =>
  new Date(Date.UTC(1970, 0, 1, Math.floor(minutos / 60), minutos % 60));

const dosDigitos = (valor: number): string => String(valor).padStart(2, "0");

export const textoDeMinutos = (minutos: number): string =>
  `${dosDigitos(Math.floor(minutos / 60))}:${dosDigitos(minutos % 60)}`;

export const minutosDeTexto = (texto: string): number => {
  const [horas, minutos] = texto.split(":").map(Number);
  return horas * 60 + minutos;
};

export const vistaDeFila = (fila: FilaHorario): VistaHorario => ({
  dayOfWeek: fila.dayOfWeek,
  openTime: textoDeMinutos(minutosDeHora(fila.openTime)),
  closeTime: textoDeMinutos(minutosDeHora(fila.closeTime)),
  slotDurationMinutes: fila.slotDurationMinutes,
});

/**
 * Horario efectivo de un día de la semana: la fila del día o, si no tiene, el defecto.
 * Apertura igual al cierre es día cerrado; un cierre menor que la apertura cruza la medianoche
 * (el cierre `00:00` es 24:00, sin caso especial).
 */
export const horarioDelDia = (filas: FilasDeHorario, diaSemana: number): HorarioDelDia => {
  const fila = filas?.find((candidata) => candidata.dayOfWeek === diaSemana);
  if (!fila) {
    return {
      cerrado: false,
      apertura: HORARIO_POR_DEFECTO.apertura,
      fin: HORARIO_POR_DEFECTO.cierre,
      duracion: HORARIO_POR_DEFECTO.duracion,
    };
  }
  const apertura = minutosDeHora(fila.openTime);
  const cierre = minutosDeHora(fila.closeTime);
  if (apertura === cierre) return { cerrado: true };
  return {
    cerrado: false,
    apertura,
    fin: cierre < apertura ? cierre + MINUTOS_POR_DIA : cierre,
    duracion: fila.slotDurationMinutes,
  };
};

/**
 * Fila que rige un inicio de turno. Si la fila del día anterior cruza la medianoche y el inicio es
 * anterior a su cierre, rige esa (madrugada); si no, la del propio día. Con datos superpuestos cargados
 * por fuera del `PUT` gana la madrugada: la regla es determinista y nunca hay dos filas aplicables.
 */
export const filaAplicable = (filas: FilasDeHorario, inicio: Date): FilaAplicable => {
  const dia = inicio.getUTCDay();
  const minuto = minutosDeHora(inicio);
  const anterior = (dia + 6) % 7;
  const horarioAnterior = horarioDelDia(filas, anterior);
  if (!horarioAnterior.cerrado && minuto + MINUTOS_POR_DIA < horarioAnterior.fin) {
    return { diaSemana: anterior, horario: horarioAnterior, minutoCorrido: minuto + MINUTOS_POR_DIA };
  }
  return { diaSemana: dia, horario: horarioDelDia(filas, dia), minutoCorrido: minuto };
};

/**
 * Validación de un turno contra el horario (RES-004): día cerrado, antes de la apertura, inicio
 * alineado con la apertura y la duración, duración exacta y fin dentro del cierre.
 * `motivo` sirve a las pruebas; hacia afuera el mensaje es uno solo.
 */
export const validarTurno = (filas: FilasDeHorario, inicio: Date, fin: Date): ResultadoTurno => {
  const { horario, minutoCorrido } = filaAplicable(filas, inicio);
  if (horario.cerrado) return { valido: false, motivo: "DIA_CERRADO" };
  if (minutoCorrido < horario.apertura) return { valido: false, motivo: "ANTES_DE_LA_APERTURA" };
  const conSegundos = inicio.getUTCSeconds() !== 0 || inicio.getUTCMilliseconds() !== 0;
  if (conSegundos || (minutoCorrido - horario.apertura) % horario.duracion !== 0) {
    return { valido: false, motivo: "DESALINEADO" };
  }
  if (fin.getTime() - inicio.getTime() !== horario.duracion * 60_000) {
    return { valido: false, motivo: "OTRA_DURACION" };
  }
  if (minutoCorrido + horario.duracion > horario.fin) return { valido: false, motivo: "PASA_EL_CIERRE" };
  return { valido: true };
};

/** Turno generado de un día calendario; el `fin` puede caer en el día siguiente. */
export interface TurnoGenerado {
  inicio: Date;
  fin: Date;
}

/**
 * Turnos de un día calendario `YYYY-MM-DD` (CAN-005): la madrugada de la fila del día anterior que cruza
 * la medianoche y los turnos de la fila del propio día que empiezan antes de las 24:00. Un turno que
 * empieza el día y termina después de las 24:00 figura aquí con su `fin` real del día siguiente; los que
 * empiezan el día siguiente los genera su propia fecha. Orden ascendente por `inicio`.
 */
export const turnosDelDia = (filas: FilasDeHorario, fecha: string): TurnoGenerado[] => {
  const base = Date.parse(`${fecha}T00:00:00.000Z`);
  const dia = new Date(base).getUTCDay();
  const turnos: TurnoGenerado[] = [];
  const agregar = (horario: HorarioDelDia, desplazamiento: number): void => {
    // `desplazamiento`: minutos de la medianoche de la fila a la del día pedido (-1440 para el día anterior).
    if (horario.cerrado) return;
    for (let m = horario.apertura; m + horario.duracion <= horario.fin; m += horario.duracion) {
      const enElDia = m + desplazamiento;
      if (enElDia < 0 || enElDia >= MINUTOS_POR_DIA) continue;
      turnos.push({
        inicio: new Date(base + enElDia * 60_000),
        fin: new Date(base + (enElDia + horario.duracion) * 60_000),
      });
    }
  };
  agregar(horarioDelDia(filas, (dia + 6) % 7), -MINUTOS_POR_DIA);
  agregar(horarioDelDia(filas, dia), 0);
  // Con datos superpuestos cargados por fuera del PUT el orden natural podría romperse.
  return turnos.sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
};

/** Ventana abierta de un día calendario, en minutos desde su medianoche. */
export interface VentanaDelDia {
  desde: number;
  hasta: number;
}

/**
 * Intervalos abiertos de un día calendario `YYYY-MM-DD` (ADM-038, D8), recortados a `[0, 1440]`: la madrugada
 * de la fila del día anterior que cruza la medianoche y la parte de la fila del propio día que cae antes de
 * las 24:00. Es capacidad de ventana, no de turnos: cuenta aunque no entre ningún turno.
 */
export const ventanasDelDia = (filas: FilasDeHorario, fecha: string): VentanaDelDia[] => {
  const dia = new Date(`${fecha}T00:00:00.000Z`).getUTCDay();
  const ventanas: VentanaDelDia[] = [];
  const anterior = horarioDelDia(filas, (dia + 6) % 7);
  if (!anterior.cerrado && anterior.fin > MINUTOS_POR_DIA) {
    ventanas.push({ desde: 0, hasta: anterior.fin - MINUTOS_POR_DIA });
  }
  const propio = horarioDelDia(filas, dia);
  if (!propio.cerrado) {
    ventanas.push({ desde: propio.apertura, hasta: Math.min(propio.fin, MINUTOS_POR_DIA) });
  }
  return ventanas;
};

/** Día de la semana en minutos, para validar el horario completo (CAN-020). */
export interface DiaDeLaSemana {
  dayOfWeek: number;
  apertura: number;
  cierre: number;
  duracion: number;
}

export interface ErrorDeSemana {
  /** Posición del día en el arreglo recibido (no su `dayOfWeek`). */
  indice: number;
  campo: "closeTime" | "slotDurationMinutes";
  mensaje: string;
}

export const MENSAJE_VENTANA_CORTA = "La ventana de apertura es más corta que la duración del turno.";
export const MENSAJE_SUPERPOSICION = "El cierre no puede pasar de la apertura del día siguiente.";

/**
 * Reglas de la semana completa (CAN-020, D10). Precondición que asegura el DTO: exactamente 7 días con un
 * `dayOfWeek` de 0 a 6 cada uno. Un día cerrado (apertura igual al cierre) no tiene reglas. Un día abierto
 * debe admitir al menos un turno completo y, si cruza la medianoche, no pasar de la apertura del día
 * siguiente del propio cuerpo (el `PUT` trae los 7 días: no se aplica el horario por defecto).
 */
export const validarSemana = (dias: ReadonlyArray<DiaDeLaSemana>): ErrorDeSemana[] =>
  dias.flatMap((dia, indice) => {
    if (dia.apertura === dia.cierre) return [];
    const cruza = dia.cierre < dia.apertura;
    const ventana = (cruza ? dia.cierre + MINUTOS_POR_DIA : dia.cierre) - dia.apertura;
    const errores: ErrorDeSemana[] = [];
    if (ventana < dia.duracion) {
      errores.push({ indice, campo: "slotDurationMinutes", mensaje: MENSAJE_VENTANA_CORTA });
    }
    if (cruza) {
      const siguiente = dias.find((candidato) => candidato.dayOfWeek === (dia.dayOfWeek + 1) % 7);
      const siguienteCerrado = siguiente === undefined || siguiente.apertura === siguiente.cierre;
      if (!siguienteCerrado && dia.cierre > siguiente.apertura) {
        errores.push({ indice, campo: "closeTime", mensaje: MENSAJE_SUPERPOSICION });
      }
    }
    return errores;
  });
