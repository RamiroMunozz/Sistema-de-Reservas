# Exploración: panel-super-admin (N.º 22)

Fecha: 2026-12-25. Base: `desarrollo` en e8df603. Reemplaza por completo la exploración del 2026-12-23. Solo lectura: no se ejecutó código, pruebas ni bases; no se leyó ningún `.env`. Sin índice CodeGraph. Prefijos: `B/` = `backend/src/`, `F/` = `frontend/src/`.

### 1. Alcance decidido
1. Pantalla `/plataforma`, solo `SUPER_ADMIN`, destino al ingresar. Lista con buscador: nombre, dirección, estado, alta, contacto del dueño, cantidad de canchas y de próximas reservas, Mercado Pago conectado sí o no. Sin datos de clientes ni importes.
2. Alta de negocio con su dueño, teléfono obligatorio.
3. Suspender y reactivar: frena lo nuevo y respeta lo reservado; los pagos en curso se registran aunque haya que renovar el token; el dueño entra con un aviso y atiende, cancela o devuelve, sin cargar nada nuevo.
4. Editar nombre y dirección desde la plataforma.
5. Restablecer la contraseña del dueño (provisoria; cierra sus sesiones).
6. Cambiar el dueño.
7. Eliminar un negocio.

Propuesto y no objetado: los empleados de un negocio suspendido tienen el mismo límite que el dueño; una `PENDING` puede pagarse hasta vencer (15 minutos).

### 2. Estado actual

**Plataforma.** Una sola ruta: `POST /api/v1/plataforma/negocios` (`B/modules/negocios/plataforma.routes.ts:10-12`, montaje `B/app.ts:46`), con `authenticate` y `requireRole(["SUPER_ADMIN"])` sobre todo el router, sin limitador. No hay GET, PATCH ni DELETE. El `SUPER_ADMIN` solo nace de la semilla con contraseña fija de desarrollo (`backend/prisma/seed.ts:33-60`).

**Alta.** `NegocioService.crearConDueno` (`B/modules/negocios/negocio.service.ts:148-199`), transacción bajo `conBloqueoDeSlugs`; responde negocio (con `activo`) y dueño sin teléfono.

**Modelo.** `Negocio` (`backend/prisma/schema.prisma:151-171`): `nombre`, `slug` único `VarChar(40)`, `activo`, `politicaCobro`, `tema`, `createdAt`. Sin fecha de suspensión ni de eliminación. Ningún código de producción escribe `activo`: hoy solo se suspende a mano en la base.

**Cuentas.** `authenticate` (`B/core/middlewares/auth.ts:28-43`) consulta la base solo para `EMPLEADO` (`B/modules/auth/estadoEmpleado.ts:8-21`); dueño, jugador y plataforma se confían al token de 15 minutos (`B/core/config/security.ts:66-71`). El token no lleva id de sesión ni versión.

**Efectos de `activo = false` hoy**

