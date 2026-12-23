import React, { useEffect, useRef, useState } from "react";
import { cambiarContrasena } from "../api/perfil";
import { consultarSesion } from "../api/sesion";
import type { AvisoDeError } from "../types/index";
import { campoDelCambio, type CampoDelCambio } from "../utils/campoDelCambio";
import { CLASES_ENTRADA_PERFIL, CLASES_ETIQUETA_PERFIL } from "../utils/clasesCampo";
import { clasesAviso } from "../utils/estilosEstado";
import { mensajeDeError } from "../utils/mensajeDeError";

type Campo = CampoDelCambio | "confirmacion";

const ID_AVISO = "perfil-contrasena-error";
const CAMPOS_VACIOS: Record<Campo, string> = {
  passwordActual: "",
  passwordNueva: "",
  confirmacion: "",
};

interface FormularioContrasenaProps {
  /** Usuario de la sesión para el que se abrió la página. */
  idUsuario: string;
}

export const FormularioContrasena: React.FC<FormularioContrasenaProps> = ({ idUsuario }) => {
  // Las contraseñas viven solo en este estado: ni almacenamiento, ni consola, ni URL.
  const [campos, setCampos] = useState(CAMPOS_VACIOS);
  const [aviso, setAviso] = useState<AvisoDeError<Campo> | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [cambiada, setCambiada] = useState(false);
  const refAviso = useRef<HTMLDivElement>(null);
  const refActual = useRef<HTMLInputElement>(null);
  const refNueva = useRef<HTMLInputElement>(null);
  const refConfirmacion = useRef<HTMLInputElement>(null);
  const refBoton = useRef<HTMLButtonElement>(null);

  // `aviso` es un objeto nuevo en cada fallo: repetir un error vuelve a mover el foco.
  useEffect(() => {
    if (!aviso) return;
    const entradas = {
      passwordActual: refActual,
      passwordNueva: refNueva,
      confirmacion: refConfirmacion,
    };
    const primero = aviso.campos[0];
    (primero ? entradas[primero] : refAviso).current?.focus();
  }, [aviso]);

  // El botón pierde el foco al deshabilitarse: vuelve a él, salvo que ya esté en otro elemento.
  useEffect(() => {
    if (cambiada && document.activeElement === document.body) refBoton.current?.focus();
  }, [cambiada]);

  const cambiar = (campo: Campo) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    setCampos((actuales) => ({ ...actuales, [campo]: value }));
    setAviso(null);
    setCambiada(false);
  };

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cambiando) return;
    // La cuenta pudo cambiar en otra pestaña antes de que llegue el aviso (AUT-037). El token de
    // refresco se lee ahora: el guardado pudo rotar desde que se abrió la página.
    const sesion = consultarSesion();
    if (sesion?.user.id !== idUsuario) return;
    setAviso(null);
    setCambiada(false);

    if (campos.passwordNueva !== campos.confirmacion) {
      setAviso({ texto: "Las contraseñas no coinciden.", campos: ["confirmacion"] });
      return;
    }

    setCambiando(true);
    try {
      await cambiarContrasena({
        passwordActual: campos.passwordActual,
        passwordNueva: campos.passwordNueva,
        refreshToken: sesion.refreshToken,
      });
      setCampos(CAMPOS_VACIOS);
      setCambiada(true);
    } catch (error: unknown) {
      const campo = campoDelCambio(error);
      setAviso({
        texto: mensajeDeError(error, "Ocurrió un error inesperado al conectar con el servidor."),
        campos: campo ? [campo] : [],
      });
    } finally {
      setCambiando(false);
    }
  };

  /** Atributos comunes de los tres campos. */
  const atributosDe = (campo: Campo) => {
    const conError = aviso?.campos.includes(campo) ?? false;

    return {
      type: "password",
      required: true,
      value: campos[campo],
      onChange: cambiar(campo),
      // `readOnly` y no `disabled`: un campo deshabilitado pierde el foco.
      readOnly: cambiando,
      "aria-invalid": conError || undefined,
      "aria-describedby": conError ? ID_AVISO : undefined,
      className: CLASES_ENTRADA_PERFIL,
    };
  };

  return (
    <section className="bg-superficie border border-borde rounded-panel p-5">
      <h2 className="text-lg font-bold text-texto-fuerte mb-4">Contraseña</h2>
      <form onSubmit={enviar} className="space-y-4">
        {aviso && (
          <div
            id={ID_AVISO}
            ref={refAviso}
            role="alert"
            tabIndex={-1}
            className={`p-3 rounded-control text-sm break-words ${clasesAviso("error")}`}
          >
            {aviso.texto}
          </div>
        )}

        <div>
          <label htmlFor="perfil-contrasena-actual" className={CLASES_ETIQUETA_PERFIL}>
            Contraseña actual
          </label>
          <input
            id="perfil-contrasena-actual"
            ref={refActual}
            autoComplete="current-password"
            {...atributosDe("passwordActual")}
          />
        </div>

        <div>
          <label htmlFor="perfil-contrasena-nueva" className={CLASES_ETIQUETA_PERFIL}>
            Contraseña nueva
          </label>
          <input
            id="perfil-contrasena-nueva"
            ref={refNueva}
            autoComplete="new-password"
            {...atributosDe("passwordNueva")}
          />
        </div>

        <div>
          <label htmlFor="perfil-contrasena-confirmacion" className={CLASES_ETIQUETA_PERFIL}>
            Confirmar contraseña nueva
          </label>
          <input
            id="perfil-contrasena-confirmacion"
            ref={refConfirmacion}
            autoComplete="new-password"
            {...atributosDe("confirmacion")}
          />
        </div>

        {/* La región existe siempre para que se anuncie el cambio de su texto. */}
        <div role="status">
          {cambiada && (
            <p className={`p-3 rounded-control text-sm ${clasesAviso("exito")}`}>
              Contraseña cambiada. Las demás sesiones se cerraron.
            </p>
          )}
        </div>

        <button
          ref={refBoton}
          type="submit"
          disabled={cambiando}
          className="min-h-11 px-4 py-2 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition disabled:opacity-50"
        >
          {cambiando ? "Cambiando..." : "Cambiar contraseña"}
        </button>
      </form>
    </section>
  );
};
