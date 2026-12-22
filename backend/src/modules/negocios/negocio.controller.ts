import { Request, Response, NextFunction } from "express";
import { NegocioService } from "./negocio.service.js";
import { altaNegocioSchema, edicionNegocioSchema } from "./negocio.dto.js";
import { NotFoundError } from "../../core/errors/AppError.js";
import { obtenerIdNegocio } from "../../core/middlewares/negocio.js";

export class NegocioController {
  constructor(private readonly negocioService = new NegocioService()) {}

  crear = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const datos = altaNegocioSchema.parse(req.body);
      const resultado = await this.negocioService.crearConDueno(datos);
      res.status(201).json(resultado);
    } catch (error) {
      next(error);
    }
  };

  // El negocio sale del token (req.idNegocio): nunca de la URL, la consulta ni el cuerpo (ADM-054).
  obtenerDelDueno = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const negocio = await this.negocioService.obtenerDelDueno(obtenerIdNegocio(req));
      res.status(200).json(negocio);
    } catch (error) {
      next(error);
    }
  };

  editarDelDueno = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const cambios = edicionNegocioSchema.parse(req.body);
      const negocio = await this.negocioService.editarDelDueno(obtenerIdNegocio(req), cambios);
      res.status(200).json(negocio);
    } catch (error) {
      next(error);
    }
  };

  // El resolutor ya fijó el negocio activo del slug (NEG-005).
  obtener = (req: Request, res: Response, next: NextFunction): void => {
    if (!req.negocio) {
      return next(new NotFoundError("Negocio no encontrado."));
    }

    // El identificador interno no se expone (NEG-006).
    const { nombre, slug, politicaCobro, tema } = req.negocio;
    res.status(200).json({ nombre, slug, politicaCobro, tema });
  };
}
