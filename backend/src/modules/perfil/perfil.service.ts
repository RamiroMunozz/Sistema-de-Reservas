import { prisma } from "../../core/config/prisma.js";
import type { Rol } from "../../core/config/security.js";
import { UnauthorizedError } from "../../core/errors/AppError.js";
import { MENSAJE_SESION_INVALIDA } from "../auth/mensajes.js";

export interface PerfilPropio {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Rol;
}

// `select` y no `omit`: el hash nunca sale de la base y una columna nueva no se filtra sola.
const CAMPOS_DEL_PERFIL = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
} as const;

export class PerfilService {
  /** Lanza UnauthorizedError si el usuario del token ya no existe (AUT-032). */
  async obtener(idUsuario: string): Promise<PerfilPropio> {
    const perfil = await prisma.user.findUnique({
      where: { id: idUsuario },
      select: CAMPOS_DEL_PERFIL,
    });

    if (!perfil) {
      throw new UnauthorizedError(MENSAJE_SESION_INVALIDA);
    }

    return perfil;
  }
}
