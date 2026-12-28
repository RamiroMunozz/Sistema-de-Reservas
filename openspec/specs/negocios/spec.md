# Spec: negocios

Capacidad nueva del cambio `multi-tenant-negocios`. Se promueve a `openspec/specs/negocios/spec.md` al archivar. Todos los requisitos son nuevos (prefijo `NEG`).

## Propósito

Define el negocio como unidad de aislamiento de la plataforma: su modelo (`nombre`, `slug`, `activo`), el formato del slug y los slugs reservados, la resolución pública por slug con 404 genérico, la consulta pública `GET /negocios/:slug`, el alta de un negocio y su dueño por `SUPER_ADMIN`, la regla de un solo dueño por negocio, la regla general de aislamiento entre negocios y la migración de los datos existentes al negocio `principal`. El dueño edita el nombre y el slug de su negocio, las direcciones anteriores siguen resolviendo a ese negocio y la barra de navegación muestra el nombre del negocio. Cada negocio tiene un tema visual entre cinco, que solo su dueño cambia (NEG-034). El logo, los colores propios, el resto de la marca visual y la gestión de plataforma (suspender, reactivar, cambiar de dueño, editar por el `SUPER_ADMIN`) quedan fuera. Cada negocio puede tener empleados que su dueño da de alta, edita, desactiva, reactiva y elimina, con los accesos que elige (NEG-035 a NEG-040 y AUT-042).

## Requisitos

### NEG-001: Modelo del negocio

El sistema DEBE persistir cada negocio con un identificador, un `nombre`, un `slug` único, un indicador `activo` (por defecto verdadero), una política de cobro (NEG-024, por defecto la seña) y un tema (NEG-034, por defecto `oscuro`). Un negocio DEBE tener uno o varios complejos (relación 1:N); cada complejo DEBE pertenecer a exactamente un negocio y NO DEBE existir un complejo sin negocio. Las canchas pertenecen al negocio de su complejo, y cada reserva pertenece al negocio de su cancha (RES-036). Todo dato de negocio pertenece a un negocio.

Motivo: el tema es un atributo del negocio.
(Previously: el negocio no tenía tema.)

#### Escenario: Negocio nuevo activo por defecto
- Dado un alta de negocio sin indicar `activo`
- Cuando se persiste
- Entonces el negocio queda con `activo` verdadero

#### Escenario: Negocio nuevo con política por defecto
- Dado un alta de negocio
- Cuando se persiste
- Entonces el negocio queda con la política seña

#### Escenario: Negocio nuevo con tema por defecto
- Dado un alta de negocio
- Cuando se persiste
- Entonces el negocio queda con el tema `oscuro`

#### Escenario: Complejo sin negocio
- Dado un alta directa en la base de un complejo sin negocio
- Cuando se inserta
- Entonces la base lo rechaza

#### Escenario: Varios complejos en un negocio
- Dado un negocio con dos complejos
- Cuando se consultan los complejos del negocio
- Entonces ambos pertenecen a ese negocio y a ningún otro

### NEG-002: Formato del slug

El sistema DEBE aceptar como `slug` solo cadenas de 3 a 40 caracteres formadas por letras minúsculas sin acentos (`a-z`), dígitos y guiones medios, que no empiecen ni terminen con guion y no contengan guiones consecutivos. DEBE rechazar con 400 y la lista `errors` (campo `negocio.slug`) cualquier otro valor, sin crear el negocio.

Motivo: la spec nombraba el campo `slug`, pero la respuesta lo indica como `negocio.slug`.
(Previously: la lista `errors` indicaba el campo `slug`.)

#### Escenario: Slug válido

- Dado el slug `cancha-norte-2`
- Cuando se crea un negocio con ese slug
- Entonces el slug se acepta

#### Escenario: Mayúsculas o caracteres no permitidos

- Dado el slug `Cancha Norte` o `canchá_norte`
- Cuando se crea un negocio con ese slug
- Entonces responde 400 con `errors` que indica el campo `negocio.slug` y no se crea el negocio

#### Escenario: Slug demasiado corto o largo

- Dado un slug de 2 caracteres o de 41 caracteres
- Cuando se crea un negocio con ese slug
- Entonces responde 400 con `errors` que indica el campo `negocio.slug`

#### Escenario: Guion al inicio, al final o repetido

- Dado el slug `-norte`, `norte-` o `cancha--norte`
- Cuando se crea un negocio con ese slug
- Entonces responde 400 con `errors` que indica el campo `negocio.slug`

### NEG-003: Slugs reservados

El sistema NO DEBE permitir un negocio cuyo `slug` coincida con una ruta propia de la aplicación. La lista de slugs reservados DEBE incluir como mínimo `login`, `reserva`, `mis-reservas`, `admin`, `api` y `perfil`. Un slug reservado DEBE rechazarse con 400 y la lista `errors` (campo `negocio.slug` en el alta; campo `slug` en la edición del dueño, ADM-053), sin crear ni modificar el negocio. El slug `principal` NO es reservado.

Como un slug reservado tampoco resuelve como negocio (NEG-005), antes de desplegar la reserva de `perfil` en una base DEBE comprobarse que ningún negocio lo tenga como slug vigente ni como dirección anterior. Si alguno lo tiene, el despliegue DEBE detenerse hasta que lo decida el usuario: NO DEBE renombrarse un negocio sin avisar.

Motivo: `/perfil` pasa a ser una ruta propia de la aplicación.
(Previously: la lista mínima no incluía `perfil` y solo se describía el rechazo en el alta.)

#### Escenario: Slug reservado

- Dado el slug `admin`
- Cuando un `SUPER_ADMIN` crea un negocio con ese slug
- Entonces responde 400 con `errors` que indica el campo `negocio.slug` y no se crea el negocio ni su dueño

#### Escenario: Cada ruta del frontend está reservada

- Dados los slugs `login`, `reserva`, `mis-reservas`, `api` y `perfil`
- Cuando se intenta crear un negocio con cada uno
- Entonces los cinco se rechazan con 400

#### Escenario: Cambio de dirección a `perfil`

- Dado un dueño con la dirección `norte`
- Cuando envía `slug` "perfil" (ADM-053)
- Entonces responde 400 con `errors` que indica el campo `slug` y la dirección no cambia

#### Escenario: `perfil` no resuelve como negocio

- Dado el slug `perfil`
- Cuando se llama a una operación pública por slug
- Entonces responde 404 "Negocio no encontrado", con el mismo cuerpo que un slug inexistente

#### Escenario: Comprobación previa sin coincidencias

- Dada una base sin negocios con `perfil` como slug vigente ni como dirección anterior
- Cuando se hace la comprobación previa
- Entonces no hay coincidencias y el despliegue continúa

#### Escenario: Un negocio ya usa `perfil`

- Dado un negocio con `perfil` como slug vigente o como dirección anterior
- Cuando se hace la comprobación previa
- Entonces el despliegue se detiene sin modificar ese negocio hasta que decida el usuario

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

El sistema DEBE devolver con `GET /api/v1/negocios/:slug` (sin autenticación) el `nombre`, el `slug`, la política de cobro (NEG-024) y el `tema` (NEG-034) del negocio activo, y NO DEBE exponer su identificador interno, `activo`, los datos del dueño, el estado de su conexión de Mercado Pago, las direcciones anteriores ni ninguna reserva. El `nombre` es el vigente y el `slug` es siempre el slug vigente del negocio: si el pedido usó una dirección anterior (NEG-005), la respuesta trae el slug vigente, el nombre y el tema del negocio vigente y no el de la URL. Para un slug inexistente o un negocio inactivo se rige por NEG-005.

Motivo: el frontend corrige la URL con el slug vigente cuando se abre una dirección anterior (NEG-031), y la página de turnos y la reserva de invitado necesitan el tema del negocio para mostrarse con él (ADM-059).
(Previously: la respuesta traía `nombre`, `slug` y la política de cobro, sin el tema.)

#### Escenario: Negocio activo
- Dado un negocio activo `Negocio principal` con slug `principal`, la política seña y el tema por defecto
- Cuando se llama a `GET /api/v1/negocios/principal` sin token
- Entonces responde 200 con `nombre` "Negocio principal", `slug` "principal", la política seña y `tema` "oscuro", y sin datos del dueño

#### Escenario: Política vigente
- Dado un negocio cuyo dueño cambió la política a pago en el lugar
- Cuando se consulta el negocio por su slug
- Entonces la respuesta informa pago en el lugar

#### Escenario: Tema vigente
- Dado un negocio cuyo dueño cambió el tema a `cacao`
- Cuando se consulta el negocio por su slug
- Entonces la respuesta informa `tema` "cacao"

#### Escenario: Sin autenticación
- Dado un cliente sin cabecera `Authorization`
- Cuando llama a `GET /api/v1/negocios/principal`
- Entonces no responde 401

#### Escenario: Slug inexistente
- Dado un slug inexistente
- Cuando se llama a `GET /api/v1/negocios/<slug>`
- Entonces responde 404 "Negocio no encontrado" y no informa ningún tema

#### Escenario: Consulta por una dirección anterior
- Dado un negocio "Cancha Norte" con el tema `lino` cuyo slug cambió de `a` a `b`
- Cuando se llama a `GET /api/v1/negocios/a`
- Entonces responde 200 con `slug` "b", el `nombre` vigente, la política y `tema` "lino", sin ningún campo con las direcciones anteriores

#### Escenario: Nombre cambiado
- Dado un negocio cuyo dueño cambió el nombre a "Norte Pádel"
- Cuando se consulta por su slug
- Entonces la respuesta trae `nombre` "Norte Pádel"

### NEG-007: Alta de un negocio y su dueño por SUPER_ADMIN

El sistema DEBE permitir a un `SUPER_ADMIN` crear, en una sola operación, un negocio y la cuenta de su dueño. La operación DEBE recibir el `nombre` del negocio (tras recortar espacios, de 2 a 150 caracteres), su `slug` (NEG-002, NEG-003 y NEG-004) y los datos del dueño: correo con formato válido, normalizado a minúsculas; contraseña con las mismas reglas del registro (AUT-002), incluido el máximo de 72 bytes en UTF-8; `firstName` y `lastName` de 2 a 100 caracteres, guardados sin espacios en los extremos; y `phone` opcional, de como máximo 30 caracteres, sin otra validación. El teléfono obligatorio y su formato, el máximo del correo y el recorte previo a la validación que AUT-002 fija para el registro NO se exigen en esta operación. La operación NO DEBE pedir tema: el negocio nace con el tema por defecto (NEG-034). DEBE crear el negocio activo, con la política de cobro por defecto (NEG-024) y el tema por defecto, y la cuenta del dueño con rol `DUENO` vinculada a ese negocio, almacenando la contraseña según AUT-003, y responder 201 con el negocio y el dueño sin `passwordHash`. La operación DEBE ser atómica: si falla cualquier parte (validación, slug repetido, reservado o dirección anterior de otro negocio, correo ya registrado), NO DEBE quedar creado ni el negocio ni el dueño. Un correo ya registrado DEBE responder 409 con el detalle de AUT-001, y un slug que sea el vigente o una dirección anterior de otro negocio DEBE responder 409 (NEG-004). Sobre un negocio existente, las únicas modificaciones disponibles son las de su dueño: el cambio del nombre y del slug (ADM-053), el de la política de cobro (ADM-023) y el del tema (ADM-061). NO DEBE haber operaciones para que un `SUPER_ADMIN` edite un negocio existente, ni para editar otros datos del negocio, suspenderlo, reactivarlo o eliminarlo, ni para cambiar su dueño.

