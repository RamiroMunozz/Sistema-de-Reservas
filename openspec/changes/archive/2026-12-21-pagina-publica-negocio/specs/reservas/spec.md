# Delta spec: reservas (cambio `pagina-publica-negocio`)

El jugador filtra "Mis reservas" por estado, por "Con pago en línea" y por día. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`. Los dominios `negocios` (alias del slug, nombre del negocio en la barra) y `administracion` (edición del negocio y menú de la barra) tienen sus propias deltas; `autenticacion`, `canchas` y `pagos` no cambian.

En esta delta:

- Los filtros se calculan en el navegador sobre la lista que ya devuelve `GET /bookings/my-bookings` (RES-010): NO hay parámetros ni pedidos nuevos al servidor. RES-010 y la lista blanca de campos de RES-001 no cambian.
- "Estado de la reserva" es el que muestra cada tarjeta de la página: `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED` y el `EXPIRED` efectivo (RES-035). El estado efectivo de una reserva vencida no pagada es `EXPIRED` aunque el servidor todavía la informe `PENDING` (RES-026).
- "Con pago en línea" es el criterio de cobro de una reserva `CONFIRMED` o `COMPLETED` cuyo `depositAmount` no es nulo y cuyo `paymentMethod` es `MERCADOPAGO` (el webhook fija ese medio solo al acreditar un pago en línea, así que una confirmación manual sin pago no cuenta); no es un estado, no distingue seña de total y no cuenta el cobro en el lugar (PAG-032). No promete que la reserva esté totalmente pagada.
- "Día de una reserva" es la fecha `YYYY-MM-DD` de su `startTime`, tomada como hora del negocio con rótulo UTC (primeros 10 caracteres de `startTime`), sin conversión de zona horaria (regla de tiempo de `AGENTS.md`).
- Todos los requisitos de esta delta se verifican solo en el navegador (guion G4); la función pura del filtro se cubrirá con pruebas del frontend en `calidad-ci`.

| Requisito | Tramo | Verificación |
|---|---|---|
| RES-021, RES-046 a RES-048 | T3 (frontend) | Solo navegador (G4) |

## AGREGADO

### RES-046: Filtro de "Mis reservas" por estado y por pago en línea

La página `MyBookingsPage` DEBE ofrecer un selector de una sola opción con cinco filtros, con estos rótulos y esta composición, y "Todas" seleccionado al abrir:

| Rótulo | Reservas que muestra |
|---|---|
| "Todas" | Todas |
| "Confirmadas" | Estado `CONFIRMED` o `COMPLETED` (las jugadas cuentan como confirmadas) |
| "Pendientes" | Estado `PENDING` (efectivo, sin contar las vencidas) |
| "Canceladas" | Estado `CANCELLED` o `EXPIRED` (las vencidas cuentan como canceladas) |
| "Con pago en línea" | Estado `CONFIRMED` o `COMPLETED` con `depositAmount` no nulo y `paymentMethod` `MERCADOPAGO` (el pago en línea se acreditó) |

Cada tarjeta DEBE conservar su propio rótulo de estado ("Jugada", "Vencida", "Cancelada", etc.): agrupar no cambia lo que dice cada tarjeta. "Con pago en línea" se superpone con "Confirmadas" a propósito: una reserva puede aparecer en las dos. La selección DEBE quedar indicada de forma accesible (`aria-pressed`, `aria-checked` o equivalente) y NO DEBE guardarse en la URL ni en el navegador: al recargar o salir y volver, vuelve a "Todas". Cambiar de filtro NO DEBE hacer ningún pedido al servidor ni alterar las acciones de cada reserva (cancelar, pagar).

Motivo: el jugador acumula reservas de todos los negocios y quiere encontrar las pendientes de pago, las confirmadas o las que ya pagó, sin recorrer toda la lista.

#### Escenario: Opciones y selección inicial
- Dado un jugador con reservas
- Cuando abre `/mis-reservas`
- Entonces ve las cinco opciones "Todas", "Confirmadas", "Pendientes", "Canceladas" y "Con pago en línea", con "Todas" seleccionada y todas sus reservas visibles

#### Escenario: Confirmadas incluye las jugadas
- Dadas reservas `CONFIRMED`, `COMPLETED` (jugada), `PENDING` y `CANCELLED`
- Cuando elige "Confirmadas"
- Entonces ve la `CONFIRMED` y la `COMPLETED` (con su rótulo "Jugada") y no ve las otras

#### Escenario: Pendientes no incluye las vencidas
- Dada una reserva `PENDING` vigente y una que figura como "Vencida" (`expiresAt` pasado, RES-035)
- Cuando elige "Pendientes"
- Entonces ve solo la vigente

#### Escenario: Canceladas incluye las vencidas
- Dadas una reserva `CANCELLED` y una "Vencida"
- Cuando elige "Canceladas"
- Entonces ve las dos, cada una con su rótulo ("Cancelada" y "Vencida")

#### Escenario: Con pago en línea
- Dadas una reserva `CONFIRMED` con `depositAmount` 300 y `paymentMethod` `MERCADOPAGO`, una `COMPLETED` con `depositAmount` 800 y `paymentMethod` `MERCADOPAGO`, una `CONFIRMED` con `depositAmount` nulo (pago en el lugar) y una `PENDING` con `depositAmount` 300
- Cuando elige "Con pago en línea"
- Entonces ve la `CONFIRMED` con 300 y la `COMPLETED` con 800, y no ve la de pago en el lugar ni la `PENDING`

#### Escenario: Confirmación sin pago acreditado
- Dada una reserva `CONFIRMED` con `depositAmount` 300 y `paymentMethod` distinto de `MERCADOPAGO` (por ejemplo `CASH`, confirmada a mano sin pago)
- Cuando elige "Con pago en línea"
- Entonces no la ve, y sigue viéndola en "Confirmadas"

#### Escenario: Superposición
- Dada una reserva `CONFIRMED` con `depositAmount` 300 y `paymentMethod` `MERCADOPAGO`
- Cuando elige "Confirmadas" y luego "Con pago en línea"
- Entonces la reserva aparece en las dos

#### Escenario: Sin pedidos nuevos
- Dado un jugador en `/mis-reservas`
- Cuando cambia de filtro varias veces
- Entonces no se envía ningún pedido al servidor

#### Escenario: Las acciones se conservan
- Dada una reserva `PENDING` vigente y el filtro "Pendientes"
- Cuando se muestra la tarjeta
- Entonces conserva su monto, su hora límite, el botón de pago y el botón "Cancelar" de RES-021

#### Escenario: El filtro no se recuerda
- Dado el filtro "Canceladas" elegido
- Cuando el jugador recarga la página
- Entonces el filtro vuelve a "Todas"

### RES-047: Filtro de "Mis reservas" por día y combinación con el estado

La página `MyBookingsPage` DEBE ofrecer un filtro de día opcional con el campo de fecha del proyecto (`CampoFecha`), vacío al abrir (sin filtro de día), y un botón para quitar la fecha elegida ("Quitar fecha") visible solo cuando hay una fecha. Con una fecha elegida, DEBE mostrar solo las reservas cuyo día (definido arriba) es esa fecha. El filtro de día se combina con el de estado (RES-046) con un Y lógico: se muestran las reservas que cumplen los dos. Un campo de fecha vaciado a mano equivale a quitarla. El filtro de día NO DEBE guardarse en la URL ni en el navegador y NO DEBE hacer pedidos al servidor.

Motivo: el jugador quiere ver qué tiene un día concreto, solo o junto con un estado.

#### Escenario: Día elegido
- Dadas reservas el 2030-01-15 (18:00 y 20:00) y el 2030-01-16 (18:00)
- Cuando elige el 15/01/2030
- Entonces ve las dos del 15 y no la del 16

#### Escenario: Hora del negocio sin conversión
- Dada una reserva con `startTime` `2030-01-15T23:00:00.000Z` (turno de las 23:00 del 15 en el negocio)
- Cuando elige el 15/01/2030
- Entonces ve la reserva (y no la ve al elegir el 16, aunque la zona horaria del navegador la ubique en otro día)

#### Escenario: Combinación
- Dadas el 15/01/2030 una reserva `CONFIRMED` y una `CANCELLED`
- Cuando elige el 15/01/2030 y el filtro "Confirmadas"
- Entonces ve solo la `CONFIRMED`

#### Escenario: Quitar la fecha
- Dada una fecha elegida y el filtro "Pendientes"
- Cuando pulsa "Quitar fecha"
- Entonces desaparece el filtro de día, el botón deja de verse y el filtro "Pendientes" se conserva

#### Escenario: Fecha vaciada a mano
- Dada una fecha elegida
- Cuando el jugador borra el contenido del campo de fecha
- Entonces se muestran de nuevo las reservas de todos los días (con el filtro de estado vigente)

#### Escenario: Día sin reservas
- Dado un día en el que el jugador no tiene reservas
- Cuando lo elige
- Entonces ve el mensaje de lista vacía de RES-048

### RES-048: Mensajes de lista vacía de los filtros

La página `MyBookingsPage` DEBE distinguir tres casos de lista vacía:

- Si el jugador no tiene ninguna reserva (la lista del servidor está vacía), DEBE mostrar el mensaje vigente "Aún no tenés turnos reservados." y NO DEBE mostrar los filtros.
- Si tiene reservas pero ninguna cumple los filtros, DEBE mostrar un mensaje que nombre la combinación elegida: "No hay reservas «<rótulo del filtro>» para el <DD/MM/AAAA>." con estado y día; "No hay reservas «<rótulo del filtro>»." con solo el estado (distinto de "Todas"); y "No hay reservas para el <DD/MM/AAAA>." con solo el día (estado "Todas"). El mensaje DEBE mantener visibles los filtros para poder cambiarlos.
- Si hubo un error al cargar, se rige por el aviso de error existente ("No se pudieron cargar tus reservas.") y NO DEBE mostrar un mensaje de lista vacía.

El mensaje de combinación sin resultados NO DEBE confundirse con la falta de reservas del jugador.

Motivo: sin un mensaje propio, un filtro sin resultados parece que el jugador no tiene reservas.

#### Escenario: Sin ninguna reserva
- Dado un jugador sin reservas
- Cuando abre `/mis-reservas`
- Entonces ve "Aún no tenés turnos reservados." y no ve los filtros

#### Escenario: Estado sin resultados
- Dado un jugador con reservas, ninguna `PENDING`
- Cuando elige "Pendientes"
- Entonces ve "No hay reservas «Pendientes»." y los filtros siguen visibles

#### Escenario: Día sin resultados
- Dado un jugador con reservas, ninguna el 20/01/2030
- Cuando elige el 20/01/2030 con "Todas"
- Entonces ve "No hay reservas para el 20/01/2030."

#### Escenario: Estado y día sin resultados
- Dado un jugador con una reserva `CONFIRMED` el 15/01/2030 y ninguna `CANCELLED`
- Cuando elige el 15/01/2030 y "Canceladas"
- Entonces ve "No hay reservas «Canceladas» para el 15/01/2030."

#### Escenario: Con pago en línea sin resultados
- Dado un jugador con reservas todas de pago en el lugar
- Cuando elige "Con pago en línea"
- Entonces ve "No hay reservas «Con pago en línea»."

#### Escenario: Error de carga
- Dado que el servidor responde un error al cargar las reservas
- Cuando se muestra la página
- Entonces ve "No se pudieron cargar tus reservas." y ningún mensaje de lista vacía

## MODIFICADO

### RES-021: Mis reservas (frontend)

La página `MyBookingsPage` DEBE listar las reservas de `GET /bookings/my-bookings` de todos los negocios, mostrar para cada una el nombre del negocio, mostrar la hora de inicio con `getUTCHours()`, y permitir cancelar con confirmación mediante `PATCH /bookings/:id/cancel`, actualizando el estado en pantalla. DEBE ofrecer el botón "Cancelar" solo en las reservas `PENDING` o `CONFIRMED` cuyo `startTime` sea posterior al ahora del negocio (RES-004), y DEBE ocultarlo en las demás. La anticipación de 60 minutos NO se aplica a la cancelación. Una reserva `EXPIRED` DEBE mostrarse como "Vencida". Una reserva `PENDING` con monto en línea DEBE mostrar ese monto, la hora límite para pagar (`expiresAt`, un instante real, expresado en la hora del negocio) y un botón de pago (PAG-019). Las demás reservas NO DEBEN ofrecer pago. La página DEBE ofrecer además los filtros de estado, de pago en línea y de día de RES-046 a RES-048, calculados en el navegador sobre la misma lista; cancelar una reserva con un filtro activo DEBE actualizar su estado en pantalla y reaplicar los filtros sobre el estado nuevo (la reserva cancelada sale de "Pendientes" y de "Confirmadas" y entra en "Canceladas").

Motivo: la lista de "Mis reservas" crece con los negocios y los meses; el jugador necesita filtrarla.
(Previously: la página no tenía filtros y mostraba siempre todas las reservas.)

#### Escenario: Pendiente de pago

- Dada una reserva `PENDING` vigente con `depositAmount` 300
- Cuando se muestra la página
- Entonces la reserva muestra 300, la hora límite y el botón de pago

#### Escenario: Reserva vencida

- Dada una reserva informada como `EXPIRED`
- Cuando se muestra la página
- Entonces figura como "Vencida", sin botón de pago ni "Cancelar"

#### Escenario: Pago en el lugar

- Dada una reserva `CONFIRMED` sin `depositAmount`
- Cuando se muestra la página
- Entonces no ofrece pago en línea

#### Escenario: Cancelación

- Dada una reserva `PENDING` o `CONFIRMED` no iniciada y confirmación del usuario
- Cuando pulsa "Cancelar"
- Entonces se llama al endpoint y la reserva se muestra "Cancelada"

#### Escenario: Error al cancelar

- Dado que el servidor responde un error
- Cuando se intenta cancelar
- Entonces se muestra el `message` o `detail` recibido

#### Escenario: Negocio visible

- Dado un jugador con reservas en los negocios A y B
- Cuando abre `/mis-reservas`
- Entonces cada reserva muestra el nombre de su negocio

#### Escenario: Turno próximo todavía cancelable

- Dada una reserva `CONFIRMED` con `startTime` `2030-01-15T18:00:00.000Z` y el ahora del negocio a las 17:59 del 15
- Cuando se muestra la página
- Entonces la reserva ofrece el botón "Cancelar"

#### Escenario: Turno ya iniciado

- Dada la misma reserva y el ahora del negocio a las 18:00 del 15
- Cuando se muestra la página
- Entonces la reserva no ofrece el botón "Cancelar"

#### Escenario: Cancelar con un filtro activo

- Dada una reserva `PENDING` vigente y el filtro "Pendientes" elegido
- Cuando el jugador la cancela
- Entonces la reserva se muestra "Cancelada" y deja de verse en "Pendientes" (con el mensaje de RES-048 si era la única), y aparece al elegir "Canceladas"

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/reservas/spec.md`:

