# Tareas: edicion-canchas

Base: `desarrollo` en `f91377c`. Fuentes: `proposal.md`, `design.md` y `specs/` de este cambio.

## Review Workload Forecast

| Campo | Valor |
|---|---|
| Líneas cambiadas estimadas (altas + bajas, con pruebas) | 1090-1450 en total |
| Riesgo contra el presupuesto de 400 | Alto para el total y para T2 y T3 sin subdividir; bajo o medio por commit, salvo T3a |
| PR encadenados recomendados | Sí (como commits secuenciales en `desarrollo`, sin PR) |
| División sugerida | T1, T2a, T2b, T2c, T3a, T3b |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | stacked-to-main |

Decision needed before apply: No
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

Decisión del usuario (resuelta antes de aplicar): estrategia `stacked-to-main`, con seis commits secuenciales en `desarrollo` y sin PR (T1, T2a, T2b, T2c, T3a y T3b); `size:exception` aprobada solo para T3a si supera las 400 líneas. Con las reglas de ramas del proyecto (solo `main` y `desarrollo`), `stacked-to-main` equivale a commits secuenciales en `desarrollo`.

El pronóstico supera el de la propuesta y del diseño (460-710) porque cuenta las pruebas con base y las bajas del formulario de alta que se mueve a un componente propio.

| Tramo | Commit | Fase | Líneas previstas | Riesgo | Nota |
|---|---|---|---|---|---|
| T1 | T1 | 1 | 160-230 | Bajo | Casi todo son pruebas |
| T2 (440-590) | T2a | 2 | 40-60 | Bajo | Filtro puro, sin cambio de comportamiento observable |
| T2 | T2b | 3 | 270-360 | Medio | Endpoint y filtrado del panel, en un mismo commit |
| T2 | T2c | 4 | 130-170 | Bajo | Desactivar y reactivar |
| T3 (490-630) | T3a | 5 | 360-450 | Medio o alto | Unas 150 líneas son bajas del formulario actual. Si supera 400, requiere `size:exception` |
| T3 | T3b | 6 | 130-180 | Bajo | Edición |

### Suggested Work Units

| Unidad | Objetivo | Commit sugerido | Prueba específica | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|---|
| T1 | Nombre y precio fuera de rango responden 400 | `fix(canchas): limitar el nombre y el precio de las canchas` | `npx.cmd vitest run tests/validacionCanchas.test.ts` | `aislamientoAdmin.test.ts` contra `reservas_prueba` | `admin.dto.ts` y las pruebas del tramo |
| T2a | Filtro de reserva futura según la hora del negocio | `feat(reservas): agregar el filtro de reservas futuras` | `npx.cmd vitest run tests/filtrosReserva.test.ts` | N/A: función pura sin consumidor todavía | `filtrosReserva.ts` y su prueba |
| T2b | El panel ve las canchas inactivas sin ofrecerlas para reservar | `feat(panel): mostrar las canchas inactivas en la lista y la grilla` | `npx.cmd vitest run tests/complejosAdmin.test.ts` y `npm.cmd test` | Grilla, lista y turno manual en 4173 con backend en 3100 | `admin.service.ts`, `types/index.ts`, `canchasPanel.ts`, `AdminDashboard.tsx` y sus pruebas |
| T2c | El dueño desactiva y reactiva | `feat(panel): desactivar y reactivar canchas` | `npm.cmd run lint` y `npm.cmd run build` | Escenarios de CAN-019 en el navegador | `canchasPanel.ts` y `AdminDashboard.tsx` |
| T3a | Alta con el formulario compartido y los límites nuevos | `feat(panel): usar un formulario propio para el alta de canchas` | `npm.cmd run lint` y `npm.cmd run build` | Escenarios de alta de CAN-014 | `FormularioCancha.tsx`, `canchasPanel.ts`, `types/index.ts` y `AdminDashboard.tsx` |
| T3b | El dueño edita una cancha | `feat(panel): editar canchas desde el panel` | `npm.cmd run lint` y `npm.cmd run build` | Escenarios de CAN-018 en el navegador | `FormularioCancha.tsx`, `canchasPanel.ts` y `AdminDashboard.tsx` |

