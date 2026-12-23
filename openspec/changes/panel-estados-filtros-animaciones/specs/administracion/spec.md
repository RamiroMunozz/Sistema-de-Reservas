# Delta spec: administracion (cambio `panel-estados-filtros-animaciones`)

El panel del dueño muestra el estado de cada reserva con color y palabra en la grilla y en el historial, filtra el historial por estado y por pago e identifica cada situación de pago con una etiqueta de color, ordena el editor de horarios en un renglón por día, reduce la tabla de "Ingresos por día" a los días con movimientos anima la pestaña "Estadísticas" y suaviza el cambio de fecha en ella, en la grilla y en sus tarjetas. Es un cambio solo de frontend: no hay requisitos de API nuevos ni modificados. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`. El color de cada estado en "Mis reservas" y en sus filtros se especifica en la delta de `reservas` (RES-021 y RES-046).

En esta delta:

- "Tono" es un color de estado del tema vigente: éxito, aviso, error, información, bloqueo, devuelto o neutro (ADM-059).
- "Pantalla ancha" y "pantalla angosta" se verifican con 1280 px y 360 px de ancho.
- "Movimiento reducido" es la preferencia `prefers-reduced-motion` activada en el navegador o en el sistema.
- El frontend no tiene pruebas automáticas (`calidad-ci`): los escenarios se verifican en el navegador (guiones), salvo los de contraste, que se verifican además con el script de contraste.

## AGREGADO

### ADM-063: Estado de la reserva en la tarjeta de la grilla

La tarjeta de reserva de la "Grilla del Día" (ADM-012) DEBE mostrar el estado de la reserva con un fondo y un borde propios de ese estado, del matiz de su tono (ADM-013): éxito para `CONFIRMED`, aviso para `PENDING` e información para `COMPLETED`. Cada tema (ADM-059) DEBE definir ambos colores como valores opacos para los tres estados: suaves y agradables a la vista, pero distinguibles entre sí de un vistazo. Una reserva `COMPLETED` NO DEBE verse atenuada. Las tarjetas `CONFIRMED` y `COMPLETED` DEBEN mostrar además, en una línea propia, la palabra "Confirmada" o "Jugada"; la tarjeta `PENDING` NO DEBE sumar esa línea, porque su chip ya dice "Pendiente de pago" (ADM-025). El nombre accesible del botón que abre el detalle (ADM-045) DEBE incluir el estado: "Confirmada", "Jugada" o, en una pendiente, "Pendiente de pago".

El estado NO DEBE depender solo del color: DEBE poder leerse en la palabra o en el chip. En los cinco temas (ADM-059), todos los textos de la tarjeta (titular, "Invitado", palabra de estado, chip y precio) DEBEN tener un contraste de al menos 4,5:1 contra el fondo de la tarjeta; sus iconos, al menos 3:1 contra ese fondo, y el borde, al menos 3:1 contra la superficie que rodea a la tarjeta.

El fondo, el borde y la palabra de estado son propios de la tarjeta de reserva: las celdas "Libre", "No disponible", "En curso", "Fuera de horario" y "Bloqueado" NO cambian. Una reserva `CANCELLED` o `EXPIRED` no tiene tarjeta en la grilla (ADM-012); sus colores de tarjeta rigen en las listas (ADM-013). La altura de la tarjeta y la visibilidad de sus acciones se rigen por ADM-044.

Motivo: el dueño no distinguía el estado de las reservas de un vistazo; una jugada se diferenciaba de una confirmada solo por un atenuado y un icono.

#### Escenario: Confirmada en verde
- Dada una reserva `CONFIRMED` de "Ana Pérez" a las 18:00 con el total pagado
- Cuando se muestra la grilla
- Entonces su tarjeta tiene el fondo y el borde de confirmada (verdes), la palabra "Confirmada", el chip "Pagada", y el nombre accesible de su botón incluye "Ana Pérez", "18:00 hs" y "Confirmada"

#### Escenario: Jugada en azul y sin atenuar
- Dada una reserva `COMPLETED` con el total cobrado
- Cuando se muestra la grilla
- Entonces su tarjeta tiene el fondo y el borde de jugada (azules), la palabra "Jugada", sus textos no se ven atenuados y el nombre accesible incluye "Jugada"

#### Escenario: Pendiente en naranja sin línea de estado
- Dada una reserva `PENDING` vigente
- Cuando se muestra la grilla
- Entonces su tarjeta tiene el fondo y el borde de pendiente (naranjas), el chip "Pendiente de pago" y ninguna otra línea con la palabra "Pendiente", y el nombre accesible incluye "Pendiente de pago"

#### Escenario: Cambio de estado desde la tarjeta
- Dada una tarjeta `CONFIRMED`
- Cuando el dueño pulsa "Marcar como jugado" y el servidor responde con éxito
- Entonces la tarjeta pasa, sin recargar la página, de los colores de confirmada y "Confirmada" a los de jugada y "Jugada", y con "Desmarcar jugado" vuelve a "Confirmada"

#### Escenario: Celdas sin color de estado
- Dada una grilla con una reserva `CANCELLED` en un turno de una cancha activa y un bloqueo en otro
- Cuando se muestra
- Entonces la celda de la cancelada dice "Libre" sin color de estado y la celda "Bloqueado" conserva su patrón o borde propio y no muestra "Confirmada" ni "Jugada"

#### Escenario: Escala de grises
- Dada la grilla en escala de grises con una reserva `CONFIRMED`, una `PENDING` vigente y una `COMPLETED`
- Cuando se muestra
- Entonces las tres se distinguen por "Confirmada", "Pendiente de pago" y "Jugada"

#### Escenario: Contraste de la tarjeta
- Dado cada uno de los cinco temas
- Cuando se miden los textos y los iconos de las tarjetas `CONFIRMED`, `PENDING` y `COMPLETED` contra su fondo, y cada borde contra la superficie que rodea a la tarjeta
- Entonces los textos dan al menos 4,5:1, y los iconos y los bordes al menos 3:1

### ADM-064: Filtros del historial por estado y por pago

La pestaña "Todas las Reservas" DEBE ofrecer, además del modo de período y del selector de cancha (ADM-013), dos controles de selección única con botones que exponen su selección con `aria-pressed`, cada grupo con un nombre accesible propio ("Estado" y "Pago"):

| Control | Opción | Reservas que muestra |
|---|---|---|
| Estado | "Todas" (inicial) | Todas |
| Estado | "Pendientes" | `PENDING` |
| Estado | "Confirmadas" | `CONFIRMED` (sin las jugadas) |
| Estado | "Jugadas" | `COMPLETED` |
| Estado | "Canceladas" | `CANCELLED` |
| Estado | "Vencidas" | `EXPIRED` |
| Pago | "Todos" (inicial) | Todas |
| Pago | "Pagadas" | `CONFIRMED` o `COMPLETED` con `saldoPendiente` 0 |
| Pago | "Con saldo" | `CONFIRMED` o `COMPLETED` con `saldoPendiente` mayor que 0 |
| Pago | "Devolución pendiente" | `refundDue` no nulo, en cualquier estado |

El estado es el que informa el servidor (ADM-008): una `PENDING` vencida llega como `EXPIRED` y figura en "Vencidas". Los dos filtros DEBEN combinarse entre sí y con el día, el mes y la cancha elegidos (deben cumplirse todos a la vez). Elegir una opción de estado o de pago NO DEBE enviar ningún pedido. Las opciones elegidas DEBEN conservarse al cambiar el modo, la fecha, el mes, la cancha y la pestaña, y vuelven a "Todas" y "Todos" al recargar la página. Las tarjetas de estadísticas (ADM-035) NO DEBEN cambiar de valores ni de título por estos filtros.

Tras cancelar, registrar, cambiar o borrar un cobro, o reembolsar, los filtros DEBEN reaplicarse sobre la reserva que devuelve el servidor, de modo que la que deja de cumplirlos sale de la lista sin recargar la página. El aviso del resultado de un reembolso DEBE seguir visible aunque la lista filtrada quede vacía.

Cada opción del grupo "Estado" que corresponde a un estado (todas menos "Todas") DEBE llevar el color de su estado (ADM-013). Sin elegir, el botón conserva el fondo de la página, con el borde del color del estado y un punto del mismo color antes del texto. Elegido, DEBE mostrar el fondo y el borde de la tarjeta de ese estado, el texto en el color de texto fuerte, una tilde en lugar del punto y un anillo interior del color del borde, de modo que la elección no dependa solo del color. El punto y la tilde son decorativos, ocupan el mismo espacio y el botón NO DEBE cambiar de ancho al elegirse. "Todas" y "Todos" no nombran un estado ni un pago y conservan el acento como marca de selección.

"Pagadas", "Con saldo" y "Devolución pendiente" DEBEN llevar el color de su etiqueta de pago (ADM-013) con el mismo patrón. Sin elegir, el fondo de la página, con el borde del color y un punto del mismo color antes del texto. Elegido, el fondo y el borde de la etiqueta, el texto fuerte del tema, una tilde en lugar del punto y un anillo interior del color del borde, sin cambiar de ancho. En cada tema, las opciones de estado y de pago DEBEN compartir la misma tonalidad: fondo suave, borde de color y el mismo color de texto.

Cada botón DEBE medir al menos 44 px de alto. El texto de cada botón DEBE contrastar al menos 4,5:1 contra su fondo, y el borde, el punto y la tilde al menos 3:1 contra la superficie sobre la que se apoyan.

Cuando el servidor devuelve al menos una reserva y ninguna cumple los filtros, la lista DEBE mostrar "No hay reservas que coincidan con los filtros.". Cuando el servidor devuelve una lista vacía DEBE mostrar el mensaje de ADM-013 que corresponde al modo y a la cancha, también con filtros elegidos, y ante un pedido fallido, el aviso de ADM-013.

Motivo: el historial solo se filtraba por período y cancha; el dueño necesita ver las reservas de un estado y las que tienen dinero pendiente de cobrar o de devolver.

#### Escenario: Controles iniciales
- Dado el dueño que abre "Todas las Reservas" tras cargar la página
- Cuando se muestran los filtros
- Entonces el grupo "Estado" ofrece "Todas", "Pendientes", "Confirmadas", "Jugadas", "Canceladas" y "Vencidas" con solo "Todas" con `aria-pressed` verdadero, y el grupo "Pago" ofrece "Todos", "Pagadas", "Con saldo" y "Devolución pendiente" con solo "Todos" marcado

#### Escenario: Color de las opciones de estado
- Dado el grupo "Estado" con "Todas" elegida
- Cuando se muestran los filtros
- Entonces "Pendientes", "Confirmadas", "Jugadas", "Canceladas" y "Vencidas" tienen el borde y un punto de color naranja, verde, azul, rojo y gris respectivamente, y "Todas" y "Todos" no tienen color ni punto

#### Escenario: Opción de estado elegida
- Dado el botón "Canceladas" sin elegir
- Cuando el dueño lo elige
- Entonces muestra el fondo y el borde de cancelada, una tilde en lugar del punto y un anillo interior, `aria-pressed` pasa a verdadero y su ancho no cambia

#### Escenario: Color de las opciones de pago
- Dado el grupo "Pago" con "Todos" elegida
- Cuando se muestran los filtros
- Entonces "Pagadas", "Con saldo" y "Devolución pendiente" tienen el borde y un punto de color turquesa, amarillo y violeta respectivamente

#### Escenario: Opción de pago elegida
- Dado el botón "Con saldo" sin elegir
- Cuando el dueño lo elige
- Entonces muestra el fondo amarillo suave y el borde de la etiqueta, el mismo color de texto que un filtro de estado elegido, una tilde en lugar del punto y un anillo interior, `aria-pressed` pasa a verdadero y su ancho no cambia

#### Escenario: Etiqueta y filtro coinciden
- Dadas reservas de los cinco estados, con y sin saldo y con y sin `refundDue`
- Cuando el dueño elige "Pagadas", "Con saldo" y "Devolución pendiente"
- Entonces cada opción muestra exactamente las reservas cuya tarjeta lleva "Pagada", "Con saldo" y "Devolución pendiente" respectivamente

#### Escenario: Elección en escala de grises
- Dada la pestaña en escala de grises con "Confirmadas" elegida
- Cuando se muestran los filtros
- Entonces la opción elegida se distingue de las demás por su tilde

#### Escenario: Cada estado por separado
- Dada una lista con una reserva de cada estado `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED` y `EXPIRED`
- Cuando el dueño elige una a una "Pendientes", "Confirmadas", "Jugadas", "Canceladas" y "Vencidas"
- Entonces cada opción muestra solo la reserva de su estado y "Confirmadas" no incluye la jugada

#### Escenario: Pendiente vencida
- Dada una reserva `PENDING` cuyo plazo de pago venció, informada por el servidor como `EXPIRED`
- Cuando el dueño elige "Pendientes" y después "Vencidas"
- Entonces no figura en "Pendientes" y sí en "Vencidas"

#### Escenario: Pagadas y con saldo
- Dadas una `CONFIRMED` con saldo 0, una `COMPLETED` con saldo $700, una `PENDING` y una `CANCELLED` sin ningún cobro
- Cuando el dueño elige "Pagadas" y después "Con saldo"
- Entonces "Pagadas" muestra solo la `CONFIRMED` y "Con saldo" solo la `COMPLETED`; la `PENDING` y la `CANCELLED` no figuran en ninguna de las dos

#### Escenario: Cancelada con devolución pendiente
- Dadas una reserva `CANCELLED` con `refundDue` `AT_DISCRETION`, una `EXPIRED` con `REQUIRED`, una `CONFIRMED` con `REQUIRED` y una `CANCELLED` con su pago ya reembolsado (`refundDue` nulo)
- Cuando el dueño elige "Devolución pendiente"
- Entonces figuran las tres primeras y no la reembolsada

#### Escenario: Combinación de estado y pago
- Dadas una `CONFIRMED` con saldo, una `COMPLETED` con saldo y una `CONFIRMED` pagada
- Cuando el dueño elige "Confirmadas" y "Con saldo"
- Entonces solo figura la `CONFIRMED` con saldo

#### Escenario: Combinación con período y cancha
- Dado el modo "Mes" con diciembre de 2026 y la cancha 1 elegida
- Cuando el dueño elige "Canceladas" y "Devolución pendiente"
- Entonces la lista muestra solo las canceladas con devolución pendiente de la cancha 1 en ese mes, sin ningún pedido nuevo

#### Escenario: Filtros conservados
- Dados "Jugadas" y "Pagadas" elegidas
- Cuando el dueño cambia de "Todas" a "Día", cambia la fecha y la cancha, va a "Grilla del Día" y vuelve
- Entonces siguen elegidas; y al recargar la página vuelven a "Todas" y "Todos"

#### Escenario: Filtro sin resultados
- Dada una lista con solo reservas `CONFIRMED`
- Cuando el dueño elige "Canceladas"
- Entonces se muestra "No hay reservas que coincidan con los filtros." y no "No hay reservas registradas en el sistema."

#### Escenario: Lista vacía del servidor con filtros
- Dado "Canceladas" elegida en el modo "Día" con "Todas las canchas"
- Cuando el dueño elige una fecha para la que el servidor devuelve una lista vacía
- Entonces se muestra "No hay reservas para este día." y no el mensaje de los filtros

#### Escenario: Cancelar con un filtro activo
- Dado "Confirmadas" elegida y una sola reserva `CONFIRMED` en la lista junto a otras de otros estados
- Cuando el dueño la cancela y el servidor responde con éxito
- Entonces sale de la lista, que muestra "No hay reservas que coincidan con los filtros.", y figura al elegir "Canceladas"

#### Escenario: Registrar un cobro con un filtro activo
- Dado "Con saldo" elegida y una reserva `CONFIRMED` con saldo
- Cuando el dueño registra el cobro en el lugar y el servidor responde con éxito
- Entonces la reserva sale de la lista sin recargar y figura al elegir "Pagadas"

#### Escenario: Aviso de reembolso con la lista vacía
- Dado "Devolución pendiente" elegida y una sola reserva con un pago por reembolsar
- Cuando el dueño lo reembolsa con éxito
- Entonces la lista muestra "No hay reservas que coincidan con los filtros." y el aviso del reembolso sigue visible

#### Escenario: Las tarjetas no siguen los filtros
- Dadas las tarjetas del mes en pantalla en "Todas las Reservas"
- Cuando el dueño elige "Canceladas" y "Devolución pendiente"
- Entonces las tarjetas conservan sus valores y su título, y no se vuelven a pedir

#### Escenario: Teclado
- Dado el foco en el botón "Jugadas"
- Cuando el dueño presiona `Enter` o `Espacio`
- Entonces "Jugadas" queda con `aria-pressed` verdadero, los demás botones del grupo con falso, y la lista se filtra

### ADM-065: Animaciones de la pestaña "Estadísticas"

En la pestaña "Estadísticas" (ADM-039), las tarjetas, los contadores y los gráficos DEBEN animarse con suavidad cuando entran en pantalla en cada entrada a la pestaña: salir y volver, o recargar la página, DEBE animarlos de nuevo. Los elementos que aparecen durante la visita (las tarjetas del día al pasar de "Mes" a "Día") también se animan al entrar en pantalla. Al llegar otro mes, las barras y columnas DEBEN volver a crecer desde la línea del cero, también las de devoluciones, que están bajo el eje; cambiar de día dentro del mes o refrescar los datos NO DEBE repetir la animación de tarjetas ni de gráficos.

Cuando cambia el valor de una tarjeta ya en pantalla (otro día, otro mes o un refresco), su contador DEBE contar desde el número visible hasta el nuevo (unos 400 ms); si llega otro valor a mitad del conteo, sigue desde el número visible. Al entrar cuenta desde 0 (unos 700 ms).

El día elegido de "Ingresos por día" DEBE marcarse con un único marco por gráfico que se desliza hasta el nuevo día (unos 300 ms), junto con su rótulo, que DEBE quedar legible dentro del dibujo también en el primer y el último día, y sin tapar los textos emergentes de las columnas.

Las tablas alternativas (ADM-042) NO DEBEN animarse. Fuera de "Estadísticas", este cambio solo agrega el fundido de la grilla al llegar otra fecha (ADM-012) y la atenuación mientras se carga (ADM-012 y ADM-035).

El contenido NO DEBE depender de la animación: con movimiento reducido, o si el navegador no puede observar la entrada en pantalla, se muestra directamente el estado final, sin estado oculto inicial ni conteo. El valor final de cada tarjeta y de cada gráfico DEBE estar disponible para los lectores de pantalla desde que hay datos, sin que se anuncien valores intermedios, y los nombres accesibles (ADM-042) NO DEBEN cambiar por la animación.

Motivo: el dueño pidió que las estadísticas aparezcan con animaciones suaves cada vez que entra a la sección, y que el cambio de fecha no salte de golpe, sin perder accesibilidad.

#### Escenario: Al entrar en pantalla
- Dada la pestaña recién abierta tras cargar la página, con datos y con un gráfico debajo del borde visible
- Cuando el dueño se desplaza hasta ese gráfico
- Entonces el gráfico se anima en ese momento y termina mostrando sus valores finales

#### Escenario: En cada entrada a la pestaña
- Dados tarjetas, contadores y gráficos que ya se animaron
- Cuando el dueño va a "Grilla del Día" y vuelve a "Estadísticas"
- Entonces todos vuelven a animarse al entrar en pantalla

#### Escenario: Otro mes en la misma visita
- Dados los gráficos de diciembre ya animados
- Cuando el dueño elige noviembre y llegan sus datos
- Entonces las barras vuelven a crecer desde el cero y las tarjetas cuentan desde los valores de diciembre hasta los de noviembre, sin volver a aparecer

#### Escenario: Otro día del mismo mes
- Dado diciembre en el modo "Día"
- Cuando el dueño elige otro día de diciembre
- Entonces las barras no se animan, los contadores del día van del valor visible al nuevo y el marco "Día elegido" se desliza hasta el nuevo día

#### Escenario: Refresco sin repetición
- Dado un gráfico que ya se animó
- Cuando los datos del mismo mes se vuelven a pedir sin salir de la pestaña
- Entonces muestra los datos nuevos sin repetir la animación

#### Escenario: Valor nuevo a mitad del conteo
- Dado un contador que va de 10 hacia 40 y muestra 25
- Cuando llega el valor 5
- Entonces cuenta desde 25 hasta 5

#### Escenario: Paso de "Mes" a "Día"
- Dada la pestaña en el modo "Mes"
- Cuando el dueño pasa a "Día"
- Entonces las tarjetas del día se animan al aparecer y las del mes no se repiten

#### Escenario: Marco en los extremos
- Dado diciembre en el modo "Día"
- Cuando el dueño elige el día 1 y después el 31
- Entonces el rótulo "Día elegido" se ve completo dentro del dibujo en ambos, y los textos emergentes de las columnas siguen disponibles

#### Escenario: Barras desde el cero
- Dado un mes con ingresos y una devolución
- Cuando "Ingresos por día" se anima
- Entonces las columnas de ingresos crecen hacia arriba desde la línea del cero y la de "Devuelto" hacia abajo desde la misma línea

#### Escenario: Movimiento reducido
- Dado un navegador con movimiento reducido
- Cuando se abre "Estadísticas"
- Entonces tarjetas, contadores y gráficos aparecen en su estado final, sin crecimiento, desvanecimiento, desplazamiento ni conteo, y al cambiar de fecha los valores, el marco y la grilla cambian directamente

#### Escenario: Sin observación de la entrada en pantalla
- Dado un navegador que no puede detectar cuándo un elemento entra en pantalla
- Cuando se abre "Estadísticas"
- Entonces todas las tarjetas y los gráficos se ven completos con sus valores finales y sin error

#### Escenario: Valor final accesible
- Dada la tarjeta "Turnos" del mes con 40 turnos durante su conteo
- Cuando se inspecciona su árbol de accesibilidad
- Entonces expone 40 y ningún valor intermedio

#### Escenario: Tabla sin animación
- Dado un gráfico
- Cuando el dueño activa "Ver datos en tabla"
- Entonces la tabla aparece completa sin animación

## MODIFICADO

### ADM-011: Resumen del mes en la pestaña "Estadísticas"

El panel NO DEBE mostrar un resumen del mes sobre las pestañas: el resumen del mes (las tarjetas "Recaudación", "Turnos", "Ocupación" y "Cancelaciones" con su comparación, ADM-040) vive solo en la pestaña "Estadísticas" (ADM-039) y se rige por ADM-039 a ADM-043, con el mes elegido por su filtro (inicialmente el mes del día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador). Los conteos de turnos del mes son por fecha del turno (ADM-037). El panel NO DEBE mostrar `totalRevenueARS` (ADM-005).

La carga del tablero y la de complejos con sus canchas (`GET /admin/complexes`) DEBEN ser independientes: un fallo de una NO DEBE impedir mostrar la otra. Al montarse el panel, DEBE pedir los complejos y NO DEBE pedir las estadísticas del mes mientras la pestaña "Estadísticas" no esté abierta.

Motivo: el usuario decidió el 2026-12-12 (P3) quitar el resumen de sobre las pestañas, porque la pestaña "Estadísticas" lo cubre con más información y evita dos selectores de mes y dos avisos de error simultáneos; un fallo de las métricas vaciaba la lista de canchas sin avisar.
(Previously: al montarse, el panel mostraba sobre las pestañas el resumen del mes elegido con su selector de mes, tres tarjetas "Recaudación", "Reservas Confirmadas" y "Reservas Canceladas" pedidas con `GET /admin/metrics` y `GET /admin/recaudacion`, el aviso "No se pudo cargar el resumen." con "Reintentar", y la carga independiente de los complejos. Además, al cambiar de mes las tarjetas mostraban el esqueleto mientras llegaban los datos.)

#### Escenario: Sin resumen sobre las pestañas
- Dado un dueño que abre el panel
- Cuando se muestra cualquier pestaña
- Entonces no hay tarjetas de resumen del mes ni selector de mes sobre la barra de pestañas

#### Escenario: Tarjetas alineadas
- Dado el bloque del mes cargado
- Cuando se ven las cuatro tarjetas en una pantalla ancha
- Entonces tienen la misma altura y el ícono, la etiqueta y el valor están a la misma altura en las cuatro, con el desglose de "Recaudación" y la comparación debajo

#### Escenario: Carga correcta

- Dado un administrador con reservas e ingresos en el mes en curso
- Cuando abre la pestaña "Estadísticas" en el modo "Mes"
- Entonces ve las tarjetas "Recaudación" (neto con su desglose), "Turnos", "Ocupación" y "Cancelaciones" de ese mes, sin `totalRevenueARS`

#### Escenario: Cambio de mes

- Dada la pestaña "Estadísticas" con el mes en curso
- Cuando el dueño elige el mes anterior
- Entonces se piden la recaudación y la ocupación con el primero y el último día de ese mes y mientras llegan, las tarjetas y los gráficos del mes anterior siguen en pantalla, atenuados y con su propio título (ADM-043)

#### Escenario: Falla la carga de las estadísticas

- Dado que `GET /admin/recaudacion` o `GET /admin/ocupacion` fallan
- Cuando el dueño abre "Estadísticas"
- Entonces se muestra "No se pudieron cargar las estadísticas." con "Reintentar" (ADM-043), el error se registra en la consola y las otras pestañas, con sus canchas, siguen disponibles

#### Escenario: Falla la carga de canchas

- Dado que `GET /admin/complexes` falla y las estadísticas responden bien
- Cuando el dueño abre "Estadísticas"
- Entonces el tablero se muestra con sus valores

#### Escenario: Sin pedido de estadísticas al abrir el panel

- Dado el panel recién abierto en la pestaña "Grilla del Día"
- Cuando se monta
- Entonces no se pide `GET /admin/ocupacion` ni la recaudación del mes; solo se piden las de las tarjetas del día de la grilla (ADM-035)

#### Escenario: Última noche del mes

- Dado el instante real `2026-09-01T01:00:00.000Z` (22:00 del 31 de agosto en el negocio)
- Cuando el dueño abre "Estadísticas"
- Entonces pide la recaudación y la ocupación con `startDate=2026-08-01` y `endDate=2026-08-31`

#### Escenario: Mes bisiesto

- Dado el mes elegido "febrero de 2028"
- Cuando la pestaña pide los datos
- Entonces usa `startDate=2028-02-01` y `endDate=2028-02-29`

### ADM-012: Grilla del día del panel

La pestaña "Grilla del Día" DEBE pedir `GET /bookings/admin/daily?date=<fecha elegida>` (fecha inicial: el día actual del negocio, `America/Argentina/Buenos_Aires`, sin depender de la zona horaria del navegador) y mostrar una tabla con una columna por cada cancha activa del negocio, más una columna por cada cancha inactiva que tenga alguna reserva no cancelada ni vencida, o algún bloqueo, en la fecha elegida (las que devuelve la agenda, RES-013), y con las filas que se definen más abajo. La columna de una cancha inactiva DEBE rotularse "Inactiva"; una cancha inactiva sin reservas ni bloqueos en esa fecha NO DEBE tener columna. La carga de un turno manual DEBE partir de esa misma fecha inicial y su selector de cancha DEBE ofrecer, y preseleccionar, únicamente canchas activas.

Las filas de la tabla DEBEN ser la unión, sin repetir, de las horas de inicio de los turnos de las canchas con columna en el día calendario elegido (CAN-022: incluidos los turnos de madrugada que provienen del horario del día anterior, y las canchas sin horario cargado, que ofrecen 08:00 a 23:00 con turnos de 60 minutos) y de las horas de inicio de las reservas no canceladas y de los bloqueos del día que devuelve la agenda, ordenadas de forma ascendente por hora de inicio (00:00 primero), con la hora de cada fila como "HH:MM hs". La grilla del día cubre hasta las 24:00: los turnos de un horario que empiezan el día siguiente (por ejemplo, de 00:00 a 01:00 de un viernes que cierra a la 01:00) se muestran en la grilla de ese día siguiente. Una reserva o un bloqueo del día NUNCA DEBE quedar fuera de la grilla: si su hora de inicio no coincide con ningún turno de ninguna cancha (por ejemplo, porque se cambió el horario o la duración después de reservar o de bloquear), igual DEBE tener su fila. Una cancha sin ningún turno ni reserva ni bloqueo ese día y sin otras canchas con turnos produce una grilla sin filas, con un aviso "No hay turnos para este día.".

Cada celda de una cancha en una fila (hora de inicio `t`) DEBE mostrar, en este orden de precedencia: (1) la tarjeta de la reserva de esa cancha, no cancelada y que no sea un bloqueo, cuya hora de inicio en UTC (`getUTCHours()`, `getUTCMinutes()`) coincide con `t`; (2) si no, y si hay un bloqueo (estado `BLOCKED`) de esa cancha cuya hora de inicio en UTC coincide con `t`, la celda "Bloqueado"; (3) si no, y si una reserva o un bloqueo de esa cancha, no cancelados, empezó antes de `t` y termina después de `t`, una celda atenuada "En curso" (sin tarjeta, sin acciones); (4) si no, y la cancha es inactiva, "No disponible"; (5) si no, y la cancha tiene un turno que empieza exactamente en `t`, "Libre"; (6) en cualquier otro caso, una celda atenuada "Fuera de horario". Las reservas `CANCELLED` no cuentan para (1) ni (3).

La reserva DEBE mostrarse como una tarjeta compacta de tamaño fijo (ADM-044) con: el nombre del usuario (`firstName` y `lastName`, o la parte local del correo, o "Cliente"), la marca de invitado cuando corresponde (ADM-016), el estado de la reserva (ADM-063), un único chip de estado de cobro (ADM-025), el precio formateado `es-AR` y, a un clic, las acciones de contacto (ADM-016), "Marcar como jugado" o "Desmarcar jugado" (el mismo botón, en el mismo lugar de la tarjeta, según el estado de la reserva) y "Cancelar turno" (RES-022). Tocar la tarjeta abre el detalle de la reserva (ADM-045). La tarjeta NO DEBE mostrar el teléfono, el medio de cobro, la fecha del cobro ni botones de cobro, que están en el detalle, y NO DEBE mostrar una etiqueta de pago derivada de `paymentMethod`. Las celdas "En curso" y "Fuera de horario" NO DEBEN ofrecer ninguna acción ni abrir el detalle. La operación sobre esas reservas, también en canchas inactivas, y la carga de turnos manuales se rigen por `reservas` (RES-016 y RES-022).

La celda "Bloqueado" DEBE mostrar el rótulo "Bloqueado", la nota del bloqueo recortada en una sola línea con puntos suspensivos si no entra (su texto completo disponible como `title` y en el detalle, ADM-051) y, si el bloqueo tiene `serieId`, un ícono de serie con nombre accesible "Parte de una serie". DEBE distinguirse de una tarjeta de reserva y de las demás celdas sin depender solo del color (por el rótulo, el ícono y un patrón o borde propio). NO DEBE mostrar nombre de usuario, teléfono, precio, chip de cobro ni botones de contacto, de "Marcar como jugado", "Desmarcar jugado", "Cancelar turno" ni de cobro: el bloqueo no es una reserva (RES-045). Fuera del modo "Bloquear turnos" (ADM-048), la celda DEBE poder recibir foco y, al tocarla o con `Enter` o `Espacio`, abrir el detalle del bloqueo (ADM-051). Su alto es el de las demás celdas (ADM-044). El bloqueo de una cancha inactiva se muestra en su columna "Inactiva" igual que una reserva.

La carga de un turno manual DEBE ofrecer en su selector de horario únicamente los turnos de la cancha elegida en la fecha elegida (CAN-022), con el rótulo de su hora de inicio ("HH:MM hs"); si la cancha no tiene turnos ese día, el selector DEBE quedar vacío con "La cancha no tiene turnos este día." y NO DEBE permitir confirmar. DEBE enviar `startTime` y `endTime` del turno elegido tal como los informa su horario (el fin real, no el inicio más una hora). El turno manual se valida igual que cualquier reserva (RES-004): el dueño NO puede cargar turnos fuera del horario de la cancha, ni sobre un turno bloqueado (RES-007).

La tabla DEBE ser simétrica con cualquier cantidad de canchas: todas las columnas de canchas tienen el mismo ancho, con un ancho mínimo por cancha de 200 px, y la columna del horario tiene un ancho fijo. Todas las filas tienen el mismo alto (ADM-044), también las de las celdas "En curso", "Fuera de horario" y "Bloqueado" y las de madrugada. Cuando las columnas no caben en pantalla, la tabla DEBE desplazarse en horizontal y la columna del horario DEBE quedar fija a la izquierda, con fondo propio, durante el desplazamiento; el desplazamiento vertical y el encabezado fijo se rigen por ADM-044. Un nombre de cancha o de usuario más largo que su columna NO DEBE ensanchar la columna: se recorta y el nombre completo de la cancha queda disponible como texto del encabezado. La fecha se elige con el campo de fecha de ADM-034. El modo de selección de turnos para bloquear (ADM-048 a ADM-050) se superpone a esta grilla sin cambiarla fuera de él.

Al cambiar de fecha, la grilla anterior DEBE quedar en pantalla, dibujada con la fecha de sus propios datos (columnas, turnos y celdas "En curso" o pasadas), atenuada como las estadísticas (ADM-043, tras unos 150 ms) hasta que llegue la nueva, que DEBE aparecer con un fundido breve (sin él con movimiento reducido). Mientras hay un pedido de la agenda en curso, la grilla NO DEBE aceptar acciones (`inert`) y DEBE marcarse como ocupada (`aria-busy`), de modo que una celda "Libre" de la fecha anterior no pueda reservar ni bloquear en la nueva. Volver a pedir la misma fecha NO DEBE atenuar ni fundir la grilla. El mensaje "Cargando grilla del día..." queda para la primera carga o cuando no hay una grilla anterior. Si falla el pedido de una fecha distinta de la que está en pantalla, DEBE mostrar "No se pudo cargar la grilla del día." y NO DEBE dejar la grilla anterior como si fuera la de la fecha elegida; si falla el pedido de la misma fecha, conserva la grilla. Cambiar de fecha con el modo "Bloquear turnos" activo sale del modo y limpia la selección.

Motivo: la etiqueta "Transferencia" o "Efectivo" no reflejaba el cobro real y mostraba "Efectivo" para Mercado Pago; con muchas canchas las columnas tomaban el ancho de su contenido y la grilla se deformaba; la celda ocupada, sin alto propio, hacía que las filas y las tarjetas vecinas midieran distinto; la grilla era fija (08:00 a 22:00, una fila por hora) y buscaba la reserva por coincidencia exacta de la hora de inicio, por lo que no podía mostrar turnos de otra duración, con minutos o de madrugada, y una reserva fuera de esas horas desaparecía; el bloqueo de turnos no tenía celda propia: se habría mostrado como una reserva de precio 0; y el estado de la reserva no se distinguía en la tarjeta.
(Previously: la tarjeta no incluía el estado de la reserva entre sus datos, y al cambiar de fecha o volver a pedir la agenda la grilla se reemplazaba por "Cargando grilla del día...".)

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

#### Escenario: Grilla anterior mientras llega la nueva

- Dada la grilla del 12 en pantalla
- Cuando el dueño elige el 13 y la respuesta todavía no llegó
- Entonces sigue la grilla del 12, atenuada, sin aceptar clics ni teclado, y la página no cambia de altura; al llegar, aparece la del 13 con un fundido

#### Escenario: Respuestas fuera de orden

- Dado el dueño que elige el 13 y enseguida el 14
- Cuando la respuesta del 13 llega después de elegir el 14
- Entonces se ignora y la grilla termina mostrando el 14

#### Escenario: Refresco de la misma fecha

- Dada la grilla del 12 en pantalla
- Cuando el dueño pulsa "Refrescar" o marca una reserva como jugada
- Entonces la grilla no se reemplaza por el mensaje de carga ni se atenúa

#### Escenario: Falla la carga de otra fecha

- Dada la grilla del 12 en pantalla
- Cuando el dueño elige el 13 y el pedido falla
- Entonces se muestra "No se pudo cargar la grilla del día." y no la grilla del 12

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

### ADM-013: Historial de reservas del panel

La pestaña "Todas las Reservas" DEBE pedir `GET /bookings/admin/all` al activarse y listar cada reserva con el nombre de la cancha, el estado, la fecha y la hora de inicio en UTC, el deporte, el usuario (nombre completo o correo) y el precio formateado `es-AR`. El estado DEBE mostrarse con su etiqueta en español: `PENDING` "Pendiente", `CONFIRMED` "Confirmada", `CANCELLED` "Cancelada", `COMPLETED` "Jugada" y `EXPIRED` "Vencida", con un color de estado propio del tema vigente (aviso para `PENDING`, éxito para `CONFIRMED`, error para `CANCELLED`, información para `COMPLETED` y neutro para `EXPIRED`), presentado según ADM-060. Cada reserva del historial DEBE mostrarse en una tarjeta con el fondo y el borde de su estado. Cada tema (ADM-059) DEBE definir ambos como valores opacos para los cinco estados: los de `PENDING`, `CONFIRMED` y `COMPLETED` son los de la tarjeta de la grilla (ADM-063), los de `CANCELLED` son del matiz de error y los de `EXPIRED`, del neutro. En los cinco temas, todos los textos de la tarjeta (datos, palabra de estado, insignias, precio y botones) DEBEN contrastar al menos 4,5:1 contra su fondo en reposo, salvo el texto de un botón con fondo propio, que contrasta contra ese fondo; el borde de la tarjeta, al menos 3:1 contra la superficie que la rodea, y los bordes de sus botones, al menos 3:1 contra el fondo de la tarjeta. La disposición y las acciones de la fila no cambian, y sus textos tampoco, salvo las etiquetas de pago.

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

Motivo: los colores por estado estaban fijados como matices concretos (ámbar, verde, rojo y gris), que no valen para cinco temas; la reserva jugada se confundía con la vencida al compartir el neutro; y el dueño quiere reconocer cada estado con el mismo color que tiene en la grilla, y la situación de pago de un vistazo.
(Previously: `COMPLETED` se rotulaba "Completada" y usaba el neutro, no había filtros por estado ni por pago y las filas no tenían color de fondo.)

#### Escenario: Listado con reservas

- Dado un administrador con reservas en su negocio en distintos estados
- Cuando abre la pestaña "Todas las Reservas"
- Entonces se listan con su estado y solo las `PENDING` y `CONFIRMED` tienen el botón "Cancelar"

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

### ADM-017: Reembolso pendiente y reembolso manual en el panel

El panel DEBE mostrar, en "Todas las Reservas", para cada reserva con pagos pendientes de reembolso, la lista de esos pagos (los que tienen motivo de reembolso y no tienen `refundedAt`, PAG-026) con su monto y la etiqueta de su motivo: `AMOUNT_MISMATCH` "monto no coincide", `SLOT_TAKEN` "pago sin turno", `PAID_AFTER_CANCEL` "pagó después de cancelar", `DUPLICATE_PAYMENT` "pago duplicado" y `OWNER_DISCRETION` "a criterio del canchero" (DP-11). Los motivos distintos de `OWNER_DISCRETION` se presentan como "Reembolso obligatorio" (`refundDue` `REQUIRED`, PAG-023) y `OWNER_DISCRETION` como "Seña sin reembolsar" (`AT_DISCRETION`). La reserva con `refundDue` no nulo DEBE mostrar en su primera línea la etiqueta "Devolución pendiente" (ADM-013), la misma con `REQUIRED` y con `AT_DISCRETION`, y ninguna si es nulo. La diferencia entre el reembolso obligatorio y el que queda a criterio del dueño DEBE leerse en la etiqueta de cada pago de la lista, en la misma tarjeta: "Reembolso obligatorio: <motivo>" o "Seña sin reembolsar: a criterio del canchero". DEBE ofrecer un botón "Reembolsar" por cada pago de la lista. Al pulsarlo DEBE pedir confirmación y, si se acepta, invocar el reembolso de ese pago (PAG-024) y quitarlo de la lista de pendientes cuando el servidor responde con éxito, sin afectar a los demás pagos de la reserva. Si falla, DEBE mostrar el aviso de error y mantener el pago en la lista. NO DEBE ofrecer el botón en pagos sin motivo de reembolso ni en pagos ya reembolsados.

Motivo: la primera línea identifica la devolución con la misma etiqueta que su filtro, y el detalle de cada pago conserva si es obligatoria.
(Previously: el rótulo de la reserva decía "Reembolso obligatorio" o "Seña sin reembolsar" según `refundDue`.)

#### Escenario: Devolución obligatoria

- Dada una reserva con `refundDue` `REQUIRED`
- Cuando se muestra el historial
- Entonces la reserva muestra la etiqueta "Devolución pendiente" y su pago dice "Reembolso obligatorio" con su motivo

#### Escenario: Devolución a criterio del dueño

- Dada una reserva con `refundDue` `AT_DISCRETION`
- Cuando se muestra el historial
- Entonces la reserva muestra la etiqueta "Devolución pendiente" y su pago dice "Seña sin reembolsar: a criterio del canchero"

#### Escenario: Reembolso confirmado

- Dada una reserva `CANCELLED` con un pago `OWNER_DISCRETION` sin reembolsar
- Cuando el administrador pulsa "Reembolsar" en ese pago y acepta
- Entonces se invoca el reembolso de ese pago y deja de figurar entre los pendientes

#### Escenario: Pago sin turno

- Dada una reserva `EXPIRED` con un pago `SLOT_TAKEN` sin reembolsar
- Cuando se muestra el historial
- Entonces figura el pago con la etiqueta "pago sin turno" como reembolso obligatorio y el botón "Reembolsar"

#### Escenario: Monto no coincide

- Dada una reserva `PENDING` o `CONFIRMED` con un pago `AMOUNT_MISMATCH` sin reembolsar
- Cuando se muestra el historial
- Entonces figura el pago con la etiqueta "monto no coincide", con el botón "Reembolsar" y sin cambiar el estado visible de la reserva

#### Escenario: Pagó después de cancelar

- Dada una reserva `CANCELLED` con un pago `PAID_AFTER_CANCEL` sin reembolsar
- Cuando se muestra el historial
- Entonces figura el pago con la etiqueta "pagó después de cancelar" y el botón "Reembolsar"

#### Escenario: Pago duplicado

- Dada una reserva con un pago `DUPLICATE_PAYMENT` sin reembolsar
- Cuando se muestra el historial
- Entonces figura el pago con la etiqueta "pago duplicado" y el botón "Reembolsar"

#### Escenario: A criterio del canchero

- Dada una reserva `CANCELLED` por el invitado que ya tenía la seña pagada al cancelarse
- Cuando se muestra el historial
- Entonces figura el pago con la etiqueta "a criterio del canchero" y el botón "Reembolsar"

#### Escenario: Varios pagos a reembolsar

- Dada una reserva con un pago `AMOUNT_MISMATCH` y otro `DUPLICATE_PAYMENT` sin reembolsar
- Cuando el administrador reembolsa solo el primero
- Entonces el segundo sigue en la lista con su botón

#### Escenario: Confirmación rechazada

- Dado un pago pendiente de reembolso
- Cuando el administrador rechaza la confirmación
- Entonces no se envía ningún pedido

#### Escenario: Falla del reembolso

- Dado que el servidor responde un error
- Cuando se acepta el reembolso
- Entonces se muestra el aviso de error y el pago sigue en la lista de pendientes

#### Escenario: Reserva sin pagos a reembolsar

- Dada una reserva sin pagos, o cuyos pagos no tienen motivo de reembolso o ya fueron reembolsados
- Cuando se muestra el panel
- Entonces no se ofrece ningún botón "Reembolsar"

### ADM-025: Cobro y medio final en el panel

El panel DEBE mostrar, en la "Grilla del Día" y en "Todas las Reservas", para cada reserva `CONFIRMED` o `COMPLETED` (PAG-032): la seña o el monto cobrado en línea, si lo hay, el saldo pendiente y el medio de cobro final ("Efectivo", "Mercado Pago" o "Sin registrar"). En las reservas `CONFIRMED` o `COMPLETED` con saldo pendiente DEBE ofrecer "Registrar cobro", que pide elegir el medio (efectivo o Mercado Pago), sin campo de monto, e invoca PAG-030. En las que tienen un cobro en el lugar DEBE permitir cambiar el medio y borrar el cobro, esto último con confirmación (PAG-031). El registro del cobro NO DEBE marcar la reserva como jugada, ni marcarla DEBE registrar el cobro. Tras una respuesta correcta DEBE reflejar los datos devueltos por el servidor sin recargar la página; ante un error DEBE mostrar el `detail` o `message` y conservar lo anterior.

En "Todas las Reservas" esos datos y esas operaciones se muestran en la fila de la reserva, a la vista. En la "Grilla del Día" la tarjeta (ADM-012) NO DEBE mostrar esos datos completos ni los botones de cobro: DEBE mostrar un único chip de estado de cobro y los datos completos y las operaciones de cobro (registrar, cambiar el medio y borrar) DEBEN estar en el detalle de la reserva (ADM-045). El chip DEBE ocupar una sola línea, DEBE mostrarse en las reservas `PENDING` vigentes, `CONFIRMED` y `COMPLETED` de la grilla, y DEBE tener exactamente estos textos, con los montos formateados `es-AR` con prefijo `$`:

| Situación de la reserva | Texto del chip |
|---|---|
| `PENDING` vigente | "Pendiente de pago" |
| Seña pagada en línea de `X` y saldo `Y` mayor que 0 | "Seña $X · Saldo $Y" |
| Sin seña pagada en línea y saldo `Y` mayor que 0 | "Saldo $Y" |
| Saldo 0, ya sea cobrado en línea o en el lugar | "Pagada" |

El chip NO DEBE mostrar el medio de cobro ni la fecha del cobro: esos datos figuran solo en el detalle. Una reserva `COMPLETED` DEBE conservar el chip. El chip DEBE reflejar los datos que devuelve el servidor tras una operación de cobro, sin recargar la página. La tarjeta NO DEBE ofrecer un botón "Cobrar": cobrar, cambiar y borrar el cobro se hacen desde el detalle.

Motivo: el dueño marca el cobro en la cancha y necesita ver con qué medio se pagó cada reserva; y la tarjeta compacta de la grilla (ADM-044) resume el cobro y lo opera desde el detalle para no cambiar de tamaño.
(Previously: el escenario de la reserva jugada exigía que la tarjeta se viera atenuada; las reglas de cobro no cambian.)

#### Escenario: Registrar el saldo
- Dada una reserva `CONFIRMED` de 1000 con seña pagada de 300 en la grilla
- Cuando el dueño abre su detalle y registra el cobro en efectivo
- Entonces el detalle muestra saldo 0 y medio "Efectivo", la tarjeta pasa del chip "Seña $300 · Saldo $700" a "Pagada" y la reserva sigue sin estar marcada como jugada

#### Escenario: Registrar el saldo en el historial
- Dada una reserva `CONFIRMED` de 1000 con seña pagada de 300 en "Todas las Reservas"
- Cuando el dueño registra el cobro en efectivo desde la fila
- Entonces la fila muestra saldo 0 y medio "Efectivo", y la reserva sigue sin estar marcada como jugada

#### Escenario: Sin saldo pendiente
- Dada una reserva con el total pagado en línea
- Cuando se muestra en el panel
- Entonces el historial y el detalle de la grilla indican "Mercado Pago" y no ofrecen "Registrar cobro", y la tarjeta muestra "Pagada"

#### Escenario: Corregir el medio
- Dada una reserva con cobro registrado en efectivo
- Cuando el dueño lo cambia a Mercado Pago, desde el detalle en la grilla o desde la fila en el historial
- Entonces la reserva muestra "Mercado Pago" en el detalle o en la fila, y la tarjeta conserva el chip "Pagada"

#### Escenario: Borrar el cobro
- Dada una reserva con cobro registrado, de 1000 sin seña
- Cuando el dueño lo borra y confirma, desde el detalle o desde la fila
- Entonces vuelve a mostrar saldo pendiente, "Sin registrar" y "Registrar cobro", y en la grilla la tarjeta muestra "Saldo $1.000"

#### Escenario: Reserva anterior al cambio
- Dada una reserva `COMPLETED` anterior al cambio, sin pagos ni cobro
- Cuando se muestra en el historial
- Entonces figura "Sin registrar" y ofrece "Registrar cobro"

#### Escenario: Estados sin cobro
- Dada una reserva `PENDING`, `CANCELLED` o `EXPIRED`
- Cuando se muestra en el panel
- Entonces no ofrece "Registrar cobro" ni correcciones, y si es una `PENDING` vigente de la grilla su tarjeta muestra el chip "Pendiente de pago"

#### Escenario: Chip con seña pagada y saldo
- Dada una reserva `CONFIRMED` de 1000 con seña pagada de 300
- Cuando se muestra en la grilla
- Entonces el chip dice "Seña $300 · Saldo $700"

#### Escenario: Chip sin seña con saldo
- Dada una reserva `CONFIRMED` de 1000 sin seña pagada en línea, cobrable en el lugar
- Cuando se muestra en la grilla
- Entonces el chip dice "Saldo $1.000"

#### Escenario: Chip de reserva pagada
- Dada una reserva con el total pagado en línea, y otra con el saldo cobrado en el lugar
- Cuando se muestran en la grilla
- Entonces ambas muestran el chip "Pagada", sin el medio de cobro ni la fecha

#### Escenario: Chip de una reserva jugada
- Dada una reserva `COMPLETED` con saldo cobrado
- Cuando se muestra en la grilla
- Entonces la tarjeta muestra "Jugada" con los colores de jugada (ADM-063), sin atenuarse, y el chip dice "Pagada"

#### Escenario: El chip no muestra el medio ni la fecha
- Dada una reserva con cobro en el lugar registrado en efectivo el 15/12/2026
- Cuando se muestra su tarjeta
- Entonces el chip no contiene "Efectivo", "Mercado Pago" ni la fecha, que figuran en el detalle

#### Escenario: Sin botón de cobro en la tarjeta
- Dada una reserva `CONFIRMED` con saldo pendiente en la grilla
- Cuando se muestra su tarjeta
- Entonces no hay botón "Cobrar" ni "Registrar cobro" en la tarjeta, y "Registrar cobro" está en el detalle

#### Escenario: Error al registrar el cobro desde el detalle
- Dado el detalle de una reserva con saldo pendiente
- Cuando el servidor responde un error con un `detail` al registrar el cobro
- Entonces el detalle muestra ese `detail` y la tarjeta conserva el chip anterior

### ADM-035: Estadísticas del período elegido

El panel DEBE mostrar tarjetas de estadística de un único período: "Recaudación" (el `neto` del `total` de `GET /admin/recaudacion`, formateado `es-AR` con prefijo `$`, con su desglose "En línea", "En el lugar" y "Devuelto" debajo), "Reservas Confirmadas" (`confirmedCount`) y "Reservas Canceladas" (`cancelledCount`) de `GET /admin/metrics`, al mismo nivel (misma altura, y el ícono, la etiqueta y el valor en la misma posición vertical en las tres; el desglose queda debajo de esa fila sin desalinear las otras dos), con un título que indica el período. El panel NO DEBE mostrar `totalRevenueARS`. Mientras cargan por primera vez DEBE mostrar "..." y, si no hay valor, 0. Las tarjetas son operativas y por eso se mantienen en "Grilla del Día" y en "Todas las Reservas"; no se muestran en "Estadísticas" (ADM-040):

- En la pestaña "Grilla del Día", encima de la grilla, el período es la fecha elegida en el campo de fecha de la grilla (ADM-012, ADM-034): un solo día, con `startDate` igual a `endDate`, y el título "Resumen del día" seguido de esa fecha.
- En la pestaña "Todas las Reservas", debajo del filtro, el período sigue el filtro (ADM-013): en el modo "Día", esa fecha; en el modo "Mes", ese mes (del día 1 al último día); y en el modo "Todas" NO DEBE mostrar tarjetas.

Las tarjetas DEBEN pedir `GET /admin/metrics` y `GET /admin/recaudacion` (ADM-026) con el período mostrado y volver a pedirlos al cambiar la fecha, el modo o el mes. Mientras cargan un período nuevo DEBEN conservar el título y los valores del período anterior, atenuados y con `aria-busy`, hasta que lleguen los nuevos, sin ocultar la grilla ni el listado; "..." queda para la primera carga o cuando no hay valores anteriores. La atenuación DEBE ser una transición de opacidad con un retraso corto (unos 150 ms), de modo que una respuesta rápida no parpadee, y estas tarjetas NO DEBEN contar hasta el valor. Tras una acción del dueño (ADM-033) DEBEN volver a pedirse sin indicador de carga. Si falla alguno de los dos pedidos, DEBEN mostrar "No se pudo cargar el resumen." con un botón "Reintentar", registrar el error en la consola y conservar los valores mostrados antes; la grilla y el listado siguen disponibles. Los conteos son por fecha de creación de la reserva (ADM-004) y la recaudación por fecha de ingreso del dinero (ADM-026): ambos del período mostrado, no de la fecha del turno.

Las tarjetas son siempre de todo el negocio: NO DEBEN filtrarse por la cancha elegida en el selector de "Todas las Reservas" (ADM-013), y sus pedidos NO DEBEN incluir `courtId`. Cuando hay una cancha elegida en ese selector, el título de las tarjetas DEBE agregar "(todas las canchas)" al título del período, para que el dueño no confunda su alcance; sin una cancha elegida ("Todas las canchas") y en la "Grilla del Día" el título no lo lleva.

Motivo: el dueño veía el dinero solo por mes; necesita ver cuánto entró el día que mira en la grilla o el período que filtra en el historial; y con una cancha elegida en el historial las tarjetas podían confundirse con estadísticas de esa cancha.
(Previously: las tarjetas no distinguían el alcance cuando el historial se filtraba por cancha, porque ese filtro no existía; el título solo indicaba el período. Además, al cambiar de período las tarjetas pasaban por "...".)

#### Escenario: Día de la grilla
- Dado el dueño en la pestaña "Grilla del Día" con la fecha elegida 12 de diciembre de 2026
- Cuando se muestra la pestaña
- Entonces encima de la grilla aparecen las tres tarjetas con el título "Resumen del día" y esa fecha, pedidas con `startDate=2026-12-12` y `endDate=2026-12-12`

#### Escenario: Cambio de fecha de la grilla
- Dada la grilla con tarjetas del día 12
- Cuando el dueño elige el día 11 en el campo de fecha
- Entonces las tarjetas conservan el título y los valores del día 12, atenuados, hasta recibir los del día 11, sin pasar por "...", y la grilla se actualiza según ADM-012

#### Escenario: Filtro Día
- Dado el dueño en "Todas las Reservas" con el filtro "Día" y la fecha 15 de diciembre de 2026
- Cuando se muestra la pestaña
- Entonces debajo del filtro aparecen las tarjetas de ese día, pedidas con `startDate=2026-12-15` y `endDate=2026-12-15`, y al cambiar la fecha se vuelven a pedir

#### Escenario: Filtro Mes
- Dado el dueño en "Todas las Reservas" con el filtro "Mes" en diciembre de 2026
- Cuando se muestra la pestaña
- Entonces aparecen las tarjetas de ese mes, pedidas con `startDate=2026-12-01` y `endDate=2026-12-31`, y al avanzar a enero de 2027 se piden con `startDate=2027-01-01` y `endDate=2027-01-31`

#### Escenario: Filtro Todas sin tarjetas
- Dado el dueño en "Todas las Reservas" con el filtro "Todas"
- Cuando se muestra la pestaña
- Entonces no aparecen tarjetas de estadísticas ni se piden las estadísticas de un período (el dueño ve el mes en la pestaña "Estadísticas", ADM-039), también con una cancha elegida

#### Escenario: Error con reintento
- Dado que `GET /admin/metrics` o `GET /admin/recaudacion` fallan para el período mostrado
- Cuando se muestran las tarjetas
- Entonces aparece "No se pudo cargar el resumen." con "Reintentar", el error se registra en la consola y la grilla o el listado siguen disponibles; al pulsar "Reintentar" y responder el servidor, las tarjetas muestran los valores y el aviso desaparece

#### Escenario: Actualización tras una acción
- Dada la grilla del día con tarjetas del día en pantalla
- Cuando el dueño registra el cobro en el lugar de una reserva y el servidor responde 200
- Entonces las tarjetas del día se vuelven a pedir sin "..." y reflejan el cobro

#### Escenario: Cancha elegida en el modo "Día"
- Dado el dueño en "Todas las Reservas" con el filtro "Día" (15 de diciembre de 2026) y la cancha 1 elegida
- Cuando se muestra la pestaña
- Entonces las tarjetas son de todo el negocio, se piden con `startDate=2026-12-15` y `endDate=2026-12-15` y sin `courtId`, y su título agrega "(todas las canchas)"

#### Escenario: Cancha elegida en el modo "Mes"
- Dado el dueño en "Todas las Reservas" con el filtro "Mes" (diciembre de 2026) y la cancha 1 elegida
- Cuando se muestra la pestaña
- Entonces las tarjetas se piden con `startDate=2026-12-01` y `endDate=2026-12-31`, sin `courtId`, con el título "(todas las canchas)", mientras la lista muestra solo la cancha 1

#### Escenario: Sin cancha elegida
- Dado el dueño en "Todas las Reservas" con el filtro "Día" y "Todas las canchas"
- Cuando se muestran las tarjetas
- Entonces su título no incluye "(todas las canchas)"

#### Escenario: Cambiar la cancha no repite el pedido de estadísticas
- Dadas las tarjetas del día 15 en pantalla con "Todas las canchas"
- Cuando el dueño elige la cancha 1
- Entonces el listado se vuelve a pedir con `courtId`, las tarjetas conservan sus valores y su título pasa a incluir "(todas las canchas)"

#### Escenario: Primera carga de las tarjetas
- Dada la pestaña recién abierta, sin valores anteriores
- Cuando los pedidos del período todavía no respondieron
- Entonces las tarjetas muestran "..."

### ADM-041: Gráficos del tablero

La pestaña "Estadísticas" DEBE mostrar, del mes elegido, los siguientes gráficos, cada uno con su título y el criterio de fecha en su leyenda ("por fecha de ingreso" o "por fecha del turno"), dibujados sin dependencias de gráficos de terceros y con la leyenda en texto:

1. "Ingresos por día" (por fecha de ingreso, `porDia` de ADM-026): una columna por día del mes con "En línea" y "En el lugar" apilados y las devoluciones como columna negativa bajo el eje. Con el modo "Día", el día elegido DEBE resaltarse con un borde y una etiqueta.
2. "Composición de ingresos" (por fecha de ingreso, `total` de ADM-026): una barra al 100 % de "En línea" frente a "En el lugar", con "Devuelto" en texto.
3. "Turnos por estado" (por fecha del turno, `total.estados`): una barra de composición de jugados, confirmados, pendientes y cancelados, con la cantidad de cada uno. Cada parte DEBE usar el tono de su estado de reserva (ADM-013): jugados información, confirmados éxito, pendientes aviso y cancelados error, también en su leyenda.
4. "Ocupación por cancha" (por fecha del turno): una barra horizontal por cada cancha de `porCancha`, ordenadas de mayor a menor ocupación (empates por nombre), con las horas y el porcentaje; las canchas sin capacidad (inactivas o con `minutosOfrecidos` 0) van al final, rotuladas "Inactiva" o con porcentaje "—", mostrando solo sus horas. La nota del horario de ADM-040 DEBE verse en el gráfico.
5. "Horarios con más demanda" (por fecha del turno, `porHora`): una columna por hora desde la menor entre las 08:00 y la primera hora con turnos, hasta la mayor entre las 22:00 y la última hora con turnos.
6. "Turnos por día de la semana" (por fecha del turno, `porDiaSemana`): siete columnas ordenadas de lunes a domingo.

Cada gráfico DEBE mostrar el valor de cada barra o columna en un texto asociado (información emergente) y los montos con formato `es-AR` con prefijo `$`. Cada gráfico DEBE tener una tabla alternativa con los mismos datos (ADM-042). Con el eje de días en pantallas angostas, el gráfico 1 PUEDE rotular un día de cada cinco; los días de su tabla se rigen por ADM-042.

En "Ingresos por día", cada elemento de la leyenda ("En línea", "En el lugar" y "Devuelto") DEBE ser un botón con `aria-pressed` (verdadero con la serie visible) que oculta y vuelve a mostrar esa serie en el dibujo. Las tres series empiezan visibles y vuelven a estarlo al cambiar de mes o de pestaña. Ocultar una serie NO DEBE cambiar el color de las demás, los totales de la leyenda, el resumen textual, la tabla alternativa, las tarjetas ni los demás gráficos, ni enviar pedidos. Con las tres ocultas, el dibujo no muestra columnas y la leyenda permite volver a mostrarlas. Las leyendas de los demás gráficos NO cambian de comportamiento.

Motivo: dar al dueño una lectura visual del ritmo de caja, la calidad de la demanda y las horas y canchas más usadas, que insumen decisiones de precios y horarios; poder aislar una serie de ingresos; y que un color signifique siempre lo mismo para el estado de una reserva.
(Previously: las series de "Ingresos por día" no se podían ocultar, "Turnos por estado" no fijaba tonos y la tabla del gráfico 1 traía siempre todos los días.)

#### Escenario: Ingresos por día
- Dado diciembre de 2026 con ingresos en línea el día 2, en el lugar el día 5 y una devolución el día 7
- Cuando se muestra el gráfico "Ingresos por día"
- Entonces hay 31 columnas, la del 2 con la parte "En línea", la del 5 con la parte "En el lugar" y la del 7 como columna negativa bajo el eje

#### Escenario: Día resaltado
- Dado el modo "Día" con el 12 de diciembre
- Cuando se muestra "Ingresos por día"
- Entonces la columna del 12 tiene un borde y una etiqueta que la distinguen de las demás

#### Escenario: Criterio rotulado
- Dados los seis gráficos
- Cuando se muestran
- Entonces "Ingresos por día" y "Composición de ingresos" dicen "por fecha de ingreso" y los otros cuatro "por fecha del turno"

#### Escenario: Composición de ingresos
- Dado un mes con $30.000 en línea, $10.000 en el lugar y $4.000 devueltos
- Cuando se muestra "Composición de ingresos"
- Entonces la barra muestra 75 % en línea y 25 % en el lugar, con "Devuelto $4.000" en texto

#### Escenario: Ocupación por cancha ordenada
- Dadas tres canchas con ocupación de 20 %, 75 % y 50 % y una cancha inactiva con turnos
- Cuando se muestra "Ocupación por cancha"
- Entonces las barras van en el orden 75 %, 50 %, 20 % y al final la inactiva rotulada "Inactiva" con sus horas y sin porcentaje

#### Escenario: Muchas canchas
- Dado un negocio con 12 canchas
- Cuando se muestra "Ocupación por cancha"
- Entonces hay una fila por cancha, sin superponerse ni desbordar el contenedor

#### Escenario: Rango de horas
- Dado un mes con turnos solo entre las 10:00 y las 21:00
- Cuando se muestra "Horarios con más demanda"
- Entonces el eje va de 08:00 a 22:00

#### Escenario: Turnos fuera del rango habitual
- Dado un mes con un turno a las 06:00 y otro a las 23:00
- Cuando se muestra "Horarios con más demanda"
- Entonces el eje va de 06:00 a 23:00

#### Escenario: Día de la semana
- Dados turnos el domingo y el lunes
- Cuando se muestra "Turnos por día de la semana"
- Entonces el lunes es la primera columna y el domingo la última

#### Escenario: Turnos por estado
- Dado un mes con 10 jugados, 5 confirmados, 2 pendientes y 3 cancelados
- Cuando se muestra "Turnos por estado"
- Entonces la barra muestra las cuatro partes con sus cantidades en texto, con los tonos de información, éxito, aviso y error respectivamente, iguales en la leyenda

#### Escenario: Ocultar una serie
- Dado "Ingresos por día" con $30.000 en línea, $10.000 en el lugar y $4.000 devueltos
- Cuando el dueño pulsa "En línea" en la leyenda
- Entonces su botón queda con `aria-pressed` falso, el dibujo no muestra las partes "En línea", "En el lugar" y "Devuelto" conservan su color, la leyenda sigue diciendo $30.000, y la tabla y las tarjetas no cambian; al pulsarlo otra vez la serie vuelve

#### Escenario: Todas las series ocultas
- Dado "Ingresos por día" con movimientos
- Cuando el dueño oculta las tres series
- Entonces no hay columnas dibujadas, no aparece "Sin ingresos en <mes>.", los tres botones siguen disponibles con `aria-pressed` falso y la tabla conserva sus filas

#### Escenario: Cambio de mes
- Dada la serie "Devuelto" oculta en diciembre de 2026
- Cuando el dueño elige noviembre de 2026
- Entonces las tres series están visibles

#### Escenario: Series desde el teclado
- Dado el foco en el botón "En el lugar" de la leyenda
- Cuando el dueño presiona `Enter` o `Espacio`
- Entonces la serie se oculta, el foco sigue en el botón y su nombre accesible incluye "En el lugar"

#### Escenario: Otros gráficos de columnas
- Dados "Horarios con más demanda" y "Turnos por día de la semana"
- Cuando se muestran sus leyendas
- Entonces no ofrecen botones para ocultar series

### ADM-042: Accesibilidad de los gráficos

Cada gráfico de ADM-041 DEBE ser una figura con su título y su criterio de fecha como leyenda. El dibujo DEBE tener rol de imagen y un nombre accesible que apunte a un resumen textual generado con los datos (por ejemplo, "Ingreso neto máximo: $25.000 el lunes 7 de diciembre. Total del mes: $120.000."), y cada barra o columna DEBE tener un texto con su valor. Cada gráfico DEBE ofrecer, accesible por teclado, un control "Ver datos en tabla" que despliega una tabla real (con título y encabezados de columna y fila asociados) con los mismos datos que el dibujo.

La tabla de "Ingresos por día" DEBE mostrar por defecto solo los días con movimientos, es decir, con "En línea", "En el lugar" o "Devuelto" distinto de 0, aunque su neto sea 0. DEBE ofrecer un control accesible por teclado, "Ver todos los días", que expone si está activado, muestra todos los días del mes en orden y permite volver a solo los días con movimientos; vuelve a desactivado al cambiar de mes o de pestaña. En un mes sin movimientos, con el control desactivado, DEBE mostrar "Sin ingresos en <mes>." en lugar de una tabla sin filas. Las tablas de los demás gráficos muestran todos sus datos.

La información NO DEBE transmitirse solo con el color: DEBE haber una leyenda con texto y valores, un orden fijo de apilado, las devoluciones bajo el eje y con signo, y el día elegido resaltado con borde y etiqueta. Los colores de los elementos gráficos DEBEN tener un contraste de al menos 3:1 contra el fondo del panel en los cinco temas (ADM-059). Las animaciones se rigen por ADM-065 y DEBEN respetar `prefers-reduced-motion`. La disposición DEBE ser adaptable: las tarjetas en 1, 2 y 4 columnas según el ancho, los gráficos en 1 columna y en 2 desde el ancho grande, y sin desplazamiento horizontal de la página, salvo dentro de la tabla alternativa.

Motivo: un gráfico solo visual excluye a quienes usan lectores de pantalla o no distinguen colores; la tabla y el resumen garantizan que todos lean los mismos datos. El contraste pasa a ser obligatorio porque ahora se verifica con un script en cada tema. En "Ingresos por día", casi todas las filas valían $0.
(Previously: las tablas alternativas incluían siempre todos los días del mes.)

#### Escenario: Nombre accesible
- Dado un gráfico mostrado
- Cuando se inspecciona su árbol de accesibilidad
- Entonces el dibujo tiene rol de imagen y su nombre incluye el resumen textual con el valor máximo y el total

#### Escenario: Tabla alternativa
- Dado el gráfico "Ingresos por día" de diciembre de 2026 con movimientos solo los días 2, 5 y 7
- Cuando el dueño activa "Ver datos en tabla" con el teclado
- Entonces se despliega una tabla con una fila para cada uno de esos tres días y las columnas "En línea", "En el lugar", "Devuelto" y "Neto"

#### Escenario: Día con neto 0 y movimientos
- Dado un día con $5.000 en línea y $5.000 devueltos
- Cuando se muestra la tabla de "Ingresos por día"
- Entonces ese día figura, con "Neto" $0

#### Escenario: Ver todos los días
- Dada la tabla de diciembre de 2026 con tres días con movimientos
- Cuando el dueño activa "Ver todos los días" y luego lo desactiva
- Entonces primero muestra 31 filas y el control figura activado, y después vuelve a las tres filas, sin cambios en el dibujo

#### Escenario: Mes sin movimientos
- Dado diciembre de 2026 con turnos y sin movimientos de dinero
- Cuando el dueño despliega la tabla de "Ingresos por día"
- Entonces muestra "Sin ingresos en diciembre de 2026." en lugar de filas, y con "Ver todos los días" muestra los 31 días en $0

#### Escenario: Reinicio al cambiar de mes
- Dado "Ver todos los días" activado
- Cuando el dueño elige otro mes
- Entonces el control está desactivado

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

### ADM-043: Carga, error y vacío del tablero

La pestaña "Estadísticas" DEBE pedir en paralelo `GET /admin/recaudacion` y `GET /admin/ocupacion` del mes elegido (obligatorios) y los de la comparación (opcionales, ADM-040). Mientras llegan los datos de un mes nuevo, si hay un período en pantalla, DEBE conservarlo completo (sus títulos, tarjetas, comparación y gráficos, con su propio filtro, mes y período de comparación), atenuado y marcado como ocupado; el control de fecha DEBE mostrar enseguida lo elegido. La atenuación DEBE ser una transición de opacidad con un retraso corto (unos 150 ms), de modo que una respuesta rápida no parpadee. El esqueleto de carga queda para la primera carga o cuando no hay datos anteriores en pantalla (por ejemplo, tras un error), y solo se anima si el usuario no pidió movimiento reducido. NUNCA DEBE mostrar valores de un período bajo el título de otro, ni valores de una visita anterior. La región DEBE marcarse como ocupada mientras carga y, al terminar, DEBE anunciar con un texto de cortesía "Estadísticas de <mes> actualizadas" (por ejemplo, "Estadísticas de diciembre de 2026 actualizadas"). Un refresco tras una acción del dueño con el mismo mes (ADM-033) DEBE conservar los valores mostrados y NO DEBE mostrar el esqueleto.

Si falla alguno de los dos pedidos obligatorios, DEBE mostrar "No se pudieron cargar las estadísticas." con un botón "Reintentar", registrar el error en la consola y NO DEBE mostrar valores de otro período; las tarjetas muestran "—". Al pulsar "Reintentar" y responder el servidor, DEBE mostrar los datos y el aviso desaparece. Un fallo de los pedidos de comparación NO DEBE mostrar aviso (ADM-040).

Un mes sin turnos (ocupados ni cancelados) y sin movimientos de dinero DEBE mostrar las tarjetas en $0 y 0 y, en lugar de los gráficos, "No hubo turnos ni ingresos en <mes>." (por ejemplo, "No hubo turnos ni ingresos en diciembre de 2026."). Un mes con datos pero sin una serie propia DEBE mostrar en ese gráfico un mensaje en lugar de ejes vacíos: "Sin ingresos en <mes>." en "Ingresos por día" y "Composición de ingresos", y "Sin turnos en <mes>." en "Turnos por estado", "Ocupación por cancha", "Horarios con más demanda" y "Turnos por día de la semana".

Motivo: un tablero que mezcla valores de períodos distintos engaña (hallazgo 1 de G8), y un gráfico vacío sin explicación parece roto; reemplazar todo por esqueletos durante unos milisegundos hacía saltar la página al cambiar de fecha.
(Previously: todo cambio de mes reemplazaba tarjetas y gráficos por esqueletos.)

#### Escenario: Carga inicial
- Dado el dueño que abre "Estadísticas"
- Cuando los pedidos del mes todavía no respondieron
- Entonces las tarjetas y los gráficos muestran el esqueleto, la región está marcada como ocupada y no se muestran valores

#### Escenario: Cambio de mes
- Dado el mes de noviembre con sus datos en pantalla
- Cuando el dueño elige diciembre y los datos aún no llegaron
- Entonces el control muestra diciembre, y las tarjetas y los gráficos de noviembre siguen en pantalla con sus títulos de noviembre, atenuados y con `aria-busy`, sin esqueletos; al llegar, se muestran los de diciembre y se anuncia "Estadísticas de diciembre de 2026 actualizadas"

#### Escenario: Respuesta rápida
- Dado el mes de noviembre con sus datos en pantalla
- Cuando el dueño elige diciembre y la respuesta llega antes de que empiece la atenuación
- Entonces se pasa de noviembre a diciembre sin parpadeo ni cambio de altura por esqueletos

#### Escenario: Cambio de día dentro del mes
- Dado diciembre en pantalla en el modo "Día"
- Cuando el dueño elige otro día de diciembre
- Entonces no se envían pedidos y las tarjetas del día cambian sin esqueleto ni atenuado

#### Escenario: Error con reintento
- Dado que `GET /admin/recaudacion` o `GET /admin/ocupacion` fallan para el mes elegido
- Cuando se muestra la pestaña
- Entonces aparece "No se pudieron cargar las estadísticas." con "Reintentar", el error se registra en la consola y las tarjetas muestran "—"; al pulsar "Reintentar" y responder el servidor, las tarjetas muestran los valores y el aviso desaparece

#### Escenario: Error en un mes nuevo
- Dado el mes de noviembre con sus datos en pantalla
- Cuando el dueño elige diciembre y los pedidos de diciembre fallan
- Entonces no se muestran los valores de noviembre bajo "diciembre de 2026" y las tarjetas muestran "—"

#### Escenario: Mes sin datos
- Dado un mes sin turnos ni movimientos de dinero
- Cuando se muestra la pestaña
- Entonces las tarjetas muestran $0 y 0 y, en lugar de los gráficos, "No hubo turnos ni ingresos en <mes>."

#### Escenario: Turnos sin ingresos
- Dado un mes con turnos y sin ingresos
- Cuando se muestran los gráficos
- Entonces "Ingresos por día" y "Composición de ingresos" muestran "Sin ingresos en <mes>." y los demás muestran sus datos

#### Escenario: Ingresos sin turnos
- Dado un mes con ingresos y sin turnos
- Cuando se muestran los gráficos
- Entonces los gráficos de turnos, cancha, hora y día de la semana muestran "Sin turnos en <mes>." y los de ingresos muestran sus datos

#### Escenario: Refresco sin esqueleto
- Dadas las tarjetas del mes en pantalla en "Estadísticas"
- Cuando una acción del dueño vuelve a pedir el mismo mes y el servidor responde
- Entonces los valores se actualizan sin mostrar el esqueleto

### ADM-044: Grilla del día de filas iguales y desplazamiento en dos ejes

La "Grilla del Día" (ADM-012) DEBE mantener todas sus filas con el mismo alto (unos 112 px de alto de contenido más el borde; el criterio es la igualdad entre filas, con una tolerancia de 1 px, y no un valor exacto), y todas sus columnas de canchas con el mismo ancho, con un mínimo de 200 px por cancha. El alto de una fila NO DEBE depender de su contenido: una celda ocupada, una celda "Libre" y una celda "No disponible" miden lo mismo, y una tarjeta NO DEBE cambiar el alto de su fila ni el ancho de su columna, cualquiera sea la reserva (de invitado, con cuenta, carga manual del dueño, `PENDING` vigente, `CONFIRMED` o `COMPLETED`), la longitud del nombre del titular o de la cancha, el monto o la cantidad de acciones disponibles.

La tarjeta DEBE medir 96 px de alto (tolerancia de 1 px) en cualquier estado y mostrar su contenido en bloques de una sola línea cada uno: el nombre del titular, la palabra de estado en las reservas `CONFIRMED` y `COMPLETED` (ADM-063), el chip de estado de cobro (ADM-025), el precio y las acciones. Ninguna línea ni acción DEBE quedar cortada. Un texto más largo que su espacio NO DEBE partirse en una segunda línea ni hacer crecer la tarjeta: DEBE recortarse con puntos suspensivos y su texto completo DEBE estar disponible como `title` y en el detalle (ADM-045). Las acciones (ADM-012) DEBEN permanecer siempre visibles y no pueden quedar recortadas por un nombre o un chip largos. La reserva `COMPLETED` NO DEBE verse atenuada: su estado se muestra según ADM-063, sin cambiar sus dimensiones, y conserva el chip.

La grilla DEBE desplazarse en los dos ejes dentro de un único contenedor con alto máximo (nunca mayor que el alto de la ventana del navegador): cuando las filas o las columnas no caben, el contenedor se desplaza y la página no crece con él. Durante el desplazamiento, el encabezado de canchas DEBE quedar fijo arriba, la columna del horario DEBE quedar fija a la izquierda (ADM-012) y la esquina entre ambos DEBE quedar fija en los dos ejes. El encabezado, la columna del horario y la esquina DEBEN tener fondo opaco: las celdas que pasan por debajo no se ven a través de ellos. Ningún otro elemento dentro de la grilla DEBE tener su propio desplazamiento.

Motivo: la celda ocupada no tenía alto propio (de ~70 px a ~285 px según la reserva), por lo que las filas quedaban de alturas muy distintas y las tarjetas vecinas, dispares; y el encabezado de canchas se perdía al desplazarse en vertical.
(Previously: la tarjeta no tenía línea de estado, no fijaba su alto en píxeles y la reserva `COMPLETED` se veía atenuada.)

#### Escenario: Todas las filas del mismo alto
- Dado un negocio con 12 canchas (una inactiva con reservas ese día) y reservas de todas las variantes: invitado con seña y cobro en el lugar, con cuenta con saldo, `COMPLETED` con cobro, `PENDING` vigente y carga manual del dueño, en horas distintas
- Cuando se muestra la grilla
- Entonces las 15 filas miden lo mismo, con una diferencia máxima de 1 px entre ellas

#### Escenario: Celdas libres y no disponibles
- Dada una fila con una celda ocupada, una "Libre" y una "No disponible" (cancha inactiva)
- Cuando se muestra la grilla
- Entonces las tres celdas tienen el mismo alto y la fila mide lo mismo que las demás (tolerancia de 1 px)

#### Escenario: La tarjeta no cambia el alto de la fila
- Dada una fila de la grilla sin reservas, con su alto medido
- Cuando se carga en ella una reserva de invitado `CONFIRMED` con seña pagada, teléfono y nombre largo
- Entonces la fila sigue midiendo lo mismo (tolerancia de 1 px) y las filas vecinas no cambian de alto

#### Escenario: Tarjeta con todos sus bloques
- Dada una reserva de invitado `CONFIRMED` de nombre largo con seña pagada, saldo y teléfono
- Cuando se muestra su tarjeta
- Entonces mide 96 px y se ven completos en alto el nombre con "Invitado", "Confirmada", el chip, el precio y las acciones

#### Escenario: Nombre del titular largo
- Dada una reserva cuyo titular tiene un nombre y un apellido más largos que la tarjeta
- Cuando se muestra la grilla
- Entonces el nombre se recorta en una línea con puntos suspensivos, su texto completo está en el `title` y las acciones de la tarjeta siguen visibles

#### Escenario: Chip largo
- Dada una reserva con seña y saldo de siete cifras ("Seña $1.500.000 · Saldo $3.500.000")
- Cuando se muestra la grilla
- Entonces el chip ocupa una sola línea, se recorta con puntos suspensivos si no entra, su texto completo está en el `title` y el alto de la tarjeta no cambia

#### Escenario: Nombre de cancha largo
- Dada una cancha con un nombre más largo que su columna
- Cuando se muestra la grilla
- Entonces el encabezado lo recorta, no ensancha la columna y su texto completo está disponible como título (ADM-012)

#### Escenario: Reserva jugada
- Dada una reserva `COMPLETED` con cobro
- Cuando se muestra la grilla
- Entonces la tarjeta muestra "Jugada" sin verse atenuada, conserva el chip, y mide lo mismo que las demás

#### Escenario: Encabezado fijo al desplazar en vertical
- Dada una grilla más alta que su contenedor
- Cuando el dueño se desplaza hacia abajo hasta la fila de las 22:00
- Entonces el encabezado de canchas sigue visible arriba, opaco, y las celdas pasan por debajo sin verse a través de él

#### Escenario: Esquina fija
- Dada una grilla con más columnas y filas de las que caben
- Cuando el dueño se desplaza hacia la derecha y hacia abajo
- Entonces la esquina entre el encabezado y la columna del horario permanece en su lugar, por encima de ambos, sin transparencia

#### Escenario: Un único contenedor de desplazamiento
- Dada una grilla con 12 canchas
- Cuando se desplaza en cualquiera de los dos ejes
- Entonces se mueve un único contenedor y ninguna tarjeta ni celda tiene su propio desplazamiento

#### Escenario: Alto máximo del contenedor
- Dada la grilla de 15 filas (unos 1.700 px) en una ventana de alto menor
- Cuando se muestra la pestaña
- Entonces el contenedor de la grilla no supera el alto de la ventana y la página no se alarga con las filas

#### Escenario: Pantalla angosta
- Dado un ancho de pantalla de 375 píxeles
- Cuando se muestra la grilla y se desplaza
- Entonces las filas siguen midiendo lo mismo entre sí (tolerancia de 1 px), cada cancha conserva su ancho mínimo de 200 px y el encabezado y la columna del horario siguen fijos y opacos

#### Escenario: Pocas canchas
- Dado un negocio con 1 o 2 canchas
- Cuando se muestra la grilla en una pantalla ancha
- Entonces las filas miden lo mismo entre sí (tolerancia de 1 px) y las columnas de canchas se reparten el ancho disponible por igual (ADM-012)

### ADM-047: Editor de horarios de la pestaña "Canchas"

La pestaña "Canchas" DEBE ofrecer "Horarios" en cada cancha de la lista, activa o inactiva, que abre un editor con los 7 días de la semana, de lunes a domingo. Cada día DEBE permitir dejarlo cerrado o elegir la apertura, el cierre y la duración del turno. Las horas DEBEN ofrecerse en pasos de 15 minutos (de 00:00 a 23:45) y la duración entre 15 minutos y 4 horas en pasos de 15 minutos, con los mismos límites del servidor (CAN-020). El editor DEBE partir de `schedules` de la cancha (ADM-046); un día sin fila DEBE mostrarse con el horario por defecto (08:00 a 23:00 con turnos de 60 minutos), abierto, y un día con `openTime` igual a `closeTime` DEBE mostrarse cerrado.

En una pantalla ancha el editor DEBE abrirse en una ventana ancha y mostrar cada día en un renglón (día, "Cerrado", apertura, cierre y turno), con los rótulos de esas columnas una sola vez arriba. En una pantalla angosta cada día DEBE mostrarse en su propio bloque, uno debajo del otro, con el nombre del día, "Cerrado" y, debajo, apertura, cierre y turno con sus rótulos, sin desplazamiento horizontal. En ambas disposiciones cada control DEBE conservar su nombre accesible ("Cerrado", "Apertura", "Cierre" o "Turno") dentro de un grupo identificado con el nombre del día, y el orden de `Tab` DEBE seguir el de los días. Los avisos de error y la nota de cierre al día siguiente DEBEN mostrarse debajo del renglón de su día. Las demás ventanas de diálogo del panel NO DEBEN cambiar de ancho.

Con un cierre menor que la apertura el editor DEBE aceptarlo y mostrar la nota "cierra al día siguiente a las HH:MM" (con la hora de cierre elegida, también si es 00:00), para que no parezca un error. El editor DEBE impedir el guardado y mostrar un aviso junto al día, sin enviar el pedido, en los dos casos de la semana que el servidor rechaza (CAN-020), que el servidor valida igual: cuando el cierre de un día que cruza la medianoche pasa de la apertura del día siguiente, con "El cierre no puede pasar de la apertura del día siguiente.", y cuando la ventana de un día abierto es más corta que su duración de turno, con "La ventana de apertura es más corta que la duración del turno.".

Al guardar DEBE enviar `PUT /admin/courts/:id/horarios` con los 7 días (CAN-020), también si no se modificó ningún día. Tras una respuesta correcta DEBE reflejar los horarios devueltos por el servidor en la lista, en la grilla del día y en el turno manual, sin recargar la página, conservando el resto de los datos de la cancha (incluido `reservasFuturas`), y DEBE mostrar el aviso de CAN-021 con las cantidades devueltas. El aviso empieza siempre con "Horario guardado." y, a continuación, una frase por cada cantidad mayor que 0, en este orden: para las reservas (`reservasFueraDelHorario`), "1 reserva futura queda fuera del nuevo horario: se conserva sin cambios." si es 1, y "N reservas futuras quedan fuera del nuevo horario: se conservan sin cambios." si es mayor que 1; y para los bloqueos (`bloqueosFueraDelHorario`, que se informan aparte), "1 bloqueo futuro queda fuera del nuevo horario: se conserva sin cambios." si es 1, y "N bloqueos futuros quedan fuera del nuevo horario: se conservan sin cambios." si es mayor que 1. Cuando `bloqueosFueraDelHorario` es mayor que 0, el aviso termina además con "Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él.". Con las dos cantidades en 0 el aviso es solo "Horario guardado.". Ante un error DEBE mostrar el `detail` o `message` del servidor seguido de los mensajes de `errors` cuando la respuesta los trae (un 400 de validación trae los mensajes de CAN-020 en `errors`), o un mensaje genérico si no hay ninguno, y conservar los horarios mostrados antes. Cerrar el editor sin guardar NO DEBE enviar ningún pedido ni cambiar ningún dato.

Motivo: el modelo de horarios existía, pero el dueño solo podía dejar a todas sus canchas con el mismo horario fijo; los bloqueos que quedan fuera del nuevo horario deben informarse aparte de las reservas (P3); y con siete recuadros apilados en una ventana angosta la semana no se veía de una vez.
(Previously: no se fijaba la disposición del editor y el texto del aviso omitía la frase sobre los bloqueos que no coinciden con los turnos, que la interfaz ya mostraba.)

#### Escenario: Abrir el editor
- Dada una cancha con horario de lunes a viernes de 18:00 a 23:00 con turnos de 60 minutos y sábado y domingo cerrados
- Cuando el dueño pulsa "Horarios"
- Entonces ve los 7 días de lunes a domingo con esos valores y el sábado y el domingo marcados cerrados

#### Escenario: Un renglón por día en pantalla ancha
- Dada una pantalla de 1280 px
- Cuando el dueño abre el editor
- Entonces ve siete renglones, cada uno con día, "Cerrado", apertura, cierre y turno en la misma línea, y los rótulos una sola vez arriba

#### Escenario: Apilado en pantalla angosta
- Dada una pantalla de 360 px
- Cuando el dueño abre el editor
- Entonces cada día se ve en su propio bloque, con sus rótulos y ni la ventana ni la página se desplazan en horizontal

#### Escenario: Nombres accesibles
- Dado el editor abierto en una pantalla ancha
- Cuando se inspecciona el selector de apertura del viernes
- Entonces su nombre accesible es "Apertura" y pertenece a un grupo llamado "Viernes"

#### Escenario: Avisos debajo del renglón
- Dado el editor en una pantalla ancha con el viernes de 18:00 a 01:00 y el martes de 10:00 a 10:45 con turnos de 60 minutos
- Cuando el dueño intenta guardar
- Entonces "cierra al día siguiente a las 01:00" figura debajo del renglón del viernes y el error de ventana corta debajo del renglón del martes

#### Escenario: Otras ventanas sin cambios
- Dada la ventana de detalle de una reserva en una pantalla de 1280 px
- Cuando se abre
- Entonces tiene el mismo ancho que antes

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
- Entonces el aviso dice "Horario guardado. 2 bloqueos futuros quedan fuera del nuevo horario: se conservan sin cambios. Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él."

#### Escenario: Un solo bloqueo fuera
- Dado que el servidor responde `reservasFueraDelHorario` 0 y `bloqueosFueraDelHorario` 1
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 1 bloqueo futuro queda fuera del nuevo horario: se conserva sin cambios. Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él."

#### Escenario: Reservas y bloqueos fuera, informados aparte
- Dado que el servidor responde `reservasFueraDelHorario` 1 y `bloqueosFueraDelHorario` 3
- Cuando el dueño guarda
- Entonces el aviso dice "Horario guardado. 1 reserva futura queda fuera del nuevo horario: se conserva sin cambios. 3 bloqueos futuros quedan fuera del nuevo horario: se conservan sin cambios. Un bloqueo que no coincide con los turnos del nuevo horario también cuenta como fuera de él."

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

### ADM-060: Estilo visual común

La interfaz DEBE presentar los elementos existentes con un estilo sobrio, igual en los cinco temas:

- El estado de la reserva en "Todas las Reservas" (ADM-013), en "Mis reservas" (RES-021) y en la página de la reserva de invitado, y el chip de cobro de la tarjeta de la grilla (ADM-025), DEBEN mostrarse como la palabra o el texto vigente con una línea fina del color de estado que corresponda, sin fondo lleno propio; en la grilla, en "Todas las Reservas" y en "Mis reservas" se apoyan sobre el fondo de la tarjeta de su estado (ADM-013 y ADM-063). El chip de cobro DEBE usar aviso para "Pendiente de pago", información para "Saldo" y "Seña y saldo", y éxito para "Pagada". "Chip" sigue designando el bloque de una línea con el texto del cobro (ADM-025 y ADM-044), no una píldora con fondo.
- Las etiquetas de pago del historial ("Pagada", "Con saldo" y "Devolución pendiente", ADM-013) son la excepción: van rellenas, con el fondo, el texto y el borde de su pago, y radio de 6 px.
- Las demás insignias con fondo de color DEBEN pasar a la misma presentación de palabra con línea fina, sin fondo lleno y con el mismo texto: el estado de la seña del historial (aviso para "Seña pendiente", éxito para "Seña pagada" y "Cobrado en el lugar", devuelto para "Seña reembolsada"), el resumen de cobro de la ventana de detalle (ADM-045, con los mismos colores que el chip) y la insignia "Invitado" (neutro). El deporte de la cancha en la página de turnos no es un estado: se muestra como texto simple y tenue, sin fondo ni línea.
- La línea de estado DEBE ser una marca vertical de 2 px junto a la palabra. Los demás bordes (tarjetas, tablas, separadores y controles) DEBEN ser de 1 px, salvo el borde propio del bloqueo y el anillo interior de la opción de estado o de pago elegida (ADM-064 y RES-046). NO DEBE haber sombras marcadas ni degradados decorativos; el rayado de la celda "Fuera de horario" es un patrón y se conserva.
- Los bordes que delimitan controles (campos, selectores y botones secundarios y destructivos) DEBEN usar el borde fuerte del tema, con el contraste de ADM-059; los bordes de tarjetas, tablas y separadores son decorativos y PUEDEN usar el borde suave. Las excepciones son las tarjetas de estado, que llevan el borde de su estado; sus botones secundarios, que usan el neutro del tema porque el borde fuerte no llega a 3:1 sobre esos fondos (también cuando el mismo botón aparece en el detalle de la reserva), los botones de filtro de un estado o de un pago, que usan el borde de su color, y las etiquetas de pago, que usan el suyo.
- Botones, campos y chips DEBEN tener un radio de 6 px; tarjetas, paneles y ventanas, un radio de 8 px como máximo.
- El botón primario DEBE tener fondo de acento plano; el secundario, superficie y borde; el destructivo, texto y borde de error (un fondo lleno PUEDE usarse solo en la confirmación de una acción destructiva). Una pestaña, un filtro o un modo seleccionado PUEDE usar fondo lleno como marca de selección; un filtro de estado elegido usa el fondo de la tarjeta de su estado, y un filtro de pago elegido, el fondo y el borde de su etiqueta.
- El bloqueo de turnos DEBE conservar un patrón o borde propio, distinto de la línea de estado, de modo que se distinga de una reserva y de una celda "Libre" sin depender del color (ADM-012).
- El estilo cambia solo color, borde, radio, sombra y peso tipográfico. NO DEBE cambiar la disposición, el orden, la cantidad ni la ubicación de elementos, las dimensiones fijadas por otros requisitos (ADM-044 y ADM-056), los textos, los iconos, los flujos, el foco ni el teclado. Las excepciones por estado de la reserva son las tarjetas de la grilla (ADM-063), de "Todas las Reservas" (ADM-013) y de "Mis reservas" (RES-021), que llevan el fondo y el borde del estado, los botones de filtro de un estado o de un pago (ADM-064 y RES-046) y las etiquetas de pago del historial, que reemplazan al rótulo de reembolso (ADM-017). La página de la reserva de invitado y las tarjetas de estadísticas no cambian.

Motivo: las cajas de color llenas y el redondeo marcado daban un aspecto genérico; una palabra con línea fina informa el estado con menos ruido. El dueño y el jugador necesitan reconocer el estado de un vistazo, con el mismo color en la grilla, las listas y los filtros.
(Previously: ninguna tarjeta ni filtro podía tomar un color por el estado de la reserva.)

#### Escenario: Estado en el historial
- Dadas reservas `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED` y `EXPIRED`
- Cuando se muestra "Todas las Reservas"
- Entonces cada estado es su etiqueta de ADM-013 con una línea fina de su color, sin fondo lleno propio, sobre la tarjeta del color de su estado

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

#### Escenario: Etiquetas de pago rellenas
- Dada una tarjeta del historial con "Pagada" y "Devolución pendiente"
- Cuando se muestra
- Entonces ambas van rellenas con el color de su pago, y el estado sigue siendo una palabra con línea fina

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
