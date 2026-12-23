# Delta spec: negocios (cambio `perfil-usuario`)

`/perfil` es una ruta propia de la aplicación: ningún negocio puede usar esa dirección. Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`.

## MODIFICADO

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
