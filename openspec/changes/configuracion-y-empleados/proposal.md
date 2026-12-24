# Propuesta: `configuracion-y-empleados`

N.º 21 de la hoja de ruta. La evidencia, con archivo y línea, está en `exploration.md`.

## Intención

La configuración del negocio está repartida entre "Canchas" (datos, política de cobro, seña y tema) y una pestaña propia para Mercado Pago. Además, cada negocio tiene una sola cuenta: si otra persona atiende, usa la del dueño y ve la recaudación, puede devolver pagos y puede desconectar Mercado Pago.

El cambio reúne la configuración en una pestaña que solo ve el dueño y agrega el rol de empleado, con su propia cuenta y los accesos que el dueño elige.

Resultado esperado: el dueño crea la cuenta de un empleado y marca a qué accede; el empleado atiende el día sin llegar a la configuración ni a lo que no tiene marcado; y el dueño edita la cuenta, le cambia los accesos, la desactiva o la elimina cuando quiere.

## Decisiones tomadas

Decididas con el usuario el 2026-12-23 (DP-05 y DP-16):

1. **Tres roles en pantalla.** "Súper admin" es el dueño (`DUENO`), "Admin" es el empleado (`EMPLEADO`, nuevo) y "Cliente" es `JUGADOR`. El valor interno `SUPER_ADMIN` sigue siendo la plataforma, con cuenta aparte; su pantalla es el cambio siguiente (`panel-super-admin`).
2. **El dueño puede hacer todo** lo que hace el empleado.

Decididas con el usuario el 2026-12-24. Reemplazan el acceso fijo del empleado, la regla de que una cuenta nunca se borra y P4:

3. **Accesos por empleado**, con seis casillas al crear la cuenta y al editarla:

| Casilla | Permiso | Al crear | Qué habilita |
| --- | --- | --- | --- |
| Cobrar | `COBRAR` | Marcada | Registrar, cambiar y borrar cobros en el lugar |
| Bloquear turnos | `BLOQUEAR_TURNOS` | Marcada | Bloquear y liberar turnos |
| Ver todas las reservas | `VER_RESERVAS` | Marcada | Pestaña "Todas las Reservas" |
| Administrar canchas y horarios | `ADMINISTRAR_CANCHAS` | Marcada | Pestaña "Canchas": alta, precios, horarios, activar y desactivar |
| Ver estadísticas y recaudación | `VER_ESTADISTICAS` | Desmarcada | Pestaña "Estadísticas" y tarjetas de resumen |
| Reembolsar pagos | `REEMBOLSAR` | Desmarcada | Botón "Reembolsar"; exige "Ver todas las reservas", porque el botón está ahí |

4. **Siempre incluido, sin casilla:** ver la "Grilla del Día", cargar, cancelar y marcar turnos como jugados, y "Mi Perfil". Una cuenta sin casillas sirve para eso.
5. **Siempre solo del dueño, sin casilla:** la pestaña "Configuración" completa (datos, política de cobro y seña, Mercado Pago, tema y empleados). Quien gestionara empleados podría darse accesos a sí mismo.
6. **Sin "Cobrar" o "Bloquear turnos"**, el empleado ve los importes, los cobros y los bloqueos, sin los botones.
7. **El dueño edita la cuenta**, activa o desactivada: nombre, apellido, teléfono, correo, contraseña nueva (la actual no se puede ver) y accesos, en una ventana con un solo "Guardar".
8. **El dueño puede eliminar la cuenta**, activa o desactivada, con confirmación: "¿Eliminar a <nombre>? No se puede deshacer. Sus reservas se conservan." Pierde el acceso, sale de la lista y su correo queda libre. Sus reservas y bloqueos siguen en la agenda, el historial y la recaudación con su nombre; por eso no se borra la fila, sino el correo, el teléfono, la contraseña, los accesos y las sesiones.

Supuestos del plan aprobado:

