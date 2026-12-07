# Delta spec: negocios (cambio `registro-jugadores`)

Aplica el máximo de 72 bytes a la contraseña del dueño y separa las reglas de sus datos de las del registro del jugador, que pasan a ser más estrictas. Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`.

| Requisito | Tramo |
|---|---|
| NEG-007 | T1 |

## MODIFICADO

### NEG-007: Alta de un negocio y su dueño por SUPER_ADMIN

El sistema DEBE permitir a un `SUPER_ADMIN` crear, en una sola operación, un negocio y la cuenta de su dueño. La operación DEBE recibir el `nombre` del negocio (tras recortar espacios, de 2 a 150 caracteres), su `slug` (NEG-002, NEG-003 y NEG-004) y los datos del dueño: correo con formato válido, normalizado a minúsculas; contraseña con las mismas reglas del registro (AUT-002), incluido el máximo de 72 bytes en UTF-8; `firstName` y `lastName` de 2 a 100 caracteres, guardados sin espacios en los extremos; y `phone` opcional, de como máximo 30 caracteres, sin otra validación. El teléfono obligatorio y su formato, el máximo del correo y el recorte previo a la validación que AUT-002 fija para el registro NO se exigen en esta operación. DEBE crear el negocio activo y la cuenta del dueño con rol `DUENO` vinculada a ese negocio, almacenando la contraseña según AUT-003, y responder 201 con el negocio y el dueño sin `passwordHash`. La operación DEBE ser atómica: si falla cualquier parte (validación, slug repetido o reservado, correo ya registrado), NO DEBE quedar creado ni el negocio ni el dueño. Un correo ya registrado DEBE responder 409 con el detalle de AUT-001. Solo el alta existe en este cambio: NO DEBE haber operaciones para editar, renombrar, suspender, reactivar o eliminar un negocio, ni para cambiar su dueño.

Motivo: la contraseña del dueño también se crea en esta operación y el hash solo usa los primeros 72 bytes; además, las reglas nuevas del registro del jugador no se extienden al alta.
(Previously: los datos del dueño remitían a todas las reglas de AUT-002, que no fijaban un máximo para la contraseña.)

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

#### Escenario: Sin operaciones de edición
- Dado un negocio existente
- Cuando un `SUPER_ADMIN` intenta editarlo, suspenderlo o cambiar su dueño
- Entonces no existe ninguna operación para hacerlo
