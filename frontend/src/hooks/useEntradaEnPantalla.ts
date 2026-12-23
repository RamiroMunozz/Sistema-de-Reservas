import { useCallback, useState, type RefCallback } from "react";

/** "espera": fuera de pantalla todavía; "animando": entrando; "final": sin animación. */
export type FaseDeEntrada = "espera" | "animando" | "final";

/** Falso con movimiento reducido o sin observador: se muestra directamente el estado final. */
export const puedeAnimar = (): boolean =>
  typeof IntersectionObserver !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: no-preference)").matches;

/**
 * Anima al montarse, cuando el elemento entra en pantalla (ADM-065): volver a montar es volver a
 * animar. Sin `activo`, sin observador o con movimiento reducido, la fase es "final" desde el inicio.
 */
export const useEntradaEnPantalla = <T extends Element>(
  activo = true,
): readonly [RefCallback<T>, FaseDeEntrada] => {
  const [fase, setFase] = useState<FaseDeEntrada>(() =>
    activo && puedeAnimar() ? "espera" : "final",
  );
  // Referencia de función: corre cuando el elemento aparece, aunque el componente ya esté montado.
  const referencia = useCallback(
    (elemento: T | null) => {
      if (!elemento || !activo || !puedeAnimar()) return undefined;
      const observador = new IntersectionObserver(
        (entradas) => {
          if (!entradas.some((entrada) => entrada.isIntersecting)) return;
          observador.disconnect();
          // Al terminar se quitan las clases: los datos que lleguen después se muestran directamente.
          elemento.addEventListener("animationend", () => setFase("final"), {
            once: true,
          });
          setFase(puedeAnimar() ? "animando" : "final");
        },
        { threshold: 0.2 },
      );
      observador.observe(elemento);
      return () => observador.disconnect();
    },
    [activo],
  );
  return [referencia, fase];
};

const CLASES_DE_ENTRADA = {
  aparecer: "entrada-aparecer",
  vertical: "entrada-vertical",
  horizontal: "entrada-horizontal",
} as const;

/** Clases de `index.css` para la fase; en espera, la animación queda pausada en su primer cuadro. */
export const clasesDeEntrada = (
  fase: FaseDeEntrada,
  tipo: keyof typeof CLASES_DE_ENTRADA,
): string => {
  if (fase === "final") return "";
  const clases = CLASES_DE_ENTRADA[tipo];
  return fase === "espera" ? `${clases} entrada-en-espera` : clases;
};
