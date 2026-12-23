# Delta spec: canchas (cambio `deporte-libre-canchas`)

El deporte de una cancha deja de ser una enumeración de cuatro valores y pasa a ser un texto que el dueño escribe con ayuda de sugerencias. El sistema lo guarda de una única forma, lo muestra con un rótulo legible y ofrece al jugador un filtro con los deportes que el negocio tiene cargados. Al archivar el cambio, esta delta se fusiona en `openspec/specs/canchas/spec.md`.

En esta delta:

- "Deporte normalizado" es el resultado de aplicar CAN-023 a un texto; "rótulo" es la forma en que se muestra en pantalla.
- El frontend no tiene pruebas automáticas (`calidad-ci`): los escenarios de CAN-013, CAN-014 y CAN-018 se verifican en el navegador (guiones).

## AGREGADO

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

## MODIFICADO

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

Motivo: con texto libre no hay una lista cerrada de deportes, y un botón sin canchas lleva a una lista vacía.
(Previously: las opciones eran fijas, `ALL`, `FUTBOL_5`, `FUTBOL_7`, `PADEL` y `TENIS`, y el deporte se mostraba con el valor interno.)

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
- Entonces el filtro ofrece solo "Todos los Deportes" y la página muestra el estado vacío en lugar de la lista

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
