import { EstadoConexionMercadoPago, Prisma } from "@prisma/client";
import { cifrarToken, descifrarToken } from "../../core/config/cifrado.js";
import { prisma } from "../../core/config/prisma.js";
import { AppError } from "../../core/errors/AppError.js";
import {
  crearCliente,
  estadoHttpDeMercadoPago,
  renovarTokens,
  verificarAplicacionConfigurada,
} from "../../core/integraciones/mercadoPago.js";
import type {
  ClienteMercadoPago,
  TokensMercadoPago,
} from "../../core/integraciones/mercadoPago.js";
import { describirError } from "./descripcionDeError.js";
import { MENSAJE_NEGOCIO_INACTIVO, SinConexionMercadoPagoError } from "./errores.js";

// Único módulo que lee la tabla de conexiones. Ninguna respuesta ni registro lleva tokens.

export interface ClienteDelNegocio {
  cliente: ClienteMercadoPago;
  mpUserId: string;
}

// Solo lo que hace falta para usar la conexión: nunca se devuelve la fila completa.
const SELECCION_PARA_USAR = {
  estado: true,
  mpUserId: true,
  accessTokenCifrado: true,
  refreshTokenCifrado: true,
  venceEn: true,
} as const;

/** Respuesta de la consulta de estado (NEG-018): exactamente estas cuatro claves, nunca un token. */
export interface EstadoConexionRespuesta {
  conectado: boolean;
  estado: EstadoConexionMercadoPago;
  mpUserId: string | null;
  /** ISO UTC. */
  conectadoEn: string | null;
}

interface FilaParaUsar {
  estado: EstadoConexionMercadoPago;
  mpUserId: string;
  accessTokenCifrado: string | null;
  refreshTokenCifrado: string | null;
  venceEn: Date | null;
}

/** Conexión CONECTADA con sus dos tokens cifrados y el vencimiento. */
interface ConexionConTokens {
  mpUserId: string;
  accessTokenCifrado: string;
  refreshTokenCifrado: string;
  venceEn: Date;
}

/**
 * Resultado de renovar dentro del bloqueo. El 503 de una revocación se lanza después del commit
 * para que el cambio a REVOCADA no se revierta con la transacción.
 */
type ResultadoDeRenovacion =
  | { tipo: "vigente"; conexion: ConexionConTokens }
  | { tipo: "sin_conexion" }
  | { tipo: "revocada" }
  | { tipo: "fallida" };

const MS_POR_DIA = 24 * 60 * 60 * 1000;
// Si le quedan menos de 7 días, se renueva antes de usarlo (NEG-021).
const UMBRAL_DE_RENOVACION_MS = 7 * MS_POR_DIA;
// Plazo documentado del access token cuando Mercado Pago no informa `expires_in`.
const VIGENCIA_ASUMIDA_MS = 180 * MS_POR_DIA;
// La llamada a Mercado Pago (8 s) queda por debajo del tiempo de la transacción (15 s).
const OPCIONES_DE_TRANSACCION = { maxWait: 5000, timeout: 15000 };

const MENSAJE_CONEXION_ILEGIBLE = "No se pudo acceder a la conexión con Mercado Pago.";
const MENSAJE_RENOVACION_FALLIDA =
  "No se pudo renovar la conexión con Mercado Pago. Intenta de nuevo.";

// Códigos fijos de `ultimoError`: nunca un mensaje de Mercado Pago.
const ERROR_RENOVACION_RECHAZADA = "renovacion_rechazada";
const ERROR_RENOVACION_FALLIDA = "renovacion_fallida";
const ERROR_CREDENCIALES_RECHAZADAS = "credenciales_rechazadas";

// Un 401 en una operación se recupera renovando una vez; un 403 no revoca (política del vendedor).
const ESTADO_CREDENCIALES_RECHAZADAS = 401;

// El endpoint de tokens rechaza una renovación sin salida con 400, 401 o 403 (NEG-023).
const ESTADOS_DE_RENOVACION_RECHAZADA: readonly number[] = [400, 401, 403];

const DATOS_SIN_TOKENS = {
  accessTokenCifrado: null,
  refreshTokenCifrado: null,
  venceEn: null,
} as const;

/** Una conexión es utilizable solo si está CONECTADA y conserva sus dos tokens y el vencimiento. */
const tieneTokens = (fila: FilaParaUsar | null): fila is FilaParaUsar & ConexionConTokens =>
  fila !== null &&
  fila.estado === EstadoConexionMercadoPago.CONECTADA &&
  fila.accessTokenCifrado !== null &&
  fila.refreshTokenCifrado !== null &&
  fila.venceEn !== null;

