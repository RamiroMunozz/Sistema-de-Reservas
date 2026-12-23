# Propuesta: `configuracion-y-empleados`

N.º 21 de la hoja de ruta. La evidencia, con archivo y línea, está en `exploration.md`.

## Intención

La configuración del negocio está repartida entre "Canchas" (datos, política de cobro, seña y tema) y una pestaña propia para Mercado Pago. Además, cada negocio tiene una sola cuenta: si otra persona atiende, usa la del dueño y ve la recaudación, puede devolver pagos y puede desconectar Mercado Pago.

El cambio reúne la configuración en una pestaña que solo ve el dueño y agrega el rol de empleado, con su propia cuenta y solo la operación diaria.

Resultado esperado: el dueño crea la cuenta de un empleado, este atiende el día completo sin llegar a la configuración, las estadísticas ni las devoluciones, y el dueño le quita el acceso en el momento.

## Decisiones tomadas

Decididas con el usuario el 2026-12-23 (DP-05 y DP-16):

1. **Tres roles en pantalla.** "Súper admin" es el dueño (`DUENO`), "Admin" es el empleado (`EMPLEADO`, nuevo) y "Cliente" es `JUGADOR`. El valor interno `SUPER_ADMIN` sigue siendo la plataforma, con cuenta aparte; su pantalla es el cambio siguiente (`panel-super-admin`).
2. **El empleado** usa la grilla (cargar, cancelar, bloquear y cobrar en el lugar), "Todas las Reservas" y "Canchas" (alta, edición, precios, horarios, activar y desactivar).
3. **Solo el dueño** ve "Estadísticas" y las tarjetas de resumen, devuelve pagos en línea y entra a "Configuración". El empleado ve "Devolución pendiente", sin botón.
4. **El dueño puede hacer todo** lo que hace el empleado.

Supuestos del plan aprobado:

5. El dueño crea a los empleados, sin límite de cantidad, con nombre, apellido, correo, teléfono obligatorio y contraseña inicial. El empleado cambia su contraseña en "Mi Perfil".
6. Un empleado se desactiva y se reactiva; nunca se borra, porque sus reservas lo referencian. Al desactivarlo se cierran sus sesiones y pierde el acceso en el momento.
7. Un correo ya registrado, incluso de un cliente, responde 409.
8. El porcentaje de seña pasa de "Canchas" a "Configuración", junto a la política de cobro.

## Decisiones resueltas

Confirmadas por el usuario el 2026-12-23.

| N.º | Decisión | Requisitos |
| --- | --- | --- |
| P1 | El empleado no ve "Mis Reservas" en la barra ni en el menú; si escribe la dirección, es redirigido. | ADM-057, AUT-014 |
| P2 | Un empleado desactivado con la contraseña correcta lee "Tu cuenta está desactivada. Consulta con el dueño del negocio."; con una incorrecta, "Credenciales inválidas", como hoy. | AUT-005 |
| P3 | "Súper admin" (dueño), "Admin" (empleado) y "Cliente" se leen en "Mi Perfil"; "Súper admin" y "Admin", también en la sección "Empleados" donde corresponda. "Panel Canchero" no cambia. | AUT-041, ADM-068 |
| P4 | El dueño no corrige los datos ni la contraseña de un empleado en este cambio. Correo mal escrito: desactivar y crear otra cuenta. Contraseña olvidada: `recuperacion-contrasena`. | NEG-037, ADM-068 |

El usuario confirmó además que el empleado ve los importes de cada reserva y aprobó, sobre una muestra, el diseño de "Configuración": una sección por vez, pie común en los formularios, tema con vista previa y empleados en tabla con el alta en una ventana (D17, D24 a D26).

Supuesto técnico: la cuenta de plataforma (`SUPER_ADMIN`) se rotula "Plataforma" en "Mi Perfil", para no confundirla con el dueño.

## Alcance

### Incluido

