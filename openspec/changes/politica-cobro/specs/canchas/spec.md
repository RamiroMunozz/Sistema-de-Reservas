# Delta spec: canchas (cambio `politica-cobro`)

El complejo de las lecturas públicas de canchas suma el porcentaje de seña, para que la grilla pueda informarlo antes de reservar (RES-020). Al archivar el cambio, esta delta se fusiona en `openspec/specs/canchas/spec.md`.

| Requisito | Tramo |
|---|---|
| CAN-001, CAN-004 | T1 |

## MODIFICADO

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
