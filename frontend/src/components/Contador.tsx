import React, { useEffect, useState } from "react";
import { useEntradaEnPantalla } from "../hooks/useEntradaEnPantalla";

interface ContadorProps {
  /** Identifica el conteo para hacerlo una sola vez por carga de página. */
  clave: string;
  valor: number;
  formatear: (valor: number) => string;
}

const DURACION_MS = 700;

/**
 * Cuenta desde 0 hasta `valor` al entrar en pantalla (ADM-065). Los lectores de pantalla reciben
 * solo el valor final, sin región viva.
 */
export const Contador: React.FC<ContadorProps> = ({ clave, valor, formatear }) => {
  const [referencia, fase] = useEntradaEnPantalla<HTMLSpanElement>(clave);
  const [avance, setAvance] = useState(0);

  useEffect(() => {
    if (fase !== "animando") return undefined;
    let cuadro = 0;
    let inicio: number | null = null;
    const avanzar = (instante: number) => {
      inicio ??= instante;
      const lineal = Math.min((instante - inicio) / DURACION_MS, 1);
      // Con desaceleración: rápido al principio y suave al llegar.
      setAvance(1 - (1 - lineal) ** 3);
      if (lineal < 1) cuadro = requestAnimationFrame(avanzar);
    };
    cuadro = requestAnimationFrame(avanzar);
    return () => cancelAnimationFrame(cuadro);
  }, [fase]);

  // Un 0 se muestra directamente.
  if (fase === "final" || avance === 1 || valor === 0) {
    return <span ref={referencia}>{formatear(valor)}</span>;
  }

  // Cuenta la parte entera y conserva los decimales del valor final, para que no salten.
  const parcial = Math.trunc(valor * avance) + (valor - Math.trunc(valor));

  return (
    <span ref={referencia}>
      <span className="sr-only">{formatear(valor)}</span>
      {/* En espera ocupa su lugar sin mostrar un "0" que parezca un dato real. */}
      <span
        aria-hidden="true"
        className={fase === "espera" ? "motion-safe:opacity-0" : "tabular-nums"}
      >
        {formatear(fase === "espera" ? valor : parcial)}
      </span>
    </span>
  );
};
