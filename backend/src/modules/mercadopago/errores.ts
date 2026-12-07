import { ServiceUnavailableError } from "../../core/errors/AppError.js";

/** Texto del 503 cuando el negocio no tiene una conexión vigente de Mercado Pago (PAG-007). */
export const MENSAJE_NEGOCIO_SIN_CONEXION =
  "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.";

/** Texto del 403 cuando un negocio inactivo intenta conectar Mercado Pago (NEG-017, D3). */
export const MENSAJE_NEGOCIO_INACTIVO =
  "El negocio está inactivo: no se puede conectar Mercado Pago.";

/**
 * El `state` del callback ya no existe al guardar: lo borró una desconexión o el tope de `state`
 * por negocio, o lo consumió otro callback (NEG-015, NEG-017, NEG-019). No es un `AppError`: el
 * callback siempre redirige.
 */
export class StateNoDisponibleError extends Error {
  constructor() {
    super("El state de la autorización ya no está disponible.");
    this.name = "StateNoDisponibleError";
  }
}

/**
 * El negocio no tiene una conexión vigente: sin fila, desconectada, revocada, o con el token
 * por renovar y el negocio inactivo. Se distingue del 503 de la plataforma sin configurar.
 */
export class SinConexionMercadoPagoError extends ServiceUnavailableError {
  constructor() {
    super(MENSAJE_NEGOCIO_SIN_CONEXION);
  }
}
