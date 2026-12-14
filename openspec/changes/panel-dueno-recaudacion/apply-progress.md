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

## Tramo T2b (fase 4, tareas 4.1 a 4.7)

Hechas: 4.1 a 4.7 (2026-12-12). Pendientes del tramo: 4.8 y 4.9 (guiones G3 y G4, los corre el orquestador) y 4.10 (commit del usuario). Modo: estándar (frontend sin pruebas automáticas).

### Archivos

- Nuevos: `frontend/src/components/ResumenDelMes.tsx` (contenedor con carga propia, `version`), `frontend/src/components/RecaudacionPorDia.tsx` (presentacional).
- Modificados: `frontend/src/types/index.ts` (`MetricsSummary`, `MontosDelDia`, `RecaudacionDelDia`, `RecaudacionPorFecha`), `frontend/src/utils/cobroPanel.ts` (`formatearNeto`), `frontend/src/pages/AdminDashboard.tsx` (quita métricas, tarjetas y ajuste local; monta `ResumenDelMes`; `versionResumen` y `refrescarResumen` tras cobro, estado en la grilla, turno manual, reembolso y cancelación del historial; la carga de complejos queda sola).

### Verificación

- `npm.cmd run lint` (frontend): sin errores.
- `npm.cmd run build` (frontend, sin `VITE_API_URL`): correcto.
- Líneas del tramo: 380 (154 de altas y bajas en 3 archivos modificados y 226 en 2 archivos nuevos); previstas ~330, dentro de 400.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba focal | `npm.cmd run lint` y `npm.cmd run build`: correctos (sin pruebas automáticas en el frontend) |
| Harness en ejecución | Pendiente: guiones G3 y G4 del orquestador (4.8 y 4.9) |
| Límite de reversa | `ResumenDelMes.tsx`, `RecaudacionPorDia.tsx`, los tipos, `formatearNeto` y `AdminDashboard.tsx` |

### Desviaciones y hallazgos

- Ninguna desviación del diseño. `formatearNeto` (signo adelante, "-$1.500") se agregó a `utils/cobroPanel.ts` junto a `formatearMonto` para no duplicarlo en los dos componentes.
- "Reintentar" usa un contador interno en las dependencias del efecto y activa `cargando` en el manejador, nunca dentro del efecto. El error se limpia en la respuesta correcta (no de forma síncrona en el efecto).
- La lista "Por día" no se muestra hasta que hay una respuesta (con un fallo en la primera carga solo aparece el aviso, no "No hubo ingresos en este mes."). Al cambiar de mes, la lista del mes anterior sigue visible hasta que llega la nueva (el indicador "..." es solo de las tarjetas, ADM-011).
- Se quitó `horaDelNegocio` del import de `AdminDashboard.tsx` (ya sin uso).

### Guiones G3 y G4 (4.8 y 4.9, 2026-12-12)

- Entorno: backend en 3100 y `vite preview` en 4173 contra `reservas_prueba` (5434); datos de prueba por SQL (negocio `principal`, diciembre y noviembre de 2026); todo borrado y procesos detenidos al terminar; frontend recompilado sin `VITE_API_URL`.
- G3 correcto: flechas, "Mes siguiente" deshabilitado, registrar, cambiar y borrar cobro, marcar y desmarcar jugado, cancelar desde la grilla y el historial y turno manual refrescan tarjetas y lista (se vio el par metrics y recaudacion tras cada acción). Error y "Reintentar" correctos.
- Reembolso: no verificable con éxito (503 sin Mercado Pago conectado); sin refresco de tarjetas, correcto ante el fallo.
- G4 correcto: seña y saldo en días distintos, día con devolución (-$11.400), mes sin ingresos, borde 22:00 del 30/11 en noviembre.
- Hallazgos menores: con el backend caído, al cambiar de mes la etiqueta muestra el mes nuevo pero las tarjetas y la lista siguen mostrando el mes anterior junto al aviso de error; la etiqueta del mes y los días salen con mayúscula en cada palabra ("Diciembre De 2026", por CSS `capitalize`).

## Tramo T3 (fase 5, tareas 5.1 a 5.9)

Hechas: 5.1 a 5.9 (2026-12-12). Pendiente del tramo: 5.11 (commit del usuario). 5.10 (guion G5) hecha el 2026-12-12. Modo: TDD estricto en el backend; estándar en el frontend.

### Evidencia del ciclo TDD

| Tareas | RED observado | GREEN observado | REFACTOR |
|---|---|---|---|
| 5.1 y 5.2 `listadoAdminSchema`, `rangoDelListado` | `npm.cmd run test:unit -- tests/listadoAdmin.test.ts`: 21 de 21 fallan (`TypeError: rangoDelListado is not a function`, esquema inexistente) | mismo comando: 21 de 21 | Sin cambios |
| 5.3 a 5.5 filtros en la ruta con base | `npx.cmd vitest run tests/listadoAdminFiltros.test.ts` (con `reservas_prueba`): 11 de 15 fallan (los filtros se ignoraban; los 6 pedidos inválidos daban 200); 4 pasan como resguardo | `listadoAdminFiltros`, `listadoAdmin` y `rutasAdminReservas`: 56 de 56 | Sin cambios |

### Verificación (5.6 y 5.9)

- `npx.cmd tsc --noEmit`: sin errores.
- `npm.cmd run test:unit`: 1217 de 1217 (55 archivos).
- `npm.cmd test` contra `reservas_prueba` (5434, `migrate deploy` sin pendientes, semilla recargada): 1606 de 1606 (79 archivos). `rutasAdminReservas.test.ts` sin cambios y en verde.
- `git -c core.whitespace=cr-at-eol diff --check`: limpio.
- `npm.cmd run lint` y `npm.cmd run build` (frontend, sin `VITE_API_URL`): correctos.
- Líneas del tramo: 483 (74 de altas y bajas en 6 archivos modificados y 409 en 4 archivos nuevos, de ellas 305 de pruebas); previstas ~300. Sin recortes: se recomienda `size:exception` (decide el usuario).

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba focal | `npx.cmd vitest run tests/listadoAdmin.test.ts tests/listadoAdminFiltros.test.ts` (con base): 36 de 36 |
| Harness en ejecución | Guion G5 correcto (2026-12-12), ver "Resultado del guion G5" |
| Límite de reversa | `booking.dto.ts`, `filtrosReserva.ts`, `booking.service.ts`, `booking.controller.ts`, las dos pruebas nuevas y su entrada en `archivosConBase.ts`, `FiltroReservas.tsx`, `utils/filtroReservas.ts` y `AdminDashboard.tsx` |

