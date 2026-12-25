export type IdSeccion = "negocio" | "cobro" | "mercadopago" | "tema" | "empleados";

export interface Seccion {
  id: IdSeccion;
  rotulo: string;
  descripcion: string;
}

/** Secciones de "Configuración" en el orden en que se muestran (ADM-066). */
export const SECCIONES: readonly Seccion[] = [
  {
    id: "negocio",
    rotulo: "Datos del negocio",
    descripcion: "El nombre y la dirección pública del negocio.",
  },
  {
    id: "cobro",
    rotulo: "Política de cobro",
    descripcion: "La forma de cobro de las reservas y el porcentaje de seña.",
  },
  {
    id: "mercadopago",
    rotulo: "Mercado Pago",
    descripcion: "La cuenta que recibe los pagos en línea del negocio.",
  },
  {
    id: "tema",
    rotulo: "Tema",
    descripcion: "Los colores de todas las pantallas del negocio.",
  },
  {
    id: "empleados",
    rotulo: "Empleados",
    descripcion: "Las cuentas que usan el panel además del Súper admin.",
  },
];
