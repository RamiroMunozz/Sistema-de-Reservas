import { Router } from "express";
import { BloqueoController } from "./bloqueo.controller.js";
import { BookingController } from "./booking.controller.js";
import { authenticate } from "../../core/middlewares/auth.js"; // Revisá la ruta de tu middleware
import {
  conPermiso,
  exigirNegocioActivo,
  personalDelNegocio,
} from "../../core/middlewares/negocio.js";

const router = Router();
const bookingController = new BookingController();
const bloqueoController = new BloqueoController();

// 1. Rutas del personal, dueño o empleado (van antes de cualquier /:id)
// Bloqueo de turnos: antes de las /admin/:id/..., que de otro modo capturarían estas rutas.
router.post(
  "/admin/bloqueos/vista-previa",
  conPermiso("BLOQUEAR_TURNOS"),
  exigirNegocioActivo,
  bloqueoController.vistaPrevia,
);
router.post("/admin/bloqueos", conPermiso("BLOQUEAR_TURNOS"), exigirNegocioActivo, bloqueoController.crear);
router.delete("/admin/bloqueos/:id/serie", conPermiso("BLOQUEAR_TURNOS"), bloqueoController.liberarSerie);
router.delete("/admin/bloqueos/:id", conPermiso("BLOQUEAR_TURNOS"), bloqueoController.liberar);
router.get("/admin/daily", personalDelNegocio, bookingController.getDailyAdmin);
router.get("/admin/all", conPermiso("VER_RESERVAS"), bookingController.getAllAdmin);
router.patch("/admin/:id/status", personalDelNegocio, bookingController.updateStatus);
router.post("/admin/create", personalDelNegocio, exigirNegocioActivo, bookingController.createAdmin);
router.put("/admin/:id/cobro", conPermiso("COBRAR"), bookingController.registrarCobro);
router.delete("/admin/:id/cobro", conPermiso("COBRAR"), bookingController.borrarCobro);

// 2. Rutas de usuario
router.post("/", authenticate, bookingController.create);
router.get("/my-bookings", authenticate, bookingController.getMyBookings);
router.patch("/:id/cancel", authenticate, bookingController.cancel);

export default router;
