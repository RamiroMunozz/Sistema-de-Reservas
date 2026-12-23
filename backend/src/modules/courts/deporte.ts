// Deporte de una cancha (CAN-023): forma única con la que se guarda, se compara y se muestra. Módulo puro.
// Copia idéntica en dos lugares: backend/src/modules/courts/deporte.ts y frontend/src/utils/deporte.ts.
// Todo cambio va en los dos archivos; lo exige backend/tests/deporteCopiaFrontend.test.ts.

export const LARGO_MINIMO_DEPORTE = 2;
export const LARGO_MAXIMO_DEPORTE = 40;

// Lista cerrada (CAN-023). Un Map y no un objeto: "constructor" no debe encontrar nada.
const TILDES: ReadonlyMap<string, string> = new Map([
  ["futbol", "fútbol"],
  ["padel", "pádel"],
  ["basquet", "básquet"],
  ["basquetbol", "básquetbol"],
  ["voley", "vóley"],
]);

// Una palabra está delimitada por el inicio o el fin del texto, un espacio o un guion.
const PALABRA = /[^ -]+/g;
const LETRAS_Y_NUMERO = /^(\p{L}{2,})(\d+)$/u;

export const normalizarDeporte = (texto: string): string =>
  texto
    .normalize("NFC")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    // El número se separa antes de las tildes: "futbol8" recién entonces contiene la palabra "futbol".
    .replace(PALABRA, (palabra) => palabra.replace(LETRAS_Y_NUMERO, "$1 $2"))
    .replace(PALABRA, (palabra) => TILDES.get(palabra) ?? palabra);

/** Mensaje de error de un deporte ya normalizado, o `null` si es válido. */
export const errorDeDeporte = (deporte: string): string | null => {
  // En caracteres, como char_length de PostgreSQL, y no en unidades UTF-16.
  const largo = [...deporte].length;
  if (largo < LARGO_MINIMO_DEPORTE || largo > LARGO_MAXIMO_DEPORTE) {
    return `El deporte debe tener entre ${LARGO_MINIMO_DEPORTE} y ${LARGO_MAXIMO_DEPORTE} caracteres.`;
  }
  if (!/^[\p{L}\d -]+$/u.test(deporte)) {
    return "El deporte solo admite letras, números, espacios y guiones.";
  }
  if (!/\p{L}/u.test(deporte)) return "El deporte debe tener al menos una letra.";
  return null;
};
