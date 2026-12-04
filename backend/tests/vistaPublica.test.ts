import { Prisma } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { armarVistaPublica } from "../src/modules/public/vistaPublica.js";
import type { ReservaParaVistaPublica } from "../src/modules/public/vistaPublica.js";

// Instante real fijo: la vista recibe el "ahora" como parámetro.
const AHORA = new Date("2031-03-10T12:00:00.000Z");
const DIEZ_MINUTOS_EN_MS = 10 * 60 * 1000;

const dentroDe = (milisegundos: number): Date => new Date(AHORA.getTime() + milisegundos);

const reserva = (cambios: Partial<ReservaParaVistaPublica> = {}): ReservaParaVistaPublica => ({
  status: "PENDING",
  startTime: new Date("2031-03-11T18:00:00.000Z"),
  endTime: new Date("2031-03-11T19:00:00.000Z"),
  expiresAt: dentroDe(DIEZ_MINUTOS_EN_MS),
  totalPrice: new Prisma.Decimal("1000"),
  depositAmount: new Prisma.Decimal("300"),
  guestFirstName: "Ana",
  court: { name: "Cancha 1", sport: "PADEL" },
  negocio: { slug: "canchas-norte" },
  payments: [],
  ...cambios,
});

describe("vista pública de la reserva de invitado (RES-028)", () => {
  describe("segundosRestantes", () => {
    it("informa 600 para una PENDING a la que le restan 10 minutos", () => {
      expect(armarVistaPublica(reserva(), AHORA).segundosRestantes).toBe(600);
    });

    it("redondea hacia abajo: a 599,5 segundos informa 599", () => {
      const vista = armarVistaPublica(reserva({ expiresAt: dentroDe(599_500) }), AHORA);

      expect(vista.segundosRestantes).toBe(599);
    });

    it("una PENDING vencida se informa EXPIRED y sin segundos", () => {
      const vista = armarVistaPublica(reserva({ expiresAt: dentroDe(-1000) }), AHORA);

      expect(vista.status).toBe("EXPIRED");
      expect(vista.segundosRestantes).toBeNull();
    });

    it.each(["CONFIRMED", "CANCELLED", "COMPLETED", "EXPIRED"] as const)(
      "es nulo en una reserva %s aunque expiresAt sea futuro",
      (status) => {
        expect(armarVistaPublica(reserva({ status }), AHORA).segundosRestantes).toBeNull();
      },
    );

    it("es nulo si la vista se sobrescribe con CANCELLED tras cancelar", () => {
      const vista = armarVistaPublica(reserva(), AHORA, { status: "CANCELLED" });

      expect(vista.status).toBe("CANCELLED");
      expect(vista.segundosRestantes).toBeNull();
    });
  });

  describe("negocio", () => {
    it("expone solo el slug del negocio de la reserva", () => {
      // La fila trae a propósito más datos del negocio: la lista blanca debe filtrarlos.
      const negocio = { slug: "canchas-norte", id: "id-interno", nombre: "Canchas Norte" };

      const vista = armarVistaPublica(reserva({ negocio }), AHORA);

      expect(vista.negocio).toEqual({ slug: "canchas-norte" });
      expect(vista).not.toHaveProperty("negocioId");
    });
  });
});
