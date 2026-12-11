# Informe de verificación: politica-cobro

Fecha: 2026-12-11. Rama `desarrollo`, HEAD `87dfffb` (árbol limpio). Modo: TDD estricto en el backend; el frontend no tiene pruebas automáticas (lint, build y guiones en el navegador). Fase de solo lectura: no se modificó código, specs ni tareas.

## Veredicto

**Sin críticos.** 0 CRITICAL, 2 WARNING, 6 SUGGESTION. La implementación cubre los 38 requisitos de las delta specs; lo abierto son pruebas que dependen del usuario (pagos reales con el vendedor de prueba y la CI), no código faltante. Se recomienda continuar con `sdd-archive` cuando el usuario cierre 3.14, 6.6, 6.9 y 8.3, o archivar dejándolas registradas como pendientes aceptados.

## Comandos ejecutados en esta verificación

| Comando | Resultado |
|---|---|
| `backend`: `npx.cmd tsc --noEmit` | Salida 0, sin errores |
| `backend`: `npm.cmd run test:unit` con `DATABASE_URL` inalcanzable | 1159 de 1159 (53 archivos), salida 0 |
| `backend`: `npx.cmd prisma migrate deploy` en `reservas_prueba` | 10 migraciones, ninguna pendiente, salida 0 |
| `backend`: `npx.cmd prisma db seed` en `reservas_prueba` | Salida 0 |
| `backend`: `npm.cmd test` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en `reservas_prueba` | 1499 de 1499 (75 archivos), salida 0; `principal` quedó en `SENA` |
| `frontend`: `npm.cmd run lint` | Salida 0, sin errores ni avisos |
| `frontend`: `npm.cmd run build` (sin `VITE_API_URL`) | Salida 0 |

Coinciden con la 8.1 (sobre `71723b0`): el único commit posterior (`87dfffb`) es de documentación.

No ejecutado: CI de GitHub (8.3, usuario), pagos reales con Mercado Pago (3.14, 6.6 y 6.9, usuario, operación remota), cobertura (no hay herramienta configurada).

## Tareas

100 de 104 marcadas. Abiertas: 3.14, 6.6 y 6.9 (solo el pago real con el vendedor de prueba; el resto de cada tarea está hecho y anotado) y 8.3 (CI, usuario). No se modificaron casillas.

## Matriz de cumplimiento

Leyenda: **P** implementado y con pruebas automáticas; **G** implementado y verificado con guion manual (frontend, sin pruebas automáticas); **G\*** igual, con un paso de pago real pendiente del usuario.

