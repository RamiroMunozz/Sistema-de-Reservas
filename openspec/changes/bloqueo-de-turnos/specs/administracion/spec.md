# Delta spec: administracion (cambio `bloqueo-de-turnos`)

El dueño bloquea turnos directamente en la "Grilla del Día": activa el modo "Bloquear turnos", selecciona un rectángulo de celdas "Libre" (arrastrando o con el teclado), completa una barra flotante con nota opcional y repetición, y confirma; libera un turno o lo que resta de una serie desde la ventana de detalle de la celda "Bloqueado". No hay sección aparte ni listado de bloqueos. El bloqueo no suma ni resta en las métricas, la recaudación, la ocupación ni los topes. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`. Los dominios `reservas` (pedido, vista previa, creación, liberación y exclusión de listados, RES-041 a RES-045) y `canchas` (disponibilidad y aviso de horario) tienen sus propias deltas; `pagos`, `autenticacion` y `negocios` no cambian.

En esta delta:

- "Bloqueo" es una reserva con estado `BLOCKED` (RES-041 a RES-045). La "agenda" es `GET /bookings/admin/daily` (RES-013), que lo incluye con `nota` y `serieId`. "Celda" es la de una cancha en una fila de la grilla (ADM-012).
- "Turno futuro" es el que todavía no empezó según el ahora del negocio (RES-004). Las horas se muestran en UTC, igual que el resto del panel (regla de tiempo de `AGENTS.md`).
- "Modo" es el modo "Bloquear turnos" (ADM-048). "Selección" es el rectángulo de celdas elegido (ADM-049).
- Los textos de los botones, avisos y rótulos de esta delta son los vigentes para el cambio; el diseño puede ajustar un detalle visual sin cambiar el comportamiento descrito.

| Requisito | Tramo |
|---|---|
| ADM-004, ADM-005, ADM-037 (los bloqueos no cuentan en métricas ni en ocupación) | T2a |
| ADM-012 (celda "Bloqueado" y precedencia) y ADM-051 (detalle y liberación) | T4 |
| ADM-048 y ADM-049 (modo y selección por clic y teclado) | T5a1 |
| ADM-049 (arrastre, captura del puntero y desplazamiento automático) | T5a2 |
| ADM-050 (barra flotante) | T5b |
| ADM-047 (aviso de bloqueos fuera del nuevo horario) | T2b (backend) y T5b (aviso del editor) |

## AGREGADO

### ADM-048: Modo "Bloquear turnos" de la grilla del día

La pestaña "Grilla del Día" DEBE ofrecer un botón "Bloquear turnos" junto a "Cargar Turno Manual" que activa y desactiva el modo "Bloquear turnos". El botón DEBE indicar su estado de forma accesible (`aria-pressed` verdadero con el modo activo) y, con el modo activo, DEBE verse distinto del inactivo sin depender solo del color. Con el modo activo DEBE mostrarse una indicación de uso: "Elige turnos libres: arrastra sobre la grilla o haz clic en el inicio y luego en el final.". El modo es un estado del panel y NO persiste: se desactiva al cambiar de pestaña, al cambiar la fecha de la grilla y al recargar la página. También se desactiva al pulsar de nuevo el botón y con la tecla `Esc` cuando no hay una selección en curso (con una selección en curso, `Esc` solo la cancela, ADM-049).

**Fuera del modo, la grilla DEBE comportarse exactamente como antes del cambio** (ADM-012, ADM-044, ADM-045): tarjetas, acciones, ventana de detalle de la reserva, desplazamiento en dos ejes y encabezados fijos NO DEBEN cambiar, no DEBE haber manejadores de selección activos y el desplazamiento táctil nativo de la grilla DEBE conservarse. La única diferencia fuera del modo es la celda "Bloqueado" (ADM-012) y su detalle (ADM-051).

**Dentro del modo**, la grilla sigue siendo la misma tabla con las mismas filas y celdas, y DEBE conservar sus encabezados fijos y su desplazamiento en dos ejes por rueda, barras y teclado. Las tarjetas de reserva y las celdas que no son "Libre" ("En curso", "Fuera de horario", "No disponible" y "Bloqueado") NO DEBEN abrir detalles ni ejecutar acciones mientras el modo está activo (la grilla es solo de selección); sus acciones vuelven al salir del modo. El arrastre que empieza sobre una celda "Libre" DEBE seleccionar y NO DEBE desplazar la grilla, también en una pantalla táctil; el que empieza en la columna del horario o en el encabezado desplaza (ADM-049). El botón "Cargar Turno Manual" conserva su comportamiento.

Tras confirmar con éxito un bloqueo (ADM-050) la grilla DEBE recargarse con los datos del día y la selección DEBE limpiarse; el modo permanece activo para poder seguir bloqueando.

Motivo: el dueño decidió crear los bloqueos desde la grilla del día, sobre lo que ve (decisión 3, 2026-12-17), sin sección aparte; el modo aísla la selección para que el uso diario de la grilla no cambie.

#### Escenario: Activar el modo
- Dado el dueño en la pestaña "Grilla del Día"
- Cuando pulsa "Bloquear turnos"
- Entonces el botón queda con `aria-pressed` verdadero, se muestra la indicación de uso y las celdas "Libre" pasan a ser seleccionables

#### Escenario: Desactivar con el botón
- Dado el modo activo sin selección
- Cuando el dueño vuelve a pulsar el botón
- Entonces el modo se desactiva y la grilla vuelve a su comportamiento normal

#### Escenario: Escape con selección y sin selección
- Dado el modo activo con una selección en curso
- Cuando el dueño presiona `Esc` una vez y luego otra
- Entonces la primera vez cancela la selección y deja el modo activo, y la segunda desactiva el modo

#### Escenario: Cambio de fecha o de pestaña
- Dado el modo activo con una selección
- Cuando el dueño cambia la fecha de la grilla o cambia de pestaña
- Entonces el modo y la selección se descartan y no se envía ningún pedido

#### Escenario: Fuera del modo nada cambia
- Dado el modo inactivo
- Cuando el dueño toca una celda "Libre", arrastra sobre la grilla o desplaza con el dedo en una pantalla táctil
- Entonces no se inicia ninguna selección, la grilla se desplaza como antes del cambio y las tarjetas y la ventana de detalle de ADM-045 funcionan igual

#### Escenario: Tarjetas inactivas dentro del modo
- Dado el modo activo y una reserva `CONFIRMED` en la grilla
- Cuando el dueño toca la tarjeta o sus botones
- Entonces no se abre el detalle ni se ejecuta ninguna acción, y al salir del modo vuelven a funcionar

#### Escenario: Encabezados fijos dentro del modo
- Dado el modo activo en una grilla con más filas y columnas de las que caben
- Cuando el dueño se desplaza con la rueda, las barras o el teclado
- Entonces el encabezado de canchas y la columna del horario siguen fijos y opacos (ADM-044)

#### Escenario: Selección confirmada
- Dado el modo activo y un bloqueo confirmado con éxito
- Cuando el servidor responde
- Entonces la grilla se recarga mostrando las celdas "Bloqueado", la selección se limpia y el modo sigue activo

### ADM-049: Selección de turnos libres en la grilla

Dentro del modo (ADM-048), el dueño DEBE poder seleccionar un rectángulo de celdas de un solo día: sus filas son las horas de inicio (contiguas, en el orden de la grilla) y sus columnas son canchas contiguas, entre una celda de inicio y una celda de final, inclusive. Solo cuentan las celdas "Libre", cada una con su turno real (CAN-022): las demás celdas incluidas en el rectángulo (con reserva, "En curso", "Fuera de horario", "No disponible", "Bloqueado") NO DEBEN seleccionarse y se omiten sin error. Una celda "Libre" cuyo turno ya empezó según el ahora del negocio NO DEBE ser seleccionable. Un turno pertenece a la selección si su hora de inicio cae en una de las filas del rectángulo. La selección DEBE ser de un solo día, el de la grilla; para otros días se usa la repetición (ADM-050).

La selección DEBE poder hacerse de dos formas, ambas obligatorias:

- **Arrastre.** Presionar sobre una celda "Libre" seleccionable, mover y soltar sobre otra define el rectángulo. El arrastre DEBE usar eventos de puntero con captura del puntero, de modo que siga mientras el puntero esté dentro o fuera de la grilla. Con el ratón, el arrastre sobre la grilla selecciona. En una pantalla táctil, el navegador decide al empezar el toque si desplaza: dentro del modo, un arrastre que empieza sobre una celda "Libre" seleccionable DEBE seleccionar y NO DEBE desplazar la grilla, y un arrastre que empieza en la columna del horario, en el encabezado de canchas o en una celda que no es "Libre" seleccionable DEBE desplazar la grilla como siempre (para desplazar sin salir del modo se arrastra desde esas zonas). Mientras el puntero se mantiene cerca de un borde de la grilla durante el arrastre, la grilla DEBE desplazarse sola en ese sentido, en los dos ejes, a una velocidad que aumenta con la cercanía al borde, y DEBE detenerse al soltar, al salir del borde o al cancelar; el desplazamiento automático NO DEBE activarse fuera de un arrastre. Al soltar, la selección queda completa y se abre la barra flotante (ADM-050).
- **Clic de inicio y clic de final (o Shift+clic), operable con teclado.** Un clic o toque sin arrastre sobre una celda "Libre" fija el inicio; el siguiente clic sobre otra celda "Libre" (o un Shift+clic) fija el final y completa la selección. Entre ambos, el rectángulo DEBE actualizarse al mover el puntero o el foco. Las celdas "Libre" seleccionables DEBEN poder recibir foco, con un nombre accesible que incluya la cancha y la hora (por ejemplo, "Libre, Cancha 1, 20:00 hs"), moverse entre ellas con el teclado y activarse con `Enter` o `Espacio`, con las mismas dos activaciones (inicio y final). Un clic o `Enter` sobre la misma celda de inicio como final selecciona esa sola celda.

Mientras hay una selección o un inicio fijado, las celdas "Libre" incluidas DEBEN resaltarse sin depender solo del color (por ejemplo, con borde y marca) y las celdas del rectángulo omitidas DEBEN verse atenuadas. DEBE anunciarse la cantidad de turnos seleccionados en una región con `aria-live` ("1 turno seleccionado", "N turnos seleccionados"). `Esc` DEBE cancelar la selección o el inicio fijado y el botón "Cancelar" de la barra también (ADM-050). Una nueva selección reemplaza a la anterior. Si el rectángulo no incluye ninguna celda "Libre" seleccionable, NO DEBE abrirse la barra flotante y DEBE mostrarse el aviso "No hay turnos libres en la selección.".

Motivo: el arrastre es el atajo natural con el mouse y el dedo, pero no es accesible; la alternativa por clics y teclado es obligatoria. Un rectángulo mezcla celdas libres y ocupadas, y no se pretende que el dueño las evite una por una.

#### Escenario: Arrastre sobre un rectángulo
- Dado el modo activo y una grilla con dos canchas y cuatro filas de 19:00 a 22:00, con una celda ocupada por una reserva
- Cuando el dueño arrastra desde la celda "Libre" de la cancha 1 a las 19:00 hasta la de la cancha 2 a las 21:00 y suelta
- Entonces quedan seleccionadas las celdas "Libre" del rectángulo (5 de 6), la celda con la reserva queda sin seleccionar y se abre la barra con "Bloquear 5 turnos"

#### Escenario: El arrastre no desplaza la grilla
- Dado el modo activo en una pantalla táctil
- Cuando el dueño empieza el arrastre del dedo sobre una celda "Libre" seleccionable
- Entonces la grilla no se desplaza con el dedo y el rectángulo se actualiza con el arrastre

#### Escenario: Desplazar con el dedo desde la columna de horas
- Dado el modo activo en una pantalla táctil y una grilla con más filas de las que caben
- Cuando el dueño empieza el arrastre del dedo en la columna del horario o en el encabezado de canchas
- Entonces la grilla se desplaza como siempre y no se inicia ninguna selección

#### Escenario: Desplazar con el dedo desde una celda no seleccionable
- Dado el modo activo en una pantalla táctil
- Cuando el dueño empieza el arrastre del dedo sobre una reserva, una celda "En curso" o una "Fuera de horario"
- Entonces la grilla se desplaza como siempre y no se inicia ninguna selección

#### Escenario: Arrastre con el ratón
- Dado el modo activo con el ratón
- Cuando el dueño presiona sobre una celda "Libre", mueve y suelta sobre otra
- Entonces se selecciona el rectángulo y la grilla no se desplaza por el arrastre

#### Escenario: Desplazamiento automático cerca del borde
- Dada una grilla con más filas de las que caben y un arrastre en curso
- Cuando el puntero se mantiene a unos pocos píxeles del borde inferior
- Entonces la grilla se desplaza hacia abajo sola y el rectángulo se extiende; al soltar, o al alejar el puntero del borde, el desplazamiento se detiene

#### Escenario: Desplazamiento automático en horizontal
- Dada una grilla con 12 canchas y un arrastre en curso
- Cuando el puntero se mantiene cerca del borde derecho
- Entonces la grilla se desplaza hacia la derecha mientras dura el arrastre

#### Escenario: Sin desplazamiento fuera de un arrastre
- Dado el modo activo sin arrastre
- Cuando el puntero está cerca de un borde de la grilla
- Entonces la grilla no se desplaza sola

#### Escenario: Clic de inicio y clic de final
- Dado el modo activo
- Cuando el dueño hace clic en una celda "Libre" y luego en otra
- Entonces el rectángulo entre ambas queda seleccionado y se abre la barra flotante

#### Escenario: Shift+clic
- Dado un inicio fijado con un clic
- Cuando el dueño hace Shift+clic en otra celda "Libre"
- Entonces completa la selección

#### Escenario: Solo con el teclado
- Dado el modo activo y el foco en una celda "Libre"
- Cuando el dueño mueve el foco con el teclado, presiona `Enter` en el inicio, mueve el foco al final y presiona `Enter`
- Entonces la selección queda completa, se anuncia la cantidad de turnos y se abre la barra flotante, sin haber usado el mouse

#### Escenario: Cancelar con Esc
- Dado un inicio fijado o una selección completa
- Cuando el dueño presiona `Esc`
- Entonces se descarta la selección y no se envía ningún pedido

#### Escenario: Una sola celda
- Dado el modo activo
- Cuando el dueño hace clic dos veces en la misma celda "Libre"
- Entonces queda seleccionado un solo turno y la barra dice "Bloquear 1 turno"

#### Escenario: Sin turnos libres en el rectángulo
- Dado un rectángulo cuyas celdas son todas reservas, "En curso" o "Fuera de horario"
- Cuando el dueño completa la selección
- Entonces no se abre la barra y se muestra "No hay turnos libres en la selección."

#### Escenario: Celdas que no se seleccionan
- Dado un rectángulo con una celda "Libre", una "Fuera de horario", una "No disponible" (cancha inactiva), una "En curso" y una "Bloqueado"
- Cuando el dueño completa la selección
- Entonces solo la celda "Libre" cuenta y las demás se omiten sin avisar de error

#### Escenario: Turno ya iniciado
- Dado el día de hoy y una celda "Libre" cuyo turno ya empezó según el ahora del negocio
- Cuando el dueño intenta seleccionarla
- Entonces no es seleccionable y no cuenta en la selección

#### Escenario: Selección por filas
- Dada una grilla con una cancha de turnos de 60 minutos y otra de 90 minutos con filas 10:00, 11:00, 11:30, 12:00 y 13:00
- Cuando el dueño selecciona de la fila 11:00 a la 12:00 en ambas canchas
- Entonces cuentan los turnos que empiezan en esas filas (los "Libre" de cada cancha) y se omiten las celdas "Fuera de horario"

#### Escenario: Nueva selección
- Dada una selección completa con la barra abierta
- Cuando el dueño arrastra sobre otro rectángulo
- Entonces la nueva selección reemplaza a la anterior y la barra se actualiza

### ADM-050: Barra flotante de bloqueo

Al completar una selección (ADM-049) con al menos un turno, el panel DEBE mostrar una barra flotante, visible sin desplazar la página y sin ocultar la selección más de lo necesario, también en una pantalla de 375 px de ancho (todas sus partes accesibles). La barra DEBE mostrar: el botón de confirmación con el texto "Bloquear N turnos" ("Bloquear 1 turno" si es uno), un campo "Nota (opcional)" de hasta 200 caracteres con un contador, un selector "Repetición" con las opciones "No repetir" (por defecto), "Cada semana" y "Todos los días", y un botón "Cancelar" que descarta la selección y cierra la barra sin enviar nada. Con "Cada semana" o "Todos los días" DEBE pedir el fin de la repetición, obligatorio: "Hasta una fecha" (con el campo de fecha de ADM-034) o "Cantidad de veces" (entero mayor o igual que 1, que cuenta también la fecha de la grilla). Con "No repetir" NO DEBE mostrar el fin. La barra DEBE tener nombre accesible y el foco DEBE poder llegar a todos sus controles con el teclado.

Con "No repetir", al confirmar DEBE enviar `POST /bookings/admin/bloqueos` (RES-043) con la fecha de la grilla, los turnos seleccionados (cancha y hora de inicio), la nota y sin repetición. Con repetición, antes de poder confirmar DEBE pedir `POST /bookings/admin/bloqueos/vista-previa` (RES-042) con los mismos datos, al completar el fin y al cambiar la selección, la repetición o el fin, y mostrar: "Se bloquearán X turnos." y, si hay omitidos, "No se bloquearán Y turnos porque ya están ocupados o fuera de horario:" seguido de la lista de omitidos con su fecha (dd/mm/aaaa), su hora (HH:MM hs), la cancha y el motivo ("Reserva existente", "Bloqueo existente", "Fuera de horario" o "Ya empezó"). Mientras la vista previa carga, el botón de confirmación DEBE estar deshabilitado; si falla, DEBE mostrar "No se pudo calcular la vista previa." con un botón "Reintentar" y no permitir confirmar. El botón de confirmación DEBE mostrar el X de la vista previa ("Bloquear X turnos") y estar deshabilitado si X es 0. La vista previa se envía sin `nota` (no la necesita) y el cambio de la nota no vuelve a pedirla.

Al confirmar DEBE deshabilitar el botón mientras se envía (sin doble envío) y, con la respuesta correcta, mostrar un resumen visible ("Se bloquearon X turnos." y, si hubo omitidos, "Se omitieron Y turnos ocupados o fuera de horario:" con la misma lista), recargar la grilla del día y limpiar la selección. Si el servidor responde 400 (por ejemplo, el tope de 200 turnos o de 12 meses, RES-041), DEBE mostrar sus mensajes (`detail` o `errors`) en la barra y conservar lo escrito. Ante otro error DEBE mostrar el `detail` o `message` y conservar lo escrito. Cerrar o cancelar la barra sin confirmar NO DEBE enviar el pedido de creación ni modificar ningún dato (la vista previa no escribe).

Motivo: el dueño decidió que la nota, la repetición y la confirmación se hagan en una barra flotante al soltar la selección, con una vista previa de lo ocupado cuando hay repetición, porque las fechas futuras no se ven en la grilla (decisión 3, 2026-12-17).

#### Escenario: Bloquear sin repetición
- Dada una selección de 4 turnos libres
- Cuando el dueño escribe la nota "Torneo", deja "No repetir" y pulsa "Bloquear 4 turnos"
- Entonces se envía `POST /bookings/admin/bloqueos` con la fecha de la grilla, los 4 turnos, la nota y sin repetición, se muestra "Se bloquearon 4 turnos.", la grilla se recarga con 4 celdas "Bloqueado" y la selección se limpia

#### Escenario: Un turno
- Dada una selección de un turno
- Cuando se abre la barra
- Entonces el botón dice "Bloquear 1 turno"

#### Escenario: Repetición semanal con vista previa
- Dada una selección de 2 turnos y el selector en "Cada semana" con "Cantidad de veces" 4
- Cuando el dueño completa el fin
- Entonces se pide la vista previa y la barra muestra "Se bloquearán 7 turnos." y la lista de 1 omitido con su fecha, hora, cancha y motivo "Reserva existente"; el botón dice "Bloquear 7 turnos"

#### Escenario: Repetición sin fin
- Dado el selector en "Cada semana" sin fin elegido
- Cuando se muestra la barra
- Entonces el botón de confirmación está deshabilitado y no se pide la vista previa

#### Escenario: Todos los días hasta una fecha
- Dado el selector en "Todos los días" con "Hasta una fecha" elegida
- Cuando el dueño confirma
- Entonces se envía la creación con `repeticion` de tipo diaria y esa fecha final

#### Escenario: Cambiar la repetición vuelve a pedir la vista previa
- Dada una barra con la vista previa mostrada
- Cuando el dueño cambia "Cantidad de veces" de 4 a 8
- Entonces se vuelve a pedir la vista previa y el botón se deshabilita hasta que responda

#### Escenario: Todo ocupado
- Dada una vista previa con `aBloquear` 0
- Cuando se muestra la barra
- Entonces el botón de confirmación está deshabilitado y se listan los omitidos

#### Escenario: Falla la vista previa
- Dado que `POST /bookings/admin/bloqueos/vista-previa` falla
- Cuando se muestra la barra
- Entonces dice "No se pudo calcular la vista previa." con "Reintentar" y no se puede confirmar

#### Escenario: Turno ocupado entre la vista previa y la confirmación
- Dada una vista previa con 4 turnos a bloquear y un turno ocupado antes de confirmar
- Cuando el dueño confirma y el servidor responde con 3 creados y 1 omitido
- Entonces el resumen dice "Se bloquearon 3 turnos." y lista el omitido

#### Escenario: Tope de turnos
- Dado un pedido que supera 200 turnos
- Cuando el dueño confirma y el servidor responde 400 con "El pedido no puede superar los 200 turnos."
- Entonces la barra muestra ese mensaje, no crea nada y conserva la selección, la nota y la repetición

#### Escenario: Tope de 12 meses
- Dada una repetición que pasa de 12 meses
- Cuando el servidor responde 400 con "El bloqueo no puede extenderse más de 12 meses."
- Entonces la barra muestra ese mensaje y conserva lo escrito

#### Escenario: Nota de 200 caracteres
- Dada la barra abierta
- Cuando el dueño escribe más de 200 caracteres
- Entonces el campo no admite más de 200 y el contador lo indica

#### Escenario: Cancelar la barra
- Dada una barra con nota y repetición escritas
- Cuando el dueño pulsa "Cancelar"
- Entonces se cierra, se descarta la selección y no se envía el pedido de creación

#### Escenario: Sin doble envío
- Dado el pedido de creación en curso
- Cuando el dueño pulsa de nuevo el botón
- Entonces no se envía un segundo pedido

#### Escenario: Pantalla angosta
- Dado un ancho de pantalla de 375 píxeles y una selección completa
- Cuando se muestra la barra
- Entonces el botón de confirmación, la nota, la repetición y "Cancelar" son alcanzables

### ADM-051: Detalle del bloqueo y liberación

Fuera del modo (ADM-048), tocar una celda "Bloqueado" de la grilla (con el mouse, o con `Enter` o `Espacio` estando la celda enfocada, para lo cual la celda DEBE poder recibir foco) DEBE abrir la ventana de detalle del bloqueo. La ventana DEBE ser la misma ventana accesible de la reserva de ADM-045 (diálogo modal con `role="dialog"` y `aria-modal="true"`, foco atrapado, cierre con `Esc` y con un botón "Cerrar", foco devuelto a la celda que la abrió, y cerrar sin acción sin enviar ningún pedido), con el nombre accesible "Detalle del bloqueo de <cancha>". DEBE mostrar: la cancha, la fecha y la hora de inicio y de fin del turno en UTC, la nota completa sin recortar ("Sin nota" si no tiene), y, si el bloqueo es de una serie, la indicación "Parte de una serie". NO DEBE mostrar teléfono, precio, estado de cobro ni acciones de reserva ("Marcar como jugado", "Desmarcar jugado", "Cancelar turno", cobro).

Para un turno futuro DEBE ofrecer "Liberar turno" y, solo si el bloqueo tiene `serieId`, "Liberar esta y las siguientes de la serie", cada una con una confirmación explícita antes de enviar (la de la serie aclara que se liberan esta y las siguientes de la misma cancha y hora; no las anteriores). "Liberar turno" DEBE invocar `DELETE /bookings/admin/bloqueos/:id` y la de la serie `DELETE /bookings/admin/bloqueos/:id/serie` (RES-044). Para un turno que ya empezó, la ventana NO DEBE ofrecer ninguna de las dos acciones y DEBE decir "Este turno ya empezó y no se puede liberar.". Con la respuesta correcta DEBE cerrar la ventana, recargar la grilla y mostrar un aviso visible con la cantidad liberada ("Se liberó 1 turno." o "Se liberaron N turnos."); los turnos liberados vuelven a verse "Libre". Ante un error DEBE mostrar el `detail` o `message` del servidor, conservar la ventana abierta y no cambiar la grilla; si responde 404 (otra sesión ya lo liberó), DEBE cerrar la ventana, mostrar el mensaje del servidor en el aviso de la grilla (el mismo aviso de la liberación correcta) y recargar la grilla. Un bloqueo en una cancha inactiva se puede abrir y liberar igual.

Motivo: sin listado de bloqueos, la liberación se hace donde se ve el bloqueo; "esta y las siguientes" evita liberar una serie turno por turno, y los turnos pasados quedan como registro (P2).

#### Escenario: Abrir el detalle
- Dado un bloqueo futuro con la nota "Torneo" en la grilla
- Cuando el dueño toca la celda "Bloqueado"
- Entonces se abre la ventana con `role="dialog"`, `aria-modal="true"`, la cancha, la fecha, la hora y la nota "Torneo"

#### Escenario: Abrir con el teclado
- Dada una celda "Bloqueado" enfocada con el teclado
- Cuando el dueño presiona `Enter` (o `Espacio`)
- Entonces se abre la ventana de detalle

#### Escenario: Sin nota
- Dado un bloqueo sin nota
- Cuando se abre el detalle
- Entonces muestra "Sin nota"

#### Escenario: Liberar un turno
- Dado un bloqueo futuro y el detalle abierto
- Cuando el dueño pulsa "Liberar turno" y acepta la confirmación
- Entonces se envía `DELETE /bookings/admin/bloqueos/:id`, la ventana se cierra, la grilla se recarga con esa celda "Libre" y se muestra "Se liberó 1 turno."

#### Escenario: Liberar esta y las siguientes
- Dado un bloqueo de una serie semanal con 3 bloqueos futuros de la misma cancha y hora (incluido este)
- Cuando el dueño pulsa "Liberar esta y las siguientes de la serie" y acepta la confirmación
- Entonces se envía `DELETE /bookings/admin/bloqueos/:id/serie`, se muestra "Se liberaron 3 turnos." y los bloqueos anteriores de la serie se conservan

#### Escenario: Sin serie
- Dado un bloqueo creado sin repetición
- Cuando se abre el detalle
- Entonces ofrece "Liberar turno" y no "Liberar esta y las siguientes de la serie", y no muestra "Parte de una serie"

#### Escenario: Cancelar la confirmación
- Dada la confirmación de liberar abierta
- Cuando el dueño la rechaza
- Entonces no se envía ningún pedido y la ventana sigue abierta

#### Escenario: Turno ya iniciado
- Dado un bloqueo cuyo turno ya empezó
- Cuando se abre el detalle
- Entonces dice "Este turno ya empezó y no se puede liberar." y no ofrece ninguna acción de liberar

#### Escenario: Error del servidor
- Dado que el servidor responde un error con un `detail` al liberar
- Cuando el dueño confirma
- Entonces la ventana muestra ese `detail`, sigue abierta y la grilla no cambia

#### Escenario: Ya liberado desde otra sesión
- Dado un bloqueo que otra sesión ya liberó
- Cuando el dueño intenta liberarlo y el servidor responde 404 con "Bloqueo no encontrado."
- Entonces la ventana se cierra, el aviso de la grilla muestra "Bloqueo no encontrado." y la grilla se recarga sin ese bloqueo

#### Escenario: Cerrar sin acción
- Dada la ventana abierta
- Cuando el dueño presiona `Esc` o "Cerrar"
- Entonces no se envía ningún pedido, el foco vuelve a la celda y el bloqueo no cambia

#### Escenario: Bloqueo en cancha inactiva
- Dado un bloqueo futuro en una cancha inactiva con columna "Inactiva"
- Cuando el dueño lo abre y lo libera
- Entonces se libera igual

## MODIFICADO

### ADM-004: Período de las métricas

El sistema DEBE considerar las reservas cuyo `createdAt` (fecha de creación de la reserva, un instante real) cae, según la hora de `America/Argentina/Buenos_Aires`, entre las `00:00:00.000` de `startDate` y las `23:59:59.999` de `endDate`, ambos extremos incluidos. Con el desfase vigente de esa zona (UTC-3), el período de agosto de 2026 va de `2026-08-01T03:00:00.000Z` a `2026-09-01T02:59:59.999Z`. El resultado NO DEBE depender de la zona horaria del servidor. NO DEBE filtrar por la fecha del turno (`startTime`), por la cancha ni por el estado, con dos excepciones: NO DEBE considerar las reservas vencidas, es decir las `EXPIRED` y las `PENDING` con `expiresAt` menor o igual al instante actual, ni los bloqueos de turnos (estado `BLOCKED`, RES-045), que no son reservas. Las reservas vencidas se EXCLUYEN de las métricas: no se cuentan en `totalBookings`, no figuran en `details` y no suman a ningún contador (en particular, NO cuentan en `cancelledCount`), de modo que el resultado es el mismo antes y después de que el barrido las pase a `EXPIRED`. Los bloqueos se EXCLUYEN igual: no se cuentan en `totalBookings`, no figuran en `details` y no suman a ningún contador, tengan la fecha de creación que tengan. Este período por `createdAt` rige para los conteos, el detalle y `totalRevenueARS` de `GET /admin/metrics`; la recaudación por fecha de ingreso del dinero se rige por ADM-026.

Motivo: con límites UTC, las reservas creadas entre las 21:00 y las 24:00 del último día local quedaban en el mes siguiente; la recaudación del panel pasa a imputarse por la fecha de ingreso (ADM-026); y el bloqueo de turnos no es una reserva y no debe contar en las estadísticas (decisión 2).
(Previously: los límites del período eran `startDate` a las `00:00:00.000Z` y `endDate` a las `23:59:59.999Z`, en UTC; no distinguía la recaudación por fecha de ingreso; la única excepción al filtro por estado eran las reservas vencidas.)

#### Escenario: Límite final inclusivo

- Dada una reserva con `createdAt` `2026-09-01T02:59:59.999Z` (23:59:59.999 del 31 de agosto en el negocio)
- Cuando se consulta el período del `2026-08-01` al `2026-08-31`
- Entonces la reserva se cuenta en el período

#### Escenario: Posterior al límite final

- Dada una reserva con `createdAt` `2026-09-01T03:00:00.000Z`
- Cuando se consulta el período de agosto de 2026
- Entonces la reserva no se cuenta, y sí se cuenta en el período de septiembre

#### Escenario: Límite inicial

- Dadas una reserva con `createdAt` `2026-08-01T03:00:00.000Z` y otra con `2026-08-01T02:59:59.999Z`
- Cuando se consulta el período de agosto de 2026
- Entonces se cuenta la primera y no la segunda

#### Escenario: Reserva creada de noche el último día del mes

- Dada una reserva creada a las 22:00 del 31 de agosto en el negocio (`2026-09-01T01:00:00.000Z`)
- Cuando se consulta el período de agosto de 2026
- Entonces la reserva se cuenta en agosto

#### Escenario: Fin de año

- Dada una reserva con `createdAt` `2027-01-01T02:00:00.000Z` (23:00 del 31 de diciembre de 2026 en el negocio)
- Cuando se consulta el período del `2026-12-01` al `2026-12-31`
- Entonces la reserva se cuenta en el período

#### Escenario: Turno futuro creado dentro del período

- Dada una reserva creada el `2026-08-10` para un turno del `2026-09-20`
- Cuando se consulta el período de agosto de 2026
- Entonces la reserva se cuenta, porque se filtra por su fecha de creación y no por la del turno

#### Escenario: Reserva pendiente vencida

- Dada una reserva de invitado `PENDING` con `expiresAt` en el pasado, creada dentro del período, que aún no fue pasada a `EXPIRED` por el barrido
- Cuando se consultan las métricas
- Entonces no se cuenta en `totalBookings` ni figura en `details`

#### Escenario: Reserva EXPIRED

- Dada una reserva `EXPIRED` creada dentro del período
- Cuando se consultan las métricas
- Entonces no se cuenta en `totalBookings`, no figura en `details` y `cancelledCount` no aumenta

#### Escenario: Mismo resultado antes y después del barrido

- Dada una reserva de invitado vencida
- Cuando se consultan las métricas antes y después de que el barrido la pase a `EXPIRED`
- Entonces ambos resultados son idénticos

#### Escenario: Reserva pendiente vigente

- Dada una reserva de invitado `PENDING` con `expiresAt` en el futuro, creada dentro del período
- Cuando se consultan las métricas
- Entonces se cuenta en `totalBookings` pero no en `confirmedCount`, `cancelledCount` ni en la recaudación

#### Escenario: Conteos por creación y recaudación por ingreso
- Dada una reserva creada el 28 de noviembre con la seña pagada el 3 de diciembre
- Cuando se consultan las métricas de noviembre y la recaudación de diciembre
- Entonces la reserva se cuenta en noviembre en los conteos y su seña suma en diciembre en `GET /admin/recaudacion`

#### Escenario: Bloqueos creados dentro del período

- Dados 5 bloqueos creados dentro del período, de turnos de cualquier fecha
- Cuando se consultan las métricas
- Entonces no se cuentan en `totalBookings`, no figuran en `details` y no suman a `confirmedCount`, `cancelledCount` ni `totalRevenueARS`: el resultado es el mismo que sin ellos

#### Escenario: Bloqueos entre reservas

- Dado un período con 2 reservas `CONFIRMED`, 1 `CANCELLED` y 3 bloqueos
- Cuando se consultan las métricas
- Entonces `totalBookings` es 3, `confirmedCount` es 2 y `cancelledCount` es 1

### ADM-005: Resumen de las métricas

El sistema DEBE responder `period` con `from` y `to` iguales a los parámetros recibidos, y `summary` con `totalBookings` (cantidad de reservas del período, de cualquier estado salvo las vencidas y los bloqueos, ADM-004), `confirmedCount` (reservas `CONFIRMED`), `cancelledCount` (reservas `CANCELLED`) y `totalRevenueARS` (calculada según ADM-006). Las reservas `PENDING` y `COMPLETED` cuentan en `totalBookings` pero no en `confirmedCount` ni en `cancelledCount`. Las reservas `EXPIRED` y las `PENDING` vencidas no cuentan en ningún valor, y los bloqueos (estado `BLOCKED`) tampoco. `totalRevenueARS` se conserva en la respuesta por compatibilidad, con el criterio por creación de ADM-006; el panel NO DEBE mostrarlo (la recaudación del panel se rige por ADM-026).

Motivo: `EXPIRED` no es una cancelación y se excluye de las métricas (ADM-004); la recaudación por fecha de ingreso tiene su propio endpoint; y el bloqueo de turnos no es una reserva (decisión 2).
(Previously: no indicaba que el panel dejara de mostrar `totalRevenueARS`; no mencionaba los bloqueos.)

#### Escenario: Conteo por estado
- Dado un período con 2 reservas `CONFIRMED`, 1 `CANCELLED` y 1 `COMPLETED`
- Cuando se consultan las métricas
- Entonces `totalBookings` es 4, `confirmedCount` es 2 y `cancelledCount` es 1

#### Escenario: Reservas vencidas no cuentan
- Dado un período con 2 `CONFIRMED`, 1 `CANCELLED` y 3 `EXPIRED`
- Cuando se consultan las métricas
- Entonces `totalBookings` es 3, `confirmedCount` es 2 y `cancelledCount` es 1

#### Escenario: Período sin reservas
- Dado un período sin reservas creadas
- Cuando se consultan las métricas
- Entonces `summary` tiene los cuatro valores en 0 y `details` es una lista vacía

#### Escenario: Compatibilidad de la respuesta
- Dado un período cualquiera
- Cuando se consultan las métricas
- Entonces `summary` incluye `totalRevenueARS` con el criterio de ADM-006, sin cambios en la forma de la respuesta

#### Escenario: Período con solo bloqueos
- Dado un período con solo bloqueos creados
- Cuando se consultan las métricas
- Entonces `summary` tiene los cuatro valores en 0 y `details` es una lista vacía

### ADM-012: Grilla del día del panel

La pestaña "Grilla del Día" DEBE pedir `GET /bookings/admin/daily?date=<fecha elegida>` (fecha inicial: el día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador) y mostrar una tabla con una columna por cada cancha activa del negocio, más una columna por cada cancha inactiva que tenga alguna reserva no cancelada ni vencida, o algún bloqueo, en la fecha elegida (las que devuelve la agenda, RES-013), y con las filas que se definen más abajo. La columna de una cancha inactiva DEBE rotularse "Inactiva"; una cancha inactiva sin reservas ni bloqueos en esa fecha NO DEBE tener columna. La carga de un turno manual DEBE partir de esa misma fecha inicial y su selector de cancha DEBE ofrecer, y preseleccionar, únicamente canchas activas.

Las filas de la tabla DEBEN ser la unión, sin repetir, de las horas de inicio de los turnos de las canchas con columna en el día calendario elegido (CAN-022: incluidos los turnos de madrugada que provienen del horario del día anterior, y las canchas sin horario cargado, que ofrecen 08:00 a 23:00 con turnos de 60 minutos) y de las horas de inicio de las reservas no canceladas y de los bloqueos del día que devuelve la agenda, ordenadas de forma ascendente por hora de inicio (00:00 primero), con la hora de cada fila como "HH:MM hs". La grilla del día cubre hasta las 24:00: los turnos de un horario que empiezan el día siguiente (por ejemplo, de 00:00 a 01:00 de un viernes que cierra a la 01:00) se muestran en la grilla de ese día siguiente. Una reserva o un bloqueo del día NUNCA DEBE quedar fuera de la grilla: si su hora de inicio no coincide con ningún turno de ninguna cancha (por ejemplo, porque se cambió el horario o la duración después de reservar o de bloquear), igual DEBE tener su fila. Una cancha sin ningún turno ni reserva ni bloqueo ese día y sin otras canchas con turnos produce una grilla sin filas, con un aviso "No hay turnos para este día.".

Cada celda de una cancha en una fila (hora de inicio `t`) DEBE mostrar, en este orden de precedencia: (1) la tarjeta de la reserva de esa cancha, no cancelada y que no sea un bloqueo, cuya hora de inicio en UTC (`getUTCHours()`, `getUTCMinutes()`) coincide con `t`; (2) si no, y si hay un bloqueo (estado `BLOCKED`) de esa cancha cuya hora de inicio en UTC coincide con `t`, la celda "Bloqueado"; (3) si no, y si una reserva o un bloqueo de esa cancha, no cancelados, empezó antes de `t` y termina después de `t`, una celda atenuada "En curso" (sin tarjeta, sin acciones); (4) si no, y la cancha es inactiva, "No disponible"; (5) si no, y la cancha tiene un turno que empieza exactamente en `t`, "Libre"; (6) en cualquier otro caso, una celda atenuada "Fuera de horario". Las reservas `CANCELLED` no cuentan para (1) ni (3).

La reserva DEBE mostrarse como una tarjeta compacta de tamaño fijo (ADM-044) con: el nombre del usuario (`firstName` y `lastName`, o la parte local del correo, o "Cliente"), la marca de invitado cuando corresponde (ADM-016), un único chip de estado de cobro (ADM-025), el precio formateado `es-AR` y, a un clic, las acciones de contacto (ADM-016), "Marcar como jugado" o "Desmarcar jugado" (el mismo botón, en el mismo lugar de la tarjeta, según el estado de la reserva) y "Cancelar turno" (RES-022). Tocar la tarjeta abre el detalle de la reserva (ADM-045). La tarjeta NO DEBE mostrar el teléfono, el medio de cobro, la fecha del cobro ni botones de cobro, que están en el detalle, y NO DEBE mostrar una etiqueta de pago derivada de `paymentMethod`. Las celdas "En curso" y "Fuera de horario" NO DEBEN ofrecer ninguna acción ni abrir el detalle. La operación sobre esas reservas, también en canchas inactivas, y la carga de turnos manuales se rigen por `reservas` (RES-016 y RES-022).

La celda "Bloqueado" DEBE mostrar el rótulo "Bloqueado", la nota del bloqueo recortada en una sola línea con puntos suspensivos si no entra (su texto completo disponible como `title` y en el detalle, ADM-051) y, si el bloqueo tiene `serieId`, un ícono de serie con nombre accesible "Parte de una serie". DEBE distinguirse de una tarjeta de reserva y de las demás celdas sin depender solo del color (por el rótulo, el ícono y un patrón o borde propio). NO DEBE mostrar nombre de usuario, teléfono, precio, chip de cobro ni botones de contacto, de "Marcar como jugado", "Desmarcar jugado", "Cancelar turno" ni de cobro: el bloqueo no es una reserva (RES-045). Fuera del modo "Bloquear turnos" (ADM-048), la celda DEBE poder recibir foco y, al tocarla o con `Enter` o `Espacio`, abrir el detalle del bloqueo (ADM-051). Su alto es el de las demás celdas (ADM-044). El bloqueo de una cancha inactiva se muestra en su columna "Inactiva" igual que una reserva.

La carga de un turno manual DEBE ofrecer en su selector de horario únicamente los turnos de la cancha elegida en la fecha elegida (CAN-022), con el rótulo de su hora de inicio ("HH:MM hs"); si la cancha no tiene turnos ese día, el selector DEBE quedar vacío con "La cancha no tiene turnos este día." y NO DEBE permitir confirmar. DEBE enviar `startTime` y `endTime` del turno elegido tal como los informa su horario (el fin real, no el inicio más una hora). El turno manual se valida igual que cualquier reserva (RES-004): el dueño NO puede cargar turnos fuera del horario de la cancha, ni sobre un turno bloqueado (RES-007).

La tabla DEBE ser simétrica con cualquier cantidad de canchas: todas las columnas de canchas tienen el mismo ancho, con un ancho mínimo por cancha de 200 px, y la columna del horario tiene un ancho fijo. Todas las filas tienen el mismo alto (ADM-044), también las de las celdas "En curso", "Fuera de horario" y "Bloqueado" y las de madrugada. Cuando las columnas no caben en pantalla, la tabla DEBE desplazarse en horizontal y la columna del horario DEBE quedar fija a la izquierda, con fondo propio, durante el desplazamiento; el desplazamiento vertical y el encabezado fijo se rigen por ADM-044. Un nombre de cancha o de usuario más largo que su columna NO DEBE ensanchar la columna: se recorta y el nombre completo de la cancha queda disponible como texto del encabezado. La fecha se elige con el campo de fecha de ADM-034. El modo de selección de turnos para bloquear (ADM-048 a ADM-050) se superpone a esta grilla sin cambiarla fuera de él.

Motivo: la etiqueta "Transferencia" o "Efectivo" no reflejaba el cobro real y mostraba "Efectivo" para Mercado Pago; con muchas canchas las columnas tomaban el ancho de su contenido y la grilla se deformaba; la celda ocupada, sin alto propio, hacía que las filas y las tarjetas vecinas midieran distinto; la grilla era fija (08:00 a 22:00, una fila por hora) y buscaba la reserva por coincidencia exacta de la hora de inicio, por lo que no podía mostrar turnos de otra duración, con minutos o de madrugada, y una reserva fuera de esas horas desaparecía; y el bloqueo de turnos no tenía celda propia: se habría mostrado como una reserva de precio 0.
(Previously: la tabla tenía una fila por cada hora de 08:00 a 22:00 y las celdas eran "Libre" o "No disponible"; el turno manual enviaba un fin de una hora después del inicio; la precedencia de la celda tenía cinco pasos y no había celda "Bloqueado": un bloqueo habría pasado por una reserva.)

#### Escenario: Turno ocupado

- Dada una reserva `CONFIRMED` de una cancha a las 18:00 UTC
- Cuando se muestra la grilla de ese día
- Entonces la celda de esa cancha en la fila "18:00 hs" muestra la tarjeta con su usuario, el chip de estado de cobro y el precio, sin teléfono ni botones de cobro

#### Escenario: Pago por Mercado Pago

- Dada una reserva con el total pagado en línea
- Cuando se muestra la grilla
- Entonces la tarjeta muestra el chip "Pagada", sin la palabra "Efectivo" ni una etiqueta de medio de pago, y su detalle (ADM-045) dice "Mercado Pago" como medio de cobro

#### Escenario: Acciones de la tarjeta

- Dada una reserva `CONFIRMED` en la grilla
- Cuando se muestra la tarjeta
- Entonces ofrece a un clic el botón de contacto (si tiene teléfono y no es del propio dueño), "Marcar como jugado" y "Cancelar turno", y no ofrece "Registrar cobro"

#### Escenario: Mismo lugar para jugado y desmarcar

- Dada una reserva `CONFIRMED` con su tarjeta en la grilla
- Cuando el dueño pulsa "Marcar como jugado" y la reserva pasa a `COMPLETED`
- Entonces "Desmarcar jugado" aparece en el mismo lugar de la tarjeta en que estaba "Marcar como jugado"

#### Escenario: Reserva cancelada

- Dada una reserva `CANCELLED` en ese horario en una cancha activa con un turno que empieza a esa hora
- Cuando se muestra la grilla
- Entonces la celda muestra "Libre"

#### Escenario: Apertura de noche

- Dado el instante real `2030-01-16T01:00:00.000Z` (22:00 del 15 en el negocio)
- Cuando se abre el panel
- Entonces la fecha de la grilla y la del turno manual es `2030-01-15`

#### Escenario: Cancha inactiva con reservas ese día

- Dada una cancha inactiva con una reserva `CONFIRMED` en la fecha elegida
- Cuando se muestra la grilla
- Entonces aparece su columna rotulada "Inactiva" con la reserva y sus acciones habituales

#### Escenario: Hora vacía en una cancha inactiva

- Dada la columna de una cancha inactiva con una reserva a las 18:00 UTC y una fila "19:00 hs" que existe por las otras canchas
- Cuando se muestra la grilla
- Entonces la celda de esa columna en la fila "19:00 hs" muestra "No disponible"

#### Escenario: Cancha inactiva sin reservas ese día

- Dada una cancha inactiva sin reservas ni bloqueos en la fecha elegida, o solo con reservas `CANCELLED` o vencidas
- Cuando se muestra la grilla
- Entonces la cancha no tiene columna

#### Escenario: Cambio de fecha

- Dada una cancha inactiva con reservas un día y sin reservas al siguiente
- Cuando el dueño cambia la fecha de uno al otro
- Entonces la columna aparece solo en el día con reservas

#### Escenario: Turno manual sin canchas inactivas

- Dado un negocio cuya primera cancha está inactiva y que tiene otra activa
- Cuando el dueño abre la carga de un turno manual
- Entonces el selector no ofrece la inactiva y la cancha preseleccionada es una activa

#### Escenario: Desactivación de la cancha preseleccionada

- Dada la cancha preseleccionada para el turno manual
- Cuando el dueño la desactiva y vuelve a abrir la carga manual
- Entonces esa cancha no está seleccionada ni se ofrece

#### Escenario: Muchas canchas

- Dado un negocio con 12 canchas (una inactiva con reservas ese día)
- Cuando se muestra la grilla
- Entonces las 12 columnas de canchas tienen el mismo ancho, no menor de 200 px, y la tabla se desplaza en horizontal

#### Escenario: Pocas canchas

- Dado un negocio con 2 canchas
- Cuando se muestra la grilla en una pantalla ancha
- Entonces las dos columnas se reparten el ancho disponible por igual

#### Escenario: Horario fijo al desplazar

- Dada una grilla con más columnas de las que caben en pantalla
- Cuando el dueño se desplaza hacia la derecha
- Entonces la columna del horario permanece visible y sin transparencia sobre las celdas

#### Escenario: Nombre largo

- Dada una cancha con un nombre más largo que su columna
- Cuando se muestra la grilla
- Entonces el encabezado lo recorta, no ensancha la columna y su texto completo está disponible como título

#### Escenario: Pantalla angosta

- Dado un ancho de pantalla de 375 píxeles
- Cuando se muestra la grilla
- Entonces cada cancha conserva su ancho mínimo y la tabla se desplaza en horizontal

#### Escenario: Canchas sin horario cargado

- Dado un negocio cuyas canchas no tienen filas de horario
- Cuando se muestra la grilla de cualquier día
- Entonces tiene 15 filas, de "08:00 hs" a "22:00 hs", igual que antes del cambio, con "Libre" en las celdas sin reserva

#### Escenario: Filas por unión de turnos de distinta duración

- Dado un negocio con una cancha de turnos de 60 minutos de 10:00 a 13:00 y otra de turnos de 90 minutos de 10:00 a 14:30, y sin reservas
- Cuando se muestra la grilla
- Entonces las filas son 10:00, 11:00, 11:30, 12:00 y 13:00; la primera cancha muestra "Libre" en 10:00, 11:00 y 12:00 y "Fuera de horario" en 11:30 y 13:00; la segunda muestra "Libre" en 10:00, 11:30 y 13:00 y "Fuera de horario" en 11:00 y 12:00

#### Escenario: Celda en curso

- Dada una reserva `CONFIRMED` de la cancha de 90 minutos de 10:00 a 11:30
- Cuando se muestra la grilla del escenario anterior
- Entonces la tarjeta está en la fila "10:00 hs" de esa cancha y su celda en la fila "11:00 hs" se muestra atenuada con "En curso", sin acciones, y las filas conservan el mismo alto

#### Escenario: Reserva fuera del horario actual

- Dada una reserva `CONFIRMED` de las 07:00 a las 08:00 en una cancha cuyo horario actual abre a las 10:00
- Cuando se muestra la grilla de ese día
- Entonces existe la fila "07:00 hs" con la tarjeta de la reserva en esa cancha y la celda "Fuera de horario" en las demás canchas sin turno a esa hora

#### Escenario: Reserva con otra duración

- Dada una reserva `CONFIRMED` de las 10:00 a las 11:30 en una cancha cuyo horario actual tiene turnos de 60 minutos
- Cuando se muestra la grilla
- Entonces la tarjeta figura en la fila "10:00 hs", la celda de las 11:00 de esa cancha dice "En curso" y no se ve "Libre" en un turno ocupado

#### Escenario: Turnos de madrugada en el día siguiente

- Dada una cancha con el viernes de 18:00 a 01:00 y el sábado de 18:00 a 23:00 con turnos de 60 minutos
- Cuando se muestra la grilla del sábado
- Entonces la primera fila es "00:00 hs" con "Libre" en esa cancha, las siguientes son 18:00 a 22:00, y no hay filas entre las 01:00 y las 18:00 salvo que otra cancha o una reserva las genere

#### Escenario: Reserva de madrugada

- Dado el mismo horario y una reserva `CONFIRMED` del sábado de 00:00 a 01:00
- Cuando se muestra la grilla del sábado
- Entonces la fila "00:00 hs" tiene la tarjeta de esa reserva, y la grilla del viernes no la muestra

#### Escenario: El viernes llega hasta las 24:00

- Dado el mismo horario
- Cuando se muestra la grilla del viernes
- Entonces las filas son de 18:00 a 23:00 (más las de otras canchas) y el turno de 00:00 a 01:00 no figura en el viernes

#### Escenario: Mismo alto en filas de madrugada y de celdas especiales

- Dada la grilla del sábado con filas de madrugada, celdas "En curso" y "Fuera de horario"
- Cuando se muestra
- Entonces todas las filas miden lo mismo, con una diferencia máxima de 1 px (ADM-044)

#### Escenario: Sin ningún turno

- Dado un negocio con una sola cancha cerrada el día elegido y sin reservas ni turnos de madrugada
- Cuando se muestra la grilla
- Entonces muestra "No hay turnos para este día." y ninguna fila

#### Escenario: Turno manual con el fin real

- Dada una cancha con turnos de 90 minutos y el turno de 10:00 a 11:30 libre
- Cuando el dueño lo elige en el turno manual y confirma
- Entonces se envía `POST /bookings/admin/create` con `startTime` de las 10:00 y `endTime` de las 11:30 (UTC)

#### Escenario: Horarios del turno manual

- Dada una cancha con horario de 08:30 a 22:30 y turnos de 90 minutos, elegida en el turno manual
- Cuando el dueño abre el selector de horario
- Entonces ofrece solo los 9 turnos de esa cancha ese día, de 08:30 a 20:30

#### Escenario: Turno manual fuera del horario

- Dado un turno manual con un horario que el servidor rechaza con "El turno está fuera del horario de la cancha."
- Cuando el dueño confirma
- Entonces el modal muestra ese mensaje y no se crea la reserva

#### Escenario: Celda bloqueada

- Dado un bloqueo de una cancha a las 20:00 UTC con la nota "Torneo"
- Cuando se muestra la grilla de ese día
- Entonces la celda de esa cancha en la fila "20:00 hs" muestra "Bloqueado" y la nota "Torneo", sin nombre de usuario, precio, chip de cobro, teléfono ni botones de reserva

#### Escenario: Bloqueo de una serie

- Dado un bloqueo con `serieId`
- Cuando se muestra la grilla
- Entonces la celda "Bloqueado" muestra el ícono de serie con el nombre accesible "Parte de una serie"; sin `serieId` no lo muestra

#### Escenario: Bloqueo sin nota

- Dado un bloqueo con `nota` nula
- Cuando se muestra la grilla
- Entonces la celda dice "Bloqueado" y no muestra texto de nota

#### Escenario: Nota larga

- Dado un bloqueo con una nota de 200 caracteres
- Cuando se muestra la grilla
- Entonces la celda recorta la nota en una línea con puntos suspensivos, su texto completo está en el `title` y el alto de la fila no cambia

#### Escenario: Bloqueo distinguible sin color

- Dada la grilla en escala de grises con un bloqueo, una reserva y una celda "Libre"
- Cuando se muestra
- Entonces el bloqueo se distingue de ambas por su rótulo "Bloqueado" y su borde o patrón propio

#### Escenario: Bloqueo sin acciones de reserva

- Dado un bloqueo en la grilla
- Cuando el dueño inspecciona la celda
- Entonces no ofrece "Marcar como jugado", "Desmarcar jugado", "Cancelar turno", contacto ni cobro; solo abre el detalle (ADM-051)

#### Escenario: Abrir el detalle del bloqueo

- Dado un bloqueo en la grilla fuera del modo "Bloquear turnos"
- Cuando el dueño toca la celda, o la enfoca y presiona `Enter` o `Espacio`
- Entonces se abre la ventana de detalle del bloqueo (ADM-051)

#### Escenario: Bloqueo que cubre varias filas

- Dado un bloqueo de las 10:00 a las 11:30 en una cancha con turnos de 60 minutos
- Cuando se muestra la grilla
- Entonces la celda "Bloqueado" está en la fila "10:00 hs" y la celda de las 11:00 de esa cancha dice "En curso", sin acciones, con las filas del mismo alto

#### Escenario: Bloqueo fuera del horario actual

- Dado un bloqueo de las 07:00 a las 08:00 en una cancha cuyo horario actual abre a las 10:00
- Cuando se muestra la grilla de ese día
- Entonces existe la fila "07:00 hs" con la celda "Bloqueado" en esa cancha, y se puede liberar

#### Escenario: Bloqueo en una cancha inactiva

- Dada una cancha inactiva con un bloqueo en la fecha elegida
- Cuando se muestra la grilla
- Entonces aparece su columna "Inactiva" con la celda "Bloqueado"; en la fecha sin reservas ni bloqueos no tiene columna

#### Escenario: Bloqueo liberado

- Dado un bloqueo que el dueño libera (RES-044)
- Cuando se recarga la grilla
- Entonces la celda muestra "Libre" (si hay un turno que empieza a esa hora)

#### Escenario: Mismo alto con bloqueos

- Dada la grilla con celdas "Bloqueado", tarjetas de reserva, "Libre" y "En curso"
- Cuando se muestra
- Entonces todas las filas miden lo mismo, con una diferencia máxima de 1 px (ADM-044)

#### Escenario: Turno manual sobre un turno bloqueado

- Dado un turno bloqueado
- Cuando el dueño intenta cargarlo como turno manual y el servidor responde 409
- Entonces el modal muestra el mensaje del servidor y no se crea la reserva

### ADM-037: Turnos que cuentan en la ocupación

La ocupación (ADM-036) DEBE considerar los turnos del período por la fecha del turno: reservas del negocio cuyo `startTime` cae entre las `00:00:00.000Z` de `startDate` y las `23:59:59.999Z` de `endDate`, comparando `startTime` directamente (hora de reloj del negocio con rótulo UTC), sin convertir zonas horarias ni depender de la zona horaria del servidor, igual que la agenda diaria (RES-013). NO DEBE considerar las reservas vencidas, es decir las `EXPIRED` y las `PENDING` con `expiresAt` menor o igual al instante actual, de modo que el resultado es el mismo antes y después de que el barrido las pase a `EXPIRED`. NO DEBE considerar los bloqueos de turnos (estado `BLOCKED`, RES-045): un bloqueo no suma en `turnos`, `minutosReservados`, `minutosEnHorario`, `estados`, `porCancha`, `porHora` ni `porDiaSemana`, tampoco su madrugada ni su parte que cruza la medianoche (ADM-038), y su presencia NO DEBE reducir `minutosOfrecidos`: un turno bloqueado sigue contando como capacidad ofrecida (decisión 2: el bloqueo no cuenta como turno reservado ni resta capacidad).

Un turno cuenta como ocupado (en `turnos`, `minutosReservados`, `porCancha`, `porHora` y `porDiaSemana`) si está `CONFIRMED`, `COMPLETED` o `PENDING` vigente. Una reserva `CANCELLED` NO DEBE contar como ocupada: solo suma en `estados.cancelados`. `estados` DEBE contar `CONFIRMED` en `confirmados`, `COMPLETED` en `jugados`, `PENDING` vigente en `pendientes` y `CANCELLED` en `cancelados`; `turnos` es `confirmados + jugados + pendientes`.

Cada turno DEBE agruparse por el día de la fecha de `startTime`, por su hora de inicio en UTC (`getUTCHours()`; un turno que cruza de hora cuenta en la hora en que empieza), por el día de la semana de esa fecha (`getUTCDay()`, 0 es domingo) y por su cancha. Los minutos reservados de un turno son la diferencia entre `endTime` y `startTime` en minutos. Las canchas inactivas con turnos en el período DEBEN figurar en `porCancha`; las inactivas sin turnos no. Una cancha inactiva con solo bloqueos en el período NO figura (los bloqueos no son turnos).

Motivo: el tablero cuenta turnos por la fecha del turno y no por la de creación (decisión P1, 2026-12-12); un turno de enero reservado en diciembre es de enero; y el bloqueo de turnos no es una reserva ni reduce la capacidad (decisión 2, 2026-12-17).
(Previously: el texto no mencionaba los bloqueos; no existía el estado `BLOCKED`.)

#### Escenario: Estados a sus contadores
- Dado un día con 2 reservas `CONFIRMED`, 1 `COMPLETED`, 1 `PENDING` vigente y 1 `CANCELLED`
- Cuando se consulta ese día
- Entonces `estados` es `{ confirmados: 2, jugados: 1, pendientes: 1, cancelados: 1 }` y `turnos` es 4

#### Escenario: Cancelada no ocupa
- Dada una reserva `CANCELLED` de 60 minutos a las 18:00
- Cuando se consulta su día
- Entonces suma 1 en `estados.cancelados` y nada en `turnos`, `minutosReservados`, `porHora`, `porDiaSemana` ni `porCancha`

#### Escenario: Vencidas no cuentan
- Dadas una reserva `EXPIRED` y una `PENDING` con `expiresAt` en el pasado que el barrido aún no pasó a `EXPIRED`, ambas con `startTime` en el período
- Cuando se consulta el período antes y después del barrido
- Entonces ninguna suma en ningún valor y ambos resultados son idénticos

#### Escenario: Fecha del turno y no de creación
- Dada una reserva creada el 28 de noviembre para un turno del 15 de diciembre
- Cuando se consultan noviembre y diciembre
- Entonces el turno cuenta en diciembre y no en noviembre

#### Escenario: Turno de las 23:00
- Dado un turno de 60 minutos con `startTime` `2026-12-31T23:00:00.000Z`
- Cuando se consulta diciembre y luego enero de 2027
- Entonces cuenta el 31 de diciembre, en la hora 23, y no en enero

#### Escenario: Límites del período
- Dados turnos con `startTime` `2026-12-01T00:00:00.000Z`, `2026-12-31T23:59:59.999Z` y `2027-01-01T00:00:00.000Z`
- Cuando se consulta `2026-12-01` a `2026-12-31`
- Entonces cuentan los dos primeros y no el tercero

#### Escenario: Día de la semana
- Dados un turno el domingo 13 de diciembre de 2026 y otro el lunes 14
- Cuando se consulta diciembre
- Entonces `porDiaSemana` suma 1 en `dia` 0 y 1 en `dia` 1

#### Escenario: Turno de 90 minutos
- Dado un turno de las 18:00 a las 19:30
- Cuando se consulta su día
- Entonces suma 90 en `minutosReservados` y 1 en `turnos`, y cuenta en la hora 18 de `porHora`

#### Escenario: Cancha inactiva con turnos
- Dada una cancha inactiva con un turno `CONFIRMED` en el período y otra inactiva sin turnos
- Cuando se consulta el período
- Entonces la primera figura en `porCancha` con `activa` falso y la segunda no figura

#### Escenario: Cancha activa sin turnos
- Dada una cancha activa sin turnos en el período
- Cuando se consulta el período
- Entonces figura en `porCancha` con `turnos` 0

#### Escenario: El bloqueo no cuenta como turno
- Dado un día con 2 reservas `CONFIRMED` y 3 bloqueos de 60 minutos en la misma cancha
- Cuando se consulta ese día
- Entonces `estados` es `{ confirmados: 2, jugados: 0, pendientes: 0, cancelados: 0 }`, `turnos` es 2, `minutosReservados` es 120 y los bloqueos no suman en `porHora`, `porDiaSemana` ni `porCancha`

#### Escenario: El bloqueo no resta capacidad
- Dada una cancha activa sin horario propio (900 minutos por día) con 4 bloqueos de 60 minutos el mismo día
- Cuando se consulta ese día
- Entonces `minutosOfrecidos` de la cancha es 900, `minutosEnHorario` es 0 y la ocupación es 0 %

#### Escenario: Cancha totalmente bloqueada
- Dada una cancha activa cuyos turnos del día están todos bloqueados
- Cuando se consulta ese día
- Entonces `turnos` es 0, `minutosEnHorario` es 0 y `minutosOfrecidos` es la capacidad completa del día

#### Escenario: Bloqueo de madrugada del día anterior
- Dada una cancha con el viernes de 18:00 a 01:00 y un bloqueo del viernes de 23:30 a 00:30 que cruza la medianoche
- Cuando se consulta el viernes y el sábado
- Entonces no suma en `minutosEnHorario` de ninguno de los dos días

#### Escenario: Cancha inactiva con solo bloqueos
- Dada una cancha inactiva con solo un bloqueo en el período
- Cuando se consulta el período
- Entonces la cancha no figura en `porCancha`

### ADM-047: Editor de horarios de la pestaña "Canchas"

La pestaña "Canchas" DEBE ofrecer "Horarios" en cada cancha de la lista, activa o inactiva, que abre un editor con los 7 días de la semana, de lunes a domingo. Cada día DEBE permitir dejarlo cerrado o elegir la apertura, el cierre y la duración del turno. Las horas DEBEN ofrecerse en pasos de 15 minutos (de 00:00 a 23:45) y la duración entre 15 minutos y 4 horas en pasos de 15 minutos, con los mismos límites del servidor (CAN-020). El editor DEBE partir de `schedules` de la cancha (ADM-046); un día sin fila DEBE mostrarse con el horario por defecto (08:00 a 23:00 con turnos de 60 minutos), abierto, y un día con `openTime` igual a `closeTime` DEBE mostrarse cerrado.

Con un cierre menor que la apertura el editor DEBE aceptarlo y mostrar la nota "cierra al día siguiente a las HH:MM" (con la hora de cierre elegida, también si es 00:00), para que no parezca un error. El editor DEBE impedir el guardado y mostrar un aviso junto al día, sin enviar el pedido, en los dos casos de la semana que el servidor rechaza (CAN-020), que el servidor valida igual: cuando el cierre de un día que cruza la medianoche pasa de la apertura del día siguiente, con "El cierre no puede pasar de la apertura del día siguiente.", y cuando la ventana de un día abierto es más corta que su duración de turno, con "La ventana de apertura es más corta que la duración del turno.".

Al guardar DEBE enviar `PUT /admin/courts/:id/horarios` con los 7 días (CAN-020), también si no se modificó ningún día. Tras una respuesta correcta DEBE reflejar los horarios devueltos por el servidor en la lista, en la grilla del día y en el turno manual, sin recargar la página, conservando el resto de los datos de la cancha (incluido `reservasFuturas`), y DEBE mostrar el aviso de CAN-021 con las cantidades devueltas. El aviso empieza siempre con "Horario guardado." y, a continuación, una frase por cada cantidad mayor que 0, en este orden: para las reservas (`reservasFueraDelHorario`), "1 reserva futura queda fuera del nuevo horario: se conserva sin cambios." si es 1, y "N reservas futuras quedan fuera del nuevo horario: se conservan sin cambios." si es mayor que 1; y para los bloqueos (`bloqueosFueraDelHorario`, que se informan aparte), "1 bloqueo futuro queda fuera del nuevo horario: se conserva sin cambios." si es 1, y "N bloqueos futuros quedan fuera del nuevo horario: se conservan sin cambios." si es mayor que 1. Con las dos cantidades en 0 el aviso es solo "Horario guardado.". Ante un error DEBE mostrar el `detail` o `message` del servidor seguido de los mensajes de `errors` cuando la respuesta los trae (un 400 de validación trae los mensajes de CAN-020 en `errors`), o un mensaje genérico si no hay ninguno, y conservar los horarios mostrados antes. Cerrar el editor sin guardar NO DEBE enviar ningún pedido ni cambiar ningún dato.

Motivo: el modelo de horarios existía, pero el dueño solo podía dejar a todas sus canchas con el mismo horario fijo; y los bloqueos que quedan fuera del nuevo horario deben informarse aparte de las reservas (P3).
(Previously: el aviso mencionaba solo las reservas futuras fuera del nuevo horario.)

#### Escenario: Abrir el editor
- Dada una cancha con horario de lunes a viernes de 18:00 a 23:00 con turnos de 60 minutos y sábado y domingo cerrados
- Cuando el dueño pulsa "Horarios"
- Entonces ve los 7 días de lunes a domingo con esos valores y el sábado y el domingo marcados cerrados

#### Escenario: Cancha sin horario cargado
- Dada una cancha sin filas de horario
- Cuando el dueño abre el editor
- Entonces los 7 días figuran abiertos de 08:00 a 23:00 con turnos de 60 minutos

#### Escenario: Guardar un horario
- Dado el editor con el sábado cambiado a 10:00 a 22:00 con turnos de 90 minutos y el domingo cerrado
- Cuando el dueño guarda y el servidor responde 200 con `reservasFueraDelHorario` 0 y `bloqueosFueraDelHorario` 0
- Entonces se envía `PUT /admin/courts/:id/horarios` con los 7 días, el editor muestra "Horario guardado." y la grilla del día del sábado y el turno manual usan los turnos nuevos sin recargar

#### Escenario: Cierre pasada la medianoche
- Dado el viernes con apertura 18:00 y cierre 01:00
- Cuando el dueño elige ese cierre
- Entonces el día muestra la nota "cierra al día siguiente a las 01:00" y el guardado no se bloquea

#### Escenario: Superposición con la apertura siguiente
- Dado el viernes de 18:00 a 03:00 y el sábado que abre a las 02:00
- Cuando el dueño intenta guardar
- Entonces el editor muestra "El cierre no puede pasar de la apertura del día siguiente." junto al viernes y no envía el pedido

#### Escenario: Ventana más corta que el turno
- Dado el martes de 10:00 a 10:45 con turnos de 60 minutos
- Cuando el dueño intenta guardar
- Entonces el editor muestra "La ventana de apertura es más corta que la duración del turno." junto al martes y no envía el pedido

#### Escenario: Guardar sin cambios
- Dada una cancha sin filas de horario y el editor abierto sin modificar ningún día
- Cuando el dueño guarda
- Entonces se envía el `PUT` con los 7 días de 08:00 a 23:00 con turnos de 60 minutos y la cancha queda con 7 filas

#### Escenario: Error de validación del servidor
- Dado que el servidor responde 400 con `errors` que incluye "La ventana de apertura es más corta que la duración del turno."
- Cuando el dueño guarda
- Entonces el editor muestra ese mensaje y conserva lo escrito

#### Escenario: Aviso de reservas fuera del nuevo horario
- Dada una cancha con 3 reservas futuras que el nuevo horario deja fuera
- Cuando el dueño guarda y el servidor responde `reservasFueraDelHorario` 3 y `bloqueosFueraDelHorario` 0
- Entonces el editor muestra "Horario guardado. 3 reservas futuras quedan fuera del nuevo horario: se conservan sin cambios."

#### Escenario: Una sola reserva fuera
- Dado que el servidor responde `reservasFueraDelHorario` 1 y `bloqueosFueraDelHorario` 0
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 1 reserva futura queda fuera del nuevo horario: se conserva sin cambios."

#### Escenario: Bloqueos fuera del nuevo horario
- Dado que el servidor responde `reservasFueraDelHorario` 0 y `bloqueosFueraDelHorario` 2
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 2 bloqueos futuros quedan fuera del nuevo horario: se conservan sin cambios."

#### Escenario: Un solo bloqueo fuera
- Dado que el servidor responde `reservasFueraDelHorario` 0 y `bloqueosFueraDelHorario` 1
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 1 bloqueo futuro queda fuera del nuevo horario: se conserva sin cambios."

#### Escenario: Reservas y bloqueos fuera, informados aparte
- Dado que el servidor responde `reservasFueraDelHorario` 1 y `bloqueosFueraDelHorario` 3
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 1 reserva futura queda fuera del nuevo horario: se conserva sin cambios. 3 bloqueos futuros quedan fuera del nuevo horario: se conservan sin cambios."

#### Escenario: Error del servidor
- Dado que el servidor responde 400 o 500 con un `detail`
- Cuando el dueño guarda
- Entonces el editor muestra ese `detail`, no cambia los horarios mostrados en la lista y conserva lo escrito en el editor

#### Escenario: Cerrar sin guardar
- Dado el editor con un día modificado
- Cuando el dueño lo cierra sin guardar
- Entonces no se envía ningún pedido y la cancha conserva su horario

#### Escenario: Cancha inactiva
- Dada una cancha inactiva
- Cuando el dueño abre y guarda su horario
- Entonces se guarda igual y la cancha sigue inactiva

#### Escenario: Duración fuera de rango
- Dada una duración de 5 o de 300 minutos
- Cuando el dueño intenta elegirla
- Entonces el editor no la ofrece (solo múltiplos de 15 de 15 a 240 minutos)

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/administracion/spec.md`:

