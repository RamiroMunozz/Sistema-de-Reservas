# Spec: canchas

## Propósito

Describe el catálogo de canchas tal como está implementado hoy (multi-tenant): el modelo `Court`/`CourtSchedule`, la consulta pública (listado, detalle y disponibilidad por cancha), el alta y la modificación por parte de un administrador, y las pantallas del frontend que las muestran y las gestionan. El dueño edita el horario de cada cancha por día de la semana (apertura, cierre y duración del turno) y la disponibilidad genera los turnos de ese horario, incluido el cierre pasada la medianoche; una cancha sin horario cargado se comporta como el horario por defecto (08:00 a 23:00 con turnos de 60 minutos). El empleado con el acceso `ADMINISTRAR_CANCHAS` (AUT-042) crea, edita, fija precios y horarios, y activa y desactiva las canchas de su negocio (CAN-011).

## Requisitos

### CAN-001: Listado público de canchas activas

El sistema DEBE devolver, sin autenticación y dentro del negocio indicado por su slug, las canchas con `isActive = true` cuyo complejo pertenece a ese negocio, ordenadas por `pricePerSlot` ascendente, y DEBE incluir en cada una su complejo (`complex`) limitado a `id`, `name`, `address`, `phone` y `depositPercent`. Responde 200 con un arreglo. NO DEBE devolver canchas inactivas ni canchas de otros negocios: no existe un catálogo que mezcle negocios. Para un slug inexistente o un negocio inactivo se rige por NEG-005 (404).

Motivo: la grilla pública informa el porcentaje de seña antes de reservar.
(Previously: `complex` se limitaba a `id`, `name`, `address` y `phone`.)

#### Escenario: Listado con canchas activas
- Dado un negocio con canchas activas de distintos `pricePerSlot`
- Cuando se consulta su catálogo sin token
- Entonces responde 200 con un arreglo ordenado de menor a mayor `pricePerSlot`, y cada elemento tiene la propiedad `complex`

#### Escenario: Porcentaje de seña
- Dada una cancha activa de un complejo con `depositPercent` 30
- Cuando se consulta el catálogo
- Entonces su `complex` contiene `depositPercent` 30 y no contiene `negocioId`

#### Escenario: Cancha inactiva excluida
- Dada una cancha del negocio con `isActive = false`
- Cuando se consulta su catálogo
- Entonces la cancha no aparece en el resultado

#### Escenario: Sin canchas activas
- Dado un negocio sin canchas activas
- Cuando se consulta su catálogo
- Entonces responde 200 con un arreglo vacío

#### Escenario: Canchas de otro negocio
- Dados los negocios A y B con canchas activas cada uno
- Cuando se consulta el catálogo del negocio A
- Entonces el resultado contiene solo canchas de A

#### Escenario: Filtro por complejo de otro negocio
- Dado el `complexId` de un complejo del negocio B
- Cuando se consulta el catálogo del negocio A con ese `complexId`
- Entonces responde 200 con un arreglo vacío

#### Escenario: Slug inexistente o negocio inactivo
- Dado un slug inexistente o el de un negocio con `activo` en falso
- Cuando se consulta su catálogo
- Entonces responde 404 "Negocio no encontrado"

### CAN-002: Filtros del listado

El sistema DEBE aceptar en `GET /api/v1/negocios/:slug/courts` los parámetros opcionales `sport` (texto), `surface` (`SINTETICO`, `CEMENTO`, `POLVO_LADRILLO`, `PARQUET`), `isIndoor`, `maxPrice` y `complexId` (UUID), y DEBE aplicarlos combinados (todos a la vez). `sport` DEBE normalizarse (CAN-023) y compararse por igualdad con el deporte de la cancha. `maxPrice` DEBE incluir las canchas con `pricePerSlot` menor o igual al valor. `isIndoor` DEBE interpretarse como `true` solo si el valor es exactamente la cadena `true`; cualquier otro valor se interpreta como `false`.

Motivo: el deporte es texto libre normalizado y ya no una enumeración.
(Previously: `sport` solo admitía `FUTBOL_5`, `FUTBOL_7`, `PADEL` y `TENIS`.)

#### Escenario: Filtro por deporte
- Dadas canchas de varios deportes en un negocio activo
- Cuando se llama a `GET /api/v1/negocios/:slug/courts` con `sport` "fútbol 5" (codificado en la URL)
- Entonces responde 200 y todas las canchas devueltas tienen `sport = fútbol 5`

#### Escenario: Filtro con un valor anterior
- Dadas canchas con el deporte `fútbol 5`
- Cuando se llama a `GET /api/v1/negocios/:slug/courts?sport=FUTBOL_5`
- Entonces responde 200 con las mismas canchas que el filtro por "fútbol 5"

#### Escenario: Filtro escrito sin tilde ni minúsculas
- Dadas canchas con el deporte `fútbol 8`
- Cuando se llama a `GET /api/v1/negocios/:slug/courts?sport=Futbol8`
- Entonces responde 200 con esas canchas

#### Escenario: Coincidencia exacta
- Dadas canchas de `fútbol 5` y de `fútbol 11`
- Cuando se llama a `GET /api/v1/negocios/:slug/courts?sport=futbol`
- Entonces responde 200 con un arreglo vacío

#### Escenario: Filtros combinados
- Dadas canchas de pádel de distintos precios
- Cuando se llama a `GET /api/v1/negocios/:slug/courts?sport=PADEL&maxPrice=20000`
- Entonces solo se devuelven canchas de pádel con `pricePerSlot` menor o igual a 20000

#### Escenario: `isIndoor` distinto de `true`
- Dado el parámetro `isIndoor=1`
- Cuando se llama a `GET /api/v1/negocios/:slug/courts?isIndoor=1`
- Entonces se filtran las canchas con `isIndoor = false`

### CAN-003: Validación de los filtros del listado

El sistema DEBE responder 400 con el cuerpo de error de validación (`detail`: "Los datos enviados no cumplen con el formato requerido." y la lista `errors` con `field` y `message`) cuando `sport` está vacío, repetido o no cumple las reglas de CAN-023, cuando `surface` no pertenece a su enumeración, cuando `complexId` no es un UUID ("El complexId debe ser un UUID válido") o cuando `maxPrice` no es un número positivo ("El precio debe ser un número positivo"). Un `sport` válido que ninguna cancha del catálogo tiene NO es un error: DEBE responder 200 con un arreglo vacío.

Motivo: sin una lista cerrada de deportes, un deporte sin canchas es una consulta válida sin resultados.
(Previously: un `sport` fuera de la enumeración respondía 400.)

#### Escenario: Deporte sin canchas
- Dado un negocio sin canchas de golf
- Cuando se llama a `GET /api/v1/negocios/:slug/courts?sport=golf`
- Entonces responde 200 con un arreglo vacío

#### Escenario: Deporte mal formado
- Dados `sport=`, `sport=11`, `sport=golf!`, un `sport` de 41 caracteres y el parámetro `sport` repetido
- Cuando se llama a `GET /api/v1/negocios/:slug/courts` con cada uno
- Entonces responde 400 con `errors` que incluye el campo `sport`

#### Escenario: Precio máximo no positivo
- Dado `maxPrice=0` o `maxPrice=abc`
- Cuando se llama a `GET /api/v1/negocios/:slug/courts`
- Entonces responde 400 con el mensaje "El precio debe ser un número positivo"

### CAN-004: Detalle de una cancha

El sistema DEBE devolver con `GET /api/v1/negocios/:slug/courts/:id`, sin autenticación y dentro del negocio indicado por su slug, la cancha con su complejo (`complex`) limitado a `id`, `name`, `address`, `phone` y `depositPercent`, como en el listado (CAN-001), y sus horarios (`schedules`) ordenados por `dayOfWeek` ascendente. NO DEBE exponer ningún otro dato del complejo; en particular, `negocioId`. DEBE responder 404 con "La cancha solicitada no existe o se encuentra inactiva" si la cancha no existe, tiene `isActive = false` o pertenece a otro negocio, con la misma respuesta en los tres casos (NEG-010).

Motivo: el detalle sigue la misma forma del complejo que el listado.
(Previously: `complex` no incluía `depositPercent`.)

#### Escenario: Cancha activa

- Dada una cancha activa del negocio con horarios cargados
- Cuando se consulta su detalle en ese negocio
- Entonces responde 200 con la cancha, su `complex` y sus `schedules` ordenados por día de la semana

#### Escenario: Complejo limitado

- Dada una cancha activa de un complejo con `depositPercent` 30
- Cuando se consulta su detalle
- Entonces `complex` contiene solo `id`, `name`, `address`, `phone` y `depositPercent`, sin `negocioId`

#### Escenario: Cancha inactiva o inexistente

- Dado un `id` de una cancha inactiva o que no existe
- Cuando se consulta su detalle
- Entonces responde 404 con "La cancha solicitada no existe o se encuentra inactiva"

#### Escenario: Cancha de otro negocio

- Dada una cancha activa del negocio B
- Cuando se consulta su detalle con el slug del negocio A
- Entonces responde 404 con "La cancha solicitada no existe o se encuentra inactiva", igual que para una cancha inexistente
### CAN-005: Generación de turnos de la disponibilidad

El sistema DEBE devolver con `GET /api/v1/negocios/:slug/courts/:id/availability?date=YYYY-MM-DD` (sin autenticación) un objeto con `courtId`, `courtName`, `pricePerSlot`, `date` y `slots`, donde cada slot tiene `startTime` y `endTime` (ISO 8601 en UTC, con los minutos que correspondan) e `isAvailable`. Los slots DEBEN ser los turnos del día calendario de `date` según CAN-022: los de madrugada del horario del día anterior, si ese horario cruza la medianoche, y los turnos del horario del día de `date` que empiezan ese día, con la duración `slotDurationMinutes` de la fila que los rige, en orden ascendente por `startTime`. Un turno cuyo fin cae en el día siguiente (por ejemplo, de 23:00 a 24:00 o de 23:30 a 01:00) DEBE figurar en el día en que empieza, con su `endTime` real. Si la cancha no tiene horario para un día, DEBE usar 08:00 a 23:00 con turnos de 60 minutos. Un día cerrado, sin turnos de madrugada del día anterior, DEBE responder 200 con `slots` vacío. Los turnos del día siguiente que provienen del horario de `date` NO DEBEN figurar en esta respuesta.

Motivo: la disponibilidad ignoraba los minutos del horario, duplicaba el horario por defecto y no podía representar días cerrados ni cierres pasada la medianoche.
(Previously: los slots se generaban de forma consecutiva desde la hora entera de apertura hasta la de cierre del `CourtSchedule` del día de la semana UTC de `date`, y el último podía terminar después del cierre.)

#### Escenario: Cancha con horario para el día
- Dada una cancha con `CourtSchedule` de 08:00 a 23:00 y `slotDurationMinutes` 60 para el día consultado
- Cuando se consulta la disponibilidad
- Entonces devuelve 15 slots consecutivos, de 08:00 a 09:00 hasta 22:00 a 23:00 (UTC)

#### Escenario: Cancha sin horario para el día
- Dada una cancha sin `CourtSchedule` para el día de la semana consultado
- Cuando se consulta la disponibilidad
- Entonces devuelve los slots de 08:00 a 23:00 con turnos de 60 minutos

#### Escenario: Duración de 90 minutos con apertura con minutos
- Dada una cancha con horario de 08:30 a 22:30 y turnos de 90 minutos el día consultado
- Cuando se consulta la disponibilidad
- Entonces devuelve 9 slots, de 08:30 a 10:00 hasta 20:30 a 22:00, cada uno con su `endTime` real

#### Escenario: Duración de 15 minutos
- Dada una cancha con horario de 10:00 a 11:00 y turnos de 15 minutos
- Cuando se consulta la disponibilidad
- Entonces devuelve 4 slots, de 10:00 a 10:15 hasta 10:45 a 11:00

#### Escenario: Día cerrado
- Dada una cancha con `openTime` igual a `closeTime` el día consultado y sin horario nocturno del día anterior
- Cuando se consulta la disponibilidad
- Entonces responde 200 con `slots` vacío

