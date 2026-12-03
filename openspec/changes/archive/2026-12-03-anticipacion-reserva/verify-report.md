# Informe de verificación: anticipacion-reserva

Fecha: 2026-12-03. Modo: TDD estricto (backend). Almacén: híbrido.
Alcance: backend commiteado en `802b163`; frontend y documentación sin commitear en el árbol de trabajo. No se editó código ni tareas.

## Veredicto

**PASA CON ADVERTENCIAS**: 0 críticos, 3 advertencias, 6 sugerencias.

## Completitud

- `tasks.md`: 27 de 27 tareas marcadas (0.1 a 6.3). La tarea 6.3 declara partes no probadas (ver W1).
- El `apply-progress` es anterior al cierre de 6.3 (la declara pendiente y cuenta "25 de 26").
- El espejo de tareas en Engram todavía muestra 6.3 sin marcar.
- Los criterios de éxito de `proposal.md` siguen sin marcar; no se reescriben aquí.

## Comandos ejecutados en esta verificación

| Comando | Resultado |
|---|---|
| `npm.cmd run test:unit` (backend, `DATABASE_URL` inalcanzable, `DATABASE_URL_PRUEBA` vacía) | salida 0; 821 de 821 en 43 archivos |
| `npx.cmd tsc --noEmit` (backend) | salida 0 |
| `npm.cmd run lint` (frontend) | salida 0 |
| `npm.cmd run build` (frontend) | salida 0; 1882 módulos |
| Script descartable sobre `frontend/src/utils/horaNegocio.ts` (zona local y `Asia/Tokyo`) | salida 0; 10 de 10 casos en ambas zonas |
| 5 archivos de prueba del cambio con `TZ=Asia/Tokyo` efectiva en el proceso de Node | salida 0; 153 de 153 |

Evidencia observada por el orquestador y no repetida aquí: `npm test` contra `reservas_prueba`, 1002 de 1002 en 57 archivos; prueba manual en el navegador registrada en la tarea 6.3.

No disponible: cobertura (no hay herramienta configurada) y linter del backend.

## Cumplimiento por requisito

Referencias: U = prueba automática ejecutada; M = prueba manual (6.3); S = script descartable sobre la utilidad del frontend; E = solo lectura del código.

| Requisito y escenarios | Evidencia | Estado |
|---|---|---|
| RES-004: orden de validación, cancha inexistente, ajena, de negocio inactivo o inactiva | U (`validacionReservas`, `aislamientoReservasPagos`, `negociosPorSlug`, `rutasAdminReservas`, `reservaInvitadoCrear`) | Cumple |
| RES-004: turno pasado, que empieza en este momento, no cerrado antes de tiempo, 60 minutos exactos, cambio de día UTC | U (`anticipacionReserva`, `reservaInvitadoCrear`) | Cumple |
| RES-004: 1 ms menos de 60 minutos y medianoche siguiente | U solo sobre la función pura | Cumple (S1) |
| RES-004: dueño con menos de 60 minutos | U y M | Cumple |
| RES-005: dueño con turno pasado o cancha inactiva, mismas reglas, distinta regla temporal, dueño como jugador | U y M | Cumple |
| RES-016: alta válida, turno ocupado, cancha ajena, 10 minutos, ya iniciado | U y M | Cumple |
| RES-019: día UTC, formato de hora, hora guardada sin conversión | U | Cumple |
| RES-020: fecha inicial de noche | M (reloj simulado) y S | Cumple |
| RES-020: "Pasado", "Cerrado" y habilitado | M (13:45) y S | Cumple |
| RES-020: límite exacto de 60 minutos en la grilla | S y E | Cumple en la utilidad; no observado en pantalla |
| RES-020: horario cerrado entretanto | U (400 del backend), M por la API desde la página; E para el modal | Parcial (W1) |
| RES-020: reserva en efectivo, conflicto, invitado | E (flujos sin cambios) | No probado en este cambio |
| RES-020: rótulo "Ocupado" | E | No observado en pantalla (W1) |
| RES-021: "Cancelar" antes y después del inicio | M (13:46 y reloj a las 16:30), S en 17:59 y 18:00, E | Cumple |
| RES-023: invitado a menos de 1 hora, con y sin conexión; 60 minutos; pasado antes que 503 | U y M | Cumple |
| RES-023: resto de escenarios (ocupado, slug, 503, tope, revocada) | U (pruebas existentes en verde) | Cumple |
| ADM-004: límites del mes local, noche del último día, fin de año | U (límites `gte`/`lte` con Prisma simulado) | Cumple |
| ADM-004: independencia de la zona del servidor | U con `TZ=Asia/Tokyo` | Cumple |
| ADM-004: turno futuro, vencidas, `EXPIRED`, antes y después del barrido | U (pruebas existentes en verde) | Cumple |
| ADM-011: última noche del mes | M (31/12 a las 22:00), S para agosto, E | Cumple |
| ADM-011: carga correcta y falla de carga | E (sin cambios) | No probado en este cambio |
| ADM-012: apertura de noche (grilla) | M y S | Cumple |
| ADM-012: fecha del turno manual | E (usa el mismo `selectedDate`) | No observado en pantalla (W1) |