| Parte | Efecto | Evidencia (`B/` salvo indicación) | Juicio |
|---|---|---|---|
| Página pública, catálogo, disponibilidad, `GET /negocios/:slug`, alias | 404 genérico | `modules/negocios/negocio.service.ts:139-146`; `core/middlewares/negocio.ts:59-84` | Correcto |
| Reserva de invitado nueva | 404 | resolutor | Correcto |
| Reserva con cuenta nueva | 400 "La cancha no existe." | `modules/bookings/booking.service.ts:94-119` | Correcto (se lee fuera del bloqueo: una solicitud en curso puede colarse) |
| Carga manual del personal | 400 "La cancha no existe." | `booking.service.ts:521-527` | Bloquea, con mensaje engañoso |
| Bloqueos, canchas, horarios, cobro, estados, métricas, política, seña, tema, nombre, empleados | Todo operativo | `modules/admin/admin.routes.ts:13-35`; `modules/bookings/booking.routes.ts:13-22` | Hueco (W7) |
| Ingreso y renovación del personal | Permitidos | `modules/auth/auth.service.ts:84-127`; `sesion.service.ts:227-230` | Compatible con la decisión (AUT-017) |
| Aviso al dueño | No existe; `GET /admin/negocio` no informa el estado | `negocio.service.ts:37-60` | Falta |
| "Mis reservas" y cancelación del jugador | Funcionan; el enlace al negocio da 404 | `booking.service.ts:205-280`; `F/pages/MyBookingsPage.tsx:279` | Correcto |
| Invitado: consulta y cancelación | Funcionan; la barra muestra la marca | `modules/public/reservaInvitado.service.ts:151-195`; `F/pages/ReservaInvitadoPage.tsx:199-219` | Correcto |
| Invitado: reintentar pago; jugador: link de una `PENDING` | Permitidos | `reservaInvitado.service.ts:198-259`; `modules/payments/payment.service.ts:139-226` | Coincide con lo aceptado |
| Webhook | Registra mientras el token no necesite renovarse; si hay que renovar, responde 200 con aviso y NO registra | `payment.service.ts:395-431`; `modules/mercadopago/conexionMercadoPago.service.ts:351-359` | Contradice la decisión |
| Reembolso | Igual: 503 cuando toca renovar | `payment.service.ts:232-300` | Contradice la decisión |
| Conectar Mercado Pago y callback | 403 o no guarda | `oauthMercadoPago.service.ts:48-50,153-158`; `conexionMercadoPago.service.ts:198-205` | Correcto |
| Desconectar Mercado Pago | Permitido | `conexionMercadoPago.service.ts:252-270` | Aceptable |
| Barrido de vencidas | Corre igual | `bookings/barridoVencidas.ts:14-33` | Correcto |
| Slug y alias | Siguen reservados | `negocios/direcciones.ts:52-63` | Correcto |

**Desfases del alta vigentes** (`B/modules/negocios/negocio.dto.ts`)
- `phone` opcional, máximo 30, sin normalizar; admite vacío (l.71). Contradice AUT-033.
- `firstName` y `lastName` validan el largo antes de recortar (l.61-70): dos espacios pasan y se guarda vacío.
- Correo sin máximo (l.55-59; columna `VarChar(255)`, 500 inferido) y recorte posterior a `.email()`.
- Resueltos: el recorte del nombre del negocio (l.29-33) y la constante duplicada de correo en uso (`negocio.service.ts:6`).
- Arreglo: usar `registerSchema` para el dueño, como `altaEmpleadoSchema` (`modules/empleados/empleados.dto.ts:21`). NEG-007 documenta las laxitudes como intencionales: modificarlo. `altaNegocio.test.ts`, `concurrenciaSlugs.test.ts:94` y `temaNegocio.test.ts:94-100` mandan altas sin teléfono.

### 3. Suspensión: matriz ruta por ruta (dueño y empleado; los permisos de AUT-040 se siguen aplicando)

| Ruta (`/api/v1`) | Suspendido | Motivo |
|---|---|---|
| `GET /admin/complexes`, `GET /admin/negocio` (suma `suspendido`) | Permitido | Atender; aviso |
| `GET /bookings/admin/daily`, `GET /bookings/admin/all` | Permitido | Atender |
| `PATCH /bookings/admin/:id/status` | Permitido | Cancelar, marcar jugado, confirmar lo existente |
| `PUT` y `DELETE /bookings/admin/:id/cobro` | Permitido | Cobrar lo ya reservado |
| `POST /payments/admin/payments/:paymentId/refund` | Permitido | Devolver |
| `DELETE /bookings/admin/bloqueos/:id` y `/:id/serie` | Permitido | No carga nada |
| `GET /admin/metrics`, `/recaudacion`, `/ocupacion`, `/politica-cobro`, `/complexes/:id/deposit-percent`, `/empleados`, `GET /negocio/mercadopago` | Permitido | Lectura |
| `PATCH`, `PUT` y `DELETE /admin/empleados/:id` | Permitido | Seguridad del personal |
| `DELETE /negocio/mercadopago` | Permitido (supuesto) | No es cargar; advertir que impide devolver |
| `/perfil`, renovación, ingreso | Permitido | Cuenta propia |
| `POST /bookings/admin/create` | Bloqueado | Turno nuevo |
| `POST /bookings/admin/bloqueos` y `/vista-previa` | Bloqueado | Carga nueva |
| `POST /admin/courts`, `PATCH /admin/courts/:id`, `PUT /admin/courts/:id/horarios` | Bloqueado | Configuración de venta |
| `PATCH /admin/negocio`, `/tema`, `/politica-cobro`, `/complexes/:id/deposit-percent` | Bloqueado | Configuración |
| `POST /admin/empleados` | Bloqueado | Alta nueva |
| `POST /negocio/mercadopago/conectar` | Bloqueado (ya responde 403) | NEG-022 |

