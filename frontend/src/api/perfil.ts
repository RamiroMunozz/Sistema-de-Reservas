import api from "./axios";
import type { CambioDeContrasena, CambiosDePerfil, PerfilPropio } from "../types/index";

/** Perfil del usuario de la sesión; el servidor lo identifica por el token (AUT-032). */
export const consultarPerfil = async (): Promise<PerfilPropio> => {
  const res = await api.get<PerfilPropio>("/perfil");
  return res.data;
};

/** Edita los datos propios y devuelve el perfil ya normalizado (AUT-033). */
export const editarPerfil = async (cambios: CambiosDePerfil): Promise<PerfilPropio> => {
  const res = await api.patch<PerfilPropio>("/perfil", cambios);
  return res.data;
};

/** Cambia la contraseña propia; el servidor cierra las demás sesiones (AUT-034). */
export const cambiarContrasena = async (cambio: CambioDeContrasena): Promise<void> => {
  await api.put("/perfil/contrasena", cambio);
};
