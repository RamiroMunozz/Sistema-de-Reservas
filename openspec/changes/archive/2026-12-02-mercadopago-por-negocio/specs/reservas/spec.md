# Delta spec: reservas (cambio `mercadopago-por-negocio`)

La creación de la reserva de invitado, que siempre cobra una seña con Mercado Pago (PAG-020), verifica antes de escribir que el negocio tenga una conexión de Mercado Pago vigente (NEG-013); si no la tiene, responde 503 sin crear la reserva (decisión D2). La reserva con cuenta (`POST /bookings`) NO cambia: no exige conexión para crearse; el 503 de un negocio sin conexión se produce al crear su preferencia de pago (PAG-001, decisión D10). Al archivar el cambio, esta delta se fusiona en `openspec/specs/reservas/spec.md`.

Regla de nomenclatura: en los requisitos y escenarios de `reservas` no modificados, `ADMIN` se lee `DUENO` y `USER` se lee `JUGADOR` (AUT-015).

## MODIFICADO

### RES-023: Creación de reserva de invitado

El sistema DEBE permitir, sin autenticación y dentro del negocio indicado por su slug (NEG-005), crear una reserva de invitado con cuerpo `courtId`, `startTime`, `endTime`, `guestFirstName`, `guestLastName`, `guestPhone` y `guestEmail` (opcional). La cancha DEBE pertenecer al negocio del slug (RES-004). DEBE aplicar `validarTurnoReservable` (RES-004 y RES-005) y el no solapamiento (RES-007), crear la reserva sin usuario (`userId` nulo) con estado `PENDING`, el negocio de la cancha (RES-036), `totalPrice` igual al `pricePerSlot` de la cancha, `depositAmount` calculado según PAG-022 y `expiresAt` igual al instante de creación más 15 minutos, y DEBE responder 201 con `{ token, initPoint }`. El `courtId` y las fechas siguen las reglas de RES-002 y RES-019 (UTC). El `initPoint` es el de la preferencia de seña (PAG-020). Si el negocio no tiene una conexión de Mercado Pago vigente (desconectado, revocado, nunca conectado, o inactivo con el token por renovar; NEG-013, NEG-022 y NEG-023), DEBE responder 503 con el mensaje de negocio sin conexión de PAG-007 ("Este negocio todavía no tiene Mercado Pago conectado. No se pueden realizar pagos online.") antes de escribir la reserva: NO DEBE crear la reserva, ni ocupar el turno, ni contar para el tope por teléfono (RES-031), ni llamar a Mercado Pago. Si falta una variable de la aplicación (PAG-007), responde igualmente 503, también antes de escribir la reserva. Estas verificaciones ocurren después de resolver el negocio por el slug (un slug inexistente o de un negocio inactivo sigue respondiendo 404, NEG-005), de validar el cuerpo y de validar el turno (`validarTurnoReservable`, RES-004 y RES-005), y antes del chequeo de solapamiento (RES-007): un turno ya ocupado en un negocio sin conexión responde 503, no 409.

Motivo: sin conexión el negocio no puede cobrar la seña, así que se rechaza la reserva antes de escribirla en lugar de crearla y compensarla (D2).
(Previously: la creación no verificaba la conexión; con Mercado Pago sin configurar, la reserva se creaba y se cancelaba por compensación según RES-032.)

#### Escenario: Reserva de invitado válida
- Dada una cancha activa del negocio del slug con `pricePerSlot` 1000, `depositPercent` 30, un turno libre en el futuro y el negocio con conexión vigente
- Cuando un visitante sin sesión envía el cuerpo completo y válido
- Entonces responde 201 con `token` e `initPoint`, y la reserva queda `PENDING`, con `userId` nulo, `totalPrice` 1000, `depositAmount` 300, `expiresAt` 15 minutos después de la creación y el negocio del slug

#### Escenario: Turno ocupado
- Dado un turno con una reserva activa (RES-007)
- Cuando un invitado pide ese turno
- Entonces responde 409 con "El turno seleccionado ya fue reservado." y no crea la reserva

#### Escenario: Validación del turno
- Dada una cancha inactiva o un `startTime` en el pasado
- Cuando un invitado envía el pedido
- Entonces responde 400 con el mismo mensaje que RES-004 y no crea la reserva

