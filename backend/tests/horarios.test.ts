import { describe, expect, it } from "vitest";
import {
  filaAplicable,
  MINUTOS_POR_DIA,
  horaDeMinutos,
  horarioDelDia,
  minutosDeHora,
  minutosDeTexto,
  textoDeMinutos,
  turnosDelDia,
  MENSAJE_SUPERPOSICION,
  MENSAJE_VENTANA_CORTA,
  validarSemana,
  type DiaDeLaSemana,
  ventanasDelDia,
  validarTurno,
  vistaDeFila,
  type FilaHorario,
  type MotivoFueraDeHorario,
} from "../src/modules/courts/horarios.js";

// Horario de las canchas (CAN-022, RES-004): módulo puro. Las horas son hora de reloj del negocio con
// rótulo UTC. Fechas de prueba: viernes 2030-01-18 (dayOfWeek 5), sábado 2030-01-19 (6), domingo 2030-01-20 (0).

const VIERNES = 5;
const SABADO = 6;
const DOMINGO = 0;
const LUNES = 1;

/** Fecha base de `@db.Time`: solo cuenta la hora. */
const hora = (texto: string): Date => {
  const [h, m] = texto.split(":").map(Number);
  return new Date(Date.UTC(1970, 0, 1, h, m));
};

const fila = (dayOfWeek: number, apertura: string, cierre: string, duracion = 60): FilaHorario => ({
  dayOfWeek,
  openTime: hora(apertura),
  closeTime: hora(cierre),
  slotDurationMinutes: duracion,
});

/** Instante del turno con rótulo UTC: `dia` es `YYYY-MM-DD` y `texto` `HH:MM`. */
const instante = (dia: string, texto: string): Date => new Date(`${dia}T${texto}:00.000Z`);

const FECHA_VIERNES = "2030-01-18";
const FECHA_SABADO = "2030-01-19";
const FECHA_DOMINGO = "2030-01-20";

/** Turno de `duracion` minutos que empieza en `dia` a las `texto`. */
const turno = (dia: string, texto: string, duracion = 60): { inicio: Date; fin: Date } => {
  const inicio = instante(dia, texto);
  return { inicio, fin: new Date(inicio.getTime() + duracion * 60_000) };
};

const motivoDe = (filas: ReadonlyArray<FilaHorario> | undefined, dia: string, texto: string, duracion = 60) => {
  const { inicio, fin } = turno(dia, texto, duracion);
  return validarTurno(filas, inicio, fin);
};

const rechazado = (motivo: MotivoFueraDeHorario) => ({ valido: false, motivo });

describe("conversiones de hora y vistaDeFila (CAN-020, D3)", () => {
  it("minutosDeHora lee la hora y los minutos e ignora la fecha", () => {
    expect(minutosDeHora(hora("08:30"))).toBe(510);
    expect(minutosDeHora(hora("18:45"))).toBe(1125);
    expect(minutosDeHora(hora("01:00"))).toBe(60);
    expect(minutosDeHora(hora("23:15"))).toBe(1395);
    expect(minutosDeHora(hora("00:00"))).toBe(0);
    expect(minutosDeHora(new Date("2031-06-09T18:45:00.000Z"))).toBe(1125);
  });

  it("horaDeMinutos devuelve la fecha base con segundos y milisegundos en cero", () => {
    expect(horaDeMinutos(510).toISOString()).toBe("1970-01-01T08:30:00.000Z");
    expect(horaDeMinutos(0).toISOString()).toBe("1970-01-01T00:00:00.000Z");
    expect(horaDeMinutos(1425).toISOString()).toBe("1970-01-01T23:45:00.000Z");
  });

  it("horaDeMinutos es la inversa de minutosDeHora para los 96 valores", () => {
    for (let minutos = 0; minutos < 1440; minutos += 15) {
      expect(minutosDeHora(horaDeMinutos(minutos))).toBe(minutos);
    }
  });

  it("textoDeMinutos y minutosDeTexto son inversas para los 96 valores", () => {
    expect(textoDeMinutos(510)).toBe("08:30");
    expect(textoDeMinutos(0)).toBe("00:00");
    expect(minutosDeTexto("23:45")).toBe(1425);
    expect(minutosDeTexto("00:00")).toBe(0);
    for (let minutos = 0; minutos < 1440; minutos += 15) {
      expect(minutosDeTexto(textoDeMinutos(minutos))).toBe(minutos);
    }
  });

  it("vistaDeFila convierte una fila al formato HH:MM del contrato", () => {
    expect(vistaDeFila(fila(VIERNES, "18:00", "01:00"))).toEqual({
      dayOfWeek: 5,
      openTime: "18:00",
      closeTime: "01:00",
      slotDurationMinutes: 60,
    });
    expect(vistaDeFila(fila(LUNES, "08:30", "22:30", 90))).toEqual({
      dayOfWeek: 1,
      openTime: "08:30",
      closeTime: "22:30",
      slotDurationMinutes: 90,
    });
  });
});

