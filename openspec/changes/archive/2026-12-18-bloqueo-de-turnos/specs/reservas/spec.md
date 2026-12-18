# Delta spec: reservas (cambio `bloqueo-de-turnos`)

El dueño puede bloquear turnos de sus canchas, en lote y con repetición, sin que cuenten como reservas: un bloqueo ocupa el turno (nadie más puede reservarlo), lleva una nota que solo ve el dueño y se libera borrándolo. Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`. Los dominios `administracion` (grilla del dueño, métricas, ocupación, modo de selección, barra flotante y liberación) y `canchas` (disponibilidad y aviso de horario) tienen sus propias deltas; `pagos`, `autenticacion` y `negocios` no cambian.

En esta delta:

- "Bloqueo" es una fila de reserva con estado `BLOCKED`: ocupa un turno de una cancha del negocio del dueño que lo carga, no tiene titular real (su `userId` es el del dueño que lo cargó), tiene `totalPrice` 0, no tiene pagos, y puede tener una `nota` (texto de hasta 200 caracteres, opcional) y un `serieId` (UUID, presente solo cuando el pedido tuvo repetición). Un bloqueo NO es una reserva a ningún efecto de listados, topes, métricas, recaudación ni ocupación (RES-045).
- "Turno" y "horario" son los de CAN-022. Las fechas y horas son de reloj del negocio (`America/Argentina/Buenos_Aires`) con rótulo UTC, igual que `startTime` y `endTime` en todo el sistema (regla de tiempo de `AGENTS.md`); "ahora del negocio" es el definido en RES-004.
- "Turno futuro" es el que todavía no empezó: su `startTime` es posterior al ahora del negocio.
- Las rutas y los nombres de los campos del cuerpo de RES-041 a RES-044 son los vigentes para esta delta; el diseño puede ajustar un nombre sin cambiar el comportamiento descrito (en tal caso se corrigen aquí antes de archivar).
- RES-001 y RES-023 (creación por el jugador y por el invitado) no cambian de texto: su comportamiento ante un turno bloqueado queda cubierto por el 409 de RES-007. RES-031, RES-038 y RES-039 (topes) no cambian de texto: enumeran los estados que cuentan (`PENDING` y `CONFIRMED`), así que un bloqueo ya no cuenta (RES-045). RES-015 (cambio de estado por el dueño) no cambia de texto: su valor `status` ya no admite `BLOCKED` (400) y RES-014 define el 409 sobre un bloqueo.

| Requisito | Tramo |
|---|---|
| RES-014 (sin transiciones desde ni hacia `BLOCKED`) | T1a |
| RES-041 (fechas, fin y tope de 12 meses: reglas puras) | T1a |
| RES-041 a RES-043 (expansión, clasificación, motivos y su precedencia: reglas puras) | T1b |
| RES-010, RES-011, RES-045 (exclusiones de listados, cancelación, link de pago, webhook, topes y estadísticas) | T2a |
| RES-013, RES-016 (vista del dueño con `nota` y `serieId`) | T2b |
| RES-041 (validación del cuerpo y 400) | T3a1 |
| RES-007, RES-041 (404 y 400 de cancha, tope de turnos), RES-042, RES-043 (vista previa y creación) | T3a2 |
| RES-044 (liberación) | T3b |
| RES-022 (la grilla no ofrece acciones de reserva sobre un bloqueo) | T4 |

## AGREGADO

### RES-041: Pedido de bloqueo de turnos

El sistema DEBE permitir a un `DUENO` pedir el bloqueo de turnos de sus canchas con un cuerpo común a la vista previa (RES-042, `POST /api/v1/bookings/admin/bloqueos/vista-previa`) y a la creación (RES-043, `POST /api/v1/bookings/admin/bloqueos`). Las dos rutas DEBEN exigir token válido y rol `DUENO` (401 sin token o con token inválido o vencido; 403 para `JUGADOR` y `SUPER_ADMIN`, RES-017) y el negocio SIEMPRE sale del token, nunca del cuerpo.

El cuerpo DEBE tener:

- `fecha`: fecha base `YYYY-MM-DD`, una fecha de calendario que exista.
- `turnos`: arreglo de uno o más elementos `{ idCancha, horaInicio }`, con `idCancha` UUID y `horaInicio` texto `HH:MM` de 24 horas, múltiplo de 15 minutos. Un mismo par `idCancha` y `horaInicio` NO DEBE repetirse. Cada elemento identifica el turno de esa cancha que empieza a esa hora en el día calendario de `fecha` (CAN-022).
- `nota`: opcional, texto de hasta 200 caracteres. Se guarda sin espacios sobrantes al principio y al final; un texto vacío o solo de espacios equivale a no enviar nota (el bloqueo queda con `nota` nula).
- `repeticion`: opcional, `{ tipo, hasta, cantidad }` con `tipo` `NINGUNA`, `SEMANAL` o `DIARIA`; sin `repeticion`, rige `NINGUNA`. Con `SEMANAL`, el pedido incluye `fecha` y las fechas siguientes que caen el mismo día de la semana, de 7 en 7 días. Con `DIARIA`, incluye `fecha` y cada día siguiente. Con `SEMANAL` o `DIARIA` DEBE indicarse el fin de la repetición con exactamente uno de estos campos: `hasta` (`YYYY-MM-DD`; es la última fecha posible, inclusive) o `cantidad` (entero mayor o igual que 1: la cantidad total de fechas, contando `fecha`). Con `NINGUNA` NO DEBE enviarse `hasta` ni `cantidad`.

Las fechas del pedido son `fecha` y sus repeticiones. El turno equivalente de una cancha en cada fecha del pedido es el turno que empieza a la misma `horaInicio` según el horario de esa fecha (CAN-022), con el fin que le corresponde en esa fecha, aunque su duración sea distinta a la de la fecha base. Si en una fecha no existe un turno que empiece a esa hora (día cerrado, fuera de horario, otra alineación), no hay turno equivalente: se informa como omitido (RES-042) y no es un error. Los "turnos del pedido" son los turnos equivalentes que existen, en todas las fechas, sumados todas las canchas y horas; los inexistentes no cuentan.

DEBE responder 400, sin leer ni escribir ningún dato de reservas, con la lista `errors` con el campo que falla (formato de CAN-003), en estos casos:

- Falta un campo obligatorio, `fecha` no es una fecha de calendario que exista, `turnos` está vacío o repite un par, `idCancha` no es un UUID, o `horaInicio` no tiene el formato `HH:MM` válido: "El pedido de bloqueo no es válido.", en el campo que falla.
- `turnos` tiene más de 200 elementos: "El pedido no puede seleccionar más de 200 turnos a la vez.", en el campo `turnos`. Es un tope técnico sobre el tamaño del cuerpo, distinto del tope de 200 turnos reales del pedido (más abajo): se aplica a la cantidad de elementos de `turnos` (pares cancha y hora seleccionados) antes de leer ningún dato y de expandir las fechas, con otro mensaje, y no depende de las repeticiones ni de que los turnos existan.
- `horaInicio` no es múltiplo de 15 minutos: "La hora debe ser múltiplo de 15 minutos.".
- `nota` supera los 200 caracteres: "La nota no puede superar los 200 caracteres.".
- `tipo` es `SEMANAL` o `DIARIA` y no se envía ni `hasta` ni `cantidad`, o se envían los dos: "La repetición debe terminar en una fecha o en una cantidad de veces, pero no en las dos.", en el campo `repeticion`.
- `tipo` es `NINGUNA` y se envía `hasta` o `cantidad`: "Sin repetición no se indica una fecha final ni una cantidad.".
- `hasta` es anterior a `fecha`, o `cantidad` no es un entero mayor o igual que 1: "La fecha final no puede ser anterior a la fecha del bloqueo." y "La cantidad de repeticiones debe ser un entero mayor que 0.", respectivamente.
- El fin de la repetición (`hasta`, o la última fecha que resulta de `cantidad`) es posterior a `fecha` más 12 meses de calendario (el 31 de enero más 12 meses es el 31 de enero siguiente; si ese día no existe en el mes de destino, se toma el último día del mes): "El bloqueo no puede extenderse más de 12 meses.". Con `hasta`, la comprobación usa `hasta` tal como se envió, aunque la última repetición caiga antes.

Una vez validado el cuerpo, la cancha de cada elemento DEBE buscarse por su id y por el negocio del token a la vez: si alguna pertenece a otro negocio o no existe, DEBE responder 404 con "Cancha no encontrada", con la misma respuesta en ambos casos y sin crear ni modificar nada (NEG-010). Una cancha inactiva NO se puede bloquear: DEBE responder 400 con "La cancha no está disponible.". Con las canchas verificadas, si los turnos del pedido superan 200, DEBE responder 400 con "El pedido no puede superar los 200 turnos.", sin crear nada.

Motivo: el dueño necesita sacar de la venta muchos turnos de una vez, con repetición, sin cargar una reserva por turno ni afectar las estadísticas; el tope por pedido protege el bloqueo por cancha (RES-008) y la transacción.

#### Escenario: Pedido válido sin repetición
- Dado un `DUENO` y una cancha activa de su negocio con un turno de 20:00 a 21:00 el 2030-02-12
- Cuando envía `fecha` "2030-02-12", `turnos` con ese turno (`horaInicio` "20:00") y sin `repeticion`
- Entonces el cuerpo es válido (la vista previa y la creación lo procesan)

#### Escenario: Sin token o sin rol de dueño
- Dado un pedido sin token, o con un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a cualquiera de las dos rutas
- Entonces responde 401 sin token y 403 a los otros roles, y no se lee ni se escribe nada

#### Escenario: Fecha inexistente
- Dado un `DUENO`
- Cuando envía `fecha` "2030-02-31"
- Entonces responde 400 con `errors` que incluye el campo `fecha`

#### Escenario: Hora que no es múltiplo de 15
- Dado un elemento de `turnos` con `horaInicio` "20:10"
- Cuando el dueño lo envía
- Entonces responde 400 con "La hora debe ser múltiplo de 15 minutos." y no se crea nada

#### Escenario: Turnos vacío o repetido
- Dado un cuerpo con `turnos` vacío, o con el mismo par `idCancha` y `horaInicio` dos veces
- Cuando el dueño lo envía
- Entonces responde 400 con `errors` que incluye el campo `turnos`

#### Escenario: Más de 200 elementos en `turnos`
- Dado un cuerpo con 201 elementos distintos en `turnos`
- Cuando el dueño lo envía (a la vista previa o a la creación)
- Entonces responde 400 con "El pedido no puede seleccionar más de 200 turnos a la vez." en el campo `turnos`, sin leer ni escribir ningún dato de reservas; con 200 elementos distintos el cuerpo pasa esta validación

#### Escenario: Nota de 200 caracteres
- Dada una nota de exactamente 200 caracteres
- Cuando el dueño crea el bloqueo
- Entonces el pedido es válido; con 201 caracteres responde 400 con "La nota no puede superar los 200 caracteres."

#### Escenario: Nota vacía
- Dada una nota de solo espacios
- Cuando el dueño crea el bloqueo
- Entonces el bloqueo queda con `nota` nula

#### Escenario: Repetición sin fin
- Dado `tipo` `SEMANAL` sin `hasta` ni `cantidad`
- Cuando el dueño lo envía
- Entonces responde 400 con "La repetición debe terminar en una fecha o en una cantidad de veces, pero no en las dos." en el campo `repeticion` y no se crea nada

#### Escenario: Repetición con dos fines
- Dado `tipo` `DIARIA` con `hasta` y `cantidad`
- Cuando el dueño lo envía
- Entonces responde 400 con el mismo mensaje

#### Escenario: Sin repetición con fin
- Dado `tipo` `NINGUNA` con `cantidad` 3
- Cuando el dueño lo envía
- Entonces responde 400 con "Sin repetición no se indica una fecha final ni una cantidad."

#### Escenario: Fin anterior a la fecha base
- Dado `fecha` "2030-02-12", `tipo` `SEMANAL` y `hasta` "2030-02-05"
- Cuando el dueño lo envía
- Entonces responde 400 con "La fecha final no puede ser anterior a la fecha del bloqueo."

#### Escenario: Cantidad inválida
- Dado `tipo` `SEMANAL` con `cantidad` 0
- Cuando el dueño lo envía
- Entonces responde 400 con "La cantidad de repeticiones debe ser un entero mayor que 0."

#### Escenario: Exactamente 12 meses
- Dado `fecha` "2030-02-12", `tipo` `SEMANAL` y `hasta` "2031-02-12"
- Cuando el dueño lo envía
- Entonces el cuerpo es válido (el 12 de febrero de 2031 es el último `hasta` posible); con `hasta` "2031-02-13" responde 400 con "El bloqueo no puede extenderse más de 12 meses." aunque la última repetición semanal caiga antes

#### Escenario: Cantidad que pasa de 12 meses
- Dado `fecha` "2030-02-12", `tipo` `SEMANAL` y `cantidad` 60 (la última fecha cae unos 14 meses después)
- Cuando el dueño lo envía
- Entonces responde 400 con "El bloqueo no puede extenderse más de 12 meses." y no se crea nada

#### Escenario: Exactamente 200 turnos
- Dada una cancha con turnos de 60 minutos de 08:00 a 22:00 todos los días, `fecha` "2030-02-12", 4 turnos seleccionados, `tipo` `DIARIA` y `cantidad` 50
- Cuando el dueño lo envía
- Entonces el pedido es válido (4 por 50, 200 turnos del pedido); con `cantidad` 51 responde 400 con "El pedido no puede superar los 200 turnos." y no se crea nada

#### Escenario: Los turnos inexistentes no cuentan para el tope
- Dado un pedido `SEMANAL` por 52 fechas con 4 turnos (208 combinaciones), de los cuales 1 no existe en el horario en 26 de las fechas (182 turnos equivalentes que existen)
- Cuando el dueño lo envía
- Entonces el pedido es válido: el tope de 200 se mide sobre los turnos equivalentes que existen y no sobre el producto de fechas por turnos

#### Escenario: Cancha de otro negocio
- Dados los negocios A y B y una cancha de B
- Cuando el dueño de A envía un turno de esa cancha, aun combinado con canchas propias
- Entonces responde 404 con "Cancha no encontrada" y no se crea ningún bloqueo en ninguna de las canchas

#### Escenario: Cancha inexistente
- Dado un UUID que no corresponde a ninguna cancha
- Cuando el dueño envía un turno de esa cancha
- Entonces responde 404 con "Cancha no encontrada", la misma respuesta que para una cancha de otro negocio

#### Escenario: Cancha inactiva
- Dada una cancha inactiva del negocio
- Cuando el dueño envía un turno de esa cancha
- Entonces responde 400 con "La cancha no está disponible." y no se crea nada

### RES-042: Vista previa del bloqueo de turnos

El sistema DEBE devolver con `POST /api/v1/bookings/admin/bloqueos/vista-previa` (cuerpo y validación de RES-041; solo `DUENO`) el resultado que tendría la creación (RES-043) sin crear ningún bloqueo: 200 con `{ aBloquear, omitidos }`, donde `aBloquear` es la cantidad de turnos del pedido que se bloquearían y `omitidos` la lista de los turnos candidatos que no se bloquearían, cada uno con `idCancha`, `fecha` (`YYYY-MM-DD`), `horaInicio` (`HH:MM`) y `motivo`, ordenada por `fecha`, luego `horaInicio` y luego `idCancha` ascendentes. Un turno candidato es el de cada cancha seleccionada en cada fecha del pedido, exista o no. El `motivo` DEBE ser uno de:

- `FUERA_DE_HORARIO`: en esa fecha no existe un turno de esa cancha que empiece a esa hora (RES-041).
- `YA_INICIADO`: el turno equivalente ya empezó según el ahora del negocio (solo puede ocurrir en las fechas de hoy o anteriores).
- `OCUPADO_POR_RESERVA`: el intervalo del turno se solapa con una reserva de la cancha con estado distinto de `CANCELLED` y `EXPIRED` (RES-007), sin contar una `PENDING` vencida (RES-026), que no ocupa el turno.
- `OCUPADO_POR_BLOQUEO`: el intervalo se solapa solo con bloqueos. Si se solapa con una reserva y con un bloqueo, el motivo es `OCUPADO_POR_RESERVA`.

Cuando a un turno candidato le corresponden varios motivos, DEBE informarse un solo motivo: el primero de este orden de precedencia: `FUERA_DE_HORARIO`, `YA_INICIADO`, `OCUPADO_POR_RESERVA`, `OCUPADO_POR_BLOQUEO`. Un turno candidato aparece una sola vez en `omitidos`. Los turnos candidatos duplicados del pedido (el mismo `idCancha`, `fecha` y `horaInicio` obtenido más de una vez al expandir las fechas) se cuentan una sola vez y NO se informan como omitidos.

La vista previa NO DEBE crear, modificar ni borrar ningún bloqueo ni ninguna reserva (la liberación normal de las `PENDING` vencidas de RES-026 no cuenta como modificación). Un turno que no empieza a esa hora pero se solapa con la parte de otro turno (por ejemplo, una reserva de 90 minutos sobre un turno de 60) cuenta como ocupado. El resultado es una fotografía: la creación vuelve a calcularlo (RES-043). Con todos los turnos ocupados u omitidos, `aBloquear` es 0 y responde 200.

Motivo: con repetición las fechas futuras no se ven en la grilla; el dueño necesita saber qué turnos están ocupados antes de confirmar, sin que se cancele ninguna reserva.

#### Escenario: Todo libre
- Dada una cancha con turnos de 60 minutos, libre el 2030-02-12 de 20:00 a 22:00
- Cuando el dueño pide la vista previa de los turnos de las 20:00 y las 21:00 sin repetición
- Entonces responde 200 con `aBloquear` 2 y `omitidos` vacío, y no existe ningún bloqueo nuevo

#### Escenario: Semanal con un turno ocupado
- Dada una cancha con una reserva `CONFIRMED` de 20:00 a 21:00 el 2030-02-26
- Cuando el dueño pide la vista previa del turno de las 20:00 del 2030-02-12, `SEMANAL` con `cantidad` 4 (12/02, 19/02, 26/02 y 05/03)
- Entonces responde 200 con `aBloquear` 3 y `omitidos` con un elemento de `fecha` "2030-02-26", `horaInicio` "20:00" y `motivo` `OCUPADO_POR_RESERVA`

#### Escenario: Turno ocupado por otro bloqueo
- Dado un bloqueo existente de la misma cancha el 2030-02-19 a las 20:00
- Cuando el dueño pide la vista previa de ese turno con repetición semanal
- Entonces la fecha del 19 figura en `omitidos` con `motivo` `OCUPADO_POR_BLOQUEO`

#### Escenario: Turno inexistente en una fecha repetida
- Dada una cancha con turnos de 60 minutos de 18:00 a 23:00 los lunes a viernes y sábado cerrado
- Cuando el dueño pide la vista previa del turno de las 20:00 de un viernes con repetición `DIARIA` por 3 fechas (viernes, sábado y domingo con horario por defecto)
- Entonces el sábado figura en `omitidos` con `motivo` `FUERA_DE_HORARIO`, el domingo se bloquearía si existe el turno de las 20:00, y no es un error

#### Escenario: Turno ya iniciado
- Dado el ahora del negocio `2030-02-12T21:30:00.000Z` y el turno de las 20:00 de ese día
- Cuando el dueño lo incluye en el pedido con fecha base el 12
- Entonces figura en `omitidos` con `motivo` `YA_INICIADO` y las fechas futuras de la repetición se evalúan normalmente

#### Escenario: Pendiente vencida no ocupa
- Dada una reserva `PENDING` de invitado con `expiresAt` en el pasado que el barrido aún no pasó a `EXPIRED`
- Cuando el dueño pide la vista previa de ese turno
- Entonces el turno cuenta en `aBloquear` y no figura en `omitidos`

#### Escenario: Reserva de otra duración
- Dada una reserva `CONFIRMED` de 20:00 a 21:30 en una cancha con turnos de 60 minutos
- Cuando el dueño pide la vista previa del turno de las 21:00
- Entonces figura en `omitidos` con `motivo` `OCUPADO_POR_RESERVA` (el turno de 21:00 a 22:00 se solapa con la reserva)

#### Escenario: Precedencia entre fuera de horario y ya iniciado
- Dada una fecha de hoy en que el turno de las 07:00 no existe en el horario de la cancha (abre a las 10:00) y el ahora del negocio es las 09:00
- Cuando el dueño pide la vista previa de ese turno
- Entonces figura en `omitidos` con `motivo` `FUERA_DE_HORARIO` (no `YA_INICIADO`)

#### Escenario: Precedencia entre fuera de horario y ocupado
- Dada una reserva `CONFIRMED` de 20:00 a 21:30 en una cancha con turnos de 60 minutos y el turno pedido de las 20:30, que no existe en el horario
- Cuando el dueño pide la vista previa de ese turno
- Entonces figura en `omitidos` con `motivo` `FUERA_DE_HORARIO` (no `OCUPADO_POR_RESERVA`)

#### Escenario: Precedencia entre ya iniciado y ocupado por reserva
- Dados el ahora del negocio `2030-02-12T21:30:00.000Z` y una reserva `CONFIRMED` del turno de las 20:00 de ese día
- Cuando el dueño pide la vista previa de ese turno
- Entonces figura en `omitidos` con `motivo` `YA_INICIADO` (no `OCUPADO_POR_RESERVA`)

#### Escenario: Precedencia entre ya iniciado y ocupado por bloqueo
- Dados el mismo ahora y un bloqueo del turno de las 20:00 de ese día
- Cuando el dueño pide la vista previa de ese turno
- Entonces figura en `omitidos` con `motivo` `YA_INICIADO` (no `OCUPADO_POR_BLOQUEO`)

#### Escenario: Precedencia entre ocupado por reserva y ocupado por bloqueo
- Dado un turno futuro que se solapa con una reserva `CONFIRMED` y con un bloqueo
- Cuando el dueño pide la vista previa de ese turno
- Entonces figura una sola vez en `omitidos` con `motivo` `OCUPADO_POR_RESERVA`

#### Escenario: Turno candidato duplicado
- Dado un pedido cuya expansión obtiene dos veces el mismo turno (misma cancha, misma fecha y misma `horaInicio`), por ejemplo por filas de horario superpuestas cargadas por SQL
- Cuando el dueño pide la vista previa
- Entonces ese turno cuenta una sola vez en `aBloquear` y no figura en `omitidos`

#### Escenario: Sin turnos libres
- Dado un pedido cuyos turnos están todos ocupados
- Cuando el dueño pide la vista previa
- Entonces responde 200 con `aBloquear` 0 y todos los turnos en `omitidos`

#### Escenario: La vista previa no escribe
- Dado un pedido válido con turnos libres
- Cuando el dueño pide la vista previa varias veces
- Entonces no se crea ningún bloqueo y la disponibilidad de esos turnos no cambia

### RES-043: Creación de bloqueos en lote, omitiendo los ocupados

El sistema DEBE crear con `POST /api/v1/bookings/admin/bloqueos` (cuerpo y validación de RES-041; solo `DUENO`) un bloqueo por cada turno del pedido que esté libre, y omitir los demás (los mismos motivos que RES-042, con el mismo orden de precedencia), sin cancelar, mover ni modificar nunca una reserva ni un bloqueo existente. Cada bloqueo creado DEBE tener: estado `BLOCKED`, `userId` el del dueño autenticado, el negocio de la cancha, `startTime` y `endTime` del turno equivalente de su fecha (CAN-022), `totalPrice` 0, sin monto en línea, sin vencimiento, `nota` la del pedido (o nula) y, cuando `repeticion.tipo` no es `NINGUNA`, el mismo `serieId` (un UUID nuevo por pedido) en todos los bloqueos creados por ese pedido, en todas las canchas y fechas; con `NINGUNA`, `serieId` nulo.

La escritura DEBE hacerse por cancha, dentro del bloqueo de esa cancha (RES-008), recalculando dentro de la transacción qué turnos están ocupados (lo que estaba libre al ver la grilla o la vista previa pudo ocuparse después) y creando los libres de esa cancha en una sola operación, de modo que es atómica dentro de cada cancha: o se crean todos los bloqueos libres de la cancha o ninguno. NO es atómica entre canchas. Un solape resuelto por la restricción de la base de datos (RES-009) NO DEBE producir un error: el turno se informa como omitido, con el motivo `OCUPADO_POR_RESERVA` u `OCUPADO_POR_BLOQUEO` según lo que lo ocupe cuando pueda determinarse y, si no, `OCUPADO_POR_RESERVA`, y el pedido sigue con las demás canchas. Si la escritura de una cancha falla por un error inesperado, DEBE responder 500, NO DEBE quedar ningún bloqueo parcial de esa cancha, y los bloqueos de las canchas que ya se escribieron se conservan (el dueño los ve en la grilla). Antes de calcular, una `PENDING` vencida deja de ocupar el turno (RES-026).

DEBE responder 201 con `{ serieId, creados, omitidos }` cuando se creó al menos un bloqueo, y 200 con el mismo cuerpo (`serieId` nulo, `creados` vacío) cuando todos se omitieron. `creados` es la lista de `{ id, idCancha, startTime, endTime }` de lo creado, ordenada por `startTime` y luego `idCancha`; `omitidos` tiene la forma y el orden de RES-042, calculados con el estado de la base dentro de la transacción de cada cancha.

Motivo: el dueño decidió "omitir ocupados" (decisión 1): se bloquea lo libre, se informa lo omitido y nunca se toca una reserva existente.

#### Escenario: Un turno sin repetición
- Dado un `DUENO` y el turno de las 20:00 a 21:00 libre el 2030-02-12 en una cancha de su negocio
- Cuando crea el bloqueo con la nota "Torneo" y sin repetición
- Entonces responde 201 con `serieId` nulo, un elemento en `creados` y `omitidos` vacío, y el bloqueo queda `BLOCKED` con `userId` del dueño, `totalPrice` 0, `nota` "Torneo", `startTime` `2030-02-12T20:00:00.000Z` y `endTime` `2030-02-12T21:00:00.000Z`

#### Escenario: Rectángulo de dos canchas y tres horas
- Dadas dos canchas con turnos de 60 minutos libres el 2030-02-12 de 19:00 a 22:00
- Cuando el dueño crea el bloqueo de los 6 turnos sin repetición
- Entonces responde 201 con 6 elementos en `creados` y los 6 turnos quedan ocupados en la disponibilidad pública

#### Escenario: Repetición semanal
- Dado el turno de las 20:00 libre en las cuatro fechas 12/02, 19/02, 26/02 y 05/03 de 2030
- Cuando el dueño lo bloquea con `SEMANAL` y `cantidad` 4
- Entonces responde 201 con 4 elementos en `creados`, todos con el mismo `serieId` (devuelto en la respuesta), y los turnos de las fechas intermedias (13/02 a 18/02) siguen libres

#### Escenario: Repetición diaria con `hasta`
- Dado `DIARIA` con `fecha` "2030-02-12" y `hasta` "2030-02-14"
- Cuando el dueño bloquea el turno de las 20:00 libre esos tres días
- Entonces se crean 3 bloqueos, uno por día, con el mismo `serieId`

#### Escenario: Omitir un turno ocupado
- Dada una reserva `CONFIRMED` de las 20:00 del 2030-02-26 en esa cancha
- Cuando el dueño bloquea ese turno con `SEMANAL` y `cantidad` 4 desde el 12/02
- Entonces responde 201 con 3 elementos en `creados` y uno en `omitidos` con `fecha` "2030-02-26", `horaInicio` "20:00" y `motivo` `OCUPADO_POR_RESERVA`, y la reserva del 26 sigue `CONFIRMED` sin cambios (estado, monto, pagos y titular)

#### Escenario: Nunca se cancela una reserva
- Dada una reserva `CONFIRMED` con seña pagada en uno de los turnos del pedido
- Cuando el dueño crea el lote
- Entonces el turno de esa reserva figura en `omitidos`, la reserva y su pago no cambian y no se llama a Mercado Pago

#### Escenario: Turno ocupado entre la vista previa y la creación
- Dada una vista previa con `aBloquear` 4 y una reserva de invitado creada después sobre uno de esos turnos
- Cuando el dueño confirma la creación
- Entonces responde 201 con 3 elementos en `creados` y ese turno en `omitidos` con `motivo` `OCUPADO_POR_RESERVA`

#### Escenario: Solape detectado por la base de datos
- Dados dos pedidos concurrentes que bloquean el mismo turno libre
- Cuando se procesan
- Entonces exactamente uno crea el bloqueo, el otro lo informa en `omitidos` (con `motivo` `OCUPADO_POR_BLOQUEO`), ninguno responde 409 ni 500 y no hay deadlocks

#### Escenario: Solape rechazado por la restricción de la base
- Dado un turno libre del pedido que la restricción de no solape de la base rechaza durante la escritura de su cancha
- Cuando el dueño crea el pedido
- Entonces ese turno figura en `omitidos` con `OCUPADO_POR_RESERVA` u `OCUPADO_POR_BLOQUEO` según lo que lo ocupe, no responde 409 ni 500 y no queda ningún bloqueo parcial de esa cancha

#### Escenario: Todo ocupado
- Dado un pedido cuyos turnos están todos ocupados
- Cuando el dueño lo crea
- Entonces responde 200 con `serieId` nulo, `creados` vacío y todos los turnos en `omitidos`, y no se crea ningún bloqueo

#### Escenario: Turno ya iniciado de la fecha base
- Dado el ahora del negocio `2030-02-12T21:30:00.000Z` y el turno de las 20:00 de ese día
- Cuando el dueño lo bloquea con fecha base el 12
- Entonces responde 200 con el turno en `omitidos` con `motivo` `YA_INICIADO` y no se crea el bloqueo

#### Escenario: Turno fuera del horario de una fecha repetida
- Dada una cancha que cierra los domingos
- Cuando el dueño bloquea un turno con `DIARIA` desde un sábado por 3 días
- Entonces el domingo figura en `omitidos` con `motivo` `FUERA_DE_HORARIO` y no se crea un bloqueo fuera del horario

#### Escenario: Turno de madrugada
- Dada una cancha con el viernes de 18:00 a 01:00 con turnos de 60 minutos
- Cuando el dueño bloquea el turno de las 00:00 del sábado (`fecha` el sábado, `horaInicio` "00:00")
- Entonces el bloqueo queda con `startTime` a las 00:00 del sábado y pertenece al sábado calendario

#### Escenario: Atomicidad por cancha
- Dado un pedido de dos canchas en que la escritura de la segunda falla por un error inesperado
- Cuando el dueño lo envía
- Entonces responde 500, la segunda cancha no queda con ningún bloqueo del pedido y los bloqueos de la primera se conservan

#### Escenario: Nota solo del dueño
- Dado un bloqueo con la nota "Mantenimiento"
- Cuando un jugador consulta la disponibilidad pública o sus reservas
- Entonces no ve la nota ni el estado; la nota solo la ve el dueño del negocio en la agenda (RES-013)

#### Escenario: Sobre un turno ocupado por una pendiente vencida
- Dada una reserva `PENDING` con `expiresAt` en el pasado sobre el turno
- Cuando el dueño lo bloquea
- Entonces se crea el bloqueo (la vencida no ocupa el turno)

### RES-044: Liberación de bloqueos

El sistema DEBE permitir a un `DUENO` liberar bloqueos de su negocio borrándolos, por turno con `DELETE /api/v1/bookings/admin/bloqueos/:id` o, desde un turno elegido y hacia adelante, con `DELETE /api/v1/bookings/admin/bloqueos/:id/serie`. Ambas rutas DEBEN exigir token válido y rol `DUENO` (401 y 403 como RES-017) y validar el `id` como UUID (400 con el campo `id`, CAN-015, después de verificar token y rol).

- Liberar por turno DEBE borrar solo el bloqueo indicado.
- Liberar desde el turno elegido DEBE borrar el bloqueo indicado y todos los bloqueos del mismo `serieId`, de la misma cancha y de la misma hora de inicio (`HH:MM`) cuyo `startTime` sea posterior al del turno elegido. Si el bloqueo indicado no tiene `serieId` (se creó sin repetición), DEBE borrar solo ese bloqueo. NO DEBE borrar bloqueos de la misma serie de otras canchas ni de otras horas de inicio, ni de fechas anteriores al turno elegido.

Solo DEBEN poder liberarse turnos futuros: si el bloqueo indicado ya empezó según el ahora del negocio (`startTime` menor o igual), DEBE responder 409 con "El turno ya empezó y no se puede liberar." sin borrar nada. Como los siguientes del turno elegido son posteriores a él, todos son futuros. Los bloqueos ya iniciados quedan como registro.

Ambas rutas DEBEN responder 200 con `{ liberados }`, la cantidad de bloqueos borrados (1 por turno; 1 o más por serie). La lectura y el borrado DEBEN ejecutarse dentro del bloqueo de la cancha (RES-008), y solo DEBEN borrar filas con estado `BLOCKED`. El bloqueo DEBE buscarse por su id, por el negocio del token y por estado `BLOCKED` a la vez: si no existe, pertenece a otro negocio o no es un bloqueo (una reserva, aunque sea del propio negocio), DEBE responder 404 con "Bloqueo no encontrado.", con la misma respuesta en los tres casos y sin modificar nada (NEG-010). Tras la liberación el turno DEBE quedar disponible (CAN-006) y reservable. DEBE registrarse en el log de la aplicación quién liberó (el id del dueño) y qué (los ids liberados o el `serieId` y la cantidad); el borrado es físico y no deja fila en la base.

Motivo: el dueño debe poder deshacer un bloqueo suelto o lo que resta de una serie; los turnos pasados quedan como registro (P2).

#### Escenario: Liberar un turno
- Dado un bloqueo futuro del negocio
- Cuando el dueño llama a `DELETE .../bloqueos/:id`
- Entonces responde 200 con `liberados` 1, la fila ya no existe y el turno vuelve a figurar disponible

#### Escenario: Liberar esta y las siguientes de la serie
- Dada una serie semanal de la misma cancha y hora de inicio con 4 bloqueos futuros (12/02, 19/02, 26/02 y 05/03)
- Cuando el dueño llama a `DELETE .../bloqueos/:id/serie` con el id del bloqueo del 19/02
- Entonces responde 200 con `liberados` 3 (19/02, 26/02 y 05/03), el bloqueo del 12/02 se conserva y los turnos liberados vuelven a estar disponibles

#### Escenario: Una serie de varias canchas y horas
- Dado un pedido semanal de 2 canchas y 2 horas de inicio (4 bloqueos por fecha) con el mismo `serieId`
- Cuando el dueño libera "esta y las siguientes" desde el bloqueo de la cancha 1 a las 20:00 de una fecha
- Entonces solo se borran los bloqueos de la cancha 1 a las 20:00 de esa fecha en adelante; los de la otra cancha y los de la otra hora de inicio se conservan

#### Escenario: Un bloqueo sin serie
- Dado un bloqueo creado sin repetición (`serieId` nulo)
- Cuando el dueño llama a `DELETE .../bloqueos/:id/serie`
- Entonces responde 200 con `liberados` 1 y solo se borra ese bloqueo

#### Escenario: Turno ya iniciado
- Dado un bloqueo cuyo `startTime` es anterior al ahora del negocio
- Cuando el dueño intenta liberarlo por turno o por serie
- Entonces responde 409 con "El turno ya empezó y no se puede liberar." y la fila se conserva

#### Escenario: Turno que empieza en este momento
- Dado un bloqueo con `startTime` igual al ahora del negocio
- Cuando el dueño intenta liberarlo
- Entonces responde 409 y no se borra

#### Escenario: Los pasados de la serie se conservan
- Dada una serie con bloqueos pasados y futuros
- Cuando el dueño libera "esta y las siguientes" desde un bloqueo futuro
- Entonces los bloqueos pasados y los anteriores al elegido no se borran

#### Escenario: Bloqueo de otro negocio
- Dados los negocios A y B y un bloqueo de B
- Cuando el dueño de A llama a cualquiera de las dos rutas con su id
- Entonces responde 404 con "Bloqueo no encontrado." y el bloqueo de B se conserva

#### Escenario: Bloqueo inexistente
- Dado un UUID que no corresponde a ninguna fila
- Cuando el dueño llama a la ruta
- Entonces responde 404 con "Bloqueo no encontrado.", la misma respuesta que para un bloqueo de otro negocio

#### Escenario: Id de una reserva
- Dado el id de una reserva `CONFIRMED` del propio negocio
- Cuando el dueño llama a cualquiera de las dos rutas
- Entonces responde 404 con "Bloqueo no encontrado." y la reserva no se modifica ni se borra

#### Escenario: Identificador mal formado
- Dado un `DUENO` autenticado
- Cuando llama a `DELETE .../bloqueos/abc`
- Entonces responde 400 con `errors` que incluye el campo `id`

#### Escenario: Sin permisos
- Dado un pedido sin token, o con un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando llama a las rutas de liberación
- Entonces responde 401 sin token y 403 a los otros roles, y no se borra nada

#### Escenario: Registro en el log
- Dada una liberación correcta
- Cuando se completa
- Entonces el log de la aplicación registra el id del dueño y el id o el `serieId` liberado con la cantidad

#### Escenario: Turno liberado y reservable
- Dado un bloqueo recién liberado
- Cuando un jugador reserva ese turno
- Entonces responde 201

### RES-045: Un bloqueo no es una reserva

El sistema NO DEBE tratar un bloqueo (estado `BLOCKED`) como una reserva en ninguna operación ni vista que no sea la de los bloqueos (RES-041 a RES-044), salvo que ocupa el turno (RES-007, CAN-006). En concreto:

- **Listados.** `GET /bookings/my-bookings` (RES-010) y `GET /bookings/admin/all` (ADM-008) NO DEBEN incluirlo, con o sin filtros de fecha, mes o cancha, ni siquiera el bloqueo cuyo `userId` es el del dueño que consulta. `GET /bookings/admin/daily` (RES-013) SÍ lo incluye, porque la grilla del día lo muestra (ADM-012).
- **Vistas públicas y del jugador.** Ninguna respuesta que ve el jugador o el invitado (creación, `my-bookings`, cancelación, `/reserva/:codigo`, disponibilidad pública) DEBE incluir `status` `BLOCKED`, `nota` ni `serieId`; el turno bloqueado solo se ve como ocupado (CAN-006). La nota y el `serieId` solo los ve el dueño del negocio del bloqueo.
- **Operaciones sobre reservas.** `PATCH /bookings/:id/cancel` sobre un bloqueo responde 404 (RES-011); `PATCH /bookings/admin/:id/status` responde 409 (RES-014); `PUT` y `DELETE /bookings/admin/:id/cobro` responden 409, igual que para toda reserva que no está `CONFIRMED` ni `COMPLETED` (PAG-030, PAG-031). El bloqueo no se cancela, no se cobra y no se marca jugado: solo se libera (RES-044).
- **Topes.** NO DEBE contar para el tope de `PENDING` por teléfono ni por cuenta (RES-031, RES-038) ni para el de reservas futuras con pago en el lugar (RES-039), ni siquiera el del propio dueño.
- **Estadísticas.** NO DEBE contar en las métricas, la recaudación ni la ocupación (ADM-004, ADM-005, ADM-026, ADM-037).
- **Link de pago y webhook.** `POST /payments/create-preference/:id` sobre un bloqueo responde 404, con la misma respuesta que para una reserva inexistente (no 409), sin crear ninguna preferencia ni llamar a Mercado Pago. El webhook de pagos NO DEBE registrar ningún pago contra un bloqueo (ni crear fila de pago ni cambiar el bloqueo): si un pago aprobado llega con el id de un bloqueo, DEBE dejar un aviso de revisión manual en el log de la aplicación, como para un pago que no se puede asignar a una reserva del negocio, y responder 200 como en ese caso.
- **Pagos tardíos.** Un pago aprobado de una reserva `EXPIRED` cuyo turno quedó bloqueado se trata como turno ocupado por otra reserva: la reserva no se reactiva y el pago queda con motivo `SLOT_TAKEN` (PAG-012, PAG-015).

Motivo: el bloqueo reutiliza la fila de reserva para ocupar el turno con las mismas garantías de no solapamiento, pero no es un cliente: no puede aparecer ni contar como tal.

#### Escenario: "Mis reservas" del dueño
- Dado un `DUENO` con un bloqueo cargado (cuyo `userId` es el suyo) y una reserva manual
- Cuando consulta `GET /bookings/my-bookings`
- Entonces recibe solo la reserva manual

#### Escenario: Historial del dueño
- Dado un negocio con reservas y bloqueos
- Cuando el dueño llama a `GET /bookings/admin/all`, también con `?date=`, `?month=` y `?courtId=` que cubren los bloqueos
- Entonces la lista no contiene ningún bloqueo

#### Escenario: Cancelar como jugador
- Dado un bloqueo
- Cuando un jugador, o el dueño por la vía del jugador, llama a `PATCH /bookings/:id/cancel` con su id
- Entonces responde 404 "Reserva no encontrada.", igual que para un id inexistente, y no responde 409

#### Escenario: Cambio de estado por el dueño
- Dado un bloqueo
- Cuando el dueño llama a `PATCH /bookings/admin/:id/status` con `CANCELLED`
- Entonces responde 409 con "No se puede cambiar una reserva de BLOCKED a CANCELLED." y el bloqueo sigue `BLOCKED`

#### Escenario: Registrar el cobro de un bloqueo
- Dado un bloqueo
- Cuando el dueño llama a `PUT /bookings/admin/:id/cobro`
- Entonces responde 409 y no se registra ningún cobro

#### Escenario: Estado `BLOCKED` no aceptado como destino
- Dada una reserva `CONFIRMED`
- Cuando el dueño pide `status` `BLOCKED`
- Entonces responde 400 (el valor no es aceptado)

#### Escenario: Tope de pendientes y de futuras
- Dada una cuenta, o un teléfono de invitado, con 1 reserva futura y el negocio con bloqueos futuros a nombre del dueño
- Cuando el dueño o el invitado piden una reserva por la vía pública
- Entonces los bloqueos no cuentan para ningún tope

#### Escenario: Vista del jugador
- Dado un jugador que crea una reserva y consulta `my-bookings` en un negocio con bloqueos
- Cuando recibe las respuestas
- Entonces ninguna incluye `BLOCKED`, `nota` ni `serieId`

#### Escenario: Link de pago sobre un bloqueo
- Dado un bloqueo
- Cuando alguien llama a `POST /payments/create-preference/:id` con su id (el dueño o un jugador)
- Entonces responde 404, igual que para una reserva inexistente (no 409 "Esta reserva no se puede pagar."), y no se crea ninguna preferencia ni se llama a Mercado Pago

#### Escenario: Webhook con el id de un bloqueo
- Dado un bloqueo y un aviso del webhook con un pago aprobado cuya referencia es el id del bloqueo
- Cuando se procesa
- Entonces no se registra ningún pago, el bloqueo no cambia, el log de la aplicación deja un aviso de revisión manual y el bloqueo se puede liberar igual (RES-044)

#### Escenario: Pago tardío sobre un turno bloqueado
- Dada una reserva `EXPIRED` de invitado cuyo turno el dueño bloqueó después
- Cuando llega el pago aprobado por el monto esperado
- Entonces la reserva sigue `EXPIRED`, el pago queda registrado con motivo `SLOT_TAKEN` y el bloqueo no cambia

## MODIFICADO

### RES-007: No solapamiento de reservas activas

El sistema NO DEBE permitir dos reservas con estado distinto de `CANCELLED` y `EXPIRED` que se solapen en una misma cancha. Un bloqueo (estado `BLOCKED`, RES-041 a RES-045) ocupa el turno igual que una reserva: una reserva de cualquier vía (jugador, invitado o dueño) sobre un turno bloqueado se solapa con él y responde como cualquier solape, y un bloqueo solo se crea sobre turnos libres (RES-043). Una reserva `PENDING` vencida (RES-026) DEJA de bloquear el turno: pasa a `EXPIRED` antes de evaluar el solapamiento. Ante un solapamiento DEBE responder 409 con el mensaje "El turno seleccionado ya fue reservado.". Los turnos contiguos y los de otras canchas DEBEN permitirse.

Motivo: una reserva de invitado `PENDING` sin pagar libera el turno a los 15 minutos y pasa al estado `EXPIRED` (RES-035); y el bloqueo de turnos del dueño ocupa el turno con la misma garantía.
(Previously: el texto no mencionaba los bloqueos; no existía el estado `BLOCKED`.)

#### Escenario: Mismo turno

- Dada una reserva activa de 10:00 a 11:00
- Cuando otro pedido reserva 10:00 a 11:00 en la misma cancha
- Entonces responde 409 con el mensaje de turno ocupado

#### Escenario: Solapamiento parcial

- Dada una reserva activa de 10:00 a 12:00
- Cuando se solicita 11:00 a 13:00 en la misma cancha
- Entonces responde 409

#### Escenario: Turnos contiguos y otra cancha

- Dada una reserva activa de 10:00 a 11:00
- Cuando se solicita 11:00 a 12:00 en la misma cancha, o 10:00 a 11:00 en otra cancha
- Entonces responde 201 en ambos casos

#### Escenario: Turno liberado por cancelación

- Dada una reserva cancelada de 10:00 a 11:00
- Cuando se solicita ese mismo turno
- Entonces responde 201

#### Escenario: Turno liberado por vencimiento

- Dada una reserva de invitado `PENDING` de 10:00 a 11:00 cuyo `expiresAt` ya pasó
- Cuando se solicita ese mismo turno
- Entonces responde 201

#### Escenario: Turno de una reserva ya vencida

- Dada una reserva `EXPIRED` de 10:00 a 11:00
- Cuando se solicita ese mismo turno
- Entonces responde 201

#### Escenario: Reserva pendiente vigente

- Dada una reserva de invitado `PENDING` de 10:00 a 11:00 que vence dentro de 5 minutos
- Cuando se solicita ese mismo turno
- Entonces responde 409

#### Escenario: Concurrencia

- Dados 20 pedidos simultáneos por el mismo turno (o 5 de jugador y 5 de admin, repetido 30 veces; o una mezcla de pedidos de jugador, de administrador y de invitado)
- Cuando se procesan
- Entonces exactamente uno responde 201 y los demás 409, sin deadlocks

#### Escenario: Turno bloqueado reservado por el jugador

- Dado un turno bloqueado por el dueño en una cancha de su negocio
- Cuando un jugador autenticado solicita ese turno con `POST /bookings`
- Entonces responde 409 con "El turno seleccionado ya fue reservado." y no crea la reserva

#### Escenario: Turno bloqueado reservado por un invitado

- Dado un turno bloqueado
- Cuando un invitado solicita ese turno en el negocio del slug
- Entonces responde 409, igual que si estuviera reservado, y no revela que es un bloqueo

#### Escenario: Turno bloqueado cargado por el dueño

- Dado un turno bloqueado
- Cuando el dueño intenta cargar una reserva manual sobre ese turno
- Entonces responde 409 y no se crea la reserva

#### Escenario: Bloqueo sobre una reserva existente

- Dada una reserva `CONFIRMED` sobre un turno
- Cuando el dueño pide bloquear ese turno
- Entonces no se crea el bloqueo y el turno se informa como omitido (RES-043), sin responder 409

#### Escenario: Concurrencia entre bloqueo y reserva

- Dados un pedido de bloqueo y una reserva de jugador simultáneos por el mismo turno libre
- Cuando se procesan
- Entonces exactamente uno ocupa el turno: el otro recibe 409 (reserva) u omite el turno (bloqueo), sin deadlocks

### RES-010: Consulta de las reservas propias

El sistema DEBE devolver con `GET /bookings/my-bookings` (autenticado) solo las reservas del usuario del token, de todos los negocios, cada una en la vista del jugador (RES-001), con su cancha (`name` y `sport`) y el negocio al que pertenece (`nombre` y `slug`), ordenadas por `startTime` descendente, en cualquier estado salvo los bloqueos. NO DEBE incluir reservas de otras cuentas, aunque sean del mismo negocio. NO DEBE incluir los bloqueos (estado `BLOCKED`, RES-045), ni siquiera los que cargó el propio dueño que consulta. Ningún elemento de la lista DEBE incluir campos ajenos a la vista del jugador; en particular, `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`, `nota` ni `serieId`.

Motivo: la lista devolvía la fila completa de cada reserva y de su cancha; y el bloqueo de turnos no es una reserva del dueño.
(Previously: devolvía las reservas del usuario en cualquier estado, sin excluir los bloqueos; no existía el estado `BLOCKED`.)

#### Escenario: Usuario con reservas

- Dado un usuario con reservas en varios estados
- Cuando consulta `my-bookings`
- Entonces recibe 200 con todas sus reservas, la más reciente primero

#### Escenario: Lista con lista blanca

- Dado un usuario con una reserva que tiene una preferencia de pago guardada
- Cuando consulta `my-bookings`
- Entonces el elemento contiene solo los campos de la vista del jugador y no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Reservas en varios negocios

- Dado un jugador con una reserva en el negocio A y otra en el negocio B
- Cuando consulta `my-bookings`
- Entonces recibe ambas, cada una con el `nombre` y el `slug` de su negocio

#### Escenario: Reservas de otro jugador

- Dados dos jugadores con reservas en el mismo negocio
- Cuando el primero consulta `my-bookings`
- Entonces no ve las reservas del segundo

#### Escenario: Usuario sin reservas

- Dado un usuario sin reservas
- Cuando consulta `my-bookings`
- Entonces recibe 200 con una lista vacía

#### Escenario: Bloqueos del dueño

- Dado un `DUENO` con una reserva manual y dos bloqueos que cargó
- Cuando consulta `my-bookings`
- Entonces recibe solo la reserva manual y ningún elemento tiene `BLOCKED`, `nota` ni `serieId`

#### Escenario: Dueño con solo bloqueos

- Dado un `DUENO` cuyas únicas filas con su `userId` son bloqueos
- Cuando consulta `my-bookings`
- Entonces recibe 200 con una lista vacía

### RES-011: Cancelación de la reserva propia

El sistema DEBE permitir a un usuario autenticado cancelar con `PATCH /bookings/:id/cancel` solo sus propias reservas en estado `PENDING` o `CONFIRMED`, pasándolas a `CANCELLED`. La lectura del estado y la actualización DEBEN ejecutarse dentro del bloqueo de la cancha (RES-008). Una reserva cancelada NO DEBE reactivarse nunca, ni por pago (PAG-012). Al cancelar, el sistema DEBE registrar si la seña ya estaba pagada (PAG-023) e invalidar el link de pago vigente en Mercado Pago como mejor esfuerzo, sin impedir la cancelación si falla (PAG-025). Al cancelar con éxito DEBE responder 200 con la reserva limitada a los campos de la vista del jugador (RES-001), donde `court` y `negocio` PUEDEN omitirse; la respuesta NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`. DEBE responder 404 si la reserva no existe, si pertenece a otro usuario, si es una reserva de invitado (sin usuario) o si es un bloqueo (estado `BLOCKED`, RES-045), con la misma respuesta en los cuatro casos, cualquiera sea el estado de la reserva, sin modificarla ni llamar a Mercado Pago. Esto aplica también al rol `DUENO`: no hay excepción por rol en esta ruta, ni siquiera para un bloqueo cuyo `userId` es el del dueño. DEBE responder 409 si la reserva es propia y ya está `CANCELLED`, `EXPIRED` o `COMPLETED`.

