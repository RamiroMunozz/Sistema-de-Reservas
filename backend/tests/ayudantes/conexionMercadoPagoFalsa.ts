import type { ClienteMercadoPago } from "../../src/core/integraciones/mercadoPago.js";
import type {
  ClienteDelNegocio,
  ConexionMercadoPagoService,
} from "../../src/modules/mercadopago/conexionMercadoPago.service.js";
import { SinConexionMercadoPagoError } from "../../src/modules/mercadopago/errores.js";

// Ayudante de las pruebas sin base (proyecto `unit`): no termina en `.test.ts`, así que no es una prueba.
// Simula `ConexionMercadoPagoService` para las pruebas de cobros y del webhook: un cliente por negocio
// con el token capturable, un negocio sin conexión y una conexión revocada.
//
// Uso típico, con el servicio real reemplazado por esta clase y el estado reiniciado en cada prueba:
//   vi.mock("../src/modules/mercadopago/conexionMercadoPago.service.js", async () => {
//     const { ConexionMercadoPagoServiceFalso } = await import("./ayudantes/conexionMercadoPagoFalsa.js");
//     return { ConexionMercadoPagoService: ConexionMercadoPagoServiceFalso };
//   });

export interface DatosDeConexionFalsa {
  accessToken: string;
  mpUserId: string;
}

export interface SolicitudDeConexion {
  metodo: "obtenerCliente" | "ejecutar";
  idNegocio: string;
}

// Estado compartido a propósito: el código bajo prueba crea su propia instancia del servicio.
const conexiones = new Map<string, DatosDeConexionFalsa>();
const revocados = new Set<string>();
const solicitudes: SolicitudDeConexion[] = [];
let conectarCualquiera = false;

/** Deja todos los negocios sin conexión y borra las solicitudes registradas. */
export const reiniciarConexionesFalsas = (): void => {
  conexiones.clear();
  revocados.clear();
  solicitudes.length = 0;
  conectarCualquiera = false;
};

/**
 * Para las pruebas con base que crean negocios al vuelo y no ejercen la conexión: todo negocio sin
 * registro explícito queda conectado con un token propio. `revocarNegocioFalso` y
 * `conectarNegocioFalso` siguen mandando sobre un negocio puntual.
 */
export const conectarCualquierNegocioFalso = (): void => {
  conectarCualquiera = true;
};

/** Conecta un negocio. Sin datos, su token y su cuenta son únicos por negocio. */
export const conectarNegocioFalso = (
  idNegocio: string,
  datos: Partial<DatosDeConexionFalsa> = {},
): DatosDeConexionFalsa => {
  const conexion: DatosDeConexionFalsa = {
    accessToken: datos.accessToken ?? `token-del-negocio-${idNegocio}`,
    mpUserId: datos.mpUserId ?? `cuenta-del-negocio-${idNegocio}`,
  };
  conexiones.set(idNegocio, conexion);
  revocados.delete(idNegocio);

  return conexion;
};

/** Deja el negocio como una conexión revocada: responde igual que un negocio sin conexión. */
export const revocarNegocioFalso = (idNegocio: string): void => {
  conexiones.delete(idNegocio);
  revocados.add(idNegocio);
};

/** Negocios a los que el código bajo prueba les pidió un cliente, en orden. */
export const solicitudesDeConexionFalsa = (): readonly SolicitudDeConexion[] => [...solicitudes];

// El SDK real no se construye: solo importa que el cliente lleve el token del negocio.
const clienteConToken = (accessToken: string): ClienteMercadoPago =>
  ({ accessToken }) as unknown as ClienteMercadoPago;

// Igual que el servicio real, solo un 401 cuenta como rechazo de las credenciales.
const fueRechazoDeCredenciales = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "status" in error && error.status === 401;

export class ConexionMercadoPagoServiceFalso
  implements Pick<ConexionMercadoPagoService, "obtenerCliente" | "ejecutar">
{
  async obtenerCliente(idNegocio: string): Promise<ClienteDelNegocio> {
    solicitudes.push({ metodo: "obtenerCliente", idNegocio });

    return this.resolver(idNegocio);
  }

  async ejecutar<T>(
    idNegocio: string,
    operacion: (cliente: ClienteDelNegocio) => Promise<T>,
  ): Promise<T> {
    solicitudes.push({ metodo: "ejecutar", idNegocio });

    try {
      return await operacion(this.resolver(idNegocio));
    } catch (error) {
      if (!fueRechazoDeCredenciales(error)) {
        throw error;
      }
    }

    // Un 401 se reintenta una vez; un segundo 401 revoca la conexión (NEG-023).
    try {
      return await operacion(this.resolver(idNegocio));
    } catch (error) {
      if (fueRechazoDeCredenciales(error)) {
        revocarNegocioFalso(idNegocio);
        throw new SinConexionMercadoPagoError();
      }

      throw error;
    }
  }

  private resolver(idNegocio: string): ClienteDelNegocio {
    const conexion =
      conexiones.get(idNegocio) ??
      (conectarCualquiera && !revocados.has(idNegocio)
        ? {
            accessToken: `token-del-negocio-${idNegocio}`,
            mpUserId: `cuenta-del-negocio-${idNegocio}`,
          }
        : undefined);

    if (!conexion) {
      throw new SinConexionMercadoPagoError();
    }

    return { cliente: clienteConToken(conexion.accessToken), mpUserId: conexion.mpUserId };
  }
}
