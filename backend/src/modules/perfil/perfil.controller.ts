import type { NextFunction, Request, Response } from "express";
import { UnauthorizedError } from "../../core/errors/AppError.js";
import { CambioContrasenaService } from "./cambioContrasena.service.js";
import { cambioContrasenaSchema, edicionPerfilSchema } from "./perfil.dto.js";
import { PerfilService } from "./perfil.service.js";

// El usuario es siempre el del token: nada de lo que envíe el cliente lo cambia (AUT-032).
const obtenerIdUsuario = (req: Request): string => {
  if (!req.user) {
    throw new UnauthorizedError();
  }
  return req.user.userId;
};

export class PerfilController {
  constructor(
    private readonly perfilService = new PerfilService(),
    private readonly cambioContrasenaService = new CambioContrasenaService(),
  ) {}

  obtener = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const perfil = await this.perfilService.obtener(obtenerIdUsuario(req));
      res.status(200).json(perfil);
    } catch (error) {
      next(error);
    }
  };

  editar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const datos = edicionPerfilSchema.parse(req.body ?? {});
      const perfil = await this.perfilService.editar(obtenerIdUsuario(req), datos);
      res.status(200).json(perfil);
    } catch (error) {
      next(error);
    }
  };

  cambiarContrasena = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const datos = cambioContrasenaSchema.parse(req.body ?? {});
      await this.cambioContrasenaService.cambiar(obtenerIdUsuario(req), datos);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };
}
