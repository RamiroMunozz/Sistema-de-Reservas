# Delta spec: administracion (cambio `mercadopago-por-negocio`)

Agrega al panel del dueño la pestaña "Mercado Pago": estado de la conexión del negocio, "Conectar con Mercado Pago", reconexión con advertencia, "Desconectar" con advertencia y el resultado al volver de Mercado Pago. Las operaciones de fondo son las de `negocios` (NEG-015 a NEG-020). Los requisitos ADM-020 a ADM-022 son nuevos (continúan la numeración `ADM`) y ADM-010 se modifica porque el panel pasa de tres a cuatro pestañas. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

Regla de nomenclatura: en los requisitos de `administracion` no modificados, `ADMIN` se lee `DUENO` y `USER` se lee `JUGADOR` (AUT-015).

## AGREGADO

### ADM-020: Pestaña "Mercado Pago" del panel

La pestaña "Mercado Pago" del panel `AdminDashboard` DEBE mostrar al `DUENO` el estado de la conexión de su negocio, obtenido de `GET /api/v1/negocio/mercadopago` (NEG-018), y ningún dato de otro negocio ni token. Con `estado` `CONECTADA` DEBE mostrar "Conectado", el `mpUserId`, la fecha de conexión (renderizada con métodos UTC), la acción "Desconectar" (ADM-021) y una acción para reconectar con otra cuenta o la misma ("Reconectar con Mercado Pago"; ADM-021). Con `DESCONECTADA` (incluido el negocio sin fila) DEBE mostrar "No conectado" y el botón "Conectar con Mercado Pago". Con `REVOCADA` DEBE indicar que la conexión dejó de ser válida y ofrecer "Conectar con Mercado Pago" para reconectar. DEBE tolerar el error de la consulta mostrando un mensaje, sin exponer detalle interno.

#### Escenario: Negocio conectado
- Dado un dueño cuyo negocio tiene la conexión `CONECTADA`
- Cuando abre la pestaña "Mercado Pago"
- Entonces ve "Conectado", el `mpUserId`, la fecha de conexión y las acciones "Desconectar" y "Reconectar con Mercado Pago"

#### Escenario: Negocio sin conexión
- Dado un dueño cuyo negocio nunca se conectó o se desconectó
- Cuando abre la pestaña
- Entonces ve "No conectado" y el botón "Conectar con Mercado Pago"

#### Escenario: Conexión revocada
- Dado un dueño cuyo negocio tiene la conexión `REVOCADA`
- Cuando abre la pestaña
- Entonces ve el aviso de conexión no válida y el botón "Conectar con Mercado Pago"

#### Escenario: Error al consultar el estado
- Dado un error de la API al consultar el estado
- Cuando se carga la pestaña
- Entonces muestra un mensaje de error y el resto del panel sigue funcionando

#### Escenario: Aislamiento
- Dados los negocios A y B, solo B conectado
- Cuando el dueño de A abre la pestaña
- Entonces ve "No conectado" y ningún dato de B

### ADM-021: Conectar, reconectar y desconectar desde el panel

El panel DEBE, al pulsar "Conectar con Mercado Pago" (negocio sin conexión vigente), pedir la URL de autorización con `POST /negocio/mercadopago/conectar` (NEG-015) y redirigir el navegador a `urlAutorizacion`; si la solicitud falla (incluidos el 403 por negocio inactivo y el 503 por aplicación sin configurar), DEBE mostrar el mensaje del servidor sin redirigir. Al pulsar "Reconectar con Mercado Pago" (negocio `CONECTADA`; D11), DEBE mostrar primero una advertencia con confirmación que indique que, si se conecta otra cuenta de Mercado Pago, los pagos de los links creados con la cuenta anterior se ignorarán con una advertencia de revisión manual y los reembolsos de esos pagos no se podrán hacer con la cuenta nueva; solo tras confirmar DEBE iniciar la conexión como en el caso anterior. Si el dueño cancela esa advertencia, NO DEBE llamar a la API. Al pulsar "Desconectar", DEBE mostrar primero una advertencia con confirmación que indique que, mientras el negocio no se reconecte, las reservas de invitado y los pagos online del negocio responderán con error y no se podrán reembolsar los pagos pendientes, y solo tras confirmar DEBE llamar a `DELETE /negocio/mercadopago` (NEG-019) y actualizar el estado con la respuesta. Si el dueño cancela la advertencia, NO DEBE llamar a la API. Las advertencias NO DEBEN bloquear la reconexión ni la desconexión por tener reservas `PENDING` o pagos por reembolsar (D4).

#### Escenario: Conectar
- Dado un dueño con el negocio sin conexión
- Cuando pulsa "Conectar con Mercado Pago"
- Entonces el panel pide la URL de autorización y el navegador va a Mercado Pago

