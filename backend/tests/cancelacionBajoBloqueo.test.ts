import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import request from "supertest";
import { type ConsultaDeReserva, leerRespetandoUsuario } from "./ayudantes/lecturaPorUsuario.js";
import { filaDeReservaDePrueba } from "./ayudantes/reservasDePrueba.js";
import {
  ID_NEGOCIO_DE_PRUEBA,
  type RolDePrueba,
  payloadDePrueba,
  buscarDuenoActivo,
} from "./ayudantes/tokens.js";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  conectarNegocioFalso,
  reiniciarConexionesFalsas,
  solicitudesDeConexionFalsa,
} from "./ayudantes/conexionMercadoPagoFalsa.js";

const {
  eventos,
  buscarCanchaFuera,
  leerDentro,
  leerFinal,
  liberarVencidas,
  marcarPagos,
  actualizarReserva,
  expirarPreferencia,
} = vi.hoisted(() => ({
  eventos: [] as string[],
  buscarCanchaFuera: vi.fn(),
  leerDentro: vi.fn(),
  leerFinal: vi.fn(),
  liberarVencidas: vi.fn(),
  marcarPagos: vi.fn(),
  actualizarReserva: vi.fn(),
  expirarPreferencia: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => {
  const transaccion = {
    $executeRaw: async () => 0,
    booking: {
      updateMany: liberarVencidas,
      findUnique: leerDentro,
      findFirst: leerDentro,
      findUniqueOrThrow: leerFinal,
      update: actualizarReserva,
    },
    bookingPayment: { updateMany: marcarPagos },
  };

  return {
    prisma: {
      booking: { findUnique: buscarCanchaFuera, findFirst: buscarCanchaFuera },
      user: { findUnique: buscarDuenoActivo },
      $transaction: async (
        operacion: (tx: typeof transaccion) => Promise<unknown>,
      ) => {
        const resultado = await operacion(transaccion);
        eventos.push("commit");
        return resultado;
      },
    },
  };
});

vi.mock("../src/core/integraciones/mercadoPago.js", async (importOriginal) => ({
  expirarPreferencia,
  crearPreferencia: vi.fn(),
  obtenerPago: vi.fn(),
  reembolsarPago: vi.fn(),
  verificarAplicacionConfigurada: vi.fn(),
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

const { default: app } = await import("../src/app.js");

// El negocio de la reserva (el que lee el jugador) y el del token del dueño son distintos a propósito:
// así se ve de dónde sale el token de Mercado Pago en cada vía (PAG-025, PAG-029).
const ID_NEGOCIO_DE_LA_RESERVA = randomUUID();
const CLIENTE_DE_LA_RESERVA = {
  accessToken: `token-del-negocio-${ID_NEGOCIO_DE_LA_RESERVA}`,
};
const CLIENTE_DEL_DUENO = { accessToken: `token-del-negocio-${ID_NEGOCIO_DE_PRUEBA}` };

const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const ID_USUARIO = randomUUID();
const ID_CANCHA = randomUUID();
const ID_RESERVA = randomUUID();
const RUTA_CANCELAR = `/api/v1/bookings/${ID_RESERVA}/cancel`;
const RUTA_ESTADO = `/api/v1/bookings/admin/${ID_RESERVA}/status`;

const conToken = (rol: RolDePrueba) => ({
  Authorization: `Bearer ${jwt.sign(payloadDePrueba(rol, ID_USUARIO), SECRETO_DE_PRUEBA)}`,
});

const reserva = (
  cambios: Partial<{
    status: string;
    userId: string | null;
    mpPreferenceId: string | null;
  }> = {},
) => ({
  id: ID_RESERVA,
  courtId: ID_CANCHA,
  negocioId: ID_NEGOCIO_DE_LA_RESERVA,
  userId: ID_USUARIO,
  status: "CONFIRMED",
  mpPreferenceId: "preferencia-1",
  ...cambios,
});

describe("Cancelación y cambio de estado bajo el bloqueo de la cancha", () => {
  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    eventos.length = 0;
    reiniciarConexionesFalsas();
    conectarNegocioFalso(ID_NEGOCIO_DE_LA_RESERVA);
    conectarNegocioFalso(ID_NEGOCIO_DE_PRUEBA);
    for (const simulado of [
      buscarCanchaFuera,
      leerDentro,
      leerFinal,
      liberarVencidas,
      marcarPagos,
      actualizarReserva,
      expirarPreferencia,
    ]) {
      simulado.mockReset();
    }
    buscarCanchaFuera.mockImplementation(leerRespetandoUsuario(reserva()));
    liberarVencidas.mockImplementation(async () => {
      eventos.push("liberar");
      return { count: 0 };
    });
    leerDentro.mockImplementation(async (consulta: ConsultaDeReserva) => {
      eventos.push("leer");
      return leerRespetandoUsuario(reserva())(consulta);
    });
    // Reserva completa: las vistas leen pagos, cancha, negocio y titular.
    leerFinal.mockResolvedValue(filaDeReservaDePrueba({ id: ID_RESERVA, status: "CANCELLED" }));
    marcarPagos.mockResolvedValue({ count: 0 });
    actualizarReserva.mockImplementation(async () => {
      eventos.push("actualizar");
      return {};
    });
    expirarPreferencia.mockImplementation(async () => {
      eventos.push("invalidar");
    });
  });

  describe("PATCH /bookings/:id/cancel (RES-011)", () => {
    it("libera las vencidas primero, cancela bajo el bloqueo e invalida el link después del commit", async () => {
      const respuesta = await request(app)
        .patch(RUTA_CANCELAR)
        .set(conToken("JUGADOR"));

      expect(respuesta.status).toBe(200);
      expect(eventos).toEqual([
        "liberar",
        "leer",
        "actualizar",
        "commit",
        "invalidar",
      ]);
      expect(liberarVencidas.mock.calls[0][0].where.courtId).toBe(ID_CANCHA);
      expect(expirarPreferencia).toHaveBeenCalledWith(CLIENTE_DE_LA_RESERVA, "preferencia-1");
    });

    it("vence el link con el token del negocio de la reserva (booking.negocioId)", async () => {
      await request(app).patch(RUTA_CANCELAR).set(conToken("JUGADOR"));

      expect(solicitudesDeConexionFalsa().map((s) => s.idNegocio)).toEqual([
        ID_NEGOCIO_DE_LA_RESERVA,
      ]);
    });

    it("con el negocio sin conexión cancela igual (200), no llama a Mercado Pago y lo registra", async () => {
      reiniciarConexionesFalsas();

      const respuesta = await request(app).patch(RUTA_CANCELAR).set(conToken("JUGADOR"));

      expect(respuesta.status).toBe(200);
      expect(eventos).toContain("commit");
      expect(expirarPreferencia).not.toHaveBeenCalled();
      expect(console.error).toHaveBeenCalled();
    });

    it("responde 409 a una reserva PENDING vencida, que ya es EXPIRED al validar", async () => {
      leerDentro.mockImplementation(async () => {
        eventos.push("leer");
        return reserva({ status: "EXPIRED" });
      });

      const respuesta = await request(app)
        .patch(RUTA_CANCELAR)
        .set(conToken("JUGADOR"));

      expect(respuesta.status).toBe(409);
      expect(eventos).toEqual(["liberar", "leer"]);
      expect(marcarPagos).not.toHaveBeenCalled();
      expect(expirarPreferencia).not.toHaveBeenCalled();
    });

    it("no revierte la cancelación si falla Mercado Pago", async () => {
      expirarPreferencia.mockRejectedValue(new Error("Mercado Pago caído"));

      const respuesta = await request(app)
        .patch(RUTA_CANCELAR)
        .set(conToken("JUGADOR"));

      expect(respuesta.status).toBe(200);
      expect(eventos).toContain("commit");
      expect(console.error).toHaveBeenCalled();
    });

    it("no llama a Mercado Pago si la reserva no tiene preferencia guardada", async () => {
      leerDentro.mockImplementation(async () => {
        eventos.push("leer");
        return reserva({ mpPreferenceId: null });
      });

      const respuesta = await request(app)
        .patch(RUTA_CANCELAR)
        .set(conToken("JUGADOR"));

      expect(respuesta.status).toBe(200);
      expect(expirarPreferencia).not.toHaveBeenCalled();
    });

    it.each<[string, string | null, string, RolDePrueba]>([
      ["de otro usuario", randomUUID(), "CONFIRMED", "JUGADOR"],
      ["de invitado", null, "CONFIRMED", "JUGADOR"],
      ["ajena en estado terminal (CANCELLED)", randomUUID(), "CANCELLED", "JUGADOR"],
      ["ajena pedida con rol DUENO", randomUUID(), "CONFIRMED", "DUENO"],
    ])(
      "una reserva %s responde 404 sin bloqueo, sin escritura y sin Mercado Pago",
      async (_caso, userId, status, rol) => {
        const ajena = reserva({ userId, status });
        buscarCanchaFuera.mockImplementation(leerRespetandoUsuario(ajena));
        leerDentro.mockImplementation(leerRespetandoUsuario(ajena));

        const respuesta = await request(app).patch(RUTA_CANCELAR).set(conToken(rol));

        expect(respuesta.status).toBe(404);
        expect(respuesta.body.detail).toBe("Reserva no encontrada.");
        expect(eventos).toEqual([]);
        expect(actualizarReserva).not.toHaveBeenCalled();
        expect(marcarPagos).not.toHaveBeenCalled();
        expect(solicitudesDeConexionFalsa()).toHaveLength(0);
        expect(expirarPreferencia).not.toHaveBeenCalled();
      },
    );

    it("busca la reserva por id y usuario, fuera y dentro del bloqueo (RES-011)", async () => {
      await request(app).patch(RUTA_CANCELAR).set(conToken("JUGADOR"));

      expect(buscarCanchaFuera).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: ID_RESERVA, userId: ID_USUARIO, NOT: { status: "BLOCKED" } },
        }),
      );
      expect(leerDentro).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: ID_RESERVA, userId: ID_USUARIO, NOT: { status: "BLOCKED" } },
        }),
      );
    });

    it("responde 404 si la reserva deja de ser visible dentro del bloqueo y no la cancela", async () => {
      leerDentro.mockImplementation(async () => {
        eventos.push("leer");
        return null;
      });

      const respuesta = await request(app).patch(RUTA_CANCELAR).set(conToken("JUGADOR"));

      expect(respuesta.status).toBe(404);
      expect(eventos).toEqual(["liberar", "leer"]);
      expect(actualizarReserva).not.toHaveBeenCalled();
    });

    it("responde 404 si la reserva no existe y no abre el bloqueo", async () => {
      buscarCanchaFuera.mockResolvedValue(null);

      const respuesta = await request(app)
        .patch(RUTA_CANCELAR)
        .set(conToken("JUGADOR"));

      expect(respuesta.status).toBe(404);
      expect(respuesta.body.detail).toBe("Reserva no encontrada.");
      expect(eventos).toEqual([]);
    });
  });

  describe("PATCH /bookings/admin/:id/status (RES-015)", () => {
    const pedirEstado = (status: string) =>
      request(app).patch(RUTA_ESTADO).set(conToken("DUENO")).send({ status });

    it("con CANCELLED libera las vencidas primero, cancela e invalida el link después del commit", async () => {
      const respuesta = await pedirEstado("CANCELLED");

      expect(respuesta.status).toBe(200);
      expect(eventos).toEqual([
        "liberar",
        "leer",
        "actualizar",
        "commit",
        "invalidar",
      ]);
      expect(expirarPreferencia).toHaveBeenCalledWith(CLIENTE_DEL_DUENO, "preferencia-1");
    });

    it("con CANCELLED vence el link con el token del negocio del dueño y no con otro", async () => {
      await pedirEstado("CANCELLED");

      expect(solicitudesDeConexionFalsa().map((s) => s.idNegocio)).toEqual([ID_NEGOCIO_DE_PRUEBA]);
    });

    it("con CANCELLED y el negocio sin conexión cancela igual (200) y no llama a Mercado Pago", async () => {
      reiniciarConexionesFalsas();

      const respuesta = await pedirEstado("CANCELLED");

      expect(respuesta.status).toBe(200);
      expect(eventos).toContain("commit");
      expect(expirarPreferencia).not.toHaveBeenCalled();
      expect(console.error).toHaveBeenCalled();
    });

    it("busca la reserva con el negocio del token, fuera y dentro del bloqueo (NEG-010)", async () => {
      await pedirEstado("CANCELLED");

      expect(buscarCanchaFuera).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: ID_RESERVA, negocioId: ID_NEGOCIO_DE_PRUEBA } }),
      );
      expect(leerDentro).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: ID_RESERVA, negocioId: ID_NEGOCIO_DE_PRUEBA } }),
      );
    });

    it("una reserva de otro negocio responde 404 y no abre el bloqueo", async () => {
      buscarCanchaFuera.mockResolvedValue(null);

      const respuesta = await pedirEstado("CANCELLED");

      expect(respuesta.status).toBe(404);
      expect(eventos).toEqual([]);
    });

    it("con CANCELLED no revierte la cancelación si falla Mercado Pago", async () => {
      expirarPreferencia.mockRejectedValue(new Error("Mercado Pago caído"));

      const respuesta = await pedirEstado("CANCELLED");

      expect(respuesta.status).toBe(200);
      expect(eventos).toContain("commit");
      expect(console.error).toHaveBeenCalled();
    });

    it("con CANCELLED y sin preferencia guardada no llama a Mercado Pago", async () => {
      leerDentro.mockImplementation(async () => {
        eventos.push("leer");
        return reserva({ mpPreferenceId: null });
      });

      const respuesta = await pedirEstado("CANCELLED");

      expect(respuesta.status).toBe(200);
      expect(expirarPreferencia).not.toHaveBeenCalled();
    });

    it("con otro estado actualiza bajo el bloqueo sin invalidar el link", async () => {
      leerDentro.mockImplementation(async () => {
        eventos.push("leer");
        return reserva({ status: "PENDING" });
      });

      const respuesta = await pedirEstado("CONFIRMED");

      expect(respuesta.status).toBe(200);
      expect(eventos).toEqual(["liberar", "leer", "actualizar", "commit"]);
      expect(actualizarReserva.mock.calls[0][0].data).toEqual({
        status: "CONFIRMED",
      });
      expect(marcarPagos).not.toHaveBeenCalled();
      expect(expirarPreferencia).not.toHaveBeenCalled();
    });

    it("responde 409 al confirmar una reserva PENDING vencida, que ya es EXPIRED al validar", async () => {
      leerDentro.mockImplementation(async () => {
        eventos.push("leer");
        return reserva({ status: "EXPIRED" });
      });

      const respuesta = await pedirEstado("CONFIRMED");

      expect(respuesta.status).toBe(409);
      expect(eventos).toEqual(["liberar", "leer"]);
      expect(actualizarReserva).not.toHaveBeenCalled();
    });

    it("responde 404 si la reserva no existe y no abre el bloqueo", async () => {
      buscarCanchaFuera.mockResolvedValue(null);

      const respuesta = await pedirEstado("CANCELLED");

      expect(respuesta.status).toBe(404);
      expect(eventos).toEqual([]);
    });
  });
});
