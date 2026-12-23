import { etiquetaDelDia } from "./meses";

/** Colores fijos de los gráficos, con contraste de 3:1 o más sobre `superficie` (ADM-042); cada serie toma el color de estado de su nombre. Clases completas para que Tailwind las detecte. */
export type ColorDeGrafico = "exito" | "info" | "devuelto" | "aviso" | "error";

export const COLORES_DE_GRAFICO: Record<
  ColorDeGrafico,
  { relleno: string; fondo: string; borde: string }
> = {
  exito: { relleno: "fill-exito", fondo: "bg-exito", borde: "border-exito" },
  info: { relleno: "fill-info", fondo: "bg-info", borde: "border-info" },
  devuelto: { relleno: "fill-devuelto", fondo: "bg-devuelto", borde: "border-devuelto" },
  aviso: { relleno: "fill-aviso", fondo: "bg-aviso", borde: "border-aviso" },
  error: { relleno: "fill-error", fondo: "bg-error", borde: "border-error" },
};

/** Interpolación lineal de `valor` del dominio al rango (por ejemplo, de un monto a una coordenada Y). */
export const escalaLineal = (
  valor: number,
  dominioDesde: number,
  dominioHasta: number,
  rangoDesde: number,
  rangoHasta: number,
): number =>
  dominioHasta === dominioDesde
    ? rangoDesde
    : rangoDesde +
      ((valor - dominioDesde) / (dominioHasta - dominioDesde)) *
        (rangoHasta - rangoDesde);

export interface EjeVertical {
  minimo: number;
  maximo: number;
  marcas: number[];
}

/** Paso "redondo" (1, 2, 5 por una potencia de 10) lo bastante grande para cubrir `valor`. */
const pasoRedondo = (valor: number): number => {
  const potencia = 10 ** Math.floor(Math.log10(valor));
  const fraccion = valor / potencia;
  const multiplo = fraccion <= 1 ? 1 : fraccion <= 2 ? 2 : fraccion <= 5 ? 5 : 10;
  return multiplo * potencia;
};

/**
 * Eje con máximo y mínimo redondos y marcas equiespaciadas. El cero siempre queda dentro
 * (las devoluciones van bajo el eje). Con `enteros`, el paso nunca baja de 1 (conteos).
 */
export const calcularEje = (
  maximoDeLosDatos: number,
  minimoDeLosDatos = 0,
  enteros = false,
  marcasDeseadas = 4,
): EjeVertical => {
  const techo = Math.max(maximoDeLosDatos, 0);
  const piso = Math.min(minimoDeLosDatos, 0);
  const rango = techo - piso || 1;
  const paso = Math.max(pasoRedondo(rango / marcasDeseadas), enteros ? 1 : 0);
  const minimo = piso === 0 ? 0 : Math.floor(piso / paso) * paso;
  const maximo = Math.max(Math.ceil(techo / paso) * paso, minimo + paso);
  const cantidad = Math.round((maximo - minimo) / paso);
  const marcas = Array.from(
    { length: cantidad + 1 },
    (_, i) => Math.round((minimo + i * paso) * 1e6) / 1e6,
  );
  return { minimo, maximo, marcas };
};

export interface GeometriaDelGrafico {
  ancho: number;
  alto: number;
  margenIzquierdo: number;
  margenSuperior: number;
  margenInferior: number;
}

/** Coordenada Y de un valor dentro del eje. */
export const posicionY = (
  valor: number,
  eje: EjeVertical,
  geometria: GeometriaDelGrafico,
): number =>
  escalaLineal(
    valor,
    eje.minimo,
    eje.maximo,
    geometria.alto - geometria.margenInferior,
    geometria.margenSuperior,
  );

export interface DatosDeColumna {
  /** Texto completo, para el valor emergente, la tabla y el resumen. */
  rotulo: string;
  /** Texto breve bajo la columna (día del mes, hora, día de la semana). */
  rotuloCorto: string;
  /** Partes apiladas de abajo hacia arriba, en el orden fijo de las series. */
  partes: number[];
  /** Magnitud (positiva) de la columna bajo el eje; 0 si no hay. */
  negativo: number;
}

/** Con alguna parte o el negativo distintos de 0, aunque el neto sea 0 (ADM-042). */
export const tieneMovimientos = (columna: DatosDeColumna): boolean =>
  columna.partes.some((parte) => parte !== 0) || columna.negativo !== 0;

/** Tramo rectangular de una columna; `indiceDeParte` -1 es el tramo negativo. */
export interface TramoDeColumna {
  indiceDeParte: number;
  y: number;
  alto: number;
}

export interface ColumnaDibujada {
  x: number;
  ancho: number;
  centro: number;
  tramos: TramoDeColumna[];
}

/** Posiciones de columnas simples o apiladas, con la parte negativa bajo el eje. */
export const dibujarColumnas = (
  columnas: DatosDeColumna[],
  eje: EjeVertical,
  geometria: GeometriaDelGrafico,
): ColumnaDibujada[] => {
  const banda =
    (geometria.ancho - geometria.margenIzquierdo) / Math.max(columnas.length, 1);
  const ancho = banda * 0.72;
  return columnas.map((columna, indice) => {
    const centro = geometria.margenIzquierdo + banda * (indice + 0.5);
    const tramos: TramoDeColumna[] = [];
    let acumulado = 0;
    columna.partes.forEach((parte, indiceDeParte) => {
      if (parte <= 0) return;
      const arriba = posicionY(acumulado + parte, eje, geometria);
      const abajo = posicionY(acumulado, eje, geometria);
      tramos.push({ indiceDeParte, y: arriba, alto: abajo - arriba });
      acumulado += parte;
    });
    if (columna.negativo > 0) {
      const cero = posicionY(0, eje, geometria);
      tramos.push({
        indiceDeParte: -1,
        y: cero,
        alto: posicionY(-columna.negativo, eje, geometria) - cero,
      });
    }
    return { x: centro - ancho / 2, ancho, centro, tramos };
  });
};

