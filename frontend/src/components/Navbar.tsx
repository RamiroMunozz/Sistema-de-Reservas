import React, { startTransition } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useNegocio } from "../context/useNegocio";
import { estadoHaciaIngreso } from "../utils/ingreso";
import { MARCA } from "../utils/negocioActual";
import { Calendar, Shield, LogOut, LogIn } from "lucide-react";

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { negocioMostrado, destinoTurnos } = useNegocio();
  // Sin destino decidido todavía, la raíz espera y redirige (NEG-032).
  const rutaDeTurnos = destinoTurnos ?? "/";

  // El router navega en una transición: si el cierre quedara fuera, la ruta protegida
  // redirigiría antes y dejaría esta página como destino del próximo ingreso (AUT-026).
  const handleLogout = () => {
    startTransition(() => {
      logout();
      navigate("/login");
    });
  };

  const isDueno = user?.role === "DUENO";

  return (
    <nav className="bg-slate-900 border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* En pantallas angostas los accesos pasan a otra línea. */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 min-h-16 py-2">
          {/* Logo */}
          <Link
            to={rutaDeTurnos}
            className="flex items-center gap-2 text-emerald-400 font-bold text-xl"
          >
            <Calendar className="w-6 h-6" />
            <span>{negocioMostrado?.nombre ?? MARCA}</span>
          </Link>

          {/* Enlaces de Navegación */}
          <div className="flex flex-wrap items-center gap-2 sm:gap-4">
            <Link
              to={rutaDeTurnos}
              className="text-slate-300 hover:text-white px-3 py-2 rounded-lg text-sm font-medium transition"
            >
              Turnos Disponibles
            </Link>

            {isAuthenticated && (
              <Link
                to="/mis-reservas"
                className="text-slate-300 hover:text-white px-3 py-2 rounded-lg text-sm font-medium transition"
              >
                Mis Reservas
              </Link>
            )}

            {isDueno && (
              <Link
                to="/admin"
                className="flex items-center gap-1.5 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/20 px-3 py-2 rounded-lg text-sm font-semibold transition"
              >
                <Shield className="w-4 h-4" />
                <span>Panel Canchero</span>
              </Link>
            )}

            {/* Usuario / Sesión */}
            {isAuthenticated ? (
              <div className="flex items-center gap-3 pl-4 border-l border-slate-800">
                <span className="text-sm font-medium text-slate-300">
                  {user?.firstName} {user?.lastName}
                </span>
                <button
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  className="text-slate-400 hover:text-red-400 p-1.5 rounded-lg border border-slate-800 hover:border-red-500/30 transition"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/registro"
                  state={estadoHaciaIngreso(location)}
                  className="text-emerald-400 hover:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/10 px-3 py-2 rounded-lg text-sm font-semibold transition"
                >
                  Crear cuenta
                </Link>
                <Link
                  to="/login"
                  state={estadoHaciaIngreso(location)}
                  className="flex items-center gap-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-4 py-2 rounded-lg text-sm font-bold transition"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Iniciar Sesión</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};
