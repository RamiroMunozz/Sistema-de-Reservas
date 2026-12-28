# Delta spec: negocios (cambio `panel-super-admin`)

La cuenta de plataforma administra los negocios: los lista, los da de alta con su primer complejo, los suspende y reactiva, los edita, repone o reemplaza al dueño y los elimina. Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`.

En esta delta, "negocio suspendido" es un negocio con `activo` en falso y sin eliminar, y "turno por jugar" es una reserva `PENDING` vigente o `CONFIRMED` cuyo turno todavía no terminó según la hora del negocio (RES-004). Un bloqueo no es un turno por jugar.

## Indicaciones para el archivo

Ediciones manuales en `openspec/specs/negocios/spec.md`, además de la fusión de los requisitos:

- "Propósito": quitar que la gestión de plataforma (suspender, reactivar, cambiar de dueño, editar por el `SUPER_ADMIN`) queda fuera y describirla (NEG-042 a NEG-048).
- "Fuera de alcance": reemplazar el punto "Suspender o reactivar un negocio, gestionar `activo`, cambiar de dueño y editar un negocio desde la plataforma; interfaz de plataforma (`panel-super-admin`, N.º 22)." por: "Editar los datos de un complejo existente, agregar complejos, editar el correo del dueño, motivo o fecha de suspensión, historial de acciones en pantalla, entrar al panel como si se fuera el dueño, cancelar reservas desde la plataforma, deshacer una eliminación y revocar la autorización dentro de Mercado Pago.".
- "Fuera de alcance": en el punto de las direcciones anteriores, quitar "edición del negocio por el `SUPER_ADMIN`".
- Observación 2: marcar como resuelta por `panel-super-admin` (NEG-045, NEG-046 y NEG-047).

## AGREGADO

### NEG-042: Lista de negocios de la plataforma

El sistema DEBE devolver con `GET /api/v1/plataforma/negocios` (solo `SUPER_ADMIN`) todos los negocios no eliminados, activos y suspendidos, sin paginación, y con una lista vacía si no hay ninguno. Cada negocio DEBE incluir:

- su identificador, `nombre`, dirección (`slug`), estado (activo o suspendido) y fecha de alta (instante real en UTC);
- el contacto del dueño: nombre, apellido, correo y teléfono (nulo si no tiene);
- la cantidad de canchas activas;
- la cantidad de próximas reservas, que son sus turnos por jugar: `PENDING` vigentes o `CONFIRMED` cuyo turno todavía no terminó, sin contar bloqueos;
- si tiene Mercado Pago conectado (conexión `CONECTADA`);
- los empleados activos, con identificador, nombre, apellido y correo, para elegir un nuevo dueño (NEG-047);
- la cantidad de pagos con devolución pendiente (PAG-023), separada en obligatorias y a criterio del canchero, para saber antes de eliminar qué lo impide y qué se informa (NEG-048).

La respuesta NO DEBE incluir datos de jugadores ni de invitados, reservas, importes, pagos, tokens, `mpUserId`, contraseñas, hashes ni sesiones. Las cantidades de un negocio NO DEBEN incluir datos de otro.

Motivo: la plataforma necesita saber qué negocios hay y en qué estado están sin ver datos de sus clientes.

#### Escenario: Lista completa
- Dado un negocio activo A con dos canchas activas y una inactiva, tres próximas reservas y Mercado Pago conectado, y un negocio suspendido B sin conexión
- Cuando un `SUPER_ADMIN` consulta la lista
- Entonces recibe A y B con su estado, su dueño y sus cantidades: A con 2 canchas, 3 próximas reservas y conectado, y B sin conexión

#### Escenario: Sin datos de clientes, importes ni secretos
- Dado un negocio con reservas de jugadores e invitados, pagos y conexión de Mercado Pago
- Cuando se revisa la respuesta completa
- Entonces no contiene nombres, correos ni teléfonos de clientes, importes, pagos, tokens, `mpUserId` ni contraseñas

#### Escenario: Negocio eliminado
- Dado un negocio eliminado
- Cuando se consulta la lista
- Entonces no figura

#### Escenario: Empleados activos
- Dado un negocio con un empleado activo, uno desactivado y uno eliminado
- Cuando se consulta la lista
- Entonces sus empleados activos incluyen solo al primero, sin teléfono, permisos ni contraseña

#### Escenario: Bloqueos y reservas terminadas
- Dado un negocio con un bloqueo futuro, una reserva cancelada futura y una confirmada pasada
- Cuando se consulta la lista
- Entonces sus próximas reservas son 0

#### Escenario: Sin rol de plataforma
- Dados un `DUENO`, un `EMPLEADO`, un `JUGADOR` y un pedido sin token
- Cuando cada uno consulta la lista
- Entonces las cuentas reciben 403 y el pedido sin token 401, sin datos

### NEG-043: Suspender y reactivar un negocio

El sistema DEBE permitir al `SUPER_ADMIN` suspender y reactivar un negocio con `PATCH /api/v1/plataforma/negocios/:id/estado` y cuerpo `{ activo }` (booleano). Repetir el estado actual responde con éxito sin otro efecto. Un `activo` ausente o no booleano responde 400 sin cambios.

Suspender DEBE cambiar solo el estado del negocio: NO DEBE cancelar ni modificar reservas, pagos, canchas, cuentas, sesiones ni la conexión de Mercado Pago. Desde ese momento:

- la página pública y las operaciones por slug responden 404 (NEG-005), y no se aceptan reservas nuevas de invitados ni de jugadores;
- los jugadores y los invitados siguen viendo y cancelando sus reservas, y una reserva `PENDING` existente se puede pagar hasta que vence;
- los pagos en curso se registran y las devoluciones se procesan, también si hay que renovar el token (NEG-022);
- el dueño y los empleados ingresan y atienden lo ya reservado, con los límites de NEG-044.

Reactivar DEBE devolver el negocio a su funcionamiento completo, con los mismos datos y sin recrear nada.

Motivo: la plataforma frena un negocio sin que ningún cliente pierda un turno, un pago o su historial.

#### Escenario: Suspender
- Dado un negocio activo con reservas confirmadas
- Cuando el `SUPER_ADMIN` envía `{ "activo": false }`
- Entonces responde con éxito, las reservas no cambian, `/<slug>` responde 404 y no se puede crear una reserva nueva

#### Escenario: Clientes con turnos en un negocio suspendido
- Dados un jugador y un invitado con reservas confirmadas en un negocio suspendido
- Cuando consultan sus reservas y las cancelan
- Entonces ambas operaciones funcionan como en un negocio activo

#### Escenario: Pago en curso
- Dada una reserva `PENDING` vigente y el negocio suspendido después de crearla
- Cuando llega la notificación del pago aprobado
- Entonces el pago se registra y la reserva queda `CONFIRMED`

#### Escenario: Reactivar
- Dado un negocio suspendido
- Cuando el `SUPER_ADMIN` envía `{ "activo": true }`
- Entonces la página pública vuelve a verse, se aceptan reservas y el dueño recupera todas sus acciones sin volver a ingresar

#### Escenario: Repetir el estado
- Dado un negocio suspendido
- Cuando se envía `{ "activo": false }`
- Entonces responde con éxito y nada cambia

#### Escenario: Estado inválido
- Dado un cuerpo sin `activo` o con `activo` "no"
- Cuando se envía
- Entonces responde 400 y el negocio no cambia

### NEG-044: Límites del negocio suspendido

Con el negocio suspendido, el sistema DEBE rechazar a su dueño y a sus empleados, con 403 y el texto "El negocio está suspendido. Solo puedes atender las reservas existentes.", sin escribir nada y sin llamar a Mercado Pago:

- cargar turnos (RES-016);
- la vista previa y el alta de bloqueos (RES-042 y RES-043);
- crear y editar canchas y sus horarios, incluido desactivarlas y reactivarlas;
- editar el nombre y la dirección, la política de cobro, el porcentaje de seña y el tema;
- conectar y desconectar Mercado Pago;
- crear empleados.

DEBE seguir permitiendo: toda lectura; cambiar el estado de una reserva; registrar, cambiar y borrar cobros en el lugar; reembolsar; editar, desactivar, reactivar y eliminar empleados; liberar bloqueos; "Mi Perfil"; y el ingreso, la renovación y el cierre de la sesión.

Este límite DEBE prevalecer sobre los requisitos que conceden esas operaciones al dueño o al personal. Rige igual para los empleados, además de sus permisos (AUT-042): quien no tiene el rol o el permiso de una ruta recibe el 403 de siempre. DEBE regir desde el primer pedido posterior a la suspensión, también con un token emitido antes, y dejar de regir desde el primer pedido posterior a la reactivación. La correspondencia por ruta es la de AUT-040.

Un negocio suspendido sin Mercado Pago conectado no puede reconectarlo ni, por lo tanto, devolver pagos desde el sistema hasta que la plataforma lo reactive.

Motivo: el negocio suspendido solo atiende lo ya reservado.

#### Escenario: Acciones bloqueadas
- Dado el dueño de un negocio suspendido
- Cuando intenta cargar un turno, bloquear turnos, crear una cancha, editar un horario, cambiar la política de cobro, desconectar Mercado Pago o crear un empleado
- Entonces cada pedido responde 403 con el texto de suspensión y nada cambia

#### Escenario: Atención de lo reservado
- Dado el dueño de un negocio suspendido con una reserva confirmada, un pago en línea y un bloqueo futuro
- Cuando consulta la agenda, registra un cobro, marca la reserva como jugada, la desmarca, la cancela, reembolsa el pago y libera el bloqueo
- Entonces cada pedido se procesa como en un negocio activo

#### Escenario: Cuentas del personal
- Dado un negocio suspendido con un empleado
- Cuando el dueño lo edita, lo desactiva, lo reactiva y lo elimina
- Entonces cada operación se procesa

#### Escenario: Empleado con permisos
- Dado un empleado con los seis permisos de un negocio suspendido
- Cuando intenta crear una cancha y registrar un cobro
- Entonces la primera responde 403 con el texto de suspensión y el cobro se registra

#### Escenario: Empleado sin el permiso
- Dado un empleado sin `ADMINISTRAR_CANCHAS` de un negocio suspendido
- Cuando intenta crear una cancha
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción"

#### Escenario: Token emitido antes de la suspensión
- Dado un dueño con un token de acceso emitido antes de la suspensión
- Cuando intenta cargar un turno
- Entonces responde 403 con el texto de suspensión y su sesión sigue vigente

#### Escenario: Aislamiento
- Dados el negocio A suspendido y el negocio B activo
- Cuando el dueño de B carga un turno
- Entonces responde como siempre

### NEG-045: Edición del nombre y de la dirección por la plataforma

El sistema DEBE permitir al `SUPER_ADMIN` cambiar el `nombre`, el `slug` o ambos de un negocio no eliminado, activo o suspendido, con `PATCH /api/v1/plataforma/negocios/:id`, con las mismas reglas que la edición del dueño (ADM-053): validación, al menos un campo, 409 "Esa dirección ya está en uso." sin cambios, direcciones anteriores con tope de 5 (NEG-026) y serialización (NEG-027). Cualquier otro campo del cuerpo NO DEBE tener efecto. NO DEBE cambiar la política de cobro, el tema, el estado ni las cuentas.

Motivo: la plataforma corrige un nombre o una dirección aunque el dueño no pueda.

#### Escenario: Cambio de dirección
- Dado un negocio suspendido con la dirección `norte`
- Cuando el `SUPER_ADMIN` la cambia a `norte-padel`
- Entonces responde con éxito, `norte` queda como dirección anterior y, al reactivarlo, sigue llevando al negocio

#### Escenario: Dirección ocupada
- Dado un negocio B con la dirección `sur`, vigente o anterior
- Cuando el `SUPER_ADMIN` cambia la dirección de A a `sur`
- Entonces responde 409 "Esa dirección ya está en uso." y A no cambia, tampoco su nombre si se envió junto

#### Escenario: Datos inválidos
- Dado un cuerpo sin `nombre` ni `slug`, o con `slug` "admin"
- Cuando se envía
- Entonces responde 400 con `errors` y nada cambia

#### Escenario: Campos ajenos
- Dado un cuerpo con `nombre`, `activo` falso y `tema` "lino"
- Cuando se envía
- Entonces cambia solo el nombre

### NEG-046: Restablecer la contraseña del dueño

El sistema DEBE permitir al `SUPER_ADMIN` fijar una contraseña provisoria al dueño de un negocio no eliminado, activo o suspendido, con `PUT /api/v1/plataforma/negocios/:id/dueno/contrasena`. La cuenta DEBE ser siempre la del dueño de ese negocio: NO DEBE aceptarse un identificador de usuario del cliente. La contraseña DEBE cumplir las reglas del registro (AUT-002); si no, responde 400 con `errors` sin cambios.

Al responder con éxito, en una sola operación: la contraseña anterior deja de servir y se cierran todas las sesiones del dueño. NO DEBE cambiar sus datos ni las demás cuentas, ni obligarlo a cambiar la contraseña. Un token de acceso ya emitido PUEDE seguir sirviendo hasta 15 minutos. Ni la respuesta ni el registro del servidor DEBEN incluir la contraseña ni el hash.

Motivo: un dueño que pierde el acceso no tenía salida.

#### Escenario: Restablecer
- Dado un dueño con dos sesiones
- Cuando el `SUPER_ADMIN` guarda una contraseña válida
- Entonces el dueño ingresa con la nueva, la anterior responde 401 "Credenciales inválidas" y las dos sesiones no renuevan

#### Escenario: Contraseña inválida
- Dada una contraseña sin mayúsculas o de más de 72 bytes
- Cuando se envía
- Entonces responde 400 con `errors` y la contraseña y las sesiones no cambian

#### Escenario: Id ajeno en el cuerpo
- Dado un cuerpo que además trae el id de un usuario de otro negocio
- Cuando se envía para el negocio A
- Entonces cambia solo la contraseña del dueño de A

#### Escenario: Sin secretos en la salida
- Dado un restablecimiento correcto, uno rechazado y uno que falla con un error del servidor
- Cuando se revisan las respuestas y el registro
- Entonces no aparece ninguna contraseña ni hash

#### Escenario: Ingreso simultáneo
- Dado un ingreso con la contraseña anterior y un restablecimiento procesados a la vez
- Cuando terminan los dos
- Entonces no queda ninguna sesión abierta con la contraseña anterior que permita renovar

### NEG-047: Cambiar el dueño de un negocio

El sistema DEBE permitir al `SUPER_ADMIN` reemplazar al dueño de un negocio no eliminado, activo o suspendido, con `PUT /api/v1/plataforma/negocios/:id/dueno`, indicando una de dos opciones; un cuerpo que no indique una opción válida con sus datos DEBE responder 400 con `errors`:

- **Cuenta nueva**, con correo, contraseña, nombre, apellido y teléfono según las reglas del registro (AUT-002). El correo del dueño saliente queda libre con la misma operación, así que la cuenta nueva PUEDE usarlo. El correo de cualquier cuenta distinta de la que se da de baja DEBE responder 409 "El correo electrónico ya se encuentra en uso": NO DEBE convertirse una cuenta existente.
- **Empleado activo de ese negocio**, que pasa a ser `DUENO`, sin permisos guardados, conservando su nombre, correo, teléfono y contraseña; sus sesiones se cierran y vuelve a ingresar. Un identificador inexistente, de otro negocio, de un empleado desactivado o eliminado, del dueño o de un cliente DEBE responder 404 "Empleado no encontrado.".

La cuenta anterior DEBE darse de baja como en NEG-040: no ingresa, pierde también su acceso como cliente, conserva su nombre en las reservas y los bloqueos que cargó y deja libre su correo. Pierde el acceso en su siguiente pedido (AUT-039). Los demás empleados y sus sesiones, las reservas, los pagos y la configuración NO DEBEN cambiar. La conexión de Mercado Pago NO DEBE cambiar: se sigue cobrando en la cuenta conectada hasta que alguien reconecte. Las autorizaciones de Mercado Pago iniciadas antes del cambio y sin terminar DEBEN quedar sin efecto (NEG-017).

La operación DEBE ser atómica y el negocio DEBE tener exactamente un dueño antes, después y ante operaciones simultáneas. Los turnos propios que la cuenta anterior haya reservado como cliente en cualquier negocio siguen reservados, sin teléfono de contacto.

Motivo: el negocio cambia de manos sin perder historial ni empleados.

#### Escenario: Cuenta nueva
- Dado un negocio con dueño, empleados y turnos cargados por el dueño
- Cuando el `SUPER_ADMIN` indica una cuenta nueva válida
- Entonces la cuenta nueva es el único `DUENO`, los turnos conservan el nombre del anterior y los empleados siguen operando

#### Escenario: Promover un empleado
- Dado un empleado activo con permisos y una sesión
- Cuando el `SUPER_ADMIN` lo elige como dueño
- Entonces queda como `DUENO` sin permisos guardados, su sesión anterior no renueva y al ingresar con su correo y contraseña puede todo lo que puede un dueño

#### Escenario: Dueño anterior con sesión
- Dado el dueño anterior con un token de acceso sin vencer
- Cuando llama a una ruta del panel después del cambio
- Entonces recibe 401, no renueva y no ingresa con su correo anterior

#### Escenario: Correo de la cuenta anterior libre
- Dado un cambio de dueño terminado
- Cuando alguien se registra con el correo del dueño anterior
- Entonces responde 201 y la cuenta nueva no hereda reservas

#### Escenario: Correo de otra cuenta
- Dado el correo de un cliente, de un empleado o de otro dueño
- Cuando se envía como cuenta nueva
- Entonces responde 409 y el dueño actual, sus sesiones y la otra cuenta no cambian

#### Escenario: Empleado no elegible
- Dado el id de un empleado de otro negocio, de uno desactivado o de un cliente
- Cuando se envía como nuevo dueño
- Entonces responde 404 "Empleado no encontrado." y nada cambia

#### Escenario: Opción ausente o datos incompletos
- Dado un cuerpo sin opción, o una cuenta nueva sin teléfono
- Cuando se envía
- Entonces responde 400 con `errors` y nada cambia

#### Escenario: Falla a mitad del cambio
- Dado un error al crear o promover al nuevo dueño
- Cuando se procesa
- Entonces el dueño anterior conserva su cuenta, su correo y sus sesiones

#### Escenario: Dos cambios a la vez
- Dados dos cambios de dueño simultáneos del mismo negocio
- Cuando terminan
- Entonces el negocio tiene exactamente un dueño y ninguna cuenta queda a medio cambiar

#### Escenario: Mercado Pago sin cambios
- Dado un negocio conectado
- Cuando se cambia el dueño
- Entonces la conexión sigue igual y el nuevo dueño puede reconectarla si el negocio está activo

#### Escenario: Autorización de Mercado Pago sin terminar
- Dado un dueño que inició la conexión de Mercado Pago y no la terminó
- Cuando se cambia el dueño y después el anterior completa la autorización
- Entonces no se guarda ninguna conexión y la del negocio sigue igual

### NEG-048: Eliminar un negocio

El sistema DEBE permitir al `SUPER_ADMIN` eliminar un negocio con `DELETE /api/v1/plataforma/negocios/:id`, con el nombre del negocio escrito en el cuerpo. Sin ese dato responde 400. DEBE responder 409, con el motivo y sin cambiar nada, si el negocio está activo, si el nombre no coincide exactamente con el vigente (sin contar espacios en los extremos), si tiene turnos por jugar o si tiene pagos con devolución obligatoria pendiente (`REQUIRED`, PAG-023). Los dos últimos motivos DEBEN informar la cantidad, sin datos de clientes. Las devoluciones a criterio del canchero (`AT_DISCRETION`), los bloqueos y un saldo sin cobrar de un turno pasado NO DEBEN impedirlo.

La eliminación DEBE ser atómica y:

- dejar el negocio marcado como eliminado e inactivo, fuera de la lista y de toda operación de la plataforma;
- liberar su dirección vigente y sus direcciones anteriores, que otro negocio PUEDE usar;
- dar de baja al dueño y a los empleados como en NEG-040, y cerrar sus sesiones;
- borrar su conexión de Mercado Pago y sus `state` pendientes;
- conservar sin cambios sus complejos, canchas, reservas, bloqueos y pagos.

Los jugadores DEBEN seguir viendo su historial en "Mis reservas" y los invitados su reserva por su enlace, sin enlaces a la página del negocio; "Mis reservas" conserva su nombre. En esas respuestas `negocio.slug` DEBE ser nulo, (RES-001, RES-010 y RES-028), y la dirección interna que reemplaza a la liberada NO DEBE salir por la API. Las condiciones DEBEN cumplirse en el momento de aplicar la eliminación, también ante operaciones simultáneas. Desde un negocio eliminado no se puede devolver ningún pago desde el sistema, y un pago que llegue después NO se registra (PAG-017). La eliminación NO se puede deshacer.

Motivo: la plataforma da de baja un negocio y libera su dirección sin destruir historial ni dinero registrado.

#### Escenario: Eliminación correcta
- Dado un negocio suspendido sin turnos por jugar ni devoluciones obligatorias, con dueño, empleados, historial y conexión de Mercado Pago
- Cuando el `SUPER_ADMIN` lo elimina escribiendo su nombre
- Entonces responde con éxito, no figura en la lista, su personal no ingresa, no queda conexión ni `state` y las reservas y los pagos son los mismos que antes

#### Escenario: Negocio activo
- Dado un negocio activo
- Cuando se intenta eliminar
- Entonces responde 409 con el motivo y nada cambia

#### Escenario: Turnos por jugar
- Dado un negocio suspendido con dos turnos por jugar, uno de ellos en curso
- Cuando se intenta eliminar
- Entonces responde 409 con el motivo y la cantidad 2, sin nombres ni teléfonos

#### Escenario: Devoluciones obligatorias
- Dado un negocio suspendido con una reserva con devolución `REQUIRED`
- Cuando se intenta eliminar
- Entonces responde 409 con el motivo y la cantidad, sin importes ni datos del cliente

#### Escenario: Solo devoluciones a criterio del canchero
- Dado un negocio suspendido cuyas únicas devoluciones pendientes son `AT_DISCRETION`
- Cuando se elimina con el nombre correcto
- Entonces se elimina y esas devoluciones ya no se pueden hacer desde el sistema

#### Escenario: Nombre incorrecto o ausente
- Dado un negocio eliminable llamado "Cancha Norte"
- Cuando se envía "cancha norte", o no se envía el nombre
- Entonces responde 409 en el primer caso y 400 en el segundo, sin cambios

#### Escenario: Dirección liberada
- Dado un negocio eliminado que usaba `norte` y tenía `vieja` como dirección anterior
- Cuando se dan de alta otros negocios con `norte` y con `vieja`
- Entonces ambas altas responden 201

#### Escenario: Enlaces del negocio eliminado
- Dado un negocio eliminado cuya dirección nadie volvió a usar
- Cuando se abre su dirección vigente o una anterior
- Entonces responde 404 "Negocio no encontrado"

#### Escenario: Historial del cliente
- Dados un jugador y un invitado con reservas pasadas en el negocio eliminado
- Cuando consultan "Mis reservas" y el enlace de la reserva
- Entonces ven las mismas reservas, con `negocio.slug` nulo y sin enlace a su página, y el jugador ve además el nombre del negocio

#### Escenario: Operar sobre un negocio eliminado
- Dado un negocio eliminado
- Cuando el `SUPER_ADMIN` lo reactiva, lo edita, cambia su dueño o su contraseña, o lo elimina otra vez
- Entonces cada pedido responde 404 "Negocio no encontrado." y nada cambia

#### Escenario: Reactivación simultánea
- Dadas una reactivación y una eliminación del mismo negocio a la vez
- Cuando terminan
- Entonces queda activo y sin eliminar, o eliminado e inactivo, sin estados intermedios

#### Escenario: Falla a mitad de la eliminación
- Dado un error durante la eliminación
- Cuando se procesa
- Entonces el negocio, su dirección, su conexión y sus cuentas quedan como antes

## MODIFICADO

### NEG-001: Modelo del negocio

El sistema DEBE persistir cada negocio con un identificador, un `nombre`, un `slug` único, un indicador `activo` (por defecto verdadero), una política de cobro (NEG-024, por defecto la seña), un tema (NEG-034, por defecto `oscuro`) y la fecha de eliminación, vacía mientras no se elimine (NEG-048). La base de datos DEBE rechazar un negocio eliminado que esté activo. Un negocio DEBE tener uno o varios complejos (relación 1:N); cada complejo DEBE pertenecer a exactamente un negocio y NO DEBE existir un complejo sin negocio. Las canchas pertenecen al negocio de su complejo, y cada reserva pertenece al negocio de su cancha (RES-036). Todo dato de negocio pertenece a un negocio.

Motivo: un negocio eliminado se conserva para no perder historial y debe distinguirse de uno suspendido.
(Previously: el negocio no podía eliminarse.)

#### Escenario: Negocio nuevo activo por defecto
- Dado un alta de negocio sin indicar `activo`
- Cuando se persiste
- Entonces el negocio queda con `activo` verdadero

#### Escenario: Negocio nuevo con política por defecto
- Dado un alta de negocio
- Cuando se persiste
- Entonces el negocio queda con la política seña

#### Escenario: Negocio nuevo con tema por defecto
- Dado un alta de negocio
- Cuando se persiste
- Entonces el negocio queda con el tema `oscuro`

#### Escenario: Complejo sin negocio
- Dado un alta directa en la base de un complejo sin negocio
- Cuando se inserta
- Entonces la base lo rechaza

#### Escenario: Varios complejos en un negocio
- Dado un negocio con dos complejos
- Cuando se consultan los complejos del negocio
- Entonces ambos pertenecen a ese negocio y a ningún otro

#### Escenario: Eliminado y activo
- Dado un intento directo en la base de dejar un negocio eliminado con `activo` verdadero
- Cuando se ejecuta
- Entonces la base lo rechaza

#### Escenario: Negocios existentes
- Dada una base con negocios anteriores al cambio
- Cuando se aplica el cambio
- Entonces ningún negocio queda eliminado y ningún otro dato se modifica

### NEG-007: Alta de un negocio y su dueño por SUPER_ADMIN

El sistema DEBE permitir a un `SUPER_ADMIN` crear con `POST /api/v1/plataforma/negocios`, en una sola operación, un negocio, la cuenta de su dueño y su primer complejo. La operación DEBE recibir:

- el `nombre` del negocio (tras recortar espacios, de 2 a 150 caracteres) y su `slug` (NEG-002, NEG-003 y NEG-004);
- los datos del dueño, con las mismas reglas del registro (AUT-002): correo de como máximo 255 caracteres, recortado y normalizado a minúsculas; contraseña, incluido el máximo de 72 bytes en UTF-8; `firstName` y `lastName` de 2 a 100 caracteres tras recortar; y `phone` obligatorio, con su formato, guardado normalizado;
- el complejo (`complejo`): `nombre` (obligatorio, hasta 150 caracteres) y `direccion` (obligatoria, hasta 255), recortados y no vacíos, y `telefono` opcional (hasta 30; vacío equivale a ausente). La seña del complejo queda con su valor por defecto.

La operación NO DEBE pedir tema: el negocio nace con el tema por defecto (NEG-034). DEBE crear el negocio activo, con la política de cobro por defecto (NEG-024) y el tema por defecto, la cuenta del dueño con rol `DUENO` vinculada a ese negocio, almacenando la contraseña según AUT-003, y el complejo de ese negocio, y responder 201 con el negocio y el dueño sin `passwordHash`. La operación DEBE ser atómica: si falla cualquier parte (validación, slug repetido, reservado o dirección anterior de otro negocio, correo ya registrado), NO DEBE quedar creado el negocio, el dueño ni el complejo. Un correo ya registrado DEBE responder 409 con el detalle de AUT-001, y un slug que sea el vigente o una dirección anterior de otro negocio DEBE responder 409 (NEG-004).

Sobre un negocio existente, las modificaciones disponibles son las de su dueño (nombre y slug, ADM-053; política de cobro, ADM-023; tema, ADM-061) y las de la plataforma: suspender y reactivar (NEG-043), nombre y slug (NEG-045), contraseña del dueño (NEG-046), cambiar el dueño (NEG-047) y eliminar (NEG-048). NO DEBE haber operaciones para que un `SUPER_ADMIN` cambie la política de cobro, el tema ni los datos de un complejo existente.

Motivo: un negocio dado de alta no podía operar porque no tenía complejo, el alta aceptaba un dueño sin teléfono y la plataforma no tenía cómo administrar un negocio existente.
(Previously: el alta no creaba un complejo, el teléfono del dueño era opcional y sin validar, no se aplicaban las reglas del registro sobre correo y recorte, y no había operaciones de plataforma sobre un negocio existente.)

#### Escenario: Alta correcta
- Dado un `SUPER_ADMIN` autenticado, un slug válido y libre y un correo no registrado
- Cuando crea el negocio con los datos del dueño y del complejo
- Entonces responde 201 con el negocio activo y el dueño con rol `DUENO` vinculado a ese negocio, sin `passwordHash`, y el dueño puede iniciar sesión y cargar una cancha en ese complejo

#### Escenario: Alta con el tema por defecto
- Dado un `SUPER_ADMIN` autenticado y datos válidos
- Cuando crea el negocio
- Entonces el negocio queda con el tema `oscuro`

#### Escenario: Dueño sin teléfono
- Dado un `SUPER_ADMIN` autenticado y datos válidos sin `phone`, o con `phone` "abc"
- Cuando crea el negocio
- Entonces responde 400 con `errors` que indica el teléfono y no se crea el negocio, el dueño ni el complejo

#### Escenario: Sin complejo
- Dado un alta sin `complejo`, sin su dirección o con un nombre de complejo formado por espacios
- Cuando se envía
- Entonces responde 400 con `errors` que indica el campo y no se crea nada

#### Escenario: Nombre del dueño formado por espacios
- Dado un alta con `firstName` igual a "  "
- Cuando se envía
- Entonces responde 400 y no se crea nada

#### Escenario: Correo ya registrado
- Dado un correo ya usado por otra cuenta
- Cuando el `SUPER_ADMIN` crea un negocio con ese correo como dueño
- Entonces responde 409 y no se crea el negocio

#### Escenario: Datos del dueño inválidos
- Dada una contraseña débil o un nombre del negocio vacío
- Cuando se envía el alta
- Entonces responde 400 con la lista `errors` y no se crea el negocio ni el dueño

#### Escenario: Contraseña del dueño de más de 72 bytes
- Dada una contraseña de dueño de 73 bytes que cumple las demás reglas
- Cuando se envía el alta
- Entonces responde 400 con `errors` que indica la contraseña, con el mismo mensaje que el registro, y no se crea el negocio ni el dueño

#### Escenario: Slug repetido o reservado
- Dado un slug ya usado, o reservado
- Cuando se envía el alta
- Entonces responde 409 (repetido) o 400 (reservado) y no se crea el negocio ni el dueño

#### Escenario: Slug que es dirección anterior de otro negocio
- Dado un negocio cuya dirección anterior es `vieja`
- Cuando se envía el alta con el slug `vieja`
- Entonces responde 409 y no se crea el negocio ni el dueño

#### Escenario: Falla al crear el complejo
- Dado un error al escribir el complejo
- Cuando se procesa el alta
- Entonces no queda creado el negocio ni el dueño

#### Escenario: Sin rol de plataforma
- Dado un token con rol `DUENO` o `JUGADOR`
- Cuando llama a la operación de alta
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción" y no se crea nada

#### Escenario: Sin token
- Dado un pedido sin token
- Cuando llama a la operación de alta
- Entonces responde 401

#### Escenario: Sin operaciones de plataforma sobre un negocio existente
- Dado un negocio existente
- Cuando un `SUPER_ADMIN` intenta cambiar su política de cobro, su tema o los datos de su complejo
- Entonces no puede hacerlo: no existe ninguna operación para ello y las rutas del dueño responden 403 (NEG-008)

#### Escenario: El dueño sí edita su negocio
- Dado el dueño de un negocio existente
- Cuando cambia el nombre o el slug de su negocio, o su tema
- Entonces puede hacerlo por ADM-053 y ADM-061, y no puede suspenderlo, reactivarlo, eliminarlo ni cambiar su dueño

### NEG-008: Alcance del SUPER_ADMIN

El sistema NO DEBE permitir al `SUPER_ADMIN` leer ni modificar canchas, reservas, pagos ni métricas de ningún negocio, salvo las cantidades agregadas de NEG-042 y de NEG-048: las rutas de administración del negocio (`/api/v1/admin/*`, incluidas `GET` y `PATCH /api/v1/admin/negocio`, `/api/v1/bookings/admin/*` y el reembolso de pagos) DEBEN responder 403 a un `SUPER_ADMIN`. Sus operaciones son solo las de `/api/v1/plataforma`: el alta (NEG-007), la lista (NEG-042), suspender y reactivar (NEG-043), editar nombre y dirección (NEG-045), restablecer la contraseña del dueño (NEG-046), cambiar el dueño (NEG-047) y eliminar (NEG-048). NO DEBE poder ingresar al panel como si fuera el dueño.

En las operaciones sobre un negocio, un identificador inexistente o de un negocio eliminado DEBE responder 404 "Negocio no encontrado.", y uno mal formado, 400, sin cambios. Cada operación que modifica algo DEBE dejar en el registro del servidor una línea `[PLATAFORMA]` con identificadores y nombres de campos, sin valores, datos personales ni contraseñas. Las contraseñas recibidas NO DEBEN aparecer en ninguna respuesta ni registro, tampoco ante un error.

Motivo: la plataforma administra negocios sin acceder a la operación ni a los clientes de cada uno.
(Previously: la única operación del `SUPER_ADMIN` era el alta y no podía editar el nombre ni el slug de un negocio existente.)

#### Escenario: SUPER_ADMIN en el panel de un negocio
- Dado un token con rol `SUPER_ADMIN`
- Cuando llama a `GET /api/v1/admin/metrics` o a `GET /api/v1/bookings/admin/all`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción"

#### Escenario: SUPER_ADMIN y reembolso
- Dado un token con rol `SUPER_ADMIN` y un pago existente
- Cuando solicita su reembolso
- Entonces responde 403 y no se llama a Mercado Pago

#### Escenario: SUPER_ADMIN y la edición del negocio
- Dado un token con rol `SUPER_ADMIN` y un negocio existente
- Cuando llama a `GET /api/v1/admin/negocio` o a `PATCH /api/v1/admin/negocio`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción" y no se modifica nada

#### Escenario: Negocio inexistente o id mal formado
- Dado un id con formato válido que no corresponde a ningún negocio, y el id `abc`
- Cuando el `SUPER_ADMIN` opera sobre ellos
- Entonces el primero responde 404 "Negocio no encontrado." y el segundo 400, sin cambios

#### Escenario: Registro de las acciones
- Dado un restablecimiento de contraseña y una edición del nombre
- Cuando se revisa el registro
- Entonces hay una línea `[PLATAFORMA]` por cada uno, sin la contraseña, el nombre nuevo, correos ni teléfonos

### NEG-010: Regla general de aislamiento entre negocios

El sistema DEBE filtrar siempre por negocio las operaciones del dueño y las públicas por slug, y NO DEBE confiar en un identificador enviado por el cliente (de complejo, cancha, reserva o pago) sin verificar que pertenece al negocio de la operación. Un recurso de otro negocio DEBE tratarse como inexistente: la respuesta, el mensaje y el código DEBEN ser los mismos que ante un identificador que no existe en esa operación (404 con el mensaje de "no existe" propio de la operación; en la creación de reservas, donde una cancha inexistente responde 400 "La cancha no existe.", ese mismo 400), sin revelar que el recurso existe en otro negocio. Los listados, la agenda, las métricas y los totales DEBEN incluir solo datos del negocio propio. El barrido de reservas vencidas (RES-027) es una operación de plataforma y no se filtra por negocio. La lista de la plataforma (NEG-042) recorre todos los negocios, solo para el `SUPER_ADMIN`, con cada cantidad limitada a su negocio. La cuenta de jugador es global (RES-010).

Motivo: la lista de la plataforma es una lectura de varios negocios.
(Previously: la única operación que no se filtraba por negocio era el barrido.)

#### Escenario: Recurso de otro negocio
- Dados dos negocios A y B y un recurso del negocio B
- Cuando el dueño del negocio A lo pide por su identificador
- Entonces la respuesta es idéntica a la de un identificador inexistente y no se modifica nada

#### Escenario: Listados sin datos ajenos
- Dados dos negocios con reservas
- Cuando el dueño del negocio A consulta un listado, la agenda o las métricas
- Entonces el resultado no contiene datos del negocio B

#### Escenario: Barrido de plataforma
- Dadas reservas `PENDING` vencidas en dos negocios
- Cuando corre el barrido de vencidas
- Entonces pasan a `EXPIRED` las de ambos negocios

### NEG-019: Desconexión

El sistema DEBE permitir a un `DUENO` desconectar la conexión de su negocio con `DELETE /api/v1/negocio/mercadopago`: DEBE borrar el access token, el refresh token y el vencimiento, dejar el estado `DESCONECTADA`, descartar los `state` pendientes del negocio y responder 200 con el estado de NEG-018. La desconexión se permite siempre que el negocio no esté suspendido, aun con reservas `PENDING` o pagos por reembolsar (decisión D4); la advertencia es de la interfaz (ADM-021). Con el negocio suspendido DEBE responder 403 con el texto de NEG-044, sin cambiar la conexión ni los `state`. Desconectar un negocio sin conexión o ya desconectado DEBE responder 200 sin cambios. DEBE responder 401 sin token y 403 para `JUGADOR` y `SUPER_ADMIN`. La desconexión actúa solo en la base: no revoca la autorización en Mercado Pago. Mientras el negocio no se reconecte, no se pueden crear cobros nuevos ni reembolsar (PAG-024, D13). La desconexión se serializa por negocio con el guardado de la conexión del callback (NEG-017): si hay un callback en curso (con su `state` ya validado y el canje pendiente), la desconexión prevalece. El callback NO DEBE reescribir la conexión como `CONECTADA` después de una desconexión; y si el callback guarda antes, la desconexión que le sigue deja la conexión `DESCONECTADA`.

Motivo: un negocio suspendido que se desconecta ya no podría devolver ni reconectar.
(Previously: la desconexión se permitía siempre.)

#### Escenario: Desconexión exitosa
- Dado un negocio con una conexión vigente
- Cuando su dueño la desconecta
- Entonces responde 200 con `estado` `DESCONECTADA`, los tokens quedan borrados y la consulta de estado informa `mpUserId` y `conectadoEn` nulos

#### Escenario: Con reservas pendientes
- Dado un negocio conectado con una reserva de invitado `PENDING` y un pago pendiente de reembolso
- Cuando su dueño desconecta
- Entonces la desconexión se realiza igual, las reservas y los pagos no se modifican y el reembolso pendiente queda sin poder hacerse hasta reconectar

#### Escenario: Ya desconectado
- Dado un negocio sin conexión vigente
- Cuando su dueño desconecta
- Entonces responde 200 con `estado` `DESCONECTADA` y nada cambia

#### Escenario: Sin permisos
- Dado un token de `JUGADOR` o `SUPER_ADMIN`
- Cuando intenta desconectar
- Entonces responde 403 y la conexión no cambia

#### Escenario: Solo el propio negocio
- Dados los negocios A y B, ambos conectados
- Cuando el dueño de A desconecta
- Entonces la conexión de A queda desconectada y la de B no cambia

#### Escenario: Se descartan los `state` pendientes
- Dado un negocio con `state` pendientes y los de otro negocio
- Cuando su dueño desconecta
- Entonces los `state` pendientes del negocio dejan de existir y los del otro negocio no cambian

#### Escenario: Desconexión durante un callback en curso
- Dado un negocio con un callback en curso (su `state` ya validado y el canje del `code` pendiente) y una desconexión de su dueño mientras tanto
- Cuando el canje termina y el callback intenta guardar la conexión
- Entonces la conexión queda `DESCONECTADA` y sin tokens, el callback no guarda nada y redirige a `<FRONTEND_URL>/admin?mercadopago=error`

#### Escenario: Desconexión justo después del guardado
- Dado un callback que guarda la conexión y una desconexión del dueño que llega después, bajo el mismo bloqueo
- Cuando ambas terminan
- Entonces la conexión queda `DESCONECTADA` y sin tokens

#### Escenario: Negocio suspendido
- Dado un negocio suspendido con una conexión vigente
- Cuando su dueño intenta desconectar
- Entonces responde 403 con el texto de suspensión y la conexión sigue `CONECTADA`

### NEG-022: Negocio inactivo no conecta, pero sí renueva

El sistema NO DEBE permitir conectar ni reconectar Mercado Pago a un negocio con `activo` falso (NEG-015, NEG-017 y NEG-044). SÍ DEBE renovar los tokens de su conexión existente cuando haga falta, con las mismas reglas que un negocio activo (NEG-021 y NEG-023), para registrar los pagos en curso y hacer devoluciones. La renovación NO DEBE habilitar cobros de reservas nuevas. Un negocio eliminado no tiene conexión (NEG-048).

Motivo: un pago en curso se perdía y una devolución fallaba si había que renovar el token de un negocio suspendido.
(Previously: un negocio inactivo no renovaba y se trataba como sin conexión vigente cuando el token necesitaba renovarse.)

#### Escenario: Renovación con el negocio inactivo
- Dado un negocio inactivo con el access token vencido
- Cuando se necesita su token para consultar un pago o reembolsar
- Entonces se renueva, se guardan los dos tokens nuevos y la operación se completa

#### Escenario: Negocio reactivado
- Dado un negocio inactivo con conexión que vuelve a `activo` verdadero
- Cuando se necesita su token vencido
- Entonces se renueva con normalidad

#### Escenario: Renovación rechazada en un negocio inactivo
- Dado un negocio inactivo cuyo refresh token Mercado Pago rechaza
- Cuando se necesita su token
- Entonces la conexión pasa a `REVOCADA` (NEG-023) y solo se puede volver a conectar después de reactivarlo

#### Escenario: Sin cobros nuevos
- Dado un negocio inactivo con la conexión vigente
- Cuando un visitante o un jugador intenta crear una reserva nueva
- Entonces se rechaza como antes y no se crea ninguna preferencia

### NEG-028: Dirección anterior de un negocio inactivo

La dirección anterior de un negocio con `activo` en falso NO DEBE resolver: DEBE responder el mismo 404 "Negocio no encontrado" que un slug inexistente (NEG-005). Mientras el negocio no se elimine, esa dirección sigue reservada: NO DEBE poder tomarla otro negocio, ni en el alta (NEG-007) ni en un cambio de slug (ADM-053 y NEG-045), que responden 409. Al eliminar el negocio, sus direcciones quedan libres (NEG-048).

Motivo: la suspensión conserva las direcciones; la eliminación las libera por decisión del usuario.
(Previously: la dirección seguía reservada mientras el negocio existiera y no había eliminación.)

#### Escenario: Alias de un negocio inactivo
- Dado un negocio inactivo con la dirección anterior `vieja`
- Cuando se llama a cualquier operación pública con `vieja`
- Entonces responde 404 "Negocio no encontrado", con el mismo cuerpo que un slug inexistente

#### Escenario: Alias de un negocio inactivo sigue reservado
- Dado un negocio inactivo con la dirección anterior `vieja`
- Cuando un `SUPER_ADMIN` da de alta un negocio con `vieja`, o el dueño de otro negocio cambia su slug a `vieja`
- Entonces ambas operaciones responden 409 y no cambian nada

#### Escenario: Alias de un negocio eliminado
- Dado un negocio eliminado que tenía `vieja` como dirección anterior
- Cuando el dueño de otro negocio cambia su slug a `vieja`
- Entonces responde 200

### NEG-032: Destino de "Turnos Disponibles", del logo y de la raíz

"Turnos Disponibles" y el logo de la barra DEBEN llevar a la página del negocio que corresponde: para un `DUENO` o un `EMPLEADO`, su negocio, o el panel `/admin` si está suspendido, porque su página pública responde 404 (NEG-043); para los demás, el último negocio visitado (NEG-030); y solo si no hay ninguno, a `/principal`. La ruta `/` DEBE llevar, para un `SUPER_ADMIN`, a `/plataforma` (ADM-070) y, para los demás, al mismo destino con el mismo orden de precedencia, y NO DEBE ir a `/principal` mientras haya un negocio recordado o una sesión de `DUENO` o `EMPLEADO`, con una única excepción: si la consulta del negocio propio falla (ADM-052), se DEBE aplicar el orden de los demás y, si no hay negocio recordado, ir a `/principal`. El destino NO DEBE ser fijo.

Motivo: la plataforma tiene su propia pantalla de inicio y el personal de un negocio suspendido no debe llegar a un 404.
(Previously: el `SUPER_ADMIN` seguía en la raíz el mismo orden que un visitante.)

#### Escenario: Jugador con negocio recordado
- Dado un jugador que visitó `/norte`
- Cuando pulsa "Turnos Disponibles" o el logo desde `/mis-reservas`
- Entonces llega a `/norte`

#### Escenario: Dueño
- Dado un `DUENO` o un empleado del negocio con slug `sur` que antes visitó `/norte`
- Cuando pulsa "Turnos Disponibles" o abre `/`
- Entonces llega a `/sur`

#### Escenario: Raíz con negocio recordado
- Dado un visitante sin sesión que visitó `/norte`
- Cuando abre `/`
- Entonces llega a `/norte`

#### Escenario: Último recurso
- Dado un visitante sin negocio recordado y sin sesión de dueño, de empleado ni de plataforma
- Cuando abre `/` o pulsa "Turnos Disponibles"
- Entonces llega a `/principal`

#### Escenario: Dueño cuya consulta del negocio falla, con negocio recordado
- Dado un `DUENO` o un empleado cuya consulta de su negocio falla, en un navegador que recuerda `norte`
- Cuando abre `/`
- Entonces llega a `/norte`

#### Escenario: Dueño cuya consulta del negocio falla, sin negocio recordado
- Dado un `DUENO` o un empleado cuya consulta de su negocio falla, en un navegador sin negocio recordado
- Cuando abre `/`
- Entonces llega a `/principal`

#### Escenario: Slug del negocio recordado cambiado
- Dado un navegador que recuerda `a` y un negocio cuyo slug pasó de `a` a `b`
- Cuando pulsa "Turnos Disponibles"
- Entonces termina en `/b`

#### Escenario: Personal de un negocio suspendido
- Dado un `DUENO` o un empleado de un negocio suspendido
- Cuando abre `/`, pulsa "Turnos Disponibles" o el logo
- Entonces llega a `/admin`

#### Escenario: Plataforma en la raíz
- Dado un `SUPER_ADMIN` en un navegador que recuerda `norte`
- Cuando abre `/`
- Entonces llega a `/plataforma`

#### Escenario: Plataforma en "Turnos Disponibles"
- Dado el mismo `SUPER_ADMIN`
- Cuando pulsa "Turnos Disponibles"
- Entonces llega a `/norte`

### NEG-040: Eliminar la cuenta de un empleado

El sistema DEBE permitir al `DUENO` eliminar un empleado de su negocio, activo o desactivado, con `DELETE /api/v1/admin/empleados/:id`, respondiendo 204 sin cuerpo. Eliminar DEBE, en una sola operación atómica: marcar la cuenta como eliminada y desactivada; quitarle sus permisos, su teléfono y su contraseña; reemplazar su correo por uno interno que ninguna persona pueda usar; y cerrar todas sus sesiones. DEBE conservar su nombre, apellido, rol y negocio, y la base de datos DEBE rechazar la marca de eliminada en una cuenta que no sea un `EMPLEADO` inactivo.

Las reservas y los bloqueos que cargó DEBEN conservarse sin cambios y seguir en la agenda, el historial y la recaudación, con su nombre. El correo anterior DEBE quedar libre para otra cuenta. La eliminación NO se puede deshacer: la cuenta no figura en el listado (NEG-036) y editarla, reactivarla o eliminarla otra vez responde 404 (NEG-038). El acceso se pierde en el momento (AUT-039) y el ingreso con el correo anterior responde "Credenciales inválidas". Un `id` que no es UUID responde 400. Cada eliminación DEBE dejar en el log una línea `[EMPLEADOS]`, sin datos personales ni contraseña.

La plataforma deja en este mismo estado al dueño reemplazado (NEG-047) y al dueño y los empleados de un negocio eliminado (NEG-048). Un dueño dado de baja queda con rol `EMPLEADO`, conserva su nombre, apellido y negocio, y no figura en ningún listado de empleados.

Motivo: el dueño quita para siempre a quien ya no trabaja, sin perder el historial; la plataforma usa la misma baja.
(Previously: solo el dueño dejaba cuentas en este estado.)

#### Escenario: Eliminar con reservas y bloqueos
- Dado un empleado de A que cargó reservas, cobros y bloqueos
- Cuando el dueño lo elimina
- Entonces responde 204, las reservas y los bloqueos siguen iguales con su nombre y la recaudación del negocio no cambia

#### Escenario: Eliminar un desactivado
- Dado un empleado desactivado
- Cuando el dueño lo elimina
- Entonces responde 204 y sale del listado

#### Escenario: Acceso después de eliminar
- Dado un empleado eliminado que tenía un token de acceso sin vencer
- Cuando llama a una ruta con sesión, renueva o ingresa con su correo y contraseña anteriores
- Entonces recibe 401, y el ingreso dice "Credenciales inválidas"

#### Escenario: Correo reutilizable
- Dado un empleado eliminado
- Cuando el dueño crea otro empleado con su correo anterior
- Entonces responde 201

#### Escenario: Operar sobre una cuenta eliminada
- Dado un empleado eliminado
- Cuando el dueño envía `PATCH` con `{ "activo": true }`, `PUT` o `DELETE` con su id
- Entonces cada uno responde 404, igual que para un id inexistente, y la cuenta sigue eliminada

#### Escenario: Falla a mitad de la eliminación
- Dado un error al cerrar las sesiones
- Cuando el dueño elimina al empleado
- Entonces responde 500 y la cuenta queda como estaba, con su correo, sus permisos y sus sesiones

#### Escenario: Eliminación de otra cuenta en la base
- Dado un intento directo en la base de marcar como eliminada una cuenta `DUENO`, `JUGADOR` o un `EMPLEADO` activo
- Cuando se ejecuta
- Entonces la base lo rechaza

#### Escenario: Dueño dado de baja en el listado
- Dado un negocio cuyo dueño fue reemplazado
- Cuando el nuevo dueño consulta los empleados
- Entonces el anterior no figura y editarlo, desactivarlo o eliminarlo responde 404