Motivo: el dueño pasa a poder elegir el tema de su negocio; el alta no lo pide y la lista de las modificaciones del dueño debe incluirlo.
(Previously: el alta creaba el negocio con la política por defecto, sin mencionar el tema, y las únicas modificaciones del dueño eran el nombre y el slug (ADM-053) y la política de cobro (ADM-023).)

#### Escenario: Alta correcta
- Dado un `SUPER_ADMIN` autenticado, un slug válido y libre y un correo no registrado
- Cuando crea el negocio con los datos del dueño
- Entonces responde 201 con el negocio activo y el dueño con rol `DUENO` vinculado a ese negocio, sin `passwordHash`, y el dueño puede iniciar sesión

#### Escenario: Alta con el tema por defecto
- Dado un `SUPER_ADMIN` autenticado y datos válidos
- Cuando crea el negocio
- Entonces el negocio queda con el tema `oscuro`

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
- Cuando un `SUPER_ADMIN` intenta editar su nombre o su slug, suspenderlo o cambiar su dueño, su política de cobro o su tema
- Entonces no puede hacerlo: no existe ninguna operación para ello y las rutas del dueño responden 403 (NEG-008)

#### Escenario: El dueño sí edita su negocio
- Dado el dueño de un negocio existente
- Cuando cambia el nombre o el slug de su negocio, o su tema
- Entonces puede hacerlo por ADM-053 y ADM-061, y no puede suspenderlo, reactivarlo, eliminarlo ni cambiar su dueño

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

### NEG-009: Un solo dueño por negocio

El sistema DEBE garantizar, también en la base de datos, que cada negocio tenga a lo sumo una cuenta con rol `DUENO` y que PUEDA tener cualquier cantidad de cuentas `EMPLEADO`. Toda cuenta `EMPLEADO` DEBE pertenecer a un negocio. Solo una cuenta `EMPLEADO` PUEDE estar inactiva. Las cuentas `JUGADOR` y `SUPER_ADMIN` NO pertenecen a ningún negocio.

Motivo: aparecen los empleados y su desactivación.
(Previously: solo existían el dueño y las cuentas sin negocio.)

#### Escenario: Segundo dueño rechazado por la base
- Dado un negocio con su dueño
- Cuando se intenta insertar directamente en la base otra cuenta `DUENO` vinculada al mismo negocio
- Entonces la base lo rechaza

#### Escenario: Un dueño por cada negocio
- Dados dos negocios
- Cuando cada uno tiene su propia cuenta `DUENO`
- Entonces la base acepta ambas

#### Escenario: Jugador y SUPER_ADMIN sin negocio
- Dada una cuenta `JUGADOR` o `SUPER_ADMIN`
- Cuando se consulta su negocio
- Entonces no tiene ninguno

#### Escenario: Varios empleados aceptados
- Dado un negocio con su dueño
- Cuando se insertan tres cuentas `EMPLEADO` vinculadas a él
- Entonces la base las acepta

#### Escenario: Empleado sin negocio o inactividad ajena
- Dado un intento directo en la base de guardar un `EMPLEADO` sin negocio, o un `DUENO`, `JUGADOR` o `SUPER_ADMIN` inactivo
- Cuando se ejecuta
- Entonces la base lo rechaza

### NEG-010: Regla general de aislamiento entre negocios

El sistema DEBE filtrar siempre por negocio las operaciones del dueño y las públicas por slug, y NO DEBE confiar en un identificador enviado por el cliente (de complejo, cancha, reserva o pago) sin verificar que pertenece al negocio de la operación. Un recurso de otro negocio DEBE tratarse como inexistente: la respuesta, el mensaje y el código DEBEN ser los mismos que ante un identificador que no existe en esa operación (404 con el mensaje de "no existe" propio de la operación; en la creación de reservas, donde una cancha inexistente responde 400 "La cancha no existe.", ese mismo 400), sin revelar que el recurso existe en otro negocio. Los listados, la agenda, las métricas y los totales DEBEN incluir solo datos del negocio propio. El barrido de reservas vencidas (RES-027) es una operación de plataforma y no se filtra por negocio. La cuenta de jugador es global (RES-010).

#### Escenario: Recurso de otro negocio
- Dados dos negocios A y B y un recurso del negocio B
- Cuando el dueño del negocio A lo pide por su identificador
- Entonces la respuesta es idéntica a la de un identificador inexistente y no se modifica nada

#### Escenario: Listados sin datos ajenos
- Dados dos negocios con reservas
- Cuando el dueño del negocio A consulta un listado, la agenda o las métricas
- Entonces el resultado no contiene datos del negocio B

#### Escenario: Barrido de plataforma
- Dadas reservas `PENDING` vencidas en dos negocios
- Cuando corre el barrido de vencidas
- Entonces pasan a `EXPIRED` las de ambos negocios

### NEG-011: Negocio principal y migración de los datos existentes

El sistema DEBE, al aplicar la migración de este cambio, crear el negocio "Negocio principal" con slug `principal` y `activo` verdadero, asignarle todos los complejos y reservas existentes y vincular a él la cuenta `ADMIN` existente, que pasa a rol `DUENO`; las cuentas `USER` pasan a rol `JUGADOR`. Tras la migración el sistema DEBE comportarse, para ese negocio, igual que antes: las canchas, las reservas, los pagos, la seña de cada complejo y las cuentas de jugador se conservan sin pérdida, la restricción `bookings_sin_solapamiento` sigue vigente y el dueño anterior sigue accediendo a su panel con sus credenciales.

#### Escenario: Datos existentes asignados
- Dada una base con complejos, canchas, reservas y una cuenta `ADMIN` previas a la migración
- Cuando se aplica la migración
- Entonces existe el negocio con slug `principal`, todos los complejos y reservas previos le pertenecen y la cuenta `ADMIN` queda como su `DUENO`

#### Escenario: Cuentas de jugador
- Dadas cuentas con rol `USER` previas a la migración
- Cuando se aplica la migración
- Entonces conservan sus reservas y pasan a rol `JUGADOR`

#### Escenario: Comportamiento preservado
- Dada la migración aplicada y un único negocio `principal`
- Cuando se reserva, se paga, se cancela y se consulta el panel
- Entonces el comportamiento es el previo al cambio

#### Escenario: Sin solapamiento
- Dada la migración aplicada
- Cuando se insertan dos reservas activas solapadas en la misma cancha
- Entonces la base rechaza la segunda (RES-009)

### NEG-012: Datos iniciales de la semilla

La semilla DEBE crear el negocio `principal`, su cuenta de dueño con rol `DUENO` vinculada a él, una cuenta `JUGADOR` y la primera cuenta `SUPER_ADMIN`, además del complejo, las canchas y los horarios de ese negocio.

#### Escenario: Semilla completa
- Dada una base vacía con las migraciones aplicadas
- Cuando se ejecuta la semilla
- Entonces existen el negocio `principal` con su dueño, un jugador y un `SUPER_ADMIN`, y el complejo con sus canchas pertenece al negocio `principal`

### NEG-013: Una conexión de Mercado Pago por negocio

El sistema DEBE permitir, como máximo, una conexión de Mercado Pago por negocio (relación 1:1), aunque el negocio tenga varios complejos. La conexión DEBE guardar el usuario de Mercado Pago (`mpUserId`), el access token y el refresh token cifrados (NEG-014), el vencimiento del access token, el estado de la conexión (`CONECTADA`, `REVOCADA` o `DESCONECTADA`), el instante de conexión (`conectadoEn`, en UTC) y el último error (solo un código fijo, nunca un mensaje de Mercado Pago). Solo el estado `CONECTADA` tiene tokens y vencimiento: la desconexión y la revocación conservan la fila (con el `mpUserId`) y borran los tokens. NO DEBE existir unicidad sobre `mpUserId`: la misma cuenta de Mercado Pago PUEDE estar conectada a varios negocios (D12), y el aislamiento se mantiene por la reserva y el negocio (PAG-028). Los negocios existentes, incluido `principal`, NO DEBEN tener conexión tras aplicar el cambio: se conectan a mano como cualquier otro negocio, y el token de `MERCADOPAGO_ACCESS_TOKEN` no se migra ni se siembra.

Motivo: DP-15 y decisiones D1, D5 y D8 de la propuesta.

#### Escenario: Conexión única por negocio
- Dado un negocio con una conexión guardada
- Cuando se intenta guardar una segunda conexión para el mismo negocio
- Entonces la base la rechaza y el negocio sigue con una sola conexión

#### Escenario: Varios complejos, una conexión
- Dado un negocio con dos complejos y una conexión vigente
- Cuando se cobra una seña en cualquiera de los dos complejos
- Entonces se usa la misma conexión del negocio

#### Escenario: Misma cuenta en dos negocios
- Dados los negocios A y B
- Cuando ambos dueños conectan la misma cuenta de Mercado Pago (mismo `mpUserId`)
- Entonces ambas conexiones se guardan, cada una con sus propios tokens

#### Escenario: La desconexión conserva la fila
- Dado un negocio con una conexión vigente
- Cuando se desconecta
- Entonces la fila sigue siendo única para el negocio, con estado `DESCONECTADA` y sin tokens ni vencimiento

#### Escenario: Negocio `principal` sin conexión inicial
- Dada la migración del cambio aplicada sobre una base con el negocio `principal` y `MERCADOPAGO_ACCESS_TOKEN` definido en el entorno
- Cuando se consulta el estado de la conexión de `principal`
- Entonces el negocio figura sin conexión y el token del entorno no se usó para crear ninguna conexión

### NEG-014: Tokens cifrados en reposo y nunca expuestos