- Formato: la composición nativa del archivo no acepta los encabezados `### ADM-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO` de este proyecto; usar el puente de formato ya empleado en `horarios-por-cancha`, `edicion-canchas`, `politica-cobro`, `panel-dueno-recaudacion` y `tarjetas-grilla-filtro-cancha`.
- Requisitos modificados en la spec vigente (se reemplaza cada bloque completo por su bloque MODIFICADO de esta delta, con texto, motivo, "(Previously: ...)" y todos los escenarios, también los anteriores): ADM-004, ADM-005, ADM-012, ADM-037 y ADM-047. En ADM-047, el último escenario ("Duración fuera de rango") es el último de la spec vigente (líneas 2659-2662 al escribir esta delta); no hay otro después.
- Requisitos agregados: ADM-048 a ADM-051, después de ADM-047 y antes de "Fuera de alcance". Los números se confirmaron con `rg` contra el último ID vigente (ADM-047).
- ADM-008 y ADM-013: sin reemplazar el bloque; edición manual de una frase en cada uno y un escenario en ADM-008 (la regla de fondo es RES-045):
  - ADM-008: en el primer párrafo, después de "de cualquier estado (incluidas las `EXPIRED`, necesarias para gestionar su reembolso)", agregar "salvo los bloqueos de turnos (estado `BLOCKED`, RES-045), que no son reservas y no figuran con ningún filtro". Agregar el escenario "Bloqueos fuera del listado": dado un negocio con reservas y bloqueos, cuando el dueño llama sin parámetros, con `?date=`, con `?month=` o con `?courtId=` que los cubren, entonces la lista no contiene ningún bloqueo.
  - ADM-013: en el primer párrafo, después de la lista de los cinco estados con su etiqueta, agregar "El historial no lista bloqueos de turnos (ADM-008); los estados mostrados siguen siendo los cinco anteriores". Sin escenarios nuevos.
