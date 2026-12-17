-- Bloqueo de turnos (N.º 15). Sola: PostgreSQL no permite usar en la misma transacción un valor
-- agregado con ADD VALUE; el CHECK que menciona 'BLOCKED' va en la migración siguiente.
-- IF NOT EXISTS permite reaplicarla tras una reversa (un valor de enum no se puede quitar).
ALTER TYPE "BookingStatus" ADD VALUE IF NOT EXISTS 'BLOCKED';
