import { Router } from "express";
import { authenticate } from "../../core/middlewares/auth.js";
import { PerfilController } from "./perfil.controller.js";

const router = Router();
const controller = new PerfilController();

// El perfil es propio: vale para los tres roles, sin `requireRole`.
router.use(authenticate);

router.get("/", controller.obtener);

export { router as perfilRoutes };