El sistema DEBE guardar el access token y el refresh token de cada conexión cifrados en reposo (AES-256-GCM) con la clave de la variable `MERCADOPAGO_CLAVE_CIFRADO` (32 bytes), con un valor de inicialización propio de cada registro y la versión de la clave usada. Solo el servicio de conexión PUEDE leer y descifrar los tokens. Los tokens y el `code` de autorización NO DEBEN aparecer en ninguna respuesta de la API (incluidas las de error), en el log ni en los mensajes de error, y consultar un negocio u otra entidad NO DEBE arrastrar los tokens. Cada token queda atado a su negocio y a su campo (access o refresh): un token copiado a la fila de otro negocio, o puesto en el campo del otro token, NO DEBE poder descifrarse. La clave es de 32 bytes codificados en base64. Cuando la clave está definida pero no es válida, el servidor NO DEBE arrancar; cuando falta, el servidor arranca con el aviso de PAG-008 y toda operación que necesite cifrar o descifrar (iniciar la conexión, cobrar, renovar) responde 503 (PAG-007).

#### Escenario: Token cifrado en la base
- Dada una conexión recién guardada con el access token `APP_USR-123`
- Cuando se lee la fila directamente de la base
- Entonces el valor guardado no contiene `APP_USR-123` y se puede descifrar con la clave y el valor de inicialización del registro

#### Escenario: Valor de inicialización distinto por registro
- Dadas dos conexiones guardadas con el mismo token
- Cuando se comparan los valores cifrados
- Entonces son distintos

#### Escenario: Respuestas y errores sin tokens
- Dada una conexión vigente
- Cuando el dueño consulta el estado, o una operación de Mercado Pago falla y se registra el error
- Entonces ni la respuesta ni el log ni el último error guardado contienen el access token, el refresh token ni el `code`

#### Escenario: Token atado a su negocio
- Dado un access token cifrado para el negocio A
- Cuando se intenta descifrar como token del negocio B, o como refresh token de A
- Entonces el descifrado falla sin revelar el token

#### Escenario: Clave de cifrado inválida
- Dada `MERCADOPAGO_CLAVE_CIFRADO` definida con una longitud distinta de 32 bytes o con formato no válido
- Cuando arranca el servidor
- Entonces falla la validación de arranque y el servidor no inicia

#### Escenario: Clave de cifrado ausente
- Dada `MERCADOPAGO_CLAVE_CIFRADO` sin definir
- Cuando arranca el servidor y luego un dueño inicia la conexión
- Entonces el servidor arranca con el aviso de PAG-008 y el inicio responde 503

### NEG-015: Inicio de la conexión por el dueño

El sistema DEBE permitir a un `DUENO` iniciar la conexión de su negocio con `POST /api/v1/negocio/mercadopago/conectar` y responder 200 con `{ urlAutorizacion }`, la URL de autorización de Mercado Pago, que lleva el identificador de la aplicación, la `redirect_uri` fija (NEG-017) y el `state` (NEG-016). El negocio se toma siempre del token del dueño. El inicio se permite siempre que el negocio esté activo, también si ya tiene una conexión `CONECTADA` (reconexión, NEG-020). DEBE responder 401 sin token y 403 para los roles `JUGADOR` y `SUPER_ADMIN`. Si el negocio del dueño está inactivo, DEBE rechazar el inicio con 403 y NO DEBE generar ningún `state` (decisión D3). Si falta alguna de las variables de la aplicación (`MERCADOPAGO_CLIENT_ID`, `MERCADOPAGO_CLIENT_SECRET`, `MERCADOPAGO_WEBHOOK_SECRET` o `MERCADOPAGO_CLAVE_CIFRADO`), DEBE responder 503 con el mensaje de PAG-007 sin generar `state`. Al iniciar una conexión DEBE descartar los `state` vencidos y DEBE dejar como máximo 5 `state` del negocio (tope fijo, definido como una constante con nombre): conserva los 5 más nuevos, incluido el recién creado (por fecha de creación, y por identificador para desempatar), y borra los demás del mismo negocio. El tope NO DEBE borrar ni modificar los `state` de otros negocios.

Motivo: la tabla de `state` no tenía cota; un dueño autenticado podía acumular filas sin límite durante los 10 minutos de vigencia. El uso legítimo (un intento, un reintento, un doble clic, dos dispositivos) cabe holgadamente en 5. Se conservan los más nuevos porque el último inicio es el de la pestaña que el dueño está usando.
(Previously: solo se descartaban los `state` vencidos; no había tope por negocio.)

#### Escenario: Inicio exitoso
- Dado el dueño de un negocio activo y la aplicación configurada
- Cuando llama a `POST /negocio/mercadopago/conectar`
- Entonces responde 200 con `urlAutorizacion`, que contiene su `state` y la `redirect_uri` fija

#### Escenario: Inicio estando conectado
- Dado el dueño de un negocio activo con la conexión `CONECTADA`
- Cuando llama a `POST /negocio/mercadopago/conectar`
- Entonces responde 200 con `urlAutorizacion` y la conexión actual no cambia hasta completarse el callback

#### Escenario: Sin permisos
- Dado un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a la operación
- Entonces responde 403 y no se genera ningún `state`

#### Escenario: Sin token
- Dado un pedido sin token válido
- Cuando llama a la operación
- Entonces responde 401

#### Escenario: Negocio inactivo
- Dado el dueño de un negocio con `activo` falso
- Cuando llama a la operación
- Entonces responde 403 y no se genera ningún `state`

#### Escenario: Se descartan los `state` vencidos
- Dados `state` vencidos de cualquier negocio guardados
- Cuando un dueño inicia la conexión
- Entonces los `state` vencidos dejan de existir y se guarda el nuevo

#### Escenario: Aplicación sin configurar
- Dada `MERCADOPAGO_CLIENT_ID` vacía
- Cuando el dueño de un negocio activo llama a la operación
- Entonces responde 503 con "Los pagos con Mercado Pago no están configurados." y no se genera ningún `state`

#### Escenario: Hasta cinco `state` vigentes no se borran
- Dado un negocio con 4 `state` vigentes
- Cuando su dueño inicia la conexión
- Entonces el negocio tiene 5 `state` vigentes: los 4 anteriores y el nuevo

#### Escenario: El sexto inicio borra el más viejo
- Dado un negocio con 5 `state` vigentes
- Cuando su dueño inicia la conexión una sexta vez
- Entonces el negocio queda con exactamente 5 `state`: el nuevo y los 4 más nuevos de los anteriores, y el más viejo deja de existir

#### Escenario: El tope no toca a otros negocios
- Dados el negocio A con 5 `state` vigentes y el negocio B con 3
- Cuando el dueño de A inicia la conexión
- Entonces A queda con 5 `state` y los 3 `state` de B no cambian

#### Escenario: `state` descartado por el tope
- Dado un `state` que el tope descartó porque ya había 5 más nuevos del mismo negocio
- Cuando llega un callback con ese `state`
- Entonces responde 400 (NEG-017) y el dueño debe iniciar la conexión de nuevo

### NEG-016: `state` de un solo uso con vencimiento

El sistema DEBE generar, en cada inicio de conexión, un `state` aleatorio, único por intento y sin datos sensibles, guardado en el servidor asociado al negocio del dueño, con un vencimiento de unos 10 minutos y de un solo uso. El negocio de la conexión se determina siempre por el `state` guardado, nunca por un dato enviado en el callback.

#### Escenario: `state` distinto por intento
- Dado un dueño que inicia la conexión dos veces
- Cuando se comparan las URLs devueltas
- Entonces los `state` son distintos

#### Escenario: `state` asociado al negocio
- Dados los negocios A y B con un inicio de conexión cada uno
- Cuando llega el callback con el `state` del negocio A
- Entonces la conexión resultante pertenece al negocio A

### NEG-017: Callback de autorización

El sistema DEBE exponer, sin autenticación de usuario, `GET /api/v1/mercadopago/callback` con la `redirect_uri` fija `<BACKEND_URL>/api/v1/mercadopago/callback`. Al llegar, DEBE validar el `state` (formato válido, existente, no vencido, no usado y de un negocio activo) sin consumirlo; luego DEBE canjear el `code` con Mercado Pago y, para guardar la conexión, cifrar y guardar los tokens y el `mpUserId` con estado `CONECTADA` y `conectadoEn` actual, y consumir el `state` en ese mismo guardado, dentro del bloqueo por negocio que comparten la desconexión y la renovación (NEG-021), antes de escribir la conexión; después DEBE redirigir a `<FRONTEND_URL>/admin?mercadopago=conectado`. El `state` es de un solo uso: si al consumirlo dentro del bloqueo ya no existe (lo borró una desconexión, NEG-019, o lo consumió otro callback), NO DEBE guardar nada y DEBE redirigir a `<FRONTEND_URL>/admin?mercadopago=error`. Un `state` validado al llegar NO DEBE rechazarse al guardar solo por haber pasado su vencimiento durante el canje del `code`; si en esa ventana lo borra la purga de vencidos (NEG-015), se aplica la regla del `state` que ya no existe. Con dos callbacks simultáneos con el mismo `state`, como máximo uno completa la conexión y el otro no guarda nada: el `code` de Mercado Pago es de un solo uso y desempata el canje, y si ambos canjes prosperaran, el segundo no encontraría el `state` al consumirlo. Si el callback cuyo canje se rechaza termina antes de que el otro guarde, consume el `state` y ninguno completa la conexión: el dueño inicia la conexión de nuevo. Si el `state` falta, tiene un formato inválido, no existe, está vencido o ya fue usado al llegar el callback, DEBE responder 400 con el formato de error habitual, sin guardar nada y sin llamar a Mercado Pago. Si el negocio del `state` está inactivo, NO DEBE guardar la conexión (D3). Si el usuario rechaza la autorización, falta el `code`, el negocio está inactivo o Mercado Pago rechaza el canje del `code`, NO DEBE guardar ni modificar la conexión, DEBE consumir igualmente el `state` y DEBE redirigir a `<FRONTEND_URL>/admin?mercadopago=error`, sin exponer detalle interno ni registrar el `code`. El consumo del `state` tras un intento fallido es de mejor esfuerzo (límite aceptado): si ese borrado falla o el proceso se detiene durante el canje, el `state` sigue siendo utilizable hasta que venza (10 minutos) o lo borre una desconexión (NEG-019) o el tope de NEG-015. Guardar una conexión estando el negocio ya `CONECTADA` (reconexión, NEG-020) DEBE reemplazar la conexión anterior. El guardado se serializa por negocio con la renovación y la desconexión (NEG-021, NEG-019).

