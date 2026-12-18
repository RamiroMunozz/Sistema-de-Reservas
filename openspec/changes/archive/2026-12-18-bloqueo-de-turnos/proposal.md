# Propuesta: bloqueo-de-turnos

Cambio N.º 15 de la hoja de ruta, posterior a `horarios-por-cancha` (N.º 14, archivado el 2026-12-17). Base: `desarrollo` en `2b063f3`. Fuente: `exploration.md` de este cambio (2026-12-17; Engram `sdd/bloqueo-de-turnos/explore`), con las rutas y líneas verificadas allí, y las decisiones de producto del usuario del 2026-12-17 sobre las preguntas 1, 2 y 6 de la exploración (la decisión 3 se reemplazó ese mismo día; ver "Registro de cambios de decisión").

## Intención

Hoy el dueño solo puede ocupar un turno creando una reserva manual (RES-016), que nace `CONFIRMED` a su nombre, con precio, cobro pendiente y peso en todas las métricas. No tiene forma de:

- **Reservar un turno para un cliente fijo** (por ejemplo, todos los martes a las 20:00 durante tres meses) sin cargar una reserva por semana y sin que cada una cuente como recaudación pendiente.
- **Sacar de la venta un turno por una eventualidad** (mantenimiento, torneo, lluvia) sin que aparezca como una reserva real en el historial, las estadísticas o "Mis reservas".
- **Hacerlo en lote y sobre lo que ve**: marcar de una vez varias canchas y varias horas directamente en la "Grilla del Día", y repetirlo en los días o semanas siguientes.
- **Deshacerlo con facilidad**: liberar un turno suelto o lo que resta de una serie desde la misma grilla.

Por qué ahora: es la segunda brecha frente a ATC registrada en la hoja de ruta, y el N.º 14 dejó listo lo que necesita: el horario real de cada cancha (`turnosDelDia` en `horarios.ts`), el punto de enganche en `validarTurnoReservable`, `filtroOcupaTurno` (que ya cuenta como ocupado todo estado que no sea `CANCELLED` ni `EXPIRED`) y una grilla cuyas celdas "Libre" ya llevan su turno real (`celda.turno` en `frontend/src/utils/grillaDelDia.ts`).

Éxito: el dueño activa el modo "Bloquear turnos" en la "Grilla del Día", selecciona un rectángulo de celdas libres (arrastrando o con el teclado), y en una barra flotante agrega una nota opcional, elige si se repite cada semana o todos los días y confirma; con repetición ve antes qué turnos futuros ya están ocupados, que se omiten sin tocar ninguna reserva. El jugador y el invitado ven esos turnos ocupados, sin la nota ni el estado. El bloqueo no suma ni resta en métricas, recaudación, ocupación, topes, "Mis reservas" ni "Todas las Reservas". El dueño libera un turno o lo que resta de la serie tocando la celda "Bloqueado". Fuera del modo, la grilla se comporta exactamente como hoy.

## Decisiones del usuario (firmes, no se reabren)

El usuario cerró estas decisiones el 2026-12-17 sobre las preguntas 1, 2 y 6 de `exploration.md`. La decisión 3 reemplaza a la versión anterior del mismo día.

| N.º | Punto | Resolución |
|---|---|---|
| 1 | Turno del lote que ya tiene una reserva | Vista previa de conflictos y confirmación con "omitir ocupados": se bloquean solo los turnos libres y se informa cuáles se omitieron. Nunca se cancela ni se modifica una reserva existente. |
| 2 | Estadísticas y ocupación | El bloqueo no suma ni resta: no cuenta como turno reservado ni reduce la capacidad ofrecida. Tampoco suma en métricas, recaudación ni topes. |
| 3 | Dónde se crean, se ven y se liberan (reemplaza a la anterior, 2026-12-17) | Todo desde la "Grilla del Día"; NO hay sección aparte ni listado de bloqueos. "Todas las Reservas" y su historial NO muestran bloqueos (ADM-013 solo se aclara). (1) **Modo "Bloquear turnos"**: un botón junto a "Nuevo turno manual" activa un modo de selección; fuera del modo la grilla se comporta exactamente como hoy. En el modo, el arrastre pinta sin desplazar la grilla (también en táctil, con `touch-action` y Pointer Events con captura) y hay desplazamiento automático al arrastrar cerca de los bordes de la grilla (que se desplaza en dos ejes con altura limitada `max-h-[max(20rem,calc(100dvh-10rem))]`). (2) **Selección**: un rectángulo de un solo día (filas = horas, columnas = canchas); solo cuentan las celdas "Libre", cada una con su turno real; lo que no sea "Libre" (reserva, "En curso", "Fuera de horario", "No disponible") se omite; un turno pertenece al rectángulo si su inicio cae en las filas seleccionadas. Alternativa accesible obligatoria: clic en el inicio y clic en el final (o Shift+clic), operable con teclado; el arrastre es un atajo. (3) **Barra flotante al soltar**: "Bloquear N turnos", nota opcional (hasta 200 caracteres), repetición ("No repetir", "Cada semana" o "Todos los días", hasta una fecha o por cantidad), confirmar o cancelar. Con repetición, el servidor calcula una vista previa (las fechas futuras no se ven en la grilla): cuántos se bloquean y cuáles ya están ocupados (con sus fechas); al confirmar recalcula bajo `conBloqueoDeCancha`. (4) **Liberar**: tocar una celda "Bloqueado" abre la ventana de detalle (`VentanaDialogo`) con la nota, "Liberar turno" y "Liberar esta y las siguientes de la serie"; solo turnos futuros (P2). Sin listado: la vista general se mitiga con un ícono de serie en la celda y el conteo se informa al liberar. (5) Fuera de alcance: mover o redimensionar un bloqueo ya creado (se libera y se vuelve a crear). |

