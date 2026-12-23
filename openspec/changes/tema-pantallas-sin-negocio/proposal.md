# Propuesta: tema-pantallas-sin-negocio

Fecha: 2026-12-23. Base: `desarrollo` en `0ae83b3`. Espejo en Engram: `sdd/tema-pantallas-sin-negocio/proposal`.

## Problema

Con un negocio en "Claro", ir a "Mis reservas" cambia toda la pantalla a "Oscuro". ADM-059 lo pide así (decisión del 2026-12-22), pero la barra sigue mostrando el nombre del negocio (NEG-029, NEG-030) y el salto confunde.

## Regla aprobada (2026-12-23)

En el ingreso, el registro, "Mis reservas" y las demás pantallas sin negocio propio (incluida la raíz mientras redirige), el tema sigue al negocio que muestra la barra:

- visitante o `JUGADOR`: el tema del último negocio visitado; sin ninguno, o si ya no existe (404), "Oscuro";
- `DUENO`: el de su negocio, con la misma regla que el panel;
- `SUPER_ADMIN`: "Oscuro".

Las páginas de un negocio, la reserva de invitado y el panel no cambian.

## Alcance

- Incluido: la regla de tema por pantalla, la actualización de la caché al verificar el último negocio visitado, el script del `<head>`, `verificar:temas`, las deltas de ADM-059 y RES-021 y tres frases de documentación.
- Excluido: backend, dependencias nuevas, selector de tema para clientes y preferencia por persona.
- NEG-030 no se modifica: su texto sigue siendo correcto y el uso del tema queda descrito en ADM-059.

## Plan de reversa

`git revert` del único commit. No hay cambios de datos; las claves `cacheTemas` y `ultimoNegocio` conservan su forma.

## Criterios de éxito

- Sin saltos a "Oscuro" al pasar entre la página del negocio, el ingreso y "Mis reservas".
- Recarga sin destello en las pantallas sin negocio cuando hay caché.
- `verificar:temas`, lint, build, `verificar:paleta` y `verificar:contraste` correctos.
