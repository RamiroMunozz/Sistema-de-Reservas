# Hoja de ruta

Cambios SDD en orden de ejecución (el 2026-12-03 se intercalaron los N.º 7 a 10 y se corrieron los siguientes; el 2026-12-11 se intercalaron los N.º 12 a 14). Cada uno se desarrolla en `openspec/changes/<cambio>/`. Estados posibles: pendiente, en curso, hecho.

| N.º | Cambio | Estado | Objetivo |
|---|---|---|---|
| 1 | `specs-base` | hecho | Documentar el comportamiento actual en `openspec/specs/` (autenticación, reservas, canchas, pagos, administración). |
| 2 | `deuda-auditoria` | hecho | Resolver la deuda de `docs/historial/auditoria-seguridad.md`: tipado de las métricas sin `any`, `\|\| true` del Dockerfile del backend, rotación de `JWT_SECRET`, 400 ante un UUID mal formado en las rutas de canchas, `PATCH` de cancha sin valores por defecto y rechazo de fechas inexistentes en las métricas. El UTC de `AdminDashboard` y el registro del `userId` ya estaban resueltos; el punto A3 (rechazo de pago) se deriva a `politica-cobro` (fila 11) y `reserva-invitado`. |
| 3 | `reserva-invitado` | hecho | Reservar sin cuenta con nombre, apellido y teléfono celular (`+54 9`, guardado en formato internacional). La reserva queda `PENDING` hasta que se pague la seña por Mercado Pago y, si no se paga en 15 minutos, pasa a `EXPIRED` y libera el turno. El invitado recibe su link privado `/reserva/<código>` antes de pagar y desde ahí consulta, reintenta el pago o cancela. Cada pago aprobado queda en `BookingPayment` con su motivo de reembolso (`AMOUNT_MISMATCH`, `SLOT_TAKEN`, `PAID_AFTER_CANCEL`, `DUPLICATE_PAYMENT`, `OWNER_DISCRETION`). El panel del canchero muestra a los invitados con enlaces `wa.me`, reembolsa por pago contra Mercado Pago (clave de idempotencia por intento) y configura el porcentaje de seña del complejo. Resuelve el punto A3 para las reservas de invitado (DP-09 a DP-14). |
| 4 | `calidad-ci-backend` | hecho | Red de seguridad antes de `multi-tenant-negocios`: pruebas del backend separadas en los proyectos de Vitest `unit` (sin base, `npm run test:unit`) y `db` (base descartable, `npm run test:db`), con una prueba de control que detecta pruebas con base fuera de la lista del proyecto `db`. Integración continua en GitHub Actions (`.github/workflows/ci.yml`, Node 24 según `.nvmrc`) que, en cada push a `desarrollo` o a mano, ejecuta `tsc` y las pruebas del backend con PostgreSQL de servicio, y el lint y el build del frontend. |
| 5 | `multi-tenant-negocios` | hecho | Introducir el negocio como unidad de aislamiento y los roles `SUPER_ADMIN`, dueño y jugador. Implementado (modelo `Negocio`, roles `JUGADOR`, `DUENO` y `SUPER_ADMIN`, pertenencia "ajeno ≡ inexistente", alta de negocio por `SUPER_ADMIN`, rutas y frontend por slug); verificado sin hallazgos críticos y archivado en `openspec/changes/archive/2026-11-25-multi-tenant-negocios/`. |
| 6 | `mercadopago-por-negocio` | hecho | Que cada negocio conecte su propia cuenta de Mercado Pago con OAuth (DP-15), sin comisión para la plataforma por ahora. Implementado (conexión cifrada, flujo OAuth, cobros y webhook con el token del negocio, pestaña del panel y retiro de `MERCADOPAGO_ACCESS_TOKEN`), probado de punta a punta con cuentas de prueba y archivado en `openspec/changes/archive/2026-12-02-mercadopago-por-negocio/`. Pendiente aceptado: el reembolso directo por API se prueba con una cuenta real antes de ofrecer el sistema. |
| 7 | `anticipacion-reserva` | hecho | Los horarios se comparan contra la hora local del negocio (antes los turnos se cerraban 3 horas antes); jugadores e invitados reservan hasta 1 hora antes y el dueño carga cualquier turno no iniciado; las métricas usan el mes local. Verificado sin hallazgos críticos y archivado en `openspec/changes/archive/2026-12-03-anticipacion-reserva/`. |
| 8 | `sesion-persistente` | hecho | Sesión con token de refresco: renovación automática, vigencia de 30 días desde el último uso y cierre de sesión revocable. Probado en el navegador, revisado y archivado en `openspec/changes/archive/2026-12-03-sesion-persistente/`. |
| 9 | `registro-jugadores` | hecho | Página y botón para crear una cuenta de jugador desde la web. El registro no se ofrece a negocios reales hasta `politica-cobro` (N.º 11). Archivado en `openspec/changes/archive/2026-12-07-registro-jugadores/`. |
| 10 | `edicion-canchas` | hecho | Editar todos los datos de una cancha desde el panel, desactivarla y reactivarla. Los horarios y la duración del turno quedan para un cambio posterior. Archivado en `openspec/changes/archive/2026-12-07-edicion-canchas/`. |
| 11 | `politica-cobro` | hecho | Política de cobro por negocio: total online, seña o pago en el lugar. Parte de la seña que ya implementa `reserva-invitado`. Implementado con pagos reales verificados y archivado en `openspec/changes/archive/2026-12-11-politica-cobro/`. |
| 12 | `panel-dueno-recaudacion` | en curso | Panel del dueño (decidido el 2026-12-11, tras `politica-cobro`). Fase 1: la grilla del día escala con muchas canchas (columnas de igual ancho, horario fijo y scroll horizontal) y un campo de fecha reutilizable con el icono del calendario visible. Fase 2: la recaudación se suma cuando entra el dinero: el pago en línea el día del pago y lo cobrado en el lugar el día en que se registra el cobro (`cobradoEnLugarEn`, sin campo nuevo); las devoluciones se restan el día de la devolución; con selector de mes y vista por día (endpoint nuevo). Fase 3: filtros por día y mes en "Todas las reservas". Modifica ADM-004, ADM-005, ADM-006, ADM-008, ADM-011, ADM-012 y ADM-013, y PAG-031. Aplicados T1, T2a1, T2a2, T2b, T3 y las fases 5b y 5c (2026-12-12): tarjetas de estadísticas del mes, del día de la grilla y del filtro de "Todas las Reservas", y "Política de cobro" solo en "Canchas" (modifica también ADM-024, ADM-032 y agrega ADM-035). Alcance ampliado el 2026-12-12 (fase 5d): pestaña "Estadísticas" primera de la barra, con un solo filtro Día o Mes, tarjetas con comparación, gráficos en SVG propio y un endpoint nuevo `GET /admin/ocupacion` (diseño hecho; specs ADM-036 a ADM-043 y tareas pendientes). |
| 13 | `horarios-por-cancha` | pendiente | El dueño elige los horarios de cada cancha (apertura, cierre y duración del turno por día de la semana). Hoy `CourtSchedule` solo lo crea el seed (08:00 a 23:00, 60 minutos) y las reservas no se validan contra él. Valida los turnos de jugador, invitado y dueño contra el horario de la cancha, y la grilla del panel y la del jugador usan los horarios reales (filas por la unión de los horarios, celdas fuera de horario atenuadas, columnas simétricas). Modifica CAN-005, RES-004 y ADM-012. Fuera de alcance: precios por franja y feriados. |
| 14 | `bloqueo-de-turnos` | pendiente | El dueño bloquea tantos turnos como quiera, para un cliente fijo o por cualquier eventualidad: estado `BLOCKED` sobre `Booking` con nota, carga en lote (rango de horas, varias canchas y fechas, repetición semanal) y liberación por turno o por serie. No suma a métricas, recaudación ni topes; el jugador lo ve como ocupado, sin la nota. Va después del N.º 13 para respetar los horarios reales. Modifica RES-016, ADM-012 y ADM-013. |
| 15 | `pagina-publica-negocio` | pendiente | Página pública por slug con la marca del negocio: el nombre del negocio en el navbar y en la página (hoy el navbar dice "ReservaCanchas" fijo), edición del nombre por el dueño y, a decidir en el diseño, edición del slug con redirección desde el anterior. Suma el filtro por día de "Mis reservas" (RES-010 y RES-021) y el campo de fecha visible en `BookingsPage.tsx`. Modifica NEG-005 a NEG-007 y ADM-009. |
| 16 | `panel-super-admin` | pendiente | Panel de la plataforma para gestionar negocios. |
| 17 | `calidad-ci` | pendiente | Pruebas del frontend y su incorporación a la integración continua creada en `calidad-ci-backend`. Va después de los N.º 12 a 15 para cubrir los componentes nuevos. |
| 18 | `despliegue` | pendiente | Definir y documentar el despliegue en producción. Incluye la rotación de `MERCADOPAGO_CLAVE_CIFRADO`, cuando haya tokens reales (derivada de `correccion-mercadopago`): el prefijo `v1` de los tokens cifrados es la versión del formato y no identifica la clave, aunque NEG-014 dice "versión de la clave". |
| 19 | `documentacion-tesis` | pendiente | Consolidar la documentación como material de la tesis. |

