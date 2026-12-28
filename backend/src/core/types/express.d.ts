import type { PermisoEmpleado } from "@prisma/client";
import type { JwtPayload } from "../config/security.js";
import type { NegocioPublico } from "../../modules/negocios/negocio.service.js";

declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      /** Accesos del empleado, leídos en este pedido. Los demás roles no los tienen. */
      permisos?: readonly PermisoEmpleado[];
      /** Estado del negocio del personal (dueño o empleado), leído en este pedido. */
      negocioSuspendido?: boolean;
      idNegocio?: string;
      negocio?: NegocioPublico;
    }
  }
}