| Dominio | Requisito | Estado | Evidencia principal |
|---|---|---|---|
| reservas | RES-037 | P | `booking.service.ts:122-172`, `politicaCobro.ts:50-75`; `reservaCuentaSegunPolitica`, `cobroSegunPolitica`, `reservaInvitadoCrear` |
| reservas | RES-038 | P | `bloqueoCancha.ts:67-96` (clave 4); `topesPorTitular` (5 simultáneos crean 2), `limitadorPublico` |
| reservas | RES-039 | P | `bloqueoCancha.ts` + `filtroReservaFutura` (`startTime > horaDelNegocio(ahora)`); `topesPorTitular` |
| reservas | RES-040 | G\* | `ReservaInvitadoPage.tsx`; guion 6.9 (falta el pago real) |
| reservas | RES-001 | P | `vistaJugador.ts` (lista blanca con `depositAmount`, `expiresAt`, estado efectivo); `respuestasListaBlanca` |
| reservas | RES-003 | P | `booking.dto.ts` sin `paymentMethod`; `validacionReservas`, `reservaCuentaSegunPolitica` |
| reservas | RES-006 | P | `createAdminBooking` (`booking.service.ts:463-504`); `validacionReservas`, `anticipacionReserva` |
| reservas | RES-014 | P | `TRANSICIONES_PERMITIDAS` (`booking.service.ts:30-38`); solo `updateBookingStatus` usa `puedeTransicionar`; `cancelBooking` rechaza `COMPLETED`; `validacionReservas` |
| reservas | RES-016 | P | `vistaAdmin.ts` (datos de cobro), marca `EN_EL_LUGAR` (`booking.service.ts:497`); `validacionReservas`, `cobroEnLugar` |
| reservas | RES-020 | G | `BookingsPage.tsx`; guion 6.3 |
| reservas | RES-021 | G\* | `MyBookingsPage.tsx` (`horaDelNegocio` + UTC); guion 6.6 (falta el pago real) |
| reservas | RES-022 | G | `AdminDashboard.tsx`; guion 7.2 |
| reservas | RES-023 | P | `reservaInvitado.service.ts:74-147`; `reservaInvitadoCrear`, `rutasPublicasToken` |
| reservas | RES-031 | P | `bloquearTitular` clave 2; `topesPorTitular`, `limitadorPublico` |
| reservas | RES-032 | P | `reservaInvitadoCrear` (falla de la preferencia deja `CANCELLED`) |
| pagos | PAG-030 | P | `registrarCobroEnLugar` (`booking.service.ts:371-420`, bloqueo de cancha, 404 por id y negocio); `cobroEnLugar`, `cobroEnLugarRutas` |
| pagos | PAG-031 | P | `registrarCobroEnLugar` (cambio de medio) y `borrarCobroEnLugar` (`:426-461`); mismas suites |
| pagos | PAG-032 | P | `politicaCobro.ts:83-112`, `vistaAdmin.ts:110-116`; `politicaCobro`, `respuestasListaBlanca`, `cobroEnLugar` |
| pagos | PAG-001 | P | `payment.service.ts:139-226` (404, 409 y luego 503); `preferenciaPago` |
| pagos | PAG-004 | P | `motivoNoPagable` y `condicionPagable` (`payment.service.ts:73-109`); `preferenciaPago` |
| pagos | PAG-005 | P | `unit_price` = `depositAmount`, vence en `expiresAt`; `preferenciaPago` |
| pagos | PAG-012 | P (pago real pendiente) | `clasificarPago` (`payment.service.ts:547-574`, guarda D12); `webhookPago`, `cobroSegunPolitica`, `cobroEnLugar` |
| pagos | PAG-019 | G\* | `BookingsPage.tsx`, `MyBookingsPage.tsx`; guiones 6.3 y 6.6 |
| pagos | PAG-020 | P | `reservaInvitado.service.ts:63-64` (título según monto); `reservaInvitadoCrear`, `rutasPublicasToken` |
| pagos | PAG-022 | P | `calcularSena` (`politicaCobro.ts:29-36`); `politicaCobro` |
| pagos | PAG-023 | P | `depositStatus` sin cambios (decisión 7.3); `cobroSegunPolitica`, `respuestasListaBlanca` |
| administracion | ADM-023 | P | `admin.service.ts:118-143` (negocio del token); `politicaCobroDueno`, `aislamientoAdmin` |
| administracion | ADM-024 | G | `SeccionPoliticaCobro.tsx`; guiones 7.9 y 7.10a |
| administracion | ADM-025 | G | `CobroReserva.tsx`, `cobroPanel.ts`; guion 7.6 |
| administracion | ADM-006 | P | `recaudacion.ts`; `recaudacion` (21 casos), `metricasAdmin`, `cobroEnLugar` |
| administracion | ADM-012 | G | `AdminDashboard.tsx`; guion 7.6 (incluye cancha inactiva) |
| administracion | ADM-016 | G | `AdminDashboard.tsx` (decisión 7.3: "Cobrado en el lugar"); guion 7.6 |
| negocios | NEG-024 | P | Fotografía `politicaCobro` en la reserva; `migracionPoliticaCobro`, `cobroSegunPolitica` |
| negocios | NEG-001 | P | `schema.prisma`, migración `20261208163641_politica_cobro`; `migracionPoliticaCobro` |
| negocios | NEG-006 | P | `negocio.service.ts`/`negocio.controller.ts`; `negociosPorSlug` |
| negocios | NEG-007 | P | `altaNegocio` (nace `SENA`) |
| canchas | CAN-001 | P | `court.service.ts` (`depositPercent` sin `negocioId`); `detalleCanchaPublico` |
| canchas | CAN-004 | P | Ídem |

