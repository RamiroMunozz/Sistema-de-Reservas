-- Rol EMPLEADO (AUT-015). Va sola: PostgreSQL no permite usar un valor de enum en la misma
-- transacción que lo agrega. Precedente: 20261217120000_estado_bloqueado.
-- IF NOT EXISTS: la reversa conserva el valor (ver prisma/reversas).
ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'EMPLEADO';
