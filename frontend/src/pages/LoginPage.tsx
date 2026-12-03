import React, { useState } from "react";
import { useLocation, useNavigate, type Location } from "react-router-dom";
import { isAxiosError } from "axios";
import { useAuth } from "../context/useAuth.js";
import api from "../api/axios";
import type { SesionRecibida } from "../api/sesion";
import { Lock, Mail, AlertCircle } from "lucide-react";

/** Estado de navegación que deja `ProtectedRoute` al redirigir al ingreso. */
interface EstadoIngreso {
  from?: Partial<Pick<Location, "pathname" | "search">>;
}

/** Ruta interna de origen o, si no la hay, la raíz (AUT-012). */
const destinoTrasIngresar = (estado: EstadoIngreso | null): string => {
  const ruta = estado?.from?.pathname;

  if (!ruta?.startsWith("/") || ruta.startsWith("//") || ruta === "/login") {
    return "/";
  }
  return `${ruta}${estado?.from?.search ?? ""}`;
};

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
      <div className="bg-slate-900 border border-slate-800 p-8 rounded-2xl w-full max-w-md shadow-xl">
        <h2 className="text-2xl font-bold text-white mb-2 text-center">
          Bienvenido
        </h2>
        <p className="text-slate-400 text-sm text-center mb-6">
          Ingresá a tu cuenta para gestionar turnos
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 text-red-400 text-sm">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Correo Electrónico
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ejemplo@correo.com"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-emerald-500 transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-2">
              Contraseña
            </label>
            <div className="relative">
              <Lock className="absolute left-3 top-3 w-4 h-4 text-slate-500" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-slate-950 border border-slate-800 rounded-lg py-2.5 pl-10 pr-4 text-white text-sm focus:outline-none focus:border-emerald-500 transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-bold py-2.5 rounded-lg text-sm transition mt-2"
          >
            {loading ? "Ingresando..." : "Iniciar Sesión"}
          </button>
        </form>
      </div>
    </div>
  );
};
