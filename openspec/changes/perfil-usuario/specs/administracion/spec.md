# Delta spec: administracion (cambio `perfil-usuario`)

El nombre del usuario en la barra de navegación pasa a ser el acceso a su perfil. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

El frontend no tiene pruebas automáticas (`calidad-ci`): los escenarios se verifican en el navegador (guiones).

## MODIFICADO

### ADM-057: Opciones del menú por rol

El panel del menú (ADM-056) DEBE ofrecer, en este orden, las opciones que corresponden al rol del usuario, y solo esas. Por encima de `md`, la barra en línea DEBE ofrecer las mismas opciones.

- Sin sesión: "Turnos Disponibles", "Crear cuenta" e "Iniciar Sesión".
- `JUGADOR`: "Turnos Disponibles", "Mis Reservas", su nombre y apellido (enlace a `/perfil`) y "Cerrar sesión".
- `DUENO`: "Turnos Disponibles", "Mis Reservas", "Panel Canchero" (ADM-009), su nombre y apellido (enlace a `/perfil`) y "Cerrar sesión"; "Panel Canchero" va entre "Mis Reservas" y el nombre.
- `SUPER_ADMIN`: "Turnos Disponibles", su nombre y apellido (enlace a `/perfil`) y "Cerrar sesión", y la barra muestra la marca de la plataforma (NEG-029); NO DEBE ofrecer "Mis Reservas" ni "Panel Canchero".

"Turnos Disponibles" lleva al destino de NEG-032. El enlace del nombre DEBE alcanzarse con el teclado; dentro del menú DEBE cerrar el panel al elegirlo y medir al menos 44 px de alto (ADM-056), y en línea NO DEBE provocar desplazamiento horizontal a 768 px ni con nombres largos. "Cerrar sesión" DEBE cerrar la sesión y cerrar el panel.

Motivo: el nombre es el acceso al perfil propio, y el `SUPER_ADMIN` no tendría otra forma de llegar a él para cambiar su contraseña. Cada rol sigue viendo solo lo que puede usar.
(Previously: el nombre y apellido eran texto sin enlace, y el `SUPER_ADMIN` no los tenía en sus opciones.)

El escenario "SUPER_ADMIN" se reemplaza porque sus opciones ahora incluyen el nombre; "Jugador" y "Dueño" se ajustan para decir que el nombre es un enlace.

#### Escenario: Visitante
- Dado un visitante sin sesión por debajo de `md`
- Cuando abre el panel
- Entonces ve "Turnos Disponibles", "Crear cuenta" e "Iniciar Sesión", y ninguna otra opción

#### Escenario: Jugador
- Dado un jugador por debajo de `md`
- Cuando abre el panel
- Entonces ve "Turnos Disponibles", "Mis Reservas", su nombre y apellido como enlace y "Cerrar sesión", y no ve "Panel Canchero"

#### Escenario: Dueño
- Dado un dueño por debajo de `md`
- Cuando abre el panel
- Entonces ve, en este orden, "Turnos Disponibles", "Mis Reservas", "Panel Canchero", su nombre y apellido como enlace y "Cerrar sesión"

#### Escenario: SUPER_ADMIN
- Dado un `SUPER_ADMIN` por debajo de `md`
- Cuando abre el panel
- Entonces la barra muestra "ReservaCanchas" y el panel ofrece, en este orden, "Turnos Disponibles", su nombre y apellido como enlace y "Cerrar sesión", sin "Mis Reservas" ni "Panel Canchero"

#### Escenario: Cerrar sesión desde el menú
- Dado un jugador con el panel abierto
- Cuando elige "Cerrar sesión"
- Entonces se cierra la sesión, el panel se cierra y la barra pasa a las opciones de un visitante

#### Escenario: Ir al perfil desde el menú
- Dado un usuario de cualquiera de los tres roles con el panel abierto
- Cuando elige su nombre
- Entonces se navega a `/perfil` y el panel se cierra

#### Escenario: Ir al perfil desde la barra en línea
- Dado un usuario de cualquiera de los tres roles a 768 px o a 1280 px
- Cuando activa su nombre con el teclado o con el puntero
- Entonces se navega a `/perfil`

#### Escenario: Nombre largo
- Dado un dueño con nombre y apellido largos, a 768 px
- Cuando se muestra la barra
- Entonces no hay desplazamiento horizontal de la página y el enlace del nombre sigue disponible
