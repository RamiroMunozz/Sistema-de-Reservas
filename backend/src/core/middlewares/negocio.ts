import { Request, Response, NextFunction, type RequestHandler } from "express";
import type { PermisoEmpleado } from "@prisma/client";
import { authenticate } from "./auth.js";
import { exigirPermiso, requireRole } from "./role.middleware.js";
import { ForbiddenError, NotFoundError, UnauthorizedError } from "../errors/AppError.js";
import { ROLES_DEL_PERSONAL, esRolDelPersonal } from "../config/security.js";
import { esSlugValido } from "../../modules/negocios/slug.js";
import { NegocioService } from "../../modules/negocios/negocio.service.js";

// Fija en req.idNegocio el negocio firmado en el token del personal. Nunca lo toma del cliente.
export const asignarNegocioDelPersonal = (
  req: Request,
  _res: Response,
  next: NextFunction,
): void => {
  if (!req.user || !esRolDelPersonal(req.user.role) || !("negocioId" in req.user)) {
    return next(new UnauthorizedError("Usuario no autenticado"));
  }

  req.idNegocio = req.user.negocioId;
  next();
};

// Cadena de las rutas del personal (dueño o empleado, AUT-039): autenticado, con rol del personal y
// con su negocio asignado. El orden conserva los códigos: 401 antes que 403.
export const personalDelNegocio = [
  authenticate,
  requireRole(ROLES_DEL_PERSONAL),
  asignarNegocioDelPersonal,
];

// Cadena de una ruta que pide un acceso (AUT-042): 401, 403 por rol y 403 por permiso, en ese orden.
export const conPermiso = (permiso: PermisoEmpleado): RequestHandler[] => [
  ...personalDelNegocio,
  exigirPermiso(permiso),
];

// Cadena de las rutas del dueño: autenticado, con rol DUENO y con su negocio asignado.
export const soloDueno = [
  authenticate,
  requireRole(["DUENO"]),
  asignarNegocioDelPersonal,
];

export const MENSAJE_NEGOCIO_SUSPENDIDO =
  "El negocio está suspendido. Solo puedes atender las reservas existentes.";

// Va al final de la cadena del personal, después del acceso y antes de validar el pedido (NEG-044).
// Sin el estado que deja `authenticate` no pasa nadie: una ruta mal encadenada queda cerrada.
export const exigirNegocioActivo: RequestHandler = (req, _res, next) => {
  next(req.negocioSuspendido === false ? undefined : new ForbiddenError(MENSAJE_NEGOCIO_SUSPENDIDO));
};

// Los controladores leen el negocio con este ayudante. Si falta es un error de programación (500).
export const obtenerIdNegocio = (req: Request): string => {
  if (!req.idNegocio) {
    throw new Error("El negocio no fue asignado: falta un middleware de negocio en la ruta.");
  }

  return req.idNegocio;
};

const MENSAJE_NEGOCIO_NO_ENCONTRADO = "Negocio no encontrado.";
const negocioService = new NegocioService();

// Fábrica del resolutor por slug. Un slug mal formado o reservado responde 404 sin consultar
// la base; un slug inexistente o de un negocio inactivo responde el mismo 404 (NEG-005, NEG-006).
const crearResolverNegocio =
  (obtenerSlug: (req: Request) => string) =>
  async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const slug = obtenerSlug(req);

      if (!esSlugValido(slug)) {
        throw new NotFoundError(MENSAJE_NEGOCIO_NO_ENCONTRADO);
      }

      const negocio = await negocioService.resolverPorSlug(slug);

      if (!negocio) {
        throw new NotFoundError(MENSAJE_NEGOCIO_NO_ENCONTRADO);
      }

      req.idNegocio = negocio.id;
      req.negocio = negocio;
      next();
    } catch (error) {
      next(error);
    }
  };

// Negocio del slug de la ruta (`/negocios/:slug/...`).
export const resolverNegocio = crearResolverNegocio((req) => String(req.params.slug));