Resumen: 38 requisitos. 29 implementados con pruebas automáticas (uno, PAG-012, con el pago real pendiente); 6 implementados y verificados con guion manual; 3 implementados con guion manual y un paso de pago real pendiente. Faltantes: 0. Desviados: 0 (los desvíos registrados en `apply-progress.md` son aceptados; ver abajo).

## Comprobaciones puntuales del código

| Regla | Resultado |
|---|---|
| Fotografía de la política por reserva | Correcta: `politicaCobro` se guarda al crear (cuenta, invitado y `EN_EL_LUGAR` en la carga manual); `motivoNoPagable` usa la de la reserva, no la vigente |
| 503 antes de escribir sin conexión | Correcto: `verificarAplicacionConfigurada` y `obtenerCliente` antes de `conBloqueoDeCancha`, solo con `requiereMercadoPago` (`booking.service.ts:137-140`; invitado `:93-95`); el turno se valida antes (400 antes que 503) |
| Topes por titular con bloqueo consultivo | Correcto: clave `(2, negocio:teléfono)` y `(4, negocio:usuario)` después del bloqueo de la cancha y de liberar vencidas; instante tomado después del bloqueo (3.9a) |
| Guarda D12 del webhook | Correcta: con `medioCobroLugar` no nulo y monto esperado, `DUPLICATE_PAYMENT` sin cambio de estado ni de `paymentMethod`; el `AMOUNT_MISMATCH` sigue teniendo precedencia |
| PUT/DELETE del cobro | Correctos: `buscarReservaPropia` (404 igual para ajena e inexistente), bloqueo de la cancha, relectura por `id` y `negocioId`, 409 por estado o sin saldo/cobro; la invalidación del link va después del `COMMIT` y solo en un cobro nuevo |
| `COMPLETED` a `CONFIRMED` solo en la ruta del dueño | Correcto: `puedeTransicionar` solo lo usa `updateBookingStatus` (`soloDueno`); el jugador recibe 409 en `cancelBooking` |
| Vistas | La del dueño trae `cobradoOnline`, `saldoPendiente`, `medioCobroLugar`, `cobradoEnLugarEn` y `medioFinal`; la del jugador y la pública del invitado no (comprobado en `vistaJugador.ts` y por `cobroEnLugar.test.ts`) |
| Criterio de recaudación | Correcto según ADM-006: con fotografía o cobro, `CONFIRMED`/`COMPLETED` suman `montoCobrado`; anteriores sin cobro, criterio previo |
| Carga manual | Correcta: `CONFIRMED`, sin seña, vencimiento, conexión ni tope, con marca `EN_EL_LUGAR` |
| Cero `any` | Sin `any` nuevo en los 62 archivos tocados; el único (`integration.test.ts:46`) es anterior (`c0c5468`) |
| Multi-tenant | Servicios filtran por `negocioId`; la política sale del token (`obtenerIdNegocio`); el cuerpo no puede elegir negocio |
| Capas | Controladores de cobro y política solo validan con Zod y llaman al servicio |
| Hora del negocio | `filtroReservaFutura` compara `startTime` con `horaDelNegocio(ahora)`; `expiresAt` y `cobradoEnLugarEn` como instantes; el frontend usa `horaDelNegocio` + `getUTCHours()` |
| Hooks de React | Lint sin avisos; los efectos de `SeccionPoliticaCobro.tsx` fijan el estado en promesas con `isMounted` |

## TDD estricto

| Comprobación | Resultado | Detalle |
|---|---|---|
| Evidencia TDD informada | Sí | 19 tablas en `apply-progress.md`, una por unidad de backend (T1a a T5g, 2.6 y 3.9a) |
| Todas las tareas de backend con pruebas | Sí | 19 de 19 unidades |
| RED confirmado (archivos existen) | Sí | Los 12 archivos citados existen (`migracionPoliticaCobro`, `politicaCobro`, `politicaCobroDueno`, `reservaCuentaSegunPolitica`, `cobroSegunPolitica`, `topesPorTitular`, `cobroEnLugarRutas`, `cobroEnLugar`, `recaudacion`, `webhookPago`, `preferenciaPago`, `limitadorPublico`) y los RED se anotaron con conteos observados; los resguardos que pasaban desde el inicio están señalados como tales, sin contarse como RED |
| GREEN confirmado | Sí | 1499 de 1499 en esta corrida |
| Triangulación | Adecuada | Tablas de casos por política, estado y titular; mutaciones anotadas en casi todas las unidades |
| Red de seguridad | Sí | Línea de base y suites existentes corridas antes de cada cambio |

