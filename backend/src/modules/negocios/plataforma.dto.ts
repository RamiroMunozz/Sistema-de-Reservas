// Lo que la plataforma ve de un negocio (NEG-042): cuentas del personal y cantidades. Sin clientes,
// reservas, importes, pagos, tokens ni hashes.
export interface NegocioDePlataforma {
  id: string;
  nombre: string;
  slug: string;
  activo: boolean;
  /** Instante real del alta, ISO UTC. */
  createdAt: string;
  dueno: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string | null;
  } | null;
  canchasActivas: number;
  mercadoPagoConectado: boolean;
  /** Candidatos a dueño: empleados activos y no eliminados. */
  empleadosActivos: { id: string; firstName: string; lastName: string; email: string }[];
}
