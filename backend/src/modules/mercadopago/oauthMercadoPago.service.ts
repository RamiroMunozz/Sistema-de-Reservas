import { prisma } from "../../core/config/prisma.js";
import { AppError, ForbiddenError } from "../../core/errors/AppError.js";
import {
  armarUrlAutorizacion,
  canjearCodigo,
  verificarAplicacionConfigurada,
} from "../../core/integraciones/mercadoPago.js";
import type { TokensMercadoPago } from "../../core/integraciones/mercadoPago.js";
import { generarToken, hashearToken, TOKEN_VALIDO } from "../public/tokenAcceso.js";
import { ConexionMercadoPagoService } from "./conexionMercadoPago.service.js";
import { describirError } from "./descripcionDeError.js";
import { MENSAJE_NEGOCIO_INACTIVO } from "./errores.js";
import type { ConsultaCallback } from "./mercadoPago.dto.js";

export type ResultadoCallback = "conectado" | "error";

const VIGENCIA_DEL_STATE_MS = 10 * 60 * 1000;

const MENSAJE_STATE_INVALIDO =
  "La autorización de Mercado Pago no es válida o ya venció. Vuelve a iniciar la conexión.";

/**
 * Flujo OAuth del dueño (NEG-015 a NEG-017). El `state` es de un solo uso: se guarda solo su hash
 * SHA-256 con el negocio y un vencimiento, y se consume con un borrado condicional. El negocio de la
 * conexión sale siempre de la fila del `state`, nunca de un dato del callback.
 */
export class OAuthMercadoPagoService {
  constructor(private readonly conexion = new ConexionMercadoPagoService()) {}

  /**
   * Genera el `state` y la URL de autorización. Se permite también con la conexión CONECTADA
   * (reconexión, D11): no consulta la conexión. Un negocio inactivo se rechaza antes de tocar los `state`.
   */
  async iniciarConexion(idNegocio: string): Promise<{ urlAutorizacion: string }> {
    const negocio = await prisma.negocio.findUnique({
      where: { id: idNegocio },
      select: { activo: true },
    });

    if (!negocio?.activo) {
      throw new ForbiddenError(MENSAJE_NEGOCIO_INACTIVO);
    }

    verificarAplicacionConfigurada();

    const ahora = new Date();
    const state = generarToken();
    // Se arma antes de guardar: si falla (BACKEND_URL ausente) no queda un state sin usar.
    const urlAutorizacion = armarUrlAutorizacion(state);

    await prisma.estadoOAuthMercadoPago.deleteMany({ where: { venceEn: { lt: ahora } } });
    await prisma.estadoOAuthMercadoPago.create({
      data: {
        hashEstado: hashearToken(state),
        negocioId: idNegocio,
        venceEn: new Date(ahora.getTime() + VIGENCIA_DEL_STATE_MS),
      },
    });

    return { urlAutorizacion };
  }

  /**
   * Lanza AppError 400 si el `state` no es válido (formato, inexistente, vencido o ya usado), sin
   * llamar a Mercado Pago. Con un `state` válido siempre lo consume y devuelve el resultado para
   * redirigir al panel: nunca expone detalle interno ni registra el `code` ni tokens.
   */
  async procesarCallback(consulta: ConsultaCallback): Promise<ResultadoCallback> {
    if (!TOKEN_VALIDO.test(consulta.state)) {
      throw new AppError(MENSAJE_STATE_INVALIDO, 400);
    }

    const idNegocio = await this.consumirState(consulta.state);

    if (consulta.error !== undefined || !consulta.code) {
      console.warn(
        `[MERCADOPAGO] La autorización del negocio ${idNegocio} no se completó: Mercado Pago no devolvió un código.`,
      );
      return "error";
    }

    const negocio = await prisma.negocio.findUnique({
      where: { id: idNegocio },
      select: { activo: true },
    });

    if (!negocio?.activo) {
      console.warn(
        `[MERCADOPAGO] El negocio ${idNegocio} está inactivo: no se guarda la conexión.`,
      );
      return "error";
    }

    let tokens: TokensMercadoPago;

    try {
      tokens = await canjearCodigo(consulta.code);
    } catch (error) {
      console.error(
        `[MERCADOPAGO] No se pudo canjear el código del negocio ${idNegocio}: ${describirError(error)}.`,
      );
      return "error";
    }

    try {
      await this.conexion.guardarConexion(idNegocio, tokens, new Date());
    } catch (error) {
      console.error(
        `[MERCADOPAGO] No se pudo guardar la conexión del negocio ${idNegocio}: ${describirError(error)}.`,
      );
      return "error";
    }

    return "conectado";
  }

  /** Devuelve el negocio del `state` y lo consume: solo un pedido simultáneo obtiene `count === 1`. */
  private async consumirState(state: string): Promise<string> {
    const fila = await prisma.estadoOAuthMercadoPago.findUnique({
      where: { hashEstado: hashearToken(state) },
      select: { id: true, negocioId: true, venceEn: true },
    });

    if (!fila) {
      throw new AppError(MENSAJE_STATE_INVALIDO, 400);
    }

    const ahora = new Date();
    const consumido = await prisma.estadoOAuthMercadoPago.deleteMany({
      where: { id: fila.id, venceEn: { gt: ahora } },
    });

    if (consumido.count === 0) {
      // Vencido (se borra igual) o consumido antes por otro pedido simultáneo.
      if (fila.venceEn <= ahora) {
        await prisma.estadoOAuthMercadoPago.deleteMany({ where: { id: fila.id } });
      }

      throw new AppError(MENSAJE_STATE_INVALIDO, 400);
    }

    return fila.negocioId;
  }
}
