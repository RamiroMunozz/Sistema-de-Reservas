import { Request, Response, NextFunction } from "express";
import { AdminService } from "./admin.service.js";
import {
  createCourtSchema,
  updateCourtSchema,
  metricsQuerySchema,
  recaudacionQuerySchema,
  periodoAcotadoQuerySchema,
  idComplejoSchema,
  porcentajeSenaSchema,
  politicaCobroSchema,
  temaSchema,
  horariosSchema,
} from "./admin.dto.js";
import { idCanchaSchema } from "../courts/court.dto.js";
import { obtenerIdNegocio } from "../../core/middlewares/negocio.js";

export class AdminController {
  constructor(private readonly adminService = new AdminService()) {}

  createCourt = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const validatedData = createCourtSchema.parse(req.body);
      const court = await this.adminService.createCourt(
        obtenerIdNegocio(req),
        validatedData,
      );
      res.status(201).json(court);
    } catch (error) {
      next(error);
    }
  };

  updateCourt = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { id } = idCanchaSchema.parse(req.params);
      const validatedData = updateCourtSchema.parse(req.body);
      const court = await this.adminService.updateCourt(
        obtenerIdNegocio(req),
        id,
        validatedData,
      );
      res.status(200).json(court);
    } catch (error) {
      next(error);
    }
  };

  reemplazarHorarios = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { id } = idCanchaSchema.parse(req.params);
      const datos = horariosSchema.parse(req.body);
      const horarios = await this.adminService.reemplazarHorarios(
        obtenerIdNegocio(req),
        id,
        datos,
      );
      res.status(200).json(horarios);
    } catch (error) {
      next(error);
    }
  };

  getDepositPercent = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { id } = idComplejoSchema.parse(req.params);
      const complejo = await this.adminService.getDepositPercent(
        obtenerIdNegocio(req),
        id,
      );
      res.status(200).json(complejo);
    } catch (error) {
      next(error);
    }
  };

  updateDepositPercent = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const { id } = idComplejoSchema.parse(req.params);
      const datos = porcentajeSenaSchema.parse(req.body);
      const complejo = await this.adminService.updateDepositPercent(
        obtenerIdNegocio(req),
        id,
        datos,
      );
      res.status(200).json(complejo);
    } catch (error) {
      next(error);
    }
  };

  listarComplejos = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const complejos = await this.adminService.listarComplejos(obtenerIdNegocio(req));
      res.status(200).json(complejos);
    } catch (error) {
      next(error);
    }
  };

  obtenerPoliticaCobro = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const politica = await this.adminService.obtenerPoliticaCobro(obtenerIdNegocio(req));
      res.status(200).json(politica);
    } catch (error) {
      next(error);
    }
  };

  cambiarPoliticaCobro = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const datos = politicaCobroSchema.parse(req.body);
      const politica = await this.adminService.cambiarPoliticaCobro(
        obtenerIdNegocio(req),
        datos,
      );
      res.status(200).json(politica);
    } catch (error) {
      next(error);
    }
  };

  cambiarTema = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const datos = temaSchema.parse(req.body);
      const tema = await this.adminService.cambiarTema(obtenerIdNegocio(req), datos);
      res.status(200).json(tema);
    } catch (error) {
      next(error);
    }
  };

  obtenerRecaudacion = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const filtros = recaudacionQuerySchema.parse(req.query);
      const recaudacion = await this.adminService.obtenerRecaudacion(
        obtenerIdNegocio(req),
        filtros,
      );
      res.status(200).json(recaudacion);
    } catch (error) {
      next(error);
    }
  };

  obtenerOcupacion = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const filtros = periodoAcotadoQuerySchema.parse(req.query);
      const ocupacion = await this.adminService.obtenerOcupacion(
        obtenerIdNegocio(req),
        filtros,
      );
      res.status(200).json(ocupacion);
    } catch (error) {
      next(error);
    }
  };

  getMetrics = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> => {
    try {
      const filters = metricsQuerySchema.parse(req.query);
      const metrics = await this.adminService.getMetrics(
        obtenerIdNegocio(req),
        filters,
      );
      res.status(200).json(metrics);
    } catch (error) {
      next(error);
    }
  };
}
