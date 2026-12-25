---
name: dominio-reservas
description: Glosario, reglas inmutables y mapa de módulos del sistema de reservas de canchas. Usar antes de escribir o revisar código de backend o frontend, o al redactar specs, para respetar el dominio y las reglas del proyecto.
---

# Dominio de reservas

## Glosario breve

- **Negocio** (`Negocio`): unidad de aislamiento, con `nombre`, `slug` único (URL pública `/<slug>`, editable por el dueño; ver "Datos y dirección del negocio") y `activo`. Los complejos, las reservas, el dueño y los empleados le pertenecen por `negocioId`.
- **Complejo** (`Complex`) agrupa **canchas** (`Court`); cada cancha tiene **horarios** (`CourtSchedule`) por día de la semana (a lo sumo una fila por día: apertura, cierre y duración del turno, múltiplos de 15 minutos). Sin fila rige 08:00 a 23:00 con turnos de 60; apertura igual a cierre es día cerrado y un cierre menor que la apertura cruza la medianoche (el turno pertenece al día calendario en que empieza). Toda reserva (jugador, invitado y personal) se valida contra el horario (RES-004: 400 "El turno está fuera del horario de la cancha."). Módulo único de reglas: `backend/src/modules/courts/horarios.ts`.
- **Reserva** (`Booking`): ocupa una cancha entre `startTime` y `endTime`; estados `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED`, `EXPIRED` y `BLOCKED`. Toda reserva distinta de `CANCELLED` y `EXPIRED` bloquea el turno. Un **bloqueo de turnos** es una reserva `BLOCKED` (ver "Bloqueo de turnos").
- **Pago de reserva** (`BookingPayment`): una fila por cada pago aprobado de Mercado Pago (`mpPaymentId` único, `amount`, `isValid`, `refundReason`, `refundedAt`). Se clasifica al recibir el webhook, bajo el bloqueo de cancha. A lo sumo un pago válido sin reembolsar por reserva.
- **Motivos de reembolso** (`RefundReason`): `AMOUNT_MISMATCH`, `SLOT_TAKEN`, `PAID_AFTER_CANCEL`, `DUPLICATE_PAYMENT` (obligatorios) y `OWNER_DISCRETION` (pago válido de una reserva cancelada, a criterio del canchero). Se guardan, no se derivan.
- **Usuario** (`User`): `firstName`, `lastName` y rol `JUGADOR` (cuenta global, sin negocio), `DUENO` (una cuenta por negocio, con `negocioId`), `EMPLEADO` (cualquier cantidad por negocio, con `negocioId`) o `SUPER_ADMIN` (plataforma, sin negocio). En pantalla: "Cliente", "Súper admin", "Admin" y "Plataforma". "Personal del negocio" es el dueño más los empleados activos. El JWT lleva `userId`, `role` y, para el personal, `negocioId`; no lleva los accesos ni `activo`.

- **Conexión de Mercado Pago** (`ConexionMercadoPago`, tabla `conexiones_mercadopago`): una por negocio (`negocioId` único), con estado `CONECTADA`, `REVOCADA` o `DESCONECTADA`, `mpUserId` y tokens cifrados (solo `CONECTADA` los tiene). El `state` de OAuth (`EstadoOAuthMercadoPago`, tabla `estados_oauth_mercadopago`) es de un solo uso y se guarda como hash. No hay cuenta global: cobros, reembolsos y webhook usan el token del negocio; sin conexión vigente, 503.

Glosario completo: `docs/producto/glosario.md`.

## Deporte de la cancha

Cambio `deporte-libre-canchas`: `courts.sport` es texto libre normalizado (`VARCHAR(40)`), no un enum.