describe("horarioDelDia (CAN-022, D1)", () => {
  const DEFECTO = { cerrado: false, apertura: 480, fin: 1380, duracion: 60 };

  it("sin filas (indefinido o vacío) rige el defecto los 7 días y ninguno está cerrado", () => {
    for (const filas of [undefined, []]) {
      for (let dia = 0; dia < 7; dia++) {
        expect(horarioDelDia(filas, dia)).toEqual(DEFECTO);
      }
    }
  });

  it("un día sin fila entre días con fila rige el defecto", () => {
    const filas = [1, 2, 3, 4, 5, 6].map((dia) => fila(dia, "10:00", "20:00", 30));
    expect(horarioDelDia(filas, DOMINGO)).toEqual(DEFECTO);
    expect(horarioDelDia(filas, LUNES)).toEqual({ cerrado: false, apertura: 600, fin: 1200, duracion: 30 });
  });

  it("apertura igual al cierre es día cerrado, también a las 00:00", () => {
    expect(horarioDelDia([fila(LUNES, "10:00", "10:00")], LUNES)).toEqual({ cerrado: true });
    expect(horarioDelDia([fila(LUNES, "00:00", "00:00", 240)], LUNES)).toEqual({ cerrado: true });
  });

  it("08:00 a 23:00 con 60 termina en 1380", () => {
    expect(horarioDelDia([fila(LUNES, "08:00", "23:00")], LUNES)).toEqual(DEFECTO);
  });

  it("un cierre menor que la apertura cruza la medianoche", () => {
    expect(horarioDelDia([fila(VIERNES, "18:00", "01:00")], VIERNES)).toEqual({
      cerrado: false,
      apertura: 1080,
      fin: 1500,
      duracion: 60,
    });
    expect(horarioDelDia([fila(VIERNES, "23:30", "00:15")], VIERNES)).toEqual({
      cerrado: false,
      apertura: 1410,
      fin: 1455,
      duracion: 60,
    });
  });

  it("el cierre 00:00 es 24:00 sin caso especial", () => {
    expect(horarioDelDia([fila(LUNES, "08:00", "00:00")], LUNES)).toEqual({
      cerrado: false,
      apertura: 480,
      fin: 1440,
      duracion: 60,
    });
  });

  it("conserva aperturas con minutos y la duración de la fila", () => {
    expect(horarioDelDia([fila(LUNES, "08:30", "22:30", 90)], LUNES)).toEqual({
      cerrado: false,
      apertura: 510,
      fin: 1350,
      duracion: 90,
    });
  });
});

