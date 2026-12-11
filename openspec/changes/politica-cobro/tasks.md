# Tareas: politica-cobro (N.º 11)

Base: `desarrollo` en `d222618`. Fuentes: `proposal.md` (decisiones 1 a 26), `design.md` (D1 a D17) y `specs/` de este cambio.

## Review Workload Forecast

| Campo | Valor |
|---|---|
| Líneas cambiadas estimadas (altas + bajas, con pruebas, sin `openspec/`) | 3900-5600 |
| Riesgo contra el presupuesto de 400 | Alto para el total y para T1, T3, T5, T6 y T7 sin subdividir; bajo o medio por commit |
| PR encadenados recomendados | Sí (como commits secuenciales en `desarrollo`, sin PR) |
| División sugerida | 23 commits: T1a a T1c, T2, T3a a T3e, T4, T5a a T5g, T6a a T6c, T7a a T7c |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | `stacked-to-main` (elegida el 2026-12-08) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

El total supera el del diseño (2.200 a 3.200) porque incluye la adaptación de las pruebas existentes, las pruebas con base y la documentación. En `edicion-canchas` el tamaño real duplicó la estimación inicial.

### Subdivisión de los tramos y `size:exception`

| Tramo | Estimación | Commits | Líneas por commit |
|---|---|---|---|
| T1 | 630-860 | T1a esquema; T1b regla pura; T1c política del dueño y lecturas públicas | 170-240; 260-340; 200-280 |
| T2 | 260-340 | T2 | 260-340 |
| T3 (señalado por el diseño) | 880-1280 | T3a tope por titular; T3b vista del jugador y preparación de pruebas; T3c creación según la política y puente; T3d cierre de la admisión transitoria; T3e topes por cuenta | 180-260; 170-260; 300-390; 60-110; 170-260 |
| T4 | 320-400 | T4 | 320-400 |
| T5 (señalado por el diseño) | 1020-1480 | T5a desmarcar jugado; T5b guarda del webhook; T5c registrar y cambiar el cobro; T5d borrar el cobro; T5e vista del dueño; T5f carga manual; T5g recaudación | 70-120; 60-100; 300-390; 110-170; 170-250; 80-130; 230-320 |
| T6 | 330-510 | T6a grilla; T6b Mis reservas; T6c página del invitado | 150-220; 100-160; 80-130 |
| T7 | 480-700 | T7a desmarcar y carga manual; T7b cobro; T7c política y aviso | 50-90; 280-390; 150-220 |

Con esta división ningún commit necesita `size:exception` según el pronóstico. Quedan al límite T3c, T4, T5c y T7b. Si al medir alguno supera 400, se detiene antes del commit y se consulta: T7b puede separarse en "registrar" y "cambiar o borrar"; T3c, T4 y T5c no tienen un corte limpio más y serían candidatos a `size:exception`. No se recortan pruebas, comentarios ni documentación para entrar en el presupuesto.

### Suggested Work Units

Las pruebas específicas se corren desde `backend` (`npx.cmd vitest run <archivos>`; las de base, con las variables de "Entorno de verificación").

| Unidad | Commit sugerido | Prueba específica | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|
| T1a | `feat(cobro): agregar la política de cobro al esquema` | `migracionPoliticaCobro` | `migrate deploy` y `db seed` en `reservas_prueba` | Esquema (con migración nueva de reversa), ayudantes y skill |
| T1b | `feat(cobro): agregar la regla pura de cobro` | `politicaCobro reservaInvitadoCrear` | N/A: funciones puras; la seña del invitado no cambia | `politicaCobro.ts`, restitución de `sena.ts` y pruebas |
| T1c | `feat(cobro): consultar y cambiar la política del negocio` | `politicaCobroDueno aislamientoAdmin negociosPorSlug detalleCanchaPublico` | Pedidos GET y PATCH con el dueño de la base descartable | Módulos `admin`, `negocios` y `courts` |
| T2 | `fix(pagos): cobrar el monto en línea de la reserva` | `preferenciaPago` | N/A: el SDK está simulado; el pago real se prueba en T3c | `payment.service.ts` y su prueba |
| T3a | `refactor(reservas): generalizar el tope por titular` | `limitadorPublico reservaInvitadoCrear` | N/A: sin cambio de comportamiento | `bloqueoCancha.ts`, llamada del invitado y documentos |
| T3b | `feat(reservas): informar el monto y el vencimiento al jugador` | `respuestasListaBlanca` | `npm.cmd test` completo en `reservas_prueba` | `vistaJugador.ts` y pruebas |
| T3c | `feat(reservas): crear la reserva con cuenta según la política` | `reservaCuentaSegunPolitica cobroSegunPolitica` | Navegador: lugar y 503 en 4173; pago de seña con vendedor de prueba (usuario) | `booking.*`, puente de `BookingsPage.tsx` y pruebas |
| T3d | `fix(pagos): exigir una reserva pendiente para pagar` | `preferenciaPago` | N/A: cubierto por pruebas | `payment.service.ts` y su prueba |
| T3e | `feat(reservas): limitar las reservas por cuenta` | `topesPorTitular concurrenciaReservas` | Concurrencia real en `reservas_prueba` | Llamada al tope en `booking.service.ts` y pruebas |
| T4 | `feat(reservas): aplicar la política al invitado` | `reservaInvitadoCrear topesPorTitular` | Alta de invitado en el lugar por la API (3100) | `reservaInvitado.service.ts` y pruebas |
| T5a | `feat(reservas): permitir desmarcar un turno jugado` | `validacionReservas` | PATCH de estado por la API | Transiciones, prueba y skill |
| T5b | `fix(pagos): marcar como duplicado el pago posterior al cobro` | `webhookPago` | N/A: sin cobros registrados todavía | Guarda de `clasificarPago` y prueba |
| T5c | `feat(cobro): registrar el cobro en el lugar` | `cobroEnLugarRutas cobroEnLugar` | PUT por la API en `reservas_prueba` | Ruta PUT, servicio, DTO y pruebas |
| T5d | `feat(cobro): borrar el cobro en el lugar` | `cobroEnLugarRutas cobroEnLugar` | DELETE por la API | Ruta DELETE y pruebas |
| T5e | `feat(cobro): informar saldo y medio final al dueño` | `respuestasListaBlanca cobroEnLugar` | Agenda y listado por la API | `vistaAdmin.ts` y pruebas |
| T5f | `feat(reservas): quitar el medio de pago de la carga manual` | `validacionReservas anticipacionReserva` | Carga manual desde el panel actual | `booking.dto.ts`, `createAdminBooking` y pruebas |
| T5g | `feat(metricas): sumar lo efectivamente cobrado` | `recaudacion metricasAdmin cobroEnLugar` | Métricas del panel en `reservas_prueba` | `recaudacion.ts`, `admin.service.ts`, pruebas y glosario |
| T6a | `feat(reservas): ofrecer una sola acción según la política` | `npm.cmd run lint` y `build` | Guion 6.3 | `BookingsPage.tsx` y tipos |
| T6b | `feat(reservas): pagar pendientes desde Mis reservas` | `npm.cmd run lint` y `build` | Guion 6.6 | `MyBookingsPage.tsx` |
| T6c | `feat(reservas): nombrar el monto en la página del invitado` | `npm.cmd run lint` y `build` | Guion 6.9 | `ReservaInvitadoPage.tsx` |
| T7a | `feat(panel): desmarcar jugado y cargar sin medio de pago` | `npm.cmd run lint` y `build` | Guion 7.2 | Acciones y formulario del turno manual |
| T7b | `feat(panel): registrar y corregir el cobro` | `npm.cmd run lint` y `build` | Guion 7.6 | Componente de cobro, utilidades y grilla e historial |
| T7c | `feat(panel): configurar la política de cobro` | `npm.cmd run lint` y `build` | Guion 7.9 | Sección de política en el panel |

La reversa se hace con `git revert` en orden inverso. T1a se revierte al final y con una migración nueva; nunca se edita la migración aplicada.

### Orden, dependencias y paralelismo

