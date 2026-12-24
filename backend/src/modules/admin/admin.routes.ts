import { Router } from "express";
import { AdminController } from "./admin.controller.js";
import { personalDelNegocio, soloDueno } from "../../core/middlewares/negocio.js";
import { NegocioController } from "../negocios/negocio.controller.js";
import { EmpleadosController } from "../empleados/empleados.controller.js";

const router = Router();
const controller = new AdminController();
const negocioController = new NegocioController();
const empleadosController = new EmpleadosController();

// 1. Rutas del personal (dueño o empleado, AUT-040): cada una declara su permiso.
router.post("/courts", personalDelNegocio, controller.createCourt);
router.patch("/courts/:id", personalDelNegocio, controller.updateCourt);
router.put("/courts/:id/horarios", personalDelNegocio, controller.reemplazarHorarios);
router.get("/complexes", personalDelNegocio, controller.listarComplejos);
router.get("/negocio", personalDelNegocio, negocioController.obtenerDelDueno);

// 2. Desde aquí, solo el dueño. Las rutas nuevas van debajo: quedan cerradas al empleado.
router.use(soloDueno);

router.get("/metrics", controller.getMetrics);
router.get("/recaudacion", controller.obtenerRecaudacion);
router.get("/ocupacion", controller.obtenerOcupacion);
router.get("/politica-cobro", controller.obtenerPoliticaCobro);
router.patch("/politica-cobro", controller.cambiarPoliticaCobro);
router.patch("/tema", controller.cambiarTema);
router.patch("/negocio", negocioController.editarDelDueno);
router.get("/complexes/:id/deposit-percent", controller.getDepositPercent);
router.patch("/complexes/:id/deposit-percent", controller.updateDepositPercent);
router.get("/empleados", empleadosController.listar);
router.post("/empleados", empleadosController.crear);
router.patch("/empleados/:id", empleadosController.cambiarEstado);

export { router as adminRoutes };