### Registro de cambios de decisión

- **2026-12-17, decisión 3.** Versión anterior: sección aparte en el panel del dueño para ver y liberar bloqueos (lista por serie y por fecha), un formulario de lote con canchas, fechas y rango de horas, y la celda "Bloqueado" en la grilla con "Liberar". El usuario la reemplazó por la creación y la liberación desde la "Grilla del Día" descritas arriba. Consecuencias en esta propuesta: se eliminan la sección de gestión, el formulario de lote, el endpoint de listado y sus requisitos; se agregan el modo de selección, la barra flotante y la ventana de detalle del bloqueo; la repetición suma "Todos los días".

## Supuestos a confirmar

Tomados de las recomendaciones de la exploración. Rigen esta propuesta mientras el usuario no diga lo contrario; cada uno indica su alternativa.

| Letra | Supuesto | Alternativa |
|---|---|---|
| (a) | **Modelo:** el bloqueo es un `Booking` con estado nuevo `BLOCKED`, `userId` = dueño que lo carga, `totalPrice` 0 y dos columnas nuevas: `nota` (texto, nullable) y `serieId` (UUID, nullable). El `EXCLUDE` `bookings_sin_solapamiento`, `conBloqueoDeCancha`, la disponibilidad y la grilla lo tratan como ocupado sin cambios. | Tabla propia `BloqueoCancha`: sin riesgo de contaminar métricas, pero obliga a duplicar la regla de no solape contra `bookings` (un `EXCLUDE` no cruza tablas) con trigger o chequeo bajo el mismo lock, y a unir dos fuentes en disponibilidad y grilla. |
| (b) | **Lote:** se genera un `Booking` por cada turno real seleccionado (cancha y hora de inicio de una celda "Libre") y, con repetición, por el turno real equivalente de cada fecha siguiente según `turnosDelDia` de esa fecha. La repetición exige un fin explícito (hasta una fecha o una cantidad) y rige el tope por pedido (P1). | Rango libre de duración arbitraria (múltiplos de 15 minutos): se vería "En curso" en la grilla y no se podría liberar celda por celda. |
| (c) | **Horario:** no se puede bloquear fuera del horario de la cancha; en una fecha repetida donde el turno seleccionado no existe en el horario de ese día, simplemente no se genera bloqueo (se informa en la vista previa). | Permitir bloquear fuera del horario (cubriría casos excepcionales, pero contradice la validación del N.º 14 y deja celdas "Fuera de horario" ocupadas). |
| (d) | **Atomicidad:** el lote se escribe por cancha, en una transacción bajo `conBloqueoDeCancha` por cancha; es atómico dentro de cada cancha, no entre canchas. | Todo o nada entre canchas: exige tomar varios locks a la vez en orden fijo, con más riesgo de `lock_timeout`. |
| (e) | **Liberación:** se borra la fila (borrado físico), por turno o por serie desde el turno elegido en adelante; solo turnos futuros. Se registra en el log de la aplicación quién liberó y qué. | Pasar la fila a `CANCELLED`: conserva el rastro en la base, pero obliga a excluir los bloqueos cancelados de `cancelledCount` y del historial. |
| (f) | **Nota:** opcional, de hasta 200 caracteres, no editable después (para cambiarla se libera y se vuelve a bloquear). | Nota obligatoria, o editable por serie con un endpoint más. |
| (g) | **Anticipación:** mismo criterio que RES-016: no se bloquea un turno que ya empezó según la hora del negocio; sin anticipación mínima. | Permitir bloquear turnos en curso (sin uso práctico claro). |

## Alcance

### Dentro del alcance

