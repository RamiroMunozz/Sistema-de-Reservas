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

// Solo minúsculas y guion bajo: un token o un texto libre nunca tienen esta forma.
const CODIGO_SIMPLE = /^[a-z_]{1,40}$/;

/** Código numérico de una causa, o `undefined` si la causa no lo trae. */
const codigoDeCausa = (causa: unknown): number | undefined =>
  typeof causa === "object" &&
  causa !== null &&
  "code" in causa &&
  typeof causa.code === "number" &&
  Number.isSafeInteger(causa.code)
    ? causa.code
    : undefined;

/**
 * Igual que `describirError`, más los códigos con que Mercado Pago explica un rechazo. Nunca incluye
 * mensajes ni descripciones (NEG-014).
 */
export const describirRechazo = (error: unknown): string => {
  const partes = [describirError(error)];

  if (typeof error !== "object" || error === null) {
    return partes[0];
  }

  if ("error" in error && typeof error.error === "string" && CODIGO_SIMPLE.test(error.error)) {
    partes.push(`error: ${error.error}`);
  }

  if ("causes" in error && Array.isArray(error.causes)) {
    const codigos = error.causes.map(codigoDeCausa).filter((codigo) => codigo !== undefined);

    if (codigos.length > 0) {
      partes.push(`causas: ${codigos.join(" ")}`);
    }
  }

  return partes.join(", ");
};
