# Delta spec: autenticacion (cambio `panel-super-admin`)

El dueño se confirma en la base en cada pedido y la matriz suma las rutas de la plataforma y el negocio suspendido. No se crean requisitos `AUT`. Al archivar el cambio, esta delta se fusiona en `openspec/specs/autenticacion/spec.md`.

## Indicaciones para el archivo

Ediciones manuales en `openspec/specs/autenticacion/spec.md`, además de la fusión de los requisitos:

- Observación 5: agregar que el `DUENO` también se confirma en la base en cada pedido (AUT-039) y que la limitación sigue solo para `JUGADOR` y `SUPER_ADMIN`.
- Observación 8: quitar "Sigue sin validación de formato el teléfono del alta de dueño (NEG-007)", resuelto por `panel-super-admin`.

## MODIFICADO

### AUT-039: Personal del negocio y cuenta desactivada

"Personal del negocio" DEBE entenderse, en todas las specs, como la cuenta `DUENO` del negocio y las cuentas `EMPLEADO` **activas** del mismo negocio. Una cuenta eliminada (NEG-040) es una cuenta desactivada que no se puede reactivar. Toda operación del personal DEBE actuar sobre el negocio de la cuenta autenticada, sin aceptar un negocio enviado por el cliente. Cuando un requisito vigente concede al `DUENO` una operación que AUT-040 concede al personal, rige igual para el empleado que tenga el permiso que esa fila exija (AUT-042), o para todo empleado activo si no exige ninguno, con los mismos códigos y mensajes; sin ese permiso, el empleado recibe 403. Cuando AUT-040 la reserva al dueño, el empleado recibe 403. Lo que el panel muestra según los accesos se rige por ADM-067. Con el negocio suspendido rigen además los límites de NEG-044.

En toda ruta que exige sesión, incluidas las de cuenta propia, un pedido con un token de acceso de un `DUENO` o de un `EMPLEADO` cuya cuenta ya no existe, está desactivada o eliminada, o ya no tiene el rol del token, DEBE responder 401, aunque el token no haya vencido, sin leer ni modificar ningún dato del negocio ni de la cuenta. Esto incluye al dueño reemplazado (NEG-047), al personal de un negocio eliminado (NEG-048) y al empleado promovido que todavía usa su token anterior. El efecto DEBE regir desde el primer pedido posterior al cambio. Las cuentas `JUGADOR` y `SUPER_ADMIN` NO DEBEN cambiar de comportamiento. Las rutas públicas no se ven afectadas. Al reactivarlo, el empleado PUEDE ingresar de nuevo; las sesiones cerradas NO DEBEN volver a servir.

Motivo: el dueño dado de baja conservaba hasta 15 minutos de acceso total, incluido crear empleados.
(Previously: solo el `EMPLEADO` se confirmaba en la base; las demás cuentas no cambiaban de comportamiento.)

#### Escenario: Token vigente en una ruta del panel
- Dado un empleado con un token de acceso sin vencer, al que el dueño desactiva
- Cuando llama a `GET /api/v1/bookings/admin/daily?date=...`
- Entonces responde 401 y no recibe datos

#### Escenario: Token vigente en rutas de cuenta propia
- Dado el mismo empleado desactivado
- Cuando llama a `GET /api/v1/perfil`, `PUT /api/v1/perfil/contrasena`, `POST /api/v1/bookings`, `GET /api/v1/bookings/my-bookings` o `PATCH /api/v1/bookings/:id/cancel`
- Entonces cada una responde 401 y no modifica nada

#### Escenario: Renovación rechazada
- Dado un empleado desactivado con el token de refresco de una sesión previa
- Cuando llama a `POST /api/v1/auth/refresh`
- Entonces responde 401 "La sesión no es válida. Iniciá sesión de nuevo." y no se emiten tokens

#### Escenario: Reactivación
- Dado un empleado desactivado que el dueño reactiva
- Cuando ingresa con su correo y contraseña
- Entonces responde 200 y opera el panel; el token de refresco anterior a la desactivación sigue respondiendo 401

#### Escenario: Ingreso simultáneo con la desactivación
- Dado un ingreso y una desactivación del mismo empleado procesados a la vez
- Cuando terminan los dos
- Entonces el empleado no conserva ninguna sesión que permita renovar

#### Escenario: Otros roles sin cambios
- Dado un jugador o un dueño con sesión
- Cuando se desactiva un empleado de cualquier negocio
- Entonces sus pedidos se comportan como antes

#### Escenario: Dueño reemplazado con token vigente
- Dado un dueño con un token de acceso sin vencer, reemplazado por la plataforma
- Cuando llama a `POST /api/v1/admin/empleados` o a `GET /api/v1/perfil`
- Entonces responde 401 y no se crea ni se lee nada