- **Regla** (CAN-023, `backend/src/modules/courts/deporte.ts`, módulo puro). `normalizarDeporte`, en este orden: Unicode NFC, `_` por espacio, espacios recortados y reducidos, minúsculas, número separado de una palabra de dos o más letras (`futbol8` a `futbol 8`; `3x3` y `f8` no cambian) y tilde restaurada solo en palabras completas de la lista cerrada (`fútbol`, `pádel`, `básquet`, `básquetbol`, `vóley`). `errorDeDeporte` valida el resultado: de 2 a 40 caracteres; letras, dígitos, espacios y guiones; al menos una letra. Es idempotente y no unifica sinónimos.
- **Uso en el servidor.** Alta, modificación y filtro `?sport=` comparten `deporteSchema` (`court.dto.ts`). La API devuelve siempre la forma normalizada. La restricción `courts_sport_normalizado` cubre solo una parte de la regla (ver skill `prisma-migraciones`): una escritura que no pase por el DTO (semilla, guion o SQL manual) debe normalizar por su cuenta.
- **Copia en el frontend.** `frontend/src/utils/deporte.ts` es idéntica a la del backend: todo cambio va en los dos archivos, y lo exige `backend/tests/deporteCopiaFrontend.test.ts`.
- **Rótulo.** Toda pantalla muestra `rotuloDeporte` (`utils/rotuloDeporte.ts`): normalizado y con mayúscula inicial.
- **Botones de la página pública** (CAN-013). `deportesDeCanchas` los deriva de las canchas cargadas, sin repetir y en orden natural. El filtro se aplica en el navegador, sin pedidos nuevos; si ninguna cancha tiene el deporte elegido, vuelve a "Todos los Deportes".
- **Combobox** (CAN-014, `components/ComboboxDeporte.tsx`), en el alta y la edición de cancha. Campo obligatorio con sugerencias (`SUGERENCIAS_DEPORTE`) y texto libre; escribir filtra sin distinguir mayúsculas ni tildes. El foco queda en el campo: las flechas abren y recorren, `Enter` elige solo con una opción activa (si no, envía), `Escape` cierra solo la lista y `Tab` cierra sin elegir.

## Estados de reserva y pagos

Estado en `desarrollo` (cambio `politica-cobro` archivado: cada negocio tiene una política de cobro aplicada a las reservas, el personal con `COBRAR` registra el cobro en el lugar (PAG-030 y PAG-031), y el personal puede volver una reserva de `COMPLETED` a `CONFIRMED`).

| Estado | Ocupa el turno | Notas |
|---|---|---|
| `PENDING` | Sí, mientras no venza | La reserva pública (cuenta o invitado) nace así con política total en línea o seña, con `depositAmount` y `expiresAt` a 15 minutos (RES-037). |
| `CONFIRMED` | Sí | Pago aprobado, confirmación manual, reserva pública con política de pago en el lugar, carga del personal o turno desmarcado como jugado. |
| `COMPLETED` | Sí | Turno jugado. Solo el personal puede volverla a `CONFIRMED` (desmarcar "jugado", RES-014); la vuelta no toca el cobro registrado, los pagos, el monto ni el horario. El jugador no puede cancelarla. |
| `CANCELLED` | No | Terminal. Nunca se reactiva, ni siquiera con un pago aprobado posterior. |
| `BLOCKED` | Sí | Bloqueo de turnos del personal (ver la sección siguiente). No es una reserva de cliente. |
| `EXPIRED` | No | Terminal. Solo lo produce el vencimiento de una `PENDING` impaga (barrido o `liberarReservasVencidas` bajo el bloqueo). No se puede fijar a mano (la API responde 400) y no es una cancelación. |

- Las lecturas usan los filtros compartidos `filtroOcupaTurno` y `filtroNoVencida`, que ignoran también la `PENDING` vencida que el barrido aún no pasó a `EXPIRED`.
- Un pago aprobado nunca cambia una reserva `CANCELLED`: queda como `BookingPayment` con `PAID_AFTER_CANCEL`. Si la reserva está `EXPIRED` y el turno sigue libre, se confirma; si no, queda con `SLOT_TAKEN`.
- Un pago rechazado nunca cancela una reserva.

## Bloqueo de turnos

Cambio `bloqueo-de-turnos`: el dueño, o un empleado con `BLOQUEAR_TURNOS`, saca turnos de la venta con una fila `Booking` en estado `BLOCKED`, una por turno real.

