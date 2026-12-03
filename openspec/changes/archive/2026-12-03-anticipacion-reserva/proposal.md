# Propuesta: anticipacion-reserva

## Intención

Los turnos se guardan como hora de reloj del negocio con rótulo UTC: el turno de las 18:00 se guarda como `18:00:00.000Z`. Pero el backend lo compara con el instante real (`start <= new Date()` en `validarTurnoReservable`). En Argentina (UTC-3) eso cierra cada turno 3 horas antes de lo debido. El frontend tiene el mismo defecto: el "hoy" pasa a mañana desde las 21:00 locales, la grilla marca como pasados turnos que todavía no empezaron y el mes de las métricas queda corrido.

Este cambio hace que todas esas comparaciones usen la hora del negocio y agrega una regla nueva de producto: jugadores e invitados pueden reservar hasta 1 hora antes del inicio del turno.

Éxito: un jugador ve y puede reservar un turno que empieza en 1 hora o más, según la hora de Buenos Aires; el dueño puede cargar cualquier turno que no haya empezado; las métricas del mes coinciden con el mes local.

## Decisiones ya tomadas

1. **Jugador e invitado:** se permite reservar si `inicio - ahora del negocio >= 60 minutos` (60:00 exactos se permite).
2. **Dueño (carga manual desde el panel):** se permite cualquier turno con `inicio > ahora del negocio`.
3. **Un dueño que reserva desde la página pública** usa `POST /bookings` y recibe la regla del jugador.
4. **Formato de guardado sin cambios.** La zona horaria del negocio es la constante `America/Argentina/Buenos_Aires`, sin columna por negocio.
5. **Métricas:** los límites de `createdAt` del backend se alinean al mes local del negocio (modifica ADM-004), y el frontend pide el mes local.
6. **Mensajes de rechazo (400):**
   - Turno futuro a menos de 1 hora: "Los turnos se pueden reservar hasta 1 hora antes de su inicio."
   - Turno ya iniciado: se mantiene "No se puede reservar un turno pasado."

## Alcance

### Incluido

- Función pura en el backend que recibe un instante y devuelve la hora de reloj del negocio con rótulo UTC (`Intl`, zona como constante, `hourCycle: "h23"`).
- `validarTurnoReservable` recibe un parámetro obligatorio con la regla de anticipación (jugador/invitado o dueño) y la aplican sus tres llamadas: `createBooking`, `createAdminBooking` y `ReservaInvitadoService.crear`.
- Límites del mes de las métricas en `admin.service.ts` calculados con el mes local del negocio.
- Función equivalente en `frontend/src/utils/` y su uso en:
  - `BookingsPage.tsx`: "hoy" del negocio y horarios deshabilitados con la regla de 60 minutos.
  - `MyBookingsPage.tsx`: visibilidad del botón "Cancelar" con la hora del negocio.
  - `AdminDashboard.tsx`: fecha inicial de la grilla y del turno manual, y mes actual de las métricas.
- Pruebas del backend con TDD estricto (proyecto `unit`, `vi.useFakeTimers({ toFake: ["Date"] })`).
- Delta specs de `reservas` y `administracion`.
- Documentación: skill `dominio-reservas`, glosario y aclaración de la regla "UTC estricto" en `AGENTS.md` (la hora guardada es hora de reloj del negocio con rótulo UTC).

### Fuera de alcance

- Zona horaria configurable por negocio (columna o pantalla de configuración).
- Cambiar el formato de guardado o migrar datos existentes.
- Instantes reales que ya son correctos: `expiresAt`, el barrido de vencidas, la cuenta regresiva del invitado, `expiration_date_to` de Mercado Pago, el `state` de OAuth y `refundedAt`.
- Disponibilidad, agenda, cancelación y reintento de pago (ya comparan hora de reloj con hora de reloj).
- Anticipación configurable por negocio o límite de cancelación por tiempo.
- Pruebas automáticas del frontend (quedan para `calidad-ci`, N.º 10).
- Renovar el "ahora" del frontend en forma periódica: se renueva al cargar la disponibilidad y el backend responde 400 si el turno ya cerró.

## Capacidades

### Capacidades nuevas

Ninguna.

### Capacidades modificadas

- `reservas`:
  - RES-004: regla temporal contra la hora del negocio, con anticipación según la vía y el mensaje nuevo.
  - RES-005: la validación sigue siendo compartida, pero la regla temporal del dueño es distinta.
  - RES-016: el dueño carga cualquier turno que no haya empezado.
  - RES-019: `startTime` y `endTime` son hora de reloj de `America/Argentina/Buenos_Aires` con rótulo UTC.
  - RES-020: horarios deshabilitados con la regla de 60 minutos y "hoy" del negocio.
  - RES-021: el botón "Cancelar" se oculta según la hora del negocio (hoy el código ya lo oculta por hora y la spec no lo dice).
  - RES-023: escenarios de la reserva de invitado a menos de 1 hora (el 400 se responde antes que el 503 por falta de conexión).
  - La observación 15 de `reservas` se actualiza.
- `administracion`:
  - ADM-004: límites del período en el mes local del negocio.
  - ADM-011: el panel pide el mes actual del negocio.
  - ADM-012: la fecha inicial de la grilla es el "hoy" del negocio.

## Enfoque

Se usa el enfoque 1 de la exploración: convertir el "ahora" a hora de reloj del negocio con rótulo UTC, usando `Intl.DateTimeFormat` con la zona IANA. Así se compara directo con lo guardado, sin dependencias nuevas y sin números mágicos (no se restan 3 horas fijas).