### Archivos

- Nuevos: `backend/tests/listadoAdmin.test.ts`, `backend/tests/listadoAdminFiltros.test.ts`, `frontend/src/components/FiltroReservas.tsx`, `frontend/src/utils/filtroReservas.ts`.
- Modificados: `backend/src/modules/bookings/booking.dto.ts` (`listadoAdminSchema`, `ListadoAdminDTO`, `mesSchema`), `filtrosReserva.ts` (`rangoDelListado`), `booking.service.ts` (`getAllBookingsForAdmin` con filtro), `booking.controller.ts` (`getAllAdmin` valida la consulta), `backend/tests/clasificacion/archivosConBase.ts`, `frontend/src/pages/AdminDashboard.tsx` (pestaña "Todas las Reservas" con `FiltroReservas`).

### Desviaciones y hallazgos

- Ninguna desviación del diseño. Se agregó `frontend/src/utils/filtroReservas.ts` (tipo del filtro, valor inicial por modo, consulta y mensajes) fuera del componente por la regla de `react-refresh`; el diseño solo listaba el componente.
- Un campo de fecha vacío (el usuario borra la fecha) no cambia el filtro, para no pedir `?date=` inválido (400).
- Dos de las pruebas con base del día y del mes pasan antes del GREEN (aislamiento y conservar estados): son resguardo, no RED.
- El modo "Todas" vuelve a pedir sin parámetros; al cambiar de modo el valor inicial es el día o el mes actual del negocio (`fechaDelNegocio` y `mesDelNegocio`).
- Las acciones de la pestaña (cancelar, reembolsar) siguen ajustando la lista local; con un filtro activo la reserva cancelada sigue en la lista con su estado nuevo (el filtro conserva todos los estados).
- Tamaño: 483 líneas contra ~300 previstas (305 son pruebas).

### Datos y pasos que necesita el guion G5 (5.10)

- Entorno: backend en 3100 contra `reservas_prueba` (5434) y `vite preview` en 4173 con `VITE_API_URL=http://localhost:3100/api/v1`; dueño de `principal`.
- Datos por SQL en `principal` (borrarlos al terminar): reservas en meses distintos, con estados variados (`CONFIRMED`, `CANCELLED`, `EXPIRED`, `COMPLETED`), incluidas: una el día actual del negocio; una el 31 de diciembre de 2026 a las 23:00 y otra el 1 de enero de 2027 a las 00:00 (cambio de año); una en el mes siguiente al actual (turno futuro); y un día y un mes sin reservas para los mensajes vacíos.
- Pasos: abrir "Todas las Reservas" (modo "Todas", pedido sin parámetros, lista igual que antes); "Día" (campo inicial = hoy, cambiar la fecha pide `?date=`, mensaje "No hay reservas para este día."); "Mes" (inicial = mes actual, flechas piden `?month=`, avanzar a un mes futuro y de diciembre a enero cambia el año, "No hay reservas para este mes."); volver a "Todas" pide sin parámetros. Verificar con la red del navegador cada URL. Recompilar sin `VITE_API_URL` y borrar los datos de prueba.

### Resultado del guion G5 (5.10, 2026-12-12)

PASA. `reservas_prueba` (5434), backend 3100 y `vite preview` 4173; 8 reservas por SQL (oct a feb, estados CONFIRMED, CANCELLED, EXPIRED y COMPLETED; 12/12, 31/12 23:00 y 1/1/2027 00:00). Todas: `GET /bookings/admin/all` sin parámetros, 8 reservas. Día: campo inicial 2026-12-12 (`?date=2026-12-12`); 20/12 vacío = "No hay reservas para este día."; 31/12 y 1/1/2027 listan solo su turno. Mes: inicial diciembre de 2026 (`?month=2026-12`); siguiente = enero de 2027 (año cambia), febrero y marzo 2027 (vacío = "No hay reservas para este mes."); anterior hasta septiembre y agosto 2026 vacíos. Cancelar con filtro Día activo deja la reserva visible como "Cancelada" (PATCH 200 y recarga de métricas). Fecha vacía: sin pedido nuevo y el campo vuelve a su valor. Volver a Todas: pedido sin parámetros. Sin errores de consola. Datos borrados, procesos detenidos, frontend recompilado sin `VITE_API_URL`.
- Hallazgos menores: ninguno en T3. Con el campo de fecha vacío el valor vuelve a la fecha anterior (no se puede dejar vacío). Las pestañas "Todas las Reservas" y el resumen del mes tienen cada una su selector de mes (dos pares de flechas "Mes anterior" en la página).

## Fase 5b: ajustes de interfaz (2026-12-12, tareas 5b.1 a 5b.6)

Alcance agregado por el usuario sobre T1 a T3 (frontend, modo estándar).

### Archivos

- Nuevo `frontend/src/components/TarjetaEstadistica.tsx`: ícono, etiqueta y valor en una fila y desglose opcional debajo; `h-full`.
- `ResumenDelMes.tsx`: tres `TarjetaEstadistica` en grilla `items-stretch`.
- `RecaudacionPorDia.tsx`: cada día con movimientos es una tarjeta (grilla 1, 2 y 3 columnas); neto negativo en rojo.
- `AdminDashboard.tsx`: `SeccionPoliticaCobro` solo con `activeTab === "courts"`.
- Specs: delta de `administracion` (ADM-024 modificado, ADM-032 y ADM-011 ajustados), `tasks.md` (fase 5b) y nota mínima en `design.md`.

### Verificación (5b.6)

- `npm.cmd run lint` (frontend): sin errores. `npm.cmd run build` (sin `VITE_API_URL`): correcto.
- Líneas autoradas: 155 (116 de altas y bajas en 3 archivos modificados y 39 en 1 nuevo), sin specs.

### Hallazgos

- `SeccionPoliticaCobro` se monta y desmonta con la pestaña: al volver a "Canchas" vuelve a pedir la política, así que el aviso refleja la conexión vigente aunque `versionConexion` cambie en otra pestaña.
- Pendiente: 5b.8 (commit del usuario).