- **Estado nuevo `BLOCKED`** en `BookingStatus`, con las columnas `nota` y `serieId` en `Booking`, un índice por `serieId` y un CHECK de coherencia (un `BLOCKED` tiene `totalPrice` 0, sin datos de invitado y con `userId`; `nota` y `serieId` solo en `BLOCKED`; detalle en el diseño).
- **Módulo puro de bloqueos** (`backend/src/modules/bookings/bloqueos.ts`, ruta a confirmar en el diseño): expandir un pedido (fecha base, turnos seleccionados por cancha y hora de inicio, repetición "No repetir", "Cada semana" o "Todos los días" con fin por fecha o cantidad) en turnos reales con `turnosDelDia` de cada fecha, aplicar el tope de 200 turnos y 12 meses (P1) y la regla de anticipación, y separar libres de ocupados dados los intervalos ocupados. Sin base, con TDD estricto (`test:unit`).
- **Vista previa** (sin escribir): devuelve cuántos turnos se bloquearían y cuáles se omitirían por estar ocupados (con la fecha, la cancha y el motivo: reserva o bloqueo existente) o por no existir en el horario de esa fecha. Antes de calcular, libera las `PENDING` vencidas con `liberarReservasVencidas`, como hacen las reservas. La barra flotante la pide cuando hay repetición.
- **Creación en lote con "omitir ocupados"**: por cancha, bajo `conBloqueoDeCancha`, vuelve a calcular los ocupados dentro de la transacción (lo libre en la grilla o en la vista previa pudo ocuparse después), crea los libres con un mismo `serieId` por pedido y responde lo creado y lo omitido. Nunca toca una reserva existente.
- **Liberación** por turno y por serie (el turno elegido y los siguientes de la serie), solo turnos futuros (P2), bajo `conBloqueoDeCancha` por cancha; responde la cantidad liberada. Un bloqueo de otro negocio responde 404 igual que uno inexistente (`pertenencia.ts`); un id que no es `BLOCKED` también responde 404 en estas rutas.
- **Exclusiones en los consumidores** (la tabla de la sección 2.3 de la exploración), con un filtro único para "reserva real" y una prueba que recorra cada consumidor con un bloqueo presente:
  - `getMetrics` (`totalBookings` y conteos derivados).
  - `obtenerOcupacion` y `contarEstado` (no cuenta como confirmado; la capacidad no cambia).
  - `getUserBookings` ("Mis reservas" del dueño).
  - `cancelBooking` del jugador: 404 ante un `BLOCKED`, sin revelar su existencia.
  - `getAllBookingsForAdmin` ("Todas las Reservas" y sus tarjetas de estadísticas).
  - `TRANSICIONES_PERMITIDAS`: `BLOCKED: []` (no se cambia de estado por la ruta de estados; se libera solo por las rutas de bloqueos).
  - Tarjetas del día de la grilla (ADM-035): no cuentan bloqueos.
- **Aviso de CAN-021** (P3): al cambiar el horario de una cancha, el aviso informa aparte los bloqueos futuros que quedan fuera del nuevo horario; se conservan igual.
- **Vista del dueño** (lista blanca de ADM-008, la que consume la grilla por `/bookings/admin/daily`): suma `nota` y `serieId`. Ninguna vista del jugador o del invitado devuelve `status: "BLOCKED"`, `nota` ni `serieId`; la disponibilidad pública los muestra como `isAvailable: false` sin campos nuevos.
- **Celda "Bloqueado" (frontend)**: variante nueva de `CeldaDeLaGrilla` con la nota (recortada) y un ícono de serie cuando el bloqueo pertenece a una serie, sin chip de cobro, sin "Marcar como jugado" ni "Cancelar turno". Un bloqueo que no coincide con el inicio de fila sigue la regla "En curso" de ADM-012.
- **Ventana de detalle del bloqueo (frontend)**: tocar la celda "Bloqueado" abre `VentanaDialogo` con la nota, la cancha y el horario, "Liberar turno" y "Liberar esta y las siguientes de la serie" (esta última solo si tiene `serieId`), con confirmación; solo para turnos futuros; informa la cantidad liberada.
- **Modo "Bloquear turnos" (frontend)**: botón junto a "Nuevo turno manual" que activa y desactiva el modo. Dentro del modo: selección de un rectángulo de un solo día con Pointer Events (`setPointerCapture`) y `touch-action` para que el arrastre pinte sin desplazar la grilla, también en táctil; desplazamiento automático en dos ejes cerca de los bordes; alternativa por clic de inicio y clic de final (o Shift+clic) operable con teclado; resaltado de las celdas "Libre" incluidas; las demás celdas del rectángulo se omiten. La traducción de rectángulo a turnos es una utilidad pura en `frontend/src/utils/`. Fuera del modo, tarjetas, celdas y ventanas no cambian.
- **Barra flotante (frontend)**: aparece al soltar o al completar la selección; "Bloquear N turnos", nota opcional (hasta 200 caracteres), repetición ("No repetir", "Cada semana" o "Todos los días", hasta una fecha o por cantidad), vista previa del servidor cuando hay repetición (cantidad y fechas ocupadas), confirmar o cancelar, y resumen final de creados y omitidos; muestra el 400 del tope (P1) con su motivo.
- **Tipos del frontend**: un tipo `EstadoAgenda = BookingStatus | "BLOCKED"` para las vistas del dueño y sus `Record<EstadoAgenda, ...>` cubren `BLOCKED`; `BookingStatus` no cambia. (Nota: esta línea decía que `BookingStatus` cubría `BLOCKED`; rige el diseño, D14, para que las pantallas del jugador y del invitado, que nunca reciben `BLOCKED`, no inventen rótulos.)
- **Textos y documentos**: glosario, skill `dominio-reservas` y el comentario del paso 4 de `validarTurnoReservable` (deja de ser un "punto de enganche pendiente": el `EXCLUDE` ya responde 409 ante un solape con un bloqueo).
- **Specs**: delta specs de `reservas`, `administracion` y `canchas` (ver "Capacidades").

### Fuera del alcance

