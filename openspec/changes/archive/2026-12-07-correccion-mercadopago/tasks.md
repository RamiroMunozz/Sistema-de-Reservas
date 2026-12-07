# Tareas: correccion-mercadopago

Base de código: `desarrollo` en `96d2d2a` (los commits posteriores son de documentación). Entradas: `proposal.md`, `design.md` y las delta specs de este cambio (`specs/negocios/spec.md` y `specs/pagos/spec.md`). Las referencias D1 a D7 son las decisiones del diseño.

## Pronóstico de carga de revisión (Review Workload Forecast)

| Campo | Valor |
|-------|-------|
| Líneas autoradas estimadas | 445-617 en total (adiciones más eliminaciones) |
| Riesgo contra el presupuesto de 400 líneas | Medio (se mide por tramo; T1a queda cerca del límite) |
| PR encadenados recomendados | Sí (como tramos secuenciales: commits en `desarrollo`, sin ramas ni PR) |
| División sugerida | T1a → T1b → T2, cada uno con su commit y su revisión |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | stacked-to-main |

Decision needed before apply: No
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: Medium

La división de T1 en T1a y T1b la aprobó el usuario. Los commits los hace el usuario; los agentes no commitean ni publican. Los artefactos de planificación se commitean aparte, como documentación, y no cuentan en el presupuesto de los tramos de código.

### Pronóstico por tramo

| Tramo | Líneas estimadas | Riesgo contra 400 | Contenido principal |
|-------|------------------|-------------------|---------------------|
| T1a | 295-390 | Medio, en el borde | `state` consumido al guardar |
| T1b | 80-112 | Bajo | Tope de 5 `state` por negocio |
| T2 | 70-115 | Bajo | 404 del webhook (bloqueado) y documentación |

Contingencia de T1a: si al aplicar supera unas 380 líneas autoradas, el apply se detiene y consulta al usuario antes de seguir. La salida prevista por el diseño es llevar las dos pruebas con base (tareas 1.3 y 1.4, 65-85 líneas) a un commit propio inmediatamente posterior. No se recortan pruebas ni comentarios para entrar en el presupuesto.

### Unidades de trabajo

| Unidad | Objetivo | Commit | Comando de prueba enfocado (desde `backend/`) | Arnés de ejecución | Límite de reversa |
|--------|----------|--------|-----------------------------------------------|--------------------|-------------------|
| T1a | Una desconexión nunca queda deshecha por un callback en vuelo (NEG-017, NEG-019) | 1 | `npm.cmd run test:unit -- oauthMercadoPago conexionMercadoPago rutasMercadoPagoDueno`; `npm.cmd run test:db -- aislamientoMercadoPago concurrenciaRenovacionMercadoPago` | Prueba `db` de la carrera con bloqueos reales de PostgreSQL contra `reservas_prueba` (puerto 5434) y canje simulado | `git revert` del commit; sin migración; reaparece la carrera |
| T1b | Máximo 5 `state` por negocio (NEG-015) | 2 | `npm.cmd run test:unit -- oauthMercadoPago`; `npm.cmd run test:db -- aislamientoMercadoPago` | Prueba `db` del sexto inicio contra `reservas_prueba` | `git revert` del commit; las filas de más vencen solas |
| T2 | Un 404 de la consulta inicial responde 200 (PAG-017, PAG-028) y documentación de (e) | 3 | `npm.cmd run test:unit -- webhookPago` | Verificación manual del usuario (tarea 3.1); las pruebas del webhook con `supertest` | `git revert` del commit; la regla no escribe datos |

### Secuencia y paralelismo

| Bloque | Depende de | Puede ir en paralelo con |
|--------|-----------|--------------------------|
| T1a | Nada | 3.1 y 3.2 |
| T1b | T1a commiteado (mismos archivos: servicio OAuth y sus pruebas) | 3.1 y 3.2 |
| 3.1 verificación manual (usuario) | Nada | T1a y T1b |
| 3.2 hoja de ruta | Nada | T1a y T1b (commiteada en `b677de8`) |
| Fase 4 (código del 404) | 3.1 con resultado 404 o 200, y T1b commiteado | Nada |
| Fase 5 cierre | T1a, T1b y T2 | Nada |

