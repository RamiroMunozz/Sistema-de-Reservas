import { Prisma } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { hashPassword } from "../../core/config/security.js";
import { ConflictError } from "../../core/errors/AppError.js";
import { violaUnicidadDe } from "../../core/errors/unicidad.js";
import { MENSAJE_CORREO_EN_USO } from "../auth/mensajes.js";
import type { AltaEmpleadoDTO } from "./empleados.dto.js";

// Lo único que sale de una cuenta de empleado: sin hash, rol, negocio ni sesiones (NEG-036).
const CAMPOS_DE_EMPLEADO = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  activo: true,
} satisfies Prisma.UserSelect;

export type Empleado = Prisma.UserGetPayload<{ select: typeof CAMPOS_DE_EMPLEADO }>;

// El negocio sale siempre del token del dueño: ningún método lo recibe del cliente.
export class EmpleadosService {
  // Activos e inactivos, del más antiguo al más nuevo.
  async listar(idNegocio: string): Promise<Empleado[]> {
    return prisma.user.findMany({
      where: { negocioId: idNegocio, role: "EMPLEADO" },
      select: CAMPOS_DE_EMPLEADO,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
  }

  // Crea una cuenta nueva sin abrir sesión. Nunca modifica una cuenta existente (NEG-035).
  async crear(idNegocio: string, idDueno: string, datos: AltaEmpleadoDTO): Promise<Empleado> {
    // Consulta previa: responde el 409 sin gastar en el hash.
    const existente = await prisma.user.findUnique({
      where: { email: datos.email },
      select: { id: true },
    });

    if (existente) {
      throw new ConflictError(MENSAJE_CORREO_EN_USO);
    }

    const empleado = await this.insertar(idNegocio, datos, await hashPassword(datos.password));

    // Sin correo, teléfono ni contraseña.
    console.info(`[EMPLEADOS] El dueño ${idDueno} creó la cuenta de empleado ${empleado.id}.`);
    return empleado;
  }

  private async insertar(
    idNegocio: string,
    datos: AltaEmpleadoDTO,
    passwordHash: string,
  ): Promise<Empleado> {
    try {
      return await prisma.user.create({
        data: {
          email: datos.email,
          passwordHash,
          firstName: datos.firstName,
          lastName: datos.lastName,
          phone: datos.phone,
          role: "EMPLEADO",
          negocioId: idNegocio,
        },
        select: CAMPOS_DE_EMPLEADO,
      });
    } catch (error) {
      // Otra alta ocupó el correo después de la consulta previa.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        violaUnicidadDe(error, "email")
      ) {
        throw new ConflictError(MENSAJE_CORREO_EN_USO);
      }
      throw error;
    }
  }
}