Las rutas de jugador y de invitado no cambian.

**Dónde aplicarlo una sola vez.** `authenticate` hace una única lectura para el personal (generaliza `permisosDelEmpleado`: rol, negocio, activo, permisos y `negocio.activo`) y deja `req.negocioSuspendido`. Un middleware `exigirNegocioActivo` se declara en las rutas bloqueadas, igual que `conPermiso`, con orden 401, 403 por rol, 403 por acceso, 403 por suspensión y validación. `matrizDePermisos.test.ts` suma la columna "suspendido" y obliga a clasificar cada ruta nueva.

Respuesta: 403 con texto propio ("El negocio está suspendido..."). No usar 401: `F/api/axios.ts:32-62` renovaría o cerraría la sesión. Un texto distinto de `MENSAJE_SIN_PERMISOS` no dispara `F/api/faltaDePermiso.ts`; conviene un aviso análogo que recargue el negocio.

Alternativas descartadas: validar en cada servicio (repetido y fácil de olvidar); middleware global por método (bloquearía cancelar y cobrar).

**Renovación de Mercado Pago:** quitar `conexionMercadoPago.service.ts:351-359`. No habilita cobros nuevos: las reservas filtran `negocio.activo` antes de pedir el cliente. NEG-022 pasa a "no conecta". Extender `conexionMercadoPago.test.ts` y `concurrenciaRenovacionMercadoPago.test.ts`.

**Frontend:** `NegocioContext` ya consulta `/admin/negocio` para el personal (`F/context/NegocioContext.tsx:160-179`): aviso fijo en el panel y acciones ocultas. "Turnos Disponibles" del suspendido lleva a un 404 (`F/utils/negocioActual.ts:73-86`): llevarlo al panel o aceptarlo.

### 4. Restablecer la contraseña del dueño
Reutilizable: `contrasenaSchema`, `hashPassword` fuera de la transacción, `bloquearUsuario` (`B/modules/auth/bloqueoUsuario.ts:12-23`), `SesionService.cerrarTodas` (`sesion.service.ts:169-178`), `OPCIONES_DE_TRANSACCION` y registro sin valores. De la edición de empleados (`empleados.service.ts:142-186`), el patrón.

Orden: buscar al dueño por `{ negocioId, role: "DUENO" }` (nunca por un id de usuario del cliente), hash, y en transacción: fila de `users` `FOR NO KEY UPDATE` (no cambia el correo), `update` repitiendo negocio y rol, y filas de sesiones. El ingreso simultáneo ya compara el hash bajo el bloqueo (`auth.service.ts:103-107`) y el cambio propio también (`modules/perfil/cambioContrasena.service.ts:53-55`).

Ventana: un token ya emitido vale hasta 15 minutos. Consultar al dueño en la base por pedido NO la cierra (el rol no cambia); cerrarla exige una columna nueva (marca de invalidación comparada con `iat`). Se recomienda aceptar la ventana, igual que con empleados (NEG-039).

**Consultar al dueño en la base por pedido sí se justifica**, por el cambio de dueño y la eliminación: sin eso, el dueño retirado conserva 15 minutos de acceso total y puede crear un empleado con todos los accesos (una puerta trasera que sobrevive al cambio). Costo: una lectura por clave primaria en cada pedido del dueño, la misma que ya paga el empleado, y trae la suspensión sin costo extra. Alcance: `auth.ts`, `estadoEmpleado.ts`, AUT-039 ("otros roles sin cambios") y muchas pruebas que usan tokens de dueño con ids al azar o Prisma simulado (`depositPercent`, `concurrenciaReservas`, `matrizDePermisos`, entre otras): hará falta un ayudante que cree o simule la cuenta.

### 5. Cambiar el dueño