Motivo: el `state` se consumía al llegar el callback y el `code` se canjeaba después (hasta 8 segundos). Si el dueño desconectaba en esa ventana, la desconexión borraba los `state` pendientes pero no el ya consumido, y el callback en vuelo dejaba la conexión `CONECTADA` aunque el dueño viera "desconectado". Consumir el `state` al guardar, bajo el mismo bloqueo que la desconexión, hace que quien llega segundo vea el resultado del otro. El "un solo uso" (NEG-016) no cambia de regla. Límite aceptado: el descarte del `state` tras un intento fallido es de mejor esfuerzo; si el borrado falla o el proceso se detiene durante el canje, el `state` sigue vigente hasta su vencimiento, hasta una desconexión (NEG-019) o hasta el tope (NEG-015).
(Previously: el `state` se consumía al validarlo, antes de canjear el `code`; "solo uno prospera" ante dos callbacks simultáneos se cumplía respondiendo 400 al segundo.)

#### Escenario: Conexión exitosa
- Dado un `state` vigente del negocio A y un `code` que Mercado Pago acepta
- Cuando llega el callback
- Entonces la conexión de A queda `CONECTADA` con los tokens cifrados y su `mpUserId`, el `state` queda consumido y redirige a `<FRONTEND_URL>/admin?mercadopago=conectado`

#### Escenario: `state` con formato inválido
- Dado un callback con un `state` ausente o con caracteres o longitud no válidos
- Cuando llega
- Entonces responde 400 sin consultar la base ni llamar a Mercado Pago

#### Escenario: Dos callbacks simultáneos con el mismo `state`
- Dado un `state` vigente
- Cuando llegan dos callbacks simultáneos con ese `state`
- Entonces como máximo uno completa la conexión y el otro no guarda nada: redirige a `<FRONTEND_URL>/admin?mercadopago=error` (porque Mercado Pago rechaza el segundo canje del `code` o porque el `state` ya fue consumido al guardar), o responde 400 si llega después del consumo

#### Escenario: El canje rechazado termina antes de que el otro guarde
- Dado un `state` vigente y dos callbacks simultáneos, uno cuyo canje del `code` Mercado Pago acepta y otro cuyo canje rechaza
- Cuando el rechazado termina antes de que el otro guarde la conexión
- Entonces ninguno guarda la conexión, ambos redirigen a `<FRONTEND_URL>/admin?mercadopago=error` y el dueño inicia la conexión de nuevo

#### Escenario: Dos canjes que prosperan con el mismo `state`
- Dado un `state` vigente y dos callbacks simultáneos cuyos canjes del `code` Mercado Pago acepta
- Cuando ambos llegan a guardar la conexión
- Entonces el primero consume el `state` y guarda la conexión, y el segundo no encuentra el `state`, no guarda nada y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: `state` inexistente
- Dado un callback con un `state` que nunca se emitió
- Cuando llega
- Entonces responde 400 y no se guarda ninguna conexión

#### Escenario: `state` vencido
- Dado un `state` emitido hace más de 10 minutos
- Cuando llega el callback
- Entonces responde 400 y no se guarda ninguna conexión

#### Escenario: `state` que vence durante el canje
- Dado un `state` vigente al llegar el callback que vence mientras se canjea el `code`
- Cuando el canje termina y se guarda la conexión
- Entonces la conexión se guarda y el callback no se rechaza por el vencimiento

#### Escenario: La purga borra un `state` vencido durante el canje
- Dado un `state` que vence mientras se canjea el `code` y el inicio de otra conexión que purga los `state` vencidos en esa ventana
- Cuando el canje termina y se intenta guardar la conexión
- Entonces no se guarda nada y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: `state` reutilizado
- Dado un `state` ya usado en un callback exitoso
- Cuando llega otro callback con el mismo `state`
- Entonces responde 400 y la conexión no cambia

#### Escenario: Negocio inactivo al volver de Mercado Pago
- Dado un `state` vigente cuyo negocio pasó a inactivo después del inicio
- Cuando llega el callback
- Entonces no se guarda la conexión, el `state` queda consumido y un segundo callback con ese `state` responde 400

#### Escenario: Callback sin `code`
- Dado un `state` vigente y un callback sin `code` ni `error`
- Cuando llega
- Entonces no se guarda la conexión, el `state` queda consumido y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: Autorización rechazada o `code` inválido
- Dado un callback donde el usuario rechazó la autorización, o cuyo `code` Mercado Pago no acepta
- Cuando llega
- Entonces no se guarda ni se modifica la conexión, el `state` queda consumido y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: No se pudo descartar el `state` tras un intento fallido
- Dado un intento fallido en el que el borrado del `state` falla, o un proceso que se detiene durante el canje
- Cuando llega otro callback con ese `state` antes de que venza y sin una desconexión de por medio
- Entonces el `state` se trata como vigente

#### Escenario: Desconexión entre el canje y el guardado
- Dado un `state` vigente cuyo callback ya validó el `state` y espera el canje del `code`, y una desconexión del dueño que borra los `state` pendientes del negocio
- Cuando el canje termina y el callback intenta guardar la conexión
- Entonces no encuentra el `state`, no guarda nada y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

### NEG-018: Consulta del estado de la conexión

El sistema DEBE permitir a un `DUENO` consultar la conexión de su negocio con `GET /api/v1/negocio/mercadopago` y responder 200 con exactamente `{ conectado, estado, mpUserId, conectadoEn }` (`conectadoEn` en ISO UTC), sin tokens ni datos de otro negocio. `conectado` es verdadero solo con `estado` `CONECTADA`. Un negocio sin fila de conexión, o con estado `DESCONECTADA`, DEBE informar `conectado` falso, `estado` `DESCONECTADA` y `mpUserId` y `conectadoEn` nulos. Con estado `REVOCADA` DEBE informar `conectado` falso y conservar `mpUserId` y `conectadoEn` de la última conexión. DEBE responder 401 sin token y 403 para `JUGADOR` y `SUPER_ADMIN`.

#### Escenario: Negocio conectado
- Dado un negocio con una conexión vigente
- Cuando su dueño consulta el estado
- Entonces responde 200 con `conectado` verdadero, `estado` `CONECTADA`, su `mpUserId` y `conectadoEn`, y exactamente esas cuatro claves, sin ningún token

#### Escenario: Negocio sin conexión
- Dado un negocio sin fila de conexión
- Cuando su dueño consulta el estado
- Entonces responde 200 con `conectado` falso, `estado` `DESCONECTADA` y `mpUserId` y `conectadoEn` nulos

#### Escenario: Conexión revocada
- Dado un negocio cuya conexión fue marcada `REVOCADA` (NEG-023)
- Cuando su dueño consulta el estado
- Entonces `conectado` es falso, `estado` es `REVOCADA` y el `mpUserId` de la última conexión se conserva

#### Escenario: Aislamiento
- Dados los negocios A y B, solo B conectado
- Cuando el dueño de A consulta el estado
- Entonces ve su negocio sin conexión y ningún dato de B

#### Escenario: Sin permisos
- Dado un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando consulta el estado
- Entonces responde 403

### NEG-019: Desconexión

El sistema DEBE permitir a un `DUENO` desconectar la conexión de su negocio con `DELETE /api/v1/negocio/mercadopago`: DEBE borrar el access token, el refresh token y el vencimiento, dejar el estado `DESCONECTADA`, descartar los `state` pendientes del negocio y responder 200 con el estado de NEG-018. La desconexión se permite siempre, aun con reservas `PENDING` o pagos por reembolsar (decisión D4); la advertencia es de la interfaz (ADM-021). Desconectar un negocio sin conexión o ya desconectado DEBE responder 200 sin cambios. DEBE responder 401 sin token y 403 para `JUGADOR` y `SUPER_ADMIN`. La desconexión actúa solo en la base: no revoca la autorización en Mercado Pago. Mientras el negocio no se reconecte, no se pueden crear cobros nuevos ni reembolsar (PAG-024, D13). La desconexión se serializa por negocio con el guardado de la conexión del callback (NEG-017): si hay un callback en curso (con su `state` ya validado y el canje pendiente), la desconexión prevalece. El callback NO DEBE reescribir la conexión como `CONECTADA` después de una desconexión; y si el callback guarda antes, la desconexión que le sigue deja la conexión `DESCONECTADA`.

Motivo: sin esta regla, una desconexión hecha mientras un callback esperaba el canje del `code` quedaba deshecha: el dueño veía "desconectado" y el negocio seguía cobrando con la cuenta. La última acción del dueño (desconectar) debe prevalecer.
(Previously: no se describía la desconexión durante un callback en curso ni el descarte de los `state` pendientes.)

#### Escenario: Desconexión exitosa
- Dado un negocio con una conexión vigente
- Cuando su dueño la desconecta
- Entonces responde 200 con `estado` `DESCONECTADA`, los tokens quedan borrados y la consulta de estado informa `mpUserId` y `conectadoEn` nulos

#### Escenario: Con reservas pendientes
- Dado un negocio conectado con una reserva de invitado `PENDING` y un pago pendiente de reembolso
- Cuando su dueño desconecta
- Entonces la desconexión se realiza igual, las reservas y los pagos no se modifican y el reembolso pendiente queda sin poder hacerse hasta reconectar

#### Escenario: Ya desconectado
- Dado un negocio sin conexión vigente
- Cuando su dueño desconecta
- Entonces responde 200 con `estado` `DESCONECTADA` y nada cambia

#### Escenario: Sin permisos
- Dado un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando intenta desconectar
- Entonces responde 403 y la conexión no cambia

#### Escenario: Solo el propio negocio
- Dados los negocios A y B, ambos conectados
- Cuando el dueño de A desconecta
- Entonces la conexión de A queda desconectada y la de B no cambia

#### Escenario: Se descartan los `state` pendientes
- Dado un negocio con `state` pendientes y los de otro negocio
- Cuando su dueño desconecta
- Entonces los `state` pendientes del negocio dejan de existir y los del otro negocio no cambian

#### Escenario: Desconexión durante un callback en curso
- Dado un negocio con un callback en curso (su `state` ya validado y el canje del `code` pendiente) y una desconexión de su dueño mientras tanto
- Cuando el canje termina y el callback intenta guardar la conexión
- Entonces la conexión queda `DESCONECTADA` y sin tokens, el callback no guarda nada y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: Desconexión justo después del guardado
- Dado un callback que guarda la conexión y una desconexión del dueño que llega después, bajo el mismo bloqueo
- Cuando ambas terminan
- Entonces la conexión queda `DESCONECTADA` y sin tokens

### NEG-020: Reconexión

