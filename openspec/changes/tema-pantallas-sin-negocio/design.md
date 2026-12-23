# Diseño: tema-pantallas-sin-negocio

Espejo en Engram: `sdd/tema-pantallas-sin-negocio/design`.

## D1. Regla de pantalla (`utils/tema.ts`)

`temaDePantalla` recibe `slugRecordado` (la dirección, no el nombre verificado), para decidir desde la caché antes de que responda la API. Los casos `panel` y `otra` comparten la rama del `DUENO`. En `otra`, `SUPER_ADMIN` y "sin recordado" usan "Oscuro"; el resto, `temaEnCache(cache, slugRecordado)` o "Oscuro".

## D2. Actualización de la caché (`context/NegocioContext.tsx`)

La verificación del negocio recordado ya trae el tema: con respuesta se guarda bajo la dirección vigente (cubre las direcciones anteriores); con 404 se quita; con error de red no se toca. Todo se hace en los manejadores de la promesa, sin `setState` síncrono en el efecto. La página de un negocio sigue informando su tema como antes.

## D3. Primer pintado (`index.html`)

El script decide en las rutas fijas, en `/` y en las rutas de varios segmentos con la misma regla: rol e id de `localStorage["user"]`, `panel` de la caché para el dueño y `ultimoNegocio` para visitantes y jugadores. `/reserva/<código>` no cambia. Una sesión ilegible vale como visitante; la caché ilegible o el almacenamiento bloqueado dejan "Oscuro". El script no valida el formato del slug recordado: un valor inválido no coincide con ninguna entrada de la caché.

## D4. Comprobación (`scripts/coherencia-temas.mjs`)

Casos nuevos para visitante, jugador, dueño, súper admin, sin recordado, recordado sin caché, recordado ilegible, sesión ilegible y raíz, y comprobación de las claves de `localStorage` que comparten el script y la aplicación.

## Ingreso y cierre de sesión

El ingreso, el registro y el cierre navegan dentro de la aplicación. Para visitantes y jugadores el tema no cambia, porque el slug recordado y su caché no dependen de la sesión. El dueño pasa al tema de su negocio; en su primer ingreso en un navegador sin `panel` en la caché puede verse "Oscuro" mientras carga su negocio (es la regla del panel). Al cerrar sesión, el tema pasa al del último negocio visitado, igual que el nombre de la barra.
