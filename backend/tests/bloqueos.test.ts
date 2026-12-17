import { describe, expect, it } from "vitest";
import {
  clasificarCandidatos,
  expandirPedido,
  fechasDelPedido,
  finDelPedido,
  ordenarOmitidos,
  pasaDeDoceMeses,
  sumarDias,
  sumarDoceMeses,
  type IntervaloOcupado,
  TOPE_TURNOS_POR_PEDIDO,
  type TurnoCandidato,
  type TurnoOmitido,
} from "../src/modules/bookings/bloqueos.js";
import type { FilaHorario, FilasDeHorario } from "../src/modules/courts/horarios.js";

// Fechas del pedido de bloqueo (RES-041; D7). Módulo puro: no usa la base ni el reloj.
// El martes 2030-02-12 es la fecha base de los escenarios de la spec.

describe("sumarDias", () => {
  it.each([
    ["2030-02-12", 7, "2030-02-19"],
    ["2030-02-26", 7, "2030-03-05"],
    ["2030-12-29", 5, "2031-01-03"],
    ["2032-02-28", 1, "2032-02-29"],
    ["2032-02-29", 1, "2032-03-01"],
    ["2030-02-12", 0, "2030-02-12"],
    ["2030-03-01", -1, "2030-02-28"],
  ])("sumarDias(%s, %i) es %s", (fecha, dias, esperado) => {
    expect(sumarDias(fecha, dias)).toBe(esperado);
  });
});

describe("sumarDoceMeses", () => {
  it.each([
    ["2030-02-12", "2031-02-12"],
    ["2030-01-31", "2031-01-31"],
    ["2030-03-31", "2031-03-31"],
    ["2032-02-29", "2033-02-28"],
    ["2031-12-31", "2032-12-31"],
  ])("sumarDoceMeses(%s) es %s", (fecha, esperado) => {
    expect(sumarDoceMeses(fecha)).toBe(esperado);
  });
});

describe("finDelPedido", () => {
  it("con `hasta` devuelve `hasta` tal como vino", () => {
    expect(finDelPedido("2030-02-12", { tipo: "SEMANAL", hasta: "2030-03-01" })).toBe("2030-03-01");
  });

  it("con `cantidad` semanal es la fecha más (cantidad - 1) semanas", () => {
    expect(finDelPedido("2030-02-12", { tipo: "SEMANAL", cantidad: 4 })).toBe("2030-03-05");
  });

  it("con `cantidad` diaria es la fecha más (cantidad - 1) días", () => {
    expect(finDelPedido("2030-02-12", { tipo: "DIARIA", cantidad: 3 })).toBe("2030-02-14");
  });

  it("con `cantidad` 1 devuelve la fecha base", () => {
    expect(finDelPedido("2030-02-12", { tipo: "SEMANAL", cantidad: 1 })).toBe("2030-02-12");
  });

  it("sin repetición devuelve la fecha base", () => {
    expect(finDelPedido("2030-02-12", { tipo: "NINGUNA" })).toBe("2030-02-12");
  });
});

describe("fechasDelPedido", () => {
  it("sin repetición es solo la fecha", () => {
    expect(fechasDelPedido("2030-02-12", { tipo: "NINGUNA" })).toEqual(["2030-02-12"]);
  });

  it("semanal con `hasta` que no cae en el día de la semana incluye solo las fechas menores o iguales", () => {
    expect(fechasDelPedido("2030-02-12", { tipo: "SEMANAL", hasta: "2030-03-04" })).toEqual([
      "2030-02-12",
      "2030-02-19",
      "2030-02-26",
    ]);
  });

  it("semanal con `hasta` que cae en el día de la semana lo incluye", () => {
    expect(fechasDelPedido("2030-02-12", { tipo: "SEMANAL", hasta: "2030-02-26" })).toEqual([
      "2030-02-12",
      "2030-02-19",
      "2030-02-26",
    ]);
  });

  it("semanal con `cantidad` 4", () => {
    expect(fechasDelPedido("2030-02-12", { tipo: "SEMANAL", cantidad: 4 })).toEqual([
      "2030-02-12",
      "2030-02-19",
      "2030-02-26",
      "2030-03-05",
    ]);
  });

  it("diaria con `hasta` da una fecha por día", () => {
    expect(fechasDelPedido("2030-02-27", { tipo: "DIARIA", hasta: "2030-03-02" })).toEqual([
      "2030-02-27",
      "2030-02-28",
      "2030-03-01",
      "2030-03-02",
    ]);
  });

  it("diaria con `cantidad` 3", () => {
    expect(fechasDelPedido("2030-02-12", { tipo: "DIARIA", cantidad: 3 })).toEqual([
      "2030-02-12",
      "2030-02-13",
      "2030-02-14",
    ]);
  });
});