Motivo: responder 403 revelaba que la reserva existe y contradecía la regla de que un recurso ajeno responde igual que uno inexistente; y el bloqueo no es una reserva del dueño, así que responder 409 o cancelarlo revelaría su existencia o lo borraría de forma incorrecta.
(Previously: una reserva de otro usuario o de invitado respondía 403; un bloqueo no existía.)

#### Escenario: Cancelación propia

- Dada una reserva `CONFIRMED` del usuario
- Cuando la cancela
- Entonces responde 200, el estado pasa a `CANCELLED` y la respuesta no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Reserva ajena

- Dada una reserva de otro usuario
- Cuando la intenta cancelar (incluso con rol `DUENO` por esta ruta)
- Entonces responde 404, con la misma respuesta que para una reserva inexistente, y la reserva no se modifica

#### Escenario: Reserva ajena en estado terminal

- Dada una reserva `CANCELLED` de otro usuario
- Cuando el usuario la intenta cancelar
- Entonces responde 404, no 409

#### Escenario: Reserva de invitado

- Dada una reserva de invitado (sin `userId`)
- Cuando un usuario autenticado intenta cancelarla por esta ruta
- Entonces responde 404, con la misma respuesta que para una reserva inexistente, y la reserva no se modifica

#### Escenario: Estado terminal