- **Qué es.** Ocupa el turno bajo la misma restricción `bookings_sin_solapamiento` y a nombre de la cuenta que lo crea (`userId`), con `totalPrice` 0 y sin invitado, cobro, `expiresAt` ni preferencia de pago; lo exige la restricción `bookings_bloqueo_coherente`. Columnas propias: `nota` (hasta 200 caracteres, solo del bloqueo, visible solo al personal) y `serieId` (UUID compartido por los bloqueos de un pedido con repetición; nulo sin serie).
- **Qué no es.** No es una reserva de cliente: no se cancela, no se cobra, no se marca jugado ni admite pagos; no suma en métricas, recaudación, ocupación, topes por titular ni "Mis reservas". El jugador y el invitado nunca ven `BLOCKED`, `nota` ni `serieId`; el turno solo aparece ocupado.
- **`filtroReservaReal()`** (`bookings/filtrosReserva.ts`) devuelve `{ NOT: { status: BLOCKED } }` y se expande en el `where` (usa `NOT` para no pisar el `status` ni el `OR` de `filtroOcupaTurno` y `filtroNoVencida`). Todo consumidor que cuenta o lista reservas reales lo aplica: `my-bookings`, cancelar, `GET /admin/all`, métricas, recaudación y ocupación (`admin.service.ts`), link de pago y webhook (`payment.service.ts`). Al agregar un consumidor nuevo de reservas, aplicarlo (la prueba `bloqueoConsumidores.test.ts` lo vigila). `GET /bookings/admin/daily` sí incluye los bloqueos, porque la grilla los muestra.
- **Respuestas ante un bloqueo.** Cancelar (`PATCH /bookings/:id/cancel`) y el link de pago responden 404 como para una reserva inexistente; el cambio de estado y el cobro del personal responden 409; el webhook no registra el pago y deja un aviso de revisión manual (responde 200). Reservar un turno bloqueado responde 409 (solapamiento).
- **Rutas del personal** (`conPermiso("BLOQUEAR_TURNOS")`; `booking.routes.ts`, `bloqueo.controller.ts`, `bloqueo.service.ts`): `POST /bookings/admin/bloqueos/vista-previa` (no escribe), `POST /bookings/admin/bloqueos` (crea en lote, hasta 200 turnos y 12 meses; los turnos ocupados, ya iniciados o fuera de horario se omiten y se informan, nunca se cancela una reserva), `DELETE /bookings/admin/bloqueos/:id` y `DELETE /bookings/admin/bloqueos/:id/serie` (este bloqueo y los siguientes de la serie: misma cancha y hora de inicio). Reglas puras en `bloqueos.ts`; un bloqueo ajeno, inexistente o el id de una reserva responden 404 "Bloqueo no encontrado." (`buscarBloqueoPropio`, en `pertenencia.ts`).
- **Liberar es borrar** (`deleteMany`, sin cambio de estado) y solo vale para turnos futuros: uno ya iniciado responde 409. Se hace bajo `conBloqueoDeCancha`.

## Estado actual y pertenencia

El código es multi-tenant (ADR 0002, cambio `multi-tenant-negocios`).

- **Pertenencia, "ajeno ≡ inexistente".** Toda operación por id usa `backend/src/modules/negocios/pertenencia.ts` (`buscarComplejoPropio`, `buscarCanchaPropia`, `buscarReservaPropia`, `buscarPagoPropio`): busca por id y por negocio en el mismo `where`. Un recurso de otro negocio responde igual que uno inexistente (404); nunca se lee y se compara después.
- **`validarTurnoReservable(courtId, start, end, idNegocio, regla)`** (`booking.service.ts`): validación compartida por jugador, dueño e invitado. `idNegocio` es obligatorio pero admite `null`: con un negocio, la cancha debe ser de ese negocio; con `null` (reserva del jugador), de cualquier negocio activo. Una cancha ajena o de un negocio inactivo responde igual que una inexistente.
- **Anticipación por vía** (`validarAnticipacion`, en `bookings/anticipacion.ts`, contra la hora del negocio). Jugador (`POST /bookings`) e invitado: el turno debe empezar en 60 minutos o más. Personal desde el panel (`POST /bookings/admin/create`): basta con que el turno no haya empezado. La regla depende de la vía, no del rol, y `validarTurnoReservable` la recibe como quinto parámetro obligatorio (`"PUBLICA"` o `"DUENO"`).
- **Rutas.** Públicas por slug: `/api/v1/negocios/:slug/...` (el resolutor `resolverNegocio` fija el negocio, por slug vigente o anterior). Del personal y del dueño: `/api/v1/admin/*` y `/api/v1/bookings/admin/*`, con el negocio tomado del token (ver "Empleados y accesos" para saber quién entra en cada una). De la plataforma: `/api/v1/plataforma/negocios`, solo `SUPER_ADMIN`.

## Empleados y accesos

Cambio `configuracion-y-empleados`: el dueño da cuentas propias a quienes atienden.

