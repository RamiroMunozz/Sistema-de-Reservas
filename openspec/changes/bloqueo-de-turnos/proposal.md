# Propuesta: bloqueo-de-turnos

Cambio N.º 15 de la hoja de ruta, posterior a `horarios-por-cancha` (N.º 14, archivado el 2026-12-17). Base: `desarrollo` en `2b063f3`. Fuente: `exploration.md` de este cambio (2026-12-17; Engram `sdd/bloqueo-de-turnos/explore`), con las rutas y líneas verificadas allí, y las decisiones de producto del usuario del 2026-12-17 sobre las preguntas 1, 2 y 6 de la exploración.

## Intención

Hoy el dueño solo puede ocupar un turno creando una reserva manual (RES-016), que nace `CONFIRMED` a su nombre, con precio, cobro pendiente y peso en todas las métricas. No tiene forma de:

- **Reservar un turno para un cliente fijo** (por ejemplo, todos los martes a las 20:00 durante tres meses) sin cargar una reserva por semana y sin que cada una cuente como recaudación pendiente.
- **Sacar de la venta un turno por una eventualidad** (mantenimiento, torneo, lluvia) sin que aparezca como una reserva real en el historial, las estadísticas o "Mis reservas".
- **Hacerlo en lote**: varias canchas, varios días y un rango de horas en una sola operación.
- **Deshacerlo con facilidad**: liberar un turno suelto o toda una serie.

Por qué ahora: es la segunda brecha frente a ATC registrada en la hoja de ruta, y el N.º 14 dejó listo lo que necesita: el horario real de cada cancha (`turnosDelDia` en `horarios.ts`), el punto de enganche en `validarTurnoReservable` y `filtroOcupaTurno`, que ya cuenta como ocupado todo estado que no sea `CANCELLED` ni `EXPIRED`.

Éxito: el dueño bloquea en lote turnos reales del horario de sus canchas, con una nota opcional y repetición semanal; antes de confirmar ve qué turnos ya están ocupados, que se omiten sin tocar ninguna reserva; el jugador y el invitado ven esos turnos ocupados, sin la nota ni el estado; el bloqueo no suma ni resta en métricas, recaudación, ocupación, topes, "Mis reservas" ni "Todas las Reservas"; y el dueño ve y libera los bloqueos desde una sección propia del panel y desde la grilla del día.

## Decisiones del usuario (firmes, no se reabren)

El usuario cerró estas decisiones el 2026-12-17 sobre las preguntas 1, 2 y 6 de `exploration.md`.

| N.º | Punto | Resolución |
|---|---|---|
| 1 | Turno del lote que ya tiene una reserva | Vista previa de conflictos y confirmación con "omitir ocupados": se bloquean solo los turnos libres y se informa cuáles se omitieron. Nunca se cancela ni se modifica una reserva existente. |
| 2 | Estadísticas y ocupación | El bloqueo no suma ni resta: no cuenta como turno reservado ni reduce la capacidad ofrecida. Tampoco suma en métricas, recaudación ni topes. |
| 3 | Dónde se ven y se gestionan | Sección aparte en el panel del dueño para ver y liberar bloqueos (lista por serie y por fecha). "Todas las Reservas" y su historial NO los muestran (ADM-013 no los lista; solo se aclara). En la "Grilla del Día" se ve la celda "Bloqueado" y se puede liberar desde ahí. |

## Supuestos a confirmar

Tomados de las recomendaciones de la exploración. Rigen esta propuesta mientras el usuario no diga lo contrario; cada uno indica su alternativa.