### Verificación G7 (5b.7, 2026-12-12)

- Pasa. Base `reservas_prueba`, backend en 3100 y `vite preview` en 4173; datos de prueba por SQL en `principal` (borrados al terminar, política SENA restaurada, procesos detenidos, frontend recompilado sin `VITE_API_URL`).
- Resumen: tres tarjetas de igual alto (132,5 px a 1400 px y 149 px a 800 px), ícono y valor alineados a 1400 px; a 800 px el valor de "Recaudación" queda más arriba que el de las otras dos porque sus etiquetas ocupan dos líneas (menor). "..." alineado. Apiladas en la ventana mínima de 500 px.
- Por día: 3, 2 y 1 columnas, más reciente primero, neto negativo en rojo.
- Política de cobro solo en "Canchas"; el aviso refleja la conexión (simulada por SQL) tras volver de "Mercado Pago"; guardar la política funciona.
- Hallazgo de texto: en "Canchas", la opción de seña dice "El porcentaje se ajusta en la pestaña Canchas" estando ya en esa pestaña.

## Fase 5c: estadísticas según la fecha elegida (2026-12-12, tareas 5c.1 a 5c.6)

Alcance agregado por el usuario sobre T1 a T3 y 5b (frontend, modo estándar, sin pruebas automáticas). Hechas 5c.1 a 5c.6; pendientes 5c.7 (guion G8, lo corre el orquestador) y 5c.8 (commit del usuario). Tareas totales de `tasks.md`: 89 (81 antes de la fase 5c más 8 de la 5c), 66 marcadas `[x]` (60 antes más 6).

### Archivos

- Nuevo `frontend/src/components/EstadisticasDelPeriodo.tsx` (`inicio`, `fin`, `titulo?`, `version`): carga de `GET /admin/metrics` y `GET /admin/recaudacion` y las tres tarjetas; `cargando` derivado de la clave del período de los datos (sin `setState` síncrono en el efecto); error con "Reintentar" y valores previos conservados.
- `ResumenDelMes.tsx`: reutiliza el componente (título, `SelectorMes` y `maximo` se conservan); sin efecto propio.
- Eliminado `frontend/src/components/RecaudacionPorDia.tsx` y su uso. `RecaudacionDelDia` se conserva en `types/index.ts` (lo usa `RecaudacionPorFecha.porDia`).
- `utils/meses.ts`: `etiquetaDelDia`. `utils/filtroReservas.ts`: `periodoDelFiltro`.
- `AdminDashboard.tsx`: tarjetas del día sobre la grilla (`selectedDate`) y del filtro bajo `FiltroReservas` (nada en "Todas"), con `versionResumen`.
- Specs: delta de `administracion` (ADM-032 modificado, ADM-033 ajustado, ADM-035 nuevo, indicaciones de archivo), `design.md` y `proposal.md` (notas).

### Verificación (5c.6)

- `npm.cmd run lint` (frontend): sin errores. `npm.cmd run build` (sin `VITE_API_URL`): correcto.
- Líneas autoradas: 406 (142 del componente nuevo, 123 de `ResumenDelMes.tsx`, 69 del archivo borrado, 27 de `AdminDashboard.tsx`, 29 de `filtroReservas.ts` y 16 de `meses.ts`); sin specs. Netas: +87.

### Hallazgos

- Al quitar la lista "Por día" desaparece también la aclaración de que una reserva puede sumar en dos días (seña y saldo); no se reubicó (no estaba pedido). Observación 19 y tareas 8.1 y 8.2 del archivo citan ADM-032: ajustar al archivar.
- Con un período que falla y valores de otro período cargados antes, las tarjetas conservan esos valores junto al aviso (ADM-011 y ADM-035 piden conservarlos).
- En la grilla del día y en el historial hay ahora dos conjuntos de tarjetas (mes y período); cada uno pide por su cuenta y repite el aviso de error si falla el backend.
- Pendiente: guion G8 (5c.7), con datos de prueba por SQL descritos en `tasks.md`.

### Verificación G8 (5c.7, 2026-12-12)

- Pasa. Base `reservas_prueba`, backend en 3100 y `vite preview` en 4173; datos por SQL en `principal` (borrados al terminar), procesos detenidos y frontend recompilado sin `VITE_API_URL`.
- (a) El resumen del mes no tiene la lista "Por día" ni su aclaración; tres tarjetas y `SelectorMes` iguales (mes: $7.000, en línea $3.500, en el lugar $5.000, devuelto $1.500, 2 confirmadas, 2 canceladas).
- (b) "Resumen del día: <fecha>" sobre la grilla; tarjetas de 133 px, mismo ancho y alineado que las del mes; la red pide `startDate=endDate=<fecha>`; "..." solo en las tarjetas; montos: día 3 $2.000 en línea, día 8 `-$1.500` (devuelto $1.500), día 10 $0, día 5 $0 (cobro de una cancelada no suma).
- (c) "Todas": sin tarjetas ni pedido del período; "Día": tarjetas y pedido del día, cambian con la fecha; "Mes": `2026-12-01` a `2026-12-31`, avanza a enero y febrero de 2027 (`2027-01-01` a `2027-01-31`) y retrocede a noviembre. (d) Volver a "Todas" quita las tarjetas.
- (e) Registrar y borrar un cobro, cancelar un turno y cargar un turno manual actualizan las tarjetas del día y del mes sin "..." en las tarjetas y sin recarga.
- (f) Con el backend detenido: "No se pudo cargar el resumen." con "Reintentar" (uno solo), error en consola ("Error al cargar las estadísticas del período") y "Reintentar" funciona al reiniciar con el mismo `JWT_SECRET`. No se probó el caso del resumen del mes fallando a la vez que el del período.
- (g) Sin errores de consola salvo los de red del paso (f); solo avisos de accesibilidad de Chrome (campos sin `id`, `name` o etiqueta). A 500 px las tarjetas se apilan, sin desborde horizontal.
- Hallazgos: (1) con el período fallido las tarjetas conservan los valores del día anterior bajo el título del día nuevo (ADM-035 lo pide, pero confunde). (2) El neto negativo (`-$1.500`) se muestra en blanco, no en rojo. (3) En "Todas las Reservas" quedan dos resúmenes del mes a la vez (el de arriba y el del filtro "Mes"). (4) Al cambiar la fecha la grilla muestra "Cargando grilla del día..." (carga propia de la grilla, ADM-012; no es de las tarjetas).


