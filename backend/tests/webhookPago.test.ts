import { createHmac, randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import {
  MPAuthenticationError,
  MPForbiddenError,
  MPNotFoundError,
  MPServerError,
} from "mercadopago";
import request from "supertest";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { cifrarToken } from "../src/core/config/cifrado.js";

const {
  buscarReserva,
  actualizarReservas,
  contarReservas,
  buscarPagoPorId,
  buscarPagoValido,
  crearPago,
  obtenerPago,
  clientesDelSdk,
  buscarConexion,
  actualizarConexion,
  buscarNegocio,
  refrescarOAuth,
} = vi.hoisted(() => ({
  buscarReserva: vi.fn(),
  actualizarReservas: vi.fn(),
  contarReservas: vi.fn(),
  buscarPagoPorId: vi.fn(),
  buscarPagoValido: vi.fn(),
  crearPago: vi.fn(),
  obtenerPago: vi.fn(),
  clientesDelSdk: [] as unknown[],
  buscarConexion: vi.fn(),
  actualizarConexion: vi.fn(),
  buscarNegocio: vi.fn(),
  refrescarOAuth: vi.fn(),
}));

vi.mock("../src/core/config/prisma.js", () => ({
  prisma: {
    booking: {
      findFirst: buscarReserva,
      updateMany: actualizarReservas,
    },
    conexionMercadoPago: { findUnique: buscarConexion },
    $transaction: (operacion: (transaccion: unknown) => Promise<unknown>) =>
      operacion({
        $executeRaw: async () => 0,
        booking: {
          findFirst: buscarReserva,
          updateMany: actualizarReservas,
          count: contarReservas,
        },
        bookingPayment: {
          findUnique: buscarPagoPorId,
          findFirst: buscarPagoValido,
          create: crearPago,
        },
        conexionMercadoPago: { findUnique: buscarConexion, update: actualizarConexion },
        negocio: { findUnique: buscarNegocio },
      }),
  },
}));

vi.mock("mercadopago", async (importarOriginal) => ({
  ...(await importarOriginal<typeof import("mercadopago")>()),
  MercadoPagoConfig: class {
    constructor(opciones?: object) {
      Object.assign(this, opciones);
    }
  },
  OAuth: class {
    refresh = refrescarOAuth;
  },
  Payment: class {
    constructor(cliente: unknown) {
      clientesDelSdk.push(cliente);
    }
    get = obtenerPago;
  },
}));

// El servicio de conexión se reemplaza por el ayudante: aquí se prueba el webhook, no la conexión.
vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
  const { ConexionMercadoPagoServiceFalso } = await import(
    "./ayudantes/conexionMercadoPagoFalsa.js"
  );
  return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
});

const { default: app } = await import("../src/app.js");
const {
  conectarNegocioFalso,
  reiniciarConexionesFalsas,
  revocarNegocioFalso,
  solicitudesDeConexionFalsa,
} = await import("./ayudantes/conexionMercadoPagoFalsa.js");
const { ConexionMercadoPagoServiceFalso } = await import("./ayudantes/conexionMercadoPagoFalsa.js");
const { AppError, ServiceUnavailableError } = await import("../src/core/errors/AppError.js");

const SECRETO_WEBHOOK = "secreto_webhook_de_prueba";
const ID_PAGO = "123456789";
const ID_REQUEST = "pedido-1";
const ID_RESERVA = randomUUID();
const ID_NEGOCIO = randomUUID();
const ID_OTRO_NEGOCIO = randomUUID();
const ID_COLECTOR = "555000111";
const RUTA = `/api/v1/payments/webhook?data.id=${ID_PAGO}&type=payment&negocio=${ID_NEGOCIO}`;
const rutaDe = (negocio: string) =>
  `/api/v1/payments/webhook?data.id=${ID_PAGO}&type=payment&negocio=${negocio}`;

const firmar = (dataId = ID_PAGO, secreto = SECRETO_WEBHOOK) => {
  const ts = "1704908010";
  const manifiesto = `id:${dataId};request-id:${ID_REQUEST};ts:${ts};`;
  const firma = createHmac("sha256", secreto).update(manifiesto).digest("hex");
  return { "x-signature": `ts=${ts},v1=${firma}`, "x-request-id": ID_REQUEST };
};

const reserva = (status: string) => ({
  id: ID_RESERVA,
  negocioId: ID_NEGOCIO,
  courtId: randomUUID(),
  status,
  totalPrice: 1000,
  depositAmount: null,
  medioCobroLugar: null,
  cobradoEnLugarEn: null,
  startTime: new Date("2026-12-01T10:00:00.000Z"),
  endTime: new Date("2026-12-01T11:00:00.000Z"),
});

const pago = (status: string, monto = 1000) => ({
  status,
  transaction_amount: monto,
  external_reference: ID_RESERVA,
  collector_id: Number(ID_COLECTOR),
});

const enviarFirmado = () =>
  request(app).post(RUTA).set(firmar()).send({ type: "payment" });

const confirmacion = (estado: string) => ({
  where: { id: ID_RESERVA, status: estado },
  data: { status: "CONFIRMED", paymentMethod: "MERCADOPAGO" },
});

