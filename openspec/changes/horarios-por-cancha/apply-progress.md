# Progreso de aplicación: horarios-por-cancha (N.º 14)

Modo: TDD estricto (backend), artefactos `hybrid`. Última actualización: 2026-12-15.

## Hecho

- Fase 0 completa (0.1 a 0.5): línea de base antes de tocar código: `tsc` sin errores, `test:unit` 1252 de 1252 (56 archivos), `npm test` contra `reservas_prueba` 1680 de 1680 (81 archivos), lint y build del frontend correctos. Recuento de D5: 54 líneas en 21 archivos y 50 en 13.
- T1a (tareas 1.1 a 1.10) aplicado y sin commitear: `backend/src/modules/courts/horarios.ts` (nuevo, 144 líneas) y `backend/tests/horarios.test.ts` (nuevo, 316 líneas, 32 casos).
- Verificación del tramo: `test:unit` con `DATABASE_URL` inalcanzable 1284 de 1284 (57 archivos); `tsc --noEmit` sin errores.

## RED observado

- Conversiones y `vistaDeFila`: 5 de 6 fallan por aserción con esqueletos neutros.
- `horarioDelDia`: 6 de 7 (pasó por accidente "apertura igual al cierre").
- `filaAplicable`: 6 de 7 (pasó por accidente el cierre `00:00`).
- `validarTurno`: 12 de 13 (los casos válidos pasan por accidente con el esqueleto).

## Pendiente y decisión

- **Tamaño de T1a: 460 líneas (altas), sobre las ~280-340 previstas y sobre el presupuesto de 400.** Por la regla del cambio se detuvo antes del commit y se consulta: commitear T1a como un solo tramo (`size:exception`, 316 líneas son pruebas) o partir en funciones de validación y conversiones. No se recortó nada.
- 1.11 (commit del usuario) pendiente. Siguen T1b1 (fase 2) y siguientes.

## Desvíos del diseño

- Tipo auxiliar `FilasDeHorario = ReadonlyArray<FilaHorario> | undefined` y `VistaHorario` ya declarado en T1a (D12 lo ubicaba en T2b). Sin cambio de comportamiento.
- La RED de 1.4 se observó junto con la de 1.2 (los esqueletos eran independientes); el resto sigue RED, GREEN en orden.