- Dada una reserva propia `CANCELLED`, `EXPIRED` o `COMPLETED`
- Cuando se intenta cancelar
- Entonces responde 409

#### Escenario: Inexistente

- Dado un UUID de reserva que no existe
- Cuando se intenta cancelar
- Entonces responde 404

#### Escenario: Bloqueo propio del dueño

- Dado un bloqueo cuyo `userId` es el del dueño
- Cuando el dueño llama a `PATCH /bookings/:id/cancel` con el id del bloqueo
- Entonces responde 404 con "Reserva no encontrada." (no 409), el bloqueo sigue `BLOCKED` y el turno sigue ocupado

#### Escenario: Bloqueo visto por un jugador

- Dado un bloqueo de otro negocio o del negocio donde reserva el jugador
- Cuando un jugador llama a la ruta con su id
- Entonces responde 404, con la misma respuesta que para un id inexistente

### RES-013: Agenda diaria del dueño

El sistema DEBE devolver con `GET /bookings/admin/daily?date` (solo `DUENO`) las reservas del negocio del dueño no canceladas y no vencidas (estado distinto de `CANCELLED` y `EXPIRED`) cuyo `startTime` cae en el día UTC indicado, ordenadas por `startTime` ascendente, con la cancha incluida y, según el titular, el usuario (`id`, `firstName`, `lastName`, `email` y `phone`, con `phone` `null` si la cuenta no tiene teléfono) o `null` si es una reserva de invitado. Cada reserva DEBE incluir `depositAmount`, `depositStatus` y `refundDue` (PAG-023), sus pagos registrados con motivo y reembolso (PAG-026), los datos del invitado (`guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`) y los campos `nota` y `serieId`, que son nulos salvo en un bloqueo. La agenda INCLUYE los bloqueos del día (estado `BLOCKED`), porque la grilla del día los muestra (ADM-012): cada uno con `status` `BLOCKED`, `totalPrice` 0, `depositAmount` nulo, sin pagos, su `userId` y su `user` los del dueño que lo cargó, y su `nota` y `serieId` (RES-041 a RES-045). Los bloqueos de otros negocios NO DEBEN figurar. NO DEBE incluir las reservas `PENDING` vencidas, las `EXPIRED` ni las de otros negocios.