- Rol `EMPLEADO` vinculado a un negocio, y estado activo o inactivo de su cuenta.
- Permisos por ruta según la matriz de abajo.
- API para listar, crear, desactivar y reactivar empleados, solo para el dueño.
- Rechazo del ingreso, de la renovación y de los tokens ya emitidos de un empleado desactivado.
- Pestaña "Configuración" con cinco secciones: "Datos del negocio", "Política de cobro" con la seña, "Mercado Pago", "Tema" y "Empleados". Reemplaza a la pestaña "Mercado Pago".
- Panel del empleado con tres pestañas: "Grilla del Día", "Canchas" y "Todas las Reservas".
- Teléfono y contacto ocultos en las cargas hechas por cualquier persona del negocio.

### Excluido

- Permisos personalizados por empleado.
- Historial de quién hizo cada acción.
- Restablecer la contraseña de un empleado (`recuperacion-contrasena`, N.º 23).
- Pantalla de la plataforma y suspensión de negocios (`panel-super-admin`, N.º 22).
- Desactivar cuentas de dueños o de clientes.
- Tope de reservas de las cargas manuales, que siguen contando para la cuenta que las hace.

## Enfoque

**Base de datos.** Dos migraciones, porque PostgreSQL no permite usar un valor de enum en la misma transacción que lo agrega:

1. `ALTER TYPE ... ADD VALUE IF NOT EXISTS 'EMPLEADO'`.
2. Columna `activo` (verdadera por defecto). `users_negocio_segun_rol` acepta negocio para `DUENO` y `EMPLEADO`. `users_un_dueno_por_negocio` se limita a `role = 'DUENO'`. Un `CHECK` nuevo permite `activo` falso solo en empleados.

**Permisos.** Junto a `soloDueno` aparece `personalDelNegocio`, que acepta los dos roles y toma el negocio del token. `admin.routes.ts` deja el control único del router y lo declara en cada ruta. Una prueba recorre todas las rutas con todos los roles, para que una ruta nueva sin control no pase inadvertida.

**Pérdida inmediata del acceso.** Cada pedido con token de `EMPLEADO` consulta si la cuenta sigue activa y, si no, responde 401. **Esto amplía el plan**, que lo preveía solo en las rutas del personal: sin ampliarlo, las de cuenta propia seguirían abiertas hasta 15 minutos. Se usa 401 porque es lo que lleva al cliente a cerrar la sesión. Los demás roles no suman consultas. El diseño define el punto exacto del control.

**Desactivación.** Una sola transacción bloquea la fila del usuario, la marca inactiva y revoca todas sus sesiones. El ingreso relee `activo` bajo el mismo bloqueo: un ingreso simultáneo no deja una sesión viva. Hace falta un método que cierre todas las sesiones; hoy solo existe el que conserva una.

**Empleados.** Módulo `modules/empleados/`, con las validaciones de cuenta existentes. Un identificador de otro negocio, del dueño o de un cliente responde el mismo 404 que uno inexistente.

**Contacto.** El servidor informa si la reserva la cargó alguien del negocio (rol `DUENO` o `EMPLEADO` **y** mismo negocio que la reserva) y no envía su teléfono. Quien trabaja en un negocio y reserva como cliente en otro sigue siendo contactable.

**Frontend.** Las pestañas salen de una lista filtrada por rol. Lo que el empleado no usa no se monta, y por lo tanto no se pide. Un empleado que abre `/admin?mercadopago=...` ve la grilla.

### Alternativas descartadas

- **Consultar la base en todos los pedidos de todos los roles.** Más simple de explicar, pero suma una consulta a cada pedido de cliente sin necesidad.
- **Esperar a que venza el token.** Deja hasta 15 minutos de acceso; contradice la decisión 6.
- **Permisos configurables por empleado.** Nadie los pidió y multiplican las combinaciones a probar.

## Matriz de permisos

Prefijo `/api/v1`. "Sí" es acceso al propio negocio. `JUGADOR` y `SUPER_ADMIN` reciben 403 en toda la tabla, y sin token la respuesta es 401.

