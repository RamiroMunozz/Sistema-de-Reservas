import type { Prisma } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { armarPayloadJwt, generateAccessToken, type Rol } from "../../core/config/security.js";
import { AppError, UnauthorizedError } from "../../core/errors/AppError.js";
import { generarToken, hashearToken } from "../public/tokenAcceso.js";
import { bloquearUsuario } from "./bloqueoUsuario.js";
import { MAXIMO_SESIONES_ACTIVAS, elegirSesionesACerrar } from "./limiteSesiones.js";
import {
  VIGENCIA_SESION_MS,
  decidirRotacion,
  inicioVentanaCupo,
  limiteAnulacionRespuestaPerdida,
  limitePurga,
  superaCupo,
} from "./reglaRotacion.js";
import { MENSAJE_SESION_INVALIDA } from "./mensajes.js";

// El mismo texto que responde el limitador por IP.
const MENSAJE_CUPO_AGOTADO = "Demasiados intentos. Probá de nuevo más tarde.";

// El mismo margen que el bloqueo de cancha: las renovaciones simultáneas de una sesión y los
// ingresos simultáneos de un usuario hacen cola. El plazo por defecto de Prisma (5 s) cortaría la
// transacción antes que el `lock_timeout`.
export const OPCIONES_DE_TRANSACCION = { maxWait: 5000, timeout: 10000 };

export interface UsuarioPublico {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Rol;
}

export interface SesionEmitida {
  user: UsuarioPublico;
  accessToken: string;
  refreshToken: string;
}

// La transacción no lanza errores de negocio: así una revocación queda confirmada antes del 401.
type ResultadoRenovacion =
  | { tipo: "emitida"; sesion: SesionEmitida }
  | { tipo: "revocada"; idSesion: string }
  | { tipo: "limitada"; idSesion: string }
  | { tipo: "rechazada" };

export class SesionService {
  constructor(private readonly reloj: () => Date = () => new Date()) {}

  /**
   * Borra las sesiones revocadas o vencidas del usuario, revoca las activas que superarían el máximo
   * (AUT-030), crea una nueva y devuelve el token en claro. Debe correr dentro de una transacción
   * abierta con `OPCIONES_DE_TRANSACCION`: puede esperar bloqueos.
   */
  async crearSesion(tx: Prisma.TransactionClient, usuarioId: string): Promise<string> {
    // Ordena los ingresos del mismo usuario, también cuando todavía no tiene sesiones.
    await bloquearUsuario(tx, usuarioId);

    const ahora = this.reloj();
    await tx.sesionUsuario.deleteMany({
      where: { usuarioId, OR: [{ revocadaEn: { not: null } }, { venceEn: { lte: ahora } }] },
    });

    // Se espera a las renovaciones y cierres en curso: se elige con la actividad que dejen.
    await tx.$queryRaw`SELECT id FROM sesiones_usuario WHERE usuario_id = ${usuarioId}::uuid FOR UPDATE`;
    // Sin orden: `elegirSesionesACerrar` ordena por actividad por su cuenta.
    const activas = await tx.sesionUsuario.findMany({
      where: { usuarioId, revocadaEn: null, venceEn: { gt: ahora } },
      select: { id: true, venceEn: true, createdAt: true },
    });
    const sobrantes = elegirSesionesACerrar(activas, MAXIMO_SESIONES_ACTIVAS);
    if (sobrantes.length > 0) {
      await tx.sesionUsuario.updateMany({
        where: { id: { in: sobrantes }, revocadaEn: null },
        data: { revocadaEn: ahora },
      });
    }

    const token = generarToken();
    await tx.sesionUsuario.create({
      data: {
        usuarioId,
        createdAt: ahora,
        venceEn: this.vencimientoDesde(ahora),
        tokens: { create: { hashToken: hashearToken(token), createdAt: ahora } },
      },
    });

    return token;
  }