| Letra | Supuesto | Alternativa |
|---|---|---|
| (a) | **Modelo:** el bloqueo es un `Booking` con estado nuevo `BLOCKED`, `userId` = dueño que lo carga, `totalPrice` 0 y dos columnas nuevas: `nota` (texto, nullable) y `serieId` (UUID, nullable). El `EXCLUDE` `bookings_sin_solapamiento`, `conBloqueoDeCancha`, la disponibilidad y la grilla lo tratan como ocupado sin cambios. | Tabla propia `BloqueoCancha`: sin riesgo de contaminar métricas, pero obliga a duplicar la regla de no solape contra `bookings` (un `EXCLUDE` no cruza tablas) con trigger o chequeo bajo el mismo lock, y a unir dos fuentes en disponibilidad y grilla. |
| (b) | **Lote:** se genera un `Booking` por cada turno real de `turnosDelDia` que cae dentro del rango de horas pedido, para cada cancha y cada fecha. La repetición semanal exige un fin explícito (hasta una fecha o una cantidad de semanas) y hay un tope de turnos por pedido. | Rango libre de duración arbitraria (múltiplos de 15 minutos): se vería "En curso" en la grilla y no se podría liberar celda por celda. |
| (c) | **Horario:** no se puede bloquear fuera del horario de la cancha; un rango que no coincide con ningún turno del día simplemente no genera bloqueos para ese día. | Permitir bloquear fuera del horario (cubriría casos excepcionales, pero contradice la validación del N.º 14 y deja celdas "Fuera de horario" ocupadas). |
| (d) | **Atomicidad:** el lote se escribe por cancha, en una transacción bajo `conBloqueoDeCancha` por cancha; es atómico dentro de cada cancha, no entre canchas. | Todo o nada entre canchas: exige tomar varios locks a la vez en orden fijo, con más riesgo de `lock_timeout`. |
| (e) | **Liberación:** se borra la fila (borrado físico), por turno o por serie; por serie, solo los turnos futuros. Se registra en el log de la aplicación quién liberó y qué. | Pasar la fila a `CANCELLED`: conserva el rastro en la base, pero obliga a excluir los bloqueos cancelados de `cancelledCount` y del historial. |
| (f) | **Nota:** opcional, de hasta 200 caracteres, no editable después (para cambiarla se libera y se vuelve a bloquear). | Nota obligatoria, o editable por serie con un endpoint más. |
| (g) | **Anticipación:** mismo criterio que RES-016: no se bloquea un turno que ya empezó según la hora del negocio; sin anticipación mínima. | Permitir bloquear turnos en curso (sin uso práctico claro). |

## Alcance

### Dentro del alcance

- **Estado nuevo `BLOCKED`** en `BookingStatus`, con las columnas `nota` y `serieId` en `Booking`, un índice por `serieId` y un CHECK de coherencia (un `BLOCKED` tiene `totalPrice` 0, sin datos de invitado y con `userId`; `nota` y `serieId` solo en `BLOCKED`; detalle en el diseño).
- **Módulo puro de bloqueos** (`backend/src/modules/bookings/bloqueos.ts`, ruta a confirmar en el diseño): expandir un pedido (canchas, fechas o fecha inicial con repetición semanal y fin, rango de horas) en turnos reales con `turnosDelDia`, aplicar el tope por pedido y la regla de anticipación, y separar libres de ocupados dados los intervalos ocupados. Sin base, con TDD estricto (`test:unit`).
- **Vista previa** (sin escribir): devuelve, por cancha y fecha, los turnos que se bloquearían y los que se omitirían por estar ocupados (con el motivo: reserva o bloqueo existente). Antes de calcular, libera las `PENDING` vencidas con `liberarReservasVencidas`, como hacen las reservas.
- **Creación en lote con "omitir ocupados"**: por cancha, bajo `conBloqueoDeCancha`, vuelve a calcular los ocupados dentro de la transacción (lo libre en la vista previa pudo ocuparse después), crea los libres con un mismo `serieId` por pedido y responde lo creado y lo omitido. Nunca toca una reserva existente.
- **Liberación** por turno y por serie (solo futuras), bajo `conBloqueoDeCancha` por cancha; un bloqueo de otro negocio responde 404 igual que uno inexistente (`pertenencia.ts`); un id que no es `BLOCKED` también responde 404 en estas rutas.
- **Listado de bloqueos para la sección de gestión**: por serie (nota, canchas, rango, próximas fechas, cantidad) y por fecha, solo del negocio del dueño.
- **Exclusiones en los consumidores** (la tabla de la sección 2.3 de la exploración), con un filtro único para "reserva real" y una prueba que recorra cada consumidor con un bloqueo presente:
  - `getMetrics` (`totalBookings` y conteos derivados).
  - `obtenerOcupacion` y `contarEstado` (no cuenta como confirmado; la capacidad no cambia).
  - `getUserBookings` ("Mis reservas" del dueño).
  - `cancelBooking` del jugador: 404 ante un `BLOCKED`, sin revelar su existencia.
  - `getAllBookingsForAdmin` ("Todas las Reservas" y sus tarjetas de estadísticas).
  - `TRANSICIONES_PERMITIDAS`: `BLOCKED: []` (no se cambia de estado por la ruta de estados; se libera solo por las rutas de bloqueos).
  - Tarjetas del día de la grilla (ADM-035): no cuentan bloqueos.