Dentro de cada tramo las tareas son secuenciales (RED, GREEN, REFACTOR) y las ejecuta un solo escritor. La reconexión de `principal` de la tarea 3.1 usa el backend local: conviene hacerla cuando no haya un apply a medio editar.

## Reglas de ejecución

- TDD estricto en el backend: el RED se observa y se registra en `apply-progress` antes de escribir el código de producción. Las caracterizaciones sin RED honesto se registran como "caracterización, sin RED; no vacuidad comprobada con <alteración>", y la alteración se revierte antes del commit.
- Comandos desde `backend/`: `npm.cmd run test:unit`, `npx.cmd tsc --noEmit`. Docker con `docker.exe`.
- Las pruebas `db` se corren solo contra `reservas_prueba`, con las dos variables definidas en la misma consola de PowerShell antes de migrar, sembrar y probar. La semilla se recarga antes de cada corrida:

  ```powershell
  $env:DATABASE_URL = "postgresql://prueba:prueba@localhost:5434/reservas_prueba"
  $env:DATABASE_URL_PRUEBA = $env:DATABASE_URL
  npx.cmd prisma migrate deploy; npx.cmd prisma db seed; npm.cmd test
  ```

- Nunca se usa la URL del archivo de entorno del backend, y ningún agente lee archivos de entorno.
- Si el clasificador de permisos bloquea las pruebas `db`, las corre el usuario, también la corrida RED.
- Cero `any`, lógica en servicios, UTC estricto y todo en español. Cada borrado de `state` filtra por negocio. Ningún token, `code` ni `state` llega a los registros.

## Fase 1: Tramo T1a, `state` consumido al guardar (295-390 líneas)

