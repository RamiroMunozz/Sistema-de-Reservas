import { Router, type ErrorRequestHandler } from "express";
import { limitadorAutenticacion } from "../../core/middlewares/limitadorAutenticacion.js";
import { limitadorRenovacion } from "../../core/middlewares/limitadorRenovacion.js";
import { AuthController } from "./auth.controller.js";

const router = Router();
const controller = new AuthController();

router.post("/register", limitadorAutenticacion, controller.register);
router.post("/login", limitadorAutenticacion, controller.login);
router.post("/refresh", limitadorRenovacion, controller.refresh);
router.post("/logout", controller.logout);

// La misma tolerancia de Express para la ruta: con o sin barra final, sin distinguir mayúsculas.
const RUTA_DE_CIERRE = /^\/logout\/?$/i;

// Un cuerpo que el parser global rechaza (error de body-parser, con `type`) no impide cerrar (AUT-022).
const absorberCuerpoInvalidoEnLogout: ErrorRequestHandler = (err, req, res, next) => {
  const { type } = err as { type?: unknown };
  if (req.method === "POST" && RUTA_DE_CIERRE.test(req.path) && typeof type === "string") {
    res.status(204).end();
    return;
  }
  next(err);
};

// El parser corre antes del router, y ante un error Express saltea los routers: el manejador va a
// continuación del router, en el mismo montaje, y no dentro de él.
export const authRoutes = [router, absorberCuerpoInvalidoEnLogout];
