import React, { useEffect, useRef, useState } from "react";
import { isAxiosError } from "axios";
import { crearEmpleado, editarEmpleado } from "../api/empleados";
import type { Empleado } from "../types/index";
import { ACCESOS, type Permiso } from "../utils/accesos";
import { CLASES_ENTRADA_PERFIL, CLASES_ETIQUETA_PERFIL } from "../utils/clasesCampo";
import { clasesAviso } from "../utils/estilosEstado";
import { erroresPorCampo, mensajeDeError } from "../utils/mensajeDeError";
import {
  avisoDelTelefono,
  clasificarTelefono,
  MENSAJE_TELEFONO_INVALIDO,
  telefonoAEnviar,
} from "../utils/telefono";
import { CasillasDeAccesos } from "./CasillasDeAccesos";
import { VentanaDialogo } from "./VentanaDialogo";

// En el orden en que se ven: el foco va al primero señalado.
const CAMPOS = ["firstName", "lastName", "email", "phone", "password", "permisos"] as const;
type Campo = (typeof CAMPOS)[number];
type CampoDeTexto = Exclude<Campo, "permisos">;

interface Errores {
  campos: Partial<Record<Campo, string>>;
  /** Solo cuando ningún campo queda señalado. */
  general?: string;
}

interface FormularioEmpleadoProps {
  /** Cuenta a editar, o `null` en el alta. Quien lo monta le pone `key` por empleado. */
  empleado: Empleado | null;
  /** La cuenta que se editaba ya no está (D40). */
  onNoEncontrado: (mensaje: string) => void;
  onGuardado: (empleado: Empleado) => void;
  onCerrar: () => void;
}