- **Vista del dueño** (lista blanca de ADM-008): suma `nota` y `serieId`. Ninguna vista del jugador o del invitado devuelve `status: "BLOCKED"`, `nota` ni `serieId`; la disponibilidad pública los muestra como `isAvailable: false` sin campos nuevos.
- **Grilla del día (frontend)**: variante nueva de `CeldaDeLaGrilla`, "Bloqueado", con la nota visible para el dueño, sin chip de cobro, sin "Marcar como jugado" ni "Cancelar turno", y con la acción "Liberar" (con confirmación). Un bloqueo que no coincide con el inicio de fila sigue la regla "En curso" de ADM-012.
- **Formulario de lote (frontend)**: canchas (una o varias), fecha o fechas, rango de horas, repetición semanal con fin (hasta una fecha o una cantidad), nota opcional; botón de vista previa con la lista de turnos a bloquear y de omitidos; confirmación explícita con "omitir ocupados" y resumen final de creados y omitidos.
- **Sección de gestión de bloqueos (frontend)**: lista por serie y por fecha, con "Liberar turno" y "Liberar serie (turnos futuros)". Ubicación exacta (pestaña propia o dentro de "Canchas") a fijar en el diseño.
- **Tipos del frontend**: `BookingStatus` y los `Record<BookingStatus, ...>` (unas 39 menciones en 11 archivos) cubren `BLOCKED`.
- **Textos y documentos**: glosario, skill `dominio-reservas` y el comentario del paso 4 de `validarTurnoReservable` (deja de ser un "punto de enganche pendiente": el `EXCLUDE` ya responde 409 ante un solape con un bloqueo).
- **Specs**: delta specs de `reservas`, `administracion` y `canchas` (ver "Capacidades").

### Fuera del alcance

- Cancelar, mover o avisar a titulares de reservas existentes que choquen con un lote (decisión 1).
- Bloquear fuera del horario de la cancha (supuesto c) y horarios especiales por fecha o feriados.
- Editar la nota o el rango de una serie ya creada (supuesto f): se libera y se vuelve a bloquear.
- Repetición distinta de la semanal (diaria, mensual) y repetición sin fin.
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
  - **RES-041 y siguientes** (nuevos): vista previa del lote; creación del lote con "omitir ocupados", repetición semanal con fin explícito, tope por pedido, solo turnos del horario y no iniciados; liberación por turno y por serie (solo futuras), con 404 igual para ajeno, inexistente o no bloqueado; listado de bloqueos del dueño.
- `administracion`:
  - **ADM-004, ADM-005 y ADM-006** (modificado): las métricas no cuentan bloqueos.
  - **ADM-008** (modificado): `GET /bookings/admin/all` no devuelve bloqueos; la vista del dueño suma `nota` y `serieId` (solo con valor en un `BLOCKED`).
  - **ADM-012** (modificado): celda "Bloqueado" con la nota y la acción "Liberar"; se reescriben los pasos de precedencia de las celdas.
  - **ADM-013** (modificado, aclaración): el historial no lista bloqueos; los estados mostrados siguen siendo los cinco actuales.
  - **ADM-016, ADM-025 y ADM-045** (revisar): acciones de la tarjeta, cobro y ventana de detalle no aplican a un bloqueo.
  - **ADM-035** (modificado): las tarjetas de estadísticas del día y del período no cuentan bloqueos.
  - **ADM-036 a ADM-038** (modificado): la ocupación no cuenta bloqueos como turnos reservados y la capacidad ofrecida no se reduce por ellos.
  - **ADM-048 y siguientes** (nuevos): formulario de lote con vista previa y confirmación "omitir ocupados"; sección de gestión de bloqueos (por serie y por fecha, liberar turno y serie).
