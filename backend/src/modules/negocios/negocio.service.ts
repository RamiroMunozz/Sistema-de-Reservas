import { Prisma, type PoliticaCobro } from "@prisma/client";
import { prisma } from "../../core/config/prisma.js";
import { hashPassword } from "../../core/config/security.js";
import { ConflictError } from "../../core/errors/AppError.js";
import { violaUnicidadDe } from "../../core/errors/unicidad.js";
import { conBloqueoDeSlugs, slugOcupadoPorOtro } from "./direcciones.js";
import type { AltaNegocioDTO } from "./negocio.dto.js";

const MENSAJE_SLUG_EN_USO = "El slug ya está en uso.";
// Mismo mensaje que el registro (AUT-015).
const MENSAJE_CORREO_EN_USO = "El correo electrónico ya se encuentra en uso";

export interface NegocioPublico {
  id: string;
  nombre: string;
  slug: string;
  politicaCobro: PoliticaCobro;
}

export class NegocioService {
  // Solo un negocio activo es visible por slug, vigente o anterior (NEG-005, NEG-006). Una sola consulta:
  // durante un cambio de slug una de las dos filas siempre es visible. Devuelve el slug vigente.
  async resolverPorSlug(slug: string): Promise<NegocioPublico | null> {
    return prisma.negocio.findFirst({
      where: { activo: true, OR: [{ slug }, { direccionesAnteriores: { some: { slug } } }] },
      select: { id: true, nombre: true, slug: true, politicaCobro: true },
    });
  }

  // Crea el negocio y su dueño en una sola transacción: si una parte falla no queda nada (NEG-008).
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

        return { negocio, dueno };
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
