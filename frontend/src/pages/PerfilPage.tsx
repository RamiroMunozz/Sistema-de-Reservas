import React, { useEffect, useState } from "react";
import { AlertCircle } from "lucide-react";
import { consultarPerfil } from "../api/perfil";
import { useAuth } from "../context/useAuth";
import type { PerfilPropio } from "../types/index";
import { clasesAviso } from "../utils/estilosEstado";
import { mensajeDeError } from "../utils/mensajeDeError";

type CargaDelPerfil =
  | { estado: "cargando" }
  | { estado: "listo"; perfil: PerfilPropio }
  | { estado: "error"; mensaje: string };

const DatosPersonales: React.FC<{ perfil: PerfilPropio }> = ({ perfil }) => {
  const datos = [
    { rotulo: "Correo electrónico", valor: perfil.email },
    { rotulo: "Nombre", valor: perfil.firstName },
    { rotulo: "Apellido", valor: perfil.lastName },
    { rotulo: "Teléfono", valor: perfil.phone || "Sin teléfono" },
  ];

  return (
    <section className="bg-superficie border border-borde rounded-panel p-5">
      <h2 className="text-lg font-bold text-texto-fuerte mb-4">Datos personales</h2>
      <dl className="space-y-3">
        {datos.map(({ rotulo, valor }) => (
          <div key={rotulo}>
            <dt className="text-xs text-texto-suave">{rotulo}</dt>
            <dd className="text-sm text-texto break-words">{valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

const ContenidoPerfil: React.FC = () => {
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

      {carga.estado === "listo" && <DatosPersonales perfil={carga.perfil} />}
    </div>
  );
};

export const PerfilPage: React.FC = () => {
  const { user } = useAuth();
  // La clave descarta todo lo del usuario anterior si cambia la cuenta (AUT-037).
  return user && <ContenidoPerfil key={user.id} />;
};
