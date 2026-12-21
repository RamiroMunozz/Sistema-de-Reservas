# Delta spec: administracion (cambio `sistema-de-temas`)

La aplicación gana cinco temas visuales elegibles por cualquier persona y un estilo sobrio común. El tema es transversal (todas las pantallas), pero se especifica en `administracion`, donde ya viven la barra y el menú (ADM-056 y ADM-057). Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`. El dominio `reservas` tiene su propia delta (RES-021).

En esta delta:

- "Tema" es un juego de colores de toda la interfaz. Los cinco temas y sus identificadores son "Oscuro" (`oscuro`), "Claro" (`claro`), "Lino" (`lino`), "Bosque suave" (`bosque-suave`) y "Cacao" (`cacao`). Claro y Lino son temas claros; Oscuro, Bosque suave y Cacao son oscuros.
- "Colores de estado" son los colores que cada tema define para éxito, aviso, error, información, bloqueo, devuelto y neutro.
- "Por debajo de `md`" es un ancho de ventana menor que 768 px; "por encima" es de 768 px o más.
- El frontend no tiene pruebas automáticas (`calidad-ci`): los escenarios se verifican en el navegador (guiones), salvo los de contraste, que se verifican además con un script que calcula la relación WCAG de una lista declarada de pares por tema.

## AGREGADO

### ADM-059: Tema visual de toda la aplicación

La aplicación DEBE ofrecer exactamente cinco temas, "Oscuro", "Claro", "Lino", "Bosque suave" y "Cacao", y el tema vigente DEBE aplicarse a todas las pantallas y a todos sus elementos (barra, páginas, diálogos, menús, gráficos y controles nativos), sin restos de otro tema. Reglas:

- "Oscuro" DEBE ser el tema por defecto y de respaldo: se aplica sin preferencia guardada, con un valor guardado que no sea uno de los cinco identificadores y cuando el almacenamiento del navegador no se puede leer. Ninguno de esos casos DEBE mostrar un error.
- La aplicación NO DEBE elegir ni cambiar el tema según `prefers-color-scheme`.
- Cualquier persona DEBE poder elegir el tema con el selector "Tema" (ADM-056 y ADM-057), con o sin sesión. La elección DEBE aplicarse de inmediato, sin recargar la página.
- La preferencia DEBE guardarse en el navegador, una sola por navegador: se conserva al recargar, al iniciar o cerrar sesión, y no depende del rol, del usuario ni del negocio. Las otras pestañas abiertas NO necesitan actualizarse hasta recargarse. Si no se puede guardar, el tema elegido DEBE aplicarse igual mientras la página esté abierta, sin mostrar un error.
- El tema elegido DEBE estar aplicado antes del primer pintado: al cargar o recargar NO DEBE verse ni un instante otro tema.
- Cada tema DEBE declarar su esquema de color (claro u oscuro) para que los controles nativos (campo de fecha, `select` y barras de desplazamiento) coincidan.
- En los cinco temas, el texto normal DEBE tener un contraste de al menos 4,5:1 contra su fondo; el texto grande (24 px o más, o 18,66 px o más en negrita), los bordes que delimitan controles y los elementos gráficos (incluidos los de ADM-042 y las líneas de estado de ADM-060), al menos 3:1. Los controles deshabilitados quedan exceptuados.

Motivo: la paleta única de azul noche y verde neón se veía genérica y con contrastes que hoy fallan; el usuario quiere elegir entre temas sobrios y agradables.

#### Escenario: Primera visita
- Dado un navegador sin preferencia guardada
- Cuando se abre la aplicación
- Entonces se muestra el tema "Oscuro" y el selector "Tema" dice "Oscuro"

#### Escenario: Sistema operativo en modo claro
- Dado un navegador sin preferencia guardada y con `prefers-color-scheme: light`
- Cuando se abre la aplicación
- Entonces se muestra el tema "Oscuro"

#### Escenario: Elegir un tema
- Dado el tema "Oscuro" vigente y un formulario con datos ya escritos
- Cuando la persona elige "Lino"
- Entonces toda la pantalla cambia a "Lino" sin recargar la página y los datos escritos se conservan

#### Escenario: La preferencia persiste
- Dada la preferencia "Cacao" elegida
- Cuando se recarga la página, se inicia sesión y luego se cierra
- Entonces el tema sigue siendo "Cacao" en todo momento

#### Escenario: Valor guardado desconocido
- Dado un almacenamiento del navegador con un valor de tema que no es ninguno de los cinco identificadores
- Cuando se abre la aplicación
- Entonces se muestra "Oscuro" y no aparece ningún error

#### Escenario: Almacenamiento inaccesible
- Dado un navegador que impide leer y escribir el almacenamiento local
- Cuando se abre la aplicación y se elige "Claro"
- Entonces primero se muestra "Oscuro", luego "Claro", la aplicación funciona y no aparece ningún error

#### Escenario: Sin parpadeo al cargar
- Dada la preferencia "Claro" guardada
- Cuando se fuerza una recarga
- Entonces desde el primer pintado la página usa "Claro", sin ningún fotograma con el fondo de otro tema

#### Escenario: Controles nativos
- Dado cada uno de los cinco temas
- Cuando se abren el calendario de un campo de fecha y la lista de un `select`
- Entonces su esquema es claro en "Claro" y "Lino" y oscuro en "Oscuro", "Bosque suave" y "Cacao"

#### Escenario: Contraste en los cinco temas
- Dada la lista declarada de pares de color de cada tema
- Cuando se calcula la relación de contraste WCAG
- Entonces todos los pares de texto normal dan al menos 4,5:1 y los de texto grande, bordes de controles y elementos gráficos al menos 3:1, en los cinco temas

### ADM-060: Estilo visual común

La interfaz DEBE presentar los elementos existentes con un estilo sobrio, igual en los cinco temas:

- El estado de la reserva en "Todas las Reservas" (ADM-013), en "Mis reservas" (RES-021) y en la página de la reserva de invitado, y el chip de cobro de la tarjeta de la grilla (ADM-025), DEBEN mostrarse como la palabra o el texto vigente con una línea fina del color de estado que corresponda, sin fondo lleno. El chip de cobro DEBE usar aviso para "Pendiente de pago", información para "Saldo" y "Seña y saldo", y éxito para "Pagada". "Chip" sigue designando el bloque de una línea con el texto del cobro (ADM-025 y ADM-044), no una píldora con fondo.
- Las demás insignias con fondo de color DEBEN pasar a la misma presentación de palabra con línea fina, sin fondo lleno y con el mismo texto: el estado de la seña del historial (aviso para "Seña pendiente", éxito para "Seña pagada" y "Cobrado en el lugar", devuelto para "Seña reembolsada"), el resumen de cobro de la ventana de detalle (ADM-045, con los mismos colores que el chip) y la insignia "Invitado" (neutro).
- La línea de estado DEBE ser una marca vertical de 2 px junto a la palabra. Los demás bordes (tarjetas, tablas, separadores y controles) DEBEN ser de 1 px, salvo el borde propio del bloqueo. NO DEBE haber sombras marcadas ni degradados decorativos; el rayado de la celda "Fuera de horario" es un patrón y se conserva.
- Los bordes que delimitan controles (campos, selectores y botones secundarios y destructivos) DEBEN usar el borde fuerte del tema, con el contraste de ADM-059; los bordes de tarjetas, tablas y separadores son decorativos y PUEDEN usar el borde suave.
- Botones, campos y chips DEBEN tener un radio de 6 px; tarjetas, paneles y ventanas, un radio de 8 px como máximo.
- El botón primario DEBE tener fondo de acento plano; el secundario, superficie y borde; el destructivo, texto y borde de error (un fondo lleno PUEDE usarse solo en la confirmación de una acción destructiva). Una pestaña, un filtro o un modo seleccionado PUEDE usar fondo lleno como marca de selección.
- El bloqueo de turnos DEBE conservar un patrón o borde propio, distinto de la línea de estado, de modo que se distinga de una reserva y de una celda "Libre" sin depender del color (ADM-012).
- El estilo cambia solo color, borde, radio, sombra y peso tipográfico. NO DEBE cambiar la disposición, el orden, la cantidad ni la ubicación de elementos, las dimensiones fijadas por otros requisitos (ADM-044 y ADM-056), los textos, los iconos, los flujos, el foco ni el teclado. La tarjeta de la grilla NO DEBE ganar una línea ni un color por el estado de la reserva.

Motivo: las cajas de color llenas y el redondeo marcado daban un aspecto genérico; una palabra con línea fina informa el estado con menos ruido.

#### Escenario: Estado en el historial
- Dadas reservas `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED` y `EXPIRED`
- Cuando se muestra "Todas las Reservas"
- Entonces cada estado es su etiqueta de ADM-013 con una línea fina de su color y sin fondo lleno

#### Escenario: Estado en la página del invitado
- Dada una reserva de invitado `PENDING`
- Cuando se muestra su página
- Entonces el estado es la misma palabra de antes, con una línea fina del color de aviso y sin fondo lleno

#### Escenario: Chip de cobro
- Dadas tarjetas con "Pendiente de pago", "Seña $300 · Saldo $700" y "Pagada"
- Cuando se muestra la grilla
- Entonces cada chip conserva su texto en una sola línea, con una línea fina de aviso, información y éxito respectivamente, y sin fondo lleno

#### Escenario: Insignias del detalle y del historial
- Dada una reserva de invitado con la seña pagada y un saldo pendiente
- Cuando se muestran su fila en "Todas las Reservas" y su ventana de detalle
- Entonces "Invitado", "Seña pagada" y el resumen de cobro conservan su texto, cada uno con una línea fina de su color (neutro, éxito e información) y sin fondo lleno

#### Escenario: Controles sobrios
- Dado un formulario con un botón primario, uno secundario, uno destructivo y un campo
- Cuando se inspeccionan
- Entonces los cuatro tienen radio de 6 px y borde de a lo sumo 1 px, sin sombra marcada ni degradado, y solo el primario tiene el fondo lleno de acento

#### Escenario: Borde de un campo
- Dado un campo de texto sobre una tarjeta, en cada uno de los cinco temas
- Cuando se mide el contraste de su borde contra el fondo del campo y contra el de la tarjeta
- Entonces ambos dan al menos 3:1

#### Escenario: Bloqueo distinguible en escala de grises
- Dada la grilla en escala de grises con un bloqueo, una reserva y una celda "Libre", en cada uno de los cinco temas
- Cuando se muestra
- Entonces el bloqueo se distingue de ambas por su rótulo "Bloqueado" y su patrón o borde propio

#### Escenario: Sin cambios de disposición
- Dada la grilla con reservas de todas las variantes y la barra a 320, 360 y 412 px
- Cuando se comparan con la versión anterior
- Entonces las filas siguen iguales entre sí (tolerancia de 1 px), las columnas miden al menos 200 px, la barra no desborda y las áreas táctiles no se reducen

## MODIFICADO

### ADM-013: Historial de reservas del panel

La pestaña "Todas las Reservas" DEBE pedir `GET /bookings/admin/all` al activarse y listar cada reserva con el nombre de la cancha, el estado, la fecha y la hora de inicio en UTC, el deporte, el usuario (nombre completo o correo) y el precio formateado `es-AR`. El estado DEBE mostrarse con su etiqueta en español: `PENDING` "Pendiente", `CONFIRMED` "Confirmada", `CANCELLED` "Cancelada", `COMPLETED` "Completada" y `EXPIRED` "Vencida", con un color de estado propio del tema vigente (aviso para `PENDING`, éxito para `CONFIRMED`, error para `CANCELLED` y neutro para `COMPLETED` y `EXPIRED`), presentado según ADM-060. El historial no lista bloqueos de turnos (ADM-008); los estados mostrados siguen siendo los cinco anteriores. Los rótulos de reembolso de la reserva se rigen por ADM-017. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED`.

