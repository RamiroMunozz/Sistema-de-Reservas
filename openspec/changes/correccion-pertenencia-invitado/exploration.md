## Exploración: correccion-pertenencia-invitado

Verificado por lectura de código el 2026-12-04 en `desarrollo` (`14bc286`), sin ejecutar pruebas, comandos ni `npm audit`. No existe `.codegraph/` y no se inicializó. `B/` es `backend/src`, `F/` es `frontend/src`, `T/` es `backend/tests`, `S/` es `openspec/specs`.

### Estado actual

La pertenencia por negocio está resuelta en las rutas del dueño (`B/modules/negocios/pertenencia.ts`). Quedan respuestas sin lista blanca, dos rutas que distinguen una reserva ajena de una inexistente, defensa en profundidad pendiente, la página del invitado con sondeo y reloj frágiles, specs desactualizadas y pruebas faltantes.

### Verificación punto por punto

Las líneas estimadas incluyen código y pruebas, no los artefactos SDD.

#### Pertenencia y respuestas

| Punto | Estado | Evidencia | Corrección | Líneas |
|---|---|---|---|---|
| W6: el jugador recibe la fila completa | Vigente | `B/modules/bookings/booking.service.ts:116-131` (crear) y `:134-145` (`my-bookings`): salen `negocioId`, `accessTokenHash`, `mpPreferenceId`, `depositPaidAtCancel` | Extender `vistaJugador.ts` con `court` y `negocio`. El frontend usa `id`, horarios, `status`, `totalPrice`, `paymentMethod`, `negocio` y `court.name/sport` (`F/pages/MyBookingsPage.tsx:9-25`). RES-001 y RES-010 | 100-160 |
| `POST /bookings/admin/create` sin lista blanca | Vigente | `booking.service.ts:353-376` | Reutilizar `incluirParaVistaAdmin` y `armarVistaAdmin`; `totalPrice` pasa a número. El panel ignora el cuerpo (`F/pages/AdminDashboard.tsx:575-584`). RES-016 | 50-90 |
| S3: `update` sin negocio | Vigente | `B/modules/admin/admin.service.ts:40-43` (cancha) y `:73-77` (seña). Hoy no es explotable | Sumar el negocio al `where` y traducir el "no encontrado" de Prisma. Ajustar `T/depositPercent.test.ts:121-125`. NEG-010 no cambia | 40-70 |
| S6: el detalle público de cancha expone el complejo completo | Vigente | `B/modules/courts/court.service.ts:43-51` (`complex: true` expone `negocioId` y `depositPercent`) | Mismo `select` que el listado (`:27-35`). CAN-004 dice "complejo completo": requiere delta. No se halló consumidor en el frontend (según la observación 2 de `canchas`) | 40-60 |
| 403 frente a 404 en reservas ajenas (incluye S5) | Vigente | `B/modules/payments/payment.service.ts:79-83`; `booking.service.ts:174-178` | Buscar por id y usuario y responder 404. Delta de PAG-001, PAG-003 y RES-011. Pruebas a cambiar: `T/preferenciaPago.test.ts:131-139,364-377`, `T/validacionReservas.test.ts:439-450`, `T/cancelacionBajoBloqueo.test.ts:251-261` | 70-120 |
| W7: el dueño de un negocio inactivo sigue operando | Vigente | `B/core/middlewares/negocio.ts:9-20` no revalida `activo`. Las rutas leídas solo permiten dar de alta negocios, no desactivarlos | Diferir a `panel-super-admin` | 0 aquí (150-300 allí) |
| `resolverNegocioFijo` sin uso | Vigente | `negocio.ts:70-71`; solo lo usa `T/resolutorNegocio.test.ts:11,67-71` | Borrar función y prueba | 12-20 |

#### Página del invitado