## Tramo T5d1: cálculo puro de la ocupación (2026-12-14, tareas 5d1.1 a 5d1.8)

Backend con TDD estricto. Hechas 5d1.1 a 5d1.8; pendiente 5d1.9 (commit del usuario). Tareas totales de `tasks.md`: 89 de la 5c más las de la 5d; `[x]` en la 5d: 8 de T5d1.

### Archivos

- Nuevo `backend/src/modules/admin/ocupacion.ts` (puro, sin Prisma Client): tipos `TurnoParaOcupacion`, `CanchaParaOcupacion`, `EstadosDeTurnos`, `OcupacionDelDia`, `OcupacionDeCancha`, `OcupacionPorFecha`; `minutosOfrecidosDelDia` y `agruparOcupacion`. Comentario de la regla duplicada con `court.service.ts` (el comentario del lado de `court.service.ts` es de T5d2).
- Nuevo `backend/tests/ocupacion.test.ts` (28 pruebas unitarias).
- `design.md`: D19 y D20 ajustados por ADM-038 (`minutosEnHorario`, `minutosOfrecidos`, sin `minutosReservadosConCapacidad`, horario que cierra a la hora que abre o antes ofrece 0).

### Evidencia

- RED 5d1.2: `Cannot find module '../src/modules/admin/ocupacion.js'`. GREEN 5d1.3: 11 de 11.
- RED 5d1.4: `TypeError: minutosOfrecidosDelDia is not a function` (8 pruebas). GREEN 5d1.5: 19 de 19.
- RED 5d1.6: 4 fallos por valores (`minutosEnHorario` 0 en lugar de 60, 60, 120 y 60). GREEN 5d1.7: 28 de 28 tras ajustar una prueba (la de "nunca supera" usaba turnos solapados, imposibles por la restricción `EXCLUDE`).
- `npm.cmd run test:unit`: 56 archivos, 1245 de 1245. `npx.cmd tsc --noEmit`: sin errores.
- Líneas del tramo: 746 (281 + 455 + 10 de `design.md`); supera 400, a decisión del usuario (`size:exception`).

### Decisiones y notas

- `porCancha` incluye las inactivas solo con turnos ocupados (los cancelados no cuentan).
- Un turno que cruza la medianoche se recorta al cierre del día de inicio para `minutosEnHorario`.
- El filtro de vencidas queda en el servicio (T5d2); la función pura recibe turnos ya filtrados.

## Tramo T5d2: endpoint `GET /admin/ocupacion` (2026-12-14, tareas 5d2.1 a 5d2.9)

Backend con TDD estricto. Hechas 5d2.1 a 5d2.9; pendiente 5d2.10 (commit del usuario). `[x]` en la 5d: 8 de T5d1 y 9 de T5d2 (84 de 129 en el total de `tasks.md`).

### Archivos

- Nuevo `backend/tests/ocupacionRutas.test.ts` (con base, 23 pruebas; 480 líneas): control de acceso, validación, forma y turnos, capacidad y aislamiento. Agregado a `backend/tests/clasificacion/archivosConBase.ts`.
- `backend/src/modules/admin/admin.dto.ts`: `periodoAcotadoQuerySchema` (renombrado), `recaudacionQuerySchema` como alias exportado y `OcupacionQueryDTO`.
- `backend/src/modules/admin/admin.service.ts`: `AdminService.obtenerOcupacion` (`prisma.$transaction([...])` por lotes: turnos con `negocioId`, `startTime` del período y `filtroNoVencida`; canchas con `complex: { negocioId }` y sus horarios) que delega en `agruparOcupacion`.
- `backend/src/modules/admin/admin.controller.ts` y `admin.routes.ts`: `obtenerOcupacion` (esquema, negocio del token) y `GET /ocupacion` detrás de `soloDueno`.
- `backend/src/modules/courts/court.service.ts`: solo un comentario de la regla duplicada.

### Evidencia

- Safety net: `recaudacionRutas.test.ts` 32 de 32 antes de tocar nada.
- RED 5d2.1 a 5d2.3: 20 de 23 fallan con 404 (la ruta no existe); los 3 de control de acceso (401 y 403 x2) pasan sin ruta y no cuentan como RED.
- GREEN (5d2.5 a 5d2.7): 21 de 23 la primera vez; los 2 fallos eran expectativas de capacidad de la propia prueba (cantidad de canchas del negocio), no del código; tras corregirlas, `ocupacionRutas` y `recaudacionRutas` 55 de 55.
- Mutación: sin `filtroNoVencida` en el servicio falla la prueba de EXPIRED y PENDING vencida (1 de 23); restaurado.
- `npx.cmd tsc --noEmit` sin errores; `npm.cmd run test:unit` 1245 de 1245 (56 archivos); `npm.cmd test` contra `reservas_prueba` 1657 de 1657 (81 archivos); `git -c core.whitespace=cr-at-eol diff --check` limpio.
- Verificación en ejecución: backend en 3100 contra `reservas_prueba`, `DUENO` de un negocio propio, enero de 2031 por SQL (3 `CONFIRMED`, 1 `CANCELLED`, 1 del 1 de febrero): 200, 31/24/7 elementos, `total` `turnos` 3, `minutosReservados` 180, `minutosEnHorario` 120, `minutosOfrecidos` 27900, `cancelados` 1; 400 con 32 días y 401 sin token. Datos borrados, backend detenido y script temporal eliminado.
- Líneas del tramo (adiciones + borrados, sin `tasks.md` ni `apply-progress.md`): 546 (66 de producción y esquema, 480 de pruebas). Supera 400: queda a decisión del usuario (`size:exception`).

### Decisiones y notas

- El filtro de vencidas está en el servicio (`filtroNoVencida`), no en `agruparOcupacion`.
- Se conservó `MAXIMO_DIAS_RECAUDACION` (sin renombrar) para no ampliar el cambio.
- Context7 no se usó: no hay API nueva de Prisma (se usa `$transaction([...])` por lotes ya presente en `obtenerRecaudacion`, sin `isolationLevel`).
- Las pruebas usan negocios propios y fechas de 2031 y 2032; las canchas extra de cada prueba se borran en `beforeEach` y los negocios en `afterAll`.

