/**
 * Reglas puras de la sección "Datos del negocio" (ADM-055): avisos de la dirección y
 * reparto de los errores del servidor entre los campos.
 */
import { isAxiosError } from "axios";
import { mensajeDeError } from "./mensajeDeError";

// Copia del tope del servidor (NEG-026): solo decide si se muestra el aviso.
const TOPE_DIRECCIONES_ANTERIORES = 5;

/** Qué pasa con los enlaces al guardar la dirección escrita; vacío si no cambia. */
export const avisosDeDireccion = (
  vigente: string,
  escrita: string,
  anteriores: string[],
): string[] => {
  if (escrita === "" || escrita === vigente) return [];

  if (anteriores.includes(escrita)) {
    return [
      `La dirección /${escrita} vuelve a ser la vigente y /${vigente} pasa a ser una dirección anterior.`,
    ];
  }

  const avisos = [
    `La dirección anterior /${vigente} seguirá funcionando y llevará a la nueva.`,
  ];
  if (anteriores.length >= TOPE_DIRECCIONES_ANTERIORES) {
    // La lista llega de la más antigua a la más reciente (ADM-052).
    avisos.push(`La dirección /${anteriores[0]} dejará de funcionar.`);
  }
  return avisos;
};

export interface ErroresDeGuardado {
  nombre?: string;
  slug?: string;
  general?: string;
}

interface ErrorDeValidacion {
  errors?: { field: string; message: string }[];
}

export const erroresDeGuardado = (error: unknown): ErroresDeGuardado => {
  if (isAxiosError<ErrorDeValidacion>(error)) {
    const estado = error.response?.status;

    if (estado === 409) return { slug: "Esa dirección ya está en uso." };

    if (estado === 400) {
      const delCampo = (campo: string): string | undefined =>
        error.response?.data?.errors
          ?.filter((e) => e.field === campo)
          .map((e) => e.message.replace(/\.+$/, ""))
          .join(". ") || undefined;
      const nombre = delCampo("nombre");
      const slug = delCampo("slug");
      if (nombre !== undefined || slug !== undefined) return { nombre, slug };
    }
  }

  return {
    general: mensajeDeError(error, "No se pudieron guardar los datos del negocio."),
  };
};