#### Escenario: Turno de madrugada en el día siguiente
- Dada una cancha con el viernes de 18:00 a 01:00 con turnos de 60 minutos y el sábado de 18:00 a 23:00
- Cuando se consulta la disponibilidad del sábado
- Entonces el primer slot es de 00:00 a 01:00 del sábado, siguen los de 18:00 a 19:00 hasta 22:00 a 23:00, y entre las 01:00 y las 18:00 no hay slots

#### Escenario: Disponibilidad del día del cierre nocturno
- Dada la misma cancha
- Cuando se consulta la disponibilidad del viernes
- Entonces los slots son de 18:00 a 19:00 hasta 23:00 a 24:00 (`endTime` a las 00:00 del sábado) y no incluyen el de 00:00 a 01:00 del sábado

#### Escenario: Cierre "00:00"
- Dada una cancha con horario de 08:00 a 00:00 con turnos de 60 minutos
- Cuando se consulta la disponibilidad
- Entonces el último slot es de 23:00 a 24:00 y no hay slots de madrugada en el día siguiente por ese horario

#### Escenario: Turno que termina después de las 24:00
- Dada una cancha con horario de 20:00 a 01:00 con turnos de 90 minutos (turnos de 20:00 a 21:30, de 21:30 a 23:00 y de 23:00 a 00:30)
- Cuando se consulta la disponibilidad de ese día
- Entonces el último slot es de 23:00 a 00:30 del día siguiente, con su `endTime` real, y no figura en la disponibilidad del día siguiente

### CAN-006: Ocupación de los turnos de la disponibilidad

El sistema DEBE marcar `isAvailable = false` en un slot cuando se solapa con alguna reserva de la cancha con estado distinto de `CANCELLED` y `EXPIRED` cuyo `startTime` cae dentro del día UTC consultado, y `isAvailable = true` en caso contrario. Esto incluye los bloqueos de turnos del dueño (estado `BLOCKED`, RES-041 a RES-045): un turno bloqueado DEBE salir `isAvailable = false`, y la respuesta NO DEBE distinguirlo de un turno reservado ni incluir la nota, el estado ni ningún campo nuevo: la forma de la respuesta no cambia. Un turno vuelve a salir disponible apenas se libera el bloqueo (RES-044). NO DEBE considerar las reservas `PENDING` vencidas (`expiresAt` menor o igual al instante actual), aunque el barrido aún no las haya pasado a `EXPIRED`. Un slot contiguo a una reserva o a un bloqueo (sin solapamiento) DEBE quedar disponible.

Motivo: el turno de una reserva de invitado sin pagar se libera a los 15 minutos y la reserva pasa a `EXPIRED` (RES-035); y el bloqueo de turnos ocupa el turno sin revelar su causa al público.
(Previously: toda reserva distinta de `CANCELLED` ocupaba el slot; el texto no mencionaba los bloqueos.)

#### Escenario: Slot ocupado
- Dada una reserva `CONFIRMED` de 10:00 a 11:00 UTC en esa cancha y fecha
- Cuando se consulta la disponibilidad
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = false` y los slots 09:00 a 10:00 y 11:00 a 12:00 tienen `isAvailable = true`

#### Escenario: Reserva cancelada
- Dada una reserva `CANCELLED` de 10:00 a 11:00 UTC
- Cuando se consulta la disponibilidad
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = true`

#### Escenario: Reserva pendiente vigente
- Dada una reserva de invitado `PENDING` de 10:00 a 11:00 UTC con `expiresAt` en el futuro
- Cuando se consulta la disponibilidad
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = false`

#### Escenario: Reserva pendiente vencida
- Dada una reserva de invitado `PENDING` de 10:00 a 11:00 UTC con `expiresAt` en el pasado
- Cuando se consulta la disponibilidad
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = true`

