# Progreso del apply: bloqueo-de-turnos (N.º 15)

Modo: TDD estricto (backend). Almacén: híbrido (`openspec/` y Engram). Estrategia de entrega: `ask-on-risk`, cadena `stacked-to-main` (un commit del usuario por tramo en `desarrollo`, sin PR).

## Tramo T1a (fase 0 salvo 0.1, 0.4 a 0.10 del orquestador, y fase 1 salvo 1.13): implementado; `size:exception` aceptada

Tareas marcadas `[x]`: 0.2, 0.3, 0.4, 0.11, 1.1 a 1.12. Pendiente de este tramo: 1.13 (commit del usuario). No son de este tramo: 0.1, 0.5 a 0.10.

### Línea de base (0.3)

`tsc` sin errores; `test:unit` 1381 de 1381 (58 archivos); `npm test` con base 1874 de 1874 (85 archivos); frontend `lint` y `build` correctos.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | TRIANGULAR | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.1 y 1.4 | `tests/migracionBloqueoTurnos.test.ts` | Integración (base) | N/A (nuevo) | 15 de 15 fallos (`column "nota" ... does not exist`) | 15 de 15 | 15 casos (válidos, 5 columnas del CHECK, `nota`/`serie_id` fuera de `BLOCKED`, 200 y 201 caracteres, 3 solapes, trigger) | Sin cambios necesarios |
| 1.5 y 1.6 | `tests/validacionReservas.test.ts` | Unitaria | 91/91 previas | 2 fallos (`TypeError` por falta de la entrada) | 93 de 93 | 2 casos (desde y hacia `BLOCKED`, sobre los 6 estados) | Sin cambios necesarios |
| 1.7 y 1.8 | `tests/webhookPago.test.ts` | Unitaria (Prisma simulado) | 76/76 previas | 1 fallo (solo el mensaje) | 77 de 77 | Triangulación omitida: una única rama; las demás ramas del `switch` ya tienen sus pruebas | Sin cambios necesarios |
| 1.9 y 1.10 | `tests/bloqueos.test.ts` | Unitaria (módulo puro) | N/A (nuevo) | 25 de 31 fallos (6 pasaron por accidente con el esqueleto neutro) | 31 de 31 | 31 casos (bisiesto, fin de mes, `hasta` y `cantidad`, semanal y diaria, límites de 12 meses, `cantidad` enorme) | Constantes y ayudantes extraídos |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm.cmd run test:unit -- tests/bloqueos.test.ts` 31 de 31; `npx.cmd vitest run --project db tests/migracionBloqueoTurnos.test.ts` 15 de 15 |
| Verificación en ejecución | `migrate deploy` desde una base vacía temporal (`bloqueo_migracion_tmp`): 12 migraciones aplicadas, `bookings_bloqueo_coherente` presente y validada; base borrada |
| Cierre | `tsc --noEmit` sin errores; `test:unit` con `DATABASE_URL` inalcanzable 1415 de 1415 (59 archivos); semilla recargada y `npm test` con base 1923 de 1923 (87 archivos) |
| Límite de reversa | Migración 2 por una migración nueva que quite CHECK, índice y columnas (el valor del enum queda sin uso); `bloqueos.ts` y su prueba, la entrada `BLOCKED: []` y el `case` del webhook se revierten con `git revert` |

### Archivos

Modificados: `backend/prisma/schema.prisma` (+8 -1), `backend/src/modules/bookings/booking.service.ts` (+2), `backend/src/modules/bookings/vistaAdmin.ts` (+3), `backend/src/modules/payments/payment.service.ts` (+8, CRLF conservado), `backend/tests/ayudantes/reservasDePrueba.ts` (+2), `backend/tests/clasificacion/archivosConBase.ts` (+1), `backend/tests/validacionReservas.test.ts` (+16), `backend/tests/webhookPago.test.ts` (+15).
Nuevos: `backend/prisma/migrations/20261217120000_estado_bloqueado/migration.sql` (4), `backend/prisma/migrations/20261217120100_bloqueo_de_turnos/migration.sql` (25), `backend/src/modules/bookings/bloqueos.ts` (82), `backend/tests/bloqueos.test.ts` (145), `backend/tests/migracionBloqueoTurnos.test.ts` (216).

### Tamaño

Unas 528 líneas (56 en archivos existentes y 472 en archivos nuevos) contra las ~230-300 previstas: pasa de 400. Se detuvo el cierre (1.11 queda sin marcar) y se consulta: `size:exception` (una unidad cohesiva: casi 60 % son pruebas) o partir (migraciones, transiciones y webhook frente a `bloqueos.ts` y su prueba). No se recortaron pruebas ni comentarios.

### Desvíos y hallazgos

- `tsc` falló en dos lugares no previstos en 1.4: `VistaReservaAdmin` (un `Omit` del tipo de Prisma exigía `nota` y `serieId`; se agregaron al `Omit`, sin cambiar la respuesta, hasta que T2b los incorpore) y el ayudante `reservasDePrueba.ts` (`nota: null` y `serieId: null`).
- `prisma generate` imprime `EPERM` al reemplazar `query_engine-windows.dll.node` (lo tiene abierto otro proceso); los tipos sí se regeneraron. Conviene correr `npx.cmd prisma generate` de nuevo con los servidores cerrados.
- El RED de 1.1 falló por `column "nota" ... does not exist` y no por el literal del enum (el `INSERT` nombra las columnas primero).
- `pasaDeDoceMeses` con `cantidad` compara en días para tolerar cantidades fuera del rango de `Date` (D7 dice "comparando", sin detallar).
- `prisma migrate dev --create-only` aplicó la migración 1 sobre `reservas_prueba` antes de crear la 2 (comportamiento esperado de `migrate dev`).
- El recuento 0.11(a) dio 31 archivos de prueba que mencionan los estados (la propuesta citaba 17); no hizo falta tocar ninguno.

### Decisión de tamaño

El usuario aceptó `size:exception` para T1a (528 líneas, ~60 % pruebas): 1.11 marcada. El commit (1.13) es del usuario y no se tocó.

## Tramo T1b (fase 2: 2.1 a 2.7 hechas; 2.8 sin cerrar por tamaño; 2.9 es del usuario)

Archivos: `backend/src/modules/bookings/bloqueos.ts` (de 82 a 212 líneas) y `backend/tests/bloqueos.test.ts` (de 145 a 531). Módulo puro, sin Prisma (solo `BookingStatus` como valor del enum); reutiliza `turnosDelDia`, `minutosDeTexto` y `FilasDeHorario` de `courts/horarios.ts` sin modificarlo.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | TRIANGULAR | REFACTOR |
|---|---|---|---|---|---|---|---|
| 2.2 y 2.3 | `tests/bloqueos.test.ts` | Unitaria (módulo puro) | 31/31 previas | 6 de 37 fallos por aserción (esqueleto neutro) | 37 de 37 | 6 casos (fin real con duración distinta, día cerrado, fuera de horario y desalineada, madrugada del sábado y no del viernes, defecto con tres formas de "sin filas", producto de canchas por fechas por horas, duplicado por filas superpuestas) | Sin cambios necesarios |
| 2.4 y 2.5 | `tests/bloqueos.test.ts` | Unitaria | 37/37 previas | 8 de 46 fallos (1 caso pasó por accidente: libres sin ocupados) | 46 de 46 | 9 casos (`ahora` posterior, igual y anterior; contiguos libres; bloqueo; reserva y bloqueo a la vez; precedencia; solape interno con entrada invertida; ocupado por reserva no bloquea; cada candidato una vez) | Ayudantes `seSolapan` y `omitir` |
| 2.6 y 2.7 | `tests/bloqueos.test.ts` | Unitaria | 46/46 previas | 1 de 50 fallo (`ordenarOmitidos`); las pruebas del tope pasaron como resguardo | 50 de 50 | Orden en tres claves y sin mutar la entrada; tope con 200 y 204 candidatos; inexistentes fuera del tope (180 y 28) | Sin cambios necesarios |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm.cmd run test:unit -- tests/bloqueos.test.ts` 50 de 50 (19 nuevas) |
| Verificación en ejecución | N/A: módulo puro sin frontera de ejecución (sin Prisma, red ni reloj) |
| Cierre | `tsc --noEmit` sin errores; control de clasificación (`DATABASE_URL` inalcanzable) `test:unit` 1434 de 1434 (59 archivos). `npm test` con base no se corrió: el tramo no toca la base |
| Límite de reversa | Quitar las funciones y tipos de D8 de `bloqueos.ts` y las secciones `expandirPedido`, `clasificarCandidatos`, `ordenarOmitidos` y tope de `bloqueos.test.ts`; T1a queda intacto |

### Tamaño

Unas 516 líneas contra las ~250-330 previstas (`bloqueos.ts` +130, `bloqueos.test.ts` +386; ~75 % pruebas): pasa de 400. Se detuvo el cierre (2.8 sin marcar) y se consulta: `size:exception` (una unidad cohesiva) o partir (`expandirPedido` frente a `clasificarCandidatos` y `ordenarOmitidos`). No se recortaron pruebas ni comentarios.

### Desvíos y hallazgos

- Prueba del tope (2.6): el caso "SEMANAL de 52 fechas con 4 turnos donde 1 turno no existe en 26 fechas" no es construible: las fechas semanales caen en el mismo día de la semana, así que un turno existe en todas o en ninguna. Se probó con `DIARIA` de 52 días (208 combinaciones) y cierre a las 21:00 de viernes a lunes: 180 candidatos y 28 inexistentes (26 no es alcanzable con 52 días desde un martes). Misma idea: los inexistentes no cuentan para el tope.
- `clasificarCandidatos` procesa por `inicio` ascendente (D8 dice "otro libre anterior"; el orden hace determinista la regla del solape interno aunque la entrada llegue desordenada). Solo los candidatos libres bloquean a los siguientes.
- Duda 8 cerrada en el código y en la prueba: el solape con otro candidato libre del mismo pedido se informa `OCUPADO_POR_BLOQUEO` (D8 manda).
- `expandirPedido` deduplica por `idCancha`, `fecha` y `horaInicio`, también los inexistentes (misma clave, mismo resultado).

### Decisión de tamaño

El usuario aceptó `size:exception` para T1b (516 líneas, ~75 % pruebas): 2.8 marcada. El commit (2.9) es del usuario y no se tocó.

### Siguiente (histórico, superado por T2a)

Decisión de tamaño de T1b; luego los commits del usuario: 1.13 (`feat(reservas): agregar el estado BLOCKED y las fechas del pedido de bloqueo`) y 2.9 (`feat(reservas): expandir y clasificar los turnos de un pedido de bloqueo`). Después T2a (fase 3).

## Tramo T2a (fase 3: 3.1 a 3.8 y 3.10 hechas; 3.9 sin cerrar por tamaño; 3.11 es del usuario). También 0.5