| Punto | Estado | Evidencia | Corrección | Líneas |
|---|---|---|---|---|
| W3: el sondeo comparte límite con pagar y cancelar | Vigente | `F/pages/ReservaInvitadoPage.tsx:35,157-166` (cada 20 s, 45 consultas en 15 minutos, sin pausa); `B/core/middlewares/limitadorPublico.ts:32-34` (60) aplicado a las tres rutas en `B/modules/public/public.routes.ts:10-20`. Con una reserva ya cargada, el error del sondeo no se muestra (`:268-273`) | Limitador propio para el GET y pausa con la pestaña oculta. RES-030 | 60-100 |
| W4: cuenta regresiva con el reloj del navegador | Vigente | `ReservaInvitadoPage.tsx:101,151,168-173,376` | `segundosRestantes` en `B/modules/public/vistaPublica.ts:23-59`; el cliente calcula el plazo desde la recepción. RES-028 y RES-034 | 70-120 |
| Nuevo: "Reservar de nuevo" lleva siempre a `principal` | Vigente | `ReservaInvitadoPage.tsx:258,435` enlazan a `/`; `F/App.tsx:20` redirige a `/principal`; la vista pública no trae el slug | Sumar el slug del negocio a la vista pública y enlazar a `/<slug>` (en "Reservar de nuevo"; el caso "no encontrada" no tiene slug) | 30-50 |

#### Specs desactualizadas

| Requisito | Estado | Evidencia |
|---|---|---|
| RES-020 | Vigente | `S/reservas/spec.md:651,672` citan `GET /bookings/availability` y `POST /public/bookings`; las rutas reales son por slug (`B/modules/negocios/negocio.routes.ts:21,23`) |
| RES-030 | Vigente | `S/reservas/spec.md:1020,1024` citan `POST /api/v1/public/bookings` |
| ADM-011 | Vigente | `S/administracion/spec.md:352,365` citan `GET /courts`; el panel usa `/admin/complexes` (`AdminDashboard.tsx:337-342`) |
| CAN-014 (nuevo) | Vigente | `S/canchas/spec.md:330` cita `GET /courts` |
| PAG-024 | Vigente | `S/pagos/spec.md:737,745` dicen "por su `amount`"; `B/core/integraciones/mercadoPago.ts:204-216` reembolsa el saldo completo sin `amount` |
| Observaciones y "Fuera de alcance" | Vigentes como texto obsoleto | `reservas`: observaciones 2, 3, 4, 11 y 13 (`:1227-1229,1236,1238`) y `:1222`; `administracion`: 15, 16 (`:709-710`) y `:691`; `pagos`: `:974`. Las observaciones se editan a mano al archivar |

Esfuerzo: 60-120 líneas (son líneas muy largas).

#### Panel y menores del frontend

| Punto | Estado | Evidencia |
|---|---|---|
| "Todas las Reservas" muestra el estado en inglés | Vigente, y más amplio: todos los estados salvo `EXPIRED`, no solo `CANCELLED`. `PENDING` y `COMPLETED` además salen en verde | `AdminDashboard.tsx:1281-1290` (`ETIQUETAS_ESTADO` ya existe en `:84-90`) |
| Rótulos de reembolso a nivel de reserva | Vigente: "Reembolso pendiente" y "Reembolso a criterio" frente a ADM-017 ("Reembolso obligatorio" y "Seña sin reembolsar"). Las filas de pago ya cumplen (`:158-164`) | `:1294-1306` |
| Cancelar desde el historial solo cambia el estado local | Vigente: no usa la respuesta (faltan pagos y `refundDue` hasta recargar) y resta confirmadas aunque no lo fuera | `:657-685` |
| "Cancelar" en reservas `COMPLETED` (el backend responde 409) | Vigente | `:1363` (historial) y `:1001-1012` (grilla) |
| Comentario desactualizado | Vigente | `F/pages/BookingsPage.tsx:237` ("redirige a Mercado Pago") |

Esfuerzo: 45-80 líneas. Deltas de ADM-013 y ADM-014. Menor opcional: el tipo de estado de `MyBookingsPage.tsx:13` no incluye `EXPIRED` (hoy no alcanzable para reservas con cuenta).

#### Agregados del 2026-12-04

