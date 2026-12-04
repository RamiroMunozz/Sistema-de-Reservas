# Tareas: correccion-sesion

## Review Workload Forecast

| Campo | Valor |
|-------|-------|
| Líneas cambiadas estimadas | 720 a 955 (incluye unas 75 de la corrección de la purga, U2c, y unas 120 del cierre de R3-001, U2d; sumar 25 a 35 si hace falta la marca de cierre de D6) |
| Riesgo frente al presupuesto de 400 líneas | Alto |
| PR encadenados recomendados | Sí, como tramos de commits en `desarrollo` (el proyecto no usa PR) |
| Corte sugerido | Tramo 1 (U1 y U2a), tramo 2 (U2b y U4), tramo 3 (U3) |
| Estrategia de entrega | ask-on-risk |
| Estrategia de encadenado | stacked-to-main (tramos secuenciales en `desarrollo`) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

El pronóstico previo (310 a 495) queda corto. Contra el código real aparece lo siguiente:

- Las pruebas con base son extensas: `backend/tests/sesionPersistente.test.ts` ya tiene 485 líneas y U3 sola agrega unas 130 de pruebas `db`.
- Una prueba existente ("al rotar borra los tokens de la sesión usados hace más de 30 días") deja de ser válida con la purga por creación de las tareas 3.2 y 3.5 y hay que reescribirla. Esa regla se descartó: la corrección U2c (fase 3b) devuelve la prueba a la retención por uso, que es la que describe hoy D3.
- `backend/tests/rutasSesion.test.ts` reemplaza todo `sesion.service.js` con un mock: al importar `OPCIONES_DE_TRANSACCION` desde `auth.service.ts`, el mock debe exportarla. El diseño no lo menciona.
- `docs/producto/glosario.md` afirma que cada sesión es independiente, lo que cambia con el máximo de sesiones.

La estimación cuenta código, pruebas y documentación; no cuenta los artefactos SDD ni la fusión de specs al archivar (40 a 60 líneas más).

### Unidades de trabajo sugeridas

