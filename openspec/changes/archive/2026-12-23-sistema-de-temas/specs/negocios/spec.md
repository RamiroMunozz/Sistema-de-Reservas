# Delta spec: negocios (cambio `sistema-de-temas`)

El negocio gana un tema visual: uno de cinco, "Oscuro" por defecto, que solo su dueño cambia (ADM-061) y que la consulta pública informa para que todas las páginas del negocio lo muestren (ADM-059). Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`. Numeración vigente: el último requisito es NEG-033; el nuevo es NEG-034.

En esta delta, "tema" es uno de los identificadores `oscuro`, `claro`, `lino`, `bosque-suave` y `cacao` (nombres "Oscuro", "Claro", "Lino", "Bosque suave" y "Cacao").

## AGREGADO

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

## MODIFICADO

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

## Indicaciones para el archivo

- Requisito nuevo: NEG-034.
- Requisitos modificados (se reemplaza cada bloque completo por el de esta delta): NEG-001, NEG-006 y NEG-007.
- NEG-001 y NEG-007 se revisaron como indicaba la propuesta y se modifican: NEG-001 enumera los atributos persistidos (incluye la política de cobro y ahora el tema) y NEG-007 lista las únicas modificaciones disponibles sobre un negocio existente, que ahora incluyen el tema.
- NEG-008 no cambia: sus rutas `/api/v1/admin/*` ya responden 403 a un `SUPER_ADMIN`, incluida `PATCH /api/v1/admin/tema`.
- NEG-005, NEG-029, NEG-030 y NEG-031 no cambian: el tema no usa el último negocio visitado.
- Formato: la composición nativa del archivo no acepta los encabezados `### NEG-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO`; usar el puente de formato ya empleado en los archivos anteriores.