| Punto | Estado | Evidencia | Líneas |
|---|---|---|---|
| `orderBy` duplicado | Vigente | `B/modules/auth/sesion.service.ts:69`; `auth/limiteSesiones.ts:13-16,29-30` ya ordena | 1-2 |
| Nota de orden de bloqueos | Pendiente | `.claude/skills/dominio-reservas/SKILL.md:64`. La revisión `review-f2575ebaf3d44144` (R2-002) señaló que la nota dice que solo el ingreso toma varias sesiones, mientras la tabla indica que borrar un usuario bloquea al usuario y luego sus sesiones en cascada | 2-6 |
| Prueba `db` de espera que supera `lock_timeout` | Vigente | `sesion.service.ts:55,142`; `T/concurrenciaRenovacionSesion.test.ts` solo prueba esperas cortas. La prueba tarda más de 5 s: subir el plazo del test y el de la transacción que retiene la fila | 40-60 |
| AUT-023 "contadores separados" probado con 400 | Vigente | `T/rutasSesion.test.ts:293-300`; ya existe un ingreso correcto simulado en `:246-260` | 10-20 |
| 429 del cupo en el limitador por IP sin escenario ni prueba | Vigente | `S/autenticacion/spec.md:521` ya declara la regla, sin escenario; `B/core/middlewares/limitadorRenovacion.ts:7-16` | 25-40 |

Subtotal: 80-130.

#### Pruebas faltantes

| Prueba | Estado | Líneas |
|---|---|---|
| Barrido de vencidas con dos negocios (multi-tenant W5) | Falta: `T/barridoVencidas.test.ts` no menciona negocio | 30-50 |
| Contenido de la semilla (W5) | Falta: `T/guardaSemilla.test.ts` solo prueba la guarda | 30-50 |
| `INSERT` directo con slug repetido (W5) | No hallada en `T/migracionNegocios.test.ts` | 15-25 |
| Numeración NEG desfasada (multi-tenant W3) | Vigente en `T/migracionNegocios.test.ts:118,141,153,159,224` | 8-12 |
| Métricas con `COMPLETED` (reserva-invitado S6) | Falta en `T/metricasAdmin.test.ts` (los pagos no válidos se cubren por la consulta, `:235`) | 15-25 |
| Cambio de `depositPercent` sin efecto en reservas previas | Falta | 20-35 |
| Invitado en `PATCH /admin/:id/status` (S6) | Resuelto: `T/respuestasListaBlanca.test.ts:115-141` | 0 |
| anticipacion S5 | Según informe, no reverificado | 5-10 |
| CAN-010: inactiva fuera del listado público | Según informe de `deuda-auditoria`, reverificación incompleta | 15-25 |

Subtotal: 140-230. Casi todas son de caracterización (sin RED).

#### Dependencias de desarrollo

Sin comprobar: `npm audit` requiere red y esta fase no tiene shell. El último dato es el de la bitácora y la sesión del 2026-12-03: 4 vulnerabilidades de desarrollo en el backend y 12 en el frontend, con producción en 0. No se sabe qué paquetes son, su severidad ni si requieren saltos mayores. El código propio sería mínimo; los `package-lock.json` pueden sumar cientos de líneas.

#### Fuera de este cambio

- `registro-jugadores`: nombre en blanco en la barra y máximos en `auth.dto.ts`.
- `edicion-canchas`: `GET /admin/complexes` devuelve solo canchas activas (`admin.service.ts:55-58`).
- Mercado Pago (tercer cambio): sin reverificar aquí.

### Áreas afectadas

- `B/modules/bookings/{booking.service.ts,vistaJugador.ts,vistaAdmin.ts}`
- `B/modules/payments/payment.service.ts`
- `B/modules/admin/admin.service.ts`, `B/modules/courts/court.service.ts`, `B/core/middlewares/negocio.ts`
- `B/modules/public/{vistaPublica.ts,public.routes.ts,reservaInvitado.service.ts}`, `B/core/middlewares/limitadorPublico.ts`
- `F/pages/{ReservaInvitadoPage,AdminDashboard,BookingsPage}.tsx`, `F/types/index.ts`
- Delta specs: `reservas`, `pagos`, `canchas`, `administracion` (y `autenticacion` si entra U5)
- Si se agrega una variable de límite: `docs/operacion/variables-entorno.md` y los `.env.example` (los edita el usuario)

### Enfoques