| Unidad | Tramo | Resultado | Líneas | Comando de prueba enfocado | Escenario de ejecución | Límite de reversa | Mensaje de commit sugerido |
|--------|-------|-----------|--------|----------------------------|------------------------|-------------------|----------------------------|
| U1 | 1 | La respuesta perdida conserva los reemplazos recientes (AUT-019, AUT-025) | 100-140 | `cd backend && npm.cmd run test:unit -- reglaRotacion` y `npm.cmd run test:db -- sesionPersistente concurrenciaRenovacionSesion` (base descartable) | Prueba `db` en paralelo: dos renovaciones con el mismo token tras una respuesta perdida y renovación posterior con ambos reemplazos | Filtro de anulación, `createdAt` del reloj del servicio, comentario del cliente y sus pruebas | `fix(auth): conservar los reemplazos recientes ante una respuesta perdida` |
| U2a | 1 | Cupo de 30 renovaciones cada 15 minutos por sesión (AUT-028, AUT-023) | 140-200 | `cd backend && npm.cmd run test:unit -- reglaRotacion rutasSesion` y `npm.cmd run test:db -- sesionPersistente concurrenciaRenovacionSesion` | Prueba `db` por HTTP: 30 renovaciones en 200 y la 31 en 429 sin efectos | Conteo, resultado `limitada`, 429 y sus pruebas; U1 queda intacta | `feat(auth): limitar a 30 cada 15 minutos las renovaciones por sesión` |
| U2b | 2 | Purga de tokens por fecha de creación (AUT-029) | 70-110 | `cd backend && npm.cmd run test:unit -- reglaRotacion` y `npm.cmd run test:db -- sesionPersistente` | Prueba `db`: rotación con un hermano nunca usado de 31 días | Solo el `deleteMany` de la purga, `limitePurga` y sus pruebas | `fix(auth): purgar los tokens de refresco por fecha de creación` |
| U2c | Corrección previa al tramo 3 | Los tokens usados se retienen 30 días desde su uso; los nunca usados, desde su creación (AUT-029, R1-001, R3-001) | 70-80 | `cd backend && npm.cmd run test:db -- sesionPersistente concurrenciaRenovacionSesion` (base descartable) | Prueba `db`: purga combinada con el cupo, con un padre creado hace 31 días y usado recién | Solo el `where` del `deleteMany`, sus comentarios y sus pruebas | `fix(auth): retener los tokens de refresco usados 30 días desde su uso` |
| U2d | Corrección previa al tramo 3 | La purga conserva todo token con un reemplazo dentro de la ventana del cupo (AUT-028, AUT-029, R3-001) | 115-130 | `cd backend && npm.cmd run test:db -- sesionPersistente concurrenciaRenovacionSesion` (base descartable) | Prueba `db`: tres recorridos de purga y cupo con respuestas perdidas sobre padres usados hace más de 30 días | El filtro de hijos del `deleteMany`, la exclusión del presentado que reemplaza, sus comentarios y sus pruebas | `fix(auth): retener los tokens de refresco usados 30 días desde su uso sin liberar cupo` |
| U4 | 2 | El cierre voluntario no deja la página anterior; renombre (AUT-012, AUT-026) | 12-20 (+25-35) | `cd frontend && npm.cmd run lint && npm.cmd run build` | Prueba manual en el navegador (tarea 4.4) | Solo archivos del frontend | `fix(frontend): ingresar al inicio después de cerrar sesión` |
| U3 | 3 | Máximo de 10 sesiones activas por usuario (AUT-030, AUT-016) | 220-300 | `cd backend && npm.cmd run test:unit -- limiteSesiones authRoles rutasSesion` y `npm.cmd run test:db -- sesionPersistente concurrenciaRenovacionSesion` | Prueba `db`: ingreso por HTTP con 10 sesiones activas e ingresos simultáneos | Archivo de la regla, bloqueos de `crearSesion`, opciones de transacción, pruebas y documentación | `feat(auth): limitar a 10 las sesiones activas por usuario` |

Totales por tramo: tramo 1, 240 a 340; tramo 2, 80 a 165; correcciones U2c y U2d, 185 a 210; tramo 3, 220 a 300. Cada tramo queda por debajo de 400 líneas.

### Orden y paralelismo

| Fase | Unidad | Depende de | Ejecución |
|------|--------|------------|-----------|
| 0 | Preparación | Nada | Secuencial, primero |
| 1 | U1 | Fase 0 | Secuencial |
| 2 | U2a | U1 (el conteo necesita `createdAt` del reloj del servicio; mismo método `rotar`) | Secuencial |
| 3 | U2b | U2a (mismo método `rotar`) | Secuencial |
| 3b | U2c | U2b (corrige su `deleteMany`) | Secuencial, antes de la fase 5 |
| 3c | U2d | U2c (mismo `deleteMany`) | Secuencial, antes de la fase 5 |
| 4 | U4 | U1 solo porque ambas editan `frontend/src/api/sesion.ts` | Puede ir en paralelo con las fases 2, 3 y 5 |
| 5 | U3 | U1 (`createdAt` en `crearSesion`); comparte archivo con U2a y U2b | Secuencial después de la fase 3 si hay un solo escritor |
| 6 | Verificación final | Todas | Secuencial, al final |

Reglas de la ejecución: TDD estricto en el backend (RED observado antes de cada GREEN; no se declara un RED que no se vio). Las pruebas `db` y `npm test` corren solo contra `reservas_prueba` (puerto 5434), con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en línea y la semilla recién cargada. Si el clasificador de permisos impide correrlas al agente, las corre el usuario. Los commits los hace el usuario; el agente deja los cambios y propone el mensaje. No hay migración.

### Decisiones confirmadas por el usuario (2026-12-04)