- **Rutas de cuentas** (solo `DUENO`, módulo `empleados`): `GET` y `POST /admin/empleados`; `PATCH` (`{ activo }`), `PUT` (editar) y `DELETE /admin/empleados/:id`. Se busca por id, negocio del token, rol `EMPLEADO` y no eliminada a la vez: cualquier otra cosa responde el mismo 404 "Empleado no encontrado.". Correo en uso: 409. Los logs `[EMPLEADOS]` llevan ids y nombres de campos, nunca valores.
- **Accesos** (`auth/permisos.ts`): `COBRAR`, `BLOQUEAR_TURNOS`, `VER_RESERVAS`, `ADMINISTRAR_CANCHAS`, `VER_ESTADISTICAS` y `REEMBOLSAR`, que exige `VER_RESERVAS` (solo lo valida el esquema; la base no). Sin ninguno, el empleado ve la grilla, carga turnos, cambia su estado, consulta canchas y datos del negocio y usa "Mi Perfil". La configuración es siempre solo del dueño.
- **Cadenas** (`core/middlewares/negocio.ts`): `personalDelNegocio` (dueño o empleado), `conPermiso(...)` y `soloDueno`. Orden: 401, 403 por rol, 403 por acceso y validación. En `admin.routes.ts`, todo lo declarado después de `router.use(soloDueno)` queda cerrado al empleado.
- **Vigencia.** `authenticate` confirma al empleado en la base en cada pedido (`permisosDelEmpleado`, en `auth/estadoEmpleado.ts`) y deja los accesos en `req.permisos`: un cambio rige desde el pedido siguiente, sin cerrar sesiones. Si la consulta falla responde 500, no 401.
- **Desactivación.** Marca `activo` falso y cierra todas las sesiones en una transacción: 401 en toda ruta con sesión y en la renovación. El ingreso con la contraseña correcta responde 401 "Tu cuenta está desactivada. Consulta con el dueño del negocio.". Reactivar conserva datos y accesos, sin revivir sesiones.
- **Edición.** Todo o nada. Solo una contraseña enviada cierra las sesiones (un token de acceso ya emitido sigue hasta 15 minutos). No cambia `activo`. Sin cambios no escribe.
- **Eliminación.** No borra la fila: `eliminado_en`, `activo` falso, sin accesos ni teléfono, contraseña `'!'`, correo `eliminado-<uuid>@cuenta.invalid` y sesiones cerradas. Conserva nombre, rol y negocio; las reservas y los bloqueos no cambian. No se deshace.
- **Teléfono y correo en las vistas del personal** (RES-049, `bookings/vistaAdmin.ts`): el teléfono de un titular que es personal del mismo negocio sale nulo (no es un contacto del cliente), y el correo de una cuenta eliminada sale nulo.

## Datos y dirección del negocio

Cambio `pagina-publica-negocio`: el dueño edita el nombre y el slug de su negocio, y la dirección anterior sigue resolviendo.

- **Tabla.** `negocio_direcciones_anteriores` (modelo `DireccionAnteriorNegocio`): `negocio_id`, `slug` único y `created_at` (instante en que dejó de ser el vigente). Borrar un negocio borra sus filas en cascada.
- **Unicidad cruzada.** Un slug no puede ser a la vez el vigente o una dirección anterior de dos negocios, activos o inactivos. La base solo garantiza la unicidad dentro de cada tabla: la cruzada la aplica `negocios/direcciones.ts`. Toda escritura de slugs (alta y cambio) va dentro de `conBloqueoDeSlugs` (`pg_advisory_xact_lock(5, 0)`, con `lock_timeout` de 5 s) y lee `slugOcupadoPorOtro` después de tomar el bloqueo. Un escritor nuevo de slugs tiene que hacer lo mismo.
- **Resolutor.** `NegocioService.resolverPorSlug` busca en una sola consulta por slug vigente o anterior, solo entre negocios activos, y devuelve el slug vigente; el frontend reemplaza la URL. El alias de un negocio inactivo responde igual que un slug inexistente.
- **Rutas.** `GET /api/v1/admin/negocio` (personal) y `PATCH` (`soloDueno`); el negocio sale del token. Responden `{ nombre, slug, direccionesAnteriores }`, con las direcciones como textos, de la más antigua a la más reciente. El `PATCH` acepta `nombre`, `slug` o ambos (al menos uno); una dirección ocupada responde 409 "Esa dirección ya está en uso." sin decir si es vigente o anterior. El alta conserva "El slug ya está en uso.".
- **Tope y reactivación.** Cada negocio conserva hasta 5 direcciones anteriores (`TOPE_DIRECCIONES_ANTERIORES`; `descartarExcedentes` borra la más antigua, que queda libre). Volver a una dirección anterior propia la reactiva: sale de la tabla, la vigente entra y la cantidad no cambia.

## Filtro de "Mis reservas"

Se calcula en el navegador (`frontend/src/utils/filtroMisReservas.ts`) sobre la lista que ya entrega el servidor, sin pedidos nuevos ni selección guardada. Estado y día se combinan con un Y lógico.

