# Delta spec: canchas (cambio `correccion-pertenencia-invitado`)

Limita los datos del complejo que expone el detalle público de una cancha y corrige la ruta citada para la pestaña "Canchas" del panel. Al archivar el cambio, esta delta se fusiona en `openspec/specs/canchas/spec.md`.

| Requisito | Tramo |
|---|---|
| CAN-004 | U2 |
| CAN-014 | U4 |

## MODIFICADO

### CAN-004: Detalle de una cancha

El sistema DEBE devolver con `GET /api/v1/negocios/:slug/courts/:id`, sin autenticación y dentro del negocio indicado por su slug, la cancha con su complejo (`complex`) limitado a `id`, `name`, `address` y `phone`, como en el listado (CAN-001), y sus horarios (`schedules`) ordenados por `dayOfWeek` ascendente. NO DEBE exponer ningún otro dato del complejo; en particular, `negocioId` ni `depositPercent`. DEBE responder 404 con "La cancha solicitada no existe o se encuentra inactiva" si la cancha no existe, tiene `isActive = false` o pertenece a otro negocio, con la misma respuesta en los tres casos (NEG-010).

Motivo: el detalle público exponía el complejo completo, con datos internos del negocio.
(Previously: devolvía la cancha con su complejo completo.)

#### Escenario: Cancha activa

- Dada una cancha activa del negocio con horarios cargados
- Cuando se consulta su detalle en ese negocio
- Entonces responde 200 con la cancha, su `complex` y sus `schedules` ordenados por día de la semana

#### Escenario: Complejo limitado

- Dada una cancha activa de un complejo con `depositPercent` 30
- Cuando se consulta su detalle
- Entonces `complex` contiene solo `id`, `name`, `address` y `phone`, sin `negocioId` ni `depositPercent`

#### Escenario: Cancha inactiva o inexistente

- Dado un `id` de una cancha inactiva o que no existe
- Cuando se consulta su detalle
- Entonces responde 404 con "La cancha solicitada no existe o se encuentra inactiva"

#### Escenario: Cancha de otro negocio

- Dada una cancha activa del negocio B
- Cuando se consulta su detalle con el slug del negocio A
- Entonces responde 404 con "La cancha solicitada no existe o se encuentra inactiva", igual que para una cancha inexistente

### CAN-014: Gestión de canchas en el panel de administración (frontend)

La pestaña "Canchas" de `AdminDashboard` DEBE listar las canchas activas de los complejos del negocio del dueño obtenidos con `GET /admin/complexes` (título "Canchas Activas (n)", con nombre, deporte, superficie y precio) y ofrecer un formulario que envía `POST /admin/courts` con `name`, `sport`, `surface`, `pricePerSlot`, `isIndoor`, `isActive: true` y, si está disponible, el `complexId` del complejo elegido en el panel (por defecto, el primero recibido). Tras un alta correcta DEBE agregar la cancha a la lista, mostrar "¡Cancha creada correctamente en el sistema!" y limpiar `name`, `pricePerSlot` e `isIndoor`; ante un error DEBE mostrar el `detail` o `message` del servidor.

Motivo: el panel obtiene las canchas de los complejos de su negocio y el requisito citaba una ruta que no usa.
(Previously: indicaba que las canchas se obtenían con `GET /courts` y que el `complexId` se tomaba de la primera cancha cargada.)

#### Escenario: Alta desde el panel

- Dado un administrador en la pestaña "Canchas" con un complejo de su negocio elegido
- Cuando completa el formulario y lo envía
- Entonces se envía `POST /admin/courts` con ese `complexId`, la cancha nueva aparece en la lista y se muestra el mensaje de éxito

#### Escenario: Error del servidor

- Dado un alta que el backend rechaza
- Cuando se envía el formulario
- Entonces se muestra el `detail` (o `message`) de la respuesta, o "Error al crear la cancha." si no hay ninguno

## Indicaciones para el archivo

Ediciones manuales en `openspec/specs/canchas/spec.md`, además de la fusión de los requisitos:

- "Fuera de alcance": eliminar el punto "Aislamiento por negocio (objetivo multi-tenant, no implementado)."; ya está implementado.
- Observación 10: quitar la afirmación de que el `complexId` se toma de la primera cancha cargada y de que no hay selector de complejo; conservar lo relativo a los deportes ofrecidos y al precio mínimo del formulario.
