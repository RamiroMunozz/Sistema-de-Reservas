import { Request, Response, NextFunction } from "express";
import { UnauthorizedError } from "../../core/errors/AppError.js";
import { obtenerIdNegocio } from "../../core/middlewares/negocio.js";
import {
  altaEmpleadoSchema,
  cambioDeEstadoSchema,
  edicionEmpleadoSchema,
  idEmpleadoSchema,
} from "./empleados.dto.js";
import { EmpleadosService } from "./empleados.service.js";

export class EmpleadosController {
  constructor(private readonly empleadosService = new EmpleadosService()) {}

  listar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const empleados = await this.empleadosService.listar(obtenerIdNegocio(req));
      res.status(200).json(empleados);
    } catch (error) {
      next(error);
    }
  };

  crear = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError("Usuario no autenticado");
      }
      const datos = altaEmpleadoSchema.parse(req.body);
      const empleado = await this.empleadosService.crear(
        obtenerIdNegocio(req),
        req.user.userId,
        datos,
      );
      res.status(201).json(empleado);
    } catch (error) {
      next(error);
    }
  };

  editar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError("Usuario no autenticado");
      }
      const { id } = idEmpleadoSchema.parse(req.params);
      const datos = edicionEmpleadoSchema.parse(req.body);
      const empleado = await this.empleadosService.editar(
        obtenerIdNegocio(req),
        req.user.userId,
        id,
        datos,
      );
      res.status(200).json(empleado);
    } catch (error) {
      next(error);
    }
  };

  eliminar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError("Usuario no autenticado");
      }
      const { id } = idEmpleadoSchema.parse(req.params);
      await this.empleadosService.eliminar(obtenerIdNegocio(req), req.user.userId, id);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };

  cambiarEstado = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) {
        throw new UnauthorizedError("Usuario no autenticado");
      }
      const { id } = idEmpleadoSchema.parse(req.params);
      const { activo } = cambioDeEstadoSchema.parse(req.body);
      const empleado = await this.empleadosService.cambiarEstado(
        obtenerIdNegocio(req),
        req.user.userId,
        id,
        activo,
      );
      res.status(200).json(empleado);
    } catch (error) {
      next(error);
    }
  };
}