Capas: unitarias (sin base) 1159 pruebas en 53 archivos; con base (integración por HTTP y PostgreSQL real) 340 pruebas en 22 archivos; E2E: no hay herramienta (los guiones con chrome-devtools son manuales). Cobertura: sin herramienta configurada; omitida.

Calidad de las aserciones: sin tautologías ni aserciones sin llamada al código. Los bucles con `expect` (`topesPorTitular.test.ts:264`, `cobroEnLugar.test.ts:452` y `:490`) recorren colecciones cuyo tamaño se afirma antes o que son constantes, así que no son bucles vacíos. Proporción de simulaciones correcta (por ejemplo, `reservaCuentaSegunPolitica`: 3 `vi.mock` y 40 `expect`).

## Hallazgos

### CRITICAL

Ninguno.

### WARNING

1. **Criterio de éxito 4 sin prueba real.** El pago de seña o total con cuenta confirmado por webhook solo está probado con Mercado Pago simulado; el total en línea con cuenta no tiene prueba con base propia (`apply-progress.md`, 8.2). Pendiente aceptado: 3.14, 6.6 y 6.9 (usuario).
2. **CI sin comprobar desde `b527ec2`.** La última corrida verde es `6561eba`, anterior al cambio (8.3, usuario). Las pruebas locales están en verde, pero la CI corre con otra base y otro sistema operativo.

### SUGGESTION

1. **Tope de la cuenta cuenta las cargas manuales del dueño.** `bloqueoCancha.ts:84` filtra por `userId`; la carga manual queda a nombre del dueño (`booking.service.ts:489`), así que un dueño que reserva como jugador en su negocio con pago en el lugar puede recibir 429 por sus propias cargas. RES-039 no lo prohíbe expresamente; conviene decidirlo en la spec.
2. **Recaudación tras reembolsar un pago con cobro registrado.** Con cobro en el lugar, `montoCobrado` devuelve `totalPrice` (`politicaCobro.ts:108-112`) aunque después se reembolse el pago en línea; el saldo también queda en 0. Es fiel al texto de ADM-006 y PAG-032, pero no a "lo efectivamente cobrado". Caso raro; revisar en una spec futura.
3. **Nombre de `TOPE_PENDIENTES_POR_TELEFONO`** (`bloqueoCancha.ts:52`): rige también para la cuenta. Aviso ya conocido de la revisión.
4. **Mensaje "Esta reserva no se puede pagar." duplicado** en `payment.service.ts:66` y `linkDePago.ts`. Aviso ya conocido.
5. **Restauración de la política en `finally` sin `$disconnect` si falla** (pruebas con base). Aviso ya conocido; higiene de pruebas.
6. **`TOPE_FUTURAS_POR_TITULAR=2`** falta en el archivo de ejemplo de variables de la raíz (3.4, usuario).

## Desvíos registrados y aceptados

- `GET /negocio/mercadopago` en lugar de `/admin/mercadopago` del diseño (D15) para el aviso de la política: es la consulta existente de la pestaña de Mercado Pago.
- Prop `onDesconectado` de `SeccionMercadoPago.tsx` para volver a consultar la conexión.
- Ajustes de tipos en `vistaAdmin.ts` y `reservasDePrueba.ts` (T1a), orden de columnas de la migración y `size:exception` de T3c y T5c.
- Decisión 7.3: "Cobrado en el lugar" solo en el panel; `depositStatus` no cambia en la API.

## Pendientes fuera del código

- Pagos reales con el vendedor de prueba: 3.14, 6.6 y 6.9.
- CI en verde tras publicar `desarrollo` (8.3).
- Reembolso directo por API con una cuenta real (fuera de alcance).

## Próximo paso

`sdd-archive` (los hallazgos no bloquean el archivo). Si el usuario prefiere cerrar antes los pagos reales y la CI, archivar después; si no, archivar dejando 3.14, 6.6, 6.9 y 8.3 como pendientes aceptados.