El sistema DEBE permitir a un negocio activo conectarse de nuevo con el mismo flujo de NEG-015 a NEG-017 en cualquier estado (`DESCONECTADA`, `REVOCADA` y también `CONECTADA`; D11), conservando una única conexión por negocio: el callback exitoso reemplaza los tokens, el `mpUserId`, `conectadoEn` y el estado, y limpia el último error. Si la cuenta nueva tiene un `mpUserId` distinto del anterior, DEBE aceptarla. Reconectar con otra cuenta tiene estas consecuencias, que la interfaz advierte antes de iniciar (ADM-021): los pagos de preferencias creadas con la cuenta anterior NO se registran y quedan solo en el registro del servidor con una advertencia de revisión manual, sin aviso al dueño ni al invitado; Mercado Pago responde 404 al consultar ese pago con el token nuevo (PAG-017) y la notificación responde 200; si lo devolviera, el `collector_id` distinto del `mpUserId` actual lo descarta con el mismo resultado (PAG-028). La reserva `PENDING` de ese pago vence igual por su plazo (RES sin cambio de transiciones). Los reembolsos de esos pagos no se pueden hacer con el token nuevo (PAG-024). NO DEBE existir reconciliación automática de los pagos recibidos mientras el negocio estaba sin conexión o con otra cuenta (D9).

Motivo: el texto anterior solo mencionaba el `collector_id` distinto. La aclaración describe lo que ocurre de verdad con los pagos de la cuenta anterior, sin cambiar la regla (D9: solo registro en el log, sin tabla de revisión ni panel).
(Previously: "los pagos de preferencias creadas con la cuenta anterior llegan con un `collector_id` distinto y se ignoran con una advertencia de revisión manual (PAG-028)".)

#### Escenario: Reconexión tras una desconexión
- Dado un negocio desconectado
- Cuando su dueño completa el flujo de conexión
- Entonces la conexión queda `CONECTADA` con tokens nuevos y sigue habiendo una sola fila para el negocio

#### Escenario: Reconexión tras una revocación
- Dado un negocio con conexión `REVOCADA`
- Cuando su dueño completa el flujo de conexión
- Entonces la conexión queda `CONECTADA` y el último error se limpia

#### Escenario: Reconexión estando conectado con la misma cuenta
- Dado un negocio `CONECTADA` con `mpUserId` "111"
- Cuando su dueño completa el flujo con la misma cuenta
- Entonces los tokens se reemplazan, `conectadoEn` se actualiza y el negocio sigue con una sola conexión

#### Escenario: Reconexión estando conectado con otra cuenta
- Dado un negocio `CONECTADA` con `mpUserId` "111"
- Cuando su dueño completa el flujo con una cuenta de `mpUserId` "222"
- Entonces la conexión queda con `mpUserId` "222" y los tokens nuevos, y los pagos de links creados con la cuenta "111" no se registran y se ignoran con advertencia (PAG-017 y PAG-028)

#### Escenario: Reserva pendiente pagada con la cuenta anterior
- Dado un negocio que reconectó otra cuenta y una reserva de invitado `PENDING` cuyo link se creó con la cuenta anterior y se pagó
- Cuando llega la notificación firmada del pago
- Entonces responde 200, no se registra el pago ni se confirma la reserva, solo queda la advertencia en el registro del servidor, y la reserva vence igual por su plazo

#### Escenario: Reconexión de un negocio inactivo
- Dado un negocio inactivo
- Cuando intenta reconectarse
- Entonces el inicio responde 403 (NEG-015) y la conexión no cambia

### NEG-021: Renovación del token bajo demanda y serializada

El sistema DEBE renovar el access token de un negocio bajo demanda: cuando al necesitarlo le quedan menos de 7 días de vigencia (o ya venció), o cuando Mercado Pago lo rechaza con un 401 durante una operación (NEG-023). Como el refresh token rota en cada renovación, DEBE serializar la renovación por negocio y volver a leer la conexión dentro del bloqueo: si otra solicitud ya renovó, DEBE usar los tokens nuevos sin renovar otra vez. Si Mercado Pago no informa el vencimiento, DEBE asumir el plazo documentado de 180 días. La renovación DEBE guardar de forma atómica el access token y el refresh token nuevos. DEBE usar solo las credenciales del negocio dueño de la conexión. No hay renovación programada fuera de una solicitud.

#### Escenario: Token por vencer
- Dada una conexión vigente con el access token vencido o con menos de 7 días de vigencia
- Cuando se necesita el token del negocio
- Entonces se renueva con el refresh token, se guardan los dos tokens nuevos y se usa el access token nuevo

#### Escenario: Token vigente
- Dada una conexión con el access token lejos de vencer
- Cuando se necesita el token
- Entonces no se llama a Mercado Pago para renovar

#### Escenario: Renovaciones simultáneas
- Dadas dos solicitudes simultáneas del mismo negocio con el token vencido
- Cuando ambas necesitan renovarlo
- Entonces Mercado Pago recibe una única renovación, ambas usan el access token nuevo y queda un único refresh token válido guardado

#### Escenario: Renovaciones de negocios distintos
- Dados los negocios A y B con el token vencido
- Cuando se renuevan al mismo tiempo
- Entonces cada renovación usa solo las credenciales de su negocio y no se bloquean entre sí

#### Escenario: Falla transitoria de Mercado Pago
- Dada una renovación que falla por un error de red o un 5xx de Mercado Pago
- Cuando se necesita el token
- Entonces la conexión conserva los tokens anteriores y su estado, y la operación que la necesitaba responde 502 sin detalle interno

### NEG-022: Negocio inactivo no conecta ni renueva

El sistema NO DEBE renovar los tokens de un negocio con `activo` falso (D3), y DEBE tratarlo, para los efectos de cobro, como sin conexión vigente cuando el token necesita renovarse, sin llamar a Mercado Pago y sin modificar la fila de la conexión. Un negocio inactivo con el token todavía vigente no se ve afectado por este requisito (el arreglo general del acceso del negocio inactivo queda fuera). El arreglo general del acceso de un dueño de negocio inactivo queda fuera de este cambio.

#### Escenario: Renovación bloqueada
- Dado un negocio inactivo con el access token vencido
- Cuando se necesita su token
- Entonces no se llama a Mercado Pago para renovar y el negocio se trata como sin conexión vigente

#### Escenario: Negocio reactivado
- Dado un negocio inactivo con conexión que vuelve a `activo` verdadero
- Cuando se necesita su token vencido
- Entonces se renueva con normalidad

### NEG-023: Conexión revocada

El sistema DEBE marcar la conexión como `REVOCADA` (borrando los tokens y guardando un código de último error sin datos sensibles) y responder 503 con el mensaje de negocio sin conexión de PAG-007 en un único caso: Mercado Pago rechaza con 400, 401 o 403 el endpoint de tokens (`/oauth/token`) al renovar la conexión. Ante un 401 en una operación del negocio, el sistema DEBE renovar el token y reintentar una sola vez. Si la renovación funciona y el reintento vuelve a recibir 401, la conexión NO DEBE revocarse: Mercado Pago rechaza esa operación y no el permiso del negocio, y el error se propaga con el error propio de la operación, registrando solo códigos (NEG-014). Un 403 en una operación (por ejemplo, una política de Mercado Pago para ese vendedor) y cualquier otro error (400 de datos, 404, 5xx, red) NO DEBEN revocar la conexión: se propagan con el error propio de la operación. Una conexión `REVOCADA` NO DEBE volver a usarse hasta una nueva conexión (NEG-020).

#### Escenario: Renovación rechazada
- Dada una conexión vigente cuyo refresh token Mercado Pago rechaza con 400, 401 o 403 al renovar
- Cuando se necesita el token del negocio
- Entonces la conexión pasa a `REVOCADA`, los tokens se borran y responde 503

#### Escenario: Un 401 se recupera renovando
- Dada una conexión vigente cuya operación recibe un 401 por un token vencido antes de lo esperado
- Cuando se ejecuta la operación
- Entonces se renueva una vez, se reintenta una vez con el token nuevo y la operación termina con normalidad sin cambiar el estado

#### Escenario: Segundo 401 tras renovar
- Dada una conexión vigente cuya renovación funciona y cuyo reintento vuelve a recibir 401
- Cuando se ejecuta la operación (por ejemplo, un reembolso o la creación de una preferencia)
- Entonces la conexión sigue `CONECTADA` con los tokens renovados y la operación falla con su error propio (502 sin detalle interno)

#### Escenario: Un 403 en una operación no revoca
- Dada una conexión vigente cuya operación de cobro recibe un 403 de Mercado Pago
- Cuando se ejecuta la operación
- Entonces la conexión sigue `CONECTADA` y la operación falla con su error propio

#### Escenario: Conexión ya revocada
- Dada una conexión `REVOCADA`
- Cuando se necesita el token del negocio
- Entonces no se llama a Mercado Pago y el negocio se trata como sin conexión vigente

#### Escenario: Error ajeno a las credenciales
- Dado un rechazo de Mercado Pago que no es por credenciales (por ejemplo, datos inválidos de la preferencia)
- Cuando se procesa
- Entonces la conexión no se marca revocada

### NEG-024: Política de cobro del negocio

Cada negocio DEBE tener exactamente una política de cobro, con uno de tres valores: total online, seña o pago en el lugar. La política por defecto es la seña: la reciben los negocios existentes al aplicar el cambio y los negocios nuevos. La política rige igual para las reservas del jugador con cuenta y del invitado (RES-037) y NO DEBE aplicarse a la carga manual del dueño (RES-016). El porcentaje de seña sigue siendo un dato de cada complejo (ADM-015). El dueño PUEDE elegir una política online (total online o seña) aunque el negocio no tenga Mercado Pago conectado; mientras no lo conecte, las reservas públicas se rechazan (RES-037). Cambiar la política NO DEBE modificar ninguna reserva ya creada: cada reserva conserva el estado, el monto en línea, el vencimiento y las posibilidades de pago que le dio la política vigente al crearla.

Motivo: el negocio no podía elegir cómo cobrar y las reservas con cuenta ocupaban turnos sin compromiso.

#### Escenario: Negocios existentes
- Dada una base con negocios anteriores al cambio
- Cuando se aplica el cambio
- Entonces cada negocio tiene la política seña y ninguna reserva existente se modifica

#### Escenario: Una política por negocio
- Dado un negocio con dos complejos
- Cuando el dueño fija la política pago en el lugar
- Entonces la política rige para las canchas de los dos complejos

#### Escenario: Política online sin Mercado Pago
- Dado un negocio sin conexión de Mercado Pago
- Cuando su dueño fija la política total online
- Entonces el cambio se acepta

#### Escenario: Cambio con reservas ya creadas
- Dada una reserva `PENDING` vigente nacida con la política seña
- Cuando el dueño cambia la política a pago en el lugar
- Entonces la reserva sigue `PENDING`, con el mismo monto y vencimiento, y se puede pagar en línea

#### Escenario: Políticas independientes
- Dados los negocios A y B
- Cuando el dueño de A cambia su política
- Entonces la política de B no cambia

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

