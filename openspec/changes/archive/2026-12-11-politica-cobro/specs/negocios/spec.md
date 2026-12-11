# Delta spec: negocios (cambio `politica-cobro`)

Cada negocio pasa a tener una política de cobro única, con la seña como valor por defecto, que el dueño puede cambiar y que la consulta pública expone. Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`.

Las tres políticas se nombran "total online", "seña" y "pago en el lugar"; sus identificadores los fija el diseño.

| Requisito | Tramo |
|---|---|
| NEG-001, NEG-006, NEG-007, NEG-024 | T1 |

## AGREGADO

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

## MODIFICADO

### NEG-001: Modelo del negocio

El sistema DEBE persistir cada negocio con un identificador, un `nombre`, un `slug` único, un indicador `activo` (por defecto verdadero) y una política de cobro (NEG-024, por defecto la seña). Un negocio DEBE tener uno o varios complejos (relación 1:N); cada complejo DEBE pertenecer a exactamente un negocio y NO DEBE existir un complejo sin negocio. Las canchas pertenecen al negocio de su complejo, y cada reserva pertenece al negocio de su cancha (RES-036). Todo dato de negocio pertenece a un negocio.

Motivo: la política de cobro es un atributo del negocio.
(Previously: el negocio no tenía política de cobro.)

#### Escenario: Negocio nuevo activo por defecto
- Dado un alta de negocio sin indicar `activo`
- Cuando se persiste
- Entonces el negocio queda con `activo` verdadero

#### Escenario: Negocio nuevo con política por defecto
- Dado un alta de negocio
- Cuando se persiste
- Entonces el negocio queda con la política seña

#### Escenario: Complejo sin negocio
- Dado un alta directa en la base de un complejo sin negocio
- Cuando se inserta
- Entonces la base lo rechaza

#### Escenario: Varios complejos en un negocio
- Dado un negocio con dos complejos
- Cuando se consultan los complejos del negocio
- Entonces ambos pertenecen a ese negocio y a ningún otro

### NEG-006: Consulta pública del negocio

El sistema DEBE devolver con `GET /api/v1/negocios/:slug` (sin autenticación) el `nombre`, el `slug` y la política de cobro (NEG-024) del negocio activo, y NO DEBE exponer su identificador interno, `activo`, los datos del dueño, el estado de su conexión de Mercado Pago ni ninguna reserva. Para un slug inexistente o un negocio inactivo se rige por NEG-005.

Motivo: la grilla pública necesita la política para saber qué acción ofrecer (RES-020).
(Previously: devolvía solo `nombre` y `slug`.)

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

### NEG-007: Alta de un negocio y su dueño por SUPER_ADMIN

El sistema DEBE permitir a un `SUPER_ADMIN` crear, en una sola operación, un negocio y la cuenta de su dueño. La operación DEBE recibir el `nombre` del negocio (tras recortar espacios, de 2 a 150 caracteres), su `slug` (NEG-002, NEG-003 y NEG-004) y los datos del dueño: correo con formato válido, normalizado a minúsculas; contraseña con las mismas reglas del registro (AUT-002), incluido el máximo de 72 bytes en UTF-8; `firstName` y `lastName` de 2 a 100 caracteres, guardados sin espacios en los extremos; y `phone` opcional, de como máximo 30 caracteres, sin otra validación. El teléfono obligatorio y su formato, el máximo del correo y el recorte previo a la validación que AUT-002 fija para el registro NO se exigen en esta operación. DEBE crear el negocio activo, con la política de cobro por defecto (NEG-024), y la cuenta del dueño con rol `DUENO` vinculada a ese negocio, almacenando la contraseña según AUT-003, y responder 201 con el negocio y el dueño sin `passwordHash`. La operación DEBE ser atómica: si falla cualquier parte (validación, slug repetido o reservado, correo ya registrado), NO DEBE quedar creado ni el negocio ni el dueño. Un correo ya registrado DEBE responder 409 con el detalle de AUT-001. Sobre un negocio existente, la única modificación disponible es el cambio de la política de cobro por su dueño (ADM-023): NO DEBE haber operaciones para editar sus otros datos, renombrarlo, suspenderlo, reactivarlo o eliminarlo, ni para cambiar su dueño.

Motivo: el dueño pasa a poder modificar un dato de su negocio, la política de cobro.
(Previously: no existía ninguna operación para modificar un negocio.)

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
- Cuando un `SUPER_ADMIN` intenta editarlo, suspenderlo o cambiar su dueño o su política de cobro
- Entonces no puede hacerlo

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/negocios/spec.md`:

- "Fuera de alcance": quitar el punto "Política de cobro por negocio (`politica-cobro`, N.º 7).".
