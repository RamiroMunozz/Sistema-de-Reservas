# Exploración: `configuracion-y-empleados`

Estado del código en `desarrollo` (`f811279`), leído el 2026-12-23. No se ejecutaron pruebas, compilaciones ni consultas a bases de datos. Las rutas de archivo del backend parten de `backend/src/` y las del frontend de `frontend/src/`, salvo indicación.

## 1. Rutas que hoy exigen `DUENO`

Son 28. `soloDueno` (`middlewares/negocio.ts:9-27`) exige el rol y toma el negocio del token. "Personal" significa dueño o empleado.

| Ruta | Quién la llama | Clase |
| --- | --- | --- |
| `POST /admin/courts` | `AdminDashboard:937` | Personal |
| `PATCH /admin/courts/:id` | `AdminDashboard:984` y `:1001` | Personal |
| `PUT /admin/courts/:id/horarios` | `EditorHorarios:281` | Personal |
| `GET /admin/complexes` | `AdminDashboard:580` y `:1012` | Personal |
| `GET /admin/negocio` | `api/negocios.ts:21`, desde `NegocioContext:163` (nombre y tema de la barra) | Personal |
| `PATCH /admin/negocio` | `api/negocios.ts:29` | Solo dueño |
| `PATCH /admin/tema` | `api/negocios.ts:37` | Solo dueño |
| `GET` y `PATCH /admin/complexes/:id/deposit-percent` | `AdminDashboard:674-676` y `:725` | Solo dueño |
| `GET` y `PATCH /admin/politica-cobro` | `SeccionPoliticaCobro:73` y `:129` | Solo dueño |
| `GET /admin/metrics` | `EstadisticasDelPeriodo:52` | Solo dueño |
| `GET /admin/recaudacion` | `EstadisticasDelPeriodo:53` y `TableroEstadisticas:52` | Solo dueño |
| `GET /admin/ocupacion` | `TableroEstadisticas:54` | Solo dueño |
| `POST /bookings/admin/bloqueos/vista-previa` y `POST /bookings/admin/bloqueos` | `BarraBloqueo:109` y `:139` | Personal |
| `DELETE /bookings/admin/bloqueos/:id` y `.../:id/serie` | `AdminDashboard:874` | Personal |
| `GET /bookings/admin/daily` y `GET /bookings/admin/all` | `AdminDashboard:608` y `:642` | Personal |
| `PATCH /bookings/admin/:id/status` | `AdminDashboard:850` y `:1054` | Personal |
| `POST /bookings/admin/create` | `AdminDashboard:904` | Personal |
| `PUT` y `DELETE /bookings/admin/:id/cobro` | `AdminDashboard:811` y `:822` | Personal |
| `POST /payments/admin/payments/:paymentId/refund` | `AdminDashboard:763` | Solo dueño |
| `GET` y `DELETE /negocio/mercadopago` | `SeccionMercadoPago:50` y `:120`; el `GET`, también en `SeccionPoliticaCobro:103` | Solo dueño |
| `POST /negocio/mercadopago/conectar` | `SeccionMercadoPago:98` | Solo dueño |

Definiciones: `modules/admin/admin.routes.ts:11-26` (un solo `router.use(soloDueno)` para las 14 rutas), `modules/bookings/booking.routes.ts:13-22`, `modules/payments/payments.routes.ts:17-21` y `modules/mercadopago/mercadoPago.routes.ts:9-12`.

Las rutas de cuenta propia solo usan `authenticate` y aceptan cualquier rol: `/perfil`, `POST /bookings`, `GET /bookings/my-bookings`, `PATCH /bookings/:id/cancel` y `POST /payments/create-preference`. `/plataforma` exige `SUPER_ADMIN`.

### Pedidos que darían 403 en la pantalla de un empleado

- El porcentaje de seña se pide al montar el panel, en cualquier pestaña (`AdminDashboard:670-699`).
- Las tarjetas de resumen de la grilla (`AdminDashboard:1397-1404`) y del historial (`:1809-1818`).
- "Canchas" monta los datos del negocio, la política de cobro (que consulta además Mercado Pago) y el tema (`AdminDashboard:1277-1287`).
- Las pestañas "Estadísticas" y "Mercado Pago". `/admin?mercadopago=...` abre esta última (`AdminDashboard:404-413`).
- El botón "Reembolsar" de `ListaPagos` (`AdminDashboard:382-392`).

## 2. Cancelar no devuelve dinero

`PATCH /bookings/admin/:id/status` no dispara reembolsos. `booking.service.ts:360-409` llama a `cancelarEnTransaccion` (`cancelacionReserva.ts:14-23`), que marca el pago válido como `OWNER_DISCRETION` y cancela. Después del commit, `invalidarLinkDePago` (`linkDePago.ts:25-42`) vence el link en Mercado Pago con el token del negocio; tampoco mueve dinero. `registrarCobroEnLugar` (`booking.service.ts:417-468`) hace lo mismo con el link. La única devolución es `reembolsarPago` (`payment.service.ts:232`).

Un empleado puede cancelar una reserva pagada. La devolución queda pendiente para el dueño.

## 3. Lugares que dependen de `DUENO` o de que el usuario del panel sea el dueño

**Backend**

