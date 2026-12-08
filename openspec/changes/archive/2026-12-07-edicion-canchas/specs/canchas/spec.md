# Delta spec: canchas (cambio `edicion-canchas`)

El dueño edita, desactiva y reactiva canchas desde el panel; el backend limita el nombre y el precio; y las rutas públicas citadas pasan a ser las reales. Todos los requisitos describen el comportamiento que debe cumplirse una vez aplicado el cambio. Al archivarlo, esta delta se fusiona en `openspec/specs/canchas/spec.md`.

| Requisito | Tramo |
|---|---|
| CAN-009, CAN-010, CAN-017 | T1 (límites) |
| CAN-016, CAN-019, CAN-014 (lista) | T2 |
| CAN-018, CAN-014 (formulario) | T3 |
| CAN-002, CAN-003, CAN-005, CAN-015 | Corrección de rutas, sin cambio de comportamiento |

## AGREGADO

### CAN-016: Canchas del panel del dueño

El sistema DEBE devolver con `GET /api/v1/admin/complexes` (solo `DUENO`) los complejos del negocio del dueño, ordenados por `createdAt` ascendente, cada uno con `id`, `name`, `address`, `depositPercent` y `courts`. `courts` DEBE contener todas las canchas del complejo, activas e inactivas, ordenadas por `name`, y cada cancha DEBE incluir, además de sus datos, `reservasFuturas`: un entero mayor o igual que 0. NO DEBE incluir complejos, canchas ni reservas de otros negocios. DEBE responder 401 sin token válido y 403 a un `JUGADOR` o un `SUPER_ADMIN`.

`reservasFuturas` DEBE contar las reservas de esa cancha cuyo turno todavía no empezó y que están `CONFIRMED`, o `PENDING` no vencidas (`expiresAt` nulo o posterior al instante actual). "Todavía no empezó" significa `startTime` posterior al ahora del negocio (hora de reloj de `America/Argentina/Buenos_Aires` con rótulo UTC, RES-019), nunca al instante real. NO DEBE contar el turno en curso ni las reservas `COMPLETED`, `CANCELLED` o `EXPIRED`.

Motivo: el panel necesita ver las canchas inactivas para reactivarlas y saber cuántas reservas conserva cada una antes de desactivarla.

#### Escenario: Activas e inactivas
- Dado un complejo del negocio A con una cancha activa y una inactiva
- Cuando el dueño de A llama a `GET /api/v1/admin/complexes`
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
- Cuando el dueño de A llama a `GET /api/v1/admin/complexes`
- Entonces la respuesta no contiene complejos ni canchas de B y los contadores solo reflejan reservas de A

#### Escenario: Usuario sin rol de dueño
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

La pestaña "Canchas" DEBE ofrecer "Editar" en cada cancha de la lista, activa o inactiva, y permitir modificar `name`, `sport`, `surface`, `isIndoor`, `pricePerSlot` y el complejo, partiendo de los valores actuales. El formulario DEBE ofrecer las mismas opciones y límites que el alta (CAN-014). El selector de complejo DEBE aparecer solo si el negocio tiene más de un complejo y DEBE ofrecer únicamente complejos propios. Al guardar DEBE enviar `PATCH /admin/courts/:id` con solo los campos que cambiaron; la edición NO DEBE cambiar `isActive`. Tras una respuesta correcta DEBE reflejar los datos devueltos por el servidor en la lista, la grilla y el turno manual, conservando `reservasFuturas`. Ante un error DEBE mostrar el `detail` o `message` del servidor, o un mensaje genérico si no hay ninguno, sin cambiar los datos mostrados de la cancha.

Motivo: el backend ya permitía modificar canchas, pero el panel solo daba de alta.

#### Escenario: Cambiar solo el precio
- Dada una cancha de la lista
- Cuando el dueño cambia su precio a 25000.5 y guarda
- Entonces se envía `PATCH /admin/courts/:id` con solo `pricePerSlot` y la lista muestra el precio nuevo

#### Escenario: Guardar sin cambios
- Dado el formulario de edición de una cancha
- Cuando el dueño guarda sin modificar nada
- Entonces no se envía ningún campo modificado y la cancha no cambia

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

## MODIFICADO

### CAN-002: Filtros del listado

El sistema DEBE aceptar en `GET /api/v1/negocios/:slug/courts` los parámetros opcionales `sport` (`FUTBOL_5`, `FUTBOL_7`, `PADEL`, `TENIS`), `surface` (`SINTETICO`, `CEMENTO`, `POLVO_LADRILLO`, `PARQUET`), `isIndoor`, `maxPrice` y `complexId` (UUID), y DEBE aplicarlos combinados (todos a la vez). `maxPrice` DEBE incluir las canchas con `pricePerSlot` menor o igual al valor. `isIndoor` DEBE interpretarse como `true` solo si el valor es exactamente la cadena `true`; cualquier otro valor se interpreta como `false`.

