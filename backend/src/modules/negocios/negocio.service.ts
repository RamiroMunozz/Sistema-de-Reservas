import { Prisma, type PoliticaCobro } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { hashPassword } from "../../core/config/security.js";
import { ConflictError, NotFoundError } from "../../core/errors/AppError.js";
import { violaUnicidadDe } from "../../core/errors/unicidad.js";
import { MENSAJE_CORREO_EN_USO } from "../auth/mensajes.js";
import { conBloqueoDeSlugs, descartarExcedentes, slugOcupadoPorOtro } from "./direcciones.js";
import type { AltaNegocioDTO, EdicionNegocioDTO } from "./negocio.dto.js";
import { temaDeLaBase, type TemaNegocio } from "./tema.js";

const MENSAJE_SLUG_EN_USO = "El slug ya está en uso.";
// El cambio del dueño usa su propio mensaje y no revela si la dirección es vigente o anterior (NEG-027).
const MENSAJE_DIRECCION_EN_USO = "Esa dirección ya está en uso.";
const MENSAJE_NEGOCIO_NO_ENCONTRADO = "Negocio no encontrado.";

export interface NegocioPublico {
  id: string;
  nombre: string;
  slug: string;
  politicaCobro: PoliticaCobro;
  tema: TemaNegocio;
}

// Lo que el dueño ve de su negocio: sin id, estado, política, datos del dueño ni Mercado Pago (ADM-052).
export interface NegocioDelDueno {
  nombre: string;
  slug: string;
  tema: TemaNegocio;
  // De la más antigua a la más reciente.
  direccionesAnteriores: string[];
  // El panel muestra con esto el aviso de suspensión; `activo` no se expone (ADM-052).
  suspendido: boolean;
}

const leerNegocioDelDueno = async (
  cliente: Prisma.TransactionClient | typeof prisma,
  idNegocio: string,
): Promise<NegocioDelDueno> => {
  const negocio = await cliente.negocio.findUnique({
    where: { id: idNegocio },
    select: {
      nombre: true,
      slug: true,
      tema: true,
      activo: true,
      direccionesAnteriores: {
        select: { slug: true },
        orderBy: [{ createdAt: "asc" }, { slug: "asc" }],
      },
    },
  });

  if (!negocio) {
    throw new NotFoundError(MENSAJE_NEGOCIO_NO_ENCONTRADO);
  }

  return {
    nombre: negocio.nombre,
    slug: negocio.slug,
    tema: temaDeLaBase(negocio.tema),
    direccionesAnteriores: negocio.direccionesAnteriores.map((direccion) => direccion.slug),
    suspendido: !negocio.activo,
  };
};

export class NegocioService {
  // El negocio sale siempre del token del dueño: este método nunca recibe un identificador del cliente.
  async obtenerDelDueno(idNegocio: string): Promise<NegocioDelDueno> {
    return leerNegocioDelDueno(prisma, idNegocio);
  }