- Entrega en los tres tramos sugeridos, cada uno con sus commits en `desarrollo`, sin PR.
- El 429 del cupo sí cuenta como intento fallido del limitador por IP (como dice D2). Las tareas se ejecutan como están y `limitadorRenovacion.ts` no se toca.
- El tramo 3 (497 líneas, sobre un presupuesto de 400) se entrega completo con `size:exception`, aceptada por el usuario el 2026-12-04: la mayor parte son pruebas.

### Contexto de la decisión sobre el 429

¿El 429 del cupo de renovaciones cuenta como intento fallido del limitador por IP (AUT-023)?

- **Diseño (D2, "Efecto lateral aceptado"):** sí cuenta, porque el limitador usa `skipSuccessfulRequests`. En "Preguntas abiertas" queda como punto a alinear con la delta spec.
- **Delta spec:** no lo dice de forma explícita. AUT-023 limita "intentos fallidos" y solo excluye las renovaciones exitosas; AUT-028 dice que no se agrega otro limitador por IP.
- **Tareas que dependen:** 2.3, 2.5 y 2.7. Con la respuesta "sí cuenta", se ejecutan como están y no se toca el limitador. Con "no cuenta", antes de la fase 2 hay que agregar tareas para modificar `backend/src/core/middlewares/limitadorRenovacion.ts` (distinguir el 429 del cupo), una prueba RED en `backend/tests/rutasSesion.test.ts` y el ajuste de AUT-023 en la delta spec y de D2 en el diseño (unas 20 a 40 líneas más en U2a).
- Ninguna tarea fija por prueba este comportamiento mientras no se confirme.

## Avance

Tramo 1 (fases 0, 1 y 2) aplicado el 2026-12-04, sin commitear. Línea base: `tsc` sin errores, `test:unit` 866 de 866 y `npm test` 1074 de 1074. Al cierre del tramo: `tsc` sin errores, `test:unit` 874 de 874 (con `DATABASE_URL` inalcanzable) y `npm test` 1097 de 1097 contra `reservas_prueba`. 372 líneas cambiadas (U1: 133; U2a: 239). El parche de U1 para separar los commits quedó en `.git/correccion-sesion-u1.patch`. El tramo 1 se commiteó en `9fa5523`, `88497f0` y `2c1f988`.

Tramo 2 (fases 3 y 4) aplicado el 2026-12-04, sin commitear. El usuario hizo la verificación manual 4.4 en el navegador y los cinco casos pasaron (tras el cierre voluntario, el nuevo ingreso lleva a `/principal`, el destino de `/`); la 4.5 no aplica. Línea base: pruebas `db` de sesión 42 de 42 y `reglaRotacion` 22 de 22. RED observado: `unit` 2 fallos de 24 y `db` 6 fallos de 47. Al cierre: `tsc` sin errores, `test:unit` 876 de 876 (con `DATABASE_URL` inalcanzable), pruebas `db` de sesión 52 de 52, y lint y build del frontend correctos. No se corrió `npm.cmd test` completo (corresponde a la fase 6). 164 líneas cambiadas de código y pruebas (U2b: 146; U4: 18).

Corrección U2c (fase 3b) aplicada el 2026-12-04, sin commitear, antes del tramo 3. Línea base: pruebas `db` de sesión 52 de 52 y `reglaRotacion` 24 de 24. RED observado: `db` 5 fallos de 58. Al cierre: `tsc` sin errores, `test:unit` 876 de 876 (con `DATABASE_URL` inalcanzable) y pruebas `db` de sesión 58 de 58. No se corrió `npm.cmd test` completo (fase 6). 73 líneas cambiadas de código y pruebas. Total al cierre de esa corrección: 35 de 49 tareas.