describe("pasaDeDoceMeses", () => {
  it("`hasta` exactamente a 12 meses no pasa", () => {
    expect(pasaDeDoceMeses("2030-02-12", { tipo: "SEMANAL", hasta: "2031-02-12" })).toBe(false);
  });

  it("`hasta` un día después de los 12 meses pasa, aunque la última repetición semanal caiga antes", () => {
    expect(pasaDeDoceMeses("2030-02-12", { tipo: "SEMANAL", hasta: "2031-02-13" })).toBe(true);
  });

  it("`cantidad` semanal 53 (fin 2031-02-11) no pasa", () => {
    expect(pasaDeDoceMeses("2030-02-12", { tipo: "SEMANAL", cantidad: 53 })).toBe(false);
  });

  it("`cantidad` semanal 54 (fin 2031-02-18) pasa", () => {
    expect(pasaDeDoceMeses("2030-02-12", { tipo: "SEMANAL", cantidad: 54 })).toBe(true);
  });

  it("`cantidad` semanal 60 pasa", () => {
    expect(pasaDeDoceMeses("2030-02-12", { tipo: "SEMANAL", cantidad: 60 })).toBe(true);
  });

  it("`cantidad` diaria 366 (fin 2031-02-12) no pasa y 367 sí", () => {
    expect(pasaDeDoceMeses("2030-02-12", { tipo: "DIARIA", cantidad: 366 })).toBe(false);
    expect(pasaDeDoceMeses("2030-02-12", { tipo: "DIARIA", cantidad: 367 })).toBe(true);
  });

  it("sin repetición nunca pasa", () => {
    expect(pasaDeDoceMeses("2030-02-12", { tipo: "NINGUNA" })).toBe(false);
  });

  it("una `cantidad` enorme resuelve sin recorrer fechas ni salirse del rango de Date", () => {
    expect(pasaDeDoceMeses("2030-02-12", { tipo: "DIARIA", cantidad: 1e12 })).toBe(true);
    expect(pasaDeDoceMeses("2030-02-12", { tipo: "SEMANAL", cantidad: Number.MAX_SAFE_INTEGER })).toBe(
      true,
    );
  });
});

// Ayudantes de las pruebas de expansión y clasificación (RES-041 a RES-043; D8).

const CANCHA_A = "11111111-1111-4111-8111-111111111111";
const CANCHA_B = "22222222-2222-4222-8222-222222222222";

/** Hora `@db.Time` con la fecha base de Prisma, a partir de `"HH:MM"`. */
const horaDeTabla = (texto: string): Date => {
  const [horas, minutos] = texto.split(":").map(Number);
  return new Date(Date.UTC(1970, 0, 1, horas, minutos));
};

/** Fila de horario de un día de la semana (0 domingo a 6 sábado). */
const fila = (dayOfWeek: number, abre: string, cierra: string, duracion = 60): FilaHorario => ({
  dayOfWeek,
  openTime: horaDeTabla(abre),
  closeTime: horaDeTabla(cierra),
  slotDurationMinutes: duracion,
});

/** Instante con rótulo UTC (hora de reloj del negocio) de una fecha y una hora `HH:MM`. */
const instante = (fecha: string, hora: string): Date => new Date(`${fecha}T${hora}:00.000Z`);

const horariosDe = (...pares: Array<[string, FilasDeHorario]>): Map<string, FilasDeHorario> => new Map(pares);

