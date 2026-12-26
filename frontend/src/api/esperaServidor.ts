// Pedidos a la API que tardan en responder porque el servidor está iniciando (ADM-069).
import { getAdapter, type AxiosInstance } from "axios";

const DEMORA_PARA_AVISAR_MS = 5_000;

const demorados = new Set<symbol>();
const suscriptores = new Set<() => void>();

const avisar = (): void => suscriptores.forEach((alCambiar) => alCambiar());

/** Empieza a medir un pedido y devuelve la función que lo descuenta. */
const registrarPedido = (): (() => void) => {
  const pedido = Symbol();
  const temporizador = setTimeout(() => {
    demorados.add(pedido);
    avisar();
  }, DEMORA_PARA_AVISAR_MS);

  return () => {
    clearTimeout(temporizador);
    if (demorados.delete(pedido)) avisar();
  };
};

/**
 * Envuelve el adaptador del cliente para medir cada intento real, sin cambiar el pedido ni su
 * resultado. Se llama una sola vez por cliente.
 */
export const vigilarDemora = (cliente: AxiosInstance): void => {
  const original = cliente.defaults.adapter;

  cliente.defaults.adapter = async (config) => {
    const terminar = registrarPedido();
    try {
      return await getAdapter(original)(config);
    } finally {
      terminar();
    }
  };
};

export const suscribirDemora = (alCambiar: () => void): (() => void) => {
  suscriptores.add(alCambiar);
  return () => {
    suscriptores.delete(alCambiar);
  };
};

/** Verdadero mientras quede al menos un pedido demorado. */
export const hayDemora = (): boolean => demorados.size > 0;
