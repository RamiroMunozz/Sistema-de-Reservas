# Progreso de aplicación: correccion-mercadopago

Modo: TDD estricto (backend). Entrega: ask-on-risk, cadena `stacked-to-main` (commits secuenciales en `desarrollo`, sin ramas ni PR).

## Estado

| Tramo | Tareas | Estado |
|---|---|---|
| T1a | 1.1 a 1.12 | Hecho, en el índice de git, esperando el commit del usuario (`size:exception` aceptada). 1.0 y 1.13 son del usuario |
| T1b | 2.1 a 2.4 | Hecho, fuera del índice. 2.5 es del usuario |
| T2 | 3.2 | Hecho, fuera del índice (se commitea con T2) |
| T2 | 3.1 y 4.1 a 4.5 | Pendiente (Fase 4 bloqueada por 3.1) |
| Cierre | 5.1 y 5.2 | Pendiente |

## T1a: evidencia del ciclo TDD

Línea base antes de modificar: unitarias enfocadas 133/133; `db` (`aislamientoMercadoPago`, `concurrenciaRenovacionMercadoPago`) 17/17.

| Tarea | Archivo de prueba | Capa | RED observado | GREEN | Triangulación y REFACTOR |
|---|---|---|---|---|---|
| 1.1, 1.2 | `ayudantes/negociosDePrueba.ts` y las dos pruebas `db` | Soporte | Sin RED (soporte de pruebas): `db` 17/17 con el código anterior | 18/18 al final | No aplica |
| 1.3 | `aislamientoMercadoPago.test.ts` (carrera) | `db` | `expected 'conectado' to be 'error'` | Pasa | Cubre también el registro sin `code`, `state` ni tokens |
| 1.4 | `aislamientoMercadoPago.test.ts` (dos canjes) | `db` | `['conectado','rechazado']` en lugar de `['conectado','error']` | Pasa | Cuentas distintas por `code` |
| 1.5 | `conexionMercadoPago.test.ts` | Unitaria | 2 fallos: no se consume el `state`; `promise resolved "undefined" instead of rejecting` | Pasa | 2 casos (existe y no existe) |
| 1.6 | `oauthMercadoPago.test.ts` | Unitaria | 11 fallos: aridad de `guardarConexion`, borrado sin `negocioId` y antes del canje, `StateNoDisponibleError is not a constructor`, descarte que no se contiene | Pasa | 5 salidas en error, relectura que lanza y descarte que falla |
| 1.7 | `rutasMercadoPagoDueno.test.ts` | Unitaria | Sin RED (ajuste del simulado: ya pasaba con el código anterior) | Pasa | No aplica |
| 1.8 a 1.10 | Producción | - | Cubierto por 1.3 a 1.6 | Enfocadas 141/141; `db` 18/18; `tsc` sin errores | - |
| 1.11 | `.claude/skills/dominio-reservas/SKILL.md` | Documentación | No aplica | No aplica | Sin refactor adicional: la repetición del `deleteMany` entre `validarState` y `descartarState` es de una línea y difiere en el manejo del error |
| 1.12 | Verificación | - | - | Ver abajo | - |

## T1a: verificación (1.12)

- `npx.cmd tsc --noEmit`: sin errores (salida 0).
- `npm.cmd run test:unit` con `DATABASE_URL` inalcanzable: 48 archivos, 930/930.
- `prisma migrate deploy` (sin migraciones pendientes), `prisma db seed` y `npm.cmd test` contra `reservas_prueba` (puerto 5434): 65 archivos, 1205/1205.
- "un state ya usado" y "el state de A conecta A" pasan sin cambios.

## T1a: evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Pruebas enfocadas | `test:unit -- oauthMercadoPago conexionMercadoPago rutasMercadoPagoDueno`: 141/141; `test:db -- aislamientoMercadoPago concurrenciaRenovacionMercadoPago`: 18/18 |
| Arnés de ejecución | Pruebas `db` de la carrera y de los dos callbacks contra PostgreSQL real, con el canje simulado |
| Límite de reversa | `git revert` del commit de T1a (10 archivos; sin migración; reaparece la carrera) |

## T1a: líneas autoradas

447 (350 adiciones y 97 eliminaciones), sin contar `openspec/`. Supera el presupuesto de 400. Producción: 126; pruebas: 319; documentación: 2. No se recortaron pruebas ni comentarios.

Decisión del usuario: **`size:exception` aceptada para T1a** (447 líneas, un solo commit). Las opciones que se habían planteado antes de commitear (1.13) quedan como registro:

1. Un solo commit con `size:exception` (recomendado: 126 líneas de producción, el resto son pruebas).
2. Llevar solo la prueba de la carrera (1.3, unas 45 líneas) a un commit inmediatamente posterior; el primero queda en unas 402.

La salida prevista en `tasks.md` (sacar 1.3 y 1.4) no sirve tal cual: sin la reescritura de 1.4, la prueba anterior de los consumos simultáneos falla con el código nuevo y el primer commit quedaría en rojo en `db`.

## Persistencia pendiente

