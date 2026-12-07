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
import { MENSAJE_NEGOCIO_INACTIVO, StateNoDisponibleError } from "./errores.js";
import type { ConsultaCallback } from "./mercadoPago.dto.js";

export type ResultadoCallback = "conectado" | "error";

const VIGENCIA_DEL_STATE_MS = 10 * 60 * 1000;
const MAXIMO_DE_STATES_POR_NEGOCIO = 5;

const MENSAJE_STATE_INVALIDO =
  "La autorización de Mercado Pago no es válida o ya venció. Vuelve a iniciar la conexión.";

/** Fila de un `state` que existía y estaba vigente al llegar el callback. */
interface StateValidado {
  id: string;
  negocioId: string;
}

/**
 * Flujo OAuth del dueño (NEG-015 a NEG-017). El `state` es de un solo uso: se guarda solo su hash
 * SHA-256 con el negocio y un vencimiento, se valida al llegar el callback y se consume al guardar,
 * bajo el bloqueo del negocio. El negocio de la conexión sale siempre de la fila del `state`, nunca
 * de un dato del callback.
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
    await this.recortarStates(idNegocio);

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

    const state = await this.validarState(consulta.state);
    let resultado: ResultadoCallback = "error";

    try {
      resultado = await this.completarAutorizacion(state, consulta);
    } finally {
      // Un solo uso (NEG-016): toda salida que no conectó descarta el state, también ante una excepción.
      if (resultado === "error") {
        await this.descartarState(state);
      }
    }

    return resultado;
  }

  /**
   * Deja los `state` más nuevos del negocio (NEG-015). Borra solo las filas leídas más allá del tope:
   * el `state` que cree un inicio simultáneo después de esta lectura nunca entra en la lista.
   */
  private async recortarStates(idNegocio: string): Promise<void> {
    const sobrantes = await prisma.estadoOAuthMercadoPago.findMany({
      where: { negocioId: idNegocio },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: MAXIMO_DE_STATES_POR_NEGOCIO,
      select: { id: true },
    });

    if (sobrantes.length > 0) {
      await prisma.estadoOAuthMercadoPago.deleteMany({
        where: { negocioId: idNegocio, id: { in: sobrantes.map(({ id }) => id) } },
      });
    }
  }

  /** Devuelve el `state` vigente sin consumirlo: lo consume el guardado de la conexión (NEG-017). */
  private async validarState(state: string): Promise<StateValidado> {
    const fila = await prisma.estadoOAuthMercadoPago.findUnique({
      where: { hashEstado: hashearToken(state) },
      select: { id: true, negocioId: true, venceEn: true },
    });

    if (!fila) {
      throw new AppError(MENSAJE_STATE_INVALIDO, 400);
    }

    if (fila.venceEn <= new Date()) {
      await prisma.estadoOAuthMercadoPago.deleteMany({
        where: { id: fila.id, negocioId: fila.negocioId },
      });
      throw new AppError(MENSAJE_STATE_INVALIDO, 400);
    }

    return { id: fila.id, negocioId: fila.negocioId };
  }

  private async completarAutorizacion(
    { id: idEstado, negocioId: idNegocio }: StateValidado,
    consulta: ConsultaCallback,
  ): Promise<ResultadoCallback> {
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
      await this.conexion.guardarConexion(idNegocio, tokens, new Date(), idEstado);
    } catch (error) {
      // Resultado esperable de una desconexión o de dos callbacks, no una falla.
      if (error instanceof StateNoDisponibleError) {
        console.warn(
          `[MERCADOPAGO] La autorización del negocio ${idNegocio} no se guardó: el state ya no está disponible (desconexión o uso simultáneo).`,
        );
        return "error";
      }

      console.error(
        `[MERCADOPAGO] No se pudo guardar la conexión del negocio ${idNegocio}: ${describirError(error)}.`,
      );
      return "error";
    }

    return "conectado";
  }

  /** Mejor esfuerzo: no lanza, para no tapar la excepción original del `finally`. */
  private async descartarState({ id, negocioId }: StateValidado): Promise<void> {
    try {
      await prisma.estadoOAuthMercadoPago.deleteMany({ where: { id, negocioId } });
    } catch (error) {
      console.error(
        `[MERCADOPAGO] No se pudo descartar el state del negocio ${negocioId}: ${describirError(error)}.`,
      );
    }
  }
}
