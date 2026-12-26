// Único dueño de la sesión en localStorage y de su renovación (AUT-012, AUT-024 a AUT-027).
import axios, { isAxiosError } from "axios";
import type { User } from "../types/index";
import { ROLES } from "../utils/rol";
import { vigilarDemora } from "./esperaServidor";

export const URL_BASE_API: string =
  import.meta.env.VITE_API_URL || "http://localhost:3000/api/v1";

export interface SesionGuardada {
  token: string;
  refreshToken: string;
  user: User;
}

/** Respuesta del registro, del inicio de sesión y de la renovación. */
export interface SesionRecibida {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export type ResultadoRenovacion = "renovada" | "cerrada" | "error";

const CLAVES = ["token", "refreshToken", "user"] as const;
const EVENTO_SESION = "sesion-cambiada";
const CANDADO_RENOVACION = "sesion-renovacion";

// Tope de espera: un pedido colgado retendría el candado y frenaría a todas las pestañas.
const TIEMPO_MAXIMO_SESION_MS = 10_000;

// Instancia sin interceptores: un 401 de la renovación no puede volver a renovar.
const clienteSesion = axios.create({
  baseURL: URL_BASE_API,
  timeout: TIEMPO_MAXIMO_SESION_MS,
});
vigilarDemora(clienteSesion);

const esUsuarioVigente = (valor: unknown): valor is User =>
  typeof valor === "object" &&
  valor !== null &&
  "id" in valor &&
  typeof valor.id === "string" &&
  "role" in valor &&
  ROLES.some((rol) => rol === valor.role);

/** Con el almacenamiento bloqueado por el navegador no hay sesión guardada (ADM-059). */
const leerClave = (clave: (typeof CLAVES)[number]): string | null => {
  try {
    return localStorage.getItem(clave);
  } catch {
    return null;
  }
};

/** Lee la sesión guardada sin modificar nada; `null` si está incompleta o no es válida. */
export function consultarSesion(): SesionGuardada | null {
  const token = leerClave("token");
  const refreshToken = leerClave("refreshToken");
  const usuarioGuardado = leerClave("user");

  if (!token || !refreshToken || !usuarioGuardado) return null;

  try {
    const user: unknown = JSON.parse(usuarioGuardado);
    return esUsuarioVigente(user) ? { token, refreshToken, user } : null;
  } catch (error) {
    console.error("Error al restaurar la sesión:", error);
    return null;
  }
}

const borrarClaves = (): void => {
  try {
    CLAVES.forEach((clave) => localStorage.removeItem(clave));
  } catch {
    // Sin almacenamiento no hay nada que borrar.
  }
};

/**
 * Restaura la sesión al cargar la aplicación y descarta los restos que no sirven
 * (sin token de refresco, con un rol anterior o ilegibles). No usarla ante cambios
 * de otra pestaña: puede verlos a medio escribir y borraría una sesión buena.
 */
export function restaurarSesionODescartar(): SesionGuardada | null {
  const sesion = consultarSesion();
  if (!sesion) borrarClaves();
  return sesion;
}

// El evento `storage` solo llega a las otras pestañas: esta se avisa con uno propio.
const avisarCambio = (): void => {
  window.dispatchEvent(new Event(EVENTO_SESION));
};

export function guardarSesion(sesion: SesionGuardada): void {
  localStorage.setItem("token", sesion.token);
  localStorage.setItem("refreshToken", sesion.refreshToken);
  localStorage.setItem("user", JSON.stringify(sesion.user));
  avisarCambio();
}

export function limpiarSesion(): void {
  borrarClaves();
  avisarCambio();
}

/** Cierre de mejor esfuerzo: la sesión local no depende de la respuesta (AUT-026). */
export async function cerrarSesionEnServidor(
  refreshToken: string,
): Promise<void> {
  try {
    await clienteSesion.post("/auth/logout", { refreshToken });
  } catch (error) {
    console.warn("No se pudo cerrar la sesión en el servidor:", error);
  }
}

/**
 * Resultado cuando la sesión guardada dejó de ser la que se envió a renovar: si es
 * del mismo usuario, otra pestaña ya la renovó y se usan sus tokens (AUT-025).
 */
const resultadoTrasCambio = (
  actual: SesionGuardada | null,
  enviada: SesionGuardada,
): ResultadoRenovacion =>
  actual?.user.id === enviada.user.id ? "renovada" : "cerrada";

async function pedirRenovacion(
  tokenQueFallo: string,
): Promise<ResultadoRenovacion> {
  const enviada = consultarSesion();
  if (!enviada) return "cerrada";
  // Otra pestaña renovó mientras se esperaba el candado.
  if (enviada.token !== tokenQueFallo) return "renovada";

  try {
    const { data } = await clienteSesion.post<SesionRecibida>("/auth/refresh", {
      refreshToken: enviada.refreshToken,
    });
    const actual = consultarSesion();

    if (actual?.refreshToken !== enviada.refreshToken) {
      const resultado = resultadoTrasCambio(actual, enviada);
      // La sesión se cerró durante el pedido: no se resucita. Si la renovó otra
      // pestaña no se pide el cierre, porque revocaría la sesión compartida.
      if (resultado === "cerrada") {
        void cerrarSesionEnServidor(data.refreshToken);
      }
      return resultado;
    }

    guardarSesion({
      token: data.accessToken,
      refreshToken: data.refreshToken,
      user: data.user,
    });
    return "renovada";
  } catch (error: unknown) {
    const estado = isAxiosError(error) ? error.response?.status : undefined;
    // Solo un 400 o un 401 terminan la sesión; la red, un 5xx o un 429 no (AUT-024).
    if (estado !== 400 && estado !== 401) return "error";

    const actual = consultarSesion();
    if (actual?.refreshToken !== enviada.refreshToken) {
      return resultadoTrasCambio(actual, enviada);
    }
    limpiarSesion();
    return "cerrada";
  }
}

// El candado ordena las renovaciones entre pestañas. Sin Web Locks (fuera de HTTPS y de
// localhost), dos pestañas pueden renovar con el mismo token: el servidor lo tolera con la
// gracia de 60 s y, tras una respuesta perdida, sin anular los reemplazos recientes (AUT-019).
const conCandado = async <T>(tarea: () => Promise<T>): Promise<Awaited<T>> =>
  navigator.locks
    ? navigator.locks.request(CANDADO_RENOVACION, tarea)
    : await tarea();

let renovacionEnCurso: Promise<ResultadoRenovacion> | null = null;

/** Una sola renovación a la vez, compartida por las peticiones simultáneas (AUT-025). */
export function renovarSesion(
  tokenQueFallo: string,
): Promise<ResultadoRenovacion> {
  renovacionEnCurso ??= conCandado(() =>
    pedirRenovacion(tokenQueFallo),
  ).finally(() => {
    renovacionEnCurso = null;
  });
  return renovacionEnCurso;
}

/**
 * Refleja un nombre editado en la sesión guardada, sin tocar los tokens (AUT-027). Espera a la
 * renovación en curso, que puede traer el nombre anterior. No escribe si la sesión se cerró o es
 * de otra cuenta. Nunca rechaza.
 */
export async function actualizarNombreGuardado(
  idUsuario: string,
  { firstName, lastName }: Pick<User, "firstName" | "lastName">,
): Promise<void> {
  try {
    // Sin Web Locks solo se puede ordenar con la renovación de esta pestaña. Con candado no se
    // espera: ella también lo pide y sería un bloqueo mutuo.
    if (!navigator.locks) await renovacionEnCurso;
    await conCandado(async () => {
      const actual = consultarSesion();
      if (actual?.user.id !== idUsuario) return;
      localStorage.setItem(
        "user",
        JSON.stringify({ ...actual.user, firstName, lastName }),
      );
      avisarCambio();
    });
  } catch (error) {
    console.warn("No se pudo actualizar el nombre guardado:", error);
  }
}

/** Avisa los cambios de sesión de esta y de las otras pestañas (AUT-027). */
export function suscribirCambios(alCambiar: () => void): () => void {
  const alCambiarAlmacen = (evento: StorageEvent) => {
    // `key` es `null` cuando otra pestaña vacía todo el almacenamiento.
    if (evento.key === null || CLAVES.some((clave) => clave === evento.key)) {
      alCambiar();
    }
  };

  window.addEventListener("storage", alCambiarAlmacen);
  window.addEventListener(EVENTO_SESION, alCambiar);

  return () => {
    window.removeEventListener("storage", alCambiarAlmacen);
    window.removeEventListener(EVENTO_SESION, alCambiar);
  };
}