  /**
   * Rota el token de refresco. Lanza UnauthorizedError, con un único mensaje, ante cualquier
   * rechazo; si hubo que revocar la sesión, la revocación ya quedó guardada. Si la sesión agotó
   * su cupo de renovaciones, lanza un AppError 429 sin haber escrito nada (AUT-028).
   */
  async renovar(refreshToken: string): Promise<SesionEmitida> {
    const resultado = await prisma.$transaction(
      (tx) => this.rotar(tx, hashearToken(refreshToken)),
      OPCIONES_DE_TRANSACCION,
    );

    if (resultado.tipo === "emitida") {
      return resultado.sesion;
    }

    if (resultado.tipo === "limitada") {
      console.warn(`[sesion] Cupo de renovaciones agotado en la sesión: ${resultado.idSesion}`);
      throw new AppError(MENSAJE_CUPO_AGOTADO, 429);
    }

    if (resultado.tipo === "revocada") {
      console.warn(`[sesion] Sesión revocada por reúso de un token de refresco: ${resultado.idSesion}`);
    }

    throw new UnauthorizedError(MENSAJE_SESION_INVALIDA);
  }

  /** Revoca la sesión del token. Es idempotente y nunca lanza por un token desconocido. */
  async cerrar(refreshToken: string): Promise<void> {
    const token = await prisma.tokenRefresco.findUnique({
      where: { hashToken: hashearToken(refreshToken) },
      select: { sesionId: true },
    });

    if (!token) {
      return;
    }

    // El UPDATE toma el bloqueo de la fila: espera a que termine una rotación en curso.
    await prisma.sesionUsuario.updateMany({
      where: { id: token.sesionId, revocadaEn: null },
      data: { revocadaEn: this.reloj() },
    });
  }

  /**
   * Revoca las sesiones activas del usuario salvo la del token presentado y devuelve cuántas cerró, o
   * `null`, sin escribir, si el token no es de una sesión activa suya. No lo consume ni aplica la
   * detección de reúso. Exige la fila del usuario ya bloqueada (`bloquearUsuario`).
   */
  async cerrarDemas(
    tx: Prisma.TransactionClient,
    usuarioId: string,
    refreshToken: string,
  ): Promise<number | null> {
    // Primero bloquear y después leer: se decide con lo que dejaron las renovaciones y cierres.
    await tx.$queryRaw`SELECT id FROM sesiones_usuario WHERE usuario_id = ${usuarioId}::uuid FOR UPDATE`;
    const ahora = this.reloj();
    const activas = { usuarioId, revocadaEn: null, venceEn: { gt: ahora } };
    const conservada = await tx.sesionUsuario.findFirst({
      where: { ...activas, tokens: { some: { hashToken: hashearToken(refreshToken) } } },
      select: { id: true },
    });
    if (!conservada) {
      return null;
    }
    const { count } = await tx.sesionUsuario.updateMany({
      where: { ...activas, id: { not: conservada.id } },
      data: { revocadaEn: ahora },
    });
    return count;
  }

  /**
   * Revoca todas las sesiones activas del usuario y devuelve cuántas cerró. Exige su fila ya
   * bloqueada en la misma transacción.
   */
  async cerrarTodas(tx: Prisma.TransactionClient, usuarioId: string): Promise<number> {
    // Primero bloquear: se espera a las renovaciones y cierres en curso.
    await tx.$queryRaw`SELECT id FROM sesiones_usuario WHERE usuario_id = ${usuarioId}::uuid FOR UPDATE`;
    const ahora = this.reloj();
    const { count } = await tx.sesionUsuario.updateMany({
      where: { usuarioId, revocadaEn: null, venceEn: { gt: ahora } },
      data: { revocadaEn: ahora },
    });
    return count;
  }

