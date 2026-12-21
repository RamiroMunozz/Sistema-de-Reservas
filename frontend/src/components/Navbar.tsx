import React, { startTransition, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useNegocio } from "../context/useNegocio";
import { estadoHaciaIngreso } from "../utils/ingreso";
import { MARCA } from "../utils/negocioActual";
import { opcionesDeNavegacion, type OpcionNavegacion } from "../utils/opcionesNavegacion";
import { Calendar, Shield, LogOut, LogIn, Menu, X } from "lucide-react";

const ID_DEL_MENU = "menu-navegacion";
// Punto de corte `md` de Tailwind: desde este ancho los enlaces van en línea.
const CONSULTA_DESDE_MD = "(min-width: 48rem)";

// Cada opción del menú tiene un área táctil de 44 px de alto como mínimo (ADM-056).
const CLASE_DEL_MENU = "flex w-full min-h-11 items-center gap-1.5 px-3 rounded-lg motion-safe:transition-colors";
const CLASE_ENLACE_DEL_MENU = `${CLASE_DEL_MENU} text-sm font-medium text-slate-300 hover:text-white hover:bg-slate-800`;
const CLASE_ENLACE_EN_LINEA =
  "whitespace-nowrap text-slate-300 hover:text-white px-3 py-2 rounded-lg text-sm font-medium transition";

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { negocioMostrado, destinoTurnos } = useNegocio();
  // Sin destino decidido todavía, la raíz espera y redirige (NEG-032).
  const rutaDeTurnos = destinoTurnos ?? "/";
  const nombreMostrado = negocioMostrado?.nombre ?? MARCA;
  const opciones = opcionesDeNavegacion(isAuthenticated && user ? user.role : null);

  // El menú está abierto solo en la ubicación en la que se abrió: cualquier navegación lo cierra.
  const [abiertoEn, setAbiertoEn] = useState<string | null>(null);
  const abierto = abiertoEn === location.key;
  // Al cambiar de ubicación se descarta la clave durante el render: sin esto, volver a la
  // entrada del historial en la que se abrió lo mostraría abierto otra vez.
  if (abiertoEn !== null && !abierto) setAbiertoEn(null);

  const botonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const cerrarMenu = () => setAbiertoEn(null);

  useEffect(() => {
    if (!abierto) return;
    panelRef.current?.querySelector<HTMLElement>("a[href], button")?.focus();

    // En fase de captura: el `Esc` del menú no llega al modo "Bloquear turnos" (ADM-058).
    const alPulsarTecla = (evento: KeyboardEvent) => {
      if (evento.key !== "Escape") return;
      evento.stopPropagation();
      setAbiertoEn(null);
      botonRef.current?.focus();
    };
    const alPulsarAfuera = (evento: PointerEvent) => {
      const destino = evento.target;
      if (!(destino instanceof Node)) return;
      if (panelRef.current?.contains(destino) || botonRef.current?.contains(destino)) return;
      setAbiertoEn(null);
    };
    const consulta = window.matchMedia(CONSULTA_DESDE_MD);
    const alCambiarElAncho = (evento: MediaQueryListEvent) => {
      if (evento.matches) setAbiertoEn(null);
    };

    document.addEventListener("keydown", alPulsarTecla, true);
    document.addEventListener("pointerdown", alPulsarAfuera, true);
    consulta.addEventListener("change", alCambiarElAncho);
    return () => {
      document.removeEventListener("keydown", alPulsarTecla, true);
      document.removeEventListener("pointerdown", alPulsarAfuera, true);
      consulta.removeEventListener("change", alCambiarElAncho);
    };
  }, [abierto]);

  // El router navega en una transición: si el cierre quedara fuera, la ruta protegida
  // redirigiría antes y dejaría esta página como destino del próximo ingreso (AUT-026).
  const handleLogout = () => {
    cerrarMenu();
    startTransition(() => {
      logout();
      navigate("/login");
    });
  };

  const renderizarOpcion = (opcion: OpcionNavegacion, enMenu: boolean) => {
    const claseEnlace = enMenu ? CLASE_ENLACE_DEL_MENU : CLASE_ENLACE_EN_LINEA;
    // Elegir la ruta actual no cambia de ubicación en todos los casos: se cierra también aquí.
    switch (opcion) {
      case "turnos":
        return (
          <Link to={rutaDeTurnos} onClick={cerrarMenu} className={claseEnlace}>
            Turnos Disponibles
          </Link>
        );
      case "misReservas":
        return (
          <Link to="/mis-reservas" onClick={cerrarMenu} className={claseEnlace}>
            Mis Reservas
          </Link>
        );
      case "panel":
        return (
          <Link
            to="/admin"
            onClick={cerrarMenu}
            className={`${
              enMenu ? `${CLASE_DEL_MENU} hover:bg-emerald-500/20` : "flex items-center gap-1.5 whitespace-nowrap hover:bg-emerald-500/20 px-3 py-2 rounded-lg transition"
            } bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm font-semibold`}
          >
            <Shield className="w-4 h-4" />
            <span>Panel Canchero</span>
          </Link>
        );
      case "usuario":
        return (
          <span
            className={
              enMenu
                ? "block px-3 py-2 text-sm font-medium text-slate-400 break-words border-t border-slate-800"
                : "block max-w-20 lg:max-w-40 truncate pl-4 border-l border-slate-800 text-sm font-medium text-slate-300"
            }
          >
            {user?.firstName} {user?.lastName}
          </span>
        );
      case "cerrarSesion":
        return enMenu ? (
          <button
            type="button"
            onClick={handleLogout}
            className={`${CLASE_DEL_MENU} text-sm font-medium text-slate-300 hover:text-red-400 hover:bg-slate-800`}
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            title="Cerrar sesión"
            className="text-slate-400 hover:text-red-400 p-1.5 rounded-lg border border-slate-800 hover:border-red-500/30 transition"
          >
            <LogOut className="w-4 h-4" />
          </button>
        );
      case "crearCuenta":
        return (
          <Link
            to="/registro"
            state={estadoHaciaIngreso(location)}
            onClick={cerrarMenu}
            className={`${
              enMenu ? CLASE_DEL_MENU : "block whitespace-nowrap px-3 py-2 rounded-lg transition"
            } text-emerald-400 hover:text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/10 text-sm font-semibold`}
          >
            Crear cuenta
          </Link>
        );
      case "iniciarSesion":
        return (
          <Link
            to="/login"
            state={estadoHaciaIngreso(location)}
            onClick={cerrarMenu}
            className={`${
              enMenu ? CLASE_DEL_MENU : "flex items-center gap-1.5 whitespace-nowrap px-4 py-2 rounded-lg transition"
            } bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold`}
          >
            <LogIn className="w-4 h-4" />
            <span>Iniciar Sesión</span>
          </Link>
        );
    }
  };

  return (
    <nav className="bg-slate-900 border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Una sola línea: el nombre se recorta antes de empujar el botón del menú. */}
        <div className="flex items-center justify-between gap-3 min-h-16">
          {/* Logo */}
          <Link
            to={rutaDeTurnos}
            title={nombreMostrado}
            className="flex min-w-0 flex-1 items-center gap-2 text-emerald-400 font-bold text-xl"
          >
            <Calendar className="w-6 h-6 shrink-0" />
            <span className="truncate">{nombreMostrado}</span>
          </Link>

          {/* Enlaces en línea, desde `md` */}
          <div className="hidden md:flex min-w-0 items-center gap-4">
            {opciones.map((opcion) => (
              <React.Fragment key={opcion}>{renderizarOpcion(opcion, false)}</React.Fragment>
            ))}
          </div>

          <button
            ref={botonRef}
            type="button"
            onClick={() => setAbiertoEn(abierto ? null : location.key)}
            aria-label={abierto ? "Cerrar menú" : "Abrir menú"}
            aria-expanded={abierto}
            aria-controls={ID_DEL_MENU}
            className="md:hidden flex shrink-0 min-h-11 min-w-11 items-center justify-center rounded-lg border border-slate-800 text-slate-300 hover:text-white motion-safe:transition-colors"
          >
            {abierto ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Sin clase de `display` en la raíz, para no pisar el atributo `hidden`. */}
        <div id={ID_DEL_MENU} ref={panelRef} hidden={!abierto} className="md:hidden">
          <ul className="flex flex-col gap-1 py-2 border-t border-slate-800">
            {opciones.map((opcion) => (
              <li key={opcion}>{renderizarOpcion(opcion, true)}</li>
            ))}
          </ul>
        </div>
      </div>
    </nav>
  );
};