9. El dueño crea a los empleados, sin límite de cantidad, con nombre, apellido, correo, teléfono obligatorio, contraseña inicial y accesos. El empleado cambia su contraseña en "Mi Perfil".
10. Un empleado se desactiva y se reactiva con los mismos accesos. Al desactivarlo se cierran sus sesiones y pierde el acceso en el momento.
11. Un correo ya registrado, incluso de un cliente, responde 409.
12. El porcentaje de seña pasa de "Canchas" a "Configuración", junto a la política de cobro.

## Decisiones resueltas

Confirmadas por el usuario el 2026-12-23. P4 quedó reemplazada el 2026-12-24.

| N.º | Decisión | Requisitos |
| --- | --- | --- |
| P1 | El empleado no ve "Mis Reservas" en la barra ni en el menú; si escribe la dirección, es redirigido. | ADM-057, AUT-014 |
| P2 | Un empleado desactivado con la contraseña correcta lee "Tu cuenta está desactivada. Consulta con el dueño del negocio."; con una incorrecta, "Credenciales inválidas", como hoy. | AUT-005 |
| P3 | "Súper admin" (dueño), "Admin" (empleado) y "Cliente" se leen en "Mi Perfil"; "Súper admin" y "Admin", también en la sección "Empleados" donde corresponda. "Panel Canchero" no cambia. | AUT-041, ADM-068 |
| P4 | Reemplazada: el dueño edita los datos, la contraseña y los accesos de un empleado, y puede eliminar su cuenta. | NEG-039, NEG-040, ADM-068 |

El usuario confirmó además que el empleado ve los importes de cada reserva y aprobó, sobre una muestra, el diseño de "Configuración": una sección por vez, pie común en los formularios, tema con vista previa y empleados en tabla con el alta en una ventana (D17, D24 a D26).

Supuesto técnico: la cuenta de plataforma (`SUPER_ADMIN`) se rotula "Plataforma" en "Mi Perfil", para no confundirla con el dueño.

## Alcance

### Incluido

- Rol `EMPLEADO` vinculado a un negocio, estado activo o inactivo de su cuenta, y sus accesos.
- Permisos por ruta según la matriz de abajo, con efecto desde el pedido siguiente a un cambio.
- API para listar, crear, editar, desactivar, reactivar y eliminar empleados, solo para el dueño.
- Rechazo del ingreso, de la renovación y de los tokens ya emitidos de un empleado desactivado o eliminado.
- Pestaña "Configuración" con cinco secciones: "Datos del negocio", "Política de cobro" con la seña, "Mercado Pago", "Tema" y "Empleados". Reemplaza a la pestaña "Mercado Pago".
- Panel del empleado con las pestañas, tarjetas y botones que sus accesos permiten.
- Teléfono y contacto ocultos en las cargas hechas por cualquier persona del negocio; correo oculto en las de una cuenta eliminada.

### Excluido

- Accesos distintos de las seis casillas, o accesos a "Configuración".
- Historial de quién hizo cada acción.
- Que el empleado recupere solo una contraseña olvidada (`recuperacion-contrasena`, N.º 23); mientras tanto, el dueño le pone otra.
- Recuperar una cuenta eliminada.
- Pantalla de la plataforma y suspensión de negocios (`panel-super-admin`, N.º 22).
- Desactivar, editar o eliminar cuentas de dueños o de clientes.
- Tope de reservas de las cargas manuales, que siguen contando para la cuenta que las hace.

## Enfoque

**Base de datos.** Tres migraciones. Las dos primeras ya están hechas (PostgreSQL no permite usar un valor de enum en la misma transacción que lo agrega):

1. `ALTER TYPE ... ADD VALUE IF NOT EXISTS 'EMPLEADO'`.
2. Columna `activo` (verdadera por defecto). `users_negocio_segun_rol` acepta negocio para `DUENO` y `EMPLEADO`. `users_un_dueno_por_negocio` se limita a `role = 'DUENO'`. Un `CHECK` permite `activo` falso solo en empleados.
3. Nueva: enum `PermisoEmpleado` y columna `users.permisos` (lista, vacía por defecto), con un `CHECK` que permite una lista no vacía solo en `EMPLEADO`; columna `users.eliminado_en` (vacía por defecto), con un `CHECK` que la permite solo en un `EMPLEADO` inactivo. Los empleados existentes reciben los cuatro permisos operativos, que es el acceso que tienen hoy.

