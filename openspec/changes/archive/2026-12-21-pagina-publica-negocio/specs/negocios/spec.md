# Delta spec: negocios (cambio `pagina-publica-negocio`)

El dueño edita el nombre y la dirección (`slug`) de su negocio; la dirección anterior queda como alias que sigue llevando al negocio. La barra de navegación muestra el nombre del negocio que corresponde a cada pantalla y "Turnos Disponibles" lleva al negocio correcto. Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`. Los dominios `administracion` (rutas del dueño, sección "Datos del negocio" y menú de la barra) y `reservas` (filtros de "Mis reservas") tienen sus propias deltas; `autenticacion`, `canchas` y `pagos` no cambian.

En esta delta:

- "Slug vigente" es el `slug` del negocio (NEG-001). "Dirección anterior" o "alias" es un slug que el negocio tuvo antes y que sigue resolviendo a ese negocio (NEG-025). Un slug vive en un solo lugar: o es el vigente de un negocio o es el alias de un negocio, nunca las dos cosas ni el alias de dos negocios.
- "Operaciones públicas por slug" son las de NEG-005: consulta del negocio, catálogo de canchas, disponibilidad y creación de la reserva de invitado.
- "Último negocio visitado" es el slug del último negocio cuya página (`/:slug`) o cuya reserva de invitado (`/reserva/:codigo`) abrió ese navegador (NEG-030).
- "Marca" es el texto "ReservaCanchas", la marca de la plataforma.
- La edición del nombre y del slug (rutas `GET` y `PATCH /api/v1/admin/negocio`) se rige por `administracion` (ADM-052 a ADM-054); aquí se describen sus efectos sobre el modelo, la resolución y la unicidad.

| Requisito | Tramo | Verificación |
|---|---|---|
| NEG-004 a NEG-007 (alta) modificados, NEG-025 (modelo y base), NEG-028 (alta y resolución) | T1a (backend: modelo, resolución y alta) | Prueba con base (más pruebas unitarias del resolutor) |
| NEG-008, NEG-025 (cruce entre slugs), NEG-026, NEG-027, NEG-028 (cambio de slug) | T1b (backend: edición del dueño) | Prueba con base (más pruebas unitarias del formato) |
| NEG-029 a NEG-033 | T2a (frontend: contexto, nombre, destino y título); el escenario del panel de NEG-033 también en T4 | Solo navegador (guiones G1, G3 y G5) |

## AGREGADO

### NEG-025: Direcciones anteriores del negocio

El sistema DEBE persistir, para cada negocio, las direcciones anteriores de su `slug` (hasta 5, NEG-026). Cada dirección anterior DEBE pertenecer a exactamente un negocio, tener el formato de NEG-002 y registrar el instante en que pasó a ser anterior. La base de datos DEBE rechazar una dirección anterior repetida y una dirección anterior de un negocio inexistente. El sistema DEBE garantizar que un mismo slug no sea a la vez el vigente de un negocio y la dirección anterior de otro, ni la dirección anterior de dos negocios. Un negocio existente al aplicar el cambio DEBE quedar sin direcciones anteriores y sin ningún otro dato modificado.

Motivo: sin direcciones anteriores, cambiar el slug rompería los enlaces ya compartidos del negocio.

#### Escenario: Negocios existentes sin direcciones anteriores
- Dada una base con negocios anteriores al cambio
- Cuando se aplica el cambio
- Entonces ningún negocio tiene direcciones anteriores y ningún negocio, complejo, cancha ni reserva se modifica

#### Escenario: Dirección anterior repetida en la base
- Dada la dirección anterior `vieja` del negocio A
- Cuando se intenta insertar directamente en la base `vieja` como dirección anterior del negocio B
- Entonces la base lo rechaza

#### Escenario: Dirección anterior de un negocio inexistente
- Dado un identificador de negocio que no existe
- Cuando se intenta insertar directamente en la base una dirección anterior para ese negocio
- Entonces la base lo rechaza

#### Escenario: Un slug no es vigente de uno y anterior de otro
- Dado un negocio A cuyo slug vigente es `norte` y un negocio B
- Cuando el dueño de B intenta pasar su slug a `norte`, o el dueño de A lo cambia a `sur` y luego el dueño de B intenta tomar `norte`
- Entonces en el primer caso responde 409 y en el segundo también (`norte` es ahora dirección anterior de A), y `norte` nunca queda asociado a dos negocios

### NEG-026: Cambio de slug, alias, reactivación y tope

Cuando el dueño cambia el slug de su negocio (ADM-053), el sistema DEBE, en una sola transacción: guardar el slug nuevo como vigente y registrar el slug anterior como dirección anterior del mismo negocio. Si el slug pedido es igual al vigente, NO DEBE crear ninguna dirección anterior ni alterar las existentes. Si el slug pedido es una dirección anterior del mismo negocio, DEBE reactivarla: deja de ser dirección anterior, pasa a ser el vigente, y el slug que era vigente pasa a ser dirección anterior. Un negocio DEBE conservar como máximo 5 direcciones anteriores: si al cambiar el slug resultaran 6, DEBE descartar la más antigua (la de instante de registro más viejo), que deja de resolver (NEG-005) y queda libre para cualquier otro negocio. Reactivar una dirección anterior propia NO DEBE descartar ninguna. Cambiar solo el nombre NO DEBE crear ni alterar direcciones anteriores. Si cualquier parte falla, NO DEBE quedar ningún cambio.

Motivo: el tope evita que un negocio acapare direcciones cambiando el slug en ciclo (cada dirección anterior queda reservada para los demás negocios).

#### Escenario: Primer cambio de slug
- Dado un negocio con slug `norte` sin direcciones anteriores
- Cuando su dueño cambia el slug a `norte-padel`
- Entonces el vigente es `norte-padel` y `norte` es su única dirección anterior

#### Escenario: Mismo slug
- Dado un negocio con slug `norte` y la dirección anterior `viejo`
- Cuando su dueño envía el slug `norte`
- Entonces responde 200, el vigente sigue siendo `norte` y la única dirección anterior sigue siendo `viejo`

#### Escenario: Volver a una dirección anterior propia
- Dado un negocio con slug vigente `b` y la dirección anterior `a`
- Cuando su dueño cambia el slug a `a`
- Entonces el vigente es `a`, `b` es dirección anterior y `a` ya no figura como dirección anterior; la cantidad de direcciones anteriores no cambia

#### Escenario: Sexto cambio descarta la más antigua
- Dado un negocio con 5 direcciones anteriores, `d1` la más antigua y `d5` la más reciente
- Cuando su dueño cambia el slug a uno libre
- Entonces el negocio conserva 5 direcciones anteriores, `d1` ya no es dirección anterior, `d2` a `d5` y el slug vigente anterior sí lo son, y un `GET /negocios/d1` responde 404 "Negocio no encontrado"

#### Escenario: Dirección descartada queda libre
- Dada la dirección `d1` descartada por el tope del negocio A
- Cuando el dueño del negocio B cambia su slug a `d1`
- Entonces responde 200 y `d1` es el slug vigente de B

#### Escenario: Reactivar con el tope lleno
- Dado un negocio con 5 direcciones anteriores
- Cuando su dueño cambia el slug a una de ellas
- Entonces conserva 5 direcciones anteriores y no se descarta ninguna

#### Escenario: Solo el nombre
- Dado un negocio con direcciones anteriores
- Cuando su dueño cambia solo el nombre
- Entonces el slug y las direcciones anteriores no cambian

#### Escenario: Falla a mitad del cambio
- Dado un cambio de slug cuya escritura de la dirección anterior falla
- Cuando se procesa
- Entonces el slug vigente, el nombre y las direcciones anteriores quedan como antes

### NEG-027: Serialización de los cambios de slug

El sistema DEBE serializar los cambios de slug de los negocios y el alta de un negocio (NEG-007) entre sí, de modo que dos operaciones concurrentes que quieran el mismo slug no puedan tener éxito las dos ni dejar el mismo slug en dos lugares. La operación que pierde la carrera DEBE responder 409 con el mensaje propio de su operación ("Esa dirección ya está en uso." en el cambio del dueño, ADM-053; "El slug ya está en uso." en el alta, NEG-007) y NO DEBE responder 500 ni dejar cambios parciales. Dos cambios concurrentes sobre el mismo negocio DEBEN aplicarse uno detrás del otro, sin duplicar direcciones anteriores ni dejar el slug vigente como dirección anterior.

Motivo: la unicidad de cada tabla no impide por sí sola que un slug quede en ambas (NEG-025).

#### Escenario: Dos negocios piden el mismo slug a la vez
- Dados los negocios A y B y un slug libre `nuevo`
- Cuando los dueños de A y de B envían a la vez el cambio a `nuevo`
- Entonces exactamente uno responde 200 y el otro 409, y `nuevo` es vigente de uno solo

#### Escenario: Cambio y alta a la vez sobre el mismo slug
- Dado un slug libre `nuevo`
- Cuando un `SUPER_ADMIN` da de alta un negocio con `nuevo` y, a la vez, un dueño cambia su slug a `nuevo`
- Entonces exactamente una operación tiene éxito y la otra responde 409 (con "El slug ya está en uso." si perdió el alta y "Esa dirección ya está en uso." si perdió el cambio); si perdió el alta, no se crea el negocio ni su dueño

#### Escenario: Un negocio toma el alias de otro mientras este lo cambia
- Dado el negocio A con slug vigente `a` y el negocio B
- Cuando el dueño de A cambia su slug a `a2` y, a la vez, el dueño de B cambia el suyo a `a`
- Entonces, en cualquier orden de aplicación, el cambio de A responde 200 y el de B responde 409 (`a` es vigente de A o ya es su dirección anterior), y `a` nunca queda como slug vigente de B

#### Escenario: Dos cambios del mismo negocio a la vez
- Dado un negocio con slug `a`
- Cuando su dueño envía a la vez el cambio a `b` y el cambio a `c`
- Entonces ambos responden 200, el vigente es el del último cambio aplicado y `a` y el otro intermedio figuran una sola vez como direcciones anteriores

### NEG-028: Dirección anterior de un negocio inactivo

La dirección anterior de un negocio con `activo` en falso NO DEBE resolver: DEBE responder el mismo 404 "Negocio no encontrado" que un slug inexistente (NEG-005). Mientras el negocio exista, esa dirección sigue reservada: NO DEBE poder tomarla otro negocio, ni en el alta (NEG-007) ni en un cambio de slug (ADM-053), que responden 409.

Motivo: liberar las direcciones de un negocio dado de baja permitiría suplantar sus enlaces viejos.

#### Escenario: Alias de un negocio inactivo
- Dado un negocio inactivo con la dirección anterior `vieja`
- Cuando se llama a cualquier operación pública con `vieja`
- Entonces responde 404 "Negocio no encontrado", con el mismo cuerpo que un slug inexistente

#### Escenario: Alias de un negocio inactivo sigue reservado
- Dado un negocio inactivo con la dirección anterior `vieja`
- Cuando un `SUPER_ADMIN` da de alta un negocio con `vieja`, o el dueño de otro negocio cambia su slug a `vieja`
- Entonces ambas operaciones responden 409 y no cambian nada

### NEG-029: Negocio que muestra la barra de navegación

La barra de navegación (`Navbar`) DEBE mostrar como nombre, en cada pantalla, el del negocio que corresponde según esta precedencia:

1. En la página de un negocio (`/:slug`), el nombre del negocio de la página, para cualquier rol (también el dueño y el `SUPER_ADMIN`). Si el negocio de la página no existe o está inactivo, DEBE mostrar la marca.
2. En la reserva de invitado (`/reserva/:codigo`), el nombre del negocio de esa reserva.
3. En el panel (`/admin`), el nombre del negocio del dueño.
4. En las demás pantallas (inicio de sesión, registro, "Mis reservas" y cualquier otra sin negocio propio): para un `DUENO`, el nombre de su negocio; para un `SUPER_ADMIN`, la marca; para un visitante o un `JUGADOR`, el nombre del último negocio visitado (NEG-030) y, si no hay ninguno o ya no existe, la marca.

La página del negocio DEBE mostrar además ese nombre en su contenido. El nombre mostrado DEBE ser siempre el vigente: tras un cambio de nombre, ninguna pantalla muestra el anterior después de volver a cargarse el negocio.

Motivo: hoy la barra dice "ReservaCanchas" en todas las pantallas y el visitante no sabe en qué negocio está.

#### Escenario: Página del negocio
- Dado un negocio de nombre "Cancha Norte" y slug `norte`
- Cuando cualquier visitante o usuario (de cualquier rol) abre `/norte`
- Entonces la barra y la página muestran "Cancha Norte"

#### Escenario: Dueño en la página de otro negocio
- Dado el dueño del negocio A que abre la página del negocio B
- Cuando se muestra la barra
- Entonces muestra el nombre de B (manda el negocio de la página)

#### Escenario: Reserva de invitado
- Dada una reserva de invitado del negocio "Cancha Norte"
- Cuando se abre `/reserva/<codigo>`
- Entonces la barra muestra "Cancha Norte"

#### Escenario: Panel del dueño
- Dado un `DUENO` del negocio "Cancha Sur"
- Cuando abre `/admin`
- Entonces la barra muestra "Cancha Sur"

#### Escenario: Sin negocio propio y con negocio recordado
- Dado un jugador que visitó antes `/norte`
- Cuando abre `/login`, `/registro` o `/mis-reservas`
- Entonces la barra muestra "Cancha Norte"

#### Escenario: Sin negocio recordado
- Dado un visitante que nunca abrió la página de un negocio
- Cuando abre `/login`
- Entonces la barra muestra "ReservaCanchas"

#### Escenario: SUPER_ADMIN fuera de la página de un negocio
- Dado un `SUPER_ADMIN`
- Cuando abre cualquier pantalla que no sea la de un negocio
- Entonces la barra muestra "ReservaCanchas", aunque haya un negocio recordado

#### Escenario: Dueño fuera de la página de un negocio
- Dado un `DUENO` del negocio "Cancha Sur" que antes visitó `/norte`
- Cuando abre `/mis-reservas`
- Entonces la barra muestra "Cancha Sur"

#### Escenario: Página de un negocio inexistente
- Dado un visitante que abre `/no-existe`
- Cuando se muestra "Negocio no encontrado"
- Entonces la barra muestra "ReservaCanchas"

### NEG-030: Último negocio visitado

El frontend DEBE recordar en el navegador el slug del último negocio visitado: lo actualiza al abrir la página `/:slug` de un negocio que existe y al abrir `/reserva/:codigo` (con el slug vigente del negocio de la reserva). Abrir la página de un negocio inexistente o inactivo NO DEBE modificarlo. Al usarlo, DEBE volver a consultar el negocio con `GET /negocios/:slug` (NEG-006) y mostrar el nombre y el slug vigentes de la respuesta, de modo que un alias o un nombre cambiado se muestren actualizados. Si esa consulta responde 404, DEBE olvidar el negocio recordado y tratar el caso como "sin negocio recordado". Cerrar la sesión NO DEBE olvidarlo. El filtro de "Mis reservas" no se recuerda (RES-047).

Motivo: login, registro y "Mis reservas" no tienen negocio propio, y el jugador espera seguir viendo el negocio donde estaba.

#### Escenario: Se actualiza al visitar
- Dado un navegador que recuerda `norte`
- Cuando se abre `/sur` de un negocio existente
- Entonces el negocio recordado pasa a ser `sur`

#### Escenario: Negocio inexistente no lo pisa
- Dado un navegador que recuerda `norte`
- Cuando se abre `/no-existe`
- Entonces el negocio recordado sigue siendo `norte`

#### Escenario: Nombre cambiado
- Dado un navegador que recuerda `norte` y un dueño que renombró ese negocio a "Norte Pádel"
- Cuando se abre `/login`
- Entonces la barra muestra "Norte Pádel"

#### Escenario: Slug recordado que pasó a ser alias
- Dado un navegador que recuerda `norte` y un negocio cuyo slug cambió de `norte` a `norte-padel`
- Cuando se abre `/login`
- Entonces la barra muestra el nombre del negocio y el negocio recordado pasa a ser `norte-padel`

#### Escenario: Negocio recordado que ya no existe
- Dado un navegador que recuerda un slug cuyo `GET /negocios/:slug` responde 404
- Cuando se abre `/login`
- Entonces la barra muestra "ReservaCanchas" y el negocio recordado se olvida

#### Escenario: Cerrar sesión
- Dado un jugador con un negocio recordado
- Cuando cierra la sesión
- Entonces el negocio sigue recordado

### NEG-031: Redirección desde una dirección anterior

Cuando la página de un negocio (`/:slug`) se abre con una dirección anterior, el frontend DEBE detectar que el `slug` de la respuesta de `GET /negocios/:slug` difiere del de la URL y DEBE navegar a `/<slug vigente>` reemplazando la entrada actual del historial (sin dejar la dirección anterior en el historial). La API NO DEBE responder una redirección HTTP: la respuesta de NEG-006 trae el slug vigente. Si el slug de la URL ya es el vigente, NO DEBE navegar.

Motivo: el `fetch` del frontend no sigue un 301 como una navegación del navegador y el visitante debe terminar en la dirección vigente.

#### Escenario: Abrir una dirección anterior
- Dado un negocio cuyo slug cambió de `a` a `b`
- Cuando un visitante abre `/a`
- Entonces termina en `/b` mostrando la grilla del negocio y el botón "Atrás" no vuelve a `/a`

#### Escenario: Dirección vigente
- Dado un negocio con slug `b`
- Cuando un visitante abre `/b`
- Entonces no se navega a otra URL

#### Escenario: Dirección descartada
- Dada una dirección descartada por el tope (NEG-026)
- Cuando un visitante abre `/d1`
- Entonces ve "Negocio no encontrado" y la URL sigue siendo `/d1`

### NEG-032: Destino de "Turnos Disponibles", del logo y de la raíz

"Turnos Disponibles" y el logo de la barra DEBEN llevar a la página del negocio que corresponde: para un `DUENO`, su negocio; para los demás, el último negocio visitado (NEG-030); y solo si no hay ninguno, a `/principal`. La ruta `/` DEBE llevar al mismo destino con el mismo orden de precedencia y NO DEBE ir a `/principal` mientras haya un negocio recordado o una sesión de `DUENO`, con una única excepción: si la consulta del negocio del `DUENO` falla (ADM-052), se DEBE aplicar el orden de los demás y, si no hay negocio recordado, ir a `/principal`. El destino NO DEBE ser fijo.

Motivo: la ruta fija a `/principal` llevaba al jugador a un negocio ajeno o a "Negocio no encontrado" cuando usaba otro negocio.

#### Escenario: Jugador con negocio recordado
- Dado un jugador que visitó `/norte`
- Cuando pulsa "Turnos Disponibles" o el logo desde `/mis-reservas`
- Entonces llega a `/norte`

#### Escenario: Dueño
- Dado un `DUENO` del negocio con slug `sur` que antes visitó `/norte`
- Cuando pulsa "Turnos Disponibles" o abre `/`
- Entonces llega a `/sur`

#### Escenario: Raíz con negocio recordado
- Dado un visitante sin sesión que visitó `/norte`
- Cuando abre `/`
- Entonces llega a `/norte`

#### Escenario: Último recurso
- Dado un visitante sin negocio recordado y sin sesión de dueño
- Cuando abre `/` o pulsa "Turnos Disponibles"
- Entonces llega a `/principal`

#### Escenario: Dueño cuya consulta del negocio falla, con negocio recordado
- Dado un `DUENO` cuya consulta de su negocio falla, en un navegador que recuerda `norte`
- Cuando abre `/`
- Entonces llega a `/norte`

#### Escenario: Dueño cuya consulta del negocio falla, sin negocio recordado
- Dado un `DUENO` cuya consulta de su negocio falla, en un navegador sin negocio recordado
- Cuando abre `/`
- Entonces llega a `/principal`

#### Escenario: Slug del negocio recordado cambiado
- Dado un navegador que recuerda `a` y un negocio cuyo slug pasó de `a` a `b`
- Cuando pulsa "Turnos Disponibles"
- Entonces termina en `/b`

### NEG-033: Título del documento

El frontend DEBE poner como título del documento (`<title>`) "<Nombre> · Reservas" mientras la barra muestre el nombre de un negocio (NEG-029) y "ReservaCanchas" cuando muestre la marca. El título DEBE actualizarse al cambiar de pantalla o de negocio sin recargar la página.

Motivo: hoy el título del documento es el nombre técnico del proyecto y no identifica al negocio en la pestaña del navegador.

#### Escenario: Página del negocio
- Dado el negocio "Cancha Norte"
- Cuando se abre `/norte`
- Entonces el título del documento es "Cancha Norte · Reservas"

#### Escenario: Sin negocio
- Dado un visitante sin negocio recordado
- Cuando abre `/login`
- Entonces el título del documento es "ReservaCanchas"

#### Escenario: Cambio de nombre sin recargar
- Dado el dueño en el panel que guarda un nombre nuevo (ADM-055)
- Cuando el guardado termina
- Entonces el título del documento pasa a "<Nombre nuevo> · Reservas" sin recargar la página

## MODIFICADO

### NEG-004: Unicidad del slug

El sistema DEBE garantizar que dos negocios no compartan el mismo `slug`, y que un slug no sea a la vez el vigente de un negocio y la dirección anterior de otro ni la dirección anterior de dos negocios (NEG-025), también en la base de datos en lo que cada tabla permite y por la serialización de NEG-027 en lo que cruza las dos. Ante un slug ya usado, vigente de otro negocio o dirección anterior de otro negocio (activo o inactivo), el alta DEBE responder 409 sin crear el negocio ni su dueño; la edición del dueño responde 409 según ADM-053. La dirección anterior del propio negocio NO es un conflicto para su propio dueño (reactivación, NEG-026).

Motivo: las direcciones anteriores reservan el slug para el negocio que lo tuvo, y la edición del slug por el dueño (ADM-053) agrega otra vía de conflicto además del alta.
(Previously: solo comparaba los slugs vigentes entre sí y solo contemplaba el alta.)

#### Escenario: Slug repetido
- Dado un negocio con slug `principal`
- Cuando un `SUPER_ADMIN` crea otro negocio con slug `principal`
- Entonces responde 409 y no se crea el negocio ni su dueño

#### Escenario: Unicidad en la base
- Dado un negocio con slug `principal`
- Cuando se intenta insertar directamente en la base otro negocio con ese slug
- Entonces la base lo rechaza

#### Escenario: Slug que es dirección anterior de otro negocio
- Dado un negocio A cuya dirección anterior es `vieja`
- Cuando un `SUPER_ADMIN` crea un negocio con slug `vieja`
- Entonces responde 409 y no se crea el negocio ni su dueño

#### Escenario: La dirección anterior propia no es conflicto
- Dado un negocio con slug vigente `b` y dirección anterior `a`
- Cuando su dueño cambia el slug a `a`
- Entonces no hay conflicto y se reactiva (NEG-026)

### NEG-005: Resolución del negocio por slug y 404 genérico

El sistema DEBE resolver el negocio de las operaciones públicas que lo reciben por slug (consulta del negocio, catálogo de canchas, disponibilidad y creación de la reserva de invitado) buscando el negocio por su `slug` vigente y, si no hay ninguno, por una dirección anterior (NEG-025) de un negocio activo; una dirección anterior resuelve al mismo negocio que su slug vigente y la operación se procesa dentro de ese negocio. Si el slug no corresponde a ningún negocio ni a una dirección anterior, o el negocio (por su slug vigente o por una dirección anterior) tiene `activo` en falso, o el slug está mal formado o reservado, DEBE responder 404 con el mismo mensaje genérico "Negocio no encontrado" en todos los casos, sin distinguir el motivo y sin ejecutar la operación pedida.

Motivo: las direcciones anteriores deben seguir llevando al negocio tras un cambio de slug.
(Previously: solo buscaba por el slug vigente.)

#### Escenario: Slug de un negocio activo
- Dado un negocio activo con slug `principal`
- Cuando se llama a una operación pública con ese slug
- Entonces la operación se procesa dentro de ese negocio

#### Escenario: Slug inexistente
- Dado un slug que no corresponde a ningún negocio
- Cuando se llama a cualquier operación pública por slug
- Entonces responde 404 con "Negocio no encontrado"

#### Escenario: Negocio inactivo
- Dado un negocio con `activo` en falso
- Cuando se llama a cualquier operación pública con su slug
- Entonces responde 404 con el mismo mensaje y el mismo cuerpo que para un slug inexistente

#### Escenario: Reserva de invitado en un negocio inactivo
- Dado un negocio inactivo y una cancha suya
- Cuando un visitante intenta crear una reserva de invitado con el slug de ese negocio
- Entonces responde 404 "Negocio no encontrado" y no se crea la reserva

#### Escenario: Dirección anterior de un negocio activo
- Dado un negocio activo cuyo slug cambió de `a` a `b`
- Cuando se llama con `a` al catálogo de canchas, a la disponibilidad o a la creación de una reserva de invitado
- Entonces cada operación se procesa dentro de ese negocio, igual que con `b`

#### Escenario: Dirección anterior de un negocio inactivo
- Dado un negocio inactivo cuyo slug cambió de `a` a `b`
- Cuando se llama a cualquier operación pública con `a`
- Entonces responde 404 "Negocio no encontrado", con el mismo cuerpo que un slug inexistente

#### Escenario: Slug mal formado o reservado
- Dado el slug `Cancha Norte` o `admin`
- Cuando se llama a cualquier operación pública por slug
- Entonces responde 404 "Negocio no encontrado", con el mismo cuerpo que un slug inexistente

### NEG-006: Consulta pública del negocio

El sistema DEBE devolver con `GET /api/v1/negocios/:slug` (sin autenticación) el `nombre`, el `slug` y la política de cobro (NEG-024) del negocio activo, y NO DEBE exponer su identificador interno, `activo`, los datos del dueño, el estado de su conexión de Mercado Pago, las direcciones anteriores ni ninguna reserva. El `nombre` es el vigente y el `slug` es siempre el slug vigente del negocio: si el pedido usó una dirección anterior (NEG-005), la respuesta trae el slug vigente y no el de la URL. Para un slug inexistente o un negocio inactivo se rige por NEG-005.

Motivo: el frontend corrige la URL con el slug vigente cuando se abre una dirección anterior (NEG-031).
(Previously: no contemplaba direcciones anteriores; la forma de la respuesta no cambia.)

#### Escenario: Negocio activo
- Dado un negocio activo `Negocio principal` con slug `principal` y la política seña
- Cuando se llama a `GET /api/v1/negocios/principal` sin token
- Entonces responde 200 con `nombre` "Negocio principal", `slug` "principal" y la política seña, y sin datos del dueño

#### Escenario: Política vigente
- Dado un negocio cuyo dueño cambió la política a pago en el lugar
- Cuando se consulta el negocio por su slug
- Entonces la respuesta informa pago en el lugar

#### Escenario: Sin autenticación
- Dado un cliente sin cabecera `Authorization`
- Cuando llama a `GET /api/v1/negocios/principal`
- Entonces no responde 401

#### Escenario: Slug inexistente
- Dado un slug inexistente
- Cuando se llama a `GET /api/v1/negocios/<slug>`
- Entonces responde 404 "Negocio no encontrado"

#### Escenario: Consulta por una dirección anterior
- Dado un negocio "Cancha Norte" cuyo slug cambió de `a` a `b`
- Cuando se llama a `GET /api/v1/negocios/a`
- Entonces responde 200 con `slug` "b", el `nombre` vigente y la política, sin ningún campo con las direcciones anteriores

#### Escenario: Nombre cambiado
- Dado un negocio cuyo dueño cambió el nombre a "Norte Pádel"
- Cuando se consulta por su slug
- Entonces la respuesta trae `nombre` "Norte Pádel"

### NEG-007: Alta de un negocio y su dueño por SUPER_ADMIN

El sistema DEBE permitir a un `SUPER_ADMIN` crear, en una sola operación, un negocio y la cuenta de su dueño. La operación DEBE recibir el `nombre` del negocio (tras recortar espacios, de 2 a 150 caracteres), su `slug` (NEG-002, NEG-003 y NEG-004) y los datos del dueño: correo con formato válido, normalizado a minúsculas; contraseña con las mismas reglas del registro (AUT-002), incluido el máximo de 72 bytes en UTF-8; `firstName` y `lastName` de 2 a 100 caracteres, guardados sin espacios en los extremos; y `phone` opcional, de como máximo 30 caracteres, sin otra validación. El teléfono obligatorio y su formato, el máximo del correo y el recorte previo a la validación que AUT-002 fija para el registro NO se exigen en esta operación. DEBE crear el negocio activo, con la política de cobro por defecto (NEG-024), y la cuenta del dueño con rol `DUENO` vinculada a ese negocio, almacenando la contraseña según AUT-003, y responder 201 con el negocio y el dueño sin `passwordHash`. La operación DEBE ser atómica: si falla cualquier parte (validación, slug repetido, reservado o dirección anterior de otro negocio, correo ya registrado), NO DEBE quedar creado ni el negocio ni el dueño. Un correo ya registrado DEBE responder 409 con el detalle de AUT-001, y un slug que sea el vigente o una dirección anterior de otro negocio DEBE responder 409 (NEG-004). Sobre un negocio existente, las únicas modificaciones disponibles son las de su dueño: el cambio del nombre y del slug (ADM-053) y el de la política de cobro (ADM-023). NO DEBE haber operaciones para que un `SUPER_ADMIN` edite un negocio existente, ni para editar otros datos del negocio, suspenderlo, reactivarlo o eliminarlo, ni para cambiar su dueño.

Motivo: el dueño pasa a poder renombrar su negocio y cambiar su dirección, y el alta también debe respetar las direcciones anteriores.
(Previously: sobre un negocio existente, la única modificación disponible era el cambio de la política de cobro por su dueño; no debía haber operaciones para editar sus otros datos ni renombrarlo, y el alta solo comparaba contra los slugs vigentes.)

#### Escenario: Alta correcta
- Dado un `SUPER_ADMIN` autenticado, un slug válido y libre y un correo no registrado
- Cuando crea el negocio con los datos del dueño
- Entonces responde 201 con el negocio activo y el dueño con rol `DUENO` vinculado a ese negocio, sin `passwordHash`, y el dueño puede iniciar sesión

#### Escenario: Dueño sin teléfono
- Dado un `SUPER_ADMIN` autenticado y datos válidos sin `phone`
- Cuando crea el negocio
- Entonces responde 201

#### Escenario: Correo ya registrado
- Dado un correo ya usado por otra cuenta
- Cuando el `SUPER_ADMIN` crea un negocio con ese correo como dueño
- Entonces responde 409 y no se crea el negocio

#### Escenario: Datos del dueño inválidos
- Dada una contraseña débil o un nombre del negocio vacío
- Cuando se envía el alta
- Entonces responde 400 con la lista `errors` y no se crea el negocio ni el dueño

#### Escenario: Contraseña del dueño de más de 72 bytes
- Dada una contraseña de dueño de 73 bytes que cumple las demás reglas
- Cuando se envía el alta
- Entonces responde 400 con `errors` que indica la contraseña, con el mismo mensaje que el registro, y no se crea el negocio ni el dueño

#### Escenario: Slug repetido o reservado
- Dado un slug ya usado, o reservado
- Cuando se envía el alta
- Entonces responde 409 (repetido) o 400 (reservado) y no se crea el negocio ni el dueño

#### Escenario: Slug que es dirección anterior de otro negocio
- Dado un negocio cuya dirección anterior es `vieja`
- Cuando se envía el alta con el slug `vieja`
- Entonces responde 409 y no se crea el negocio ni el dueño

#### Escenario: Sin rol de plataforma
- Dado un token con rol `DUENO` o `JUGADOR`
- Cuando llama a la operación de alta
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción" y no se crea nada

#### Escenario: Sin token
- Dado un pedido sin token
- Cuando llama a la operación de alta
- Entonces responde 401

#### Escenario: Sin operaciones de plataforma sobre un negocio existente
- Dado un negocio existente
- Cuando un `SUPER_ADMIN` intenta editar su nombre o su slug, suspenderlo o cambiar su dueño o su política de cobro
- Entonces no puede hacerlo: no existe ninguna operación para ello y las rutas del dueño responden 403 (NEG-008)

#### Escenario: El dueño sí edita su negocio
- Dado el dueño de un negocio existente
- Cuando cambia el nombre o el slug de su negocio
- Entonces puede hacerlo por ADM-053, y no puede suspenderlo, reactivarlo, eliminarlo ni cambiar su dueño

### NEG-008: Alcance del SUPER_ADMIN

El sistema NO DEBE permitir al `SUPER_ADMIN` leer ni modificar canchas, reservas, pagos ni métricas de ningún negocio: las rutas de administración del negocio (`/api/v1/admin/*`, incluidas `GET` y `PATCH /api/v1/admin/negocio`, `/api/v1/bookings/admin/*` y el reembolso de pagos) DEBEN responder 403 a un `SUPER_ADMIN`. Su única operación es el alta de NEG-007: NO DEBE editar el nombre ni el slug de un negocio existente, que son del dueño (ADM-053).

Motivo: la edición del negocio pasa a ser del dueño; se aclara que el alta sigue siendo la única operación de la plataforma y no que nadie edite un negocio.
(Previously: "Su única operación en este cambio es el alta de NEG-007".)

#### Escenario: SUPER_ADMIN en el panel de un negocio
- Dado un token con rol `SUPER_ADMIN`
- Cuando llama a `GET /api/v1/admin/metrics` o a `GET /api/v1/bookings/admin/all`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción"

#### Escenario: SUPER_ADMIN y reembolso
- Dado un token con rol `SUPER_ADMIN` y un pago existente
- Cuando solicita su reembolso
- Entonces responde 403 y no se llama a Mercado Pago

#### Escenario: SUPER_ADMIN y la edición del negocio
- Dado un token con rol `SUPER_ADMIN` y un negocio existente
- Cuando llama a `GET /api/v1/admin/negocio` o a `PATCH /api/v1/admin/negocio`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción" y no se modifica nada

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/negocios/spec.md`:

- Formato: la composición nativa del archivo no acepta los encabezados `### NEG-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO` de este proyecto; usar el puente de formato ya empleado en `bloqueo-de-turnos`, `horarios-por-cancha`, `edicion-canchas`, `politica-cobro`, `panel-dueno-recaudacion` y `tarjetas-grilla-filtro-cancha`.
- Requisitos modificados en la spec vigente (se reemplaza cada bloque completo por su bloque MODIFICADO de esta delta, con texto, motivo, "(Previously: ...)" y todos los escenarios, también los anteriores): NEG-004, NEG-005, NEG-006, NEG-007 y NEG-008.
- Requisitos agregados: NEG-025 a NEG-033, después de NEG-024 y antes de "Fuera de alcance". Los números se confirmaron con `rg` contra el último ID vigente (NEG-024).
- Conteo esperado: 24 requisitos vigentes más 9 nuevos = 33 (NEG-001 a NEG-033, sin duplicados ni faltantes).
- Sin cambio de texto, a propósito: NEG-001 (el modelo no cambia; las direcciones anteriores son de NEG-025), NEG-002 y NEG-003 (formato y reservados se reutilizan para el slug nuevo y las direcciones anteriores), NEG-009 a NEG-024.
- Propósito: reemplazar la frase final ("La marca, la página pública personalizada y la gestión del negocio (editar, suspender, reactivar, cambiar de dueño) quedan fuera de este cambio.") por una que diga que el dueño edita el nombre y el slug de su negocio, que las direcciones anteriores siguen resolviendo y que la barra de navegación muestra el nombre del negocio; la marca visual, los colores, el logo y la gestión de plataforma (suspender, reactivar, cambiar de dueño, editar por el SUPER_ADMIN) siguen fuera.
- Fuera de alcance: en la primera línea, quitar "Editar, renombrar" y dejar "Suspender o reactivar un negocio, gestionar `activo`, cambiar de dueño y editar un negocio desde la plataforma; interfaz de plataforma (`panel-super-admin`, N.º 21)". En la segunda línea, cambiar "Marca, página pública y personalización por negocio (`pagina-publica-negocio`, N.º 8)" por "Marca visual (logo, colores y otros datos de marca) y un directorio o buscador público de negocios". Agregar: "Liberar o gestionar manualmente las direcciones anteriores; un 301 de la API; edición del negocio por el `SUPER_ADMIN`".
- Agregar las observaciones nuevas (continuando la numeración vigente de la sección "Observaciones", si la hay; si no, crearla):
  - La unicidad entre slugs vigentes y direcciones anteriores no se puede expresar con un `UNIQUE` entre tablas: la garantizan la unicidad de cada tabla, la serialización de NEG-027 y la traducción de `P2002` a 409.
  - Si el dueño pierde el acceso a su cuenta, nadie puede corregir el nombre ni la dirección del negocio (NEG-008); queda para `panel-super-admin`.
  - El último negocio visitado vive solo en el navegador (NEG-030): no hay directorio de negocios, así que un visitante sin negocio recordado ni sesión de dueño cae en `/principal` (NEG-032).
