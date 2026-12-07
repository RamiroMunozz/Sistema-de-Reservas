# Delta spec: reservas (cambio `registro-jugadores`)

La vista del dueño incluye el teléfono del usuario de cada reserva con cuenta. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`.

| Requisito | Tramo |
|---|---|
| RES-013, RES-016 | T2 |

## MODIFICADO

### RES-013: Agenda diaria del dueño

El sistema DEBE devolver con `GET /bookings/admin/daily?date` (solo `DUENO`) las reservas del negocio del dueño no canceladas y no vencidas (estado distinto de `CANCELLED` y `EXPIRED`) cuyo `startTime` cae en el día UTC indicado, ordenadas por `startTime` ascendente, con la cancha incluida y, según el titular, el usuario (`id`, `firstName`, `lastName`, `email` y `phone`, con `phone` `null` si la cuenta no tiene teléfono) o `null` si es una reserva de invitado. Cada reserva DEBE incluir `depositAmount`, `depositStatus` y `refundDue` (PAG-023), sus pagos registrados con motivo y reembolso (PAG-026) y los datos del invitado (`guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`). NO DEBE incluir las reservas `PENDING` vencidas, las `EXPIRED` ni las de otros negocios.

Motivo: el dueño necesita el teléfono del jugador con cuenta para contactarlo (ADM-016).
(Previously: el usuario se limitaba a `id`, `firstName`, `lastName` y `email`.)

#### Escenario: Día con reservas
- Dado un `DUENO` y reservas no canceladas de su negocio en la fecha
- Cuando consulta la agenda
- Entonces recibe 200 con las reservas ordenadas por hora y sin las canceladas

#### Escenario: Día sin reservas
- Dado un `DUENO` y una fecha sin reservas
- Cuando consulta la agenda
- Entonces recibe 200 con lista vacía

#### Escenario: Reserva con cuenta
- Dado un `DUENO` y una reserva de su negocio en la fecha, de un jugador con teléfono "5491155551234"
- Cuando consulta la agenda
- Entonces la reserva figura con `user.phone` "5491155551234"

#### Escenario: Reserva de invitado
- Dado un `DUENO` y una reserva de invitado `PENDING` vigente de su negocio en la fecha
- Cuando consulta la agenda
- Entonces la reserva figura con `user` nulo, `guestFirstName`, `guestLastName`, `guestPhone` y `depositStatus`

#### Escenario: Reserva pendiente vencida
- Dado un `DUENO` y una reserva de invitado `PENDING` con `expiresAt` en el pasado
- Cuando consulta la agenda
- Entonces esa reserva no figura

#### Escenario: Reserva EXPIRED
- Dado un `DUENO` y una reserva `EXPIRED` en la fecha
- Cuando consulta la agenda
- Entonces esa reserva no figura

#### Escenario: Reservas de otro negocio
- Dados los negocios A y B con reservas en la misma fecha
- Cuando el dueño de A consulta la agenda de esa fecha
- Entonces solo figuran reservas de A

### RES-016: Creación de reserva por el dueño

El sistema DEBE permitir a un `DUENO` crear una reserva con `POST /bookings/admin/create` (mismo cuerpo que RES-001 con `paymentMethod` obligatorio) sobre una cancha de su negocio y para cualquier turno que no haya empezado según el ahora del negocio (RES-004), sin anticipación mínima, respondiendo 201 con la reserva en la vista del dueño; la reserva queda a nombre del propio dueño autenticado, `CONFIRMED` y con el negocio de la cancha (RES-036). Una cancha de otro negocio DEBE rechazarse según RES-004.

La vista del dueño es la misma del listado de `administracion` (ADM-008), como lista de campos permitidos: `id`, `userId`, `courtId`, `startTime`, `endTime`, `totalPrice` (número), `status`, `paymentMethod`, `guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`, `expiresAt`, `depositAmount`, `createdAt`, `updatedAt`, `court` (la cancha), `user` (solo `id`, `firstName`, `lastName`, `email` y `phone`, con `phone` `null` si la cuenta no tiene teléfono), `depositStatus`, `refundDue` (PAG-023) y `payments` (PAG-026). La respuesta NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId`, `depositPaidAtCancel` ni la contraseña del usuario.

Motivo: la vista del dueño pasa a incluir el teléfono del usuario (ADM-008).
(Previously: `user` tenía solo `id`, `firstName`, `lastName` y `email`.)

#### Escenario: Alta válida

- Dado un `DUENO` y un turno libre en una cancha de su negocio
- Cuando crea la reserva con `paymentMethod` `CASH`
- Entonces responde 201 y el `userId` es el del dueño

#### Escenario: Respuesta en la vista del dueño

- Dado un `DUENO` y una cancha de su negocio con `pricePerSlot` 25000 y un turno libre
- Cuando crea la reserva
- Entonces `totalPrice` es el número 25000, `depositAmount`, `depositStatus` y `refundDue` son nulos, `payments` es una lista vacía, `user` tiene solo `id`, `firstName`, `lastName`, `email` y `phone`, y la respuesta no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Dueño sin teléfono

- Dado un `DUENO` cuya cuenta no tiene teléfono
- Cuando crea la reserva
- Entonces responde 201 y `user.phone` es `null`

#### Escenario: Turno ocupado

- Dado un turno ya reservado
- Cuando el `DUENO` intenta crearlo
- Entonces responde 409

#### Escenario: Cancha de otro negocio

- Dados los negocios A y B y una cancha activa de B con el turno libre
- Cuando el dueño de A intenta crear una reserva sobre esa cancha
- Entonces responde 400 con "La cancha no existe." (RES-004), igual que para una cancha inexistente, y no se crea ninguna reserva

#### Escenario: Turno que empieza en 10 minutos

- Dado un `DUENO` y un turno libre de su negocio que empieza dentro de 10 minutos según el ahora del negocio
- Cuando crea la reserva
- Entonces responde 201 con la reserva `CONFIRMED`

#### Escenario: Turno ya iniciado

- Dado un turno que empezó hace 1 minuto según el ahora del negocio
- Cuando el `DUENO` intenta crearlo
- Entonces responde 400 con "No se puede reservar un turno pasado." y no se crea la reserva
