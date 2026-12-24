import { randomUUID } from "node:crypto";
import { BookingStatus, type Prisma } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { AppError, ConflictError, NotFoundError } from "../../core/errors/AppError.js";
import { horaDelNegocio } from "../../core/tiempo/horaNegocio.js";
import type { FilaHorario } from "../courts/horarios.js";
import type { PedidoBloqueoDTO } from "./bloqueo.dto.js";
import { conBloqueoDeCancha } from "./bloqueoCancha.js";
import {
  TOPE_TURNOS_POR_PEDIDO,
  clasificarCandidatos,
  expandirPedido,
  fechasDelPedido,
  ordenarOmitidos,
  type IntervaloOcupado,
  type TurnoCandidato,
  type TurnoOmitido,
} from "./bloqueos.js";
import { buscarBloqueoPropio } from "../negocios/pertenencia.js";
import { filtroOcupaTurno } from "./filtrosReserva.js";
import { liberarReservasVencidas } from "./vencimiento.js";

/** Respuesta de la vista previa del bloqueo de turnos (RES-042). */
export interface VistaPreviaBloqueo {
  aBloquear: number;
  omitidos: TurnoOmitido[];
}

/** Turno bloqueado por la creación (RES-043). */
export interface BloqueoCreado {
  id: string;
  idCancha: string;
  startTime: string;
  endTime: string;
}

/** Respuesta de la creación en lote del bloqueo de turnos (RES-043). */
export interface ResultadoBloqueo {
  serieId: string | null;
  creados: BloqueoCreado[];
  omitidos: TurnoOmitido[];
}

/** Respuesta de la liberación de bloqueos (RES-044). */
export interface ResultadoLiberacion {
  liberados: number;
}

interface BloqueoALiberar {
  id: string;
  courtId: string;
  startTime: Date;
  serieId: string | null;
}

interface CanchaDelPedido {
  id: string;
  negocioId: string;
  filas: FilaHorario[];
}

interface ResultadoDeCancha {
  creados: BloqueoCreado[];
  omitidos: TurnoOmitido[];
}

const SELECCION_DE_HORARIO = {
  dayOfWeek: true,
  openTime: true,
  closeTime: true,
  slotDurationMinutes: true,
} as const;

export class BloqueoService {
  /**
   * Vista previa del bloqueo (RES-042, D10): el resultado que tendría la creación, sin escribir nada. Las
   * PENDING vencidas se ignoran con `filtroOcupaTurno` en lugar de pasarlas a EXPIRED.
   */
  async vistaPrevia(idNegocio: string, pedido: PedidoBloqueoDTO): Promise<VistaPreviaBloqueo> {
    const canchas = await this.canchasDelPedido(idNegocio, pedido);
    this.verificarTope(canchas, pedido);
    const ahora = horaDelNegocio(new Date());
    const omitidos: TurnoOmitido[] = [];
    let aBloquear = 0;

    for (const cancha of canchas) {
      const clasificacion = await this.clasificarCancha(prisma, cancha.id, cancha.filas, pedido, ahora);
      aBloquear += clasificacion.libres.length;
      omitidos.push(...clasificacion.omitidos);
    }

    return { aBloquear, omitidos: ordenarOmitidos(omitidos) };
  }

  /**
   * Crea los bloqueos del pedido (RES-043, D10). Cada cancha es una transacción propia bajo el bloqueo de la
   * cancha, en orden de id; lo que se ocupó entre la vista previa y la creación queda en `omitidos`.
   */
  async crear(idNegocio: string, idUsuario: string, pedido: PedidoBloqueoDTO): Promise<ResultadoBloqueo> {
    const canchas = await this.canchasDelPedido(idNegocio, pedido);
    this.verificarTope(canchas, pedido);
    const serieId = pedido.repeticion.tipo === "NINGUNA" ? null : randomUUID();
    const creados: BloqueoCreado[] = [];
    const omitidos: TurnoOmitido[] = [];

    for (const cancha of canchas) {
      const resultado = await this.crearEnCancha(cancha, pedido, idUsuario, serieId);
      creados.push(...resultado.creados);
      omitidos.push(...resultado.omitidos);
    }

    const detalleSerie = creados.length > 0 && serieId ? `serie ${serieId}` : "sin serie";
    console.info(`[BLOQUEO] La cuenta ${idUsuario} creó ${creados.length} bloqueos (${detalleSerie}).`);

    creados.sort((a, b) => a.startTime.localeCompare(b.startTime) || a.idCancha.localeCompare(b.idCancha));
    return {
      serieId: creados.length > 0 ? serieId : null,
      creados,
      omitidos: ordenarOmitidos(omitidos),
    };
  }

  /** Libera un bloqueo futuro (RES-044, D11). Uno ajeno, inexistente o que no es un bloqueo responde 404. */
  async liberar(idNegocio: string, idUsuario: string, idBloqueo: string): Promise<ResultadoLiberacion> {
    const liberados = await this.liberarBajoBloqueo(idNegocio, idBloqueo, async (transaccion, bloqueo) =>
      this.borrar(transaccion, idNegocio, [bloqueo.id]),
    );
    console.info(`[BLOQUEO] La cuenta ${idUsuario} liberó el bloqueo ${idBloqueo} (${liberados}).`);
    return { liberados };
  }

