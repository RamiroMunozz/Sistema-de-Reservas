import api from "./axios";
import type { NegocioDelDueno, NegocioPublico } from "../types/index";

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
