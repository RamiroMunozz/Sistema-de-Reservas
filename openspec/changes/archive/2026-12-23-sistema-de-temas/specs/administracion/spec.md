# Delta spec: administracion (cambio `sistema-de-temas`)

La aplicación gana cinco temas visuales y un estilo sobrio común. El tema NO lo elige cada visitante: lo elige el dueño (`DUENO`) para su negocio (NEG-034), se guarda en el servidor y lo ven todas las personas en las páginas de ese negocio. Las pantallas que no pertenecen a un negocio usan siempre "Oscuro". El tema es transversal (todas las pantallas), pero se especifica en `administracion`, donde vive el panel del dueño. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`. Los dominios `negocios` (NEG-001, NEG-006, NEG-007 y NEG-034) y `reservas` (RES-021) tienen sus propias deltas. La barra y el menú (ADM-056 y ADM-057) NO cambian: no hay selector de tema.

En esta delta:

- "Tema" es un juego de colores de toda la interfaz. Los cinco temas y sus identificadores son "Oscuro" (`oscuro`), "Claro" (`claro`), "Lino" (`lino`), "Bosque suave" (`bosque-suave`) y "Cacao" (`cacao`). Claro y Lino son temas claros; Oscuro, Bosque suave y Cacao son oscuros.
- "Colores de estado" son los colores que cada tema define para éxito, aviso, error, información, bloqueo, devuelto y neutro.
- "Páginas de un negocio" son la página pública de turnos (`/:slug`, también abierta por una dirección anterior, NEG-005), la página de la reserva de invitado de ese negocio (`/reserva/<código>`) y el panel de su dueño (`/admin`). "Pantallas sin negocio" son el ingreso, el registro, "Mis reservas" (mezcla negocios), la raíz mientras redirige y las pantallas de la plataforma del `SUPER_ADMIN`.
- "Caché del tema" es el último tema conocido de un negocio que el navegador guarda para pintar sin esperar a la API. Es solo un acelerador: nunca es una preferencia de la persona.
- El frontend no tiene pruebas automáticas (`calidad-ci`): los escenarios de interfaz se verifican en el navegador (guiones), salvo los de contraste, que se verifican además con un script que calcula la relación WCAG de una lista declarada de pares por tema. Los escenarios de la API se verifican con pruebas del backend.

## AGREGADO

### ADM-059: Tema visual por negocio

La aplicación DEBE ofrecer exactamente cinco temas, "Oscuro", "Claro", "Lino", "Bosque suave" y "Cacao", y el tema vigente de cada pantalla DEBE aplicarse a todos sus elementos (barra, página, diálogos, menús, gráficos y controles nativos), sin restos de otro tema. Reglas:

- En las páginas de un negocio, el tema vigente DEBE ser el tema de ese negocio (NEG-034), para cualquier persona: visitante, jugador, invitado, dueño o `SUPER_ADMIN`. El tema sigue a la página y no a la persona: un dueño que abre la página pública de otro negocio ve el tema de ese negocio. Una dirección anterior (NEG-005) muestra el tema del negocio vigente. En el panel `/admin`, el tema vigente DEBE ser el del negocio del dueño.
- En las pantallas sin negocio el tema vigente DEBE ser siempre "Oscuro", aunque el último negocio visitado (NEG-030) tenga otro tema. El último negocio visitado solo rige el nombre de la barra.
- "Oscuro" DEBE ser además el tema de respaldo: se aplica mientras no responde la API y no hay caché del tema, ante un negocio inexistente o inactivo (404), ante un error de red o del servidor, con un valor de tema fuera de los cinco identificadores (en la respuesta o en la caché) y cuando el almacenamiento del navegador no se puede leer. Ninguno de esos casos DEBE mostrar un error.
- Ninguna persona que no sea el dueño del negocio DEBE poder cambiar el tema ni ver un control para hacerlo (ADM-061). La barra y el menú no ofrecen selector de tema.
- Cuando el dueño guarda un tema nuevo (ADM-061), las páginas de su negocio DEBEN mostrarlo a todos desde su siguiente carga; las páginas ya abiertas NO necesitan actualizarse en vivo.
- La aplicación NO DEBE elegir ni cambiar el tema según `prefers-color-scheme`.
- El navegador DEBE guardar la caché del tema de los negocios visitados recientemente, con un tope, indexada por la dirección vigente de cada negocio (y la del negocio del panel) únicamente para pintar antes de que responda la API: con caché, el tema conocido DEBE estar aplicado antes del primer pintado, sin mostrar ni un instante otro tema; al responder la API, el tema real DEBE reemplazar al de la caché y actualizarla. Una caché ausente, desconocida o ilegible NO DEBE mostrar un error y equivale a no tener caché.
- Sin caché, la primera visita a un negocio cuyo tema no es "Oscuro" PUEDE mostrar "Oscuro" hasta que responde la API (destello aceptado). La página de la reserva de invitado PUEDE mostrar "Oscuro" hasta que responde la API aunque el navegador tenga en caché el tema de su negocio, porque su código no se usa como clave de caché. Una dirección anterior de un negocio PUEDE mostrar "Oscuro" hasta que redirige a la vigente. Tras un cambio del dueño, una persona con caché PUEDE ver el tema anterior hasta que responde la API.
- Cada tema DEBE declarar su esquema de color (claro u oscuro) para que los controles nativos (campo de fecha, `select` y barras de desplazamiento) coincidan.
- En los cinco temas, el texto normal DEBE tener un contraste de al menos 4,5:1 contra su fondo; el texto grande (24 px o más, o 18,66 px o más en negrita), los bordes que delimitan controles y los elementos gráficos (incluidos los de ADM-042 y las líneas de estado de ADM-060), al menos 3:1. Los controles deshabilitados quedan exceptuados.

Motivo: la paleta única de azul noche y verde neón se veía genérica y con contrastes que hoy fallan; el tema es parte de la imagen de cada negocio, así que lo elige su dueño y lo ven todos sus clientes.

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
- Dado un navegador que visitó antes un negocio con el tema "Cacao"
- Cuando se abren el ingreso, el registro y "Mis reservas", y la raíz mientras redirige
- Entonces todas se muestran en "Oscuro" aunque la barra muestre el nombre del último negocio visitado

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

### ADM-061: Edición del tema del negocio por el dueño

El sistema DEBE permitir a un `DUENO` cambiar el tema de su negocio (NEG-034) con `PATCH /api/v1/admin/tema`. El cuerpo DEBE incluir `tema` con uno de los cinco identificadores (`oscuro`, `claro`, `lino`, `bosque-suave`, `cacao`); NO DEBE aceptar ningún otro valor, ni mayúsculas, espacios u otro tipo. DEBE responder 200 con el tema guardado, y la lectura del tema propio DEBE estar disponible con `GET /api/v1/admin/negocio` (ADM-052). Cualquier otro campo del cuerpo (por ejemplo `nombre`, `slug`, `activo`, `politicaCobro` o un identificador de negocio) NO DEBE tener ningún efecto.

DEBE responder 400 con la lista `errors` (campo `tema`) y sin modificar nada ante un cuerpo sin `tema`, un valor fuera de la lista, vacío o que no sea texto. DEBE exigir token válido y rol `DUENO`: 401 sin token o con token inválido o vencido, y 403 con "No tienes los permisos necesarios para realizar esta acción" a un `JUGADOR` y a un `SUPER_ADMIN`, sin leer ni modificar nada. DEBE actuar siempre sobre el negocio del token: un dueño NO DEBE poder cambiar el tema de otro negocio, aunque el pedido incluya el identificador o el slug de otro negocio; ese dato simplemente no tiene efecto. Guardar el tema NO DEBE modificar el nombre, la dirección ni ninguna otra propiedad del negocio, y enviar el tema vigente no es un conflicto.

Motivo: el tema es un dato del negocio (NEG-034); solo su dueño decide cómo lo ven sus clientes. Va en una ruta propia, como la política de cobro (ADM-023), para no mezclarlo con la edición del nombre y la dirección (ADM-053), que tiene su propia regla de campos.

#### Escenario: Cambio válido
- Dado un dueño con el negocio en "Oscuro"
- Cuando envía `tema` "cacao"
- Entonces responde 200 con "cacao" y la página pública del negocio informa "cacao" (NEG-006)

#### Escenario: Los cinco identificadores
- Dado un dueño autenticado
- Cuando envía, en pedidos distintos, `oscuro`, `claro`, `lino`, `bosque-suave` y `cacao`
- Entonces cada uno responde 200 y queda guardado

#### Escenario: Mismo tema
- Dado un negocio en "claro"
- Cuando su dueño envía `tema` "claro"
- Entonces responde 200 y no hay conflicto

#### Escenario: Valor fuera de la lista
- Dado un dueño autenticado
- Cuando envía `tema` "azul", "Oscuro", "bosque suave", "" o un número
- Entonces responde 400 con `errors` que incluye el campo `tema` y el tema no cambia

#### Escenario: Cuerpo sin tema
- Dado un dueño autenticado
- Cuando envía un cuerpo vacío o solo con `nombre`
- Entonces responde 400 con `errors` y no modifica nada

#### Escenario: Campos ajenos ignorados
- Dado un dueño del negocio A
- Cuando envía `tema` "lino" junto con `nombre`, `slug`, `activo` falso y el identificador del negocio B
- Entonces solo cambia el tema del negocio A; su nombre, su dirección, `activo` y el negocio B no se modifican

#### Escenario: `PATCH /admin/negocio` ignora el tema
- Dado un dueño autenticado
- Cuando envía a `PATCH /api/v1/admin/negocio` `nombre` nuevo y `tema` "claro"
- Entonces cambia solo el nombre y el tema no se modifica (ADM-053)

#### Escenario: Sin token
- Dado un pedido sin `Authorization` o con un token inválido
- Cuando llama a `PATCH /api/v1/admin/tema`
- Entonces responde 401 y no se modifica nada

#### Escenario: Jugador y SUPER_ADMIN
- Dado un token de `JUGADOR` o de `SUPER_ADMIN`
- Cuando llama a `PATCH /api/v1/admin/tema`
- Entonces responde 403 y no se modifica nada

#### Escenario: Solo el propio negocio
- Dados los negocios A y B con sus dueños
- Cuando el dueño de A cambia el tema, incluso enviando el identificador o el slug de B en el cuerpo o en la consulta (la ruta no tiene parámetros)
- Entonces solo cambia el tema de A y el de B queda igual

#### Escenario: Lectura del tema propio
- Dado un dueño cuyo negocio tiene el tema "lino"
- Cuando llama a `GET /api/v1/admin/negocio`
- Entonces la respuesta incluye `tema` "lino" (ADM-052)

### ADM-062: Sección "Tema" del panel

El panel DEBE mostrar, en la pestaña "Canchas", una sección "Tema" junto a "Datos del negocio" (ADM-055) y "Política de cobro" (ADM-024), con los cinco temas por nombre en este orden: "Oscuro", "Claro", "Lino", "Bosque suave" y "Cacao" (sin descripciones ni traducciones), con el tema vigente del negocio (`GET /admin/negocio`, ADM-052) seleccionado, y un botón "Guardar tema" deshabilitado mientras la selección sea igual al tema guardado. NO DEBE mostrarla en las pestañas "Estadísticas", "Grilla del Día", "Todas las Reservas" ni "Mercado Pago", ni a ningún otro rol, ni en ninguna página pública. Elegir una opción NO DEBE cambiar el tema del panel ni el del negocio: solo "Guardar tema" lo hace.

Al guardar, DEBE enviar `PATCH /admin/tema` (ADM-061) solo con `tema`. Con éxito DEBE mostrar una confirmación, el panel DEBE cambiar de inmediato al tema guardado sin recargar la página y la caché del tema del panel DEBE actualizarse. Ante un error del servidor DEBE mostrar el `detail` o `message` recibido, conservar la selección escrita y mantener el tema anterior del panel. La sección NO DEBE modificar la barra, el menú ni el modo "Bloquear turnos" (ADM-048 a ADM-051, que viven en otra pestaña).

Motivo: es el lugar donde el dueño ejerce ADM-061; sigue el patrón de "Política de cobro": elegir y confirmar con un botón explícito.

#### Escenario: Visible solo en "Canchas"
- Dado un dueño en el panel
- Cuando abre la pestaña "Canchas"
- Entonces ve la sección "Tema" con las cinco opciones y el tema actual de su negocio seleccionado; en las otras pestañas no la ve

#### Escenario: Sin cambios
- Dada la sección recién cargada
- Cuando el dueño no cambia la selección
- Entonces "Guardar tema" está deshabilitado

#### Escenario: Elegir no publica
- Dado un negocio en "Oscuro"
- Cuando el dueño elige "Lino" sin guardar
- Entonces el panel sigue en "Oscuro", la página pública sigue en "Oscuro" y "Guardar tema" está habilitado

#### Escenario: Guardar
- Dado un dueño con "Lino" elegido
- Cuando pulsa "Guardar tema"
- Entonces ve la confirmación, el panel pasa a "Lino" sin recargar, y al recargar la página de turnos del negocio un visitante la ve en "Lino"

#### Escenario: Error del servidor
- Dado que `PATCH /admin/tema` falla
- Cuando el dueño pulsa "Guardar tema"
- Entonces ve el mensaje recibido, la selección se conserva y el panel mantiene su tema anterior

#### Escenario: Otros roles
- Dado un jugador o un `SUPER_ADMIN`
- Cuando recorre la aplicación
- Entonces no ve la sección "Tema" en ningún lugar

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

### ADM-052: Consulta del negocio del dueño

El sistema DEBE permitir a un `DUENO` consultar los datos editables de su negocio con `GET /api/v1/admin/negocio`. DEBE responder 200 con el `nombre` vigente, el `slug` vigente, `direccionesAnteriores` (la lista de las direcciones anteriores vigentes del negocio (NEG-025), de la más antigua a la más reciente, vacía si no tiene) y el `tema` vigente del negocio (NEG-034). NO DEBE exponer el identificador interno del negocio, `activo`, los datos del dueño, la política de cobro, el estado de Mercado Pago ni datos de otros negocios.

Motivo: el `user` del inicio de sesión no trae el negocio (el frontend no puede conocer su nombre ni su slug), la sección "Datos del negocio" necesita las direcciones anteriores para avisar cuál se descartaría por el tope de NEG-026, y el panel necesita el tema del negocio para mostrarse en él y precargar la sección "Tema" (ADM-062) sin una consulta nueva.
(Previously: la respuesta traía `nombre`, `slug` y `direccionesAnteriores`, sin el tema.)

#### Escenario: Consulta de un negocio sin cambios de slug
- Dado un dueño cuyo negocio se llama "Cancha Norte" con slug `norte` y nunca cambió de dirección
- Cuando llama a `GET /api/v1/admin/negocio`
- Entonces responde 200 con `nombre` "Cancha Norte", `slug` "norte", `direccionesAnteriores` vacía y `tema` "oscuro"

#### Escenario: Consulta con direcciones anteriores
- Dado un negocio cuyo slug cambió de `a` a `b` y luego a `c`
- Cuando su dueño consulta el negocio
- Entonces responde 200 con `slug` "c" y `direccionesAnteriores` ["a", "b"], en ese orden

#### Escenario: Tema elegido
- Dado un negocio cuyo dueño guardó el tema "lino"
- Cuando su dueño consulta el negocio
- Entonces la respuesta trae `tema` "lino"

#### Escenario: Sin datos internos
- Dado un dueño autenticado
- Cuando consulta el negocio
- Entonces la respuesta no incluye el identificador del negocio, `activo`, datos del dueño ni la política de cobro

## Indicaciones para el archivo

- Requisitos nuevos: ADM-059 (tema visual por negocio), ADM-060 (estilo común), ADM-061 (edición del tema por el dueño) y ADM-062 (sección "Tema" del panel).
- Requisitos modificados (se reemplaza cada bloque completo por el de esta delta): ADM-013, ADM-034, ADM-042 y ADM-052.
- ADM-056 y ADM-057 NO se modifican: quedan como están en la spec vigente (sin selector de tema). La enmienda del 2026-12-22 los retiró de esta delta, junto con la exigencia de 768 px y de una segunda línea de la barra, que existían solo por el selector.
- ADM-053 y ADM-054 no cambian: un `tema` enviado a `PATCH /admin/negocio` ya no tiene efecto por ADM-053.
- ADM-034 no figura en las capacidades modificadas de la propuesta: se agregó porque exigía un aspecto oscuro, incompatible con los temas claros.
- Ajustes de la fase de diseño (2026-12-21): ADM-060 suma las demás insignias con fondo (seña, resumen de cobro del detalle e "Invitado"), fija la línea de estado en 2 px y separa los bordes de controles (borde fuerte, 3:1) de los decorativos.
- Formato: la composición nativa del archivo no acepta los encabezados `### ADM-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO`; usar el puente de formato ya empleado en los archivos anteriores.