  private async rotar(
    tx: Prisma.TransactionClient,
    hashToken: string,
  ): Promise<ResultadoRenovacion> {
    await tx.$executeRaw`SET LOCAL lock_timeout = '5s'`;

    const hallado = await tx.tokenRefresco.findUnique({
      where: { hashToken },
      select: { id: true, sesionId: true },
    });

    if (!hallado) {
      return { tipo: "rechazada" };
    }

    // Todas las decisiones dependen de los tokens de una sesión: bloquearla ordena sus renovaciones.
    await tx.$queryRaw`SELECT id FROM sesiones_usuario WHERE id = ${hallado.sesionId}::uuid FOR UPDATE`;

    // Se relee después del bloqueo: otra transacción pudo cambiar el estado mientras se esperaba.
    const token = await tx.tokenRefresco.findUnique({
      where: { id: hallado.id },
      select: {
        id: true,
        sesionId: true,
        usadoEn: true,
        invalidadoEn: true,
        hijos: { where: { usadoEn: { not: null } }, select: { id: true }, take: 1 },
        sesion: {
          select: {
            venceEn: true,
            revocadaEn: true,
            usuario: {
              select: {
                id: true,
                email: true,
                firstName: true,
                lastName: true,
                role: true,
                negocioId: true,
                activo: true,
              },
            },
          },
        },
      },
    });

    // Una cuenta desactivada no renueva, aunque su sesión siga abierta (AUT-017, AUT-039).
    if (!token || !token.sesion.usuario.activo) {
      return { tipo: "rechazada" };
    }

    const ahora = this.reloj();
    const decision = decidirRotacion({
      ahora,
      sesion: token.sesion,
      token,
      hayHijoUsado: token.hijos.length > 0,
    });

    if (decision.tipo === "rechazar") {
      return { tipo: "rechazada" };
    }

    if (decision.tipo === "revocar") {
      await tx.sesionUsuario.update({ where: { id: token.sesionId }, data: { revocadaEn: ahora } });
      return { tipo: "revocada", idSesion: token.sesionId };
    }

    // Se cuenta antes de escribir: el 429 no deja efectos. El filtro de `padreId` solo deja afuera el
    // token del ingreso, que no es una renovación, y reemplazos ya fuera de la ventana: la purga no
    // borra un token con un reemplazo creado dentro de ella.
    const inicioVentana = inicioVentanaCupo(ahora);
    const renovacionesEnVentana = await tx.tokenRefresco.count({
      where: {
        sesionId: token.sesionId,
        padreId: { not: null },
        createdAt: { gt: inicioVentana },
      },
    });

    if (superaCupo(renovacionesEnVentana)) {
      return { tipo: "limitada", idSesion: token.sesionId };
    }

    if (decision.motivo === "respuesta_perdida") {
      await tx.tokenRefresco.updateMany({
        where: {
          padreId: token.id,
          usadoEn: null,
          invalidadoEn: null,
          createdAt: { lt: limiteAnulacionRespuestaPerdida(ahora) },
        },
        data: { invalidadoEn: ahora },
      });
    }

    // Solo el primer uso fija `usadoEn`: los usos posteriores no extienden la gracia.
    if (!token.usadoEn) {
      await tx.tokenRefresco.update({ where: { id: token.id }, data: { usadoEn: ahora } });
    }

    const refreshToken = generarToken();
    await tx.tokenRefresco.create({
      data: {
        sesionId: token.sesionId,
        padreId: token.id,
        hashToken: hashearToken(refreshToken),
        createdAt: ahora,
      },
    });
    await tx.sesionUsuario.update({
      where: { id: token.sesionId },
      data: { venceEn: this.vencimientoDesde(ahora) },
    });
    // Un token usado se retiene desde su primer uso, para detectar su reúso; uno nunca usado, desde
    // su creación. En ambos casos se conserva mientras tenga un reemplazo creado dentro de la ventana
    // del cupo: borrarlo dejaría nulo su `padreId` y ese reemplazo dejaría de contar (AUT-028). Eso
    // conserva siempre al presentado, que acaba de recibir uno, aunque se haya usado hace mucho
    // (respuesta perdida). El `sesionId` del filtro de hijos no cambia el resultado: acota la
    // subconsulta al índice por sesión, para no recorrer los tokens de todas las sesiones.
    const limite = limitePurga(ahora);
    await tx.tokenRefresco.deleteMany({
      where: {
        sesionId: token.sesionId,
        hijos: { none: { sesionId: token.sesionId, createdAt: { gt: inicioVentana } } },
        OR: [{ usadoEn: { lt: limite } }, { usadoEn: null, createdAt: { lt: limite } }],
      },
    });

    const { negocioId: _negocioId, activo: _activo, ...user } = token.sesion.usuario;

    return {
      tipo: "emitida",
      sesion: {
        user,
        accessToken: generateAccessToken(armarPayloadJwt(token.sesion.usuario)),
        refreshToken,
      },
    };
  }

  private vencimientoDesde(ahora: Date): Date {
    return new Date(ahora.getTime() + VIGENCIA_SESION_MS);
  }
}