El espejo de las tareas en Engram (#163, `sdd/correccion-mercadopago/tasks`) sigue con 1.1 a 1.12 sin marcar: el clasificador de permisos denegó `mem_update`. La fuente de verdad es `tasks.md`.

## Desviaciones del diseño

- Prueba unitaria extra: si el descarte del `state` falla, no tapa la excepción original ni cambia el resultado (comportamiento de D4 sin caso en las tareas).
- El JSDoc de `StateNoDisponibleError` no menciona el tope de `state`: se agrega en T1b, cuando exista.
- Las pruebas `db` se corrieron desde Git Bash con las dos variables exportadas, en lugar de PowerShell; `prisma` confirmó el destino `reservas_prueba` en `localhost:5434`.

## T1b y 3.2: evidencia del ciclo TDD

Línea base antes de modificar: `test:unit -- oauthMercadoPago` 32/32; `test:db -- aislamientoMercadoPago` 11/11.

| Tarea | Archivo de prueba | Capa | RED observado | GREEN | Triangulación y REFACTOR |
|---|---|---|---|---|---|
| 2.1 | `oauthMercadoPago.test.ts` | Unitaria | 2 fallos: `buscarEstados` con 0 llamadas; `borrarEstados` llamado 1 vez en lugar de 2 | 35/35 | Con y sin sobrantes. "Sin sobrantes": caracterización, sin RED; no vacuidad comprobada cambiando la condición a `>= 0` (1 fallo), alteración revertida |
| 2.2 | `aislamientoMercadoPago.test.ts` | `db` | A quedaba con 6 filas en lugar de 5 | 12/12 | Cubre "Hasta cinco", "El sexto inicio", "El tope no toca a otros negocios" y "`state` descartado por el tope" |
| 2.3 | Producción | - | Cubierto por 2.1 y 2.2 | Pasa | - |
| 2.4 | Verificación | - | - | Ver abajo | El recorte quedó en el método privado `recortarStates` |
| 3.2 | `docs/producto/hoja-de-ruta.md` | Documentación | No aplica | No aplica | No aplica |

## T1b: verificación (2.4)

- Primera corrida completa: 1 fallo (unitaria 932/933, total 1208/1209) en `rutasMercadoPagoDueno.test.ts`, "responde 200 con la URL de autorización" (500): el simulado de Prisma no tenía `findMany`. Se agregó el simulado.
- Corrida final: `npx.cmd tsc --noEmit` sin errores; `npm.cmd run test:unit` con `DATABASE_URL` inalcanzable 933/933 (48 archivos); `prisma db seed` y `npm.cmd test` contra `reservas_prueba` 1209/1209 (65 archivos).

## T1b: evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Pruebas enfocadas | `test:unit -- oauthMercadoPago`: 35/35; `test:db -- aislamientoMercadoPago`: 12/12 |
| Arnés de ejecución | Prueba `db` del sexto inicio contra PostgreSQL real |
| Límite de reversa | `git revert` del commit de T1b (sin migración; las filas de más vencen solas) |

## T1b y 3.2: líneas autoradas (`git diff`, fuera del índice)

114 en total (110 adiciones y 4 eliminaciones): T1b 110 (producción 24 con el JSDoc de `errores.ts`, pruebas 84, 5 de ellas en `rutasMercadoPagoDueno.test.ts`) y 3.2 4 (`hoja-de-ruta.md`).

Para commitear: primero T1a con el índice tal como está; después T1b agregando `errores.ts`, `oauthMercadoPago.service.ts` y las tres pruebas. `docs/producto/hoja-de-ruta.md` va con T2.

## T1b y 3.2: desviaciones del diseño

- El recorte se extrajo a `recortarStates`; el diseño lo mostraba en línea dentro de `iniciarConexion`.
- `rutasMercadoPagoDueno.test.ts` también cambia (no estaba en la lista de T1b).
- La prueba `db` agrega una pausa de 5 ms entre inicios para que las fechas de creación no empaten.
- Se completó el JSDoc de `StateNoDisponibleError` con el tope (pendiente de T1a).

## Fase 2b: pruebas de los comportamientos aceptados (2b.1 a 2b.3)

Hecha después de la verificación parcial (C1, W1 y S1 de `verify-report.md`): el usuario aceptó los dos comportamientos y se actualizó NEG-017. T1a, T1b y 3.2 ya están commiteados en `b677de8` (las notas de "índice de git" de más arriba son históricas). Sin cambios de producción.

Red de seguridad: `test:db -- aislamientoMercadoPago` 12/12. Con las pruebas nuevas, 15/15.

| Tarea | Capa | RED | No vacuidad (alteración temporal, revertida) |
|---|---|---|---|
| 2b.1 | `db` | Caracterización, sin RED | `consumido.count === 0` cambiado a `< 0`: `['error','conectado']` en lugar de `['error','error']` |
| 2b.2 | `db` | Caracterización, sin RED | La misma alteración: `'conectado'` en lugar de `'error'`; además, purga con `lt: new Date(0)`: queda 1 `state` en lugar de 0 |
| 2b.3 | `db` | Caracterización, sin RED | `desconectar` con `deleteMany({})`: los `state` de B quedan en `[]` |

| Evidencia | Valor |
|---|---|
| Pruebas enfocadas | `test:db -- aislamientoMercadoPago`: 15/15 |
| Arnés de ejecución | PostgreSQL real (`reservas_prueba`, puerto 5434), con el canje simulado |
| Verificación final | `npx.cmd tsc --noEmit` sin errores; `npm.cmd test` 1212/1212 (65 archivos); `git diff -- src prisma` vacío |
| Límite de reversa | Revertir `backend/tests/aislamientoMercadoPago.test.ts` |

Líneas autoradas del lote: 95 en la prueba (89 adiciones y 6 eliminaciones, incluida la extracción del ayudante `esperarElCanje`), sin contar `openspec/`.