| Ruta | Dueño | Empleado |
| --- | --- | --- |
| `POST /admin/courts` | Sí | Sí |
| `PATCH /admin/courts/:id` | Sí | Sí |
| `PUT /admin/courts/:id/horarios` | Sí | Sí |
| `GET /admin/complexes` | Sí | Sí |
| `GET /admin/negocio` | Sí | Sí |
| `GET /bookings/admin/daily` | Sí | Sí |
| `GET /bookings/admin/all` | Sí | Sí |
| `POST /bookings/admin/create` | Sí | Sí |
| `PATCH /bookings/admin/:id/status` | Sí | Sí |
| `PUT /bookings/admin/:id/cobro` | Sí | Sí |
| `DELETE /bookings/admin/:id/cobro` | Sí | Sí |
| `POST /bookings/admin/bloqueos/vista-previa` | Sí | Sí |
| `POST /bookings/admin/bloqueos` | Sí | Sí |
| `DELETE /bookings/admin/bloqueos/:id` | Sí | Sí |
| `DELETE /bookings/admin/bloqueos/:id/serie` | Sí | Sí |
| `PATCH /admin/negocio` | Sí | 403 |
| `PATCH /admin/tema` | Sí | 403 |
| `GET /admin/politica-cobro` | Sí | 403 |
| `PATCH /admin/politica-cobro` | Sí | 403 |
| `GET /admin/complexes/:id/deposit-percent` | Sí | 403 |
| `PATCH /admin/complexes/:id/deposit-percent` | Sí | 403 |
| `GET /admin/metrics` | Sí | 403 |
| `GET /admin/recaudacion` | Sí | 403 |
| `GET /admin/ocupacion` | Sí | 403 |
| `POST /payments/admin/payments/:paymentId/refund` | Sí | 403 |
| `GET /negocio/mercadopago` | Sí | 403 |
| `POST /negocio/mercadopago/conectar` | Sí | 403 |
| `DELETE /negocio/mercadopago` | Sí | 403 |
| `GET /admin/empleados` (nueva) | Sí | 403 |
| `POST /admin/empleados` (nueva) | Sí | 403 |
| `PATCH /admin/empleados/:id` (nueva) | Sí | 403 |

Las rutas de cuenta propia (`/perfil`, `POST /bookings`, `/bookings/my-bookings`, `/bookings/:id/cancel` y `/payments/create-preference`) siguen abiertas a cualquier rol con sesión. `/plataforma` sigue siendo solo de `SUPER_ADMIN`.

## Capacidades

No hay dominios nuevos. `sdd-spec` confirma la lista al leer cada requisito completo; "revisar" indica que quizá solo cambie la redacción.

| Dominio | Nuevos | Modificados | Revisar |
| --- | --- | --- | --- |
| `autenticacion` | AUT-039 en adelante: cuenta desactivada y pérdida inmediata del acceso | AUT-004, 005, 006, 008, 009, 014, 015, 016 y 017 | AUT-012, 032, 033 y 037 |
| `negocios` | NEG-035 en adelante: alta, listado, desactivación, reactivación y aislamiento de empleados | NEG-009, 029 y 032 | NEG-010 |
| `administracion` | ADM-066 en adelante: pestaña "Configuración", panel según el rol y sección "Empleados" | ADM-001, 009, 010, 013, 016, 017, 018, 019, 020, 022, 024, 033, 035, 039, 045, 052, 055, 057, 061 y 062 | ADM-008, 012, 015, 021, 047, 054 y 059 |
| `reservas` | Ninguno | RES-013, 014, 015, 016, 017 y 041 a 044 | RES-005 y 022 |
| `canchas` | Ninguno | CAN-009, 010, 011, 014, 016, 018 y 020 | CAN-019 |
| `pagos` | Ninguno | Ninguno: sin delta; AUT-039 y AUT-040 cubren sus permisos | Ninguno |

NEG-012 (semilla) no cambia: las pruebas crean sus propios empleados. La hoja de ruta anuncia `recuperacion-contrasena` desde AUT-039; ese cambio tomará los números siguientes.

## Áreas afectadas

