import { prisma } from "../../core/config/prisma.js";
import { comparePassword, hashPassword } from "../../core/config/security.js";
import { AppError, UnauthorizedError } from "../../core/errors/AppError.js";
import { bloquearUsuario } from "../auth/bloqueoUsuario.js";
import { MENSAJE_SESION_INVALIDA } from "../auth/mensajes.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "../auth/sesion.service.js";

// Los rechazos del cambio son 400: un 401 haría que el cliente renovara o cerrara la sesión.
const MENSAJE_ACTUAL_INCORRECTA = "La contraseña actual es incorrecta.";
const MENSAJE_NUEVA_IGUAL = "La contraseña nueva debe ser distinta de la actual.";

export interface DatosDeCambio {
  passwordActual: string;
  passwordNueva: string;
  refreshToken: string;
}

export class CambioContrasenaService {
  constructor(private readonly sesionService = new SesionService()) {}

  /**
   * Cambia la contraseña y cierra las demás sesiones, todo o nada (AUT-034, AUT-035). Lanza
   * UnauthorizedError si el usuario ya no existe o está desactivado y un AppError 400 ante los demás
   * rechazos.
   */
  async cambiar(idUsuario: string, datos: DatosDeCambio): Promise<void> {
    const usuario = await prisma.user.findUnique({
      where: { id: idUsuario },
      select: { passwordHash: true },
    });
    if (!usuario) {
      throw new UnauthorizedError(MENSAJE_SESION_INVALIDA);
    }

    // bcrypt corre antes de la transacción: no se retiene la fila mientras calcula.
    if (!(await comparePassword(datos.passwordActual, usuario.passwordHash))) {
      throw new AppError(MENSAJE_ACTUAL_INCORRECTA, 400);
    }
    // Contra el hash y no contra el texto: igual es toda contraseña que hoy permitiría ingresar.
    if (await comparePassword(datos.passwordNueva, usuario.passwordHash)) {
      throw new AppError(MENSAJE_NUEVA_IGUAL, 400);
    }
    const passwordHash = await hashPassword(datos.passwordNueva);

    // Los errores se lanzan dentro de la transacción: deshacen todo lo escrito.
    const sesionesCerradas = await prisma.$transaction(async (tx) => {
      const vigente = await bloquearUsuario(tx, idUsuario);
      // La cuenta se borró o se desactivó mientras se esperaba (AUT-039).
      if (!vigente?.activo) {
        throw new UnauthorizedError(MENSAJE_SESION_INVALIDA);
      }
      // Otro cambio se confirmó mientras se esperaba: la contraseña enviada ya no es la actual.
      if (vigente.passwordHash !== usuario.passwordHash) {
        throw new AppError(MENSAJE_ACTUAL_INCORRECTA, 400);
      }
      const cerradas = await this.sesionService.cerrarDemas(tx, idUsuario, datos.refreshToken);
      if (cerradas === null) {
        throw new AppError(MENSAJE_SESION_INVALIDA, 400);
      }
      await tx.user.update({ where: { id: idUsuario }, data: { passwordHash }, select: { id: true } });
      return cerradas;
    }, OPCIONES_DE_TRANSACCION);

    // Después de confirmar: una línea nunca describe un cambio deshecho. Sin contraseñas ni tokens.
    console.info(
      `[PERFIL] El usuario ${idUsuario} cambió su contraseña y se cerraron ${sesionesCerradas} sesiones.`,
    );
  }
}