Motivo: el dueño necesita el teléfono del jugador con cuenta para contactarlo (ADM-016); y la grilla necesita ver los bloqueos con su nota.
(Previously: el usuario se limitaba a `id`, `firstName`, `lastName` y `email`; la agenda no tenía `nota`, `serieId` ni bloqueos.)

#### Escenario: Día con reservas
- Dado un `DUENO` y reservas no canceladas de su negocio en la fecha
- Cuando consulta la agenda
- Entonces recibe 200 con las reservas ordenadas por hora y sin las canceladas

#### Escenario: Día sin reservas
- Dado un `DUENO` y una fecha sin reservas
- Cuando consulta la agenda
- Entonces recibe 200 con lista vacía

#### Escenario: Reserva con cuenta
- Dado un `DUENO` y una reserva de su negocio en la fecha, de un jugador con teléfono "5491155551234"
- Cuando consulta la agenda
- Entonces la reserva figura con `user.phone` "5491155551234"

#### Escenario: Reserva de invitado
- Dado un `DUENO` y una reserva de invitado `PENDING` vigente de su negocio en la fecha
- Cuando consulta la agenda
- Entonces la reserva figura con `user` nulo, `guestFirstName`, `guestLastName`, `guestPhone` y `depositStatus`

#### Escenario: Reserva pendiente vencida
- Dado un `DUENO` y una reserva de invitado `PENDING` con `expiresAt` en el pasado
- Cuando consulta la agenda
- Entonces esa reserva no figura

