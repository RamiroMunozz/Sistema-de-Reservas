# Tareas: anticipacion-reserva

## Pronóstico de carga de revisión

| Campo | Valor |
|-------|-------|
| Líneas cambiadas estimadas | 380 a 530 en total (backend 280 a 380; frontend y documentación 100 a 150), sin contar los artefactos de planificación en openspec |
| Riesgo sobre el presupuesto de 400 líneas | Medio: ninguna subunidad de commit supera las 400, pero la unidad 1 completa puede acercarse por las pruebas |
| PR encadenados recomendados | No (el repositorio no usa PR) |
| División sugerida | Commits en `desarrollo`: UT-1, UT-2, UT-3, UT-4 y UT-5 |
| Estrategia de entrega | ask-on-risk |
| Estrategia de encadenamiento | pending (no aplica: sin PR; el usuario commitea cada subunidad a mano) |

Decision needed before apply: No
Chained PRs recommended: No
Chain strategy: pending
400-line budget risk: Medium

Si al implementar una subunidad supera las 400 líneas, se parte en dos commits por un corte limpio antes de seguir.

## Convenciones

- TDD estricto en el backend: cada tarea RED se ejecuta y se registra su fallo observado antes de la tarea GREEN. No se declara evidencia no observada.
- Iteración, desde la carpeta backend: `npm.cmd run test:unit`. Tipos: `npx.cmd tsc --noEmit`.
- Las pruebas nuevas van al proyecto `unit`, con `vi.useFakeTimers({ toFake: ["Date"] })` y `vi.setSystemTime(...)`. Referencia: las 16:00 de Buenos Aires son `19:00:00.000Z`.
- El frontend no tiene pruebas: se verifica con `npm.cmd run lint`, `npm.cmd run build` y prueba manual.
- Los agentes no commitean. Al cerrar cada subunidad se deja el árbol listo y se sugiere el mensaje.
- Marcas: **[S]** secuencial (depende de la anterior); **[P]** puede hacerse en paralelo con las otras marcadas dentro del mismo grupo indicado.

## Decisiones cerradas en esta fase

Los dos puntos abiertos de `design.md` se resuelven siguiendo las delta specs, sin funcionalidad extra:

- La grilla del panel del dueño no agrega rótulos de tiempo: ADM-012 solo cambia la fecha inicial; cada celda sigue mostrando "Libre" o la reserva.
- El selector de fecha de la página pública no recibe `min`: RES-020 no lo pide; en un día pasado todos los horarios libres ya figuran "Pasado".

## Unidades de trabajo

| Unidad | Objetivo | Depende de | Líneas | Prueba enfocada | Prueba en ejecución | Límite de reversa |
|---|---|---|---|---|---|---|
| UT-1 | Conversiones de hora del negocio | Tarea 0.1 | 100 a 120 | `npm.cmd run test:unit -- horaNegocio` | N/A: módulo puro sin llamadas todavía | `core/tiempo` y su prueba |
| UT-2 | Regla de anticipación en las tres vías | UT-1 | 190 a 250 | `npm.cmd run test:unit -- anticipacionReserva reservaInvitadoCrear validacionReservas` | Rutas HTTP con supertest y Prisma mockeado; prueba manual en 6.3 | `anticipacion.ts`, `booking.service.ts`, `reservaInvitado.service.ts` y sus pruebas |
| UT-3 | Métricas con el mes local | UT-1 | 40 a 60 | `npm.cmd run test:unit -- metricasAdmin` | GET de métricas con supertest; `npm.cmd test` en 4.1 | `admin.service.ts` y `metricasAdmin.test.ts` |
| UT-4 | Frontend con la hora del negocio | UT-2 y UT-3 (orden de entrega) | 75 a 100 | En frontend: `npm.cmd run lint` y `npm.cmd run build` | Navegador (tarea 6.3) | `utils/horaNegocio.ts` y tres páginas |
| UT-5 | Documentación de la convención | UT-2 | 25 a 50 | N/A: solo documentación; relectura | N/A: no cambia comportamiento | `AGENTS.md`, skill y glosario |