- `core/config/security.ts:9-25` y `:70-83`: rol, forma del token y armado de la carga. Solo `DUENO` lleva `negocioId`.
- `modules/bookings/vistaAdmin.ts:15-21` y `:91-122`: la vista entrega `user` con teléfono y sin indicar si es personal.
- `modules/bookings/bloqueo.service.ts:113`, `:128` y `:160`: los logs dicen "El dueño <id>".
- `modules/bookings/booking.service.ts:511-552`: una carga manual guarda como `userId` a quien la hace. Por eso aparece en "Mis reservas" de esa persona (`:205-216`), que puede cancelarla allí, y cuenta para su propio tope (`bloqueoCancha.ts:81-96`). Hoy ya ocurre con el dueño.
- Liberar un bloqueo filtra por negocio y no por creador: cualquier persona del negocio puede hacerlo.
- La regla `"DUENO"` de `anticipacion.ts:4` depende de la ruta y no del rol.

**Frontend**

- `App.tsx:52`, `ProtectedRoute.tsx:8` y `:30`, `api/sesion.ts:24` (una sesión con un rol desconocido se descarta), `types/index.ts:328`, `NegocioContext.tsx:160` y `:239`, `negocioActual.ts:62` y `:80`, `opcionesNavegacion.ts:20` y `tema.ts:181`.
- `frontend/index.html:35` (script que pinta el tema antes de cargar) y `frontend/scripts/coherencia-temas.mjs:142`. **El plan no los menciona.**
- `contactoDeReserva` (`AdminDashboard:215-232`) oculta el teléfono solo si la reserva es del usuario actual: el empleado vería el del dueño, y el dueño el del empleado, como si fueran clientes.
- El selector de complejo (`AdminDashboard:1626-1647`) lo comparten el alta de cancha y la seña (`:1658-1700`): al mover la seña, "Configuración" necesita el suyo.
- `SeccionPoliticaCobro:32` dice "El porcentaje se ajusta en la pestaña Canchas".
- Ninguna pantalla muestra hoy el nombre del rol.

## 4. Base de datos

- `users_negocio_segun_rol` es `CHECK ((role = 'DUENO') = (negocio_id IS NOT NULL))` (`20261125120100_roles_negocio:18-20`). Rechaza un empleado con negocio.
- `users_un_dueno_por_negocio` es `EXCLUDE USING btree (negocio_id WITH =) WHERE (negocio_id IS NOT NULL)` (`20261125120000_negocios:70-72`). Pese a su nombre, impide **cualquier** segunda cuenta en el negocio.
- La relación inversa `Negocio.usuarios` (`schema.prisma:145`) no se usa en `backend/src`: las consultas de usuarios son por correo o por id. Nada supone allí una sola cuenta por negocio.
- `bookings_bloqueo_coherente` solo exige que el bloqueo tenga usuario: sirve para el empleado sin cambios.
- `Booking.user` es `Restrict`: una cuenta con reservas no se puede borrar.
- Pruebas que cubren las restricciones: `migracionNegocios.test.ts:195-204` y `migracionConexionMercadoPago.test.ts:184-192`.

## 5. Efecto de desactivar una cuenta

| Punto | Hoy | Hace falta |
| --- | --- | --- |
| Ingreso | `auth.service.ts:84-123` compara la contraseña y bloquea la fila del usuario, pero de ella solo relee el hash (`bloqueoUsuario.ts`) | Leer `activo` bajo ese mismo bloqueo |
| Renovación | `sesion.service.ts:165-303` lee al usuario dentro de la rotación (`:196-205`) | Rechazar con 401 si está inactivo |
| Sesiones abiertas | Solo existe `cerrarDemas` (`:142-163`), que exige conservar una | Un cierre de todas, en la misma transacción |
| Token de acceso ya emitido | `authenticate` no consulta la base; el token vale hasta 15 minutos | Consultar `activo` en cada pedido del empleado |

**Hueco del plan.** Prevé la consulta solo en la cadena del personal. Así, un empleado desactivado conservaría hasta 15 minutos el acceso a las rutas de cuenta propia, incluida la cancelación de los turnos que él cargó. La consulta tiene que alcanzar a todo token de `EMPLEADO`.

**Código de respuesta.** El cliente renueva y, si la renovación se rechaza, cierra la sesión solo ante un 401. Con 403 el empleado quedaría dentro de un panel que no responde.

**¿Inactivas solo las cuentas de empleado?** Sí. Desactivar al dueño dejaría al negocio sin acceso, y desactivar a un cliente es una decisión de plataforma, porque su cuenta es global. Conviene garantizarlo en la base con un `CHECK`.

## 6. Datos que el empleado seguiría viendo

- `GET /admin/complexes` incluye `depositPercent`. No es reservado: la página pública también lo muestra.
- `GET /bookings/admin/all` trae los importes de cada reserva. Quien sume las filas obtiene la recaudación: ocultar "Estadísticas" ordena la pantalla, pero no la vuelve confidencial.

## 7. Specs y documentos

Próximos ID libres: AUT-039, ADM-066, NEG-035, RES-049, CAN-024 y PAG-033.

Desactualizados respecto de este cambio: `docs/producto/vision.md:41` ("Sin empleados por ahora"), `docs/producto/glosario.md:63`, `AGENTS.md:33`, el ADR 0002 (línea 37) y `openspec/specs/negocios/spec.md:1158` (cita `panel-super-admin` como N.º 21; ahora es el 22). La hoja de ruta reserva AUT-039 para `recuperacion-contrasena`: ese número lo toma este cambio.

## 8. Sin verificar

- El comportamiento de Prisma 5.22 y PostgreSQL al reemplazar la restricción `EXCLUDE` y al agregar el valor al enum: se comprueba en T1 contra la base descartable.
- El ancho de la barra de pestañas a 320 y 360 px con el nombre "Configuración".
- Los datos actuales de la base de desarrollo.