## Coherencia con el diseño

D1 a D9 se respetan: conversión con `Intl` y `h23`, zona como constante, inversa en dos pasadas, regla obligatoria como quinto parámetro, función pura aparte en la misma posición de la validación, orden 400 antes de 503 sin cambios, copia en el frontend, prioridad "Ocupado", "Pasado", "Cerrado", y `ahora` como instante real. No se observaron otras comparaciones de `startTime` contra el instante real en `backend/src`. Sin `any` nuevo en el código del cambio. El filtro por negocio no cambia.

## Cumplimiento de TDD estricto

| Control | Resultado |
|---|---|
| Evidencia en `apply-progress` | Presente (tabla "TDD Cycle Evidence") |
| Archivos de prueba declarados | Existen los 5 |
| GREEN | Confirmado en esta ejecución |
| Recuentos | Coherentes: 784 de línea base más 37 casos nuevos dan 821 (11 + 9 + 11 + 4 + 2) |
| Triangulación | Adecuada; 2.7 es solo un cambio de firma |
| RED | Declarado con fallos concretos; no se puede corroborar con git porque pruebas e implementación están en un solo commit |
| Frontend | Fuera del alcance de TDD (sin ejecutor de pruebas) |

Capas: 20 pruebas unitarias puras (`horaNegocio`, `anticipacionReserva`) y 17 de integración HTTP con supertest y Prisma simulado. Sin E2E automatizado.

Calidad de aserciones: sin tautologías, bucles vacíos ni aserciones sin llamada al código. Observaciones menores en S5.

## Hallazgos

### Críticos

Ninguno.

### Advertencias

- **W1. Evidencia incompleta del frontend.** No hay pruebas automáticas. La tarea 6.3 está marcada, pero declara sin probar: otra zona horaria en el navegador, el rótulo "Ocupado", el mensaje de rechazo dentro del modal (escenario "Horario cerrado entretanto" de RES-020), la fecha en el modal de turno manual y el flujo de Mercado Pago. El script descartable cubre la utilidad, no los componentes.
- **W2. Texto desactualizado arrastrado por las delta specs.** RES-020 menciona `GET /bookings/availability` y `POST /public/bookings`, y ADM-011 menciona `GET /courts`; el código usa las rutas por slug y `/admin/complexes`. Ya está en las specs vigentes (no lo introduce este cambio), pero al archivar los requisitos modificados se fusionan con ese texto.
- **W3. Entrega del backend.** `802b163` reúne planificación, UT-1, UT-2 y UT-3 (unas 450 líneas de código y pruebas, sobre el presupuesto de 400) en un solo commit, sin formato Conventional Commits y sin los commits por unidad previstos. Esto dificulta la revisión y la reversa por unidad.

### Sugerencias

- **S1.** Los bordes de 59:59.999 y de la medianoche siguiente solo se prueban en `validarAnticipacion`; por HTTP se usa 30 minutos.
- **S2.** En este entorno, el prefijo `TZ=... node` de Git Bash no llega al proceso de Node. La comparación con `Asia/Tokyo` declarada en UT-4 podría no haber tenido efecto; aquí se repitió fijando la variable desde Node y pasó.
- **S3.** Sincronizar el espejo de tareas en Engram y el `apply-progress` con el cierre de 6.3.
- **S4.** La tarea 4.1 corrió sin recargar la semilla, distinto de lo que piden la tarea y la skill `testing-backend`.
- **S5.** La prueba de invitado sin conexión a 30 minutos no asevera que no se cree la reserva; la prueba de la constante de zona aporta poco.
- **S6.** `horaDelNegocio` está duplicada sin prueba que detecte divergencias; conviene cubrirla en `calidad-ci`.

## Riesgos y limitaciones

- El "ahora" del frontend solo se renueva al cargar datos (decisión D9); el backend es la autoridad.
- Las métricas se verifican por los límites enviados a Prisma, sin filas reales en el borde del mes.
- Frontend y documentación siguen sin commitear (unas 130 líneas).

## Siguiente paso recomendado

`sdd-archive`, corrigiendo si se desea el texto de W2 al fusionar y cubriendo a mano los puntos de W1.