Corrección U2d (fase 3c) aplicada el 2026-12-04, sin commitear, sobre U2c y antes del tramo 3, para cerrar el camino residual de R3-001. Línea base: pruebas `db` de sesión 58 de 58 y `reglaRotacion` 24 de 24. RED observado: `db` 4 fallos de 65 (59 renovaciones en lugar de 30 en los dos recorridos medidos, 40 en los padres escalonados y el borde de 15 minutos menos 1 ms). Al cierre: `tsc` sin errores, `test:unit` 876 de 876 (con `DATABASE_URL` inalcanzable) y pruebas `db` de sesión y concurrencia 65 de 65. No se corrió `npm.cmd test` completo (fase 6). Sin migración. Total: 41 de 55 tareas (quedan las 10 de la fase 5 y las 4 de la fase 6).

Tramo 3 (fase 5, U3) aplicado el 2026-12-04, sin commitear. Línea base: `tsc` sin errores, `test:unit` 876 de 876 y pruebas `db` de sesión y concurrencia 65 de 65. RED observado: `limiteSesiones.test.ts` sin el módulo, `db` 10 fallos de 78 y `authRoles` 2 fallos (opciones de transacción). En el primer GREEN quedó 1 fallo de 78 por una expectativa errónea de la prueba (el segundo ingreso borra la sesión que cerró el primero); se corrigió la prueba. El caso de trece ingresos sin sesiones previas pasaba también sin el bloqueo del usuario: se reemplazó por una prueba determinista, escrita después del código y comprobada por mutación (sin ese bloqueo quedan 11 activas). Sin el bloqueo de las sesiones fallan 2 pruebas. Al cierre: `tsc` sin errores, `test:unit` 885 de 885 (con `DATABASE_URL` inalcanzable) y pruebas `db` 78 de 78. Se aclaró además el comentario de la prueba de purga (R2-001). No se corrió `npm.cmd test` completo (fase 6). Sin migración. 497 líneas cambiadas (código 75, pruebas 401, documentación 21), por encima de las 400 del presupuesto. Total: 51 de 55 tareas (quedan las 4 de la fase 6).

Fase 6, avance parcial (2026-12-04): 6.1 y 6.3 en verde (`tsc` sin errores, `test:unit` 885 de 885 en 46 archivos con `DATABASE_URL` inalcanzable, lint y build del frontend correctos). 6.2 y 6.4 quedaron en espera porque Docker no respondía.

Fase 6 completa (2026-12-04): `npm test` 1144 de 1144 en 62 archivos contra `reservas_prueba`, sin migraciones pendientes y con la semilla recién cargada. Repaso: los siete criterios de éxito de la propuesta tienen evidencia (pruebas `db` y `unit` para el servidor, verificación manual 4.4 del usuario para el cierre voluntario, búsqueda sin referencias a `leerSesion`). No hay migración nueva desde `15ca14f`. Limitación: el frontend no tiene pruebas automatizadas; "Cierre durante una renovación" (AUT-026) y los escenarios de cliente de AUT-025 no figuran entre los casos verificados a mano en 4.4. El repaso de los escenarios del servidor se hizo por nombre de prueba, no leyendo cada cuerpo. Total: 55 de 55 tareas.

## Fase 0: Preparación

- [x] 0.1 Confirmar que la base descartable `reservas_prueba` está encendida, con las migraciones aplicadas y la semilla recién cargada, según `docs/operacion/variables-entorno.md` (read-only).
- [x] 0.2 Registrar la línea base antes de editar: `npx.cmd tsc --noEmit`, `npm.cmd run test:unit` y `npm.cmd test` desde el directorio del backend, con el total de pruebas de cada corrida.

## Fase 1: U1, respuesta perdida (D1; AUT-019, AUT-025)