const necesitaRenovarse = (conexion: ConexionConTokens, ahora: Date): boolean =>
  conexion.venceEn.getTime() - ahora.getTime() < UMBRAL_DE_RENOVACION_MS;

/** Instante en que vence el access token; sin `expires_in` se asume el plazo documentado. */
const calcularVencimiento = (ahora: Date, expiraEnSegundos: number | undefined): Date =>
  new Date(
    ahora.getTime() +
      (expiraEnSegundos === undefined ? VIGENCIA_ASUMIDA_MS : expiraEnSegundos * 1000),
  );

const ESTADO_SIN_CONEXION: EstadoConexionRespuesta = {
  conectado: false,
  estado: EstadoConexionMercadoPago.DESCONECTADA,
  mpUserId: null,
  conectadoEn: null,
};

export class ConexionMercadoPagoService {
  /**
   * Cliente de Mercado Pago con el token del negocio (PAG-029). Renueva el token si le quedan
   * menos de 7 días (NEG-021). Sin conexión vigente responde 503 sin llamar a Mercado Pago
   * (PAG-007, NEG-023).
   */
  async obtenerCliente(idNegocio: string): Promise<ClienteDelNegocio> {
    const conexion = await this.leerConexionVigente(idNegocio);

    return this.armarCliente(idNegocio, conexion);
  }

  /**
   * Ejecuta una operación de Mercado Pago con el cliente del negocio. Un 401 se recupera con una
   * renovación y un único reintento; un segundo 401 revoca la conexión (NEG-023). Cualquier otro
   * error se propaga sin tocar la conexión: cada servicio conserva su propia traducción.
   */
  async ejecutar<T>(
    idNegocio: string,
    operacion: (cliente: ClienteDelNegocio) => Promise<T>,
  ): Promise<T> {
    const conexion = await this.leerConexionVigente(idNegocio);

    try {
      return await operacion(this.armarCliente(idNegocio, conexion));
    } catch (error) {
      if (estadoHttpDeMercadoPago(error) !== ESTADO_CREDENCIALES_RECHAZADAS) {
        throw error;
      }

      return this.reintentarTrasRechazo(idNegocio, conexion, operacion);
    }
  }

  private async reintentarTrasRechazo<T>(
    idNegocio: string,
    rechazada: ConexionConTokens,
    operacion: (cliente: ClienteDelNegocio) => Promise<T>,
  ): Promise<T> {
    // Si otro pedido ya renovó, `renovar` devuelve esos tokens sin llamar a Mercado Pago.
    const renovada = await this.renovar(idNegocio, rechazada.accessTokenCifrado);

    try {
      return await operacion(this.armarCliente(idNegocio, renovada));
    } catch (error) {
      if (estadoHttpDeMercadoPago(error) !== ESTADO_CREDENCIALES_RECHAZADAS) {
        throw error;
      }

      await this.revocar(idNegocio, renovada.accessTokenCifrado);
      throw new SinConexionMercadoPagoError();
    }
  }

  /**
   * Compara y revoca: solo si la fila sigue con el token que Mercado Pago rechazó, para no pisar
   * una reconexión simultánea. Mejor esfuerzo: un fallo al guardar no cambia la respuesta 503.
   */
  private async revocar(idNegocio: string, accessTokenRechazado: string): Promise<void> {
    try {
      await prisma.conexionMercadoPago.updateMany({
        where: {
          negocioId: idNegocio,
          estado: EstadoConexionMercadoPago.CONECTADA,
          accessTokenCifrado: accessTokenRechazado,
        },
        data: {
          estado: EstadoConexionMercadoPago.REVOCADA,
          ...DATOS_SIN_TOKENS,
          ultimoError: ERROR_CREDENCIALES_RECHAZADAS,
        },
      });
    } catch (error) {
      console.error(
        `[MERCADOPAGO] No se pudo revocar la conexión del negocio ${idNegocio}: ${describirError(error)}.`,
      );
    }
  }

