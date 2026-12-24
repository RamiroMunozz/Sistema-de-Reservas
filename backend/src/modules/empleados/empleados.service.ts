import { Prisma } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { hashPassword } from "../../core/config/security.js";
import { ConflictError, NotFoundError } from "../../core/errors/AppError.js";
import { violaUnicidadDe } from "../../core/errors/unicidad.js";
import { MENSAJE_CORREO_EN_USO } from "../auth/mensajes.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "../auth/sesion.service.js";
import type { AltaEmpleadoDTO } from "./empleados.dto.js";

// Lo único que sale de una cuenta de empleado: sin hash, rol, negocio ni sesiones (NEG-036).
const CAMPOS_DE_EMPLEADO = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  activo: true,
  permisos: true,
} satisfies Prisma.UserSelect;

export type Empleado = Prisma.UserGetPayload<{ select: typeof CAMPOS_DE_EMPLEADO }>;

// El negocio sale siempre del token del dueño: ningún método lo recibe del cliente.
export class EmpleadosService {
  constructor(private readonly sesionService = new SesionService()) {}

  // Activos e inactivos, del más antiguo al más nuevo. Las cuentas eliminadas no se listan (NEG-040).
  async listar(idNegocio: string): Promise<Empleado[]> {
    return prisma.user.findMany({
      where: { negocioId: idNegocio, role: "EMPLEADO", eliminadoEn: null },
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

  /**
   * Desactiva o reactiva a un empleado propio; al desactivar cierra sus sesiones, todo o nada
   * (NEG-037). Repetir el estado no escribe. Reactivar no revive sesiones.
   */
  async cambiarEstado(
    idNegocio: string,
    idDueno: string,
    id: string,
    activo: boolean,
  ): Promise<Empleado> {
    const { empleado, sesionesCerradas } = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL lock_timeout = '5s'`;
      // Id, negocio y rol en la misma consulta: una cuenta ajena no se bloquea ni se revela (NEG-038).
      // La fila del usuario va siempre antes que sus sesiones.
      const [actual] = await tx.$queryRaw<{ activo: boolean }[]>`
        SELECT activo FROM users
        WHERE id = ${id}::uuid AND negocio_id = ${idNegocio}::uuid AND role = 'EMPLEADO'
        FOR NO KEY UPDATE`;
      if (!actual) {
        throw new NotFoundError("Empleado no encontrado.");
      }

      // Las escrituras y lecturas siguientes repiten las tres condiciones: no dependen de la anterior.
      const where = { id, negocioId: idNegocio, role: "EMPLEADO" } satisfies Prisma.UserWhereUniqueInput;
      // `null`: ya estaba en el estado pedido y no hay nada que escribir ni registrar.
      let sesionesCerradas: number | null = null;
      if (actual.activo !== activo) {
        await tx.user.update({ where, data: { activo }, select: { id: true } });
        sesionesCerradas = activo ? 0 : await this.sesionService.cerrarTodas(tx, id);
      }

      const empleado = await tx.user.findUniqueOrThrow({
        where,
        select: CAMPOS_DE_EMPLEADO,
      });
      return { empleado, sesionesCerradas };
    }, OPCIONES_DE_TRANSACCION);

    // Después de confirmar y sin datos personales.
    if (sesionesCerradas !== null) {
      console.info(
        `[EMPLEADOS] El dueño ${idDueno} ${activo ? "reactivó" : "desactivó"} la cuenta de empleado ${id}. Sesiones cerradas: ${sesionesCerradas}.`,
      );
    }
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
          permisos: datos.permisos,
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
