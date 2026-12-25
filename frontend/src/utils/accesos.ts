/**
 * Accesos que el dueño asigna a un empleado (AUT-042). Es una copia de `permisos.ts` del backend,
 * en el mismo orden: el compilador no puede compararlas.
 */
export const PERMISOS = [
  "COBRAR",
  "BLOQUEAR_TURNOS",
  "VER_RESERVAS",
  "ADMINISTRAR_CANCHAS",
  "VER_ESTADISTICAS",
  "REEMBOLSAR",
] as const;

export type Permiso = (typeof PERMISOS)[number];

export interface Acceso {
  permiso: Permiso;
  etiqueta: string;
  ayuda: string;
  /** Marcado al crear un empleado. */
  inicial: boolean;
}

export const ACCESOS: readonly Acceso[] = [
  {
    permiso: "COBRAR",
    etiqueta: "Cobrar",
    ayuda: "Registra, cambia o borra cobros en el lugar.",
    inicial: true,
  },
  {
    permiso: "BLOQUEAR_TURNOS",
    etiqueta: "Bloquear turnos",
    ayuda: "Bloquea y libera turnos en la grilla.",
    inicial: true,
  },
  {
    permiso: "VER_RESERVAS",
    etiqueta: "Ver todas las reservas",
    ayuda: "Consulta el historial completo y sus filtros.",
    inicial: true,
  },
  {
    permiso: "ADMINISTRAR_CANCHAS",
    etiqueta: "Administrar canchas y horarios",
    ayuda: "Crea, edita y desactiva canchas, con sus precios y horarios.",
    inicial: true,
  },
  {
    permiso: "VER_ESTADISTICAS",
    etiqueta: "Ver estadísticas y recaudación",
    ayuda: "Ve los totales, la ocupación y los gráficos del negocio.",
    inicial: false,
  },
  {
    permiso: "REEMBOLSAR",
    etiqueta: "Reembolsar pagos",
    ayuda: "Devuelve pagos en línea. Incluye ver todas las reservas.",
    inicial: false,
  },
];

/** Un permiso que necesita otro. */
const DEPENDENCIAS: Partial<Record<Permiso, Permiso>> = {
  REEMBOLSAR: "VER_RESERVAS",
};

/** Marca o desmarca un acceso y devuelve la lista nueva, en orden y con las dependencias aplicadas. */
export const alternarAcceso = (
  lista: readonly Permiso[],
  permiso: Permiso,
): Permiso[] => {
  const marcar = !lista.includes(permiso);
  return PERMISOS.filter((otro) => {
    if (marcar) {
      return lista.includes(otro) || otro === permiso || otro === DEPENDENCIAS[permiso];
    }
    return lista.includes(otro) && otro !== permiso && DEPENDENCIAS[otro] !== permiso;
  });
};