- `canchas`:
  - **CAN-006** (modificado, solo escenario): un turno bloqueado sale `isAvailable: false` en la disponibilidad, sin nota ni estado.
  - **CAN-021** (revisar): si el aviso de reservas fuera del nuevo horario cuenta también los bloqueos que quedan fuera (pregunta abierta 3).
- `pagos`, `autenticacion`, `negocios`: sin cambios previstos (un bloqueo no tiene pagos; un pago tardío sobre un turno bloqueado ya queda `SLOT_TAKEN` por `reactivarSiElTurnoEstaLibre`).

## Enfoque

Enfoque recomendado por la exploración: `BLOCKED` sobre `Booking` (supuesto a).

- **Un solo lugar de verdad para "ocupado".** El `EXCLUDE` y `filtroOcupaTurno` ya incluyen el estado nuevo: un bloqueo no se crea sobre una reserva viva y una reserva no se crea sobre un bloqueo (409), sin código nuevo en la validación. El paso 4 de `validarTurnoReservable` no se usa; solo se actualiza su comentario.
- **Exclusión explícita y probada.** El riesgo del enfoque es que un `BLOCKED` se cuele en un consumidor. Se crea un filtro único de "reserva real" en `filtrosReserva.ts` y una prueba que, con un bloqueo presente, recorre cada consumidor listado en el alcance. `Record<BookingStatus, ...>` exhaustivos hacen que el compilador marque cada lugar que debe decidir qué hace con `BLOCKED`.
- **Módulo puro para el lote.** La expansión de un pedido en turnos (canchas × fechas × repetición × rango de horas, recortado con `turnosDelDia` y la regla de anticipación) y la separación libres/ocupados se prueban sin base. El servicio solo lee ocupados, toma el lock y escribe.
- **Vista previa y confirmación con el mismo cálculo.** La vista previa no escribe; la confirmación vuelve a calcular dentro de la transacción de cada cancha y omite lo que se haya ocupado entre medio, informándolo. El resultado de la confirmación es el que vale.
- **Escritura por cancha.** `conBloqueoDeCancha` una vez por cancha, con `createMany` y el tope por pedido para no acercarse a `timeout: 10000` y `lock_timeout 5s` (`bloqueoCancha.ts:10,24`).
- **Pertenencia.** Canchas del pedido verificadas con `buscarCanchaPropia`; liberación buscando por id, negocio y estado `BLOCKED` a la vez (404 igual para ajeno, inexistente o no bloqueado).
- **Capas.** Controlador solo HTTP; servicio con Prisma y reglas; DTO con zod (canchas como UUID, fechas, horas en múltiplos de 15, nota de hasta 200 caracteres, fin de repetición obligatorio). Cero `any`. Hora del negocio rotulada UTC para `startTime` y `endTime`, como en el resto del sistema.
- **Frontend.** Lógica de armado (celda "Bloqueado", agrupado por serie) en utilidades puras de `frontend/src/utils/`; componentes nuevos para el formulario y la sección. Verificación con lint, build y guiones del navegador sobre `reservas_prueba`.

### Migraciones

Dos migraciones, en este orden, porque PostgreSQL no permite usar un valor de enum en la misma transacción en que se agrega (nota de `20261125120100_roles_negocio`; pendiente de verificar con Context7 contra la documentación de PostgreSQL y Prisma 5.22):

1. `ALTER TYPE "BookingStatus" ADD VALUE 'BLOCKED'` sola.
2. Columnas `nota` y `serieId`, índice por `serieId` y CHECK de coherencia que menciona `'BLOCKED'`.

Ambas son aditivas: no reescriben datos existentes. La base descartable `reservas_prueba` y la CI deben aplicarlas (`migrate deploy`).

### Tramos y presupuesto de revisión