Archivos: ver la lista al final. Módulo `filtrosReserva.ts` con `filtroReservaReal()` y los consumidores de D5 (métricas, ocupación, "Mis reservas", cancelar, "Todas las Reservas", link de pago y webhook).

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | TRIANGULAR | REFACTOR |
|---|---|---|---|---|---|---|---|
| 3.1, 3.5 | `tests/filtroReservaReal.test.ts` | Unitaria | N/A (nuevo) | 4 de 4 fallos (`filtroReservaReal` inexistente) | 4 de 4 | Forma exacta, composición con `filtroNoVencida` y con `filtroOcupaTurno`, claves `NOT`, `OR` y `status` | Sin cambios necesarios |
| 3.1, 3.6 | `tests/ocupacion.test.ts` | Unitaria | 43/43 previas | 4 de 5 fallos por aserción (1 por accidente: `minutosOfrecidos`) | 47 de 47 | Estados, minutos, madrugada y cruce de medianoche, día anterior al período, cancha inactiva, capacidad | Sin cambios necesarios |
| 3.2, 3.3, 3.4, 3.6, 3.7 | `tests/bloqueoConsumidores.test.ts` | Integración (base) | N/A (nuevo) | 8 de 23 fallos (`metrics`, `ocupacion`, `all`, `my-bookings` x2, `cancel`, link de pago, webhook); 15 pasan por accidente o como resguardo (recaudación, `complexes`, 409 y 400 de estado, 409 de cobro, disponibilidad, agenda, `SLOT_TAKEN`, vistas del jugador y topes) | 23 de 23 | Con y sin bloqueos por consumidor; cancha activa e inactiva; rango por `date`, `month` y `courtId`; dueño y jugador; invitado y cuenta; destinos de estado | Sin cambios necesarios |
| 3.8 | `cancelacionBajoBloqueo`, `preferenciaPago`, `respuestasListaBlanca` y `webhookPago` | Unitarias (Prisma simulado) | 1443/1443 previas salvo 4 | 4 fallos por el `where` nuevo (esperado) | 1443 de 1443 | N/A: ajuste del `where` esperado | N/A |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npx.cmd vitest run --project db tests/bloqueoConsumidores.test.ts` 23 de 23; `npm.cmd run test:unit -- tests/filtroReservaReal.test.ts tests/ocupacion.test.ts` 47 de 47 |
| Verificación en ejecución | Backend en 3101 contra `reservas_prueba` con un bloqueo por SQL (PID 24160, detenido por PID): `metrics`, `ocupacion` y `all` idénticos con y sin la fila; `my-bookings` vacío; cancelar 404; disponibilidad `isAvailable: false`; estado 409; link de pago 404; agenda con `BLOCKED` y `totalPrice` 0. Fila borrada, puerto libre |
| Cierre | `tsc --noEmit` sin errores; `test:unit` con `DATABASE_URL` inalcanzable 1443 de 1443 (60 archivos); semilla recargada y `npm test` con base 1974 de 1974 (89 archivos) |
| Límite de reversa | `git revert` del tramo: seguro solo sin filas `BLOCKED` (sin el filtro, métricas, listados y pagos las contarían) |

### Archivos

Modificados (aporte de T2a): `backend/src/modules/bookings/filtrosReserva.ts` (+9), `backend/src/modules/admin/admin.service.ts` (+3 -1), `backend/src/modules/admin/ocupacion.ts` (+6), `backend/src/modules/bookings/booking.service.ts` (+8 -6, además de los +2 de T1a), `backend/src/modules/payments/payment.service.ts` (+4 -4, CRLF conservado, además de los +8 de T1a), `backend/tests/ocupacion.test.ts` (+74, CRLF), `backend/tests/cancelacionBajoBloqueo.test.ts` (+6 -2, CRLF), `backend/tests/preferenciaPago.test.ts` (+3 -1), `backend/tests/respuestasListaBlanca.test.ts` (+1 -1), `backend/tests/webhookPago.test.ts` (+2 -2, además de los +15 de T1a), `backend/tests/clasificacion/archivosConBase.ts` (+1).
Nuevos: `backend/tests/filtroReservaReal.test.ts` (40), `backend/tests/bloqueoConsumidores.test.ts` (498).

### Tamaño

Unas 672 líneas contra las ~330-420 previstas (134 en archivos existentes y 538 en nuevos; ~90 % pruebas): pasa de 400. Se detuvo el cierre (3.9 sin marcar) y se consulta. El corte previsto (3.7 y su parte de la prueba, ~120 líneas) deja ~550 en el primer commit: no alcanza. Un corte que sí alcanzaría: administración y listados (3.1 a 3.3 de administración, 3.5 y 3.6 de `admin.service.ts`, `ocupacion.ts` y `ocupacion.test.ts`) frente a jugador, pagos y operaciones; o `size:exception`. No se recortaron pruebas ni comentarios.

### Desvíos y hallazgos

- 0.5: Context7 no indexa Prisma 5.22; el respaldo son las pruebas 3.1 y 3.2, observadas en ejecución.
- El link de pago es `POST /payments/create-preference` con `bookingId` en el cuerpo; la tarea decía `/:id`.
- El webhook, antes del filtro, registraba un pago sobre un bloqueo cuyo monto no coincidía (`totalPrice` 0): quedaba una fila en `booking_payments` que, por la FK `ON DELETE RESTRICT`, habría impedido liberar el bloqueo. El filtro lo evita (justo lo que D5 anticipaba).
- La cuenta usada para las vistas del jugador y los topes tiene que ser nueva: con las reservas de la propia prueba daba 429 por el tope de futuras.
- `bloqueoConsumidores.test.ts` no cubre todavía `nota` y `serieId` en la agenda (T2b, 4.1).
- La agenda del día aún no informa `nota` ni `serieId` (T2b).

### Siguiente

Histórico, superado: el usuario aceptó `size:exception` para T2a (672 líneas, ~90 % pruebas) y 3.9 quedó marcada. Commits del usuario pendientes: 1.13, 2.9 y 3.11 (`feat(reservas): excluir los bloqueos de turnos de las reservas, las métricas y los pagos`).

## Tramo T2b (fase 4: 4.1 a 4.6 hechas; 4.7 es del usuario)

Vista del dueño con `nota` y `serieId` (D13) y aviso `bloqueosFueraDelHorario` de CAN-021. También se marcó 3.9 (`size:exception` de T2a aceptada por el usuario, 672 líneas).

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | TRIANGULAR | REFACTOR |
|---|---|---|---|---|---|---|---|
| 4.1 y 4.2 | `tests/respuestasListaBlanca.test.ts` | Unitaria (Prisma simulado) | 14/14 previas | 4 de 14 fallos (claves `nota` y `serieId` ausentes en alta, `PATCH` de estado, agenda y listado) | 14 de 14 | Las 4 rutas de la vista del dueño comparan el conjunto exacto de claves; el alta afirma `nota` y `serieId` en `null` | Fixture `reservaCompleta` con `nota` y `serieId` en `null` (Prisma real siempre los devuelve) |
| 4.1 y 4.2 | `tests/bloqueoConsumidores.test.ts` | Integración (base) | 23/23 previas | 1 de 24 fallo (`nota` y `serieId` ausentes en el bloqueo de la agenda) | 24 de 24 | Bloqueo con nota y serie, bloqueo sin ambos, reserva con ambos nulos, bloqueo de otro negocio y bloqueo liberado ausentes; `depositAmount`, `depositStatus`, `payments` y `saldoPendiente` del bloqueo | Sin cambios necesarios |
| 4.3 y 4.4 | `tests/horariosCanchaRutas.test.ts` | Integración (base) | 30/30 previas | 7 de 37 fallos (la aserción de `:180` y 6 casos nuevos: campo ausente) | 37 de 37 | Bloqueo fuera y conservado, 2 reservas y 3 bloqueos por separado, dentro, ya empezado y pasado, otra cancha, madrugada con y sin cruce | Ayudante local `fueraDelHorario` para las dos cuentas |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npx.cmd vitest run --project db tests/horariosCanchaRutas.test.ts tests/bloqueoConsumidores.test.ts` 61 de 61; `npm.cmd run test:unit -- tests/respuestasListaBlanca.test.ts` 14 de 14 |
| Verificación en ejecución | Backend en 3101 contra `reservas_prueba` (PID 17100, detenido por PID) con cancha temporal y un bloqueo por SQL: `PUT .../horarios` (10:00 a 20:00) 200 con `reservasFueraDelHorario` 0 y `bloqueosFueraDelHorario` 1; la agenda devuelve el bloqueo con `nota` "Torneo", `serieId`, `totalPrice` 0 y sin datos de cobro. Datos borrados, 0 `BLOCKED`, puerto libre |
| Cierre | `tsc --noEmit` sin errores; `test:unit` con `DATABASE_URL` inalcanzable 1443 de 1443 (60 archivos); semilla recargada y `npm test` con base 1981 de 1981 (89 archivos) |
| Límite de reversa | `git revert` del tramo: quita `nota`, `serieId` y `bloqueosFueraDelHorario` de las respuestas; el `Omit` provisorio de T1a deja de existir (sin él, `tsc` fallaría al revertir solo `vistaAdmin.ts`) |

### Archivos (aporte de T2b)

Modificados: `backend/src/modules/bookings/vistaAdmin.ts` (+5 -3: las 3 quitadas son el `Omit` provisorio de T1a), `backend/src/modules/admin/admin.service.ts` (+19 -6), `backend/tests/horariosCanchaRutas.test.ts` (+94 -2), `backend/tests/respuestasListaBlanca.test.ts` (+6), `backend/tests/bloqueoConsumidores.test.ts` (+34, archivo nuevo de T2a). Finales de línea conservados (todos LF).

### Tamaño

Unas 169 líneas contra las ~150-220 previstas; dentro del presupuesto de 400. 4.5 marcada.

### Desvíos y hallazgos

- Sin desvíos de diseño. `bloqueosFueraDelHorario` usa la misma regla `validarTurno` y el ahora del negocio (`horaDelNegocio`).
- La prueba del "bloqueo ya empezado" usa el martes con horario cerrado: con el horario de lunes no habría bloqueo fuera del horario salvo por la fecha, y lo que se prueba es que el filtro de futuro (`gt ahora`) lo excluye.
- El fixture `reservaCompleta` de `respuestasListaBlanca.test.ts` es una fila escrita a mano: sin `nota` y `serieId` las claves faltaban en el JSON (undefined), no por la vista.
- Runtime: `PUT /horarios` reemplaza los 7 días de la cancha, por eso se usó una cancha temporal y no una de la semilla.

### Siguiente

Commits del usuario: 1.13, 2.9, 3.11 y 4.7 (`feat(reservas): informar la nota y la serie del bloqueo y los bloqueos fuera del nuevo horario`). Después T3a1 (fase 5, pide antes 0.6 del orquestador).

## Tramo T3a1 (fase 5: 5.1 a 5.5 hechas, y 0.6; 5.6 es del usuario)

