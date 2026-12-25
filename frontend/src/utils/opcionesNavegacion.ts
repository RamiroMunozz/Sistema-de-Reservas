import type { Rol } from "../types";

export type OpcionNavegacion =
  | "turnos"
  | "misReservas"
  | "panel"
  | "usuario"
  | "cerrarSesion"
  | "crearCuenta"
  | "iniciarSesion";

/**
 * Opciones de la barra por rol, en el orden en que se muestran (ADM-057). `null` es un visitante
 * sin sesión. La barra en línea y el menú desplegable recorren esta misma lista.
 */
export const opcionesDeNavegacion = (rol: Rol | null): OpcionNavegacion[] => {
  if (rol === null) return ["turnos", "crearCuenta", "iniciarSesion"];
  // El súper admin no pertenece a ningún negocio ni reserva (NEG-009).
  if (rol === "SUPER_ADMIN") return ["turnos", "usuario", "cerrarSesion"];
  if (rol === "DUENO") return ["turnos", "misReservas", "panel", "usuario", "cerrarSesion"];
  // El empleado atiende, no reserva para sí (ADM-057).
  if (rol === "EMPLEADO") return ["turnos", "panel", "usuario", "cerrarSesion"];
  return ["turnos", "misReservas", "usuario", "cerrarSesion"];
};
