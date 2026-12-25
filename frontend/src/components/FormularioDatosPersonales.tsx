import React, { useEffect, useRef, useState } from "react";
import { editarPerfil } from "../api/perfil";
import { actualizarNombreGuardado, consultarSesion } from "../api/sesion";
import type { AvisoDeError, PerfilPropio } from "../types/index";
import { CLASES_ENTRADA_PERFIL, CLASES_ETIQUETA_PERFIL } from "../utils/clasesCampo";
import { clasesAviso } from "../utils/estilosEstado";
import { camposConError, mensajeDeError } from "../utils/mensajeDeError";
import { ETIQUETAS_ROL } from "../utils/rol";
import {
  clasificarTelefono,
  MENSAJE_TELEFONO_INVALIDO,
  telefonoAEnviar,
  type TelefonoGuardado,
} from "../utils/telefono";

// En el orden en que se ven: el foco va al primero señalado.
const CAMPOS = ["firstName", "lastName", "phone"] as const;
type Campo = (typeof CAMPOS)[number];

const ID_AVISO = "perfil-datos-error";
const ID_AVISO_TELEFONO = "perfil-telefono-aviso";

const avisoDelTelefono = (telefono: TelefonoGuardado): string | null => {
  switch (telefono.tipo) {
    case "otroFormato":
      return `Teléfono actual: ${telefono.valor}`;
    case "falta":
      return "Falta el teléfono. Es obligatorio para guardar los datos.";
    case "invalido":
      return `El teléfono guardado (${telefono.valor}) no es válido. Es necesario escribir uno nuevo para guardar los datos.`;
    case "local":
      return null;
  }
};

const camposDe = (perfil: PerfilPropio): Record<Campo, string> => {
  const telefono = clasificarTelefono(perfil.phone);
  return {
    firstName: perfil.firstName,
    lastName: perfil.lastName,
    phone: telefono.tipo === "local" ? telefono.digitos : "",
  };
};

interface FormularioDatosPersonalesProps {
  /** Usuario de la sesión para el que se cargó la página. */
  idUsuario: string;
  perfil: PerfilPropio;
}