Motivo: el requisito citaba una ruta inexistente; el comportamiento no cambia.
(Previously: la ruta era `GET /api/v1/courts`.)

#### Escenario: Filtro por deporte
- Dadas canchas de varios deportes en un negocio activo
- Cuando se llama a `GET /api/v1/negocios/:slug/courts?sport=FUTBOL_5`
- Entonces responde 200 y todas las canchas devueltas tienen `sport = FUTBOL_5`

#### Escenario: Filtros combinados
- Dadas canchas de pádel de distintos precios
- Cuando se llama a `GET /api/v1/negocios/:slug/courts?sport=PADEL&maxPrice=20000`
- Entonces solo se devuelven canchas de pádel con `pricePerSlot` menor o igual a 20000

#### Escenario: `isIndoor` distinto de `true`
- Dado el parámetro `isIndoor=1`
- Cuando se llama a `GET /api/v1/negocios/:slug/courts?isIndoor=1`
- Entonces se filtran las canchas con `isIndoor = false`

### CAN-003: Validación de los filtros del listado

El sistema DEBE responder 400 con el cuerpo de error de validación (`detail`: "Los datos enviados no cumplen con el formato requerido." y la lista `errors` con `field` y `message`) cuando `sport` o `surface` no pertenecen a su enumeración, cuando `complexId` no es un UUID ("El complexId debe ser un UUID válido") o cuando `maxPrice` no es un número positivo ("El precio debe ser un número positivo").

Motivo: los escenarios citaban una ruta inexistente; el comportamiento no cambia.
(Previously: la ruta de los escenarios era `GET /api/v1/courts`.)

#### Escenario: Deporte inexistente
- Dado un valor de `sport` fuera de la enumeración
- Cuando se llama a `GET /api/v1/negocios/:slug/courts?sport=GOLF`
- Entonces responde 400 con `errors` que incluye el campo `sport`

#### Escenario: Precio máximo no positivo
- Dado `maxPrice=0` o `maxPrice=abc`
- Cuando se llama a `GET /api/v1/negocios/:slug/courts`
- Entonces responde 400 con el mensaje "El precio debe ser un número positivo"

### CAN-005: Generación de turnos de la disponibilidad

El sistema DEBE devolver con `GET /api/v1/negocios/:slug/courts/:id/availability?date=YYYY-MM-DD` (sin autenticación) un objeto con `courtId`, `courtName`, `pricePerSlot`, `date` y `slots`, donde cada slot tiene `startTime` y `endTime` (ISO 8601 en UTC) e `isAvailable`. Los slots DEBEN generarse de forma consecutiva desde la hora de apertura hasta la hora de cierre del `CourtSchedule` correspondiente al día de la semana UTC de `date`, con la duración `slotDurationMinutes`. Si la cancha no tiene horario para ese día, DEBE usar 08:00 a 23:00 con turnos de 60 minutos.

Motivo: el requisito citaba una ruta inexistente; el comportamiento no cambia.
(Previously: la ruta era `GET /api/v1/courts/:id/availability`.)

#### Escenario: Cancha con horario para el día
- Dada una cancha con `CourtSchedule` de 08:00 a 23:00 y `slotDurationMinutes` 60 para el día consultado
- Cuando se consulta la disponibilidad
- Entonces devuelve 15 slots consecutivos, de 08:00 a 09:00 hasta 22:00 a 23:00 (UTC)

#### Escenario: Cancha sin horario para el día
- Dada una cancha sin `CourtSchedule` para el día de la semana consultado
- Cuando se consulta la disponibilidad
- Entonces devuelve los slots de 08:00 a 23:00 con turnos de 60 minutos

### CAN-009: Alta de cancha por un dueño

El sistema DEBE permitir a un `DUENO` crear una cancha con `POST /api/v1/admin/courts` y cuerpo `complexId` (UUID), `name`, `sport`, `surface`, `pricePerSlot` e `isIndoor` e `isActive` opcionales (por defecto `false` y `true`). A `name` se le DEBEN quitar los espacios de los extremos antes de medirlo y de guardarlo, y el resultado DEBE tener de 3 a 100 caracteres. `pricePerSlot` DEBE ser un número de 1 a 99999999.99 (99.999.999,99) con dos decimales como máximo. El complejo DEBE pertenecer al negocio del dueño. DEBE responder 201 con la cancha creada, 404 con "El complejo especificado no existe" si el complejo no existe o pertenece a otro negocio (misma respuesta en ambos casos, NEG-010), sin crear la cancha, y 400 con el error de validación (CAN-003) si el cuerpo es inválido, sin crear la cancha. Un nombre o un precio fuera de estos límites NO DEBE producir una respuesta 500.

Motivo: un nombre largo o un precio enorme respondían 500, un nombre de espacios se aceptaba y un precio de milésimas se habría guardado como 0.
(Previously: `name` exigía un mínimo de 3 caracteres sin máximo ni recorte, y `pricePerSlot` solo debía ser positivo.)