- Sección aparte o listado de bloqueos (por serie o por fecha) y su endpoint (decisión 3).
- Mover o redimensionar un bloqueo ya creado; editar la nota o la serie (supuesto f): se libera y se vuelve a crear.
- Selección que abarque más de un día en la grilla (la repetición cubre las fechas siguientes).
- Cancelar, mover o avisar a titulares de reservas existentes que choquen con un lote (decisión 1).
- Bloquear fuera del horario de la cancha (supuesto c) y horarios especiales por fecha o feriados.
- Repetición mensual, por días de la semana elegidos o sin fin.
- Liberar bloqueos ya iniciados o pasados (P2).
- Convertir un bloqueo en reserva de un cliente fijo con cobro (el dueño libera y carga un turno manual, RES-016).
- Mostrar bloqueos en "Todas las Reservas", en "Mis reservas" o en cualquier vista del jugador o del invitado (decisión 3).
- Contar bloqueos en métricas, recaudación, ocupación o topes (decisión 2).
- Tabla de auditoría de eventos: quién bloqueó sale de `userId` y `createdAt`; quién liberó va al log de la aplicación (supuesto e).
- Borrar `getOccupiedSlots` y `GET /negocios/:slug/bookings/availability` sin consumidores (otro cambio).
- Pruebas automáticas del frontend (`calidad-ci`, N.º 18).

## Capacidades

### Capacidades nuevas

Ninguna como dominio nuevo: todo cae dentro de `reservas`, `administracion` y `canchas`. Los requisitos nuevos llevan los próximos IDs libres de cada dominio (hoy: RES-041, ADM-048 y CAN-023 en adelante; los números se confirman en specs).

### Capacidades modificadas

- `reservas`:
  - **RES-016** (modificado): aclarar que el bloqueo es otra vía, distinta de la reserva manual del dueño, y que crear una reserva manual sobre un turno bloqueado responde 409 como cualquier solape.
  - **RES-001** y la reserva del invitado (modificado, solo escenario): un turno bloqueado responde 409 por solape, igual que uno reservado.
  - **RES-010** (modificado): "Mis reservas" no incluye bloqueos, ni siquiera los del propio dueño.
  - **RES-011** (modificado): cancelar por la vía del jugador un id `BLOCKED` responde 404, igual que uno inexistente.
  - **RES-022** (revisar): operación de reservas en el panel; ninguna acción de reserva (cancelar, cobrar, marcar jugado) se ofrece sobre un bloqueo.
  - **RES-031, RES-038 y RES-039** (sin cambio de texto previsto; se agrega un escenario si las specs lo piden): un bloqueo no cuenta en los topes por titular (ya excluido por `filtroReservaFutura`).
  - **RES-041 y siguientes** (nuevos): vista previa del lote; creación del lote con "omitir ocupados" a partir de turnos seleccionados, repetición ("Cada semana" o "Todos los días") con fin explícito, tope de 200 turnos y 12 meses (400 con el motivo), solo turnos del horario y no iniciados; liberación por turno y por serie desde el turno elegido (solo futuros), con la cantidad liberada y 404 igual para ajeno, inexistente o no bloqueado.
- `administracion`:
  - **ADM-004, ADM-005 y ADM-006** (modificado): las métricas no cuentan bloqueos.
  - **ADM-008** (modificado): `GET /bookings/admin/all` no devuelve bloqueos; la vista del dueño suma `nota` y `serieId` (solo con valor en un `BLOCKED`).
  - **ADM-012** (modificado): celda "Bloqueado" con la nota y el ícono de serie; se reescriben los pasos de precedencia de las celdas; se agrega el modo "Bloquear turnos" (botón, selección por rectángulo solo sobre celdas "Libre", comportamiento sin cambios fuera del modo).
  - **ADM-013** (modificado, aclaración): el historial no lista bloqueos; los estados mostrados siguen siendo los cinco actuales.
  - **ADM-044** (revisar): en el modo de selección, el arrastre no desplaza la grilla y hay desplazamiento automático cerca de los bordes; fuera del modo, scroll y alto fijo sin cambios.
  - **ADM-045** (modificado): la ventana de detalle abierta desde una celda "Bloqueado" muestra la nota y las acciones de liberación en lugar del cobro y las acciones de reserva.
  - **ADM-016 y ADM-025** (revisar): acciones de la tarjeta y cobro no aplican a un bloqueo.
  - **ADM-035** (modificado): las tarjetas de estadísticas del día y del período no cuentan bloqueos.
  - **ADM-036 a ADM-038** (modificado): la ocupación no cuenta bloqueos como turnos reservados y la capacidad ofrecida no se reduce por ellos.
  - **ADM-048 y siguientes** (nuevos): selección de turnos en el modo "Bloquear turnos" (arrastre con Pointer Events y alternativa por teclado con clic de inicio y final o Shift+clic; un solo día; se omiten las celdas que no son "Libre"); barra flotante (cantidad, nota, repetición, vista previa con repetición, confirmación "omitir ocupados", resumen y error de tope); liberación desde la ventana de detalle (turno o serie, solo futuros, cantidad informada).
- `canchas`:
  - **CAN-006** (modificado, solo escenario): un turno bloqueado sale `isAvailable: false` en la disponibilidad, sin nota ni estado.
  - **CAN-021** (modificado, P3): el aviso de reservas fuera del nuevo horario informa aparte los bloqueos futuros que quedan fuera; las reservas se siguen contando como hoy.
- `pagos`, `autenticacion`, `negocios`: sin cambios previstos (un bloqueo no tiene pagos; un pago tardío sobre un turno bloqueado ya queda `SLOT_TAKEN` por `reactivarSiElTurnoEstaLibre`).

## Enfoque

Enfoque recomendado por la exploración: `BLOCKED` sobre `Booking` (supuesto a).