- [x] 1.1 RED (`unit`): en `backend/tests/reglaRotacion.test.ts`, probar que `limiteAnulacionRespuestaPerdida(ahora)` devuelve exactamente `ahora` menos 60 s. Registrar el fallo observado.
- [x] 1.2 RED (`db`): en `backend/tests/sesionPersistente.test.ts`, con el reloj inyectado: renovar T0, avanzar 5 minutos y renovar T0 dos veces seguidas; T1 queda invalidado y renovar con los dos reemplazos nuevos responde 200 sin revocar (escenario "Dos renovaciones tras una respuesta perdida"). Fallo esperado hoy: el primero de los dos queda invalidado y renovar con él revoca la sesión.
- [x] 1.3 RED (`db`): en el mismo `backend/tests/sesionPersistente.test.ts`, cubrir el límite (un reemplazo de exactamente 60 s no se anula; uno de 60 s y 1 ms sí) y el escenario "Reemplazo reciente conservado".
- [x] 1.4 RED (`db`): en `backend/tests/concurrenciaRenovacionSesion.test.ts`, preparar la respuesta perdida con un `SesionService` de reloj atrasado 5 minutos, renovar el mismo token dos veces con `Promise.all` y comprobar que los dos reemplazos permiten renovar y la sesión sigue vigente (AUT-025, "Dos pestañas sin Web Locks tras una respuesta perdida").
- [x] 1.5 GREEN: agregar `limiteAnulacionRespuestaPerdida` en `backend/src/modules/auth/reglaRotacion.ts`.
- [x] 1.6 GREEN: en `backend/src/modules/auth/sesion.service.ts`, agregar al `updateMany` de `respuesta_perdida` el filtro `createdAt` con `lt` del límite, y escribir `createdAt: ahora` en el token nuevo de `rotar`, y en la sesión y su primer token de `crearSesion`.
- [x] 1.7 Reemplazar el comentario sobre `conCandado` en `frontend/src/api/sesion.ts` por el texto de D7.
- [x] 1.8 REFACTOR y verificación de U1: `test:unit`, las pruebas `db` de sesión (incluidas las existentes de "respuesta perdida" y de token invalidado) y `tsc` en verde. Registrar RED y GREEN observados.

## Fase 2: U2a, cupo de renovaciones por sesión (D2; AUT-028, AUT-019, AUT-023)

- [x] 2.1 RED (`unit`): en `backend/tests/reglaRotacion.test.ts`, probar `VENTANA_CUPO_MS` (15 min), `CUPO_RENOVACIONES` (30), `inicioVentanaCupo`, y `superaCupo` con 29 (falso) y 30 (verdadero).
- [x] 2.2 RED (`db`): en `backend/tests/sesionPersistente.test.ts`, cubrir: la renovación 30 responde 200 y el token del ingreso no cuenta; la 31 lanza 429 sin efectos (token presentado sin cambios, sin fila nueva, `venceEn` igual, sesión sin revocar) y registra una advertencia con el id de la sesión y sin el token; pasados 15 minutos el mismo token sirve; otra sesión del mismo usuario no se ve afectada.
- [x] 2.3 RED (`db`): en `backend/tests/sesionPersistente.test.ts`, cubrir la prioridad y el HTTP: con el cupo lleno, un reúso y un token invalidado responden 401 y revocan; una respuesta perdida con el cupo lleno no invalida reemplazos; por HTTP, la renovación 31 responde 429 con detalle "Demasiados intentos. Probá de nuevo más tarde.".
- [x] 2.4 RED (`db`): en `backend/tests/concurrenciaRenovacionSesion.test.ts`, con 29 renovaciones en la ventana, dos renovaciones simultáneas dan una 200 y otra 429 (escenario "Renovaciones simultáneas en el borde del cupo").
- [x] 2.5 Prueba de ruta (`unit`) en `backend/tests/rutasSesion.test.ts`: cuando `renovar` lanza el `AppError` 429, la ruta responde 429 con ese detalle. Es de caracterización (el servicio está reemplazado por un mock y puede pasar sin código nuevo): no declararla como RED. Las pruebas existentes de AUT-023 siguen en verde.
- [x] 2.6 GREEN: agregar `VENTANA_CUPO_MS`, `CUPO_RENOVACIONES`, `inicioVentanaCupo` y `superaCupo` en `backend/src/modules/auth/reglaRotacion.ts`.
- [x] 2.7 GREEN: en `backend/src/modules/auth/sesion.service.ts`, cuando la decisión es emitir y antes de cualquier escritura, contar los tokens de la sesión con `padreId` no nulo y `createdAt` posterior al inicio de la ventana; agregar el resultado `limitada` y, fuera de la transacción, la advertencia en el log con el id de la sesión y el `AppError` 429.
- [x] 2.8 REFACTOR y verificación de U2a: `test:unit`, pruebas `db` de sesión y `tsc` en verde. Registrar RED y GREEN observados.

