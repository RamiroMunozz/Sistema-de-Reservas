# Progreso de aplicación: panel-dueno-recaudacion

Modo: estándar en el frontend (sin pruebas automáticas hasta `calidad-ci`); TDD estricto (Vitest) en el backend. Fuente de verdad: este archivo y `tasks.md`.

## Tramo T1 (fases 0 y 1)

Hechas: 0.1 (del usuario), 0.2, 1.1 a 1.9. Pendientes del tramo: 1.10 y 1.11 (guiones G1 y G2, los corre el orquestador) y 1.12 (commit del usuario).

### Línea de base (0.2, sobre `d9ebba8`)

- `npx.cmd tsc --noEmit` (backend): sin errores.
- `npm.cmd run test:unit` (backend): 1159 de 1159.
- `npm.cmd test` (backend, `reservas_prueba` en 5434, `migrate deploy` sin pendientes y semilla recargada): 1499 de 1499.
- `npm.cmd run lint` y `npm.cmd run build` (frontend): correctos.

### Archivos

- Nuevos: `frontend/src/utils/meses.ts`, `frontend/src/components/SelectorMes.tsx` (sin consumidor hasta T2b y T3), `frontend/src/components/CampoFecha.tsx`.
- Modificados: `frontend/src/utils/canchasPanel.ts`, `frontend/src/pages/AdminDashboard.tsx` (campo de fecha y grilla simétrica), `frontend/src/pages/BookingsPage.tsx` (campo de fecha).

### Verificación

- `npm.cmd run lint` (frontend): sin errores.
- `npm.cmd run build` (frontend, sin `VITE_API_URL`): correcto.
- Líneas del tramo: 223 (68 de altas y bajas en archivos modificados y 155 en archivos nuevos); previstas ~250.

### Desviaciones y hallazgos

- 1.3: Context7 no está disponible para el agente; `scheme-dark` y `showPicker()` quedan sin verificar y se usó `[color-scheme:dark]` con `try/catch` y `focus()` (D12). El guion G1 lo confirma.
- 1.6: se quitó el icono decorativo `CalendarIcon` de "Mis reservas" (y su importación) para que el icono de `CampoFecha` sea el único. En la grilla del dueño se conserva el `Calendar` decorativo junto al texto "Fecha de la grilla:"; si G1 lo ve duplicado, quitarlo.
- `CampoFecha` envuelve el `input` en un `div relative inline-flex`; `className` se aplica al `input`.

## Tramo T2a1 (fase 2, tareas 2.1 a 2.11)

Hechas: 2.1 a 2.11 (2026-12-12). Pendiente del tramo: 2.12 (commit del usuario). Modo: TDD estricto.

### Evidencia del ciclo TDD

| Tareas | RED observado | GREEN observado | REFACTOR |
|---|---|---|---|
| 2.1 y 2.2 `fechaDelNegocio` | `npm.cmd run test:unit -- tests/horaNegocio.test.ts`: 5 fallos nuevos, `TypeError: fechaDelNegocio is not a function` (11 pasaron) | mismo comando: 16 de 16 | Sin cambios |
| 2.3 y 2.4 instante del cobro fijo (D9, PAG-031) | `npx.cmd vitest run tests/cobroEnLugar.test.ts` (con `reservas_prueba`): 2 de 31 fallan (cambio de medio y doble cambio renuevan el instante); "borrar y volver a registrar" pasa como resguardo | `cobroEnLugar` y `cobroEnLugarRutas`: 43 de 43 | Sin cambios |
| 2.5 y 2.6 `diasDelRango`, `movimientosDePago` | `test:unit -- tests/recaudacionPorFecha.test.ts`: archivo sin cargar, módulo inexistente ("no tests") | 7 casos en verde; 25 fallos restantes por funciones inexistentes (RED de 2.7 y 2.9) | Sin cambios |
| 2.7 y 2.8 `movimientoDeCobroEnLugar`, `movimientosDeReservaAnterior`, `esReservaAnterior` | los 25 fallos anteriores | 21 de 32; `recaudacion.test.ts` y `metricasAdmin.test.ts` en verde sin cambios | Sin cambios |
| 2.9 y 2.10 `agruparPorDia` | 11 fallos (función inexistente) | 32 de 32 | `agruparPorDia` recorre el `Map` (orden de inserción) en vez de buscar cada día con un valor de respaldo |

### Verificación (2.11)

- `npm.cmd run test:unit`: 1196 de 1196 (54 archivos; 1159 de la línea de base + 5 + 32).
- `npx.cmd tsc --noEmit`: sin errores.
- `npm.cmd test` contra `reservas_prueba` (5434, `migrate deploy` sin pendientes, semilla recargada): 1538 de 1538 (76 archivos).
- `git -c core.whitespace=cr-at-eol diff --check`: limpio.
- Líneas del tramo: 663 (78 de altas y bajas en archivos modificados, 185 de código nuevo y 406 de pruebas nuevas, incluidos 585 en archivos nuevos). Previstas ~380. Separar 2.3 y 2.4 (46 líneas) no alcanza para bajar de 400: se recomienda `size:exception` (decide el usuario).

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba focal | `npx.cmd vitest run tests/horaNegocio.test.ts tests/recaudacionPorFecha.test.ts` y `tests/cobroEnLugar.test.ts` (con base): en verde |
| Harness en ejecución | N/A: funciones puras sin consumidor; el instante fijo lo cubre la prueba con base |
| Límite de reversa | `recaudacionPorFecha.ts`, exportes de `recaudacion.ts`, `fechaDelNegocio` y `registrarCobroEnLugar` (y sus pruebas) |

### Archivos

- Nuevos: `backend/src/modules/admin/recaudacionPorFecha.ts`, `backend/tests/recaudacionPorFecha.test.ts`.
- Modificados: `backend/src/core/tiempo/horaNegocio.ts` (`fechaDelNegocio`), `backend/src/modules/admin/recaudacion.ts` (exporta `recaudacionAnterior`, agrega `esReservaAnterior`), `backend/src/modules/bookings/booking.service.ts` (`registrarCobroEnLugar` conserva el instante), `backend/tests/horaNegocio.test.ts`, `backend/tests/cobroEnLugar.test.ts`.

### Desviaciones y hallazgos

- Ninguna desviación del diseño. Los tipos de entrada son `PagoDelLibro` (`PagoDeReserva` más `createdAt`), `ReservaCobradaEnLugar` y `ReservaAnteriorConPagos` (`ReservaParaRecaudacion` más `createdAt` y `payments`).
- `movimientosDeReservaAnterior` omite los movimientos de monto 0; `movimientoDeCobroEnLugar` conserva un movimiento de 0 si el saldo es 0 (lo descarta `agruparPorDia`).
- Las pruebas de `cobroEnLugar` esperan 5 ms entre registros para que los instantes comparados difieran.
- `esReservaAnterior` se probó dentro de `recaudacionPorFecha.test.ts` (según la tarea 2.7).
- Tamaño: 663 líneas contra ~380 previstas (las pruebas son 406). Sin recortes.