- **Estados:** "Todas", "Confirmadas" (`CONFIRMED` y `COMPLETED`), "Pendientes" (`PENDING`), "Canceladas" (`CANCELLED` y `EXPIRED`) y "Con pago en línea".
- **"Con pago en línea"** (`tienePagoEnLinea`): `CONFIRMED` o `COMPLETED`, con `depositAmount` no nulo y `paymentMethod` `MERCADOPAGO` (el webhook lo fija al acreditar; una confirmación manual sin pago no cuenta). Es un criterio de presentación: no sirve para saber si una reserva se pagó por completo.
- **Día:** los primeros 10 caracteres de `startTime` (hora del negocio), sin convertir de zona.

## Temas por negocio

Cambio `sistema-de-temas`: el dueño elige el tema de su negocio y rige en todas las pantallas de ese negocio; los clientes no lo cambian.

- **Fuente.** `negocios.tema` (`VARCHAR(20)`, por defecto `oscuro`). Lista blanca: `oscuro`, `claro`, `lino`, `bosque-suave` y `cacao` (`negocios/tema.ts`), con el `CHECK` `negocios_tema_valido`. La lista está copiada además en `frontend/src/utils/tema.ts`, en el script de `frontend/index.html` y en los bloques de `frontend/src/index.css`.
- **API.** `GET /negocios/:slug` y `GET /admin/negocio` devuelven `tema`. `PATCH /api/v1/admin/tema` (`soloDueno`; el negocio sale del token) recibe `{ tema }` y responde `{ tema }`: solo lo usa el `DUENO`, sobre su propio negocio. Se elige en la sección "Tema" de la pestaña "Configuración" (`SeccionTema.tsx`).
- **Tokens.** Cada tema es un bloque `[data-theme="<id>"]` con las variables `--tema-*` y su `color-scheme`; `@theme inline` las expone como utilidades (`bg-fondo`, `text-texto-suave`, `border-borde-fuerte`, etc.). Los radios son `rounded-control` y `rounded-panel`.
- **Sin clases de paleta.** En `frontend/src` no se usan colores de la paleta de Tailwind (`bg-slate-900`), blanco, negro ni colores literales: solo tokens. `--color-*: initial` hace que una clase de paleta no genere CSS.
- **Estados.** `frontend/src/utils/estilosEstado.ts` define el tono de cada estado y las clases `clasesInsignia`, `clasesAviso` y `clasesIcono`. Un estado se muestra como una línea de 2 px y la palabra (`clasesInsignia`); quien la usa no agrega radio ni relleno horizontal. El deporte de la cancha es texto simple, sin línea de estado.
- **Color de la reserva** (`panel-estados-filtros-animaciones`). La tarjeta de una reserva lleva fondo y borde opacos propios de su estado (`clasesTarjetaReserva`, tokens `--tema-tarjeta-*`), además de la palabra: confirmada verde, pendiente naranja, jugada azul, cancelada roja y vencida gris. Es igual en la "Grilla del Día", "Todas las Reservas" y "Mis reservas". El bloqueo no usa estos colores.
- **Color del pago.** En "Todas las Reservas", la etiqueta y su filtro usan `--tema-pago-*`: "Pagada" turquesa, "Con saldo" amarillo y "Devolución pendiente" violeta. No repiten los colores de los estados. `etiquetasDePago` (`utils/filtroEstadoPago.ts`) es la única regla: la usan la etiqueta y el filtro.
- **Botones de filtro.** `BotonDeFiltro` recibe `estado` o `pago`: sin elegir, borde y punto del color; elegido, fondo suave, tilde y anillo interior. "Todas", "Todos" y "Con pago en línea" usan el acento.
- **Tema de cada pantalla.** `temaDePantalla` (`utils/tema.ts`) decide y `NegocioProvider` lo aplica en `<html data-theme>`. "Oscuro" es el tema por defecto y el de respaldo (error, 404 o valor desconocido). Las pantallas sin negocio propio (ingreso, registro, "Mis reservas" y la raíz) siguen al negocio de la barra (`tema-pantallas-sin-negocio`): el dueño y el empleado, el suyo, con la regla del panel; visitantes y jugadores, el último visitado (tema en caché, que se actualiza al verificarlo y se quita con un 404; con error de red se conserva); sin ninguno, y para el `SUPER_ADMIN`, "Oscuro".
- **Caché.** `cacheTemas` (`localStorage`) solo acelera el primer pintado: el script del `<head>` la lee antes de que responda la API. La fuente es siempre `negocios.tema`. La reserva de invitado no se guarda por código y abre en "Oscuro" hasta conocer su negocio.
- **Verificación** (desde `frontend/`): `npm run verificar:paleta` (clases de paleta y colores literales), `npm run verificar:contraste` (pares de color de los cinco temas) y `npm run verificar:temas` (copias de la lista, rutas fijas y script del `<head>`). `verificar:contraste` mide también las tarjetas de reserva y las etiquetas de pago, pero **no mide** los fondos de token con opacidad (`/10`, `/20`): su contraste se calcula aparte, sobre el fondo compuesto.

