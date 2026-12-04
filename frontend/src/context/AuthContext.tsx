import React, { useEffect, useState } from "react";
import {
  cerrarSesionEnServidor,
  consultarSesion,
  guardarSesion,
  limpiarSesion,
  restaurarSesionODescartar,
  suscribirCambios,
  type SesionGuardada,
  type SesionRecibida,
} from "../api/sesion";
import { AuthContext } from "./authContextDef";

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [sesion, setSesion] = useState<SesionGuardada | null>(
    restaurarSesionODescartar,
  );

  // Refleja la renovación y el cierre hechos por el cliente HTTP o por otra pestaña.
  useEffect(
    () => suscribirCambios(() => setSesion(consultarSesion())),
    [],
  );

  const login = ({ accessToken, refreshToken, user }: SesionRecibida) => {
    const nueva: SesionGuardada = { token: accessToken, refreshToken, user };
    guardarSesion(nueva);
    setSesion(nueva);
  };

  const logout = () => {
    const anterior = consultarSesion();
    // Primero lo local, para que la pantalla responda aunque el servidor no lo haga.
    limpiarSesion();
    setSesion(null);
    if (anterior) void cerrarSesionEnServidor(anterior.refreshToken);
  };

  return (
    <AuthContext.Provider
      value={{
        user: sesion?.user ?? null,
        token: sesion?.token ?? null,
        isAuthenticated: sesion !== null,
        loading: false,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
