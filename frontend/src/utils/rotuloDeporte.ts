import { normalizarDeporte } from "./deporte";

/** Rótulo de un deporte: normalizado y con mayúscula inicial. Acepta también los valores anteriores. */
export const rotuloDeporte = (deporte: string): string => {
  const normalizado = normalizarDeporte(deporte);
  return normalizado.charAt(0).toUpperCase() + normalizado.slice(1);
};

/** Deportes distintos de las canchas, normalizados y en orden natural del español (CAN-013). */
export const deportesDeCanchas = (canchas: ReadonlyArray<{ sport: string }>): string[] =>
  [...new Set(canchas.map((cancha) => normalizarDeporte(cancha.sport)))].sort((a, b) =>
    a.localeCompare(b, "es", { numeric: true }),
  );

/** Sugerencias del campo de deporte, en este orden (CAN-014). El texto libre también es válido. */
export const SUGERENCIAS_DEPORTE: readonly string[] = [
  "Fútbol 5",
  "Fútbol 7",
  "Fútbol 8",
  "Fútbol 9",
  "Fútbol 11",
  "Pádel",
  "Tenis",
];

/** Forma de búsqueda: normalizada y sin tildes. */
const paraBuscar = (texto: string): string =>
  normalizarDeporte(texto).normalize("NFD").replace(/\p{M}/gu, "");

/** Sugerencias que contienen el texto, sin distinguir mayúsculas ni tildes (CAN-014). */
export const filtrarSugerencias = (texto: string): readonly string[] => {
  const buscado = paraBuscar(texto);
  return SUGERENCIAS_DEPORTE.filter((sugerencia) => paraBuscar(sugerencia).includes(buscado));
};
