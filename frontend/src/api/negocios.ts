import api from "./axios";
import type {
  CambiosDeNegocio,
  NegocioDelDueno,
  NegocioPublico,
} from "../types/index";
import type { IdTema } from "../utils/tema";

/** Consulta pública de un negocio por su dirección, vigente o anterior (NEG-006). */
export const consultarNegocioPublico = async (
  slug: string,
): Promise<NegocioPublico> => {
  const res = await api.get<NegocioPublico>(
    `/negocios/${encodeURIComponent(slug)}`,
  );
  return res.data;
};

/** Negocio del dueño con sesión; el servidor lo toma del token (ADM-052). */
export const consultarNegocioDelDueno = async (): Promise<NegocioDelDueno> => {
  const res = await api.get<NegocioDelDueno>("/admin/negocio");
  return res.data;
};

/** Edición parcial: el cuerpo lleva solo los campos modificados (ADM-053). */
export const editarNegocioDelDueno = async (
  cambios: CambiosDeNegocio,
): Promise<NegocioDelDueno> => {
  const res = await api.patch<NegocioDelDueno>("/admin/negocio", cambios);
  return res.data;
};

/** Cambia solo el tema del negocio del dueño (ADM-061). */
export const cambiarTemaDelNegocio = async (
  tema: IdTema,
): Promise<{ tema: string }> => {
  const res = await api.patch<{ tema: string }>("/admin/tema", { tema });
  return res.data;
};
