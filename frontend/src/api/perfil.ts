import api from "./axios";
import type { PerfilPropio } from "../types/index";

/** Perfil del usuario de la sesión; el servidor lo identifica por el token (AUT-032). */
export const consultarPerfil = async (): Promise<PerfilPropio> => {
  const res = await api.get<PerfilPropio>("/perfil");
  return res.data;
};