Si T3b se revierte, el alta de T3a sigue funcionando. T2b no se revierte sin revertir antes T2c, T3a y T3b.

### Orden y dependencias

- Aplicación secuencial con un solo escritor: T1, T2a, T2b, T2c, T3a, T3b.
- Sin dependencia de código entre sí: T1 y T2a (podrían ir en paralelo solo con árboles de trabajo separados, que no se usan).
- T2b depende de T2a. T2c depende de T2b.
- T3a depende de T1 (el servidor aplica los límites) y de T2b (tipo `CanchaAdmin`).
- T3b depende de T3a (formulario) y de T2c (`reemplazarCancha`).
- En cada tramo de backend el orden es RED, GREEN, REFACTOR, y el fallo observado se anota en la tarea.

### Entorno de verificación

- Comandos: `npm.cmd`, `npx.cmd` y `docker.exe`. No se leen archivos de entorno.
- Pruebas con base: solo `reservas_prueba` (puerto 5434), con `DATABASE_URL` y `DATABASE_URL_PRUEBA` definidas en línea con `postgresql://prueba:prueba@localhost:5434/reservas_prueba`, después de `npx.cmd prisma migrate deploy` y `npx.cmd prisma db seed`. La semilla se recarga antes de cada corrida.
- Navegador, sin tocar los servidores abiertos: backend en 3100 (`PORT=3100`, `FRONTEND_URL=http://localhost:4173` y la `DATABASE_URL` anterior, `npm.cmd run dev`); frontend con `VITE_API_URL=http://localhost:3100/api/v1`, `npm.cmd run build` y `npm.cmd run preview -- --port 4173`. Al terminar se compila de nuevo sin `VITE_API_URL`.

### Correspondencia de requisitos

Las specs mandan sobre las citas del diseño:

- Contrato de GET /admin/complexes: CAN-016. ADM-019 solo exige el aislamiento del panel (el rótulo actual de las pruebas lo cita).
- Reservas que se conservan: CAN-017. Edición: CAN-018 (el diseño dice CAN-014 y CAN-010). Desactivar y reactivar: CAN-019 (el diseño no la cita).
- El selector de complejo compartido con la seña corresponde a ADM-015, no a ADM-009 como dice D9.
- La lista no muestra `reservasFuturas`: CAN-014 no lo pide (la tabla de consumidores del diseño, fila 7, menciona un contador). El número aparece solo en la confirmación (CAN-019).

## Fase 1: T1, límites de nombre y precio (backend, TDD estricto)