- **Un solo lugar de verdad para "ocupado".** El `EXCLUDE` y `filtroOcupaTurno` ya incluyen el estado nuevo: un bloqueo no se crea sobre una reserva viva y una reserva no se crea sobre un bloqueo (409), sin código nuevo en la validación. El paso 4 de `validarTurnoReservable` no se usa; solo se actualiza su comentario.
- **Exclusión explícita y probada.** El riesgo del enfoque es que un `BLOCKED` se cuele en un consumidor. Se crea un filtro único de "reserva real" en `filtrosReserva.ts` y una prueba que, con un bloqueo presente, recorre cada consumidor listado en el alcance. `Record<EstadoAgenda, ...>` exhaustivos en las vistas del dueño hacen que el compilador marque cada lugar que debe decidir qué hace con `BLOCKED`.
- **La grilla elige turnos reales; el servidor decide.** Cada celda "Libre" ya trae su turno real, así que el pedido viaja como fecha base, turnos seleccionados (cancha y hora de inicio) y regla de repetición, nunca como un rango libre. El módulo puro del backend expande la repetición con `turnosDelDia` de cada fecha, aplica tope y anticipación y separa libres de ocupados; el servidor solo lee ocupados, toma el lock y escribe. El frontend no calcula fechas futuras.
- **Vista previa y confirmación con el mismo cálculo.** La vista previa no escribe; la confirmación vuelve a calcular dentro de la transacción de cada cancha y omite lo que se haya ocupado entre medio, informándolo. El resultado de la confirmación es el que vale.
- **Escritura por cancha.** `conBloqueoDeCancha` una vez por cancha, con `createMany` y el tope por pedido para no acercarse a `timeout: 10000` y `lock_timeout 5s` (`bloqueoCancha.ts:10,24`).
- **Pertenencia.** Canchas del pedido verificadas con `buscarCanchaPropia`; liberación buscando por id, negocio y estado `BLOCKED` a la vez (404 igual para ajeno, inexistente o no bloqueado).
- **Capas.** Controlador solo HTTP; servicio con Prisma y reglas; DTO con zod (canchas como UUID, fecha, horas de inicio en múltiplos de 15, nota de hasta 200 caracteres, repetición con fin obligatorio). Cero `any`. Hora del negocio rotulada UTC para `startTime` y `endTime`, como en el resto del sistema.
- **Frontend: modo aislado.** El modo "Bloquear turnos" es un estado del panel; los manejadores de puntero, `touch-action` y el desplazamiento automático solo se montan dentro del modo, para que fuera de él la grilla no cambie. La lógica sin DOM (rectángulo a turnos libres, celda "Bloqueado", rótulos) va en utilidades puras de `frontend/src/utils/`. Los efectos cumplen `eslint-plugin-react-hooks` (sin `setState` síncrono en el cuerpo de un `useEffect`; el desplazamiento automático con `requestAnimationFrame` en manejadores). Verificación con lint, build y guiones del navegador sobre `reservas_prueba`, en escritorio y en táctil emulado y real.

### Migraciones

Dos migraciones, en este orden, porque PostgreSQL no permite usar un valor de enum en la misma transacción en que se agrega (nota de `20261125120100_roles_negocio`; pendiente de verificar con Context7 contra la documentación de PostgreSQL y Prisma 5.22):

1. `ALTER TYPE "BookingStatus" ADD VALUE 'BLOCKED'` sola.
2. Columnas `nota` y `serieId`, índice por `serieId` y CHECK de coherencia que menciona `'BLOCKED'`.

Ambas son aditivas: no reescriben datos existentes. La base descartable `reservas_prueba` y la CI deben aplicarlas (`migrate deploy`).

### Tramos y presupuesto de revisión

Estrategia `ask-on-risk`; un commit por tramo en `desarrollo`, hecho por el usuario, sin PR; presupuesto de ~400 líneas por tramo. El orden evita que un commit intermedio permita crear bloqueos que los consumidores cuenten mal: las exclusiones (T2) van antes que las rutas de creación (T3a), y la celda "Bloqueado" (T4) antes que la interfaz de creación (T5a y T5b).

| Tramo | Contenido | Líneas aprox. |
|---|---|---|
| T1 | Dos migraciones, `BLOCKED: []` en `TRANSICIONES_PERMITIDAS`, módulo puro `bloqueos.ts` (expansión de turnos seleccionados con repetición semanal o diaria, tope de 200 turnos y 12 meses, anticipación, libres y ocupados) y sus pruebas unitarias | 400-450 |
| T2 | Exclusiones en los consumidores con el filtro de "reserva real", vista del dueño con `nota` y `serieId`, 404 en el cancelar del jugador, aviso de CAN-021 con los bloqueos aparte (P3) y la prueba de consumidores con un bloqueo insertado | 300-400 |
| T3a | Vista previa y creación del lote (DTO, servicio, controlador, rutas, lock por cancha, omitidos) con pruebas contra la base | 350-400 |
| T3b | Liberación por turno y por serie desde el turno elegido (solo futuros, cantidad liberada) y log de liberación, con pruebas contra la base | 200-250 |
| T4 | Frontend: tipos y `Record<BookingStatus, ...>`, celda "Bloqueado" con nota e ícono de serie, ventana de detalle del bloqueo con "Liberar turno" y "Liberar esta y las siguientes de la serie" | 300-400 |
| T5a | Frontend: modo "Bloquear turnos" (botón, utilidad pura de rectángulo a turnos libres, Pointer Events con captura y `touch-action`, desplazamiento automático en dos ejes, alternativa por teclado con clic de inicio y final o Shift+clic, resaltado de la selección) | 350-450 |
| T5b | Frontend: barra flotante con cantidad, nota, repetición, vista previa del servidor, confirmación "omitir ocupados", resumen y error de tope | 300-400 |
| Cierre | Guiones del navegador (incluida la regresión de la grilla fuera del modo y la prueba en táctil), verificación, glosario, skill `dominio-reservas`, fusión de specs y archivo | solo documentos |
| Total | | ~2.200-2.750 (estimación de la propuesta; la real del diseño, D21, es de 2.940 a 3.580 líneas por las particiones y la prueba de consumidores) |

