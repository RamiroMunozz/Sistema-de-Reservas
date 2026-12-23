import React, { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { consultarPerfil } from "../api/perfil";
import { FormularioContrasena } from "../components/FormularioContrasena";
import { FormularioDatosPersonales } from "../components/FormularioDatosPersonales";
import { useAuth } from "../context/useAuth";
import type { PerfilPropio } from "../types/index";
import { clasesAviso } from "../utils/estilosEstado";
import { mensajeDeError } from "../utils/mensajeDeError";

type CargaDelPerfil =
  | { estado: "cargando" }
  | { estado: "listo"; perfil: PerfilPropio }
  | { estado: "error"; mensaje: string };

const ContenidoPerfil: React.FC<{ idUsuario: string }> = ({ idUsuario }) => {
  const [carga, setCarga] = useState<CargaDelPerfil>({ estado: "cargando" });

  useEffect(() => {
    let vivo = true;

    consultarPerfil()
      .then((perfil) => {
        if (vivo) setCarga({ estado: "listo", perfil });
      })
      .catch((error: unknown) => {
        if (vivo) {
          setCarga({
            estado: "error",
            mensaje: mensajeDeError(error, "No se pudo cargar tu perfil."),
          });
        }
      });

    return () => {
      vivo = false;
    };
  }, []);

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <h1 className="text-3xl font-bold text-texto-fuerte mb-8">Mi perfil</h1>

      {carga.estado === "cargando" && (
        <p role="status" className="text-center text-texto-suave text-sm">
          Cargando tu perfil...
        </p>
      )}

      {carga.estado === "error" && (
        <div role="alert" className={`p-4 rounded-panel flex items-center gap-3 ${clasesAviso("error")} text-sm`}>
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{carga.mensaje}</span>
        </div>
      )}

      {carga.estado === "listo" && (
        <FormularioDatosPersonales idUsuario={idUsuario} perfil={carga.perfil} />
      )}

      {/* Fuera de la carga: se puede cambiar la contraseña aunque el perfil no llegue. */}
      <div className="mt-6">
        <FormularioContrasena idUsuario={idUsuario} />
      </div>
    </div>
  );
};

export const PerfilPage: React.FC = () => {
  const { user } = useAuth();
  // La clave descarta todo lo del usuario anterior si cambia la cuenta (AUT-037).
  return user && <ContenidoPerfil key={user.id} idUsuario={user.id} />;
};