La pestaña DEBE ofrecer un filtro con tres modos: "Todas" (modo inicial, sin parámetros, con el listado completo), "Día" (con el campo de fecha de ADM-034, inicialmente el día actual del negocio) y "Mes" (con el selector de mes de ADM-031, inicialmente el mes actual del negocio, sin mes máximo). En los modos "Día" y "Mes" DEBE pedir el listado con `?date=` o `?month=` (ADM-008) y volver a pedirlo al cambiar la fecha o el mes; el filtro es por la fecha del turno y no por la de creación.

La pestaña DEBE ofrecer además un selector de cancha, de selección única, junto al filtro. Su opción inicial y por defecto es "Todas las canchas", que no envía `courtId`. DEBE ofrecer todas las canchas del negocio, activas e inactivas (las inactivas con el rótulo "(inactiva)" junto al nombre), y, cuando el negocio tiene más de un complejo, el nombre del complejo en el rótulo de cada cancha. Al elegir una cancha DEBE volver a pedir el listado con `?courtId=` (ADM-008) y combinarlo con el modo vigente: con "Todas" pide solo `?courtId=`, con "Día" agrega `date=` y con "Mes" agrega `month=`. La cancha elegida se conserva al cambiar entre los modos "Todas", "Día" y "Mes" y al cambiar la fecha o el mes, y se vuelve a pedir el listado al cambiar la cancha. Si no se pudo cargar la lista de canchas, el selector DEBE informarlo con el aviso "No se pudieron cargar las canchas." en vez de quedar vacío sin explicación, conservando la opción "Todas las canchas", y el historial DEBE seguir funcionando sin el filtro por cancha. Las filas siguen siendo filas, con las mismas columnas.