DTO del pedido de bloqueo (D9, RES-041). Archivos: `backend/src/modules/bookings/bloqueo.dto.ts` (nuevo, 114), `backend/tests/bloqueoDto.test.ts` (nuevo, 314) y `backend/src/modules/admin/admin.dto.ts` (+1 -1: `export` de `FORMATO_HORA`, decisión del usuario).

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | TRIANGULAR | REFACTOR |
|---|---|---|---|---|---|---|---|
| 5.1 | `tests/horariosDto.test.ts` | Unitaria | 23/23 | N/A (preparación sin RED propio) | 23 de 23 | N/A | N/A |
| 5.2 a 5.4 | `tests/bloqueoDto.test.ts` | Unitaria (esquema) | N/A (nuevo) | 41 de 49 fallos por aserción (8 pasaron por accidente con el esqueleto: cuerpos válidos que afirman `[]`) | 49 de 49 | 49 casos (válidos, forma, múltiplo de 15, tope de 200 elementos, nota, fin de la repetición, tope de 12 meses, varios errores a la vez) | Sin cambios necesarios |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm.cmd run test:unit -- tests/bloqueoDto.test.ts` 49 de 49 |
| Verificación en ejecución | N/A: DTO sin ruta todavía (la ruta llega en T3a2) |
| Cierre | `tsc --noEmit` sin errores; `test:unit` con `DATABASE_URL` inalcanzable 1492 de 1492 (61 archivos); `npm test` con base no se corrió (no toca la base) |
| Límite de reversa | Borrar `bloqueo.dto.ts` y `bloqueoDto.test.ts` y quitar el `export` de `FORMATO_HORA`; nada más depende de ellos hasta T3a2 |

### Tamaño

Unas 430 líneas (prueba 314, código 114 y 2 de `admin.dto.ts`; ~73 % pruebas) contra las ~200-280 previstas: pasa de 400. Consulta de tamaño pendiente (`size:exception` o partir: forma y múltiplo de 15 frente a nota y repetición). No se recortó nada.

### Desvíos y hallazgos

- `fecha`, `idCancha` y `hasta` informan "El pedido de bloqueo no es válido." (la spec lo pide en el campo que falla); D9 y 5.4 mencionaban `uuidSchema("La cancha")`, que da otro mensaje. Se usó `z.uuid(MENSAJE_PEDIDO)`.
- `fechaSchema` de `booking.dto.ts` no se reutilizó (sus mensajes son otros y no está exportado): el DTO tiene el suyo, con la misma regla de existencia (`esFechaExistente`) y un guardado para que una fecha mal formada no duplique el error.
- `hasta` anterior y `cantidad` inválida se informan en `repeticion.hasta` y `repeticion.cantidad` (la spec no fija el campo; el fin exclusivo, `NINGUNA` con fin y los 12 meses van en `repeticion`).
- 0.6 cerrada: el `superRefine` corre tras fallos de `regex`, `refine`, `min` y `max` y no corre ante un error de tipo (observado).
- Con más de 200 elementos y alguno mal formado se informan los dos errores (`turnos` y `turnos.N.campo`); la spec dice "antes de leer ningún dato" (eso se cumple: el 400 sale del DTO).

### Siguiente

Consulta de tamaño de T3a1; commit del usuario 5.6 (`feat(reservas): validar el pedido de bloqueo de turnos`); después T3a2 (fase 6, pide antes 0.7 del orquestador). Commits pendientes del usuario además: 1.13, 2.9, 3.11 y 4.7 si siguen sin hacer.

## Tramo T3a2 (fase 6: 6.1 a 6.9 hechas; 6.10 sin cerrar por tamaño; 6.11 es del orquestador y 6.12 del usuario). También 0.7

Vista previa y creación en lote del bloqueo de turnos (D9, D10; RES-041 a RES-043 y RES-007). Rutas `POST /bookings/admin/bloqueos/vista-previa` y `POST /bookings/admin/bloqueos`, registradas antes de las `/admin/:id/...`.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | TRIANGULAR | REFACTOR |
|---|---|---|---|---|---|---|---|
| 6.1 a 6.3 | `tests/bloqueoRutas.test.ts` (vista previa) | Integración (base) | N/A (nuevo) | 12 de 14 fallos (el esqueleto devuelve 0); 2 pasan por accidente (401 y 403, 400 del DTO sin consultar canchas) | 14 de 14 | Todo libre sin escribir, semanal con reserva, bloqueo, día cerrado, ya iniciado, PENDING vencida sin pasar a EXPIRED, reserva de 90 minutos, precedencias, sin libres, orden, tope (200, 201 y 180 con 28 inexistentes), 404, 400 inactiva | Sin cambios necesarios |
| 6.4, 6.5 y 6.9 | `tests/bloqueoRutas.test.ts` (creación) | Integración (base) | 14/14 previas | 21 de 38 fallos (el esqueleto no crea nada); pasan por accidente 401 y 403, la nota oculta al jugador y el simultáneo con reserva de jugador | 38 de 38 | Suelto con nota, rectángulo 2x3, semanal, diaria, reserva omitida e intacta, seña pagada sin tocar Mercado Pago, invitado entre vista previa y creación, todo ocupado, ya iniciado, día cerrado, madrugada, PENDING vencida (EXPIRED), 404 y 400, nota vacía | `clasificarCancha` común a vista previa y creación |
| 6.6 | `tests/bloqueoRutas.test.ts` (concurrencia) | Integración (base) | N/A | 2 de 3 fallos (mismo turno y mismas canchas); el de jugador pasa por accidente | 3 de 3, 3 corridas seguidas | 5 fechas distintas y 5 jugadores distintos | Sin cambios necesarios |
| 6.7 | `tests/bloqueoRutas.test.ts` (atomicidad y EXCLUDE) | Integración (base, con doble) | N/A | 4 de 4 fallos | 4 de 4 | Error inesperado, `ConflictError` una vez por reserva y por bloqueo, y dos veces | Sin cambios necesarios |
| 6.8 | `tests/bloqueoRutas.test.ts` (vías de reserva) | Integración (base) | N/A | 1 de 1 fallo (el turno seguía libre porque `crear` no creaba) | 1 de 1 | Jugador, invitado y dueño sobre el turno bloqueado; contiguos y otra cancha | Sin cambios necesarios |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npx.cmd vitest run --project db tests/bloqueoRutas.test.ts` 38 de 38 (3 corridas seguidas sin intermitencias) |
| Verificación en ejecución | Pendiente: 6.11 es del orquestador (curl contra el backend en 3101) |
| Cierre | `tsc --noEmit` sin errores; `test:unit` con `DATABASE_URL` inalcanzable 1492 de 1492 (61 archivos); semilla recargada y `npm test` con base 2068 de 2068 (91 archivos, ninguna omitida) |
| Límite de reversa | `git revert` del tramo (rutas, servicio, controlador y su prueba); antes, `DELETE FROM bookings WHERE status = 'BLOCKED'` |

### Archivos

Nuevos: `backend/src/modules/bookings/bloqueo.service.ts` (270), `backend/src/modules/bookings/bloqueo.controller.ts` (37), `backend/tests/bloqueoRutas.test.ts` (891).
Modificados: `backend/src/modules/bookings/booking.routes.ts` (+5), `backend/tests/clasificacion/archivosConBase.ts` (+1). Todo en LF.

### Tamaño

Unas 1.204 líneas (pruebas 891 + 1, código 270 + 37 + 5; ~74 % pruebas) contra las ~380-450 previstas: pasa de 400. Se detuvo el cierre (6.10 sin marcar) y se consulta. El corte previsto de 6.3 (vista previa frente a creación) no alcanza: vista previa ~560 (prueba ~390, servicio ~150, controlador y ruta ~20) y creación ~640 (prueba ~500 y servicio ~120). Opciones: `size:exception` (una unidad cohesiva, casi todo pruebas) o el corte de 6.3, que dejaría igualmente dos commits sobre 400. No se recortó nada.

### Desvíos y hallazgos

- 6.2: reserva y bloqueo sobre el mismo turno no se puede armar contra la base (`bookings_sin_solapamiento` lo impide); esa precedencia queda cubierta por la prueba pura 2.4. El caso de 26 inexistentes se probó con `DIARIA` de 52 días y 7 sábados cerrados (180 y 28).
- `createMany` con `id` explícito y `totalPrice: 0` en `Decimal` funciona contra Prisma 5.22 (respaldo de 0.7, observado en 6.5 y 6.9). `createManyAndReturn` no se usa.
- El doble de `conBloqueoDeCancha` es `vi.spyOn` sobre el módulo, con la función real capturada antes: el servicio la importa por nombre y el espía alcanza.
- Tras el reintento fallido, los turnos libres de la cancha se informan `OCUPADO_POR_RESERVA` (motivo por defecto de D10); lo que ocupe el turno y aparezca al releer sale con su motivo normal.
- `verificarTope` expande el pedido una vez para contar y `clasificarCancha` lo vuelve a expandir por cancha (el horario se relee bajo el bloqueo en la creación); costo irrelevante con el tope de 200.
- Un `Python` con `open(...)` en Windows dejó CRLF en tres archivos; se normalizaron a LF (los nuevos y `booking.routes.ts`, que era LF).
- Duda 8 sigue como estaba (D8 manda).

### Siguiente

Consulta de tamaño de T3a2; 6.11 (orquestador, curl en 3101) y 6.12 (commit del usuario: `feat(reservas): crear bloqueos de turnos en lote con vista previa`). Después T3b (fase 7).

### 6.11 Verificación en ejecución (2026-12-18)

Backend en 3101 contra `reservas_prueba` (semilla recargada, política `EN_EL_LUGAR` y un negocio ajeno con una cancha solo para la prueba). Todos los casos pasaron: suelto 201 con fila `BLOCKED`; rectángulo 2x3 201 con 6 filas; semanal con reserva ocupada 201 con 3 creados y el 09/04 omitido `OCUPADO_POR_RESERVA` (reserva intacta); todo ocupado 200; 400 por 201 elementos, por 200 turnos reales y por 12 meses; 404 con cancha ajena (también en vista previa); concurrencia: 201 y 200 con `OCUPADO_POR_BLOQUEO`, una sola fila; disponibilidad con `isAvailable: false` sin nota; jugador 409. Datos borrados (semilla recargada) y proceso detenido por PID.

Observaciones: con 201 elementos duplicados el 400 trae dos errores (tope y "no es válido" por la repetición); con 201 únicos, uno solo. El tope de 200 turnos reales responde con `AppError` (detail "El pedido no puede superar los 200 turnos.") y no con la lista `errors[]`.

## T3b, liberación por turno y por serie (2026-12-18, fase 7)

Modo: Strict TDD. Tareas 7.1 a 7.5 hechas; 7.6 con verificación hecha y sin marcar (tamaño); 7.7 es del orquestador y 7.8 del usuario.