describe("expandirPedido", () => {
  // 2030-02-11 es lunes, 2030-02-12 martes, 2030-02-13 miércoles.
  it("toma el turno equivalente de cada fecha con su fin real aunque la duración difiera", () => {
    const horarios = horariosDe([CANCHA_A, [fila(1, "08:00", "23:00", 60), fila(2, "08:00", "23:00", 90)]]);

    const { candidatos, inexistentes } = expandirPedido(
      ["2030-02-11", "2030-02-12"],
      [{ idCancha: CANCHA_A, horaInicio: "20:00" }],
      horarios,
    );

    expect(inexistentes).toEqual([]);
    expect(candidatos).toEqual([
      {
        idCancha: CANCHA_A,
        fecha: "2030-02-11",
        horaInicio: "20:00",
        inicio: instante("2030-02-11", "20:00"),
        fin: instante("2030-02-11", "21:00"),
      },
      {
        idCancha: CANCHA_A,
        fecha: "2030-02-12",
        horaInicio: "20:00",
        inicio: instante("2030-02-12", "20:00"),
        fin: instante("2030-02-12", "21:30"),
      },
    ]);
  });

  it("informa FUERA_DE_HORARIO el día cerrado, la hora fuera del horario y la hora desalineada", () => {
    const horarios = horariosDe([CANCHA_A, [fila(3, "08:00", "08:00")]]);

    const cerrado = expandirPedido(["2030-02-13"], [{ idCancha: CANCHA_A, horaInicio: "20:00" }], horarios);
    const fuera = expandirPedido(["2030-02-12"], [{ idCancha: CANCHA_A, horaInicio: "07:00" }], horarios);
    const desalineada = expandirPedido(["2030-02-12"], [{ idCancha: CANCHA_A, horaInicio: "20:30" }], horarios);

    expect(cerrado.candidatos).toEqual([]);
    expect(cerrado.inexistentes).toEqual([
      { idCancha: CANCHA_A, fecha: "2030-02-13", horaInicio: "20:00", motivo: "FUERA_DE_HORARIO" },
    ]);
    expect(fuera.candidatos).toEqual([]);
    expect(fuera.inexistentes).toEqual([
      { idCancha: CANCHA_A, fecha: "2030-02-12", horaInicio: "07:00", motivo: "FUERA_DE_HORARIO" },
    ]);
    expect(desalineada.candidatos).toEqual([]);
    expect(desalineada.inexistentes).toEqual([
      { idCancha: CANCHA_A, fecha: "2030-02-12", horaInicio: "20:30", motivo: "FUERA_DE_HORARIO" },
    ]);
  });

  it("la madrugada de un viernes que cierra a la 01:00 existe en el sábado y no en el viernes", () => {
    const horarios = horariosDe([CANCHA_A, [fila(5, "18:00", "01:00")]]);
    const turnos = [{ idCancha: CANCHA_A, horaInicio: "00:00" }];

    const sabado = expandirPedido(["2030-02-16"], turnos, horarios);
    const viernes = expandirPedido(["2030-02-15"], turnos, horarios);

    expect(sabado.inexistentes).toEqual([]);
    expect(sabado.candidatos).toEqual([
      {
        idCancha: CANCHA_A,
        fecha: "2030-02-16",
        horaInicio: "00:00",
        inicio: instante("2030-02-16", "00:00"),
        fin: instante("2030-02-16", "01:00"),
      },
    ]);
    expect(viernes.candidatos).toEqual([]);
    expect(viernes.inexistentes).toEqual([
      { idCancha: CANCHA_A, fecha: "2030-02-15", horaInicio: "00:00", motivo: "FUERA_DE_HORARIO" },
    ]);
  });

  it("una cancha sin filas o sin entrada en el mapa usa el horario por defecto de 08:00 a 23:00", () => {
    const turnos = [{ idCancha: CANCHA_A, horaInicio: "22:00" }];

    const sinFilas = expandirPedido(["2030-02-12"], turnos, horariosDe([CANCHA_A, []]));
    const indefinida = expandirPedido(["2030-02-12"], turnos, horariosDe([CANCHA_A, undefined]));
    const ausente = expandirPedido(["2030-02-12"], turnos, horariosDe());
    const pasaElCierre = expandirPedido(
      ["2030-02-12"],
      [{ idCancha: CANCHA_A, horaInicio: "23:00" }],
      horariosDe(),
    );

    for (const resultado of [sinFilas, indefinida, ausente]) {
      expect(resultado.inexistentes).toEqual([]);
      expect(resultado.candidatos).toHaveLength(1);
      expect(resultado.candidatos[0].inicio).toEqual(instante("2030-02-12", "22:00"));
      expect(resultado.candidatos[0].fin).toEqual(instante("2030-02-12", "23:00"));
    }
    expect(pasaElCierre.candidatos).toEqual([]);
    expect(pasaElCierre.inexistentes).toHaveLength(1);
  });

  it("varias canchas, fechas y horas generan el producto de los turnos que existen", () => {
    const horarios = horariosDe([CANCHA_B, [fila(2, "09:00", "22:00", 60)]]);

    const { candidatos, inexistentes } = expandirPedido(
      ["2030-02-12", "2030-02-19"],
      [
        { idCancha: CANCHA_A, horaInicio: "20:00" },
        { idCancha: CANCHA_B, horaInicio: "20:00" },
        { idCancha: CANCHA_B, horaInicio: "08:00" },
      ],
      horarios,
    );

    // A a las 20:00 y B a las 20:00 existen en las dos fechas; B a las 08:00 abre a las 09:00.
    expect(candidatos.map((c) => `${c.idCancha}|${c.fecha}|${c.horaInicio}`).sort()).toEqual([
      `${CANCHA_A}|2030-02-12|20:00`,
      `${CANCHA_A}|2030-02-19|20:00`,
      `${CANCHA_B}|2030-02-12|20:00`,
      `${CANCHA_B}|2030-02-19|20:00`,
    ]);
    expect(inexistentes.map((o) => `${o.idCancha}|${o.fecha}|${o.horaInicio}|${o.motivo}`).sort()).toEqual([
      `${CANCHA_B}|2030-02-12|08:00|FUERA_DE_HORARIO`,
      `${CANCHA_B}|2030-02-19|08:00|FUERA_DE_HORARIO`,
    ]);
  });

  it("un turno obtenido dos veces por filas superpuestas cuenta una sola vez y no es inexistente", () => {
    // Lunes de 18:00 a 03:00 y martes de 00:00 a 06:00: el martes a la 01:00 sale de las dos filas.
    const horarios = horariosDe([CANCHA_A, [fila(1, "18:00", "03:00"), fila(2, "00:00", "06:00")]]);

    const { candidatos, inexistentes } = expandirPedido(
      ["2030-02-12"],
      [{ idCancha: CANCHA_A, horaInicio: "01:00" }],
      horarios,
    );

    expect(inexistentes).toEqual([]);
    expect(candidatos).toEqual([
      {
        idCancha: CANCHA_A,
        fecha: "2030-02-12",
        horaInicio: "01:00",
        inicio: instante("2030-02-12", "01:00"),
        fin: instante("2030-02-12", "02:00"),
      },
    ]);
  });
});