Si no hay reservas DEBE mostrar un mensaje según el modo y la cancha. Con "Todas las canchas": "No hay reservas registradas en el sistema." en "Todas", "No hay reservas para este día." en "Día" y "No hay reservas para este mes." en "Mes". Con una cancha elegida, el mensaje DEBE nombrarla: "No hay reservas registradas para <cancha>." en "Todas", "No hay reservas de <cancha> para este día." en "Día" y "No hay reservas de <cancha> para este mes." en "Mes".

Si falla el pedido de `GET /bookings/admin/all` (error de servidor, o el 404 de una cancha que ya no existe), la lista DEBE mostrar el aviso "No se pudieron cargar las reservas." y NO DEBE seguir mostrando las reservas del filtro anterior, para que no parezcan las del filtro nuevo. El aviso se quita al iniciar un pedido nuevo, y al volver a cambiar el filtro (modo, fecha, mes o cancha) el listado se vuelve a pedir.

Motivo: los colores por estado estaban fijados como matices concretos (ámbar, verde, rojo y gris), que no valen para cinco temas.
(Previously: el color por estado se nombraba como ámbar, verde, rojo o gris, y el estado se mostraba como una píldora con fondo.)

#### Escenario: Listado con reservas

- Dado un administrador con reservas en su negocio en distintos estados
- Cuando abre la pestaña "Todas las Reservas"
- Entonces se listan con su estado y solo las `PENDING` y `CONFIRMED` tienen el botón "Cancelar"