- Un solo escritor y aplicación secuencial en el orden en que aparecen las fases: 0, 1, 2, 3, 4, 6, 5, 7 y 8. La fase 6 se adelantó a la 5 (decisión del 2026-12-08) porque solo depende de T1c, T3 y T4; los números de tarea se conservan.
- Cadena crítica: T1a, T1b, T2, T3c, T3d. T2 DEBE estar antes que T3c: ninguna reserva con cuenta y `depositAmount` puede pedir una preferencia por `totalPrice`.
- Independientes en teoría (solo con árboles de trabajo separados, que no se usan): T1c y T2; T3a y T2; T5a y T1 a T4; T6a, T6b y T6c entre sí.
- Dependencias: T3e depende de T3a y T3c. T4 depende de T1b y T3a. T5b depende de T1a; T5c de T5b; T5d y T5e de T5c; T5g de T5e y T5f. T6 depende de T1c, T3 y T4. T7 depende de T5 y T6; T7c va último para que el dueño no elija una política que la interfaz todavía no soporte.
- Entre T3c y T6b una reserva `PENDING` con cuenta no tiene botón de reintento, y una vencida se ve sin rótulo en "Mis reservas". Es aceptable mientras `desarrollo` no se integre en `main`.
- `main` no recibe el cambio hasta terminar la fase 8.

### Entorno de verificación

- Comandos: `npm.cmd`, `npx.cmd` y `docker.exe`. No se leen archivos de entorno.
- Pruebas con base: solo `reservas_prueba` (puerto 5434), con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en línea con `postgresql://prueba:prueba@localhost:5434/reservas_prueba`, después de `npx.cmd prisma migrate deploy` y `npx.cmd prisma db seed`. La semilla se recarga antes de cada corrida.
- Archivos `db` nuevos: se agregan a `backend/tests/clasificacion/archivosConBase.ts` y usan `describe.skipIf(!DATABASE_URL_PRUEBA)`.
- Navegador sin tocar los servidores abiertos: backend en 3100 (`PORT=3100`, `FRONTEND_URL=http://localhost:4173` y la `DATABASE_URL` anterior); frontend con `VITE_API_URL=http://localhost:3100/api/v1`, `build` y `preview --port 4173`. Al terminar se compila de nuevo sin esa variable.
- Pagos en línea reales (vendedor de prueba, ngrok y base de desarrollo): son operaciones remotas; las ejecuta el usuario o requieren su autorización explícita.
- Cierre de cada commit de backend: `npm.cmd run test:unit`, `npx.cmd tsc --noEmit`, `npm.cmd test` si el tramo toca la base, y conteo de líneas.
- En cada comportamiento: RED observado y anotado en la tarea, GREEN y REFACTOR. Sin RED observado no se declara.

## Fase 0: preparación

- [x] 0.1 (usuario) Commitear los artefactos de planificación (`docs(openspec): planificar politica-cobro`) y elegir la estrategia de cadena. Hecho: `b527ec2`, `stacked-to-main`.
- [x] 0.2 Línea de base: `test:unit`, `npm test`, `tsc` y, en `frontend`, lint y build. Anotar el resultado. Sobre `b527ec2`: `tsc` sin errores, `test:unit` 1014 de 1014, `npm test` 1298 de 1298 (67 archivos), lint y build correctos.

## Fase 1: T1, esquema, regla y política (backend)

### T1a: esquema y migración (D1, D2)

- [x] 1.1 RED en `backend/tests/migracionPoliticaCobro.test.ts` (nuevo, agregado a `backend/tests/clasificacion/archivosConBase.ts`): un negocio nuevo queda en `SENA`; una reserva insertada sin las columnas nuevas las tiene nulas; la base rechaza un medio sin instante y un instante sin medio; `bookings_sin_solapamiento` sigue vigente. (NEG-001, NEG-024) RED observado: 6 fallan (columnas `politica_cobro` y `cobrado_en_lugar_en` y tipo `MedioCobro` inexistentes) y 1 pasa (resguardo de `bookings_sin_solapamiento`).
- [x] 1.2 GREEN: agregar en `backend/prisma/schema.prisma` los enums `PoliticaCobro` y `MedioCobro`, las cuatro columnas y el comentario de `bookings_cobro_en_lugar_coherente`. GREEN: 7 de 7. Además, para que `tsc` pase: las tres columnas de `Booking` se excluyen de `VistaReservaAdmin` (la respuesta no cambia hasta 5.16) y se declaran en `backend/tests/ayudantes/reservasDePrueba.ts`.
- [x] 1.3 Crear la migración `politica_cobro` con `--create-only` dentro de `backend/prisma/migrations/`, usando la base descartable; agregar el `CHECK` a mano y comprobar que el SQL no borra restricciones, índices ni el trigger manuales. Si Prisma propone reiniciar la base, detenerse y avisar. Creada `20261208163641_politica_cobro` (solo aditiva, sin pedido de reinicio) y aplicada con `migrate deploy` en `reservas_prueba`; `migrate diff` contra el esquema sale vacío.
- [x] 1.4 En `backend/tests/ayudantes/negociosDePrueba.ts`: política opcional en `crearNegocioDePrueba` y ayudante `fijarPoliticaDeCobro` (D17). RED observado: se esperaba `EN_EL_LUGAR` y quedó `SENA`. GREEN: 8 de 8.
- [x] 1.5 En `backend/tests/altaNegocio.test.ts`: el negocio dado de alta queda en `SENA` (resguardo, sin RED). (NEG-001, NEG-007)
- [x] 1.6 Actualizar `.claude/skills/prisma-migraciones/SKILL.md` (migración y restricción nuevas). Verificar y contar líneas. `tsc` sin errores, `test:unit` 1014 de 1014, `npm test` 1306 de 1306 (68 archivos); 246 líneas (236 altas y 10 bajas), sin `openspec/`.
- [x] 1.7 (usuario) Commit de T1a y aplicar la migración en la base de desarrollo (sin ello el backend local falla desde este commit). Hecho: `f6cbc90`; la salida del usuario muestra `migrate deploy` de `20261208163641_politica_cobro` en desarrollo (5433) y `prisma generate` correcto.

### T1b: regla pura y derivaciones (D3, D4)

- [x] 1.8 RED en `backend/tests/politicaCobro.test.ts` (nuevo): tabla de `condicionesDeCobro` para las tres políticas (estado, monto, vencimiento de 15 minutos, conexión y tipo de tope) y redondeo de la seña; trasladar los casos de `backend/tests/sena.test.ts`. (RES-037, PAG-022) RED observado: el archivo falla con `Cannot find module '../src/modules/bookings/politicaCobro.js'`. GREEN: 13 de 13.
- [x] 1.9 RED en el mismo archivo: `cobradoOnline`, `saldoPendiente`, `derivarMedioFinal` y `montoCobrado` con total en línea, solo seña, pago reembolsado, `AMOUNT_MISMATCH`, cobro registrado y dato heredado `CASH`. (PAG-032) RED observado: 11 fallan (`cobradoOnline` y `saldoPendiente is not a function`) y 13 pasan. GREEN: 24 de 24.
- [x] 1.10 GREEN: crear `backend/src/modules/bookings/politicaCobro.ts` (con `calcularSena` y `switch` exhaustivo), borrar `backend/src/modules/public/sena.ts` y `backend/tests/sena.test.ts`, y actualizar la importación en `backend/src/modules/public/reservaInvitado.service.ts`. `politicaCobro` y `reservaInvitadoCrear`: 67 de 67.
- [x] 1.11 REFACTOR y verificación. Sin refactor adicional. `tsc` sin errores, `test:unit` 1031 de 1031, `npm test` 1323 de 1323 (68 archivos); 372 líneas (317 altas y 55 bajas), sin `openspec/`.
- [x] 1.12 (usuario) Commit de T1b. Hecho: `d9ee2a7`.

### T1c: política del dueño y lecturas públicas (D15, D16)