  /**
   * Guarda la conexión que resultó del callback (NEG-017, NEG-020): una sola fila por negocio,
   * con los tokens cifrados y atados a su negocio. Reconectar reemplaza todo, también con otra
   * cuenta de Mercado Pago, y el cambio de cuenta queda registrado sin tokens (D11).
   */
  async guardarConexion(
    idNegocio: string,
    tokens: TokensMercadoPago,
    ahora: Date,
  ): Promise<void> {
    const cuentaAnterior = await this.conBloqueoDeConexion(idNegocio, async (transaccion) => {
      // Se relee dentro del bloqueo: el negocio pudo desactivarse después de la comprobación previa.
      const negocio = await transaccion.negocio.findUnique({
        where: { id: idNegocio },
        select: { activo: true },
      });

      if (!negocio?.activo) {
        throw new AppError(MENSAJE_NEGOCIO_INACTIVO, 403);
      }

      const previa = await transaccion.conexionMercadoPago.findUnique({
        where: { negocioId: idNegocio },
        select: { mpUserId: true },
      });
      const datos = {
        estado: EstadoConexionMercadoPago.CONECTADA,
        mpUserId: tokens.mpUserId,
        accessTokenCifrado: cifrarToken(tokens.accessToken, { idNegocio, campo: "access" }),
        refreshTokenCifrado: cifrarToken(tokens.refreshToken, { idNegocio, campo: "refresh" }),
        venceEn: calcularVencimiento(ahora, tokens.expiraEnSegundos),
        conectadoEn: ahora,
        renovadoEn: null,
        ultimoError: null,
      };

      await transaccion.conexionMercadoPago.upsert({
        where: { negocioId: idNegocio },
        create: { negocioId: idNegocio, ...datos },
        update: datos,
      });

      return previa?.mpUserId ?? null;
    });

    if (cuentaAnterior !== null && cuentaAnterior !== tokens.mpUserId) {
      console.warn(
        `[MERCADOPAGO] El negocio ${idNegocio} cambió de cuenta de Mercado Pago (${cuentaAnterior} → ${tokens.mpUserId}).`,
      );
    }
  }

  /**
   * Borra los tokens y deja la conexión DESCONECTADA, conservando la fila (NEG-019). Es idempotente
   * y solo actúa en la base: no revoca la autorización en Mercado Pago. Toma el mismo bloqueo que la
   * renovación para que esta no escriba tokens sobre una fila ya desconectada.
   */
  async desconectar(idNegocio: string): Promise<EstadoConexionRespuesta> {
    await this.conBloqueoDeConexion(idNegocio, async (transaccion) => {
      await transaccion.conexionMercadoPago.updateMany({
        where: {
          negocioId: idNegocio,
          estado: { not: EstadoConexionMercadoPago.DESCONECTADA },
        },
        data: {
          estado: EstadoConexionMercadoPago.DESCONECTADA,
          ...DATOS_SIN_TOKENS,
          ultimoError: null,
        },
      });
      // Un state pendiente no debe poder completar una conexión después de desconectar.
      await transaccion.estadoOAuthMercadoPago.deleteMany({ where: { negocioId: idNegocio } });
    });

    return this.consultarEstado(idNegocio);
  }

  /** Estado de la conexión, armado campo por campo desde un select explícito (NEG-018). */
  async consultarEstado(idNegocio: string): Promise<EstadoConexionRespuesta> {
    const fila = await prisma.conexionMercadoPago.findUnique({
      where: { negocioId: idNegocio },
      select: { estado: true, mpUserId: true, conectadoEn: true },
    });

    if (!fila || fila.estado === EstadoConexionMercadoPago.DESCONECTADA) {
      return { ...ESTADO_SIN_CONEXION };
    }

    return {
      conectado: fila.estado === EstadoConexionMercadoPago.CONECTADA,
      estado: fila.estado,
      mpUserId: fila.mpUserId,
      conectadoEn: fila.conectadoEn.toISOString(),
    };
  }

  private async leerConexionVigente(idNegocio: string): Promise<ConexionConTokens> {
    verificarAplicacionConfigurada();

    const fila = await prisma.conexionMercadoPago.findUnique({
      where: { negocioId: idNegocio },
      select: SELECCION_PARA_USAR,
    });

    if (!tieneTokens(fila)) {
      throw new SinConexionMercadoPagoError();
    }

    if (necesitaRenovarse(fila, new Date())) {
      return this.renovar(idNegocio, fila.accessTokenCifrado);
    }

    return fila;
  }

  /**
   * Renueva los tokens bajo el bloqueo (3, negocio). El refresh token rota en cada renovación:
   * dos renovaciones simultáneas dejarían a una con un refresh token ya invalidado, así que se
   * relee dentro del bloqueo y, si el access token cifrado cambió (el IV aleatorio asegura que
   * dos cifrados nunca coinciden), otro pedido ya renovó y se usan sus tokens.
   */
  private async renovar(idNegocio: string, observado: string): Promise<ConexionConTokens> {
    const resultado = await this.conBloqueoDeConexion(idNegocio, (transaccion) =>
      this.renovarBajoBloqueo(transaccion, idNegocio, observado),
    );

    switch (resultado.tipo) {
      case "vigente":
        return resultado.conexion;
      case "fallida":
        await this.registrarUltimoError(idNegocio, ERROR_RENOVACION_FALLIDA);
        throw new AppError(MENSAJE_RENOVACION_FALLIDA, 502);
      case "revocada":
      case "sin_conexion":
        throw new SinConexionMercadoPagoError();
    }
  }

