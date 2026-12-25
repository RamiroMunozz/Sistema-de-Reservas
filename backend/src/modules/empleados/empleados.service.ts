import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { hashPassword } from "../../core/config/security.js";
import { ConflictError, NotFoundError } from "../../core/errors/AppError.js";
import { violaUnicidadDe } from "../../core/errors/unicidad.js";
import { MENSAJE_CORREO_EN_USO } from "../auth/mensajes.js";
import { OPCIONES_DE_TRANSACCION, SesionService } from "../auth/sesion.service.js";
import type { AltaEmpleadoDTO, EdicionEmpleadoDTO } from "./empleados.dto.js";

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

const MENSAJE_EMPLEADO_NO_ENCONTRADO = "Empleado no encontrado.";

// No es un hash: ninguna contraseña coincide con ella.
const CONTRASENA_INUTILIZABLE = "!";

export type Empleado = Prisma.UserGetPayload<{ select: typeof CAMPOS_DE_EMPLEADO }>;

// Las condiciones que hacen propio y vigente a un empleado: se repiten en cada lectura y escritura.
const empleadoPropio = (idNegocio: string, id: string) =>
  ({
    id,
    negocioId: idNegocio,
    role: "EMPLEADO",
    eliminadoEn: null,
  }) satisfies Prisma.UserWhereUniqueInput;

/**
 * Bloquea la fila de un empleado propio y no eliminado hasta el fin de la transacción y devuelve su
 * estado. Id, negocio y rol van en la misma consulta: una cuenta ajena no se bloquea ni se revela
 * (NEG-038). La fila del usuario va siempre antes que sus sesiones.
 */
const bloquearEmpleado = async (
  tx: Prisma.TransactionClient,
  idNegocio: string,
  id: string,
  bloqueo: Prisma.Sql,
): Promise<{ activo: boolean }> => {
  await tx.$executeRaw`SET LOCAL lock_timeout = '5s'`;
  const [actual] = await tx.$queryRaw<{ activo: boolean }[]>`
    SELECT activo FROM users
    WHERE id = ${id}::uuid AND negocio_id = ${idNegocio}::uuid AND role = 'EMPLEADO'
      AND eliminado_en IS NULL
    ${bloqueo}`;
  if (!actual) {
    throw new NotFoundError(MENSAJE_EMPLEADO_NO_ENCONTRADO);
  }
  return actual;
};

// Qué cambia de la cuenta y cómo se nombra en el registro: solo campos, nunca valores.
const calcularCambios = (
  actual: Empleado,
  datos: EdicionEmpleadoDTO,
  passwordHash: string | undefined,
): { data: Prisma.UserUpdateInput; campos: string[] } => {
  const data: Prisma.UserUpdateInput = {};
  const campos: string[] = [];
  if (datos.firstName !== actual.firstName) {
    data.firstName = datos.firstName;
    campos.push("nombre");
  }
  if (datos.lastName !== actual.lastName) {
    data.lastName = datos.lastName;
    campos.push("apellido");
  }
  if (datos.email !== actual.email) {
    data.email = datos.email;
    campos.push("correo");
  }
  if (datos.phone !== actual.phone) {
    data.phone = datos.phone;
    campos.push("teléfono");
  }
  // Las dos listas están en el orden de AUT-042: se comparan posición por posición.
  if (datos.permisos.join() !== actual.permisos.join()) {
    data.permisos = datos.permisos;
    campos.push("accesos");
  }
  // La contraseña enviada no se compara con la actual: siempre cuenta como cambio.
  if (passwordHash !== undefined) {
    data.passwordHash = passwordHash;
    campos.push("contraseña");
  }
  return { data, campos };
};