- [x] 1.13 RED en `backend/tests/politicaCobroDueno.test.ts` (nuevo, sin base): GET y PATCH de la política con 200, 400 con `errors` (valor ajeno o ausente), 401 y 403 para `JUGADOR` y `SUPER_ADMIN`; el negocio sale siempre del token. (ADM-023) RED observado: 12 de los casos nuevos fallan (404 en lugar de 200 o 400, y sin el detalle "Negocio no encontrado."); los de 401 y 403 ya pasaban por la guarda del router. GREEN con 1.15.
- [x] 1.14 RED con base en `backend/tests/aislamientoAdmin.test.ts`: consulta inicial `SENA`; el cambio de A no toca B aunque el cuerpo traiga un identificador de B; acepta política en línea sin conexión. (ADM-023, NEG-024) RED observado: los 3 casos nuevos fallan con 404 en lugar de 200.
- [x] 1.15 GREEN en `backend/src/modules/admin/admin.dto.ts`, `backend/src/modules/admin/admin.service.ts`, `backend/src/modules/admin/admin.controller.ts` y `backend/src/modules/admin/admin.routes.ts`. GREEN: `politicaCobroDueno` y `aislamientoAdmin`, 38 de 38.
- [x] 1.16 RED en `backend/tests/negociosPorSlug.test.ts` y `backend/tests/detalleCanchaPublico.test.ts` (y ajuste de `backend/tests/resolutorNegocio.test.ts` si corresponde): la consulta por slug trae `politicaCobro` y nada interno; el complejo público trae `depositPercent` sin `negocioId`, en listado y detalle. (NEG-006, CAN-001, CAN-004) RED observado: 7 fallan (la respuesta por slug sin `politicaCobro`, el complejo sin `depositPercent` y la consulta del resolutor sin la columna).
- [x] 1.17 GREEN en `backend/src/modules/negocios/negocio.service.ts`, `backend/src/modules/negocios/negocio.controller.ts` y `backend/src/modules/courts/court.service.ts`. GREEN: las cinco suites del tramo, 68 de 68.
- [x] 1.18 REFACTOR y verificación. Sin refactor adicional. `tsc` sin errores, `test:unit` 1046 de 1046, `npm test` 1342 de 1342 (69 archivos); GET y PATCH verificados en el puerto 3100 contra `reservas_prueba`; 366 líneas (351 altas y 15 bajas), sin `openspec/`.
- [x] 1.19 (usuario) Commit de T1c. Hecho: `c2cd315`.

## Fase 2: T2, preferencia con cuenta (D9)

- [x] 2.1 RED en `backend/tests/preferenciaPago.test.ts`: `unit_price` igual a `depositAmount ?? totalPrice`; expiración igual a `expiresAt` cuando existe; `PENDING` vencida sin barrer responde 409; nacida `EN_EL_LUGAR`, con pago aceptado o con cobro registrado responden 409 en el orden de PAG-004, antes de verificar la conexión; reserva ajena 404 sin llamar a Mercado Pago. (PAG-001, PAG-004, PAG-005) RED observado: 11 fallan (sin `include` de pagos; `unit_price` 1000 en lugar de 300; sin `expires`; seis rechazos y dos casos de orden con 503 en lugar de 409, porque el negocio de esas reservas no tiene conexión); el 404 ya estaba cubierto y sigue pasando.
- [x] 2.2 RED en el mismo archivo: si la reserva vence o se paga mientras se crea la preferencia, se vence la nueva y responde 409; el flujo actual (`CONFIRMED` sin política ni pago) sigue admitido por `totalPrice` (transitorio, se quita en 3.17). (PAG-004, PAG-005) RED observado: 2 fallan (la condición del reemplazo era `status in [PENDING, CONFIRMED]`); los casos de pago o vencimiento durante la creación ya pasaban por `reemplazarPreferenciaVigente` y quedan como resguardo.
- [x] 2.3 GREEN en `backend/src/modules/payments/payment.service.ts` (lectura con pagos, `estadoEfectivo`, guardas, monto, vencimiento y condición de `reemplazarPreferenciaVigente`), marcando la admisión transitoria con un comentario. GREEN: `preferenciaPago` 51 de 51.
- [x] 2.4 REFACTOR y verificación. Sin refactor adicional (las guardas quedaron en `motivoNoPagable` desde el GREEN). `tsc` sin errores, `test:unit` 1065 de 1065, `npm test` 1361 de 1361 (69 archivos); 394 líneas (375 altas y 19 bajas), sin `openspec/`.
- [x] 2.5 (usuario) Commit de T2. Hecho: `2ab5fd0`.
- [x] 2.6 Correcciones de la revisión de T2 (antes de T3a). En `backend/src/modules/payments/payment.service.ts`, la condición de `reemplazarPreferenciaVigente` repite las guardas de `motivoNoPagable`: `medioCobroLugar: null` en las dos ramas; en la pendiente, además, política nula o distinta de `EN_EL_LUGAR`, `depositAmount` no nulo y `expiresAt` comparado con un instante tomado al escribir (no el previo a Mercado Pago). Comentario de `esAdmisionTransitoria` corregido. En `backend/tests/preferenciaPago.test.ts`, escritura condicional simulada sobre la fila al escribir. RED observado: 4 fallan (cobro en el lugar y vencimiento durante la creación respondían 200; las dos condiciones exactas no tenían las guardas nuevas). GREEN: 57 de 57. Resguardos sin RED, comprobados por mutación: pendiente sin `depositAmount` o sin `expiresAt` (409 "Esta reserva no se puede pagar."), campos de los pagos leídos y, en `backend/tests/politicaCobroDueno.test.ts`, el 404 del `PATCH` de la política (sin `traducirNoEncontrado` responde 500). `tsc` sin errores, `test:unit` 1072 de 1072, `npm test` 1368 de 1368 (69 archivos); 178 líneas (172 altas y 6 bajas), sin `openspec/`.

## Fase 3: T3, reserva con cuenta según la política

### T3a: tope por titular (D5, D6)

- [x] 3.1 RED en `backend/tests/limitadorPublico.test.ts`: `bloquearTitular` usa la clave 2 para teléfono y 4 para cuenta; `PENDIENTES` cuenta solo `PENDING` vigentes; `FUTURAS` usa `filtroReservaFutura`; 429 con mensaje por tipo; `TOPE_PENDIENTES_POR_TELEFONO` y `TOPE_FUTURAS_POR_TITULAR` con valor 2 por defecto. (RES-031, RES-038, RES-039) RED observado: 17 fallan (`bloquearTitular is not a function`), 12 pasan (limitadores).
- [x] 3.2 GREEN: reemplazar `bloquearTelefono` en `backend/src/modules/bookings/bloqueoCancha.ts` y en `backend/src/modules/public/reservaInvitado.service.ts` (sin cambio de comportamiento: teléfono y `PENDIENTES`). GREEN: 29 de 29 en `limitadorPublico` y 43 de 43 en `reservaInvitadoCrear` (sin cambios). Mutaciones: `FUTURAS` con la variable de pendientes y `PENDIENTES` con `new Date()` hacen fallar 1 y 2 casos.
- [x] 3.3 Actualizar `docs/operacion/variables-entorno.md` y `.claude/skills/dominio-reservas/SKILL.md` (clave 4 y orden de bloqueos). Verificar. `tsc` sin errores, `test:unit` 1081 de 1081, `npm test` 1377 de 1377 (69 archivos); 256 líneas (190 altas y 66 bajas), sin `openspec/`.
- [x] 3.4 (usuario) Commit de T3a y agregar `TOPE_FUTURAS_POR_TITULAR` al archivo de ejemplo de variables de la raíz. Commit `ff261d6`. Pendiente del usuario: `TOPE_FUTURAS_POR_TITULAR` no se agregó al archivo de ejemplo de variables de la raíz en ese commit.

### T3b: vista del jugador y preparación de pruebas (D15, D17)