**Permisos.** `personalDelNegocio` acepta los dos roles y toma el negocio del token. Sobre esa cadena, `conPermiso(permiso)` deja pasar siempre al dueño y al empleado solo con el permiso; si no, 403 con el mensaje vigente. Los permisos no van en el token: se leen con la consulta de la cuenta que ya se hace en cada pedido del empleado, así un cambio rige en el momento. Una prueba recorre todas las rutas, para que una ruta nueva sin control no pase inadvertida.

**Pérdida inmediata del acceso.** Cada pedido con token de `EMPLEADO` consulta si la cuenta sigue activa y, si no, responde 401, también en las rutas de cuenta propia. Los demás roles no suman consultas.

**Desactivación.** Una sola transacción bloquea la fila del usuario, la marca inactiva y revoca todas sus sesiones. El ingreso relee `activo` bajo el mismo bloqueo.

**Edición y eliminación.** La edición es todo o nada: datos, correo, accesos y, si se envía, contraseña nueva, que cierra todas las sesiones. La eliminación marca la cuenta como eliminada e inactiva, sin accesos ni teléfono, con una contraseña inutilizable y un correo interno único, y cierra sus sesiones. La vista del panel no muestra ese correo.

**Empleados.** Módulo `modules/empleados/`, con las validaciones de cuenta existentes. Un identificador de otro negocio, del dueño, de un cliente o de una cuenta eliminada responde el mismo 404 que uno inexistente. Cada edición o eliminación deja una línea en el log sin datos personales ni contraseña.

**Contacto.** El servidor informa si la reserva la cargó alguien del negocio (rol `DUENO` o `EMPLEADO` **y** mismo negocio que la reserva) y no envía su teléfono. Quien trabaja en un negocio y reserva como cliente en otro sigue siendo contactable.

**Frontend.** Las pestañas, las tarjetas y los botones salen de los accesos, que el panel pide a `GET /perfil` al abrirse y no guarda en el navegador. Lo no permitido no se monta ni se pide. Ante un 403 por accesos cambiados, muestra el mensaje y vuelve a consultarlos, sin cerrar la sesión. Un empleado que abre `/admin?mercadopago=...` ve la grilla.

### Alternativas descartadas

- **Consultar la base en todos los pedidos de todos los roles.** Más simple de explicar, pero suma una consulta a cada pedido de cliente sin necesidad.
- **Esperar a que venza el token.** Deja hasta 15 minutos de acceso; contradice la decisión 10.
- **Permisos en el token.** Un cambio de accesos tardaría hasta 15 minutos en regir.
- **Borrar la fila al eliminar.** Las reservas y los bloqueos la referencian; se perdería el historial.

La alternativa "permisos configurables por empleado", descartada antes, quedó adoptada el 2026-12-24.

## Matriz de permisos

Prefijo `/api/v1`. "Sí" es acceso al propio negocio. `JUGADOR` y `SUPER_ADMIN` reciben 403 en toda la tabla, y sin token la respuesta es 401. El dueño pasa siempre; el empleado, según la columna.

