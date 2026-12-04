# Informe de verificación: correccion-sesion

Fecha: 2026-12-04. Rama `desarrollo`, HEAD `cbe7303`, árbol limpio antes y después de las corridas. Base de comparación: `15ca14f`. Modo: TDD estricto (backend). Verificación opcional: no se modificó código, tareas ni git.

## Veredicto

APROBADO CON ADVERTENCIAS. 0 críticos, 2 advertencias, 6 sugerencias.

## Tareas observadas

55 de 55 marcadas en `tasks.md`. La 4.4 es verificación manual del usuario (no repetida en esta fase). La 4.5 no aplica.

## Ejecución real

| Comando | Resultado |
|---|---|
| backend `npx.cmd tsc --noEmit` | exit 0 |
| backend `npm.cmd run test:unit` (`DATABASE_URL` inalcanzable, sin `DATABASE_URL_PRUEBA`) | exit 0, 885/885 en 46 archivos |
| `prisma migrate status` contra `reservas_prueba` (5434) | 9 migraciones, esquema al día |
| `prisma db seed` (5434) | exit 0 |
| `npm.cmd test` (5434) | exit 0, 1144/1144 en 62 archivos |
| frontend `npm.cmd run lint` | exit 0 |
| frontend `npm.cmd run build` | exit 0 |
| `git diff 15ca14f..HEAD -- backend/prisma` | vacío: sin migración nueva ni cambio de esquema |

## Matriz de cumplimiento (53 escenarios)

CUMPLE: prueba automatizada ejecutada y en verde, con el cuerpo revisado. PARCIAL: cubre solo parte del escenario. MANUAL: tarea 4.4 del usuario. SIN PRUEBA: solo inspección estática.

Totales: 35 CUMPLE, 3 PARCIAL, 7 MANUAL, 8 SIN PRUEBA.