## Panel: filtros, ingresos y animaciones

Cambio `panel-estados-filtros-animaciones`, solo en el navegador, sin pedidos nuevos.

- **Filtros de "Todas las Reservas".** Estado (los cinco del servidor; "Confirmadas" no incluye las jugadas) y pago, combinados con un Y lógico entre sí y con día, mes y cancha. "Pagadas" y "Con saldo" solo consideran `CONFIRMED` y `COMPLETED`, porque `saldoPendiente` no mira el estado. Las tarjetas de estadísticas no cambian con estos filtros.
- **"Ingresos por día".** La tabla parte de los días con movimientos (`tieneMovimientos`, que no usa el neto) y la leyenda oculta series solo en el dibujo: totales y tabla usan los datos completos.
- **Animaciones de "Estadísticas".** `useEntradaEnPantalla()` anima al montarse, cuando el elemento entra en pantalla: cada entrada a la pestaña repite, y otro mes vuelve a hacer crecer las barras (`key={mes}`), no así otro día. `Contador` cuenta hasta cada valor nuevo desde el visible y da el final a los lectores de pantalla; el marco del día se desliza. Al cambiar de fecha, el tablero, las tarjetas y la grilla conservan lo anterior atenuado (`useConservado`); la grilla queda `inert` hasta que llega la nueva, con un fundido. Con movimiento reducido no hay animaciones.
- **Editor de horarios.** Un renglón por día desde 768 px; en pantallas angostas, un bloque por día.

## Mercado Pago por negocio: orden de bloqueos

- Claves de `pg_advisory_xact_lock`: por cancha `hashtext(idCancha)` (`bloqueoCancha.ts`), por titular de una reserva pública (`bloquearTitular`, mismo archivo) `(2, hashtext(negocio || ':' || telefono))` para el teléfono de invitado y `(4, hashtext(negocio || ':' || idUsuario))` para la cuenta, por conexión `(3, hashtext(idNegocio))` (serializa la renovación de tokens, el guardado de la conexión, que consume el `state` de OAuth, y la desconexión) y, para las escrituras de slugs, la clave global `(5, 0)` (`negocios/direcciones.ts`).
- **Orden en la reserva pública:** cancha → `liberarReservasVencidas` → titular (`2` o `4`) → `INSERT`. Nadie toma un bloqueo de cancha después de una clave de titular. El titular cuenta sus reservas bajo su clave: `PENDIENTES` (las `PENDING` vigentes, tope `TOPE_PENDIENTES_POR_TELEFONO`) o `FUTURAS` (`filtroReservaFutura`, tope `TOPE_FUTURAS_POR_TITULAR`); cuenta y teléfono se cuentan por separado.
- **Regla de orden:** nunca se obtiene un cliente ni se renueva el token dentro de una transacción de cancha. Los servicios obtienen el cliente antes de `conBloqueoDeCancha` y, si lo necesitan adentro (`releerMonto` del webhook), reciben el cliente ya resuelto. Así el bloqueo `(3, ...)` nunca se pide con el de la cancha tomado.
- Un error del SDK nunca llega crudo al log ni a la respuesta (puede traer el token en los encabezados): se registra con `describirError` y se traduce a un `AppError` sin detalle.

## Sesión: máximo por usuario y orden de bloqueos

Un usuario tiene a lo sumo 10 sesiones activas (AUT-030; regla pura en `auth/limiteSesiones.ts`). Un ingreso o registro que lo supere revoca las de actividad más vieja (menor `venceEn`, que supone la vigencia fija) y nunca se rechaza por eso.

