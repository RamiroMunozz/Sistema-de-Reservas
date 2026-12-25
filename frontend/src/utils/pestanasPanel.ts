import type { Permiso } from "./accesos";

export type IdPestana = "estadisticas" | "grid" | "courts" | "bookings" | "configuracion";

export interface Pestana {
  id: IdPestana;
  rotulo: string;
  /** Acceso que pide al empleado; `"dueno"` es solo del dueño y `null`, de todo el personal. */
  requiere: Permiso | "dueno" | null;
}

/** Pestañas del panel en el orden en que se muestran (ADM-010, ADM-067). */
export const PESTANAS: readonly Pestana[] = [
  { id: "estadisticas", rotulo: "Estadísticas", requiere: "VER_ESTADISTICAS" },
  { id: "grid", rotulo: "Grilla del Día", requiere: null },
  { id: "courts", rotulo: "Canchas", requiere: "ADMINISTRAR_CANCHAS" },
  { id: "bookings", rotulo: "Todas las Reservas", requiere: "VER_RESERVAS" },
  { id: "configuracion", rotulo: "Configuración", requiere: "dueno" },
];

/** El dueño ve todas; el empleado, las de sus accesos (ADM-067). */
export const pestanasDelPanel = (
  esDueno: boolean,
  accesos: readonly Permiso[],
): Pestana[] =>
  PESTANAS.filter(
    ({ requiere }) =>
      esDueno || requiere === null || (requiere !== "dueno" && accesos.includes(requiere)),
  );

/**
 * Al volver de Mercado Pago (`?mercadopago=conectado|error`) el dueño abre "Configuración"
 * (ADM-022); para un empleado el parámetro no tiene efecto.
 */
export const pestanaInicial = (esDueno: boolean, search: string): IdPestana => {
  if (!esDueno) return "grid";
  const resultado = new URLSearchParams(search).get("mercadopago");
  return resultado === "conectado" || resultado === "error" ? "configuracion" : "grid";
};