| Requisito | Escenario | Evidencia | Estado |
|---|---|---|---|
| AUT-028 | Última renovación dentro del cupo | `sesionPersistente`: 30 renovaciones; por HTTP las 30 en 200 | CUMPLE |
| AUT-028 | Cupo superado | La 31 da 429 con sesión y tokens idénticos; HTTP 429 con el detalle | CUMPLE |
| AUT-028 | El token sirve al liberarse el cupo | 429 a 15 min menos 1 ms, 200 a los 15 min | CUMPLE |
| AUT-028 | El token del ingreso no cuenta | 30 en cadena, 31 filas | CUMPLE |
| AUT-028 | La revocación tiene prioridad | Reúso y token invalidado con cupo lleno: 401 y revoca | CUMPLE |
| AUT-028 | Simultáneas en el borde | `concurrencia`: una 200 y otra 429 | CUMPLE |
| AUT-028 | Otra sesión del mismo usuario | Prueba dedicada | CUMPLE |
| AUT-029 | Token viejo sin usar | 30 días y 1 ms, y 31 días, se borran | CUMPLE |
| AUT-029 | Token reciente | 29 días y 30 exactos se conservan | CUMPLE |
| AUT-029 | Creado hace mucho, usado hace poco | Se conserva y su reúso revoca | CUMPLE |
| AUT-029 | Usado hace más de 30 días | `it.each`: 30 días y 1 ms, y 31 días | CUMPLE |
| AUT-029 | Usado hace más de 30 días con reemplazo reciente | Borde de 15 min y purga posterior (padres escalonados) | CUMPLE |
| AUT-029 | La purga no libera cupo, padre usado hace poco | 429 y los 29 conservan `padreId` | CUMPLE |
| AUT-029 | La purga no libera cupo, padre usado hace más de 30 días | Dos recorridos suman 30 | CUMPLE |
| AUT-029 | Padres escalonados | Éxitos [1, 0, 0] y purga posterior | CUMPLE |
| AUT-029 | El presentado se conserva | Respuesta perdida con primer uso de 31 días | CUMPLE |
| AUT-029 | Presentar un token borrado | 401 sin revocar | CUMPLE |
| AUT-029 | Otras sesiones sin purgar | Prueba dedicada | CUMPLE |
| AUT-030 | Ingreso dentro del máximo | 9 activas, ninguna cerrada | CUMPLE |
| AUT-030 | Ingreso número 11 | Base y HTTP: 200, cierra la más vieja, renovar da 401 | CUMPLE |
| AUT-030 | Sesión antigua en uso | Prueba dedicada | CUMPLE |
| AUT-030 | Revocadas o vencidas | Prueba dedicada | CUMPLE |
| AUT-030 | Exceso previo | 12 sesiones, cierra 3 | CUMPLE |
| AUT-030 | Ingresos simultáneos | 5 repeticiones y prueba determinista del bloqueo del usuario | CUMPLE |
| AUT-030 | Credenciales inválidas | HTTP 401, ninguna revocada | CUMPLE |
| AUT-016 | Solo se guarda el hash | `sesionPersistente` | CUMPLE |
| AUT-016 | Sesiones independientes | Servicio y HTTP | CUMPLE |
| AUT-016 | Credenciales inválidas | `authRoles`: no se crea sesión | CUMPLE |
| AUT-016 | Usuario borrado | Sin filas y 401 | CUMPLE |
| AUT-019 | Respuesta que no llegó | Invalida el perdido y emite otro | CUMPLE |
| AUT-019 | El reemplazo nuevo funciona | Renovar con él responde bien | CUMPLE |
| AUT-019 | Reemplazo reciente conservado | El de 5 min se anula y el de 30 s sirve; borde de 60 s | CUMPLE |
| AUT-019 | Dos renovaciones tras respuesta perdida | En secuencia y en paralelo (5 repeticiones) | CUMPLE |
| AUT-023 | Límite superado | `rutasSesion`: el fallo 31 da 429 | CUMPLE |
| AUT-023 | Contadores separados | Usa un cuerpo inválido (400), no un ingreso correcto (200) | PARCIAL |
| AUT-023 | Renovaciones exitosas | 35 exitosas y otra en 200 (servicio reemplazado) | CUMPLE |
| AUT-012 | Inicio de sesión | Estático | SIN PRUEBA |
| AUT-012 | Vuelta a la página de origen | 4.4 | MANUAL |
| AUT-012 | Ingreso tras cierre voluntario | 4.4 | MANUAL |
| AUT-012 | Nueva redirección tras cierre voluntario | 4.4 | MANUAL |
| AUT-012 | Credenciales inválidas | Estático (`LoginPage.tsx:48-56`) | SIN PRUEBA |
| AUT-012 | Fallo de red | Estático | SIN PRUEBA |
| AUT-012 | Sesión con rol anterior | Estático (`sesion.ts:45-75`) | SIN PRUEBA |
| AUT-012 | Sesión sin token de refresco | Estático | SIN PRUEBA |
| AUT-012 | Token de acceso vencido al cargar | Estático | SIN PRUEBA |
| AUT-025 | Varias peticiones | Estático (`renovacionEnCurso`) | SIN PRUEBA |
| AUT-025 | Dos pestañas | Lado servidor probado; cliente estático | PARCIAL |
| AUT-025 | Dos pestañas sin Web Locks tras respuesta perdida | Lado servidor probado; cliente estático | PARCIAL |
| AUT-026 | Cierre normal | 4.4 y estático | MANUAL |
| AUT-026 | Cierre desde ruta protegida | 4.4 | MANUAL |
| AUT-026 | Otra pestaña en ruta protegida | 4.4 | MANUAL |
| AUT-026 | Sin conexión | 4.4 | MANUAL |
| AUT-026 | Cierre durante una renovación | Estático (`sesion.ts:127-137`) | SIN PRUEBA |

## Coherencia con el diseño

| Decisión | Resultado |
|---|---|
| D1 | Conforme: anulación con `createdAt` anterior a `ahora - 60 s`; `createdAt` con el reloj del servicio |
| D2 | Conforme: conteo antes de escribir y solo al emitir; resultado `limitada`, advertencia sin token y 429 |
| D3 | Conforme: mismo `inicioVentana` que el conteo; filtro de hijos acotado por `sesionId` |
| D4 | Conforme: orden de pasos, revocar y no borrar, `OPCIONES_DE_TRANSACCION` en registro e ingreso |
| D5 | Conforme: tabla copiada a `dominio-reservas` |
| D6 | Conforme: `startTransition`; la marca alternativa no hizo falta |
| D7 | Conforme: sin referencias a `leerSesion` en `frontend/src`; comentario reemplazado |

## TDD estricto