describe("filaAplicable (CAN-022, D2)", () => {
  const cerrado = { cerrado: true };

  it("un inicio de madrugada se rige por la fila del día anterior si esta cruza la medianoche", () => {
    const filas = [fila(VIERNES, "18:00", "01:00"), fila(SABADO, "00:00", "00:00")];
    const madrugada = filaAplicable(filas, instante(FECHA_SABADO, "00:00"));
    expect(madrugada.diaSemana).toBe(VIERNES);
    expect(madrugada.minutoCorrido).toBe(1440);
    expect(madrugada.horario).toEqual({ cerrado: false, apertura: 1080, fin: 1500, duracion: 60 });
  });

  it("a la hora de cierre del cruce el inicio se rige por la fila del propio día", () => {
    const filas = [fila(VIERNES, "18:00", "01:00"), fila(SABADO, "00:00", "00:00")];
    const alCierre = filaAplicable(filas, instante(FECHA_SABADO, "01:00"));
    expect(alCierre.diaSemana).toBe(SABADO);
    expect(alCierre.minutoCorrido).toBe(60);
    expect(alCierre.horario).toEqual(cerrado);
  });

  it("con el sábado abierto desde las 18:00 la madrugada es del viernes y las 05:00 son del sábado", () => {
    const filas = [fila(VIERNES, "18:00", "01:00"), fila(SABADO, "18:00", "23:00")];
    expect(filaAplicable(filas, instante(FECHA_SABADO, "00:00")).diaSemana).toBe(VIERNES);
    const temprano = filaAplicable(filas, instante(FECHA_SABADO, "05:00"));
    expect(temprano.diaSemana).toBe(SABADO);
    expect(temprano.minutoCorrido).toBe(300);
    expect(temprano.horario).toEqual({ cerrado: false, apertura: 1080, fin: 1380, duracion: 60 });
  });

  it("el cierre 00:00 no deja madrugada: el domingo a las 00:00 se rige por la fila del domingo", () => {
    const filas = [fila(SABADO, "08:00", "00:00"), fila(DOMINGO, "08:00", "23:00")];
    const medianoche = filaAplicable(filas, instante(FECHA_DOMINGO, "00:00"));
    expect(medianoche.diaSemana).toBe(DOMINGO);
    expect(medianoche.minutoCorrido).toBe(0);
  });

  it("sin filas (indefinido o vacío) usa el defecto", () => {
    for (const filas of [undefined, []]) {
      const resultado = filaAplicable(filas, instante(FECHA_SABADO, "10:00"));
      expect(resultado.diaSemana).toBe(SABADO);
      expect(resultado.horario).toEqual({ cerrado: false, apertura: 480, fin: 1380, duracion: 60 });
    }
  });

  it("el día de la semana sale de la fecha rotulada UTC, sin conversión de zona", () => {
    const filas = [fila(VIERNES, "18:00", "01:00")];
    const resultado = filaAplicable(filas, new Date("2030-01-19T00:30:00.000Z"));
    expect(resultado.diaSemana).toBe(VIERNES);
    expect(resultado.minutoCorrido).toBe(1470);
  });

  it("con datos superpuestos cargados por fuera del PUT gana la madrugada del día anterior", () => {
    const filas = [fila(VIERNES, "18:00", "03:00"), fila(SABADO, "02:00", "23:00")];
    const resultado = filaAplicable(filas, instante(FECHA_SABADO, "02:30"));
    expect(resultado.diaSemana).toBe(VIERNES);
    expect(resultado.minutoCorrido).toBe(1590);
  });
});

