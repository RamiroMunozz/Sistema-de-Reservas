## Exploración: anticipacion-reserva

### Estado actual

- Los turnos se guardan como hora de reloj del negocio rotulada UTC: el frontend arma `${fecha}T${hora}:00.000Z` (`BookingsPage.tsx:173,194,233,298` y `AdminDashboard.tsx:567`).
- `validarTurnoReservable` (`booking.service.ts:55-96`) rechaza con `start <= new Date()` (línea 85), que compara esa hora de reloj con el instante real. En Argentina (UTC-3) los turnos se cierran 3 horas antes.
- La usan las tres vías de alta: `createBooking`, `createAdminBooking` y `ReservaInvitadoService.crear`. Es la única comparación de este tipo en `backend/src`.
- No existe ninguna noción de zona horaria en el código ni en las specs.

### Clasificación de comparaciones y derivaciones de fecha

**A. Hora de reloj frente a instante real (cambiar)**

| Lugar | Qué hace hoy | Cambio |
|---|---|---|
| `backend/src/modules/bookings/booking.service.ts:85` | Rechaza `start <= new Date()` | Comparar con el "ahora" del negocio. Jugador e invitado: `start - ahora >= 60 min`. Dueño: `start > ahora`. |
| `frontend/src/pages/BookingsPage.tsx:67,119,171-173` | `isSlotPast` compara el turno con `Date.now()` | "Ahora" del negocio y regla de 60 min. |
| `frontend/src/pages/BookingsPage.tsx:61-63` | "Hoy" según UTC; desde las 21:00 muestra mañana | "Hoy" del negocio. |
| `frontend/src/pages/MyBookingsPage.tsx:46,56,153-156` | Oculta "Cancelar" 3 horas antes del turno | "Ahora" del negocio. |
| `frontend/src/pages/AdminDashboard.tsx:259-261` | Fecha inicial de la grilla y del turno manual según UTC | "Hoy" del negocio. |
| `frontend/src/pages/AdminDashboard.tsx:325-333` | "Mes actual" de las métricas según UTC | Mes del negocio. |

**B. Caso límite: métricas**

`admin.service.ts:80-87` filtra `createdAt` (instante real) entre `00:00:00.000Z` y `23:59:59.999Z` (ADM-004). El mes queda corrido 3 horas. Si solo cambia el mes en el frontend, las reservas creadas entre las 21:00 y las 24:00 del último día quedan fuera del mes que se muestra en ese momento. Alinear los límites modifica ADM-004.

**C. Instantes reales (no cambiar)**

`expiresAt` (vencimiento, barrido, bloqueo de cancha, filtros, vistas, reserva de invitado y pagos), cuenta regresiva de `ReservaInvitadoPage`, `expiration_date_to` de Mercado Pago, `state` de OAuth, `refundedAt` y `/health`.

**D. Correctos (sin cambios)**

Disponibilidad y agenda, solapamiento del webhook, cancelación, reintento de pago, creación de preferencia y formateos con `getUTC*`.

### Áreas afectadas

- `backend/src/core/` (función nueva de hora del negocio).
- `backend/src/modules/bookings/booking.service.ts`: regla y firma de `validarTurnoReservable` y sus llamadas.
- `backend/src/modules/public/reservaInvitado.service.ts:55-60`.
- `frontend/src/utils/`, `BookingsPage.tsx`, `MyBookingsPage.tsx`, `AdminDashboard.tsx`.
- `backend/src/modules/admin/admin.service.ts` solo si se alinean las métricas.
- Skill `dominio-reservas`, glosario y aclaración de la regla "UTC Estricto".

### Requisitos afectados

| Requisito | Cambio |
|---|---|
| RES-004 | Regla temporal contra la hora del negocio, con anticipación según la vía. |
| RES-005 | La regla temporal del dueño pasa a ser distinta. |
| RES-016 | El dueño carga cualquier turno que no haya empezado. |
| RES-019 | `startTime`/`endTime` son hora de reloj de `America/Argentina/Buenos_Aires` rotulada UTC. |
| RES-020 | Horarios deshabilitados y fecha inicial de la grilla. |
| RES-021 | Visibilidad del botón "Cancelar". |
| RES-023 | Escenarios (menos de 1 hora; 400 antes que 503). |
| ADM-012 | Fecha inicial: hoy del negocio. |
| ADM-011 | Mes actual del negocio. |
| ADM-004 | Solo si se alinean los límites del backend. |

La observación 15 de `reservas` queda parcialmente desactualizada.

### Enfoques

| Enfoque | A favor | En contra |
|---|---|---|
| 1. Convertir "ahora" a hora de reloj rotulada UTC con `Intl` y la zona IANA | Sin dependencias; compara directo con lo guardado | Función duplicada en backend y frontend |
| 2. Restar 3 horas fijas | Mínimo | Número mágico |
| 3. Convertir cada `startTime` a instante real | Explícito | Más complejo, sin beneficio |
| 4. Librería de zonas horarias | API clara | Dependencia nueva en dos paquetes |

### Recomendación

Enfoque 1: función pura que reciba un instante y devuelva el `Date` cuyos campos UTC son la hora de Buenos Aires (`hourCycle: "h23"`), con la zona como constante. `validarTurnoReservable` recibe un parámetro obligatorio con la regla. Un `DUENO` que reserve desde la página pública usa `POST /bookings` y recibe la regla de jugador.

### Casos borde

- Exactamente 60:00 de diferencia: se permite; 59:59.999: se rechaza.
- Dueño con `start == ahora`: se rechaza.
- Entre las 21:00 y las 23:59 locales el día UTC ya es el siguiente: probar "hoy", fin de mes y fin de año.
- A las 23:30 locales, el turno de las 00:00 queda a menos de 1 hora.
- Frontend: `ahora` solo se renueva al cargar la disponibilidad; el backend responde 400 si el turno ya cerró.
- La reserva de invitado vence a los 15 minutos, siempre antes del inicio del turno.

### Pruebas existentes

- Ninguna depende del defecto (fechas muy lejanas o claramente pasadas).
- `validacionReservas.test.ts:155,258` y `reservaInvitadoCrear.test.ts:336,498` aseveran "No se puede reservar un turno pasado.": conservar ese mensaje para turnos ya iniciados.
- `validacionReservas.test.ts:615,624,636` llaman a `validarTurnoReservable` con cuatro argumentos.
- Pruebas nuevas en el proyecto `unit`, con `vi.useFakeTimers({ toFake: ["Date"] })`.
- El frontend no tiene pruebas: lint, build y prueba manual.

### Estimación

| Parte | Líneas |
|---|---|
| Backend: función y servicios | 55-70 |
| Backend: pruebas | 150-200 |
| Frontend | 60-75 |
| Código y pruebas | 270-340 |
| Alinear métricas (opcional) | +30-45 |
| Delta specs y documentación | +150-220 |

División sugerida: unidad 1, backend con pruebas (unas 220 líneas); unidad 2, frontend y documentación.

### Riesgos

- Las dos funciones duplicadas pueden divergir y el frontend no tiene pruebas.
- Depende de los datos de zona horaria de Node y del navegador.
- Sin documentar la convención, el defecto puede repetirse.
- La grilla etiquetaría "Pasado" un turno futuro a menos de 1 hora.

### Preguntas abiertas

1. Mensaje para un turno futuro a menos de 1 hora. Sugerido: "Los turnos se pueden reservar hasta 1 hora antes de su inicio.".
2. Métricas: alinear también los límites de `createdAt` en el backend a la hora local (modifica ADM-004) o cambiar solo el mes que pide el panel.