## Correcciones previas al N.º 9

Pendientes de revisiones y verificaciones, agrupados en tres cambios (decidido el 2026-12-03); el 2026-12-04 se separó un cuarto. No cambian la numeración de la tabla.

| Orden | Cambio | Estado | Objetivo |
|---|---|---|---|
| 1 | `correccion-sesion` | hecho | Reemplazos ante una respuesta perdida, cupo de renovaciones, purga de tokens, máximo de sesiones y cierre voluntario. |
| 2 | `correccion-pertenencia-invitado` | hecho | Campos expuestos, reservas ajenas, sondeo y cuenta regresiva del invitado, specs desactualizadas y detalles del panel. |
| 3 | `correccion-pruebas-sesion` | hecho | Pruebas faltantes, pendientes de sesión, consulta del invitado y dependencias de desarrollo. Separado del N.º 2 el 2026-12-04; archivado el 2026-12-07 en `openspec/changes/archive/2026-12-07-correccion-pruebas-sesion/`. |
| 4 | `correccion-mercadopago` | hecho | Carrera entre `desconectar` y el callback OAuth, tope de `state` y webhook ante un 404; los pagos de la cuenta anterior quedan aceptados (D9). La rotación de la clave de cifrado pasa a `despliegue`. Con exploración, propuesta, delta specs, diseño y tareas (2026-12-07). La regla del 404 se verificó contra Mercado Pago y se implementó. Archivado el 2026-12-07 en `openspec/changes/archive/2026-12-07-correccion-mercadopago/`. |