  /**
   * Libera "esta y las siguientes" (RES-044, D12): el bloqueo indicado y los de su serie, de la misma cancha y la
   * misma hora de inicio, posteriores a él. Sin `serieId` libera solo el indicado.
   */
  async liberarSerie(idNegocio: string, idUsuario: string, idBloqueo: string): Promise<ResultadoLiberacion> {
    let serieDelBloqueo: string | null = null;
    const liberados = await this.liberarBajoBloqueo(idNegocio, idBloqueo, async (transaccion, bloqueo) => {
      serieDelBloqueo = bloqueo.serieId;
      if (!bloqueo.serieId) return this.borrar(transaccion, idNegocio, [bloqueo.id]);

      const delaSerie = await transaccion.booking.findMany({
        where: {
          negocioId: idNegocio,
          status: BookingStatus.BLOCKED,
          serieId: bloqueo.serieId,
          courtId: bloqueo.courtId,
          startTime: { gte: bloqueo.startTime },
        },
        select: { id: true, startTime: true },
      });
      const mismaHora = delaSerie.filter(
        (fila) =>
          fila.startTime.getUTCHours() === bloqueo.startTime.getUTCHours() &&
          fila.startTime.getUTCMinutes() === bloqueo.startTime.getUTCMinutes(),
      );
      return this.borrar(transaccion, idNegocio, mismaHora.map((fila) => fila.id));
    });
    const detalle = serieDelBloqueo ? `de la serie ${serieDelBloqueo} desde ${idBloqueo}` : `(sin serie) ${idBloqueo}`;
    console.info(`[BLOQUEO] La cuenta ${idUsuario} liberó ${liberados} bloqueos ${detalle}.`);
    return { liberados };
  }

  /**
   * Busca el bloqueo propio, toma el bloqueo de su cancha, lo relee (otra sesión pudo liberarlo: 404) y rechaza
   * con 409 el que ya empezó. Un bloqueo fuera del horario o en una cancha inactiva se libera igual (CAN-021).
   */
  private async liberarBajoBloqueo(
    idNegocio: string,
    idBloqueo: string,
    liberar: (transaccion: Prisma.TransactionClient, bloqueo: BloqueoALiberar) => Promise<number>,
  ): Promise<number> {
    const buscado = await buscarBloqueoPropio(idNegocio, idBloqueo);
    return conBloqueoDeCancha(buscado.courtId, async (transaccion) => {
      const bloqueo = await buscarBloqueoPropio(idNegocio, idBloqueo, undefined, transaccion);
      if (bloqueo.startTime <= horaDelNegocio(new Date())) {
        throw new ConflictError("El turno ya empezó y no se puede liberar.");
      }
      return liberar(transaccion, bloqueo);
    });
  }

  private async borrar(transaccion: Prisma.TransactionClient, idNegocio: string, ids: string[]): Promise<number> {
    const { count } = await transaccion.booking.deleteMany({
      where: { id: { in: ids }, negocioId: idNegocio, status: BookingStatus.BLOCKED },
    });
    return count;
  }

  /**
   * Busca las canchas del pedido por id y por negocio a la vez, en orden de id: una ajena responde igual que
   * una inexistente (NEG-010). Nada se escribe antes de validar todas.
   */
  private async canchasDelPedido(idNegocio: string, pedido: PedidoBloqueoDTO): Promise<CanchaDelPedido[]> {
    const ids = [...new Set(pedido.turnos.map((turno) => turno.idCancha))];
    const canchas = await prisma.court.findMany({
      where: { id: { in: ids }, complex: { negocioId: idNegocio } },
      select: {
        id: true,
        isActive: true,
        complex: { select: { negocioId: true } },
        schedules: { select: SELECCION_DE_HORARIO },
      },
      orderBy: { id: "asc" },
    });
    if (canchas.length !== ids.length) throw new NotFoundError("Cancha no encontrada");
    if (canchas.some((cancha) => !cancha.isActive)) throw new AppError("La cancha no está disponible.");

    return canchas.map((cancha) => ({
      id: cancha.id,
      negocioId: cancha.complex.negocioId,
      filas: cancha.schedules,
    }));
  }

  /** Aplica el tope de 200 turnos reales (existentes, de todas las canchas y fechas; RES-041). */
  private verificarTope(canchas: ReadonlyArray<CanchaDelPedido>, pedido: PedidoBloqueoDTO): void {
    const horarios = new Map(canchas.map((cancha) => [cancha.id, cancha.filas]));
    const { candidatos } = expandirPedido(fechasDelPedido(pedido.fecha, pedido.repeticion), pedido.turnos, horarios);
    if (candidatos.length > TOPE_TURNOS_POR_PEDIDO) {
      throw new AppError("El pedido no puede superar los 200 turnos.");
    }
  }

  private leerFilas(cliente: Pick<Prisma.TransactionClient, "courtSchedule">, idCancha: string): Promise<FilaHorario[]> {
    return cliente.courtSchedule.findMany({ where: { courtId: idCancha }, select: SELECCION_DE_HORARIO });
  }