Estrategia `ask-on-risk`; un commit por tramo en `desarrollo`, hecho por el usuario, sin PR; presupuesto de ~400 líneas por tramo. El orden evita que un commit intermedio permita crear bloqueos que los consumidores cuenten mal: las exclusiones van antes que las rutas de creación (esto reordena los tramos de la exploración, donde las exclusiones eran T3).

| Tramo | Contenido | Líneas aprox. |
|---|---|---|
| T1 | Dos migraciones, `BLOCKED: []` en `TRANSICIONES_PERMITIDAS`, módulo puro `bloqueos.ts` (expansión del lote, repetición, tope, anticipación, libres y ocupados) y sus pruebas unitarias | 400-450 |
| T2 | Exclusiones en los consumidores con el filtro de "reserva real", vista del dueño con `nota` y `serieId`, 404 en el cancelar del jugador, y la prueba de consumidores con un bloqueo insertado | 250-350 |
| T3a | Vista previa y creación del lote (DTO, servicio, controlador, rutas, lock por cancha, omitidos) con pruebas contra la base | 350-400 |
| T3b | Liberación por turno y por serie, listado de bloqueos y log de liberación, con pruebas contra la base | 250-300 |
| T4 | Frontend: tipos y `Record<BookingStatus, ...>`, celda "Bloqueado" en la grilla con la nota y "Liberar" | 300-400 |
| T5a | Frontend: formulario de lote con vista previa y confirmación "omitir ocupados" | 350-400 |
| T5b | Frontend: sección de gestión de bloqueos (por serie y por fecha) | 250-350 |
| Cierre | Guiones del navegador, verificación, glosario, skill `dominio-reservas`, fusión de specs y archivo | solo documentos |
| Total | | ~2.100-2.650 |

