import { Router } from "express";
import { AdminController } from "./admin.controller.js";
import { soloDueno } from "../../core/middlewares/negocio.js";
import { NegocioController } from "../negocios/negocio.controller.js";

const router = Router();
const controller = new AdminController();
const negocioController = new NegocioController();

// Todas las rutas requieren autenticación y rol DUENO (con su negocio)
router.use(soloDueno);

router.post("/courts", controller.createCourt);
router.patch("/courts/:id", controller.updateCourt);
router.put("/courts/:id/horarios", controller.reemplazarHorarios);
router.get("/metrics", controller.getMetrics);
router.get("/recaudacion", controller.obtenerRecaudacion);
router.get("/ocupacion", controller.obtenerOcupacion);
router.get("/politica-cobro", controller.obtenerPoliticaCobro);
router.patch("/politica-cobro", controller.cambiarPoliticaCobro);
router.patch("/tema", controller.cambiarTema);
router.get("/negocio", negocioController.obtenerDelDueno);
router.patch("/negocio", negocioController.editarDelDueno);
router.get("/complexes", controller.listarComplejos);
router.get("/complexes/:id/deposit-percent", controller.getDepositPercent);
router.patch("/complexes/:id/deposit-percent", controller.updateDepositPercent);

export { router as adminRoutes };