#### Escenario: Estados en español

- Dadas reservas `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED` y `EXPIRED`
- Cuando se muestra el historial
- Entonces figuran como "Pendiente", "Confirmada", "Cancelada", "Completada" y "Vencida", y ninguna muestra el valor en inglés

#### Escenario: Color por estado

- Dadas una reserva `PENDING`, una `CONFIRMED` y una `COMPLETED`
- Cuando se muestra el historial
- Entonces la `PENDING` y la `COMPLETED` no se muestran con el color de la confirmada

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

### ADM-042: Accesibilidad de los gráficos

Cada gráfico de ADM-041 DEBE ser una figura con su título y su criterio de fecha como leyenda. El dibujo DEBE tener rol de imagen y un nombre accesible que apunte a un resumen textual generado con los datos (por ejemplo, "Ingreso neto máximo: $25.000 el lunes 7 de diciembre. Total del mes: $120.000."), y cada barra o columna DEBE tener un texto con su valor. Cada gráfico DEBE ofrecer, accesible por teclado, un control "Ver datos en tabla" que despliega una tabla real (con título y encabezados de columna y fila asociados) con los mismos datos que el dibujo, incluidos todos los días del mes.

La información NO DEBE transmitirse solo con el color: DEBE haber una leyenda con texto y valores, un orden fijo de apilado, las devoluciones bajo el eje y con signo, y el día elegido resaltado con borde y etiqueta. Los colores de los elementos gráficos DEBEN tener un contraste de al menos 3:1 contra el fondo del panel en los cinco temas (ADM-059). Las animaciones, si las hay, DEBEN respetar `prefers-reduced-motion`. La disposición DEBE ser adaptable: las tarjetas en 1, 2 y 4 columnas según el ancho, los gráficos en 1 columna y en 2 desde el ancho grande, y sin desplazamiento horizontal de la página, salvo dentro de la tabla alternativa.

