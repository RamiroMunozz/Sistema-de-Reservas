# Delta spec: administracion (cambio `perfil-usuario`)

La barra de navegación ofrece "Mi Perfil", el acceso al perfil propio, en el lugar del nombre del usuario. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

El frontend no tiene pruebas automáticas (`calidad-ci`): los escenarios se verifican en el navegador (guiones).

## MODIFICADO

### ADM-057: Opciones del menú por rol

El panel del menú (ADM-056) DEBE ofrecer, en este orden, las opciones que corresponden al rol del usuario, y solo esas. Por encima de `md`, la barra en línea DEBE ofrecer las mismas opciones.

- Sin sesión: "Turnos Disponibles", "Crear cuenta" e "Iniciar Sesión".
- `JUGADOR`: "Turnos Disponibles", "Mis Reservas", "Mi Perfil" (enlace a `/perfil`) y "Cerrar sesión".
- `DUENO`: "Turnos Disponibles", "Mis Reservas", "Panel Canchero" (ADM-009), "Mi Perfil" (enlace a `/perfil`) y "Cerrar sesión"; "Panel Canchero" va entre "Mis Reservas" y "Mi Perfil".
- `SUPER_ADMIN`: "Turnos Disponibles", "Mi Perfil" (enlace a `/perfil`) y "Cerrar sesión", y la barra muestra la marca de la plataforma (NEG-029); NO DEBE ofrecer "Mis Reservas" ni "Panel Canchero".

"Turnos Disponibles" lleva al destino de NEG-032. "Mi Perfil" DEBE ser un texto fijo, igual para los tres roles, y la barra NO DEBE mostrar el nombre ni el apellido del usuario. El enlace DEBE alcanzarse con el teclado; dentro del menú DEBE cerrar el panel al elegirlo y medir al menos 44 px de alto (ADM-056), y en línea NO DEBE provocar desplazamiento horizontal a 768 px. "Cerrar sesión" DEBE cerrar la sesión y cerrar el panel.

Motivo: un texto fijo dice adónde lleva el enlace y no se recorta, y el `SUPER_ADMIN` no tendría otra forma de llegar a él para cambiar su contraseña. Cada rol sigue viendo solo lo que puede usar.
(Previously: en ese lugar iban el nombre y el apellido, como texto sin enlace, y el `SUPER_ADMIN` no los tenía en sus opciones.)

El escenario "SUPER_ADMIN" se reemplaza porque sus opciones ahora incluyen "Mi Perfil"; "Jugador" y "Dueño" se ajustan porque "Mi Perfil" reemplaza al nombre.

#### Escenario: Visitante
- Dado un visitante sin sesión por debajo de `md`
- Cuando abre el panel
- Entonces ve "Turnos Disponibles", "Crear cuenta" e "Iniciar Sesión", y ninguna otra opción

#### Escenario: Jugador
- Dado un jugador por debajo de `md`
- Cuando abre el panel
- Entonces ve "Turnos Disponibles", "Mis Reservas", "Mi Perfil" y "Cerrar sesión", y no ve "Panel Canchero"

#### Escenario: Dueño
- Dado un dueño por debajo de `md`
- Cuando abre el panel
- Entonces ve, en este orden, "Turnos Disponibles", "Mis Reservas", "Panel Canchero", "Mi Perfil" y "Cerrar sesión"

#### Escenario: SUPER_ADMIN
- Dado un `SUPER_ADMIN` por debajo de `md`
- Cuando abre el panel
- Entonces la barra muestra "ReservaCanchas" y el panel ofrece, en este orden, "Turnos Disponibles", "Mi Perfil" y "Cerrar sesión", sin "Mis Reservas" ni "Panel Canchero"

#### Escenario: Cerrar sesión desde el menú
- Dado un jugador con el panel abierto
- Cuando elige "Cerrar sesión"
- Entonces se cierra la sesión, el panel se cierra y la barra pasa a las opciones de un visitante

#### Escenario: Ir al perfil desde el menú
- Dado un usuario de cualquiera de los tres roles con el panel abierto
- Cuando elige "Mi Perfil"
- Entonces se navega a `/perfil` y el panel se cierra

#### Escenario: Ir al perfil desde la barra en línea
- Dado un usuario de cualquiera de los tres roles a 768 px o a 1280 px
- Cuando activa "Mi Perfil" con el teclado o con el puntero
- Entonces se navega a `/perfil`

#### Escenario: Nombre largo
- Dado un dueño con nombre y apellido largos, a 768 px y por debajo de `md`
- Cuando se muestra la barra
- Entonces ve "Mi Perfil" completo, sin su nombre ni su apellido, y no hay desplazamiento horizontal de la página
