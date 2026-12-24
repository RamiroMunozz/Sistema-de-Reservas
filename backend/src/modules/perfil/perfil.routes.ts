import { Router } from "express";
import { authenticate } from "../../core/middlewares/auth.js";
import { limitadorCambioContrasena } from "../../core/middlewares/limitadorCambioContrasena.js";
import { PerfilController } from "./perfil.controller.js";

const router = Router();
const controller = new PerfilController();

// El perfil es propio: vale para todos los roles, sin `requireRole`.
router.use(authenticate);

router.get("/", controller.obtener);
router.patch("/", controller.editar);
router.put("/contrasena", limitadorCambioContrasena, controller.cambiarContrasena);

export { router as perfilRoutes };