| Tarea | Prueba | Capa | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|
| 7.2, 7.3 | `backend/tests/bloqueoLiberacion.test.ts` | Integración (con base) | 10 de 12 fallaban contra los esqueletos | 12 de 12 | turno suelto, serie semanal, serie de 2 canchas y 2 horas, sin serie, empezado, igual al ahora, 404 triple, 400, log, CAN-021, FK de pagos | `liberarBajoBloqueo` y `borrar` compartidos |
| 7.4 | idem | idem | idem | `buscarBloqueoPropio` | ajeno, inexistente y reserva dan el mismo 404 | no hizo falta |
| 7.5 | idem | idem | idem | `liberar` y `liberarSerie` | idem | idem |

Verificación: `tsc --noEmit` sin errores; `test:unit` 1492 de 1492 (61 archivos); `npm test` con base 2080 de 2080 (92 archivos), semilla recargada.

Archivos: nuevo `backend/tests/bloqueoLiberacion.test.ts` (415); modificados `bloqueo.service.ts` (+80), `bloqueo.controller.ts` (+35), `pertenencia.ts` (+20), `booking.routes.ts` (+2), `archivosConBase.ts` (+1). Tamaño ~553 líneas (pruebas ~75 %) contra ~220-300 previstas: `size:exception` a consultar.

Desvíos: ninguno de diseño. El log de la serie dice `liberó N bloqueos de la serie <serieId> desde <id>` y, sin serie, `liberó N bloqueos (sin serie) <id>`. Las pruebas no dependen de detalles de Zod (solo el campo `id` en `errors[]`). Pendiente del orquestador: 7.7 (curl en 3101, 404, 409 con bloqueo pasado por SQL, 400, log `[BLOQUEO]`).

### 7.7 Verificación en ejecución (2026-12-18)

Backend en 3101 contra `reservas_prueba` (semilla recargada, política `EN_EL_LUGAR`, un negocio ajeno con cancha y un bloqueo, un bloqueo pasado y una reserva `CONFIRMED` cargados por SQL). Todos los casos pasaron:

- `POST /bookings/admin/bloqueos` semanal x4 desde 12/02: 201, 4 filas `BLOCKED` con el mismo `serieId`.
- `DELETE /bloqueos/:id` sobre el del 05/03: 200 `{"liberados":1}`; quedan 12/02, 19/02 y 26/02.
- `DELETE /bloqueos/:id/serie` desde el del 19/02: 200 `{"liberados":2}`; el del 12/02 se conserva.
- 404 "Bloqueo no encontrado." con el mismo cuerpo (salvo `instance`) para bloqueo de otro negocio, UUID inexistente e id de una reserva (también por `/serie`); la reserva y el bloqueo ajeno siguen intactos.
- 409 "El turno ya empezó y no se puede liberar." por turno y por serie con un bloqueo pasado cargado por SQL; la fila se conserva.
- 400 con `errors[].field = "id"` para `abc`; 401 sin token.
- Log `[BLOQUEO]` en la salida: "liberó el bloqueo <id> (1)" y "liberó 2 bloqueos de la serie <serieId> desde <id>" con el id del dueño.
- El jugador reservó el turno liberado del 19/02 a las 20:00: 201 `CONFIRMED`.

Observación: la creación no registra `[BLOQUEO]` en esta corrida (solo se pidió el log de la liberación). Datos borrados (semilla recargada, 0 reservas) y proceso detenido por PID (puerto 3101 sin escucha).

## T4, celda "Bloqueado", detalle y liberación (2026-12-18, fase 8)

Modo: estándar (frontend sin pruebas hasta `calidad-ci`). Tareas 8.1 a 8.8 hechas; 8.9 y 8.10 son del orquestador y 8.11 del usuario.

| Evidencia | Valor |
|---|---|
| Comando de verificación | `npm.cmd run lint` sin errores; `npm.cmd run build` (`tsc -b && vite build`) correcto sin `VITE_API_URL` (1915 módulos) |
| Arnés en ejecución | N/A en este turno: el guion G1 (8.10) lo corre el orquestador con los datos de 8.9; no se levantó backend ni se tocó ninguna base |
| Límite de reversa | `git revert` del tramo: quita `CeldaBloqueoGrilla.tsx`, `DetalleBloqueo.tsx`, los tipos nuevos, la variante `bloqueo` de la grilla y el cableado de `AdminDashboard.tsx`; el ensanche de `BookingStatus` a `EstadoAgenda` en `cobroPanel.ts` y `CobroReserva.tsx` es inocuo por sí solo |

Archivos: nuevos `frontend/src/components/CeldaBloqueoGrilla.tsx` (52) y `DetalleBloqueo.tsx` (159); modificados `types/index.ts` (+56), `utils/grillaDelDia.ts` (+9 -4), `utils/cobroPanel.ts` (6 líneas), `components/CobroReserva.tsx` (2 líneas) y `pages/AdminDashboard.tsx` (+102 -8). Tamaño ~406 líneas (agregadas más borradas): al límite de 400, sin partir.

Menciones de `BookingStatus` (8.1, con 0.11 c): cambian a `EstadoAgenda` `AdminDashboard.tsx` (`AdminBooking`, `ETIQUETAS_ESTADO`, `CLASES_ESTADO`, `sePuedeCancelar`), `utils/cobroPanel.ts` (4 funciones) y `components/CobroReserva.tsx` (prop `estado`, no estaba en la lista de 0.11 pero recibe `AdminBooking.status`). No cambian: `types/index.ts` (la definición), `MyBookingsPage.tsx` y `ReservaInvitadoPage.tsx` (vistas del jugador y del invitado, RES-045).

Desvíos: (1) `CobroReserva.tsx` también pasa a `EstadoAgenda` (lo exigía `tsc`, porque recibe `AdminBooking.status`); (2) `DetalleBloqueo` recibe `onLiberar` que devuelve el mensaje de error o `null`, y el contenedor resuelve el 404 (aviso, cierre y recarga) como pide D16; (3) los textos de confirmación del turno suelto ("Se libera este turno.") no estaban en la spec; la de la serie es la literal. Decisión: la región `role="status"` del aviso queda siempre montada, para que el lector de pantalla anuncie el texto al aparecer.

Pendiente del orquestador: 8.9 (datos) y 8.10 (G1). Sin verificar en navegador: foco y `Esc` del detalle, contraste del texto violeta, escala de grises y las medidas de fila de 113 px.

### 8.9 y 8.10 Verificación en el navegador (2026-12-18, orquestador)

Entorno: backend `tsx src/server.ts` en 3101 (`FRONTEND_URL=http://localhost:5190`) y `vite dev --port 5190 --bypass-lock` con `VITE_API_URL` a 3101, contra `reservas_prueba` (migrate deploy sin pendientes y semilla); chrome-devtools a 1400 px y a 375 px (`emulate` táctil). Datos sobre la semilla (negocio `principal`, sin el prefijo `b10c4000-`): bloqueos y series creados por la API (`POST /bookings/admin/bloqueos`: serie semanal de 4 con nota en la cancha 1 a las 18:00, serie semanal de 4 sin nota en la cancha 2 a las 20:00, sueltos con nota de 200 caracteres, sin nota, y dos con nota corta), y por SQL: reserva `CONFIRMED` en las canchas 1 y 3, bloqueo de 90 minutos (12:00 a 13:30) sobre turnos de 60, bloqueo ya iniciado (18/12 02:00 a 03:00; hora del negocio 02:30), cancha 3 inactiva con un bloqueo y una reserva, y apertura de la cancha 1 los viernes a las 00:00 para que existiera la fila. 8.9 queda SIN marcar: no se armó el juego completo (sin canchas de 90 minutos, sin viernes 18:00 a 01:00 y sin las 12 canchas de G3 y G5; esos datos faltan para G3, G5 y parte de G2).

Resultado G1, por punto (todo correcto salvo lo anotado como observación):

- Celda "Bloqueado": candado, "Bloqueado" y nota en una línea con puntos suspensivos (`truncate`) y `title` con el texto completo en el `<span>` de la nota (no en el botón); borde `4px double` violeta; ícono de repetir con `aria-label="Parte de una serie"` solo en las series; sin nombre, teléfono, precio, enlace de WhatsApp ni botones de reserva (los 8 botones "Bloqueado" no los traen; los de reserva siguen intactos).
- Filas: `tr` de 113 px (mínimo y máximo 113 en 15 filas y en 23 filas); celdas de 96 px; celda "En curso" de 96 px bajo el bloqueo de 90 minutos. A 375 px: filas 113/113, celda 184x96, sin desborde horizontal del documento (scroll propio de la grilla).
- Columna "Inactiva": muestra su bloqueo (12:00 "Mantenimiento") y su reserva con las acciones de siempre.
- Escala de grises (`filter: grayscale(1)`): bloqueo (relleno oscuro, borde doble blanco, candado), reserva (borde simple redondeado, texto y acciones), "Libre" (borde punteado) y "Fuera de horario" (rayas diagonales) se distinguen sin color.
- Contraste (calculado en la página): título 14,51:1, nota 12,41:1, borde del bloqueo contra el fondo 3,13:1.
- Detalle: foco inicial en "Cerrar"; `Esc` cierra y el foco vuelve a la celda del bloqueo (probado con el iniciado y con el de serie). Sin serie solo aparece "Liberar turno"; con serie, también "Liberar esta y las siguientes de la serie". "Volver" restituye el botón. A 375 px la ventana cabe y la de 90 minutos dice "12:00 a 13:30 hs".
- Liberar turno: confirmación "Se libera este turno."; `DELETE /bookings/admin/bloqueos/:id` 200; aviso "Se liberó 1 turno."; ventana cerrada y recarga (`GET /bookings/admin/daily`): la celda pasó a "Libre".
- Liberar serie: confirmación literal "Se liberan este turno y los siguientes de la serie en la misma cancha y a la misma hora. Los anteriores se conservan."; `DELETE .../:id/serie` 200; aviso "Se liberaron 4 turnos."; en la base quedaron 0 filas de esa serie y las 4 de la otra serie intactas.
- Bloqueo ya iniciado: ventana sin botones de liberar y con "Este turno ya empezó y no se puede liberar." (ADM-051).
- 404 forzado: con la ventana abierta se borró el bloqueo por SQL (no desde otra pestaña); "Liberar turno" y "Confirmar" respondieron 404: ventana cerrada, aviso "Bloqueo no encontrado." (`role="status"`) y recarga con la celda ya "Libre".
- Consola: sin errores propios; solo el "Failed to load resource 404" esperado del paso anterior y un aviso de Chrome "A form field element should have an id or name attribute" (count 1).

Observaciones (no bloquean G1; no se arreglaron):
1. Tras "Volver" en la confirmación el foco queda en `body` (el botón "Liberar turno" se vuelve a montar y no recibe el foco): menor, accesibilidad.
2. El `aria-label` del botón de la celda no menciona la serie (el ícono tiene su propio `aria-label`, pero el nombre del botón lo reemplaza): un lector de pantalla no anuncia "Parte de una serie" en la celda; sí en el detalle.
3. Preexistente: en la columna del horario "08:00 hs" y "09:00 hs" se parten en dos líneas en 1400 px y "10:00 hs" no.
4. Hallazgo de datos, no de código: al abrir la cancha 1 el viernes a las 00:00 por SQL, la vista del jugador ofrece los turnos de madrugada (esperado).

