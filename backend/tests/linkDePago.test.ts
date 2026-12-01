import { BookingStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SinConexionMercadoPagoError } from "../src/modules/mercadopago/errores.js";
import {
  conectarNegocioFalso,
  reiniciarConexionesFalsas,
  solicitudesDeConexionFalsa,
} from "./ayudantes/conexionMercadoPagoFalsa.js";

const { actualizarReservas, buscarReserva, expirarPreferencia } = vi.hoisted(() => ({
  actualizarReservas: vi.fn(),
  buscarReserva: vi.fn(),
  expirarPreferencia: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    booking: { updateMany: actualizarReservas, findUnique: buscarReserva },
  },
}));

vi.mock("../src/core/integraciones/mercadoPago.js", async (importOriginal) => ({
  expirarPreferencia,
  estadoHttpDeMercadoPago: (
    await importOriginal<typeof import("../src/core/integraciones/mercadoPago.js")>()
  ).estadoHttpDeMercadoPago,
}));

// El servicio de conexión se reemplaza por el ayudante: un cliente por negocio, sin base ni cifrado.
vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import(
    "./ayudantes/conexionMercadoPagoFalsa.js"
  );
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});

const {
  invalidarLinkDePago,
  mensajeReservaNoPagable,
  reemplazarPreferenciaVigente,
} = await import("../src/modules/bookings/linkDePago.js");

const CONDICION: Prisma.BookingWhereInput = {
  status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
};

const ID_NEGOCIO = "negocio-A";
const ID_OTRO_NEGOCIO = "negocio-B";
const CLIENTE_DEL_NEGOCIO = { accessToken: `token-del-negocio-${ID_NEGOCIO}` };

const datos = (idAnterior: string | null) => ({
  idReserva: "reserva-1",
  idNegocio: ID_NEGOCIO,
  idAnterior,
  idNueva: "preferencia-nueva",
  condicion: CONDICION,
});

describe("invalidarLinkDePago (PAG-025, PAG-029)", () => {
  beforeEach(() => {
    expirarPreferencia.mockReset();
    reiniciarConexionesFalsas();
    conectarNegocioFalso(ID_NEGOCIO);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("no hace nada si la reserva no tiene preferencia guardada", async () => {
    await invalidarLinkDePago(ID_NEGOCIO, null);

    expect(expirarPreferencia).not.toHaveBeenCalled();
    expect(solicitudesDeConexionFalsa()).toHaveLength(0);
  });

  it("pide a Mercado Pago que la preferencia expire con el token del negocio", async () => {
    expirarPreferencia.mockResolvedValue(undefined);

    await invalidarLinkDePago(ID_NEGOCIO, "preferencia-1");

    expect(expirarPreferencia).toHaveBeenCalledWith(CLIENTE_DEL_NEGOCIO, "preferencia-1");
    expect(solicitudesDeConexionFalsa().map((s) => s.idNegocio)).toEqual([ID_NEGOCIO]);
  });

  it("nunca usa el token de otro negocio", async () => {
    conectarNegocioFalso(ID_OTRO_NEGOCIO);
    expirarPreferencia.mockResolvedValue(undefined);

    await invalidarLinkDePago(ID_OTRO_NEGOCIO, "preferencia-1");

    expect(expirarPreferencia).toHaveBeenCalledWith(
      { accessToken: `token-del-negocio-${ID_OTRO_NEGOCIO}` },
      "preferencia-1",
    );
  });

  it("registra el error del adaptador y no lo propaga", async () => {
    vi.mocked(console.error).mockClear();
    expirarPreferencia.mockRejectedValue(
      Object.assign(new Error("Mercado Pago caído (token APP_USR-secreto)"), { status: 500 }),
    );

    await expect(invalidarLinkDePago(ID_NEGOCIO, "preferencia-1")).resolves.toBeUndefined();

    // Solo el nombre y el estado del error: nunca su mensaje ni el error crudo del SDK.
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("preferencia-1"),
    );
    const registro = String(vi.mocked(console.error).mock.calls[0][0]);
    expect(registro).toContain("Error (500)");
    expect(registro).not.toContain("APP_USR-secreto");
  });

  it("con el negocio sin conexión no lanza, no llama a Mercado Pago y registra que no pudo vencer el link", async () => {
    reiniciarConexionesFalsas();
    vi.mocked(console.error).mockClear();

    await expect(invalidarLinkDePago(ID_NEGOCIO, "preferencia-1")).resolves.toBeUndefined();

    expect(expirarPreferencia).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining("preferencia-1"),
    );
  });
});

describe("mensajeReservaNoPagable (PAG-004)", () => {
  it("indica reservar de nuevo para una reserva cancelada", () => {
    expect(mensajeReservaNoPagable("CANCELLED")).toBe(
      "Esta reserva fue cancelada y no se puede pagar. Realiza una reserva nueva.",
    );
  });

  it.each(["COMPLETED", "EXPIRED"] as const)(
    "usa el mensaje general para una reserva %s",
    (estado) => {
      expect(mensajeReservaNoPagable(estado)).toBe(
        "Esta reserva no se puede pagar.",
      );
    },
  );
});

