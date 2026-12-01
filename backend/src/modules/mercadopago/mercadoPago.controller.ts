import type { NextFunction, Request, Response } from "express";
import { obtenerIdNegocio } from "../../core/middlewares/negocio.js";
import { ConexionMercadoPagoService } from "./conexionMercadoPago.service.js";
import { consultaCallbackSchema } from "./mercadoPago.dto.js";
import { OAuthMercadoPagoService } from "./oauthMercadoPago.service.js";

// Solo lee la petición, valida con Zod y elige el estado o la redirección. Las reglas están en los servicios.
export class MercadoPagoController {
  constructor(
    private readonly oauth = new OAuthMercadoPagoService(),
    private readonly conexion = new ConexionMercadoPagoService(),
  ) {}

  // El negocio sale siempre del token del dueño (NEG-015).
  conectar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const resultado = await this.oauth.iniciarConexion(obtenerIdNegocio(req));
      res.status(200).json(resultado);
    } catch (error) {
      next(error);
    }
  };

  estado = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const estado = await this.conexion.consultarEstado(obtenerIdNegocio(req));
      res.status(200).json(estado);
    } catch (error) {
      next(error);
    }
  };

  desconectar = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const estado = await this.conexion.desconectar(obtenerIdNegocio(req));
      res.status(200).json(estado);
    } catch (error) {
      next(error);
    }
  };

  // Navegación del navegador que vuelve de Mercado Pago: el resultado regresa al panel por
  // redirección. Solo un `state` inválido responde 400 (NEG-017).
  callback = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const consulta = consultaCallbackSchema.parse(req.query);
      const resultado = await this.oauth.procesarCallback(consulta);
      const urlDelPanel = process.env.FRONTEND_URL || "http://localhost:5173";

      res.redirect(302, `${urlDelPanel}/admin?mercadopago=${resultado}`);
    } catch (error) {
      next(error);
    }
  };
}