- [x] 1.0 (usuario) Commitear aparte, como documentación y sin código, los artefactos de planificación pendientes: `openspec/changes/correccion-mercadopago/design.md` y `openspec/changes/correccion-mercadopago/tasks.md`. **Desviación:** se commitearon junto con el código en `b677de8`.
- [x] 1.1 Ayudante `crearStateDePrueba(idNegocio): Promise<string>` en `backend/tests/ayudantes/negociosDePrueba.ts` (D7): inserta un `state` con hash aleatorio y vencimiento a 10 minutos y devuelve el `id`. Requisito: soporte de NEG-017.
- [x] 1.2 Adaptar las llamadas directas con base (D7), todavía en verde con el código actual: ayudante local `guardar(idNegocio, tokens)` en `backend/tests/aislamientoMercadoPago.test.ts` para las 10 llamadas a `guardarConexion`, y cuarto argumento con `crearStateDePrueba` en `backend/tests/concurrenciaRenovacionMercadoPago.test.ts`. El caso existente "consultar y desconectar A no toca B" sigue cubriendo la desconexión posterior al guardado (NEG-019).
- [x] 1.3 RED `db`, carrera con la desconexión, en `backend/tests/aislamientoMercadoPago.test.ts` (NEG-019 "Desconexión durante un callback en curso"; NEG-017 "Desconexión entre el canje y el guardado"): conexión previa `CONECTADA`, `state` nuevo, canje retenido con las señales `canjeEnCurso` y `soltarCanje` (espera protegida con un plazo de 5 s y mensaje claro), `desconectar` en medio. Esperado: `"error"`, fila `DESCONECTADA` sin tokens ni vencimiento, sin `state` del negocio y registro sin `code` ni tokens. RED observado: hoy da `"conectado"` y la fila vuelve a `CONECTADA`.
- [x] 1.4 RED `db`, dos callbacks simultáneos con canjes que prosperan, reemplazando el caso "dos consumos simultáneos" en `backend/tests/aislamientoMercadoPago.test.ts` (NEG-017 "Dos canjes que prosperan"): barrera que se abre con la segunda llamada o a los 2 s, cuentas distintas por `code`. Esperado: los dos se cumplen, uno `"conectado"` y otro `"error"`, 2 canjes, una sola conexión, ningún `state` y ningún aviso de "cambió de cuenta". RED observado: hoy el segundo se rechaza con 400.
- [x] 1.5 RED `unit` de `guardarConexion` en `backend/tests/conexionMercadoPago.test.ts` (NEG-017, NEG-019, D1, D2): constante `ID_ESTADO` como cuarto argumento en las 9 llamadas; en el `beforeEach` del `describe` de `guardarConexion`, `borrarStates` devuelve `{ count: 1 }` y registra el evento `consumirState`. Casos nuevos: (a) consume bajo el bloqueo, después de releer el negocio y antes del `upsert`, con `where` exactamente `{ id, negocioId }`, sin `venceEn` (NEG-017 "`state` que vence durante el canje"); (b) con `count: 0` lanza `StateNoDisponibleError`, sin `upsert`, sin aviso de cambio de cuenta y sin `commit`.
- [x] 1.6 RED `unit` de `procesarCallback` en `backend/tests/oauthMercadoPago.test.ts` (NEG-016, NEG-017, D3, D4): éxito llama a `guardarConexion(negocio, tokens, ahora, idEstado)` sin borrar al llegar; el negocio sale de la fila del `state`; `state` inexistente o consumido responde 400 con `findUnique` nulo; `state` vencido responde 400 y borra con `{ id, negocioId }`; `it.each` de salidas en error (rechazo, sin `code`, negocio inactivo, canje fallido, guardado fallido) con un único borrado `{ id, negocioId }` posterior al canje cuando lo hubo; `StateNoDisponibleError` da `"error"` con `console.warn` sin `code` ni `state` y sin `console.error`; si la relectura del negocio lanza, la excepción se propaga y el `state` igual se descarta.
- [x] 1.7 Ajustar "un state reutilizado responde 400" en `backend/tests/rutasMercadoPagoDueno.test.ts` para simular `buscarEstado` nulo (NEG-017 "`state` reutilizado").
- [x] 1.8 GREEN: `StateNoDisponibleError` en `backend/src/modules/mercadopago/errores.ts` (extiende `Error`, mensaje fijo sin datos, D3).
- [x] 1.9 GREEN: `guardarConexion` con `idEstado` obligatorio en `backend/src/modules/mercadopago/conexionMercadoPago.service.ts`; `deleteMany` por `id` y `negocioId` bajo el bloqueo, después de releer `negocio.activo` y antes de leer la conexión previa y del `upsert`; con `count` 0 lanza el error; JSDoc actualizado (D1, D2).
- [x] 1.10 GREEN: en `backend/src/modules/mercadopago/oauthMercadoPago.service.ts`, `validarState`, `completarAutorizacion`, `descartarState` (mejor esfuerzo, no lanza) y `procesarCallback` con `finally`; tipo `StateValidado`; se elimina `consumirState`; `console.warn` del texto de D3; comentario de la clase actualizado (D4).
- [x] 1.11 REFACTOR y documentación: revisar nombres y duplicación en los dos servicios con las pruebas en verde, y actualizar en `.claude/skills/dominio-reservas/SKILL.md` la línea de las claves de bloqueo: la clave `(3, ...)` serializa la renovación, el guardado de la conexión (con el consumo del `state`) y la desconexión.
- [x] 1.12 Verificación de T1a: `npx.cmd tsc --noEmit`, `npm.cmd run test:unit` y `npm.cmd test` contra `reservas_prueba`. Los casos "un state ya usado" y "el state de A conecta A" pasan sin cambios. Contar las líneas autoradas del tramo y registrar resultados en `apply-progress`.
- [x] 1.13 (usuario) Revisión y commit de T1a. Mensaje sugerido: `fix(mercadopago): consumir el state al guardar para que prevalezca la desconexión`. **Desviación:** un solo commit con T1b (`b677de8`, "Aplicamos arreglos"), revisado y aprobado.

