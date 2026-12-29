import { Request, Response, NextFunction } from "express";
import { PlataformaService } from "./plataforma.service.js";

export class PlataformaController {
  constructor(private readonly plataformaService = new PlataformaService()) {}

  listar = async (
    _req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const negocios = await this.plataformaService.listar();
      res.status(200).json(negocios);
    } catch (error) {
      next(error);
    }
  };
}