| Operación | Qué bloquea, en orden |
|---|---|
| Ingreso y registro (`crearSesion`) | fila de `users` (`FOR NO KEY UPDATE`) → filas de `sesiones_usuario` del usuario |
| Cambio de contraseña (`CambioContrasenaService.cambiar`) | fila de `users` (`FOR NO KEY UPDATE`) → filas de `sesiones_usuario` del usuario (`cerrarDemas`) |
| Edición del perfil (`PATCH /perfil`) | fila de `users` (`bloquearUsuario`, `FOR NO KEY UPDATE`); exige cuenta activa |
| Desactivar o reactivar un empleado | fila de `users` (`FOR NO KEY UPDATE`) → sus sesiones, solo al desactivar (`cerrarTodas`) |
| Editar un empleado | fila de `users` (`FOR UPDATE`, porque `email` tiene índice único) → sus sesiones, solo con contraseña nueva (`cerrarTodas`) |
| Eliminar un empleado | fila de `users` (`FOR UPDATE`) → sus sesiones (`cerrarTodas`) |
| Renovación (`rotar`) | una fila de `sesiones_usuario` (`FOR UPDATE`) |
| Cierre (`cerrar`) | una fila de `sesiones_usuario` (el `UPDATE`) |
| Borrar un usuario | fila de `users` → sus sesiones (cascada) |
| Reserva con cuenta | `KEY SHARE` sobre `users` al insertar (compatible con `NO KEY UPDATE`, no con `FOR UPDATE`: editar y eliminar esperan) |

- Ninguna operación toma una sesión y después el usuario. Toman varias sesiones el ingreso, el cambio de contraseña, desactivar, editar o eliminar un empleado (con `FOR UPDATE`) y el borrado de un usuario (por la cascada); todas bloquean antes la fila del usuario.
- Las transacciones que crean o rotan sesiones usan `lock_timeout` de 5 s y `OPCIONES_DE_TRANSACCION` (`sesion.service.ts`); las de empleados y la del perfil, también.

## Perfil y cambio de contraseña

Cambio `perfil-usuario`: cada usuario, de cualquier rol, consulta y edita su perfil y cambia su contraseña (`modules/perfil`, rutas `/api/v1/perfil`, fuera de `/auth/` para que el cliente renueve el token vencido). El usuario sale siempre del token.

- **Datos.** `PATCH /perfil` exige `firstName`, `lastName` y `phone` con las reglas del registro; el teléfono es obligatorio para los cuatro roles y el correo no se edita. No toca sesiones. `GET` y `PATCH` devuelven además `permisos` (vacía salvo en un empleado).
- **Cambio de contraseña.** `PUT /perfil/contrasena` recibe las dos contraseñas y el token de refresco de la sesión conservada, y cierra las demás en la misma transacción. Los rechazos son 400, nunca 401 ni 403: un 401 haría que el cliente renovara o cerrara la sesión. bcrypt corre fuera de la transacción.
- **Guarda del ingreso.** `bloquearUsuario` (`auth/bloqueoUsuario.ts`) bloquea la fila del usuario y devuelve su hash y `activo` vigentes. El ingreso compara el hash con el que verificó (si cambió, 401) y rechaza una cuenta inactiva, sin sesión ni tokens. Lo usan `crearSesion`, el ingreso, el cambio de contraseña y la edición del perfil; va siempre antes que cualquier bloqueo de sesiones.
- **Límite.** `limitadorCambioContrasena`: 10 intentos fallidos cada 15 minutos por usuario (no por IP), con contador propio en memoria. Va después de `authenticate`.
- **Frontend.** `/perfil` ("Mi Perfil", texto fijo en la barra). Tras guardar, `actualizarNombreGuardado` (`api/sesion.ts`) reemplaza solo el `user` guardado, bajo el candado de la renovación.
- `perfil` es un slug reservado.

## Reglas inmutables

1. **UTC estricto**: fechas y horas se reciben, procesan y persisten en UTC (`toISOString()`). El frontend extrae horas con `getUTCHours()` y `getUTCMinutes()`. `startTime` y `endTime` son la hora de reloj del negocio (`America/Argentina/Buenos_Aires`) con rótulo UTC (el turno de las 18:00 es `18:00:00.000Z`); `createdAt`, `expiresAt` y `refundedAt` son instantes reales. Nunca se comparan unos con otros sin convertir (`horaDelNegocio`, `instanteDesdeHoraDelNegocio`).
2. **Aislamiento por negocio**: todo dato de negocio pertenece a un negocio; los servicios filtran siempre por negocio y nunca confían en IDs del cliente sin verificar pertenencia.
3. **Usuarios**: siempre `firstName` y `lastName`, nunca un campo `name` unificado.
4. **Cero `any`**: todo payload, respuesta, variable y estado tiene tipo explícito.
5. **Controladores delgados**: solo manejan HTTP (`req`, `res`, códigos de estado). Reglas de negocio y acceso a Prisma van en servicios.
6. **Frontend**: sin `setState` síncrono en el cuerpo de un `useEffect`; cumplir `eslint-plugin-react-hooks`.
7. Todo lo nuevo se escribe en español.

## Mapa de módulos