#### Escenario: Personal de un negocio eliminado
- Dado un dueño y un empleado con tokens sin vencer de un negocio que se elimina
- Cuando llaman a una ruta con sesión
- Entonces ambos reciben 401

#### Escenario: Empleado promovido con el token anterior
- Dado un empleado promovido a dueño con un token de acceso de `EMPLEADO` sin vencer
- Cuando llama a una ruta del panel
- Entonces responde 401 y, tras ingresar de nuevo, opera como dueño

### AUT-040: Matriz de permisos por ruta

El sistema DEBE responder según esta matriz (prefijo `/api/v1`). "Sí" significa que la ruta procesa el pedido sobre el propio negocio (o la propia cuenta) y responde según su requisito. En la columna "Empleado", un permiso entre comillas invertidas significa que la ruta procesa el pedido solo si el empleado tiene ese permiso (AUT-042) y que, sin él, responde 403. Un empleado desactivado o eliminado, y un dueño dado de baja, reciben 401 en todas las filas que exigen sesión (AUT-039). La columna "Suspendido" indica qué pasa, con el negocio suspendido, con el dueño y con el empleado que según las columnas anteriores podría usar la ruta: "Permitido", o "403" con el texto "El negocio está suspendido. Solo puedes atender las reservas existentes." (NEG-044); "-" significa que la suspensión del negocio propio no cambia la ruta. Toda ruta que exija sesión DEBE pertenecer a una fila de la matriz.

| Ruta | Dueño | Empleado | Jugador | `SUPER_ADMIN` | Sin sesión | Suspendido |
| --- | --- | --- | --- | --- | --- | --- |
| `POST /admin/courts` | Sí | `ADMINISTRAR_CANCHAS` | 403 | 403 | 401 | 403 |
| `PATCH /admin/courts/:id` | Sí | `ADMINISTRAR_CANCHAS` | 403 | 403 | 401 | 403 |
| `PUT /admin/courts/:id/horarios` | Sí | `ADMINISTRAR_CANCHAS` | 403 | 403 | 401 | 403 |
| `GET /admin/complexes` | Sí | Sí | 403 | 403 | 401 | Permitido |
| `GET /admin/negocio` | Sí | Sí | 403 | 403 | 401 | Permitido |
| `GET /bookings/admin/daily` | Sí | Sí | 403 | 403 | 401 | Permitido |
| `GET /bookings/admin/all` | Sí | `VER_RESERVAS` | 403 | 403 | 401 | Permitido |
| `POST /bookings/admin/create` | Sí | Sí | 403 | 403 | 401 | 403 |
| `PATCH /bookings/admin/:id/status` | Sí | Sí | 403 | 403 | 401 | Permitido |
| `PUT /bookings/admin/:id/cobro` | Sí | `COBRAR` | 403 | 403 | 401 | Permitido |
| `DELETE /bookings/admin/:id/cobro` | Sí | `COBRAR` | 403 | 403 | 401 | Permitido |
| `POST /bookings/admin/bloqueos/vista-previa` | Sí | `BLOQUEAR_TURNOS` | 403 | 403 | 401 | 403 |
| `POST /bookings/admin/bloqueos` | Sí | `BLOQUEAR_TURNOS` | 403 | 403 | 401 | 403 |
| `DELETE /bookings/admin/bloqueos/:id` | Sí | `BLOQUEAR_TURNOS` | 403 | 403 | 401 | Permitido |
| `DELETE /bookings/admin/bloqueos/:id/serie` | Sí | `BLOQUEAR_TURNOS` | 403 | 403 | 401 | Permitido |
| `PATCH /admin/negocio` | Sí | 403 | 403 | 403 | 401 | 403 |
| `PATCH /admin/tema` | Sí | 403 | 403 | 403 | 401 | 403 |
| `GET /admin/politica-cobro` | Sí | 403 | 403 | 403 | 401 | Permitido |
| `PATCH /admin/politica-cobro` | Sí | 403 | 403 | 403 | 401 | 403 |
| `GET /admin/complexes/:id/deposit-percent` | Sí | 403 | 403 | 403 | 401 | Permitido |
| `PATCH /admin/complexes/:id/deposit-percent` | Sí | 403 | 403 | 403 | 401 | 403 |
| `GET /admin/metrics` | Sí | `VER_ESTADISTICAS` | 403 | 403 | 401 | Permitido |
| `GET /admin/recaudacion` | Sí | `VER_ESTADISTICAS` | 403 | 403 | 401 | Permitido |
| `GET /admin/ocupacion` | Sí | `VER_ESTADISTICAS` | 403 | 403 | 401 | Permitido |
| `POST /payments/admin/payments/:paymentId/refund` | Sí | `REEMBOLSAR` | 403 | 403 | 401 | Permitido |
| `GET /negocio/mercadopago` | Sí | 403 | 403 | 403 | 401 | Permitido |
| `POST /negocio/mercadopago/conectar` | Sí | 403 | 403 | 403 | 401 | 403 |
| `DELETE /negocio/mercadopago` | Sí | 403 | 403 | 403 | 401 | 403 |
| `GET /admin/empleados` | Sí | 403 | 403 | 403 | 401 | Permitido |
| `POST /admin/empleados` | Sí | 403 | 403 | 403 | 401 | 403 |
| `PATCH /admin/empleados/:id` | Sí | 403 | 403 | 403 | 401 | Permitido |
| `PUT /admin/empleados/:id` | Sí | 403 | 403 | 403 | 401 | Permitido |
| `DELETE /admin/empleados/:id` | Sí | 403 | 403 | 403 | 401 | Permitido |
| `GET` y `PATCH /perfil`, `PUT /perfil/contrasena` | Sí | Sí | Sí | Sí | 401 | Permitido |
| `POST /bookings`, `GET /bookings/my-bookings`, `PATCH /bookings/:id/cancel`, `POST /payments/create-preference` | Sí | Sí | Sí | Sí | 401 | - |
| `GET /plataforma/negocios` | 403 | 403 | 403 | Sí | 401 | - |
| `POST /plataforma/negocios` | 403 | 403 | 403 | Sí | 401 | - |
| `PATCH /plataforma/negocios/:id/estado` | 403 | 403 | 403 | Sí | 401 | - |
| `PATCH /plataforma/negocios/:id` | 403 | 403 | 403 | Sí | 401 | - |
| `PUT /plataforma/negocios/:id/dueno/contrasena` | 403 | 403 | 403 | Sí | 401 | - |
| `PUT /plataforma/negocios/:id/dueno` | 403 | 403 | 403 | Sí | 401 | - |
| `DELETE /plataforma/negocios/:id` | 403 | 403 | 403 | Sí | 401 | - |

