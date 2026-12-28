import { Request, Response, NextFunction } from "express";
import { esRolDelPersonal, verifyAccessToken, type JwtPayload } from "../config/security.js";
import { confirmarPersonal } from "../../modules/auth/estadoPersonal.js";
import { MENSAJE_SESION_INVALIDA } from "../../modules/auth/mensajes.js";

export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ message: "Token no proporcionado o inválido." });
    return;
  }

  const token = authHeader.split(" ")[1];

  let usuario: JwtPayload;
  try {
    usuario = verifyAccessToken(token);
  } catch {
    res.status(401).json({ message: "Token inválido o expirado." });
    return;
  }

  // Solo el personal se confirma en la base: los demás roles siguen en el mismo turno (AUT-039).
  if (esRolDelPersonal(usuario.role) && "negocioId" in usuario) {
    try {
      const personal = await confirmarPersonal(usuario);
      if (personal === null) {
        res.status(401).json({ message: MENSAJE_SESION_INVALIDA });
        return;
      }
      // Fuera de `req.user`: no viajan en el token, así un cambio rige desde el pedido siguiente.
      if (usuario.role === "EMPLEADO") {
        req.permisos = personal.permisos;
      }
      req.negocioSuspendido = !personal.negocioActivo;
    } catch (error) {
      // Sin poder confirmar la cuenta nadie pasa: 500, no 401, para no cerrar la sesión por una caída.
      next(error);
      return;
    }
  }

  // Asignar el usuario confirmado a req.user
  req.user = usuario;
  next();
};