| Ubicación | Contenido |
|---|---|
| `backend/src/app.ts` | Middlewares globales y rutas `/api/v1`. |
| `backend/src/modules/auth/` | Registro, inicio de sesión y sesión persistente: `sesion.service.ts` (alta bajo bloqueo del usuario, renovación bajo bloqueo de la sesión y cierre), `reglaRotacion.ts` (rotación, reúso, cupo y purga del token de refresco), `limiteSesiones.ts` (máximo de sesiones activas), `permisos.ts` (lista de accesos) y `estadoEmpleado.ts` (confirmación del empleado). |
| `backend/src/modules/empleados/` | Cuentas de empleado: listado, alta, estado, edición y eliminación. |
| `backend/src/modules/perfil/` | Perfil propio (`perfil.service.ts`) y cambio de contraseña (`cambioContrasena.service.ts`). |
| `backend/src/modules/courts/` | Canchas y disponibilidad; `deporte.ts` normaliza y valida el deporte. |
| `backend/src/modules/bookings/` | Reservas; `bloqueoCancha.ts` serializa por cancha, `anticipacion.ts` aplica la anticipación de la reserva (`validarAnticipacion`), `filtrosReserva.ts` reúne los filtros compartidos (`filtroReservaReal`) y `bloqueo*.ts` y `bloqueos.ts` implementan el bloqueo de turnos. |
| `backend/src/modules/payments/` | Preferencia de Mercado Pago y webhook (por negocio: `?negocio=` y verificación del `collector_id`). |
| `backend/src/modules/mercadopago/` | Conexión del negocio: `conexionMercadoPago.service.ts` (tokens cifrados, renovación bajo bloqueo, revocación) y `oauthMercadoPago.service.ts` (flujo OAuth del dueño); rutas del dueño y callback. |
| `backend/src/core/integraciones/mercadoPago.ts` | Único contacto con el SDK; recibe el cliente del negocio, sin cuenta global. |
| `backend/src/modules/admin/` | Alta/edición de canchas y métricas. |
| `backend/src/modules/negocios/` | Alta de negocio (plataforma), consulta por slug vigente o anterior, datos del negocio, `tema.ts` (lista blanca del tema), `direcciones.ts` (bloqueo de slugs, tope y unicidad cruzada) y `pertenencia.ts`. |
| `backend/src/core/` | Prisma, secretos, middlewares, errores y la hora del negocio (`tiempo/horaNegocio.ts`). |
| `backend/prisma/` | Esquema, migraciones y seed. |
| `backend/tests/` | Pruebas con Vitest. |
| `frontend/src/pages/` | `BookingsPage`, `LoginPage`, `MyBookingsPage`, `AdminDashboard`, `PerfilPage`. |
| `frontend/src/api/` | `axios.ts` (cliente HTTP, renueva y reintenta ante un 401), `sesion.ts` (único dueño de la sesión en `localStorage` y de su renovación), `empleados.ts` y `faltaDePermiso.ts` (aviso ante el 403 por acceso). |
| `frontend/src/components/` | Entre ellos `PanelDelEmpleado.tsx` (consulta los accesos antes de montar el panel), `SeccionConfiguracion.tsx` ("Datos del negocio", "Política de cobro", "Mercado Pago", "Tema" y "Empleados"), `SeccionEmpleados.tsx`, `FormularioEmpleado.tsx` y `CasillasDeAccesos.tsx`. |
| `frontend/src/hooks/` | Entre ellos `useAccesos.ts` (accesos vigentes del empleado; no se guardan en el navegador). |
| `frontend/src/context/` | Sesión de usuario y negocio mostrado (`NegocioContext`: nombre en la barra, destino de "Turnos Disponibles" y de `/`, título de la pestaña, tema vigente `temaVigente` y caché de temas). |
| `frontend/src/utils/` | Reglas puras; entre ellas `negocioActual.ts`, `ultimoNegocio.ts`, `opcionesNavegacion.ts`, `datosNegocio.ts`, `filtroMisReservas.ts`, `deporte.ts`, `rotuloDeporte.ts`, `tema.ts` (lista de temas, `cacheTemas` y `temaDePantalla`), `estilosEstado.ts`, `rol.ts` (nombres y grupos de roles), `accesos.ts` (copia de `permisos.ts` del backend: se actualizan juntas), `pestanasPanel.ts` (pestañas según rol y accesos) y `seccionesConfiguracion.ts`. |
| `frontend/scripts/` | Comprobaciones del sistema de temas: `clases-paleta.mjs`, `contraste.mjs` y `coherencia-temas.mjs`. |

Cada módulo de backend usa `*.routes.ts`, `*.controller.ts`, `*.service.ts` y `*.dto.ts` (validación con Zod).
