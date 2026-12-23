import { describe, expect, it } from "vitest";
import { deporteSchema } from "../src/modules/courts/court.dto.js";
import { errorDeDeporte, normalizarDeporte } from "../src/modules/courts/deporte.js";

// Normalización del deporte de una cancha (CAN-023): módulo puro.

/** Cada caso es [texto recibido, deporte normalizado esperado]. */
type Caso = [string, string];

const VARIANTES: Caso[] = [
  ["Futbol 8", "fútbol 8"],
  ["FÚTBOL  8", "fútbol 8"],
  ["futbol8", "fútbol 8"],
  ["  fútbol 8  ", "fútbol 8"],
  ["FUTBOL_8", "fútbol 8"],
  ["\tfutbol \n 8 ", "fútbol 8"],
];

const VALORES_ANTERIORES: Caso[] = [
  ["FUTBOL_5", "fútbol 5"],
  ["FUTBOL_7", "fútbol 7"],
  ["PADEL", "pádel"],
  ["TENIS", "tenis"],
];

const DICCIONARIO: Caso[] = [
  ["PADEL", "pádel"],
  ["Basquet", "básquet"],
  ["basquetbol", "básquetbol"],
  ["Voley playa", "vóley playa"],
];

const PALABRAS_COMPLETAS: Caso[] = [
  ["futbolito", "futbolito"],
  ["futbol-tenis", "fútbol-tenis"],
  ["Futbol-8", "fútbol-8"],
];

const FUERA_DEL_DICCIONARIO: Caso[] = [
  ["Hockey", "hockey"],
  ["Handbol", "handbol"],
  ["Hándbol", "hándbol"],
  // Nombres de propiedades de un objeto: el diccionario no debe encontrarlos.
  ["constructor", "constructor"],
  ["toString", "tostring"],
];

const SIN_SEPARAR: Caso[] = [
  ["Basquet 3x3", "básquet 3x3"],
  ["f8", "f8"],
  ["futbol5x5", "futbol5x5"],
];

const SINONIMOS: Caso[] = [
  ["f8", "f8"],
  ["fútbol ocho", "fútbol ocho"],
  ["paddle", "paddle"],
];

describe("normalizarDeporte (CAN-023)", () => {
  it.each(VARIANTES)("unifica la variante %j como %j", (texto, esperado) => {
    expect(normalizarDeporte(texto)).toBe(esperado);
  });

  it.each(VALORES_ANTERIORES)("convierte el valor anterior %j en %j", (texto, esperado) => {
    expect(normalizarDeporte(texto)).toBe(esperado);
  });

  it("unifica el acento descompuesto con la forma compuesta", () => {
    const descompuesto = "pa\u0301del";
    expect(descompuesto).not.toBe("p\u00e1del");
    expect(normalizarDeporte(descompuesto)).toBe("p\u00e1del");
  });

  it.each(DICCIONARIO)("restaura la tilde de %j como %j", (texto, esperado) => {
    expect(normalizarDeporte(texto)).toBe(esperado);
  });

  it.each(PALABRAS_COMPLETAS)("corrige solo palabras completas: %j da %j", (texto, esperado) => {
    expect(normalizarDeporte(texto)).toBe(esperado);
  });

  it.each(FUERA_DEL_DICCIONARIO)("no altera la palabra fuera del diccionario %j", (texto, esperado) => {
    expect(normalizarDeporte(texto)).toBe(esperado);
  });

  it.each(SIN_SEPARAR)("separa el número solo de dos o más letras: %j da %j", (texto, esperado) => {
    expect(normalizarDeporte(texto)).toBe(esperado);
  });

  it.each(SINONIMOS)("no unifica sinónimos ni abreviaturas: %j da %j", (texto, esperado) => {
    expect(normalizarDeporte(texto)).toBe(esperado);
  });

  const SALIDAS = [
    ...VARIANTES,
    ...VALORES_ANTERIORES,
    ...DICCIONARIO,
    ...PALABRAS_COMPLETAS,
    ...FUERA_DEL_DICCIONARIO,
    ...SIN_SEPARAR,
    ...SINONIMOS,
  ].map(([, salida]) => salida);

  it.each([...new Set(SALIDAS)])("no cambia un deporte ya normalizado: %j", (salida) => {
    expect(normalizarDeporte(salida)).toBe(salida);
  });
});