Riesgo contra el presupuesto de 400: alto para el total, bajo a medio por tramo. T1 y T3a rondan el límite; si al medir antes del commit pasan de 400, se parten (T1: migraciones y transiciones por un lado, módulo puro por otro). La cadena se confirma con el usuario antes de aplicar.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/prisma/schema.prisma` y dos migraciones nuevas | Modificado / Nuevo | `BLOCKED`, `nota`, `serieId`, índice y CHECK |
| `backend/src/modules/bookings/bloqueos.ts` (ruta a confirmar) | Nuevo | Módulo puro del lote |
| `backend/src/modules/bookings/booking.service.ts` | Modificado | `TRANSICIONES_PERMITIDAS`, `getUserBookings`, `cancelBooking`, `getAllBookingsForAdmin`, comentario del paso 4 |
| Servicio, DTO, controlador y rutas de bloqueos (bajo `/bookings/admin/...`; nombres a fijar en el diseño) | Nuevo | Vista previa, creación, liberación y listado |
| `backend/src/modules/bookings/filtrosReserva.ts` | Modificado | Filtro único de "reserva real" |
| `backend/src/modules/admin/admin.service.ts`, `ocupacion.ts` | Modificado | Métricas y ocupación sin bloqueos |
| Vista del dueño (lista blanca de ADM-008) | Modificado | `nota` y `serieId` |
| `backend/src/modules/negocios/pertenencia.ts`, `bloqueoCancha.ts`, `horarios.ts` | Sin cambio previsto | Se reutilizan |
| `backend/tests/` | Modificado / Nuevo | Prueba de consumidores, pruebas del lote y de la liberación; ajuste de pruebas que simulan listas de estados |
| `frontend/src/types/index.ts` y los `Record<BookingStatus, ...>` | Modificado | Estado nuevo |
| `frontend/src/utils/grillaDelDia.ts`, `frontend/src/pages/AdminDashboard.tsx`, `TarjetaReservaGrilla.tsx`, `DetalleReserva.tsx`, `cobroPanel.ts` | Modificado | Celda "Bloqueado" y exclusión de acciones de reserva y cobro |
| `frontend/src/components/` (formulario de lote y sección de gestión; nombres a fijar) | Nuevo | Interfaz del dueño |
| `.claude/skills/dominio-reservas/SKILL.md`, glosario | Modificado | Documentación |
| `openspec/specs/{reservas,administracion,canchas}` | Modificado al archivar | Delta specs |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Fuga de `BLOCKED` en un consumidor olvidado (métricas, ocupación, "Mis reservas", historial, tarjetas) | Alta | Riesgo principal. T2 antes de las rutas de creación; filtro único de "reserva real"; prueba que recorre cada consumidor con un bloqueo presente; `Record<BookingStatus, ...>` exhaustivos |
| El cancelar del jugador deja pasar un `BLOCKED` (`booking.service.ts:242-254`) | Alta sin cambio | Guarda explícita con 404, en T2 |
| El dueño ve sus bloqueos en "Mis reservas" (`getUserBookings` filtra solo por `userId`) | Alta sin cambio | Exclusión en T2 con prueba |
| La ocupación cuenta un bloqueo como confirmado (`contarEstado`, rama `else`) | Alta sin cambio | Exclusión en T2; escenario en ADM-037 |
| Lote grande cerca del `timeout` o del `lock_timeout` de `conBloqueoDeCancha` | Media | `createMany`, tope por pedido y transacción por cancha |
| Entre la vista previa y la confirmación se ocupa un turno | Media | La confirmación recalcula bajo el lock y lo informa como omitido |
| Lote parcial entre canchas (una cancha falla y otra no) | Media | Atomicidad por cancha (supuesto d); la respuesta informa el resultado por cancha |
| Migración de enum en la misma transacción que su uso | Media | Dos migraciones; verificar con Context7; `migrate deploy` en `reservas_prueba` y CI |
| Pruebas que simulan Prisma con listas de estados se rompen (17 archivos mencionan estados) | Media | Ajustar solo lo necesario en T1 y T2 |
| Cambio posterior de horario deja bloqueos fuera del horario | Baja | Se conservan, como las reservas (N.º 14); pregunta abierta 3 sobre el aviso |
| La nota o el estado llegan al jugador o al invitado | Baja | Vistas públicas y del jugador son listas blancas; escenario en CAN-006 y RES-010 |
| Multi-tenant: liberar o bloquear en una cancha ajena | Baja | `buscarCanchaPropia` y búsqueda por id y negocio; pruebas de aislamiento con 404 igual |
| Frontend sin pruebas automáticas | Media | Lint, build y guiones del navegador por tramo |
| Fusión de specs con formato `### ID:` | Alta | Delta specs con "(Previously: ...)"; puente de formato ya usado |

## Plan de reversa

Cada tramo es un commit independiente en `desarrollo`. Se revierte en orden inverso con `git revert`:

- T5b y T5a: desaparecen la sección y el formulario; los bloqueos existentes siguen visibles y liberables en la grilla.
- T4: la grilla deja de mostrar "Bloqueado"; antes de revertirlo hay que liberar o borrar los bloqueos existentes, porque se verían como reservas con precio 0.
- T3b y T3a: desaparecen las rutas de bloqueos; borrar antes los bloqueos existentes (`DELETE FROM bookings WHERE status = 'BLOCKED'`).
- T2: vuelven los consumidores anteriores (solo seguro sin filas `BLOCKED`).
- T1: la migración de columnas se revierte con una migración nueva que quita el CHECK, el índice y las columnas. `ADD VALUE` no se puede deshacer en PostgreSQL sin recrear el enum: si no hay filas `BLOCKED`, el valor puede quedar sin uso sin efectos.

Las delta specs se fusionan recién al archivar. `main` recibe los tramos solo verificados, según el flujo de cierre del día.

## Dependencias

- `horarios-por-cancha` archivado (en `desarrollo`): `turnosDelDia`, `validarTurnoReservable` con el paso 4 reservado, `marcarDisponibilidad(turnos, ocupados)` y la grilla con celdas "En curso" y "Fuera de horario".
- `tarjetas-grilla-filtro-cancha` archivado: grilla de alto fijo (ADM-044) y ventana de detalle (ADM-045).
- Base descartable `reservas_prueba` (puerto 5434) con las dos migraciones aplicadas, para `npm test`.
- Context7 para verificar `ALTER TYPE ... ADD VALUE` en Prisma 5.22 y PostgreSQL.
- Ninguna dependencia externa nueva.