describe("validarTurno (RES-004, CAN-022, D4)", () => {
  const sabadoCerrado = fila(SABADO, "00:00", "00:00");
  const viernesHastaLaUna = fila(VIERNES, "18:00", "01:00");

  it("(a) el turno de las 00:00 a las 01:00 del sábado es válido con el horario del viernes de 18:00 a 01:00", () => {
    expect(motivoDe([viernesHastaLaUna, sabadoCerrado], FECHA_SABADO, "00:00")).toEqual({ valido: true });
    expect(motivoDe([viernesHastaLaUna, fila(SABADO, "18:00", "23:00")], FECHA_SABADO, "00:00")).toEqual({
      valido: true,
    });
  });

  it("(b) un turno a la hora de cierre es inválido: día cerrado o antes de la apertura", () => {
    expect(motivoDe([viernesHastaLaUna, sabadoCerrado], FECHA_SABADO, "01:00")).toEqual(rechazado("DIA_CERRADO"));
    expect(motivoDe([viernesHastaLaUna, fila(SABADO, "18:00", "23:00")], FECHA_SABADO, "01:00")).toEqual(
      rechazado("ANTES_DE_LA_APERTURA"),
    );
  });

  it("(c) entre el cierre del viernes y la apertura del sábado no hay turnos", () => {
    const filas = [viernesHastaLaUna, fila(SABADO, "18:00", "23:00")];
    expect(motivoDe(filas, FECHA_SABADO, "05:00")).toEqual(rechazado("ANTES_DE_LA_APERTURA"));
    expect(motivoDe(filas, FECHA_SABADO, "18:00")).toEqual({ valido: true });
  });

  it("(d) con cierre 00:00 el último turno es de 23:00 a 24:00 y el domingo no recibe madrugada", () => {
    const filas = [fila(SABADO, "08:00", "00:00"), fila(DOMINGO, "08:00", "23:00")];
    expect(motivoDe(filas, FECHA_SABADO, "23:00")).toEqual({ valido: true });
    expect(motivoDe(filas, FECHA_DOMINGO, "00:00")).toEqual(rechazado("ANTES_DE_LA_APERTURA"));
  });

  it("(e) un día cerrado rechaza cualquier turno", () => {
    const filas = [fila(LUNES, "10:00", "10:00")];
    for (const texto of ["00:00", "10:00", "12:00", "23:00"]) {
      expect(motivoDe(filas, "2030-01-21", texto)).toEqual(rechazado("DIA_CERRADO"));
    }
  });

  it("(f) con duración 90 y apertura 08:30 solo valen los inicios alineados y la duración exacta", () => {
    const filas = [fila(VIERNES, "08:30", "22:30", 90)];
    expect(motivoDe(filas, FECHA_VIERNES, "10:00", 90)).toEqual({ valido: true });
    expect(motivoDe(filas, FECHA_VIERNES, "09:00", 90)).toEqual(rechazado("DESALINEADO"));
    expect(motivoDe(filas, FECHA_VIERNES, "08:30", 60)).toEqual(rechazado("OTRA_DURACION"));
  });

  it("(g) sin fila (indefinido o vacío) rige 08:00 a 23:00 con turnos de 60", () => {
    for (const filas of [undefined, []]) {
      expect(motivoDe(filas, FECHA_VIERNES, "18:00")).toEqual({ valido: true });
      expect(motivoDe(filas, FECHA_VIERNES, "18:30")).toEqual(rechazado("DESALINEADO"));
      expect(motivoDe(filas, FECHA_VIERNES, "03:10")).toEqual(rechazado("ANTES_DE_LA_APERTURA"));
      expect(motivoDe(filas, FECHA_VIERNES, "22:00")).toEqual({ valido: true });
      expect(motivoDe(filas, FECHA_VIERNES, "23:00")).toEqual(rechazado("PASA_EL_CIERRE"));
    }
  });

  it("un turno de 90 que no entra antes del cierre pasa el cierre", () => {
    const filas = [fila(VIERNES, "10:00", "12:00", 90)];
    expect(motivoDe(filas, FECHA_VIERNES, "10:00", 90)).toEqual({ valido: true });
    expect(motivoDe(filas, FECHA_VIERNES, "11:30", 90)).toEqual(rechazado("PASA_EL_CIERRE"));
  });

  it("un inicio con segundos o milisegundos está desalineado", () => {
    const filas = [fila(VIERNES, "10:00", "20:00")];
    const conSegundos = new Date("2030-01-18T10:00:30.000Z");
    const conMilisegundos = new Date("2030-01-18T11:00:00.500Z");
    expect(validarTurno(filas, conSegundos, new Date(conSegundos.getTime() + 3_600_000))).toEqual(
      rechazado("DESALINEADO"),
    );
    expect(validarTurno(filas, conMilisegundos, new Date(conMilisegundos.getTime() + 3_600_000))).toEqual(
      rechazado("DESALINEADO"),
    );
  });

  it("viernes de 18:30 a 02:30 con 90 admite los turnos que cruzan y los de madrugada", () => {
    const filas = [fila(VIERNES, "18:30", "02:30", 90)];
    expect(motivoDe(filas, FECHA_VIERNES, "23:00", 90)).toEqual({ valido: true });
    expect(motivoDe(filas, FECHA_SABADO, "00:30", 90)).toEqual({ valido: true });
    expect(motivoDe(filas, FECHA_SABADO, "02:00", 90)).toEqual(rechazado("PASA_EL_CIERRE"));
  });

  it("viernes de 18:30 a 01:00 con 90 rechaza el turno de madrugada que pasa el cierre", () => {
    const filas = [fila(VIERNES, "18:30", "01:00", 90)];
    expect(motivoDe(filas, FECHA_SABADO, "00:30", 90)).toEqual(rechazado("PASA_EL_CIERRE"));
  });

  it("una ventana más corta que el turno cargada por fuera del PUT rechaza todo turno", () => {
    const filas = [fila(VIERNES, "10:00", "10:45")];
    expect(motivoDe(filas, FECHA_VIERNES, "10:00")).toEqual(rechazado("PASA_EL_CIERRE"));
  });

  it("con turnos de 15 minutos vale el que empieza a las 10:45", () => {
    const filas = [fila(VIERNES, "10:00", "11:00", 15)];
    expect(motivoDe(filas, FECHA_VIERNES, "10:45", 15)).toEqual({ valido: true });
    expect(motivoDe(filas, FECHA_VIERNES, "10:45", 60)).toEqual(rechazado("OTRA_DURACION"));
  });
});

