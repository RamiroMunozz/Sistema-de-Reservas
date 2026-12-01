import { estadoHttpDeMercadoPago } from "../../core/integraciones/mercadoPago.js";

/**
 * Describe un error para el registro con solo su nombre y su estado HTTP: nunca su mensaje, que
 * podría traer el `code`, tokens o el cuerpo de una respuesta de OAuth (NEG-014).
 */
export const describirError = (error: unknown): string => {
  const nombre = error instanceof Error ? error.name : typeof error;
  const estado = estadoHttpDeMercadoPago(error);

  return estado === undefined ? nombre : `${nombre} (${estado})`;
};