Orden: línea base (0.1), UT-1, luego UT-2 y UT-3 (independientes entre sí), verificación del backend, luego UT-4 y UT-5 (independientes entre sí) y la verificación final.

## Fase 0: Línea base

- [x] 0.1 **[S]** Antes de tocar código, correr en la carpeta backend las pruebas unitarias y la verificación de tipos, y registrar el resultado (cantidad de pruebas y archivos) como línea base.
  - Observado (2026-12-03): `test:unit` 784 de 784 en 41 archivos; `tsc --noEmit` sin errores.

## Fase 1: UT-1, conversiones de hora del negocio

Cubre: RES-004 (ahora del negocio), RES-019, base de ADM-004. Depende de 0.1.

- [x] 1.1 **[S]** RED: crear `backend/tests/horaNegocio.test.ts` para `horaDelNegocio`: `2026-12-03T19:00:00.000Z` da `2026-12-03T16:00:00.000Z`; `2026-12-04T01:30:00.000Z` da el día 3 a las 22:30; `2027-01-01T02:59:59.999Z` da `2026-12-31T23:59:59.999Z`; la medianoche local sale como hora 00 y no 24; se conservan los milisegundos.
- [x] 1.2 **[S]** RED: en `backend/tests/horaNegocio.test.ts` agregar `instanteDesdeHoraDelNegocio`: `2026-12-01T00:00:00.000Z` da `2026-12-01T03:00:00.000Z`; `2026-12-31T23:59:59.999Z` da `2027-01-01T02:59:59.999Z`; ida y vuelta con `horaDelNegocio`. Registrar el fallo observado.
- [x] 1.3 **[S]** GREEN: crear `backend/src/core/tiempo/horaNegocio.ts` con `ZONA_HORARIA_NEGOCIO`, `horaDelNegocio` (`Intl.DateTimeFormat` con `formatToParts`, `hourCycle: "h23"`, milisegundos del instante original; decisión D1) e `instanteDesdeHoraDelNegocio` (punto fijo en dos pasadas; D3). Sin `any` ni desfase fijo de 3 horas.
- [x] 1.4 **[S]** REFACTOR: limpiar con las pruebas en verde y correr la verificación de tipos.

Commit sugerido: `feat(tiempo): agregar las conversiones entre el instante real y la hora del negocio`

## Fase 2: UT-2, regla de anticipación en las tres vías

Cubre: RES-004, RES-005, RES-016, RES-019, RES-023. Depende de 1.3. Grupo paralelo con la fase 3.

### 2A. Función pura

- [x] 2.1 **[S]** RED: crear `backend/tests/anticipacionReserva.test.ts` con `validarAnticipacion`. Regla `PUBLICA`: 60:00 exactos se permite; con ahora `16:00:00.001` y turno `17:00` lanza 400 "Los turnos se pueden reservar hasta 1 hora antes de su inicio."; inicio igual o anterior a ahora lanza "No se puede reservar un turno pasado.". Regla `DUENO`: 10 minutos y 1 ms se permiten; inicio igual a ahora lanza "turno pasado". Cruce de medianoche y de año (ahora `2030-12-31T23:30`, turno `2031-01-01T00:00`): `PUBLICA` rechaza y `DUENO` permite. Registrar el fallo.
- [x] 2.2 **[S]** GREEN: crear `backend/src/modules/bookings/anticipacion.ts` con `ReglaAnticipacion`, `MINUTOS_ANTICIPACION`, `MENSAJE_TURNO_PASADO`, `MENSAJE_ANTICIPACION` y `validarAnticipacion(inicio, regla, ahoraNegocio)`, que lanza `AppError` 400 (D5).

### 2B. Jugador y dueño