#### Escenario: Alta correcta
- Dado un `DUENO` autenticado y un complejo de su negocio
- Cuando envía un cuerpo válido sin `isIndoor` ni `isActive`
- Entonces responde 201 con la cancha, con `isIndoor = false` e `isActive = true`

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

El sistema DEBE permitir a un `DUENO` modificar una cancha de su negocio con `PATCH /api/v1/admin/courts/:id` y un cuerpo con cualquier subconjunto de los campos de CAN-009, validados con las mismas reglas (incluidos el recorte y la longitud de `name` y los límites de `pricePerSlot`), respondiendo 200 con la cancha actualizada. El `PATCH` DEBE modificar únicamente los campos enviados en el cuerpo: NO DEBE aplicar los valores por defecto de CAN-009 (`isIndoor = false`, `isActive = true`) a los campos omitidos; `isIndoor` e `isActive` omitidos DEBEN conservar el valor almacenado. Un campo enviado explícitamente (incluidos `isIndoor` e `isActive`) DEBE reemplazar el valor almacenado. DEBE responder 404 con "Cancha no encontrada" si el `id` (con formato UUID válido, CAN-015) no existe o pertenece a otro negocio (misma respuesta en ambos casos, NEG-010), sin modificar nada. Si el cuerpo trae un `complexId`, ese complejo DEBE pertenecer al negocio del dueño: si no existe o es de otro negocio DEBE responder 404 con "El complejo especificado no existe" sin modificar la cancha; si es propio, la cancha DEBE pasar a ese complejo. Un cuerpo inválido DEBE responder 400 sin modificar la cancha. La modificación DEBE poder desactivar (`isActive = false`) y reactivar (`isActive = true`) una cancha; la búsqueda no filtra por `isActive`.

Motivo: la modificación hereda los límites nuevos del alta, y la reactivación y el cambio de complejo pasan a usarse desde el panel.
(Previously: se validaba con un mínimo de 3 caracteres sin máximo y un precio solo positivo, y no se describían la reactivación ni el cambio a otro complejo propio.)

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

### CAN-014: Gestión de canchas en el panel de administración (frontend)

La pestaña "Canchas" de `AdminDashboard` DEBE listar todas las canchas, activas e inactivas, de los complejos del negocio del dueño obtenidos con `GET /admin/complexes` (CAN-016), con título "Canchas (n)", donde n es el total, y con nombre, deporte, superficie y precio de cada una; las inactivas DEBEN mostrarse marcadas como "Inactiva". La edición se rige por CAN-018 y la desactivación y reactivación por CAN-019. DEBE ofrecer un formulario de alta que envía `POST /admin/courts` con `name`, `sport`, `surface`, `pricePerSlot`, `isIndoor`, `isActive: true` y, si está disponible, el `complexId` del complejo elegido en el panel (por defecto, el primero recibido). El formulario DEBE ofrecer los deportes `FUTBOL_5`, `FUTBOL_7`, `PADEL` y `TENIS`, con rótulos que distingan fútbol 5 de fútbol 7; DEBE limitar el nombre a 100 caracteres; y DEBE aceptar precios de 1 a 99999999.99 con dos decimales, sin exigir un mínimo de 1000 ni múltiplos de 500. Tras un alta correcta DEBE agregar la cancha a la lista, mostrar "¡Cancha creada correctamente en el sistema!" y limpiar `name`, `pricePerSlot` e `isIndoor`; ante un error DEBE mostrar el `detail` o `message` del servidor.

Motivo: el panel ocultaba las canchas inactivas, no ofrecía fútbol 7 y exigía un precio mínimo y un paso que el backend no pide.
(Previously: listaba solo las canchas activas con el título "Canchas Activas (n)", sin acciones, y el formulario no ofrecía `FUTBOL_7` y exigía precio mínimo 1000 con paso 500.)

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
- Cuando el dueño elige fútbol 7, ingresa el precio 750.50 y envía
- Entonces se envía `sport` `FUTBOL_7` y `pricePerSlot` 750.5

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

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/canchas/spec.md`:

- Eliminar la sección suelta "Indicaciones para el archivo" que quedó entre CAN-014 y CAN-015 (resto de una fusión anterior; sus dos ediciones ya están aplicadas). Cuidar que el reemplazo de CAN-014 no la arrastre.
- Insertar CAN-016 a CAN-019 después de CAN-015.
- "Fuera de alcance", punto de gestión de complejos: reemplazar "solo existe lectura embebida y verificación de existencia en el alta de cancha; no hay endpoints de complejos" por "no hay alta, edición ni baja de complejos (la lectura del panel es CAN-016 y la seña es ADM-015)".
- Observaciones 9 y 10: marcarlas como resueltas por `edicion-canchas` (CAN-014, CAN-016, CAN-018 y CAN-019).
