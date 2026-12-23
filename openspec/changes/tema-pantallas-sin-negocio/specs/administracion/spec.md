# Delta spec: administracion (cambio `tema-pantallas-sin-negocio`)

Las pantallas sin negocio propio pasan a seguir el tema del negocio que muestra la barra (regla aprobada el 2026-12-23). No cambian las páginas de un negocio, la reserva de invitado ni el panel. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

## MODIFICADO

### ADM-059: Tema visual por negocio

La aplicación DEBE ofrecer exactamente cinco temas, "Oscuro", "Claro", "Lino", "Bosque suave" y "Cacao", y el tema vigente de cada pantalla DEBE aplicarse a todos sus elementos (barra, página, diálogos, menús, gráficos y controles nativos), sin restos de otro tema. Reglas:

- En las páginas de un negocio, el tema vigente DEBE ser el tema de ese negocio (NEG-034), para cualquier persona: visitante, jugador, invitado, dueño o `SUPER_ADMIN`. El tema sigue a la página y no a la persona: un dueño que abre la página pública de otro negocio ve el tema de ese negocio. Una dirección anterior (NEG-005) muestra el tema del negocio vigente. En el panel `/admin`, el tema vigente DEBE ser el del negocio del dueño.
- En las pantallas sin negocio propio (inicio de sesión, registro, "Mis reservas", la raíz mientras redirige y cualquier otra) el tema vigente DEBE seguir al negocio que muestra la barra (NEG-029):
  - para un visitante o un `JUGADOR`, el tema del último negocio visitado (NEG-030) y, sin ninguno o si ya no existe (404), "Oscuro";
  - para un `DUENO`, el tema de su negocio, con la misma regla que en el panel;
  - para un `SUPER_ADMIN`, "Oscuro".
- En las pantallas sin negocio propio, al volver a consultar el último negocio visitado (NEG-030), la caché de su tema DEBE actualizarse con la respuesta (con la dirección vigente, si se recordaba una anterior) y, con un 404, DEBE quitarse. Con un error de red o del servidor DEBE conservarse el tema en caché, sin pasar a "Oscuro".
- "Oscuro" DEBE ser además el tema de respaldo: se aplica mientras no responde la API y no hay caché del tema, ante un negocio inexistente o inactivo (404), ante un error de red o del servidor (salvo el caso del último negocio visitado con caché, descrito antes), con un valor de tema fuera de los cinco identificadores (en la respuesta o en la caché) y cuando el almacenamiento del navegador no se puede leer. Ninguno de esos casos DEBE mostrar un error.
- Ninguna persona que no sea el dueño del negocio DEBE poder cambiar el tema ni ver un control para hacerlo (ADM-061). La barra y el menú no ofrecen selector de tema.
- Cuando el dueño guarda un tema nuevo (ADM-061), las páginas de su negocio DEBEN mostrarlo a todos desde su siguiente carga; las páginas ya abiertas NO necesitan actualizarse en vivo.
- La aplicación NO DEBE elegir ni cambiar el tema según `prefers-color-scheme`.
- El navegador DEBE guardar la caché del tema de los negocios visitados recientemente, con un tope, indexada por la dirección vigente de cada negocio (y la del negocio del panel) únicamente para pintar antes de que responda la API: con caché, el tema conocido DEBE estar aplicado antes del primer pintado, sin mostrar ni un instante otro tema; al responder la API, el tema real DEBE reemplazar al de la caché y actualizarla. Una caché ausente, desconocida o ilegible NO DEBE mostrar un error y equivale a no tener caché.
- Sin caché, la primera visita a un negocio cuyo tema no es "Oscuro" PUEDE mostrar "Oscuro" hasta que responde la API (destello aceptado). La página de la reserva de invitado PUEDE mostrar "Oscuro" hasta que responde la API aunque el navegador tenga en caché el tema de su negocio, porque su código no se usa como clave de caché. Una dirección anterior de un negocio PUEDE mostrar "Oscuro" hasta que redirige a la vigente. Tras un cambio del dueño, una persona con caché PUEDE ver el tema anterior hasta que responde la API.
- Cada tema DEBE declarar su esquema de color (claro u oscuro) para que los controles nativos (campo de fecha, `select` y barras de desplazamiento) coincidan.
- En los cinco temas, el texto normal DEBE tener un contraste de al menos 4,5:1 contra su fondo; el texto grande (24 px o más, o 18,66 px o más en negrita), los bordes que delimitan controles y los elementos gráficos (incluidos los de ADM-042 y las líneas de estado de ADM-060), al menos 3:1. Los controles deshabilitados quedan exceptuados.

