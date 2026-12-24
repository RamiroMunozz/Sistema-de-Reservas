import { Prisma, type PermisoEmpleado } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import type { Rol } from "../../core/config/security.js";
import { UnauthorizedError } from "../../core/errors/AppError.js";
import { MENSAJE_SESION_INVALIDA } from "../auth/mensajes.js";
import type { EdicionPerfilDTO } from "./perfil.dto.js";

export interface PerfilPropio {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: Rol;
  /** Accesos vigentes del empleado; vacía para los demás roles, sin que eso limite al dueño (AUT-032). */
  permisos: PermisoEmpleado[];
}

// `select` y no `omit`: el hash nunca sale de la base y una columna nueva no se filtra sola.
const CAMPOS_DEL_PERFIL = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  permisos: true,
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

  /** Lanza UnauthorizedError si el usuario del token ya no existe (AUT-032). */
  async editar(idUsuario: string, datos: EdicionPerfilDTO): Promise<PerfilPropio> {
    const { firstName, lastName, phone } = datos;

    try {
      return await prisma.user.update({
        where: { id: idUsuario },
        data: { firstName, lastName, phone },
        select: CAMPOS_DEL_PERFIL,
      });
    } catch (error) {
      // Sin la fila no hay sesión: es un 401 y no el 404 de `traducirNoEncontrado`.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") {
        throw new UnauthorizedError(MENSAJE_SESION_INVALIDA);
      }

      throw error;
    }
  }
}