#### Escenario: Sin sesión permitida
- Dado un pedido sin cabecera `Authorization`
- Cuando llama a la creación pública con un slug válido y datos válidos
- Entonces no responde 401 y procesa el pedido

#### Escenario: Cancha de otro negocio
- Dados los negocios A y B y una cancha activa de B
- Cuando un invitado envía el pedido con el slug de A y el `courtId` de esa cancha
- Entonces responde 400 con "La cancha no existe." y no crea la reserva

#### Escenario: Slug inexistente o negocio inactivo
- Dado un slug inexistente o el de un negocio inactivo
- Cuando un invitado envía un pedido válido
- Entonces responde 404 "Negocio no encontrado" y no crea la reserva

#### Escenario: Negocio sin conexión de Mercado Pago
- Dado un negocio activo sin conexión vigente de Mercado Pago, con una cancha y un turno libres
- Cuando un invitado envía un pedido válido
- Entonces responde 503 con el mensaje de negocio sin conexión, no se crea ninguna reserva, el turno sigue libre y no se llama a Mercado Pago

#### Escenario: Turno ocupado en un negocio sin conexión
- Dado un negocio sin conexión vigente y un turno con una reserva activa
- Cuando un invitado pide ese turno
- Entonces responde 503 con el mensaje de negocio sin conexión

#### Escenario: Validación del turno antes que la conexión
- Dado un negocio sin conexión vigente y un `startTime` en el pasado
- Cuando un invitado envía el pedido
- Entonces responde 400 (RES-004), no 503

#### Escenario: Plataforma sin configurar
- Dada `MERCADOPAGO_CLAVE_CIFRADO` vacía y un turno libre
- Cuando un invitado envía un pedido válido
- Entonces responde 503 con "Los pagos con Mercado Pago no están configurados." y no se crea la reserva

#### Escenario: Sin conexión no consume el tope por teléfono
- Dado un negocio sin conexión vigente y un teléfono sin reservas `PENDING`
- Cuando un invitado con ese teléfono envía un pedido y recibe 503
- Entonces ese teléfono no tiene ninguna reserva `PENDING` en el negocio

#### Escenario: Conexión revocada
- Dado un negocio cuya conexión está revocada
- Cuando un invitado envía un pedido válido
- Entonces responde 503 con el mensaje de negocio sin conexión y no se crea la reserva

### RES-032: Compensación ante falla de Mercado Pago en la creación

El sistema DEBE, si falla la creación de la preferencia de seña después de crear la reserva de invitado (por un error de Mercado Pago, o porque la conexión del negocio se revocó entre la verificación y la creación; NEG-023), pasar esa reserva a `CANCELLED` para liberar el turno, y DEBE responder con un error de servidor (5xx; 503 si la causa es la revocación) sin devolver `token` ni detalle interno. La falta de conexión del negocio y la configuración ausente de la plataforma se detectan antes de escribir la reserva y NO se compensan: no hay reserva que cancelar (RES-023).

Motivo: la compensación sigue cubriendo la falla posterior a la escritura; la falta de conexión y de configuración se resuelven antes de escribir (D2) y la variable global `MERCADOPAGO_ACCESS_TOKEN` ya no existe.
(Previously: la configuración ausente también se compensaba tras crear la reserva, y el escenario "Mercado Pago sin configurar" usaba `MERCADOPAGO_ACCESS_TOKEN` vacío.)

#### Escenario: Falla de Mercado Pago
- Dado que Mercado Pago rechaza la creación de la preferencia
- Cuando un invitado crea una reserva válida
- Entonces responde 5xx, la reserva queda `CANCELLED` y el turno puede reservarse de nuevo

#### Escenario: Mercado Pago sin configurar
- Dada una variable requerida de la plataforma vacía (por ejemplo `MERCADOPAGO_WEBHOOK_SECRET`)
- Cuando un invitado crea una reserva válida
- Entonces responde 503 con el mensaje de PAG-007, no se escribe la reserva (RES-023) y el turno sigue libre

#### Escenario: Conexión revocada durante la creación
- Dado un negocio con conexión vigente cuyo token Mercado Pago rechaza con 401 al crear la preferencia y cuya renovación también rechaza (NEG-023)
- Cuando un invitado crea una reserva válida
- Entonces responde 503, la reserva queda `CANCELLED` y el turno puede reservarse de nuevo