- [x] 1.1 (usuario) Commitear los artefactos de planificación de `openspec/changes/edicion-canchas/` (mensaje sugerido: `docs(openspec): planificar edicion-canchas`). Hecho por el usuario en `a0bc324`, junto con T1.
- [x] 1.2 Línea de base desde `backend`: `npm.cmd run test:unit` y `npx.cmd tsc --noEmit`; anotar el resultado antes de cambiar código. Observado: `test:unit` 970 de 970 y `tsc` sin errores; además, `validacionCanchas` y `aislamientoAdmin` 35 de 35 contra `reservas_prueba`.
- [x] 1.3 RED de nombre en `backend/tests/validacionCanchas.test.ts` (agregar court.create al Prisma simulado), con casos para el alta y la modificación: 101 caracteres, solo espacios y `"  ab  "` responden 400 con `errors` sobre `name` sin llamar a create ni update; 100 caracteres y 3 tras recortar se aceptan; `"  Cancha 1  "` llega a la base como `"Cancha 1"`. Registrar los fallos observados. (CAN-009, CAN-010) RED observado: 12 fallos y 20 correctas (201 o 200 donde se espera 400, y nombres sin recortar en la escritura).
- [x] 1.4 RED de precio en `backend/tests/validacionCanchas.test.ts`, para ambas rutas: 0.001, 0.99, 1.005, 10.001, 25000.555, 99999999.991 y 100000000 responden 400 con `errors` sobre `pricePerSlot` sin escribir; 1, 1.13, 19.99, 25000.5 y 99999999.99 llegan a la base sin alterar su valor. El caso existente de precio 0 no cambia. Registrar los fallos observados. (CAN-009, CAN-010) RED observado: 14 fallos de precio más (26 fallos y 30 correctas en total).
- [x] 1.5 GREEN (D1) en `backend/src/modules/admin/admin.dto.ts`: constantes exportadas de límites, `name` con `trim()`, mínimo 3 y máximo 100, y `pricePerSlot` con mínimo 1, máximo 99999999.99 y la función `tieneHastaDosDecimales`; updateCourtSchema hereda por `partial()`. `npm.cmd run test:unit` en verde. GREEN observado: `validacionCanchas` 56 de 56 y `test:unit` 1008 de 1008.
- [x] 1.6 Prueba de resguardo (comportamiento ya vigente, sin RED) en `backend/tests/aislamientoAdmin.test.ts`: con una cancha propia en el segundo complejo de A y una reserva de invitado CONFIRMED futura (total 25000, seña 7500), cambiar precio, deporte y superficie y después desactivar deja estado, turno, total y seña iguales. Borrar la reserva y la cancha al terminar, porque otras pruebas cuentan las reservas y canchas de A. El rechazo de reservas nuevas en una cancha inactiva ya lo cubren `backend/tests/validacionReservas.test.ts` (read-only) y `backend/tests/reservaInvitadoCrear.test.ts` (read-only). (CAN-017) Sin RED (resguardo): `aislamientoAdmin` 18 de 18.
- [x] 1.7 REFACTOR y verificación: `npm.cmd run test:unit`, `npm.cmd test` contra `reservas_prueba` y `npx.cmd tsc --noEmit`; contar las líneas del tramo. Observado: `test:unit` 1008 de 1008, `npm test` 1290 de 1290 y `tsc` sin errores; 176 líneas (172 altas y 4 bajas) sin contar `openspec/`.
- [x] 1.8 (usuario) Commit de T1: `fix(canchas): limitar el nombre y el precio de las canchas`. Hecho por el usuario en `a0bc324`, junto con la planificación (con el mensaje `docs(openspec): planificar edicion-canchas`).

## Fase 2: T2a, filtro de reserva futura (backend, TDD estricto)

- [x] 2.1 RED en `backend/tests/filtrosReserva.test.ts`: con el instante `2030-01-15T19:00:00.000Z`, `filtroReservaFutura` exige `startTime` mayor estricto que `2030-01-15T16:00:00.000Z` (por lo que las 15:00 y las 16:00 quedan fuera y las 17:00 entran), estados PENDING y CONFIRMED, y las mismas ramas de vencimiento que `filtroOcupaTurno`. Registrar el fallo observado. (CAN-016) RED observado: 4 fallos (`filtroReservaFutura is not a function`) y 6 correctas.
- [x] 2.2 GREEN (D3) en `backend/src/modules/bookings/filtrosReserva.ts`: `filtroReservaFutura(ahora)` con `horaDelNegocio` y `noVencidaPendiente`. GREEN observado: `filtrosReserva` 10 de 10.
- [x] 2.3 Verificación: `npm.cmd run test:unit` y `npx.cmd tsc --noEmit`. Observado: `test:unit` 1012 de 1012 (también con `DATABASE_URL` inalcanzable) y `tsc` sin errores; 46 líneas (45 altas y 1 baja) sin contar `openspec/`.
- [x] 2.4 (usuario) Commit de T2a: `feat(reservas): agregar el filtro de reservas futuras`. Hecho por el usuario en `0ac2ea5`.

## Fase 3: T2b, canchas inactivas en el panel (backend y frontend, un solo commit)