Riesgo contra el presupuesto de 400: alto para el total, bajo a medio por tramo. T1 y T5a rondan o pasan el límite; si al medir antes del commit pasan de 400, se parten (T1: migraciones y transiciones por un lado, módulo puro por otro; T5a: utilidad pura y selección con puntero por un lado, desplazamiento automático y teclado por otro). La cadena se confirma con el usuario antes de aplicar.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/prisma/schema.prisma` y dos migraciones nuevas | Modificado / Nuevo | `BLOCKED`, `nota`, `serieId`, índice y CHECK |
| `backend/src/modules/bookings/bloqueos.ts` (ruta a confirmar) | Nuevo | Módulo puro del lote |
| `backend/src/modules/bookings/booking.service.ts` | Modificado | `TRANSICIONES_PERMITIDAS`, `getUserBookings`, `cancelBooking`, `getAllBookingsForAdmin`, comentario del paso 4 |
| Servicio, DTO, controlador y rutas de bloqueos (bajo `/bookings/admin/...`; nombres a fijar en el diseño) | Nuevo | Vista previa, creación y liberación (sin listado) |
| `backend/src/modules/bookings/filtrosReserva.ts` | Modificado | Filtro único de "reserva real" |
| `backend/src/modules/admin/admin.service.ts`, `ocupacion.ts` | Modificado | Métricas y ocupación sin bloqueos |
| Servicio de horarios de cancha (aviso de CAN-021) | Modificado | Bloqueos futuros fuera del nuevo horario, informados aparte |
| Vista del dueño (lista blanca de ADM-008) | Modificado | `nota` y `serieId` |
| `backend/src/modules/negocios/pertenencia.ts`, `bloqueoCancha.ts`, `horarios.ts` | Sin cambio previsto | Se reutilizan |
| `backend/tests/` | Modificado / Nuevo | Prueba de consumidores, pruebas del lote y de la liberación; ajuste de pruebas que simulan listas de estados |
| `frontend/src/types/index.ts` y los `Record<EstadoAgenda, ...>` del panel | Modificado | Tipo `EstadoAgenda` (`BookingStatus` no cambia, D14) |
| `frontend/src/utils/grillaDelDia.ts` | Modificado | Celda "Bloqueado" en la precedencia |
| `frontend/src/utils/` (selección de la grilla; nombre a fijar) | Nuevo | Rectángulo a turnos libres, sin DOM |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado | Botón y estado del modo, montaje de la barra flotante, apertura del detalle del bloqueo |
| `TarjetaReservaGrilla.tsx`, `DetalleReserva.tsx`, `cobroPanel.ts`, `VentanaDialogo` | Modificado / Reutilizado | Exclusión de acciones de reserva y cobro; detalle del bloqueo |
| `frontend/src/components/` (barra flotante, detalle del bloqueo y capa de selección; nombres a fijar) | Nuevo | Interfaz del dueño |
| `.claude/skills/dominio-reservas/SKILL.md`, glosario | Modificado | Documentación |
| `openspec/specs/{reservas,administracion,canchas}` | Modificado al archivar | Delta specs |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Fuga de `BLOCKED` en un consumidor olvidado (métricas, ocupación, "Mis reservas", historial, tarjetas) | Alta | Riesgo principal. T2 antes de las rutas de creación; filtro único de "reserva real"; prueba que recorre cada consumidor con un bloqueo presente; `Record<EstadoAgenda, ...>` exhaustivos |
| El cancelar del jugador deja pasar un `BLOCKED` (`booking.service.ts:242-254`) | Alta sin cambio | Guarda explícita con 404, en T2 |
| El dueño ve sus bloqueos en "Mis reservas" (`getUserBookings` filtra solo por `userId`) | Alta sin cambio | Exclusión en T2 con prueba |
| La ocupación cuenta un bloqueo como confirmado (`contarEstado`, rama `else`) | Alta sin cambio | Exclusión en T2; escenario en ADM-037 |
| Conflicto del arrastre con el scroll táctil: en un teléfono, arrastrar desplaza la grilla en lugar de seleccionar, o el modo deja la grilla sin poder desplazarse | Alta | `touch-action: none` y Pointer Events con `setPointerCapture` solo dentro del modo; fuera del modo, scroll nativo intacto; guion en un teléfono real y en táctil emulado |
| Desplazamiento automático cerca de los bordes: saltos, velocidad excesiva o bucles de render | Media | Bucle con `requestAnimationFrame` iniciado y detenido desde los manejadores de puntero (sin `setState` síncrono en efectos); velocidad proporcional a la distancia al borde; guion con grilla de muchas canchas y horas |
| Accesibilidad por teclado: el arrastre no tiene equivalente o el foco se pierde | Media | Alternativa obligatoria de clic de inicio y clic de final (o Shift+clic) con celdas enfocables, Escape para cancelar, anuncio de la cantidad seleccionada; guion solo con teclado |
| Pérdida de vista general sin listado: el dueño no ve de un vistazo qué series tiene ni hasta cuándo | Media | Ícono de serie en la celda, "Liberar esta y las siguientes" con conteo informado; se acepta como límite de la decisión 3 |
| Regresión de la grilla fuera del modo (tarjetas, ventana de detalle, scroll de dos ejes de ADM-044) | Media | Manejadores montados solo en el modo; guion de regresión de G1 a G4 de `tarjetas-grilla-filtro-cancha` antes de cerrar T5a |
| Selección sobre turnos ya iniciados del día o en días pasados | Media | El servidor rechaza o omite según el supuesto (g); el modo no marca como seleccionables los turnos iniciados (forma exacta en el diseño) |
| Lote grande cerca del `timeout` o del `lock_timeout` de `conBloqueoDeCancha` | Media | `createMany`, tope de 200 turnos y 12 meses, transacción por cancha |
| Entre la vista previa (o la grilla) y la confirmación se ocupa un turno | Media | La confirmación recalcula bajo el lock y lo informa como omitido |
| Lote parcial entre canchas (una cancha falla y otra no) | Media | Atomicidad por cancha (supuesto d); la respuesta informa el resultado por cancha |
| Migración de enum en la misma transacción que su uso | Media | Dos migraciones; verificar con Context7; `migrate deploy` en `reservas_prueba` y CI |
| Pruebas que simulan Prisma con listas de estados se rompen (17 archivos mencionan estados) | Media | Ajustar solo lo necesario en T1 y T2 |
| Cambio posterior de horario deja bloqueos fuera del horario | Baja | Se conservan, como las reservas (N.º 14); el aviso de CAN-021 los informa aparte (P3) |
| La nota o el estado llegan al jugador o al invitado | Baja | Vistas públicas y del jugador son listas blancas; escenario en CAN-006 y RES-010 |
| Multi-tenant: liberar o bloquear en una cancha ajena | Baja | `buscarCanchaPropia` y búsqueda por id y negocio; pruebas de aislamiento con 404 igual |
| Frontend sin pruebas automáticas, con interacción compleja (puntero, táctil, teclado) | Alta | Utilidades puras separadas del DOM; lint, build y guiones del navegador por tramo (escritorio, táctil y teclado) |
| Fusión de specs con formato `### ID:` | Alta | Delta specs con "(Previously: ...)"; puente de formato ya usado |

