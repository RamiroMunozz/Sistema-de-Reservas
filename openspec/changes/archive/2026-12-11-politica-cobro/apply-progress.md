# Progreso de aplicación: politica-cobro

Modo: TDD estricto. Entrega: `ask-on-risk`, cadena `stacked-to-main` (commits secuenciales en `desarrollo`, hechos por el usuario). Base: `b527ec2`.

## Estado

- Completas: 0.1, 0.2, 1.1 a 1.19, 2.1 a 2.6, 3.1 a 3.9, 3.9a y 3.10 a 3.13 (41 tareas). 1.12 hecha por el usuario en `d9ee2a7`; 1.19, en `c2cd315`; 2.5, en `2ab5fd0`; 2.6 commiteada en `1ec0c9b`; 3.4, en `ff261d6`; 3.9, en `b36d0a0`.
- Pendiente del usuario desde 3.4: agregar `TOPE_FUTURAS_POR_TITULAR` al archivo de ejemplo de variables de la raíz (no entró en `ff261d6`).
- 3.9a commiteada por el usuario en `0410188`.
- T3c (3.10 a 3.13) hecha sobre `0410188`; 3.14 queda abierta solo por el guion en el navegador (4173) y el pago de seña del usuario. Pendiente inmediata: esos dos pasos y el commit de T3c (3.15, usuario). T3c supera el presupuesto: 678 líneas, candidato a `size:exception`.
- 3.15: T3c commiteada por el usuario en `989706b` (con `size:exception`). 3.14 sigue abierta por el guion en el navegador y el pago de seña.
- T3d (3.16 y 3.17) hecha sobre `989706b`; falta el commit (3.18, usuario). Siguiente tramo: T3e (3.19 en adelante).
- 3.18: T3d commiteada por el usuario en `7603a0e`. T3e (3.19 a 3.21) hecha sobre `7603a0e`; falta el commit (3.22, usuario). Siguiente tramo: T4 (4.1 en adelante). 3.14 sigue abierta (guion en el navegador y pago de seña del usuario).
- 3.22: T3e commiteada por el usuario en `86cbfba`. T4 (4.1 a 4.4) hecha sobre `86cbfba`; falta el commit (4.5, usuario). Siguiente tramo: T6a (6.1 en adelante). 3.14 sigue abierta (guion en el navegador y pago de seña del usuario).
- 4.5: T4 commiteada por el usuario en `5b73b3e`. T6a (6.1 y 6.2) hecha sobre `5b73b3e`, con lint y build correctos; 6.3 abierta hasta que el orquestador corra el guion en el navegador; falta el commit (6.4, usuario). Siguiente tramo: T6b (6.5 en adelante). 3.14 sigue abierta (guion en el navegador y pago de seña).
- 6.4: T6a commiteada por el usuario en `370c183`. T6b (6.5) hecha sobre `370c183`, con lint y build correctos; 6.6 abierta hasta que el orquestador corra el guion en el navegador (y el pago del usuario); falta el commit (6.7, usuario). Siguiente tramo: T6c (6.8 en adelante). 6.3 se marcó con el guion del orquestador. 3.14 sigue abierta (guion en el navegador y pago de seña).
- 6.7 y 6.10: T6b y T6c commiteadas por el usuario en `8489ecb` y `e088950`. T5a (5.1 y 5.2) hecha sobre `db0a544`; falta el commit (5.3, usuario). Siguiente tramo: T5b (5.4 en adelante). Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 64 de 103 tareas marcadas.
- 5.3: T5a commiteada por el usuario en `76fcbaf`. Revisión de Gentle AI de T5a (linaje `review-21b4e3b3d89ec07d`) aprobada con un aviso no bloqueante, R3-001: la transición `COMPLETED` a `CONFIRMED` vive en la tabla compartida `TRANSICIONES_PERMITIDAS`; verificado que solo `updateBookingStatus` (ruta del dueño, `booking.service.ts:328`) usa `puedeTransicionar`, así que hoy no hay exposición. T5b (5.4 y 5.5) hecha sobre `76fcbaf` y revisada (aprobada); falta el commit (5.6, usuario). Siguiente tramo: T5c (5.7 en adelante). Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 67 de 103 tareas marcadas.
- 5.6: T5b commiteada por el usuario en `8285b72` (revisión aprobada). T5c (5.7 a 5.10) hecha sobre `8285b72`; falta el commit (5.11, usuario). T5c mide 678 líneas sin `openspec/` (589 de pruebas): candidato a `size:exception`, sin corte limpio según `tasks.md`. Siguiente tramo: T5d (5.12 en adelante). Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 72 de 103 tareas marcadas.
- 5.11: T5c commiteada por el usuario en `35c0538` (con `size:exception`; revisión aprobada). T5d (5.12 y 5.13) hecha sobre `35c0538`; falta el commit (5.14, usuario). Siguiente tramo: T5e (5.15 en adelante). Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 75 de 103 tareas marcadas.
- 5.14: T5d commiteada por el usuario en `6906a61` (revisión de Gentle AI aprobada dos veces; la sugerencia R3-001 se cubre en T5e). 7.3 decidida por el usuario (2026-12-11): ver la sección de T5e. T5e (5.15 y 5.16) hecha sobre `6906a61`; falta el commit (5.17, usuario). Siguiente tramo: T5f (5.18 en adelante). Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 79 de 103 tareas marcadas.
- 5.17: T5e commiteada por el usuario en `8fe8664` (revisión de Gentle AI aprobada sin hallazgos). T5f (5.18 y 5.19) hecha sobre `8fe8664`; falta el commit (5.20, usuario). Siguiente tramo: T5g (5.21 en adelante). Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 82 de 103 tareas marcadas.
- 5.20: T5f commiteada por el usuario en `3b57f9f` (revisión de Gentle AI aprobada sin hallazgos). T5g (5.21 a 5.24) hecha sobre `3b57f9f`; falta el commit (5.25, usuario). Con T5g termina la fase 5; siguiente tramo: T7a (7.1 en adelante). Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 87 de 103 tareas marcadas.
- 5.25: T5g commiteada por el usuario en `1c51ec0` (revisión de Gentle AI omitida por el usuario). Fase 5 completa. T7a (7.1) hecha sobre `1c51ec0`, con lint y build correctos; guion 7.2 en el navegador corrido por el orquestador (2026-12-11, correcto). Siguiente tramo: T7b (7.4 en adelante). Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 89 de 103 tareas marcadas.
- 7.2: T7a commiteada por el usuario en `fe6283d`; revisión de Gentle AI aprobada con una sugerencia, R3-001 (este archivo seguía dando el guion 7.2 por pendiente), corregida en T7b. T7b (7.4 y 7.5) hecha sobre `fe6283d`, con lint y build correctos y 394 líneas sin `openspec/`; 7.6 cerrada con el guion en el navegador corrido por el orquestador (2026-12-11, todos los escenarios correctos); falta el commit (7.7, usuario). Siguiente tramo: T7c (7.8 en adelante). Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 92 de 103 tareas marcadas.
- 7.7: T7b commiteada por el usuario en `e6aa438`; revisión de Gentle AI aprobada con un aviso, R3-001 (la 7.6 de `tasks.md` y la sección de T7b de este archivo seguían dando el guion por pendiente), corregido en T7c. T7c (7.8) hecha sobre `e6aa438`, con lint y build correctos y 274 líneas sin `openspec/`; 7.9 hecha: guion en el navegador correcto (orquestador, 2026-12-11); commiteada por el usuario en `6f026df` (7.10); correcciones de su revisión hechas en la 7.10a, commiteadas por el usuario en `71723b0` (revisión de Gentle AI omitida por el usuario). Siguiente: fase 8. Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 98 de 104 tareas marcadas.
- 7.10a: commiteada por el usuario en `71723b0`. Fase 8: 8.1 y 8.2 hechas sobre `71723b0` (ver la sección "Fase 8"). Queda 8.3 (usuario: publicar `desarrollo` y confirmar la CI). Abiertas por el pago real con el vendedor de prueba: 3.14, 6.6 y 6.9. 100 de 104 tareas marcadas.
- 1.7 confirmada: el usuario commiteó `f6cbc90`; su salida (transmitida por el orquestador) muestra que `migrate deploy` aplicó `20261208163641_politica_cobro` en la base de desarrollo (5433) y que `prisma generate` terminó correctamente. Esto cierra el aviso de `EPERM` de más abajo.

## Línea de base (0.2, sobre `b527ec2`)

`tsc` sin errores; `test:unit` 1014 de 1014 (49 archivos); `npm test` 1298 de 1298 (67 archivos); en `frontend`, lint y build correctos.

## Evidencia TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.1 a 1.3 | `migracionPoliticaCobro.test.ts` | Base | N/A (archivo nuevo); línea de base 1298 de 1298 | 6 fallan, 1 pasa (resguardo) | 7 de 7 | Negocio nuevo y existente; par completo aceptado; medio sin instante e instante sin medio rechazados | Consulta de la política extraída a `leerPolitica` |
| 1.4 | `migracionPoliticaCobro.test.ts` | Base | 7 de 7 | Esperado `EN_EL_LUGAR`, recibido `SENA` | 8 de 8 | Crear con política, cambiarla y no tocar otro negocio | No hizo falta |
| 1.5 | `altaNegocio.test.ts` | Base | Incluida en la línea de base | Sin RED (resguardo, así lo pide la tarea) | 23 de 23 junto con 1.1 a 1.4 | No aplica | No hizo falta |
| 1.6 | Documento | No aplica | No aplica | No aplica | No aplica | Omitida: solo documentación | No aplica |

Pruebas nuevas: 8 (todas con base). Sin funciones puras nuevas ni pruebas de aprobación.

El cambio en `vistaAdmin.ts` y en `reservasDePrueba.ts` respondió a un fallo observado de `tsc` (columnas nuevas en el tipo de `Booking`); no cambia ninguna respuesta.

## Evidencia de la unidad T1a

| Evidencia | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run migracionPoliticaCobro altaNegocio`: 23 de 23 |
| Verificación en ejecución | `migrate deploy`, `db seed` y `npm test` en `reservas_prueba`: 1306 de 1306; `migrate diff` vacío |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1014 de 1014; `git diff --check` sin avisos |
| Límite de reversa | Esquema (con una migración nueva de reversa), `vistaAdmin.ts`, pruebas, ayudantes y skill `prisma-migraciones` |

## Archivos (246 líneas: 236 altas y 10 bajas)

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20261208163641_politica_cobro/migration.sql` (nuevo)
- `backend/src/modules/bookings/vistaAdmin.ts`
- `backend/tests/migracionPoliticaCobro.test.ts` (nuevo)
- `backend/tests/altaNegocio.test.ts`
- `backend/tests/ayudantes/negociosDePrueba.ts`
- `backend/tests/ayudantes/reservasDePrueba.ts`
- `backend/tests/clasificacion/archivosConBase.ts`
- `.claude/skills/prisma-migraciones/SKILL.md`

## Desvíos y avisos

- Desvío menor: el diseño no listaba el ajuste de tipos en `vistaAdmin.ts` ni en `reservasDePrueba.ts`.
- El orden de las columnas de `bookings` en la migración es el que generó Prisma, distinto del ejemplo de D2; el contenido es el mismo.
- `prisma generate` terminó con `EPERM` al reemplazar `query_engine-windows.dll.node` (el archivo estaba en uso; no se identificó el proceso). Los tipos y el JavaScript del cliente sí quedaron regenerados y las pruebas pasan. Falta repetir `npx prisma generate` con los procesos de Node del backend detenidos.
- El cliente regenerado ya espera las columnas nuevas: un backend local que se reinicie contra la base de desarrollo fallará hasta aplicar la migración allí (tarea 1.7).

## T1b: regla pura y derivaciones (1.8 a 1.11, sobre `cb408de`)

Red de seguridad antes de editar: `test:unit` 1014 de 1014 y `tsc` sin errores.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.8 | `politicaCobro.test.ts` | Unidad | N/A (archivo nuevo) | `Cannot find module '../src/modules/bookings/politicaCobro.js'` | 13 de 13 | Tres políticas, redondeo, política sin regla y 7 casos trasladados de `sena.test.ts` | No hizo falta |
| 1.9 | `politicaCobro.test.ts` | Unidad | 13 de 13 | 11 fallan (funciones inexistentes), 13 pasan | 24 de 24 | Total, seña, reembolsado, `AMOUNT_MISMATCH`, duplicado, cobro con cada medio, precedencia, saldo no negativo, monto numérico y dato heredado | No hizo falta |
| 1.10 | `politicaCobro` y `reservaInvitadoCrear` | Unidad | Incluida en la inicial | La importación nueva falló en 1.8 | 67 de 67 | Omitida: traslado de código | No hizo falta |
| 1.11 | Suite completa | Unidad y base | No aplica | No aplica | `npm test` 1323 de 1323 | No aplica | Sin cambios adicionales |

Pruebas nuevas: 24 casos (7 trasladados). Funciones puras nuevas: `condicionesDeCobro`, `cobradoOnline`, `saldoPendiente`, `derivarMedioFinal` y `montoCobrado`; `calcularSena` se trasladó.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/politicaCobro.test.ts tests/reservaInvitadoCrear.test.ts`: 67 de 67 |
| Verificación en ejecución | N/A: funciones puras sin consumidor nuevo; la seña del invitado no cambia. Además, `migrate deploy`, `db seed` y `npm test` en `reservas_prueba`: 1323 de 1323 (68 archivos) |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1031 de 1031; `git diff --check` sin avisos |
| Límite de reversa | `politicaCobro.ts` y su prueba, restitución de `sena.ts`, `sena.test.ts` y la importación en `reservaInvitado.service.ts` |

Archivos (372 líneas: 317 altas y 55 bajas):

- `backend/src/modules/bookings/politicaCobro.ts` (nuevo, 112)
- `backend/tests/politicaCobro.test.ts` (nuevo, 204)
- `backend/src/modules/public/reservaInvitado.service.ts` (1 alta, 1 baja)
- `backend/src/modules/public/sena.ts` (borrado, 16)
- `backend/tests/sena.test.ts` (borrado, 38)

Desvíos: ninguno. Hasta T4, `MINUTOS_DE_VENCIMIENTO` del servicio de invitado convive con `MINUTOS_PARA_PAGAR`.

## T1c: política del dueño y lecturas públicas (1.13 a 1.18, sobre `a8edec3`)

Red de seguridad antes de editar: `test:unit` 1031 de 1031, `tsc` sin errores y las cuatro suites existentes del tramo 49 de 49 en `reservas_prueba`.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.13 y 1.15 | `politicaCobroDueno.test.ts` | Unidad, HTTP | N/A (archivo nuevo) | 12 fallan (404 en lugar de 200 o 400); los de 401 y 403 pasan por la guarda del router | 38 de 38 junto con `aislamientoAdmin` | Tres políticas, dos lecturas distintas, cuatro cuerpos inválidos, identificador ajeno y negocio inexistente | No hizo falta |
| 1.14 y 1.15 | `aislamientoAdmin.test.ts` | Base | 49 de 49 con las otras tres suites | 3 fallan (404 en lugar de 200) | Incluidas en las 38 | Consulta inicial, cambio sin tocar B y política en línea sin conexión | No hizo falta |
| 1.16 y 1.17 | `negociosPorSlug`, `detalleCanchaPublico`, `resolutorNegocio` | Base y unidad | Incluida en las 49 | 7 fallan (sin `politicaCobro` ni `depositPercent`) | 68 de 68 con las cinco suites | Política por defecto y cambiada; porcentaje en listado y detalle | No hizo falta |
| 1.18 | Suite completa | Unidad y base | No aplica | No aplica | `npm test` 1342 de 1342 | No aplica | Sin cambios adicionales |

Pruebas nuevas: 19 casos (15 sin base y 4 con base). Sin funciones puras nuevas ni pruebas de aprobación.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run` de las cinco suites del tramo: 68 de 68 |
| Verificación en ejecución | Backend en el puerto 3100 contra `reservas_prueba`, con el dueño de la semilla: GET 200 `SENA`; PATCH 200 `EN_EL_LUGAR`, visible en `/negocios/principal`; valor ajeno 400 con `errors`; sin token 401; `depositPercent` 30 en listado y detalle; restaurado a `SENA`. Se detuvo solo ese servidor |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1046 de 1046; `npm test` 1342 de 1342 (69 archivos); `git diff --check` sin avisos |
| Límite de reversa | Módulos `admin`, `negocios` y `courts`, y las cinco pruebas del tramo |