describe("clasificarCandidatos", () => {
  const FECHA = "2030-02-12";
  const AHORA_ANTERIOR = instante("2030-02-11", "12:00");

  /** Candidato de la cancha A que empieza a `hora` y dura `minutos`. */
  const candidato = (hora: string, minutos = 60): TurnoCandidato => {
    const inicio = instante(FECHA, hora);
    return {
      idCancha: CANCHA_A,
      fecha: FECHA,
      horaInicio: hora,
      inicio,
      fin: new Date(inicio.getTime() + minutos * 60_000),
    };
  };

  const ocupado = (desde: string, hasta: string, status: IntervaloOcupado["status"]): IntervaloOcupado => ({
    startTime: instante(FECHA, desde),
    endTime: instante(FECHA, hasta),
    status,
  });

  const omitido = (hora: string, motivo: string) => ({
    idCancha: CANCHA_A,
    fecha: FECHA,
    horaInicio: hora,
    motivo,
  });

  it("deja libres los candidatos sin ocupados y con ahora anterior al inicio", () => {
    const candidatos = [candidato("19:00"), candidato("20:00")];

    const { libres, omitidos } = clasificarCandidatos(candidatos, [], AHORA_ANTERIOR);

    expect(libres).toEqual(candidatos);
    expect(omitidos).toEqual([]);
  });

  it("informa YA_INICIADO con ahora posterior al inicio y con ahora igual al inicio exacto", () => {
    const candidatos = [candidato("20:00")];

    const posterior = clasificarCandidatos(candidatos, [], instante(FECHA, "20:30"));
    const exacto = clasificarCandidatos(candidatos, [], instante(FECHA, "20:00"));
    const anterior = clasificarCandidatos(candidatos, [], instante(FECHA, "19:59"));

    expect(posterior.libres).toEqual([]);
    expect(posterior.omitidos).toEqual([omitido("20:00", "YA_INICIADO")]);
    expect(exacto.libres).toEqual([]);
    expect(exacto.omitidos).toEqual([omitido("20:00", "YA_INICIADO")]);
    expect(anterior.libres).toEqual(candidatos);
    expect(anterior.omitidos).toEqual([]);
  });

  it("una reserva de 20:00 a 21:30 ocupa el turno de 21:00 y no los contiguos de 19:00 y 22:00", () => {
    const candidatos = [candidato("19:00"), candidato("21:00"), candidato("22:00")];

    const { libres, omitidos } = clasificarCandidatos(
      candidatos,
      [ocupado("20:00", "21:30", "CONFIRMED")],
      AHORA_ANTERIOR,
    );

    expect(libres.map((turno) => turno.horaInicio)).toEqual(["19:00", "22:00"]);
    expect(omitidos).toEqual([omitido("21:00", "OCUPADO_POR_RESERVA")]);
  });

  it("un bloqueo solo ocupa por OCUPADO_POR_BLOQUEO", () => {
    const { libres, omitidos } = clasificarCandidatos(
      [candidato("20:00")],
      [ocupado("20:00", "21:00", "BLOCKED")],
      AHORA_ANTERIOR,
    );

    expect(libres).toEqual([]);
    expect(omitidos).toEqual([omitido("20:00", "OCUPADO_POR_BLOQUEO")]);
  });

  it("una reserva y un bloqueo a la vez dan una sola entrada OCUPADO_POR_RESERVA", () => {
    const { libres, omitidos } = clasificarCandidatos(
      [candidato("20:00")],
      [ocupado("20:00", "21:00", "BLOCKED"), ocupado("19:30", "20:30", "PENDING")],
      AHORA_ANTERIOR,
    );

    expect(libres).toEqual([]);
    expect(omitidos).toEqual([omitido("20:00", "OCUPADO_POR_RESERVA")]);
  });

  it("YA_INICIADO tiene precedencia sobre cualquier OCUPADO_*", () => {
    const { omitidos } = clasificarCandidatos(
      [candidato("20:00")],
      [ocupado("20:00", "21:00", "CONFIRMED")],
      instante(FECHA, "20:30"),
    );

    expect(omitidos).toEqual([omitido("20:00", "YA_INICIADO")]);
  });

  it("dos candidatos solapados del mismo pedido: el primero queda libre y el segundo OCUPADO_POR_BLOQUEO", () => {
    // Solo alcanzable con horarios superpuestos cargados por SQL (D8); se pasan al revés para fijar el orden.
    const primero = candidato("20:00");
    const segundo = candidato("20:30");

    const { libres, omitidos } = clasificarCandidatos([segundo, primero], [], AHORA_ANTERIOR);

    expect(libres).toEqual([primero]);
    expect(omitidos).toEqual([omitido("20:30", "OCUPADO_POR_BLOQUEO")]);
  });

  it("un candidato ocupado por una reserva no bloquea a otro que lo solapa", () => {
    const { libres, omitidos } = clasificarCandidatos(
      [candidato("20:00"), candidato("20:30")],
      [ocupado("19:00", "20:15", "CONFIRMED")],
      AHORA_ANTERIOR,
    );

    expect(omitidos).toEqual([omitido("20:00", "OCUPADO_POR_RESERVA")]);
    expect(libres.map((turno) => turno.horaInicio)).toEqual(["20:30"]);
  });

  it("cada candidato aparece una sola vez, libre u omitido", () => {
    const candidatos = [candidato("19:00"), candidato("20:00"), candidato("21:00"), candidato("22:00")];

    const { libres, omitidos } = clasificarCandidatos(
      candidatos,
      [ocupado("20:00", "21:00", "BLOCKED"), ocupado("20:15", "20:45", "CONFIRMED")],
      instante(FECHA, "19:00"),
    );

    expect(libres.map((turno) => turno.horaInicio)).toEqual(["21:00", "22:00"]);
    expect(omitidos.map((o) => `${o.horaInicio}:${o.motivo}`)).toEqual([
      "19:00:YA_INICIADO",
      "20:00:OCUPADO_POR_RESERVA",
    ]);
  });
});