Limpieza: semilla recargada (0 reservas, cancha 3 activa, cancha 1 abre a las 08:00 los viernes); procesos detenidos por PID (backend 2244, vite 28300 y sus envoltorios 20424 y 12960); puertos 3101 y 5190 libres; el Vite del usuario en 5173 y las dos bases de Docker no se tocaron (la de desarrollo, 5433, nunca). Capturas en `%TEMP%` (`g1_1400.png`, `g1_a.png`, `g1_gray.png`, `g1_gray2.png`, `g1_dlg.png`, `g1_375*.png`).

- Corrección de accesibilidad de T4 (guion G1), sin commitear: `DetalleBloqueo.tsx` devuelve el foco al botón que abrió la confirmación al pulsar "Volver" (refs y un efecto sin setState).
- `CeldaBloqueoGrilla.tsx`: el `aria-label` del botón incluye "Parte de una serie" cuando hay `serieId` y el ícono queda `aria-hidden`.
- Verificado con `npm.cmd run lint` y `npm.cmd run build` en `frontend/` (sin errores).

## T5a1 (fase 9): modo "Bloquear turnos", clic y teclado

Modo: Standard (frontend sin pruebas automáticas, por configuración del proyecto). Tareas 9.1 a 9.6 hechas; 9.7 (guion G2, orquestador) y 9.8 (commit, usuario) pendientes.

| Archivo | Acción | Qué se hizo |
|---|---|---|
| `frontend/src/utils/seleccionGrilla.ts` | Nuevo (131 líneas) | Tipos, `rectanguloEntre`, `esSeleccionable`, `rectanguloDeLaSeleccion`, `marcaDeCelda`, `turnosDelRectangulo`, `textoDeCantidad`, `elegirCelda` y `moverSobre`; puro, sin DOM |
| `frontend/src/components/CeldaLibreSeleccionable.tsx` | Nuevo (49 líneas) | Botón de la celda "Libre" en el modo: `aria-pressed`, nombre "Libre, cancha, HH:MM hs", `data-fila`, `data-columna`, anillo y check si está incluida |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado (+128 / -4) | Estado `modoBloqueo` y `seleccion`, botón "Bloquear turnos" (`aria-pressed`, `Lock`, insignia "Activo"), indicación de uso y región `aria-live`, `inert` en el `td` de lo que no es "Libre", atenuado de las omitidas, `Esc` en un efecto, descarte al cambiar fecha o pestaña |

Evidencia de trabajo:
- Comando: `npm.cmd run lint` y `npm.cmd run build` en `frontend/` (sin `VITE_API_URL`): lint sin errores; `tsc -b && vite build` correcto (1917 módulos).
- Escenario de ejecución: N/A en este tramo (lo corre el orquestador en el guion G2, 9.7).
- Reversión: borrar los dos archivos nuevos y revertir `AdminDashboard.tsx`.
- Líneas del tramo: unas 312 agregadas y 4 quitadas (dentro del presupuesto de 400).

Decisiones y desvíos:
- `inert` va en el `td` de la celda (no en un contenedor interno): no cambia el árbol del modo inactivo (`inert={false}` no se dibuja).
- `Esc`: se siguió la spec (ADM-048: con selección solo la cancela y deja el modo activo; la segunda vez lo desactiva). El texto de 9.5 ("la cancela y deja el modo") es ambiguo.
- Entrar al modo cierra los detalles abiertos y limpia el aviso; cada elección de celda reemplaza el aviso del panel.
- Sin la barra flotante (T5b): el modo selecciona, resalta y anuncia la cantidad, pero no confirma (estado intermedio aceptado).
- Guion G2 para el orquestador: ver 9.7 en `tasks.md`.

### T5a1: verificación G2 en el navegador (2026-12-18, orquestador)

Entorno: igual que G1 (backend `tsx src/server.ts` en 3101 contra `reservas_prueba` tras `migrate deploy` y semilla; `vite --port 5190 --bypass-lock`; chrome-devtools, Chromium 159, a 1400 px y a 375 px táctil). Datos (viernes 18/12, hora del negocio ~02:40 al empezar; por la API): cancha 1 abre el viernes de 18:00 a 01:00 (60 min), cancha 2 de 00:00 a 23:30 con turnos de 90 minutos, cancha 3 de 00:00 a 23:00 (60 min; así hay turnos "Libre" ya iniciados), una reserva `CONFIRMED` a las 10:00 y un bloqueo "Mantenimiento" a las 12:00 en la cancha 3. Con esto se cubren también los datos que 8.9 pedía y G1 no cargó (viernes con cierre pasada la medianoche y turnos de 90 minutos); 8.9 sigue sin marcar porque faltan las 12 canchas de G3 y G5 y el prefijo `b10c4000-`.

Resultado por punto (correcto salvo lo anotado):

- Botón: "Bloquear turnos" con `aria-pressed="false"` y, al activarlo, `aria-pressed="true"` e insignia de texto "Activo" (el nombre accesible lo da el texto; sin `aria-label`). Indicación de uso presente: "Elige turnos libres: arrastra sobre la grilla o haz clic en el inicio y luego en el final."
- Solo teclado: `Tab` desde el botón salta lo inerte y llega al primer "Libre" seleccionable ("Libre, Cancha 2 - Fútbol 7 Descubierta, 03:00 hs"); `Enter` fija el inicio (región `aria-live="polite"`: "1 turno seleccionado"); al mover el foco con `Tab` el rectángulo se actualiza ("3 turnos seleccionados", con `aria-pressed="true"` en las incluidas); `Enter` en el final completa y deja el anuncio; mover el foco después no cambia la selección completa.
- Shift+clic: con el inicio fijado completa (c3 15:00 a 18:00 = "4 turnos seleccionados"); con la selección vacía, Shift+clic equivale a un clic de inicio ("1 turno seleccionado"). La misma celda dos veces (inicio y final) da "1 turno seleccionado".
- Rectángulo con omitidas: de c3 09:00 a 13:00 quedan 3 incluidas y la reserva (10:00) y el bloqueo (12:00) atenuados (`opacity-40`) e inertes; en el de c2 03:00 a c3 04:00, la celda "Fuera de horario" intermedia atenuada. Las incluidas llevan anillo e ícono `Check`.
- `Esc`: con selección la cancela y el modo sigue activo (`aria-pressed="true"`, 0 incluidas, 37 seleccionables); la segunda lo desactiva (grilla de vuelta sin botones ni `inert`, indicación oculta). Con "Cargar Turno Manual" abierto (div superpuesto, no `<dialog>`), `Esc` no toca la selección ni el modo; al cerrarlo con "Cancelar", el siguiente `Esc` sí cancela la selección.
- Cambio de fecha (ArrowUp en el campo de fecha) y de pestaña (Canchas y vuelta a Grilla): el modo, la selección y la indicación se descartan.
- Inerte dentro del modo: 51 `td` con `inert` (reserva, bloqueo, "En curso", "Fuera de horario"); no aparecen en el árbol de accesibilidad ni reciben `Tab` ni clics (`elementFromPoint` sobre el bloqueo devuelve la tabla). Al salir, `inert` = 0 y el clic sobre el bloqueo abre "Detalle del bloqueo de Cancha 3 - Pádel Panorámica".
- Turnos ya iniciados (hora del negocio 02:40): los "Libre" de c3 a las 00:00, 01:00 y 02:00 y de c2 a las 00:00 y 01:30 (5) se ven como "Libre" pero no son botones; el primer seleccionable es el de las 03:00.
- Modo inactivo sin cambios: el `outerHTML` de la tabla antes de entrar, después de entrar y salir con `Esc` y después de entrar y salir con el botón es idéntico (49.110 caracteres, 31 filas de 113 px, 0 `[inert]`); también a 375 px (ida y vuelta idéntica; filas de 113 px, celdas de 96 px). No se comparó byte a byte con el DOM del guion G1 (no se guardó).
- `inert`: `'inert' in HTMLElement.prototype` es verdadero y se comporta como se espera en el Chromium del navegador (Chrome 159).
- 375 px táctil: sin desborde horizontal del documento con el modo activo; el botón envuelve su texto en dos líneas ("Bloquear turnos" + insignia) y mide 58 px de alto; la selección por clic funciona ("4 turnos seleccionados", visible en pantalla bajo la indicación).
- Consola: sin errores; solo avisos de Chrome sobre campos de formulario sin `id`/`name` o sin etiqueta (preexistentes).

No verificado / observaciones (no se arregló nada):

1. "No hay turnos libres en la selección." NO se pudo provocar desde la interfaz: el inicio y el final se eligen siempre sobre botones seleccionables, y ambos pertenecen al rectángulo, que nunca queda vacío (la rama `cantidadDeTurnos(...) === 0` de `elegirCelda` solo se alcanzaría si el reloj hace no seleccionable una celda entre los dos clics y esa celda ya no es un botón). Es una rama prácticamente inalcanzable; no se probó el texto en pantalla.
2. Al salir del modo con `Esc` estando el foco en una celda de la grilla, el foco cae en `body` (la celda se desmonta); con el foco en el botón se conserva. Menor, accesibilidad.
3. "Cargar Turno Manual" sigue abierto dentro del modo y su modal no cierra con `Esc` (preexistente); no es un `<dialog>`, por lo que la guarda de `Esc` lo reconoce por otro medio (el comportamiento observado es el correcto).
4. El anuncio de la región `aria-live` tras el primer clic del inicio es "1 turno seleccionado" (cuenta el inicio como una celda); coherente con el modo de teclado.
5. Los puntos de arrastre, la barra flotante y la confirmación pertenecen a T5a2 y T5b y no se probaron.

Limpieza: semilla recargada (0 reservas, 0 horarios distintos de los por defecto); procesos detenidos por PID (backend 18580 y vite 3252 con sus árboles); puertos 3101 y 5190 sin oyentes; el Vite del usuario en 5173 y las bases de Docker no se tocaron (la de desarrollo, 5433, nunca).

## T5a2 (fase 10): arrastre con captura de puntero y desplazamiento automático (2026-12-18)

Hechas 10.1 a 10.6; 10.7 (guion G3) es del orquestador y 10.8 del usuario. Sin commitear.