## Tramo T5d3: primitivas de gráficos en SVG (2026-12-14, tareas 5d3.1 a 5d3.6)

Frontend, sin pruebas automáticas (hasta `calidad-ci`). Hechas 5d3.1 a 5d3.6; pendiente 5d3.7 (commit del usuario). `[x]` en la 5d: 6 más (90 de 129 en el total de `tasks.md`).

### Archivos (todos nuevos, sin consumidor hasta T5d4)

- `frontend/src/utils/graficos.ts` (273 líneas): funciones puras. Paleta `COLORES_DE_GRAFICO`, `escalaLineal`, `calcularEje` (máximo redondo, marcas, cero siempre dentro, pasos enteros para conteos), `posicionY`, `dibujarColumnas` (simples, apiladas y negativas), `esRotuloPrincipal` (1 y uno de cada 5), `porcentajesQueSuman100` (mayor resto), `porcentajeDe`, `formatearHoras`, `formatearPorcentaje`, `rangoDeHoras`, `etiquetaDeHora`, `ordenarSemana` (`dia` 0 = domingo, `getUTCDay`), `ordenarPorOcupacion`, `rotuloDelDia` y generadores de resumen (`resumenDeSerie`, `resumenDeComposicion`).
- `frontend/src/components/TablaDelGrafico.tsx` (64): `<details>` "Ver datos en tabla" con `<table>` real, `<caption>` sr-only, `th scope` y `overflow-x-auto`.
- `frontend/src/components/GraficoColumnas.tsx` (258): SVG con `viewBox`, `width="100%"`, `role="img"` y `aria-labelledby` al resumen; `<title>` por columna; leyenda con totales; día resaltado con borde y etiqueta; rótulos fuera del principal con `hidden sm:inline`; tabla derivada (series, "Devuelto" y "Neto" si hay negativo).
- `frontend/src/components/GraficoBarrasHorizontales.tsx` (100): ordena con `ordenarPorOcupacion`; nota visible; tabla.
- `frontend/src/components/BarraComposicion.tsx` (106): barra 100 %, leyenda con cantidad y porcentaje, texto adicional, tabla.

### Evidencia

- `npm.cmd run lint`: sin errores ni avisos. `npm.cmd run build` (sin `VITE_API_URL`): `tsc -b` y `vite build` correctos (1898 módulos).
- Líneas del tramo: 801 (todo código nuevo), casi el doble de lo previsto (~350) y de las 400 del presupuesto: queda a decisión del usuario (`size:exception`). No se recortó para no quitar accesibilidad ni tablas.
- Sin verificación visual: se hace en G9 y G10 cuando T5d4 use las primitivas.

### Decisiones y notas

- `GraficoBarrasHorizontales` y `BarraComposicion` usan filas HTML con `role="img"` y `aria-labelledby` (no `<svg>`): evitan desbordes con 12 o más canchas y texto cortado; el resumen sr-only es el nombre accesible. Las columnas sí son SVG.
- Los colores se pasan por clave (`esmeralda`, `cielo`, `rosa`, `ambar`, `pizarra`) a clases Tailwind completas.
- Los montos y porcentajes los formatea el consumidor (`formatearMonto`, `formatearNeto`); las primitivas reciben `formatear`.
- Sin Context7: no se usó ninguna API nueva de librería (`useId` de React 19 ya disponible).

## Tramo T5d4: pestaña "Estadísticas", tablero y filtro (2026-12-14, tareas 5d4.1 a 5d4.10)

Frontend, sin pruebas automáticas (hasta `calidad-ci`). Hechas 5d4.1 a 5d4.10; pendientes 5d4.11 y 5d4.12 (guiones G9 y G10, los corre el orquestador) y 5d4.13 (commit del usuario). `[x]` en `tasks.md`: 100 de 129 (la tabla de resumen no contaba las 6 de T5d3).

### Archivos

- `frontend/src/types/index.ts`: `EstadosDeTurnos`, `OcupacionDelDia`, `OcupacionDeCancha`, `OcupacionPorFecha`.
- Nuevo `frontend/src/utils/tablero.ts` (163 líneas): `periodoDeComparacion(mes, hoy)` (rótulo, descripción accesible, recorte de fin de mes y de febrero, `diaActual` para sumar el mes en curso), `variacion` (nula con anterior 0 o ausente; porcentaje solo con anterior mayor que 0), `conSigno`, `sumarHasta`, `porcentajeOcupacion` (tope 100), `tasaDeCancelacion`, `porcentajeDelMes`, `cifrasDelPeriodo` y el tipo `DatosDelTablero`.
- `utils/filtroReservas.ts`: `FiltroDePeriodo`. `components/FiltroReservas.tsx`: props `modos` y `etiqueta`. `components/TarjetaEstadistica.tsx`: prop `comparacion`.
- Nuevo `components/TarjetasDelTablero.tsx` (265): bloque del día (solo con "Día", sin comparación) y bloque del mes (con comparación: flecha, signo, texto y nombre accesible "más que", "menos que" o "igual que"; "Sin datos para comparar"; nota del horario junto a cada porcentaje de ocupación); esqueleto con `motion-safe:animate-pulse` o "—" según el estado.
- Nuevo `components/GraficosDelTablero.tsx` (185): los seis gráficos con las primitivas de T5d3, criterio rotulado y mensajes "Sin ingresos en <mes>." y "Sin turnos en <mes>.".
- Nuevo `components/TableroEstadisticas.tsx` (187): filtro, carga (obligatorios con `Promise.all`; comparación con `Promise.allSettled`), clave `mes|inicio|fin` de la comparación, `cargando` derivado, error con "Reintentar" (`role="alert"`) y error en la consola, región `aria-busy` y texto `aria-live` "Estadísticas de <mes> actualizadas", mes vacío.
- `pages/AdminDashboard.tsx`: pestaña "Estadísticas" (`ChartColumn`) primera de la barra, `filtroTablero` (inicial "Día" del negocio, se conserva al cambiar de pestaña), sin resumen sobre las pestañas; pestaña inicial "Grilla del Día" y vuelta de Mercado Pago sin cambios.
- Borrado `components/ResumenDelMes.tsx`. `SelectorMes`: se quitó la prop `maximo` (sin consumidor). `EstadisticasDelPeriodo` con `titulo` sigue en uso (grilla e historial).