#### Escenario: Reserva EXPIRED
- Dado un `DUENO` y una reserva `EXPIRED` en la fecha
- Cuando consulta la agenda
- Entonces esa reserva no figura

#### Escenario: Reservas de otro negocio
- Dados los negocios A y B con reservas en la misma fecha
- Cuando el dueño de A consulta la agenda de esa fecha
- Entonces solo figuran reservas de A

#### Escenario: Bloqueo en la agenda
- Dado un `DUENO` y un bloqueo de su negocio a las 20:00 del día con la nota "Torneo" y de una serie
- Cuando consulta la agenda de ese día
- Entonces el bloqueo figura con `status` `BLOCKED`, `totalPrice` 0, `nota` "Torneo", `serieId` con valor, `depositAmount` nulo y sin pagos

#### Escenario: Campos nulos en una reserva
- Dada una reserva `CONFIRMED` y un bloqueo sin nota ni serie
- Cuando el dueño consulta la agenda
- Entonces la reserva tiene `nota` y `serieId` nulos, y el bloqueo tiene `nota` y `serieId` nulos

#### Escenario: Bloqueo de otro negocio
- Dados los negocios A y B con bloqueos el mismo día
- Cuando el dueño de A consulta la agenda
- Entonces no figura ningún bloqueo de B

