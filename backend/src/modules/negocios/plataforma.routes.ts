import { Router } from "express";
import { authenticate } from "../../core/middlewares/auth.js";
import { requireRole } from "../../core/middlewares/role.middleware.js";
import { NegocioController } from "./negocio.controller.js";
import { PlataformaController } from "./plataforma.controller.js";

const router = Router();
const controller = new NegocioController();
const plataformaController = new PlataformaController();

// Rutas de la plataforma: solo el SUPER_ADMIN (NEG-005).
router.use(authenticate, requireRole(["SUPER_ADMIN"]));

router.get("/negocios", plataformaController.listar);
router.post("/negocios", controller.crear);

export { router as plataformaRoutes };