- [x] 3.5 RED en `backend/tests/respuestasListaBlanca.test.ts`: la vista incluye `depositAmount` y `expiresAt`, informa `EXPIRED` para una `PENDING` vencida y no incluye datos del cobro en el lugar. (RES-001, PAG-032) RED observado: 6 fallan (4 por las claves de la vista, 1 por el monto y el vencimiento, 1 por `PENDING` en lugar de `EXPIRED`), 5 pasan.
- [x] 3.6 GREEN en `backend/src/modules/bookings/vistaJugador.ts`. GREEN: 11 de 11. `armarVistaJugador` recibe `ahora` (tres llamadas en `booking.service.ts`). Mutación: sin `Number` en `depositAmount` falla 1 caso.
- [x] 3.7 Preparación sin cambio de comportamiento (pasa antes y después de T3c): agregar `complex.negocio.politicaCobro` a las canchas simuladas y el conteo simulado. `EN_EL_LUGAR` en `backend/tests/validacionReservas.test.ts`, `backend/tests/anticipacionReserva.test.ts`, `backend/tests/liberarAlCrearReserva.test.ts` y `backend/tests/respuestasListaBlanca.test.ts`; `SENA` en `backend/tests/reservaInvitadoCrear.test.ts` (sin este campo, T3c rompe esas pruebas). Las cinco suites: 137 de 137 antes y 140 de 140 después (3 casos nuevos de 3.5). `reservaInvitadoCrear` ya simulaba el conteo.
- [x] 3.8 Igual preparación con `fijarPoliticaDeCobro` (y restauración en `afterAll`) en `backend/tests/integration.test.ts`, `backend/tests/concurrenciaReservas.test.ts`, `backend/tests/liberarAlCrearReservaBase.test.ts`, `backend/tests/rutasAdminReservas.test.ts`, `backend/tests/aislamientoReservasPagos.test.ts` y `backend/tests/migracionNegocios.test.ts`. Verificar. Hecho en `integration`, `concurrenciaReservas` y `liberarAlCrearReservaBase` (`principal`, restaurada a la política leída antes) y en `migracionNegocios` (negocio propio, sin restaurar porque se borra). Sin cambios en `rutasAdminReservas` (ninguna reserva con cuenta llega a leer la política: la cancha no existe o la fila se inserta por SQL) ni en `aislamientoReservasPagos` (negocios propios con `SENA` y conexión simulada; `EN_EL_LUGAR` rompería la preferencia del invitado en T4 y el tope de futuras en T3e). `npm test` 1380 de 1380; `principal` quedó en `SENA`.
- [x] 3.9 (usuario) Commit de T3b. Commit `b36d0a0`.
- [x] 3.9a Correcciones de las revisiones de T3a y T3b (antes de T3c). (1) `bloquearTitular` ya no recibe `ahora`: toma el instante después de obtener la clave del titular (`backend/src/modules/bookings/bloqueoCancha.ts`; la llamada del invitado en `backend/src/modules/public/reservaInvitado.service.ts` deja de pasar `new Date()`). RED observado en `backend/tests/reservaInvitadoCrear.test.ts`: con el reloj avanzado al tomar la clave `(2,`, el conteo usaba `12:00:00` en lugar de `12:00:07` (1 falla, 43 pasan). GREEN: 73 de 73 con `backend/tests/limitadorPublico.test.ts` adaptada (reloj falso avanzado al tomar la clave 2 o 4). Mutación: tomar el instante antes de la clave hace fallar 4 casos. (2) En `backend/tests/concurrenciaReservas.test.ts`, `backend/tests/liberarAlCrearReservaBase.test.ts` y `backend/tests/integration.test.ts`, la política de `principal` se restaura en un `finally`, solo si el negocio llegó a leerse. Sin RED posible (higiene de pruebas): con un fallo forzado en la limpieza de cada archivo, `principal` quedó en `SENA`. `tsc` sin errores, `test:unit` 1085 de 1085, `npm test` 1381 de 1381 (69 archivos), `principal` en `SENA`; 114 líneas (89 altas y 25 bajas), sin `openspec/`.

### T3c: creación según la política y puente (D7, D8)

- [x] 3.10 RED en `backend/tests/reservaCuentaSegunPolitica.test.ts` (nuevo, sin base): `PENDING` con seña o total, `CONFIRMED` en el lugar sin consultar la conexión, fotografía guardada; 503 antes de escribir sin conexión o sin configuración; turno inválido responde 400 antes que 503; un `DUENO` que reserva como jugador nace `PENDING`; `paymentMethod` se ignora y no se rechaza (ajustar el caso del medio desconocido en `backend/tests/validacionReservas.test.ts`). (RES-001, RES-003, RES-006, RES-037) RED observado: 10 fallan (8 de 9 casos nuevos: `include` sin la política, `CONFIRMED` en lugar de `PENDING`, sin fotografía, 201 en lugar de 503, `paymentMethod` escrito; y 2 de `validacionReservas`: el medio desconocido daba 400 y la reserva escribía `CASH`). El caso "turno inválido antes que 503" ya pasaba: queda como resguardo.
- [x] 3.11 RED con base en `backend/tests/cobroSegunPolitica.test.ts` (nuevo): el pago exacto de la seña confirma sin motivo y un pago por el total queda `AMOUNT_MISMATCH`; una `PENDING` vencida libera el turno; cambiar la política o el porcentaje no altera la reserva creada, que sigue pagable. (PAG-012, PAG-022, PAG-023, RES-037, NEG-024) RED observado en `reservas_prueba`: 4 de 4 fallan (la reserva nacía `CONFIRMED`; la vencida no existía y el segundo pedido daba 409). Agregado a `archivosConBase.ts`.
- [x] 3.12 GREEN en `backend/src/modules/bookings/booking.service.ts` (`validarTurnoReservable` devuelve la política; `createBooking` recibe la conexión por constructor) y `backend/src/modules/bookings/booking.dto.ts` (sin `paymentMethod` para el jugador; la carga del dueño lo conserva hasta 5.19). GREEN: 9 de 9 y 4 de 4; las seis suites simuladas del tramo 150 de 150. Mutación: verificar la conexión con cualquier política hace fallar 4 casos (pago en el lugar sin conexión).
- [x] 3.13 Puente en `frontend/src/pages/BookingsPage.tsx`: con respuesta `PENDING`, pedir la preferencia y redirigir con cualquiera de los dos botones; con `CONFIRMED`, no pedirla. (PAG-019) Un solo manejador para los dos botones, sin `paymentMethod`; lint y build correctos.
- [ ] 3.14 REFACTOR y verificación completa (incluidos lint y build) y conteo de líneas. Guion manual: pago en el lugar y 503 en 4173; (usuario) pago de seña con el vendedor de prueba. Hecho: `tsc` sin errores, `test:unit` 1094 de 1094, `npm test` 1394 de 1394 (71 archivos), `principal` en `SENA`, lint y build; 678 líneas (597 altas y 81 bajas), sin `openspec/`. Por API en el puerto 3100 (`reservas_prueba`): con seña y sin conexión, 503 con el texto de PAG-007; con pago en el lugar y `paymentMethod` `TRANSFER`, 201 `CONFIRMED` guardada con `CASH` y política `EN_EL_LUGAR`; política restaurada a `SENA`. Guion en el navegador (4173, 2026-12-10, con la interfaz de T6a): con seña y sin conexión, 503 con el texto del servidor y sin redirección; con pago en el lugar, `POST /bookings` sin `paymentMethod`, sin pedir preferencia y el turno pasa a "Ocupado". Pendiente: el pago de seña (usuario).
- [x] 3.15 (usuario) Commit de T3c. Commit `989706b` (con `size:exception`).

### T3d: cierre de la admisión transitoria

- [x] 3.16 RED en `backend/tests/preferenciaPago.test.ts`: una `CONFIRMED` anterior sin pago, una confirmada a mano y una reserva sin seña o vencimiento responden 409 "Esta reserva no se puede pagar.". (PAG-004) RED observado: 3 fallan (la `CONFIRMED` anterior y la `PENDING` sin política en línea respondían 503 en lugar de 409; la condición exacta del reemplazo tenía el `OR` con la política nula). La confirmada a mano y la reserva sin seña o sin vencimiento ya respondían 409 desde T2 (resguardo). Las pruebas que usaban una `CONFIRMED` anterior como reserva pagable pasaron a una `PENDING` con seña.
- [x] 3.17 GREEN en `backend/src/modules/payments/payment.service.ts`: solo `PENDING` vigente, `unit_price` igual a `depositAmount` y condición de reemplazo sin la excepción. Verificar. GREEN: `preferenciaPago` 57 de 57. REFACTOR: `condicionPagable(momentoDeEscritura)` junto a `motivoNoPagable`, mensajes exportados y reloj fijo en la prueba. `tsc` sin errores, `test:unit` 1094 de 1094, `npm test` 1394 de 1394 (71 archivos), `principal` en `SENA`; 292 líneas (135 altas y 157 bajas).
- [x] 3.18 (usuario) Commit de T3d. Commit `7603a0e`.

### T3e: topes por cuenta

