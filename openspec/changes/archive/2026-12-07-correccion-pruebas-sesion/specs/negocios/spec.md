# Delta spec: negocios (cambio `correccion-pruebas-sesion`)

Corrige el nombre del campo que la lista `errors` indica ante un slug inválido o reservado: es `negocio.slug`, la ruta del dato dentro del cuerpo del alta. No cambia el comportamiento del sistema. Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`.

| Requisito | Tramo |
|---|---|
| NEG-002 | T2 |
| NEG-003 | T2 |

## MODIFICADO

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

El sistema NO DEBE permitir un negocio cuyo `slug` coincida con una ruta propia de la aplicación. La lista de slugs reservados DEBE incluir como mínimo `login`, `reserva`, `mis-reservas`, `admin` y `api`. Un slug reservado DEBE rechazarse con 400 y la lista `errors` (campo `negocio.slug`), sin crear el negocio. El slug `principal` NO es reservado.

Motivo: la spec nombraba el campo `slug`, pero la respuesta lo indica como `negocio.slug`.
(Previously: la lista `errors` indicaba el campo `slug`.)

#### Escenario: Slug reservado

- Dado el slug `admin`
- Cuando un `SUPER_ADMIN` crea un negocio con ese slug
- Entonces responde 400 con `errors` que indica el campo `negocio.slug` y no se crea el negocio ni su dueño

#### Escenario: Cada ruta del frontend está reservada

- Dados los slugs `login`, `reserva`, `mis-reservas` y `api`
- Cuando se intenta crear un negocio con cada uno
- Entonces los cuatro se rechazan con 400
