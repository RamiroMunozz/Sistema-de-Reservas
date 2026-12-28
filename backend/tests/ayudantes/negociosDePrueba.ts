import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { PoliticaCobro } from "@prisma/client";
import jwt from "jsonwebtoken";
import type { JwtPayload } from "../../src/core/config/security.js";
import { prisma } from "../../src/core/config/prisma.js";

// Ayudante de las pruebas con base (proyecto `db`): no termina en `.test.ts`, así que no es una prueba.

export interface NegocioDePrueba {
  id: string;
  slug: string;
}

/**
 * Crea un negocio con slug único, distinto de `principal`. Sin política indicada, queda con la de la
 * base (la seña).
 */
export const crearNegocioDePrueba = async (
  politicaCobro?: PoliticaCobro,
): Promise<NegocioDePrueba> => {
  const id = randomUUID();
  const slug = `prueba-${id.slice(0, 8)}`;
  await prisma.negocio.create({ data: { id, nombre: `Negocio ${slug}`, slug, politicaCobro } });
  return { id, slug };
};

/**
 * Devuelve el id del dueño activo del negocio y lo crea si no tiene: la base admite uno solo por
 * negocio. Un token de `DUENO` de una prueba con base debe ser de esta cuenta (AUT-039).
 * `borrarNegocioDePrueba` la elimina junto con el negocio.
 */
export const crearDuenoDePrueba = async (idNegocio: string): Promise<string> => {
  const existente = await prisma.user.findFirst({
    where: { negocioId: idNegocio, role: "DUENO", activo: true },
    select: { id: true },
  });
  if (existente) return existente.id;

  const dueno = await prisma.user.create({
    data: {
      email: `dueno-${randomUUID()}@prueba.test`,
      passwordHash: "sin_uso",
      firstName: "Dueño",
      lastName: "Prueba",
      role: "DUENO",
      negocioId: idNegocio,
    },
    select: { id: true },
  });

  return dueno.id;
};

/**
 * Cambia la política de cobro de un negocio. Quien la use sobre `principal` debe restaurarla en
 * `afterAll`: los archivos del proyecto `db` comparten la base y corren en serie.
 */
export const fijarPoliticaDeCobro = async (
  idNegocio: string,
  politicaCobro: PoliticaCobro,
): Promise<void> => {
  await prisma.negocio.update({ where: { id: idNegocio }, data: { politicaCobro } });
};

/**
 * Inserta un `state` de OAuth vigente (10 minutos) y devuelve su id, para guardar una conexión sin
 * pasar por el inicio. Se borra en cascada con su negocio.
 */
export const crearStateDePrueba = async (idNegocio: string): Promise<string> => {
  const estado = await prisma.estadoOAuthMercadoPago.create({
    data: {
      hashEstado: createHash("sha256").update(randomBytes(32)).digest("hex"),
      negocioId: idNegocio,
      venceEn: new Date(Date.now() + 10 * 60 * 1000),
    },
    select: { id: true },
  });

  return estado.id;
};

/** Firma un token de acceso con el secreto indicado (el de la prueba, nunca el de `.env`). */
export const firmarToken = (secreto: string, payload: JwtPayload): string =>
  jwt.sign(payload, secreto);

/** Borra un negocio y todo lo que le pertenece, en orden de dependencia. */
export const borrarNegocioDePrueba = async (idNegocio: string): Promise<void> => {
  await prisma.bookingPayment.deleteMany({ where: { booking: { negocioId: idNegocio } } });
  await prisma.booking.deleteMany({ where: { negocioId: idNegocio } });
  await prisma.court.deleteMany({ where: { complex: { negocioId: idNegocio } } });
  await prisma.complex.deleteMany({ where: { negocioId: idNegocio } });
  await prisma.user.deleteMany({ where: { negocioId: idNegocio } });
  await prisma.negocio.deleteMany({ where: { id: idNegocio } });
};