Las rutas de reserva y de pago de la tabla exigen sesión. Las vías de invitado son otras rutas (entre ellas `POST /negocios/:slug/bookings` y las de `/public/bookings/:token`), no exigen sesión y quedan fuera de la matriz, según `reservas` y `pagos`.

Motivo: la matriz fija el alcance de cada permiso y del negocio suspendido y permite comprobar ruta por ruta que no quede ninguna sin control.
(Previously: no había columna del negocio suspendido y la plataforma figuraba en una sola fila.)

#### Escenario: Recorrido de la matriz
- Dados un dueño, un jugador, un `SUPER_ADMIN`, un pedido sin token y, para cada ruta que exige un permiso, un empleado sin permisos, uno con solo el permiso de la ruta y uno con todos los demás
- Cuando cada uno llama a cada ruta de la matriz con datos válidos
- Entonces el código es el de su columna: en una ruta con permiso, solo responde sin 403 el empleado que lo tiene (con `REEMBOLSAR`, que incluye `VER_RESERVAS` por AUT-042)

#### Escenario: Empleado en una operación solo del dueño
- Dado un empleado activo con los seis permisos
- Cuando llama a `PATCH /api/v1/admin/tema` o a `GET /api/v1/admin/empleados`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción", sin leer ni modificar datos

#### Escenario: Empleado sin el permiso
- Dado un empleado activo sin `VER_ESTADISTICAS` ni `REEMBOLSAR`
- Cuando llama a `GET /api/v1/admin/metrics` o a `POST /api/v1/payments/admin/payments/:paymentId/refund`
- Entonces responde 403 con "No tienes los permisos necesarios para realizar esta acción", sin leer datos ni llamar a Mercado Pago

#### Escenario: Empleado con el permiso
- Dado un empleado activo con `VER_ESTADISTICAS`
- Cuando llama a `GET /api/v1/admin/metrics` con fechas válidas
- Entonces responde 200 solo con datos de su negocio

#### Escenario: Aislamiento del empleado
- Dado un empleado de A con todos los permisos y recursos de B
- Cuando llama a una ruta permitida con el id de un recurso de B, incluido el reembolso de un pago de B
- Entonces recibe la misma respuesta que para un recurso inexistente (NEG-010) y B no cambia

#### Escenario: Recorrido con el negocio suspendido
- Dados el dueño y un empleado con los seis permisos de un negocio suspendido
- Cuando llaman a cada ruta que las columnas "Dueño" o "Empleado" les permiten
- Entonces las marcadas "403" responden 403 con el texto de suspensión sin escribir nada, y las marcadas "Permitido" funcionan

#### Escenario: Operaciones de plataforma sin rol
- Dado un `DUENO`, un `EMPLEADO`, un `JUGADOR` y un pedido sin token
- Cuando llaman a cada ruta de `/plataforma`
- Entonces las cuentas reciben 403 y el pedido sin token 401, sin cambios