Motivo: con las pantallas sin negocio fijas en "Oscuro", pasar de un negocio en "Claro" a "Mis reservas" cambiaba toda la pantalla mientras la barra seguía mostrando ese negocio. El tema acompaña ahora al nombre de la barra (decisión del 2026-12-23).
(Previously: en las pantallas sin negocio el tema era siempre "Oscuro" y el último negocio visitado solo regía el nombre de la barra.)

#### Escenario: Negocio sin tema elegido
- Dado un negocio cuyo dueño nunca eligió un tema
- Cuando un visitante abre su página de turnos
- Entonces se muestra el tema "Oscuro"

#### Escenario: Página de turnos con el tema del negocio
- Dado un negocio con el tema "Lino"
- Cuando un visitante sin sesión abre `/<slug>`
- Entonces toda la página se muestra en "Lino"

#### Escenario: Reserva de invitado con el tema del negocio
- Dada una reserva de invitado de un negocio con el tema "Cacao"
- Cuando se abre `/reserva/<código>`
- Entonces la página se muestra en "Cacao"

#### Escenario: Panel del dueño
- Dado un dueño cuyo negocio tiene el tema "Bosque suave"
- Cuando abre `/admin`
- Entonces el panel se muestra en "Bosque suave"

#### Escenario: El cambio del dueño llega a todos
- Dado un negocio en "Oscuro" y un dueño que guarda "Claro" (ADM-061)
- Cuando un visitante, un jugador y un invitado recargan la página de turnos y la reserva de invitado de ese negocio, y el dueño recarga su panel
- Entonces todas esas páginas se muestran en "Claro"

#### Escenario: Dirección anterior
- Dado un negocio con el tema "Lino" cuyo slug cambió de `a` a `b`
- Cuando se abre `/a`
- Entonces la página se muestra en "Lino"

#### Escenario: El tema sigue a la página y no al usuario
- Dados un dueño del negocio A con el tema "Cacao" y un negocio B con el tema "Claro"
- Cuando el dueño de A abre la página de turnos de B
- Entonces la página se muestra en "Claro"

#### Escenario: Pantallas sin negocio
- Dado un visitante que visitó antes un negocio con el tema "Cacao"
- Cuando abre el ingreso, el registro o la raíz mientras redirige
- Entonces se muestran en "Cacao", el mismo negocio cuyo nombre muestra la barra

#### Escenario: Jugador en "Mis reservas"
- Dado un jugador que visitó antes un negocio con el tema "Claro"
- Cuando abre `/mis-reservas` desde la página de ese negocio
- Entonces se muestra "Claro", sin ningún cambio a "Oscuro" al navegar entre la página del negocio, el ingreso y "Mis reservas"

#### Escenario: Dueño fuera de las páginas de un negocio
- Dado un dueño cuyo negocio tiene el tema "Lino" y que visitó después un negocio con el tema "Cacao"
- Cuando abre `/mis-reservas`
- Entonces se muestra "Lino"

#### Escenario: SUPER_ADMIN fuera de las páginas de un negocio
- Dado un `SUPER_ADMIN` en un navegador que recuerda un negocio con el tema "Claro"
- Cuando abre `/mis-reservas` o el ingreso
- Entonces se muestra "Oscuro"