| Ruta | Dueño | Empleado |
| --- | --- | --- |
| `GET /admin/complexes` | Sí | Sí |
| `GET /admin/negocio` | Sí | Sí |
| `GET /bookings/admin/daily` | Sí | Sí |
| `POST /bookings/admin/create` | Sí | Sí |
| `PATCH /bookings/admin/:id/status` | Sí | Sí |
| `GET /bookings/admin/all` | Sí | Con `VER_RESERVAS` |
| `POST /admin/courts` | Sí | Con `ADMINISTRAR_CANCHAS` |
| `PATCH /admin/courts/:id` | Sí | Con `ADMINISTRAR_CANCHAS` |
| `PUT /admin/courts/:id/horarios` | Sí | Con `ADMINISTRAR_CANCHAS` |
| `PUT /bookings/admin/:id/cobro` | Sí | Con `COBRAR` |
| `DELETE /bookings/admin/:id/cobro` | Sí | Con `COBRAR` |
| `POST /bookings/admin/bloqueos/vista-previa` | Sí | Con `BLOQUEAR_TURNOS` |
| `POST /bookings/admin/bloqueos` | Sí | Con `BLOQUEAR_TURNOS` |
| `DELETE /bookings/admin/bloqueos/:id` | Sí | Con `BLOQUEAR_TURNOS` |
| `DELETE /bookings/admin/bloqueos/:id/serie` | Sí | Con `BLOQUEAR_TURNOS` |
| `GET /admin/metrics` | Sí | Con `VER_ESTADISTICAS` |
| `GET /admin/recaudacion` | Sí | Con `VER_ESTADISTICAS` |
| `GET /admin/ocupacion` | Sí | Con `VER_ESTADISTICAS` |
| `POST /payments/admin/payments/:paymentId/refund` | Sí | Con `REEMBOLSAR` |
| `PATCH /admin/negocio` | Sí | 403 |
| `PATCH /admin/tema` | Sí | 403 |
| `GET /admin/politica-cobro` | Sí | 403 |
| `PATCH /admin/politica-cobro` | Sí | 403 |
| `GET /admin/complexes/:id/deposit-percent` | Sí | 403 |
| `PATCH /admin/complexes/:id/deposit-percent` | Sí | 403 |
| `GET /negocio/mercadopago` | Sí | 403 |
| `POST /negocio/mercadopago/conectar` | Sí | 403 |
| `DELETE /negocio/mercadopago` | Sí | 403 |
| `GET /admin/empleados` (nueva) | Sí | 403 |
| `POST /admin/empleados` (nueva) | Sí | 403 |
| `PATCH /admin/empleados/:id` (nueva) | Sí | 403 |
| `PUT /admin/empleados/:id` (nueva) | Sí | 403 |
| `DELETE /admin/empleados/:id` (nueva) | Sí | 403 |

Las rutas de cuenta propia (`/perfil`, `POST /bookings`, `/bookings/my-bookings`, `/bookings/:id/cancel` y `/payments/create-preference`) siguen abiertas a cualquier rol con sesión. `/plataforma` sigue siendo solo de `SUPER_ADMIN`.

## Capacidades

No hay dominios nuevos.

| Dominio | Nuevos | Modificados |
| --- | --- | --- |
| `autenticacion` | AUT-039 a AUT-042 | AUT-004, 005, 006, 008, 009, 012, 014, 015, 016, 017, 032 y 033 |
| `negocios` | NEG-035 a NEG-040 | NEG-009, 029 y 032 |
| `administracion` | ADM-066 a ADM-068 | ADM-001, 002, 008, 009, 010, 016, 017, 018, 019, 020, 021, 022, 024, 026, 035, 036, 039, 045, 052, 054, 055, 057, 059 y 062 |
| `reservas` | RES-049 | RES-013, 014, 016, 017 y 041 a 045 |
| `canchas` | Ninguno | CAN-011 y 016 |
| `pagos` | Ninguno | Ninguno: sin delta; AUT-039 y AUT-040 cubren sus permisos |

NEG-012 (semilla) no cambia: las pruebas crean sus propios empleados. La hoja de ruta anuncia `recuperacion-contrasena` desde AUT-043.

## Áreas afectadas

