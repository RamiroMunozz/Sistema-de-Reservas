# Delta spec: administracion (cambio `deporte-libre-canchas`)

El historial de reservas del panel muestra el deporte con su rótulo legible (CAN-023). Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`. ADM-007 no cambia de texto (`sport` devuelve el deporte normalizado) y ADM-060 tampoco.

El frontend no tiene pruebas automáticas (`calidad-ci`): los escenarios se verifican en el navegador (guiones), salvo los de contraste, que se verifican además con el script de contraste.

## MODIFICADO

### ADM-013: Historial de reservas del panel

La pestaña "Todas las Reservas" DEBE pedir `GET /bookings/admin/all` al activarse y listar cada reserva con el nombre de la cancha, el estado, la fecha y la hora de inicio en UTC, el rótulo legible del deporte (CAN-023), el usuario (nombre completo o correo) y el precio formateado `es-AR`. El estado DEBE mostrarse con su etiqueta en español: `PENDING` "Pendiente", `CONFIRMED` "Confirmada", `CANCELLED` "Cancelada", `COMPLETED` "Jugada" y `EXPIRED` "Vencida", con un color de estado propio del tema vigente (aviso para `PENDING`, éxito para `CONFIRMED`, error para `CANCELLED`, información para `COMPLETED` y neutro para `EXPIRED`), presentado según ADM-060. Cada reserva del historial DEBE mostrarse en una tarjeta con el fondo y el borde de su estado. Cada tema (ADM-059) DEBE definir ambos como valores opacos para los cinco estados: los de `PENDING`, `CONFIRMED` y `COMPLETED` son los de la tarjeta de la grilla (ADM-063), los de `CANCELLED` son del matiz de error y los de `EXPIRED`, del neutro. En los cinco temas, todos los textos de la tarjeta (datos, palabra de estado, insignias, precio y botones) DEBEN contrastar al menos 4,5:1 contra su fondo en reposo, salvo el texto de un botón con fondo propio, que contrasta contra ese fondo; el borde de la tarjeta, al menos 3:1 contra la superficie que la rodea, y los bordes de sus botones, al menos 3:1 contra el fondo de la tarjeta. La disposición y las acciones de la fila no cambian, y sus textos tampoco, salvo las etiquetas de pago.

Junto al estado, en la primera línea de la tarjeta, DEBE mostrarse una etiqueta rellena por cada situación de pago de la reserva:

| Etiqueta | Reservas que la muestran | Color |
|---|---|---|
| "Pagada" | `CONFIRMED` o `COMPLETED` con `saldoPendiente` 0 | Turquesa |
| "Con saldo" | `CONFIRMED` o `COMPLETED` con `saldoPendiente` mayor que 0 | Amarillo |
| "Devolución pendiente" | `refundDue` no nulo, en cualquier estado | Violeta |

Las etiquetas salen de la misma regla que el filtro por pago (ADM-064): una tarjeta figura con una opción de pago elegida si y solo si muestra la etiqueta de esa opción. Una reserva puede mostrar dos; una `PENDING`, `CANCELLED` o `EXPIRED` sin devolución no muestra ninguna. Solo la etiqueta lleva el color del pago: la tarjeta conserva el de su estado. Cada tema DEBE definir el fondo, el texto y el borde de cada una como valores opacos, de matices distintos de los de los estados; en los cinco temas, el texto DEBE contrastar al menos 4,5:1 contra el fondo de la etiqueta, y su borde, al menos 3:1 contra el fondo de la página y contra el de las cinco tarjetas de estado. Cuando no entran en una línea, la primera línea DEBE partirse sin desborde horizontal. "Devolución pendiente" reemplaza en la primera línea al rótulo de reembolso de la reserva (ADM-017). Las etiquetas de pago no se muestran en la "Grilla del Día", en la ventana de detalle, en "Mis reservas" ni en la página de la reserva de invitado.

Las mismas etiquetas de estado rigen en el estado de la ventana de detalle de la grilla (ADM-045), y los mismos colores en "Mis reservas" (RES-021) y en la página de la reserva de invitado. La interfaz NO DEBE mostrar "Completada". El historial no lista bloqueos de turnos (ADM-008); los estados mostrados siguen siendo los cinco anteriores. La devolución pendiente y sus motivos se rigen por ADM-017. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED`.

La pestaña DEBE ofrecer un filtro con tres modos: "Todas" (modo inicial, sin parámetros, con el listado completo), "Día" (con el campo de fecha de ADM-034, inicialmente el día actual del negocio) y "Mes" (con el selector de mes de ADM-031, inicialmente el mes actual del negocio, sin mes máximo). En los modos "Día" y "Mes" DEBE pedir el listado con `?date=` o `?month=` (ADM-008) y volver a pedirlo al cambiar la fecha o el mes; el filtro es por la fecha del turno y no por la de creación.