- **Archivos:** `frontend/src/hooks/useArrastreSeleccion.ts` (nuevo, 220 líneas), `frontend/src/pages/AdminDashboard.tsx` (+27/-2) y `frontend/src/components/CeldaLibreSeleccionable.tsx` (+1/-1: `touch-none select-none`). Total ~250 líneas (previstas 200-280).
- **Decisión del apply (10.1):** el hook va en la carpeta nueva `frontend/src/hooks/` (no existía ninguna).
- **Diseño:** el hook recibe `contenedorRef`, `activo` y los callbacks `alCambiarCelda(inicio, actual)`, `alCompletar(inicio, fin)`, `alClic(punto)` y `alCancelar()`; devuelve los manejadores `onPointerDown/Move/Up/Cancel`, `onLostPointerCapture` y `onClickCapture`, que `AdminDashboard` esparce sobre el contenedor con scroll solo con `modoBloqueo`. Los callbacks se guardan en un `ref` actualizado en un efecto; posiciones y velocidades en `ref`s; el bucle `requestAnimationFrame` se corta en `pointerup`, `pointercancel`, pérdida de captura, al salir del modo y al desmontar.
- **Clic tras la captura:** con el puntero capturado por el contenedor el `click` no llega al botón, así que `pointerup` sin salir de la celda inicial llama a `alClic` (mismo `elegirPunto` de T5a1). Para no contarlo dos veces si algún navegador igual lo envía al botón, `onClickCapture` descarta el `click` con `detail > 0` que sigue a un `pointerup` ya resuelto; el de teclado (`detail` 0) pasa y sigue funcionando.
- **Desplazamiento automático:** franja de 48 px, `VELOCIDAD_MAXIMA` 18 px por cuadro, dos ejes; el área excluye el `thead` fijo, la primera columna y las barras de desplazamiento. Solo arranca tras mover el puntero más de 6 px desde el punto de partida (un clic cerca del borde no desplaza). Cada cuadro hace `scrollBy` y vuelve a resolver la celda bajo el puntero.
- **Fin del gesto:** si el puntero suelta sobre una celda no seleccionable se conserva la última celda seleccionable (solo los botones llevan `data-fila`). Un rectángulo sin turnos libres vuelve a `vacia` con "No hay turnos libres en la selección." (acá sí es alcanzable). `pointercancel` o pérdida de captura tras salir de la celda inicial dejan la selección `vacia`.
- **Verificación:** `npm.cmd run lint` sin errores ni avisos (incluido `react-hooks`) y `npm.cmd run build` correcto, sin `VITE_API_URL`. Cero `any`. No se levantó backend ni se tocó ninguna base.
- **Pendiente para el orquestador (G3, 10.7):** arrastre con ratón sobre celdas "Libre" selecciona y no desplaza; táctil emulado a 375 px (el arrastre desde una celda "Libre" no desplaza; desde el horario, el encabezado o una reserva sí); desplazamiento automático en los dos ejes cerca de los bordes y que se detiene al soltar, al alejarse y al cancelar; sin desplazamiento fuera de un arrastre; encabezados fijos; consola sin errores; con el modo inactivo la grilla no cambia. Verificar en especial que el clic simple y el Shift+clic no se cuenten dos veces y que el teclado siga igual.

### T5a2: verificación G3 en el navegador (2026-12-18, orquestador)

Entorno: backend `tsx src/server.ts` en 3101 y `vite --port 5190 --bypass-lock` contra `reservas_prueba` (migrate deploy sin pendientes y semilla). Nota: `VITE_API_URL` debe terminar en `/api/v1` (con `http://localhost:3101` a secas todo da 404). Datos por SQL (prefijo `b10c4000-`): 9 canchas "G3 Cancha 4" a "G3 Cancha 12" (turnos de 60 y de 90 minutos, tres con viernes 16:00 a 01:00), cancha 2 con turnos de 90 minutos y cancha 1 con el viernes de 18:00 a 01:00 (UPDATE sobre los horarios de la semilla), un bloqueo, una reserva y un bloqueo en el día (18/12), y horarios de 5 minutos para G3 Cancha 5. 8.9 queda SIN marcar: no se cargó el juego completo (negocio de prueba, cancha inactiva, series, bloqueo de 90 sobre turnos de 60, bloqueo iniciado); G1 y G2 usaron sus propios subconjuntos y cada corrida limpió el suyo. Sentencia de limpieza usada: `delete from bookings where id::text like 'b10c4000-%'; delete from courts where id::text like 'b10c4000-%';` y semilla recargada.

Método: el ratón real se probó con la herramienta `drag` (selecciona, pero ella misma desplaza el elemento a la vista, así que no sirve para probar "no desplaza") y con `click`. El resto (desplazamiento y autoscroll) con PointerEvents sintéticos sobre el contenedor, con `setPointerCapture` anulado en la página de prueba (los eventos sintéticos no tienen puntero activo). Las herramientas no pueden producir un gesto táctil real con scroll nativo.

Resultado por punto:
- Ratón real: `drag` de c2 08:00 a c2 11:00 deja "3 turnos seleccionados" (anuncio `aria-live`). Con eventos sintéticos, arrastre entre celdas visibles: 2 turnos seleccionados y `scrollLeft`/`scrollTop` y scroll de la página sin cambios durante y después.
- Clic simple (herramienta `click`, ratón real): inicio "1 turno seleccionado"; segundo clic en otra celda de la columna: "3 turnos seleccionados" (no se cuenta dos veces). Clic sintético (pointerdown/up más `click` nativo con detail 1) con `shiftKey`: inicio y luego rectángulo (1 y 3 turnos): sin doble conteo. Teclado: `Enter` en la celda fija el inicio, `Tab` mueve el rectángulo ("2 turnos seleccionados") y `Enter` completa: igual que en G2.
- Soltar sobre una celda no seleccionable ("Fuera de horario", inerte): conserva la última seleccionable (c2 y c3 08:00, "2 turnos seleccionados").
- Táctil emulado a 375x800 (`emulate` con `mobile,touch`): `touch-action` calculado `none` en las celdas "Libre" (clases `touch-none select-none`) y `auto` en el contenedor, el encabezado, la columna del horario, las celdas inertes, la reserva y el bloqueo; así el navegador desplaza con el dedo salvo sobre una celda "Libre". NO se probó el gesto real con dedo (límite de las herramientas). Sin desborde horizontal del documento (375 de 375).
- Autoscroll con PointerEvents sintéticos: proporcional a la cercanía del borde. Horizontal, en 400 ms: a 5 px del borde +496 px, a 20 px +319, a 40 px +195. Vertical: a 5 px +448 y +480, a 40 px +168. Diagonal: ambos ejes (+128, +128). Se detiene al soltar (`pointerup`), al alejarse (a 20 px del punto de partida tras 150 ms en la franja: 304 px antes y 0 después) y con `pointercancel` (0 después; la selección queda vacía porque ya había salido de la celda inicial). Sin arrastre (`pointermove` junto al borde sin `pointerdown`) y con el modo inactivo: scroll sin cambios y sin selección.
- Con el modo inactivo la grilla no cambia: `outerHTML` de la tabla idéntico (208.568 caracteres) antes de entrar y después de entrar y salir; 0 `td[inert]`.
- Encabezado y columna del horario: `position: sticky`, fondo opaco (`oklch(0.208 0.042 265.755)`) y `z-index` 30, 20 y 10.
- Consola (a 375 px, tras la última carga): sin errores ni avisos. No se midió rendimiento ni se grabó traza; no hubo saltos ni bucles visibles.

No verificado / observaciones (no se arregló nada):
1. "No hay turnos libres en la selección." NO se pudo provocar. El inicio siempre es un botón seleccionable. Con `ahoraNegocio` calculado al renderizar, un reloj que pasa durante el gesto no cambia el rectángulo hasta un re-render: probado con una celda cuyo inicio pasó durante el gesto (clic en `G3 Cancha 4 03:00`, 3 s después de las 03:00): quedó "1 turno seleccionado" (la celda iniciada se acepta si no hubo re-render). No se probó el caso con re-render.
2. Una vez, al soltar sobre una celda inerte tras arrastrar con la selección anterior vacía, el rectángulo se amplió de forma transitoria (a 6 turnos, hasta G3 Cancha 11 y la fila de las 09:00) y al soltar volvió a 2; no se repitió con selección previa. Sospecho que es la herramienta: `CeldaLibreSeleccionable` llama `onMover` con `onPointerEnter` y `onFocus`, y el cursor físico real, que no está capturado, puede disparar `pointerenter` sobre otras celdas al re-renderizar. Sin confirmar; con captura real no debería ocurrir.
3. Mover el desplazamiento de la página: con 375 px la grilla mide hasta 766 px de alto y su borde inferior queda fuera de la ventana (800 px) hasta que se desplaza la página; la franja inferior del autoscroll solo se alcanza con la página desplazada. Menor.
4. Menor, de las pruebas con herramienta: tras `Escape` con el foco en una celda el foco cae en `body` (ya anotado en G2).

Limpieza: datos `b10c4000-` borrados y semilla recargada (3 canchas, 0 reservas, sin horarios distintos de los de la semilla); detenidos por PID el backend (12104) y vite (6576, con su árbol); puertos 3101 y 5190 libres; no se tocaron el Vite del usuario en 5173 ni la base de desarrollo (5433).

## T5b (fase 11): barra flotante, vista previa, confirmación y aviso del editor (2026-12-18)

Modo: Standard (frontend sin pruebas automáticas). Hechas 11.1 a 11.8; 11.9 (guion G4, orquestador) y 11.10 (commit, usuario) pendientes. 0.10 sin marcar (se cubre con G4 a 375 px y G5). Sin commitear.

| Archivo | Acción | Qué se hizo |
|---|---|---|
| `frontend/src/components/BarraBloqueo.tsx` | Nuevo (310 líneas) | Barra `position: fixed` (`z-40`, máx. 48 rem, ancho completo y `safe-area-inset-bottom` en pantallas angostas), `role="region"`; nota con contador, repetición, fin ("Hasta una fecha" con `CampoFecha` o "Cantidad de veces"), vista previa, confirmación y "Cancelar" |
| `frontend/src/utils/seleccionGrilla.ts` | Modificado (+49) | `textoDeOmitido`, `textoDeBotonBloquear`, `textoDeVistaPrevia`, `tituloDeOmitidosDeVistaPrevia` y `resumenDelBloqueo`; puras |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado (+42/-4) | Montaje de la barra con la selección completa, espaciador del alto de la barra, foco a la nota solo con teclado, resumen al aviso del panel, recarga y selección limpia con el modo activo; el aviso admite varias líneas y scroll |
| `frontend/src/components/CeldaLibreSeleccionable.tsx` | Modificado (+3/-2) | `onElegir(porTeclado)` con `evento.detail === 0` |
| `frontend/src/components/EditorHorarios.tsx` | Modificado (+16/-6) | `textoDelAviso(reservas, bloqueos)`: una frase por cantidad mayor que 0, reservas primero y bloqueos aparte (ADM-047) |

