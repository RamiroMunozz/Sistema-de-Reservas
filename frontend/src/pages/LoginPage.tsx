import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import { useAuth } from "../context/useAuth.js";
import api from "../api/axios";
import type { SesionRecibida } from "../api/sesion";
import { Lock, Mail, AlertCircle } from "lucide-react";
import { clasesAviso } from "../utils/estilosEstado";
import {
  destinoTrasIngresar,
  estadoHaciaIngreso,
  type EstadoIngreso,
} from "../utils/ingreso";

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { data } = await api.post<SesionRecibida>("/auth/login", {
        email,
        password,
      });
      login(data);
      navigate(destinoTrasIngresar(location.state as EstadoIngreso | null), {
        replace: true,
      });
    } catch (err: unknown) {
      if (isAxiosError<{ detail?: string }>(err)) {
        setError(
          err.response?.data?.detail ||
            "Error al iniciar sesión. Verifique sus credenciales.",
        );
      } else {
        setError("Ocurrió un error inesperado al conectar con el servidor.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="bg-superficie border border-borde p-8 rounded-panel w-full max-w-md shadow-xl">
        <h2 className="text-2xl font-bold text-texto-fuerte mb-2 text-center">
          Bienvenido
        </h2>
        <p className="text-texto-suave text-sm text-center mb-6">
          Ingresá a tu cuenta para gestionar turnos
        </p>

        {error && (
          <div className={`mb-4 p-3 ${clasesAviso("error")} rounded-control flex items-center gap-2 text-sm`}>
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-texto uppercase tracking-wider mb-2">
              Correo Electrónico
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 w-4 h-4 text-texto-tenue" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ejemplo@correo.com"
                className="w-full bg-campo border border-borde-fuerte rounded-control py-2.5 pl-10 pr-4 text-texto-fuerte text-sm focus:outline-none focus:border-acento transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-texto uppercase tracking-wider mb-2">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 w-4 h-4 text-texto-tenue" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-campo border border-borde-fuerte rounded-control py-2.5 pl-10 pr-4 text-texto-fuerte text-sm focus:outline-none focus:border-acento transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-acento hover:bg-acento-hover disabled:opacity-50 text-sobre-acento font-bold py-2.5 rounded-control text-sm transition mt-2"
          >
            {loading ? "Ingresando..." : "Iniciar Sesión"}
          </button>
        </form>

        <p className="mt-4 text-sm text-texto-suave text-center">
          ¿No tenés cuenta?{" "}
          <Link
            to="/registro"
            state={estadoHaciaIngreso(location)}
            className="font-semibold text-acento-texto hover:text-acento-hover"
          >
            Crear cuenta
          </Link>
        </p>
      </div>
    </div>
  );
};