#### Escenario: Conectar con negocio inactivo
- Dado el dueño de un negocio inactivo
- Cuando pulsa "Conectar con Mercado Pago" y el servidor responde 403
- Entonces el panel muestra el mensaje del servidor y no redirige

#### Escenario: Reconectar con advertencia
- Dado un dueño con el negocio `CONECTADA`
- Cuando pulsa "Reconectar con Mercado Pago"
- Entonces ve la advertencia sobre los pagos y reembolsos de la cuenta anterior y, al confirmar, el navegador va a Mercado Pago

#### Escenario: Cancelar la advertencia de reconexión
- Dado un dueño que pulsó "Reconectar con Mercado Pago"
- Cuando cancela la advertencia
- Entonces no se llama a la API y el negocio sigue conectado

#### Escenario: Desconectar con advertencia
- Dado un dueño con el negocio conectado
- Cuando pulsa "Desconectar"
- Entonces ve la advertencia y, al confirmar, se desconecta y la pestaña pasa a "No conectado"

#### Escenario: Cancelar la advertencia de desconexión
- Dado un dueño que pulsó "Desconectar"
- Cuando cancela la advertencia
- Entonces no se llama a la API y el negocio sigue conectado

#### Escenario: Desconectar con reservas pendientes
- Dado un negocio conectado con reservas `PENDING` y pagos por reembolsar
- Cuando el dueño confirma la desconexión
- Entonces se desconecta sin bloqueo

### ADM-022: Resultado al volver de Mercado Pago

El panel DEBE, cuando se abre con el parámetro `?mercadopago=conectado` o `?mercadopago=error` (la redirección del callback, NEG-017), abrir la pestaña "Mercado Pago" en lugar de la pestaña inicial habitual y mostrar un aviso: de éxito (con el estado actualizado a "Conectado") para `conectado`, o de error para `error`. El aviso DEBE poder cerrarse; al cerrarlo se quita el parámetro de la dirección. Un valor ausente o desconocido NO DEBE mostrar ningún aviso ni cambiar la pestaña inicial. El aviso NO DEBE incluir tokens, `code` ni `state`.

#### Escenario: Conexión exitosa
- Dado un dueño que vuelve de Mercado Pago a `/admin?mercadopago=conectado`
- Cuando se carga el panel
- Entonces se abre la pestaña "Mercado Pago" con el aviso de éxito y el estado "Conectado"

#### Escenario: Conexión fallida
- Dado un dueño que vuelve a `/admin?mercadopago=error`
- Cuando se carga el panel
- Entonces se abre la pestaña "Mercado Pago" con el aviso de error y el estado sigue como estaba

#### Escenario: Cerrar el aviso
- Dado el aviso de resultado visible
- Cuando el dueño lo cierra
- Entonces el aviso desaparece y el parámetro `mercadopago` se quita de la dirección

#### Escenario: Resultado desconocido
- Dado un valor de `mercadopago` que el panel no reconoce
- Cuando se carga el panel
- Entonces no se muestra ningún aviso y la pestaña activa es "Grilla del Día"

## MODIFICADO

### ADM-010: Estructura del panel de administración

La página `AdminDashboard` DEBE mostrar el encabezado "Panel Administrativo", las tarjetas de métricas (ADM-011) y cuatro pestañas: "Grilla del Día" (activa al abrir, salvo el caso de ADM-022), "Canchas", "Todas las Reservas" y "Mercado Pago". Las tarjetas DEBEN permanecer visibles en las cuatro pestañas. La pestaña "Canchas" se rige por `canchas` (CAN-014) y la pestaña "Mercado Pago" por ADM-020 a ADM-022.

Motivo: la gestión de la conexión de Mercado Pago del negocio (D1) se agrega como pestaña del panel.
(Previously: el panel tenía tres pestañas, "Grilla del Día", "Canchas" y "Todas las Reservas", y "Grilla del Día" siempre era la activa al abrir.)

#### Escenario: Apertura
- Dado un administrador que abre `/admin` sin parámetros
- Cuando se monta la página
- Entonces la pestaña activa es "Grilla del Día" y las pestañas son "Grilla del Día", "Canchas", "Todas las Reservas" y "Mercado Pago"

#### Escenario: Cambio de pestaña
- Dado el panel abierto
- Cuando se pulsa "Todas las Reservas"
- Entonces se muestra el historial y las tarjetas de métricas siguen visibles

#### Escenario: Pestaña "Mercado Pago"
- Dado el panel abierto
- Cuando se pulsa "Mercado Pago"
- Entonces se muestra la gestión de la conexión (ADM-020) y las tarjetas de métricas siguen visibles

#### Escenario: Apertura al volver de Mercado Pago
- Dado un administrador que abre `/admin?mercadopago=conectado`
- Cuando se monta la página
- Entonces la pestaña activa es "Mercado Pago" (ADM-022)
