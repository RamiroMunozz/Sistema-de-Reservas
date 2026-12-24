import type { Request, RequestHandler, Response, NextFunction } from "express";
import type { PermisoEmpleado } from "@prisma/client";
import type { Rol } from "../config/security.js";
import { ForbiddenError, UnauthorizedError } from "../errors/AppError.js";

export const MENSAJE_SIN_PERMISOS = "No tienes los permisos necesarios para realizar esta acción";

export const requireRole = (allowedRoles: readonly Rol[]) => {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedError("Usuario no autenticado"));
    }

    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError(MENSAJE_SIN_PERMISOS));
    }

    next();
  };
};

/** Va después de `personalDelNegocio`. El dueño pasa siempre; un empleado, solo con el permiso. */
export const exigirPermiso =
  (permiso: PermisoEmpleado): RequestHandler =>
  (req, _res, next) => {
    const permitido = req.user?.role === "DUENO" || req.permisos?.includes(permiso) === true;
    next(permitido ? undefined : new ForbiddenError(MENSAJE_SIN_PERMISOS));
  };