- [x] 3.19 RED con base en `backend/tests/topesPorTitular.test.ts` (nuevo): 5 pedidos simultáneos en canchas distintas crean como máximo 2 (pendientes y futuras); la tercera responde 429; las vencidas, canceladas, completadas, iniciadas y de otro negocio no cuentan; una `PENDING` de otra política cuenta para `FUTURAS`; el 503 no consume cupo. (RES-038, RES-039) RED observado en `reservas_prueba`: 7 de 7 fallan (los cinco pedidos simultáneos creaban 5 en lugar de 2, con política en línea y en el lugar; la tercera respondía 201 en lugar de 429). Agregado a `archivosConBase.ts`. Escenarios: 5 simultáneos con seña y con pago en el lugar; tercera pendiente; vencida, `EXPIRED`, `CONFIRMED`, `CANCELLED`, `COMPLETED`, de otro negocio y de invitado con el teléfono de la cuenta (no cuentan para pendientes); iniciada, `COMPLETED`, `CANCELLED`, `EXPIRED`, pendiente vencida y de otro negocio (no cuentan para futuras); `PENDING` vigente nacida con seña cuenta como futura; cinco 503 sin conexión no consumen cupo.
- [x] 3.20 GREEN: llamar a `bloquearTitular` con la cuenta en `backend/src/modules/bookings/booking.service.ts`, después de liberar las vencidas. GREEN: 7 de 7, con el tope de `condicionesDeCobro`. Mutación: tope fijo `PENDIENTES` hace fallar los 3 casos de pago en el lugar. Adaptada `backend/tests/liberarAlCrearReserva.test.ts`: el orden observado pasa a cancha, liberar, clave de la cuenta (4) y crear (fallaba al ver un segundo bloqueo).
- [x] 3.21 En `backend/tests/concurrenciaReservas.test.ts` subir `TOPE_FUTURAS_POR_TITULAR` con `vi.stubEnv` para que un 429 no oculte un 409. REFACTOR y verificación. `vi.stubEnv` a 1000 en el `beforeAll`. REFACTOR: llamada en varias líneas y ayudante `insertarDelJugador` en la prueba nueva (7 de 7). `tsc` sin errores, `test:unit` 1094 de 1094, `npm test` 1401 de 1401 (72 archivos), `principal` en `SENA`; 390 líneas (386 altas y 4 bajas), sin `openspec/`. `docs/operacion/variables-entorno.md` ya describía los topes por cuenta: sin cambios.
- [x] 3.22 (usuario) Commit de T3e. Commit `86cbfba`.

## Fase 4: T4, invitado según la política (D10)

- [x] 4.1 RED en `backend/tests/reservaInvitadoCrear.test.ts`: total en línea cobra `totalPrice` con título "Reserva - cancha" (también al reintentar); seña sin cambios; en el lugar nace `CONFIRMED`, sin conexión ni preferencia, con `initPoint` nulo, y el pedido de link responde 409; orden 400, 503 y 409; falla de la preferencia deja `CANCELLED`. (RES-023, RES-032, PAG-020) RED observado: 8 fallan (7 en `reservaInvitadoCrear`: monto 300 en lugar de 1000 con total en línea, sin fotografía de la política, título "Seña" con seña del 100 %, `initPoint` no nulo, 503 con pago en el lugar sin conexión ni configuración, mensaje de pendientes en lugar del de futuras y 503 en lugar de 409 con turno ocupado; y 1 en `backend/tests/rutasPublicasToken.test.ts`: el reintento de un total en línea se titulaba "Seña"). Resguardos que ya pasaban: 503 y 400 con total en línea sin conexión, `CANCELLED` ante la falla de la preferencia y 409 del pedido de link en el lugar. Los casos del reintento van en `rutasPublicasToken.test.ts`, donde se prueba esa ruta.
- [x] 4.2 RED con base en `backend/tests/topesPorTitular.test.ts`: tope de futuras por teléfono con distintos formatos, cuenta e invitado por separado y tope de pendientes solo en política en línea. (RES-031, RES-039) RED observado en `reservas_prueba`: 4 de 4 casos nuevos fallan (5 pedidos simultáneos en el lugar daban el mensaje de pendientes; la tercera con 2 futuras del teléfono en otro formato respondía 201; el invitado en el lugar recibía `initPoint`; con 2 `CONFIRMED` futuras y pago en el lugar respondía 201). Límite por IP subido con `vi.hoisted`.
- [x] 4.3 GREEN en `backend/src/modules/public/reservaInvitado.service.ts` (condiciones de cobro, conexión solo si se requiere, tope según la política, fotografía e `initPoint` anulable). GREEN: `reservaInvitadoCrear` y `rutasPublicasToken` 98 de 98; `topesPorTitular` 11 de 11. Mutaciones: tope fijo `PENDIENTES` (5 fallan), verificar la conexión con cualquier política (2 fallan), título siempre "Seña" (3 fallan).
- [x] 4.4 REFACTOR y verificación; alta en el lugar por la API en 3100. REFACTOR: formato de dos llamadas. `tsc` sin errores, `test:unit` 1105 de 1105, `npm test` 1416 de 1416 (72 archivos), `principal` en `SENA`. Por API en 3100 (`reservas_prueba`): con `SENA` y sin conexión, 503 con el texto de PAG-007; con `EN_EL_LUGAR`, dos altas 201 con `initPoint` nulo (`CONFIRMED`, sin seña ni vencimiento, política `EN_EL_LUGAR`, teléfono normalizado) y la tercera 429 "Este teléfono ya tiene el máximo de reservas futuras en este negocio."; el pedido de link de una de ellas, 409 "Esta reserva no se puede pagar."; política restaurada a `SENA`. 392 líneas (351 altas y 41 bajas), sin `openspec/`.
- [x] 4.5 (usuario) Commit de T4. Commit `5b73b3e`.

## Fase 6: T6, frontend del jugador

### T6a: grilla

- [x] 6.1 En `frontend/src/types/index.ts`: `PoliticaCobro`, vistas ampliadas, `depositPercent` e `initPoint` anulable. Hecho: `PoliticaCobro`, `NegocioPublico` (NEG-006), `depositPercent` opcional en `Complex`, `VistaReservaJugador` (respuesta de `POST /bookings`, con `depositAmount`, `expiresAt` y estado efectivo) e `initPoint: string | null`; contratos leídos del backend (`vistaJugador.ts`, `negocio.controller.ts`, `court.service.ts`, `reservaInvitado.service.ts`).
- [x] 6.2 En `frontend/src/pages/BookingsPage.tsx`: una sola acción según la política, porcentaje de seña antes de reservar (sin calcular el monto), sin `paymentMethod`, `initPoint` nulo sin error y mensajes del servidor en 409, 429 y 503. (RES-020, PAG-019) Hecho: la página lee `GET /negocios/:slug` junto con las canchas en cada carga; un solo botón con y sin sesión según la política; el invitado con `initPoint` nulo va a `/reserva/<token>` sin estado de navegación; textos por defecto compartidos (409, 429, 503) cuando el servidor no envía mensaje; puente de T3c y botón de efectivo retirados.
- [x] 6.3 Lint, build y guion: tres políticas, con y sin sesión; 503 y 429; los horarios "Pasado" y "Cerrado" no cambian. Anotar el resultado. Lint y build correctos. Guion con chrome-devtools en 4173 contra `reservas_prueba` (backend en 3100), 2026-12-10: seña sin sesión y con sesión, "Reservar y pagar la seña" con "seña del 30 %" sin monto y 503 con el texto del servidor; total en línea sin sesión y con sesión, "Reservar y pagar el total en línea" y 503; en el lugar sin sesión, va a `/reserva/<token>` "Confirmada" sin error; en el lugar con sesión, `POST /bookings` sin `paymentMethod` ni pedido de preferencia, aviso y turno "Ocupado"; tercera futura de la cuenta, 429 "Ya tienes el máximo de reservas futuras en este negocio."; turno tomado mientras el formulario estaba abierto, 409 "El turno seleccionado ya fue reservado."; al cambiar la política con la página abierta y cambiar la fecha, el botón sigue la política nueva; "Pasado" y "Cerrado" sin cambios. Política restaurada a `SENA` y frontend recompilado sin `VITE_API_URL`. 226 líneas (166 altas y 60 bajas), sin `openspec/`.
- [x] 6.4 (usuario) Commit de T6a. Hecho en `370c183`.

### T6b: Mis reservas