1. En la página de un negocio (`/:slug`), el nombre del negocio de la página, para cualquier rol (también el dueño, el empleado y el `SUPER_ADMIN`). Si el negocio de la página no existe o está inactivo, DEBE mostrar la marca.
2. En la reserva de invitado (`/reserva/:codigo`), el nombre del negocio de esa reserva.
3. En el panel (`/admin`), el nombre del negocio de quien lo usa (dueño o empleado).
4. En las demás pantallas (inicio de sesión, registro, "Mis reservas" y cualquier otra sin negocio propio): para un `DUENO` o un `EMPLEADO`, el nombre de su negocio; para un `SUPER_ADMIN`, la marca; para un visitante o un `JUGADOR`, el nombre del último negocio visitado (NEG-030) y, si no hay ninguno o ya no existe, la marca.

La página del negocio DEBE mostrar además ese nombre en su contenido. El nombre mostrado DEBE ser siempre el vigente: tras un cambio de nombre, ninguna pantalla muestra el anterior después de volver a cargarse el negocio.

Motivo: el empleado trabaja para un negocio y la barra debe decir cuál.
(Previously: solo el `DUENO` tenía negocio propio en la barra.)

#### Escenario: Página del negocio
- Dado un negocio de nombre "Cancha Norte" y slug `norte`
- Cuando cualquier visitante o usuario (de cualquier rol) abre `/norte`
- Entonces la barra y la página muestran "Cancha Norte"

#### Escenario: Dueño en la página de otro negocio
- Dado el dueño o un empleado del negocio A que abre la página del negocio B
- Cuando se muestra la barra
- Entonces muestra el nombre de B (manda el negocio de la página)

#### Escenario: Reserva de invitado
- Dada una reserva de invitado del negocio "Cancha Norte"
- Cuando se abre `/reserva/<codigo>`
- Entonces la barra muestra "Cancha Norte"

#### Escenario: Panel del dueño
- Dado un `DUENO` o un empleado del negocio "Cancha Sur"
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
- Dado un `DUENO` o un empleado del negocio "Cancha Sur" que antes visitó `/norte`
- Cuando el dueño abre `/mis-reservas` o el empleado abre `/perfil`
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

"Turnos Disponibles" y el logo de la barra DEBEN llevar a la página del negocio que corresponde: para un `DUENO` o un `EMPLEADO`, su negocio; para los demás, el último negocio visitado (NEG-030); y solo si no hay ninguno, a `/principal`. La ruta `/` DEBE llevar al mismo destino con el mismo orden de precedencia y NO DEBE ir a `/principal` mientras haya un negocio recordado o una sesión de `DUENO` o `EMPLEADO`, con una única excepción: si la consulta del negocio propio falla (ADM-052), se DEBE aplicar el orden de los demás y, si no hay negocio recordado, ir a `/principal`. El destino NO DEBE ser fijo.

Motivo: el empleado llega a su negocio como el dueño.
(Previously: solo el `DUENO` tenía destino propio.)

#### Escenario: Jugador con negocio recordado
- Dado un jugador que visitó `/norte`
- Cuando pulsa "Turnos Disponibles" o el logo desde `/mis-reservas`
- Entonces llega a `/norte`

#### Escenario: Dueño
- Dado un `DUENO` o un empleado del negocio con slug `sur` que antes visitó `/norte`
- Cuando pulsa "Turnos Disponibles" o abre `/`
- Entonces llega a `/sur`

#### Escenario: Raíz con negocio recordado
- Dado un visitante sin sesión que visitó `/norte`
- Cuando abre `/`
- Entonces llega a `/norte`

#### Escenario: Último recurso
- Dado un visitante sin negocio recordado y sin sesión de dueño ni de empleado
- Cuando abre `/` o pulsa "Turnos Disponibles"
- Entonces llega a `/principal`

#### Escenario: Dueño cuya consulta del negocio falla, con negocio recordado
- Dado un `DUENO` o un empleado cuya consulta de su negocio falla, en un navegador que recuerda `norte`
- Cuando abre `/`
- Entonces llega a `/norte`

#### Escenario: Dueño cuya consulta del negocio falla, sin negocio recordado
- Dado un `DUENO` o un empleado cuya consulta de su negocio falla, en un navegador sin negocio recordado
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

### NEG-034: Tema del negocio

Cada negocio DEBE tener exactamente un tema, con uno de cinco valores: `oscuro`, `claro`, `lino`, `bosque-suave` o `cacao`. El tema por defecto es `oscuro`: lo reciben los negocios existentes al aplicar el cambio y los negocios nuevos (el alta de NEG-007 no pide tema). El sistema NO DEBE aceptar ni persistir ningún otro valor, ni siquiera por una escritura directa en la base. Solo el dueño del negocio PUEDE cambiar su tema (ADM-061); el `SUPER_ADMIN`, los jugadores, los invitados y los visitantes NO DEBEN poder hacerlo. Cambiar el tema NO DEBE modificar ninguna otra propiedad del negocio (nombre, slug, direcciones anteriores, política de cobro, `activo`), sus complejos, canchas ni reservas, y el tema de un negocio NO DEBE afectar al de otro.

Motivo: el tema es parte de la imagen del negocio y lo ven todos sus clientes; antes la interfaz tenía una sola paleta fija. Sigue la forma de NEG-024 (un atributo del negocio con valor por defecto).

#### Escenario: Negocios existentes
- Dada una base con negocios anteriores al cambio
- Cuando se aplica el cambio
- Entonces cada negocio tiene el tema `oscuro` y ningún otro dato de negocio, complejo, cancha ni reserva se modifica

#### Escenario: Negocio nuevo
- Dado un alta de negocio (NEG-007) que no indica tema
- Cuando se persiste
- Entonces el negocio queda con el tema `oscuro`

#### Escenario: Valor fuera de la lista en la base
- Dada una escritura directa en la base con un tema que no es ninguno de los cinco valores
- Cuando se intenta guardar
- Entonces la base la rechaza

#### Escenario: Temas independientes
- Dados los negocios A y B
- Cuando el dueño de A cambia su tema a `lino`
- Entonces el tema de B no cambia

#### Escenario: Cambiar el tema no toca lo demás
- Dado un negocio con nombre, slug, direcciones anteriores y política de cobro
- Cuando su dueño cambia el tema
- Entonces nombre, slug, direcciones anteriores, política de cobro y `activo` quedan iguales

### NEG-035: Alta de un empleado

El sistema DEBE permitir al `DUENO` crear una cuenta `EMPLEADO` de su negocio con `POST /api/v1/admin/empleados` y cuerpo `{ firstName, lastName, email, phone, password, permisos }`, todos obligatorios; los datos de la cuenta siguen las reglas de validación del registro (AUT-002) y `permisos`, las de AUT-042 (la lista vacía es válida); el negocio sale siempre del token. La cuenta nace activa, con esos permisos. DEBE responder 201 con `{ id, firstName, lastName, email, phone, activo, permisos }`, sin contraseña ni hash; 400 con `errors` ante un dato inválido; y 409 "El correo electrónico ya se encuentra en uso" si el correo ya pertenece a cualquier cuenta (de cualquier rol o negocio, incluidas las de cliente), sin crear ni modificar nada. Los campos `role`, `negocioId` y `activo` enviados NO DEBEN tener efecto. NO hay tope de empleados. El empleado cambia la contraseña inicial desde "Mi Perfil" (AUT-034).

Motivo: el dueño da acceso a quien atiende sin compartir su cuenta.

#### Escenario: Alta válida
- Dado el dueño de A y un correo sin usar
- Cuando crea el empleado con datos válidos
- Entonces responde 201 con `activo` verdadero, la cuenta es `EMPLEADO` de A y puede ingresar con esa contraseña

#### Escenario: Permisos ausentes
- Dado el dueño de A
- Cuando crea un empleado con datos válidos y sin `permisos`
- Entonces responde 400 con `errors` que indica `permisos` y no crea la cuenta

#### Escenario: Sin ningún permiso
- Dado el dueño de A
- Cuando crea un empleado con `permisos` vacío
- Entonces responde 201 con `permisos` vacío y la cuenta puede ingresar

#### Escenario: Teléfono ausente o inválido
- Dado el dueño de A
- Cuando crea un empleado sin `phone` o con `phone` "abc"
- Entonces responde 400 con `errors` que indica `phone` y no crea la cuenta

#### Escenario: Correo ya registrado
- Dado un correo de un cliente, de un dueño o de un empleado de B
- Cuando el dueño de A crea un empleado con ese correo, también con otras mayúsculas
- Entonces responde 409 "El correo electrónico ya se encuentra en uso" y la cuenta existente no cambia de rol, de negocio, de contraseña ni de datos

#### Escenario: Campos ajenos ignorados
- Dado el dueño de A
- Cuando envía además `negocioId` de B y `role` `DUENO`
- Entonces responde 201 con un `EMPLEADO` de A

#### Escenario: Varios empleados
- Dado un negocio con un empleado
- Cuando el dueño crea otros dos
- Entonces los tres existen y pueden ingresar

### NEG-036: Listado de empleados

El sistema DEBE devolver con `GET /api/v1/admin/empleados` (solo `DUENO`) las cuentas `EMPLEADO` de su negocio, activas e inactivas, cada una con `{ id, firstName, lastName, email, phone, activo, permisos }`. NO DEBE incluir las cuentas eliminadas (NEG-040), al dueño, a clientes ni a empleados de otros negocios, ni contraseñas o sesiones. Sin empleados responde 200 con una lista vacía.

Motivo: el dueño necesita ver quién tiene acceso.

#### Escenario: Activos e inactivos
- Dado el negocio A con un empleado activo y uno desactivado, y B con otro
- Cuando el dueño de A consulta la lista
- Entonces recibe los dos de A, cada uno con su `activo` y sus `permisos`, y ninguno de B

#### Escenario: Eliminado fuera de la lista
- Dado un empleado de A que el dueño eliminó
- Cuando el dueño consulta la lista
- Entonces no figura

#### Escenario: Sin empleados
- Dado un negocio sin empleados
- Cuando su dueño consulta la lista
- Entonces recibe 200 con una lista vacía

### NEG-037: Desactivar y reactivar un empleado

El sistema DEBE permitir al `DUENO` desactivar y reactivar un empleado de su negocio con `PATCH /api/v1/admin/empleados/:id` y cuerpo `{ activo }` (booleano), respondiendo 200 con el empleado actualizado. Desactivar DEBE, en una sola operación atómica, marcar la cuenta inactiva y cerrar todas sus sesiones; el acceso se pierde en el momento (AUT-039). Repetir el estado actual responde 200 sin otro efecto. Desactivar NO DEBE cambiar sus datos ni sus permisos: al reactivarlo conserva los mismos accesos. Esta operación solo cambia el estado: cualquier otro campo del cuerpo NO DEBE tener efecto (los datos se editan con NEG-039). Un `id` que no es UUID o un `activo` ausente o no booleano responde 400 sin cambios. Una cuenta eliminada responde 404 (NEG-038).