#### Escenario: Bloqueo liberado
- Dado un bloqueo que el dueño liberó
- Cuando consulta la agenda
- Entonces no figura

### RES-014: Transiciones de estado permitidas

El sistema DEBE permitir únicamente las transiciones `PENDING` a `CONFIRMED` o `CANCELLED`, `CONFIRMED` a `COMPLETED` o `CANCELLED`, y `COMPLETED` a `CONFIRMED` (desmarcar "jugado"), por las rutas de cambio de estado y de cancelación. La vuelta de `COMPLETED` a `CONFIRMED` solo puede pedirla el dueño del negocio de la reserva (RES-015) y NO DEBE modificar el cobro registrado, los pagos, el monto ni el horario. `CANCELLED` y `EXPIRED` son estados terminales. `BLOCKED` no tiene transiciones: no se entra ni se sale de ese estado por las rutas de cambio de estado ni de cancelación (el bloqueo se crea y se libera solo con RES-043 y RES-044). La transición `PENDING` a `EXPIRED` la produce solo el vencimiento (RES-026), nunca un pedido de usuario o de administrador. La única transición que sale de `EXPIRED` es la reactivación a `CONFIRMED` por un pago aprobado con el turno libre (PAG-012). Cualquier otra transición (incluida la de un estado a sí mismo) NO DEBE aplicarse y DEBE responder 409 con "No se puede cambiar una reserva de <actual> a <nuevo>.".

