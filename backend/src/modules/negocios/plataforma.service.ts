import { Prisma, RefundReason } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { NotFoundError } from "../../core/errors/AppError.js";
import { filtroTurnoPorJugar } from "../bookings/filtrosReserva.js";
import { ConexionMercadoPagoService } from "../mercadopago/conexionMercadoPago.service.js";
import type { DevolucionesPendientes, NegocioDePlataforma } from "./plataforma.dto.js";

const MENSAJE_NEGOCIO_NO_ENCONTRADO = "Negocio no encontrado.";

// Solo lo que la respuesta necesita: nunca filas completas.
const seleccionar = (ahora: Date) =>
  ({
    id: true,
    nombre: true,
    slug: true,
    activo: true,
    createdAt: true,
    usuarios: {
      where: { OR: [{ role: "DUENO" }, { role: "EMPLEADO", activo: true, eliminadoEn: null }] },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true, role: true },
    },
    complejos: { select: { _count: { select: { courts: { where: { isActive: true } } } } } },
    _count: { select: { reservas: { where: filtroTurnoPorJugar(ahora) } } },
  }) satisfies Prisma.NegocioSelect;

type FilaDeNegocio = Prisma.NegocioGetPayload<{ select: ReturnType<typeof seleccionar> }>;

// Se arma campo por campo para que no salga un dato no previsto.
const armar = (
  fila: FilaDeNegocio,
  mercadoPagoConectado: boolean,
  devoluciones: DevolucionesPendientes,
): NegocioDePlataforma => {
  const dueno = fila.usuarios.find((usuario) => usuario.role === "DUENO");

  return {
    id: fila.id,
    nombre: fila.nombre,
    slug: fila.slug,
    activo: fila.activo,
    createdAt: fila.createdAt.toISOString(),
    dueno: dueno
      ? {
          id: dueno.id,
          firstName: dueno.firstName,
          lastName: dueno.lastName,
          email: dueno.email,
          phone: dueno.phone,
        }
      : null,
    canchasActivas: fila.complejos.reduce((total, complejo) => total + complejo._count.courts, 0),
    proximasReservas: fila._count.reservas,
    mercadoPagoConectado,
    empleadosActivos: fila.usuarios
      .filter((usuario) => usuario.role === "EMPLEADO")
      .map(({ id, firstName, lastName, email }) => ({ id, firstName, lastName, email })),
    devoluciones,
  };
};

// Pagos con devolución pendiente (PAG-023), contados por pago. Solo a criterio del canchero es la de
// OWNER_DISCRETION: cualquier otro motivo, incluso uno nuevo, cuenta como obligatoria.
const contarDevoluciones = async (
  idsNegocios: string[],
): Promise<Map<string, DevolucionesPendientes>> => {
  const pagos = await prisma.bookingPayment.findMany({
    where: {
      refundedAt: null,
      refundReason: { not: null },
      booking: { negocioId: { in: idsNegocios } },
    },
    select: { refundReason: true, booking: { select: { negocioId: true } } },
  });
  const porNegocio = new Map<string, DevolucionesPendientes>();

  for (const { refundReason, booking } of pagos) {
    const cuenta = porNegocio.get(booking.negocioId) ?? { obligatorias: 0, aCriterio: 0 };
    if (refundReason === RefundReason.OWNER_DISCRETION) {
      cuenta.aCriterio += 1;
    } else {
      cuenta.obligatorias += 1;
    }
    porNegocio.set(booking.negocioId, cuenta);
  }

  return porNegocio;
};

export class PlataformaService {
  constructor(private readonly conexiones = new ConexionMercadoPagoService()) {}

  // Todos los negocios, sin paginar: son pocos y el buscador trabaja en el navegador (NEG-042).
  async listar(): Promise<NegocioDePlataforma[]> {
    return this.leer();
  }

  async obtener(idNegocio: string): Promise<NegocioDePlataforma> {
    const [negocio] = await this.leer({ id: idNegocio });

    if (!negocio) {
      throw new NotFoundError(MENSAJE_NEGOCIO_NO_ENCONTRADO);
    }

    return negocio;
  }

  // La cantidad de consultas no depende de la cantidad de negocios.
  private async leer(where?: Prisma.NegocioWhereInput): Promise<NegocioDePlataforma[]> {
    const filas = await prisma.negocio.findMany({
      where,
      orderBy: [{ nombre: "asc" }, { id: "asc" }],
      select: seleccionar(new Date()),
    });
    const ids = filas.map((fila) => fila.id);
    const [conectados, devoluciones] = await Promise.all([
      this.conexiones.negociosConectados(ids),
      contarDevoluciones(ids),
    ]);

    return filas.map((fila) =>
      armar(fila, conectados.has(fila.id), devoluciones.get(fila.id) ?? { obligatorias: 0, aCriterio: 0 }),
    );
  }
}