Evidencia de trabajo:
- Comando: `npm.cmd run lint` y `npm.cmd run build` en `frontend/` (sin `VITE_API_URL`): lint sin errores ni avisos; `tsc -b && vite build` correcto (1919 módulos). Cero `any`.
- Escenario de ejecución: N/A en este tramo (lo corre el orquestador en G4, 11.9). Sin backend levantado ni bases tocadas.
- Reversión: borrar `BarraBloqueo.tsx` y revertir los otros cuatro archivos.
- Líneas del tramo: ~432 (420 agregadas y 12 quitadas): pasa de 400. Corte previsto si se prefiere partir: barra sin repetición (11.1 a 11.4) y repetición con vista previa y aviso del editor (11.5 a 11.7); como `BarraBloqueo.tsx` es un solo archivo, partirlo exige un commit intermedio con la repetición recortada. Recomendación: `size:exception` (una unidad cohesiva, casi todo la barra).

Decisiones y desvíos:
- La vista previa guarda `{ clave, resultado | error }`; la clave serializa `{ intento, pedido }` (fecha, turnos y repetición, sin nota) y el efecto depende solo de ella y rearma el pedido con `JSON.parse(clave)`, para no depender de identidades de arreglos (lint de hooks). `setTimeout` de 300 ms y `AbortController`; `setState` solo en `.then`/`.catch`. "Cargando" se deriva. "Reintentar" suma al contador.
- Con "No repetir" el cuerpo se envía sin `repeticion` (el servidor la normaliza a `NINGUNA`).
- Con la vista previa fallida se muestra "No se pudo calcular la vista previa." y, aparte, el mensaje del servidor si lo hay (así el 400 de 12 meses se ve ya en la vista previa).
- Singulares: "Se bloqueó 1 turno.", "Se omitió 1 turno ocupado o fuera de horario:", "Se bloqueará 1 turno." y "No se bloqueará 1 turno porque ya está ocupado o fuera de horario:" (la spec solo da los plurales y "Bloquear 1 turno").
- Línea de un omitido: "dd/mm/aaaa, HH:MM hs, <cancha>: <motivo>".
- El foco pasa a la nota solo si la selección se completó con `Enter` o `Espacio` (`click` con `detail` 0); con puntero no se mueve.
- El alto de la barra se mide con un `ResizeObserver` (el `setState` va en su callback) y alimenta el espaciador.
- Nueva selección (inicio fijado) desmonta la barra: lo escrito en la nota y la repetición se pierde al empezar otra selección.
- `Esc` con la barra abierta cancela la selección (T5a1) y la barra se cierra.

Pendiente para el orquestador (G4, 11.9; datos de 8.9) y 0.10 / G5: ver 11.9 en `tasks.md`; en especial `CampoFecha` (`showPicker()`) dentro de la barra fija a 375 px, doble clic sin doble envío, lista de omitidos con scroll propio y el aviso del editor con bloqueos fuera (0, 1 y N).

### T5b: verificación G4 en el navegador (2026-12-18, orquestador)

Entorno: backend `tsx src/server.ts` en 3101 (`FRONTEND_URL=http://localhost:5190`) y `vite --port 5190 --bypass-lock` con `VITE_API_URL=http://localhost:3101/api/v1`, contra `reservas_prueba` (migrate deploy sin pendientes y semilla), política `EN_EL_LUGAR`; chrome-devtools (Chromium 159) a 1400 px y a 375 px (`emulate` mobile+touch). Datos por SQL con prefijo `b10c4000-`: negocio `g4-prueba` con dueño `g4dueno@example.com` (misma clave que el dueño de la semilla) y jugador, 16 canchas ("B Cancha 1" a "B Cancha 16"; la 3 inactiva con un bloqueo y una reserva el 24/12; la 2 con turnos de 90; la 1 con el viernes de 18:00 a 01:00; la 4 abierta de 00:00 a 23:00), bloqueo de 90 minutos sobre turnos de 60 (cancha 4, 22/12 12:00 a 13:30), bloqueo ya iniciado (cancha 4, 18/12 02:00), reservas `CONFIRMED` sueltas (cancha 4: 22/12 10:00 y de 23 a 30/12 a las 14:00; canchas 5, 8 y 9 para las pruebas del editor). 8.9 sigue SIN marcar (ver `tasks.md`). Nota del método: los clics de selección se dieron con `click` real en la primera pasada y con eventos `click` sintéticos (`detail` 1) después; el arrastre del rectángulo con la herramienta `drag` (ratón real); los campos con el setter nativo y eventos `input`/`change`. Las herramientas no generan gestos táctiles reales ni dibujan el desplegable nativo de fecha.

Resultado por punto (correcto salvo lo anotado):

- 0.10, `CampoFecha`/`showPicker()` en la barra fija a 375 px: "Abrir calendario" con `click` real; `showPicker` envuelto devolvió `ok` (sin `NotAllowedError` ni caída al `focus()`), la barra (`position: fixed`, `overflow: auto`, scroll propio) no lo impide y el valor elegido por el setter llega a la vista previa. No se pudo ver el desplegable (lo nativo no sale en las capturas): queda para G5 en un teléfono real. Se marcó 0.10 con esa salvedad.
- Turno suelto sin repetición: cuerpo del `POST` sin `repeticion` (`{"fecha","turnos":[{"idCancha","horaInicio"}],"nota"}`), respuesta 201 con `serieId: null`, aviso "Se bloqueó 1 turno.", celda "Bloqueado" tras el refresco de la agenda y fila en la base sin serie. Nota de 200 caracteres: contador "200/200" y `maxLength` 200; la fila quedó con 200 caracteres.
- Rectángulo (arrastre real de la cancha 5 a las 10:00 a la 7 a las 11:00): "Bloquear 6 turnos" y 6 celdas marcadas; foco sin moverse a la nota (puntero).
- Repetición: "Cada semana" por cantidad 3 sobre ese rectángulo: vista previa "Se bloquearán 18 turnos." y en la base 18 filas en 3 fechas (23/12, 30/12 y 06/01) con una sola `serie_id` y la nota; "Todos los días" hasta una fecha (a 375 px, nota "Serie diaria G4"): 2 creados y 8 omitidos por SQL, `serieId` en las dos filas.
- Vista previa con omitidos: botón "Bloquear turnos" deshabilitado mientras carga y luego "Bloquear N turno(s)". Singular: "Se bloqueará 1 turno." y "No se bloqueará 1 turno porque ya está ocupado o fuera de horario:"; plural: "Se bloquearán 2 turnos." y "No se bloquearán 8 turnos porque ya están ocupados o fuera de horario:". La lista de omitidos mide 128 px con `overflow-y: auto` (scroll propio: 142 px de alto interno con 8 líneas). Resumen tras confirmar: "Se bloqueó 1 turno.", "Se bloquearon 2 turnos." y "Se omitió 1 turno ocupado o fuera de horario:" / "Se omitieron 8 turnos ocupados o fuera de horario:" con la lista de líneas "dd/mm/aaaa, HH:MM hs, <cancha>: Reserva existente".
- Doble clic en "Bloquear 2 turnos" (herramienta `click` con `dblClick`): una sola solicitud `POST /bookings/admin/bloqueos` (201) en la red; la barra se cierra, el modo sigue activo y la selección queda vacía.
- Fallo de la vista previa: con el `XMLHttpRequest.open` desviando `vista-previa` a una ruta inexistente (404): "No se pudo calcular la vista previa." en un `role="alert"` con "Reintentar"; al quitar el desvío y pulsar "Reintentar" la vista previa se recupera ("Se bloquearán 2 turnos.") con la nota conservada.
- 400 de 12 meses ("Cada semana" hasta 31/01/2028): se vio en la vista previa ("No se pudo calcular la vista previa." más "Los datos enviados no cumplen con el formato requerido. El bloqueo no puede extenderse más de 12 meses.."), con nota, repetición y fecha conservadas, `role="alert"` y "Bloquear turnos" deshabilitado. No se pudo llegar al 400 de 12 meses desde la confirmación (el botón está deshabilitado con la vista previa fallida).
- 400 de 200 turnos: rectángulo de la cancha 1 a las 08:00 a la 9 a las 22:00 (220 turnos) sin repetición (no hay vista previa); al confirmar: 400 con "...El pedido no puede seleccionar más de 200 turnos a la vez.." en un `role="alert"`, nota, selección (220 celdas) y botón conservados y el botón se vuelve a habilitar. Igual a 375 px (capturado).
- Foco a la nota solo con teclado: celda enfocada, `Enter` y `Enter` (reales) completan la selección y el foco queda en el `textarea` de la nota; con el puntero el foco queda en la celda.
- `Esc` con la barra abierta (con el foco en la nota, en "Reintentar" y en una celda): cancela la selección, cierra la barra y el modo sigue activo; sin solicitudes. "Cancelar" (botón): sin ninguna solicitud XHR, la barra se cierra y el modo sigue activo.
- Espaciador: con la barra abierta, a 1400 px y a 375 px, la última fila de la grilla queda por encima del borde superior de la barra tras desplazar el contenedor y la página al final (352,8 frente a 434,5 a 375 px; 618,8 frente a 715,5 a 1400 px). A 375 px la barra llega a medir 600 px de 800 y se desplaza sola (`scrollHeight` 617 frente a `clientHeight` 598); todos los controles se alcanzan. Sin desborde horizontal del documento.
- Modo inactivo: `outerHTML` de la tabla idéntico antes de entrar y después de entrar y salir (146.391 caracteres a 1400 px; también a 375 px), con 0 `[inert]`.
- Aviso del editor de horarios (pestaña "Canchas", botón "Horarios", `role="status"`): 0 → "Horario guardado."; 1 bloqueo → "...1 bloqueo futuro queda fuera del nuevo horario: se conserva sin cambios."; 6 bloqueos → "6 bloqueos futuros quedan fuera... se conservan sin cambios."; 1 reserva sola → "1 reserva futura queda fuera...; 2 reservas y 1 bloqueo; 1 reserva y 1 bloqueo; 4 reservas y 3 bloqueos (reservas primero y bloqueos aparte). A 375 px el aviso se ve completo dentro del diálogo.
- Consola: sin errores propios; solo los provocados a propósito (400 de 12 meses, 404 del desvío, 400 de 220 turnos con su `console.error` "Error al bloquear los turnos") y los avisos de Chrome de campos sin `id`.

Observaciones y defectos (no se arregló nada):

1. El mensaje del servidor sale con ".." al final ("...12 meses.." y "...a la vez..") por el punto que el servidor ya trae más el que agrega `mensajeDeError.ts:27` (el defecto ya conocido; afecta también estas dos pantallas).
2. Un bloqueo de 90 minutos sobre una grilla de 60 (desalineado) cuenta como "fuera del nuevo horario" en el aviso del editor aunque la ventana lo cubra (por ejemplo, 1 bloqueo al recortar el miércoles de una cancha cuyo único bloqueo desalineado era de otro día): coherente con el motivo `DESALINEADO` de `horarios.ts`, pero el texto "queda fuera del nuevo horario" no lo explica. Menor.
3. Con el modo activo, una selección de rectángulo hecha en el primer intento a 375 px después de recargar (primera y última celda del DOM de las columnas 1 y 9) dio 29 turnos en lugar de 220 y se confirmó por error (se bloquearon 29 turnos el 21/12; datos descartables); no se reprodujo al repetirla en otro día (220), así que parece un artefacto de mi script (las columnas se ordenan distinto antes de que termine de pintarse la grilla tras recargar). Sin confirmar.
4. No verificado: el gesto táctil real (arrastre con dedo y la barra con el teclado virtual), el desplegable nativo de `showPicker()` en un teléfono (G5), el 400 de 12 meses al confirmar, el estado `Reintentar` de la confirmación (no existe: solo hay reintento en la vista previa) y "reservas en varios estados" y "serie de cuatro fechas con y sin nota por SQL" de 8.9.
5. Un doble 400 en la red para el mismo pedido de 12 meses en la primera corrida se debió a mi doble evento (`input` y `change`) sobre el campo; con un solo evento hubo una solicitud.

