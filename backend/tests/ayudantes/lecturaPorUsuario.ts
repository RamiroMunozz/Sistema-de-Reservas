/** Consulta de una reserva por id, con o sin filtro por el usuario dueño. */
export interface ConsultaDeReserva {
  where: { id?: string; userId?: string };
}

/**
 * Simula una lectura de Prisma que respeta `where.userId`: la fila solo aparece si la consulta no
 * filtra por usuario o si el usuario coincide. Una reserva de invitado (`userId` nulo) nunca coincide.
 */
export const leerRespetandoUsuario =
  <Fila extends { userId: string | null }>(fila: Fila) =>
  async ({ where }: ConsultaDeReserva): Promise<Fila | null> =>
    where.userId === undefined || where.userId === fila.userId ? fila : null;