## Plan de reversa

Cada tramo es un commit independiente en `desarrollo`. Se revierte en orden inverso con `git revert`:

- T5b: desaparece la barra flotante; el modo queda sin forma de confirmar (revertir junto con T5a). Los bloqueos existentes siguen visibles y liberables en la grilla.
- T5a: desaparece el modo "Bloquear turnos"; la grilla vuelve a su comportamiento actual; las rutas de creación siguen disponibles sin interfaz.
- T4: la grilla deja de mostrar "Bloqueado" y su detalle; antes de revertirlo hay que liberar o borrar los bloqueos existentes, porque se verían como reservas con precio 0.
- T3b y T3a: desaparecen las rutas de bloqueos; borrar antes los bloqueos existentes (`DELETE FROM bookings WHERE status = 'BLOCKED'`).
- T2: vuelven los consumidores anteriores (solo seguro sin filas `BLOCKED`).
- T1: la migración de columnas se revierte con una migración nueva que quita el CHECK, el índice y las columnas. `ADD VALUE` no se puede deshacer en PostgreSQL sin recrear el enum: si no hay filas `BLOCKED`, el valor puede quedar sin uso sin efectos.

Las delta specs se fusionan recién al archivar. `main` recibe los tramos solo verificados, según el flujo de cierre del día.

## Dependencias

- `horarios-por-cancha` archivado (en `desarrollo`): `turnosDelDia`, `validarTurnoReservable` con el paso 4 reservado, `marcarDisponibilidad(turnos, ocupados)`, el aviso de CAN-021 y la grilla con celdas "Libre" (con `turno`), "En curso" y "Fuera de horario".
- `tarjetas-grilla-filtro-cancha` archivado: grilla de alto fijo con scroll en dos ejes (ADM-044) y ventana de detalle `VentanaDialogo` (ADM-045).
- Base descartable `reservas_prueba` (puerto 5434) con las dos migraciones aplicadas, para `npm test`.
- Context7 para verificar `ALTER TYPE ... ADD VALUE` en Prisma 5.22 y PostgreSQL, y la documentación de Pointer Events y `touch-action` usada en T5a.
- Un teléfono real para el guion táctil (como G5 de `tarjetas-grilla-filtro-cancha`).
- Ninguna dependencia externa nueva.

## Criterios de éxito