- [x] 2.3 **[S]** RED: en `backend/tests/anticipacionReserva.test.ts` agregar pruebas HTTP del jugador (POST /bookings) con Prisma mockeado, siguiendo el patrón de `backend/tests/validacionReservas.test.ts` (read-only): con el instante `2030-01-15T19:00:00.000Z`, turno `18:00Z` da 201; `17:00Z` (60 min) da 201; `16:30Z` da 400 con el mensaje de anticipación y no crea; `15:00Z` y `16:00Z` dan "turno pasado"; con el instante `2030-01-16T01:00:00.000Z`, turno `2030-01-15T23:00:00.000Z` da 201; el `startTime` persistido es igual al enviado (RES-019); un `DUENO` que usa POST /bookings con un turno a 30 minutos recibe el mensaje de anticipación.
- [x] 2.4 **[S]** RED: en `backend/tests/anticipacionReserva.test.ts` agregar pruebas HTTP del dueño (POST /bookings/admin/create): con ahora del negocio `16:50`, turno `17:00` da 201 con la reserva `CONFIRMED`; un turno a 30 minutos que el jugador no puede tomar da 201; un turno iniciado hace 1 minuto o igual a ahora da 400 "turno pasado" y no crea.

### 2C. Invitado

- [x] 2.5 **[S]** RED: en `backend/tests/reservaInvitadoCrear.test.ts` agregar los escenarios de RES-023: turno a 30 minutos con conexión vigente da 400 con el mensaje de anticipación, sin crear la reserva ni llamar a Mercado Pago; el mismo turno en un negocio sin conexión da 400 y no 503; con 60 minutos exactos y conexión vigente da 201; un turno ya iniciado según la hora del negocio en un negocio sin conexión da 400 y no 503. Registrar los fallos observados de 2.3, 2.4 y 2.5 antes de cambiar los servicios.

### 2D. Conexión de la regla

- [x] 2.6 **[S]** GREEN: en `backend/src/modules/bookings/booking.service.ts` agregar el quinto parámetro obligatorio `regla` a `validarTurnoReservable`; reemplazar `start <= new Date()` por `validarAnticipacion(start, regla, horaDelNegocio(new Date()))` en el mismo lugar (después de validar la cancha); `createBooking` pasa `"PUBLICA"` y `createAdminBooking` pasa `"DUENO"`; actualizar el JSDoc.
- [x] 2.7 **[S]** GREEN: en `backend/tests/validacionReservas.test.ts` pasar la regla en las tres llamadas directas a `validarTurnoReservable` (cerca de las líneas 615, 624 y 636), sin cambiar sus aserciones.
- [x] 2.8 **[S]** GREEN: en `backend/src/modules/public/reservaInvitado.service.ts` pasar `"PUBLICA"` a `validarTurnoReservable`, sin mover el orden de las verificaciones (D6).
- [x] 2.9 **[S]** REFACTOR: limpiar con las pruebas en verde, correr todas las unitarias (los mensajes "No se puede reservar un turno pasado." existentes siguen pasando) y la verificación de tipos.

Commit sugerido: `fix(reservas): evaluar el turno con la hora del negocio y exigir 1 hora de anticipación a jugadores e invitados`

## Fase 3: UT-3, métricas con el mes local

Cubre: ADM-004. Depende de 1.3. **[P]** respecto de la fase 2.

- [x] 3.1 **[P]** RED: en `backend/tests/metricasAdmin.test.ts` aseverar los límites exactos de `createdAt` que recibe Prisma: agosto de 2026 filtra de `2026-08-01T03:00:00.000Z` a `2026-09-01T02:59:59.999Z` (límites inclusivos `gte` y `lte`, que cubren las 22:00 del 31 de agosto); diciembre de 2026 termina en `2027-01-01T02:59:59.999Z`. Conservar las pruebas de vencidas y de aislamiento por negocio. Registrar el fallo.
- [x] 3.2 **[S]** GREEN: en `backend/src/modules/admin/admin.service.ts`, `getMetrics` calcula `start` y `end` con `instanteDesdeHoraDelNegocio`, sin tocar el filtro por negocio ni `filtroNoVencida`.
- [x] 3.3 **[S]** REFACTOR: limpiar con las pruebas en verde y correr la verificación de tipos.

