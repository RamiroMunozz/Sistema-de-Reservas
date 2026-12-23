import { useState } from "react";

/**
 * Conserva lo último que se pudo mostrar mientras llega lo nuevo (ADM-043, ADM-012, ADM-035).
 * `actual` es `null` mientras no hay datos propios; sus campos deben ser estables entre renders.
 * Con `descartar` se olvida lo anterior (por ejemplo, tras un error).
 */
export const useConservado = <T extends object>(
  actual: T | null,
  descartar = false,
): T | null => {
  const [previo, setPrevio] = useState<T | null>(null);
  // Se ajusta durante el render, sin efecto: React lo vuelve a ejecutar antes de pintar.
  if (actual !== null) {
    const cambio =
      previo === null ||
      (Object.keys(actual) as (keyof T)[]).some((campo) => actual[campo] !== previo[campo]);
    if (cambio) setPrevio(actual);
    return actual;
  }
  if (descartar && previo !== null) setPrevio(null);
  return descartar ? null : previo;
};

/** Atenuado de lo que todavía es del período anterior: con retraso, para que una respuesta rápida no parpadee. */
export const clasesDeAtenuado = (atenuado: boolean): string =>
  `transition-opacity duration-200 motion-reduce:duration-0 ${atenuado ? "opacity-50 delay-150" : ""}`;