| Decisión técnica | Opción | A favor | En contra | Esfuerzo |
|---|---|---|---|---|
| W3 | A. Limitador propio del GET (por ejemplo 120) y pausa con la pestaña oculta | Pagar y cancelar conservan su cupo | Variable nueva; una IP compartida sigue compartiendo | Bajo |
| W3 | B. Solo alargar el intervalo | Pocas líneas | Confirma más tarde y no separa cupos | Bajo |
| W4 | A. `segundosRestantes` en la vista pública | Independiente del reloj, probable en `unit` | Cambia RES-028 | Medio |
| W4 | B. Desfase con la cabecera `Date` | Sin campo nuevo | Hay que exponer `Date` por CORS; precisión de segundos | Medio |
| 404 | A. Buscar por id y usuario | Misma regla que "ajeno ≡ inexistente" | Cambia specs y pruebas | Bajo |
| 404 | B. Dejar 403 | Sin trabajo | Sigue revelando existencia | Nulo |

### Unidades de trabajo propuestas

| Unidad | Contenido | Líneas |
|---|---|---|
| U1 Respuestas con lista blanca | W6 y `admin/create` | 150-250 |
| U2 Pertenencia | 404 uniforme, S3, S6, `resolverNegocioFijo` | 160-270 |
| U3 Página del invitado | W3, W4, slug | 160-270 |
| U4 Panel y specs | Menores del panel y specs desactualizadas | 105-200 |
| U5 Sesión y pruebas | Agregados del 2026-12-04 y pruebas faltantes | 220-360 |
| U6 Dependencias | Tras `npm audit` | sin estimar |

U1 a U4: unas 580-990. U1 a U5: unas 800-1.350. En `correccion-sesion` se estimaron 310-495 líneas y el pronóstico subió después, así que conviene tomar el extremo alto.

### Recomendación

Dividir. `correccion-pertenencia-invitado` se queda con U1 a U4, un tramo por unidad, cada uno por debajo de 400 y con revisión propia, en el orden U1, U2, U3, U4 (RES-030 viaja con U3; el resto de las specs con U4). U5 y U6 pasan a un cambio chico posterior (por ejemplo `correccion-pruebas-dependencias`), con U6 en commit aparte. Sin migración prevista. Alternativa: un solo cambio en cinco o seis tramos; evita otro ciclo SDD, pero alarga la verificación y mezcla temas sin relación.

### Decisiones que debe tomar el usuario

| N.º | Decisión | Recomendación |
|---|---|---|
| 1 | Alcance: un cambio o dividir | Dividir (U1-U4 aquí) |
| 2 | 404 en lugar de 403 para reservas ajenas y de invitado | Sí, en cancelar y en crear la preferencia |
| 3 | Traer S3 desde `edicion-canchas` | Sí |
| 4 | W7 | Diferir a `panel-super-admin` |
| 5 | S6: qué expone el detalle de cancha | `id`, `name`, `address`, `phone`, como el listado |
| 6 | W3 | Limitador propio del GET (120 cada 15 minutos) y pausa con la pestaña oculta |
| 7 | W4 | `segundosRestantes` |
| 8 | Slug del negocio en la vista pública | Sí |
| 9 | Panel: "Cancelar" en `COMPLETED` y rótulos de reembolso | Ocultar el botón y alinear los rótulos con ADM-017 |
| 10 | PAG-024 | Ajustar la spec al reembolso total |
| 11 | Dependencias | El usuario corre `npm audit` en ambos proyectos; corregir sin saltos mayores |

La primera es la que destraba la propuesta; las demás pueden confirmarse en ella.

### Riesgos

- Las estimaciones anteriores se quedaron cortas; U3 y U5 son las más expuestas.
- El 403 a 404 y las listas blancas cambian el contrato de la API; no se vieron consumidores en el frontend que dependan de ello, pero no hay pruebas de frontend.
- U3 y U4 solo se verifican en el frontend con lint, build y navegador.
- Las pruebas `db` solo pueden correr contra `reservas_prueba`; el clasificador de permisos puede bloquear a los agentes.
- Varias pruebas faltantes son de caracterización: no se puede declarar RED.
- La prueba de `lock_timeout` agrega más de 5 s y puede ser sensible a la carga.
- El revisor nativo falla con rangos de más de unas 2.100 líneas: revisar por tramo.
- La fusión de specs puede requerir de nuevo el puente de formato de `sdd-archive-compose`.
- Dependencias sin verificar hasta que se ejecute `npm audit`.

### Lista para propuesta

Sí, una vez decidido el alcance (decisión 1).