describe("ordenarOmitidos", () => {
  const omitido = (fecha: string, horaInicio: string, idCancha: string): TurnoOmitido => ({
    idCancha,
    fecha,
    horaInicio,
    motivo: "OCUPADO_POR_RESERVA",
  });

  it("ordena por fecha, luego por hora de inicio y luego por cancha, ascendentes, sin mutar la entrada", () => {
    const entrada = [
      omitido("2030-02-19", "20:00", CANCHA_A),
      omitido("2030-02-12", "21:00", CANCHA_A),
      omitido("2030-02-12", "20:00", CANCHA_B),
      omitido("2030-02-12", "20:00", CANCHA_A),
    ];
    const copia = [...entrada];

    const ordenados = ordenarOmitidos(entrada);

    expect(ordenados).toEqual([
      omitido("2030-02-12", "20:00", CANCHA_A),
      omitido("2030-02-12", "20:00", CANCHA_B),
      omitido("2030-02-12", "21:00", CANCHA_A),
      omitido("2030-02-19", "20:00", CANCHA_A),
    ]);
    expect(entrada).toEqual(copia);
  });
});

describe("tope de turnos por pedido", () => {
  // Cancha con turnos de 60 de 08:00 a 22:00 todos los días de la semana.
  const horarioTodosLosDias = (cierres: Record<number, string> = {}): FilasDeHorario =>
    [0, 1, 2, 3, 4, 5, 6].map((dia) => fila(dia, "08:00", cierres[dia] ?? "22:00"));
  const cuatroTurnos = ["18:00", "19:00", "20:00", "21:00"].map((horaInicio) => ({
    idCancha: CANCHA_A,
    horaInicio,
  }));
  const fechasDiarias = (cantidad: number): string[] =>
    fechasDelPedido("2030-02-12", { tipo: "DIARIA", cantidad });

  it("el tope es de 200 turnos reales", () => {
    expect(TOPE_TURNOS_POR_PEDIDO).toBe(200);
  });

  it("50 días con 4 turnos dan 200 candidatos (válido) y 51 días dan 204 (supera el tope)", () => {
    const horarios = horariosDe([CANCHA_A, horarioTodosLosDias()]);

    const enElTope = expandirPedido(fechasDiarias(50), cuatroTurnos, horarios);
    const sobreElTope = expandirPedido(fechasDiarias(51), cuatroTurnos, horarios);

    expect(enElTope.candidatos).toHaveLength(200);
    expect(enElTope.candidatos.length > TOPE_TURNOS_POR_PEDIDO).toBe(false);
    expect(sobreElTope.candidatos).toHaveLength(204);
    expect(sobreElTope.candidatos.length > TOPE_TURNOS_POR_PEDIDO).toBe(true);
  });

  it("los turnos inexistentes no cuentan para el tope", () => {
    // 52 días desde el martes 2030-02-12: 208 combinaciones. De viernes a lunes (28 días) la cancha cierra
    // a las 21:00 y el turno de 21:00 no existe; los otros 24 días lo tienen.
    const cierresTempranos = { 5: "21:00", 6: "21:00", 0: "21:00", 1: "21:00" };
    const horarios = horariosDe([CANCHA_A, horarioTodosLosDias(cierresTempranos)]);

    const { candidatos, inexistentes } = expandirPedido(fechasDiarias(52), cuatroTurnos, horarios);

    expect(candidatos).toHaveLength(180);
    expect(inexistentes).toHaveLength(28);
    expect(inexistentes.every((turno) => turno.horaInicio === "21:00")).toBe(true);
    expect(candidatos.length > TOPE_TURNOS_POR_PEDIDO).toBe(false);
    expect(candidatos.length + inexistentes.length).toBe(208);
  });
});