#### Escenario: Sin negocio visitado
- Dado un visitante que nunca abrió la página de un negocio
- Cuando abre el ingreso
- Entonces se muestra "Oscuro"

#### Escenario: El negocio visitado ya no existe
- Dado un navegador que recuerda un negocio con caché "Claro" cuyo `GET /negocios/:slug` responde 404
- Cuando se abre el ingreso
- Entonces puede verse "Claro" hasta la respuesta; luego pasa a "Oscuro", se quita ese negocio de la caché y no aparece ningún error

#### Escenario: El tema del negocio visitado cambió
- Dada la caché "Claro" del último negocio visitado, que su dueño cambió a "Lino"
- Cuando se abre el ingreso
- Entonces puede verse "Claro" hasta la respuesta; luego pasa a "Lino" y la caché queda en "Lino"

#### Escenario: Sin red en una pantalla sin negocio
- Dada la caché "Claro" del último negocio visitado y una API que no responde
- Cuando un visitante abre el ingreso
- Entonces se mantiene "Claro" y no aparece ningún error de tema

#### Escenario: Recarga sin destello en una pantalla sin negocio
- Dado un jugador con la caché "Claro" del último negocio visitado
- Cuando fuerza la recarga de `/mis-reservas`
- Entonces desde el primer pintado la página usa "Claro"

#### Escenario: Cliente sin selector
- Dados un visitante, un jugador, un invitado y un `SUPER_ADMIN`
- Cuando recorren la barra, el menú y las páginas de un negocio
- Entonces ninguno ve un selector ni una sección de tema

#### Escenario: Negocio inexistente o con error
- Dado un slug que responde 404 o una API que no responde
- Cuando se abre la página
- Entonces se muestra "Oscuro" y no aparece ningún error de tema

#### Escenario: Primera visita a un negocio con otro tema
- Dado un navegador sin caché de un negocio con el tema "Lino"
- Cuando se abre su página de turnos
- Entonces se muestra "Oscuro" hasta que responde la API y luego "Lino", y se guarda la caché

#### Escenario: Sin parpadeo con caché
- Dada la caché "Claro" del negocio de la página abierta, y la API con el tema "Claro"
- Cuando se fuerza una recarga
- Entonces desde el primer pintado la página usa "Claro", sin ningún fotograma con el fondo de otro tema

#### Escenario: Caché desactualizada tras un cambio del dueño
- Dada la caché "Claro" y un negocio que el dueño cambió a "Lino"
- Cuando se abre la página
- Entonces puede verse "Claro" hasta que responde la API; luego pasa a "Lino" y la caché queda en "Lino"

#### Escenario: Caché desconocida
- Dado un almacenamiento del navegador con un valor de tema que no es ninguno de los cinco identificadores
- Cuando se abre la página de un negocio
- Entonces se muestra "Oscuro" hasta que responde la API, luego el tema del negocio, y no aparece ningún error

#### Escenario: Almacenamiento inaccesible
- Dado un navegador que impide leer y escribir el almacenamiento local, y un negocio con el tema "Claro"
- Cuando se abre su página de turnos
- Entonces primero se muestra "Oscuro", luego "Claro", la aplicación funciona y no aparece ningún error

#### Escenario: Sistema operativo en modo claro
- Dado un negocio con el tema "Oscuro" y un navegador con `prefers-color-scheme: light`
- Cuando se abre su página de turnos
- Entonces se muestra el tema "Oscuro"

#### Escenario: Controles nativos
- Dado cada uno de los cinco temas
- Cuando se abren el calendario de un campo de fecha y la lista de un `select`
- Entonces su esquema es claro en "Claro" y "Lino" y oscuro en "Oscuro", "Bosque suave" y "Cacao"

#### Escenario: Contraste en los cinco temas
- Dada la lista declarada de pares de color de cada tema
- Cuando se calcula la relación de contraste WCAG
- Entonces todos los pares de texto normal dan al menos 4,5:1 y los de texto grande, bordes de controles y elementos gráficos al menos 3:1, en los cinco temas