### Evidencia

- `npm.cmd run lint` (frontend): sin errores. `npm.cmd run build` (sin `VITE_API_URL`): `tsc -b` y `vite build` correctos (1906 módulos).
- Ícono: `ChartColumn` existe en lucide-react 1.34.0 instalado (`BarChart3` es su alias); verificado contra los tipos de `node_modules`, no con Context7 (no disponible).
- Líneas del tramo (adiciones + borrados, sin openspec): 983 (183 en archivos modificados o borrado, 800 en cuatro nuevos). Supera 400 y el realista de 500: queda a decisión del usuario (`size:exception` o partir).

### Decisiones, desvíos y riesgos

- Desvíos menores: `formatearHoras` y el orden de "Ocupación por cancha" no se duplicaron en `tablero.ts` (ya están en `graficos.ts`); los gráficos viven en `GraficosDelTablero.tsx` aparte de las tarjetas (la tarea solo preveía separar las tarjetas).
- Si falla un pedido de comparación (cualquiera de los dos), se oculta toda la comparación sin aviso.
- Con "Día", el título del bloque del mes en curso dice "del 1 al <hoy>" porque los valores del mes son la suma de `porDia` hasta hoy; los gráficos muestran siempre el mes completo.
- La etiqueta accesible del campo de fecha del filtro sigue siendo "Fecha del turno" (la de `FiltroReservas`); no se agregó otra prop.
- Si falla el refresco por `version` con la misma clave, el estado pasa a error y las tarjetas muestran "—" (no se conservan los valores).
- Pendiente de G9 y G10: ver el informe del tramo.

### Correcciones tras G9 y G10 (2026-12-14)

- Defecto 1 corregido: claves de React duplicadas con canchas homónimas. `FilaDeBarra` recibe `clave` (el `idCancha`, requerida; único consumidor `GraficosDelTablero.tsx`) y `FilaDeTabla` una `clave` opcional (si falta, rótulo más posición); se usan en `GraficoBarrasHorizontales.tsx` y `TablaDelGrafico.tsx`.
- Defecto 2 corregido: la barra de pestañas de `AdminDashboard.tsx` desbordaba la página a 800 y 500 px. El contenedor lleva `min-w-0 max-w-full overflow-x-auto` y cada pestaña `shrink-0 whitespace-nowrap`; la barra se desplaza dentro de sí misma. La comprobación visual a 800 y 500 px la repite el orquestador en el navegador.
- Defecto 3 pendiente para el archivo (no corregido): en la escala de grises "En línea", "En el lugar" y "Devuelto" son casi idénticos; falta un patrón o una forma como segunda pista.
- Observación de producto: al pasar el selector de Día a Mes, arranca en el mes actual (decisión de producto, sin cambio).
- Evidencia: `npm.cmd run lint` sin errores; `npm.cmd run build` correcto (1906 módulos), `dist/` ignorado por Git.

## Verificación final (fase 6, 2026-12-14, tareas 6.1 a 6.3)

Sobre `bf40997` (todos los tramos T1 a T5d4 commiteados, árbol limpio). Marcadas 5d4.11, 5d4.12, 6.1, 6.2 y 6.3 y las casillas de commit del usuario (1.12, 2.12, 3.11, 4.10, 5.11, 5b.8, 5c.8, 5d1.9, 5d2.10, 5d3.7 y 5d4.13). `tasks.md`: 116 de 129 marcadas, 13 pendientes (6.4 a 6.6, 7.1 a 7.3 y 8.1 a 8.6).

### 6.1: resultados reales

| Comando | Resultado |
|---|---|
| `npx.cmd tsc --noEmit` (backend) | sin errores |
| `npm.cmd run test:unit` (backend, `DATABASE_URL` inalcanzable por línea de comandos) | 1245 de 1245 (56 archivos) |
| `npx.cmd prisma migrate deploy` (`reservas_prueba`, 5434) | 10 migraciones, sin pendientes |
| `npx.cmd prisma db seed` (`reservas_prueba`) | correcto |
| `npm.cmd test` (backend, `reservas_prueba`) | 1657 de 1657 (81 archivos) |
| `npm.cmd run lint` (frontend) | sin errores |
| `npm.cmd run build` (frontend, sin `VITE_API_URL`) | correcto (1906 módulos) |
| `git status` al terminar | limpio (`dist/` ignorado) |

Contenedor `reservas_prueba` encendido (5434); no se usó la base de desarrollo (5433).

### 6.2: criterios de éxito de `proposal.md`

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | Con 10 o más canchas, grilla simétrica, horario fijo, scroll horizontal; el icono del calendario se ve y abre el selector | Cumplido | ADM-012 y ADM-034; G1 (icono único, abre el calendario oscuro) y G2 (con 12 canchas las columnas miden 176 px, el horario 96 px y queda fijo, nombres recortados con `title`, scroll a 375 px); G9 con 15 canchas sin desborde |
| 2 | `GET /admin/recaudacion` con total y desglose por día solo del negocio; 400 ante fechas inválidas; 401 o 403 sin permisos | Cumplido | `recaudacionRutas.test.ts` 32 de 32 (validación, forma, aislamiento, 401 y 403); 3.10 (31 elementos en `porDia`, montos esperados) |
| 3 | Una seña pagada en un mes por un turno del siguiente suma en el mes y el día del pago | Cumplido | `recaudacionRutas.test.ts` (tarea 3.3, ADM-027); `recaudacionPorFecha.test.ts` (seña a las 22:00 del 31); G4 |
| 4 | Un saldo cobrado en el lugar suma el día del registro; cambiar el medio no lo mueve; borrarlo lo quita | Cumplido | `cobroEnLugar.test.ts` (PAG-031, instante conservado; 43 de 43 con `cobroEnLugarRutas`); `recaudacionRutas.test.ts` (cambio de medio y borrar y volver a registrar); G3 |
| 5 | Una devolución resta el día de `refundedAt` y no cambia el día ni el mes del pago | Cumplido | `recaudacionRutas.test.ts` (3.2 y 3.3) y `recaudacionPorFecha.test.ts`; G4 (día con devolución: -$11.400) y G8 (-$1.500) |
| 6 | La seña de una cancelada no devuelta suma; lo cobrado en el lugar de una cancelada no suma | Cumplido | `recaudacionRutas.test.ts` (3.3, decisión 3); G8 (cobro de una cancelada no suma) |
| 7 | Las reservas anteriores conservan su criterio por `createdAt`, sin sumar dos veces | Cumplido | `recaudacionRutas.test.ts` (3.4, ADM-029, sin doble conteo); `recaudacionPorFecha.test.ts`; G4 (anterior suma $28.000 el día de su creación). Limitación aceptada: tarea 8.2b |
| 8 | El dueño elige un mes y ve recaudación, confirmadas y canceladas, y las mismas tarjetas del día de la grilla y del filtro de "Todas"; se actualizan tras cobrar, marcar jugado o cancelar | Cumplido con una salvedad | G3, G8 y G9 (la lista "Por día" se quitó en la 5c y el resumen del mes pasó a la pestaña "Estadísticas" en la 5d); refresco tras cobro, jugado, cancelar y turno manual verificado. Salvedad: el refresco tras un reembolso no se pudo verificar con éxito (503 sin Mercado Pago conectado); depende de una cuenta real (8.5) |
| 9 | "Todas las reservas" filtra por día y por mes del turno; sin filtro, lo mismo que hoy | Cumplido | `listadoAdmin.test.ts` 21 de 21, `listadoAdminFiltros.test.ts` 15 de 15, `rutasAdminReservas.test.ts` sin cambios; G5 |
| 10 | `tsc`, `test:unit`, `npm test`, lint y build en verde; guion en el navegador con muchas canchas y con pagos reales de prueba (pago, devolución y cobro en el lugar en días distintos) | Parcial | Parte automática cumplida (6.1). Guion con muchas canchas cumplido (G2, G9). El guion con pagos reales es G6 (6.4): pendiente del usuario (ngrok y vendedor de prueba) |