| Área | Impacto |
| --- | --- |
| `backend/prisma/` | Esquema, dos migraciones y script de reversa |
| `backend/src/core/config/security.ts`, `backend/src/middlewares/` | Rol, token y controles de acceso |
| `backend/src/modules/admin/`, `bookings/` | Control por ruta, vista del panel y textos de log |
| `backend/src/modules/auth/` | Ingreso, renovación y cierre de todas las sesiones |
| `backend/src/modules/empleados/` | Nuevo |
| `frontend/src/pages/AdminDashboard.tsx` | Pestañas por rol y secciones que se mudan |
| `frontend/src/components/` | `SeccionConfiguracion` y `SeccionEmpleados`, nuevos; `SeccionPoliticaCobro` y `ProtectedRoute` |
| Sesión, negocio actual, navegación y tema del frontend | Reconocer el rol nuevo |
| `frontend/index.html`, `frontend/scripts/coherencia-temas.mjs` | Tema del empleado sin destello inicial |
| `AGENTS.md`, `docs/producto/vision.md`, `docs/producto/glosario.md`, ADR 0002 | Roles vigentes |

## Tramos y presupuesto

Líneas agregadas más borradas, con pruebas, según el diseño (sección "Tramos"). Es una estimación: los tramos de backend anteriores superaron la suya, a veces por varias veces.

| Tramo | Contenido | Líneas |
| --- | --- | --- |
| T1 | Migraciones, reversa, rol y token | 300 a 380 |
| T2a | Permisos por ruta y prueba de la matriz | 300 a 390 |
| T2b | Operación del empleado con base y aislamiento | 150 a 210 |
| T3a | API de empleados: alta y listado | 380 a 450 |
| T3b1 | Protecciones de la cuenta inactiva | 250 a 310 |
| T3b2 | Desactivación, sesiones y carreras | 250 a 310 |
| T4a | La seña pasa junto a la política de cobro | 300 a 350 |
| T4b | Pestaña "Configuración" para el dueño, una sección por vez | 290 a 350 |
| T4c | Pie común y presentación de las secciones existentes | 300 a 400 |
| T4d | Tema con vista previa | 170 a 220 |
| T5 | Panel del empleado y contacto oculto | 330 a 420 |
| T6 | Sección "Empleados" | 400 a 480 |
| **Total** | | **3.420 a 4.270** |

El total supera las 400 líneas: va en tramos, con un commit del usuario por cada uno y un presupuesto de unas 400 líneas. El plan tenía un solo T2, T3 y T4; el diseño los divide, y T3b queda además en dos para que no exista una desactivación sin sus protecciones. Los candidatos a superar 400 son T3a, T5 y T6: si un tramo lo supera, se consulta al usuario antes del commit y nunca se recortan pruebas.

**Orden.** T1, T2a, T2b, T3a, T3b1, T3b2, T4a, T4b, T4c, T4d, T5 y T6. No se integra en `main` hasta terminar T5: antes, un empleado vería un panel con errores 403. El riesgo es bajo mientras tanto, porque la pantalla para crear empleados llega en T6.

`revisor-multitenant` revisa al cerrar T2b (T2a y T2b) y al cerrar T3b2 (T3a, T3b1 y T3b2), y la decisión del teléfono en T5.

## Riesgos

| Riesgo | Probabilidad | Mitigación |
| --- | --- | --- |
| Una ruta queda abierta al empleado o a otro rol al quitar el control único del router | Media | Prueba de todas las rutas con todos los roles, que falla ante una ruta sin clasificar |
| Un empleado desactivado conserva acceso | Media | Control en todo token de `EMPLEADO`, cierre de sesiones en la misma transacción y prueba de ingreso simultáneo |
| Fuga entre negocios en la API de empleados | Baja | Búsqueda por id, negocio y rol a la vez; pruebas con dos negocios |
| La migración falla con datos existentes | Baja | Las restricciones nuevas admiten todas las filas que admitían las anteriores; se prueba desde cero y sobre la semilla |
| El empleado deduce la recaudación sumando reservas | Alta | Aceptado: necesita los importes para cobrar. Se documenta que ocultar estadísticas no es confidencialidad |
| El dueño no encuentra la seña, el tema o Mercado Pago en su lugar nuevo | Media | Textos actualizados; la vuelta de Mercado Pago abre "Configuración" en esa sección |
| Regresión del panel al mover secciones | Media | T4a y T4b solo mueven, y T4c y T4d cambian la presentación, sin tocar reglas; recorrido completo del dueño en el navegador |
| Un empleado olvida la contraseña y no puede recuperarla | Media | Aceptado (P4); se resuelve en `recuperacion-contrasena` |