**Restricciones**
- `users_un_dueno_por_negocio`: EXCLUDE parcial no diferible (`20261225120100_empleados_y_cuenta_activa/migration.sql:10-13`). Primero sale el anterior y después entra el nuevo, en la misma transacción. Su violación es 23P01, no `P2002`.
- `users_negocio_segun_rol`: tienen negocio `DUENO` y `EMPLEADO`, y solo ellos.
- `users_inactivo_solo_empleado`, `users_permisos_solo_empleado` y `users_eliminado_solo_empleado_inactivo` (`20261226120000_permisos_y_eliminacion/migration.sql:17-23`): promover un empleado exige `permisos = []`, activo y sin eliminar.
- `bookings_titular_valido` y `bookings_bloqueo_coherente` exigen `user_id` en cargas y bloqueos, pero no que sea del dueño.
- `bookings.user_id` es `Restrict`: una cuenta con reservas no se borra.

**Datos a nombre del anterior:** las cargas manuales (`booking.service.ts:537`) y los bloqueos (`bloqueo.service.ts:332`) guardan su `userId`. Si la cuenta queda como `JUGADOR`, las cargas aparecen en sus "Mis reservas" y puede cancelarlas (`booking.service.ts:218-280`), y su teléfono pasa a mostrarse como contacto de cliente (`bookings/vistaAdmin.ts:104-115`). Reasignar el `userId` no distingue con certeza una carga manual de una reserva propia del dueño como jugador cuando la política es "en el lugar".

Mercado Pago pertenece al negocio: la conexión sigue apuntando a la cuenta del anterior hasta que el nuevo reconecte; los reembolsos de pagos viejos dependen de la cuenta que los cobró.

| Opción | Ventajas | Costos | Esfuerzo |
|---|---|---|---|
| A. Editar datos de la misma cuenta | Sin restricciones en juego | El historial pasa a llevar el nombre nuevo; la persona nueva hereda las reservas personales de la anterior en otros negocios (fuga) | Bajo |
| B. Cuenta nueva y retiro de la anterior como empleado eliminado (`EMPLEADO`, inactivo, `eliminado_en`, correo anónimo, contraseña `'!'`, sin teléfono) | Sin migración; cargas y bloqueos conservan su nombre; libera el correo; nada aparece en ningún "Mis reservas" | El anterior pierde toda la cuenta, también como cliente en otros negocios | Medio |
| C. Promover un empleado activo (retirando al anterior como en B) | Caso frecuente (un encargado); conserva su correo y contraseña | Pasa de accesos parciales a acceso total | Bajo sobre B |
| D. Convertir al anterior en jugador | Conserva su cuenta de cliente | Exige reasignar cargas y bloqueos, con ambigüedad | Alto |

**Recomendación:** B y C como las dos formas de elegir al nuevo. A no hace falta: los datos se corrigen en "Mi Perfil" y la contraseña se restablece.

Transacción: hash fuera; fila del dueño anterior `FOR UPDATE` (cambia el correo); fila del empleado a promover `FOR UPDATE`; retirar al anterior; crear o promover; cerrar las sesiones de ambos. Un correo de una cuenta existente responde 409: nunca se convierte una cuenta ajena. Los empleados no cambian. Se permite sobre un negocio suspendido.

### 6. Eliminar un negocio

| Tabla | Relación | `onDelete` | Al eliminar |
|---|---|---|---|
| `users` (dueño y empleados) | `negocio_id` | Restrict | Impide el borrado físico; además sus reservas los retienen |
| `complexes` | `negocio_id` | Restrict | Bloquea el borrado directo |
| `courts` | `complex_id` | Cascade | Retenidas por `bookings` (Restrict) |
| `court_schedules` | `court_id` | Cascade | Sin efecto propio |
| `bookings` (incluye bloqueos) | `negocio_id`, `court_id`, `user_id` | Restrict | Historial de jugadores e invitados |
| `booking_payments` | `booking_id` | Restrict | Registro de dinero |
| `conexiones_mercadopago` | `negocio_id` | Cascade | Tokens |
| `estados_oauth_mercadopago` | `negocio_id` | Cascade | Flujos OAuth pendientes |
| `negocio_direcciones_anteriores` | `negocio_id` | Cascade | Alias |
| `sesiones_usuario`, `tokens_refresco` | usuario | Cascade | Sesiones |