Motivo: el dueño necesita corregir un turno marcado como jugado por error; y el bloqueo de turnos no es una reserva que se confirme, cancele o juegue.
(Previously: `COMPLETED` era un estado terminal; no existía el estado `BLOCKED`.)

#### Escenario: Transición permitida
- Dada una reserva `CONFIRMED`
- Cuando el administrador pide `COMPLETED`
- Entonces responde 200 y el estado cambia

#### Escenario: Desmarcar jugado
- Dada una reserva `COMPLETED` del negocio del dueño con un cobro registrado en `EFECTIVO`
- Cuando el dueño pide `CONFIRMED`
- Entonces responde 200, la reserva queda `CONFIRMED`, conserva el cobro registrado y el turno sigue ocupado

#### Escenario: Desmarcar una reserva de otro negocio
- Dada una reserva `COMPLETED` del negocio B
- Cuando el dueño de A pide `CONFIRMED`
- Entonces responde 404 y la reserva no cambia

#### Escenario: El jugador no sale de COMPLETED
- Dada una reserva propia `COMPLETED`
- Cuando el jugador intenta cancelarla
- Entonces responde 409 y la reserva sigue `COMPLETED`

#### Escenario: Reconfirmar una cancelada
- Dada una reserva `CANCELLED` cuyo turno ya fue tomado por otra
- Cuando el administrador pide `CONFIRMED`
- Entonces responde 409 y la reserva sigue `CANCELLED`

#### Escenario: Transiciones rechazadas
- Dadas las combinaciones CANCELLED a COMPLETED, COMPLETED a CANCELLED, COMPLETED a PENDING, COMPLETED a COMPLETED, CONFIRMED a PENDING, CONFIRMED a CONFIRMED, PENDING a COMPLETED, EXPIRED a CONFIRMED y EXPIRED a CANCELLED
- Cuando el administrador las solicita
- Entonces cada una responde 409 y no actualiza

#### Escenario: Vencimiento por el sistema
- Dada una reserva `PENDING` vencida
- Cuando corre el vencimiento (RES-026 o RES-027)
- Entonces pasa a `EXPIRED` sin que intervenga ningún pedido de usuario

#### Escenario: Un bloqueo no cambia de estado
- Dado un bloqueo del negocio del dueño
- Cuando el administrador pide `CANCELLED`, `COMPLETED`, `CONFIRMED` o `PENDING`
- Entonces cada una responde 409 con "No se puede cambiar una reserva de BLOCKED a <nuevo>." y el bloqueo sigue `BLOCKED`

#### Escenario: Nadie entra a BLOCKED
- Dada una reserva `CONFIRMED`
- Cuando el administrador pide `BLOCKED`
- Entonces responde 400 (el valor no es aceptado, RES-015) y la reserva no cambia

### RES-016: Creación de reserva por el dueño

El sistema DEBE permitir a un `DUENO` crear una reserva con `POST /bookings/admin/create` (`courtId`, `startTime` y `endTime`, sin elección de medio de pago, RES-003) sobre una cancha de su negocio y para cualquier turno que no haya empezado según el ahora del negocio (RES-004), sin anticipación mínima, respondiendo 201 con la reserva en la vista del dueño; la reserva queda a nombre del propio dueño autenticado, `CONFIRMED` y con el negocio de la cancha (RES-036). La política de cobro del negocio NO se aplica: no exige conexión de Mercado Pago, no fija monto en línea ni vencimiento y no está sujeta a topes. El cobro se registra después (PAG-030). Una cancha de otro negocio DEBE rechazarse según RES-004. Esta es la vía de la reserva con cliente y cobro; el bloqueo de turnos (RES-041 a RES-045) es otra vía, distinta: no tiene cliente ni precio ni cobro, y un turno bloqueado rechaza la carga manual con 409 como cualquier solape (RES-007).

La vista del dueño es la misma del listado de `administracion` (ADM-008), como lista de campos permitidos: `id`, `userId`, `courtId`, `startTime`, `endTime`, `totalPrice` (número), `status`, `paymentMethod`, `guestFirstName`, `guestLastName`, `guestPhone`, `guestEmail`, `expiresAt`, `depositAmount`, `createdAt`, `updatedAt`, `court` (la cancha), `user` (solo `id`, `firstName`, `lastName`, `email` y `phone`, con `phone` `null` si la cuenta no tiene teléfono), `depositStatus`, `refundDue` (PAG-023), `payments` (PAG-026), los datos de cobro de PAG-032 (lo cobrado en línea, saldo pendiente, cobro en el lugar y medio de cobro final) y `nota` y `serieId` (nulos salvo en un bloqueo, RES-013). La respuesta NO DEBE incluir `negocioId`, `accessTokenHash`, `mpPreferenceId`, `depositPaidAtCancel` ni la contraseña del usuario.

Motivo: el medio de pago deja de elegirse al crear y la vista suma los datos del cobro; y la vista del dueño pasa a llevar la nota y la serie del bloqueo de turnos.
(Previously: `paymentMethod` era obligatorio y la vista no incluía datos de cobro; la vista no tenía `nota` ni `serieId`.)

#### Escenario: Alta válida

- Dado un `DUENO` y un turno libre en una cancha de su negocio
- Cuando crea la reserva sin `paymentMethod`
- Entonces responde 201 y el `userId` es el del dueño

#### Escenario: Respuesta en la vista del dueño

- Dado un `DUENO` y una cancha de su negocio con `pricePerSlot` 25000 y un turno libre
- Cuando crea la reserva
- Entonces `totalPrice` es el número 25000, `depositAmount`, `depositStatus` y `refundDue` son nulos, `payments` es una lista vacía, `nota` y `serieId` son nulos, lo cobrado en línea es 0, el saldo pendiente es 25000, no hay cobro en el lugar ni medio final, `user` tiene solo `id`, `firstName`, `lastName`, `email` y `phone`, y la respuesta no contiene `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`

#### Escenario: Política online sin Mercado Pago

- Dado un negocio con política total online sin conexión de Mercado Pago
- Cuando el dueño carga un turno libre
- Entonces responde 201 con la reserva `CONFIRMED`

#### Escenario: Dueño sin teléfono

- Dado un `DUENO` cuya cuenta no tiene teléfono
- Cuando crea la reserva
- Entonces responde 201 y `user.phone` es `null`

#### Escenario: Turno ocupado

- Dado un turno ya reservado
- Cuando el `DUENO` intenta crearlo
- Entonces responde 409