El cambio del endpoint y el filtrado del panel no se separan: ningún commit intermedio puede ofrecer canchas inactivas para reservar.

- [x] 3.1 RED en `backend/tests/complejosAdmin.test.ts`: con un complejo simulado cuya cancha trae `_count.bookings` 2, la consulta ya no filtra las canchas por `isActive`, las ordena por nombre, el conteo incluye el `negocioId` del token, y la respuesta trae `reservasFuturas` 2 sin `_count`. Registrar el fallo observado. (CAN-016) RED observado: 2 fallos (la consulta seguía con `where: { isActive: true }` y la respuesta no traía `reservasFuturas`).
- [x] 3.2 RED con base en `backend/tests/aislamientoAdmin.test.ts`: reemplazar la aserción de "solo activas" por la cancha activa y la inactiva de A, en ese orden, cada una con `reservasFuturas` (0 en la inactiva) y nada de B. La cancha activa compartida puede tener reservas de otras pruebas: no fijar su número. Registrar el fallo observado. (CAN-016, ADM-019) RED observado: 1 fallo (solo llegaba la cancha activa).
- [x] 3.3 RED con base en `backend/tests/aislamientoAdmin.test.ts`, bloque nuevo con cancha propia en el segundo complejo de A y turnos sin solapamiento relativos a `horaDelNegocio(new Date())`: cuentan CONFIRMED futura, PENDING futura sin vencimiento y PENDING futura con vencimiento en 10 minutos; no cuentan CONFIRMED en curso, CONFIRMED pasada, PENDING vencida sin barrer, COMPLETED, CANCELLED, EXPIRED ni una reserva futura de B. Esperado: 3. Borrar reservas y cancha en el `afterAll` del bloque. Registrar el fallo observado. (CAN-016) RED observado: 2 fallos (`reservasFuturas` indefinido). El disparador `bookings_negocio_coherente` impide una reserva de B en una cancha de A, así que el caso de B usa la reserva futura propia de B.
- [x] 3.4 GREEN (D2) en `backend/src/modules/admin/admin.service.ts`: `listarComplejos` devuelve todas las canchas por nombre, con `_count` filtrado por negocio y `filtroReservaFutura`, aplanado a `reservasFuturas`, un solo `ahora` por pedido y tipo de retorno exportado, sin `any`. GREEN observado: `complejosAdmin` y `aislamientoAdmin` 26 de 26 contra `reservas_prueba`.
- [x] 3.5 En `frontend/src/types/index.ts`: `CanchaAdmin extends Court` con `reservasFuturas` y `ComplejoAdmin.courts: CanchaAdmin[]`; actualizar el comentario.
- [x] 3.6 Crear `frontend/src/utils/canchasPanel.ts` con `canchasActivas` y `columnasDeLaGrilla` (D4, D5). (ADM-012)
- [x] 3.7 En `frontend/src/pages/AdminDashboard.tsx`, grilla: encabezado y celdas usan `columnasDeLaGrilla`; la columna inactiva se rotula "Inactiva" y sus horas vacías dicen "No disponible"; las reservas conservan sus acciones. (ADM-012)
- [x] 3.8 En `frontend/src/pages/AdminDashboard.tsx`, turno manual (D6): solo canchas activas, sin grupos vacíos; la selección efectiva se deriva en el render (sin `useEffect`), también para la preselección inicial, y no se envía si está vacía. (ADM-012) Se quitó la preselección de la carga inicial: la cubre el valor derivado.
- [x] 3.9 En `frontend/src/pages/AdminDashboard.tsx`, pestaña "Canchas": título "Canchas (n)" con el total, marca "Inactiva" y, tras un alta, la cancha nueva entra con `reservasFuturas: 0`. (CAN-014)
- [x] 3.10 Verificación: `npm.cmd run test:unit`, `npm.cmd test` contra `reservas_prueba`, `npx.cmd tsc --noEmit`, `npm.cmd run lint` y `npm.cmd run build`. Observado: `tsc` sin errores, `test:unit` 1014 de 1014 (con `DATABASE_URL` inalcanzable), `npm test` 1298 de 1298, lint y build del frontend correctos; 300 líneas del tramo sin contar `openspec/`.
- [x] 3.11 Prueba manual (ADM-012, CAN-014), desactivando una cancha por la API porque el botón llega en T2c: lista con la inactiva marcada; columna "Inactiva" solo el día con reservas, con "No disponible" en las horas vacías; sin columna otro día; el turno manual no la ofrece aunque fuera la primera. Anotar el resultado. Observado (orquestador, 2026-12-07, 3100 y 4173): correcto; lista con la inactiva marcada, columna "INACTIVA" solo el día con reservas, "No disponible" en horas vacías y turno manual sin ella.
- [x] 3.12 (usuario) Commit de T2b: `feat(panel): mostrar las canchas inactivas en la lista y la grilla`. Hecho por el usuario en `63a9664`.