**Qué se rompe:** con borrado físico, los jugadores pierden historial y comprobante de pago, el enlace de invitado muere, un webhook posterior no encuentra negocio ni reserva y el cobro no queda registrado, y no se puede devolver. Con cualquier opción, al borrarse los tokens ya no hay reembolsos por el sistema y un webhook tardío responde 200 con "revisión manual" (`payment.service.ts:426-429`).

| Opción | Ventajas | Costos | Esfuerzo |
|---|---|---|---|
| 1. Borrado físico | No quedan filas | Destruye historial y pagos; hay que borrar en orden y resolver cuentas retenidas por reservas en otros negocios | Medio, riesgo alto |
| 2. Eliminación lógica: marca, personal anonimizado, conexión y alias borrados, slug liberado | Conserva historial y dinero; un solo camino; reutiliza el retiro de cuentas | Migración chica; todas las consultas de plataforma la excluyen | Medio |
| 3. Física solo si nunca tuvo reservas; si no, lógica | Limpia las altas por error | Dos caminos y dos juegos de pruebas | Medio-alto |

**Recomendación: opción 2.**
- Migración: `negocios.eliminado_en TIMESTAMPTZ NULL` y `CHECK (eliminado_en IS NULL OR NOT activo)`.
- Slug: reemplazarlo por un valor imposible de pedir de hasta 40 caracteres (por ejemplo `~` más el UUID sin guiones; `negocios.slug` no tiene `CHECK` de formato) y borrar los alias, bajo `conBloqueoDeSlugs`.
- Personal: dueño y empleados quedan como empleado eliminado (el mismo estado de la sección 5), conservando `negocio_id`; se cierran sus sesiones.
- Se borran la conexión, los `state` y los bloqueos futuros. Complejos, canchas, reservas y pagos quedan.
- Orden de bloqueos: `(5, 0)`, `(3, negocio)`, fila del negocio, filas de usuarios, sesiones.
- "Mis reservas" y la vista de invitado no deberían enlazar a un negocio eliminado.

**Condiciones previas** (si no se cumplen, 409 con el motivo y la cantidad, sin datos de clientes): suspendido antes; sin reservas futuras `PENDING` vigentes o `CONFIRMED` (`filtroReservaFutura`, `bookings/filtrosReserva.ts:62-66`); sin devoluciones obligatorias pendientes (`derivarReembolsoPendiente` = `REQUIRED`, `bookings/estadoSena.ts:58-72`); confirmación escribiendo el nombre exacto, validada en el servidor. La plataforma no puede cancelar reservas: si el dueño no responde, se le cambia el dueño o se espera a que pasen.

### 7. Lista, edición y rutas nuevas
- `GET /plataforma/negocios`: sin paginación (ningún listado la tiene), búsqueda en el cliente. Próximas reservas: `groupBy` por negocio con `filtroReservaFutura`. Canchas: activas (supuesto). Mercado Pago: método en lote en `conexionMercadoPago.service.ts`, único lector de la tabla (`schema.prisma:190`). Nunca jugadores, invitados, importes, pagos, tokens ni `mpUserId`.
- `PATCH /plataforma/negocios/:id`: reutiliza tal cual `editarDelDueno(idNegocio, dto)` (`negocio.service.ts:70-135`) y `edicionNegocioSchema`, con alias, tope de 5 y 409.
- Además: `PATCH .../:id/estado`, `PUT .../:id/dueno/contrasena`, `PUT .../:id/dueno` y `DELETE .../:id`; para promover, la lista de empleados activos del negocio (nombre y correo).
- Todas heredan el control de rol del router y deben sumarse a la matriz. Registro `[PLATAFORMA]` con ids y campos, sin valores.