Motivo: el dueño quita el acceso por un tiempo sin perder la cuenta ni el historial.

#### Escenario: Desactivar
- Dado un empleado activo de A con dos sesiones y reservas cargadas
- Cuando el dueño de A envía `{ "activo": false }`
- Entonces responde 200 con `activo` falso, sus dos sesiones quedan cerradas y sus reservas siguen existiendo

#### Escenario: Reactivar
- Dado un empleado desactivado
- Cuando el dueño envía `{ "activo": true }`
- Entonces responde 200 y el empleado puede ingresar de nuevo, con los mismos permisos

#### Escenario: Campos ajenos en el cambio de estado
- Dado un empleado activo
- Cuando el dueño envía `{ "activo": true, "email": "otro@x.com", "password": "nueva123" }`
- Entonces responde 200 y el correo y la contraseña no cambian

#### Escenario: Falla a mitad de la desactivación
- Dado un error al cerrar las sesiones
- Cuando el dueño desactiva al empleado
- Entonces responde 500 y la cuenta sigue activa con sus sesiones

### NEG-038: Aislamiento de la gestión de empleados

Para cambiar el estado, editar o eliminar, el sistema DEBE buscar al empleado por su id, el negocio del token y el rol `EMPLEADO` a la vez, entre las cuentas no eliminadas. Un id inexistente, de un empleado de otro negocio, del dueño (propio o ajeno), de un cliente o de una cuenta eliminada DEBE responder el mismo 404, sin modificar nada. Las rutas de empleados son solo del `DUENO` (AUT-040): ningún permiso de empleado las concede.

Motivo: un dueño no puede ver ni tocar cuentas ajenas, ni desactivarse a sí mismo.

#### Escenario: Empleado de otro negocio
- Dados los negocios A y B y un empleado de B
- Cuando el dueño de A le envía `{ "activo": false }`
- Entonces responde 404, igual que para un id inexistente, y el empleado de B sigue activo con sus sesiones

#### Escenario: Desactivar al dueño por esta ruta
- Dado el id del dueño de A
- Cuando el dueño de A envía `{ "activo": false }`
- Entonces responde 404 y la cuenta del dueño no cambia

#### Escenario: Id de un cliente
- Dado el id de un cliente con reservas en A
- Cuando el dueño de A envía `{ "activo": false }`
- Entonces responde 404 y el cliente no cambia

#### Escenario: Editar o eliminar cuentas ajenas
- Dados los ids de un empleado de B, del dueño de A y de un cliente con reservas en A
- Cuando el dueño de A les envía `PUT` con un cuerpo válido, o `DELETE`
- Entonces cada pedido responde 404, igual que para un id inexistente, y ninguna cuenta ni sesión cambia

#### Escenario: Empleado intenta gestionar empleados
- Dado un empleado activo de A con los seis permisos
- Cuando llama a `GET`, `POST`, `PATCH`, `PUT` o `DELETE` de empleados
- Entonces responde 403 y nada cambia

### NEG-039: Editar la cuenta de un empleado

El sistema DEBE permitir al `DUENO` editar un empleado de su negocio, activo o desactivado, con `PUT /api/v1/admin/empleados/:id` y cuerpo `{ firstName, lastName, email, phone, permisos, password }`. Todos son obligatorios salvo `password`. `firstName`, `lastName`, `email`, `phone` y `password`, cuando se envía, DEBEN cumplir las reglas del registro (AUT-002); `permisos`, las de AUT-042. Con `password` ausente o vacía la contraseña NO DEBE cambiar. La contraseña actual NUNCA DEBE poder consultarse.

La edición DEBE ser todo o nada: ante cualquier error no se guarda ningún campo ni se cierra ninguna sesión. Un correo que ya pertenece a otra cuenta, de cualquier rol o negocio, DEBE responder 409 "El correo electrónico ya se encuentra en uso"; conservar el correo propio es válido. Al responder 200, con `{ id, firstName, lastName, email, phone, activo, permisos }`:

- el empleado ingresa con el correo vigente y el anterior deja de servir;
- con una contraseña nueva, la anterior deja de servir y se cierran todas sus sesiones (un token de acceso ya emitido sigue la regla de AUT-035); sin ella, sus sesiones se conservan;
- los permisos rigen desde su siguiente pedido (AUT-042).

La edición NO DEBE activar ni desactivar la cuenta ni cambiar su rol o su negocio: `activo`, `role` y `negocioId` enviados NO DEBEN tener efecto. Un `id` que no es UUID o un dato inválido responde 400 con `errors`. Cada edición que cambia algo DEBE dejar en el log una línea `[EMPLEADOS]` que diga qué cambió, sin datos personales ni contraseña; una edición sin cambios responde 200 y no la deja. La respuesta NUNCA DEBE incluir la contraseña ni el hash.

Motivo: el dueño corrige los datos, repone la contraseña y ajusta los accesos.

#### Escenario: Edición de datos y accesos
- Dado un empleado activo de A con una sesión
- Cuando el dueño cambia su nombre, apellido, teléfono y permisos, sin `password`
- Entonces responde 200 con los valores nuevos, la sesión sigue renovando y la contraseña no cambia

#### Escenario: Conservar el mismo correo
- Dado un empleado activo
- Cuando el dueño envía su correo actual, también con otras mayúsculas, junto con otro nombre
- Entonces responde 200 y el nombre queda guardado

#### Escenario: Correo nuevo
- Dado un empleado activo
- Cuando el dueño cambia su correo por uno sin usar
- Entonces ingresa con el nuevo y con el anterior recibe 401 "Credenciales inválidas"

#### Escenario: Correo en uso
- Dado un correo de un cliente, de un dueño o de otro empleado
- Cuando el dueño lo envía junto con un nombre, accesos y contraseña nuevos
- Entonces responde 409 "El correo electrónico ya se encuentra en uso", no cambia ningún dato ni acceso ni contraseña, no se cierra ninguna sesión y la otra cuenta no cambia

#### Escenario: Dos ediciones toman el mismo correo a la vez
- Dadas dos ediciones simultáneas que asignan el mismo correo sin usar a dos empleados
- Cuando terminan
- Entonces una responde 200 y la otra 409 sin guardar ninguno de sus campos

#### Escenario: Contraseña nueva
- Dado un empleado con dos sesiones
- Cuando el dueño guarda una `password` nueva
- Entonces las dos sesiones quedan cerradas, el empleado ingresa con la nueva y la anterior responde 401 "Credenciales inválidas"

#### Escenario: Editar un desactivado
- Dado un empleado desactivado
- Cuando el dueño cambia sus datos y su contraseña
- Entonces responde 200 con `activo` falso y el empleado sigue sin poder ingresar

#### Escenario: Permisos ausentes o inválidos
- Dado un empleado activo
- Cuando el dueño envía el cuerpo sin `permisos`, o con `REEMBOLSAR` sin `VER_RESERVAS`
- Entonces responde 400 con `errors` que indica `permisos` y no cambia nada

#### Escenario: Campos ajenos ignorados
- Dado un empleado activo de A
- Cuando el dueño envía además `role` `DUENO`, `negocioId` de B y `activo` falso
- Entonces responde 200 y la cuenta sigue siendo un `EMPLEADO` activo de A

#### Escenario: Cuenta eliminada
- Dado un empleado eliminado
- Cuando el dueño envía un `PUT` válido con su id
- Entonces responde 404, igual que para un id inexistente

### NEG-040: Eliminar la cuenta de un empleado

El sistema DEBE permitir al `DUENO` eliminar un empleado de su negocio, activo o desactivado, con `DELETE /api/v1/admin/empleados/:id`, respondiendo 204 sin cuerpo. Eliminar DEBE, en una sola operación atómica: marcar la cuenta como eliminada y desactivada; quitarle sus permisos, su teléfono y su contraseña; reemplazar su correo por uno interno que ninguna persona pueda usar; y cerrar todas sus sesiones. DEBE conservar su nombre, apellido, rol y negocio, y la base de datos DEBE rechazar la marca de eliminada en una cuenta que no sea un `EMPLEADO` inactivo.

Las reservas y los bloqueos que cargó DEBEN conservarse sin cambios y seguir en la agenda, el historial y la recaudación, con su nombre. El correo anterior DEBE quedar libre para otra cuenta. La eliminación NO se puede deshacer: la cuenta no figura en el listado (NEG-036) y editarla, reactivarla o eliminarla otra vez responde 404 (NEG-038). El acceso se pierde en el momento (AUT-039) y el ingreso con el correo anterior responde "Credenciales inválidas". Un `id` que no es UUID responde 400. Cada eliminación DEBE dejar en el log una línea `[EMPLEADOS]`, sin datos personales ni contraseña.

Motivo: el dueño quita para siempre a quien ya no trabaja, sin perder el historial.

#### Escenario: Eliminar con reservas y bloqueos
- Dado un empleado de A que cargó reservas, cobros y bloqueos
- Cuando el dueño lo elimina
- Entonces responde 204, las reservas y los bloqueos siguen iguales con su nombre y la recaudación del negocio no cambia

#### Escenario: Eliminar un desactivado
- Dado un empleado desactivado
- Cuando el dueño lo elimina
- Entonces responde 204 y sale del listado

#### Escenario: Acceso después de eliminar
- Dado un empleado eliminado que tenía un token de acceso sin vencer
- Cuando llama a una ruta con sesión, renueva o ingresa con su correo y contraseña anteriores
- Entonces recibe 401, y el ingreso dice "Credenciales inválidas"

#### Escenario: Correo reutilizable
- Dado un empleado eliminado
- Cuando el dueño crea otro empleado con su correo anterior
- Entonces responde 201

#### Escenario: Operar sobre una cuenta eliminada
- Dado un empleado eliminado
- Cuando el dueño envía `PATCH` con `{ "activo": true }`, `PUT` o `DELETE` con su id
- Entonces cada uno responde 404, igual que para un id inexistente, y la cuenta sigue eliminada

#### Escenario: Falla a mitad de la eliminación
- Dado un error al cerrar las sesiones
- Cuando el dueño elimina al empleado
- Entonces responde 500 y la cuenta queda como estaba, con su correo, sus permisos y sus sesiones

#### Escenario: Eliminación de otra cuenta en la base
- Dado un intento directo en la base de marcar como eliminada una cuenta `DUENO`, `JUGADOR` o un `EMPLEADO` activo
- Cuando se ejecuta
- Entonces la base lo rechaza

### NEG-041: Carga inicial de una base nueva