  /** Reservas y bloqueos vigentes de la cancha que tocan el rango de los candidatos (como el `EXCLUDE`). */
  private async leerOcupados(
    cliente: Pick<Prisma.TransactionClient, "booking">,
    idCancha: string,
    candidatos: ReadonlyArray<TurnoCandidato>,
  ): Promise<IntervaloOcupado[]> {
    if (candidatos.length === 0) return [];
    const inicioMinimo = new Date(Math.min(...candidatos.map((candidato) => candidato.inicio.getTime())));
    const finMaximo = new Date(Math.max(...candidatos.map((candidato) => candidato.fin.getTime())));
    return cliente.booking.findMany({
      where: {
        courtId: idCancha,
        ...filtroOcupaTurno(new Date()),
        startTime: { lt: finMaximo },
        endTime: { gt: inicioMinimo },
      },
      select: { startTime: true, endTime: true, status: true },
    });
  }

  /** Expande y clasifica los turnos del pedido de UNA cancha: los libres y los omitidos (inexistentes incluidos). */
  private async clasificarCancha(
    cliente: Pick<Prisma.TransactionClient, "booking">,
    idCancha: string,
    filas: FilaHorario[],
    pedido: PedidoBloqueoDTO,
    ahora: Date,
  ): Promise<{ libres: TurnoCandidato[]; omitidos: TurnoOmitido[] }> {
    const turnos = pedido.turnos.filter((turno) => turno.idCancha === idCancha);
    const { candidatos, inexistentes } = expandirPedido(
      fechasDelPedido(pedido.fecha, pedido.repeticion),
      turnos,
      new Map([[idCancha, filas]]),
    );
    const ocupados = await this.leerOcupados(cliente, idCancha, candidatos);
    const { libres, omitidos } = clasificarCandidatos(candidatos, ocupados, ahora);
    return { libres, omitidos: [...inexistentes, ...omitidos] };
  }

  /**
   * Crea los bloqueos de una cancha. Si la base rechaza el solape (`ConflictError`, casi inalcanzable con el
   * bloqueo de la cancha tomado), reintenta una vez con recálculo; si vuelve a fallar no crea nada en esa
   * cancha y sus turnos libres se informan omitidos, nunca como 409 ni 500 (RES-043). Cualquier otro error
   * sube: la transacción de esa cancha ya se revirtió y las anteriores quedan escritas.
   */
  private async crearEnCancha(
    cancha: CanchaDelPedido,
    pedido: PedidoBloqueoDTO,
    idUsuario: string,
    serieId: string | null,
  ): Promise<ResultadoDeCancha> {
    for (let intento = 1; intento <= 2; intento++) {
      try {
        return await this.transaccionDeCancha(cancha, pedido, idUsuario, serieId);
      } catch (error) {
        if (!(error instanceof ConflictError)) throw error;
      }
    }

    const { libres, omitidos } = await this.clasificarCancha(
      prisma,
      cancha.id,
      await this.leerFilas(prisma, cancha.id),
      pedido,
      horaDelNegocio(new Date()),
    );
    // Si lo que ocupa el turno no aparece al releer, el motivo por defecto es una reserva.
    const sinExplicacion = libres.map(
      (turno): TurnoOmitido => ({
        idCancha: turno.idCancha,
        fecha: turno.fecha,
        horaInicio: turno.horaInicio,
        motivo: "OCUPADO_POR_RESERVA",
      }),
    );
    return { creados: [], omitidos: [...omitidos, ...sinExplicacion] };
  }

  private transaccionDeCancha(
    cancha: CanchaDelPedido,
    pedido: PedidoBloqueoDTO,
    idUsuario: string,
    serieId: string | null,
  ): Promise<ResultadoDeCancha> {
    return conBloqueoDeCancha(cancha.id, async (transaccion) => {
      await liberarReservasVencidas(transaccion, cancha.id);
      // El horario se relee bajo el bloqueo: un `PUT` de horarios toma el mismo y no debe quedar un bloqueo
      // fuera del horario recién guardado.
      const filas = await this.leerFilas(transaccion, cancha.id);
      const { libres, omitidos } = await this.clasificarCancha(
        transaccion,
        cancha.id,
        filas,
        pedido,
        horaDelNegocio(new Date()),
      );
      const bloqueos = libres.map((turno) => ({ id: randomUUID(), turno }));
      if (bloqueos.length > 0) {
        await transaccion.booking.createMany({
          data: bloqueos.map(({ id, turno }) => ({
            id,
            courtId: cancha.id,
            negocioId: cancha.negocioId,
            userId: idUsuario,
            startTime: turno.inicio,
            endTime: turno.fin,
            totalPrice: 0,
            status: BookingStatus.BLOCKED,
            nota: pedido.nota,
            serieId,
          })),
        });
      }
      return {
        creados: bloqueos.map(({ id, turno }) => ({
          id,
          idCancha: cancha.id,
          startTime: turno.inicio.toISOString(),
          endTime: turno.fin.toISOString(),
        })),
        omitidos,
      };
    });
  }
}