La pestaña DEBE ofrecer además un selector de cancha, de selección única, junto al filtro. Su opción inicial y por defecto es "Todas las canchas", que no envía `courtId`. DEBE ofrecer todas las canchas del negocio, activas e inactivas (las inactivas con el rótulo "(inactiva)" junto al nombre), y, cuando el negocio tiene más de un complejo, el nombre del complejo en el rótulo de cada cancha. Al elegir una cancha DEBE volver a pedir el listado con `?courtId=` (ADM-008) y combinarlo con el modo vigente: con "Todas" pide solo `?courtId=`, con "Día" agrega `date=` y con "Mes" agrega `month=`. La cancha elegida se conserva al cambiar entre los modos "Todas", "Día" y "Mes" y al cambiar la fecha o el mes, y se vuelve a pedir el listado al cambiar la cancha. Si no se pudo cargar la lista de canchas, el selector DEBE informarlo con el aviso "No se pudieron cargar las canchas." en vez de quedar vacío sin explicación, conservando la opción "Todas las canchas", y el historial DEBE seguir funcionando sin el filtro por cancha. Las filas siguen siendo filas, con las mismas columnas. Los filtros por estado y por pago se rigen por ADM-064.

Si el servidor no devuelve reservas DEBE mostrar un mensaje según el modo y la cancha. Con "Todas las canchas": "No hay reservas registradas en el sistema." en "Todas", "No hay reservas para este día." en "Día" y "No hay reservas para este mes." en "Mes". Con una cancha elegida, el mensaje DEBE nombrarla: "No hay reservas registradas para <cancha>." en "Todas", "No hay reservas de <cancha> para este día." en "Día" y "No hay reservas de <cancha> para este mes." en "Mes".

Si falla el pedido de `GET /bookings/admin/all` (error de servidor, o el 404 de una cancha que ya no existe), la lista DEBE mostrar el aviso "No se pudieron cargar las reservas." y NO DEBE seguir mostrando las reservas del filtro anterior, para que no parezcan las del filtro nuevo. El aviso se quita al iniciar un pedido nuevo, y al volver a cambiar el filtro (modo, fecha, mes o cancha) el listado se vuelve a pedir.

Motivo: con el deporte como texto libre normalizado, el historial debe mostrar su rótulo y no el valor guardado.
(Previously: se mostraba "el deporte", sin precisar su forma, y se veía el valor interno.)

#### Escenario: Listado con reservas

- Dado un administrador con reservas en su negocio en distintos estados
- Cuando abre la pestaña "Todas las Reservas"
- Entonces se listan con su estado y solo las `PENDING` y `CONFIRMED` tienen el botón "Cancelar"

#### Escenario: Rótulo del deporte

- Dadas reservas de canchas con los deportes `pádel`, `fútbol 8` y `hockey`
- Cuando se muestra el historial
- Entonces figuran "Pádel", "Fútbol 8" y "Hockey"

#### Escenario: Estados en español

- Dadas reservas `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED` y `EXPIRED`
- Cuando se muestra el historial
- Entonces figuran como "Pendiente", "Confirmada", "Cancelada", "Jugada" y "Vencida", y ninguna muestra el valor en inglés ni "Completada"

#### Escenario: Color por estado

- Dadas una reserva `PENDING`, una `CONFIRMED`, una `CANCELLED`, una `COMPLETED` y una `EXPIRED`
- Cuando se muestra el historial
- Entonces usan respectivamente aviso, éxito, error, información y neutro, y cada tarjeta tiene el fondo y el borde de su estado (naranja, verde, rojo, azul y gris)

#### Escenario: Mismo color que en la grilla
- Dada una reserva `CONFIRMED` visible en la grilla y en el historial
- Cuando se comparan sus dos tarjetas en el mismo tema
- Entonces tienen el mismo fondo y el mismo borde

#### Escenario: Contraste en las tarjetas del historial
- Dado cada uno de los cinco temas y una reserva de cada estado, con insignias de seña y de reembolso, pagos y acciones
- Cuando se miden los textos y los bordes en reposo
- Entonces los textos dan al menos 4,5:1 y los bordes al menos 3:1

#### Escenario: Etiqueta de pago en la tarjeta
- Dadas una `CONFIRMED` con saldo 0, una `COMPLETED` con saldo $700 y una `PENDING` sin cobros
- Cuando se muestra el historial
- Entonces la primera muestra "Pagada" en turquesa, la segunda "Con saldo" en amarillo y la `PENDING` ninguna etiqueta de pago, y cada tarjeta conserva el color de su estado

#### Escenario: Dos etiquetas de pago
- Dada una `CONFIRMED` con saldo 0 y `refundDue` `REQUIRED`
- Cuando se muestra el historial
- Entonces su tarjeta muestra "Pagada" y "Devolución pendiente", y figura al elegir "Pagadas" y también al elegir "Devolución pendiente"

#### Escenario: Devolución en una cancelada
- Dadas una `CANCELLED` con `refundDue` `AT_DISCRETION` y otra `CANCELLED` sin nada por reembolsar
- Cuando se muestra el historial
- Entonces solo la primera muestra "Devolución pendiente", en violeta sobre su tarjeta roja

#### Escenario: Contraste de las etiquetas
- Dado cada uno de los cinco temas
- Cuando se miden el texto de cada etiqueta contra su fondo y su borde contra la página y las cinco tarjetas
- Entonces el texto da al menos 4,5:1 y el borde al menos 3:1

