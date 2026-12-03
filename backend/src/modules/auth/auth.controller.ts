import { Request, Response, NextFunction } from "express";
import { AuthService } from "./auth.service.js";
import {
  registerSchema,
  loginSchema,
  tokenRefrescoSchema,
  cierreSesionSchema,
} from "./auth.dto.js";
import { SesionService } from "./sesion.service.js";

export class AuthController {
  constructor(
    private readonly authService = new AuthService(),
    private readonly sesionService = new SesionService(),
  ) {}

  register = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const validatedData = registerSchema.parse(req.body);
      const result = await this.authService.register(validatedData);
      res.status(201).json(result);
    } catch (error) {
      next(error);
    }
  };

  login = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const validatedData = loginSchema.parse(req.body);
      const result = await this.authService.login(validatedData);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  refresh = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { refreshToken } = tokenRefrescoSchema.parse(req.body ?? {});
      const result = await this.sesionService.renovar(refreshToken);
      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  };

  // El cierre es de mejor esfuerzo: un cuerpo que no sirve también responde 204 (AUT-022).
  logout = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const cuerpo = cierreSesionSchema.safeParse(req.body ?? {});
      if (cuerpo.success) {
        await this.sesionService.cerrar(cuerpo.data.refreshToken);
      }
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };
}