- Formato: la composición nativa del archivo no acepta los encabezados `### RES-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO` de este proyecto; usar el puente de formato ya empleado en `bloqueo-de-turnos`, `horarios-por-cancha`, `edicion-canchas`, `politica-cobro`, `panel-dueno-recaudacion` y `tarjetas-grilla-filtro-cancha`.
- Requisitos modificados en la spec vigente (se reemplaza cada bloque completo por su bloque MODIFICADO de esta delta, con texto, motivo, "(Previously: ...)" y todos los escenarios, también los anteriores): RES-021.
- Requisitos agregados: RES-046 a RES-048, después de RES-045 y antes de "Fuera de alcance". Los números se confirmaron con `rg` contra el último ID vigente (RES-045).
- Conteo esperado: 45 requisitos vigentes más 3 nuevos = 48 (RES-001 a RES-048, sin duplicados ni faltantes).
- Sin cambio de texto, a propósito: RES-010 (el filtro es del cliente; la lista y su orden no cambian) y RES-001 (la lista blanca de campos no cambia; "Con pago en línea" se deriva de `status`, `depositAmount` y `paymentMethod`, que ya llegan en la vista del jugador), RES-035 (el `EXPIRED` efectivo ya lo define) y RES-020 y RES-034.
- Propósito: agregar que el jugador filtra sus reservas por estado, por pago en línea y por día.
- Fuera de alcance: agregar "Filtro de 'Mis reservas' en el servidor o con paginación", "'Totalmente pagada' contando el cobro en el lugar (exigiría un campo derivado en la vista del jugador)", "Selección múltiple de estados, filtros 'Jugadas' o 'Vencidas' por separado y rango de fechas" y "Guardar el filtro en la URL".
- Agregar la observación nueva (continuando la numeración vigente de "Observaciones"; confirmar con `rg` antes de numerar): "Con pago en línea" exige `paymentMethod` `MERCADOPAGO` para no contar una reserva que el dueño pasó de `PENDING` a `CONFIRMED` a mano sin pago con `depositAmount` no nulo (RES-014; el panel no ofrece esa transición, solo la API). Limitación conocida: un pago que llega cuando la reserva ya está `COMPLETED` no cambia `paymentMethod` y no cuenta. La excepción de uso de `paymentMethod` (dato heredado: RES-003 y PAG-032 dicen que no debe usarse para saber si una reserva se cobró) queda limitada a este filtro de presentación y no cambia el cobro ni la recaudación.