#### Escenario: Reserva EXPIRED
- Dada una reserva `EXPIRED` de 10:00 a 11:00 UTC
- Cuando se consulta la disponibilidad
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = true`

#### Escenario: Turno bloqueado
- Dado un bloqueo del dueño de 10:00 a 11:00 UTC en esa cancha y fecha
- Cuando se consulta la disponibilidad (sin autenticación)
- Entonces el slot 10:00 a 11:00 tiene `isAvailable = false` y los slots contiguos tienen `isAvailable = true`

#### Escenario: Sin nota ni estado
- Dado un bloqueo con la nota "Torneo" y el mismo día un turno reservado
- Cuando se consulta la disponibilidad
- Entonces cada slot tiene solo `startTime`, `endTime` e `isAvailable`, y el slot bloqueado no se distingue del reservado; la respuesta no contiene "Torneo", `BLOCKED`, `nota` ni `serieId`

#### Escenario: Bloqueo liberado
- Dado un turno bloqueado que el dueño libera
- Cuando se consulta la disponibilidad
- Entonces ese slot tiene `isAvailable = true`

#### Escenario: Bloqueo de otra cancha
- Dado un bloqueo en la cancha 2 de 10:00 a 11:00
- Cuando se consulta la disponibilidad de la cancha 1
- Entonces el slot 10:00 a 11:00 de la cancha 1 tiene `isAvailable = true`

#### Escenario: Turno de madrugada bloqueado
- Dada una cancha con el viernes de 18:00 a 01:00 y un bloqueo del sábado de 00:00 a 01:00
- Cuando se consulta la disponibilidad del sábado
- Entonces el slot 00:00 a 01:00 tiene `isAvailable = false`, y en la del viernes no figura ese slot

### CAN-007: Validación de la disponibilidad

El sistema DEBE responder 400 (error de validación) si `date` falta o no cumple el formato `YYYY-MM-DD` ("El formato de fecha debe ser YYYY-MM-DD"), 422 con "Fecha inválida" si cumple el formato pero no es una fecha real, y 404 con "Cancha no encontrada" si la cancha no existe, está inactiva o pertenece a un negocio distinto del indicado por el slug, con la misma respuesta en los tres casos (NEG-010).

Motivo: la disponibilidad pública se consulta dentro del negocio del slug.
(Previously: 404 solo si la cancha no existía o estaba inactiva.)

#### Escenario: Formato incorrecto
- Dado `date=01-12-2026`
- Cuando se consulta la disponibilidad
- Entonces responde 400 con el mensaje "El formato de fecha debe ser YYYY-MM-DD"

#### Escenario: Fecha inexistente
- Dado `date=2026-13-99`
- Cuando se consulta la disponibilidad
- Entonces responde 422 con "Fecha inválida"

#### Escenario: Cancha inactiva
- Dada una cancha con `isActive = false`
- Cuando se consulta su disponibilidad con una fecha válida
- Entonces responde 404 con "Cancha no encontrada"

#### Escenario: Cancha de otro negocio
- Dada una cancha activa del negocio B
- Cuando se consulta su disponibilidad con el slug del negocio A y una fecha válida
- Entonces responde 404 con "Cancha no encontrada", igual que para una cancha inexistente

### CAN-008: Consulta de canchas sin autenticación

El sistema NO DEBE exigir token ni rol en el listado, el detalle ni la disponibilidad públicos de canchas (CAN-001, CAN-004, CAN-005 y CAN-007), que se resuelven por el slug del negocio (NEG-005).

Motivo: las rutas públicas se consultan por negocio.
(Previously: `GET /api/v1/courts`, `GET /api/v1/courts/:id` y `GET /api/v1/courts/:id/availability` sin token.)

#### Escenario: Visitante anónimo
- Dado un cliente sin cabecera `Authorization`
- Cuando consulta el catálogo, el detalle o la disponibilidad de un negocio activo
- Entonces la solicitud se procesa (no responde 401)

### CAN-009: Alta de cancha por un dueño

El sistema DEBE permitir a un `DUENO` crear una cancha con `POST /api/v1/admin/courts` y cuerpo `complexId` (UUID), `name`, `sport`, `surface`, `pricePerSlot` e `isIndoor` e `isActive` opcionales (por defecto `false` y `true`). A `name` se le DEBEN quitar los espacios de los extremos antes de medirlo y de guardarlo, y el resultado DEBE tener de 3 a 100 caracteres. `sport` es un texto obligatorio que DEBE normalizarse, validarse y guardarse según CAN-023. `pricePerSlot` DEBE ser un número de 1 a 99999999.99 (99.999.999,99) con dos decimales como máximo. El complejo DEBE pertenecer al negocio del dueño. DEBE responder 201 con la cancha creada, 404 con "El complejo especificado no existe" si el complejo no existe o pertenece a otro negocio (misma respuesta en ambos casos, NEG-010), sin crear la cancha, y 400 con el error de validación (CAN-003) si el cuerpo es inválido, sin crear la cancha; un `sport` inválido o ausente DEBE figurar en `errors` con el campo `sport`. Un nombre o un precio fuera de estos límites NO DEBE producir una respuesta 500.

Motivo: el dueño puede cargar cualquier deporte y el sistema lo guarda de una única forma.
(Previously: `sport` era uno de los cuatro valores de la enumeración, sin reglas propias.)

#### Escenario: Alta correcta
- Dado un `DUENO` autenticado y un complejo de su negocio
- Cuando envía un cuerpo válido sin `isIndoor` ni `isActive`
- Entonces responde 201 con la cancha, con `isIndoor = false` e `isActive = true`

#### Escenario: Deporte normalizado al crear
- Dados los valores de `sport` "Futbol 8", "FÚTBOL  8", "futbol8" y "fútbol 8"
- Cuando se envía un alta con cada uno
- Entonces los cuatro responden 201 y las canchas guardan y devuelven `sport` `fútbol 8`

#### Escenario: Valor anterior al crear
- Dado `sport` `FUTBOL_5`
- Cuando se envía el alta
- Entonces responde 201 con `sport` `fútbol 5`

#### Escenario: Deporte libre
- Dado `sport` "Hockey"
- Cuando se envía el alta
- Entonces responde 201 con `sport` `hockey`

#### Escenario: Límites del deporte
- Dados valores de `sport` de 2, 40 y 41 caracteres ya normalizados
- Cuando se envía un alta con cada uno
- Entonces los dos primeros responden 201 y el tercero 400 con `errors` que indica `sport`

#### Escenario: Deporte inválido
- Dado un cuerpo sin `sport`, o con `sport` "", "   ", "a", "11" o "fútbol/8"
- Cuando se envía el alta
- Entonces responde 400 con `errors` que indica `sport` y no se crea la cancha

#### Escenario: Complejo inexistente
- Dado un `complexId` con formato UUID que no corresponde a ningún complejo
- Cuando se envía el alta
- Entonces responde 404 con "El complejo especificado no existe"

#### Escenario: Complejo de otro negocio
- Dados los negocios A y B y un complejo de B
- Cuando el dueño de A envía un alta con el `complexId` de ese complejo
- Entonces responde 404 con "El complejo especificado no existe" y no se crea ninguna cancha

#### Escenario: Cuerpo inválido
- Dado un `name` de 2 caracteres o un `pricePerSlot` igual a 0
- Cuando se envía el alta
- Entonces responde 400 con `errors` que indica el campo inválido

#### Escenario: Nombre con espacios en los extremos
- Dado un `name` "  Cancha 1  "
- Cuando se envía el alta
- Entonces responde 201 y la cancha guarda `name` "Cancha 1"

#### Escenario: Nombre demasiado corto tras recortar
- Dado un `name` "   " o "  ab  "
- Cuando se envía el alta
- Entonces responde 400 con `errors` que indica `name` y no se crea la cancha

#### Escenario: Límite de longitud del nombre
- Dados un `name` de 100 caracteres y otro de 101
- Cuando se envía un alta con cada uno
- Entonces el primero responde 201 y el segundo 400 con `errors` que indica `name`

#### Escenario: Precios en los límites
- Dados los precios 1, 25000.5 y 99999999.99
- Cuando se envía un alta con cada uno
- Entonces los tres responden 201 y se guardan sin alterar su valor

#### Escenario: Precio fuera de rango o con más de dos decimales
- Dados los precios 0.001, 0.99, 25000.555 y 100000000
- Cuando se envía un alta con cada uno
- Entonces responde 400 con `errors` que indica `pricePerSlot` y no se crea la cancha

### CAN-010: Modificación de cancha por un dueño

El sistema DEBE permitir a un `DUENO` modificar una cancha de su negocio con `PATCH /api/v1/admin/courts/:id` y un cuerpo con cualquier subconjunto de los campos de CAN-009, validados con las mismas reglas (incluidos el recorte y la longitud de `name`, la normalización de `sport` de CAN-023 y los límites de `pricePerSlot`), respondiendo 200 con la cancha actualizada. El `PATCH` DEBE modificar únicamente los campos enviados en el cuerpo: NO DEBE aplicar los valores por defecto de CAN-009 (`isIndoor = false`, `isActive = true`) a los campos omitidos; `isIndoor` e `isActive` omitidos DEBEN conservar el valor almacenado. Un campo enviado explícitamente (incluidos `isIndoor` e `isActive`) DEBE reemplazar el valor almacenado. DEBE responder 404 con "Cancha no encontrada" si el `id` (con formato UUID válido, CAN-015) no existe o pertenece a otro negocio (misma respuesta en ambos casos, NEG-010), sin modificar nada. Si el cuerpo trae un `complexId`, ese complejo DEBE pertenecer al negocio del dueño: si no existe o es de otro negocio DEBE responder 404 con "El complejo especificado no existe" sin modificar la cancha; si es propio, la cancha DEBE pasar a ese complejo. Un cuerpo inválido DEBE responder 400 sin modificar la cancha. La modificación DEBE poder desactivar (`isActive = false`) y reactivar (`isActive = true`) una cancha; la búsqueda no filtra por `isActive`.

Motivo: la modificación hereda la normalización del deporte del alta.
(Previously: `sport` se validaba contra la enumeración de cuatro valores.)

#### Escenario: Desactivar una cancha
- Dado un `DUENO` autenticado y una cancha activa de su negocio
- Cuando envía `PATCH /api/v1/admin/courts/:id` con `{ "isActive": false }`
- Entonces responde 200 con la cancha con `isActive = false`, y deja de aparecer en el catálogo público (CAN-001)

#### Escenario: Reactivar una cancha
- Dado un `DUENO` autenticado y una cancha inactiva de su negocio
- Cuando envía `PATCH /api/v1/admin/courts/:id` con `{ "isActive": true }`
- Entonces responde 200 con `isActive = true` y vuelve a aparecer en el catálogo público (CAN-001)

#### Escenario: Mover una cancha a otro complejo propio
- Dado un `DUENO` con dos complejos y una cancha en el primero
- Cuando envía `{ "complexId": <segundo complejo> }`
- Entonces responde 200 y la cancha queda en el segundo complejo

#### Escenario: Cancha inexistente
- Dado un `id` con formato UUID que no corresponde a ninguna cancha
- Cuando se envía la modificación
- Entonces responde 404 con "Cancha no encontrada"

#### Escenario: Cancha de otro negocio
- Dados los negocios A y B y una cancha de B
- Cuando el dueño de A envía `PATCH /api/v1/admin/courts/:id` con el id de esa cancha
- Entonces responde 404 con "Cancha no encontrada", igual que para una cancha inexistente, y la cancha de B no cambia

#### Escenario: Mover una cancha a un complejo de otro negocio
- Dada una cancha del negocio A y un complejo del negocio B
- Cuando el dueño de A envía `{ "complexId": <complejo de B> }`
- Entonces responde 404 con "El complejo especificado no existe" y la cancha conserva su complejo

#### Escenario: Deporte normalizado al modificar
- Dada una cancha de `tenis`
- Cuando el dueño envía `{ "sport": "FÚTBOL  8" }`
- Entonces responde 200 con `sport` `fútbol 8`

#### Escenario: Deporte libre al modificar
- Dada una cancha de `pádel`
- Cuando el dueño envía `{ "sport": "Hockey" }`
- Entonces responde 200 con `sport` `hockey`

#### Escenario: Deporte inválido al modificar
- Dada una cancha de su negocio
- Cuando el dueño envía `{ "name": "Otro nombre", "sport": "11" }`, o un `sport` vacío o de 41 caracteres
- Entonces responde 400 con `errors` que indica `sport` y la cancha no cambia, tampoco su nombre

#### Escenario: Campos omitidos conservan su valor (cancha inactiva)
- Dado un `DUENO` autenticado y una cancha de su negocio con `isActive = false` e `isIndoor = true`
- Cuando envía `PATCH /api/v1/admin/courts/:id` con `{ "name": "Cancha Central" }`
- Entonces responde 200 con `name` "Cancha Central", `isActive = false` e `isIndoor = true`, y los datos enviados a la base para actualizar contienen solo `name`

#### Escenario: Cuerpo vacío
- Dado un `DUENO` autenticado y una cancha de su negocio
- Cuando envía `PATCH /api/v1/admin/courts/:id` con `{}`
- Entonces ningún campo almacenado cambia (en particular `isIndoor` e `isActive` conservan su valor)

#### Escenario: Valores explícitos reemplazan los almacenados
- Dado un `DUENO` autenticado y una cancha de su negocio con `isActive = false` e `isIndoor = false`
- Cuando envía `PATCH /api/v1/admin/courts/:id` con `{ "isActive": true, "isIndoor": true }`
- Entonces responde 200 con `isActive = true` e `isIndoor = true`

#### Escenario: Valor explícito falso
- Dado un `DUENO` autenticado y una cancha de su negocio con `isIndoor = true`
- Cuando envía `PATCH /api/v1/admin/courts/:id` con `{ "isIndoor": false }`
- Entonces responde 200 con `isIndoor = false`

#### Escenario: Campo inválido
- Dado un `DUENO` autenticado y una cancha de su negocio
- Cuando envía `PATCH /api/v1/admin/courts/:id` con `{ "pricePerSlot": 0 }`
- Entonces responde 400 con `errors` que indica el campo `pricePerSlot`

#### Escenario: Nombre recortado al modificar
- Dado un `DUENO` autenticado y una cancha de su negocio
- Cuando envía `{ "name": "  Cancha Central  " }`
- Entonces responde 200 con `name` "Cancha Central"

#### Escenario: Nombre o precio fuera de límites al modificar
- Dado un `DUENO` autenticado y una cancha de su negocio
- Cuando envía un `name` de solo espacios o de 101 caracteres, o un `pricePerSlot` de 25000.555 o 100000000
- Entonces responde 400 (no 500) con `errors` que indica el campo y la cancha no cambia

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

### CAN-012: Modelo de datos de la cancha

El sistema DEBE persistir cada cancha (`Court`, tabla `courts`) con `id` UUID, `complexId` (obligatorio, con eliminación en cascada desde el complejo), `name` (hasta 100 caracteres), `sport` (texto obligatorio de 2 a 40 caracteres, normalizado según CAN-023), `surface`, `pricePerSlot` (decimal 10,2), `isIndoor` (por defecto `false`), `isActive` (por defecto `true`) y `createdAt`. DEBE persistir los horarios (`CourtSchedule`, tabla `court_schedules`) con `dayOfWeek` (entero), `openTime`, `closeTime` y `slotDurationMinutes` (por defecto 60), con a lo sumo un horario por cancha y día de la semana, y eliminación en cascada desde la cancha. Los valores de `surface` son `SINTETICO`, `CEMENTO`, `POLVO_LADRILLO` y `PARQUET`.

La base DEBE rechazar un `sport` de menos de 2 o más de 40 caracteres, con espacios en los extremos o dobles, o con mayúsculas; las tildes y los caracteres permitidos los garantiza la aplicación. Al pasar al deporte como texto, las canchas existentes DEBEN conservarse: `FUTBOL_5`, `FUTBOL_7`, `PADEL` y `TENIS` DEBEN convertirse en `fútbol 5`, `fútbol 7`, `pádel` y `tenis`, y ningún otro dato de las canchas, de sus horarios ni de sus reservas DEBE cambiar.

Motivo: el deporte deja de ser una enumeración sin perder lo ya cargado.
(Previously: `sport` era una enumeración con los valores `FUTBOL_5`, `FUTBOL_7`, `PADEL` y `TENIS`.)

#### Escenario: Un horario por cancha y día
- Dada una cancha con un horario para el día 1
- Cuando se intenta insertar otro horario de esa cancha para el día 1
- Entonces la base lo rechaza por la unicidad `(courtId, dayOfWeek)`

#### Escenario: Eliminación del complejo
- Dado un complejo con canchas y horarios
- Cuando se elimina el complejo
- Entonces se eliminan en cascada sus canchas y los horarios de estas

#### Escenario: Conservación de las canchas existentes
- Dadas canchas con los cuatro deportes anteriores, activas e inactivas, con horarios y reservas
- Cuando se actualiza la base
- Entonces la cantidad de canchas no cambia, sus deportes son `fútbol 5`, `fútbol 7`, `pádel` y `tenis` según el anterior, y los demás datos de canchas, horarios y reservas son iguales

#### Escenario: Valor sin normalizar escrito en la base
- Dado un intento de guardar directamente en la base `Pádel`, ` pádel`, `fútbol  8`, un texto de 1 carácter o uno de 41
- Cuando se ejecuta la escritura
- Entonces la base la rechaza

### CAN-013: Catálogo de canchas en la página de reservas (frontend)

La página `BookingsPage` DEBE servirse en la ruta `/:slug` (sin marca ni personalización propias), cargar las canchas del negocio de ese slug (CAN-001) y mostrarlas con nombre, rótulo del deporte (CAN-023), superficie, la marca "Techada" si `isIndoor` es verdadero y el precio por turno. Los slugs reservados (NEG-003) NO DEBEN resolverse como negocio: `/login`, `/reserva/:codigo`, `/mis-reservas` y `/admin` conservan sus páginas. Si el slug no corresponde a un negocio activo (404, NEG-005) DEBE mostrar un mensaje de negocio no encontrado en lugar del catálogo. DEBE ofrecer un filtro por deporte en el cliente y NO DEBE enviar ese filtro al servidor. Sus opciones DEBEN ser "Todos los Deportes" (inicial) y una por cada deporte distinto de las canchas cargadas, con su rótulo, sin repetir y en orden alfabético del español que compare los números por su valor ("Fútbol 5" antes que "Fútbol 11"). NO DEBE ofrecer un deporte sin canchas cargadas. Si al volver a cargar las canchas ninguna tiene el deporte elegido, DEBE volver a "Todos los Deportes". La grilla de horarios y la reserva se rigen por `reservas`.

La página DEBE distinguir tres situaciones en lugar de la lista:

- **Error de carga:** si falla la consulta del negocio o la de sus canchas (sin respuesta, o un error distinto del 404), tanto en la primera carga como al volver a cargar, DEBE mostrar "No se pudieron cargar las canchas." con un botón "Reintentar". NO DEBE mostrar un mensaje de lista vacía ni canchas o turnos de la carga anterior.
- **Lista vacía:** si la carga fue correcta y el negocio no tiene canchas activas, DEBE mostrar "Este negocio todavía no tiene canchas disponibles.".
- **Filtro sin resultados:** si hay canchas cargadas y ninguna corresponde al filtro, DEBE mostrar "No se encontraron canchas disponibles para este filtro.".

"Reintentar" DEBE volver a pedir la carga completa, mostrando el estado de carga; con éxito muestra el catálogo sin recargar la página y, si vuelve a fallar, el error se muestra de nuevo.

Si la carga del catálogo fue correcta pero falla la consulta de turnos de una cancha, esa cancha DEBE mostrar "No se pudieron cargar los turnos." con un botón "Reintentar" que vuelve a hacer la carga completa, y NO DEBE mostrar "Esta cancha no ofrece turnos este día.", que queda para una respuesta correcta sin turnos (RES-020). Las demás canchas muestran sus turnos.

Motivo: con un fallo de carga la página afirmaba que no había canchas para el filtro, lo que es falso y no dejaba cómo reintentar.
(Previously: un error de carga y un negocio sin canchas mostraban el mismo mensaje de filtro sin resultados, sin reintento, y un fallo al consultar los turnos se mostraba como un día sin turnos.)

#### Escenario: Filtrar por deporte
- Dadas canchas de fútbol 5 y de pádel cargadas
- Cuando el usuario elige "Pádel"
- Entonces solo se muestran las canchas con `sport = pádel`, sin nueva llamada al catálogo

#### Escenario: Opciones según las canchas
- Dado un negocio con dos canchas de `pádel`, una de `fútbol 11`, una de `fútbol 5` y ninguna de tenis
- Cuando el usuario abre la página
- Entonces ve "Todos los Deportes", "Fútbol 5", "Fútbol 11" y "Pádel", en ese orden, sin repetir y sin "Tenis"

#### Escenario: El deporte elegido desaparece
- Dado el filtro en "Pádel"
- Cuando las canchas se vuelven a cargar y ninguna es de pádel
- Entonces el filtro vuelve a "Todos los Deportes" y se muestran las canchas cargadas

#### Escenario: Negocio sin canchas
- Dado un negocio activo sin canchas activas
- Cuando el usuario abre su página
- Entonces el filtro ofrece solo "Todos los Deportes" y la página muestra "Este negocio todavía no tiene canchas disponibles.", sin "Reintentar"

#### Escenario: Página de un negocio
- Dado un negocio activo con slug `principal`
- Cuando el usuario abre `/principal`
- Entonces ve las canchas de ese negocio y ninguna de otro

#### Escenario: Negocio inexistente o inactivo
- Dado un slug de un negocio inexistente o inactivo
- Cuando el usuario abre `/<slug>`
- Entonces ve un mensaje de negocio no encontrado y ningún catálogo

#### Escenario: Rutas propias de la aplicación
- Dado un usuario
- Cuando abre `/login`, `/mis-reservas` o `/admin`
- Entonces ve la página correspondiente y no se intenta resolver ese texto como slug

#### Escenario: Error de carga
- Dado que la consulta del negocio o la de sus canchas responde 500 o no responde
- Cuando el usuario abre la página
- Entonces ve "No se pudieron cargar las canchas." con "Reintentar" y ningún mensaje de lista vacía

#### Escenario: Reintento
- Dado el error de carga a la vista
- Cuando el usuario pulsa "Reintentar" y el servidor responde bien
- Entonces ve el catálogo sin recargar la página; si vuelve a fallar, ve el mismo error

#### Escenario: Fallo al volver a cargar
- Dado un catálogo a la vista
- Cuando el usuario cambia la fecha y la carga falla
- Entonces ve el error con "Reintentar" en lugar de las canchas y turnos anteriores, con la fecha nueva elegida

#### Escenario: Fallo de los turnos de una cancha
- Dadas dos canchas cargadas, y la consulta de turnos de una de ellas que falla
- Cuando termina la carga
- Entonces esa cancha muestra "No se pudieron cargar los turnos." con "Reintentar", y la otra muestra sus turnos

### CAN-014: Gestión de canchas en el panel de administración (frontend)

La pestaña "Canchas" de `AdminDashboard` DEBE listar todas las canchas, activas e inactivas, de los complejos del negocio del dueño obtenidos con `GET /admin/complexes` (CAN-016), con título "Canchas (n)", donde n es el total, y con nombre, rótulo del deporte (CAN-023), superficie y precio de cada una; las inactivas DEBEN mostrarse marcadas como "Inactiva". La edición se rige por CAN-018 y la desactivación y reactivación por CAN-019. DEBE ofrecer un formulario de alta que envía `POST /admin/courts` con `name`, `sport`, `surface`, `pricePerSlot`, `isIndoor`, `isActive: true` y, si está disponible, el `complexId` del complejo elegido en el panel (por defecto, el primero recibido). El formulario DEBE limitar el nombre a 100 caracteres y DEBE aceptar precios de 1 a 99999999.99 con dos decimales, sin exigir un mínimo de 1000 ni múltiplos de 500. Tras un alta correcta DEBE agregar la cancha a la lista, mostrar "¡Cancha creada correctamente en el sistema!" y limpiar `name`, `pricePerSlot` e `isIndoor`, conservando el deporte elegido; ante un error DEBE mostrar el `detail` o `message` del servidor.

El campo de deporte DEBE ser un combobox accesible que admite elegir una sugerencia o escribir un texto libre:

- Sugerencias, en este orden: "Fútbol 5", "Fútbol 7", "Fútbol 8", "Fútbol 9", "Fútbol 11", "Pádel" y "Tenis".
- En el alta DEBE estar vacío al inicio, sin deporte preseleccionado, y es obligatorio: sin un deporte NO DEBE enviarse el formulario y DEBE informarse el faltante.
- Al abrir la lista DEBE mostrar todas las sugerencias y, al escribir, filtrarlas sin distinguir mayúsculas ni tildes. Que no haya coincidencias NO DEBE impedir enviar el texto escrito.
- DEBE poder usarse con ratón, con toque y solo con teclado: flechas para recorrer las opciones, Enter para elegir la opción activa sin enviar el formulario, Escape para cerrar la lista sin cerrar la ventana que la contiene ni cambiar el texto, y Tab para pasar al control siguiente cerrando la lista.
- DEBE exponer a las tecnologías de asistencia que es un combobox, si está desplegado y cuál es la opción activa.
- Sus opciones DEBEN medir al menos 40 px de alto, usar los colores del tema vigente y poder alcanzarse todas, también en la ventana "Editar Cancha", sin quedar recortadas.

Motivo: el dueño necesita cargar deportes fuera de los cuatro fijos, y una preselección permitía cargar un deporte equivocado sin notarlo.
(Previously: un selector con `FUTBOL_5`, `FUTBOL_7`, `PADEL` y `TENIS`, con `FUTBOL_5` preseleccionado.)

#### Escenario: Lista con canchas inactivas
- Dado un negocio con dos canchas activas y una inactiva
- Cuando el dueño abre la pestaña "Canchas"
- Entonces ve "Canchas (3)" y la inactiva está marcada como "Inactiva"

#### Escenario: Alta desde el panel
- Dado un administrador en la pestaña "Canchas" con un complejo de su negocio elegido
- Cuando completa el formulario y lo envía
- Entonces se envía `POST /admin/courts` con ese `complexId`, la cancha nueva aparece en la lista y se muestra el mensaje de éxito

#### Escenario: Alta de fútbol 7 con precio bajo y decimales
- Dado el formulario de alta
- Cuando el dueño elige la sugerencia "Fútbol 7", ingresa el precio 750.50 y envía
- Entonces la cancha se crea con `sport` `fútbol 7` y `pricePerSlot` 750.5

#### Escenario: Alta con un deporte libre
- Dado el formulario de alta
- Cuando el dueño escribe "Hockey", que no está entre las sugerencias, completa el resto y envía
- Entonces la cancha se crea y la lista muestra "Hockey"

#### Escenario: Alta sin deporte
- Dado el formulario de alta recién abierto, con el campo de deporte vacío
- Cuando el dueño completa el resto y envía
- Entonces no se envía `POST /admin/courts` y se informa que falta el deporte

#### Escenario: Deporte conservado tras un alta
- Dada un alta correcta con "Pádel"
- Cuando termina
- Entonces el nombre y el precio quedan vacíos y el campo de deporte sigue en "Pádel"

#### Escenario: Filtrado de sugerencias
- Dado el campo de deporte
- Cuando el dueño escribe "futbol"
- Entonces la lista muestra solo las cinco sugerencias de fútbol

#### Escenario: Uso con teclado
- Dado el foco en el campo de deporte
- Cuando el dueño abre la lista con las flechas, se desplaza hasta "Fútbol 9" y pulsa Enter
- Entonces el campo queda en "Fútbol 9", la lista se cierra y el formulario no se envía

#### Escenario: Escape y Tab
- Dada la lista abierta dentro de la ventana "Editar Cancha"
- Cuando el dueño pulsa Escape
- Entonces la lista se cierra, el texto no cambia y la ventana sigue abierta; y con Tab el foco pasa al control siguiente y la lista se cierra

#### Escenario: Temas y anchos
- Dado cada uno de los cinco temas, a 360 px y a 1280 px
- Cuando el dueño abre la lista en el alta y en "Editar Cancha"
- Entonces las opciones se leen con los colores del tema, miden al menos 40 px y se pueden alcanzar todas, sin desplazamiento horizontal de la página

#### Escenario: Error del servidor
- Dado un alta que el backend rechaza
- Cuando se envía el formulario
- Entonces se muestra el `detail` (o `message`) de la respuesta, o "Error al crear la cancha." si no hay ninguno

### CAN-015: Validación del identificador de cancha en las rutas con `:id`

El sistema DEBE validar que el parámetro `id` sea un UUID antes de consultar la cancha en `GET /api/v1/negocios/:slug/courts/:id`, `GET /api/v1/negocios/:slug/courts/:id/availability` y `PATCH /api/v1/admin/courts/:id`. Si `id` no es un UUID, DEBE responder 400 con el cuerpo de error de validación (CAN-003): `detail` "Los datos enviados no cumplen con el formato requerido." y la lista `errors` con un elemento cuyo `field` es `id`. NO DEBE responder 500 ni consultar canchas en la base de datos en ese caso. En las rutas públicas el negocio del slug se resuelve primero (NEG-005). En `PATCH /api/v1/admin/courts/:id` la verificación de token y rol (CAN-011) se evalúa antes que la validación del `id`. Un `id` con formato UUID válido que no corresponde a ninguna cancha mantiene las respuestas 404 de CAN-004, CAN-007 y CAN-010.

Motivo: el requisito citaba rutas inexistentes; el comportamiento no cambia.
(Previously: las rutas públicas eran `GET /api/v1/courts/:id` y `GET /api/v1/courts/:id/availability`, y se indicaba que no se consultaba la base de datos.)

#### Escenario: Detalle con `id` mal formado
- Dado un negocio activo y un `id` que no es UUID, por ejemplo `abc`
- Cuando se llama a `GET /api/v1/negocios/:slug/courts/abc`
- Entonces responde 400 con `errors` que incluye el campo `id`, y no se consulta ninguna cancha

#### Escenario: Disponibilidad con `id` mal formado
- Dado un negocio activo, un `id` que no es UUID y una fecha válida
- Cuando se llama a `GET /api/v1/negocios/:slug/courts/abc/availability?date=2026-12-01`
- Entonces responde 400 con `errors` que incluye el campo `id`, y no se consulta ninguna cancha

#### Escenario: Modificación con `id` mal formado
- Dado un `DUENO` autenticado y un `id` que no es UUID
- Cuando envía `PATCH /api/v1/admin/courts/abc` con `{ "name": "Cancha 1" }`
- Entonces responde 400 con `errors` que incluye el campo `id`, y no se consulta ni modifica ninguna cancha

#### Escenario: `id` con formato UUID válido e inexistente
- Dado un `id` con formato UUID que no corresponde a ninguna cancha
- Cuando se llama a `GET /api/v1/negocios/:slug/courts/:id`
- Entonces responde 404 con "La cancha solicitada no existe o se encuentra inactiva" (sin cambios respecto de CAN-004)

#### Escenario: Modificación sin rol de administrador con `id` mal formado
- Dado un usuario con rol `JUGADOR` y un `id` que no es UUID
- Cuando envía `PATCH /api/v1/admin/courts/abc`
- Entonces responde 403 (CAN-011), no 400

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

### CAN-017: Las reservas existentes se conservan al modificar una cancha

La modificación de una cancha (CAN-010), incluidas la desactivación, el cambio de precio y el cambio de complejo, NO DEBE cancelar, reprogramar ni modificar sus reservas existentes: su estado, `startTime`, `endTime`, `totalPrice` y `depositAmount` DEBEN conservarse. El nombre, el deporte y la superficie PUEDEN cambiarse aunque la cancha tenga reservas futuras. Mientras la cancha está inactiva, las reservas nuevas se rechazan según `reservas` (400 "La cancha no está disponible.").

Motivo: desactivar o cambiar el precio no debe alterar lo ya reservado ni lo ya cobrado.

#### Escenario: Desactivar con reservas futuras
- Dada una cancha activa con una reserva `CONFIRMED` futura
- Cuando el dueño envía `{ "isActive": false }`
- Entonces responde 200 y la reserva sigue `CONFIRMED` con el mismo turno

#### Escenario: Cambio de precio
- Dada una reserva de invitado de una cancha con `totalPrice` 25000 y `depositAmount` 7500
- Cuando el dueño envía `{ "pricePerSlot": 30000 }`
- Entonces la reserva conserva `totalPrice` 25000 y `depositAmount` 7500

#### Escenario: Cambio de deporte con reservas futuras
- Dada una cancha con reservas futuras
- Cuando el dueño cambia `sport` y `surface`
- Entonces responde 200 y las reservas se conservan

#### Escenario: Reserva nueva en una cancha inactiva
- Dada una cancha inactiva con un turno libre
- Cuando se intenta reservar ese turno
- Entonces responde 400 con "La cancha no está disponible." y no se crea la reserva

### CAN-018: Edición de una cancha desde el panel

La pestaña "Canchas" DEBE ofrecer "Editar" en cada cancha de la lista, activa o inactiva, y permitir modificar `name`, `sport`, `surface`, `isIndoor`, `pricePerSlot` y el complejo, partiendo de los valores actuales; el campo de deporte DEBE partir del rótulo del deporte actual. El formulario DEBE ofrecer las mismas opciones y límites que el alta (CAN-014). El selector de complejo DEBE aparecer solo si el negocio tiene más de un complejo y DEBE ofrecer únicamente complejos propios. Al guardar DEBE enviar `PATCH /admin/courts/:id` con solo los campos que cambiaron y, si ninguno cambió, NO DEBE enviar el pedido; un deporte cuya forma normalizada (CAN-023) es la actual NO cuenta como cambio. La edición NO DEBE cambiar `isActive`. Tras una respuesta correcta DEBE reflejar los datos devueltos por el servidor en la lista, la grilla y el turno manual, conservando `reservasFuturas`. Ante un error DEBE mostrar el `detail` o `message` del servidor, o un mensaje genérico si no hay ninguno, sin cambiar los datos mostrados de la cancha.

Motivo: la edición hereda el combobox del alta, y reescribir el mismo deporte de otra forma no es un cambio.
(Previously: el deporte se elegía en el selector de cuatro valores.)

#### Escenario: Cambiar solo el precio
- Dada una cancha de la lista
- Cuando el dueño cambia su precio a 25000.5 y guarda
- Entonces se envía `PATCH /admin/courts/:id` con solo `pricePerSlot` y la lista muestra el precio nuevo

#### Escenario: Editar con un deporte libre
- Dada una cancha de "Pádel"
- Cuando el dueño escribe "Hockey" y guarda
- Entonces se envía solo `sport` y la lista, la grilla y el turno manual muestran "Hockey"

#### Escenario: Edición de una cancha con un deporte libre
- Dada una cancha de `hockey`
- Cuando el dueño abre su edición
- Entonces el campo de deporte muestra "Hockey" y la lista ofrece todas las sugerencias

#### Escenario: Guardar sin cambios
- Dado el formulario de edición de una cancha
- Cuando el dueño guarda sin modificar nada
- Entonces no se envía el `PATCH` y la cancha no cambia

#### Escenario: Mismo deporte escrito de otra forma
- Dada una cancha de `pádel`
- Cuando el dueño reemplaza el texto por "PADEL" y guarda
- Entonces no se envía el `PATCH`

#### Escenario: Deporte borrado
- Dado el formulario de edición
- Cuando el dueño vacía el campo de deporte y guarda
- Entonces no se envía el `PATCH` y se informa que falta el deporte

#### Escenario: Editar una cancha inactiva
- Dada una cancha inactiva
- Cuando el dueño cambia su nombre y guarda
- Entonces el pedido no incluye `isActive` y la cancha sigue como "Inactiva" con el nombre nuevo

#### Escenario: Mover a otro complejo
- Dado un negocio con dos complejos
- Cuando el dueño edita una cancha, elige el otro complejo y guarda
- Entonces se envía `complexId` y la cancha pasa a figurar en ese complejo, incluido el selector del turno manual

#### Escenario: Un solo complejo
- Dado un negocio con un solo complejo
- Cuando el dueño edita una cancha
- Entonces no se muestra el selector de complejo

#### Escenario: Error del servidor
- Dado que el servidor rechaza la modificación
- Cuando el dueño guarda
- Entonces se muestra el mensaje del servidor y la lista conserva los datos anteriores

### CAN-019: Desactivar y reactivar una cancha desde el panel

La pestaña "Canchas" DEBE ofrecer "Desactivar" en cada cancha activa y "Reactivar" en cada cancha inactiva. Al pulsar "Desactivar" DEBE volver a pedir `GET /admin/complexes` y, con ese dato actualizado, pedir una confirmación que indique cuántas reservas futuras conserva la cancha (`reservasFuturas`, CAN-016), también cuando son 0; solo si se acepta DEBE enviar `PATCH /admin/courts/:id` con `{ "isActive": false }`. "Reactivar" DEBE enviar `{ "isActive": true }` sin pedir confirmación. Tras una respuesta correcta DEBE actualizar el estado de la cancha en la lista, la grilla y el turno manual sin recargar la página. Ante un error DEBE mostrar el `detail` o `message` del servidor, o un mensaje genérico si no hay ninguno, y conservar el estado anterior.

Motivo: una cancha desactivada desaparecía del panel y no podía reactivarse desde la interfaz.

#### Escenario: Desactivar con confirmación
- Dada una cancha activa con `reservasFuturas` 3
- Cuando el dueño pulsa "Desactivar"
- Entonces la confirmación indica que la cancha conserva 3 reservas futuras y, al aceptar, la cancha queda marcada "Inactiva"

#### Escenario: Sin reservas futuras
- Dada una cancha activa con `reservasFuturas` 0
- Cuando el dueño pulsa "Desactivar"
- Entonces la confirmación indica que no tiene reservas futuras

#### Escenario: Contador actualizado
- Dado el panel abierto y una reserva futura creada después de cargarlo
- Cuando el dueño pulsa "Desactivar"
- Entonces la confirmación incluye esa reserva en la cifra

#### Escenario: Falla la actualización del contador
- Dado que el pedido de `GET /admin/complexes` falla
- Cuando el dueño pulsa "Desactivar"
- Entonces no se pide confirmación, se muestra el mensaje de error y la cancha sigue activa

#### Escenario: Confirmación rechazada
- Dada la confirmación de desactivación
- Cuando el dueño la cancela
- Entonces no se envía la modificación y la cancha sigue activa

#### Escenario: Reactivar
- Dada una cancha inactiva
- Cuando el dueño pulsa "Reactivar"
- Entonces se envía `{ "isActive": true }`, la cancha deja de figurar como "Inactiva" y vuelve a ofrecerse en el turno manual

#### Escenario: Error del servidor
- Dado que el servidor responde un error
- Cuando se intenta desactivar o reactivar
- Entonces se muestra el mensaje de error y el estado de la cancha no cambia

### CAN-020: Edición del horario de una cancha

El sistema DEBE permitir a un `DUENO` reemplazar el horario completo de una cancha de su negocio con `PUT /api/v1/admin/courts/:id/horarios`. El cuerpo DEBE contener `schedules`: exactamente 7 elementos, uno por cada `dayOfWeek` de 0 a 6 sin repetir, cada uno con `dayOfWeek`, `openTime` y `closeTime` (texto `HH:MM` de 24 horas, de `00:00` a `23:45`) y `slotDurationMinutes` (entero). El reemplazo de los 7 días DEBE ser atómico (una única transacción): si falla, el horario anterior DEBE conservarse intacto. Un día cerrado se guarda como una fila con `openTime` igual a `closeTime`; NO DEBE guardarse como ausencia de fila, porque la ausencia significa el horario por defecto (CAN-022). Responde 200 con `schedules` (los 7 días guardados, ordenados por `dayOfWeek`, con las horas en `HH:MM`) `reservasFueraDelHorario` y `bloqueosFueraDelHorario` (CAN-021).

El cuerpo DEBE validarse y responder 400, sin modificar nada, con la lista `errors` con el campo que falla (formato de CAN-003), en estos casos:

- Falta alguno de los 7 días, hay un `dayOfWeek` repetido o fuera de 0 a 6, o `schedules` no es un arreglo de 7 elementos: "Se debe enviar el horario de los 7 días de la semana, uno por día.".
- Una hora no tiene el formato `HH:MM` válido: "La hora debe tener el formato HH:MM.".
- Una hora no es múltiplo de 15 minutos: "La hora debe ser múltiplo de 15 minutos.".
- `slotDurationMinutes` no es un entero múltiplo de 15 entre 15 y 240 (4 horas): "La duración del turno debe ser un múltiplo de 15 minutos entre 15 minutos y 4 horas.". La duración se valida también en los días cerrados.
- Un día abierto (`openTime` distinto de `closeTime`) tiene una ventana de apertura más corta que su duración de turno, es decir, no admite ni un turno completo: "La ventana de apertura es más corta que la duración del turno.", en el campo `slotDurationMinutes` de ese día. La ventana es el cierre menos la apertura, en minutos; si el día cruza la medianoche, el cierre se cuenta en el día siguiente (por ejemplo, de 23:30 a 00:15 la ventana es de 45 minutos). Una ventana igual a la duración es válida. Un día cerrado no tiene esta restricción.
- Un día cruza la medianoche (`closeTime` menor que `openTime`) y su cierre pasa de la apertura del día siguiente (el día siguiente de 6 es 0): "El cierre no puede pasar de la apertura del día siguiente.". La comparación usa los valores del propio cuerpo; si el día siguiente está cerrado (`openTime` igual a `closeTime`), NO hay restricción. Un día que no cruza la medianoche no tiene esta restricción. Un cierre igual a la apertura del día siguiente es válido.

Un cierre menor que la apertura NO es un error: significa que la cancha cierra el día siguiente (CAN-022). Como las horas están en un único día de reloj, ese cierre siempre queda a menos de 24 horas de la apertura; `closeTime` igual a `openTime` es un día cerrado y no un horario de 24 horas.

La cancha DEBE buscarse por su id y por el negocio del token a la vez (el negocio sale siempre del token, nunca del cliente): si no existe o pertenece a otro negocio DEBE responder 404 con "Cancha no encontrada", con la misma respuesta en ambos casos y sin modificar nada (NEG-010). Una cancha propia inactiva es válida. El `id` DEBE validarse como UUID (400 con el campo `id`, CAN-015) después de verificar token y rol. DEBE responder 401 sin token válido y 403 a un `JUGADOR` o un `SUPER_ADMIN` (CAN-011). Los horarios guardados DEBEN regir de inmediato para la disponibilidad, la validación de reservas y la capacidad; las reservas existentes NO DEBEN modificarse (CAN-017, CAN-021).

Motivo: el modelo `CourtSchedule` existía, pero solo la semilla lo creaba y el dueño no tenía forma de elegir el horario de sus canchas.

#### Escenario: Reemplazar el horario
- Dado un `DUENO` y una cancha de su negocio sin filas de horario
- Cuando envía `PUT /api/v1/admin/courts/:id/horarios` con los 7 días válidos (de lunes a viernes de 18:00 a 23:00 con turnos de 60 minutos, sábado de 10:00 a 22:00 con turnos de 90 minutos, domingo cerrado)
- Entonces responde 200 con los 7 días ordenados por `dayOfWeek`, el domingo con `openTime` igual a `closeTime`, y la disponibilidad de cada día refleja ese horario

#### Escenario: Reemplazo de un horario previo
- Dada una cancha con filas de horario cargadas
- Cuando el dueño envía un horario nuevo
- Entonces la cancha queda con exactamente 7 filas, las nuevas, y ninguna de las anteriores

#### Escenario: Día cerrado como fila
- Dado un cuerpo con el domingo con `openTime` "00:00" y `closeTime` "00:00"
- Cuando el dueño lo envía
- Entonces el domingo queda guardado como una fila cerrada, la disponibilidad del domingo no ofrece turnos y no se aplica el horario por defecto

#### Escenario: Cierre pasada la medianoche
- Dado un cuerpo con el viernes de 18:00 a 01:00 con turnos de 60 minutos y el sábado de 18:00 a 23:00
- Cuando el dueño lo envía
- Entonces responde 200 con el viernes con `openTime` "18:00" y `closeTime` "01:00"

#### Escenario: Cierre "00:00" equivale a las 24:00
- Dado un cuerpo con un día de 08:00 a 00:00 y el día siguiente que abre a las 08:00
- Cuando el dueño lo envía
- Entonces responde 200 y el último turno de ese día termina a las 24:00

#### Escenario: Cierre igual a la apertura del día siguiente
- Dado un cuerpo con el viernes de 18:00 a 03:00 y el sábado de 03:00 a 23:00
- Cuando el dueño lo envía
- Entonces responde 200

#### Escenario: Superposición entre la madrugada y la apertura siguiente
- Dado un cuerpo con el viernes de 18:00 a 03:00 y el sábado de 02:00 a 23:00
- Cuando el dueño lo envía
- Entonces responde 400 con "El cierre no puede pasar de la apertura del día siguiente." en el campo de cierre del viernes, y el horario anterior no cambia

#### Escenario: Día siguiente cerrado
- Dado un cuerpo con el viernes de 18:00 a 06:00 y el sábado cerrado
- Cuando el dueño lo envía
- Entonces responde 200 (no hay restricción si el día siguiente está cerrado)

#### Escenario: Del sábado al domingo
- Dado un cuerpo con el sábado de 20:00 a 05:00 y el domingo (`dayOfWeek` 0) que abre a las 08:00
- Cuando el dueño lo envía
- Entonces responde 200, y con el domingo abierto desde las 04:00 responde 400 con el mismo mensaje de superposición

#### Escenario: Faltan días
- Dado un cuerpo con solo 5 días, o con el lunes repetido
- Cuando el dueño lo envía
- Entonces responde 400 con "Se debe enviar el horario de los 7 días de la semana, uno por día." y no se modifica el horario

#### Escenario: Hora que no es múltiplo de 15
- Dado un cuerpo con una apertura "08:10"
- Cuando el dueño lo envía
- Entonces responde 400 con "La hora debe ser múltiplo de 15 minutos." y no se modifica el horario

#### Escenario: Hora con formato inválido
- Dado un cuerpo con un cierre "25:00" o "8:00"
- Cuando el dueño lo envía
- Entonces responde 400 con "La hora debe tener el formato HH:MM."

#### Escenario: Duración fuera de rango
- Dado un cuerpo con una duración de 10, de 250 o de 50 minutos
- Cuando el dueño lo envía
- Entonces responde 400 con "La duración del turno debe ser un múltiplo de 15 minutos entre 15 minutos y 4 horas." y no se modifica el horario

#### Escenario: Duraciones en los límites
- Dado un cuerpo con duraciones de 15 y de 240 minutos, en días cuya ventana alcanza para un turno
- Cuando el dueño lo envía
- Entonces responde 200

#### Escenario: Ventana más corta que el turno
- Dado un cuerpo con un día de 10:00 a 10:45 con turnos de 60 minutos
- Cuando el dueño lo envía
- Entonces responde 400 con "La ventana de apertura es más corta que la duración del turno." en el campo `slotDurationMinutes` de ese día, y el horario anterior no cambia

#### Escenario: Ventana igual a la duración
- Dado un cuerpo con un día de 10:00 a 11:00 con turnos de 60 minutos
- Cuando el dueño lo envía
- Entonces responde 200 y ese día ofrece un único turno, de 10:00 a 11:00

#### Escenario: Ventana corta que cruza la medianoche
- Dado un cuerpo con un día de 23:30 a 00:15 con turnos de 60 minutos (ventana de 45 minutos)
- Cuando el dueño lo envía
- Entonces responde 400 con "La ventana de apertura es más corta que la duración del turno.", y con el mismo día de 23:30 a 00:30 (ventana de 60 minutos) responde 200

#### Escenario: Día cerrado con duración larga
- Dado un cuerpo con el domingo de 00:00 a 00:00 (cerrado) con turnos de 240 minutos
- Cuando el dueño lo envía
- Entonces el domingo no produce el error de ventana corta

#### Escenario: Falla a mitad del reemplazo
- Dada una cancha con horario y una falla de base al guardar el reemplazo
- Cuando el dueño envía un horario nuevo
- Entonces el horario anterior sigue completo (7 filas sin cambios)

#### Escenario: Cancha de otro negocio
- Dados los negocios A y B y una cancha de B con horario
- Cuando el dueño de A envía el `PUT` con el id de esa cancha
- Entonces responde 404 con "Cancha no encontrada" y el horario de la cancha de B no cambia

#### Escenario: Cancha inexistente
- Dado un `DUENO` autenticado y un UUID que no corresponde a ninguna cancha
- Cuando envía el `PUT`
- Entonces responde 404 con "Cancha no encontrada", la misma respuesta que para una cancha de otro negocio

#### Escenario: Identificador mal formado
- Dado un `DUENO` autenticado
- Cuando envía `PUT /api/v1/admin/courts/abc/horarios`
- Entonces responde 400 con `errors` que incluye el campo `id`

#### Escenario: Cancha inactiva
- Dada una cancha inactiva del negocio
- Cuando el dueño le envía un horario válido
- Entonces responde 200 y el horario queda guardado

#### Escenario: Usuario sin rol de dueño
- Dado un token con rol `JUGADOR` o `SUPER_ADMIN`
- Cuando envía el `PUT`
- Entonces responde 403 y no se modifica nada

#### Escenario: Sin token
- Dado un pedido sin token
- Cuando envía el `PUT`
- Entonces responde 401

### CAN-021: Aviso de reservas futuras fuera del nuevo horario

La respuesta del `PUT` de horarios (CAN-020) DEBE informar `reservasFueraDelHorario`: un entero mayor o igual que 0 con la cantidad de reservas de esa cancha que, con el horario recién guardado, ya no cumplen la regla de horario (CAN-022: no hay turno del horario con exactamente su inicio y su fin). Solo DEBEN contarse las reservas futuras, con la misma definición de CAN-016: turno que todavía no empezó (`startTime` posterior al ahora del negocio, hora de reloj de `America/Argentina/Buenos_Aires` con rótulo UTC) y estado `CONFIRMED`, o `PENDING` no vencida (`expiresAt` nulo o posterior al instante actual). NO DEBE contar las reservas `COMPLETED`, `CANCELLED` ni `EXPIRED`, ni las que ya empezaron, ni las que siguen dentro del nuevo horario, ni las de otras canchas, ni los bloqueos.

La respuesta DEBE informar además, aparte, `bloqueosFueraDelHorario`: un entero mayor o igual que 0 con la cantidad de bloqueos futuros de esa cancha (estado `BLOCKED`, RES-041 a RES-045, con `startTime` posterior al ahora del negocio) que, con el horario recién guardado, ya no cumplen la regla de horario (CAN-022). NO DEBE contar los bloqueos que ya empezaron o pasaron, los que siguen dentro del nuevo horario ni los de otras canchas, y los bloqueos NO DEBEN sumarse a `reservasFueraDelHorario`.

El aviso es informativo: NO DEBE bloquear ni demorar el guardado. Las reservas y los bloqueos fuera del horario DEBEN conservarse tal como estaban (estado, `startTime`, `endTime`, `totalPrice`, `depositAmount`, `nota`, `serieId` y pagos, CAN-017): NO DEBEN cancelarse, moverse, borrarse ni avisarse a sus titulares, y DEBEN seguir apareciendo en las vistas del dueño (ADM-012, ADM-013 en el caso de las reservas). El dueño puede liberar un bloqueo fuera del horario como cualquier otro (RES-044).

Motivo: el dueño debe saber que cambiar el horario deja reservas futuras que ya no cumplen el horario, sin perder lo ya reservado ni lo ya cobrado; y que también deja bloqueos que ya no coinciden con un turno, que informa aparte porque no son reservas ni tienen cobro.
(Previously: la respuesta tenía solo `reservasFueraDelHorario` y los bloqueos no existían.)

#### Escenario: Reserva futura fuera del nuevo horario
- Dada una cancha con una reserva `CONFIRMED` futura de 08:00 a 09:00
- Cuando el dueño guarda un horario que abre a las 10:00 todos los días
- Entonces la respuesta tiene `reservasFueraDelHorario` 1 y la reserva sigue `CONFIRMED` con el mismo turno

#### Escenario: Reserva dentro del nuevo horario
- Dada una reserva futura de 10:00 a 11:00
- Cuando el dueño guarda un horario de 10:00 a 22:00 con turnos de 60 minutos
- Entonces `reservasFueraDelHorario` es 0

#### Escenario: Otra duración
- Dada una reserva futura de 10:00 a 11:00
- Cuando el dueño guarda un horario de 10:00 a 22:00 con turnos de 90 minutos
- Entonces la reserva cuenta en `reservasFueraDelHorario` (su fin no es el de un turno)

#### Escenario: Estados y fechas que no cuentan
- Dada una cancha con reservas fuera del nuevo horario: una `CONFIRMED` futura, una `PENDING` vencida, una `COMPLETED`, una `CANCELLED`, una `EXPIRED` y una `CONFIRMED` que ya empezó
- Cuando el dueño guarda el horario
- Entonces `reservasFueraDelHorario` es 1

#### Escenario: Frontera según la hora del negocio
- Dado el instante real `2030-01-15T19:00:00.000Z` (el ahora del negocio es `2030-01-15T16:00:00.000Z`) y reservas `CONFIRMED` fuera del nuevo horario con `startTime` `2030-01-15T16:00:00.000Z` y `2030-01-15T17:00:00.000Z`
- Cuando el dueño guarda el horario
- Entonces `reservasFueraDelHorario` es 1 (solo la de las 17:00)

#### Escenario: Madrugada válida con el nuevo horario
- Dada una reserva futura del sábado de 00:00 a 01:00
- Cuando el dueño guarda el viernes de 18:00 a 01:00
- Entonces la reserva no cuenta en `reservasFueraDelHorario`

#### Escenario: Madrugada que deja de ser válida
- Dada una reserva futura del sábado de 00:00 a 01:00
- Cuando el dueño guarda el viernes de 18:00 a 23:00 (sin cruce)
- Entonces la reserva cuenta en `reservasFueraDelHorario` y se conserva sin cambios

#### Escenario: Sin reservas fuera del horario
- Dada una cancha sin reservas futuras
- Cuando el dueño guarda un horario
- Entonces responde 200 con `reservasFueraDelHorario` 0 y `bloqueosFueraDelHorario` 0

#### Escenario: Aislamiento por cancha
- Dado un negocio con las canchas 1 y 2 y reservas futuras fuera del nuevo horario en ambas
- Cuando el dueño guarda el horario de la cancha 1
- Entonces `reservasFueraDelHorario` cuenta solo las de la cancha 1 y el horario de la cancha 2 no cambia

#### Escenario: Bloqueo futuro fuera del nuevo horario
- Dada una cancha con un bloqueo futuro de 08:00 a 09:00 y ninguna reserva
- Cuando el dueño guarda un horario que abre a las 10:00 todos los días
- Entonces la respuesta tiene `bloqueosFueraDelHorario` 1 y `reservasFueraDelHorario` 0, y el bloqueo se conserva con el mismo turno, la misma nota y la misma serie

#### Escenario: Bloqueos y reservas por separado
- Dada una cancha con 2 reservas `CONFIRMED` futuras y 3 bloqueos futuros que el nuevo horario deja fuera
- Cuando el dueño guarda el horario
- Entonces `reservasFueraDelHorario` es 2 y `bloqueosFueraDelHorario` es 3

#### Escenario: Bloqueo dentro del nuevo horario
- Dado un bloqueo futuro de 10:00 a 11:00
- Cuando el dueño guarda un horario de 10:00 a 22:00 con turnos de 60 minutos
- Entonces `bloqueosFueraDelHorario` es 0

#### Escenario: Bloqueo pasado o ya iniciado
- Dados un bloqueo que ya empezó y otro de una fecha pasada, ambos fuera del nuevo horario
- Cuando el dueño guarda el horario
- Entonces `bloqueosFueraDelHorario` es 0

#### Escenario: Bloqueo de otra cancha
- Dado un negocio con las canchas 1 y 2 y un bloqueo futuro fuera del nuevo horario en la cancha 2
- Cuando el dueño guarda el horario de la cancha 1
- Entonces `bloqueosFueraDelHorario` es 0

#### Escenario: Bloqueo de madrugada
- Dado un bloqueo futuro del sábado de 00:00 a 01:00
- Cuando el dueño guarda el viernes de 18:00 a 23:00 (sin cruce)
- Entonces `bloqueosFueraDelHorario` es 1 y el bloqueo se conserva

#### Escenario: Liberar un bloqueo fuera del horario
- Dado un bloqueo futuro que quedó fuera del horario
- Cuando el dueño lo libera (RES-044)
- Entonces se borra y deja de ser un turno bloqueado

### CAN-022: Horario aplicable a un turno

El sistema DEBE resolver el horario de una cancha con una única regla, usada por la disponibilidad (CAN-005), por la validación de reservas (RES-004), por el aviso (CAN-021) y por la capacidad ofrecida (ADM-038):

- **Sin horario cargado.** Si la cancha no tiene fila para un día de la semana, ese día DEBE regirse por 08:00 a 23:00 con turnos de 60 minutos. Una cancha sin ninguna fila ofrece exactamente ese horario todos los días.
- **Día cerrado.** Una fila con `openTime` igual a `closeTime` es un día cerrado: no ofrece turnos propios.
- **Mismo día.** Con `closeTime` mayor que `openTime`, el horario va de la apertura al cierre del mismo día.
- **Cruce de la medianoche.** Con `closeTime` menor que `openTime`, la cancha cierra el día siguiente a esa hora (por ejemplo, el viernes de 18:00 a 01:00 cierra el sábado a la 01:00). Un `closeTime` `00:00` con apertura 08:00 equivale a las 24:00 sin tratamiento especial.
- **Turnos de una fila.** Los turnos de un día DEBEN generarse de forma consecutiva desde la apertura: el turno `k` (con `k` entero mayor o igual que 0) empieza en la apertura más `k` veces la duración, y termina una duración después. Solo DEBE existir el turno cuyo fin no pasa del cierre. La alineación y la duración se miden en minutos corridos desde la apertura, también cuando el horario cruza la medianoche. Si el horario no alcanza para un turno completo, el día no ofrece turnos.
- **Fila que rige un turno.** Un turno que empieza en el día calendario `C` a la hora `t` se rige por la fila del día `C-1` si esa fila cruza la medianoche y `t` es anterior a su cierre (turno de madrugada); si no, por la fila de `C`. Un inicio que no pertenece a ninguna de las dos (por ejemplo, entre el cierre del día anterior y la apertura de `C`, o en un día cerrado) está fuera de horario. La fila de `C` rige desde su propia apertura, y entre el cierre de `C-1` y esa apertura la cancha está cerrada.
- **Día calendario.** Un turno pertenece al día calendario de su `startTime`. Un turno que empieza antes de las 24:00 y termina después (por ejemplo, de 23:30 a 01:00) pertenece al día en que empieza.
- **Día de la semana.** Se obtiene con `getUTCDay()` de la fecha del turno, sin conversión de zona horaria.

Motivo: el horario fijo de 08:00 a 23:00 estaba repetido en la disponibilidad y en la ocupación, con horas enteras, y nada lo hacía cumplir; una única regla evita que las pantallas, la validación y las estadísticas discrepen, y resuelve el cierre pasada la medianoche en un solo lugar.

#### Escenario: Cancha sin ninguna fila
- Dada una cancha sin `CourtSchedule`
- Cuando se resuelve el horario de cualquier día
- Entonces es de 08:00 a 23:00 con turnos de 60 minutos (15 turnos, de 08:00 a 22:00)

#### Escenario: Día sin fila entre días con fila
- Dada una cancha con filas de lunes a sábado y sin fila para el domingo
- Cuando se resuelve el horario del domingo
- Entonces es de 08:00 a 23:00 con turnos de 60 minutos, no un día cerrado

#### Escenario: Apertura con minutos y duración de 90
- Dado un día con horario de 08:30 a 22:30 y turnos de 90 minutos
- Cuando se generan sus turnos
- Entonces son 9: de 08:30 a 10:00 hasta 20:30 a 22:00, y el resto hasta el cierre no alcanza para otro turno

#### Escenario: Duración de 15 minutos
- Dado un día con horario de 10:00 a 11:00 y turnos de 15 minutos
- Cuando se generan sus turnos
- Entonces son 4: 10:00, 10:15, 10:30 y 10:45

#### Escenario: Duración que no divide el horario
- Dado un día con horario de 10:00 a 12:00 y turnos de 90 minutos
- Cuando se generan sus turnos
- Entonces es 1 (de 10:00 a 11:30); el turno de 11:30 a 13:00 no existe porque pasa del cierre

#### Escenario: Horario más corto que un turno
- Dado un día con horario de 10:00 a 10:45 y turnos de 60 minutos, cargado por fuera del `PUT` de horarios (que lo rechaza, CAN-020), por ejemplo en la semilla o por SQL
- Cuando se generan sus turnos
- Entonces el día no ofrece turnos

#### Escenario: Día cerrado
- Dado un día con `openTime` y `closeTime` iguales
- Cuando se generan sus turnos
- Entonces no ofrece turnos propios

#### Escenario: Cierre pasada la medianoche
- Dado el viernes de 18:00 a 01:00 con turnos de 60 minutos y el sábado de 18:00 a 23:00
- Cuando se generan los turnos del viernes y del sábado
- Entonces el viernes ofrece 18:00 a 19:00 hasta 23:00 a 24:00 en su día calendario, y el sábado ofrece 00:00 a 01:00 (del horario del viernes) y luego 18:00 a 19:00 hasta 22:00 a 23:00; entre las 01:00 y las 18:00 del sábado no hay turnos

#### Escenario: Turno de madrugada regido por la fila del día anterior
- Dado el viernes de 18:00 a 01:00 y el sábado cerrado
- Cuando se resuelve el horario de un turno del sábado de 00:00 a 01:00
- Entonces se rige por la fila del viernes y es válido; un turno del sábado de 01:00 a 02:00 está fuera de horario

#### Escenario: Cierre "00:00" (24:00)
- Dado un día de 08:00 a 00:00 con turnos de 60 minutos
- Cuando se generan sus turnos
- Entonces el último es de 23:00 a 24:00, y el día siguiente no recibe turnos de madrugada de ese horario

#### Escenario: Alineación en un horario que cruza la medianoche
- Dado el viernes de 18:30 a 02:30 con turnos de 90 minutos
- Cuando se generan sus turnos
- Entonces son 18:30, 20:00, 21:30, 23:00 y 00:30 (este último, del sábado, de 00:30 a 02:00); el turno de 02:00 a 03:30 no existe

#### Escenario: Día de la semana sin conversión
- Dado un turno con `startTime` `2030-01-19T00:30:00.000Z`
- Cuando se resuelve su horario
- Entonces el día calendario es el 19 (sábado) y su fila es la del sábado o, si el viernes cruza la medianoche, la del viernes; no se resta ni se suma ninguna zona horaria

### CAN-023: Normalización del deporte de una cancha

El sistema DEBE tratar el deporte (`sport`) como texto libre y aplicar una única regla de normalización en el alta (CAN-009), la modificación (CAN-010) y el filtro del listado (CAN-002). La normalización DEBE, en este orden:

1. Unificar la representación Unicode, de modo que un carácter acentuado compuesto y su forma descompuesta den el mismo resultado.
2. Reemplazar cada guion bajo por un espacio.
3. Quitar los espacios de los extremos y reducir a uno solo cada serie de espacios en blanco.
4. Pasar a minúsculas.
5. Separar con un espacio el número pegado al final de una palabra, solo cuando la palabra completa está formada por dos o más letras seguidas de dígitos (`futbol8` a `futbol 8`); las demás combinaciones, como `3x3` o `f8`, no cambian.
6. Restaurar la tilde de las palabras de esta lista cerrada, solo cuando son una palabra completa (delimitada por el inicio o el fin del texto, un espacio o un guion): `futbol` a `fútbol`, `padel` a `pádel`, `basquet` a `básquet`, `basquetbol` a `básquetbol` y `voley` a `vóley`.

El resultado DEBE tener de 2 a 40 caracteres, contener solo letras, dígitos, espacios y guiones, y tener al menos una letra; el largo y los caracteres se validan sobre el resultado, no sobre el texto recibido. Normalizar un deporte ya normalizado NO DEBE cambiarlo. NO DEBE unificar sinónimos, abreviaturas ni errores de escritura, ni restaurar tildes fuera de la lista.

La API DEBE devolver siempre el deporte normalizado. Toda pantalla de la aplicación que muestre el deporte de una cancha DEBE mostrar su rótulo: el deporte normalizado con la primera letra en mayúscula. La mayúscula es solo presentación y NO se guarda. Ninguna pantalla DEBE mostrar `FUTBOL_5`, `FUTBOL_7`, `PADEL` ni `TENIS`.

Motivo: con texto libre, un mismo deporte escrito de formas distintas produciría canchas y botones de filtro duplicados, y las pantallas mostraban el valor interno crudo. La regla vive en un requisito propio porque la comparten el alta, la modificación, el filtro, el modelo y todas las pantallas; dentro de CAN-009 quedaría ligada al alta y los demás requisitos tendrían que remitirse a ella.

#### Escenario: Variantes del mismo deporte
- Dados los textos "Futbol 8", "FÚTBOL  8", "futbol8", "  fútbol 8  " y "FUTBOL_8"
- Cuando se normaliza cada uno
- Entonces todos dan `fútbol 8`, con el rótulo "Fútbol 8"

#### Escenario: Valores anteriores
- Dados `FUTBOL_5`, `FUTBOL_7`, `PADEL` y `TENIS`
- Cuando se normaliza cada uno
- Entonces dan `fútbol 5`, `fútbol 7`, `pádel` y `tenis`

#### Escenario: Acento descompuesto
- Dado "pádel" escrito con la letra "a" seguida del acento combinante
- Cuando se normaliza
- Entonces da el mismo `pádel` que la forma compuesta

#### Escenario: Palabras del diccionario
- Dados "PADEL", "Basquet", "basquetbol" y "Voley playa"
- Cuando se normaliza cada uno
- Entonces dan `pádel`, `básquet`, `básquetbol` y `vóley playa`

#### Escenario: Solo palabras completas
- Dados "futbolito" y "futbol-tenis"
- Cuando se normaliza cada uno
- Entonces dan `futbolito` y `fútbol-tenis`

#### Escenario: Palabra fuera del diccionario
- Dados "Hockey", "Handbol" y "Hándbol"
- Cuando se normaliza cada uno
- Entonces dan `hockey`, `handbol` y `hándbol`, y los dos últimos quedan como deportes distintos

#### Escenario: Letras y números que no se separan
- Dados "Basquet 3x3" y "f8"
- Cuando se normaliza cada uno
- Entonces dan `básquet 3x3` y `f8`

#### Escenario: Sinónimos sin unificar
- Dados "f8", "fútbol ocho" y "paddle"
- Cuando se normaliza cada uno
- Entonces dan `f8`, `fútbol ocho` y `paddle`, sin convertirse en `fútbol 8` ni en `pádel`

#### Escenario: Idempotencia
- Dado cualquier deporte ya normalizado, por ejemplo `fútbol 8` o `vóley playa`
- Cuando se vuelve a normalizar
- Entonces no cambia

#### Escenario: Límites de longitud
- Dados textos que, ya normalizados, miden 1, 2, 40 y 41 caracteres
- Cuando se validan
- Entonces los de 2 y 40 son válidos y los de 1 y 41 no lo son

#### Escenario: Longitud medida tras normalizar
- Dados un texto de 45 caracteres que por sus espacios sobrantes queda en 40, y otro de 40 caracteres que al separar una letra de un dígito queda en 41
- Cuando se validan
- Entonces el primero es válido y el segundo no

#### Escenario: Vacío, sin letras o con caracteres no permitidos
- Dados "", "   ", "___", "11", "--", "fútbol/8", "pádel!" y "<tenis>"
- Cuando se validan
- Entonces ninguno es un deporte válido

#### Escenario: Sin valores crudos en pantalla
- Dada una cancha con el deporte `pádel` y una reserva de esa cancha
- Cuando se muestran la página de turnos, "Mis reservas", la página de la reserva de invitado y el panel del dueño (grilla, lista de canchas, historial y turno manual)
- Entonces todas muestran "Pádel"

## Fuera de alcance

- Creación y cambio de estado de reservas, grilla de horarios del jugador y `GET /bookings/availability` (dominio `reservas`); validaciones de cancha al reservar (RES-003).
- Métricas de administración (`GET /admin/metrics`) y control de acceso general (`administracion`, `autenticacion`).
- Gestión de complejos (`Complex`): no hay alta, edición ni baja de complejos (la lectura del panel es CAN-016 y la seña es ADM-015).
- Alta o baja individual de filas de `CourtSchedule` y creación de filas al dar de alta una cancha (el horario se reemplaza completo con CAN-020); precios por franja horaria, feriados y excepciones por fecha.
- Edición de un bloqueo ya creado (se libera y se vuelve a crear). El bloqueo de turnos es de `reservas` (RES-041 a RES-045) y la grilla del dueño es de `administracion`.
- Eliminación de canchas: no existe endpoint.

## Observaciones

1. Cobertura de pruebas casi nula: solo `integration.test.ts` cubre `GET /courts` (200, arreglo no vacío con `complex`, filtro por `sport`). Requiere PostgreSQL con datos de seed y no se ejecutó para esta spec. Nada prueba CAN-002 (resto de filtros), CAN-003, CAN-004 a CAN-007, CAN-009 a CAN-012 ni el frontend (que no tiene pruebas). Los escenarios de esos requisitos se derivan del código.
2. Disponibilidad duplicada con `GET /bookings/availability` (ver `reservas`, observación 5): este endpoint usa `CourtSchedule` y devuelve slots; el otro devuelve horas ocupadas. Desde `horarios-por-cancha`, la disponibilidad de `GET /courts/:id/availability` es la única que usa el frontend de jugador (`BookingsPage`, RES-020); `GET /bookings/availability` (RES-012) se conserva sin consumidores. Ninguna pantalla consume `GET /courts/:id`.
3. **Resuelta por `horarios-por-cancha`**, ver RES-004 y CAN-022: la creación de reservas valida el turno contra el horario de la cancha.
4. **Resuelta por `horarios-por-cancha`**, ver CAN-005 y CAN-022: la disponibilidad usa horas y minutos y no genera un turno que pase del cierre.
5. La disponibilidad solo considera reservas cuyo `startTime` cae en el día UTC consultado; una reserva que empieza el día anterior y cruza la medianoche no se detecta. El turno de madrugada de un día se marca ocupado solo por reservas cuyo `startTime` cae en ese día calendario. No marca como no disponibles los turnos ya pasados.
6. **Resuelta por `horarios-por-cancha`**, ver CAN-022: "sin horario cargado" es el horario por defecto (08:00 a 23:00 con turnos de 60 minutos) y un día cerrado se distingue por `openTime` igual a `closeTime`.
7. **Resuelta por `deuda-auditoria` (2026-11-18), ver CAN-015.** `getById` y `getAvailability` pasan el `id` directamente a Prisma sin validar el formato UUID. No hay prueba que muestre la respuesta con un `id` mal formado.
8. **Resuelta por `deuda-auditoria` (2026-11-18), ver CAN-010, salvo la verificación de `complexId`, que sigue pendiente.** `updateCourt` (`PATCH`) usa `createCourtSchema.partial()`, que conserva los valores por defecto de `isIndoor` (`false`) e `isActive` (`true`). Con Zod 4.4.3, `partial()` aplica igual esos valores por defecto: se verificó que `z.object({ isActive: z.boolean().default(true) }).partial().parse({})` devuelve `{ isActive: true }`. Por lo tanto, un `PATCH` sin esos campos los restablece silenciosamente (por ejemplo, reactiva una cancha desactivada). No hay prueba que lo cubra. Además, un `complexId` nuevo no se verifica (a diferencia del alta), por lo que un complejo inexistente fallaría en la base.
9. **Resuelta por `edicion-canchas` (2026-12-07), ver CAN-014, CAN-016, CAN-018 y CAN-019.** `getAllCourts` y la pestaña "Canchas Activas" del panel solo ven canchas activas: una cancha desactivada con `PATCH` desaparece del panel de administración y no hay forma de reactivarla desde la interfaz. Tampoco hay edición ni desactivación en el frontend; solo alta.
10. **Resuelta por `edicion-canchas` (2026-12-07), ver CAN-014, CAN-016, CAN-018 y CAN-019.** `AdminDashboard` ofrece solo `FUTBOL_5`, `PADEL` y `TENIS` al crear (falta `FUTBOL_7`, que sí acepta el backend y filtra `BookingsPage`), con precio mínimo 1000 y paso 500 del formulario que el backend no exige (solo positivo)..
11. `pricePerSlot` es `Decimal`; el tipo del frontend lo declara `string | number` y lo convierte con `Number(...)` al mostrarlo y al reservar.
12. Algunos mensajes del dominio difieren en cancha inexistente según la ruta: "La cancha solicitada no existe o se encuentra inactiva" (detalle), "Cancha no encontrada" (disponibilidad y `PATCH`) y 400 "La cancha no existe." al reservar (`reservas`).
13. Los errores de `authenticate` (401) responden `{ message }`, sin el formato del manejador global (`detail`, `type`), a diferencia del 403 de `requireRole`.
14. El `PUT` de horarios rechaza un día abierto cuya ventana es más corta que la duración del turno (CAN-020, decisión del usuario del 2026-12-15), así que todo día abierto guardado desde el panel ofrece al menos un turno. Una fila así solo puede existir si se carga por fuera del `PUT` (semilla o SQL): el día queda abierto sin turnos y su capacidad ofrecida (ADM-038) cuenta los minutos de la ventana aunque no entre ningún turno. Una ventana cuyo último tramo no alcanza para otro turno (por ejemplo, 10:00 a 12:00 con turnos de 90 minutos) sigue siendo válida.
15. Al editar el horario, las reservas que quedan fuera de él se conservan y solo se informa cuántas son (CAN-021): no se mueven, no se cancelan ni se avisa a sus titulares.
16. El horario no contempla precios por franja, feriados ni excepciones por fecha; el bloqueo de turnos (`bloqueo-de-turnos`) ocupa turnos concretos pero no cambia el horario.
17. Al editar el horario, los bloqueos futuros que quedan fuera de él se conservan y solo se informa cuántos son, aparte de las reservas (CAN-021): no se borran ni se mueven; el dueño los libera a mano si ya no los quiere.
18. En los requisitos que nombran al `DUENO` o al "dueño" en la gestión de canchas (CAN-009, CAN-010 y CAN-018 a CAN-021), la regla rige igual para un empleado del mismo negocio con `ADMINISTRAR_CANCHAS` (AUT-039, AUT-042): mismos códigos y mensajes, y el negocio sale siempre del token.

## Evidencia

- CAN-001: `backend/src/modules/courts/court.service.ts:10-37` (filtro `isActive` en `:11-13`, `include` de `complex` en `:25-34`, orden en `:35`); `court.controller.ts:11-23`; `court.routes.ts:7`; `backend/src/app.ts:31`; `backend/tests/integration.test.ts:32-39`.
- CAN-002: `court.dto.ts:3-21`; `court.service.ts:15-21`; `backend/tests/integration.test.ts:41-45` (solo `sport`).
- CAN-003: `court.dto.ts:3-21`; `court.controller.ts:17`; `backend/src/core/middlewares/errorHandler.ts:12-25`.
- CAN-004: `court.service.ts:39-57`; `court.controller.ts:25-37`; `court.routes.ts:8`; `backend/src/core/errors/AppError.ts:31-35`.
- CAN-005: `court.service.ts:30` (`marcarDisponibilidad`), `:88-125` (`getCourtAvailability`); `backend/src/modules/courts/horarios.ts:158` (`turnosDelDia`); `court.dto.ts:23-27`; `court.controller.ts:39-55`; `court.routes.ts:9`; `backend/tests/horarios.test.ts`; `backend/tests/disponibilidad.test.ts`; `backend/prisma/seed.ts:86-104`.
- CAN-020: `backend/src/modules/admin/admin.dto.ts:163-190` (`horariosSchema`); `admin.service.ts:134-160` (`reemplazarHorarios`); `admin.controller.ts:56-64`; `admin.routes.ts:13`; `backend/src/modules/courts/horarios.ts:229` (`validarSemana`); `backend/tests/horariosDto.test.ts`; `backend/tests/horariosCanchaRutas.test.ts`; `frontend/src/components/EditorHorarios.tsx`.
- CAN-021: `admin.service.ts` (conteo de `reservasFueraDelHorario` con `validarTurno` y `filtroReservaFutura`, y de `bloqueosFueraDelHorario`); `backend/tests/horariosCanchaRutas.test.ts`; aviso en `frontend/src/components/EditorHorarios.tsx` (`textoDelAviso`, ADM-047).
- CAN-022: `backend/src/modules/courts/horarios.ts:89` (`horarioDelDia`), `:115` (`filaAplicable`), `:131` (`validarTurno`), `:158` (`turnosDelDia`), `:191` (`ventanasDelDia`); copia mínima en `frontend/src/utils/horarios.ts`; `backend/tests/horarios.test.ts`.
- CAN-006: `court.service.ts` (`getCourtAvailability` con `filtroOcupaTurno`, que incluye `BLOCKED`) y `filtrosReserva.ts`; `backend/tests/bloqueoConsumidores.test.ts`.
- CAN-007: `court.dto.ts:23-27`; `court.service.ts:60-63`, `:77-79`; `AppError.ts:37-43`.
- CAN-008: `court.routes.ts:7-9`; `backend/src/app.ts:31` (sin middlewares de autenticación).
- CAN-009: `backend/src/modules/admin/admin.dto.ts:3-11`; `admin.service.ts:27-47`; `admin.controller.ts:12-24`; `admin.routes.ts:13`.
- CAN-010: `admin.dto.ts:13`; `admin.service.ts:49-62`; `admin.controller.ts:26-36`; `admin.routes.ts:14`.
- CAN-011: `admin.routes.ts:9-11`; `backend/src/core/middlewares/auth.ts:4-26`; `backend/src/core/middlewares/role.middleware.ts:4-20`; `backend/tests/integration.test.ts:48-58` (403 en `/admin/metrics`, misma protección de router).
- CAN-012: `backend/prisma/schema.prisma:20-32`, `:67-77`, `:79-96`, `:98-110`.
- CAN-013: `frontend/src/pages/BookingsPage.tsx:23-24`, `:54-58`, `:116-119`, `:249-259`, `:281-305`; `frontend/src/types/index.ts:13-23`.
- CAN-014: `frontend/src/pages/AdminDashboard.tsx:66-72`, `:139-150`, `:283-320`, `:674-800`; `frontend/src/types/index.ts:13-23`.
- Observación 8: `admin.dto.ts:9-13`; `admin.service.ts:58-61`; `backend/package.json:29`.
- Observación 10: `AdminDashboard.tsx:147-149`, `:298-300`, `:705-713`, `:737-746`.
- CAN-011 (`configuracion-y-empleados`): `backend/src/modules/admin/admin.routes.ts:15`, `backend/tests/matrizDePermisos.test.ts`, `backend/tests/empleadoOperacion.test.ts`.
- CAN-016 (`configuracion-y-empleados`): `backend/src/modules/admin/admin.routes.ts:13`, `backend/tests/empleadoOperacion.test.ts`.
- CAN-013 (`despliegue`): `frontend/src/pages/BookingsPage.tsx`. Guion G2 (`tasks.md`, orquestador).