## Fase 3: U2b, purga por fecha de creación (D3; AUT-029)

- [x] 3.1 RED (`unit`): en `backend/tests/reglaRotacion.test.ts`, probar `RETENCION_TOKENS_MS` (30 días) y `limitePurga(ahora)` con el valor exacto.
- [x] 3.2 RED (`db`): en `backend/tests/sesionPersistente.test.ts`, reescribir "al rotar borra los tokens de la sesión usados hace más de 30 días": con la purga por creación, en su línea de tiempo se borran los dos primeros tokens y quedan 2, no 3.
- [x] 3.3 RED (`db`): en `backend/tests/sesionPersistente.test.ts`, cubrir: un reemplazo nunca usado de 31 días se borra; uno de 29 días se conserva; el token presentado de 31 días se conserva; presentar un token borrado responde 401 sin revocar; los tokens de otra sesión no se borran; una renovación rechazada o con 429 no purga.
- [x] 3.4 GREEN: agregar `RETENCION_TOKENS_MS` y `limitePurga` en `backend/src/modules/auth/reglaRotacion.ts`.
- [x] 3.5 GREEN: en `backend/src/modules/auth/sesion.service.ts`, reemplazar el `deleteMany` por el de la versión inicial de D3, luego descartada (`createdAt` anterior a `limitePurga`, excluido el token presentado) y quitar `RETENCION_TOKENS_USADOS_MS`.
- [x] 3.6 REFACTOR y verificación de U2b: `test:unit`, pruebas `db` de sesión y `tsc` en verde. Registrar RED y GREEN observados.

## Fase 3b: U2c, corrección de la regla de purga (D3; AUT-029; hallazgos R1-001 y R3-001)

Regla aprobada por el usuario (2026-12-04): reemplaza la purga por creación de las tareas 3.2 y 3.5.

- [x] 3.7 RED (`db`): en `backend/tests/sesionPersistente.test.ts`, cubrir los tokens usados: creado hace 40 días y usado hace 29 o exactamente 30 se conserva; usado hace 30 días y 1 ms o hace 31 se borra; uno creado hace 35 días y usado hace 10 se conserva y su reúso revoca. Reescribir la prueba de la línea de tiempo: quedan 3 tokens, no 2. El borrado de los nunca usados de más de 30 días ya estaba cubierto.
- [x] 3.8 RED (`db`): en el mismo archivo, purga combinada con el cupo (R3-001): padre creado hace 31 días y usado recién, 29 reemplazos y una renovación desde uno de ellos; la siguiente responde 429 y los 29 conservan su `padreId`.
- [x] 3.9 GREEN: en `backend/src/modules/auth/sesion.service.ts`, borrar los usados con `usadoEn` anterior al límite y los nunca usados con `createdAt` anterior al límite, sin el presentado; ajustar los comentarios de la purga, del conteo del cupo y de `reglaRotacion.ts`.
- [x] 3.10 Verificar que excluir el token presentado sigue siendo necesario: al quitar la exclusión falla "conserva el token presentado en una respuesta perdida de hace más de 30 días". Restaurada.
- [x] 3.11 Verificar si R3-001 queda cerrado por completo. No queda: con reemplazos emitidos por "respuesta perdida" más de 30 días después (o justo antes del día 30) del primer uso del padre, se midieron 59 renovaciones exitosas en 15 minutos con una sonda temporal contra la base descartable, borrada después (detalle en D2 del diseño). En ese momento quedó pendiente de decisión; se corrigió después en la fase 3c.
- [x] 3.12 Actualizar la delta spec (AUT-029), el diseño (D2, D3 y tablas), la propuesta y estas tareas; verificar `tsc`, `test:unit` y las pruebas `db` de sesión y concurrencia.