Archivos (366 líneas: 351 altas y 15 bajas):

- `backend/src/modules/admin/admin.dto.ts`, `admin.service.ts`, `admin.controller.ts` y `admin.routes.ts`
- `backend/src/modules/negocios/negocio.service.ts` y `negocio.controller.ts`
- `backend/src/modules/courts/court.service.ts`
- `backend/tests/politicaCobroDueno.test.ts` (nuevo, 166)
- `backend/tests/aislamientoAdmin.test.ts`, `negociosPorSlug.test.ts`, `detalleCanchaPublico.test.ts` y `resolutorNegocio.test.ts`

Desvíos: ninguno respecto de D15 y D16. Agregado menor: las rutas de la política responden 404 "Negocio no encontrado." si el negocio del token no existe, con `traducirNoEncontrado`.

## T2: preferencia con cuenta (2.1 a 2.4, sobre `4c560ea`)

Red de seguridad antes de editar: `preferenciaPago` y `politicaCobroDueno`, 47 de 47.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 2.1 | `preferenciaPago.test.ts` | Unidad, HTTP | 32 de 32 | 11 fallan: lectura sin `include` de pagos; `unit_price` 1000 en lugar de 300; sin `expires`; seis rechazos y dos casos de orden con 503 en lugar de 409 (reservas de un negocio sin conexión). El 404 de la reserva ajena ya estaba cubierto | 51 de 51 con 2.2 | Seña (300), total online (1000) y transitoria (1000); con y sin vencimiento; vencida sin barrer, en el lugar, seña pagada, pago aceptado anterior, cobro registrado y confirmada a mano; tres pares de orden; pago reembolsado sí admite | No hizo falta |
| 2.2 | `preferenciaPago.test.ts` | Unidad, HTTP | 32 de 32 | 2 fallan: la condición del reemplazo era `status in [PENDING, CONFIRMED]` (pendiente y transitoria) | Incluidas en las 51 | Pago durante la creación (relee `CONFIRMED`) y barrido (relee `EXPIRED`): ya pasaban por `reemplazarPreferenciaVigente`, quedan como resguardo | No hizo falta |
| 2.3 | Las anteriores | Unidad | No aplica | No aplica | 51 de 51; `tsc` sin errores | No aplica | No aplica |
| 2.4 | Suite completa | Unidad y base | No aplica | No aplica | `npm test` 1361 de 1361 | No aplica | Sin cambios: las guardas quedaron en la función `motivoNoPagable` desde el GREEN |