describe("reemplazarPreferenciaVigente (PAG-025)", () => {
  beforeEach(() => {
    actualizarReservas.mockReset();
    buscarReserva.mockReset();
    expirarPreferencia.mockReset();
    reiniciarConexionesFalsas();
    conectarNegocioFalso(ID_NEGOCIO);
    expirarPreferencia.mockResolvedValue(undefined);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("con 1 fila guarda la preferencia nueva comparando la anterior e invalida la anterior", async () => {
    actualizarReservas.mockResolvedValue({ count: 1 });

    await reemplazarPreferenciaVigente(datos("preferencia-vieja"));

    expect(actualizarReservas).toHaveBeenCalledWith({
      where: {
        id: "reserva-1",
        mpPreferenceId: "preferencia-vieja",
        ...CONDICION,
      },
      data: { mpPreferenceId: "preferencia-nueva" },
    });
    expect(expirarPreferencia).toHaveBeenCalledOnce();
    expect(expirarPreferencia).toHaveBeenCalledWith(CLIENTE_DEL_NEGOCIO, "preferencia-vieja");
  });

  it("con 1 fila y sin preferencia anterior no llama a Mercado Pago", async () => {
    actualizarReservas.mockResolvedValue({ count: 1 });

    await reemplazarPreferenciaVigente(datos(null));

    expect(actualizarReservas.mock.calls[0][0].where.mpPreferenceId).toBeNull();
    expect(expirarPreferencia).not.toHaveBeenCalled();
  });

  it("con 1 fila vence la anterior con el negocio indicado y no con otro", async () => {
    conectarNegocioFalso(ID_OTRO_NEGOCIO);
    actualizarReservas.mockResolvedValue({ count: 1 });

    await reemplazarPreferenciaVigente({ ...datos("preferencia-vieja"), idNegocio: ID_OTRO_NEGOCIO });

    expect(expirarPreferencia).toHaveBeenCalledWith(
      { accessToken: `token-del-negocio-${ID_OTRO_NEGOCIO}` },
      "preferencia-vieja",
    );
    expect(solicitudesDeConexionFalsa().map((s) => s.idNegocio)).toEqual([ID_OTRO_NEGOCIO]);
  });

  it("con 1 fila y el negocio sin conexión entrega igualmente la preferencia nueva", async () => {
    reiniciarConexionesFalsas();
    actualizarReservas.mockResolvedValue({ count: 1 });

    await expect(
      reemplazarPreferenciaVigente(datos("preferencia-vieja")),
    ).resolves.toBeUndefined();

    expect(expirarPreferencia).not.toHaveBeenCalled();
  });

  it("con 1 fila entrega la preferencia nueva aunque falle al vencer la anterior", async () => {
    actualizarReservas.mockResolvedValue({ count: 1 });
    expirarPreferencia.mockRejectedValue(new Error("Mercado Pago caído"));

    await expect(
      reemplazarPreferenciaVigente(datos("preferencia-vieja")),
    ).resolves.toBeUndefined();

    expect(console.error).toHaveBeenCalled();
  });

  it("con 0 filas invalida la nueva y responde 409 con el mensaje del estado cancelado", async () => {
    actualizarReservas.mockResolvedValue({ count: 0 });
    buscarReserva.mockResolvedValue({ status: "CANCELLED" });

    await expect(
      reemplazarPreferenciaVigente(datos("preferencia-vieja")),
    ).rejects.toMatchObject({
      statusCode: 409,
      message:
        "Esta reserva fue cancelada y no se puede pagar. Realiza una reserva nueva.",
    });

    expect(expirarPreferencia).toHaveBeenCalledOnce();
    expect(expirarPreferencia).toHaveBeenCalledWith(CLIENTE_DEL_NEGOCIO, "preferencia-nueva");
  });

  it.each(["PENDING", "CONFIRMED"])(
    "con 0 filas y la reserva %s todavía pagable responde que cambió mientras se generaba el pago",
    async (estado) => {
      actualizarReservas.mockResolvedValue({ count: 0 });
      buscarReserva.mockResolvedValue({ status: estado });

      await expect(
        reemplazarPreferenciaVigente(datos("preferencia-vieja")),
      ).rejects.toMatchObject({
        statusCode: 409,
        message:
          "La reserva cambió mientras se generaba el pago. Intenta de nuevo.",
      });

      expect(expirarPreferencia).toHaveBeenCalledWith(CLIENTE_DEL_NEGOCIO, "preferencia-nueva");
    },
  );

  it("con 0 filas y la reserva vencida responde con el mensaje general", async () => {
    actualizarReservas.mockResolvedValue({ count: 0 });
    buscarReserva.mockResolvedValue({ status: "EXPIRED" });

    await expect(
      reemplazarPreferenciaVigente(datos(null)),
    ).rejects.toMatchObject({
      statusCode: 409,
      message: "Esta reserva no se puede pagar.",
    });
  });

  it("con 0 filas y la reserva inexistente responde 404 e invalida la nueva", async () => {
    actualizarReservas.mockResolvedValue({ count: 0 });
    buscarReserva.mockResolvedValue(null);

    await expect(
      reemplazarPreferenciaVigente(datos("preferencia-vieja")),
    ).rejects.toMatchObject({ statusCode: 404 });

    expect(expirarPreferencia).toHaveBeenCalledWith(CLIENTE_DEL_NEGOCIO, "preferencia-nueva");
  });
});