Pendiente por depender de G6: la mitad del criterio 10 y la verificación real del refresco tras reembolso (criterio 8). Actualización del 2026-12-14: G6 pasó con límites (sección "Guion G6 (6.4)"); el criterio 10 queda cumplido salvo que los tres movimientos cayeron el mismo día y el reembolso directo por API sigue sin verificar (8.5).

### 6.3: estado de los guiones G1 a G10

| Guion | Qué cubre | Resultado | Fecha | Entorno |
|---|---|---|---|---|
| G1 (1.10) | Campo de fecha (`CampoFecha`) | Pasa en Chromium; Firefox no instalado, sin verificar; queda un `Calendar` decorativo junto a "Fecha de la grilla:"; "Mis reservas" no tiene `CampoFecha` (se probó "Turnos Disponibles") | 2026-12-12 | chrome-devtools; backend 3100 y `vite preview` 4173 contra `reservas_prueba` |
| G2 (1.11) | Grilla simétrica con 2, 6 y 12 canchas | Pasa (columnas 575, 191,7 y 176 px; horario 96 px fijo) | 2026-12-12 | ídem |
| G3 (4.8) | Resumen del mes, refresco tras acciones, error y "Reintentar" | Pasa; el reembolso no se pudo verificar (503 sin Mercado Pago conectado) | 2026-12-12 | ídem |
| G4 (4.9) | Recaudación por día (seña y saldo, devolución, mes vacío, borde 22:00 del 30/11) | Pasa | 2026-12-12 | ídem |
| G5 (5.10) | Filtros día y mes de "Todas las Reservas" | Pasa | 2026-12-12 | ídem |
| G6 (6.4) | Pagos reales: seña, devolución y cobro en el lugar, en "Ingresos por día" y su tabla | Pasa con límites (los tres movimientos cayeron el mismo día, 14/12; reembolso directo por API sin verificar) | 2026-12-14 | chrome-devtools; base de desarrollo `principal`, ngrok `crock-lasso-reawake.ngrok-free.dev` hacia el backend 3000, vendedor de prueba 3674981056; pagos y devolución del usuario, el resto del orquestador |
| G7 (5b.7) | Tarjetas alineadas y "Política de cobro" solo en "Canchas" | Pasa (menores: valor de "Recaudación" más arriba a 800 px; texto "El porcentaje se ajusta en la pestaña Canchas" estando ya en Canchas) | 2026-12-12 | ídem; conexión de Mercado Pago simulada por SQL |
| G8 (5c.7) | Tarjetas del día y del período (grilla y "Todas las Reservas") | Pasa (menores: valores previos bajo el título nuevo con período fallido; neto negativo en blanco y no en rojo) | 2026-12-12 | ídem |
| G9 (5d4.11) | Pestaña "Estadísticas": filtro, tarjetas, comparación, gráficos, estados | Pasa; dos defectos hallados y corregidos (claves duplicadas con canchas homónimas; desborde de la barra de pestañas a 800 y 500 px), reverificados | 2026-12-14 | chrome-devtools; backend 3100 y `vite preview` 4173 contra `reservas_prueba` |
| G10 (5d4.12) | Accesibilidad y diseño adaptable | Pasa con limitación: escala de grises PARCIAL (esmeralda, cielo y rosa casi idénticos; falta patrón o forma) y daltonismo no simulado; contraste de series 7,0 a 11,7 (sobre 3:1); 1400, 800 y 500 px sin desborde; `prefers-reduced-motion` sin animación | 2026-12-14 | ídem |

G9 y G10 los corrió el orquestador; esta ejecución solo registró el resultado, sin repetirlos. G1 a G5, G7 y G8 se tomaron de lo ya registrado en este archivo, `tasks.md` y `docs/bitacora.md`.

### Pendiente para el archivo y el usuario

- Defecto 3 de la 5d (escala de grises) y la observación de producto del selector Día a Mes (arranca en el mes actual).
- Usuario: 6.4 (G6), 6.5 y 6.6 hechas el 2026-12-14 (ver "Guion G6 (6.4)" y "Cierre de 6.5 y 6.6").
- Fase 7 (documentación) y fase 8 (archivo; 8.6 anotar pruebas de `meses.ts`, `periodoDelFiltro`, `graficos.ts` y `tablero.ts` para `calidad-ci`).

## Fase 7: documentación (2026-12-14, tareas 7.1 a 7.3)

Solo documentación, sin tocar `backend/` ni `frontend/`. Sobre `8c6b835`.