Motivo: un gráfico solo visual excluye a quienes usan lectores de pantalla o no distinguen colores; la tabla y el resumen garantizan que todos lean los mismos datos. El contraste pasa a ser obligatorio porque ahora se verifica con un script en cada tema.
(Previously: el contraste de 3:1 era una recomendación (DEBERÍA) sobre un único tema.)

#### Escenario: Nombre accesible
- Dado un gráfico mostrado
- Cuando se inspecciona su árbol de accesibilidad
- Entonces el dibujo tiene rol de imagen y su nombre incluye el resumen textual con el valor máximo y el total

#### Escenario: Tabla alternativa
- Dado el gráfico "Ingresos por día"
- Cuando el dueño activa "Ver datos en tabla" con el teclado
- Entonces se despliega una tabla con una fila por cada día del mes y las columnas "En línea", "En el lugar", "Devuelto" y "Neto"

#### Escenario: Valor de cada barra
- Dada una columna del gráfico "Horarios con más demanda"
- Cuando el dueño la apunta o la recorre con el lector de pantalla
- Entonces se informa su hora y su cantidad de turnos

#### Escenario: No solo color
- Dado el gráfico "Turnos por estado"
- Cuando se ve en escala de grises
- Entonces cada parte se distingue por su leyenda con texto y su cantidad

#### Escenario: Contraste en cada tema
- Dado cada uno de los cinco temas
- Cuando se mide cada color de los elementos gráficos contra el fondo del panel
- Entonces todos dan al menos 3:1

#### Escenario: Movimiento reducido
- Dado un navegador con `prefers-reduced-motion` activado
- Cuando se muestran los gráficos y el esqueleto de carga
- Entonces no hay animación

#### Escenario: Pantalla angosta
- Dado un ancho de pantalla de 500 píxeles
- Cuando se muestra la pestaña
- Entonces las tarjetas están en una columna, los gráficos en una columna y la página no se desplaza en horizontal

#### Escenario: Pantalla ancha
- Dado un ancho de pantalla de 1400 píxeles
- Cuando se muestra la pestaña
- Entonces las tarjetas están en cuatro columnas y los gráficos en dos

### ADM-034: Campo de fecha del panel

Los campos de fecha del panel (la fecha de la "Grilla del Día", la de "Todas las Reservas" y la de "Mis reservas" del jugador) DEBEN usar un campo de fecha con el aspecto del tema vigente (ADM-059), con el icono del calendario visible sobre el fondo del campo y un botón con el nombre accesible "Abrir calendario" que abre el selector de fechas del navegador. Si el navegador no puede abrirlo, el botón DEBE llevar el foco al campo. El campo NO DEBE mostrar dos iconos de calendario y DEBE permitir escribir la fecha con el teclado. Cambiar la fecha DEBE conservar el comportamiento del requisito de cada pestaña. En "Mis reservas" solo cambia el campo; su filtro no cambia.