- [x] 6.5 En `frontend/src/pages/MyBookingsPage.tsx`: estado "Vencida", monto, hora límite con `horaDelNegocio` y `getUTCHours()`, y botón de pago solo en `PENDING` con monto. (RES-021, PAG-019) Hecho: la lista usa `VistaReservaJugador` (estado efectivo); "Vencida" para `EXPIRED`, sin "Cancelar" ni pago; en `PENDING` con `depositAmount`, "A pagar en línea", "Pago pendiente: vence a las HH:MM hs." (`horaDelNegocio` sobre `expiresAt` y `getUTCHours()`) y botón "Pagar", que pide `POST /payments/create-preference` y redirige a `initPoint`; el error muestra el mensaje del servidor; mientras se inicia el pago, "Pagar" y "Cancelar" de esa reserva quedan deshabilitados.
- [ ] 6.6 Lint, build y guion: pendiente vigente, vencida, confirmada sin monto, cancelación y error de la preferencia; (usuario) pago desde "Mis reservas". Anotar el resultado. Lint y build correctos. Guion con chrome-devtools en 4173 contra `reservas_prueba` (backend en 3100), 2026-12-10, con tres reservas del jugador cargadas por SQL: pendiente vigente con "Pendiente", "Pago pendiente: vence a las 15:37 hs." (vencimiento 18:37 UTC), "A pagar en línea: $5.400", "Pagar" y "Cancelar"; pendiente con `expires_at` pasado, "Vencida" sin botones; confirmada en el lugar sin monto ni hora límite, solo "Cancelar"; "Pagar" sin conexión muestra el 503 del servidor; al cancelar la pendiente queda "Cancelada" sin botones. Frontend recompilado sin `VITE_API_URL`. Pendiente: el pago desde "Mis reservas" (usuario).
- [x] 6.7 (usuario) Commit de T6b. Hecho en `8489ecb`.

### T6c: página del invitado

- [x] 6.8 En `frontend/src/pages/ReservaInvitadoPage.tsx`: "seña" o "pago del turno" según el monto en cuenta regresiva, botón, vencimiento y devolución; sin monto, "se paga en el lugar" y cancelación. (RES-040) Hecho: `denominarMonto` elige la seña (`depositAmount` menor que `totalPrice`) o el pago del turno (igual) para el rótulo y su estado, la cuenta regresiva, el botón, el aviso de vencimiento y la advertencia de devolución (también en la confirmación de cancelación); sin `depositAmount` no hay cuenta regresiva ni botón de pago, y en `CONFIRMED` se muestra "El turno se paga en el lugar." con "Cancelar reserva". Contrato leído del backend (`public/vistaPublica.ts`).
- [ ] 6.9 Lint, build y guion: pago en el lugar en 4173; (usuario) seña y total con el vendedor de prueba. Anotar el resultado. Lint y build correctos. Guion con chrome-devtools en 4173 contra `reservas_prueba` (backend en 3100), 2026-12-10, con tres reservas de invitado cargadas por SQL: en el lugar, "Confirmada" y "El turno se paga en el lugar." sin seña, cuenta regresiva ni botón de pago, y al cancelar queda "Cancelada" sin aviso de devolución; seña de $300 sobre $1.000, "Seña $300 (Pendiente de pago)", "Tiempo restante para pagar la seña" y "Pagar la seña", que sin conexión muestra el 503 del servidor; total en línea, "Pago del turno $1.000", "Pagar el turno" y ninguna mención de la seña. Frontend recompilado sin `VITE_API_URL`. Pendiente: seña y total con el vendedor de prueba (usuario).
- [x] 6.10 (usuario) Commit de T6c. Hecho en `e088950`.

## Fase 5: T5, cobro en el lugar, vista del dueño y recaudación

### T5a: desmarcar jugado (D13)

- [x] 5.1 RED en `backend/tests/validacionReservas.test.ts`: `COMPLETED` a `CONFIRMED` permitido (sustituye el caso "sigue siendo terminal"); el resto desde `COMPLETED` sigue en 409; ajena 404; el jugador no puede cancelar una `COMPLETED`; el cobro registrado se conserva. (RES-014) RED observado: 3 fallan (ruta: se esperaba 200 y respondió 409; `puedeTransicionar("COMPLETED", "CONFIRMED")` falso en los dos casos de la tabla) y 65 pasan; la ajena 404 y la cancelación del jugador (409, caso existente) pasan como resguardo.
- [x] 5.2 GREEN en `backend/src/modules/bookings/booking.service.ts`; actualizar la tabla de estados en `.claude/skills/dominio-reservas/SKILL.md`. Verificar. GREEN: 68 de 68. `tsc` sin errores; `test:unit` 1109 de 1109 (51 archivos); `npm test` 1420 de 1420 (72 archivos) en `reservas_prueba`; PATCH por la API (3100): `COMPLETED` a `CONFIRMED` 200 con el cobro intacto, a `CANCELLED` 409. 69 líneas (61 altas y 8 bajas), sin `openspec/`.
- [x] 5.3 (usuario) Commit de T5a. Hecho: `76fcbaf`.

### T5b: guarda del webhook (D12)

- [x] 5.4 RED en `backend/tests/webhookPago.test.ts`: con cobro registrado, un pago por el monto esperado queda `DUPLICATE_PAYMENT` sin cambiar estado ni `paymentMethod`, en `PENDING`, `CONFIRMED` y `COMPLETED`; un monto distinto sigue siendo `AMOUNT_MISMATCH`. (PAG-012) RED observado: 3 fallan (en `PENDING`, `CONFIRMED` y `COMPLETED` el pago se registró válido, `isValid: true` sin motivo) y 72 pasan; los 3 casos de `AMOUNT_MISMATCH` con cobro pasan como resguardo.
- [x] 5.5 GREEN en `backend/src/modules/payments/payment.service.ts`. Verificar. GREEN: 75 de 75. `tsc` sin errores; `test:unit` 1115 de 1115 (51 archivos); `npm test` 1426 de 1426 (72 archivos) en `reservas_prueba`. 40 líneas (39 altas y 1 baja), sin `openspec/`.
- [x] 5.6 (usuario) Commit de T5b. Hecho: `8285b72` (revisión aprobada).

### T5c: registrar y cambiar el cobro (D11)

- [x] 5.7 RED en `backend/tests/cobroEnLugarRutas.test.ts` (nuevo, sin base): 400 por medio o identificador inválidos (`CASH`, `TRANSFER`, ausente), 401 y 403. (PAG-030) RED observado: 8 de 8 fallan con 404 (la ruta no existía). Aquí 401 y 403 sí cuentan como RED: las rutas de `bookings` aplican `soloDueno` por ruta, no con `router.use`.
- [x] 5.8 RED con base en `backend/tests/cobroEnLugar.test.ts` (nuevo): registro del saldo y del total (incluida una anterior al cambio); 409 en `PENDING`, `CANCELLED`, `EXPIRED` o sin saldo; cambio de medio con instante nuevo; 404 igual para ajena e inexistente, sin cambios; link vencido después del `COMMIT` solo al registrar, y falla de Mercado Pago sin deshacer el cobro; cobro y webhook en los dos órdenes; registro y cancelación simultáneos. (PAG-030, PAG-031, PAG-012) RED observado en `reservas_prueba`: 17 de 18 fallan (404: la ruta no existía); el caso de pertenencia (404 igual para ajena e inexistente) pasa como resguardo y no cuenta como RED.
- [x] 5.9 GREEN: `registrarCobroSchema` en `backend/src/modules/bookings/booking.dto.ts`, método en `backend/src/modules/bookings/booking.service.ts`, y ruta PUT en `backend/src/modules/bookings/booking.controller.ts` y `backend/src/modules/bookings/booking.routes.ts` (antes de las rutas por id). GREEN: 8 de 8 y 18 de 18 (el simulado de Mercado Pago de la prueba necesitó el `estadoHttpDeMercadoPago` real para registrar el error).
- [x] 5.10 REFACTOR y verificación. REFACTOR: tabla de casos 409 de la prueba reescrita en varias líneas. `tsc` sin errores; `test:unit` 1124 de 1124 (52 archivos); `npm test` 1453 de 1453 (74 archivos) en `reservas_prueba`; PUT por la API (3100): `CASH` 400, `EFECTIVO` 200, `MERCADOPAGO` 200 con instante nuevo, en `CANCELLED` 409; reserva de prueba borrada. 678 líneas (676 altas y 2 bajas) sin `openspec/`, 589 de pruebas: supera el presupuesto, candidato a `size:exception`.
- [x] 5.11 (usuario) Commit de T5c. Hecho: `35c0538` (con `size:exception`; revisión aprobada).