export const FormularioDatosPersonales: React.FC<FormularioDatosPersonalesProps> = ({
  idUsuario,
  perfil,
}) => {
  const [vigente, setVigente] = useState(perfil);
  const [campos, setCampos] = useState(() => camposDe(perfil));
  const [aviso, setAviso] = useState<AvisoDeError<Campo> | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [guardado, setGuardado] = useState(false);
  const refAviso = useRef<HTMLDivElement>(null);
  const refNombre = useRef<HTMLInputElement>(null);
  const refApellido = useRef<HTMLInputElement>(null);
  const refTelefono = useRef<HTMLInputElement>(null);
  const refBoton = useRef<HTMLButtonElement>(null);

  const telefonoGuardado = clasificarTelefono(vigente.phone);
  const notaDelTelefono = avisoDelTelefono(telefonoGuardado);

  // `aviso` es un objeto nuevo en cada fallo: repetir un error vuelve a mover el foco.
  useEffect(() => {
    if (!aviso) return;
    const entradas = { firstName: refNombre, lastName: refApellido, phone: refTelefono };
    const primero = aviso.campos[0];
    (primero ? entradas[primero] : refAviso).current?.focus();
  }, [aviso]);

  // El botón pierde el foco al deshabilitarse: vuelve a él, salvo que ya esté en otro elemento.
  useEffect(() => {
    if (guardado && document.activeElement === document.body) refBoton.current?.focus();
  }, [guardado]);

  const cambiar = (campo: Campo) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const { value } = e.target;
    setCampos((actuales) => ({ ...actuales, [campo]: value }));
    setAviso(null);
    setGuardado(false);
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    // La cuenta pudo cambiar en otra pestaña antes de que llegue el aviso (AUT-037).
    if (consultarSesion()?.user.id !== idUsuario) return;
    setAviso(null);
    setGuardado(false);

    const phone = telefonoAEnviar(telefonoGuardado, campos.phone);
    if (phone === null) {
      setAviso({ texto: MENSAJE_TELEFONO_INVALIDO, campos: ["phone"] });
      return;
    }

    setGuardando(true);
    try {
      const actualizado = await editarPerfil({
        firstName: campos.firstName,
        lastName: campos.lastName,
        phone,
      });
      setVigente(actualizado);
      setCampos(camposDe(actualizado));
      setGuardado(true);
      // Sin esperarla: los datos ya están guardados y el candado puede tardar.
      void actualizarNombreGuardado(idUsuario, actualizado);
    } catch (error: unknown) {
      const senalados = camposConError(error);
      setAviso({
        texto: mensajeDeError(
          error,
          "Ocurrió un error inesperado al conectar con el servidor.",
        ),
        campos: CAMPOS.filter((campo) => senalados.includes(campo)),
      });
    } finally {
      setGuardando(false);
    }
  };

  /** Atributos comunes de los tres campos editables. */
  const atributosDe = (campo: Campo, idNota?: string) => {
    const conError = aviso?.campos.includes(campo) ?? false;
    const descripciones = [idNota, conError ? ID_AVISO : undefined].filter(Boolean).join(" ");

    return {
      value: campos[campo],
      onChange: cambiar(campo),
      // `readOnly` y no `disabled`: un campo deshabilitado pierde el foco.
      readOnly: guardando,
      // Sin `required` nativo, que mostraría el aviso del navegador en lugar del propio.
      "aria-required": true,
      "aria-invalid": conError || undefined,
      "aria-describedby": descripciones || undefined,
      className: CLASES_ENTRADA_PERFIL,
    };
  };

  return (
    <section className="bg-superficie border border-borde rounded-panel p-5">
      <h2 className="text-lg font-bold text-texto-fuerte mb-4">Datos personales</h2>
      <form onSubmit={guardar} className="space-y-4">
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
          <label htmlFor="perfil-correo" className={CLASES_ETIQUETA_PERFIL}>
            Correo electrónico
          </label>
          <input
            id="perfil-correo"
            type="email"
            readOnly
            autoComplete="email"
            value={vigente.email}
            className={CLASES_ENTRADA_PERFIL}
          />
        </div>

        {/* Texto y no campo: el rol no se edita (AUT-041). */}
        <div>
          <p className={CLASES_ETIQUETA_PERFIL}>Rol</p>
          <p className="text-sm text-texto-fuerte">{ETIQUETAS_ROL[vigente.role]}</p>
        </div>

        <div>
          <label htmlFor="perfil-nombre" className={CLASES_ETIQUETA_PERFIL}>
            Nombre
          </label>
          <input
            id="perfil-nombre"
            ref={refNombre}
            type="text"
            autoComplete="given-name"
            {...atributosDe("firstName")}
          />
        </div>

        <div>
          <label htmlFor="perfil-apellido" className={CLASES_ETIQUETA_PERFIL}>
            Apellido
          </label>
          <input
            id="perfil-apellido"
            ref={refApellido}
            type="text"
            autoComplete="family-name"
            {...atributosDe("lastName")}
          />
        </div>

        <div>
          <label htmlFor="perfil-telefono" className={CLASES_ETIQUETA_PERFIL}>
            Teléfono
          </label>
          <div className="flex items-stretch gap-2">
            <span className="flex items-center px-3 rounded-control border border-borde-fuerte bg-superficie text-texto text-sm font-semibold select-none">
              +54 9
            </span>
            <input
              id="perfil-telefono"
              ref={refTelefono}
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              placeholder="11 5555 1234 (sin 0 ni 15)"
              {...atributosDe("phone", notaDelTelefono ? ID_AVISO_TELEFONO : undefined)}
              className={`${CLASES_ENTRADA_PERFIL} flex-1 min-w-0`}
            />
          </div>
          {notaDelTelefono && (
            <p id={ID_AVISO_TELEFONO} className="mt-1.5 text-xs text-texto-suave break-words">
              {notaDelTelefono}
            </p>
          )}
        </div>

        {/* La región existe siempre para que se anuncie el cambio de su texto. */}
        <div role="status">
          {guardado && (
            <p className={`p-3 rounded-control text-sm ${clasesAviso("exito")}`}>
              Datos guardados.
            </p>
          )}
        </div>

        <button
          ref={refBoton}
          type="submit"
          disabled={guardando}
          className="min-h-11 px-4 py-2 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition disabled:opacity-50"
        >
          {guardando ? "Guardando..." : "Guardar cambios"}
        </button>
      </form>
    </section>
  );
};
