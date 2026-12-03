import rateLimit from "express-rate-limit";
import { AppError } from "../errors/AppError.js";

const QUINCE_MINUTOS = 15 * 60 * 1000;

// Contador propio: las renovaciones de varias pestañas no gastan los intentos del ingreso (AUT-023).
export const limitadorRenovacion = rateLimit({
  windowMs: QUINCE_MINUTOS,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_req, _res, next) => {
    next(new AppError("Demasiados intentos. Probá de nuevo más tarde.", 429));
  },
});