### T5d: borrar el cobro

- [x] 5.12 RED en `backend/tests/cobroEnLugarRutas.test.ts` y `backend/tests/cobroEnLugar.test.ts`: borrar devuelve el saldo y permite registrar de nuevo; 409 sin cobro o en `CANCELLED`; 404 ajena; el pago duplicado conserva su motivo; no llama a Mercado Pago. (PAG-031, PAG-012) RED observado: rutas, 4 de 12 fallan con 404 (401, 403 con dos roles e identificador inválido; la ruta DELETE no existía); con base en `reservas_prueba`, 5 de 24 fallan con 404 (borrado con saldo 700 y nuevo registro, 409 sin cobro, 409 en `CANCELLED` y `EXPIRED` con cobro, `DUPLICATE_PAYMENT` conservado). El caso de pertenencia (ajena igual que inexistente) pasa como resguardo y no cuenta como RED.
- [x] 5.13 GREEN en `backend/src/modules/bookings/booking.service.ts`, `backend/src/modules/bookings/booking.controller.ts` y `backend/src/modules/bookings/booking.routes.ts`. Verificar. GREEN: 12 de 12 y 24 de 24. `tsc` sin errores; `test:unit` 1128 de 1128 (52 archivos); `npm test` 1463 de 1463 (74 archivos) en `reservas_prueba`; DELETE por la API (3100): sin cobro 409, tras el PUT 200 con las dos columnas en nulo, identificador inválido 400, inexistente 404, sin token 401; reserva de prueba borrada. 192 líneas (188 altas y 4 bajas), sin `openspec/`.
- [x] 5.14 (usuario) Commit de T5d. Hecho: `6906a61` (revisión de Gentle AI aprobada dos veces; la sugerencia R3-001, borrar el cobro y después recibir el webhook, se cubre en T5e).

### T5e: vista del dueño (D4, D15)

- [x] 5.15 RED en `backend/tests/respuestasListaBlanca.test.ts` y `backend/tests/cobroEnLugar.test.ts`: agenda, listado, alta, cambio de estado, reembolso y cobro traen `cobradoOnline`, `saldoPendiente`, `medioCobroLugar`, `cobradoEnLugarEn` y `medioFinal`; la vista del jugador y la del invitado no. (PAG-032, RES-016) RED observado: sin base, 4 de 14 fallan (alta, cambio de estado, agenda y listado: faltan las cinco claves); con base en `reservas_prueba`, 4 de 28 fallan (respuestas del registro, del borrado y del reembolso, y la fila de la agenda y del listado sin los datos de cobro). Resguardos que pasan desde el inicio y no cuentan como RED: la vista del jugador (caso existente de T3b), la vista pública del invitado con cobro registrado y la sugerencia R3-001 de T5d (borrar el cobro y después recibir el webhook: el pago queda válido, sin motivo, y el saldo baja a 700).
- [x] 5.16 GREEN en `backend/src/modules/bookings/vistaAdmin.ts`. Verificar. Si la decisión de 7.3 cambia `depositStatus` en la API, se aplica en esta tarea. GREEN: 14 de 14 y 28 de 28; `depositStatus` sin cambios (decisión de la 7.3). Mutaciones: `medioFinal` igual al medio del cobro hace fallar 2 casos; el saldo sin la regla del cobro registrado, 3. `tsc` sin errores; `test:unit` 1131 de 1131 (52 archivos); `npm test` 1470 de 1470 (74 archivos) en `reservas_prueba`, `principal` en `SENA`; por la API (3100): agenda antes del cobro con saldo 1000 y medio final nulo; PUT `EFECTIVO`, listado y agenda con saldo 0, medio final `EFECTIVO` e instante real; DELETE con saldo 1000; reserva de prueba borrada. 251 líneas (249 altas y 2 bajas), sin `openspec/`.
- [x] 5.17 (usuario) Commit de T5e. Hecho: `8fe8664` (revisión de Gentle AI aprobada sin hallazgos).

### T5f: carga manual (D8)

- [x] 5.18 RED en `backend/tests/validacionReservas.test.ts` y `backend/tests/anticipacionReserva.test.ts`: la carga del dueño responde 201 sin `paymentMethod`, ignora el enviado, nace `CONFIRMED` sin seña ni vencimiento y guarda `EN_EL_LUGAR` con cualquier política, sin conexión ni tope. (RES-003, RES-006, RES-016) RED observado: 10 de 94 fallan (sin `paymentMethod` y con `BITCOIN` responde 400; con las tres políticas falta la marca `EN_EL_LUGAR`; en `anticipacionReserva` las cinco altas del dueño, ya sin `paymentMethod`, responden 400 por el esquema). El caso del tope (el dueño con 99 reservas) pasa como resguardo y no cuenta como RED.
- [x] 5.19 GREEN en `backend/src/modules/bookings/booking.dto.ts` (esquema propio de tres campos) y `backend/src/modules/bookings/booking.service.ts` (y el controlador `backend/src/modules/bookings/booking.controller.ts` si pasa el medio). Verificar. GREEN: 94 de 94; el controlador no cambia (pasa el DTO ya validado). Mutación: quitar la marca hace fallar 4 casos. `tsc` sin errores; `test:unit` 1137 de 1137 (52 archivos); `npm test` 1476 de 1476 (74 archivos) en `reservas_prueba`; por la API (3100) con `principal` en `TOTAL_ONLINE` y `paymentMethod` `TRANSFER`: 201 `CONFIRMED`, `CASH`, `EN_EL_LUGAR`, sin seña ni vencimiento; política restaurada a `SENA` y reserva borrada. 131 líneas (108 altas y 23 bajas), sin `openspec/`.
- [x] 5.20 (usuario) Commit de T5f. Hecho: `3b57f9f` (revisión de Gentle AI aprobada sin hallazgos).

### T5g: recaudación (D14)

- [x] 5.21 RED en `backend/tests/recaudacion.test.ts` (nuevo): criterio anterior (solo `CONFIRMED`, sin fotografía ni cobro) y nuevo (`CONFIRMED` y `COMPLETED`), cobro borrado, pagos excluidos, y `CANCELLED`, `PENDING` y `EXPIRED` en 0. (ADM-006) Proyecto `unit` (función pura, sin base). RED observado: el archivo no carga porque `admin/recaudacion.js` no existe (21 casos).
- [x] 5.22 RED en `backend/tests/metricasAdmin.test.ts` y `backend/tests/cobroEnLugar.test.ts`: mezcla de reservas anteriores y nuevas, y carga manual antes y después del cobro. (ADM-006) RED observado: sin base, 2 de 21 fallan (la mezcla suma 65000 en lugar de 107500; la consulta de pagos trae solo `amount`); con base en `reservas_prueba`, 1 de 29 falla (la carga manual suma 1000 antes del cobro en lugar de 0).
- [x] 5.23 GREEN: crear `backend/src/modules/admin/recaudacion.ts` y usarlo en `backend/src/modules/admin/admin.service.ts`. GREEN: 21 de 21, 21 de 21 y 29 de 29. Mutaciones: tratar como anterior toda reserva sin fotografía (aunque tenga cobro) hace fallar 3 casos; no sumar `COMPLETED` en el criterio nuevo, 5; no filtrar los pagos del criterio anterior, 1.
- [x] 5.24 Actualizar `docs/producto/glosario.md` (política, fotografía, cobro en el lugar, saldo y medio final frente a `paymentMethod`). REFACTOR y verificación. Glosario con política, fotografía, cobro en el lugar, cobrado en línea, saldo, medio final, recaudación y `paymentMethod` como dato heredado. REFACTOR: no hizo falta. `tsc` sin errores; `test:unit` 1159 de 1159 (53 archivos); `npm test` 1499 de 1499 (75 archivos) en `reservas_prueba`; métricas por la API (3100) de `principal` con una carga manual de 28000: 0 antes del cobro, 28000 tras el PUT y al pasar a `COMPLETED`, 0 tras el DELETE; reserva borrada. 396 líneas (380 altas y 16 bajas), sin `openspec/`.
- [x] 5.25 (usuario) Commit de T5g. Hecho: `1c51ec0` (revisión de Gentle AI omitida por el usuario).