## Fase 2: Tramo T1b, tope de 5 `state` por negocio (80-112 líneas)

- [x] 2.1 RED `unit` en `backend/tests/oauthMercadoPago.test.ts` (NEG-015, D5): agregar `findMany` (`buscarEstados`, `[]` por defecto) al simulado de `estadoOAuthMercadoPago`; casos: lee los sobrantes después del `create` con `where` del negocio, orden `createdAt` desc e `id` desc, `skip: 5` y `select` del `id`; con sobrantes borra `{ negocioId, id: { in } }`; sin sobrantes no hay un segundo `deleteMany` (RED débil: no vacuidad llamando siempre al borrado); con negocio inactivo, aplicación sin configurar o URL fallida no se llama a `buscarEstados`.
- [x] 2.2 RED `db` en `backend/tests/aislamientoMercadoPago.test.ts` (NEG-015 "Hasta cinco", "El sexto inicio", "El tope no toca a otros negocios" y "`state` descartado por el tope"): B inicia 3 veces; A inicia 6; A queda con las 5 filas de los inicios 2 a 6; B conserva 3; el callback con el primer `state` de A responde 400 sin canjear. RED observado: hoy A tiene 6 filas.
- [x] 2.3 GREEN: en `backend/src/modules/mercadopago/oauthMercadoPago.service.ts`, constante `MAXIMO_DE_STATES_POR_NEGOCIO = 5` y recorte de la lista explícita de sobrantes después del `create`, conservando la purga global de vencidos antes de crear (D5). Sin migración.
- [x] 2.4 REFACTOR y verificación de T1b: `npx.cmd tsc --noEmit`, `npm.cmd run test:unit` y `npm.cmd test` contra `reservas_prueba`; registrar líneas y resultados en `apply-progress`.
- [x] 2.5 (usuario) Revisión y commit de T1b. Mensaje sugerido: `fix(mercadopago): limitar a 5 los state vigentes por negocio`. **Desviación:** incluido en `b677de8` junto con T1a.

## Fase 2b: Pruebas de los comportamientos aceptados tras la verificación (solo pruebas)

Caracterizaciones en `backend/tests/aislamientoMercadoPago.test.ts` (`db`), sin cambios de producción.

- [x] 2b.1 NEG-017 "El canje rechazado termina antes de que el otro guarde", con el mismo `code` y el orden fijado por señales: los dos callbacks terminan en `"error"`, sin conexión ni `state`.
- [x] 2b.2 NEG-017 "La purga borra un `state` vencido durante el canje": el inicio de otro negocio lo purga y el callback termina en `"error"` sin conexión.
- [x] 2b.3 NEG-019 "Se descartan los `state` pendientes": desconectar A borra sus `state` y no toca los de B (antes solo se comprobaba el filtro con Prisma simulado, en `backend/tests/conexionMercadoPago.test.ts`).

## Fase 3: Tramo T2, verificación manual y documentación (sin bloqueo)

- [x] 3.1 (usuario) Verificación manual del punto (c), según "Verificación manual previa" de `openspec/changes/correccion-mercadopago/proposal.md` (read-only). Reconectar `principal` con el vendedor de prueba B; consultar el pago 191815764021 del vendedor A (2723328872) con el access token de prueba de B y anotar estado HTTP y cuerpo; si el panel lo permite, simular la notificación con el parámetro de negocio; opcionalmente, simular un identificador de pago inexistente. Registrar el resultado sin tokens. Es la compuerta de toda la Fase 4. **Resultado (2026-12-07): 404.** Contra la API real, con `ConexionMercadoPagoService.ejecutar` y `obtenerPago` del backend y `principal` conectado al vendedor de prueba 3674981056, la consulta del pago 191815764021 respondió HTTP 404 (`MPNotFoundError`, `not_found`, "Payment not found"). El id inexistente 999999999999 respondió el mismo 404. La simulación de la notificación desde el panel no se hizo.
- [x] 3.2 En `docs/producto/hoja-de-ruta.md`: anotar en la fila de `despliegue` la rotación de `MERCADOPAGO_CLAVE_CIFRADO` y que el prefijo `v1` es versión de formato y no identificador de clave (NEG-014 dice "versión de la clave"); actualizar la fila de `correccion-mercadopago` (ya no "falta el diseño").

