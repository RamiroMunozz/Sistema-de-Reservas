import { BookingStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import {
  filtroNoVencida,
  filtroOcupaTurno,
  filtroReservaReal,
} from "../src/modules/bookings/filtrosReserva.js";

// Filtro de reservas de clientes (RES-045, D4): excluye los bloqueos de turnos. Usa la clave `NOT` para
// componerse por expansión con los filtros que ya ocupan `status` y `OR`, sin pisarlos.

const AHORA = new Date("2030-02-12T15:00:00.000Z");

describe("filtroReservaReal (RES-045, D4)", () => {
  it("excluye el estado BLOCKED con la clave NOT", () => {
    expect(filtroReservaReal()).toEqual({ NOT: { status: BookingStatus.BLOCKED } });
  });

  it("se compone con filtroNoVencida sin pisar `status` ni `OR`", () => {
    const compuesto = { ...filtroNoVencida(AHORA), ...filtroReservaReal() };

    expect(compuesto.NOT).toEqual({ status: BookingStatus.BLOCKED });
    expect(compuesto.status).toEqual(filtroNoVencida(AHORA).status);
    expect(compuesto.OR).toEqual(filtroNoVencida(AHORA).OR);
  });

  it("se compone con filtroOcupaTurno sin pisar `status` ni `OR`", () => {
    const compuesto = { ...filtroOcupaTurno(AHORA), ...filtroReservaReal() };

    expect(compuesto.NOT).toEqual({ status: BookingStatus.BLOCKED });
    expect(compuesto.status).toEqual(filtroOcupaTurno(AHORA).status);
    expect(compuesto.OR).toEqual(filtroOcupaTurno(AHORA).OR);
  });

  it("las claves del filtro compuesto son exactamente NOT, status y OR", () => {
    const compuesto = { ...filtroNoVencida(AHORA), ...filtroReservaReal() };

    expect(Object.keys(compuesto).sort()).toEqual(["NOT", "OR", "status"]);
  });
});