Limpieza: semilla recargada (3 canchas, 0 reservas, un solo negocio, ninguna cuenta `g4*`); detenidos por PID el backend (20036) y vite (15580) con sus árboles; puertos 3101 y 5190 libres; no se tocaron el Vite del usuario en 5173 ni la base de desarrollo (5433). El navegador quedó en una pestaña con la sesión del dueño de prueba ya inexistente y 1400x900.

## Fase 12: verificación final (2026-12-18, 12.7)

### Verificación automática (12.1)

Con `npm ci` y Zod 4.6.7 (la versión del lockfile y de la CI): `tsc --noEmit` sin errores; `test:unit` 1492 de 1492 (61 archivos); `migrate deploy` sin migraciones pendientes (12) y semilla sobre `reservas_prueba`; `npm test` con `DATABASE_URL_PRUEBA` 2080 de 2080 (92 archivos); lint y build del frontend correctos; `git status` limpio. Nota: `npm ci` no ejecuta los scripts de instalación, así que hizo falta `npx prisma generate`; y falla con `EPERM` si un proceso (VS Code) tiene abierta la DLL del motor de Prisma, dejando `node_modules` a medias.

### Alcance (12.5)

De `958bd94` a `HEAD`: 44 archivos de `backend/` y `frontend/` (+5.400 y -59 líneas, más de la mitad pruebas). Diff vacío en `bloqueoCancha.ts`, `court.service.ts`, `vistaJugador.ts`, `VentanaDialogo.tsx`, `TarjetaReservaGrilla.tsx`, `DetalleReserva.tsx` y `horarios.ts`; sin página ni listado de bloqueos; sin `any` nuevo en las líneas agregadas. `getOccupiedSlots` y su ruta no se revisaron a fondo (`booking.service.ts` cambió 16 líneas).

### Guiones

| Guion | Resultado | Fecha y entorno |
|---|---|---|
| G1 (celda "Bloqueado", detalle y liberación; T4, 8.9 y 8.10) | Correcto con salvedades | 2026-12-18, Chromium, `reservas_prueba` |
| G2 (modo, clic y teclado; T5a1) | Correcto con salvedades | 2026-12-18, Chromium, `reservas_prueba` |
| G3 (arrastre y autoscroll; T5a2) | Correcto con salvedades | 2026-12-18, Chromium, `reservas_prueba` |
| G4 (barra, vista previa y confirmación; T5b) | Correcto con salvedades | 2026-12-18, Chromium, `reservas_prueba` |
| Regresión de G1 a G4 de `tarjetas-grilla-filtro-cancha` (12.3) | Correcto, sin defectos, en escritorio 1400x900 y táctil emulado 375 px | 2026-12-18, Chromium (chrome-devtools), backend 3101 y vite 5190, `reservas_prueba` |
| G5 (teléfono real, 12.2) | Correcto en los 8 pasos (arrastre sin desplazar, desplazamiento desde horas y encabezado, autoscroll en dos ejes, barra con teclado virtual y `showPicker()`, lote, detalle y liberación por turno y serie, jugador e invitado ven el turno ocupado sin nota y reciben 409); modelo y navegador del teléfono sin registrar | 2026-12-18, teléfono real en la misma red, `vite dev --host` 5190, backend 3101, `reservas_prueba` con política `EN_EL_LUGAR` (restaurada por la semilla) |

La regresión de 12.3 usó 13 canchas y 15 filas de 113 px (celdas de 96 y 200 px), encabezado y horas fijos con scroll en los dos ejes, `touch-action` en `auto` fuera del modo y consola sin errores ni advertencias. No cargó todas las variantes C1 a C9 ni las series.

### Limpieza (12.4)

Semilla recargada (0 reservas, 3 canchas, 1 negocio); backend y vite detenidos por PID; puertos 3101 y 5190 verificados libres con `netstat`; `git status` sin `dist/` ni archivos nuevos; 5173, 3100 y la base de desarrollo (5433) intactos.

### Criterios de éxito (12.6)

Cubiertos los criterios 1 a 12 y 14 por pruebas con base, HTTP real (6.11 y 7.7) y los guiones G1 a G4. Parciales hasta el G5: (2) el arrastre táctil que no desplaza y (7) lo que ve el jugador en un teléfono. Pendiente: (13) la CI en verde con las dos migraciones (12.8, del usuario).

### Sin verificar

- G5 en un teléfono real: arrastre con dedo que selecciona sin desplazar, la barra con el teclado virtual y `showPicker()` (12.2, cierra 0.10 y 10.7).
- Firefox, lector de pantalla real y `showModal()` en móviles.
- Contraste medido de los chips y de `COMPLETED`, `prefers-reduced-motion` y cancelar turno con confirmación.
- Pruebas unitarias contra Zod 4.4.3: ya no aplica (se corrió con 4.6.7).
- 8.9: reservas en estados distintos de `CONFIRMED` y una serie de exactamente cuatro fechas.
- La CI en verde (12.8) y Context7 para Prisma 5.22 (sin documentación; la 0.9 se aplicó sin esa consulta). Actualización: la CI quedó en verde en `3328156` y `8565079` (12.8 hecha).

### Arreglos finales antes de archivar (2026-12-18, pedido del usuario: "soluciona y arregla todo")

Aplicados con `sdd-apply` (sonnet; preflight: Automatic, Both, Ask me) y TDD estricto en el backend:

1. **Foco al salir del modo con `Esc`:** vuelve al botón "Bloquear turnos" (referencia y `focus()` dentro del manejador). `Esc` con selección solo la cancela: es comportamiento especificado (ADM-049) y no se cambió.
2. **"Cargar Turno Manual" dentro del modo:** abrirlo sale primero del modo (`salirDelModoBloqueo()`). El modal del turno manual pasó a `VentanaDialogo`: cierra con `Esc`, con el fondo y con la X, y el foco vuelve al botón.
3. **Log de creación:** `[BLOQUEO] El dueño <id> creó <n> bloqueos (serie <id> | sin serie).` en `bloqueo.service.ts`; prueba nueva en `tests/bloqueoRutas.test.ts` (RED: la línea no existía; GREEN: 39 de 39 en ese archivo).
4. **Aviso del editor de horarios:** agrega la frase "Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él." sin tocar los textos literales de ADM-047. La spec no menciona esa frase extra: se refleja en el archivo como observación.
5. **Áreas táctiles:** `CampoFecha` (campo de ~42 px y botón del calendario de 44x42), campos de la barra (`py-2.5`), radios `size-5` con etiqueta de 40 px y botón de cerrar de `VentanaDialogo` de 44x44.

Verificación del orquestador: `tsc` del backend sin errores, `test:unit` 1492 de 1492, `npm test` con base 2081 de 2081 (92 archivos, reportado por el escritor), lint y `tsc -b` del frontend sin errores, build correcto, sin `any` nuevo.

Verificación en el navegador (agente, Chromium, `reservas_prueba`; 320, 360, 412 y 1400 px): A1 a A7 correctos (foco, turno manual dentro del modo con carga real de un turno, áreas táctiles, regresión de layout de `VentanaDialogo` y `CampoFecha`, sin desborde horizontal con el modo activo, líneas `[BLOQUEO]` de creación y liberación en el log y aviso del editor). Cierra 8.9 (reservas en los cinco estados y series de exactamente cuatro fechas, con y sin nota) y 10.7 (texto "No hay turnos libres en la selección." provocado con eventos sintéticos y reloj adelantado; sin regresión del arrastre ni del autoscroll).

Pendientes que pasan al informe de archivo (menores, sin implementar): selects de hora y duración del editor de horarios (66x35 px) y checkbox "Cerrado" (16x16 px) por debajo de 40 px; el modal "Editar Cancha" sigue sin `VentanaDialogo` (su X mide 20x20 y "Guardar Cambios" es angosto a 320 px); la barra con repetición ocupa 480 de 640 px de alto a 320 px (usable, con scroll interno); el editor de horarios queda abierto tras guardar (comportamiento previo, sin comparar con el diseño); `Reintentar` de la vista previa sin provocar; el título "Panel Administrativo" desborda la página con el texto al 150 %; sin verificar: Firefox, lector de pantalla real, `showModal()` en móviles, autoscroll en dos ejes con 12 canchas y `showPicker()` abriendo el selector visual.

### Responsividad de los botones (2026-12-18, tras el G5; pedido del usuario)

Medición con chrome-devtools (emulate mobile y táctil) a 320, 360 y 412 px, y a 320 px con `html{font-size:24px}`:

- **Defecto encontrado:** con el modo activo, la fila de botones de la grilla (`AdminDashboard.tsx`, sin `flex-wrap`) desbordaba la página a 320 y 360 px (`scrollWidth` 372 y 373); el navegador agrandaba el viewport de layout y la barra fija quedaba cortada 52 px. La barra y la ventana de detalle no se rompían por sí solas. Además, varios botones medían menos de 40 px (32 a 38 px) y el botón del calendario de `CampoFecha` 16x16 px.
- **Arreglo (solo clases de Tailwind, 9 líneas en 4 archivos):** la fila pasa a `flex-wrap` con `md:flex-nowrap` y `min-h-11` en "Cargar Turno Manual", "Bloquear turnos" y "Refrescar"; `min-h-11` en "Cancelar" y "Bloquear N turnos" de la barra y en los botones de `DetalleBloqueo`; `min-h-10` en "Reintentar"; el botón del calendario con área `w-9` y alto completo.
- **Reverificado:** sin desborde a 320, 360 y 412 px; la barra mide el viewport completo; botones de 44 px; ventana de detalle dentro del viewport; ningún texto cortado; a 1400 px el panel no cambió.
- **Cambio de comportamiento:** a 360 y 412 px los tres botones de la fila ahora se apilan en tres líneas a ancho completo (antes, a 412 px cabían en una).
- **Pendiente, sin arreglar:** el botón del calendario mide 36x34 px (el campo de fecha mide 34); el botón de cerrar de `VentanaDialogo` mide 28x28 px (fuera del alcance de este cambio); el select de repetición mide 35 px y los radios de fin de repetición 13x13 px; con el texto al 150 % la página desborda por el `h1` "Panel Administrativo" (357 px), ajeno a este cambio.