- La función es pura: recibe un instante y devuelve un `Date` cuyos campos UTC son la hora de Buenos Aires. Se puede probar con relojes falsos.
- `validarTurnoReservable` recibe la regla como parámetro obligatorio, así ninguna llamada queda con una regla implícita.
- Las métricas calculan el inicio y el fin del mes local y los convierten al instante real para filtrar `createdAt`.
- La función se duplica en el frontend (no hay paquete compartido). El backend sigue siendo la autoridad: si el frontend se equivoca, el backend responde 400.

### Unidades de entrega

| Unidad | Contenido | Líneas estimadas |
|---|---|---|
| 1. Backend | Función de hora del negocio, regla en `validarTurnoReservable` y sus tres llamadas, límites de las métricas y pruebas | 235 a 315 |
| 2. Frontend y documentación | Función del frontend, tres páginas, skill, glosario y `AGENTS.md` | 100 a 150 |

Las delta specs (unos 150 a 220 renglones) se escriben en la fase de specs. Cada unidad queda por debajo del presupuesto de 400 líneas. El usuario commitea cada unidad en `desarrollo`, sin PR.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/src/core/` | Nuevo | Función de hora del negocio y constante de la zona. |
| `backend/src/modules/bookings/booking.service.ts` | Modificado | Regla y firma de `validarTurnoReservable` y sus llamadas. |
| `backend/src/modules/public/reservaInvitado.service.ts` | Modificado | Pasa la regla de jugador/invitado. |
| `backend/src/modules/admin/admin.service.ts` | Modificado | Límites del mes local en las métricas. |
| `backend/tests/` | Nuevo/Modificado | Pruebas de la función, de la regla y de las métricas; ajuste de `validacionReservas.test.ts` (llamadas con la firma nueva). |
| `frontend/src/utils/` | Nuevo | Función de hora del negocio. |
| `frontend/src/pages/BookingsPage.tsx` | Modificado | "Hoy" y horarios deshabilitados. |
| `frontend/src/pages/MyBookingsPage.tsx` | Modificado | Visibilidad de "Cancelar". |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado | Fecha inicial y mes de las métricas. |
| `.claude/skills/dominio-reservas/SKILL.md`, `docs/producto/glosario.md`, `AGENTS.md` | Modificado | Convención de hora del negocio con rótulo UTC. |
| `openspec/changes/anticipacion-reserva/specs/` | Nuevo | Delta specs de `reservas` y `administracion`. |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Las funciones del backend y del frontend divergen, y el frontend no tiene pruebas. | Media | Misma implementación y mismo nombre; el backend es la autoridad; prueba manual de los casos borde. |
| Los datos de zona horaria de Node o del navegador fallan o están desactualizados. | Baja | Argentina no tiene horario de verano vigente; la zona es una constante fácil de cambiar. |
| Casos límite entre las 21:00 y las 23:59 locales (el día UTC ya es el siguiente), fin de mes y fin de año. | Media | Pruebas explícitas con relojes falsos para esos horarios y para 60:00 frente a 59:59.999. |
| La grilla muestra "Pasado" para un turno futuro a menos de 1 hora. | Media | Definir en specs y diseño el texto de ese estado. |
| Sin documentar la convención, el defecto vuelve a aparecer. | Media | Skill, glosario y `AGENTS.md` en la unidad 2. |
| El cambio de límites de ADM-004 mueve reservas de un mes a otro en reportes ya vistos. | Baja | Es la corrección buscada; no se tocan datos guardados. |

## Plan de reversa

- No hay migraciones ni cambios de datos: revertir es solo revertir commits.
- **Unidad 1:** `git revert` del commit del backend. Vuelve la comparación `start <= new Date()` y los límites UTC de las métricas. Las pruebas nuevas se van con el mismo commit.
- **Unidad 2:** `git revert` del commit del frontend y la documentación. Si se revierte solo esta unidad, el frontend vuelve a ocultar turnos antes de tiempo, pero el backend sigue rechazando lo que corresponde: no se crean reservas inválidas.
- Si ya se integró en `main`, se revierte en `desarrollo` y se integra de nuevo por fast-forward.

## Dependencias

- Ninguna dependencia externa nueva. Requiere soporte de `Intl` con zonas IANA en Node y en el navegador (ya disponible).

## Criterios de éxito

- [ ] A las 16:00 de Buenos Aires, un jugador puede reservar el turno de las 17:00 y recibe 400 con "Los turnos se pueden reservar hasta 1 hora antes de su inicio." para el de las 16:30 (o cualquiera a menos de 60 minutos).
- [ ] Un turno ya iniciado sigue respondiendo 400 con "No se puede reservar un turno pasado." en las tres vías.
- [ ] El dueño puede cargar desde el panel un turno que empieza en 10 minutos y no uno que ya empezó.
- [ ] La reserva de invitado aplica la misma regla que el jugador.
- [ ] A las 22:00 de Buenos Aires, la grilla del jugador y la del panel muestran el día local, no el siguiente.
- [ ] Una reserva creada a las 22:00 locales del último día del mes se cuenta en ese mes en las métricas.
- [ ] `npm run test:unit`, `npm test` contra la base descartable y `npx tsc --noEmit` del backend pasan; `npm run lint` y `npm run build` del frontend pasan.
