import { beforeEach, describe, expect, it, vi } from "vitest";
import { SinConexionMercadoPagoError } from "../src/modules/mercadopago/errores.js";
import {
  ConexionMercadoPagoServiceFalso,
  conectarCualquierNegocioFalso,
  conectarNegocioFalso,
  reiniciarConexionesFalsas,
  revocarNegocioFalso,
  solicitudesDeConexionFalsa,
} from "./ayudantes/conexionMercadoPagoFalsa.js";

// Protege el ayudante que usan las pruebas sin base de UT-4 y UT-5: si dejara de simular bien
// "un cliente por negocio", "negocio sin conexión" y "conexión revocada", esas pruebas darían falsos verdes.
describe("ConexionMercadoPagoServiceFalso (ayudante de pruebas)", () => {
  const servicio = new ConexionMercadoPagoServiceFalso();

  beforeEach(() => {
    reiniciarConexionesFalsas();
  });

  it("entrega a cada negocio conectado el cliente con su propio token y su mpUserId", async () => {
    conectarNegocioFalso("negocio-A", { accessToken: "token-de-A", mpUserId: "111" });
    conectarNegocioFalso("negocio-B", { accessToken: "token-de-B", mpUserId: "222" });

    const deA = await servicio.obtenerCliente("negocio-A");
    const deB = await servicio.obtenerCliente("negocio-B");

    expect(deA.cliente.accessToken).toBe("token-de-A");
    expect(deA.mpUserId).toBe("111");
    expect(deB.cliente.accessToken).toBe("token-de-B");
    expect(deB.mpUserId).toBe("222");
  });

  it("sin conexión registrada responde con el 503 de negocio sin conexión", async () => {
    conectarNegocioFalso("negocio-A");

    const error: unknown = await servicio.obtenerCliente("negocio-B").catch((e: unknown) => e);

    expect(error).toBeInstanceOf(SinConexionMercadoPagoError);
    expect(error).toMatchObject({
      statusCode: 503,
      message:
        "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.",
    });
  });

  it("una conexión revocada responde igual que una inexistente", async () => {
    conectarNegocioFalso("negocio-A");
    revocarNegocioFalso("negocio-A");

    await expect(servicio.obtenerCliente("negocio-A")).rejects.toBeInstanceOf(
      SinConexionMercadoPagoError,
    );
  });

  it("ejecutar pasa el cliente del negocio a la operación y devuelve su resultado", async () => {
    conectarNegocioFalso("negocio-A", { accessToken: "token-de-A" });
    const operacion = vi.fn(async ({ cliente }: { cliente: { accessToken: string } }) => cliente.accessToken);

    const resultado = await servicio.ejecutar("negocio-A", operacion);

    expect(resultado).toBe("token-de-A");
    expect(operacion).toHaveBeenCalledOnce();
  });

  it("ejecutar sin conexión vigente no llama a la operación", async () => {
    const operacion = vi.fn();

    await expect(servicio.ejecutar("negocio-sin-conexion", operacion)).rejects.toBeInstanceOf(
      SinConexionMercadoPagoError,
    );

    expect(operacion).not.toHaveBeenCalled();
  });

  describe("ejecutar ante un rechazo por credenciales (NEG-023)", () => {
    const rechazo = (estado: number) => Object.assign(new Error("rechazado"), { status: estado });

    it("un 401 se reintenta una vez y devuelve el resultado del reintento", async () => {
      conectarNegocioFalso("negocio-A");
      const operacion = vi.fn().mockRejectedValueOnce(rechazo(401)).mockResolvedValueOnce("listo");

      const resultado = await servicio.ejecutar("negocio-A", operacion);

      expect(resultado).toBe("listo");
      expect(operacion).toHaveBeenCalledTimes(2);
    });

    it("un segundo 401 revoca la conexión y responde con el 503 de negocio sin conexión", async () => {
      conectarNegocioFalso("negocio-A");
      const operacion = vi.fn().mockRejectedValue(rechazo(401));

      await expect(servicio.ejecutar("negocio-A", operacion)).rejects.toBeInstanceOf(
        SinConexionMercadoPagoError,
      );

      expect(operacion).toHaveBeenCalledTimes(2);
      await expect(servicio.obtenerCliente("negocio-A")).rejects.toBeInstanceOf(
        SinConexionMercadoPagoError,
      );
    });

    it.each([400, 403, 404, 500])("un %i se propaga sin reintentar ni revocar", async (estado) => {
      conectarNegocioFalso("negocio-A");
      const error = rechazo(estado);
      const operacion = vi.fn().mockRejectedValue(error);

      await expect(servicio.ejecutar("negocio-A", operacion)).rejects.toBe(error);

      expect(operacion).toHaveBeenCalledOnce();
      await expect(servicio.obtenerCliente("negocio-A")).resolves.toBeDefined();
    });
  });

  describe("conectarCualquierNegocioFalso", () => {
    it("conecta con un token propio a todo negocio sin registro explícito", async () => {
      conectarCualquierNegocioFalso();

      const deA = await servicio.obtenerCliente("negocio-A");
      const deB = await servicio.obtenerCliente("negocio-B");

      expect(deA.cliente.accessToken).toBe("token-del-negocio-negocio-A");
      expect(deB.cliente.accessToken).toBe("token-del-negocio-negocio-B");
    });

    it("respeta un negocio revocado y uno conectado con datos propios", async () => {
      conectarCualquierNegocioFalso();
      conectarNegocioFalso("negocio-A", { accessToken: "token-de-A" });
      revocarNegocioFalso("negocio-B");

      expect((await servicio.obtenerCliente("negocio-A")).cliente.accessToken).toBe("token-de-A");
      await expect(servicio.obtenerCliente("negocio-B")).rejects.toBeInstanceOf(
        SinConexionMercadoPagoError,
      );
    });

    it("reiniciar vuelve al estado de ningún negocio conectado", async () => {
      conectarCualquierNegocioFalso();
      reiniciarConexionesFalsas();

      await expect(servicio.obtenerCliente("negocio-A")).rejects.toBeInstanceOf(
        SinConexionMercadoPagoError,
      );
    });
  });

  it("registra a qué negocio se le pidió el cliente y reiniciar lo borra todo", async () => {
    conectarNegocioFalso("negocio-A");
    await servicio.obtenerCliente("negocio-A");
    await servicio.ejecutar("negocio-A", async () => "hecho");

    expect(solicitudesDeConexionFalsa()).toEqual([
      { metodo: "obtenerCliente", idNegocio: "negocio-A" },
      { metodo: "ejecutar", idNegocio: "negocio-A" },
    ]);

    reiniciarConexionesFalsas();

    expect(solicitudesDeConexionFalsa()).toHaveLength(0);
    await expect(servicio.obtenerCliente("negocio-A")).rejects.toBeInstanceOf(
      SinConexionMercadoPagoError,
    );
  });
});