// Alta y edición de un empleado en una ventana (ADM-068, D40).
export const FormularioEmpleado: React.FC<FormularioEmpleadoProps> = ({
  empleado,
  onNoEncontrado,
  onGuardado,
  onCerrar,
}) => {
  const telefonoGuardado = clasificarTelefono(empleado?.phone ?? null);
  const notaDelTelefono = empleado ? avisoDelTelefono(telefonoGuardado) : null;
  const [datos, setDatos] = useState<Record<CampoDeTexto, string>>(() => ({
    firstName: empleado?.firstName ?? "",
    lastName: empleado?.lastName ?? "",
    email: empleado?.email ?? "",
    phone: telefonoGuardado.tipo === "local" ? telefonoGuardado.digitos : "",
    password: "",
  }));
  const [permisos, setPermisos] = useState<Permiso[]>(
    () =>
      empleado?.permisos ??
      ACCESOS.filter((acceso) => acceso.inicial).map((acceso) => acceso.permiso),
  );
  const [errores, setErrores] = useState<Errores | null>(null);
  const [guardando, setGuardando] = useState(false);
  // Objeto nuevo en cada envío fallido: repetir un error vuelve a mover el foco.
  const [fallo, setFallo] = useState<{ destino: Campo | "general" } | null>(null);
  const refFormulario = useRef<HTMLFormElement>(null);
  const refGeneral = useRef<HTMLDivElement>(null);
  const refNombre = useRef<HTMLInputElement>(null);
  const refApellido = useRef<HTMLInputElement>(null);
  const refCorreo = useRef<HTMLInputElement>(null);
  const refTelefono = useRef<HTMLInputElement>(null);
  const refContrasena = useRef<HTMLInputElement>(null);
  const refAccesos = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!fallo) return;
    const destinos = {
      general: refGeneral,
      firstName: refNombre,
      lastName: refApellido,
      email: refCorreo,
      phone: refTelefono,
      password: refContrasena,
      permisos: refAccesos,
    };
    destinos[fallo.destino].current?.focus();
  }, [fallo]);

  // Con el pedido en curso, Esc no debe cerrar la ventana.
  useEffect(() => {
    if (!guardando) return;
    const frenarEsc = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") evento.preventDefault();
    };
    window.addEventListener("keydown", frenarEsc, true);
    return () => window.removeEventListener("keydown", frenarEsc, true);
  }, [guardando]);

  const cerrar = () => {
    if (!guardando) {
      onCerrar();
      return;
    }
    // El navegador puede cerrar el `<dialog>` sin pasar por el teclado (gesto "atrás").
    const dialogo = refFormulario.current?.closest("dialog");
    if (dialogo && !dialogo.open) dialogo.showModal();
  };

  const limpiarError = (campo: Campo) =>
    setErrores(
      (actuales) =>
        actuales && { campos: { ...actuales.campos, [campo]: undefined } },
    );

  const mostrarErrores = (nuevos: Errores) => {
    setErrores(nuevos);
    setFallo({ destino: CAMPOS.find((campo) => nuevos.campos[campo]) ?? "general" });
  };

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;
    setErrores(null);
    setGuardando(true);
    const phone = telefonoAEnviar(telefonoGuardado, datos.phone);
    try {
      // Sin 10 dígitos va vacío: el servidor lo rechaza y señala a la vez los demás campos.
      const cuerpo = { ...datos, phone: phone ?? "", permisos };
      onGuardado(
        empleado ? await editarEmpleado(empleado.id, cuerpo) : await crearEmpleado(cuerpo),
      );
    } catch (error: unknown) {
      // El error no se registra: lleva el cuerpo del pedido, con la contraseña.
      const porCampo = erroresPorCampo(error);
      const campos: Errores["campos"] = {};
      for (const campo of CAMPOS) {
        if (porCampo[campo]) campos[campo] = porCampo[campo];
      }
      if (campos.phone && phone === null) campos.phone = MENSAJE_TELEFONO_INVALIDO;
      const mensaje = mensajeDeError(
        error,
        "Ocurrió un error inesperado al conectar con el servidor.",
      );
      if (empleado && isAxiosError(error) && error.response?.status === 404) {
        onNoEncontrado(mensaje);
        return;
      }
      // Un 409 solo puede venir del correo.
      if (isAxiosError(error) && error.response?.status === 409) campos.email = mensaje;
      mostrarErrores(
        Object.keys(campos).length > 0 ? { campos } : { campos, general: mensaje },
      );
      setGuardando(false);
    }
  };

  /** Atributos comunes de los campos de texto. */
  const atributosDe = (campo: CampoDeTexto, idNota?: string) => {
    const conError = Boolean(errores?.campos[campo]);
    const descripciones = [idNota, conError ? `empleado-${campo}-error` : undefined]
      .filter(Boolean)
      .join(" ");

    return {
      id: `empleado-${campo}`,
      value: datos[campo],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
        const { value } = e.target;
        setDatos((actuales) => ({ ...actuales, [campo]: value }));
        limpiarError(campo);
      },
      // `readOnly` y no `disabled`: un campo deshabilitado pierde el foco.
      readOnly: guardando,
      autoComplete: "off",
      "aria-required": true,
      "aria-invalid": conError || undefined,
      "aria-describedby": descripciones || undefined,
      className: CLASES_ENTRADA_PERFIL,
    };
  };

  const errorDe = (campo: CampoDeTexto) =>
    errores?.campos[campo] && (
      <p
        id={`empleado-${campo}-error`}
        role="alert"
        className="mt-1 text-xs text-error break-words"
      >
        {errores.campos[campo]}
      </p>
    );

  return (
    <VentanaDialogo
      titulo={empleado ? "Editar empleado" : "Agregar empleado"}
      onCerrar={cerrar}
      ancho="ancha"
    >
      <form ref={refFormulario} onSubmit={guardar} noValidate className="space-y-4">
        {errores?.general && (
          <div
            ref={refGeneral}
            role="alert"
            tabIndex={-1}
            className={`p-3 rounded-control text-sm break-words ${clasesAviso("error")}`}
          >
            {errores.general}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="empleado-firstName" className={CLASES_ETIQUETA_PERFIL}>
              Nombre
            </label>
            <input ref={refNombre} type="text" {...atributosDe("firstName")} />
            {errorDe("firstName")}
          </div>

          <div className="min-w-0">
            <label htmlFor="empleado-lastName" className={CLASES_ETIQUETA_PERFIL}>
              Apellido
            </label>
            <input ref={refApellido} type="text" {...atributosDe("lastName")} />
            {errorDe("lastName")}
          </div>

          <div className="min-w-0">
            <label htmlFor="empleado-email" className={CLASES_ETIQUETA_PERFIL}>
              Correo
            </label>
            <input ref={refCorreo} type="email" {...atributosDe("email")} />
            {errorDe("email")}
          </div>

          <div className="min-w-0">
            <label htmlFor="empleado-phone" className={CLASES_ETIQUETA_PERFIL}>
              Teléfono
            </label>
            <div className="flex items-stretch gap-2">
              <span className="flex items-center px-3 rounded-control border border-borde-fuerte bg-superficie text-texto text-sm font-semibold select-none">
                +54 9
              </span>
              <input
                ref={refTelefono}
                type="tel"
                inputMode="numeric"
                placeholder="11 5555 1234"
                {...atributosDe("phone", notaDelTelefono ? "empleado-phone-nota" : undefined)}
                className={`${CLASES_ENTRADA_PERFIL} flex-1 min-w-0`}
              />
            </div>
            {notaDelTelefono && (
              <p id="empleado-phone-nota" className="mt-1 text-xs text-texto-suave break-words">
                {notaDelTelefono}
              </p>
            )}
            {errorDe("phone")}
          </div>

          <div className="min-w-0">
            <label htmlFor="empleado-password" className={CLASES_ETIQUETA_PERFIL}>
              {empleado ? "Nueva contraseña" : "Contraseña inicial"}
            </label>
            <input
              ref={refContrasena}
              type="password"
              {...atributosDe("password", "empleado-password-nota")}
              autoComplete="new-password"
              aria-required={empleado ? undefined : true}
            />
            <p id="empleado-password-nota" className="mt-1 text-xs text-texto-suave">
              {empleado
                ? "Déjala vacía para no cambiarla. Si la cambias, se cierran las sesiones del empleado."
                : "El empleado puede cambiarla desde Mi Perfil."}
            </p>
            {errorDe("password")}
          </div>
        </div>

        <CasillasDeAccesos
          marcados={permisos}
          error={errores?.campos.permisos}
          soloLectura={guardando}
          refPrimera={refAccesos}
          onCambio={(nuevos) => {
            setPermisos(nuevos);
            limpiarError("permisos");
          }}
        />

        {/* `aria-disabled` y no `disabled`: el botón con el foco no lo pierde durante el pedido. */}
        <div className="flex flex-wrap justify-end gap-2 border-t border-borde pt-4">
          <button
            type="button"
            onClick={cerrar}
            aria-disabled={guardando || undefined}
            className="min-h-11 px-4 py-2 bg-superficie border border-borde-fuerte text-texto hover:text-texto-fuerte font-bold rounded-control text-sm transition aria-disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="submit"
            aria-disabled={guardando || undefined}
            className="min-h-11 px-4 py-2 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition aria-disabled:opacity-50"
          >
            {guardando ? "Guardando..." : "Guardar"}
          </button>
        </div>
      </form>
    </VentanaDialogo>
  );
};
