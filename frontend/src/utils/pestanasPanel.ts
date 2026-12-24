export type IdPestana = "estadisticas" | "grid" | "courts" | "bookings" | "configuracion";

export interface Pestana {
  id: IdPestana;
  rotulo: string;
}

/** Pestañas del panel en el orden en que se muestran (ADM-010, ADM-067). */
export const PESTANAS: readonly Pestana[] = [
  { id: "estadisticas", rotulo: "Estadísticas" },
  { id: "grid", rotulo: "Grilla del Día" },
  { id: "courts", rotulo: "Canchas" },
  { id: "bookings", rotulo: "Todas las Reservas" },
  { id: "configuracion", rotulo: "Configuración" },
];

/** Al volver de Mercado Pago (`?mercadopago=conectado|error`) abre "Configuración" (ADM-022). */
export const pestanaInicial = (search: string): IdPestana => {
  const resultado = new URLSearchParams(search).get("mercadopago");
  return resultado === "conectado" || resultado === "error" ? "configuracion" : "grid";
};