| Área | Impacto |
| --- | --- |
| `backend/prisma/` | Esquema, tres migraciones y script de reversa |
| `backend/src/core/config/security.ts`, `backend/src/core/middlewares/` | Rol, token y controles de acceso y de permisos |
| `backend/src/modules/admin/`, `bookings/`, `payments/` | Permiso por ruta, vista del panel y textos de log |
| `backend/src/modules/auth/` | Ingreso, renovación, cierre de todas las sesiones y permisos de la cuenta |
| `backend/src/modules/perfil/` | `GET /perfil` devuelve los accesos |
| `backend/src/modules/empleados/` | Nuevo: alta, listado, estado, edición y eliminación |
| `frontend/src/pages/AdminDashboard.tsx` | Pestañas, tarjetas y botones por accesos, y secciones que se mudan |
| `frontend/src/components/` | `SeccionConfiguracion` y `SeccionEmpleados` con `FormularioEmpleado` y `CasillasDeAccesos`, nuevos; `SeccionPoliticaCobro` y `ProtectedRoute` |
| Sesión, negocio actual, navegación y tema del frontend | Reconocer el rol nuevo |
| `frontend/index.html`, `frontend/scripts/coherencia-temas.mjs` | Tema del empleado sin destello inicial |
| `AGENTS.md`, `docs/producto/vision.md`, `docs/producto/glosario.md`, ADR 0002 | Roles vigentes |

## Tramos y presupuesto

| Tramo | Contenido | Estado o estimación |
| --- | --- | --- |
| T1 a T4d | Migraciones 1 y 2, rol, permisos por rol, API de empleados, desactivación y pestaña "Configuración" | Hechos |
| T5a | Teléfono de las cargas del personal, servidor | Hecho |
| T5b | Servidor: migración de permisos y eliminación, y permisos en las rutas | 600 a 780 líneas, en dos commits |
| T5c | Servidor: alta y listado con permisos, edición, eliminación y perfil | 1.060 a 1.340 líneas, en tres commits |
| T5d | Pantalla del empleado según sus accesos | 500 a 660 líneas, en dos commits |
| T6 | Sección "Empleados" con alta, casillas, "Editar" y "Eliminar" | 580 a 760 líneas, en dos commits |

El total supera las 400 líneas: va en tramos, con un commit del usuario por cada uno y un presupuesto de unas 400 líneas. Si un tramo lo supera, se consulta al usuario antes del commit y nunca se recortan pruebas.

**Orden de lo que falta.** T5b, T5c, T5d y T6. La base de desarrollo se migra inmediatamente después del primer commit de T5b (la migración), con respaldo previo y una autorización expresa nueva; el backend de desarrollo falla solo hasta entonces. No se integra en `main` hasta cerrar T5d2: antes, un empleado vería un panel con errores 403.

`revisor-multitenant` revisa también los tramos de servidor nuevos.

## Riesgos

| Riesgo | Probabilidad | Mitigación |
| --- | --- | --- |
| Una ruta queda abierta a un empleado sin el permiso o a otro rol | Media | Prueba de cada ruta con el dueño, un empleado sin permisos, con solo el de esa ruta y con todos salvo ese; una ruta sin clasificar la hace fallar |
| Un empleado desactivado o eliminado conserva acceso | Media | Control en todo token de `EMPLEADO` y cierre de sesiones en la misma transacción |
| Fuga entre negocios en la API de empleados, incluida la edición | Baja | Búsqueda por id, negocio y rol a la vez; pruebas con dos negocios |
| Eliminar por error | Media | Confirmación, color de peligro y acción separada de las demás; no hay forma de deshacer |
| Tras el cambio de contraseña hecho por el dueño, un token de acceso ya emitido sigue sirviendo hasta 15 minutos | Media | Mismo criterio que AUT-035; para cortar el acceso en el momento está "Desactivar" |
| La migración falla con datos existentes | Baja | Las restricciones nuevas admiten las filas actuales; se prueba desde cero y sobre la semilla |
| Un empleado sin estadísticas deduce la recaudación sumando reservas | Alta | Aceptado: ve los importes. Se documenta que ocultar estadísticas no es confidencialidad |
| El dueño no encuentra la seña, el tema o Mercado Pago en su lugar nuevo | Media | Textos actualizados; la vuelta de Mercado Pago abre "Configuración" en esa sección |
| Regresión del panel al ocultar por accesos | Media | Recorrido en el navegador sin casillas, con las cuatro iniciales, con todas y con cada una sola |

## Plan de reversa

