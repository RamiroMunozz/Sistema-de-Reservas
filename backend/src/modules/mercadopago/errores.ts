import { ServiceUnavailableError } from "../../core/errors/AppError.js";

/** Texto del 503 cuando el negocio no tiene una conexión vigente de Mercado Pago (PAG-007). */
export const MENSAJE_NEGOCIO_SIN_CONEXION =
  "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.";

/** Texto del 403 cuando un negocio inactivo intenta conectar Mercado Pago (NEG-017, D3). */
export const MENSAJE_NEGOCIO_INACTIVO =
  "El negocio está inactivo: no se puede conectar Mercado Pago.";

/**
 * El negocio no tiene una conexión vigente: sin fila, desconectada, revocada, o con el token
 * por renovar y el negocio inactivo. Se distingue del 503 de la plataforma sin configurar.
 */
export class SinConexionMercadoPagoError extends ServiceUnavailableError {
  constructor() {
    super(MENSAJE_NEGOCIO_SIN_CONEXION);
  }
}