#### Escenario: Primera línea en pantalla angosta
- Dada una pantalla de 360 px y una reserva de invitado con seña y dos etiquetas de pago
- Cuando se muestra el historial
- Entonces la primera línea se parte en varias y la página no se desplaza en horizontal

#### Escenario: Jugada en las demás pantallas

- Dada una reserva `COMPLETED`
- Cuando se muestra en "Mis reservas", en la página de la reserva de invitado y en la ventana de detalle de la grilla
- Entonces dice "Jugada", y en "Mis reservas" y en la página del invitado su línea de estado es del color de información

#### Escenario: Reserva completada

- Dada una reserva `COMPLETED`
- Cuando se muestra el historial
- Entonces no tiene el botón "Cancelar"

#### Escenario: Sin reservas

- Dado un negocio sin reservas
- Cuando abre la pestaña
- Entonces se muestra "No hay reservas registradas en el sistema."

#### Escenario: Apertura sin filtro

- Dado un administrador con reservas en varios meses
- Cuando abre la pestaña
- Entonces el modo es "Todas", el selector dice "Todas las canchas" y se pide el listado sin parámetros

#### Escenario: Filtro por día

- Dado el modo "Todas"
- Cuando el dueño elige "Día" y una fecha
- Entonces se pide `?date=<fecha>` y se listan solo los turnos de esa fecha

#### Escenario: Filtro por mes con meses futuros

- Dado el modo "Mes"
- Cuando el dueño avanza al mes siguiente al actual
- Entonces se pide `?month=` de ese mes y se listan los turnos futuros de ese mes

#### Escenario: Mensajes vacíos por modo

- Dado un día y un mes sin reservas, con "Todas las canchas"
- Cuando el dueño los consulta en los modos "Día" y "Mes"
- Entonces se muestran "No hay reservas para este día." y "No hay reservas para este mes." respectivamente

#### Escenario: Volver a "Todas"

- Dado el modo "Día" con una fecha elegida y "Todas las canchas"
- Cuando el dueño vuelve a "Todas"
- Entonces se pide el listado sin parámetros

#### Escenario: Opciones del selector de cancha

- Dado un negocio con un complejo, dos canchas activas y una inactiva
- Cuando el dueño abre el selector de cancha
- Entonces ofrece "Todas las canchas" (seleccionada), las dos activas y la inactiva con el rótulo "(inactiva)", sin repetir el nombre del complejo

#### Escenario: Selector con varios complejos

- Dado un negocio con dos complejos, cada uno con canchas
- Cuando el dueño abre el selector de cancha
- Entonces el rótulo de cada cancha incluye el nombre de su complejo

#### Escenario: Filtrar por cancha en el modo "Todas"

- Dado el modo "Todas" con reservas de las canchas 1 y 2
- Cuando el dueño elige la cancha 1
- Entonces se pide `?courtId=<id de la cancha 1>` y se listan solo las reservas de esa cancha

#### Escenario: Cancha combinada con día

- Dado el modo "Día" con una fecha elegida
- Cuando el dueño elige la cancha 1
- Entonces se pide `?date=<fecha>&courtId=<id de la cancha 1>` y se listan solo los turnos de esa cancha en esa fecha

#### Escenario: Cancha combinada con mes

- Dado el modo "Mes" con un mes elegido
- Cuando el dueño elige la cancha 1
- Entonces se pide `?month=<mes>&courtId=<id de la cancha 1>` y se listan solo los turnos de esa cancha en ese mes

#### Escenario: La cancha se conserva al cambiar de modo o de fecha

- Dada la cancha 1 elegida en el modo "Día"
- Cuando el dueño cambia al modo "Mes" y luego avanza al mes siguiente
- Entonces el selector sigue en la cancha 1 y los pedidos incluyen `courtId` de esa cancha

#### Escenario: Volver a "Todas las canchas"

- Dada la cancha 1 elegida
- Cuando el dueño elige "Todas las canchas"
- Entonces se pide el listado sin `courtId`

#### Escenario: Cancha inactiva

- Dada una cancha inactiva con reservas
- Cuando el dueño la elige en el selector
- Entonces se listan sus reservas

#### Escenario: Lista vacía con cancha elegida

- Dada la cancha "Cancha 3" sin reservas en el período filtrado
- Cuando el dueño la elige en los modos "Todas", "Día" y "Mes"
- Entonces se muestran "No hay reservas registradas para Cancha 3.", "No hay reservas de Cancha 3 para este día." y "No hay reservas de Cancha 3 para este mes." respectivamente

#### Escenario: Error al cargar las canchas

- Dado que `GET /admin/complexes` falla
- Cuando el dueño abre "Todas las Reservas"
- Entonces el selector muestra "No se pudieron cargar las canchas." con solo la opción "Todas las canchas" y el historial se muestra sin filtro por cancha

#### Escenario: Falla la carga del historial

- Dado que el pedido de `GET /bookings/admin/all` falla
- Cuando termina
- Entonces la lista muestra "No se pudieron cargar las reservas.", no muestra las reservas del filtro anterior, y al volver a cambiar el filtro se vuelve a pedir