## Fase 4: Tramo T2, regla del 404 (desbloqueada por la tarea 3.1)

> **DESBLOQUEADA (2026-12-07):** la tarea 3.1 dio 404, así que aplica la primera fila.
>
> | Resultado de 3.1 | Qué se hace |
> |---|---|
> | 404 | Fase 4 completa; PAG-028 deja el 404 como salida real |
> | 200 con el pago | Fase 4 completa (vale para pagos inexistentes); la salida real de PAG-028 es el `collector_id` distinto |
> | 401, 403 u otro | No se implementa 4.1 a 4.3; se vuelve al usuario con la evidencia antes de tocar las specs |
> | No se pudo hacer | No se implementa; (c) queda pendiente y T2 se cierra solo con 3.2 |

- [x] 4.1 RED `unit` en `backend/tests/webhookPago.test.ts`: `describe("pago no encontrado (PAG-017)")` separado. Caso `MPNotFoundError` 404: 200 `{ received: true }`, una sola consulta, sin buscar reserva ni escribir pagos o reservas, `console.warn` con "revisión manual", id del pago y del negocio y sin token, sin `console.error` (PAG-017 "Pago inexistente", PAG-028 "404"). RED observado: hoy responde 502. Caracterizaciones: 401 persistente, 403 y 500 dan 502 (no vacuidad: ampliar la condición a todo 4xx); un 404 en la relectura del monto da 502 sin crear el pago (no vacuidad: aplicar la regla en `releerMonto`).
- [x] 4.2 GREEN en `backend/src/modules/payments/payment.service.ts` (D6): constante `ESTADO_PAGO_NO_ENCONTRADO`, importación de `estadoHttpDeMercadoPago`, bloque en el `catch` de `consultarPagoDelNegocio` después de la rama de `AppError` y antes del 502, y comentarios de `processWebhook` y del JSDoc. `releerMonto` no cambia.
- [x] 4.3 REFACTOR y verificación: `npx.cmd tsc --noEmit` y `npm.cmd run test:unit`; registrar el resultado de 3.1, las líneas y las pruebas en `apply-progress`.
- [x] 4.4 Quitar las notas "pendiente de verificación manual" y ajustar PAG-017, PAG-028 y NEG-020 según el resultado en `openspec/changes/correccion-mercadopago/specs/pagos/spec.md` y `openspec/changes/correccion-mercadopago/specs/negocios/spec.md`. Mientras sigan las notas, la regla del 404 no se fusiona en las specs vigentes. La observación 18 de `pagos` (D9) se fusiona al archivar.
- [x] 4.5 (usuario) Revisión y commit de T2 (3.2 ya está commiteada en `b677de8`). Mensaje sugerido: `fix(pagos): responder 200 cuando Mercado Pago no encuentra el pago`; si 4.1 a 4.3 no se implementan, `docs(producto): derivar la rotación de la clave de cifrado a despliegue`.

## Fase 5: Cierre del cambio

- [x] 5.1 Antes de archivar: `npx.cmd tsc --noEmit`, `npm.cmd run test:unit`, `npm.cmd test` completo contra `reservas_prueba` y confirmar que no quedó ninguna alteración de no vacuidad en el diff. **Resultado (2026-12-07, `6d80298`):** `tsc` sin errores y `npm test` 1217 de 1217 (incluye las unitarias), con el árbol limpio.
- [x] 5.2 (usuario) Publicar `desarrollo` y confirmar la CI en verde. **Resultado:** CI en verde sobre `6d80298` (corrida 47868109294).

La bitácora (`docs/bitacora.md`) se actualiza al cerrar la sesión con `/cerrar-sesion`, fuera de estas tareas, con lo pendiente de (e) y, si corresponde, de (c).