## Fase 7: T7, panel del dueño

### T7a: desmarcar jugado y turno manual

- [x] 7.1 En `frontend/src/pages/AdminDashboard.tsx`: "Desmarcar jugado" solo en `COMPLETED` y turno manual sin selector ni `paymentMethod`. (RES-022) Hecho: botón "Desmarcar jugado" (ícono `RotateCcw`) solo en `COMPLETED`, que usa `handleDailyStatusChange(id, "CONFIRMED")` y recarga la grilla; el error del cambio de estado muestra el `detail` del servidor (`mensajeDeError`). Formulario del turno manual sin el bloque "Método de Pago" ni el estado `manualPayment`; el `POST /bookings/admin/create` envía solo `courtId`, `startTime` y `endTime`.
- [x] 7.2 Lint, build y guion de los escenarios de RES-022. (usuario) Commit de T7a. Sobre `1c51ec0` con 7.1: `npm.cmd run lint` sin errores ni avisos; `npm.cmd run build` (sin `VITE_API_URL`) correcto. 54 líneas (19 altas y 35 bajas), sin `openspec/`. Guion con chrome-devtools en 4173 contra `reservas_prueba` (backend en 3100), 2026-12-11: el formulario de turno manual solo pide cancha y horario; `POST /bookings/admin/create` con `courtId`, `startTime` y `endTime`, 201 `CONFIRMED`; "Marcar como jugado" deja solo "Desmarcar jugado"; "Desmarcar jugado" manda `PATCH` 200 y vuelven "Marcar como jugado" y "Cancelar turno"; el mismo horario otra vez muestra el 409 "El turno seleccionado ya fue reservado." en el formulario. Reserva de prueba borrada y frontend recompilado sin `VITE_API_URL`. T7a commiteada por el usuario en `fe6283d`; revisión de Gentle AI aprobada con una sugerencia (R3-001: `apply-progress.md` seguía dando el guion por pendiente; corregido en T7b).

### T7b: cobro y medio final

- [x] 7.3 (usuario) Decidir el punto abierto: una `PENDING` con seña, confirmada a mano y cobrada en el lugar, mostraría saldo 0 y "seña pendiente" a la vez (PAG-023 y ADM-016). Conviene decidirlo antes de 5.16; como máximo antes de 7.5. Si cambia el requisito, actualizar primero la delta spec. Decisión del usuario (2026-12-11): se resuelve solo en el panel del dueño, en la 7.5: con un cobro en el lugar registrado, el panel muestra "Cobrado en el lugar" en lugar de "seña pendiente". No cambian la API, la delta spec (PAG-023: el cobro en el lugar no modifica `depositStatus`) ni la 5.16.
- [x] 7.4 En `frontend/src/types/index.ts`, `frontend/src/utils/cobroPanel.ts` (nuevo) y `frontend/src/components/CobroReserva.tsx` (nuevo; extracción propuesta aquí): tipos, rótulos y acciones registrar, cambiar y borrar con confirmación, sin campo de monto. (ADM-025) Hecho: tipos `MedioCobro`, `CobroReservaAdmin` y `RegistrarCobroPayload` (`{ medio }`, igual que `registrarCobroSchema`); `cobroPanel.ts` con rótulos ("Efectivo", "Mercado Pago", "Sin registrar"), condiciones (solo `CONFIRMED` y `COMPLETED`; registrar sin cobro y con saldo; cambiar y borrar con cobro), confirmación del borrado, estado de la seña del panel (7.3), reemplazo de la reserva y fecha y hora de Buenos Aires de `cobradoEnLugarEn`; `CobroReserva.tsx` presentacional: en línea, saldo, medio final e instante del cobro; "Registrar cobro" ofrece los dos medios, sin campo de monto; "Cambiar a <otro medio>" y "Borrar cobro".
- [x] 7.5 En `frontend/src/pages/AdminDashboard.tsx`: datos de cobro en grilla e historial, seña también en reservas con cuenta, sin etiqueta derivada de `paymentMethod`, estado actualizado con la respuesta y errores visibles. (ADM-012, ADM-016, ADM-025) Decisión de la 7.3: con `medioCobroLugar` no nulo, la seña se muestra como "Cobrado en el lugar" y no como "seña pendiente", aunque `depositStatus` sea `PENDING`. Hecho: `CobroReserva` en cada celda de la grilla y cada fila del historial; seña y marca "Pendiente" también en reservas con cuenta; sin la etiqueta "Efectivo"/"Transferencia" ni `paymentMethod` en `AdminBooking`; `PUT` y `DELETE /bookings/admin/:id/cobro` (el borrado con `window.confirm`) reemplazan la reserva en la grilla y en el historial con la respuesta; el error (`detail` o `message`) se muestra bajo esa reserva y se conserva lo anterior; botones de cobro bloqueados mientras hay una acción en curso.
- [x] 7.6 Lint, build y guion de los escenarios de ADM-025, ADM-012 y ADM-016 (incluidos los de invitado y de canchas inactivas). Anotar el resultado y contar líneas. Sobre `fe6283d` con 7.4 y 7.5: `npm.cmd run lint` sin errores ni avisos (salida 0); `npm.cmd run build` (sin `VITE_API_URL`) correcto (`tsc -b` y `vite build`, 1889 módulos). 394 líneas sin `openspec/` (359 altas y 35 bajas): `AdminDashboard.tsx` 139, `types/index.ts` 24, `cobroPanel.ts` 87 (nuevo) y `CobroReserva.tsx` 144 (nuevo). Pendiente: guion en el navegador (orquestador). Guion con chrome-devtools en 4173 contra `reservas_prueba` (backend en 3100), 2026-12-11, con siete reservas del 20/12 cargadas por SQL: seña pagada con cuenta, "En línea $300 · Saldo $700 · Sin registrar" y "Registrar cobro"; registrar "Efectivo" deja "Saldo $0" y la hora de Buenos Aires (13:43, servidor 16:43 UTC) sin recargar; "Cambiar a Mercado Pago" actualiza medio y hora; "Borrar cobro" no envía nada al cancelar la confirmación y al aceptar vuelve a "Saldo $700"; total en línea con "Mercado Pago" y sin "Registrar cobro"; invitado en el lugar con "Saldo $1.000"; anterior al cambio `COMPLETED` con "Registrar cobro" y solo "Desmarcar jugado"; 7.3: la `CONFIRMED` con seña pendiente muestra "COBRADO EN EL LUGAR $300" tras registrar; invitado `PENDING` sin saldo ni acciones de cobro; cancha inactiva con columna "INACTIVA", "No disponible" y cobro registrable; "Todas las Reservas" refleja el cobro sin recargar; con el cobro borrado en la base, "Borrar cobro" muestra el 409 del servidor bajo la reserva y conserva los datos. Datos de prueba borrados, cancha reactivada y frontend recompilado sin `VITE_API_URL`.
- [ ] 7.7 (usuario) Commit de T7b.

### T7c: política y aviso

- [ ] 7.8 En `frontend/src/components/SeccionPoliticaCobro.tsx` (nuevo) y `frontend/src/pages/AdminDashboard.tsx`: ver y cambiar la política, y aviso cuando es en línea sin conexión vigente (consulta existente de Mercado Pago), sin bloquear el cambio ni usar `setState` síncrono en efectos. (ADM-024)
- [ ] 7.9 Lint, build y guion de los escenarios de ADM-024. Anotar el resultado.
- [ ] 7.10 (usuario) Commit de T7c.

## Fase 8: verificación final

- [ ] 8.1 `tsc`, `test:unit` (con `DATABASE_URL` inalcanzable), `npm test` en `reservas_prueba`, lint y build sin `VITE_API_URL`.
- [ ] 8.2 Recorrer los criterios de éxito de `proposal.md` (read-only) y anotar cada resultado.
- [ ] 8.3 (usuario) Publicar `desarrollo` y confirmar la CI en verde antes de integrar en `main`.

## Para el archivo (no son tareas de aplicación)

- Fusionar las delta specs según sus "Indicaciones para el archivo" y marcar las observaciones resueltas.
- Marcar el cambio en `docs/producto/hoja-de-ruta.md` (read-only), según la práctica del proyecto.
- Pendiente operativo previo a ofrecer el sistema: reembolso directo con una cuenta real.
