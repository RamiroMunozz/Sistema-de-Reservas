import { Request, Response, NextFunction } from "express";
import {
  consultaNegocioWebhookSchema,
  consultaWebhookSchema,
  crearPreferenciaSchema,
  cuerpoWebhookSchema,
  idPagoRegistradoSchema,
} from "./payment.dto.js";
import { obtenerIdNegocio } from "../../core/middlewares/negocio.js";
import { PaymentService } from "./payment.service.js";

export class PaymentController {
  private paymentService: PaymentService;

  constructor() {
    this.paymentService = new PaymentService();
  }

  createPreference = async (
    req: Request,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      const idUsuario = req.user?.userId;

      if (!idUsuario) {
        return res.status(401).json({ message: "Usuario no autenticado." });
      }

      const { bookingId } = crearPreferenciaSchema.parse(req.body);

      const preference = await this.paymentService.createPaymentPreference(
        bookingId,
        idUsuario,
      );
      return res.status(200).json(preference);
    } catch (error) {
      next(error);
    }
  };

  refundPayment = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { paymentId } = idPagoRegistradoSchema.parse(req.params);
      const reserva = await this.paymentService.reembolsarPago(
        obtenerIdNegocio(req),
        paymentId,
      );

      return res.status(200).json(reserva);
    } catch (error) {
      next(error);
    }
  };

  handleWebhook = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cuerpo = cuerpoWebhookSchema.parse(req.body);
      const consulta = consultaWebhookSchema.parse(req.query);
      const negocio = consultaNegocioWebhookSchema.safeParse(req.query);

      await this.paymentService.procesarNotificacion({
        firma: req.headers["x-signature"],
        idPedido: req.headers["x-request-id"],
        idPago: consulta["data.id"],
        tipo: cuerpo.type || consulta.type,
        idNegocio: negocio.success ? negocio.data.negocio : undefined,
      });

      return res.status(200).json({ received: true });
    } catch (error) {
      next(error);
    }
  };
}