## Criterios de éxito

- [ ] Con un pedido de dos canchas, de 18:00 a 22:00, todos los martes hasta una fecha, la vista previa lista cada turno real del horario de cada cancha y marca como omitidos los que ya tienen una reserva o un bloqueo, sin escribir nada.
- [ ] La confirmación crea un `BLOCKED` por turno libre con el mismo `serieId` y la nota, informa los omitidos y no modifica ninguna reserva existente; si un turno se ocupó entre la vista previa y la confirmación, aparece como omitido.
- [ ] Un pedido sin fin de repetición, por encima del tope, con un turno ya iniciado o con una cancha ajena responde con el error que fijen las specs (400 o 404 igual para ajena o inexistente); un rango fuera del horario no genera bloqueos.
- [ ] El jugador y el invitado ven el turno bloqueado como no disponible, sin nota ni estado; reservarlo responde 409; el dueño tampoco puede cargar un turno manual encima (409).
- [ ] Con bloqueos presentes, `/admin/metrics`, `/admin/recaudacion`, `/admin/ocupacion` (turnos y capacidad), las tarjetas de la grilla y de "Todas las Reservas", "Todas las Reservas", "Mis reservas" y los topes por titular dan exactamente lo mismo que sin ellos (prueba de consumidores).
- [ ] Cancelar un `BLOCKED` por la vía del jugador o cambiar su estado por la ruta de estados no lo modifica (404 o 409 según las specs).
- [ ] La grilla del día muestra la celda "Bloqueado" con la nota, sin acciones de cobro ni de reserva, y "Liberar" la borra; el turno vuelve a estar disponible.
- [ ] La sección de gestión lista los bloqueos por serie y por fecha; "Liberar serie" borra solo los turnos futuros de la serie; "Liberar turno" borra uno solo sin tocar el resto.
- [ ] Liberar un bloqueo ajeno, inexistente o que no es `BLOCKED` responde 404 con el mismo cuerpo; la liberación queda registrada en el log con el usuario y el id o la serie.
- [ ] Las dos migraciones se aplican con `migrate deploy` sobre `reservas_prueba` y en la CI.
- [ ] `tsc --noEmit`, `test:unit` y `npm test` contra `reservas_prueba` en verde (backend con TDD estricto); lint y build del frontend en verde; guiones del navegador de la grilla, del formulario de lote y de la sección de gestión corridos y registrados.

## Preguntas abiertas

Ninguna bloquea la escritura de specs y diseño; las 1 a 3 pueden requerir una confirmación breve del usuario.

1. **Tope por pedido (producto).** Cuántos turnos y qué horizonte como máximo en un solo pedido. Referencia de la exploración: 200 turnos y 12 meses.
2. **Liberación de un turno suelto ya pasado o en curso (producto).** El supuesto (e) limita la liberación por serie a los futuros; falta decidir si "Liberar turno" acepta un bloqueo que ya empezó o terminó (recomendación: no; un bloqueo pasado queda como registro hasta que se defina una limpieza).
3. **Bloqueos en el aviso de CAN-021 (producto).** Si al cambiar el horario de una cancha el aviso debe contar también los bloqueos futuros que quedan fuera del nuevo horario, o solo las reservas (recomendación: contarlos aparte o no contarlos, para no mezclarlos con reservas de clientes).
4. **Confirmación sin turnos libres (diseño).** Qué responde la creación si todos los turnos del pedido están ocupados: éxito con cero creados y la lista de omitidos, o un error.
5. **Ubicación de la sección de gestión (diseño).** Pestaña propia del panel o bloque dentro de "Canchas"; la decisión 3 solo fija que es una sección aparte.
6. **Forma de las rutas y de la respuesta (diseño).** Nombres de las rutas bajo `/bookings/admin/`, si la vista previa y la creación comparten DTO, y cómo se informan los omitidos por cancha.
7. **CHECK de coherencia (diseño).** Qué campos fija exactamente para un `BLOCKED` y cómo convive con `bookings_titular_valido` y el trigger `bookings_negocio_coherente`.