describe("turnosDelDia (CAN-005, CAN-022, D6)", () => {
  /** Turnos del día como `HH:MM-HH:MM` (el fin pasa de 24:00 si cruza la medianoche, con el día en el texto). */
  const rotulos = (filas: ReadonlyArray<FilaHorario> | undefined, fecha: string): string[] =>
    turnosDelDia(filas, fecha).map(({ inicio, fin }) => {
      const sufijo = fin.getUTCDate() !== inicio.getUTCDate() ? "+1" : "";
      return `${textoDeMinutos(minutosDeHora(inicio))}-${textoDeMinutos(minutosDeHora(fin))}${sufijo}`;
    });

  const horas = (desde: number, hasta: number): string[] =>
    Array.from({ length: hasta - desde }, (_, i) => `${textoDeMinutos((desde + i) * 60)}-${textoDeMinutos((desde + i + 1) * 60)}`);

  it("sin filas ofrece 15 turnos de 08:00 a 09:00 hasta 22:00 a 23:00", () => {
    expect(rotulos(undefined, FECHA_VIERNES)).toEqual(horas(8, 23));
    expect(rotulos([], FECHA_VIERNES)).toHaveLength(15);
  });

  it("08:30 a 22:30 con 90: 9 turnos de 08:30 a 10:00 hasta 20:30 a 22:00", () => {
    const turnos = rotulos([fila(VIERNES, "08:30", "22:30", 90)], FECHA_VIERNES);
    expect(turnos).toHaveLength(9);
    expect(turnos[0]).toBe("08:30-10:00");
    expect(turnos[8]).toBe("20:30-22:00");
  });

  it("10:00 a 11:00 con 15: 4 turnos", () => {
    expect(rotulos([fila(VIERNES, "10:00", "11:00", 15)], FECHA_VIERNES)).toEqual([
      "10:00-10:15",
      "10:15-10:30",
      "10:30-10:45",
      "10:45-11:00",
    ]);
  });

  it("10:00 a 12:00 con 90: 1 turno de 10:00 a 11:30", () => {
    expect(rotulos([fila(VIERNES, "10:00", "12:00", 90)], FECHA_VIERNES)).toEqual(["10:00-11:30"]);
  });

  it("10:00 a 10:45 con 60 (cargado por fuera del PUT): 0 turnos", () => {
    expect(rotulos([fila(VIERNES, "10:00", "10:45", 60)], FECHA_VIERNES)).toEqual([]);
  });

  it("día cerrado sin madrugada del día anterior: 0 turnos", () => {
    expect(rotulos([fila(VIERNES, "10:00", "10:00")], FECHA_VIERNES)).toEqual([]);
  });

  describe("cruce de la medianoche", () => {
    const filas = [fila(VIERNES, "18:00", "01:00"), fila(SABADO, "18:00", "23:00")];

    it("el viernes ofrece 18:00 a 19:00 hasta 23:00 a 00:00 del sábado, sin el de 00:00 a 01:00", () => {
      expect(rotulos(filas, FECHA_VIERNES)).toEqual([...horas(18, 23), "23:00-00:00+1"]);
    });

    it("el sábado ofrece primero 00:00 a 01:00 y luego 18:00 a 19:00 hasta 22:00 a 23:00", () => {
      expect(rotulos(filas, FECHA_SABADO)).toEqual(["00:00-01:00", ...horas(18, 23)]);
    });

    it("cierre 00:00 (08:00 a 00:00): el último es de 23:00 a 00:00 y el día siguiente no recibe madrugada", () => {
      const cierre = [fila(DOMINGO, "08:00", "00:00")];
      expect(rotulos(cierre, FECHA_DOMINGO)).toEqual([...horas(8, 23), "23:00-00:00+1"]);
      expect(rotulos(cierre, "2030-01-21")).toEqual(horas(8, 23));
    });

    it("viernes 18:30 a 02:30 con 90: el de 23:00 termina a las 00:30 y el sábado empieza a las 00:30", () => {
      const noche = [fila(VIERNES, "18:30", "02:30", 90), fila(SABADO, "10:00", "10:00")];
      expect(rotulos(noche, FECHA_VIERNES)).toEqual(["18:30-20:00", "20:00-21:30", "21:30-23:00", "23:00-00:30+1"]);
      expect(rotulos(noche, FECHA_SABADO)).toEqual(["00:30-02:00"]);
    });

    it("20:00 a 01:00 con 90: 20:00, 21:30 y 23:00 a 00:30, y este último no figura en el día siguiente", () => {
      const noche = [fila(VIERNES, "20:00", "01:00", 90), fila(SABADO, "10:00", "10:00")];
      expect(rotulos(noche, FECHA_VIERNES)).toEqual(["20:00-21:30", "21:30-23:00", "23:00-00:30+1"]);
      expect(rotulos(noche, FECHA_SABADO)).toEqual([]);
    });
  });

  it("todo turno generado es válido y todo turno válido que empieza en el día está generado", () => {
    const horarios: FilaHorario[][] = [
      [],
      [fila(VIERNES, "18:00", "01:00"), fila(SABADO, "18:00", "23:00")],
      [fila(VIERNES, "18:30", "02:30", 90), fila(SABADO, "08:30", "22:30", 90)],
      [fila(VIERNES, "20:00", "01:00", 90), fila(SABADO, "10:00", "11:00", 15)],
      [fila(DOMINGO, "08:00", "00:00")],
    ];
    for (const filas of horarios) {
      for (const fecha of [FECHA_VIERNES, FECHA_SABADO, FECHA_DOMINGO]) {
        const generados = turnosDelDia(filas, fecha);
        for (const { inicio, fin } of generados) {
          expect(validarTurno(filas, inicio, fin)).toEqual({ valido: true });
        }
        const dia = Date.parse(`${fecha}T00:00:00.000Z`);
        for (const duracion of [15, 60, 90]) {
          for (let minuto = 0; minuto < MINUTOS_POR_DIA; minuto += 15) {
            const inicio = new Date(dia + minuto * 60_000);
            const fin = new Date(inicio.getTime() + duracion * 60_000);
            if (validarTurno(filas, inicio, fin).valido) {
              expect(generados.some((t) => t.inicio.getTime() === inicio.getTime() && t.fin.getTime() === fin.getTime())).toBe(true);
            }
          }
        }
      }
    }
  });

  it("devuelve los turnos en orden ascendente por inicio aunque los datos se superpongan", () => {
    // Datos cargados por fuera del PUT: la madrugada del viernes (hasta 05:00) se pisa con la apertura del sábado (03:00).
    const filas = [fila(VIERNES, "20:00", "05:00"), fila(SABADO, "03:00", "08:00")];
    const inicios = turnosDelDia(filas, FECHA_SABADO).map((t) => t.inicio.getTime());
    expect(inicios.length).toBeGreaterThan(0);
    expect(inicios).toEqual([...inicios].sort((a, b) => a - b));
  });
});

