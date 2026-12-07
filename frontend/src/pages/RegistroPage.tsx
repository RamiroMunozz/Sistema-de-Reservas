import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth.js";
import api from "../api/axios";
import type { SesionRecibida } from "../api/sesion";
import { Lock, Mail, User, AlertCircle } from "lucide-react";
import {
  destinoTrasIngresar,
  estadoHaciaIngreso,
  type EstadoIngreso,
} from "../utils/ingreso";
import {
  MENSAJE_TELEFONO_INVALIDO,
  telefonoInternacional,
} from "../utils/telefono";
import { mensajeDeError } from "../utils/mensajeDeError";

const CLASES_ETIQUETA =
  "block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2";
const CLASES_CAMPO =
  "w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 pr-4 text-white text-sm focus:outline-none focus:border-emerald-500 transition";
const CLASES_ICONO = "absolute left-3 top-3 w-4 h-4 text-slate-500";

const FORMULARIO_VACIO = {
  firstName: "",
  lastName: "",
  email: "",
  telefono: "",
  password: "",
  confirmacion: "",
};

type CampoRegistro = keyof typeof FORMULARIO_VACIO;

export const RegistroPage: React.FC = () => {
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const cambiar =
    (campo: CampoRegistro) => (e: React.ChangeEvent<HTMLInputElement>) => {
      const { value } = e.target;
      setFormulario((actual) => ({ ...actual, [campo]: value }));
    };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const { firstName, lastName, email, password, confirmacion } = formulario;
    if (password !== confirmacion) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    const phone = telefonoInternacional(formulario.telefono);
    if (!phone) {
      setError(MENSAJE_TELEFONO_INVALIDO);
      return;
    }

    setLoading(true);
    try {
      const { data } = await api.post<SesionRecibida>("/auth/register", {
        firstName,
        lastName,
        email,
        phone,
        password,
      });
      login(data);
      navigate(destinoTrasIngresar(location.state as EstadoIngreso | null), {
        replace: true,
      });
    } catch (err: unknown) {
      setError(
        mensajeDeError(
          err,
          "Ocurrió un error inesperado al conectar con el servidor.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-8">
      <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl w-full max-w-md shadow-xl">
        <h2 className="text-2xl font-bold text-white mb-2 text-center">
          Crear cuenta
        </h2>
        <p className="text-slate-400 text-sm text-center mb-6">
          Registrate para reservar y ver tus turnos
        </p>

        {error && (
          <div
            role="alert"
            className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 text-red-400 text-sm"
          >
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="registro-nombre" className={CLASES_ETIQUETA}>
              Nombre
            </label>
            <div className="relative">
              <User className={CLASES_ICONO} />
              <input
                id="registro-nombre"
                type="text"
                required
                autoComplete="given-name"
                value={formulario.firstName}
                onChange={cambiar("firstName")}
                className={`${CLASES_CAMPO} pl-10`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="registro-apellido" className={CLASES_ETIQUETA}>
              Apellido
            </label>
            <div className="relative">
              <User className={CLASES_ICONO} />
              <input
                id="registro-apellido"
                type="text"
                required
                autoComplete="family-name"
                value={formulario.lastName}
                onChange={cambiar("lastName")}
                className={`${CLASES_CAMPO} pl-10`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="registro-correo" className={CLASES_ETIQUETA}>
              Correo Electrónico
            </label>
            <div className="relative">
              <Mail className={CLASES_ICONO} />
              <input
                id="registro-correo"
                type="email"
                required
                autoComplete="email"
                value={formulario.email}
                onChange={cambiar("email")}
                placeholder="ejemplo@correo.com"
                className={`${CLASES_CAMPO} pl-10`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="registro-telefono" className={CLASES_ETIQUETA}>
              Teléfono
            </label>
            <div className="flex items-stretch gap-2">
              <span className="flex items-center px-3 rounded-lg border border-slate-800 bg-slate-900 text-slate-300 text-sm font-semibold select-none">
                +54 9
              </span>
              <input
                id="registro-telefono"
                type="tel"
                inputMode="numeric"
                required
                autoComplete="tel-national"
                value={formulario.telefono}
                onChange={cambiar("telefono")}
                placeholder="11 5555 1234 (sin 0 ni 15)"
                aria-describedby="registro-telefono-aviso"
                className={`${CLASES_CAMPO} flex-1 min-w-0 pl-4`}
              />
            </div>
            <p
              id="registro-telefono-aviso"
              className="mt-1.5 text-xs text-slate-400"
            >
              El negocio verá este número
            </p>
          </div>

          <div>
            <label htmlFor="registro-contrasena" className={CLASES_ETIQUETA}>
              Contraseña
            </label>
            <div className="relative">
              <Lock className={CLASES_ICONO} />
              <input
                id="registro-contrasena"
                type="password"
                required
                autoComplete="new-password"
                value={formulario.password}
                onChange={cambiar("password")}
                placeholder="••••••••"
                className={`${CLASES_CAMPO} pl-10`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="registro-confirmacion" className={CLASES_ETIQUETA}>
              Confirmar contraseña
            </label>
            <div className="relative">
              <Lock className={CLASES_ICONO} />
              <input
                id="registro-confirmacion"
                type="password"
                required
                autoComplete="new-password"
                value={formulario.confirmacion}
                onChange={cambiar("confirmacion")}
                placeholder="••••••••"
                className={`${CLASES_CAMPO} pl-10`}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold py-2.5 rounded-lg text-sm transition mt-2"
          >
            {loading ? "Creando cuenta..." : "Crear cuenta"}
          </button>
        </form>

        <p className="mt-4 text-sm text-slate-400 text-center">
          ¿Ya tenés cuenta?{" "}
          <Link
            to="/login"
            state={estadoHaciaIngreso(location)}
            className="font-semibold text-emerald-400 hover:text-emerald-300"
          >
            Iniciar Sesión
          </Link>
        </p>
      </div>
    </div>
  );
};