  // Cambia el nombre y la dirección del negocio del dueño. Toda la operación va bajo el bloqueo de slugs y en
  // una transacción: si algo falla no queda nada a medias (NEG-026, NEG-027).
  async editarDelDueno(idNegocio: string, dto: EdicionNegocioDTO): Promise<NegocioDelDueno> {
    try {
      return await conBloqueoDeSlugs(async (tx) => {
        // Instante real del cambio, tomado después del bloqueo para que el orden de las direcciones sea el de aplicación.
        const ahora = new Date();
        const actual = await tx.negocio.findUnique({
          where: { id: idNegocio },
          select: { nombre: true, slug: true, direccionesAnteriores: { select: { slug: true } } },
        });

        if (!actual) {
          throw new NotFoundError(MENSAJE_NEGOCIO_NO_ENCONTRADO);
        }

        const nuevoSlug = dto.slug !== undefined && dto.slug !== actual.slug ? dto.slug : null;
        // Volver a una dirección anterior propia la reactiva: no compite con otros negocios (NEG-026).
        const esReactivacion =
          nuevoSlug !== null && actual.direccionesAnteriores.some((direccion) => direccion.slug === nuevoSlug);

        if (
          nuevoSlug !== null &&
          !esReactivacion &&
          (await slugOcupadoPorOtro(tx, nuevoSlug, idNegocio))
        ) {
          throw new ConflictError(MENSAJE_DIRECCION_EN_USO);
        }

        // Se libera la dirección antes de escribirla como vigente (índice único de direcciones anteriores).
        if (esReactivacion && nuevoSlug !== null) {
          await tx.direccionAnteriorNegocio.delete({ where: { slug: nuevoSlug } });
        }

        if (nuevoSlug !== null || dto.nombre !== undefined) {
          await tx.negocio.update({
            where: { id: idNegocio },
            data: {
              ...(dto.nombre !== undefined ? { nombre: dto.nombre } : {}),
              ...(nuevoSlug !== null ? { slug: nuevoSlug } : {}),
            },
          });
        }

        if (nuevoSlug !== null) {
          await tx.direccionAnteriorNegocio.create({
            data: { negocioId: idNegocio, slug: actual.slug, createdAt: ahora },
          });

          // Reactivar no cambia la cantidad: solo un cambio a una dirección nueva puede superar el tope.
          if (!esReactivacion) {
            await descartarExcedentes(tx, idNegocio);
          }
        }

        return leerNegocioDelDueno(tx, idNegocio);
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002" &&
        violaUnicidadDe(error, "slug")
      ) {
        throw new ConflictError(MENSAJE_DIRECCION_EN_USO);
      }
      throw error;
    }
  }

  // Solo un negocio activo es visible por slug, vigente o anterior (NEG-005, NEG-006). Una sola consulta:
  // durante un cambio de slug una de las dos filas siempre es visible. Devuelve el slug vigente.
  async resolverPorSlug(slug: string): Promise<NegocioPublico | null> {
    const negocio = await prisma.negocio.findFirst({
      where: { activo: true, OR: [{ slug }, { direccionesAnteriores: { some: { slug } } }] },
      select: { id: true, nombre: true, slug: true, politicaCobro: true, tema: true },
    });

    return negocio ? { ...negocio, tema: temaDeLaBase(negocio.tema) } : null;
  }

  // Crea el negocio, su dueño y su primer complejo en una sola transacción: si una parte falla no queda nada (NEG-008).
  async crearConDueno(dto: AltaNegocioDTO) {
    const passwordHash = await hashPassword(dto.dueno.password);

    try {
      return await conBloqueoDeSlugs(async (tx) => {
        // El UNIQUE de negocios.slug no ve las direcciones anteriores: se verifica bajo el bloqueo (NEG-004, NEG-028).
        if (await slugOcupadoPorOtro(tx, dto.negocio.slug, null)) {
          throw new ConflictError(MENSAJE_SLUG_EN_USO);
        }

        const negocio = await tx.negocio.create({
          data: { nombre: dto.negocio.nombre, slug: dto.negocio.slug },
          select: { id: true, nombre: true, slug: true, activo: true },
        });

        const dueno = await tx.user.create({
          data: {
            email: dto.dueno.email,
            passwordHash,
            firstName: dto.dueno.firstName,
            lastName: dto.dueno.lastName,
            phone: dto.dueno.phone,
            role: "DUENO",
            negocioId: negocio.id,
          },
          select: {
            id: true,
            email: true,
            firstName: true,
            lastName: true,
            role: true,
          },
        });

        const complejo = await tx.complex.create({
          data: {
            name: dto.complejo.nombre,
            address: dto.complejo.direccion,
            phone: dto.complejo.telefono,
            negocioId: negocio.id,
          },
          select: { id: true, name: true, address: true },
        });

        return { negocio, dueno, complejo };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        if (violaUnicidadDe(error, "slug")) {
          throw new ConflictError(MENSAJE_SLUG_EN_USO);
        }
        if (violaUnicidadDe(error, "email")) {
          throw new ConflictError(MENSAJE_CORREO_EN_USO);
        }
      }
      throw error;
    }
  }
}
