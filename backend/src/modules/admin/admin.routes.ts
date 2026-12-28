import { Router } from "express";
import { AdminController } from "./admin.controller.js";
import {
  conPermiso,
  exigirNegocioActivo,
  personalDelNegocio,
  soloDueno,
} from "../../core/middlewares/negocio.js";
import { NegocioController } from "../negocios/negocio.controller.js";
import { EmpleadosController } from "../empleados/empleados.controller.js";

const router = Router();
const controller = new AdminController();
const negocioController = new NegocioController();
const empleadosController = new EmpleadosController();

// 1. Rutas del personal (dueño o empleado, AUT-040): cada una declara su cadena.
// Las que llevan `exigirNegocioActivo` quedan cerradas con el negocio suspendido (NEG-044).
router.get("/complexes", personalDelNegocio, controller.listarComplejos);
router.get("/negocio", personalDelNegocio, negocioController.obtenerDelDueno);
router.post("/courts", conPermiso("ADMINISTRAR_CANCHAS"), exigirNegocioActivo, controller.createCourt);
router.patch("/courts/:id", conPermiso("ADMINISTRAR_CANCHAS"), exigirNegocioActivo, controller.updateCourt);
router.put(
  "/courts/:id/horarios",
  conPermiso("ADMINISTRAR_CANCHAS"),
  exigirNegocioActivo,
  controller.reemplazarHorarios,
);
router.get("/metrics", conPermiso("VER_ESTADISTICAS"), controller.getMetrics);
router.get("/recaudacion", conPermiso("VER_ESTADISTICAS"), controller.obtenerRecaudacion);
router.get("/ocupacion", conPermiso("VER_ESTADISTICAS"), controller.obtenerOcupacion);

// 2. Desde aquí, solo el dueño. Las rutas nuevas van debajo: quedan cerradas al empleado.
router.use(soloDueno);

router.get("/politica-cobro", controller.obtenerPoliticaCobro);
router.patch("/politica-cobro", exigirNegocioActivo, controller.cambiarPoliticaCobro);
router.patch("/tema", exigirNegocioActivo, controller.cambiarTema);
router.patch("/negocio", exigirNegocioActivo, negocioController.editarDelDueno);
router.get("/complexes/:id/deposit-percent", controller.getDepositPercent);
router.patch(
  "/complexes/:id/deposit-percent",
  exigirNegocioActivo,
  controller.updateDepositPercent,
);
router.get("/empleados", empleadosController.listar);
router.post("/empleados", exigirNegocioActivo, empleadosController.crear);
router.patch("/empleados/:id", empleadosController.cambiarEstado);
router.put("/empleados/:id", empleadosController.editar);
router.delete("/empleados/:id", empleadosController.eliminar);

export { router as adminRoutes };