| Control | Resultado |
|---|---|
| Evidencia reportada | Sí (apply-progress en Engram) |
| Archivos de prueba existentes | 6 de 6 |
| GREEN confirmado en esta fase | Sí (885/885 unit, 1144/1144 total) |
| Triangulación | Adecuada (bordes de 60 s, 29/30, 15 min, 30 días y 9/10/12 sesiones) |
| Red de seguridad previa | Registrada; `limiteSesiones` es un archivo nuevo. La fila 1.1 no anota cifras |
| RED histórico | No reproducible; se toma lo reportado |

Salvedades declaradas por apply: la prueba determinista del bloqueo del usuario se escribió después del código (comprobada por mutación, no repetida en esta fase); las pruebas de caracterización están declaradas como tales (2.5 y parte de 3.14 y 5.2).

Distribución de pruebas: unidad pura (`reglaRotacion`, `limiteSesiones`); integración con dobles (`authRoles`, `rutasSesion`); integración con base (`sesionPersistente`, `concurrenciaRenovacionSesion`); sin E2E. Respecto de la línea base (1074 en total, 866 unit): 70 pruebas más (19 unit y 51 con base).

Calidad de aserciones: sin tautologías ni bucles que puedan no ejecutarse en lo agregado. Observación menor: `authRoles` fija las opciones exactas de la transacción (acoplamiento a la implementación).

Cobertura: omitida, no hay herramienta configurada. Linter del backend: no disponible. `tsc`, lint y build: sin errores.

## Hallazgos

### CRÍTICOS

Ninguno.

### ADVERTENCIAS

- **W1. Interacción entre AUT-028 y AUT-023.** El 429 del cupo suma un fallo al limitador por IP (`backend/src/core/middlewares/limitadorRenovacion.ts`, `skipSuccessfulRequests`; `express-rate-limit` considera éxito solo un estado menor que 400, comprobado en `node_modules`). Es una decisión confirmada por el usuario y recogida en D2, pero la delta spec no la registra y AUT-028 afirma que agotar el cupo de una sesión no debe afectar a otras sesiones. Con 30 fallos acumulados en la ventana desde una IP, incluidos estos 429, la renovación de cualquier otra sesión de esa IP responde 429. Sin prueba; deducido del código. Conviene aclararlo en AUT-023 o AUT-028 antes de fusionar la spec.
- **W2. Frontend sin pruebas automatizadas.** 8 escenarios sin evidencia de ejecución, entre ellos "Cierre durante una renovación" (AUT-026) y "Varias peticiones" (AUT-025), y 7 dependen solo de la verificación manual 4.4. Parte de los escenarios sin prueba corresponde a comportamiento que este cambio no modificó (AUT-012).

### SUGERENCIAS

- **S1 (conocido).** `orderBy` duplicado en `backend/src/modules/auth/sesion.service.ts:69`: `elegirSesionesACerrar` ya ordena.
- **S2 (conocido).** Nota de orden de bloqueos en `.claude/skills/dominio-reservas/SKILL.md:64`.
- **S3 (conocido).** Falta una prueba con base de una espera que supere `lock_timeout` (`sesion.service.ts:55`).
- **S4.** `design.md` conserva sin marcar preguntas abiertas ya resueltas; `proposal.md` conserva los criterios de éxito sin marcar y menciona un `pg_advisory_xact_lock` de la sesión, cuando el código usa `FOR UPDATE` sobre la fila.
- **S5.** Registros desactualizados: apply-progress indica 51 de 55 con la fase 6 pendiente; la sección "Avance" de `tasks.md` describe tramos "sin commitear" que ya están commiteados; `docs/bitacora.md` todavía indica que faltan tareas, apply y verificación.
- **S6.** "Contadores separados" (AUT-023) se prueba con un cuerpo inválido (400) en lugar de un ingreso correcto (200).

## Limitaciones y riesgos

- No se verificó en el navegador en esta fase.
- Riesgo residual aceptado (D1): si, tras una respuesta perdida, la segunda renovación llega más de 60 s después de la primera, se anula el reemplazo de la primera.
- No hay índice `.codegraph/` y no se inicializó; se usó lectura directa y `git diff`.
- La base descartable quedó con los datos de la corrida de pruebas; la semilla no se recargó después. No se usó el puerto 5433 ni la `DATABASE_URL` de `backend/.env`.

## Próximo paso

`sdd-archive`. Opcional antes: aclarar W1 en la delta spec.