- Sin cambio de texto, a propósito: ADM-035 (las tarjetas del día y del período piden `/admin/metrics` y `/admin/recaudacion`, que ya excluyen los bloqueos por ADM-004 y ADM-005; escenario de cobertura en ADM-004); ADM-036 y ADM-038 (la forma de la respuesta y la capacidad ofrecida no cambian; la regla de qué turnos cuentan es ADM-037, que sí se reemplaza); ADM-006 y ADM-026 a ADM-034 (la recaudación solo suma `CONFIRMED` o `COMPLETED`, y un bloqueo no tiene pagos ni cobro, RES-045); ADM-016 y ADM-025 (hablan de reservas: un bloqueo no tiene contacto ni cobro, y su celda lo dice en ADM-012); ADM-044 (la celda "Bloqueado" mide lo mismo que las demás, ya cubierto por su criterio de igualdad de filas; el desplazamiento automático del modo usa el mismo contenedor único de desplazamiento y no agrega otro); ADM-045 (la ventana de detalle del bloqueo reutiliza sus reglas de accesibilidad y se describe en ADM-051 para no mezclar reservas con bloqueos); ADM-046 (el listado de canchas no cambia); ADM-039 a ADM-043 (el tablero ya recibe sin bloqueos las cifras de `/admin/recaudacion` y `/admin/ocupacion`).
- Fuera de alcance: agregar "Sección aparte o listado de bloqueos (se ven y se liberan solo desde la grilla del día, ADM-012 y ADM-051)", "Mover o redimensionar un bloqueo ya creado y editar su nota o su serie" y "Selección de turnos que abarque más de un día en la grilla".
- Agregar las observaciones 30 a 33 (las últimas vigentes son 1 a 29):
  - 30. Sin listado de bloqueos (decisión del usuario del 2026-12-17), el dueño los ve y los libera solo en la "Grilla del Día", un día por vez: la vista general de una serie se reduce al ícono de serie de la celda y a la cantidad liberada que se informa al liberar. "Todas las Reservas" y su historial no los muestran (ADM-008, ADM-013).
  - 31. Un bloqueo que empieza un día y termina el siguiente (por ejemplo, 23:30 a 00:30) no se ve "En curso" en la grilla del día siguiente: igual limitación que la observación 26, porque la agenda trae solo las filas que empiezan en el día elegido.
  - 32. El bloqueo no cuenta como turno ni resta capacidad (ADM-037): una cancha totalmente bloqueada figura con ocupación 0 % y capacidad completa. Es la decisión 2 del cambio, no una omisión.
  - 33. Dentro del modo "Bloquear turnos" la grilla es solo de selección (ADM-048): las tarjetas y las demás celdas no abren detalles ni ejecutan acciones hasta salir del modo.
