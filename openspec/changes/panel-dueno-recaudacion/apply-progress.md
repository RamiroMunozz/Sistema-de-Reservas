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

## Tramo T2a2 (fase 3, tareas 3.1 a 3.10)

Hechas: 3.1 a 3.10 (2026-12-12). Pendiente del tramo: 3.11 (commit del usuario). Modo: TDD estricto.

### Evidencia del ciclo TDD

| Tareas | RED observado | GREEN observado | REFACTOR |
|---|---|---|---|
| 3.1 a 3.4 pruebas con base de la ruta (400, forma, aislamiento, imputación, sin doble conteo) | `npx.cmd vitest run tests/recaudacionRutas.test.ts` (con `reservas_prueba`): 29 de 32 fallan con `expected 404 to be 400` o `404 to be 200` (la ruta no existe); pasan 3 (401 y los dos 403, que no cuentan como RED) | ver abajo | Sin cambios |
| 3.5 clasificación | n/a | `controlClasificacion.test.ts` dentro de `test:unit`: en verde | n/a |
| 3.6 a 3.8 `recaudacionQuerySchema`, `obtenerRecaudacion`, controlador y ruta | la corrida anterior | mismo comando: 32 de 32 | Sin cambios |

### Verificación (3.9 y 3.10)

- `npx.cmd tsc --noEmit`: sin errores.
- `npm.cmd run test:unit`: 1196 de 1196 (54 archivos).
- `npm.cmd test` contra `reservas_prueba` (5434, `migrate deploy` sin pendientes, semilla recargada): 1570 de 1570 (77 archivos). `metricasAdmin.test.ts` y `recaudacion.test.ts` sin cambios y en verde.
- `git -c core.whitespace=cr-at-eol diff --check`: limpio.
- Líneas del tramo: 676 (130 de altas y bajas en 5 archivos modificados y 546 de pruebas en 1 archivo nuevo); previstas ~350. Sin recortes: se recomienda `size:exception` (decide el usuario).
- 3.10: backend en 3100 contra `reservas_prueba` con datos de 2031 en `principal` cargados por SQL: 200, 31 elementos en `porDia`, `total` `{ enLinea: 300, enLugar: 1700, devuelto: 0, neto: 2000 }` y movimientos los días 2, 5 y 10 de enero, como se esperaba. Datos borrados, procesos detenidos y puerto 3100 libre.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba focal | `npx.cmd vitest run tests/recaudacionRutas.test.ts` (con base): 32 de 32 |
| Harness en ejecución | `GET /api/v1/admin/recaudacion?startDate=2031-01-01&endDate=2031-01-31` contra el backend en 3100 y `reservas_prueba`: 200 con los montos esperados |
| Límite de reversa | `admin.dto.ts`, `admin.service.ts`, `admin.controller.ts`, `admin.routes.ts`, `tests/recaudacionRutas.test.ts` y su entrada en `tests/clasificacion/archivosConBase.ts` |

### Archivos

- Nuevo: `backend/tests/recaudacionRutas.test.ts`.
- Modificados: `backend/src/modules/admin/admin.dto.ts` (`recaudacionQuerySchema`, `RecaudacionQueryDTO`), `admin.service.ts` (`obtenerRecaudacion`), `admin.controller.ts`, `admin.routes.ts` y `backend/tests/clasificacion/archivosConBase.ts`.

### Desviaciones y hallazgos

- Ninguna desviación del diseño. En la consulta 1 se selecciona también `refundReason`, porque el tipo `PagoDeReserva` lo exige (D2 solo listaba `amount`, `isValid`, `createdAt` y `refundedAt`).
- Con Zod 4 los `refine` del objeto no corren si un campo falló: no hizo falta `superRefine` (nota de D7).
- Context7 no estuvo disponible: `isolationLevel` de Prisma 5.22 no se consultó en la documentación; la forma compila y corre contra PostgreSQL (primer uso en el código), y la prueba no distingue el nivel de aislamiento (comportamiento, no configuración).
- Las pruebas de cambio de medio y de borrar y volver a registrar el cobro usan la API real (`PUT` y `DELETE /bookings/admin/:id/cobro`); el registro nuevo cae en "hoy" del negocio, así que esa prueba consulta el rango entre el día antes y después del registro por si cruza la medianoche.
- Tamaño: 676 líneas contra ~350 previstas (546 son pruebas con base: 32 casos, entre ellos 5 de validación, 5 de forma, 1 de aislamiento, 8 de imputación y 7 de anteriores).