describe("ventanasDelDia (ADM-038, D8)", () => {
  const MIERCOLES = "2030-01-16";

  it("sin filas es la ventana por defecto de 08:00 a 23:00", () => {
    expect(ventanasDelDia(undefined, FECHA_VIERNES)).toEqual([{ desde: 480, hasta: 1380 }]);
  });

  it("08:30 a 22:30 es una sola ventana de 510 a 1350", () => {
    expect(ventanasDelDia([fila(VIERNES, "08:30", "22:30", 90)], FECHA_VIERNES)).toEqual([
      { desde: 510, hasta: 1350 },
    ]);
  });

  it("viernes 18:00 a 01:00 y sábado 18:00 a 23:00: el viernes llega a las 24:00 y el sábado suma la madrugada", () => {
    const filas = [fila(VIERNES, "18:00", "01:00"), fila(SABADO, "18:00", "23:00")];

    expect(ventanasDelDia(filas, FECHA_VIERNES)).toEqual([{ desde: 1080, hasta: 1440 }]);
    expect(ventanasDelDia(filas, FECHA_SABADO)).toEqual([
      { desde: 0, hasta: 60 },
      { desde: 1080, hasta: 1380 },
    ]);
  });

  it("cierre 00:00: el domingo llega a las 24:00 y el lunes no recibe madrugada", () => {
    const filas = [fila(DOMINGO, "08:00", "00:00")];

    expect(ventanasDelDia(filas, FECHA_DOMINGO)).toEqual([{ desde: 480, hasta: 1440 }]);
    expect(ventanasDelDia(filas, "2030-01-21")).toEqual([{ desde: 480, hasta: 1380 }]);
  });

  it("día cerrado con madrugada del día anterior: solo la madrugada", () => {
    const filas = [fila(VIERNES, "18:00", "01:00"), fila(SABADO, "10:00", "10:00")];

    expect(ventanasDelDia(filas, FECHA_SABADO)).toEqual([{ desde: 0, hasta: 60 }]);
  });

  it("día cerrado sin madrugada del día anterior: ninguna ventana", () => {
    expect(ventanasDelDia([fila(3, "10:00", "10:00")], MIERCOLES)).toEqual([]);
  });

  it("10:00 a 10:45 con 60 cuenta la ventana aunque no entre ningún turno", () => {
    expect(ventanasDelDia([fila(VIERNES, "10:00", "10:45", 60)], FECHA_VIERNES)).toEqual([
      { desde: 600, hasta: 645 },
    ]);
  });
});