// Otra cuenta ocupó el correo después de la consulta previa.
const traducirCorreoEnUso = (error: unknown): unknown =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === "P2002" &&
  violaUnicidadDe(error, "email")
    ? new ConflictError(MENSAJE_CORREO_EN_USO)
    : error;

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
   * Edita a un empleado propio, activo o desactivado, todo o nada (NEG-039). Sin cambios no escribe.
   * Solo una contraseña enviada cierra sus sesiones; los accesos rigen desde su siguiente pedido.
   */
  async editar(
    idNegocio: string,
    idDueno: string,
    id: string,
    datos: EdicionEmpleadoDTO,
  ): Promise<Empleado> {
    const where = empleadoPropio(idNegocio, id);
    // Consultas previas: responden sin gastar en el hash. El 404 va antes que el 409, así un correo
    // en uso no revela nada sobre una cuenta ajena.
    if (!(await prisma.user.findFirst({ where, select: { id: true } }))) {
      throw new NotFoundError(MENSAJE_EMPLEADO_NO_ENCONTRADO);
    }
    if (await prisma.user.findFirst({ where: { email: datos.email, NOT: { id } }, select: { id: true } })) {
      throw new ConflictError(MENSAJE_CORREO_EN_USO);
    }
    // Fuera de la transacción: el hash es lento y no debe retener el bloqueo.
    const passwordHash = datos.password ? await hashPassword(datos.password) : undefined;

    let resultado: { empleado: Empleado; campos: string[]; sesionesCerradas: number };
    try {
      resultado = await prisma.$transaction(async (tx) => {
        // `FOR UPDATE` porque puede cambiar `email`, que tiene índice único.
        await bloquearEmpleado(tx, idNegocio, id, Prisma.sql`FOR UPDATE`);
        const actual = await tx.user.findUniqueOrThrow({ where, select: CAMPOS_DE_EMPLEADO });
        const { data, campos } = calcularCambios(actual, datos, passwordHash);
        if (campos.length === 0) {
          return { empleado: actual, campos, sesionesCerradas: 0 };
        }
        const empleado = await tx.user.update({ where, data, select: CAMPOS_DE_EMPLEADO });
        const sesionesCerradas =
          passwordHash === undefined ? 0 : await this.sesionService.cerrarTodas(tx, id);
        return { empleado, campos, sesionesCerradas };
      }, OPCIONES_DE_TRANSACCION);
    } catch (error) {
      throw traducirCorreoEnUso(error);
    }

    // Después de confirmar y sin datos personales.
    if (resultado.campos.length > 0) {
      console.info(
        `[EMPLEADOS] El dueño ${idDueno} editó la cuenta de empleado ${id}. Cambios: ${resultado.campos.join(", ")}. Sesiones cerradas: ${resultado.sesionesCerradas}.`,
      );
    }
    return resultado.empleado;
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
      const actual = await bloquearEmpleado(tx, idNegocio, id, Prisma.sql`FOR NO KEY UPDATE`);

      // Las escrituras y lecturas siguientes repiten las condiciones: no dependen de la anterior.
      const where = empleadoPropio(idNegocio, id);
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

  /**
   * Elimina la cuenta de un empleado propio, activo o desactivado, todo o nada (NEG-040). La fila no
   * se borra: se anonimiza, así las reservas y los bloqueos siguen mostrando quién los cargó.
   */
  async eliminar(idNegocio: string, idDueno: string, id: string): Promise<void> {
    const sesionesCerradas = await prisma.$transaction(async (tx) => {
      // `FOR UPDATE` porque cambia `email`, que tiene índice único.
      await bloquearEmpleado(tx, idNegocio, id, Prisma.sql`FOR UPDATE`);
      await tx.user.update({
        where: empleadoPropio(idNegocio, id),
        data: {
          eliminadoEn: new Date(),
          activo: false,
          permisos: [],
          phone: null,
          passwordHash: CONTRASENA_INUTILIZABLE,
          // `.invalid` no recibe correo. Al azar: nadie puede registrarlo antes y trabar la baja.
          email: `eliminado-${randomUUID()}@cuenta.invalid`,
        },
        select: { id: true },
      });
      return this.sesionService.cerrarTodas(tx, id);
    }, OPCIONES_DE_TRANSACCION);

    // Después de confirmar y sin datos personales.
    console.info(
      `[EMPLEADOS] El dueño ${idDueno} eliminó la cuenta de empleado ${id}. Sesiones cerradas: ${sesionesCerradas}.`,
    );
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
      throw traducirCorreoEnUso(error);
    }
  }
}