**Frontend y permisos.** Se revierten los commits; no hay datos que deshacer. Sin la pantalla y el control de permisos, todo empleado activo vuelve al acceso operativo fijo, incluso los que tenían menos accesos: revocar o desactivar antes a quien no deba tenerlo.

**Migración de permisos y eliminación.** Antes de revertir, respaldar la base. Se quitan las dos columnas, sus `CHECK` y el enum. Las cuentas eliminadas quedan como empleados inactivos y el código anterior las mostraría y permitiría reactivarlas, sin correo real ni contraseña utilizable: no pueden ingresar.

**Migraciones de rol.** El valor `EMPLEADO` **no se puede quitar** del enum sin recrear el tipo. Queda sin uso y no molesta. Importa el orden, porque el cliente Prisma anterior falla al leer una fila con ese rol:

1. Respaldar la base.
2. Detener el backend y revocar todas las sesiones de los empleados.
3. Reemplazar su contraseña por un valor inutilizable. Sin este paso, una cuenta desactivada volvería a entrar como cliente.
4. Convertirlos a `JUGADOR`, sin negocio y con `activo` verdadero. Conserva sus reservas y bloqueos; no se pueden borrar.
5. Restaurar las restricciones anteriores y quitar `activo` y su `CHECK`.
6. Desplegar el código anterior.

Los pasos 2 a 5 van en un script de `backend/prisma/reversas/`, probado contra la base descartable. Volver a aplicar el cambio funciona gracias a `IF NOT EXISTS`, pero los empleados convertidos no recuperan su rol solos.

## Dependencias

- Respaldo y autorización expresa del usuario antes de migrar la base de desarrollo.
- `reservas_prueba` (puerto 5434) para las pruebas con base.
- Ninguna librería nueva.

## Criterios de éxito

- [ ] La prueba de la matriz coincide con la tabla para el dueño, cada combinación de permisos indicada, los demás roles y sin token, y falla si se agrega una ruta sin clasificar.
- [ ] Quitar un permiso con un token vigente responde 403 en el pedido siguiente.
- [ ] La base acepta varios empleados por negocio y rechaza un segundo dueño, un empleado sin negocio, una cuenta inactiva o eliminada que no sea de empleado y permisos en otro rol.
- [ ] Las migraciones corren desde cero y sobre la semilla sin deriva, los empleados existentes quedan con los cuatro permisos operativos y la reversa deja la base utilizable por el código anterior.
- [ ] Un empleado desactivado o eliminado recibe 401 en su siguiente pedido, también en las rutas de cuenta propia, y no puede renovar ni ingresar. Reactivado, vuelve a ingresar.
- [ ] El dueño de A recibe el mismo 404 para un empleado de B, para una cuenta eliminada y para un id inexistente, al editar, desactivar o eliminar.
- [ ] Crear o editar con un correo registrado responde 409 y no guarda nada.
- [ ] El dueño edita cada dato; una contraseña nueva sirve, la anterior no y las sesiones se cierran solo si cambia.
- [ ] Al eliminar, las reservas, los bloqueos y la recaudación no cambian y el correo sirve para un alta nueva.
- [ ] El empleado, con cada combinación probada de casillas, opera sin ningún 403 en la consola del navegador y ve solo lo que sus accesos permiten.
- [ ] El dueño hace desde "Configuración" todo lo que hacía en "Canchas" y en "Mercado Pago", y al volver de Mercado Pago llega a esa sección.
- [ ] Ninguna carga del personal muestra teléfono ni contacto, y una cuenta eliminada tampoco muestra correo.
- [ ] El recorrido del cliente y el del invitado no cambian.
- [ ] `tsc`, la suite completa del backend, el lint, el build y las verificaciones de paleta, contraste y temas terminan sin errores.
- [ ] Las pantallas nuevas se usan sin desborde a 320, 360, 768 y 1400 px, en los cinco temas y con teclado.

## Qué está verificado y qué no

**Verificado:** lo implementado de T1 a T5a, según `apply-progress.md`.

**Sin verificar:** todo lo de la ampliación del 2026-12-24, que no tiene código; y Firefox, lector de pantalla y teléfono real.