- **7.1** (`docs/producto/glosario.md`): se agregaron 7 filas después de "Recaudación (`totalRevenueARS`)": día del negocio, recaudación por fecha de ingreso (en línea, en el lugar, devuelto y neto), reserva anterior, turno del período, capacidad ofrecida, minutos en horario y ocupación, con las definiciones de ADM-026 a ADM-030, ADM-037, ADM-038 y PAG-031. La fila existente de `totalRevenueARS` ahora aclara que agrupa por fecha de creación y que el panel ya no la muestra como cifra principal. Ninguno de los términos nuevos existía antes (Grep). 8 líneas agregadas y 1 modificada (`git diff --stat`).
- **7.2** (`.claude/skills/dominio-reservas/SKILL.md`): sin edición. El skill no menciona `cobradoEnLugarEn`, la recaudación ni la fecha de ingreso y remite al glosario completo, que ya los define. Observación aparte: su línea 23 todavía dice que "el cobro en el lugar todavía no existe" (desactualizada desde `politica-cobro`).
- **7.3**: sin edición. Grep sin coincidencias de `createdAt`, `totalRevenueARS`, `recaudaci`, `criterio`, `ingreso`, `facturaci`, `revenue`, `cobrad`, `panel del due` ni `estad[ií]stic` en `docs/arquitectura/`, y sin coincidencias relevantes en `docs/operacion/` (única: `variables-entorno.md:129`, renovación de sesión).
- `tasks.md`: 119 de 129 marcadas; pendientes 10 (6.4 a 6.6 y 8.1 a 8.6).

## Guion G6 (6.4, 2026-12-14)

Pagos reales con la base de desarrollo `principal`, ngrok `crock-lasso-reawake.ngrok-free.dev` hacia el backend 3000 y el vendedor de prueba 3674981056. Los pagos y la devolución los hizo el usuario en Mercado Pago; el resto, el orquestador. Resultado: **pasa con límites**.

- **Reserva A "Prueba G6"** (invitado; Cancha 1 - Fútbol 5 Techada, 2026-12-15 20:00 a 21:00, total $28.000, seña $8.400): seña pagada en el checkout y confirmada por webhook (pago 195244882884, $8.400, válido, registrado el 2026-12-14 16:49:46 UTC, 13:49 en Buenos Aires; reserva `CONFIRMED`). Después el dueño registró el saldo en el lugar en efectivo ($19.600; `PUT /bookings/admin/:id/cobro`, medio `EFECTIVO`).
- **Reserva B "Prueba G6B"** (misma cancha, 2026-12-15 21:00 a 22:00, seña $8.400): seña pagada y confirmada por webhook (pago 194111594979, $8.400). El dueño la canceló (`PATCH /bookings/admin/:id/status` con `CANCELLED`; quedó `refundDue` `AT_DISCRETION` y motivo `OWNER_DISCRETION`), el usuario devolvió el pago desde Mercado Pago y `POST /payments/admin/payments/:paymentId/refund` respondió 200 y registró `refundedAt` 2026-12-14 17:00:39 UTC sin devolver otra vez en Mercado Pago (el sistema detecta el estado `refunded` y solo anota el instante; `payment.service.ts`, `reembolsarEnMercadoPago`).
- **`GET /admin/recaudacion` del 14/12.** Antes de la devolución, con B cancelada y no devuelta: En línea $16.800, En el lugar $19.600, Devuelto $0, Neto $36.400 (la seña de una cancelada no devuelta cuenta, ADM-028). Después: En línea $16.800, En el lugar $19.600, Devuelto $8.400, Neto $28.000.
- **Mes de diciembre:** En línea $77.000, En el lugar $65.600, Devuelto $8.400, Neto $134.200. Días con movimiento: 02/12 $18.000 en el lugar, 08/12 $28.000 en el lugar, 11/12 $60.200 en línea y 14/12 ($28.000 neto); coherente con la suma de los cuatro días.
- **Pantalla** (pestaña "Estadísticas", chrome-devtools, 14/12 en modos Día y Mes): las tarjetas del día ($28.000: En línea $16.800, En el lugar $19.600, Devuelto $8.400) y del mes ($134.200) coinciden con la API. El gráfico "Ingresos por día" resalta el día 14 y su tabla "Ver datos en tabla" muestra 02/12 ($0/$18.000/$0/$18.000), 08/12 ($0/$28.000/$0/$28.000), 11/12 ($60.200/$0/$0/$60.200) y 14/12 ($16.800/$19.600/$8.400/$28.000). Consola sin errores. Captura (fuera del repositorio): `C:\Users\Usuario\AppData\Local\Temp\claude\27ba2bf99f4d515b\g6_ingresos_por_dia.png`.

### Límites

- Los tres movimientos cayeron el mismo día (14/12): "cada monto en su día" con pagos reales **no se probó**; lo cubren las pruebas con base y G4.
- El reembolso directo por API con el vendedor de prueba (401) sigue sin verificar: esta vez la devolución se hizo en Mercado Pago y el sistema solo la registró (8.5).
- Datos de prueba que quedan en la base de desarrollo: reserva A (confirmada, pagada y cobrada) y reserva B (cancelada y devuelta).

### Observación (no es un defecto; mejora aparte)

La "Grilla del Día" muestra Confirmadas 1 y Canceladas 1 el 14/12 (conteo por fecha de creación, ADM-004 y ADM-035), mientras "Estadísticas" muestra Turnos 0 y Cancelaciones 0 ese día (por fecha del turno, 15/12; observación 21 de la spec). Puede confundir; convendría aclarar el rótulo de la grilla.

## Cierre de 6.5 y 6.6 (2026-12-14)

- **6.5:** el usuario decidió mantener el comportamiento actual: cancelar una reserva con el cobro en el lugar registrado hace que ese monto deje de sumar el día en que se cobró y el sistema no registra la devolución del efectivo (observación 17 para el archivo). No abre cambio nuevo.
- **6.6:** `desarrollo` publicada con la CI en verde en `cf8dc2e` (y en `6d770af`, `8c6b835` y `bf40997`); `main` integrada por el usuario en `cf8dc2e` (`main`, `origin/main`, `desarrollo` y `origin/desarrollo` en el mismo commit).
- `tasks.md`: 122 de 129 marcadas; pendientes 7 (8.1 a 8.6, incluida 8.2b), todas del archivo. Siguen para el archivo el defecto 3 de G10 (escala de grises) y la observación del selector Día a Mes.
