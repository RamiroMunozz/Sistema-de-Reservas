import React, { useEffect, useRef, useState } from "react";
import { puedeAnimar, useEntradaEnPantalla } from "../hooks/useEntradaEnPantalla";

interface ContadorProps {
  valor: number;
  formatear: (valor: number) => string;
}

const DURACION_DE_ENTRADA_MS = 700;
const DURACION_DE_CAMBIO_MS = 400;

/**
 * Cuenta desde 0 al entrar en pantalla y, cuando el valor cambia, desde el número visible hasta el
 * nuevo (ADM-065). Los lectores de pantalla reciben solo el valor final, sin región viva.
 */
export const Contador: React.FC<ContadorProps> = ({ valor, formatear }) => {
  const [referencia, fase] = useEntradaEnPantalla<HTMLSpanElement>();
  const anima = puedeAnimar();
  const [mostrado, setMostrado] = useState(() => (puedeAnimar() ? 0 : valor));
  // El mismo número, para leerlo en el efecto sin reiniciarlo en cada cuadro.
  const visibleRef = useRef(mostrado);
  const yaEntroRef = useRef(false);

  useEffect(() => {
    if (fase === "espera" || !puedeAnimar()) return undefined;
    const desde = visibleRef.current;
    if (desde === valor) {
      yaEntroRef.current = true;
      return undefined;
    }
    const duracion = yaEntroRef.current ? DURACION_DE_CAMBIO_MS : DURACION_DE_ENTRADA_MS;
    let cuadro = 0;
    let inicio: number | null = null;
    const avanzar = (instante: number) => {
      inicio ??= instante;
      const lineal = Math.min((instante - inicio) / duracion, 1);
      // Con desaceleración: rápido al principio y suave al llegar.
      const avance = 1 - (1 - lineal) ** 3;
      // Cuenta la parte entera y conserva los decimales del valor final, para que no salten.
      const parcial =
        lineal < 1
          ? Math.trunc(desde + (valor - desde) * avance) + (valor - Math.trunc(valor))
          : valor;
      visibleRef.current = parcial;
      setMostrado(parcial);
      if (lineal < 1) cuadro = requestAnimationFrame(avanzar);
      else yaEntroRef.current = true;
    };
    cuadro = requestAnimationFrame(avanzar);
    return () => cancelAnimationFrame(cuadro);
  }, [valor, fase]);

  if (!anima || mostrado === valor) {
    return <span ref={referencia}>{formatear(valor)}</span>;
  }

  return (
    <span ref={referencia}>
      <span className="sr-only">{formatear(valor)}</span>
      {/* En espera ocupa su lugar sin mostrar un "0" que parezca un dato real. */}
      <span
        aria-hidden="true"
        className={fase === "espera" ? "motion-safe:opacity-0" : "tabular-nums"}
      >
        {formatear(fase === "espera" ? valor : mostrado)}
      </span>
    </span>
  );
};
