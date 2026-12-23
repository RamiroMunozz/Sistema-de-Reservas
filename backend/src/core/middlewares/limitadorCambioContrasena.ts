import rateLimit from "express-rate-limit";
import { AppError } from "../errors/AppError.js";

const QUINCE_MINUTOS = 15 * 60 * 1000;

// Contador propio y por usuario: cambiar de dirección o de sesión no da más intentos (AUT-036).
export const limitadorCambioContrasena = rateLimit({
  windowMs: QUINCE_MINUTOS,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    // Va siempre después de `authenticate`. Sin usuario no se recurre a la IP: un contador
    // compartido por un error de montaje pasaría inadvertido.
    if (!req.user) {
      throw new Error("El límite por usuario exige una sesión autenticada.");
    }
    return req.user.userId;
  },
  handler: (_req, _res, next) => {
    next(new AppError("Demasiados intentos. Probá de nuevo más tarde.", 429));
  },
});