/** Rótulos del eje que siempre se ven: el primero y uno de cada cinco; el resto solo en pantallas anchas. */
export const esRotuloPrincipal = (indice: number, cada = 5): boolean =>
  indice === 0 || (indice + 1) % cada === 0;

/** Porcentajes enteros que suman 100 (método del mayor resto); todos 0 si el total es 0. */
export const porcentajesQueSuman100 = (valores: number[]): number[] => {
  const total = valores.reduce((suma, valor) => suma + valor, 0);
  if (total <= 0) return valores.map(() => 0);
  const exactos = valores.map((valor) => (valor / total) * 100);
  const porcentajes = exactos.map(Math.floor);
  let faltan = 100 - porcentajes.reduce((suma, valor) => suma + valor, 0);
  exactos
    .map((exacto, indice) => ({ indice, resto: exacto - Math.floor(exacto) }))
    .sort((a, b) => b.resto - a.resto || a.indice - b.indice)
    .forEach(({ indice }) => {
      if (faltan > 0) {
        porcentajes[indice] += 1;
        faltan -= 1;
      }
    });
  return porcentajes;
};

/** Porcentaje entero de `parte` sobre `total`; `null` si no hay base (capacidad 0). */
export const porcentajeDe = (parte: number, total: number): number | null =>
  total > 0 ? Math.round((parte / total) * 100) : null;

export const formatearPorcentaje = (porcentaje: number): string =>
  `${porcentaje} %`;

/** Horas con una decimal como máximo: 750 minutos son "12,5 h". */
export const formatearHoras = (minutos: number): string =>
  `${(minutos / 60).toLocaleString("es-AR", { maximumFractionDigits: 1 })} h`;

/** Rango de horas del gráfico: de la menor entre las 08 y la primera con turnos a la mayor entre las 22 y la última. */
export const rangoDeHoras = (
  porHora: { hora: number; turnos: number }[],
): { desde: number; hasta: number } => {
  const conTurnos = porHora.filter((elemento) => elemento.turnos > 0);
  const horas = conTurnos.map((elemento) => elemento.hora);
  return {
    desde: Math.min(8, ...horas),
    hasta: Math.max(22, ...horas),
  };
};

export const etiquetaDeHora = (hora: number): string =>
  `${String(hora).padStart(2, "0")}:00`;

/** Nombres según `getUTCDay()`: 0 es domingo. */
export const NOMBRES_DE_LA_SEMANA: string[] = [
  "domingo",
  "lunes",
  "martes",
  "miércoles",
  "jueves",
  "viernes",
  "sábado",
];

/** Reordena de lunes a domingo los elementos con `dia` de 0 (domingo) a 6 (sábado). */
export const ordenarSemana = <T extends { dia: number }>(elementos: T[]): T[] =>
  [1, 2, 3, 4, 5, 6, 0].flatMap((dia) =>
    elementos.filter((elemento) => elemento.dia === dia),
  );

/**
 * Filas de "Ocupación por cancha": de mayor a menor porcentaje, empates por nombre;
 * las que no tienen porcentaje (inactivas o sin capacidad) van al final, también por nombre.
 */
export const ordenarPorOcupacion = <
  T extends { etiqueta: string; porcentaje: number | null },
>(
  filas: T[],
): T[] =>
  [...filas].sort((a, b) => {
    if ((a.porcentaje === null) !== (b.porcentaje === null)) {
      return a.porcentaje === null ? 1 : -1;
    }
    return (
      (b.porcentaje ?? 0) - (a.porcentaje ?? 0) ||
      a.etiqueta.localeCompare(b.etiqueta, "es")
    );
  });

export interface ElementoDeResumen {
  /** Frase que sigue al valor: "el sábado, 12 de diciembre de 2026" o "a las 19:00". */
  rotulo: string;
  valor: number;
}

/** "el " más la etiqueta legible del día `YYYY-MM-DD`. */
export const rotuloDelDia = (fecha: string): string =>
  `el ${etiquetaDelDia(fecha)}`;

/**
 * Resumen textual del gráfico (nombre accesible del dibujo), por ejemplo:
 * "Ingreso neto máximo: $25.000 el lunes, 7 de diciembre de 2026. Total del mes: $120.000."
 */
export const resumenDeSerie = (parametros: {
  nombreDelMaximo: string;
  nombreDelTotal: string;
  elementos: ElementoDeResumen[];
  formatear: (valor: number) => string;
}): string => {
  const { nombreDelMaximo, nombreDelTotal, elementos, formatear } = parametros;
  if (elementos.length === 0) return `${nombreDelMaximo}: sin datos.`;
  const maximo = elementos.reduce((mayor, actual) =>
    actual.valor > mayor.valor ? actual : mayor,
  );
  const total = elementos.reduce((suma, actual) => suma + actual.valor, 0);
  return `${nombreDelMaximo}: ${formatear(maximo.valor)} ${maximo.rotulo}. ${nombreDelTotal}: ${formatear(total)}.`;
};

/** Resumen de una composición: "Composición: En línea 75 % (30.000), En el lugar 25 % (10.000)." */
export const resumenDeComposicion = (
  partes: { nombre: string; valor: number }[],
  porcentajes: number[],
  formatear: (valor: number) => string,
): string =>
  `Composición: ${partes
    .map(
      (parte, i) =>
        `${parte.nombre} ${formatearPorcentaje(porcentajes[i])} (${formatear(parte.valor)})`,
    )
    .join(", ")}.`;