Estado de la fundación (Fase 0): estructura `openspec/`, `docs/`, skills, comandos y agentes de proyecto.

## Brechas frente a ATC (Alquila Tu Cancha)

Relevadas el 2026-12-11 en fuentes públicas de ATC (su sitio, notas de prensa y un resumen de 2025; las cifras son de fechas distintas y no se verificaron con el proveedor). ATC declara más de 1.000 clubes y 14 países, y planes desde 33 USD por mes con un mes de prueba gratis, además de una comisión por pagos en línea según su resumen.

Ventajas nuestras: reserva sin cuenta con link privado y seña, política de cobro por negocio (total, seña o en el lugar) con registro del cobro en el lugar, Mercado Pago propio de cada negocio sin comisión de la plataforma, y anti-overbooking verificado en la base (`EXCLUDE`, bloqueos por cancha y pruebas de concurrencia).

Brechas, de mayor a menor valor (candidatas a futuras entradas; las tres primeras ya están en la tabla):

1. Horarios por cancha (N.º 13) y bloqueo y turnos fijos (N.º 14).
2. Marca del negocio en el navbar y la página pública (N.º 15).
3. Precios por día de la semana y por franja horaria.
4. Empleados con roles y permisos (hoy, una cuenta de dueño por negocio).
5. WhatsApp automático (confirmaciones, recordatorios, reventa de turnos).
6. Consumos del bar, caja y stock; estadísticas y reportes más completos.
7. Torneos, clases y partidos "falta 1".
8. App o PWA para jugadores.