Pruebas: 19 casos nuevos y 3 ajustados (la fixture de `reserva` ahora lleva política, seña, vencimiento, cobro y pagos; los casos `PENDING` usan una pendiente con seña). Sin funciones puras exportadas nuevas; `motivoNoPagable` y `esAdmisionTransitoria` son internas del servicio.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/preferenciaPago.test.ts`: 51 de 51 |
| Verificación en ejecución | N/A: el SDK está simulado; el pago real con cuenta se prueba en T3c |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1065 de 1065 (50 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm test` en `reservas_prueba` 1361 de 1361 (69 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos |
| Límite de reversa | `payment.service.ts` y `preferenciaPago.test.ts` |

Archivos (394 líneas: 375 altas y 19 bajas):

- `backend/src/modules/payments/payment.service.ts` (94)
- `backend/tests/preferenciaPago.test.ts` (300)

Decisiones de implementación:

- Admisión transitoria: estado efectivo `CONFIRMED` y `politicaCobro` nula, sin pago válido ni cobro registrado; cobra `totalPrice` y la preferencia no vence. La condición del reemplazo exige lo mismo (`status: CONFIRMED`, `politicaCobro: null`, sin pago válido). Marcada como TRANSITORIO en dos comentarios; la tarea 3.17 la quita.
- Una `PENDING` sin `depositAmount` o sin `expiresAt` responde "Esta reserva no se puede pagar." ya en T2 (ninguna reserva con cuenta nace así hoy: `createBooking` crea `CONFIRMED`).
- Una reserva anterior al cambio con un pago aceptado ahora responde 409 "Esta reserva ya está pagada." (antes generaba otro link): es el motivo 3 de PAG-004.

Desvíos y avisos:

- La prueba del 404 en el `PATCH` de la política (sugerencia de la revisión de T1c) se escribió y se comprobó con una mutación (sin `traducirNoEncontrado` responde 500 en lugar de 404), pero se retiró del tramo: con ella sumaba 413 líneas y superaba el presupuesto de 400. Queda para el próximo tramo chico (T3a): en `politicaCobroDueno.test.ts`, `actualizarNegocio` rechaza con `P2025` y el `PATCH` responde 404 "Negocio no encontrado." sin el código interno. Es un resguardo: no puede tener RED genuino porque el comportamiento ya existe.
- `payment.service.ts` está en CRLF en el repositorio: `git diff --check` marca cada línea agregada como espacio final (pasaba igual en `6d80298`). Se conservó CRLF y se verificó con `core.whitespace=cr-at-eol`.
- 2.5 hecha por el usuario: `2ab5fd0`.

## 2.6: correcciones de la revisión de T2 (sobre `2ab5fd0`)

Origen: revisión aprobada de T2, verificada contra el código por el orquestador. Red de seguridad antes de editar: `preferenciaPago`, `politicaCobroDueno` y `linkDePago`, 84 de 84.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 2.6 (carreras y condición) | `preferenciaPago.test.ts` | Unidad, HTTP | 84 de 84 | 4 fallan: cobro en el lugar registrado durante la creación (transitoria) y pendiente vencida durante la creación sin barrer respondían 200 en lugar de 409; las dos condiciones exactas del reemplazo no tenían las guardas nuevas | 57 de 57 | Control sin cambios en las dos ramas (200); mutaciones: con `ahora` en lugar del instante al escribir falla solo la carrera del vencimiento; sin `medioCobroLugar: null` en la transitoria fallan la carrera del cobro y su condición exacta | No hizo falta |
| 2.6 (resguardos) | `preferenciaPago.test.ts` | Unidad, HTTP | Incluida | Sin RED: el comportamiento ya existía | 57 de 57 | Mutaciones: sin `amount` en la lectura de pagos falla la lectura; sin el control de `depositAmount` o de `expiresAt` en `motivoNoPagable` falla su caso | No aplica |
| 2.6 (404 del `PATCH`) | `politicaCobroDueno.test.ts` | Unidad, HTTP | 16 de 16 con la prueba | Sin RED posible (comportamiento de T1c) | 16 de 16 | Mutación: sin `traducirNoEncontrado` en `cambiarPoliticaCobro` responde 500 en lugar de 404 | No aplica |

Pruebas: 6 casos nuevos en `preferenciaPago` (2 controles, 2 carreras y 2 pendientes sin seña o sin vencimiento), 3 aserciones reforzadas (lectura de pagos y las dos condiciones exactas) y 1 caso nuevo en `politicaCobroDueno` (el parche guardado en T2, aplicado sin cambios). La simulación de la escritura condicional (`cumpleFiltro`) evalúa el `where` contra la fila tal como está al escribir y falla ante un filtro que no conoce.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/preferenciaPago.test.ts tests/politicaCobroDueno.test.ts`: 57 de 57 y 16 de 16 |
| Verificación en ejecución | En `reservas_prueba`, dentro de una transacción deshecha, tres reservas con política nula, `SENA` y `EN_EL_LUGAR`: el filtro `OR` admite la nula y la `SENA` y rechaza la `EN_EL_LUGAR`; `{ not: EN_EL_LUGAR }` solo rechazaría también la nula (por eso el `OR`) |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1072 de 1072 (50 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm test` en `reservas_prueba` 1368 de 1368 (69 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos |
| Límite de reversa | La condición del reemplazo y el comentario en `payment.service.ts`, y las pruebas nuevas de `preferenciaPago.test.ts` y `politicaCobroDueno.test.ts` |

Archivos (178 líneas: 172 altas y 6 bajas):

- `backend/src/modules/payments/payment.service.ts` (21; CRLF conservado)
- `backend/tests/preferenciaPago.test.ts` (138)
- `backend/tests/politicaCobroDueno.test.ts` (19)

Decisiones de implementación:

- La condición de la pendiente incluye la política nula porque `motivoNoPagable` la admite al leer; hoy no existe una pendiente con cuenta, seña y sin fotografía. T3d (3.17) puede exigir política en línea en la lectura y en la escritura a la vez.
- Una pendiente que vence durante la creación, sin barrer, responde 409 "La reserva cambió mientras se generaba el pago. Intenta de nuevo." (`reemplazarPreferenciaVigente` relee solo el estado, que sigue `PENDING`); el reintento responde "Esta reserva no se puede pagar.". Lo mismo con un cobro en el lugar registrado durante la creación (sigue `CONFIRMED`).

Pendientes de la revisión, fuera de este tramo (R2): extraer los literales de los 409 y unificar las reglas repetidas entre la lectura y la escritura. T3d quita la rama transitoria; conviene resolverlo allí.

## T3a: tope por titular (3.1 a 3.3, sobre `1ec0c9b`)

Red de seguridad antes de editar: `limitadorPublico` y `reservaInvitadoCrear`, 63 de 63.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 3.1 y 3.2 | `limitadorPublico.test.ts` | Unidad | 63 de 63 | 17 fallan (`bloquearTitular is not a function`); los 12 de los limitadores pasan | 29 de 29; `reservaInvitadoCrear` 43 de 43 sin tocarla | Clave 2 y 4; conteo después del bloqueo; filtro exacto de `PENDIENTES` (teléfono y cuenta) y de `FUTURAS` (`filtroReservaFutura` con el mismo instante); otro negocio; cuatro mensajes; 1 no supera; las dos variables y su independencia; valor inválido. Mutaciones: `FUTURAS` leyendo `TOPE_PENDIENTES_POR_TELEFONO` (1 falla) y `PENDIENTES` con `new Date()` en lugar de `ahora` (2 fallan) | Claves literales en dos plantillas (la simulación de `reservaInvitadoCrear` reconoce `(2,`); sin otro cambio |
| 3.3 | Documentos | No aplica | No aplica | No aplica | No aplica | Omitida: solo documentación | No aplica |

Pruebas: las 8 de `bloquearTelefono` se reescribieron sobre `bloquearTitular` y quedaron 17 casos (9 netos nuevos). Sin funciones puras nuevas.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/limitadorPublico.test.ts tests/reservaInvitadoCrear.test.ts`: 72 de 72 |
| Verificación en ejecución | `migrate deploy` (sin pendientes), `db seed` y `npm test` en `reservas_prueba`: 1377 de 1377 (69 archivos), incluidas las pruebas con base del tope por teléfono del invitado. La cuenta todavía no llama a `bloquearTitular` (T3c) |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1081 de 1081 (50 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos |
| Límite de reversa | `bloqueoCancha.ts`, la llamada en `reservaInvitado.service.ts`, `limitadorPublico.test.ts`, `variables-entorno.md` y la skill `dominio-reservas` |

Archivos (256 líneas: 190 altas y 66 bajas):

- `backend/src/modules/bookings/bloqueoCancha.ts` (81)
- `backend/src/modules/public/reservaInvitado.service.ts` (10)
- `backend/tests/limitadorPublico.test.ts` (159)
- `docs/operacion/variables-entorno.md` (3)
- `.claude/skills/dominio-reservas/SKILL.md` (3)

Decisiones de implementación:

- Mensajes del 429: teléfono y `PENDIENTES`, el de siempre; cuenta y `PENDIENTES`, "Ya tienes reservas pendientes de pago en este negocio. Completa el pago o espera a que venzan."; teléfono y `FUTURAS`, "Este teléfono ya tiene el máximo de reservas futuras en este negocio."; cuenta y `FUTURAS`, "Ya tienes el máximo de reservas futuras en este negocio.".
- El invitado pasa `new Date()` como `ahora` en la llamada (antes se tomaba dentro del conteo): mismo instante en la práctica. T4 elige el tope según la política.
- `TOPE_POR_DEFECTO_DE_PENDIENTES_POR_TELEFONO` pasó a `TOPE_POR_DEFECTO` (2), común a las dos variables.

Desvíos: ninguno respecto de D5 y D6. El `.env.example` de la raíz no se tocó (3.4, del usuario).

## T3b: vista del jugador y preparación de pruebas (3.5 a 3.8, sobre `ff261d6`)

Red de seguridad antes de editar: `respuestasListaBlanca`, `validacionReservas`, `anticipacionReserva`, `liberarAlCrearReserva` y `reservaInvitadoCrear`, 137 de 137.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 3.5 y 3.6 | `respuestasListaBlanca.test.ts` | Unidad, HTTP | 8 de 8 | 6 fallan: 4 por las claves de la vista (crear, listar, cancelar y el resguardo del cobro en el lugar), 1 sin `depositAmount` ni `expiresAt` y 1 con `PENDING` en lugar de `EXPIRED` | 11 de 11 | Pendiente vigente (seña 300 como número y vencimiento ISO) y confirmada sin seña (nulos); pendiente vencida sin barrer (`EXPIRED`); política, medio e instante del cobro en el lugar ausentes. Mutación: sin `Number` en `depositAmount` falla 1 caso | No hizo falta |
| 3.7 | Cinco suites simuladas | Unidad | 137 de 137 | Sin RED: preparación sin cambio de comportamiento | 140 de 140 | No aplica | No aplica |
| 3.8 | Cuatro suites con base | Base | Incluida en la suite completa | Sin RED: preparación sin cambio de comportamiento | `npm test` 1380 de 1380 | No aplica | No aplica |

Pruebas: 3 casos nuevos y 4 ajustados por la lista de claves (con `depositAmount` y `expiresAt`). Sin funciones puras nuevas: `armarVistaJugador` reutiliza `estadoEfectivo`.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run` de las cinco suites simuladas: 140 de 140 |
| Verificación en ejecución | `migrate deploy` (sin pendientes), `db seed` y `npm test` en `reservas_prueba`: 1380 de 1380 (69 archivos); después, `principal` sigue en `SENA` (consulta directa a la base) |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1084 de 1084 (50 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos |
| Límite de reversa | `vistaJugador.ts`, las tres llamadas en `booking.service.ts` y los cambios de las nueve pruebas |

Archivos (183 líneas: 165 altas y 18 bajas):

- `backend/src/modules/bookings/vistaJugador.ts` (22)
- `backend/src/modules/bookings/booking.service.ts` (6)
- `backend/tests/respuestasListaBlanca.test.ts` (72)
- `backend/tests/validacionReservas.test.ts` (5), `anticipacionReserva.test.ts` (14), `liberarAlCrearReserva.test.ts` (5) y `reservaInvitadoCrear.test.ts` (9; CRLF conservado)
- `backend/tests/integration.test.ts` (21), `concurrenciaReservas.test.ts` (8), `liberarAlCrearReservaBase.test.ts` (12) y `migracionNegocios.test.ts` (9)

Decisiones de implementación:

- `depositAmount` sale como número (como en la vista del dueño y la pública, y como lo tipa el frontend); `totalPrice` no cambia en la vista del jugador.
- `armarVistaJugador(reserva, ahora)`: `ahora` lo toma el servicio con `new Date()`; el listado usa un mismo instante para todas las reservas.
- La política simulada va en `complex.negocio.politicaCobro`, la forma que leerá `validarTurnoReservable` en T3c; el conteo simulado (`booking.count` en 0) prepara T3e.
- En `principal` se lee la política antes de fijar `EN_EL_LUGAR` y se restaura esa misma, no un valor fijo.

Desvíos:

- 3.8 no tocó `rutasAdminReservas.test.ts`: ninguna de sus reservas con cuenta llega a leer la política (las rutas responden 400 porque la cancha no existe, y la vista del dueño usa filas insertadas por SQL).
- 3.8 no tocó `aislamientoReservasPagos.test.ts`: sus negocios son propios, con `SENA` por defecto y conexión simulada, así que con T3c la reserva del jugador sigue respondiendo 201. Fijar `EN_EL_LUGAR` rompería las pruebas de la preferencia del invitado cuando T4 lea la política, y en T3e el jugador ya tiene tres futuras confirmadas en A (tope 2). Si T3c muestra otra cosa, se ajusta allí.
- En `migracionNegocios.test.ts` el negocio es propio y se borra en `afterAll`: no se restaura la política.

## 3.9a: correcciones de las revisiones de T3a y T3b (sobre `c45c7d5`)

Origen: avisos no bloqueantes de las revisiones aprobadas de T3a y T3b, verificados por el orquestador. Red de seguridad antes de editar: `limitadorPublico` y `reservaInvitadoCrear`, 72 de 72.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 3.9a (instante del conteo) | `reservaInvitadoCrear.test.ts` y `limitadorPublico.test.ts` | Unidad, HTTP | 72 de 72 | 1 falla: con el reloj avanzado de `12:00:00` a `12:00:07` al tomar la clave `(2,`, el conteo de pendientes del invitado usaba `12:00:00` | 73 de 73 | `PENDIENTES` de teléfono y de cuenta y `FUTURAS` de ambos, con el reloj falso avanzado al tomar la clave 2 o 4. Mutación: tomar `new Date()` antes de la clave hace fallar 4 casos (3 de `limitadorPublico` y el nuevo de `reservaInvitadoCrear`) | No hizo falta |
| 3.9a (restauración de la política) | `concurrenciaReservas`, `liberarAlCrearReservaBase` e `integration` | Base | Incluida en la suite completa | Sin RED posible: higiene de pruebas, sin cambio de aserciones | `npm test` 1381 de 1381 | Fallo forzado temporal (`throw` al inicio de la limpieza) en cada uno de los tres archivos: el archivo falla con ese error y `principal` queda en `SENA` (consulta directa). Se retiró el fallo forzado | No aplica |

Pruebas: 1 caso nuevo en `reservaInvitadoCrear` (con el simulado `alBloquearTelefono`, que se dispara con el literal `(2,`) y 5 casos de `limitadorPublico` que ahora comprueban el instante posterior a la clave (reloj falso con `alBloquearTitular`). Sin funciones puras nuevas.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/limitadorPublico.test.ts tests/reservaInvitadoCrear.test.ts`: 73 de 73 |
| Verificación en ejecución | `migrate deploy` (sin pendientes), `db seed` y `npm test` en `reservas_prueba`: 1381 de 1381 (69 archivos); después, `principal` sigue en `SENA` (consulta directa a la base) |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1085 de 1085 (50 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos |
| Límite de reversa | La firma y el instante de `bloquearTitular`, la llamada del invitado y los cambios de las cinco pruebas |

Archivos (114 líneas: 89 altas y 25 bajas):

- `backend/src/modules/bookings/bloqueoCancha.ts` (4)
- `backend/src/modules/public/reservaInvitado.service.ts` (1)
- `backend/tests/limitadorPublico.test.ts` (28)
- `backend/tests/reservaInvitadoCrear.test.ts` (28; CRLF conservado)
- `backend/tests/concurrenciaReservas.test.ts` (20), `liberarAlCrearReservaBase.test.ts` (22) e `integration.test.ts` (11)

Decisiones de implementación:

- `bloquearTitular` deja de recibir `ahora` y lo toma él mismo después de obtener la clave del titular. Corrige la nota de T3a ("mismo instante en la práctica"): con una espera larga, una `PENDING` vencida durante la espera contaba y daba un 429 espurio. Para T3c y T3e, la cuenta llama sin instante y su conteo de `FUTURAS` usa el mismo instante posterior a la clave 4, coherente con D5 y D6.
- La política de `principal` se restaura en un `finally`, después de la limpieza, para no ocultar el error de la limpieza; se omite si el `beforeAll` falló antes de leer el negocio, para no ocultar el error original.

Desvío: la firma de D5 cambió (sin `ahora`); `design.md` se actualizó en D5.

## T3c: creación según la política y puente (3.10 a 3.14, sobre `0410188`)

Red de seguridad antes de editar: `validacionReservas`, `respuestasListaBlanca`, `anticipacionReserva`, `liberarAlCrearReserva` y `reservaInvitadoCrear`, 141 de 141.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 3.10 | `reservaCuentaSegunPolitica.test.ts` y `validacionReservas.test.ts` | Unidad, HTTP | 141 de 141 | 10 fallan: `include` sin `negocio.politicaCobro`; `CONFIRMED` en lugar de `PENDING` (seña, total y `DUENO`); sin fotografía; 201 en lugar de 503 (sin conexión y sin configuración); `paymentMethod` escrito; en `validacionReservas`, el medio desconocido daba 400 y sin medio se escribía `CASH`. "Turno inválido antes que 503" ya pasaba (resguardo) | 9 de 9; seis suites del tramo 150 de 150 | Seña (300), total (1000) y en el lugar (nulos, sin consultar la conexión); 503 sin conexión y sin configuración; `DUENO` como jugador; `TRANSFER` y `BITCOIN` ignorados. Mutación: consultar la conexión con cualquier política hace fallar 4 casos | No hizo falta |
| 3.11 | `cobroSegunPolitica.test.ts` | Base | Incluida en la suite completa | 4 de 4 fallan: la reserva nacía `CONFIRMED`; la vencida no existía y el segundo pedido respondía 409 | 4 de 4 | Pago exacto (300, sin motivo, `MERCADOPAGO`) y por el total (`AMOUNT_MISMATCH`, sigue `PENDING`); vencida liberada (`EXPIRED`); política y porcentaje cambiados sin alterar la reserva, que genera la preferencia por 300 | No hizo falta |
| 3.12 | Las anteriores | Unidad y base | No aplica | No aplica | 9 de 9, 4 de 4 y `tsc` sin errores | No aplica | No hizo falta |
| 3.13 | Frontend sin pruebas | No aplica | No aplica | No aplica | `npm.cmd run lint` y `npm.cmd run build` correctos | No aplica | Un solo manejador para los dos botones |
| 3.14 | Suite completa | Unidad y base | No aplica | No aplica | `test:unit` 1094 de 1094; `npm test` 1394 de 1394 | No aplica | Formato de una prueba; sin cambios de código |

Pruebas: 13 casos nuevos (9 sin base y 4 con base) y 2 ajustados en `validacionReservas` (el medio desconocido pasa de la lista de 400 a un caso propio de 201; "usa CASH" pasa a "no lo escribe"). Sin funciones puras nuevas: `createBooking` usa `condicionesDeCobro`.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/reservaCuentaSegunPolitica.test.ts tests/validacionReservas.test.ts` (unidad): 73 de 73; `tests/cobroSegunPolitica.test.ts` en `reservas_prueba`: 4 de 4 |
| Verificación en ejecución | Backend en el puerto 3100 contra `reservas_prueba`, por API con el jugador y el dueño de la semilla: con `SENA` y sin conexión, `POST /bookings` 503 "Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online."; con `EN_EL_LUGAR` y `paymentMethod` `TRANSFER`, 201 `CONFIRMED`, `depositAmount` y `expiresAt` nulos, guardada con `CASH` y política `EN_EL_LUGAR` (consulta directa); política restaurada a `SENA`. Se detuvo solo ese servidor. Pendiente: el guion en el navegador (4173), que este agente no pudo ejecutar sin herramienta de navegador, y el pago de seña con el vendedor de prueba (usuario) |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1094 de 1094 (51 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm test` en `reservas_prueba` 1394 de 1394 (71 archivos); `principal` en `SENA` (consulta directa); frontend: lint y build correctos (compilado sin `VITE_API_URL`); `git -c core.whitespace=cr-at-eol diff --check` sin avisos |
| Límite de reversa | `createBooking` y `validarTurnoReservable` en `booking.service.ts`, `createBookingSchema` en `booking.dto.ts`, el manejador de `BookingsPage.tsx`, las dos pruebas nuevas, su entrada en `archivosConBase.ts` y los dos casos de `validacionReservas.test.ts` |

Archivos (678 líneas: 597 altas y 81 bajas; `size:exception`, sin un corte limpio más según el plan):

- `backend/src/modules/bookings/booking.service.ts` (53)
- `backend/src/modules/bookings/booking.dto.ts` (4)
- `frontend/src/pages/BookingsPage.tsx` (110: 44 altas y 66 bajas)
- `backend/tests/reservaCuentaSegunPolitica.test.ts` (nuevo, 261)
- `backend/tests/cobroSegunPolitica.test.ts` (nuevo, 234)
- `backend/tests/validacionReservas.test.ts` (15)
- `backend/tests/clasificacion/archivosConBase.ts` (1)

Decisiones de implementación:

- `validarTurnoReservable` devuelve `politicaCobro` (leída con la cancha); el invitado todavía no la usa (T4).
- `createBooking` calcula las condiciones con `new Date()` antes de la verificación de la conexión, como el invitado; `BookingService` recibe `ConexionMercadoPagoService` por constructor con valor por defecto.
- Todavía sin `bloquearTitular` para la cuenta: es la tarea 3.20 (T3e). Las pruebas con base usan un jugador por reserva para no depender del tope.
- `crearReservaAdminSchema` sigue extendiendo `createBookingSchema` con `paymentMethod` obligatorio (hasta 5.19): el resultado es el mismo que declararlo con sus campos.
- Puente: un solo manejador; con `PENDING` pide la preferencia y redirige; con otro estado avisa "Se abona en el complejo." y no la pide. Si la preferencia falla, muestra el mensaje del servidor y recarga la grilla (la reserva pendiente ya ocupa el turno).

Desvíos:

- No hizo falta tocar `rutasAdminReservas.test.ts` ni `aislamientoReservasPagos.test.ts`: la suite completa pasa sin cambios.
- La reserva por API creada en `reservas_prueba` durante el guion (`a5b73544`, `CONFIRMED`) quedó en la base descartable; la próxima semilla la borra.

## T3d: cierre de la admisión transitoria (3.16 y 3.17, sobre `989706b`)

Incluye los pendientes asignados por las revisiones aprobadas (R2 de T2): reglas de lectura y escritura sin duplicar a mano, literales de los 409 extraídos, instante de la escritura con nombre, carrera simulada en la rama `PENDING` y vencimientos de la prueba independientes del reloj real. Red de seguridad antes de editar: `preferenciaPago` 57 de 57.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 3.16 | `preferenciaPago.test.ts` | Unidad, HTTP | 57 de 57; después de pasar a una `PENDING` con seña las pruebas que usaban una `CONFIRMED` anterior como pagable (y quitar las 4 de la admisión transitoria), 53 de 53 sin tocar el servicio | 3 fallan: `CONFIRMED` anterior sin pago y `PENDING` sin política en línea respondían 503 en lugar de 409; la condición exacta del reemplazo tenía el `OR` con la política nula en lugar de `in: [TOTAL_ONLINE, SENA]`. La confirmada a mano y la reserva sin seña o sin vencimiento ya respondían 409 (resguardo de T2) | 57 de 57 | Seña (300) y total online (1000); `CONFIRMED` anterior, confirmada a mano, sin seña, sin vencimiento y sin política en línea (409). Mutaciones: sin `medioCobroLugar: null`, sin `payments` o sin `politicaCobro` en `condicionPagable`, falla la condición exacta y la carrera correspondiente | Ver 3.17 |
| 3.17 | La misma | Unidad, HTTP | Incluida | Ver 3.16 | 57 de 57; `tsc` sin errores | Control: tres reservas que la lectura admite (seña, total online, pago reembolsado) cumplen la condición de la escritura simulada. Carreras en la rama `PENDING` (cobro en el lugar y pago aceptado durante la creación): 409 y la nueva vencida; sin RED posible (las guardas existían desde 2.6), comprobadas por mutación. Mutación: `condicionPagable(ahora)` en lugar de `momentoDeEscritura` hace fallar la carrera del vencimiento | `condicionPagable(momentoDeEscritura)` junto a `motivoNoPagable`, con comentarios cruzados y `POLITICAS_EN_LINEA` común; `MENSAJE_EN_EL_LUGAR`, `MENSAJE_YA_PAGADA` y `MENSAJE_NO_PAGABLE` exportados e importados por la prueba; reloj falso fijo en `AHORA` en cada prueba (`VENCE_EN` y `VENCIDA_EN` relativos a él); la simulación del `where` solo admite `in` (sin `OR` ni `not`). 57 de 57 después de cada paso |

Pruebas: 4 casos nuevos (2 rechazos, 1 control y 1 carrera) y 4 quitados (los de la admisión transitoria: cobro de una `CONFIRMED` anterior, su monto por `totalPrice`, la preferencia sin vencimiento y su condición de escritura); la carrera del cobro en el lugar pasó de la rama transitoria a la `PENDING`. Sin funciones puras exportadas nuevas.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/preferenciaPago.test.ts`: 57 de 57 |
| Verificación en ejecución | N/A según el plan (cubierto por pruebas; el SDK está simulado). Además, `npm test` en `reservas_prueba` incluye `cobroSegunPolitica` (preferencia de una `PENDING` real por 300) |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1094 de 1094 (51 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm test` en `reservas_prueba` 1394 de 1394 (71 archivos); `principal` en `SENA` (consulta directa); `git -c core.whitespace=cr-at-eol diff --check` sin avisos |
| Límite de reversa | `payment.service.ts` (CRLF conservado) y `preferenciaPago.test.ts` |

Archivos (292 líneas: 135 altas y 157 bajas):

- `backend/src/modules/payments/payment.service.ts` (82)
- `backend/tests/preferenciaPago.test.ts` (210)

Decisiones de implementación:

- La lectura exige además que la reserva haya nacido con una política en línea (`TOTAL_ONLINE` o `SENA`), como dice PAG-004 ("que haya nacido con una política online"); D9 no lo listaba. Una `PENDING` con política nula (hoy inexistente con cuenta) responde "Esta reserva no se puede pagar.". Así la escritura usa `politicaCobro: { in: POLITICAS_EN_LINEA }` sin el `OR` con el nulo, como anticipaba la nota de 2.6.
- Después de `motivoNoPagable` el servicio repite el control de `depositAmount` y `expiresAt` nulos solo para acotar los tipos (sin `?? totalPrice` ni `?? undefined`); responde el mismo 409.
- Los mensajes exportados viven en `payment.service.ts`. "Esta reserva no se puede pagar." sigue también en `mensajeReservaNoPagable` (`linkDePago.ts`), que no se tocó.

Desvíos: el de la política en línea en la lectura (arriba). Sin otros respecto de D9.

## T3e: topes por cuenta (3.19 a 3.21, sobre `7603a0e`)

Red de seguridad antes de editar: `npm test` en `reservas_prueba` 1394 de 1394 (71 archivos).

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 3.19 | `topesPorTitular.test.ts` (nuevo) | Base, HTTP | 1394 de 1394 | 7 de 7 fallan: los 5 pedidos simultáneos creaban 5 (con seña y con pago en el lugar) y la tercera respondía 201 en lugar de 429 | Ver 3.20 | Pendientes (seña) y futuras (pago en el lugar); concurrencia en 5 canchas; tercera secuencial; reservas que no cuentan por tipo de tope (vencida, `EXPIRED`, `CONFIRMED`, `CANCELLED`, `COMPLETED`, iniciada, otro negocio, invitado con el teléfono de la cuenta); `PENDING` vigente nacida con seña cuenta como futura; cinco 503 sin conexión no consumen cupo | Ver 3.21 |
| 3.20 | La misma y `liberarAlCrearReserva.test.ts` | Base y unidad | Incluida | Ver 3.19 | 7 de 7; `tsc` sin errores. Mutación: tope fijo `PENDIENTES` en lugar de `condiciones.tope` hace fallar los 3 casos de pago en el lugar | Ver 3.19 | No hizo falta |
| 3.21 | `concurrenciaReservas.test.ts` | Base | Incluida | Sin RED (resguardo pedido por el plan: hoy ningún caso llega a 2 futuras a la vez) | Suite completa 1401 de 1401 | No aplica | Llamada a `bloquearTitular` en varias líneas; ayudante `insertarDelJugador` y líneas largas partidas en la prueba nueva; 7 de 7 después |

Pruebas: 7 casos nuevos (todos con base) y 1 adaptado en `liberarAlCrearReserva.test.ts`: la simulación distingue la clave 4 (cuenta) de la de la cancha y el orden esperado de `POST /bookings` pasa a cancha, liberar, cuenta y crear (D6). Con la clave nueva el caso fallaba porque registraba un segundo bloqueo como si fuera de cancha. Sin funciones puras nuevas.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/topesPorTitular.test.ts` en `reservas_prueba`: 7 de 7; `tests/liberarAlCrearReserva.test.ts` (unidad): 2 de 2 |
| Verificación en ejecución | Concurrencia real en `reservas_prueba`: 5 pedidos simultáneos del mismo jugador en 5 canchas, con seña y con pago en el lugar, crean 2 y responden 429 a 3 (dentro de `npm test`) |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1094 de 1094 (51 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm test` en `reservas_prueba` 1401 de 1401 (72 archivos); `principal` en `SENA` (consulta directa); `git -c core.whitespace=cr-at-eol diff --check` sin avisos; la prueba nueva sin espacios finales |
| Límite de reversa | La llamada a `bloquearTitular` y su importación en `booking.service.ts`, la prueba nueva y su entrada en `archivosConBase.ts`, el `vi.stubEnv` de `concurrenciaReservas.test.ts` y el caso adaptado de `liberarAlCrearReserva.test.ts` |

Archivos (390 líneas: 386 altas y 4 bajas, sin `openspec/`):

- `backend/src/modules/bookings/booking.service.ts` (9)
- `backend/tests/topesPorTitular.test.ts` (nuevo, 367)
- `backend/tests/liberarAlCrearReserva.test.ts` (10)
- `backend/tests/concurrenciaReservas.test.ts` (3)
- `backend/tests/clasificacion/archivosConBase.ts` (1)

Decisiones de implementación:

- El tipo de tope sale de `condicionesDeCobro` (`PENDIENTES` con política en línea, `FUTURAS` con pago en el lugar), calculado con la política leída fuera de la transacción (D7).
- La verificación de la conexión sigue antes de `conBloqueoDeCancha`: un 503 nunca llega a contar ni a escribir.
- La prueba nueva fija los dos topes en 2 con `vi.stubEnv`, para no depender del entorno.
- `docs/operacion/variables-entorno.md` y la skill `dominio-reservas` ya describían los topes por cuenta y la clave 4: quedan correctos sin cambios.
- `aislamientoReservasPagos.test.ts` no necesitó cambios: la suite completa pasa.

Desvíos: el caso adaptado de `liberarAlCrearReserva.test.ts`, que el plan no listaba. Sin otros respecto de D5, D6 y D8.

## T4: invitado según la política (4.1 a 4.4, sobre `86cbfba`)

Red de seguridad antes de editar: `reservaInvitadoCrear` y `rutasPublicasToken` 87 de 87 (unidad); `topesPorTitular` 7 de 7 en `reservas_prueba`.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 4.1 | `reservaInvitadoCrear.test.ts` y `rutasPublicasToken.test.ts` | Unidad, HTTP | 87 de 87 | 8 fallan: monto 300 con total en línea; sin `politicaCobro` guardada; título "Seña" con seña del 100 %; `initPoint` no nulo en el lugar; 503 en el lugar sin conexión ni configuración; mensaje de pendientes en lugar del de futuras; 503 en lugar de 409 con turno ocupado en el lugar; reintento de un total en línea titulado "Seña". Resguardos que ya pasaban: 503 y 400 con total en línea sin conexión, `CANCELLED` ante la falla de la preferencia y 409 del pedido de link en el lugar | 98 de 98 | Seña (30 % y 100 %), total en línea y en el lugar; título por monto frente al total, en la creación y en el reintento; tope `FUTURAS` con el filtro de futuras. Mutaciones: título siempre "Seña" (3 fallan); verificar la conexión con cualquier política (2 fallan) | Formato de la desestructuración y de un `send` |
| 4.2 | `topesPorTitular.test.ts` | Base, HTTP | 7 de 7 | 4 de 4 fallan: 5 simultáneos en el lugar con el mensaje de pendientes; 2 futuras del teléfono en otro formato no bloqueaban; `initPoint` no nulo; 2 `CONFIRMED` futuras con pago en el lugar no bloqueaban | 11 de 11 | Concurrencia en 5 canchas; formato con espacios y guiones; cuenta e invitado por separado en los dos sentidos; mismas 2 `CONFIRMED` futuras: 201 con seña y 429 en el lugar. Mutación: tope fijo `PENDIENTES` (5 fallan entre las dos suites) | No hizo falta |
| 4.3 | Las anteriores | Unidad y base | Incluida | Ver 4.1 y 4.2 | 98 de 98 y 11 de 11; `tsc` sin errores | Ver 4.1 y 4.2 | Ver 4.4 |
| 4.4 | Suite completa | Unidad y base | No aplica | No aplica | `test:unit` 1105 de 1105; `npm test` 1416 de 1416 | No aplica | Sin cambios de comportamiento |

Pruebas: 15 casos nuevos (9 en `reservaInvitadoCrear`, 2 en `rutasPublicasToken` y 4 con base en `topesPorTitular`). Sin funciones puras exportadas nuevas; `textosDeLaPreferencia` es interna del servicio.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/reservaInvitadoCrear.test.ts tests/rutasPublicasToken.test.ts` (unidad): 98 de 98; `tests/topesPorTitular.test.ts` en `reservas_prueba`: 11 de 11 |
| Verificación en ejecución | Backend en el puerto 3100 contra `reservas_prueba`: con `SENA` y sin conexión, alta de invitado 503 con el texto de PAG-007; con `EN_EL_LUGAR`, dos altas 201 `{ token, initPoint: null }` (consulta directa: `CONFIRMED`, sin seña ni vencimiento, política `EN_EL_LUGAR`, teléfono normalizado) y la tercera con el mismo teléfono 429 "Este teléfono ya tiene el máximo de reservas futuras en este negocio."; `POST /public/bookings/:token/payment` de una reserva en el lugar 409 "Esta reserva no se puede pagar."; política restaurada a `SENA`. Se detuvo solo ese servidor |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1105 de 1105 (51 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm test` en `reservas_prueba` 1416 de 1416 (72 archivos); `principal` en `SENA` (consulta directa); `git -c core.whitespace=cr-at-eol diff --check` sin avisos |
| Límite de reversa | `reservaInvitado.service.ts` y los cambios de las tres pruebas |

Archivos (392 líneas: 351 altas y 41 bajas, sin `openspec/`; dentro del presupuesto):

- `backend/src/modules/public/reservaInvitado.service.ts` (90)
- `backend/tests/reservaInvitadoCrear.test.ts` (143; CRLF conservado)
- `backend/tests/rutasPublicasToken.test.ts` (22; CRLF conservado)
- `backend/tests/topesPorTitular.test.ts` (137)

Decisiones de implementación:

- El título y la descripción de la preferencia dependen del monto frente al `totalPrice`, no de la política: una seña del 100 % se titula "Reserva - cancha" (PAG-020). La descripción pasa a "Pago del turno de <deporte>" cuando no es seña (la spec no la fija).
- Con pago en el lugar no se llama a `verificarAplicacionConfigurada` ni se pide el cliente del negocio: una plataforma sin configurar no impide la reserva (D10).
- `reintentarPago` no cambia de reglas: una reserva en el lugar nace `CONFIRMED` y responde 409 por estado.
- Desaparecen `MINUTOS_DE_VENCIMIENTO` y `MS_POR_MINUTO` del servicio: el vencimiento sale de `condicionesDeCobro` (`MINUTOS_PARA_PAGAR`).
- `topesPorTitular.test.ts` usa negocios propios: no toca la política de `principal`.

Desvíos:

- Los casos del reintento (título y 409 en el lugar) van en `rutasPublicasToken.test.ts`, donde está la ruta del reintento; la tarea nombraba solo `reservaInvitadoCrear.test.ts`.
- La tabla de estados de `.claude/skills/dominio-reservas/SKILL.md` sigue diciendo que la de invitado nace `PENDING`; la tarea 5.2 actualiza esa tabla.
- `frontend/src/types/index.ts` todavía tipa `initPoint` como texto (lo corrige 6.1). Hasta T6a, un invitado que reserva en un negocio con pago en el lugar ve "No se pudo obtener el link de pago de Mercado Pago." en `BookingsPage.tsx` aunque la reserva se creó `CONFIRMED` (6.2: `initPoint` nulo sin error). Solo ocurre si el negocio ya tiene `EN_EL_LUGAR`, que hoy se fija únicamente por la API.

## T6a: grilla (6.1 y 6.2, sobre `5b73b3e`)

Modo: estándar. El TDD estricto rige solo el backend; el frontend no tiene pruebas hasta `calidad-ci` y se verifica con lint, build y guion en el navegador. Sin RED declarado.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | En `frontend`: `npm.cmd run lint` sin errores ni avisos; `npm.cmd run build` (sin `VITE_API_URL`) correcto (`tsc -b` y `vite build`) |
| Verificación en ejecución | Pendiente: guion 6.3 en el navegador, a cargo del orquestador (tres políticas, con y sin sesión, 503, 429, "Pasado" y "Cerrado") |
| Cierre | `git -c core.whitespace=cr-at-eol diff --check` sin avisos; fin de línea LF conservado en los dos archivos |
| Límite de reversa | `frontend/src/types/index.ts` y `frontend/src/pages/BookingsPage.tsx` |

Archivos (226 líneas: 166 altas y 60 bajas, sin `openspec/`; 6 por encima del pronóstico de 150 a 220, dentro del presupuesto de 400):

- `frontend/src/types/index.ts` (43)
- `frontend/src/pages/BookingsPage.tsx` (183)

Contratos leídos del backend (no supuestos): `GET /negocios/:slug` responde `{ nombre, slug, politicaCobro }` (`negocio.controller.ts`); el complejo público de `GET /negocios/:slug/courts` trae `depositPercent` entero (`court.service.ts`, `SELECCION_COMPLEJO_PUBLICO`); `POST /bookings` responde la vista del jugador (`armarVistaJugador`: `depositAmount` numérico o nulo, `expiresAt`, estado efectivo); `POST /negocios/:slug/bookings` responde `{ token, initPoint: string | null }` (`reservaInvitado.service.ts`).

Decisiones de implementación:

- La página lee `GET /negocios/:slug` en paralelo con las canchas, en el mismo efecto y en cada carga (fecha o recarga tras reservar): la acción ofrecida sigue a la política vigente. Un 404 de cualquiera de las dos muestra "Negocio no encontrado", como antes.
- Una sola acción por política (`ACCION_SEGUN_POLITICA`): "Reservar y pagar el total en línea", "Reservar y pagar la seña" o "Reservar y pagar en el lugar"; igual con y sin sesión. Sin la política leída, el botón queda deshabilitado.
- Con seña se muestra "una seña del N % del precio" con el `depositPercent` del complejo de la cancha; el monto no se calcula en el navegador (D16). Si la lectura no trae el porcentaje, el texto omite el número.
- Con sesión no se elige medio ni se envía `paymentMethod`; la decisión de pagar sale del estado devuelto (`PENDING` pide la preferencia, otro estado informa la reserva hecha), no de la política leída: el servidor es la autoridad si la política cambió entretanto.
- El invitado con `initPoint` nulo va a `/reserva/<token>` sin estado de navegación (la página del invitado ya trata la ausencia de `initPoint`); antes mostraba "No se pudo obtener el link de pago de Mercado Pago.".
- Los textos por defecto de 409, 429 y 503 (`textoPorDefectoDeError`) se comparten entre las dos vías; el mensaje del servidor tiene prioridad (`mensajeDeError`). Antes, con sesión, el 409, el 429 y el 503 sin mensaje caían en el texto genérico.
- Los manejadores se pasan directo a `onClick`: pasarlos por una función que arma el botón durante el render hizo fallar `react-hooks/immutability` (asignación a `window.location.href`).
- Rótulo del precio: "Precio del turno" con y sin sesión (antes, con sesión, "Monto total a abonar", falso con seña o en el lugar).

Desvíos:

- Los textos nuevos usan formas impersonales (español neutro); los textos existentes en voseo que se conservaron o trasladaron (429 y 503 por defecto, encabezados de la página) no se cambiaron.
- El aviso del pago en el lugar con sesión sigue siendo un `alert` (como el puente de T3c), con el texto "Turno reservado. Se paga en el complejo.".

## T6b: Mis reservas (6.5, sobre `370c183`)

Modo: estándar. El TDD estricto rige solo el backend; el frontend no tiene pruebas hasta `calidad-ci`. Sin RED declarado.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | En `frontend`: `npm.cmd run lint` sin errores ni avisos; `npm.cmd run build` (sin `VITE_API_URL`) correcto (`tsc -b` y `vite build`) |
| Verificación en ejecución | Pendiente: guion 6.6 en el navegador, a cargo del orquestador (pendiente vigente, vencida, confirmada sin monto, cancelación y error de la preferencia); pago real del usuario |
| Cierre | `git -c core.whitespace=cr-at-eol diff --check` sin avisos; fin de línea LF conservado |
| Límite de reversa | `frontend/src/pages/MyBookingsPage.tsx` |

Archivos (124 líneas: 93 altas y 31 bajas, sin `openspec/`; dentro del pronóstico de 100 a 160):

- `frontend/src/pages/MyBookingsPage.tsx` (124)

Contratos leídos del backend (no supuestos): `GET /bookings/my-bookings` responde la vista del jugador (`armarVistaJugador` en `vistaJugador.ts`: `depositAmount` numérico o nulo, `expiresAt` instante real o nulo, estado efectivo); `POST /payments/create-preference` recibe `{ bookingId }` y responde `{ initPoint }`, como en `BookingsPage.tsx`.

Decisiones de implementación:

- La interfaz local `Booking` se reemplazó por `VistaReservaJugador` (`types/index.ts`); las etiquetas y estilos se indexan por `BookingStatus`, que incluye `EXPIRED` ("Vencida", gris).
- El pago se ofrece solo si el estado informado es `PENDING` y `depositAmount` no es nulo; la página no compara `expiresAt` con el reloj del navegador: el servidor decide (una vencida o ya pagada responde 409 y se muestra su mensaje).
- La hora límite es `horaDelNegocio(new Date(expiresAt))` leída con `getUTCHours()` y `getUTCMinutes()`; solo la hora (el vencimiento es 15 minutos después de la creación).
- El monto en línea se muestra bajo el total ("A pagar en línea: $N").
- Error de la preferencia: `mensajeDeError` (detail o message del servidor) con el texto por defecto "Error al iniciar el pago con Mercado Pago."; sin `initPoint`, "No se pudo obtener el link de pago de Mercado Pago." (PAG-019).
- Mientras se inicia el pago de una reserva, sus botones "Pagar" y "Cancelar" quedan deshabilitados; tras la redirección el estado no se limpia (la página se abandona).
- Al cancelar, el estado local pasa a `CANCELLED` y el botón de pago desaparece.

Desvíos:

- La redirección usa `window.location.assign(initPoint)` en lugar de `window.location.href = initPoint`: el manejador se invoca desde una flecha creada dentro del `map` del render y `react-hooks/immutability` rechazaba la asignación aun pasándolo directo a `onClick`. El efecto es el mismo.

## T6c: página del invitado (6.8, sobre `8489ecb`)

Modo: estándar. El TDD estricto rige solo el backend; el frontend no tiene pruebas hasta `calidad-ci`. Sin RED declarado. T6b commiteado por el usuario en `8489ecb` (6.7).

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | En `frontend`: `npm.cmd run lint` sin errores ni avisos; `npm.cmd run build` (sin `VITE_API_URL`) correcto (`tsc -b` y `vite build`) |
| Verificación en ejecución | Pendiente: guion 6.9 en el navegador, a cargo del orquestador (pago en el lugar, seña pendiente y total pendiente); pagos reales del usuario |
| Cierre | `git -c core.whitespace=cr-at-eol diff --check` sin avisos; fin de línea LF conservado |
| Límite de reversa | `frontend/src/pages/ReservaInvitadoPage.tsx` |

Archivos (77 líneas: 59 altas y 18 bajas, sin `openspec/`; por debajo del pronóstico de 80 a 130):

- `frontend/src/pages/ReservaInvitadoPage.tsx` (77)

Contrato leído del backend (no supuesto): `GET /public/bookings/:codigo` responde `armarVistaPublica` (`public/vistaPublica.ts`): `totalPrice` y `depositAmount` numéricos (`depositAmount` nulo sin monto en línea), `depositStatus` nulo cuando `depositAmount` es nulo, `segundosRestantes` nulo salvo `PENDING` vigente y `refundAtOwnerDiscretion` solo con el pago vigente. Coincide con `VistaPublicaReserva` del frontend; el tipo no cambió.

Decisiones de implementación:

- `denominarMonto(vista)` devuelve la denominación de seña (`depositAmount < totalPrice`), la de pago del turno (igual) o `null` sin monto en línea. Cada denominación agrupa el rótulo, los estados del monto (concordancia: "Pagada" o "Pagado"), la cuenta regresiva, el botón, el aviso de vencimiento y la advertencia de devolución. Textos: "Seña" o "Pago del turno"; "Tiempo restante para pagar la seña" o "... el turno"; "Pagar la seña" o "Pagar el turno".
- La confirmación de cancelación usa la misma advertencia de devolución que la reserva cancelada.
- Sin denominación, `esPendienteVigente` es falso: una `PENDING` sin monto (no debería existir) no muestra cuenta regresiva ni botón de pago, pero sí la cancelación.
- "El turno se paga en el lugar." solo en `CONFIRMED` sin monto en línea (RES-040: "mientras está `CONFIRMED`"); la cancelación no cambia.
- El vencimiento sin denominación usa un texto genérico ("no se pagó a tiempo").
- Sin cambios en la cuenta regresiva, el sondeo de 20 s, la separación de 10 s ni el uso de `initPoint` del estado de navegación.

Desvíos:

- Ninguno respecto del diseño. Los textos existentes en voseo que no se tocaron se conservan (como en T6a).

## T5a: desmarcar jugado (5.1 y 5.2, sobre `db0a544`)

Modo: TDD estricto. Red de seguridad antes de editar: `validacionReservas.test.ts` 64 de 64.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 5.1 | `validacionReservas.test.ts` | Unidad (HTTP con Prisma simulado y regla pura) | 64 de 64 | 3 fallan: la ruta del dueño respondió 409 en lugar de 200 al pedir `CONFIRMED` sobre una `COMPLETED` con cobro en `EFECTIVO`; `puedeTransicionar("COMPLETED", "CONFIRMED")` dio falso en "permite pasar de COMPLETED a CONFIRMED" y en "desde COMPLETED solo se vuelve a CONFIRMED". 65 pasan, entre ellos los resguardos: ajena 404 igual que inexistente, `COMPLETED` a `CANCELLED`, `PENDING` y `COMPLETED` en 409, y la cancelación del jugador de una `COMPLETED` en 409 (caso existente) | No aplica | No aplica | No aplica |
| 5.2 | `validacionReservas.test.ts` | Unidad | No aplica | Ver 5.1 | 68 de 68 | Ruta (200 con el cobro) frente a regla pura (todos los destinos desde `COMPLETED`); permitido frente a rechazados (`CANCELLED`, `PENDING`, `COMPLETED`) | No hizo falta: una entrada de la tabla `TRANSICIONES_PERMITIDAS` |

Pruebas nuevas o cambiadas: 2 casos de ruta nuevos (desmarcar con el cobro intacto; ajena 404), 2 filas nuevas de 409 (`COMPLETED` a `PENDING` y a `COMPLETED`), 1 fila nueva permitida en la regla pura; se quitó `COMPLETED` a `CONFIRMED` de los 409 y "COMPLETED sigue siendo terminal" se sustituyó por "desde COMPLETED solo se vuelve a CONFIRMED". Total del archivo: 64 a 68.

El cobro se conserva porque `updateBookingStatus` actualiza solo `{ status }`; la prueba lo fija con `toHaveBeenCalledExactlyOnceWith({ where: { id }, data: { status: "CONFIRMED" } })`.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/validacionReservas.test.ts`: 68 de 68 |
| Verificación en ejecución | Backend en 3100 contra `reservas_prueba` (`tsx src/server.ts`, detenido al terminar): alta del dueño, PATCH a `COMPLETED` (200), cobro `EFECTIVO` cargado por SQL, PATCH a `CANCELLED` 409, PATCH a `CONFIRMED` 200, de nuevo a `CONFIRMED` 409 ("No se puede cambiar una reserva de CONFIRMED a CONFIRMED."); en la base quedó `CONFIRMED` con `medio_cobro_lugar`, `cobrado_en_lugar_en`, `total_price` y horario sin cambios. La reserva de prueba se borró después |
| Cierre | `npx.cmd tsc --noEmit` sin errores; `test:unit` (base inalcanzable) 1109 de 1109 (51 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm.cmd test` en `reservas_prueba`: 1420 de 1420 (72 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos; fin de línea LF conservado |
| Límite de reversa | Entrada `COMPLETED` de `TRANSICIONES_PERMITIDAS` en `booking.service.ts`, casos de `validacionReservas.test.ts` y tabla de estados de la skill `dominio-reservas` |

Archivos (69 líneas: 61 altas y 8 bajas, sin `openspec/`):

- `backend/src/modules/bookings/booking.service.ts` (3)
- `backend/tests/validacionReservas.test.ts` (58)
- `.claude/skills/dominio-reservas/SKILL.md` (8)

Decisiones de implementación:

- La tabla de la skill también corrige las filas `PENDING` (la reserva pública nace según la política, RES-037; la bitácora lo asignaba a 5.2) y `CONFIRMED`, y el párrafo que fechaba el estado en `reserva-invitado`.
- El caso "el jugador no puede cancelar una `COMPLETED`" ya existía (`PATCH /bookings/:id/cancel`, 409 sin actualizar); se conserva sin cambios porque `cancelBooking` no usa la tabla de transiciones.

Desvíos: ninguno respecto de D13.

## T5b: guarda del webhook (5.4 y 5.5, sobre `76fcbaf`)

Modo: TDD estricto. `webhookPago.test.ts` es de unidad (Prisma simulado; no figura en `archivosConBase.ts`). Red de seguridad antes de editar: 69 de 69.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 5.4 | `webhookPago.test.ts` | Unidad (HTTP con Prisma simulado) | 69 de 69 | 3 fallan: con `medioCobroLugar` `EFECTIVO`, un pago por el monto esperado se registró válido (`isValid: true`, sin motivo) en `PENDING`, `CONFIRMED` y `COMPLETED`. 72 pasan, entre ellos los 3 resguardos nuevos (monto distinto con cobro: `AMOUNT_MISMATCH`), que no cuentan como RED | No aplica | No aplica | No aplica |
| 5.5 | `webhookPago.test.ts` | Unidad | No aplica | Ver 5.4 | 75 de 75 | Tres estados con monto esperado frente a monto distinto; sin cobro, las ramas 7 y 10 siguen registrando el pago válido | No hizo falta: una condición en `clasificarPago` |

Pruebas nuevas: 6 (2 `it.each` de 3 estados). El ayudante `reserva()` ahora incluye `medioCobroLugar: null` y `cobradoEnLugarEn: null`, como la fila real; sin eso la guarda nueva (`!== null`) habría tratado el campo ausente como cobro registrado.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/webhookPago.test.ts`: 75 de 75 |
| Verificación en ejecución | N/A: todavía no hay forma de registrar un cobro (llega en T5c); `npm.cmd test` completo en `reservas_prueba` sin regresiones |
| Cierre | `npx.cmd tsc --noEmit` sin errores; `test:unit` 1115 de 1115 (51 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm.cmd test` en `reservas_prueba`: 1426 de 1426 (72 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos; CRLF de `payment.service.ts` conservado |
| Límite de reversa | Condición de la guarda de duplicado en `clasificarPago` y casos de `webhookPago.test.ts` |

Archivos (40 líneas: 39 altas y 1 baja, sin `openspec/`):

- `backend/src/modules/payments/payment.service.ts` (3)
- `backend/tests/webhookPago.test.ts` (37)

Decisiones de implementación:

- La guarda se suma a la del pago válido (`pagoValido || reserva.medioCobroLugar !== null`), después de la comparación de monto y antes del `switch`, como pide D12; la consulta del pago válido se conserva para no cambiar el orden de las lecturas.

Desvíos: ninguno respecto de D12.

Revisión de Gentle AI (linaje `review-5ab3cf498dbf46be`, cuatro revisores): aprobada con dos avisos no bloqueantes.

- R3-001: la guarda también cambia el resultado en una `CANCELLED` con cobro (de `PAID_AFTER_CANCEL` a `DUPLICATE_PAYMENT`), que es lo que pide PAG-012 (precedencia 2, "incluidas `COMPLETED` y `CANCELLED`"), pero no tenía prueba. El orquestador agregó `CANCELLED` al `it.each` del monto esperado en `webhookPago.test.ts`: 76 de 76, `tsc` sin errores.
- R2-001: `!== null` trata un `medioCobroLugar` ausente como cobro registrado. Hoy la reserva se lee completa y el tipo de Prisma incluye el campo, así que no aplica; queda como aviso si una consulta futura usa `select`.

## T5c: registrar y cambiar el cobro (5.7 a 5.10, sobre `8285b72`)

Modo: TDD estricto. Red de seguridad antes de editar: `test:unit` 1116 de 1116 (51 archivos). Las dos pruebas son nuevas: `cobroEnLugarRutas.test.ts` (unidad, Prisma simulado) y `cobroEnLugar.test.ts` (base, agregada a `archivosConBase.ts`, con `describe.skipIf(!DATABASE_URL_PRUEBA)` y negocios propios, sin tocar `principal`).

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 5.7 | `cobroEnLugarRutas.test.ts` | Unidad (HTTP con Prisma simulado) | 1116 de 1116 | 8 de 8 fallan con 404 (la ruta no existía): sin token, `JUGADOR`, `SUPER_ADMIN`, medio `CASH`, `TRANSFER`, en minúsculas y ausente, e identificador no UUID. Aquí 401 y 403 sí son RED: `bookings` aplica `soloDueno` por ruta, no con `router.use` | 8 de 8 | Medios inválidos frente a identificador inválido (campo `medio` frente a `id`); 401 frente a 403 con dos roles | No hizo falta |
| 5.8 | `cobroEnLugar.test.ts` | Base (`reservas_prueba`) | No aplica | 17 de 18 fallan con 404. Pasa como resguardo, sin contar como RED: ajena e inexistente con el mismo 404 | 18 de 18 | Saldo tras la seña, total de una `COMPLETED`, reserva anterior al cambio; 409 en `PENDING` vigente, `CANCELLED`, `EXPIRED`, `PENDING` vencida sin barrer y pagada por completo; cambio de medio frente a cancelada con cobro; link vencido, falla de Mercado Pago y sin conexión; webhook antes (seña y total) y después; cuatro carreras con la cancelación | Tabla de casos 409 en varias líneas |
| 5.9 | Ambas | — | — | Ver 5.7 y 5.8 | `tsc` sin errores; 26 de 26 | — | — |

GREEN encontró un defecto de la prueba, no del código: el simulado de `mercadoPago.js` no exportaba `estadoHttpDeMercadoPago`, que usa `describirError` al registrar la falla del vencimiento, y los dos casos de falla respondían 500. Se agregó la función real al simulado, como en `linkDePago.test.ts`.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/cobroEnLugarRutas.test.ts` 8 de 8 (sin base); `tests/cobroEnLugar.test.ts` 18 de 18 en `reservas_prueba` |
| Verificación en ejecución | Backend en 3100 contra `reservas_prueba` (`tsx src/server.ts` con `JWT_SECRET` propio, detenido al terminar): reserva `CONFIRMED` del dueño de la semilla; PUT `CASH` 400; PUT `EFECTIVO` 200 (base: `CONFIRMED`, `EFECTIVO`, instante real, `paymentMethod` `CASH`); PUT `MERCADOPAGO` 200 con instante posterior; pasada a `CANCELLED`, PUT 409. Reserva de prueba borrada |
| Cierre | `npx.cmd tsc --noEmit` sin errores; `test:unit` (base inalcanzable) 1124 de 1124 (52 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm.cmd test` en `reservas_prueba`: 1453 de 1453 (74 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos; LF conservado |
| Límite de reversa | Ruta PUT en `booking.routes.ts`, `registrarCobro` del controlador, `registrarCobroSchema`, `registrarCobroEnLugar` y `ESTADOS_COBRABLES_EN_EL_LUGAR` en `booking.service.ts`, las dos pruebas nuevas y su línea en `archivosConBase.ts` |

Archivos (678 líneas: 676 altas y 2 bajas, sin `openspec/`; 589 de pruebas):

- `backend/src/modules/bookings/booking.service.ts` (66)
- `backend/src/modules/bookings/booking.controller.ts` (17)
- `backend/src/modules/bookings/booking.dto.ts` (5)
- `backend/src/modules/bookings/booking.routes.ts` (1)
- `backend/tests/clasificacion/archivosConBase.ts` (1)
- `backend/tests/cobroEnLugar.test.ts` (477, nuevo)
- `backend/tests/cobroEnLugarRutas.test.ts` (111, nuevo)

Decisiones de implementación:

- `registrarCobroEnLugar(idNegocio, idReserva, medio)` sigue D11: `buscarReservaPropia` (404 igual), bloqueo de cancha, `liberarReservasVencidas`, relectura por `id` y negocio con los pagos, estado `CONFIRMED` o `COMPLETED` (si no, 409 "No se puede registrar el cobro de una reserva <estado>."), y con cobro nuevo exige `saldoPendiente > 0` (409 "La reserva no tiene saldo pendiente."). Escribe medio e instante también al cambiar el medio.
- El link se vence después del `COMMIT` solo con un cobro nuevo; la prueba lo comprueba leyendo la reserva desde otra conexión dentro del simulado de `expirarPreferencia`.
- La respuesta es `armarVistaAdmin`, que todavía no trae los datos del cobro (llegan en T5e, 5.16); las pruebas verifican el cobro en la base.
- El controlador valida primero el identificador y después el cuerpo, como `updateStatus`.

Desvíos: ninguno respecto de D11 y D12. Presupuesto: 678 líneas, por encima de 400 (pronóstico 300 a 390); 589 son pruebas de los escenarios de PAG-030, PAG-031 y PAG-012 y el código es de 90 líneas. `tasks.md` indica que T5c no tiene un corte limpio más: candidato a `size:exception` (decisión del usuario).

Decisión del usuario (2026-12-11): T5c va en un solo commit con `size:exception` (678 líneas sin `openspec/`: 90 de código y 589 de pruebas), como T3c. No se recortan pruebas.

Revisión de Gentle AI de T5c (linaje `review-abc81d230055b6e3`, un revisor de confiabilidad): aprobada con un aviso no bloqueante, R3-001, que no se sostiene en su primera parte. Decía que la prueba del cambio de medio (saldo 700) pasaría aunque se quitara `esCobroNuevo` de la guarda del saldo. Pero `saldoPendiente` devuelve 0 siempre que hay un cobro registrado (`politicaCobro.ts:91`), así que todo cambio de medio pasa por saldo 0 y esa prueba sí cubre la rama. Queda sin prueba el cambio de medio en una `COMPLETED`; se acepta.

## T5d: borrar el cobro (5.12 y 5.13, sobre `35c0538`)

Modo: TDD estricto. Red de seguridad antes de editar: `test:unit` 1124 de 1124 (52 archivos). Se amplían las dos pruebas de T5c; no hay archivos nuevos.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 5.12 | `cobroEnLugarRutas.test.ts` (bloque "borrado") | Unidad (HTTP con Prisma simulado) | 1124 de 1124 | 4 de 12 fallan con 404 (la ruta DELETE no existía): sin token, `JUGADOR`, `SUPER_ADMIN` e identificador no UUID. 401 y 403 cuentan como RED: `soloDueno` va por ruta | 12 de 12 | 401 frente a 403 con dos roles; identificador inválido | No hizo falta |
| 5.12 | `cobroEnLugar.test.ts` (bloque "borrado" y caso nuevo de pertenencia) | Base (`reservas_prueba`) | No aplica | 5 de 24 fallan con 404: borrado de una `COMPLETED` (saldo 700, sin medio final, sin llamadas a Mercado Pago y nuevo registro 200), 409 sin cobro, 409 en `CANCELLED` y `EXPIRED` con cobro, `DUPLICATE_PAYMENT` conservado. Pasa como resguardo, sin contar como RED: ajena igual que inexistente (el 404 de la ruta ausente es idéntico) | 24 de 24 | Borrado con pago válido frente a pago duplicado (saldo 700 frente a 1000); sin cobro frente a estado no cobrable con cobro | No hizo falta |
| 5.13 | Ambas | — | — | Ver 5.12 | `tsc` sin errores; 36 de 36 | — | Comentario de `ESTADOS_COBRABLES_EN_EL_LUGAR` actualizado (también rige el borrado) |

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/cobroEnLugar.test.ts tests/cobroEnLugarRutas.test.ts` en `reservas_prueba`: 36 de 36 (2 archivos) |
| Verificación en ejecución | Backend en 3100 contra `reservas_prueba` (`tsx src/server.ts` con `JWT_SECRET` propio, detenido al terminar): reserva `CONFIRMED` de `principal` insertada por SQL; DELETE sin cobro 409; PUT `EFECTIVO` 200; DELETE 200 (base: `CONFIRMED`, medio e instante nulos); identificador inválido 400; inexistente 404; sin token 401. Reserva de prueba borrada |
| Cierre | `npx.cmd tsc --noEmit` sin errores; `test:unit` (base inalcanzable) 1128 de 1128 (52 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm.cmd test` en `reservas_prueba`: 1463 de 1463 (74 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos; LF conservado |
| Límite de reversa | Ruta DELETE en `booking.routes.ts`, `borrarCobro` del controlador, `borrarCobroEnLugar` en `booking.service.ts` (y el comentario de `ESTADOS_COBRABLES_EN_EL_LUGAR`), y los bloques "borrado" y el caso de pertenencia del borrado en las dos pruebas |

Archivos (192 líneas: 188 altas y 4 bajas, sin `openspec/`; 137 de pruebas):

- `backend/src/modules/bookings/booking.service.ts` (43)
- `backend/src/modules/bookings/booking.controller.ts` (11)
- `backend/src/modules/bookings/booking.routes.ts` (1)
- `backend/tests/cobroEnLugar.test.ts` (105)
- `backend/tests/cobroEnLugarRutas.test.ts` (32)

Decisiones de implementación:

- `borrarCobroEnLugar(idNegocio, idReserva)` sigue D11: `buscarReservaPropia` (404 igual), bloqueo de cancha (D12), `liberarReservasVencidas`, relectura por `id` y negocio, estado `CONFIRMED` o `COMPLETED` (si no, 409 "No se puede borrar el cobro de una reserva <estado>."), cobro registrado (si no, 409 "La reserva no tiene un cobro en el lugar registrado."), y pone `medioCobroLugar` y `cobradoEnLugarEn` en nulo. El estado se valida antes que el cobro: una `CANCELLED` sin cobro también responde 409.
- No llama a Mercado Pago ni toca los pagos: un pago ya clasificado `DUPLICATE_PAYMENT` lo conserva (D12) y el dueño lo reembolsa a mano.
- La respuesta es `armarVistaAdmin`, todavía sin los datos del cobro (T5e); las pruebas verifican el saldo y el medio final con `saldoPendiente` y `derivarMedioFinal` sobre la reserva leída de la base.
- `beforeEach` de `cobroEnLugar.test.ts` limpia también las llamadas de `obtenerPago`, para comprobar que el borrado no lo consulta.

Desvíos: ninguno respecto de D11 y D12. Presupuesto: 192 líneas, dentro de 400 (pronóstico 110 a 170; el exceso son pruebas).

Revisión de Gentle AI de T5d (linaje `review-c3e05cca06eac8d0`, un revisor de confiabilidad): aprobada con una sugerencia no bloqueante, R3-001. Falta probar el orden "borrar el cobro y después llega el webhook": el pago debería quedar válido y bajar el saldo. El orden inverso (pago con el cobro registrado, `DUPLICATE_PAYMENT`) ya tiene prueba. Queda como pendiente menor; se puede sumar en T5e, que toca `cobroEnLugar.test.ts`.

## 7.3: decisión del usuario (2026-12-11)

Una `PENDING` con seña, confirmada a mano y cobrada en el lugar, informa `saldoPendiente` 0 y `depositStatus` `PENDING` a la vez. Se resuelve solo en el panel del dueño, en la 7.5: con un cobro en el lugar registrado (`medioCobroLugar` no nulo), el panel muestra "Cobrado en el lugar" en lugar de "seña pendiente". No cambian la API, la delta spec (PAG-023: el cobro en el lugar no modifica `depositStatus`) ni la 5.16. La 7.5 lleva una nota con la decisión.

## T5e: vista del dueño (5.15 y 5.16, sobre `6906a61`)

Modo: TDD estricto. Red de seguridad antes de editar: `respuestasListaBlanca.test.ts` y `cobroEnLugar.test.ts` en `reservas_prueba`, 35 de 35 (11 y 24). No hay archivos nuevos.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 5.15 | `respuestasListaBlanca.test.ts` | Unidad (HTTP con Prisma simulado) | 11 de 11 | 4 de 14 fallan: alta, cambio de estado, agenda y listado responden 200 o 201 sin las cinco claves. Preparación sin RED: `reservaCompleta` pasa a `totalPrice` `Prisma.Decimal` y declara la política y el cobro nulos, como la fila real. La vista del jugador ya tenía su resguardo (T3b) | 14 de 14 | Cuatro reservas en la agenda y el listado: seña con cobro (saldo 0, `EFECTIVO`), seña sin cobro (saldo 17500, nulo), total en línea (saldo 0, `MERCADOPAGO`) y dato heredado `CASH` sin pagos (saldo 25000, nulo); cambio de estado con cobro `MERCADOPAGO` y seña de 300 | No hizo falta |
| 5.15 | `cobroEnLugar.test.ts` | Base (`reservas_prueba`) | 24 de 24 | 4 de 28 fallan: respuestas del registro (saldo 0, medio final `EFECTIVO`, instante igual al de la base), del borrado (saldo 700, nulos), del reembolso de un pago duplicado (cobro intacto, `cobradoOnline` 0) y la fila de la agenda y del listado. Resguardos que pasan desde el inicio y no cuentan como RED: vista pública del invitado con cobro registrado (sin las cinco claves ni "EFECTIVO") y R3-001 de T5d (borrar el cobro y después recibir el webhook: pago válido sin motivo, saldo 700) | 28 de 28 | Registro frente a borrado y reembolso; agenda frente a listado | No hizo falta |
| 5.16 | Ambas | — | — | Ver 5.15 | `tsc` sin errores; 42 de 42 | Mutaciones: `medioFinal` igual a `medioCobroLugar` hace fallar 2 casos; el saldo sin la regla del cobro registrado (`totalPrice` menos lo cobrado en línea), 3 | No hizo falta |

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/respuestasListaBlanca.test.ts tests/cobroEnLugar.test.ts` en `reservas_prueba`: 42 de 42 (2 archivos) |
| Verificación en ejecución | Backend en 3100 contra `reservas_prueba` (`tsx src/server.ts` con `JWT_SECRET` propio, detenido al terminar): reserva `CONFIRMED` de `principal` con seña 300 y total 1000 insertada por SQL; agenda antes del cobro: `cobradoOnline` 0, saldo 1000, medio final nulo; PUT `EFECTIVO`: saldo 0, medio final `EFECTIVO`, `cobradoEnLugarEn` con instante real ISO; listado y agenda iguales; DELETE: saldo 1000 y nulos. Reserva de prueba borrada |
| Cierre | `npx.cmd tsc --noEmit` sin errores; `test:unit` (base inalcanzable) 1131 de 1131 (52 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm.cmd test` en `reservas_prueba`: 1470 de 1470 (74 archivos); `principal` en `SENA`; `git -c core.whitespace=cr-at-eol diff --check` sin avisos; LF conservado. Frontend sin tocar: lint y build no se corrieron |
| Límite de reversa | Los cinco campos de `VistaReservaAdmin` y de `armarVistaAdmin` en `vistaAdmin.ts`, las claves y casos nuevos de `respuestasListaBlanca.test.ts` (y la preparación de `reservaCompleta`), y los casos nuevos de `cobroEnLugar.test.ts` (campo `token` del ayudante, `CLAVES_DE_COBRO`, bloques "vistas con el cobro registrado" y "borrado y webhook") |

Archivos (251 líneas: 249 altas y 2 bajas, sin `openspec/`; 233 de pruebas):

- `backend/src/modules/bookings/vistaAdmin.ts` (18)
- `backend/tests/respuestasListaBlanca.test.ts` (129)
- `backend/tests/cobroEnLugar.test.ts` (104)

Decisiones de implementación:

- `armarVistaAdmin` agrega `cobradoOnline` y `saldoPendiente` como número (`Prisma.Decimal.toNumber()`, igual que `totalPrice` y `depositAmount`), `medioCobroLugar`, `cobradoEnLugarEn` como instante ISO o nulo, y `medioFinal` con `derivarMedioFinal`. Todas salen de `politicaCobro.ts` (D4); ninguna usa `paymentMethod`.
- `VistaReservaAdmin` sigue omitiendo `politicaCobro` (la fotografía no se expone) y redefine `medioCobroLugar` y `cobradoEnLugarEn` con su tipo de respuesta.
- Todas las respuestas del dueño (agenda, listado, alta, cambio de estado, reembolso, registro y borrado del cobro) usan `armarVistaAdmin`, así que el cambio es uno solo.
- `depositStatus` no cambia (decisión de la 7.3).

Desvíos: ninguno respecto de D4 y D15. Presupuesto: 251 líneas, dentro de 400 (pronóstico 170 a 250).

## T5f: carga manual (5.18 y 5.19, sobre `8fe8664`)

Modo: TDD estricto. Red de seguridad antes de editar: `validacionReservas.test.ts` y `anticipacionReserva.test.ts`, 88 de 88 (base inalcanzable). No hay archivos nuevos.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 5.18 | `validacionReservas.test.ts` | Unidad (HTTP con Prisma simulado) | 88 de 88 junto con la otra | 5 fallan: sin `paymentMethod` y con `BITCOIN` responden 400 (esquema); con `TOTAL_ONLINE`, `SENA` y `EN_EL_LUGAR` (enviando `TRANSFER`) falta la marca `EN_EL_LUGAR` y se escribe el medio. Se reemplazó el caso "responde 400 si falta el medio de pago". Resguardo que pasa desde el inicio y no cuenta como RED: el tope (`count` simulado en 99, no se consulta). `count` pasa a ser `contarReservas` (vi.fn, 0 por defecto) | 94 de 94 | Tres políticas, sin medio, medio desconocido y medio válido distinto de `CASH` | No hizo falta |
| 5.18 | `anticipacionReserva.test.ts` | Unidad (HTTP con Prisma simulado) | Ídem | 5 fallan: el pedido ya no envía `paymentMethod` y las cuatro altas del dueño existentes responden 400 por el esquema; el caso nuevo con `TOTAL_ONLINE` sin conexión (turno a 10 minutos), 400. Las del jugador pasan sin el medio desde T3c | 94 de 94 | Política en línea sin la tabla de conexiones en el simulado | No hizo falta |
| 5.19 | Ambas | — | — | Ver 5.18 | `tsc` sin errores; 94 de 94 | Mutación: quitar `politicaCobro: EN_EL_LUGAR` del alta hace fallar 4 casos | No hizo falta |

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/validacionReservas.test.ts tests/anticipacionReserva.test.ts` (base inalcanzable): 94 de 94 (2 archivos) |
| Verificación en ejecución | Backend en 3100 contra `reservas_prueba` (`tsx src/server.ts` con `JWT_SECRET` propio, detenido al terminar): `principal` pasado a `TOTAL_ONLINE` por la API (sin conexión de Mercado Pago); `POST /bookings/admin/create` con `paymentMethod` `TRANSFER`: 201, `CONFIRMED`, `paymentMethod` `CASH`, seña y vencimiento nulos, saldo 28000, medio final nulo; en la base, `politica_cobro` `EN_EL_LUGAR`. Política restaurada a `SENA` y reserva borrada |
| Cierre | `npx.cmd tsc --noEmit` sin errores; `test:unit` (base inalcanzable) 1137 de 1137 (52 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm.cmd test` en `reservas_prueba`: 1476 de 1476 (74 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos; LF conservado. Frontend sin tocar |
| Límite de reversa | `crearReservaAdminSchema` en `booking.dto.ts`, el alta de `createAdminBooking` en `booking.service.ts` (firma e `INSERT`), el argumento de `createAdminBooking` en `migracionNegocios.test.ts` y los casos nuevos de las dos pruebas |

Archivos (131 líneas: 108 altas y 23 bajas, sin `openspec/`; 112 de pruebas):

- `backend/src/modules/bookings/booking.dto.ts` (11)
- `backend/src/modules/bookings/booking.service.ts` (8)
- `backend/tests/validacionReservas.test.ts` (85)
- `backend/tests/anticipacionReserva.test.ts` (25)
- `backend/tests/migracionNegocios.test.ts` (2)

Decisiones de implementación:

- `crearReservaAdminSchema` se declara con sus tres campos (D8) y ya no extiende `createBookingSchema`; se borra `medioDePagoSchema`, que quedó sin uso. Zod descarta `paymentMethod`, así que el panel actual (que lo sigue enviando hasta la 7.1) no recibe error.
- `createAdminBooking` no llama a `condicionesDeCobro`, a la conexión ni a `bloquearTitular`: escribe `CONFIRMED` y `politicaCobro: EN_EL_LUGAR` (marca de D8 y D14), sin `depositAmount`, `expiresAt` ni `paymentMethod` (queda `CASH`, el valor por defecto de la columna). La marca va en `politicaCobro`, no en `paymentMethod`.
- El controlador no cambia: pasa el DTO validado, que ya no tiene el medio.
- `migracionNegocios.test.ts` llamaba al servicio con `paymentMethod: "CASH"`; se quitó porque la firma nueva no lo admite (`tsc`).

Desvíos: ninguno respecto de D8. Presupuesto: 131 líneas, dentro de 400 (pronóstico 80 a 130).

## T5g: recaudación (5.21 a 5.24, sobre `3b57f9f`)

Modo: TDD estricto. Red de seguridad antes de editar: `metricasAdmin.test.ts` y `cobroEnLugar.test.ts` en `reservas_prueba`, 48 de 48 (20 y 28). Archivos nuevos: `backend/src/modules/admin/recaudacion.ts` y `backend/tests/recaudacion.test.ts` (proyecto `unit`: función pura, no se agrega a `archivosConBase.ts`).

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 5.21 | `recaudacion.test.ts` | Unidad (función pura) | N/A (archivo nuevo) | El archivo no carga: `admin/recaudacion.js` no existe | 21 de 21 | Criterio anterior (CONFIRMED sin seña, con seña pagada y sin pago; COMPLETED con y sin seña), criterio nuevo (seña más cobro, COMPLETED cobrada, en el lugar sin cobrar, solo la seña en CONFIRMED y COMPLETED, total en línea, carga manual antes y después, cobro borrado, anterior con cobro una sola vez), pagos excluidos con los dos criterios y estados que no suman | No hizo falta |
| 5.22 | `metricasAdmin.test.ts` | Unidad (HTTP con Prisma simulado) | 20 de 20 | 2 de 21 fallan: la mezcla de ocho reservas suma 65000 en lugar de 107500, y la consulta de pagos trae solo `amount`. Preparación sin RED: los ayudantes declaran `politicaCobro` y `medioCobroLugar` nulos (reservas anteriores) y los pagos con `isValid`, `refundReason` y `refundedAt` | 21 de 21 | Ocho reservas: anteriores CONFIRMED y COMPLETED sin cobro, anterior COMPLETED con cobro, nuevas con seña y cobro, jugada cobrada, en el lugar sin cobrar, solo la seña y CANCELLED con cobro | No hizo falta |
| 5.22 | `cobroEnLugar.test.ts` | Base (`reservas_prueba`) | 28 de 28 | 1 de 29 falla: la carga manual suma 1000 antes del cobro (se esperaba 0) | 29 de 29 | Antes del cobro, después del registro y después del borrado, con un negocio propio borrado en `finally` | No hizo falta |
| 5.23 | Las tres | — | — | Ver 5.21 y 5.22 | `tsc` sin errores; 71 de 71 | Mutaciones: tratar como anterior toda reserva sin fotografía hace fallar 3 casos; no sumar `COMPLETED` en el criterio nuevo, 5; no filtrar los pagos del criterio anterior, 1 | No hizo falta |
| 5.24 | Documento | No aplica | No aplica | No aplica | No aplica | No aplica | No hizo falta |

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/recaudacion.test.ts tests/metricasAdmin.test.ts` (base inalcanzable): 42 de 42; `npx.cmd vitest run tests/cobroEnLugar.test.ts` en `reservas_prueba`: 29 de 29 |
| Verificación en ejecución | Backend en 3100 contra `reservas_prueba` (`tsx src/server.ts` con `JWT_SECRET` propio, detenido al terminar): métricas de `principal` de diciembre de 2026 en 0; `POST /bookings/admin/create` de 28000: 201 `CONFIRMED`; métricas 0; PUT `EFECTIVO` 200, métricas 28000; PATCH a `COMPLETED` 200, métricas 28000 (`confirmedCount` 0); DELETE 200, métricas 0. Reserva borrada; `principal` sigue en `SENA` |
| Cierre | `npx.cmd tsc --noEmit` sin errores; `test:unit` (base inalcanzable) 1159 de 1159 (53 archivos); `migrate deploy` (sin pendientes), `db seed` y `npm.cmd test` en `reservas_prueba`: 1499 de 1499 (75 archivos); `git -c core.whitespace=cr-at-eol diff --check` sin avisos; LF conservado. Frontend sin tocar |
| Límite de reversa | `recaudacion.ts` y su prueba (archivos nuevos), la suma y el `select` de pagos de `getMetrics` en `admin.service.ts`, los casos y ayudantes nuevos de `metricasAdmin.test.ts`, el bloque "recaudación de la carga manual" de `cobroEnLugar.test.ts` y las filas del glosario |

Archivos (396 líneas: 380 altas y 16 bajas, sin `openspec/`; 314 de pruebas):

- `backend/src/modules/admin/recaudacion.ts` (nuevo, 57)
- `backend/src/modules/admin/admin.service.ts` (13)
- `backend/tests/recaudacion.test.ts` (nuevo, 160)
- `backend/tests/metricasAdmin.test.ts` (88)
- `backend/tests/cobroEnLugar.test.ts` (66)
- `docs/producto/glosario.md` (12)

Decisiones de implementación:

- `recaudacionDeReserva(reserva, pagos)` (D14) aplica el criterio anterior cuando la reserva no tiene fotografía ni cobro registrado: solo `CONFIRMED`, `totalPrice` sin seña y la suma de los pagos válidos sin reembolso con seña (igual que antes del cambio). En otro caso usa `montoCobrado` de `politicaCobro.ts` para `CONFIRMED` y `COMPLETED`, y 0 para los demás estados (una `CANCELLED` conserva el cobro y no suma).
- `getMetrics` suma `recaudacionDeReserva` sobre todas las reservas del período (ya no solo las confirmadas); `confirmedCount` y `cancelledCount` no cambian. El `select` de los pagos agrega `isValid`, `refundReason` y `refundedAt` para cumplir `PagoDeReserva`; el filtro (`isValid: true, refundedAt: null`) se conserva, y la función pura vuelve a filtrar por robustez.
- El caso con base usa un negocio propio con su dueño en la base (la carga manual lo guarda como titular) y lo borra en `finally`, para no contaminar la suma con las reservas de los demás casos.
- El glosario marca `paymentMethod` como dato heredado (no informa cómo se cobró) y remite al medio final.

Desvíos: ninguno respecto de D14 y ADM-006. Presupuesto: 396 líneas, dentro de 400 pero por encima del pronóstico (230 a 320); el exceso son pruebas (314).

## T7a: desmarcar jugado y turno manual (7.1, sobre `1c51ec0`)

Modo: estándar. El TDD estricto rige solo el backend; el frontend no tiene pruebas hasta `calidad-ci` y se verifica con lint, build y guion en el navegador. Sin RED declarado.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | En `frontend`: `npm.cmd run lint` sin errores ni avisos (salida 0); `npm.cmd run build` (sin `VITE_API_URL`) correcto (`tsc -b` y `vite build`, 1887 módulos) |
| Verificación en ejecución | Guion 7.2 corrido por el orquestador el 2026-12-11 con chrome-devtools en 4173 contra `reservas_prueba` (backend en 3100): el formulario de turno manual solo pide cancha y horario; `POST /bookings/admin/create` con `courtId`, `startTime` y `endTime`, 201 `CONFIRMED`; "Marcar como jugado" deja solo "Desmarcar jugado"; "Desmarcar jugado" manda `PATCH` 200 y vuelven "Marcar como jugado" y "Cancelar turno"; el mismo horario otra vez muestra el 409 "El turno seleccionado ya fue reservado." en el formulario. Reserva de prueba borrada y frontend recompilado sin `VITE_API_URL` |
| Cierre | `git -c core.whitespace=cr-at-eol diff --check` sin avisos; fin de línea LF conservado |
| Límite de reversa | `frontend/src/pages/AdminDashboard.tsx`: botón "Desmarcar jugado", mensaje de error del cambio de estado, estado `manualPayment` y bloque "Método de Pago" del formulario |

Archivos (54 líneas: 19 altas y 35 bajas, sin `openspec/`; dentro del pronóstico de 50 a 90):

- `frontend/src/pages/AdminDashboard.tsx` (54)

Contratos leídos del backend (no supuestos): `PATCH /bookings/admin/:id/status` admite `COMPLETED` a `CONFIRMED` (T5a, D13); `POST /bookings/admin/create` toma solo `courtId`, `startTime` y `endTime` (T5f, D8; Zod descarta claves desconocidas).

Decisiones de implementación:

- "Desmarcar jugado" (ícono `RotateCcw`, con `title` y `aria-label`) aparece solo en `COMPLETED` y reutiliza `handleDailyStatusChange(id, "CONFIRMED")`: envía `{ status: "CONFIRMED" }` y recarga la grilla, como pide RES-022 para "Marcar como jugado". No se agrega otro manejador.
- El error del cambio de estado (marcar, desmarcar y cancelar desde la grilla) sigue siendo un `alert`, ahora con el `detail` del servidor (`mensajeDeError`) y el texto anterior por defecto.
- Se quitan el estado `manualPayment` y el bloque "Método de Pago" del formulario; el pedido ya no envía `paymentMethod`. El manejo del error del alta (muestra `detail`) no cambia.
- La etiqueta "Efectivo" o "Transferencia" derivada de `paymentMethod` en la grilla y el tipo `AdminBooking.paymentMethod` quedan para la 7.5 (T7b), fuera de este tramo.

Desvíos: ninguno respecto de D8, D13 y RES-022.

## T7b: cobro y medio final (7.4 y 7.5, sobre `fe6283d`)

Modo: estándar. El TDD estricto rige solo el backend; el frontend no tiene pruebas hasta `calidad-ci` y se verifica con lint, build y guion en el navegador. Sin RED declarado.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | En `frontend`: `npm.cmd run lint` sin errores ni avisos (salida 0); `npm.cmd run build` (sin `VITE_API_URL`) correcto (`tsc -b` y `vite build`, 1889 módulos) |
| Verificación en ejecución | Guion 7.6 corrido por el orquestador el 2026-12-11 con chrome-devtools en 4173 contra `reservas_prueba` (backend en 3100), con siete reservas del 20/12 cargadas por SQL: todos los escenarios de ADM-025, ADM-012 y ADM-016 correctos, incluidos la 7.3 ("COBRADO EN EL LUGAR $300" tras registrar), la cancha inactiva, "Todas las Reservas" reflejando el cobro sin recargar y el 409 visible bajo la reserva. Detalle en la 7.6 de `tasks.md`. Datos de prueba borrados, cancha reactivada y frontend recompilado sin `VITE_API_URL` |
| Cierre | `git -c core.whitespace=cr-at-eol diff --check` sin avisos; fin de línea LF conservado (también en los dos archivos nuevos) |
| Límite de reversa | `CobroReserva.tsx` y `cobroPanel.ts` (nuevos), los tres tipos nuevos de `types/index.ts` y, en `AdminDashboard.tsx`, el estado y los manejadores del cobro, `renderCobro` en la grilla y el historial, la etiqueta de seña con la 7.3 y el retiro de la etiqueta de `paymentMethod` |

Archivos (394 líneas: 359 altas y 35 bajas, sin `openspec/`; pronóstico de 280 a 390):

- `frontend/src/pages/AdminDashboard.tsx` (139: 104 altas y 35 bajas)
- `frontend/src/types/index.ts` (24)
- `frontend/src/utils/cobroPanel.ts` (nuevo, 87)
- `frontend/src/components/CobroReserva.tsx` (nuevo, 144)

Contratos leídos del backend (no supuestos): `registrarCobroSchema` toma `{ medio: "EFECTIVO" | "MERCADOPAGO" }`; `PUT` y `DELETE /bookings/admin/:id/cobro` responden 200 con `armarVistaAdmin` sin envoltorio; `derivarEstadoSena` devuelve nulo sin `depositAmount`.

Decisiones de implementación:

- `CobroReserva` es presentacional: recibe el estado, los cinco campos del cobro, si hay una acción en curso y el error, y avisa con `onRegistrar(medio)` y `onBorrar()`. Su único estado propio es si se están eligiendo los medios. La API y la confirmación del borrado las hace el panel (`aplicarCambioDeCobro`, `handleRegistrarCobro`, `handleBorrarCobro`).
- Solo `CONFIRMED` y `COMPLETED` muestran el cobro (PAG-032 en ADM-025): las `PENDING`, `CANCELLED` y `EXPIRED` no muestran saldo ni acciones. "Registrar cobro" aparece sin cobro en el lugar y con saldo mayor que 0; con cobro, "Cambiar a <otro medio>" (el mismo `PUT`) y "Borrar cobro" (con `window.confirm`).
- Se muestra "En línea $X" solo si `cobradoOnline` es mayor que 0, "Saldo $Y" y el medio final ("Efectivo", "Mercado Pago" o "Sin registrar"). `cobradoEnLugarEn` es un instante real: se muestra en hora de Buenos Aires con `horaDelNegocio` y métodos UTC.
- La respuesta del servidor reemplaza la reserva en la grilla y en el historial (`reemplazarReserva`), sin recargar. Ante un error, el `detail` o `message` (`mensajeDeError`) se muestra bajo esa reserva y no se toca la lista. Mientras hay una acción de cobro en curso se bloquean los botones de cobro de todas las reservas.
- Decisión de la 7.3: `estadoSenaPanel` convierte un `depositStatus` `PENDING` con `medioCobroLugar` no nulo en "Cobrado en el lugar"; la API no cambia.
- En la grilla, la seña y la marca "Pendiente" se muestran también en las reservas con cuenta (ADM-016); se quita la etiqueta "Efectivo"/"Transferencia" y `paymentMethod` sale de `AdminBooking` (ADM-012). `formatearMonto` pasa a `cobroPanel.ts` para usarlo en los dos archivos.
- Las métricas del encabezado no se recalculan al registrar o borrar un cobro (ADM-025 no lo pide); se actualizan al recargar el panel.

Desvíos: ninguno respecto de D11, D15, ADM-012, ADM-016 y ADM-025. Presupuesto: 394 líneas, dentro de 400 y en el borde superior del pronóstico.

## T7c: política y aviso (7.8, sobre `e6aa438`)

Modo: estándar. El TDD estricto rige solo el backend; el frontend no tiene pruebas hasta `calidad-ci` y se verifica con lint, build y guion en el navegador. Sin RED declarado.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | En `frontend`: `npm.cmd run lint` sin errores ni avisos (salida 0); `npm.cmd run build` (sin `VITE_API_URL`) correcto (`tsc -b` y `vite build`, 1890 módulos) |
| Verificación en ejecución | Hecha por el orquestador (7.9): Guion con chrome-devtools en 4173 contra `reservas_prueba` (backend en 3100), 2026-12-11: sin conexión y con `SENA`, el aviso aparece al abrir el panel ("El negocio no tiene Mercado Pago conectado: ..."); "Pago en el lugar" se guarda con "Política de cobro actualizada.", pasa a "VIGENTE" y el aviso desaparece; "Total en línea" se guarda igual y el aviso vuelve, sin bloquear el cambio; con una conexión `CONECTADA` y `SENA`, sin aviso; con el backend apagado, "No se pudo guardar la política de cobro." y la selección vuelve a la vigente. `principal` restaurado a `SENA` sin conexión y frontend recompilado sin `VITE_API_URL`. |
| Cierre | `git -c core.whitespace=cr-at-eol diff --check` sin avisos; fin de línea LF conservado (también en el archivo nuevo) |
| Límite de reversa | `SeccionPoliticaCobro.tsx` (nuevo); en `AdminDashboard.tsx`, el estado `versionConexion`, la sección bajo las métricas y la prop de `SeccionMercadoPago`; en `SeccionMercadoPago.tsx`, la prop opcional `onDesconectado` |

Archivos (274 líneas: 272 altas y 2 bajas, sin `openspec/`; pronóstico de 150 a 220):

- `frontend/src/components/SeccionPoliticaCobro.tsx` (nuevo, 249)
- `frontend/src/pages/AdminDashboard.tsx` (15: 14 altas y 1 baja)
- `frontend/src/components/SeccionMercadoPago.tsx` (10: 9 altas y 1 baja)

Contratos leídos del backend (no supuestos): `GET` y `PATCH /admin/politica-cobro` responden 200 con `{ politicaCobro }` sin envoltorio; el `PATCH` toma `{ politicaCobro: "TOTAL_ONLINE" | "SENA" | "EN_EL_LUGAR" }` (`politicaCobroSchema`); la consulta de la conexión es `GET /negocio/mercadopago` (NEG-018: `conectado` verdadero solo con `CONECTADA`). D15 la nombra `/admin/mercadopago`, pero la ruta real, la que usa la pestaña Mercado Pago, es `/negocio/mercadopago`.

Decisiones de implementación:

- Ubicación: la sección va debajo de las métricas y se ve en todas las pestañas. El escenario "Aviso sin Mercado Pago" de ADM-024 pide verlo "al abrir el panel", y la pestaña inicial es la grilla; una pestaña propia lo escondería.
- Tres opciones con la vigente marcada ("Vigente") y "Guardar política", deshabilitado si la elección es la vigente o hay un guardado en curso. La respuesta del servidor fija la política mostrada. Ante un error se muestra el `detail` o `message` (`mensajeDeError`) y la elección vuelve a la política anterior.
- El aviso sale de la política guardada (no de la elegida sin guardar): total en línea o seña con `conectado` falso. No deshabilita nada. Si la consulta de Mercado Pago falla, con política en línea se muestra "No se pudo verificar la conexión de Mercado Pago." en lugar del aviso.
- Las dos cargas (política y conexión) fijan el estado dentro de la promesa, con la marca `isMounted`, igual que `SeccionMercadoPago`; nada se fija de forma síncrona en un efecto.
- La conexión se vuelve a consultar cuando cambia `versionConexion`. El panel la incrementa cuando la pestaña Mercado Pago desconecta (`onDesconectado`, prop opcional nueva). Conectar navega a Mercado Pago y al volver el panel se carga de nuevo.

Desvíos: `SeccionMercadoPago.tsx` no figuraba en la 7.8; se toca solo para avisar la desconexión, sin cambiar su comportamiento. Sin desvíos respecto de D15 y ADM-024. Presupuesto: 274 líneas, dentro de 400 y por encima del pronóstico; el exceso es la sección nueva (textos de las tres opciones y estados de carga y error).

## 7.10a: correcciones de la revisión de T7c (sobre `6f026df`)

Revisión de Gentle AI de T7c (linaje `review-32e7203d2d09fb82`, un revisor de confiabilidad): aprobada con tres avisos no bloqueantes. Se atienden en un commit propio, como 2.6 y 3.9a.

- R3-002: con la última consulta de la conexión fallida y un dato anterior "sin conexión", se mostraban a la vez el aviso de falta de Mercado Pago y "No se pudo verificar". Ahora el aviso exige `!errorConexion` (`SeccionPoliticaCobro.tsx`). El caso exacto (dato viejo seguido de una consulta fallida) no se provocó en el navegador; la corrección se verifica en la condición.
- R3-001: probado en el navegador; tras "Desconectar" en la pestaña Mercado Pago, el aviso de la política aparece sin recargar.
- R3-003: probados en el navegador el fallo de la consulta de la conexión ("No se pudo verificar la conexión de Mercado Pago.") y el de la carga de la política ("No se pudo cargar la política de cobro."), forzando el pedido a fallar con un script de inicio.

Verificación: `npm.cmd run lint` sin errores; `npm.cmd run build` correcto. 3 líneas de código (2 altas y 1 baja, más 1 de comentario).

Commiteada por el usuario en `71723b0` (revisión de Gentle AI omitida por el usuario).

## Fase 8: verificación final (8.1 y 8.2, sobre `71723b0`)

Sin cambios de código ni de specs. Solo se actualizan `tasks.md` y este archivo.

### 8.1: comandos (2026-12-11)

| Comando | Resultado observado |
|---|---|
| `backend`: `npx.cmd tsc --noEmit` | Sin errores (salida 0) |
| `backend`: `npm.cmd run test:unit` con `DATABASE_URL=postgresql://nadie:nadie@127.0.0.1:1/nada` | 1159 de 1159 (53 archivos), salida 0: las pruebas unitarias no tocan la base |
| `backend`: `npx.cmd prisma migrate deploy` (`reservas_prueba`, 5434) | 10 migraciones encontradas, ninguna pendiente (salida 0) |
| `backend`: `npx.cmd prisma db seed` (`reservas_prueba`) | Semilla cargada (salida 0) |
| `backend`: `npm.cmd test` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en `reservas_prueba` | 1499 de 1499 (75 archivos), salida 0; `principal` en `SENA` al terminar |
| `frontend`: `npm.cmd run lint` | Sin errores ni avisos (salida 0) |
| `frontend`: `npm.cmd run build` sin `VITE_API_URL` | Correcto (`tsc -b` y `vite build`, 1890 módulos), salida 0 |

Los números coinciden con los del último tramo de backend (5.24: 1159 y 1499); la fase 7 solo tocó el frontend.

### 8.2: criterios de éxito de `proposal.md`

Estados: cumplido, parcial, incumplido o pendiente (depende de una prueba que todavía no se hizo, no de código faltante).

| # | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | Ninguna reserva pública nueva (cuenta o invitado) nace `CONFIRMED` sin pago con política total en línea o seña | Cumplido | Cuenta: 3.10 a 3.12 (`reservaCuentaSegunPolitica.test.ts`: `PENDING` con seña o total; un `DUENO` como jugador también), 3.11 (`cobroSegunPolitica.test.ts`, con base), 3.16 y 3.17 (sin admisión transitoria); invitado: 4.1 y 4.3 (`reservaInvitadoCrear.test.ts`). Commits `989706b`, `7603a0e` y `5b73b3e` |
| 2 | Con política en línea y sin Mercado Pago conectado, se rechaza antes de escribir (cuenta e invitado) | Cumplido | 3.10 (503 antes de escribir; turno inválido 400 antes que 503) y 3.19 (cinco 503 no consumen cupo); 4.1 (orden 400, 503 y 409 del invitado). Por la API en 3100: 3.14 (cuenta, 503 con el texto de PAG-007) y 4.4 (invitado). Navegador: 6.3 (503 con el texto del servidor, con y sin sesión) |
| 3 | Una cuenta no supera 2 `PENDING` por negocio; con pago en el lugar, ni cuenta ni teléfono superan 2 futuras activas | Cumplido | 3.1 y 3.2 (`limitadorPublico.test.ts`, `bloquearTitular`), 3.19 y 3.20 (`topesPorTitular.test.ts`, 5 pedidos simultáneos crean 2, la tercera 429, con mutación), 4.2 y 4.3 (teléfono en distintos formatos, cuenta e invitado por separado); por la API 4.4 (tercera 429); navegador 6.3 (429 de futuras). Commits `ff261d6`, `86cbfba` y `5b73b3e` |
| 4 | Un pago de seña o total de una reserva con cuenta, por el monto exacto, la confirma por webhook sin motivo de reembolso | Pendiente | Con Mercado Pago simulado: 3.11 (`cobroSegunPolitica.test.ts`: el pago exacto de la seña confirma sin motivo; el total sobre una seña queda `AMOUNT_MISMATCH`), 2.1 y 3.17 (`preferenciaPago.test.ts`: la preferencia cobra `depositAmount`, que con total en línea es igual a `totalPrice` por 1.8 y 3.10). El pago real con el vendedor de prueba sigue abierto: 3.14 (seña con cuenta) y 6.6 (pago desde "Mis reservas"); el total en línea con cuenta no tiene prueba con base propia, solo la regla pura y la del webhook por `depositAmount` |
| 5 | Con pago en el lugar no hay forma de iniciar un pago en línea, ni desde la interfaz ni por la API | Cumplido | API: 2.1 (preferencia de una reserva nacida `EN_EL_LUGAR`, 409 antes de verificar la conexión), 3.16 y 3.17 (solo `PENDING` vigente con seña), 4.1 y 4.4 (invitado: `initPoint` nulo y pedido de link 409). Interfaz: 6.2 y 6.3 (en el lugar, `POST /bookings` sin pedir preferencia), 6.5 y 6.6 (confirmada sin monto, solo "Cancelar"), 6.8 y 6.9 (invitado sin botón de pago) |
| 6 | El dueño puede ver y cambiar la política, y el cambio no altera reservas ya creadas | Cumplido | API: 1.13 a 1.15 (`politicaCobroDueno.test.ts`, `aislamientoAdmin.test.ts`, commit `c2cd315`); fotografía de la política (1.1 a 1.3, D2) y 3.11 (cambiar la política o el porcentaje no altera la reserva creada, que sigue pagable). Panel: 7.8 y 7.9 (guion), 7.10a (`71723b0`) |
| 7 | Toda reserva nueva muestra su medio final una vez cobrada; las anteriores, "Mercado Pago" si se pagaron en línea por el total, el medio registrado o "sin registrar" | Cumplido | Regla: 1.9 (`politicaCobro.test.ts`: total en línea da Mercado Pago, sin cobro da nulo, `paymentMethod` heredado `CASH` no cuenta). API: 5.8 (registro también en una anterior al cambio) y 5.15 y 5.16 (`medioFinal` en agenda, listado y respuestas). Panel: 7.4 a 7.6 (guion: "Sin registrar", "Efectivo", "Mercado Pago" del total en línea y anterior `COMPLETED` con "Registrar cobro") |
| 8 | La recaudación suma lo efectivamente cobrado en `CONFIRMED` y `COMPLETED` creadas desde el cambio; las anteriores sin cobro conservan el criterio actual | Cumplido | 5.21 a 5.24 (`recaudacion.test.ts`, `metricasAdmin.test.ts` y `cobroEnLugar.test.ts`, con mutaciones; métricas por la API en 3100: 0, 28000 y 0), commit `1c51ec0` |
| 9 | `tsc`, lint, `test:unit` y `npm test` en verde; guiones manuales del frontend correctos; CI en verde | Parcial | Verde en la 8.1. Guiones correctos: 3.14 (parte), 6.3, 6.6 (parte), 6.9 (parte), 7.2, 7.6, 7.9 y 7.10a. Pendientes: la CI (8.3, usuario; última comprobada en verde `6561eba`, antes de este cambio) y los pasos de pago real de 3.14, 6.6 y 6.9 |

Ningún criterio está incumplido. Para tachar los criterios 4 y 9 faltan los pagos reales con el vendedor de prueba (usuario, con ngrok) y la CI en verde tras publicar `desarrollo`.

Fuera de los criterios, pendientes operativos que el cambio deja documentados: el reembolso directo por API con una cuenta real (fuera de alcance según la propuesta; hoy da 401 con el vendedor de prueba) y `TOPE_FUTURAS_POR_TITULAR=2` en el archivo de ejemplo de variables de la raíz (3.4, usuario).

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | Los siete comandos de la 8.1, todos con salida 0 |
| Verificación en ejecución | N/A: fase de verificación sin cambios de comportamiento; los guiones en el navegador son los de las fases 3, 6 y 7 |
| Límite de reversa | Solo `openspec/changes/politica-cobro/tasks.md` y este archivo |

## 8.3 y verificación

- 8.3: CI en verde en `87dfffb` (corrida 48831378763) y en `6887e49` (corrida 48832485206), 2026-12-11.
- `sdd-verify` sobre `87dfffb`: sin críticos, 2 avisos y 6 sugerencias (`verify-report.md`, commit `6887e49`). El aviso 2 (CI sin comprobar) queda resuelto por la 8.3.
- Decisión (2026-12-11): archivar después de los pagos reales de 3.14, 6.6 y 6.9, para corregir dentro del cambio si aparece un defecto.
- 3.14, 6.6 y 6.9 cumplidas el 2026-12-11 con pagos reales del vendedor de prueba, verificados en la base: seña con cuenta (194702248540, $5.400), pago desde "Mis reservas" (193586027179, $5.400), seña de invitado (193587008121, $11.400) y total de invitado (194717716888, $38.000); todos válidos, sin motivo de devolución, reservas `CONFIRMED`. `principal` restaurada a `SENA`.
- 104 de 104 tareas marcadas. Siguiente: archivar el cambio.
