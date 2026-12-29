import { Prisma } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { NotFoundError } from "../../core/errors/AppError.js";
import { ConexionMercadoPagoService } from "../mercadopago/conexionMercadoPago.service.js";
import type { NegocioDePlataforma } from "./plataforma.dto.js";

const MENSAJE_NEGOCIO_NO_ENCONTRADO = "Negocio no encontrado.";

// Solo lo que la respuesta necesita: nunca filas completas.
const SELECCION = {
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
} satisfies Prisma.NegocioSelect;

type FilaDeNegocio = Prisma.NegocioGetPayload<{ select: typeof SELECCION }>;

// Se arma campo por campo para que no salga un dato no previsto.
const armar = (fila: FilaDeNegocio, mercadoPagoConectado: boolean): NegocioDePlataforma => {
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
    mercadoPagoConectado,
    empleadosActivos: fila.usuarios
      .filter((usuario) => usuario.role === "EMPLEADO")
      .map(({ id, firstName, lastName, email }) => ({ id, firstName, lastName, email })),
  };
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
      select: SELECCION,
    });
    const conectados = await this.conexiones.negociosConectados(filas.map((fila) => fila.id));

    return filas.map((fila) => armar(fila, conectados.has(fila.id)));
  }
}