// validarSemana (CAN-020, D10): reglas de la semana completa que el DTO usa tras comprobar la forma.
describe("validarSemana", () => {
  const dia = (dayOfWeek: number, apertura: string, cierre: string, duracion = 60): DiaDeLaSemana => ({
    dayOfWeek,
    apertura: minutosDeTexto(apertura),
    cierre: minutosDeTexto(cierre),
    duracion,
  });

  /** Semana de 7 días con la apertura 08:00 a 23:00; `cambios` reemplaza días por su `dayOfWeek`. */
  const semana = (...cambios: DiaDeLaSemana[]): DiaDeLaSemana[] => {
    const base = [0, 1, 2, 3, 4, 5, 6].map((d) => dia(d, "08:00", "23:00"));
    return base.map((d) => cambios.find((c) => c.dayOfWeek === d.dayOfWeek) ?? d);
  };

  describe("superposición con el día siguiente", () => {
    it("acepta el cierre igual a la apertura del día siguiente", () => {
      expect(validarSemana(semana(dia(VIERNES, "18:00", "03:00"), dia(SABADO, "03:00", "23:00")))).toEqual([]);
    });

    it("rechaza el cierre que pasa de la apertura siguiente, en el índice del viernes", () => {
      const errores = validarSemana(semana(dia(VIERNES, "18:00", "03:00"), dia(SABADO, "02:00", "23:00")));
      expect(errores).toEqual([{ indice: VIERNES, campo: "closeTime", mensaje: MENSAJE_SUPERPOSICION }]);
      expect(MENSAJE_SUPERPOSICION).toBe("El cierre no puede pasar de la apertura del día siguiente.");
    });

    it("no restringe si el día siguiente está cerrado", () => {
      expect(validarSemana(semana(dia(VIERNES, "18:00", "06:00"), dia(SABADO, "00:00", "00:00")))).toEqual([]);
    });

    it("compara el sábado con el domingo (dayOfWeek 0)", () => {
      expect(validarSemana(semana(dia(SABADO, "20:00", "05:00"), dia(DOMINGO, "08:00", "23:00")))).toEqual([]);
      expect(validarSemana(semana(dia(SABADO, "20:00", "05:00"), dia(DOMINGO, "04:00", "23:00")))).toEqual([
        { indice: SABADO, campo: "closeTime", mensaje: MENSAJE_SUPERPOSICION },
      ]);
    });

    it("un día que no cruza la medianoche no tiene la regla", () => {
      expect(validarSemana(semana(dia(VIERNES, "18:00", "23:00"), dia(SABADO, "02:00", "23:00")))).toEqual([]);
    });
  });

  describe("ventana más corta que el turno", () => {
    it("rechaza 10:00 a 10:45 con 60 en slotDurationMinutes", () => {
      expect(validarSemana(semana(dia(LUNES, "10:00", "10:45", 60)))).toEqual([
        { indice: LUNES, campo: "slotDurationMinutes", mensaje: MENSAJE_VENTANA_CORTA },
      ]);
      expect(MENSAJE_VENTANA_CORTA).toBe("La ventana de apertura es más corta que la duración del turno.");
    });

    it("acepta la ventana igual a la duración", () => {
      expect(validarSemana(semana(dia(LUNES, "10:00", "11:00", 60)))).toEqual([]);
    });

    it("cuenta el cierre corrido si cruza la medianoche", () => {
      expect(validarSemana(semana(dia(LUNES, "23:30", "00:15", 60)))).toEqual([
        { indice: LUNES, campo: "slotDurationMinutes", mensaje: MENSAJE_VENTANA_CORTA },
      ]);
      expect(validarSemana(semana(dia(LUNES, "23:30", "00:30", 60)))).toEqual([]);
    });

    it("acepta 08:00 a 00:00 con 240 y 10:00 a 12:00 con 90", () => {
      expect(validarSemana(semana(dia(LUNES, "08:00", "00:00", 240)))).toEqual([]);
      expect(validarSemana(semana(dia(LUNES, "10:00", "12:00", 90)))).toEqual([]);
    });

    it("no mide un día cerrado aunque su duración sea grande", () => {
      expect(validarSemana(semana(dia(DOMINGO, "00:00", "00:00", 240)))).toEqual([]);
    });
  });

  it("un día puede devolver los dos errores", () => {
    const errores = validarSemana(semana(dia(VIERNES, "23:30", "03:00", 240), dia(SABADO, "02:00", "23:00")));
    expect(errores).toEqual([
      { indice: VIERNES, campo: "slotDurationMinutes", mensaje: MENSAJE_VENTANA_CORTA },
      { indice: VIERNES, campo: "closeTime", mensaje: MENSAJE_SUPERPOSICION },
    ]);
  });

  it("el índice es la posición en el arreglo recibido y no el dayOfWeek", () => {
    const desordenada = [...semana(dia(VIERNES, "18:00", "03:00"), dia(SABADO, "02:00", "23:00"))].reverse();
    expect(desordenada[1].dayOfWeek).toBe(VIERNES);
    expect(validarSemana(desordenada)).toEqual([{ indice: 1, campo: "closeTime", mensaje: MENSAJE_SUPERPOSICION }]);
  });
});
