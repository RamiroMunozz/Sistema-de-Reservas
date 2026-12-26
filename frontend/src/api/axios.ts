import axios, { isAxiosError } from "axios";
import { vigilarDemora } from "./esperaServidor";
import { avisarSiFaltaPermiso } from "./faltaDePermiso";
import { URL_BASE_API, consultarSesion, renovarSesion } from "./sesion";

declare module "axios" {
  interface InternalAxiosRequestConfig {
    /** Usuario con el que salió el pedido: no se reintenta con la cuenta de otro. */
    idUsuarioSesion?: string;
    /** El pedido ya se reintentó tras renovar la sesión. */
    reintentoSesion?: boolean;
  }
}

const PREFIJO_BEARER = "Bearer ";

const api = axios.create({
  baseURL: URL_BASE_API,
});
vigilarDemora(api);

api.interceptors.request.use((config) => {
  const sesion = consultarSesion();

  if (sesion) {
    config.headers.Authorization = `${PREFIJO_BEARER}${sesion.token}`;
    config.idUsuarioSesion = sesion.user.id;
  }

  return config;
});

// Ante un 401 se renueva la sesión y se reintenta el pedido una sola vez (AUT-013).
api.interceptors.response.use(undefined, async (error: unknown) => {
  if (!isAxiosError(error) || error.response?.status !== 401) {
    return Promise.reject(error);
  }

  const pedido = error.config;
  const autorizacion: unknown = pedido?.headers.Authorization;

  if (
    !pedido ||
    typeof autorizacion !== "string" ||
    pedido.reintentoSesion ||
    pedido.url?.startsWith("/auth/")
  ) {
    return Promise.reject(error);
  }

  const resultado = await renovarSesion(
    autorizacion.slice(PREFIJO_BEARER.length),
  );

  if (
    resultado !== "renovada" ||
    consultarSesion()?.user.id !== pedido.idUsuarioSesion
  ) {
    return Promise.reject(error);
  }

  pedido.reintentoSesion = true;
  return api(pedido);
});

// Ante un 403 por falta de un acceso, el panel del empleado vuelve a consultarlos (ADM-067).
api.interceptors.response.use(undefined, (error: unknown) => {
  avisarSiFaltaPermiso(error);
  return Promise.reject(error);
});

export default api;