  private async renovarBajoBloqueo(
    transaccion: Prisma.TransactionClient,
    idNegocio: string,
    observado: string,
  ): Promise<ResultadoDeRenovacion> {
    const actual = await transaccion.conexionMercadoPago.findUnique({
      where: { negocioId: idNegocio },
      select: SELECCION_PARA_USAR,
    });

    if (!tieneTokens(actual)) {
      return { tipo: "sin_conexion" };
    }

    if (actual.accessTokenCifrado !== observado) {
      return { tipo: "vigente", conexion: actual };
    }

    // Un negocio inactivo no renueva: se trata como sin conexión y la fila no cambia (NEG-022).
    const negocio = await transaccion.negocio.findUnique({
      where: { id: idNegocio },
      select: { activo: true },
    });

    if (!negocio?.activo) {
      return { tipo: "sin_conexion" };
    }

    const refreshToken = this.descifrar(idNegocio, actual.refreshTokenCifrado, "refresh");
    let tokens: Awaited<ReturnType<typeof renovarTokens>>;

    try {
      tokens = await renovarTokens(refreshToken);
    } catch (error) {
      const estado = estadoHttpDeMercadoPago(error);

      if (estado !== undefined && ESTADOS_DE_RENOVACION_RECHAZADA.includes(estado)) {
        console.error(
          `[MERCADOPAGO] Renovación rechazada para el negocio ${idNegocio}: ${describirError(error)}.`,
        );
        await transaccion.conexionMercadoPago.update({
          where: { negocioId: idNegocio },
          data: {
            estado: EstadoConexionMercadoPago.REVOCADA,
            ...DATOS_SIN_TOKENS,
            ultimoError: ERROR_RENOVACION_RECHAZADA,
          },
        });
        return { tipo: "revocada" };
      }

      console.error(
        `[MERCADOPAGO] Falló la renovación del negocio ${idNegocio}: ${describirError(error)}.`,
      );
      return { tipo: "fallida" };
    }

    const ahora = new Date();

    const guardada = await transaccion.conexionMercadoPago.update({
      where: { negocioId: idNegocio },
      data: {
        accessTokenCifrado: cifrarToken(tokens.accessToken, { idNegocio, campo: "access" }),
        refreshTokenCifrado: cifrarToken(tokens.refreshToken, { idNegocio, campo: "refresh" }),
        venceEn: calcularVencimiento(ahora, tokens.expiraEnSegundos),
        renovadoEn: ahora,
        ultimoError: null,
      },
      select: SELECCION_PARA_USAR,
    });

    if (!tieneTokens(guardada)) {
      return { tipo: "sin_conexion" };
    }

    return { tipo: "vigente", conexion: guardada };
  }

  /** Mejor esfuerzo, fuera de la transacción de renovación: un fallo al registrar no cambia la respuesta. */
  private async registrarUltimoError(idNegocio: string, codigo: string): Promise<void> {
    try {
      await prisma.conexionMercadoPago.updateMany({
        where: { negocioId: idNegocio, estado: EstadoConexionMercadoPago.CONECTADA },
        data: { ultimoError: codigo },
      });
    } catch (error) {
      console.error(
        `[MERCADOPAGO] No se pudo registrar el último error del negocio ${idNegocio}: ${describirError(error)}.`,
      );
    }
  }

  private conBloqueoDeConexion<T>(
    idNegocio: string,
    operacion: (transaccion: Prisma.TransactionClient) => Promise<T>,
  ): Promise<T> {
    return prisma.$transaction(async (transaccion) => {
      await transaccion.$executeRaw`SET LOCAL lock_timeout = '5s'`;
      // El primer entero (3) separa este espacio del de las canchas y del tope por teléfono (2).
      await transaccion.$executeRaw`SELECT pg_advisory_xact_lock(3, hashtext(${idNegocio}))`;
      return operacion(transaccion);
    }, OPCIONES_DE_TRANSACCION);
  }

  private armarCliente(idNegocio: string, conexion: ConexionConTokens): ClienteDelNegocio {
    return {
      cliente: crearCliente(this.descifrar(idNegocio, conexion.accessTokenCifrado, "access")),
      mpUserId: conexion.mpUserId,
    };
  }

  /** Un token ilegible (clave perdida o fila alterada) responde 502 sin datos del token. */
  private descifrar(idNegocio: string, cifrado: string, campo: "access" | "refresh"): string {
    try {
      return descifrarToken(cifrado, { idNegocio, campo });
    } catch {
      console.error(`[MERCADOPAGO] No se pudo descifrar el token ${campo} del negocio ${idNegocio}.`);
      throw new AppError(MENSAJE_CONEXION_ILEGIBLE, 502);
    }
  }
}