**Frontend:** `F/App.tsx:26-61` (ruta con `ProtectedRoute roles={["SUPER_ADMIN"]}`), `F/pages/LoginPage.tsx:36` y `F/utils/ingreso.ts` (destino por rol), `F/utils/opcionesNavegacion.ts:19`, `F/components/Navbar.tsx`, `F/utils/negocioActual.ts:27-38`, `frontend/index.html` (rutas fijas) y `frontend/scripts/coherencia-temas.mjs`. El slug `plataforma` ya está reservado (`negocios/slug.ts:15`). Reutilizable: `VentanaDialogo` y el patrón de `SeccionEmpleados` y `FormularioEmpleado`.

### 8. Requisitos y documentos
IDs libres: NEG desde 041, ADM desde 069, RES desde 050, PAG desde 033. AUT-043 en adelante está reservado para `recuperacion-contrasena` (hoja de ruta, líneas 29 y 42): no hay choque si este cambio solo MODIFICA requisitos AUT y pone lo nuevo en NEG.

| Dominio | Cambios |
|---|---|
| negocios | Modificar NEG-001 (eliminación), 007 (operaciones de plataforma y validación), 008 (qué puede leer y hacer el `SUPER_ADMIN`), 010 (excepción de agregados), 022 (renueva), 029, 032 si cambia, 040 (cuentas retiradas); Fuera de alcance (l.1397-1402) y observación 2 (l.1409). Nuevos desde NEG-041: lista, suspender y reactivar, límites del suspendido, editar, restablecer, cambiar dueño, eliminar |
| autenticacion | Modificar AUT-039 (se confirma también al dueño) y AUT-040 (rutas nuevas y columna de suspensión). Revisar AUT-012 y AUT-014 (destino y ruta). AUT-017 no cambia |
| administracion | Modificar ADM-010, 052 (`suspendido`), 057, 059 y 067. Nuevos desde ADM-069: pantalla, alta, acciones, aviso de suspensión |
| reservas y pagos | RES-005 sin cambios. PAG-001 y PAG-017 (l.218 y 579) y RES-023 (l.1224) mencionan "inactivo con el token por renovar": modificarlos |
| documentos | hoja de ruta, `decisiones.md` (DP-16), `glosario.md`, `vision.md:18,43`, ADR 0002 (l.43), `vision-general.md:25`, skills `dominio-reservas` y `prisma-migraciones`, y la reversa en `despliegue` |

Pruebas a extender: `matrizDePermisos`, `altaNegocio`, `concurrenciaSlugs`, `temaNegocio`, `conexionMercadoPago`, `concurrenciaRenovacionMercadoPago`, `empleadoDesactivado`, `edicionNegocio`, `negociosPorSlug` y las que usan tokens de dueño. Archivos nuevos con base: registrar en `backend/tests/clasificacion/archivosConBase.ts`. Frontend sin pruebas automáticas (`calidad-ci`): guiones de navegador y `verificar:temas`.

### 9. Tramos (orden seguro; líneas totales estimadas)

| Tramo | Contenido | Líneas |
|---|---|---|
| T1 | Alta corregida (teléfono, nombres, correo) | 150-250 |
| T2 | Renovación del token en suspendidos | 80-150 |
| T3 | Confirmar al dueño en la base y adaptar pruebas | 300-450 |
| T4 | Bloqueo de rutas del suspendido, `suspendido` en la consulta y matriz | 350-500 |
| T5 | Suspender y reactivar (API) | 200-300 |
| T6 | Lista (API) | 300-400 |
| T7 | Editar y restablecer contraseña (API) | 300-400 |
| T8 | Cambiar dueño (API, concurrencia) | 400-600 |
| T9 | Migración y eliminar (API) | 500-700 |
| F1 | Ruta, navegación, destino al ingresar y lista | 350-500 |
| F2 | Alta desde la pantalla | 250-350 |
| F3 | Suspender, editar y restablecer | 300-400 |
| F4 | Cambiar dueño y eliminar | 350-450 |
| F5 | Aviso y acciones ocultas del suspendido | 250-400 |

Total: 4100 a 5900 líneas, unos 14 a 16 tramos (T8 y T9 conviene partirlos); el cambio anterior salió por encima de lo estimado. Riesgo del presupuesto de 400 líneas: alto; con `ask-on-risk` habrá que consultar antes de aplicar. T2 a T4 van antes que T5 para que suspender nunca pierda dinero ni deje acciones abiertas; cada operación de API va antes que su botón.

