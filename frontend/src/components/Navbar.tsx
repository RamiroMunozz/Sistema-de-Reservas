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
const CLASE_DEL_MENU = "flex w-full min-h-11 items-center gap-1.5 px-3 rounded-control motion-safe:transition-colors";
const CLASE_ENLACE_DEL_MENU = `${CLASE_DEL_MENU} text-sm font-medium text-texto hover:text-texto-fuerte hover:bg-superficie-alta`;
const CLASE_ENLACE_EN_LINEA =
  "whitespace-nowrap text-texto hover:text-texto-fuerte px-3 py-2 rounded-control text-sm font-medium transition";

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { negocioMostrado, destinoTurnos } = useNegocio();
  // Sin destino decidido todavía, la raíz espera y redirige (NEG-032).
  const rutaDeTurnos = destinoTurnos ?? "/";
  const nombreMostrado = negocioMostrado?.nombre ?? MARCA;
  const opciones = opcionesDeNavegacion(isAuthenticated && user ? user.role : null);
  const nombreDeUsuario = `${user?.firstName} ${user?.lastName}`;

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
              enMenu ? CLASE_DEL_MENU : "flex items-center gap-1.5 whitespace-nowrap px-3 py-2 rounded-control transition"
            } bg-superficie border border-borde-fuerte text-texto hover:bg-superficie-alta text-sm font-semibold`}
          >
            <Shield className="w-4 h-4" />
            <span>Panel Canchero</span>
          </Link>
        );
      case "usuario":
        return enMenu ? (
          <Link
            to="/perfil"
            onClick={cerrarMenu}
            className={`${CLASE_ENLACE_DEL_MENU} py-2 rounded-t-none border-t border-borde`}
          >
            <span className="min-w-0 break-words">{nombreDeUsuario}</span>
          </Link>
        ) : (
          // En línea se recorta: `title` conserva el nombre completo.
          <Link
            to="/perfil"
            onClick={cerrarMenu}
            title={nombreDeUsuario}
            className="block max-w-20 lg:max-w-40 truncate py-2 pl-4 border-l border-borde text-sm font-medium text-texto hover:text-texto-fuerte motion-safe:transition-colors"
          >
            {nombreDeUsuario}
          </Link>
        );
      case "cerrarSesion":
        return enMenu ? (
          <button
            type="button"
            onClick={handleLogout}
            className={`${CLASE_DEL_MENU} text-sm font-medium text-texto hover:text-error hover:bg-superficie-alta`}
          >
            <LogOut className="w-4 h-4" />
            <span>Cerrar sesión</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleLogout}
            title="Cerrar sesión"
            className="text-texto-suave hover:text-error p-1.5 rounded-control border border-borde-fuerte hover:border-error/30 transition"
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
              enMenu ? CLASE_DEL_MENU : "block whitespace-nowrap px-3 py-2 rounded-control transition"
            } bg-superficie border border-borde-fuerte text-texto hover:bg-superficie-alta text-sm font-semibold`}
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
              enMenu ? CLASE_DEL_MENU : "flex items-center gap-1.5 whitespace-nowrap px-4 py-2 rounded-control transition"
            } bg-acento hover:bg-acento-hover text-sobre-acento text-sm font-bold`}
          >
            <LogIn className="w-4 h-4" />
            <span>Iniciar Sesión</span>
          </Link>
        );
    }
  };

  return (
    <nav className="bg-superficie border-b border-borde">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Una sola línea: el nombre se recorta antes de empujar el botón del menú. */}
        <div className="flex items-center justify-between gap-3 min-h-16">
          {/* Logo */}
          <Link
            to={rutaDeTurnos}
            title={nombreMostrado}
            className="flex min-w-0 flex-1 items-center gap-2 text-acento-texto font-bold text-xl"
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
            className="md:hidden flex shrink-0 min-h-11 min-w-11 items-center justify-center rounded-control border border-borde-fuerte text-texto hover:text-texto-fuerte motion-safe:transition-colors"
          >
            {abierto ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Sin clase de `display` en la raíz, para no pisar el atributo `hidden`. */}
        <div id={ID_DEL_MENU} ref={panelRef} hidden={!abierto} className="md:hidden">
          <ul className="flex flex-col gap-1 py-2 border-t border-borde">
            {opciones.map((opcion) => (
              <li key={opcion}>{renderizarOpcion(opcion, true)}</li>
            ))}
          </ul>
        </div>
      </div>
    </nav>
  );
};