El sistema DEBE ofrecer una carga inicial, que ejecuta el responsable de la plataforma por teclado y fuera de la API, para una base que tiene todas las migraciones aplicadas y ningún dato propio. Una carga correcta DEBE:

- crear la cuenta de plataforma (`SUPER_ADMIN`), sin negocio;
- crear la cuenta del dueño (`DUENO`) del negocio `principal`;
- completar ese negocio con el nombre ingresado, sin cambiar su `slug`, su estado, su política de cobro ni su tema;
- crear el primer complejo del negocio, con nombre (obligatorio, hasta 150 caracteres) y dirección (obligatoria, hasta 255); el teléfono del complejo es opcional (hasta 30) y la seña queda con su valor por defecto.

**Validación.** Las dos cuentas DEBEN cumplir las reglas del registro (nombre, apellido, correo, contraseña y teléfono, obligatorio en ambas), y sus correos, ya normalizados, DEBEN ser distintos. El nombre del negocio DEBE cumplir la regla de nombre de negocio (ADM-053). Los textos del complejo se recortan y no pueden quedar vacíos.

**Negativa.** La carga DEBE negarse, informar el motivo y no cambiar nada si existe algún usuario, algún complejo o un negocio distinto de `principal`, o si falta `principal`. Todo lo que escribe DEBE guardarse entero o no guardarse. De dos ejecuciones simultáneas contra la misma base, solo una DEBE cargar.

**Conexión y confirmación.** La carga DEBE pedir la cadena de conexión y usar solo la ingresada, nunca una tomada de la configuración local ni del entorno. Antes de escribir DEBE mostrar el servidor y el nombre de la base, sin credenciales, y pedir confirmación explícita; sin ella NO DEBE escribir.

**Secretos.** Cada contraseña DEBE pedirse dos veces y coincidir. Las contraseñas y la cadena de conexión NO DEBEN mostrarse al escribirlas, imprimirse, registrarse ni incluirse en un mensaje de error. Las contraseñas se guardan solo como hash.

Motivo: en una base recién migrada el negocio `principal` no tiene dueño, no hay `SUPER_ADMIN` ni complejo, y la semilla no se puede usar en producción.

#### Escenario: Carga correcta
- Dada una base recién migrada
- Cuando el responsable ingresa los datos válidos y confirma
- Entonces existen la cuenta `SUPER_ADMIN`, el dueño de `principal`, el negocio con el nombre ingresado y el slug `principal`, y un complejo de ese negocio

#### Escenario: Cuentas utilizables
- Dada una carga correcta
- Cuando las dos cuentas ingresan y el dueño da de alta una cancha
- Entonces ambos ingresos responden bien y la cancha se crea en el complejo cargado

#### Escenario: Segunda ejecución
- Dada una base ya cargada
- Cuando se vuelve a ejecutar la carga, incluso con otros datos
- Entonces se niega con el motivo y ningún dato cambia

#### Escenario: Base con datos
- Dada una base con solo un usuario, solo un complejo o un segundo negocio
- Cuando se ejecuta la carga
- Entonces se niega y ningún dato cambia

#### Escenario: Falta el negocio `principal`
- Dada una base sin el negocio `principal`
- Cuando se ejecuta la carga
- Entonces se niega y no crea cuentas, negocios ni complejos

#### Escenario: Datos inválidos
- Dado un correo mal formado, una contraseña débil, una cuenta sin teléfono o un complejo sin dirección
- Cuando se intenta la carga
- Entonces se informa el campo y la regla incumplida y no se escribe nada

#### Escenario: Correos iguales
- Dado el mismo correo para las dos cuentas, con distintas mayúsculas o espacios
- Cuando se intenta la carga
- Entonces se rechaza y no se escribe nada

#### Escenario: Confirmación de contraseña distinta
- Dada una confirmación que no coincide
- Cuando se ingresa
- Entonces no se escribe nada con esa contraseña

#### Escenario: Sin confirmación de la base
- Dado el resumen con el servidor y la base, sin usuario ni contraseña
- Cuando el responsable no confirma
- Entonces la carga termina sin escribir

#### Escenario: Secretos en la salida
- Dada una ejecución correcta y otra con error de conexión o de escritura
- Cuando se revisa todo lo impreso
- Entonces no aparecen las contraseñas ni la cadena de conexión

#### Escenario: Fallo a mitad de la carga
- Dado un error al escribir el último dato
- Cuando la carga termina
- Entonces la base queda como antes

#### Escenario: Dos ejecuciones simultáneas
- Dada una base recién migrada
- Cuando dos cargas confirman a la vez
- Entonces una completa los datos, la otra se niega y queda una sola cuenta `SUPER_ADMIN`, un dueño y un complejo

## Fuera de alcance

- Suspender o reactivar un negocio, gestionar `activo`, cambiar de dueño y editar un negocio desde la plataforma; interfaz de plataforma (`panel-super-admin`, N.º 22).
- Marca visual más allá del tema (logo, colores propios y otros datos de marca) y un directorio o buscador público de negocios.
- Liberar o gestionar manualmente las direcciones anteriores; un 301 de la API; edición del negocio por el `SUPER_ADMIN`.
- Prefijo telefónico `549` configurable (deuda conocida).
- Otros roles por negocio, permisos distintos de los de AUT-042, recuperar una cuenta eliminada e historial de quién hizo cada acción; cobro de la plataforma a los negocios.
- Seguridad a nivel de fila (RLS) de PostgreSQL y claves foráneas compuestas.

## Observaciones

1. La unicidad entre slugs vigentes y direcciones anteriores no se puede expresar con un `UNIQUE` entre tablas: la garantizan la unicidad de cada tabla, la serialización de NEG-027 y la traducción de `P2002` a 409.
2. Si el dueño pierde el acceso a su cuenta, nadie puede corregir el nombre ni la dirección del negocio (NEG-008); queda para `panel-super-admin`.
3. El último negocio visitado vive solo en el navegador (NEG-030): no hay directorio de negocios, así que un visitante sin negocio recordado ni sesión de dueño cae en `/principal` (NEG-032).

## Evidencia

- NEG-004, NEG-007 y NEG-028 (alta): `backend/src/modules/negocios/negocio.service.ts` (`crearConDueno`) y `direcciones.ts` (`conBloqueoDeSlugs`, `slugOcupadoPorOtro`); `backend/tests/altaNegocio.test.ts`.
- NEG-005, NEG-006 y NEG-028 (resolución): `negocio.service.ts` (`resolverPorSlug`); `backend/tests/resolutorNegocio.test.ts` y `backend/tests/negociosPorSlug.test.ts`.
- NEG-008: `backend/src/modules/admin/admin.routes.ts` (`soloDueno`); `backend/tests/edicionNegocio.test.ts`.
- NEG-025: modelo `DireccionAnteriorNegocio` en `backend/prisma/schema.prisma`; migración `backend/prisma/migrations/20261218120000_direcciones_anteriores/migration.sql`; `backend/tests/migracionDireccionesAnteriores.test.ts`.
- NEG-026 y NEG-027: `negocio.service.ts` (`editarDelDueno`) y `direcciones.ts` (`TOPE_DIRECCIONES_ANTERIORES`); `backend/tests/edicionNegocio.test.ts` y `backend/tests/concurrenciaSlugs.test.ts`.
- NEG-029 a NEG-033: `frontend/src/context/NegocioContext.tsx`, `frontend/src/utils/negocioActual.ts` y `ultimoNegocio.ts`, `frontend/src/components/RaizDelSitio.tsx` y `Navbar.tsx`, `frontend/src/pages/BookingsPage.tsx` y `ReservaInvitadoPage.tsx`; sin pruebas automáticas (`calidad-ci`, N.º 24): guiones G1, G3 y G5.
- NEG-001, NEG-006, NEG-007 y NEG-034: `backend/prisma/schema.prisma`, migración `backend/prisma/migrations/20261222155720_tema_negocio/migration.sql` (`CHECK negocios_tema_valido`), `backend/src/modules/negocios/` (`tema.ts`, `negocio.service.ts`, `negocio.controller.ts`); `backend/tests/temaNegocio.test.ts`.
- NEG-009 (`configuracion-y-empleados`): `backend/tests/migracionEmpleados.test.ts`, `backend/prisma/migrations/20261225120100_empleados_y_cuenta_activa/migration.sql`.
- NEG-029 (`configuracion-y-empleados`): `frontend/src/utils/negocioActual.ts:2`, `frontend/src/context/NegocioContext.tsx:26`. Guiones G4 (`tasks.md`, orquestador).
- NEG-032 (`configuracion-y-empleados`): `frontend/src/utils/negocioActual.ts:2`, `frontend/src/context/NegocioContext.tsx:26`. Guiones G4 (`tasks.md`, orquestador).
- NEG-035 (`configuracion-y-empleados`): `backend/src/modules/empleados/empleados.service.ts:120`, `backend/src/modules/empleados/empleados.controller.ts`, `backend/tests/empleados.test.ts`. Guiones G5 (`tasks.md`, orquestador).
- NEG-036 (`configuracion-y-empleados`): `backend/src/modules/empleados/empleados.service.ts:111`, `backend/tests/empleados.test.ts`, `frontend/src/components/SeccionEmpleados.tsx`. Guiones G5 (`tasks.md`, orquestador).
- NEG-037 (`configuracion-y-empleados`): `backend/src/modules/empleados/empleados.service.ts:192`, `backend/tests/empleadoDesactivado.test.ts`, `backend/tests/concurrenciaDesactivacion.test.ts`. Guiones G5 y G6 (`tasks.md`, orquestador).
- NEG-038 (`configuracion-y-empleados`): `backend/src/modules/empleados/empleados.service.ts:43`, `backend/tests/edicionEmpleado.test.ts`, `backend/tests/eliminacionEmpleado.test.ts`. Guiones G10 (`tasks.md`, orquestador).
- NEG-039 (`configuracion-y-empleados`): `backend/src/modules/empleados/empleados.service.ts:142`, `backend/tests/edicionEmpleado.test.ts`, `backend/tests/concurrenciaEmpleados.test.ts`, `frontend/src/components/FormularioEmpleado.tsx`. Guiones G10 (`tasks.md`, orquestador).
- NEG-040 (`configuracion-y-empleados`): `backend/src/modules/empleados/empleados.service.ts:230`, `backend/tests/eliminacionEmpleado.test.ts`. Guiones G10 (`tasks.md`, orquestador).
- NEG-041 (`despliegue`): `backend/scripts/carga-inicial.ts`, `flujoCargaInicial.ts` y `consola.ts`; `backend/src/modules/negocios/cargaInicial.dto.ts` y `cargaInicial.service.ts`; `backend/tests/cargaInicial.test.ts`, `cargaInicialReglas.test.ts` y `flujoCargaInicial.test.ts`.