## Fase 4: T2c, desactivar y reactivar (frontend)

- [x] 4.1 En `frontend/src/utils/canchasPanel.ts`: `reemplazarCancha` (D8: mueve de complejo si cambia, ordena por nombre y conserva `reservasFuturas`) y `textoConfirmacionDesactivar`, que dice la cantidad también cuando es 0. (CAN-019)
- [x] 4.2 En `frontend/src/pages/AdminDashboard.tsx` (D7): "Desactivar" relee GET /admin/complexes, actualiza el estado, confirma con `window.confirm` y solo al aceptar envía el PATCH con isActive false; si la relectura falla o la cancha no aparece, muestra el error y no confirma ni modifica. (CAN-019)
- [x] 4.3 En `frontend/src/pages/AdminDashboard.tsx`: "Reactivar" sin confirmación, botones deshabilitados con el pedido en curso y errores con `mensajeDeError` (con mensaje genérico) en un aviso de la lista, sin cambiar el estado mostrado. (CAN-019) Los botones de todas las canchas se deshabilitan mientras hay un pedido en curso, para que dos acciones no se pisen.
- [x] 4.4 Verificación: `npm.cmd run lint` y `npm.cmd run build`. Observado: lint y build correctos (sin `VITE_API_URL`); 137 líneas del tramo (132 altas y 5 bajas) sin contar `openspec/`.
- [x] 4.5 Prueba manual (CAN-019 y ADM-012): confirmación con 3 y con 0; reserva creada después de cargar el panel incluida en la cifra; confirmación rechazada; relectura fallida (bloqueada desde DevTools); error del PATCH; reactivar y volver a verla en el turno manual; desactivar la cancha preseleccionada. Anotar el resultado. Observado: correcto; confirmación con 3, 4 (reserva creada tras cargar) y 0; rechazo sin PATCH; fallas de relectura y de PATCH (provocadas redirigiendo el pedido, no desde DevTools) muestran "No se pudo desactivar la cancha."; reactivar y desactivar actualizan el turno manual.
- [x] 4.6 (usuario) Commit de T2c: `feat(panel): desactivar y reactivar canchas`. Hecho por el usuario en `a2ead14`.

## Fase 5: T3a, formulario propio para el alta (frontend)