Motivo: el requisito exigía un aspecto oscuro, que contradice los temas claros.
(Previously: el campo debía tener aspecto oscuro, con el icono visible sobre fondo oscuro.)

#### Escenario: Icono visible
- Dado el campo de fecha de la grilla en cada uno de los cinco temas
- Cuando se muestra
- Entonces el icono del calendario se ve y hay un solo icono

#### Escenario: Abrir el calendario
- Dado un navegador que permite abrir el selector desde un botón
- Cuando el dueño pulsa "Abrir calendario"
- Entonces se abre el calendario del navegador

#### Escenario: Navegador sin soporte
- Dado un navegador que no puede abrir el selector desde un botón
- Cuando el dueño pulsa "Abrir calendario"
- Entonces el foco pasa al campo y no se produce ningún error

#### Escenario: Escribir con el teclado
- Dado el campo de fecha de la grilla
- Cuando el dueño escribe una fecha con el teclado
- Entonces la grilla pide la agenda de esa fecha (ADM-012)

### ADM-056: Menú desplegable de la barra de navegación

Por debajo de `md`, la `Navbar` DEBE mostrar en una sola línea solo el nombre (NEG-029) y un botón de menú, y las opciones de ADM-057 DEBEN estar dentro de un panel desplegable; por encima de `md`, DEBE mostrar los enlaces en línea (sin botón de menú) como hasta ahora, junto con el selector "Tema". El botón DEBE tener nombre accesible, `aria-expanded` que refleje si el panel está abierto y `aria-controls` que apunte al panel; el panel NO DEBE usar `role="menu"` (es un patrón de disclosure: una lista de enlaces, botones y el selector "Tema"). El selector "Tema" DEBE ser un selector nativo con el rótulo visible "Tema" y las opciones, en este orden, "Oscuro", "Claro", "Lino", "Bosque suave" y "Cacao", y DEBE mostrar el tema vigente. Comportamiento:

- Al abrir, el foco DEBE pasar al primer elemento del panel.
- `Esc` con el panel abierto DEBE cerrarlo y devolver el foco al botón. Si está desplegada la lista del selector "Tema", ese `Esc` PUEDE cerrar solo la lista.
- Un `pointerdown` fuera del panel y del botón DEBE cerrarlo, sin mover el foco al botón.
- Elegir una opción (enlace o botón del panel) DEBE cerrarlo; un cambio de ruta por cualquier causa también DEBE cerrarlo. Cambiar el valor del selector "Tema" NO DEBE cerrar el panel ni mover el foco.
- Con el panel cerrado, un `Esc` con el foco en el selector "Tema" NO DEBE cancelar la selección de turnos ni salir del modo "Bloquear turnos" (ADM-058).
- `Tab` y `Shift+Tab` DEBEN recorrer las opciones en el orden de ADM-057; el panel NO DEBE atrapar el foco.
- Los elementos del botón y de cada opción, incluido el selector "Tema", DEBEN tener un área táctil de al menos 44 px de alto.
- Cualquier animación del panel DEBE aplicarse solo con la preferencia de movimiento normal (`motion-safe`); con movimiento reducido DEBE abrirse y cerrarse sin animación.
- La barra NO DEBE tener desborde horizontal a 320, 360, 412 y 768 px de ancho, ni con nombres de negocio largos (el nombre se recorta o se acorta sin empujar el botón ni el selector fuera de la pantalla). Por encima de `md`, si las opciones no entran en una línea junto al nombre, las últimas (como mínimo el selector "Tema") PUEDEN pasar a una segunda línea de la barra, en el mismo orden; el nombre conserva un ancho mínimo y no se superpone con las opciones.
- Cambiar el tamaño de la ventana entre por debajo y por encima de `md` NO DEBE dejar el panel abierto ni el estado inconsistente.
- La apertura y el cierre del panel NO DEBEN hacerse con `setState` síncrono en el cuerpo de un efecto (regla de hooks del proyecto).

