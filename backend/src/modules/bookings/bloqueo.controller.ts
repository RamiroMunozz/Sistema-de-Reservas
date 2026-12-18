import type { NextFunction, Request, Response } from "express";
import { obtenerIdNegocio } from "../../core/middlewares/negocio.js";
import { idReservaSchema } from "./booking.dto.js";
import { pedidoBloqueoSchema } from "./bloqueo.dto.js";
import { BloqueoService } from "./bloqueo.service.js";

const bloqueoService = new BloqueoService();

export class BloqueoController {
  vistaPrevia = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const pedido = pedidoBloqueoSchema.parse(req.body);
      const resultado = await bloqueoService.vistaPrevia(obtenerIdNegocio(req), pedido);

      return res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  };

  crear = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const idDueno = req.user?.userId;

      if (!idDueno) {
        return res.status(401).json({ message: "Usuario no autenticado." });
      }

      const pedido = pedidoBloqueoSchema.parse(req.body);
      const resultado = await bloqueoService.crear(obtenerIdNegocio(req), idDueno, pedido);

      // 201 si se creó al menos un bloqueo; si todo estaba ocupado, 200 sin creados (RES-043).
      return res.status(resultado.creados.length > 0 ? 201 : 200).json(resultado);
    } catch (error) {
      next(error);
    }
  };

  liberar = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const idDueno = req.user?.userId;

      if (!idDueno) {
        return res.status(401).json({ message: "Usuario no autenticado." });
      }

      const { id } = idReservaSchema.parse(req.params);
      const resultado = await bloqueoService.liberar(obtenerIdNegocio(req), idDueno, id);

      return res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  };

  liberarSerie = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const idDueno = req.user?.userId;

      if (!idDueno) {
        return res.status(401).json({ message: "Usuario no autenticado." });
      }

      const { id } = idReservaSchema.parse(req.params);
      const resultado = await bloqueoService.liberarSerie(obtenerIdNegocio(req), idDueno, id);

      return res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  };
}
