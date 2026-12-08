import { Prisma, type Complex, type Court, type Negocio } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { instanteDesdeHoraDelNegocio } from "../../core/tiempo/horaNegocio.js";
import { filtroNoVencida, filtroReservaFutura } from "../bookings/filtrosReserva.js";
import {
  buscarCanchaPropia,
  buscarComplejoPropio,
  traducirNoEncontrado,
} from "../negocios/pertenencia.js";
import {
  CreateCourtDTO,
  UpdateCourtDTO,
  MetricsQueryDTO,
  PorcentajeSenaDTO,
  CambioPoliticaCobroDTO,
} from "./admin.dto.js";

const MENSAJE_NEGOCIO_NO_ENCONTRADO = "Negocio no encontrado.";

export type RespuestaPoliticaCobro = Pick<Negocio, "politicaCobro">;

export type CanchaDelPanel = Court & { reservasFuturas: number };

export type ComplejoDelPanel = Pick<Complex, "id" | "name" | "address" | "depositPercent"> & {
  courts: CanchaDelPanel[];
};

export class AdminService {
  async createCourt(idNegocio: string, dto: CreateCourtDTO) {
    // Un complejo de otro negocio responde igual que uno inexistente (NEG-007).
    await buscarComplejoPropio(idNegocio, dto.complexId, "El complejo especificado no existe");

    return prisma.court.create({
      data: {
        complexId: dto.complexId,
        name: dto.name,
        sport: dto.sport,
        surface: dto.surface,
        pricePerSlot: dto.pricePerSlot,
        isIndoor: dto.isIndoor,
        isActive: dto.isActive,
      },
    });
  }

  async updateCourt(idNegocio: string, id: string, dto: UpdateCourtDTO) {
    await buscarCanchaPropia(idNegocio, id);

    // Un complexId nuevo debe ser de este negocio: la cancha nunca cambia de negocio (W1 de T-2.11),
    // y uno ajeno responde igual que uno inexistente.
    if (dto.complexId !== undefined) {
      await buscarComplejoPropio(idNegocio, dto.complexId, "El complejo especificado no existe");
    }

    // La escritura también filtra por negocio, por si la cancha cambia después de la lectura (NEG-010).
    return traducirNoEncontrado(
      () => prisma.court.update({ where: { id, complex: { negocioId: idNegocio } }, data: dto }),
      "Cancha no encontrada",
    );
  }

  // El panel ve también las canchas inactivas, cada una con sus reservas futuras (CAN-016).
  async listarComplejos(idNegocio: string): Promise<ComplejoDelPanel[]> {
    const ahora = new Date();
    const complejos = await prisma.complex.findMany({
      where: { negocioId: idNegocio },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        address: true,
        depositPercent: true,
        courts: {
          orderBy: { name: "asc" },
          include: {
            _count: {
              select: {
                bookings: { where: { negocioId: idNegocio, ...filtroReservaFutura(ahora) } },
              },
            },
          },
        },
      },
    });

    return complejos.map((complejo) => ({
      ...complejo,
      courts: complejo.courts.map(({ _count, ...cancha }) => ({
        ...cancha,
        reservasFuturas: _count.bookings,
      })),
    }));
  }

  async getDepositPercent(idNegocio: string, id: string) {
    const complejo = await buscarComplejoPropio(idNegocio, id);

    return { id: complejo.id, depositPercent: complejo.depositPercent };
  }

  async updateDepositPercent(idNegocio: string, id: string, dto: PorcentajeSenaDTO) {
    await buscarComplejoPropio(idNegocio, id);

    // El valor nuevo solo afecta a las reservas que se creen después (PAG-022).
    return traducirNoEncontrado(
      () =>
        prisma.complex.update({
          where: { id, negocioId: idNegocio },
          data: { depositPercent: dto.depositPercent },
          select: { id: true, depositPercent: true },
        }),
      "Complejo no encontrado",
    );
  }

  // El negocio sale del token del dueño: no hay otro identificador que verificar (ADM-023).
  async obtenerPoliticaCobro(idNegocio: string): Promise<RespuestaPoliticaCobro> {
    return traducirNoEncontrado(
      () =>
        prisma.negocio.findUniqueOrThrow({
          where: { id: idNegocio },
          select: { politicaCobro: true },
        }),
      MENSAJE_NEGOCIO_NO_ENCONTRADO,
    );
  }

  // No consulta la conexión de Mercado Pago ni toca las reservas ya creadas (NEG-024).
  async cambiarPoliticaCobro(
    idNegocio: string,
    dto: CambioPoliticaCobroDTO,
  ): Promise<RespuestaPoliticaCobro> {
    return traducirNoEncontrado(
      () =>
        prisma.negocio.update({
          where: { id: idNegocio },
          data: { politicaCobro: dto.politicaCobro },
          select: { politicaCobro: true },
        }),
      MENSAJE_NEGOCIO_NO_ENCONTRADO,
    );
  }

  async getMetrics(idNegocio: string, dto: MetricsQueryDTO) {
    // createdAt es un instante real; el período son fechas del negocio (ADM-004).
    const start = instanteDesdeHoraDelNegocio(new Date(`${dto.startDate}T00:00:00.000Z`));
    const end = instanteDesdeHoraDelNegocio(new Date(`${dto.endDate}T23:59:59.999Z`));

    const bookings = await prisma.booking.findMany({
      where: {
        negocioId: idNegocio,
        createdAt: { gte: start, lte: end },
        ...filtroNoVencida(new Date()),
      },
      include: {
        court: {
          select: { name: true, sport: true },
        },
        // Pagos que efectivamente cuentan: válidos y sin reembolso
        payments: {
          where: { isValid: true, refundedAt: null },
          select: { amount: true },
        },
      },
    });

    const totalBookings = bookings.length;
    const confirmedBookings = bookings.filter(
      (b) => b.status === "CONFIRMED",
    );
    const cancelledBookings = bookings.filter(
      (b) => b.status === "CANCELLED",
    );

    // Un invitado (con seña) aporta lo cobrado online; una reserva con cuenta, su
    // precio total hasta que exista la política de cobro.
    const totalRevenue = confirmedBookings
      .reduce(
        (acc, b) =>
          b.depositAmount === null
            ? acc.plus(b.totalPrice)
            : b.payments.reduce((suma, pago) => suma.plus(pago.amount), acc),
        new Prisma.Decimal(0),
      )
      .toNumber();

    return {
      period: {
        from: dto.startDate,
        to: dto.endDate,
      },
      summary: {
        totalBookings,
        confirmedCount: confirmedBookings.length,
        cancelledCount: cancelledBookings.length,
        totalRevenueARS: totalRevenue,
      },
      details: bookings.map((b) => ({
        id: b.id,
        court: b.court.name,
        sport: b.court.sport,
        status: b.status,
        price: b.totalPrice.toNumber(),
        startTime: b.startTime,
      })),
    };
  }
}
