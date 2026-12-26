# Delta spec: canchas (cambio `configuracion-y-empleados`)

El empleado con el acceso `ADMINISTRAR_CANCHAS` crea, edita, fija precios y horarios, activa y desactiva las canchas de su negocio. Al archivar el cambio, esta delta se fusiona en `openspec/specs/canchas/spec.md`.

En los requisitos que no se copian aquí y que nombran al `DUENO` o al "dueño" en la gestión de canchas (CAN-009, CAN-010, CAN-018 a CAN-021), la regla rige igual para un empleado del mismo negocio con `ADMINISTRAR_CANCHAS` (AUT-039, AUT-042): mismos códigos y mensajes, y el negocio sale siempre del token.

## MODIFICADO

### CAN-011: Protección de la gestión de canchas

El sistema DEBE exigir token válido y rol `DUENO` o `EMPLEADO` en `POST /api/v1/admin/courts`, `PATCH /api/v1/admin/courts/:id` y `PUT /api/v1/admin/courts/:id/horarios`: 401 sin token o con token inválido o vencido, o de un empleado desactivado (AUT-039), y 403 con "No tienes los permisos necesarios para realizar esta acción" para un `JUGADOR`, un `SUPER_ADMIN` o un `EMPLEADO` sin el permiso `ADMINISTRAR_CANCHAS` (AUT-042). El porcentaje de seña del complejo (`/api/v1/admin/complexes/:id/deposit-percent`) sigue siendo solo del `DUENO` (ADM-015, AUT-040).

Motivo: el empleado gestiona las canchas; la seña es dinero del negocio y queda con el dueño.
(Previously: exigía el rol `DUENO`.)

#### Escenario: Usuario sin rol del personal
- Dado un usuario autenticado con rol `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a `POST /api/v1/admin/courts`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción"

#### Escenario: Sin token
- Dada una solicitud sin cabecera `Authorization`
- Cuando llama a `PATCH /api/v1/admin/courts/:id`
- Entonces responde 401 con "Token no proporcionado o inválido."

#### Escenario: Empleado sin el permiso
- Dado un empleado activo de A sin `ADMINISTRAR_CANCHAS`
- Cuando llama a `POST`, `PATCH` o `PUT .../horarios`
- Entonces responde 403 y ninguna cancha cambia

#### Escenario: Empleado gestiona una cancha
- Dado un empleado activo de A con `ADMINISTRAR_CANCHAS`
- Cuando crea una cancha en un complejo de A, cambia su precio, sus horarios y la desactiva
- Entonces cada pedido responde como para el dueño (201 y 200)

#### Escenario: Empleado sobre una cancha de otro negocio
- Dado un empleado de A con `ADMINISTRAR_CANCHAS` y una cancha de B
- Cuando llama a `PATCH` o a `PUT .../horarios` con su id
- Entonces responde 404 con "Cancha no encontrada", igual que para una cancha inexistente, y la cancha de B no cambia

### CAN-016: Canchas del panel del dueño

El sistema DEBE devolver con `GET /api/v1/admin/complexes` (personal del negocio: `DUENO` o `EMPLEADO`) los complejos del negocio de quien consulta, ordenados por `createdAt` ascendente, cada uno con `id`, `name`, `address`, `depositPercent` y `courts`. `courts` DEBE contener todas las canchas del complejo, activas e inactivas, ordenadas por `name`, y cada cancha DEBE incluir, además de sus datos, `reservasFuturas`: un entero mayor o igual que 0. NO DEBE incluir complejos, canchas ni reservas de otros negocios. DEBE responder 401 sin token válido y 403 a un `JUGADOR` o un `SUPER_ADMIN`.

`reservasFuturas` DEBE contar las reservas de esa cancha cuyo turno todavía no empezó y que están `CONFIRMED`, o `PENDING` no vencidas (`expiresAt` nulo o posterior al instante actual). "Todavía no empezó" significa `startTime` posterior al ahora del negocio (hora de reloj de `America/Argentina/Buenos_Aires` con rótulo UTC, RES-019), nunca al instante real. NO DEBE contar el turno en curso ni las reservas `COMPLETED`, `CANCELLED` o `EXPIRED`.

Motivo: el empleado necesita la lista de canchas para la grilla y para gestionarlas.
(Previously: la lista era solo del `DUENO`.)

#### Escenario: Activas e inactivas
- Dado un complejo del negocio A con una cancha activa y una inactiva
- Cuando el dueño o un empleado de A llama a `GET /api/v1/admin/complexes`
- Entonces responde 200 y `courts` contiene las dos, cada una con su `isActive` y su `reservasFuturas`

#### Escenario: Cancha sin reservas futuras
- Dada una cancha sin reservas
- Cuando el dueño consulta sus complejos
- Entonces la cancha figura con `reservasFuturas` 0

#### Escenario: Estados que cuentan
- Dada una cancha con turnos que aún no empezaron: uno `CONFIRMED`, uno `PENDING` con `expiresAt` en el futuro, uno `PENDING` con `expiresAt` en el pasado, uno `COMPLETED`, uno `CANCELLED` y uno `EXPIRED`
- Cuando el dueño consulta sus complejos
- Entonces `reservasFuturas` es 2

#### Escenario: Frontera según la hora del negocio
- Dado el instante real `2030-01-15T19:00:00.000Z` (el ahora del negocio es `2030-01-15T16:00:00.000Z`) y reservas `CONFIRMED` de una cancha con `startTime` `2030-01-15T15:00:00.000Z`, `2030-01-15T16:00:00.000Z` y `2030-01-15T17:00:00.000Z`
- Cuando el dueño consulta sus complejos
- Entonces `reservasFuturas` es 1 (solo la de las 17:00)

#### Escenario: Aislamiento entre negocios
- Dados los negocios A y B, cada uno con canchas activas, inactivas y reservas futuras
- Cuando el dueño o un empleado de A llama a `GET /api/v1/admin/complexes`
- Entonces la respuesta no contiene complejos ni canchas de B y los contadores solo reflejan reservas de A

#### Escenario: Usuario sin rol del personal
- Dado un token con rol `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a `GET /api/v1/admin/complexes`
- Entonces responde 403

#### Escenario: Sin token
- Dado un pedido sin token
- Cuando llama a `GET /api/v1/admin/complexes`
- Entonces responde 401