Motivo: el selector de tema debe estar al alcance de cualquiera, y la barra y el menú fijaban de forma exclusiva su contenido. Dejar el panel abierto al cambiar de tema permite comparar.
(Previously: el panel y la barra no tenían selector de tema, la barra en línea ocupaba siempre una sola línea y la falta de desborde se exigía a 320, 360 y 412 px.)

#### Escenario: Barra por debajo de `md`
- Dado un ancho de 360 px
- Cuando se muestra cualquier pantalla
- Entonces la barra tiene una sola línea con el nombre del negocio y el botón de menú, y los enlaces y el selector "Tema" no están visibles

#### Escenario: Barra por encima de `md`
- Dado un ancho de 1024 px
- Cuando se muestra cualquier pantalla
- Entonces los enlaces y el selector "Tema" están en línea y no hay botón de menú

#### Escenario: Abrir con el teclado
- Dado el botón de menú con el foco
- Cuando se pulsa `Enter` o `Espacio`
- Entonces el panel se abre, `aria-expanded` es verdadero y el foco está en la primera opción

#### Escenario: `Esc` devuelve el foco
- Dado el panel abierto con el foco en una opción
- Cuando se pulsa `Esc`
- Entonces el panel se cierra, `aria-expanded` es falso y el foco vuelve al botón

#### Escenario: Tocar afuera
- Dado el panel abierto
- Cuando se toca o se hace clic fuera del panel y del botón
- Entonces el panel se cierra

#### Escenario: Elegir una opción
- Dado el panel abierto
- Cuando se elige "Mis Reservas"
- Entonces se navega a `/mis-reservas`, el panel se cierra y la página nueva no queda con el panel abierto

#### Escenario: Elegir un tema en el panel
- Dado el panel abierto por debajo de `md`
- Cuando se cambia el selector "Tema" a "Lino"
- Entonces el tema cambia de inmediato, el panel sigue abierto y el foco sigue en el selector

#### Escenario: Cambio de ruta por otra causa
- Dado el panel abierto
- Cuando la ruta cambia (por ejemplo con el botón "Atrás" del navegador)
- Entonces el panel se cierra

#### Escenario: Sin desborde
- Dados los anchos 320, 360 y 412 px y un negocio de nombre largo
- Cuando se muestra la barra
- Entonces no hay desplazamiento horizontal de la página y el botón de menú está visible

#### Escenario: Sin desborde en `md` con el dueño
- Dado un ancho de 768 px, un `DUENO` con nombre y apellido y un negocio de nombre largo
- Cuando se muestra la barra
- Entonces no hay desplazamiento horizontal de la página y todas las opciones de ADM-057, incluido el selector "Tema", están visibles en su orden, en una o dos líneas, sin superponerse con el nombre del negocio

#### Escenario: `Esc` en el selector con el modo activo
- Dado el modo "Bloquear turnos" activo con turnos seleccionados, un ancho de 1280 px y el foco en el selector "Tema"
- Cuando se pulsa `Esc`
- Entonces la selección de turnos y el modo siguen intactos

#### Escenario: Áreas táctiles
- Dado el panel abierto en un teléfono
- Cuando se miden el botón, cada opción y el selector "Tema"
- Entonces cada uno mide al menos 44 px de alto

#### Escenario: Movimiento reducido
- Dada la preferencia de movimiento reducido
- Cuando se abre y se cierra el panel
- Entonces no hay animación

#### Escenario: Cambio de tamaño con el panel abierto
- Dado el panel abierto a 400 px
- Cuando la ventana pasa a 900 px y vuelve a 400 px
- Entonces a 900 px se ven los enlaces en línea y al volver a 400 px el panel está cerrado