describe("POST /payments/webhook", () => {
  beforeAll(() => {
    vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", SECRETO_WEBHOOK);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });

  afterAll(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    buscarReserva.mockReset();
    actualizarReservas.mockReset();
    contarReservas.mockReset();
    buscarPagoPorId.mockReset();
    buscarPagoValido.mockReset();
    crearPago.mockReset();
    obtenerPago.mockReset();
    vi.mocked(console.warn).mockClear();
    clientesDelSdk.length = 0;
    reiniciarConexionesFalsas();
    conectarNegocioFalso(ID_NEGOCIO, { mpUserId: ID_COLECTOR, accessToken: "token-de-A" });
    actualizarReservas.mockResolvedValue({ count: 1 });
    contarReservas.mockResolvedValue(0);
    buscarPagoPorId.mockResolvedValue(null);
    buscarPagoValido.mockResolvedValue(null);
    crearPago.mockResolvedValue({});
  });

  describe("firma", () => {
    it("rechaza con 401 un pedido sin firma y no consulta el pago", async () => {
      const respuesta = await request(app).post(RUTA).send({ type: "payment" });

      expect(respuesta.status).toBe(401);
      expect(obtenerPago).not.toHaveBeenCalled();
    });

    it("rechaza con 401 una firma hecha con otro secreto", async () => {
      const respuesta = await request(app)
        .post(RUTA)
        .set(firmar(ID_PAGO, "otro_secreto"))
        .send({ type: "payment" });

      expect(respuesta.status).toBe(401);
      expect(respuesta.body.detail).toBe("Firma de webhook inválida.");
      expect(obtenerPago).not.toHaveBeenCalled();
    });

    it("rechaza con 401 una firma válida de otro pago", async () => {
      const respuesta = await request(app)
        .post(RUTA)
        .set(firmar("999"))
        .send({ type: "payment" });

      expect(respuesta.status).toBe(401);
      expect(obtenerPago).not.toHaveBeenCalled();
    });

    it("rechaza con 401 si el secreto no está configurado", async () => {
      vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", "");

      const respuesta = await enviarFirmado();

      vi.stubEnv("MERCADOPAGO_WEBHOOK_SECRET", SECRETO_WEBHOOK);
      expect(respuesta.status).toBe(401);
      expect(obtenerPago).not.toHaveBeenCalled();
    });

    it("procesa solo el ID firmado de la URL e ignora el del cuerpo", async () => {
      obtenerPago.mockResolvedValue(pago("pending"));

      const respuesta = await request(app)
        .post(RUTA)
        .set(firmar())
        .send({ type: "payment", data: { id: "999" } });

      expect(respuesta.status).toBe(200);
      expect(obtenerPago).toHaveBeenCalledWith({ id: ID_PAGO });
    });
  });

  describe("pago aprobado", () => {
    it("rama 1: un pago ya registrado no escribe nada (idempotencia)", async () => {
      obtenerPago.mockResolvedValue(pago("approved"));
      buscarReserva.mockResolvedValue(reserva("CONFIRMED"));
      buscarPagoPorId.mockResolvedValue({ id: randomUUID() });

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(buscarPagoPorId).toHaveBeenCalledWith({
        where: { mpPaymentId: ID_PAGO },
      });
      expect(crearPago).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
    });

    it("rama 2: una reserva inexistente avisa y no registra el pago", async () => {
      obtenerPago.mockResolvedValue(pago("approved"));
      buscarReserva.mockResolvedValue(null);

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(crearPago).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
      const advertencia = String(vi.mocked(console.warn).mock.calls[0]?.[0]);
      expect(advertencia).toContain(ID_RESERVA);
      expect(advertencia).toContain(ID_PAGO);
      expect(advertencia).toContain("requiere revisión manual");
    });

    it("rama 2b: el id de un bloqueo de turno avisa para revisión manual y no registra el pago (RES-045)", async () => {
      obtenerPago.mockResolvedValue(pago("approved"));
      buscarReserva.mockResolvedValue(reserva("BLOCKED"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(crearPago).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
      const advertencia = String(vi.mocked(console.warn).mock.calls[0]?.[0]);
      expect(advertencia).toContain(ID_RESERVA);
      expect(advertencia).toContain("el id corresponde a un bloqueo de turno");
      expect(advertencia).toContain("requiere revisión manual");
    });

    it("rama 3: sin monto relee el pago una vez y, si sigue sin monto, avisa y no registra", async () => {
      obtenerPago.mockResolvedValue({
        status: "approved",
        external_reference: ID_RESERVA,
        collector_id: Number(ID_COLECTOR),
      });
      buscarReserva.mockResolvedValue(reserva("PENDING"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(obtenerPago).toHaveBeenCalledTimes(2);
      expect(crearPago).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
      expect(console.warn).toHaveBeenCalledWith(
        expect.stringContaining("requiere revisión manual"),
      );
    });

    it("rama 3: si la relectura trae el monto, registra el pago", async () => {
      obtenerPago
        .mockResolvedValueOnce({
          status: "approved",
          external_reference: ID_RESERVA,
          collector_id: Number(ID_COLECTOR),
        })
        .mockResolvedValueOnce(pago("approved"));
      buscarReserva.mockResolvedValue(reserva("PENDING"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(obtenerPago).toHaveBeenCalledTimes(2);
      expect(crearPago).toHaveBeenCalledWith({
        data: expect.objectContaining({ mpPaymentId: ID_PAGO, isValid: true }),
      });
    });

    it.each(["vigente", "vencida sin barrer"])(
      "rama 6: confirma una PENDING %s sin liberar vencidas antes",
      async () => {
        obtenerPago.mockResolvedValue(pago("approved"));
        buscarReserva.mockResolvedValue(reserva("PENDING"));

        const respuesta = await enviarFirmado();

        expect(respuesta.status).toBe(200);
        expect(crearPago).toHaveBeenCalledWith({
          data: {
            bookingId: ID_RESERVA,
            mpPaymentId: ID_PAGO,
            amount: 1000,
            isValid: true,
          },
        });
        expect(actualizarReservas).toHaveBeenCalledTimes(1);
        expect(actualizarReservas).toHaveBeenCalledWith(confirmacion("PENDING"));
      },
    );

    it("rama 6: el monto esperado de una reserva de invitado es la seña", async () => {
      obtenerPago.mockResolvedValue(pago("approved", 300));
      buscarReserva.mockResolvedValue({
        ...reserva("PENDING"),
        depositAmount: "300.00",
      });

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(crearPago).toHaveBeenCalledWith({
        data: expect.objectContaining({ amount: 300, isValid: true }),
      });
      expect(actualizarReservas).toHaveBeenCalledWith(confirmacion("PENDING"));
    });

    it("rama 7: una CONFIRMED en efectivo sin pago válido registra el pago y pasa a MERCADOPAGO", async () => {
      obtenerPago.mockResolvedValue(pago("approved"));
      buscarReserva.mockResolvedValue({
        ...reserva("CONFIRMED"),
        paymentMethod: "CASH",
      });

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(buscarPagoValido).toHaveBeenCalledWith({
        where: { bookingId: ID_RESERVA, isValid: true, refundedAt: null },
      });
      expect(crearPago).toHaveBeenCalledWith({
        data: expect.objectContaining({ mpPaymentId: ID_PAGO, isValid: true }),
      });
      expect(actualizarReservas).toHaveBeenCalledWith({
        where: { id: ID_RESERVA, status: "CONFIRMED" },
        data: { paymentMethod: "MERCADOPAGO" },
      });
    });

    it("rama 9 con turno libre: libera vencidas, cuenta solapadas y reactiva la EXPIRED", async () => {
      obtenerPago.mockResolvedValue(pago("approved"));
      const expirada = reserva("EXPIRED");
      buscarReserva.mockResolvedValue(expirada);
      contarReservas.mockResolvedValue(0);

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(actualizarReservas).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({
          where: expect.objectContaining({
            courtId: expirada.courtId,
            status: "PENDING",
          }),
          data: { status: "EXPIRED" },
        }),
      );
      expect(contarReservas).toHaveBeenCalledWith({
        where: expect.objectContaining({
          courtId: expirada.courtId,
          id: { not: ID_RESERVA },
          startTime: { lt: expirada.endTime },
          endTime: { gt: expirada.startTime },
          status: { notIn: ["CANCELLED", "EXPIRED"] },
        }),
      });
      expect(crearPago).toHaveBeenCalledWith({
        data: expect.objectContaining({ mpPaymentId: ID_PAGO, isValid: true }),
      });
      expect(actualizarReservas).toHaveBeenLastCalledWith(
        confirmacion("EXPIRED"),
      );
    });

    it.each(["rejected", "cancelled", "pending", "in_process"])(
      "PAG-016: un pago %s no escribe nada",
      async (estadoPago) => {
        obtenerPago.mockResolvedValue(pago(estadoPago));
        buscarReserva.mockResolvedValue(reserva("PENDING"));

        const respuesta = await enviarFirmado();

        expect(respuesta.status).toBe(200);
        expect(crearPago).not.toHaveBeenCalled();
        expect(actualizarReservas).not.toHaveBeenCalled();
      },
    );

    it("responde 500 para que se reintente si falla otro error de base", async () => {
      obtenerPago.mockResolvedValue(pago("approved"));
      buscarReserva.mockResolvedValue(reserva("PENDING"));
      crearPago.mockRejectedValue(new Error("base no disponible"));
      vi.spyOn(console, "error").mockImplementation(() => undefined);

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(500);
    });

    const filaNoValida = (motivo: string, monto = 1000) => ({
      data: {
        bookingId: ID_RESERVA,
        mpPaymentId: ID_PAGO,
        amount: monto,
        isValid: false,
        refundReason: motivo,
      },
    });

    const ESTADOS = ["PENDING", "CONFIRMED", "CANCELLED", "COMPLETED", "EXPIRED"];

    describe("ramas de reembolso", () => {
      it.each(ESTADOS)(
        "rama 4: un monto distinto en una reserva %s guarda AMOUNT_MISMATCH y no cambia el estado",
        async (estado) => {
          obtenerPago.mockResolvedValue(pago("approved", 1));
          buscarReserva.mockResolvedValue(reserva(estado));

          const respuesta = await enviarFirmado();

          expect(respuesta.status).toBe(200);
          expect(crearPago).toHaveBeenCalledTimes(1);
          expect(crearPago).toHaveBeenCalledWith(filaNoValida("AMOUNT_MISMATCH", 1));
          expect(actualizarReservas).not.toHaveBeenCalled();
          expect(contarReservas).not.toHaveBeenCalled();
        },
      );

      it("rama 4: compara con Prisma.Decimal contra la seña, no contra el total", async () => {
        obtenerPago.mockResolvedValue(pago("approved", 1000));
        buscarReserva.mockResolvedValue({
          ...reserva("PENDING"),
          depositAmount: new Prisma.Decimal("300.00"),
        });

        await enviarFirmado();

        expect(crearPago).toHaveBeenCalledWith(filaNoValida("AMOUNT_MISMATCH", 1000));
        expect(actualizarReservas).not.toHaveBeenCalled();
      });

      it("rama 4 antes que la 5: un monto distinto con un pago válido existente es AMOUNT_MISMATCH", async () => {
        obtenerPago.mockResolvedValue(pago("approved", 1));
        buscarReserva.mockResolvedValue(reserva("COMPLETED"));
        buscarPagoValido.mockResolvedValue({ id: randomUUID() });

        await enviarFirmado();

        expect(crearPago).toHaveBeenCalledWith(filaNoValida("AMOUNT_MISMATCH", 1));
        expect(buscarPagoValido).not.toHaveBeenCalled();
      });

      it.each(ESTADOS)(
        "rama 5: un pago válido sin reembolso en una reserva %s guarda DUPLICATE_PAYMENT",
        async (estado) => {
          obtenerPago.mockResolvedValue(pago("approved"));
          buscarReserva.mockResolvedValue(reserva(estado));
          buscarPagoValido.mockResolvedValue({ id: randomUUID() });

          const respuesta = await enviarFirmado();

          expect(respuesta.status).toBe(200);
          expect(crearPago).toHaveBeenCalledTimes(1);
          expect(crearPago).toHaveBeenCalledWith(filaNoValida("DUPLICATE_PAYMENT"));
          expect(actualizarReservas).not.toHaveBeenCalled();
        },
      );

      it("rama 5: un pago válido ya reembolsado no bloquea uno nuevo", async () => {
        obtenerPago.mockResolvedValue(pago("approved"));
        buscarReserva.mockResolvedValue(reserva("CONFIRMED"));

        await enviarFirmado();

        // La consulta excluye los reembolsados con refundedAt: null; sin resultado, se registra.
        expect(buscarPagoValido).toHaveBeenCalledWith({
          where: { bookingId: ID_RESERVA, isValid: true, refundedAt: null },
        });
        expect(crearPago).toHaveBeenCalledWith({
          data: expect.objectContaining({ isValid: true }),
        });
      });

      // D12: con el cobro en el lugar registrado, todo pago posterior es de más (PAG-012, precedencia 2).
      const conCobroEnElLugar = (estado: string) => ({
        ...reserva(estado),
        medioCobroLugar: "EFECTIVO",
        cobradoEnLugarEn: new Date("2026-12-01T11:05:00.000Z"),
      });

      // CANCELLED incluida: la precedencia 2 va antes que PAID_AFTER_CANCEL.
      it.each(["PENDING", "CONFIRMED", "COMPLETED", "CANCELLED"])(
        "con un cobro en el lugar, un pago por el monto esperado en una %s guarda DUPLICATE_PAYMENT sin cambiar estado ni medio",
        async (estado) => {
          obtenerPago.mockResolvedValue(pago("approved"));
          buscarReserva.mockResolvedValue(conCobroEnElLugar(estado));

          const respuesta = await enviarFirmado();

          expect(respuesta.status).toBe(200);
          expect(crearPago).toHaveBeenCalledExactlyOnceWith(filaNoValida("DUPLICATE_PAYMENT"));
          expect(actualizarReservas).not.toHaveBeenCalled();
        },
      );

      it.each(["PENDING", "CONFIRMED", "COMPLETED"])(
        "con un cobro en el lugar, un monto distinto en una %s sigue siendo AMOUNT_MISMATCH",
        async (estado) => {
          obtenerPago.mockResolvedValue(pago("approved", 1));
          buscarReserva.mockResolvedValue(conCobroEnElLugar(estado));

          const respuesta = await enviarFirmado();

          expect(respuesta.status).toBe(200);
          expect(crearPago).toHaveBeenCalledExactlyOnceWith(filaNoValida("AMOUNT_MISMATCH", 1));
          expect(actualizarReservas).not.toHaveBeenCalled();
        },
      );

      it("rama 8: una CANCELLED guarda PAID_AFTER_CANCEL y no se reactiva (PAG-012)", async () => {
        obtenerPago.mockResolvedValue(pago("approved"));
        buscarReserva.mockResolvedValue(reserva("CANCELLED"));

        const respuesta = await enviarFirmado();

        expect(respuesta.status).toBe(200);
        expect(crearPago).toHaveBeenCalledWith(filaNoValida("PAID_AFTER_CANCEL"));
        expect(actualizarReservas).not.toHaveBeenCalled();
        expect(contarReservas).not.toHaveBeenCalled();
      });

      it("rama 9 con turno ocupado: guarda SLOT_TAKEN y la EXPIRED sigue igual", async () => {
        obtenerPago.mockResolvedValue(pago("approved"));
        buscarReserva.mockResolvedValue(reserva("EXPIRED"));
        contarReservas.mockResolvedValue(1);

        const respuesta = await enviarFirmado();

        expect(respuesta.status).toBe(200);
        expect(contarReservas).toHaveBeenCalledTimes(1);
        expect(crearPago).toHaveBeenCalledWith(filaNoValida("SLOT_TAKEN"));
        // Solo el barrido de vencidas; ninguna confirmación.
        expect(actualizarReservas).toHaveBeenCalledTimes(1);
        expect(actualizarReservas).not.toHaveBeenCalledWith(confirmacion("EXPIRED"));
      });

      it("rama 9: si la restricción reporta solapamiento, una segunda transacción guarda SLOT_TAKEN", async () => {
        obtenerPago.mockResolvedValue(pago("approved"));
        buscarReserva.mockResolvedValue(reserva("EXPIRED"));
        actualizarReservas
          .mockResolvedValueOnce({ count: 0 })
          .mockRejectedValueOnce(
            new Error('conflicto con la restricción "bookings_sin_solapamiento"'),
          );

        const respuesta = await enviarFirmado();

        expect(respuesta.status).toBe(200);
        expect(crearPago).toHaveBeenCalledTimes(2);
        expect(crearPago).toHaveBeenNthCalledWith(1, {
          data: expect.objectContaining({ isValid: true }),
        });
        expect(crearPago).toHaveBeenLastCalledWith(filaNoValida("SLOT_TAKEN"));
      });

      it("rama 9: el respaldo reutiliza el monto releído y no vuelve a llamar a Mercado Pago", async () => {
        obtenerPago
          .mockResolvedValueOnce({
            status: "approved",
            external_reference: ID_RESERVA,
            collector_id: Number(ID_COLECTOR),
          })
          .mockResolvedValue(pago("approved"));
        buscarReserva.mockResolvedValue(reserva("EXPIRED"));
        actualizarReservas
          .mockResolvedValueOnce({ count: 0 })
          .mockRejectedValueOnce(
            new Error('conflicto con la restricción "bookings_sin_solapamiento"'),
          );

        const respuesta = await enviarFirmado();

        expect(respuesta.status).toBe(200);
        // La consulta inicial y una sola relectura del monto.
        expect(obtenerPago).toHaveBeenCalledTimes(2);
        expect(crearPago).toHaveBeenLastCalledWith(filaNoValida("SLOT_TAKEN"));
      });

      it("un solapamiento fuera de la reactivación de una EXPIRED no se convierte en SLOT_TAKEN", async () => {
        obtenerPago.mockResolvedValue(pago("approved"));
        buscarReserva.mockResolvedValue(reserva("PENDING"));
        actualizarReservas.mockRejectedValue(
          new Error('conflicto con la restricción "bookings_sin_solapamiento"'),
        );

        const respuesta = await enviarFirmado();

        expect(respuesta.status).toBe(409);
        expect(crearPago).toHaveBeenCalledTimes(1);
      });

      it("rama 10: una COMPLETED sin pago válido registra el pago válido sin motivo ni cambio de estado", async () => {
        obtenerPago.mockResolvedValue(pago("approved"));
        buscarReserva.mockResolvedValue(reserva("COMPLETED"));

        const respuesta = await enviarFirmado();

        expect(respuesta.status).toBe(200);
        expect(crearPago).toHaveBeenCalledWith({
          data: {
            bookingId: ID_RESERVA,
            mpPaymentId: ID_PAGO,
            amount: 1000,
            isValid: true,
          },
        });
        expect(actualizarReservas).not.toHaveBeenCalled();
      });
    });
  });

  describe("notificaciones que no aplican", () => {
    it("responde 200 sin consultar el pago si el evento no es de pago", async () => {
      const respuesta = await request(app)
        .post(`/api/v1/payments/webhook?data.id=${ID_PAGO}&type=plan&negocio=${ID_NEGOCIO}`)
        .set(firmar())
        .send({ type: "plan" });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ received: true });
      expect(obtenerPago).not.toHaveBeenCalled();
    });

    it("responde 200 sin consultar el pago si el ID firmado no es numérico", async () => {
      const respuesta = await request(app)
        .post(`/api/v1/payments/webhook?data.id=1%3Brequest-id%3Ax&type=payment&negocio=${ID_NEGOCIO}`)
        .set(firmar("1;request-id:x"))
        .send({ type: "payment" });

      expect(respuesta.status).toBe(200);
      expect(obtenerPago).not.toHaveBeenCalled();
    });

    it("responde 200 sin cambios si el pago no referencia una reserva válida", async () => {
      obtenerPago.mockResolvedValue({
        status: "approved",
        external_reference: "otra-referencia",
        collector_id: Number(ID_COLECTOR),
      });

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(buscarReserva).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
    });
  });

  describe("negocio de la notificación (PAG-027)", () => {
    const advertencias = () =>
      vi.mocked(console.warn).mock.calls.map((llamada) => String(llamada[0]));

    it("firma inválida con un negocio inexistente responde 401 y no consulta nada", async () => {
      const respuesta = await request(app)
        .post(rutaDe(randomUUID()))
        .set(firmar(ID_PAGO, "otro_secreto"))
        .send({ type: "payment" });

      expect(respuesta.status).toBe(401);
      expect(obtenerPago).not.toHaveBeenCalled();
      expect(solicitudesDeConexionFalsa()).toEqual([]);
    });

    it("consulta el pago con el token del negocio del parámetro", async () => {
      obtenerPago.mockResolvedValue(pago("pending"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(solicitudesDeConexionFalsa()).toEqual([
        { metodo: "ejecutar", idNegocio: ID_NEGOCIO },
      ]);
      expect(clientesDelSdk).toEqual([{ accessToken: "token-de-A" }]);
    });

    it("sin el parámetro responde 200, no consulta el pago y avisa", async () => {
      const respuesta = await request(app)
        .post(`/api/v1/payments/webhook?data.id=${ID_PAGO}&type=payment`)
        .set(firmar())
        .send({ type: "payment" });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ received: true });
      expect(obtenerPago).not.toHaveBeenCalled();
      expect(solicitudesDeConexionFalsa()).toEqual([]);
      expect(advertencias().join("\n")).toContain(ID_PAGO);
      expect(advertencias().join("\n")).toContain("sin negocio");
    });

    it("con un valor que no es UUID responde 200, no consulta el pago y avisa", async () => {
      const respuesta = await request(app)
        .post(rutaDe("abc"))
        .set(firmar())
        .send({ type: "payment" });

      expect(respuesta.status).toBe(200);
      expect(obtenerPago).not.toHaveBeenCalled();
      expect(crearPago).not.toHaveBeenCalled();
      expect(advertencias().join("\n")).toContain("sin negocio");
    });

    it("un negocio inválido no borra el data.id: el evento que no es de pago sigue sin consultarse", async () => {
      const respuesta = await request(app)
        .post(`/api/v1/payments/webhook?data.id=${ID_PAGO}&type=plan&negocio=abc`)
        .set(firmar())
        .send({ type: "plan" });

      expect(respuesta.status).toBe(200);
      expect(obtenerPago).not.toHaveBeenCalled();
      expect(advertencias()).toEqual([]);
    });

    it.each([
      ["inexistente", () => randomUUID()],
      ["sin conexión", () => ID_OTRO_NEGOCIO],
      [
        "con la conexión revocada",
        () => {
          conectarNegocioFalso(ID_OTRO_NEGOCIO, { mpUserId: "999" });
          revocarNegocioFalso(ID_OTRO_NEGOCIO);
          return ID_OTRO_NEGOCIO;
        },
      ],
    ])(
      "PAG-017 y D9: un negocio %s responde 200 con aviso de revisión manual, sin consultar ni registrar",
      async (_caso, elegirNegocio) => {
        const idNegocio = elegirNegocio();

        const respuesta = await request(app)
          .post(rutaDe(idNegocio))
          .set(firmar())
          .send({ type: "payment" });

        expect(respuesta.status).toBe(200);
        expect(respuesta.body).toEqual({ received: true });
        expect(obtenerPago).not.toHaveBeenCalled();
        expect(buscarReserva).not.toHaveBeenCalled();
        expect(crearPago).not.toHaveBeenCalled();
        expect(actualizarReservas).not.toHaveBeenCalled();
        const aviso = advertencias().join("\n");
        expect(aviso).toContain("revisión manual");
        expect(aviso).toContain(ID_PAGO);
        expect(aviso).toContain(idNegocio);
      },
    );

    it("el mismo secreto firma las notificaciones de A y de B y cada una usa su token", async () => {
      conectarNegocioFalso(ID_OTRO_NEGOCIO, { mpUserId: "777", accessToken: "token-de-B" });
      obtenerPago.mockResolvedValue(pago("pending"));

      const deA = await request(app).post(rutaDe(ID_NEGOCIO)).set(firmar()).send({ type: "payment" });
      const deB = await request(app)
        .post(rutaDe(ID_OTRO_NEGOCIO))
        .set(firmar())
        .send({ type: "payment" });

      expect(deA.status).toBe(200);
      expect(deB.status).toBe(200);
      expect(clientesDelSdk).toEqual([{ accessToken: "token-de-A" }, { accessToken: "token-de-B" }]);
    });
  });

  describe("pertenencia del pago (PAG-028)", () => {
    const advertencias = () =>
      vi.mocked(console.warn).mock.calls.map((llamada) => String(llamada[0]));

    it("un collector_id distinto del mpUserId responde 200 sin registrar y avisa sin datos sensibles", async () => {
      obtenerPago.mockResolvedValue({ ...pago("approved"), collector_id: 123 });
      buscarReserva.mockResolvedValue(reserva("PENDING"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(buscarReserva).not.toHaveBeenCalled();
      expect(crearPago).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
      const aviso = advertencias().join("\n");
      expect(aviso).toContain("revisión manual");
      expect(aviso).toContain(ID_PAGO);
      expect(aviso).toContain(ID_NEGOCIO);
      expect(aviso).not.toContain("token-de-A");
    });

    it("un pago sin collector_id no se registra", async () => {
      obtenerPago.mockResolvedValue({
        status: "approved",
        transaction_amount: 1000,
        external_reference: ID_RESERVA,
      });
      buscarReserva.mockResolvedValue(reserva("PENDING"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(crearPago).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
    });

    it("el pago de un link de la cuenta anterior (negocio reconectado con otra cuenta) no se registra", async () => {
      conectarNegocioFalso(ID_NEGOCIO, { mpUserId: "nuevacuenta", accessToken: "token-de-A" });
      obtenerPago.mockResolvedValue(pago("approved"));
      buscarReserva.mockResolvedValue(reserva("PENDING"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(crearPago).not.toHaveBeenCalled();
      expect(advertencias().join("\n")).toContain("revisión manual");
    });

    it("compara el collector_id como texto con el mpUserId de la conexión", async () => {
      conectarNegocioFalso(ID_NEGOCIO, { mpUserId: "42", accessToken: "token-de-A" });
      obtenerPago.mockResolvedValue({ ...pago("approved"), collector_id: 42 });
      buscarReserva.mockResolvedValue(reserva("PENDING"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(crearPago).toHaveBeenCalledTimes(1);
    });

    it("busca la reserva por id y por negocio, antes del bloqueo y dentro de él", async () => {
      obtenerPago.mockResolvedValue(pago("approved"));
      buscarReserva.mockResolvedValue(reserva("PENDING"));

      await enviarFirmado();

      expect(buscarReserva).toHaveBeenCalledTimes(2);
      expect(buscarReserva).toHaveBeenNthCalledWith(1, {
        where: { id: ID_RESERVA, negocioId: ID_NEGOCIO, NOT: { status: "BLOCKED" } },
        select: { courtId: true },
      });
      expect(buscarReserva).toHaveBeenNthCalledWith(2, {
        where: { id: ID_RESERVA, negocioId: ID_NEGOCIO, NOT: { status: "BLOCKED" } },
      });
    });

    it("una reserva de otro negocio se trata como inexistente: 200, sin registrar ni modificar", async () => {
      // El parámetro falsificado apunta al negocio A; la reserva es de B.
      buscarReserva.mockImplementation(
        async ({ where }: { where: { negocioId: string } }) =>
          where.negocioId === ID_OTRO_NEGOCIO ? reserva("PENDING") : null,
      );
      obtenerPago.mockResolvedValue(pago("approved"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(crearPago).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
      expect(advertencias().join("\n")).toContain("requiere revisión manual");
    });

    it("la misma cuenta en dos negocios: el parámetro de A no registra la reserva de B (D12)", async () => {
      conectarNegocioFalso(ID_OTRO_NEGOCIO, { mpUserId: ID_COLECTOR, accessToken: "token-de-B" });
      buscarReserva.mockImplementation(
        async ({ where }: { where: { negocioId: string } }) =>
          where.negocioId === ID_OTRO_NEGOCIO ? reserva("PENDING") : null,
      );
      obtenerPago.mockResolvedValue(pago("approved"));

      const deA = await request(app).post(rutaDe(ID_NEGOCIO)).set(firmar()).send({ type: "payment" });

      expect(deA.status).toBe(200);
      expect(crearPago).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
    });

    it("con el negocio correcto y el collector_id de ese negocio sí registra el pago", async () => {
      conectarNegocioFalso(ID_OTRO_NEGOCIO, { mpUserId: ID_COLECTOR, accessToken: "token-de-B" });
      buscarReserva.mockImplementation(
        async ({ where }: { where: { negocioId: string } }) =>
          where.negocioId === ID_OTRO_NEGOCIO
            ? { ...reserva("PENDING"), negocioId: ID_OTRO_NEGOCIO }
            : null,
      );
      obtenerPago.mockResolvedValue(pago("approved"));

      const deB = await request(app)
        .post(rutaDe(ID_OTRO_NEGOCIO))
        .set(firmar())
        .send({ type: "payment" });

      expect(deB.status).toBe(200);
      expect(crearPago).toHaveBeenCalledWith({
        data: expect.objectContaining({ bookingId: ID_RESERVA, mpPaymentId: ID_PAGO, isValid: true }),
      });
    });

    it("la relectura del monto reutiliza el cliente ya resuelto, sin pedir otro al servicio", async () => {
      obtenerPago
        .mockResolvedValueOnce({
          status: "approved",
          external_reference: ID_RESERVA,
          collector_id: Number(ID_COLECTOR),
        })
        .mockResolvedValueOnce(pago("approved"));
      buscarReserva.mockResolvedValue(reserva("PENDING"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(solicitudesDeConexionFalsa()).toEqual([
        { metodo: "ejecutar", idNegocio: ID_NEGOCIO },
      ]);
      expect(clientesDelSdk).toHaveLength(2);
      expect(clientesDelSdk[1]).toBe(clientesDelSdk[0]);
    });
  });

  describe("errores del webhook (PAG-017)", () => {
    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
    });

    it("una falla de red al consultar el pago responde 502 sin detalle para que Mercado Pago reintente", async () => {
      obtenerPago.mockRejectedValue(new Error("ECONNRESET"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(502);
      expect(JSON.stringify(respuesta.body)).not.toContain("ECONNRESET");
      expect(crearPago).not.toHaveBeenCalled();
    });

    it("el error del SDK no llega crudo al log: puede traer el token del negocio en sus encabezados (T-5.6 A1)", async () => {
      const errorDelSdk = Object.assign(new Error("fallo del SDK"), {
        status: 500,
        headers: { authorization: "Bearer TOKEN_SECRETO_DEL_NEGOCIO" },
      });
      obtenerPago.mockRejectedValue(errorDelSdk);
      const registro = vi.spyOn(console, "error");
      registro.mockClear();

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(502);
      expect(JSON.stringify(respuesta.body)).not.toContain("TOKEN_SECRETO_DEL_NEGOCIO");
      expect(registro).toHaveBeenCalled();
      expect(registro).not.toHaveBeenCalledWith("[UNHANDLED_ERROR]:", expect.anything());
      expect(JSON.stringify(registro.mock.calls)).not.toContain("TOKEN_SECRETO_DEL_NEGOCIO");
    });

    it("un error del SDK al releer el monto responde 502 sin detalle y no llega crudo al log (T-7.7 W2)", async () => {
      obtenerPago
        .mockResolvedValueOnce({
          status: "approved",
          external_reference: ID_RESERVA,
          collector_id: Number(ID_COLECTOR),
        })
        .mockRejectedValueOnce(
          Object.assign(new Error("fallo del SDK"), {
            status: 500,
            headers: { authorization: "Bearer TOKEN_SECRETO_DEL_NEGOCIO" },
          }),
        );
      buscarReserva.mockResolvedValue(reserva("PENDING"));
      const registro = vi.spyOn(console, "error");
      registro.mockClear();

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(502);
      expect(JSON.stringify(respuesta.body)).not.toContain("TOKEN_SECRETO_DEL_NEGOCIO");
      expect(registro).toHaveBeenCalled();
      expect(registro).not.toHaveBeenCalledWith("[UNHANDLED_ERROR]:", expect.anything());
      expect(JSON.stringify(registro.mock.calls)).not.toContain("TOKEN_SECRETO_DEL_NEGOCIO");
      expect(crearPago).not.toHaveBeenCalled();
    });

    it("una falla transitoria al renovar el token responde 502 sin detalle", async () => {
      vi.spyOn(ConexionMercadoPagoServiceFalso.prototype, "ejecutar").mockRejectedValueOnce(
        new AppError("No se pudo renovar la conexión con Mercado Pago. Intenta de nuevo.", 502),
      );

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(502);
      expect(crearPago).not.toHaveBeenCalled();
    });

    it("una variable de la aplicación sin configurar responde 503", async () => {
      vi.spyOn(ConexionMercadoPagoServiceFalso.prototype, "ejecutar").mockRejectedValueOnce(
        new ServiceUnavailableError("Los pagos con Mercado Pago no están configurados."),
      );

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(503);
      expect(crearPago).not.toHaveBeenCalled();
    });
  });

  describe("pago no encontrado (PAG-017)", () => {
    const encabezadosConToken = { authorization: "Bearer TOKEN_SECRETO_DEL_NEGOCIO" };
    const noEncontrado = () =>
      Object.assign(new MPNotFoundError({ status: 404, message: "Payment not found" }), {
        headers: encabezadosConToken,
      });

    beforeEach(() => {
      vi.spyOn(console, "error").mockImplementation(() => undefined).mockClear();
    });

    it("un 404 al consultar el pago responde 200 sin registrar nada y avisa para revisión manual (PAG-028)", async () => {
      obtenerPago.mockRejectedValue(noEncontrado());

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({ received: true });
      expect(obtenerPago).toHaveBeenCalledTimes(1);
      expect(buscarReserva).not.toHaveBeenCalled();
      expect(crearPago).not.toHaveBeenCalled();
      expect(actualizarReservas).not.toHaveBeenCalled();
      expect(console.warn).toHaveBeenCalledTimes(1);
      const aviso = String(vi.mocked(console.warn).mock.calls[0]?.[0]);
      expect(aviso).toContain("revisión manual");
      expect(aviso).toContain(ID_PAGO);
      expect(aviso).toContain(ID_NEGOCIO);
      expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain(
        "TOKEN_SECRETO_DEL_NEGOCIO",
      );
      expect(console.error).not.toHaveBeenCalled();
    });

    it.each([
      // El 401 se consulta dos veces: se reintenta una vez tras renovar el token (NEG-023).
      ["401 persistente", () => new MPAuthenticationError({ status: 401, message: "no" }), 2],
      ["403", () => new MPForbiddenError({ status: 403, message: "no" }), 1],
      ["500", () => new MPServerError({ status: 500, message: "caído" }), 1],
    ])("un %s al consultar el pago sigue en 502", async (_tipo, crearError, consultas) => {
      obtenerPago.mockRejectedValue(crearError());

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(502);
      expect(obtenerPago).toHaveBeenCalledTimes(consultas);
      expect(crearPago).not.toHaveBeenCalled();
    });

    it("un 404 al releer el monto sigue en 502 sin crear el pago", async () => {
      obtenerPago
        .mockResolvedValueOnce({
          status: "approved",
          external_reference: ID_RESERVA,
          collector_id: Number(ID_COLECTOR),
        })
        .mockRejectedValueOnce(noEncontrado());
      buscarReserva.mockResolvedValue(reserva("PENDING"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(502);
      expect(obtenerPago).toHaveBeenCalledTimes(2);
      expect(crearPago).not.toHaveBeenCalled();
    });
  });

  // Con el servicio de conexión real: el ayudante no distingue un negocio suspendido.
  describe("negocio suspendido con el token vencido (NEG-022, PAG-017)", () => {
    let espia: { mockRestore: () => void };

    beforeEach(async () => {
      vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", Buffer.alloc(32, 7).toString("base64"));
      vi.stubEnv("MERCADOPAGO_CLIENT_ID", "app-prueba");
      vi.stubEnv("MERCADOPAGO_CLIENT_SECRET", "secreto-de-la-aplicacion-de-prueba");

      const { ConexionMercadoPagoService } = await vi.importActual<
        typeof import("../src/modules/mercadopago/conexionMercadoPago.service.js")
      >("../src/modules/mercadopago/conexionMercadoPago.service.js");
      const servicioReal = new ConexionMercadoPagoService();
      espia = vi
        .spyOn(ConexionMercadoPagoServiceFalso.prototype, "ejecutar")
        .mockImplementation((idNegocio, operacion) =>
          servicioReal.ejecutar(idNegocio, operacion),
        );

      const fila = {
        estado: "CONECTADA",
        mpUserId: ID_COLECTOR,
        accessTokenCifrado: cifrarToken("acceso-viejo", { idNegocio: ID_NEGOCIO, campo: "access" }),
        refreshTokenCifrado: cifrarToken("refresco-viejo", {
          idNegocio: ID_NEGOCIO,
          campo: "refresh",
        }),
        venceEn: new Date(Date.now() - 60_000),
      };
      buscarConexion.mockReset().mockResolvedValue(fila);
      actualizarConexion
        .mockReset()
        .mockImplementation(async ({ data }: { data: object }) => ({ ...fila, ...data }));
      buscarNegocio.mockReset().mockResolvedValue({ activo: false });
      refrescarOAuth.mockReset().mockResolvedValue({
        access_token: "acceso-nuevo",
        refresh_token: "refresco-nuevo",
        user_id: Number(ID_COLECTOR),
        expires_in: 15552000,
      });
    });

    afterEach(() => {
      espia.mockRestore();
    });

    it("renueva el token, registra el pago aprobado y la reserva PENDING queda CONFIRMED", async () => {
      obtenerPago.mockResolvedValue(pago("approved"));
      buscarReserva.mockResolvedValue(reserva("PENDING"));

      const respuesta = await enviarFirmado();

      expect(respuesta.status).toBe(200);
      expect(refrescarOAuth).toHaveBeenCalledTimes(1);
      expect(clientesDelSdk[0]).toMatchObject({ accessToken: "acceso-nuevo" });
      expect(crearPago).toHaveBeenCalledTimes(1);
      expect(actualizarReservas).toHaveBeenCalledWith(confirmacion("PENDING"));
    });
  });
});