## Fase 3c: U2d, cierre del camino residual de R3-001 (D2, D3; AUT-028, AUT-029)

Corrección aprobada por el usuario (2026-12-04): la purga no borra un token mientras tenga reemplazos creados dentro de la ventana del cupo. Sin migración.

- [x] 3.13 RED (`db`): en `backend/tests/sesionPersistente.test.ts`, cubrir que quedan limitados a 30 los dos recorridos medidos (padre usado los días 0 y 20 y presentado el día 40; padre presentado un minuto antes del día 30 y renovación un minuto después) y tres padres de primer uso escalonado, que además se borran al salir sus reemplazos de la ventana. Observado: 59, 59 y 40 renovaciones.
- [x] 3.14 RED (`db`): en el mismo archivo, cubrir el borde: un padre usado hace 31 días se conserva con un reemplazo de 15 minutos menos 1 ms (fallo observado) y se borra con uno de exactamente 15 minutos, de 15 minutos y 1 ms o de una hora (de caracterización: ya pasaban).
- [x] 3.15 GREEN: en `backend/src/modules/auth/sesion.service.ts`, excluir del `deleteMany` los tokens con un hijo creado después de `inicioVentana`, el mismo valor que usa el conteo; actualizar los comentarios del conteo (R2-001), de la purga y de `reglaRotacion.ts`.
- [x] 3.16 REFACTOR: quitar `id: { not: token.id }`, que el filtro de hijos ya cubre (el presentado acaba de recibir un reemplazo). Comprobado: al quitar el filtro de hijos fallan 5 de 65, incluida la prueba de respuesta perdida de más de 30 días; restaurado.
- [x] 3.17 REFACTOR: acotar el filtro de hijos por `sesionId`. Sin eso, la consulta de Prisma recorría los tokens de todas las sesiones; con eso usa el índice por sesión (comprobado con el SQL generado y `EXPLAIN` sobre 100.000 filas revertidas en la base descartable).
- [x] 3.18 Actualizar la delta spec (AUT-029), el diseño (D2, D3, tablas y preguntas abiertas), la propuesta y estas tareas (incluida la referencia a D3 del pronóstico, R2-002); verificar `tsc`, `test:unit` y las pruebas `db` de sesión y concurrencia.

## Fase 4: U4, cierre voluntario y renombre (D6, D7; AUT-012, AUT-026)

- [x] 4.1 En `frontend/src/components/Navbar.tsx`, ejecutar `logout()` y la navegación al ingreso dentro de un mismo `startTransition`.
- [x] 4.2 Renombrar `leerSesion` a `restaurarSesionODescartar` en `frontend/src/api/sesion.ts` y en `frontend/src/context/AuthContext.tsx`; comprobar que no queda ninguna referencia al nombre anterior en el código del frontend.
- [x] 4.3 Verificar `npm.cmd run lint` y `npm.cmd run build` en el frontend, en verde.
- [x] 4.4 Verificación manual en el navegador, registrando el resultado de cada caso: cerrar sesión en la página de mis reservas y en el panel y volver a ingresar (mismo usuario y otro) lleva al inicio; abrir después mis reservas sin sesión y entrar vuelve a mis reservas; otra pestaña en una ruta protegida conserva su origen; sin servidor, el cierre borra las tres claves.
- [x] 4.5 (No aplica: 4.4 pasó.) Solo si 4.4 falla en el destino tras el cierre: agregar la marca de cierre voluntario de D6 en `frontend/src/context/AuthContext.tsx` y leerla en `frontend/src/components/ProtectedRoute.tsx`, sin `setState` síncrono en un `useEffect`; repetir 4.3 y 4.4. Si 4.4 pasa, marcar como no aplica.