### ADM-057: Opciones del menú por rol

El panel del menú (ADM-056) DEBE ofrecer, en este orden, las opciones que corresponden al rol del usuario, y solo esas. Por encima de `md`, la barra en línea DEBE ofrecer las mismas opciones.

- Sin sesión: "Turnos Disponibles", "Crear cuenta", "Iniciar Sesión" y el selector "Tema".
- `JUGADOR`: "Turnos Disponibles", "Mis Reservas", su nombre y apellido (texto, no enlace), "Cerrar sesión" y el selector "Tema".
- `DUENO`: "Turnos Disponibles", "Mis Reservas", "Panel Canchero" (ADM-009), su nombre y apellido (texto, no enlace), "Cerrar sesión" y el selector "Tema"; "Panel Canchero" va entre "Mis Reservas" y el nombre.
- `SUPER_ADMIN`: "Turnos Disponibles", "Cerrar sesión" y el selector "Tema", y la barra muestra la marca de la plataforma (NEG-029); NO DEBE ofrecer "Mis Reservas" ni "Panel Canchero".

El selector "Tema" DEBE ser siempre el último elemento. "Turnos Disponibles" lleva al destino de NEG-032. "Cerrar sesión" DEBE cerrar la sesión y cerrar el panel.

Motivo: cada rol ve en el celular solo lo que puede usar; el `SUPER_ADMIN` no pertenece a ningún negocio ni reserva (NEG-009); el tema lo puede elegir cualquiera.
(Previously: las listas por rol no incluían el selector "Tema".)

#### Escenario: Visitante
- Dado un visitante sin sesión por debajo de `md`
- Cuando abre el panel
- Entonces ve "Turnos Disponibles", "Crear cuenta", "Iniciar Sesión" y el selector "Tema", y ninguna otra opción

#### Escenario: Jugador
- Dado un jugador por debajo de `md`
- Cuando abre el panel
- Entonces ve "Turnos Disponibles", "Mis Reservas", su nombre y apellido, "Cerrar sesión" y el selector "Tema", y no ve "Panel Canchero"

#### Escenario: Dueño
- Dado un dueño por debajo de `md`
- Cuando abre el panel
- Entonces ve, en este orden, "Turnos Disponibles", "Mis Reservas", "Panel Canchero", su nombre y apellido, "Cerrar sesión" y el selector "Tema"

#### Escenario: SUPER_ADMIN
- Dado un `SUPER_ADMIN` por debajo de `md`
- Cuando abre el panel
- Entonces la barra muestra "ReservaCanchas" y el panel ofrece "Turnos Disponibles", "Cerrar sesión" y el selector "Tema", sin "Mis Reservas" ni "Panel Canchero"

#### Escenario: Cerrar sesión desde el menú
- Dado un jugador con el panel abierto
- Cuando elige "Cerrar sesión"
- Entonces se cierra la sesión, el panel se cierra y la barra pasa a las opciones de un visitante

## Indicaciones para el archivo

- Requisitos nuevos: ADM-059 y ADM-060.
- Requisitos modificados (se reemplaza cada bloque completo por el de esta delta): ADM-013, ADM-034, ADM-042, ADM-056 y ADM-057.
- ADM-034 no figura en las capacidades modificadas de la propuesta: se agregó porque exigía un aspecto oscuro, incompatible con los temas claros.
- Ajustes de la fase de diseño (2026-12-21): ADM-060 suma las demás insignias con fondo (seña, resumen de cobro del detalle e "Invitado"), fija la línea de estado en 2 px y separa los bordes de controles (borde fuerte, 3:1) de los decorativos; ADM-056 admite una segunda línea de la barra por encima de `md` (a 768 px con el dueño las opciones no entran en una) y protege el modo "Bloquear turnos" del `Esc` sobre el selector "Tema".
- Formato: la composición nativa del archivo no acepta los encabezados `### ADM-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO`; usar el puente de formato ya empleado en los archivos anteriores.