const MENSAJE_LARGO = "El deporte debe tener entre 2 y 40 caracteres.";
const MENSAJE_CARACTERES = "El deporte solo admite letras, números, espacios y guiones.";
const MENSAJE_SIN_LETRAS = "El deporte debe tener al menos una letra.";

// Letra fuera del plano básico Unicode: un carácter, pero dos unidades UTF-16.
const LETRA_SUPLEMENTARIA = "\u{20000}";

describe("errorDeDeporte (CAN-023)", () => {
  const error = (texto: string): string | null => errorDeDeporte(normalizarDeporte(texto));

  it.each<[number, string | null]>([
    [1, MENSAJE_LARGO],
    [2, null],
    [40, null],
    [41, MENSAJE_LARGO],
  ])("valida el largo de un deporte de %i caracteres", (largo, esperado) => {
    expect(error("a".repeat(largo))).toBe(esperado);
  });

  it("mide el largo tras normalizar: 45 caracteres que quedan en 40 son válidos", () => {
    const texto = `  ${"a".repeat(20)}    ${"b".repeat(19)}`;
    expect(texto).toHaveLength(45);
    expect(normalizarDeporte(texto)).toHaveLength(40);
    expect(error(texto)).toBeNull();
  });

  it("mide el largo tras normalizar: 40 caracteres que quedan en 41 no son válidos", () => {
    const texto = `${"a".repeat(39)}8`;
    expect(texto).toHaveLength(40);
    expect(normalizarDeporte(texto)).toHaveLength(41);
    expect(error(texto)).toBe(MENSAJE_LARGO);
  });

  it("cuenta caracteres y no unidades UTF-16", () => {
    expect(error(LETRA_SUPLEMENTARIA)).toBe(MENSAJE_LARGO);
    expect(error(LETRA_SUPLEMENTARIA.repeat(40))).toBeNull();
  });

  it.each(["", "   ", "___"])("rechaza el texto vacío %j por el largo", (texto) => {
    expect(error(texto)).toBe(MENSAJE_LARGO);
  });

  it.each(["11", "--", "3 5"])("rechaza %j por no tener letras", (texto) => {
    expect(error(texto)).toBe(MENSAJE_SIN_LETRAS);
  });

  it.each(["fútbol/8", "pádel!", "<tenis>", "golf.", "q\u0301ue"])(
    "rechaza %j por sus caracteres",
    (texto) => {
      expect(error(texto)).toBe(MENSAJE_CARACTERES);
    },
  );

  it.each(["fútbol 8", "vóley playa", "futbol-tenis", "básquet 3x3", "hándbol"])(
    "acepta %j",
    (texto) => {
      expect(error(texto)).toBeNull();
    },
  );
});

const MENSAJE_OBLIGATORIO = "El deporte es obligatorio y debe ser un texto.";

describe("deporteSchema (CAN-003, CAN-009)", () => {
  const mensajes = (valor: unknown): string[] =>
    deporteSchema.safeParse(valor).error?.issues.map((problema) => problema.message) ?? [];

  it.each<[string, string]>([
    ["FUTBOL_5", "fútbol 5"],
    ["  Futbol8 ", "fútbol 8"],
    ["Hockey", "hockey"],
  ])("devuelve normalizado el texto %j", (texto, esperado) => {
    expect(deporteSchema.parse(texto)).toBe(esperado);
  });

  it.each<[string, unknown]>([
    ["ausente", undefined],
    ["nulo", null],
    ["un número", 11],
    ["un arreglo", ["tenis", "pádel"]],
  ])("rechaza un valor %s con un solo error", (_caso, valor) => {
    expect(mensajes(valor)).toEqual([MENSAJE_OBLIGATORIO]);
  });

  it.each<[string, string]>([
    ["", MENSAJE_LARGO],
    ["   ", MENSAJE_LARGO],
    ["!", MENSAJE_LARGO],
    [`${"a".repeat(40)}/`, MENSAJE_LARGO],
    ["11/", MENSAJE_CARACTERES],
    ["fútbol/8", MENSAJE_CARACTERES],
    ["11", MENSAJE_SIN_LETRAS],
  ])("rechaza el texto %j con un solo error", (texto, esperado) => {
    expect(mensajes(texto)).toEqual([esperado]);
  });
});