Alternativa: partir en dos cambios (22a: lista, alta, suspender, editar, contraseña; 22b: cambiar dueño y eliminar). Cada entrega sería más chica; como el usuario ya pidió todo, alcanza con ordenar T8, T9 y F4 al final.

### 10. Recomendación
Un único cambio con el orden anterior: lectura única del personal en `authenticate` más `exigirNegocioActivo` por ruta; cambio de dueño con retiro de la cuenta anterior; eliminación lógica con una sola migración.

### 11. Riesgos
- Eliminar y cambiar de dueño son irreversibles, y la cuenta de plataforma de la semilla tiene una contraseña conocida y sin segundo factor: cambiarla antes de publicar.
- Suspender o eliminar `principal` deja la raíz en 404 para visitantes nuevos (`F/utils/negocioActual.ts:97-98`).
- Webhook tardío tras eliminar: dinero cobrado sin registro (ventana chica).
- Carreras: una reserva ya validada puede insertarse justo después de suspender.
- Tras cambiar de dueño, Mercado Pago sigue cobrando en la cuenta del anterior hasta reconectar.
- Confirmar al dueño en la base toca muchas pruebas.
- Un suspendido sin Mercado Pago conectado no puede reconectar: no puede devolver por el sistema.

### 12. Decisiones que solo puede tomar el usuario
1. **¿Qué se conserva al eliminar un negocio?** Recomendado: ocultarlo y conservar reservas y pagos, liberar la dirección y anular las cuentas del personal. Motivo: hay clientes con turnos y dinero registrado. Consecuencia: desaparece de la plataforma, pero el cliente sigue viendo su historial; no se puede deshacer.
2. **¿Se puede eliminar un negocio con turnos por jugar o devoluciones pendientes?** Recomendado: no; primero suspender y que se atiendan o devuelvan. Motivo: después nadie puede hacerlo. Consecuencia: a veces habrá que esperar días.
3. **Al cambiar el dueño, ¿qué pasa con la cuenta del anterior?** Recomendado: darla de baja (los turnos que cargó conservan su nombre). Motivo: si queda viva, ve y puede cancelar lo que cargó. Consecuencia: pierde también su cuenta de cliente y deberá registrarse de nuevo.
4. **Al cambiar el dueño, ¿los empleados siguen?** Recomendado: sí. Motivo: el negocio sigue funcionando. Consecuencia: el dueño nuevo debe revisar la lista y dar de baja a quien no corresponda.
5. **¿El dueño suspendido puede tocar canchas, precios y configuración?** Recomendado: no. Motivo: solo debe atender lo ya reservado. Consecuencia: para cambiar algo hay que reactivarlo (la plataforma igual puede corregir nombre y dirección).

### 13. Supuestos (valor por defecto evidente)
- El nuevo dueño puede ser una cuenta nueva o un empleado activo; un correo de otra cuenta responde 409.
- El alta nueva usa las reglas del registro.
- La contraseña provisoria la escribe la plataforma, se entrega por fuera y no obliga a cambiarla; un acceso ya abierto puede durar hasta 15 minutos.
- El suspendido puede liberar bloqueos, desconectar Mercado Pago, y editar, desactivar y eliminar empleados, pero no crearlos.
- Reactivar devuelve todo, sin recrear nada.
- Sin motivo ni fecha de suspensión, sin correos, sin facturación, sin métricas económicas, sin suplantar al dueño y sin deshacer una eliminación.
- Las canchas contadas son las activas; la lista se ordena por nombre.
- Ni `principal` ni otro negocio tiene protección especial.

### 14. No verificado
Nada ejecutado (pruebas, HTTP ni base); el 500 por correo largo es inferido; soporte de conteos filtrados en Prisma 5.22 (ver con Context7 en el diseño); cantidad exacta de pruebas afectadas por confirmar al dueño; `AdminDashboard.tsx` y `Navbar.tsx` sin leer en detalle; no se releyeron enteros ADM-010, 052 y 067, AUT-012 y 014 ni PAG-001 y 017; vigencia real de los tokens de Mercado Pago.

### Listo para propuesta
Sí, tras las decisiones 1 a 3 (preguntar de a una).