- [x] 5.1 En `frontend/src/types/index.ts`: `DatosCancha`. En `frontend/src/utils/canchasPanel.ts`: `validarFormularioCancha` (nombre recortado de 3 a 100; precio de 1 a 99999999.99 con dos decimales como máximo). (CAN-014)
- [x] 5.2 Crear `frontend/src/components/FormularioCancha.tsx` (D9) en modo alta: mapas tipados de deporte (con "Fútbol 5" y "Fútbol 7") y superficie, nombre con `maxLength` 100, precio con `min` 1, `max` 99999999.99 y `step` 0.01, estado local sin efectos. (CAN-014) Las propiedades `modo`, `complejos` y `onCancelar` quedan para T3b. El precio arranca y queda vacío tras el alta (antes 25000).
- [x] 5.3 En `frontend/src/pages/AdminDashboard.tsx`: reemplazar el formulario inline y sus estados por el componente, conservando el selector de complejo compartido con la seña. El POST sigue enviando `isActive: true` y el `complexId` elegido; el éxito muestra "¡Cancha creada correctamente en el sistema!" y limpia nombre, precio y techada; el error muestra `detail` o `message`, o "Error al crear la cancha.". (CAN-014, ADM-015) El error se muestra dentro del formulario (D9), con `mensajeDeError`; el éxito sigue en el aviso superior.
- [x] 5.4 Verificación: `npm.cmd run lint`, `npm.cmd run build` y contar las líneas; si superan 400, avisar antes del commit. Observado: lint y build correctos (sin `VITE_API_URL`); 450 líneas del tramo (297 altas y 153 bajas) sin contar `openspec/`, sobre 400 con `size:exception` ya aprobada.
- [x] 5.5 Prueba manual (CAN-014): alta de fútbol 7 con precio 750.50 (se envía 750.5); nombre corto y precio con tres decimales no se envían; error del servidor visible; la cancha nueva aparece en la lista, la grilla y el turno manual. Anotar el resultado. Observado: correcto; nombre corto y tres decimales no se envían; se envía 750.5; error visible; la cancha nueva aparece en lista, grilla y turno manual.
- [x] 5.6 (usuario) Commit de T3a: `feat(panel): usar un formulario propio para el alta de canchas`. Hecho por el usuario en `61a546f`.

## Fase 6: T3b, edición de canchas (frontend)

- [x] 6.1 En `frontend/src/types/index.ts`: `CambiosCancha`. En `frontend/src/utils/canchasPanel.ts`: `cambiosDeCancha` (D10), que devuelve solo los campos distintos y nunca `isActive`. (CAN-018) El nombre se compara contra el original recortado.
- [x] 6.2 En `frontend/src/components/FormularioCancha.tsx`: modo edición con valores actuales, botón de cancelar y selector de complejo solo si hay más de uno. (CAN-018)
- [x] 6.3 En `frontend/src/pages/AdminDashboard.tsx`: "Editar" en cada cancha, activa o inactiva; modal montado con `key` por cancha; sin cambios se cierra sin pedido; con cambios envía el PATCH y aplica `reemplazarCancha`; ante un error muestra el mensaje y conserva los datos. (CAN-018) Mientras se guarda, no se puede cerrar el modal; "Editar" se deshabilita durante una desactivación o reactivación.
- [x] 6.4 Verificación: `npm.cmd run lint`, `npm.cmd run build` y, desde `backend`, `npm.cmd test` contra `reservas_prueba` y `npx.cmd tsc --noEmit`. Observado: lint y build correctos (sin `VITE_API_URL`), `npm test` 1298 de 1298 y `tsc` sin errores; unas 230 líneas del tramo (200 altas y 30 bajas) sin contar `openspec/`.
- [x] 6.5 Prueba manual (CAN-018, CAN-017): cambiar solo el precio (el pedido lleva solo `pricePerSlot`); guardar sin cambios (sin pedido); editar una inactiva (sigue inactiva); mover a otro complejo y verlo en el turno manual; un solo complejo sin selector; error del servidor; una reserva existente conserva total y seña. Anotar el resultado. Observado: correcto; solo `pricePerSlot`; sin cambios no hay pedido; la inactiva sigue inactiva; un complejo sin selector y mover con dos (segundo complejo insertado en la base descartable); error visible; las reservas conservan el total 28000.
- [x] 6.6 (usuario) Commit de T3b: `feat(panel): editar canchas desde el panel`. Hecho por el usuario en `02952c5`.

## Para el archivo (no son tareas de aplicación)

- Fusionar las delta specs según sus "Indicaciones para el archivo", incluidas las rutas corregidas (CAN-002, CAN-003, CAN-005 y CAN-015).
- Marcar el cambio N.º 10 en la hoja de ruta, según la práctica del proyecto.