- [ ] Fuera del modo "Bloquear turnos", la "Grilla del Día" se comporta exactamente como antes del cambio (tarjetas, ventana de detalle, scroll en dos ejes, encabezados fijos), en escritorio y en táctil.
- [ ] En el modo, arrastrar sobre un rectángulo de dos canchas y cuatro horas resalta solo las celdas "Libre" y omite reservas, "En curso", "Fuera de horario" y "No disponible"; el arrastre no desplaza la grilla (también en un teléfono real) y cerca de los bordes la grilla se desplaza sola en los dos ejes.
- [ ] La misma selección se logra solo con el teclado (clic de inicio y clic de final, o Shift+clic) y se cancela con Escape.
- [ ] Con "No repetir", la barra flotante muestra "Bloquear N turnos" y la confirmación crea un `BLOCKED` por turno libre con la nota; si un turno se ocupó entre la selección y la confirmación, aparece como omitido.
- [ ] Con "Cada semana" o "Todos los días" hasta una fecha o por cantidad, la vista previa informa cuántos turnos se bloquean y las fechas de los ocupados u omitidos, sin escribir nada; la confirmación crea los libres con el mismo `serieId`, informa los omitidos y no modifica ninguna reserva existente.
- [ ] Un pedido sin fin de repetición, por encima de 200 turnos o de 12 meses responde 400 con el motivo; un turno ya iniciado o una cancha ajena responden con el error que fijen las specs (404 igual para ajena o inexistente); un turno que no existe en el horario de una fecha repetida no genera bloqueo.
- [ ] El jugador y el invitado ven el turno bloqueado como no disponible, sin nota ni estado; reservarlo responde 409; el dueño tampoco puede cargar un turno manual encima (409).
- [ ] Con bloqueos presentes, `/admin/metrics`, `/admin/recaudacion`, `/admin/ocupacion` (turnos y capacidad), las tarjetas de la grilla y de "Todas las Reservas", "Todas las Reservas", "Mis reservas" y los topes por titular dan exactamente lo mismo que sin ellos (prueba de consumidores).
- [ ] Cancelar un `BLOCKED` por la vía del jugador o cambiar su estado por la ruta de estados no lo modifica (404 o 409 según las specs).
- [ ] La celda "Bloqueado" muestra la nota y, si es de una serie, el ícono de serie, sin acciones de cobro ni de reserva; tocarla abre el detalle; "Liberar turno" borra uno solo y "Liberar esta y las siguientes de la serie" borra el elegido y los siguientes futuros, con la cantidad informada; los turnos vuelven a estar disponibles. Un bloqueo iniciado o pasado no se puede liberar.
- [ ] Liberar un bloqueo ajeno, inexistente o que no es `BLOCKED` responde 404 con el mismo cuerpo; la liberación queda registrada en el log con el usuario y el id o la serie.
- [ ] Al cambiar el horario de una cancha, el aviso de CAN-021 informa aparte los bloqueos futuros que quedan fuera del nuevo horario.
- [ ] Las dos migraciones se aplican con `migrate deploy` sobre `reservas_prueba` y en la CI.
- [ ] `tsc --noEmit`, `test:unit` y `npm test` contra `reservas_prueba` en verde (backend con TDD estricto); lint y build del frontend en verde; guiones del navegador de la celda y el detalle, del modo de selección (ratón, táctil y teclado), de la barra flotante y de la regresión fuera del modo corridos y registrados.

## Preguntas abiertas

Las preguntas de producto se cerraron el 2026-12-17 (ver la tabla siguiente y la decisión 3). Quedan solo las de diseño, que no bloquean las specs.

### Preguntas de producto resueltas por el usuario (2026-12-17)

| N.º | Punto | Resolución |
|---|---|---|
| P1 | Tope por pedido | Máximo 200 turnos y 12 meses en un solo pedido (repetición incluida); si se pasa, el servidor responde 400 con el motivo. |
| P2 | Liberación de bloqueos ya iniciados o pasados | No se pueden liberar: "Liberar turno" y "Liberar esta y las siguientes de la serie" aplican solo a turnos que aún no empezaron; los pasados quedan como registro. |
| P3 | Bloqueos en el aviso de CAN-021 | Sí, se informan aparte: al cambiar el horario de una cancha, el aviso menciona por separado los bloqueos futuros que quedan fuera del nuevo horario (se conservan igual; solo se informa). Las reservas se siguen contando como hoy. |

### Preguntas de diseño abiertas

1. **Forma exacta del modo y estados visuales (diseño).** Cómo se ve el botón activo y cómo se sale del modo (botón, Escape, cambio de fecha o de cancha); cómo se resaltan las celdas incluidas y las omitidas del rectángulo; qué pasa con los turnos ya iniciados del día y con los días pasados; cómo se ve la celda "Bloqueado" (color, patrón, recorte de la nota, ícono de serie) para distinguirla de una reserva también en escala de grises; dónde se ubica la barra flotante en escritorio y en un teléfono.
2. **Equivalencia del turno en las fechas repetidas (diseño).** Con "Todos los días" o "Cada semana", si el turno equivalente se define por la misma hora de inicio en el horario de cada fecha (y qué pasa si en esa fecha la duración difiere), y cómo se informa un turno inexistente frente a uno ocupado.
3. **Confirmación sin turnos libres (diseño).** Qué responde la creación si todos los turnos del pedido están ocupados: éxito con cero creados y la lista de omitidos, o un error.
4. **Forma de las rutas y de la respuesta (diseño).** Nombres de las rutas bajo `/bookings/admin/`, si la vista previa y la creación comparten DTO, cómo se informan los omitidos por cancha y fecha, y cómo se identifica "esta y las siguientes" (id del turno elegido más `serieId`).
5. **CHECK de coherencia (diseño).** Qué campos fija exactamente para un `BLOCKED` y cómo convive con `bookings_titular_valido` y el trigger `bookings_negocio_coherente`.