## Fase 5: U3, máximo de 10 sesiones activas (D4, D5; AUT-030, AUT-016)

- [x] 5.1 RED (`unit`): crear `backend/tests/limiteSesiones.test.ts` para `elegirSesionesACerrar`: 9 activas no cierra ninguna; 10 cierra la de menor `venceEn`; 12 cierra las 3 más viejas; empates por `createdAt` y después por `id`; entrada desordenada; `MAXIMO_SESIONES_ACTIVAS` vale 10.
- [x] 5.2 RED (`db`): en `backend/tests/sesionPersistente.test.ts`, cubrir los escenarios de AUT-030: 9 activas no cierra; el ingreso 11 responde 200 por HTTP, revoca la de actividad más vieja y renovar con su token da 401; una sesión vieja renovada hace poco sobrevive; revocadas y vencidas no cuentan; un exceso previo queda en 10; las sesiones de otro usuario no cambian.
- [x] 5.3 RED (`db`): en `backend/tests/concurrenciaRenovacionSesion.test.ts`, cubrir: con 10 activas, dos ingresos simultáneos dejan exactamente 10 con las dos nuevas; con 9, tres en paralelo dejan 10; un ingreso y la renovación de la sesión más vieja en paralelo terminan sin error de bloqueo. Abrir las sesiones de la prueba con las mismas opciones de transacción que el servicio.
- [x] 5.4 GREEN: crear `backend/src/modules/auth/limiteSesiones.ts` con `MAXIMO_SESIONES_ACTIVAS`, `SesionActiva` y `elegirSesionesACerrar`.
- [x] 5.5 Adaptar los mocks antes de tocar el servicio: en `backend/tests/authRoles.test.ts` agregar `$executeRaw`, `$queryRaw` y, en `sesionUsuario`, `findMany` y `updateMany`; en `backend/tests/rutasSesion.test.ts` hacer que el mock del servicio de sesión exporte también `OPCIONES_DE_TRANSACCION` (sin eso, el registro y el ingreso fallan al importarla).
- [x] 5.6 GREEN: en `backend/src/modules/auth/sesion.service.ts`, aplicar en `crearSesion` el orden de D4 (`lock_timeout`, usuario `FOR NO KEY UPDATE`, borrado de revocadas y vencidas, sesiones `FOR UPDATE`, relectura de activas, revocación de las sobrantes y alta), anotar que el orden por `venceEn` supone la vigencia fija, y exportar `OPCIONES_DE_TRANSACCION`.
- [x] 5.7 GREEN: en `backend/src/modules/auth/auth.service.ts`, pasar `OPCIONES_DE_TRANSACCION` a las dos transacciones (`register` y `login`).
- [x] 5.8 Documentar en `.claude/skills/dominio-reservas/SKILL.md` el máximo de sesiones, el archivo de la regla y la tabla de orden de bloqueos de D5.
- [x] 5.9 Actualizar en `docs/producto/glosario.md` las filas de sesión y token de refresco: máximo de 10 activas, cupo de renovaciones y purga.
- [x] 5.10 REFACTOR y verificación de U3: `test:unit`, pruebas `db` de sesión y `tsc` en verde. Registrar RED y GREEN observados.

## Fase 6: Verificación final

- [x] 6.1 En el backend: `npx.cmd tsc --noEmit` y `npm.cmd run test:unit` con una `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`.
- [x] 6.2 Con la semilla recargada en la base descartable: `npm.cmd test` completo, incluida la regresión de pagos, webhook, reserva de invitado y OAuth de Mercado Pago.
- [x] 6.3 En el frontend: `npm.cmd run lint` y `npm.cmd run build`.
- [x] 6.4 Repasar los criterios de éxito de la propuesta y los escenarios de la delta spec, y registrar lo fallido, omitido o pendiente. Confirmar que no se creó ninguna migración.
