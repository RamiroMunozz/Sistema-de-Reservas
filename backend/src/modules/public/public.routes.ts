import { Router } from "express";
import {
  limitadorConsultaPublica,
  limitadorLecturaPublica,
} from "../../core/middlewares/limitadorPublico.js";
import { PublicController } from "./public.controller.js";

const router = Router();
const publicController = new PublicController();

// La reserva de invitado se crea por slug (`POST /negocios/:slug/bookings`); aquí solo van las rutas por token.
// Rutas por token (RES-028, RES-029, PAG-021): la lectura tiene su propio cupo; cancelar y pagar
// comparten el de `limitadorConsultaPublica` (RES-030).
router.get("/bookings/:token", limitadorLecturaPublica, publicController.consultarReserva);
router.patch(
  "/bookings/:token/cancel",
  limitadorConsultaPublica,
  publicController.cancelarReserva,
);
router.post(
  "/bookings/:token/payment",
  limitadorConsultaPublica,
  publicController.reintentarPago,
);

export { router as publicRoutes };
export default router;
