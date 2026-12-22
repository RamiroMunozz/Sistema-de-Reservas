/**
 * Lista blanca del tema del negocio (NEG-034). Copias que deben coincidir: frontend/src/utils/tema.ts,
 * el script de frontend/index.html y el CHECK de la migración `*_tema_negocio`.
 */
export const TEMAS_NEGOCIO = ["oscuro", "claro", "lino", "bosque-suave", "cacao"] as const;

export type TemaNegocio = (typeof TEMAS_NEGOCIO)[number];

export const TEMA_POR_DEFECTO: TemaNegocio = "oscuro";

export const esTemaNegocio = (valor: unknown): valor is TemaNegocio =>
  TEMAS_NEGOCIO.some((tema) => tema === valor);

/** El CHECK garantiza la lista; si igual llegara otro valor, se informa el respaldo (sin `as`). */
export const temaDeLaBase = (valor: string): TemaNegocio =>
  esTemaNegocio(valor) ? valor : TEMA_POR_DEFECTO;