## Plan de reversa

**Frontend y permisos (T2, T4, T5 y T6).** Se revierten los commits; no hay datos que deshacer.

**Base de datos (T1).** El valor `EMPLEADO` **no se puede quitar** del enum sin recrear el tipo. Queda sin uso y no molesta. Lo que importa es el orden, porque el cliente Prisma anterior falla al leer una fila con ese rol:

1. Respaldar la base.
2. Detener el backend y revocar todas las sesiones de los empleados.
3. Reemplazar su contraseña por un valor inutilizable. Sin este paso, una cuenta desactivada volvería a entrar como cliente.
4. Convertirlos a `JUGADOR`, sin negocio y con `activo` verdadero. Conserva sus reservas y bloqueos; no se pueden borrar.
5. Restaurar las restricciones anteriores y quitar `activo` y su `CHECK`.
6. Desplegar el código anterior.

Los pasos 2 a 5 van en un script de `backend/prisma/reversas/`, probado en T1 contra la base descartable. Volver a aplicar el cambio funciona gracias a `IF NOT EXISTS`, pero los empleados convertidos no recuperan su rol solos.

## Dependencias

- P1 a P4, resueltas (ver "Decisiones resueltas").
- Respaldo y autorización expresa del usuario antes de migrar la base de desarrollo.
- `reservas_prueba` (puerto 5434) para las pruebas con base.
- Ninguna librería nueva.

## Criterios de éxito

- [ ] La prueba de roles por ruta coincide con la matriz para los cuatro roles y sin token, y falla si se agrega una ruta sin clasificar.
- [ ] La base acepta varios empleados por negocio y rechaza un segundo dueño, un empleado sin negocio y una cuenta inactiva que no sea de empleado.
- [ ] Las migraciones corren desde cero y sobre la semilla sin deriva, y la reversa deja la base utilizable por el código anterior.
- [ ] Un empleado desactivado recibe 401 en su siguiente pedido, también en las rutas de cuenta propia, y no puede renovar ni ingresar. Reactivado, vuelve a ingresar.
- [ ] El dueño de A recibe el mismo 404 para un empleado de B que para uno inexistente.
- [ ] Crear un empleado con un correo registrado responde 409 y no modifica esa cuenta.
- [ ] El empleado carga, cancela, bloquea, cobra en el lugar y edita una cancha sin ningún 403 en la consola del navegador.
- [ ] El empleado no ve "Estadísticas", tarjetas de resumen, "Configuración" ni "Reembolsar", y sí ve "Devolución pendiente".
- [ ] El dueño hace desde "Configuración" todo lo que hacía en "Canchas" y en "Mercado Pago", y al volver de Mercado Pago llega a esa sección.
- [ ] Ninguna carga del personal del negocio muestra teléfono ni contacto, y su respuesta de API no incluye el teléfono.
- [ ] El recorrido del cliente y el del invitado no cambian.
- [ ] `tsc`, la suite completa del backend, el lint, el build y las verificaciones de paleta, contraste y temas terminan sin errores.
- [ ] Las pantallas nuevas se usan sin desborde a 320, 360, 768 y 1400 px y en los cinco temas.

## Qué está verificado y qué no

**Verificado leyendo el código:** las 28 rutas del dueño y quién las llama, que cancelar no devuelve dinero, las dos restricciones de la base, la ausencia de consultas que supongan una sola cuenta por negocio, y el recorrido de ingreso, renovación y token.

**Sin verificar:** el reemplazo de las restricciones y el valor nuevo del enum en ejecución (T1), el ancho de la barra de pestañas en el celular (T4), y Firefox, lector de pantalla y teléfono real. De los requisitos largos de las specs, varios se identificaron por título y búsquedas, no por lectura completa.