Commit sugerido: `fix(metricas): filtrar el período según el mes local del negocio`

## Fase 4: Verificación del backend

Depende de las fases 2 y 3.

- [x] 4.1 **[S]** Recargar la base descartable `reservas_prueba` (puerto 5434) con las migraciones y la semilla, y correr `npm.cmd test` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` definidas en línea hacia esa base; nunca la base de desarrollo. Si el clasificador de permisos lo bloquea, lo ejecuta el usuario.
  - Observado (2026-12-03): se encendió `reservas_prueba`, `migrate status` al día (8 migraciones) y `npm test` 1002 de 1002 en 57 archivos contra la base descartable. No se recargó la semilla: se usaron los datos existentes.
- [x] 4.2 **[S]** Correr las pruebas unitarias con una `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`, y la verificación de tipos; registrar los resultados.
  - Observado (2026-12-03): `test:unit` 821 de 821 en 43 archivos con `DATABASE_URL` inalcanzable y `DATABASE_URL_PRUEBA` vacía; `tsc --noEmit` sin errores.

## Fase 5: UT-4, frontend

Cubre: RES-020, RES-021, ADM-011, ADM-012. Depende de la fase 4 (la regla del backend se entrega primero).

- [x] 5.1 **[S]** Crear `frontend/src/utils/horaNegocio.ts` con la misma `ZONA_HORARIA_NEGOCIO` y la misma implementación de `horaDelNegocio` que `backend/src/core/tiempo/horaNegocio.ts` (read-only), más `MINUTOS_ANTICIPACION`, `EstadoTemporalTurno`, `fechaDelNegocio` (`YYYY-MM-DD`) y `estadoTemporalDelTurno` (`PASADO` si inicio es menor o igual a ahora; `CERRADO` si faltan menos de 60 minutos; `ABIERTO` en el resto) (D7, D8).
- [x] 5.2 **[P]** En `frontend/src/pages/BookingsPage.tsx`: fecha inicial con `fechaDelNegocio(new Date())`; reemplazar `isSlotPast` por `estadoTemporalDelTurno` convirtiendo `ahora` con `horaDelNegocio` al comparar (D9); deshabilitar `PASADO` y `CERRADO` con el mismo estilo; rótulo con prioridad "Ocupado", "Pasado", "Cerrado"; `handleOpenBookingModal` usa la misma condición. Misma regla con y sin sesión. Confirmar que el modal muestra el `detail` o `message` del servidor si el turno se cerró entretanto.
- [x] 5.3 **[P]** En `frontend/src/pages/MyBookingsPage.tsx`: `puedeCancelar` exige estado `PENDING` o `CONFIRMED` y `startTime` posterior a `horaDelNegocio(new Date(ahora))`, sin anticipación de 60 minutos.
- [x] 5.4 **[P]** En `frontend/src/pages/AdminDashboard.tsx`: fecha inicial de la grilla y del turno manual con `fechaDelNegocio(new Date())`; año, mes y último día de las métricas desde `horaDelNegocio(new Date())` con métodos `getUTC*`. Sin rótulos nuevos en la grilla.
- [x] 5.5 **[S]** En la carpeta frontend correr `npm.cmd run lint` y `npm.cmd run build` y registrar el resultado (sin `any` ni `setState` síncrono en efectos).
  - Observado (2026-12-03): `npm.cmd run lint` sin errores ni avisos; `npm.cmd run build` correcto (`tsc -b` y `vite build`, 1882 módulos).

Commit sugerido: `fix(frontend): usar la hora del negocio en la grilla, Mis reservas y el panel`

## Fase 6: UT-5, documentación y verificación final

La documentación (6.1 y 6.2) depende de la fase 2 y es **[P]** respecto de la fase 5. La tarea 6.3 depende de la fase 5.

- [x] 6.1 **[P]** En `AGENTS.md` aclarar "UTC Estricto": `startTime` y `endTime` son la hora de reloj del negocio con rótulo UTC (el turno de las 18:00 es `18:00:00.000Z`); `createdAt`, `expiresAt` y `refundedAt` son instantes reales; nunca se comparan unos con otros sin convertir; el frontend sigue extrayendo horas con `getUTC*`.
- [x] 6.2 **[P]** En `.claude/skills/dominio-reservas/SKILL.md` repetir la aclaración en la regla inmutable 1, agregar la anticipación por vía (jugador e invitado: 60 minutos o más; dueño desde el panel: turno no iniciado) y la ubicación de la función en el mapa de módulos; en `docs/producto/glosario.md` agregar los términos "hora del negocio" y "anticipación de la reserva" y ajustar la mención de UTC de la fila Reserva.
  - Observado (2026-12-03): relectura del diff de `AGENTS.md`, la skill y el glosario; solo documentación, sin cambio de comportamiento.
- [x] 6.3 **[S]** Prueba manual en el navegador, con el backend contra la base descartable y emulando una zona horaria distinta de la argentina: grilla con "Pasado", "Cerrado", "Ocupado" y habilitado; rechazo del servidor para un turno cerrado entretanto; a las 22:00 locales (reloj simulado en el navegador) fecha inicial del día local en la grilla pública y en el panel (también en el turno manual); a las 22:00 del último día del mes, las métricas piden ese mes; "Cancelar" visible hasta el inicio del turno; el dueño carga un turno a menos de 60 minutos. Registrar lo observado y lo que no se pudo probar.
  - Observado (2026-12-03, 13:45 de Argentina, backend contra `reservas_prueba`): en la grilla pública, hasta las 13:00 "Pasado", las 14:00 "Cerrado" y desde las 15:00 habilitado. Por la API desde la página: jugador e invitado a las 14:00 reciben 400 con el mensaje de anticipación; jugador a las 13:00, 400 "turno pasado"; jugador a las 16:00, 201; dueño a las 14:00, 201, y a las 13:00, 400. Con reloj simulado el 31/12 a las 22:00: fecha inicial 2026-12-31 en la grilla pública y en el panel, y métricas pedidas del 2026-12-01 al 2026-12-31. "Cancelar" visible a las 13:46 para el turno de las 16:00 y ausente con el reloj simulado a las 16:30. Las dos reservas de prueba se cancelaron.
  - No probado: otra zona horaria en el navegador (la herramienta no la emula; la función se comparó con `TZ=Asia/Tokyo` en Node durante UT-4); rótulo "Ocupado" en pantalla; mensaje de rechazo dentro del modal; fecha del modal de turno manual; flujo de pago con Mercado Pago.

Commit sugerido: `docs: documentar la hora del negocio y la anticipación de la reserva`

## Cobertura de requisitos

| Requisito | Tareas |
|---|---|
| RES-004 | 1.1, 1.3, 2.1 a 2.7 |
| RES-005 | 2.3 a 2.8 |
| RES-016 | 2.4, 2.6, 6.3 |
| RES-019 | 1.1, 1.3, 2.3, 6.1, 6.2 |
| RES-020 | 5.1, 5.2, 6.3 |
| RES-021 | 5.3, 6.3 |
| RES-023 | 2.5, 2.8 |
| ADM-004 | 1.2, 1.3, 3.1, 3.2 |
| ADM-011 | 5.4, 6.3 |
| ADM-012 | 5.4, 6.3 |

La observación 15 de la spec vigente de `reservas` se actualiza al archivar, según la delta spec; no es una tarea de implementación.