#### Escenario: Cancha de otro negocio

- Dados los negocios A y B y una cancha activa de B con el turno libre
- Cuando el dueño de A intenta crear una reserva sobre esa cancha
- Entonces responde 400 con "La cancha no existe." (RES-004), igual que para una cancha inexistente, y no se crea ninguna reserva

#### Escenario: Turno que empieza en 10 minutos

- Dado un `DUENO` y un turno libre de su negocio que empieza dentro de 10 minutos según el ahora del negocio
- Cuando crea la reserva
- Entonces responde 201 con la reserva `CONFIRMED`

#### Escenario: Turno ya iniciado

- Dado un turno que empezó hace 1 minuto según el ahora del negocio
- Cuando el `DUENO` intenta crearlo
- Entonces responde 400 con "No se puede reservar un turno pasado." y no se crea la reserva

#### Escenario: Turno bloqueado

- Dado un turno bloqueado por el dueño en una cancha de su negocio
- Cuando el `DUENO` intenta cargar una reserva manual sobre ese turno
- Entonces responde 409 con "El turno seleccionado ya fue reservado." y no se crea la reserva; para reservarlo, el dueño primero libera el bloqueo (RES-044)

### RES-022: Operación de reservas en el panel de administración (frontend)

El panel `AdminDashboard` DEBE mostrar la grilla diaria desde `GET /bookings/admin/daily`, permitir marcar una reserva como `COMPLETED` o `CANCELLED` mediante `PATCH /bookings/admin/:id/status` y registrar un turno manual de una hora con `POST /bookings/admin/create`, sin ofrecer elegir un medio de pago. En la grilla DEBE ofrecer "Marcar como jugado" solo en las reservas `CONFIRMED`, "Cancelar turno" solo en las reservas `PENDING` o `CONFIRMED` y "Desmarcar jugado" solo en las reservas `COMPLETED`, que envía `{ status: "CONFIRMED" }` (RES-014). El registro del cobro es una acción independiente de estas (ADM-025). DEBE funcionar con reservas sin usuario (de invitado), mostrándolas según ADM-016 y sin fallar por la ausencia de `user`. Un bloqueo (`BLOCKED`) NO es una reserva: la grilla NO DEBE ofrecer sobre él "Marcar como jugado", "Desmarcar jugado", "Cancelar turno", ni acciones de contacto o de cobro; solo se libera (ADM-051).

Motivo: el dueño necesita desmarcar un turno jugado y ya no declara el medio al cargarlo; y el bloqueo de turnos aparece en la grilla pero no admite acciones de reserva.
(Previously: una reserva `COMPLETED` no ofrecía acciones y la carga manual pedía el medio de pago; la grilla no mostraba bloqueos.)

#### Escenario: Marcar como jugado

- Dada una reserva `CONFIRMED` en la grilla
- Cuando el administrador pulsa "Marcar como jugado"
- Entonces se envía `status: "COMPLETED"` y se recarga la grilla

#### Escenario: Reserva completada en la grilla

- Dada una reserva `COMPLETED` en la grilla
- Cuando se muestra la grilla
- Entonces la celda ofrece "Desmarcar jugado", sin "Cancelar turno" ni "Marcar como jugado"

#### Escenario: Desmarcar jugado

- Dada una reserva `COMPLETED` en la grilla
- Cuando el administrador pulsa "Desmarcar jugado"
- Entonces se envía `status: "CONFIRMED"` y se recarga la grilla

#### Escenario: Reserva pendiente en la grilla

- Dada una reserva `PENDING` vigente en la grilla
- Cuando se muestra la grilla
- Entonces la celda ofrece "Cancelar turno" y no "Marcar como jugado"

#### Escenario: Turno manual sin medio de pago

- Dado el formulario de turno manual
- Cuando el administrador lo envía
- Entonces no hay selector de medio de pago y el pedido no incluye `paymentMethod`

#### Escenario: Turno manual rechazado

- Dado un turno manual que el backend rechaza
- Cuando se envía el formulario
- Entonces se muestra el `detail` del error

#### Escenario: Reserva de invitado en la grilla

- Dada una reserva de invitado `CONFIRMED` en la grilla del día
- Cuando se muestra la grilla
- Entonces la celda se renderiza con los datos del invitado y sin errores

#### Escenario: Bloqueo en la grilla sin acciones de reserva

- Dado un bloqueo en la grilla del día
- Cuando se muestra la grilla
- Entonces su celda no ofrece "Marcar como jugado", "Desmarcar jugado", "Cancelar turno", botón de contacto ni datos de cobro, y no se envía ningún `PATCH /bookings/admin/:id/status` por ella

## Indicaciones para el archivo

Esta sección no es un requisito: no debe copiarse dentro de ningún requisito al fusionar. Ediciones manuales en `openspec/specs/reservas/spec.md`:

- Formato: la composición nativa del archivo no acepta los encabezados `### RES-NNN:` ni las secciones `## AGREGADO` y `## MODIFICADO` de este proyecto; usar el puente de formato ya empleado en `horarios-por-cancha`, `edicion-canchas`, `politica-cobro`, `panel-dueno-recaudacion` y `tarjetas-grilla-filtro-cancha`.
- Requisitos modificados en la spec vigente (se reemplaza cada bloque completo por su bloque MODIFICADO de esta delta, con texto, motivo, "(Previously: ...)" y todos los escenarios, también los anteriores): RES-007, RES-010, RES-011, RES-013, RES-014, RES-016 y RES-022. En RES-022, no copiar la sección heredada "Indicaciones para el archivo" que la spec vigente tiene al final del bloque: sigue donde está.
- Requisitos agregados: RES-041 a RES-045, después de RES-040 y antes de "Fuera de alcance". Los números se confirmaron con `rg` contra el último ID vigente (RES-040).
- Sin cambio de texto, a propósito: RES-001 y RES-023 (el 409 ante un turno bloqueado lo cubre RES-007 con escenarios de jugador, invitado y dueño); RES-015 (el valor `BLOCKED` no figura entre los estados aceptados y `actualizarEstadoSchema` no lo incluye, `booking.dto.ts:34`); RES-031, RES-038 y RES-039 (enumeran los estados que cuentan, `PENDING` y `CONFIRMED`, y `filtroReservaFutura` ya excluye `BLOCKED`, `filtrosReserva.ts:53-57`: se cubre con un escenario en RES-045); RES-004 (el paso 4 de `validarTurnoReservable` queda sin uso: el solape lo resuelve la restricción `bookings_sin_solapamiento`; solo se actualiza su comentario, `booking.service.ts:127-128`); RES-012 (`getOccupiedSlots` ya incluye `BLOCKED` por `filtroOcupaTurno`; no tiene consumidores); RES-017 (las rutas nuevas son `/admin/*` y heredan su control de acceso); RES-020 y RES-021 (la grilla del jugador ya deshabilita lo que la disponibilidad marca ocupado); RES-026 y RES-035 (solo `PENDING`).
- Propósito: agregar que el dueño puede bloquear turnos, en lote y con repetición, y liberarlos.
- Fuera de alcance: agregar "Mover o redimensionar un bloqueo ya creado y editar su nota o su serie (se libera y se vuelve a crear)", "Selección de más de un día en una sola operación (la repetición cubre las fechas siguientes)" y "Repetición mensual, por días de la semana elegidos o sin fin".
- Agregar las observaciones 18 a 21 (las últimas vigentes son 1 a 17):
  - 18. El bloqueo reutiliza la fila de reserva (estado `BLOCKED`, `userId` del dueño, `totalPrice` 0) para ocupar el turno con la restricción `bookings_sin_solapamiento` y el bloqueo por cancha. El riesgo es que un consumidor lo cuente como reserva; RES-045 enumera las exclusiones y una prueba recorre cada consumidor con un bloqueo presente.
  - 19. La liberación es un borrado físico y no deja rastro en la base: quién liberó y qué solo queda en el log de la aplicación (RES-044). Quién bloqueó sale de `userId` y `createdAt`.
  - 20. La creación en lote es atómica por cancha y no entre canchas (RES-043): ante un error inesperado en la segunda cancha, la primera ya quedó bloqueada.
  - 21. "Esta y las siguientes de la serie" libera solo la misma cancha y la misma hora de inicio; los bloqueos de la misma serie en otras canchas u otras horas se conservan (RES-044). El `serieId` es uno por pedido, no uno por celda.
- Evidencia (agregar al implementar; los números son los del código al escribir esta delta): RES-007 `booking.service.ts:127-128`, `bloqueoCancha.ts:18-31`, `filtrosReserva.ts:16-19`; RES-010 `booking.service.ts:202-213`; RES-011 `booking.service.ts:215-277` (guarda de estados en `:242-254`); RES-013 `booking.service.ts:333-354`, `vistaAdmin.ts:84-117`; RES-014 `booking.service.ts:46-54`, `booking.dto.ts:34`; RES-016 `vistaAdmin.ts`, `booking.routes.ts:13`; RES-022 `frontend/src/pages/AdminDashboard.tsx`; RES-041 a RES-045 al implementar (módulo `backend/src/modules/bookings/bloqueos.ts`, servicio, DTO, controlador y rutas bajo `/bookings/admin/bloqueos`; `booking.routes.ts:10-15` para el orden de las rutas). Pruebas: la prueba de consumidores de T2a y las pruebas de T1a, T1b, T3a1, T3a2 y T3b. RES-045 (link de pago y webhook) en `payment.service.ts`, al implementar T2a.