- Evidencia (agregar al implementar; los números son los del código al escribir esta delta): ADM-004 y ADM-005 `backend/src/modules/admin/admin.service.ts:339-376` (`getMetrics`, filtro en `:348`) y `backend/src/modules/bookings/filtrosReserva.ts:22-25`; ADM-012 `frontend/src/utils/grillaDelDia.ts:22-23,46-59,65-84` (precedencia y filas), `frontend/src/pages/AdminDashboard.tsx` y `TarjetaReservaGrilla.tsx`; ADM-037 `admin.service.ts:304-337` (`obtenerOcupacion`, filtro en `:318`) y `backend/src/modules/admin/ocupacion.ts:80-95,199-249` (`contarEstado`, `agruparOcupacion`); ADM-047 `frontend/src/components/EditorHorarios.tsx:80-86,268` y `admin.service.ts:134-166`; ADM-048 a ADM-051: archivos del frontend nuevos (utilidad pura de selección en `frontend/src/utils/`, capa de selección, barra flotante y detalle del bloqueo en `frontend/src/components/`) y `AdminDashboard.tsx`, al implementar T4, T5a1, T5a2 y T5b. Sin pruebas automáticas del frontend (`calidad-ci`, N.º 18): se verifica con lint, build y los guiones del navegador (escritorio, táctil, teclado y regresión fuera del modo).
- Propósito: agregar que el dueño bloquea y libera turnos desde la grilla del día.
