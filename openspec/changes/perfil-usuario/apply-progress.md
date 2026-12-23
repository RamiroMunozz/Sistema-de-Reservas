# Progreso de aplicación: perfil-usuario (N.º 20)

Modo: TDD estricto (Vitest). Entrega: un commit del usuario por tramo en `desarrollo`, sin PR.
Alcance aplicado hasta ahora: fase 0 y tramos T1a (`b7c0a76`), T1b (`7a75a7e`), T2a (`d85ed34`), T2b1 (`572a6ce`), T2b2 (`a063048`), T2c (`f0a39cb`), T3a (`60a568f`) y T3b (`fa18164`), con sus guiones G1 a G5. T4 (`fecbca2`) con G6 y G7, y el botón "Mi Perfil" (`cb514b0`). Hechas la fase 10 y 11.1 a 11.5. Pendientes: 11.6 (usuario) y la fase 12.

## Fase 0: línea de base (2026-12-23)

| Tarea | Resultado observado |
|---|---|
| 0.1 | Commit de planificación del usuario `047a68d` (incluye `docs/producto/hoja-de-ruta.md`); árbol limpio antes de editar |
| 0.2 | Rama `desarrollo`, igual a `origin/desarrollo`, en `047a68d` (`76f362f` más el commit de 0.1) |
| 0.3 | Contenedor `reservas_prueba` encendido (puerto 5434); `prisma migrate deploy`: 15 migraciones, sin pendientes; semilla recargada con `tsx prisma/seed.ts` |
| 0.4 | `tsc --noEmit` sin errores; proyecto `unit` 1660 de 1660 (64 archivos); suite completa 2353 de 2353 (100 archivos), sin omitidas ni fallos previos |
| 0.5 | `lint`, `build`, `verificar:paleta` (Total: 0), `verificar:contraste` (todos los pares cumplen en 5 temas) y `verificar:temas` (5 temas, 4 rutas fijas, 35 casos) correctos |

0.6 y 0.7 ya estaban hechas en la planificación.

## Fase 1: T1a, slug reservado, módulo y `GET`

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.1, 1.4 a 1.6 | `tests/rutasPerfil.test.ts` | unit (supertest) | N/A (archivo nuevo) | 11 de 11 fallan: la ruta no existe (404 en lugar de 200 o 401; `findUnique` sin llamar) | 11 de 11 | Tres roles, `phone` nulo y sin normalizar, sin token, token inválido y vencido, usuario borrado, identificador ajeno | Sin cambios necesarios |
| 1.2, 1.7 | `tests/slugNegocio.test.ts`, `tests/resolutorNegocio.test.ts` | unit | Suite de base en verde | 4 fallan y 66 pasan: `perfil` aceptado en la lista, el alta, la edición y el resolutor (consultaba la base) | 82 de 82 junto con `rutasPerfil` | Alta, edición del dueño y resolutor público | Sin cambios necesarios |
| 1.3 | `tests/rutasSesion.test.ts`, `tests/registroJugador.test.ts` | unit (aprobación) | Suite de base en verde | N/A: refactor sin cambio de comportamiento (mover la constante) | 72 de 72 junto con `rutasPerfil` | Omitida: una constante, un solo resultado posible | Es el refactor |

Pruebas nuevas: 15 (11 en `rutasPerfil`, 3 en `slugNegocio` y 1 en `resolutorNegocio`).

### Cierre (1.9)

| Comando (desde `backend/`) | Resultado |
|---|---|
| `tsc --noEmit` | Sin errores |
| `vitest run --project unit` con `DATABASE_URL` inalcanzable | 1675 de 1675 (65 archivos) |
| `vitest run` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en `reservas_prueba`, semilla recargada | 2368 de 2368 (101 archivos), sin omitidas |

El frontend no se modificó en T1a; su línea de base es la de 0.5.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/rutasPerfil.test.ts tests/slugNegocio.test.ts tests/resolutorNegocio.test.ts`: 82 de 82 |
| Comprobación en ejecución | N/A: la ruta se prueba con supertest contra `app` y todavía no hay interfaz (tabla de unidades de `tasks.md`) |
| Límite de reversa | `backend/src/modules/perfil/`, `auth/mensajes.ts`, el montaje en `app.ts`, el import en `sesion.service.ts`, `perfil` en `negocios/slug.ts` y las tres pruebas |

### Medición (1.10)

Altas más bajas, sin `openspec/`: 271 líneas (14 en archivos existentes según `git diff --numstat`, 257 en archivos nuevos, de las cuales 178 son de `rutasPerfil.test.ts`). Dentro del presupuesto de 400 y del estimado de 200 a 280.

### Desvíos del diseño

Ninguno.

## Fase 2: T1b, `PATCH` del perfil

1.11 comprobada con git: commit del usuario `b7c0a76` (`feat(perfil): consultar el perfil propio y reservar la dirección perfil`), árbol limpio antes de editar.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 2.1, 2.3 a 2.5 | `tests/rutasPerfil.test.ts` | unit (supertest) | 11 de 11 antes de editar | 28 fallan y 12 pasan de 40: la ruta `PATCH` no existe (404 en lugar de 200, 400, 401 o 500). De las pruebas nuevas, solo "sin token responde 401" pasaba de antemano, porque `authenticate` cubre todo el router | 40 de 40 | Normalización; ausente y tabla de inválidos por campo; 5 y 16 dígitos; tres roles sin teléfono; dueño y súper admin editan; campos ajenos; sin cuerpo; sin token; `P2025` (401) y otro código (500) | Sin cambios necesarios |
| 2.2, 2.3 a 2.5 | `tests/edicionPerfil.test.ts` | db | N/A (archivo nuevo) | 6 de 6 fallan con 404 contra `reservas_prueba`, sin omitidas | 6 de 6 | Guardado y otra cuenta intacta; cuenta sin teléfono; teléfono antiguo válido e inválido; sesiones y tokens; reserva pasada e invitado | Sin cambios necesarios |

Pruebas nuevas: 35 (29 en `rutasPerfil` y 6 en `edicionPerfil`). Pruebas de aprobación: ninguna. Funciones puras nuevas: ninguna (el DTO reutiliza las reglas del registro).

### Cierre (2.6 y 2.7)

| Comando (desde `backend/`) | Resultado |
|---|---|
| `tsc --noEmit` | Sin errores |
| `vitest run --project unit` con `DATABASE_URL` inalcanzable | 1704 de 1704 (65 archivos), sin omitidas |
| `prisma migrate deploy` sobre `reservas_prueba` | 15 migraciones, sin pendientes |
| `tsx prisma/seed.ts` sobre `reservas_prueba` | Semilla recargada |
| `vitest run` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en `reservas_prueba` | 2403 de 2403 (102 archivos), sin omitidas |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/rutasPerfil.test.ts`: 40 de 40; `vitest run --project db tests/edicionPerfil.test.ts`: 6 de 6 |
| Comprobación en ejecución (2.8) | Servidor propio en el puerto 3101 contra `reservas_prueba`, secreto ficticio, arrancado desde un directorio sin `.env`; detenido al terminar y puerto libre |
| Límite de reversa | `perfil/perfil.dto.ts`, `editar` en servicio, controlador y rutas, el `export` en `auth/auth.dto.ts`, `edicionPerfil.test.ts`, su línea en `archivosConBase.ts` y el bloque `PATCH` de `rutasPerfil.test.ts` |

HTTP real observado (usuario creado para la prueba y borrado al final):

| Pedido | Resultado |
|---|---|
| Registro e ingreso | 201 y 200 |
| `GET /perfil` | 200 con los datos del registro |
| `PATCH` con espacios, teléfono con formato y `role` ajeno | 200; "Luisa", "Gómez", `5491144443333`, rol `JUGADOR` |
| `GET /perfil` posterior | 200 con los datos nuevos |
| `PATCH` sin `phone` | 400, `errors` en `phone` ("phone es obligatorio") |
| `PATCH` sin cuerpo | 400, `errors` en `firstName`, `lastName` y `phone` |
| `PATCH` sin token | 401 |
| `GET /perfil` final | 200, sin cambios tras los rechazos |

### Medición (2.9)

Altas más bajas, sin `openspec/`: 476 líneas. En archivos existentes, 251 (`git diff --numstat`); en archivos nuevos, 225 (`edicionPerfil.test.ts` 213 y `perfil.dto.ts` 12). Producción: 48; pruebas y clasificación: 428.

**Pasa del presupuesto de 400** y del estimado de 270 a 380. No se recortaron pruebas. Falta la consulta al usuario antes del commit 2.10 (`ask-on-risk`): es una unidad cohesiva y casi todo son pruebas.

### Desvíos del diseño

Ninguno. Con `firstName` o `lastName` ausentes o nulos, el mensaje es el genérico de Zod en inglés, como anticipa D3.

## Fase 3: T2a, guarda del ingreso y revocación

2.10 comprobada con git: commit del usuario `7a75a7e` (`feat(perfil): editar nombre, apellido y teléfono`), árbol limpio antes de editar. El usuario aceptó que T1b mida 476 líneas.

### Evidencia del ciclo TDD

Red de seguridad antes de editar: `authRoles`, `rutasSesion`, `registroJugador`, `concurrenciaRenovacionSesion`, `sesionPersistente` y `registroConcurrente`, 149 de 149.

| Tarea | Archivo de prueba | Capa | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|
| 3.1, 3.2, 3.5 | `tests/guardaIngreso.test.ts` | db | 2 fallan y 1 pasa: con otro hash el ingreso que esperaba respondía 200 y creaba la sesión; con el usuario borrado, 500 | Verde tras 3.5 | Fila cambiada sin tocar la contraseña: 200 | Mensaje de credenciales en una constante (aparece tres veces) |
| 3.3, 3.5 | `tests/rutasSesion.test.ts`, `tests/authRoles.test.ts` | unit | El caso nuevo falla (200 en lugar de 401); 36 pasan | 37 de 37 | Ingreso sin cambios concurrentes: 200 | Doble del hash simplificado en el bloque del límite |
| 3.4 | `tests/guardaIngreso.test.ts` (`bloquearUsuario`) | db | El archivo no carga: `bloqueoUsuario.js` no existía | Lectura tras la espera y usuario inexistente en verde; sesiones y registro sin regresiones (122 de 124, con las 2 del ingreso todavía en rojo) | Usuario inexistente: `null`. Dos esperas encadenadas (agregada después: pasó sin cambios de producción, comprueba el ayudante) | Sin cambios |
| 3.6, 3.7 | `tests/guardaIngreso.test.ts` (`cerrarDemas`) | db | 9 fallan y 5 pasan: `servicio.cerrarDemas is not a function` | 14 de 14 | Conteo 2, 1 y 0; token actual, rotado, rotado hace 5 minutos e invalidado; ajeno, desconocido, cerrado y vencido (`null` sin escribir) | Sin cambios |

Pruebas nuevas: 16 (15 en `guardaIngreso` y 1 en `rutasSesion`). Pruebas de aprobación: ninguna. Funciones puras nuevas: ninguna.

### Puntos sin verificar del diseño

| Punto | Resultado |
|---|---|
| El `SELECT ... FOR NO KEY UPDATE` que esperó devuelve el hash nuevo con Prisma 5.22 | Confirmado: la prueba directa de `bloquearUsuario` recibe el hash que confirmó la transacción que retenía la fila, y la carrera del ingreso responde 401. No hizo falta la segunda sentencia |
| `pg_blocking_pids` muestra la cola | Confirmado con una espera y con dos encadenadas; la segunda ve lo que escribió la primera |

### Mutación de la guarda

Con la comparación de hashes de `login` quitada: `guardaIngreso` y `rutasSesion` dan 3 fallos y 42 aciertos (carrera del hash: 200 en lugar de 401; usuario borrado entre lecturas; caso unitario del hash cambiado). Restaurada desde una copia y comparada byte a byte con `cmp`.

### Cierre (3.8 y 3.9)

| Comando (desde `backend/`) | Resultado |
|---|---|
| `tsc --noEmit` | Sin errores |
| `vitest run --project unit` con `DATABASE_URL` inalcanzable | 1705 de 1705 (65 archivos), sin omitidas |
| `prisma migrate deploy` sobre `reservas_prueba` | 15 migraciones, sin pendientes |
| `tsx prisma/seed.ts` y `vitest run` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en `reservas_prueba` | 2419 de 2419 (103 archivos), sin omitidas |
| `vitest run tests/guardaIngreso.test.ts`, 5 veces seguidas | 15 de 15 en las 5 |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/guardaIngreso.test.ts`: 15 de 15, `guardaIngreso` ejecutada y no omitida |
| Comprobación en ejecución (3.10) | Backend propio en el puerto 3101 contra `reservas_prueba`, secreto ficticio, desde un directorio sin `.env`: registro 201, ingreso 200 y renovación 200 con token nuevo. Detenido al terminar, puerto libre y cuenta borrada |
| Límite de reversa | `auth/bloqueoUsuario.ts`, los cambios de `auth/sesion.service.ts` y `auth/auth.service.ts`, `guardaIngreso.test.ts`, `ayudantes/retencionDeFilas.ts`, su línea en `archivosConBase.ts` y los cambios de `authRoles` y `rutasSesion`. Solo después de revertir T2c y T2b |

### Medición (3.11)

Altas más bajas, sin `openspec/`: 518 líneas. En archivos existentes, 109 (`git diff --numstat`); en archivos nuevos, 409 (`guardaIngreso.test.ts` 299, `retencionDeFilas.ts` 92 y `bloqueoUsuario.ts` 18). Producción: 71; pruebas, ayudante y clasificación: 447.

**Pasa del presupuesto de 400** y del estimado de 300 a 400. No se recortaron pruebas. Falta la consulta al usuario antes del commit 3.12 (`ask-on-risk`): es una unidad cohesiva y casi todo son pruebas.

### Desvíos del diseño

Ninguno de comportamiento. En `auth.service.ts` el texto "Credenciales inválidas", sin cambios, pasó a la constante `MENSAJE_CREDENCIALES_INVALIDAS`.

## Fase 4: T2b1, servicio de cambio de contraseña (sin ruta)

3.12 comprobada con git: commit del usuario `d85ed34` (`fix(auth): impedir el ingreso con una contraseña ya cambiada`), árbol limpio antes de editar. El usuario aceptó que T2a mida 518 líneas.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|
| 4.1, 4.2 | `tests/cambioContrasena.test.ts` | db | El archivo no carga: `Cannot find module '../src/modules/perfil/cambioContrasena.service.js'` (0 pruebas) | Con el servicio todavía sin la línea de log: 24 de 24 de rechazos y éxitos | Tabla de nueve rechazos con su precedencia; seis combinaciones de rol y teléfono; token recién rotado y rotado hace 5 minutos; más de 72 bytes en los dos sentidos; usuario inexistente y borrado bajo el bloqueo | Parámetros de la tabla desestructurados en una sola línea; 25 de 25 |
| 4.3 | el mismo | db | 1 falla y 24 pasan: `expected [] to strictly equal [ Array(1) ]` en la línea `[PERFIL]` | 25 de 25, tres veces seguidas | Línea con 2 sesiones cerradas; ninguna línea en los nueve rechazos ni ante la falla provocada | Sin cambios necesarios |

Red de seguridad: el único archivo existente modificado es `archivosConBase.ts` (una línea), cubierto por `controlClasificacion` en el proyecto `unit`. Pruebas nuevas: 25. Pruebas de aprobación: ninguna. Funciones puras nuevas: ninguna.

La falla "tras revocar" se provoca con una subclase de `SesionService` inyectada en el constructor, que revoca y después lanza: no hay modo de prueba en producción.

El paso 7 de D8 (hash cambiado bajo el bloqueo) y el 401 por usuario borrado mientras espera se prueban reteniendo la fila con `enOrden`, como en T2a. Son parte del orden de rechazos de 4.1; las carreras de D21 entre operaciones de la aplicación y las mutaciones de 5.2 quedan para T2b2.

### Cierre (4.4 y 4.5)

| Comando (desde `backend/`) | Resultado |
|---|---|
| `tsc --noEmit` | Sin errores |
| `vitest run --project unit` con `DATABASE_URL` inalcanzable | 1705 de 1705 (65 archivos), sin omitidas |
| `prisma migrate deploy` sobre `reservas_prueba` | 15 migraciones, sin pendientes |
| `tsx prisma/seed.ts` y `vitest run` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en `reservas_prueba` | 2444 de 2444 (104 archivos), sin omitidas |

Sin apariciones nuevas de `any`, `eslint-disable`, `@ts-ignore` ni `@ts-expect-error`.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run --project db tests/cambioContrasena.test.ts`: 25 de 25 |
| Comprobación en ejecución | N/A: el servicio no tiene ruta expuesta hasta T2c |
| Límite de reversa | `perfil/cambioContrasena.service.ts`, `cambioContrasena.test.ts` y su línea en `archivosConBase.ts`. Después de revertir T2c |

### Medición (4.6)

Altas más bajas, sin `openspec/`: 425 líneas. En archivos existentes, 1 (`git diff --numstat`); en archivos nuevos, 424 (`cambioContrasena.test.ts` 357 y `cambioContrasena.service.ts` 67). Producción: 67; pruebas y clasificación: 358.

**Pasa del presupuesto de 400** y del estimado de 230 a 330. No se recortaron pruebas. Falta la consulta al usuario antes del commit 4.7 (`ask-on-risk`).

### Desvíos del diseño

Ninguno. La interfaz que recibe el servicio se llama `DatosDeCambio`.

## Fase 5: T2b2, pruebas de concurrencia

4.7 comprobada con git: commit del usuario `572a6ce` (`feat(perfil): cambiar la contraseña y cerrar las demás sesiones`), árbol limpio antes de editar.

Archivo nuevo `backend/tests/concurrenciaCambioContrasena.test.ts` (proyecto `db`), agregado en `archivosConBase.ts`. Usa `enOrden`, sin esperas fijas. Sin código de producción.

### Escenarios (11 pruebas)

| Carrera de D21 | Órdenes | Fila retenida |
|---|---|---|
| Ingreso y cambio | ingreso primero; cambio primero | `users` |
| Dos cambios | desde la misma sesión; desde sesiones distintas | `users` |
| Otra sesión renueva y cambio | los dos | la otra sesión |
| La sesión actual renueva y cambio | los dos | la actual |
| Cierre de la actual y cambio | cierre primero (único de la tabla) | la actual |
| Ingreso, renovación y cambio a la vez | ingreso antes que el cambio; cambio antes que el ingreso | la otra sesión |

Cada escenario comprueba el estado final de la base: hash, sesiones activas y, según el caso, cantidad de sesiones y tokens. Ningún caso de D21 estaba ya cubierto con dos operaciones de la aplicación: `guardaIngreso` y `cambioContrasena` escriben el otro hash desde la transacción que retiene la fila.

### RED por mutación temporal (5.2)

El archivo pasó 11 de 11 contra el servicio sin cambios. El RED se observó después, con una mutación cada vez en `cambioContrasena.service.ts`.

| Escenario | (a) sin comparar el hash releído | (b) sin bloquear la fila |
|---|---|---|
| Ingreso que termina antes que el cambio | pasa | **falla**: el cambio se rechaza |
| Ingreso detrás del cambio | pasa | pasa |
| Dos cambios, misma sesión | **falla**: los dos se cumplen | **falla**: los dos se cumplen |
| Dos cambios, sesiones distintas | **falla**: el segundo recibe otro mensaje | **falla**: el segundo recibe otro mensaje |
| Renovación de otra sesión, dos órdenes | pasa | pasa |
| Renovación de la actual, dos órdenes | pasa | pasa |
| Cierre de la actual | pasa | pasa |
| Los tres a la vez, ingreso primero | pasa | pasa |
| Los tres a la vez, cambio primero | pasa | **falla**: el ingreso recibe `40P01` (interbloqueo) |
| Total | 2 fallan, 9 pasan | 4 fallan, 7 pasan |

La mutación (b) reemplazó `bloquearUsuario` por una lectura sin bloqueo y conservó la comparación. Los escenarios de renovación y de cierre no detectan ninguna de las dos: su orden lo decide el bloqueo de las sesiones (`cerrarDemas`).

Mutación (c), hecha en la revisión del tramo: quitar solo el `SELECT ... FOR UPDATE` de `cerrarDemas` en `sesion.service.ts`. Fallan 3 y pasan 8: las dos renovaciones de la sesión actual y el cierre, con "La cola no se formó", porque el cambio deja de esperar a la otra operación. Ninguna mutación detecta las dos renovaciones de otra sesión, el ingreso detrás del cambio ni "los tres a la vez" con el ingreso primero: cada una quita un solo bloqueo y el resto alcanza para ordenarlas. El archivo se restauró y `git diff -- backend/src` quedó vacío.

### Cierre (5.3 y 5.4)

| Comando (desde `backend/`) | Resultado |
|---|---|
| `git diff --stat -- src` tras deshacer las mutaciones | Vacío |
| `vitest run --project db tests/concurrenciaCambioContrasena.test.ts`, 3 veces seguidas | 11 de 11 en las 3 |
| `tsc --noEmit` | Sin errores |
| `vitest run --project unit` con `DATABASE_URL` inalcanzable | 1705 de 1705 (65 archivos), sin omitidas |
| `prisma migrate deploy` y `tsx prisma/seed.ts` sobre `reservas_prueba` | Sin errores; semilla recargada |
| `vitest run --project db` con las dos variables en `reservas_prueba` | 750 de 750 (40 archivos), sin omitidas |
| `tsx prisma/seed.ts` al final | Semilla recargada |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run --project db tests/concurrenciaCambioContrasena.test.ts`: 11 de 11 |
| Comprobación en ejecución | N/A: solo pruebas |
| Límite de reversa | `concurrenciaCambioContrasena.test.ts` y su línea en `archivosConBase.ts`; independiente |

### Medición (5.5)

Altas más bajas en `backend/`: 285 líneas (284 del archivo nuevo y 1 de la clasificación). Supera la previsión de 100 a 170 y queda dentro de 400.

### Desvíos del diseño

Ninguno de comportamiento. Precisiones que D21 no fija: el ingreso se lanza con `AuthService.login` y no por HTTP (así no interviene el limitador por IP); la carrera de los tres a la vez retiene la otra sesión, porque la renovación no toca la fila de `users`; "dos cambios" se prueba desde la misma sesión y desde sesiones distintas.

## Fase 6: T2c, DTO, límite y ruta `PUT`

5.6 comprobada con git: commit del usuario `a063048` (`test(perfil): cubrir las carreras del cambio de contraseña`), árbol limpio antes de editar.

### Evidencia del ciclo TDD

Red de seguridad antes de editar: `rutasPerfil` y `cambioContrasena`, 65 de 65.

| Tarea | Archivo de prueba | Capa | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|
| 6.1, 6.5, 6.6 | `tests/rutasCambioContrasena.test.ts` | unit (supertest) | 25 de 25 fallan junto con 6.3: la ruta no existe (404 en lugar de 204, 400, 429 o 500) | 25 de 25 | Tabla de inválidos por campo; sin cuerpo; tres roles; identificador ajeno en la dirección y en el cuerpo; rechazo del servicio | Variables de entorno preparadas y restauradas en los ganchos |
| 6.2, 6.6 | `tests/cambioContrasena.test.ts` | db (HTTP) | 3 fallan y 25 pasan: `expected 404 to be 204` | 28 de 28 | Sin teléfono e ingresos anterior y nuevo; sesión actual y otras dos; acceso residual | Comentario de cabecera actualizado |
| 6.3, 6.4 | `tests/rutasCambioContrasena.test.ts` | unit | El mismo de 6.1; el caso del montaje sin sesión falla con `Cannot find module` | 25 de 25 | 401 sin contar; 400 y 500 cuentan; otro usuario; otra IP con `TRUST_PROXY=1`; 9 fallos y un éxito; independencia del ingreso, la renovación, `GET` y `PATCH` | Sin cambios en producción |

Pruebas nuevas: 28 (25 `unit` y 3 `db`). Pruebas de aprobación: ninguna. Funciones puras nuevas: ninguna (el DTO reutiliza `contrasenaSchema` y `tokenRefrescoSchema`).

Mutación del límite: sin `keyGenerator` (clave por IP) fallan 3 de 25 (otro usuario desde la misma IP, mismo usuario desde otra IP y montaje sin sesión). Restaurado desde una copia y comparado con `cmp`.

### Cierre (6.7 y 6.8)

| Comando (desde `backend/`) | Resultado |
|---|---|
| `tsc --noEmit` | Sin errores |
| `vitest run --project unit` con `DATABASE_URL` inalcanzable | 1730 de 1730 (66 archivos), sin omitidas |
| `prisma migrate deploy` sobre `reservas_prueba` | 15 migraciones, sin pendientes |
| `tsx prisma/seed.ts` y `vitest run --project db` con las dos variables en `reservas_prueba` | 753 de 753 (40 archivos), sin omitidas |
| `tsx prisma/seed.ts` al final | Semilla recargada |

Sin apariciones nuevas de `any`, `eslint-disable`, `@ts-ignore` ni `@ts-expect-error`.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/rutasCambioContrasena.test.ts`: 25 de 25; `vitest run tests/cambioContrasena.test.ts`: 28 de 28 |
| Comprobación en ejecución (6.9) | Servidor propio en el puerto 3101 contra `reservas_prueba`, secreto inventado, lanzado desde un directorio sin `.env`; detenido al terminar, puerto libre y cuenta borrada |
| Límite de reversa | `core/middlewares/limitadorCambioContrasena.ts`, los cambios de `perfil.dto.ts`, `perfil.controller.ts` y `perfil.routes.ts`, `rutasCambioContrasena.test.ts` y el bloque HTTP de `cambioContrasena.test.ts` |

HTTP real observado:

| Pedido | Resultado |
|---|---|
| Registro y dos ingresos | 201 y 200 |
| `PUT` sin token | 401 |
| `PUT` sin cuerpo | 400, `errors` en `passwordActual`, `passwordNueva` y `refreshToken` |
| `PUT` con la actual incorrecta | 400 "La contraseña actual es incorrecta." |
| `PUT` correcto | 204, cuerpo de 0 bytes, política `10-in-15min` |
| Ingreso con la anterior y con la nueva | 401 "Credenciales inválidas" y 200 |
| Renovación de la sesión actual y de otra | 200 y 401 |
| Ocho fallos más y el undécimo | 400 ocho veces y 429 "Demasiados intentos. Probá de nuevo más tarde." |
| `GET /perfil` con el límite agotado | 200 |
| Log | Una línea `[PERFIL]` con el id de la cuenta y 2 sesiones cerradas (la del registro y la otra); sin contraseñas, tokens ni hashes; sin avisos de `express-rate-limit` |

### Medición (6.10)

Altas más bajas, sin `openspec/`: 445 líneas. En archivos existentes, 97 (`git diff --numstat`); en archivos nuevos, 348 (`rutasCambioContrasena.test.ts` 324 y `limitadorCambioContrasena.ts` 24). Producción: 55; pruebas: 390.

**Pasa del presupuesto de 400** y del estimado de 260 a 370. No se recortaron pruebas. Falta la consulta al usuario antes del commit 6.11 (`ask-on-risk`): es una unidad cohesiva y casi todo son pruebas.

### Desvíos del diseño

Ninguno. El mensaje del 429 se repite en el middleware nuevo, como ya ocurre en `limitadorRenovacion.ts`.

## Fase 7: T3a, ruta, barra, copias y página de solo lectura (7.1 a 7.6 y 7.11)

6.11 comprobada con git: commit del usuario `f0a39cb` (`feat(perfil): exponer el cambio de contraseña con límite por usuario`), árbol limpio antes de editar. El frontend no tiene corredor de pruebas: el RED es `verificar:temas`.

### RED y GREEN

| Paso | Resultado observado |
|---|---|
| RED (7.1, antes de 7.3) | `verificar:temas` termina con código 1 y 4 incoherencias: perfil de un jugador ("claro" en lugar de "lino"), de un dueño con otro negocio visitado ("claro" en lugar de "lino"), de un súper admin ("claro" en lugar de "oscuro") y en mayúsculas ("oscuro" en lugar de "lino") |
| GREEN (7.2, 7.3) | Código 0: 5 temas en 5 copias, 5 rutas fijas y 39 casos |
| Detección de la comprobación nueva | Sin `perfil` en `SLUGS_RESERVADOS` (temporal): código 1, `Rutas fijas sin reservar en SLUGS_RESERVADOS del backend: se obtuvo ["perfil"]`. Restaurado; `git diff -- backend` vacío y código 0 |

### Cierre (7.6)

| Comando | Resultado |
|---|---|
| `npm run lint` | Código 0 |
| `npm run build` | Código 0 (1945 módulos) |
| `npm run verificar:paleta` | Total: 0 |
| `npm run verificar:contraste` | Todos los pares cumplen en 5 temas |
| `npm run verificar:temas` | Correcto, 39 casos |
| `tsc --noEmit` (backend) | Sin errores |
| `vitest run --project unit` con `DATABASE_URL` inalcanzable | 1730 de 1730 (66 archivos) |

Sin apariciones nuevas de `any`, `eslint-disable` ni `@ts-`. Archivos en LF.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run verificar:temas`: correcto |
| Comprobación en ejecución | Pendiente: guiones G1 y G5 (barra), tareas 7.7 a 7.10, a cargo del orquestador |
| Límite de reversa | `pages/PerfilPage.tsx`, `api/perfil.ts` y los cambios de `App.tsx`, `Navbar.tsx`, `opcionesNavegacion.ts`, `negocioActual.ts`, `types/index.ts`, `index.html` y `coherencia-temas.mjs` |

### Medición (7.11)

157 líneas en `frontend/` (62 en archivos existentes según `git diff --numstat` y 95 en archivos nuevos). Dentro de 400 y por debajo del estimado de 180 a 260.

### Desvíos del diseño

Menores, solo de estilo en el enlace del nombre: en el menú suma `py-2` (nombres de varias líneas) y `rounded-t-none` (para que el borde superior siga recto); en línea suma `motion-safe:transition-colors`. En línea el enlace mide unos 36 px de alto, igual que los demás enlaces de la barra (D18). La vista de solo lectura muestra "Sin teléfono" cuando no hay, texto transitorio que T3b reemplaza.

### Navegador, T3a (7.7 a 7.10, orquestador)

Chromium, compilación de producción en 5190 y backend en 3101 contra `reservas_prueba`, con las tres cuentas de la semilla.

- **7.8:** en la recarga directa, el tema queda aplicado antes de que exista la barra (`cacao` para el dueño, `oscuro` para el súper admin). El nombre de la barra pasa unos 30 ms por "ReservaCanchas" antes de "Negocio principal"; ocurre igual en `/mis-reservas`, así que es anterior a este cambio.
- **7.9, G1:** los tres roles llegan a `/perfil` a 1280, 768 y 360 px con clic por script; el menú queda cerrado. Con teclado real: foco visible en el enlace a 768 px (dueño) y menú a 360 px con apertura, Tab y Enter (súper admin). El visitante va a `/login` y vuelve a `/perfil`. Tras cerrar sesión en `/perfil`, el ingreso siguiente va a `/principal`.
- **7.10, G5 (barra):** nombre de 69 caracteres para dueño y súper admin, a 320, 360, 768 y 1280 px y con los cinco temas elegidos por el dueño (el súper admin siempre ve "Oscuro"): 40 combinaciones sin desplazamiento horizontal. Enlace de 80x36 a 768 px, 160x36 a 1280 px y 57 px de alto en el menú; barra de 65 px, en una línea, a 768 px.
- Sin conexión con el servidor muestra "No se pudo cargar tu perfil." como alerta.
- Sin verificar: Firefox, lector de pantalla y teléfono real.

## Fase 8: T3b, edición, sesión guardada y teléfono (8.1 a 8.8 y 8.12)

7.12 comprobada con git: commit del usuario `60a568f` (`feat(frontend): acceder a Mi perfil desde la barra`), árbol limpio antes de editar.

### RED y GREEN

El frontend no tiene corredor de pruebas. Se usaron guiones descartables fuera del repositorio, que importan las funciones reales con Node y se escribieron antes del código.

| Tarea | Comprobación | RED | GREEN |
|---|---|---|---|
| 8.1 | Cuatro filas de D16, campo vaciado, escrito válido e inválido | 0 de 20 (`clasificarTelefono is not a function`) | 20 de 20 |
| 8.2 | `camposConError` con y sin `errors`, sin respuesta y con un error ajeno a axios | 0 de 6 (`camposConError is not a function`) | 6 de 6 |
| 8.3 | `localStorage`, candado y `window` simulados: solo escribe `user`, sin sesión, otra cuenta, tres fallos sin rechazo y renovación en curso con y sin Web Locks | 0 de 9 (`actualizarNombreGuardado is not a function`) | 9 de 9 |
| 8.5 y 8.7 | Renderizado en el servidor de los componentes reales: textos, autocompletado, los cuatro estados del teléfono y carga sin formulario | No aplica (escrito después) | 5 de 5 |

### Cierre (8.8)

| Comando (desde `frontend/`) | Resultado |
|---|---|
| `npm run lint` | Código 0 |
| `npm run build` | Código 0 (1946 módulos) |
| `npm run verificar:paleta` | Total: 0 |
| `npm run verificar:contraste` | Todos los pares cumplen en 5 temas |
| `npm run verificar:temas` | Correcto, 39 casos |
| `git diff --stat -- backend` | Vacío |

En el CSS compilado, `aria-invalid:border-error` queda después de `focus:border-acento`; `aria-invalid:focus:border-acento` mantiene visible el foco en un campo señalado. Sin `any` ni supresiones nuevas; LF.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run build`: código 0; guiones descartables: 20, 6, 9 y 5 correctos |
| Comprobación en ejecución | Pendiente: guiones G2 a G5 (8.9 a 8.11), a cargo del orquestador |
| Límite de reversa | `components/FormularioDatosPersonales.tsx` y los cambios de `pages/PerfilPage.tsx`, `api/perfil.ts`, `api/sesion.ts`, `types/index.ts`, `utils/telefono.ts` y `utils/mensajeDeError.ts` |

### Medición (8.12)

378 líneas en `frontend/` (123 en archivos existentes según `git diff --numstat` y 255 del componente nuevo). Dentro de 400 y apenas por encima del estimado de 270 a 360.

### Desvíos del diseño

Ninguno de comportamiento. Precisiones que el diseño no fija: `aria-required` en los tres campos editables (sin `required` nativo), para que un nombre vacío llegue al servidor y siga el foco de D17; el teléfono conserva el ejemplo del registro como texto de ayuda del campo; `editarPerfil` usa el tipo nuevo `CambiosDePerfil`.

### Sin verificar

Nada en un navegador: envío único, foco (incluido el del botón tras habilitarse, ver 8.9, y el que se repite con el mismo error, 8.6), anuncios, barra sin recargar, dos pestañas y anchos. 8.6 queda sin marcar.

### Navegador, T3b (8.6 y 8.9 a 8.11, orquestador)

Chromium, compilación de producción en 5190 y backend en 3101 contra `reservas_prueba`. Los guiones corren por script salvo donde dice "real".

- **Defecto corregido (8.9, G2):** al guardar desde el botón, el foco quedaba en `body`. `FormularioDatosPersonales.tsx` lo devuelve al botón tras un guardado correcto, solo si no está en otro elemento. Repetido: el foco queda en el botón, o en el campo si se envió desde él. Medida final de T3b: 378 líneas.
- **G2:** "Guardando...", botón deshabilitado y campos de solo lectura; un pedido con doble clic real y respuesta demorada 700 ms; nombre recortado, barra actualizada sin recargar y tokens iguales. Un nombre de 1 carácter: detalle y mensaje, foco en "Nombre", lo escrito se conserva. Sin red: aviso con foco. Repetir cada error vuelve a mover el foco (8.6). Carga sin conexión: aviso y ningún formulario.
  - Dos `click()` sintéticos seguidos en la misma tarea envían dos pedidos, porque React no llega a renderizar entre ambos; con eventos reales no ocurre.
- **G3:** `5491155551234` y `+5492604998877` precargan 10 dígitos; `12025550123`, ausente y "s/n" muestran su aviso. Con 8 dígitos o vacío no hay pedido y el foco va a "Teléfono"; `12025550123` con el campo vacío se envía tal cual; un número nuevo se envía con `549`.
- **G4:** token vencido al guardar y al cargar: 401, una renovación y 200. Con el candado retenido 900 ms y el nombre anterior reescrito, como haría una renovación en otra pestaña, queda el nombre nuevo y la otra pestaña lo muestra. Cierre durante el guardado: va a `/login` y la sesión no se repone. Ingreso de otra cuenta durante el guardado o con la página quieta: se ven solo los datos de la nueva y su sesión no cambia.
- **G5:** 24 combinaciones (dueño en los cinco temas y súper admin en "Oscuro", a 320, 360, 768 y 1280 px) sin desplazamiento horizontal al cargar, con error y con éxito; nombre de 69 caracteres; controles de 44 px. Recorrido con Tab y Enter reales a 360 px, con el foco visible en cada paso; árbol de accesibilidad con etiquetas, descripción del teléfono y región de estado.
- Sin verificar: Firefox, lector de pantalla y teléfono real.

## Fase 9: T4, formulario de contraseña (9.1 a 9.5 y 9.8)

8.13 comprobada con git: commit del usuario `fa18164` (`feat(frontend): editar los datos personales del perfil`), árbol limpio antes de editar.

### RED y GREEN

Guiones descartables fuera del repositorio, escritos antes del código. El del componente carga el `.tsx` real con Vite, reemplaza `react` por dobles mínimos de los hooks y usa el `api` real con un adaptador simulado.

| Tarea | Comprobación | RED | GREEN |
|---|---|---|---|
| 9.3 | `campoDelCambio`: `errors` por campo y combinados, los dos `detail`, sesión no válida, 429, 500, sin respuesta y error ajeno a axios | El guion no carga: `ERR_MODULE_NOT_FOUND` de `utils/campoDelCambio.ts` | 12 de 12 |
| 9.1 a 9.3 | Componente: atributos y textos, confirmación distinta (sin pedido, foco, repetición), cuerpo del `PUT`, "Cambiando...", segundo envío, éxito sin tocar el almacenamiento, foco por error y otra cuenta | El guion no carga: falta `components/FormularioContrasena.tsx` | 11 de 11 |
| 9.4 | Carga del perfil fallida: aviso, sin formulario de datos y "Contraseña" presente con la clave del usuario | No aplica (escrito después) | 1 de 1 |

El guion de T3b que afirmaba "sin formulario durante la carga" falla ahora de forma esperada (la sección "Contraseña" se ofrece durante la carga, D15). Ajustado a "sin el formulario de datos": 5 de 5; `camposConError`, 6 de 6.

### Cierre (9.5)

| Comando (desde `frontend/`) | Resultado |
|---|---|
| `eslint .` | Código 0 |
| `tsc -b` y `vite build` | Código 0 |
| `verificar:paleta` | Total: 0 |
| `verificar:contraste` | Todos los pares cumplen en 5 temas |
| `verificar:temas` | 5 temas, 5 rutas fijas y 39 casos |
| `git diff -- backend frontend/src/api/axios.ts` | Vacío |

Sin `any` ni supresiones nuevas; sin acceso a almacenamiento ni consola en el código nuevo; LF.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | Guiones descartables: 12 de 12, 11 de 11 y 1 de 1 |
| Comprobación en ejecución | Pendiente: guiones G6 y G7 (9.6 y 9.7), a cargo del orquestador |
| Límite de reversa | `components/FormularioContrasena.tsx`, `utils/campoDelCambio.ts` y los cambios de `PerfilPage.tsx`, `api/perfil.ts`, `types/index.ts`, `utils/clasesCampo.ts` y `FormularioDatosPersonales.tsx` |

### Medición (9.8)

264 líneas en `frontend/` (57 en archivos existentes según `git diff --numstat` y 207 en los dos nuevos). Dentro de 400 y apenas por encima del estimado de 170 a 250.

### Desvíos del diseño

- `campoDelCambio` está en `utils/campoDelCambio.ts` y no en el componente: exportarla desde el `.tsx` rompe la regla de Fast Refresh e impide probarla aparte.
- Compartido con T3b, sin cambio de comportamiento: `CLASES_ETIQUETA_PERFIL` y `CLASES_ENTRADA_PERFIL` en `utils/clasesCampo.ts` y `AvisoDeError<Campo>` en `types/index.ts`.
- Los tres campos usan `required` nativo, como indica D20: con un campo vacío actúa el aviso propio del navegador.

### Sin verificar

Nada en un navegador: foco real, anuncios, autocompletado y gestor de contraseñas, renovación con token vencido, anchos y temas.

## Pendiente

- 9.6, 9.7 y 9.9: hechas (ver más abajo).
- 11.6 (usuario) y fase 12.

### Navegador, T4 (9.6 y 9.7, orquestador)

Chromium, compilación de producción en 5190 y backend en 3101 contra `reservas_prueba`. Los guiones corren por script salvo donde dice "real". Sin defectos.

- **G6:** confirmación distinta (sin pedido, foco en la confirmación); actual incorrecta (400, sin renovación, foco en la actual); nueva débil e igual (foco en la nueva); sin red y 429 en el undécimo intento (foco en el aviso). Repetir la confirmación distinta y la actual incorrecta vuelve a mover el foco. Lo escrito y los tokens se conservan. Cambio correcto: "Cambiando...", campos vacíos, foco en el botón, mismos tokens, la otra sesión recibe 401 al renovar, la contraseña anterior 401 y la nueva 200. Doble clic real con respuesta demorada: un pedido.
- **G7:** token de acceso vencido: 401, una renovación y 204; la sesión sigue renovando. El borrador de datos personales se conserva y no se marca con errores; guardar datos no toca las contraseñas. Con la carga fallida, "Contraseña" funciona. Ninguna contraseña en `localStorage`, `sessionStorage`, cookies, URL ni registro del servidor.
- **G5 con las dos secciones:** 24 combinaciones sin desplazamiento horizontal, controles de 44 px e identificadores sin repetir. Recorrido con Tab real a 360 px por todos los campos y botones; árbol de accesibilidad con sus etiquetas y dos regiones de estado.
- Observación: Chrome sugiere en la consola (nivel detallado) un campo de usuario oculto en el formulario de contraseña, para los gestores de contraseñas. La spec no lo pide.
- Sin verificar: Firefox, lector de pantalla, teléfono real y gestores de contraseñas.

### Botón de perfil en la barra (pedido del usuario, 2026-12-23)

El usuario eligió la opción B de tres muestras (D18). Chromium contra `reservas_prueba`: 26 mediciones sin desplazamiento horizontal (tres roles con nombre corto y largo a 768, 1024 y 1280 px en "Oscuro"; dueño con nombre largo a 360 y 768 px en los otros cuatro temas) y barra de 65 px en todas. A 768 px con rol dueño el nombre del negocio mide 91 px antes y después. Fondo al pasar el mouse comprobado en los dos botones, en "Claro". El cursor de mano de "Cerrar sesión" se agregó después de esa prueba.

**Texto fijo "Mi Perfil" (pedido posterior del usuario, 2026-12-23).** Reemplaza al nombre en la barra y en el menú para los tres roles, sin ancho máximo. Se ajustaron ADM-057, AUT-027, AUT-031 (agregado a la delta) y AUT-037, el diseño y la propuesta. Chromium contra `reservas_prueba`, con nombre largo: 23 combinaciones (tres roles a 320, 360, 768, 1024 y 1280 px en "Oscuro"; dueño a 360 y 768 px en los otros cuatro temas) sin desplazamiento horizontal ni texto cortado, sin el nombre del usuario en la barra; el enlace mide 101x38 px en línea y 44 px de alto en el menú, abre `/perfil` y cierra el menú. A 768 px con rol dueño el nombre del negocio pasa de 91 a 102 px. Las mediciones anteriores con el nombre en la barra quedan como registro histórico.

## Cierre: repaso de criterios y escenarios (10.4)

9.9 comprobada con git: commit del usuario `fecbca2` (`feat(frontend): cambiar la contraseña desde el perfil`). Después, `cb514b0` (botón "Mi Perfil", solo `Navbar.tsx` en el código).

Las pruebas y el código citados se abrieron y leyeron para este repaso; **no se volvieron a ejecutar** (las corridas registradas son las de cada tramo y la final es 10.1). Abreviaturas, en `backend/tests/`: RP `rutasPerfil`, EP `edicionPerfil`, CC `cambioContrasena`, CX `concurrenciaCambioContrasena`, RC `rutasCambioContrasena`, GI `guardaIngreso`, RS `rutasSesion`, SP `sesionPersistente`, AR `authRoles` (todos `.test.ts`). G1 a G7 son los guiones registrados en las secciones "Navegador" de este archivo. "Archivo" es `openspec/changes/archive/`.

**Barra anterior a `cb514b0`.** Para ADM-057 y AUT-031 solo vale como evidencia del texto el registro "Texto fijo Mi Perfil". En AUT-027 y AUT-037, los guiones de T3b observaron el nombre en la barra, que ya no lo muestra. La observación **sigue sirviendo para el `user` guardado**: en ese momento la barra leía el `user` de la sesión, así que ver el nombre nuevo (también en la otra pestaña) prueba que se escribió y se propagó, y `cb514b0` no tocó `api/sesion.ts`, el formulario ni el contexto. No sirve como evidencia de lo que muestra hoy la barra.

Comando de opciones por rol (guion descartable fuera del repositorio que importa `frontend/src/utils/opcionesNavegacion.ts` con Node): visitante `["turnos","crearCuenta","iniciarSesion"]`; `JUGADOR` `["turnos","misReservas","usuario","cerrarSesion"]`; `DUENO` `["turnos","misReservas","panel","usuario","cerrarSesion"]`; `SUPER_ADMIN` `["turnos","usuario","cerrarSesion"]`.

### Criterios de éxito de la propuesta (15 con evidencia)

| N.º | Evidencia | Detalle |
|---|---|---|
| 1 | Sí | RP: "un %s obtiene sus datos..." y "%s responde 401 y no consulta la base" |
| 2 | Sí | RP: "recorta el nombre, normaliza el teléfono..." y "%s con %j responde 400..."; EP: "guarda los datos normalizados..." |
| 3 | Sí | RP: "ignora los campos ajenos..."; EP: "guarda los datos normalizados y deja otra cuenta intacta" |
| 4 | Sí | RP: "un %s no puede guardar sin teléfono"; EP: tres casos de teléfono; CC: "sin teléfono: 204..." |
| 5 | Sí | CC: "sin teléfono: 204, la contraseña anterior ya no ingresa y la nueva sí"; HTTP real 6.9 |
| 6 | Sí | CC: "$caso: responde 400" y "trata como igual a los primeros 72 bytes..."; RC: "responde 400 con errors %s" |
| 7 | Sí | CC: "la sesión actual renueva y las demás responden 401" y "guarda el hash nuevo..." (otro usuario intacto) |
| 8 | Sí | CX: ingreso en los dos órdenes y "desde %s solo entra el primero" |
| 9 | Sí | RC: "tras 10 rechazos...", "otro usuario desde la misma dirección..." y "agotado el límite, ingresar..."; HTTP real 6.9 |
| 10 | Sí | G4 (guardar), G7 (contraseña) y G6 (actual incorrecta sin renovación) |
| 11 | Sí | `slugNegocio.test.ts` (alta y edición), `altaNegocio.test.ts` (400) y tarea 0.6 (sin filas). El 400 por HTTP con `perfil` se infiere del esquema compartido |
| 12 | Sí | G1 ("Navegador, T3a") (visitante incluido) y "Texto fijo Mi Perfil" (el enlace actual abre `/perfil`) |
| 13 | Sí | G2, G4 y script 8.3. El `user` guardado es el mismo tras `cb514b0` (ver nota) |
| 14 | Sí | G5 con las dos secciones ("Navegador, T4") y "Texto fijo Mi Perfil", solo en Chromium |
| 15 | Sí | 10.1: 2483 de 2483 sin omitidas, `tsc`, lint, build y `verificar:*` correctos sobre `cb514b0`; CI en verde |

### Escenarios de las delta specs (106: 104 con evidencia, 2 parciales)

| Requisito | Escenario | Evidencia | Detalle |
|---|---|---|---|
| AUT-032 | Cada rol obtiene su perfil | Sí | RP: "un %s obtiene sus datos, con esa forma exacta y sin el hash" (tres roles) |
| AUT-032 | Cuenta sin teléfono | Sí | RP: "una cuenta %s recibe el valor guardado tal cual" (sin teléfono) |
| AUT-032 | Teléfono antiguo sin normalizar | Sí | RP: "una cuenta %s recibe el valor guardado tal cual" (`+5492604998877`) |
| AUT-032 | Sin token | Sí | RP: "%s responde 401 y no consulta la base" (sin token) |
| AUT-032 | Identificador de otro usuario | Sí | RP: "un identificador ajeno en la dirección no tiene efecto" |
| AUT-032 | Usuario borrado con el token todavía vigente | Sí | RP: "con el usuario borrado y el token vigente responde 401" |
| AUT-032 | La forma del usuario de la sesión no cambia | Sí | RS: "el inicio de sesión responde 200 con refreshToken" (cuenta con teléfono, `user` estricto de 5 campos); SP: "devuelve el usuario sin passwordHash, un JWT HS256..." (renovación) |
| AUT-033 | Edición válida | Sí | RP: "recorta el nombre, normaliza el teléfono y responde el perfil actualizado"; EP: "guarda los datos normalizados y deja otra cuenta intacta" |
| AUT-033 | Teléfono obligatorio en los tres roles | Sí | RP: "un %s no puede guardar sin teléfono" (tres roles, ausente, `null`, vacío y "abc") |
| AUT-033 | Teléfono con pocos o demasiados dígitos | Sí | RP: "%s con %j responde 400 con su error y no escribe" (5 y 16 dígitos) |
| AUT-033 | Nombre o apellido inválido | Sí | RP: la misma tabla (`null`, espacios, 1 y 101 caracteres) y "sin %s responde 400..." (ausente) |
| AUT-033 | Campos ajenos ignorados | Sí | RP: "ignora los campos ajenos..."; EP: "guarda los datos normalizados y deja otra cuenta intacta" |
| AUT-033 | Sin token | Sí | RP: "sin token responde 401 y no escribe" |
| AUT-033 | Cuenta sin teléfono | Sí | EP: "una cuenta sin teléfono no guarda el nombre hasta enviar uno válido" (la prueba usa una cuenta `JUGADOR`; el dueño sin teléfono está en RP: "un %s no puede guardar sin teléfono") |
| AUT-033 | Una cuenta sin teléfono usa el resto del sistema | Sí | CC: "sin teléfono: 204, la contraseña anterior ya no ingresa y la nueva sí" (ingreso y cambio); RP: consulta con `phone` nulo |
| AUT-033 | Teléfono antiguo válido | Sí | EP: "un teléfono antiguo válido se guarda normalizado" |
| AUT-033 | Teléfono antiguo inválido | Sí | EP: "un teléfono antiguo inválido se rechaza y no cambia nada" |
| AUT-033 | Las reservas anteriores muestran los datos actuales | Sí | EP: "las reservas pasadas muestran los datos actuales y las de invitado no cambian" |
| AUT-034 | Cambio correcto | Sí | CC: "sin teléfono: 204, la contraseña anterior ya no ingresa y la nueva sí"; HTTP real 6.9 |
| AUT-034 | Los tres roles | Sí | CC: "vale para el rol %s con teléfono %s" (6 casos); RC: "responde 204 sin cuerpo para el rol %s" |
| AUT-034 | Contraseña actual incorrecta | Sí | CC: "$caso: responde 400" (actual incorrecta; compara hashes y sesiones) |
| AUT-034 | Contraseña nueva débil o demasiado larga | Sí | RC: "responde 400 con errors %s" (corta, sin mayúscula, sin número, 73 bytes; servicio sin llamar) |
| AUT-034 | Campos ausentes | Sí | RC: "responde 400 con errors %s", "sin passwordNueva indica el campo" y "sin cuerpo..." |
| AUT-034 | Nueva igual a la actual | Sí | CC: "$caso: responde 400" (nueva igual) |
| AUT-034 | Contraseña antigua de más de 72 bytes | Sí | CC: "trata como igual a los primeros 72 bytes..." |
| AUT-034 | Se sale de una contraseña antigua larga | Sí | CC: "permite salir de una contraseña antigua de más de 72 bytes" |
| AUT-034 | Token de refresco ajeno o desconocido | Sí | CC: "$caso: responde 400" (token ajeno y desconocido; estado de A y B igual) |
| AUT-034 | Token de una sesión cerrada o vencida | Sí | CC: "$caso: responde 400" (sesión cerrada y vencida) |
| AUT-034 | Token ya rotado de la misma sesión | Sí | CC: "acepta un token %s y el más reciente sigue renovando" |
| AUT-034 | Token rotado hace más de 60 segundos | Sí | El mismo caso, "rotado hace 5 minutos, con su reemplazo usado"; GI: "acepta un token %s sin consumirlo ni revocar su sesión" |
| AUT-034 | Sin token de acceso | Sí | RC: "los pedidos sin token de acceso válido responden 401 y no cuentan" (401 antes del controlador); HTTP real 6.9 |
| AUT-035 | Las demás sesiones se cierran | Sí | CC: "la sesión actual renueva y las demás responden 401" |
| AUT-035 | Otros usuarios intactos | Sí | CC: "guarda el hash nuevo con 12 rondas, conserva la sesión actual y cierra las demás" (estado del otro usuario igual); GI: "conserva la del token..." |
| AUT-035 | Acceso residual | Sí | CC: "el token de acceso de una sesión cerrada se acepta hasta vencer, pero no renueva" |
| AUT-035 | Ingreso anterior que termina primero | Sí | CX: "si termina antes que el cambio, su sesión queda cerrada" |
| AUT-035 | Ingreso anterior que termina después | Sí | CX: "si va detrás del cambio, se rechaza sin crear sesión ni tokens"; GI: "si la contraseña cambió mientras esperaba responde 401..." |
| AUT-035 | Renovación de otra sesión a la vez | Sí | CX, "renovación de otra sesión": los dos órdenes |
| AUT-035 | Renovación de la sesión actual a la vez | Sí | CX: "si va %s del cambio, las dos terminan bien y el token entregado renueva" |
| AUT-035 | Dos cambios a la vez | Sí | CX: "desde %s solo entra el primero" |
| AUT-035 | Cambio rechazado | Sí | CC: "$caso: responde 400" (sesiones sin cambios) y "una falla después de revocar deshace..." |
| AUT-035 | Registro en el log | Sí | CC: "escribe una línea con el usuario y la cantidad de sesiones cerradas, sin secretos" |
| AUT-036 | Límite superado | Sí | RC: "tras 10 rechazos de validación responde 429 también a un pedido correcto" |
| AUT-036 | Otro usuario desde la misma dirección | Sí | RC: "otro usuario desde la misma dirección no queda limitado" |
| AUT-036 | Otra sesión del mismo usuario | Sí | RC: "el mismo usuario desde otra dirección sigue limitado" |
| AUT-036 | El ingreso no se bloquea | Sí | RC: "agotado el límite, ingresar, renovar, consultar y editar siguen respondiendo" (el ingreso responde 401 por el doble sin usuario, no 429) |
| AUT-036 | Los intentos de ingreso no consumen el límite | Sí | RC: "el límite de ingreso agotado no consume el del cambio" |
| AUT-036 | Los éxitos no cuentan | Sí | RC: "los éxitos no cuentan: con 9 fallos, un éxito y un fallo, el siguiente es 429" |
| AUT-037 | Carga de la página | Sí | G3 ("Navegador, T3b": `5491155551234` precarga 10 dígitos); 8.5 (renderizado: carga y textos) |
| AUT-037 | Error al cargar | Sí | G2 ("Carga sin conexión: aviso y ningún formulario"); G7 ("Contraseña" funciona con la carga fallida) |
| AUT-037 | Guardado correcto | Sí | G2 ("Guardando...", un pedido, nombre actualizado y tokens iguales) |
| AUT-037 | Teléfono guardado en otro formato válido | Sí | G3 (`12025550123` con el campo vacío se envía tal cual) |
| AUT-037 | Teléfono ausente | Sí | G3 (aviso de ausente; vacío sin pedido y foco en "Teléfono") |
| AUT-037 | Teléfono guardado inválido | Sí | G3 ("s/n" muestra su aviso) |
| AUT-037 | Teléfono incompleto | Sí | G3 (8 dígitos: sin pedido y foco en "Teléfono") |
| AUT-037 | Error del servidor en un campo | Sí | G2 (nombre de 1 carácter: detalle y mensaje, foco en "Nombre", lo escrito se conserva) |
| AUT-037 | Token de acceso vencido | Sí | G4 (token vencido al guardar: 401, una renovación y 200) |
| AUT-037 | Otro usuario en otra pestaña | Sí | G4 (ingreso de otra cuenta, durante el guardado o con la página quieta) |
| AUT-037 | Teclado y anchos | Sí | G5 con las dos secciones ("Navegador, T4": 24 combinaciones y Tab real a 360 px) |
| AUT-038 | Cambio correcto | Sí | G6 ("Cambiando...", campos vacíos, mismos tokens) |
| AUT-038 | Confirmación distinta | Sí | G6 (sin pedido, foco en la confirmación) |
| AUT-038 | Contraseña actual incorrecta | Sí | G6 (400, sin renovación, foco en la actual) |
| AUT-038 | Contraseña nueva rechazada | Sí | G6 (débil e igual: foco en la nueva; lo escrito se conserva) |
| AUT-038 | Límite de intentos | Sí | G6 (429 en el undécimo intento, tokens conservados) |
| AUT-038 | Token de acceso vencido | Sí | G7 (401, una renovación y 204; la sesión sigue renovando) |
| AUT-038 | Formularios independientes | Sí | G7 (el borrador de datos personales se conserva y no se marca) |
| AUT-003 | Respuesta sin hash | Sí | RS: "el registro responde 201..." y "el inicio de sesión responde 200..." (`user` estricto, sin `passwordHash`) |
| AUT-003 | Perfil sin hash | Sí | RP: "un %s obtiene sus datos..." y "pide a la base solo las columnas del perfil"; la edición usa la misma forma estricta |
| AUT-014 | Sin sesión | Sí | Guion 3.6 de `registro-jugadores` (redirección desde "Mis Reservas" y vuelta); `ProtectedRoute.tsx` sin cambios |
| AUT-014 | Rol insuficiente | Sí | "Navegador, cierre": jugador y `SUPER_ADMIN` que abren `/admin` terminan en `/principal`, con la sesión guardada |
| AUT-014 | Dueño | Sí | T-2.10 de `multi-tenant-negocios` (el dueño entra a `/admin`); ruta sin cambios |
| AUT-014 | Visitante en el perfil | Sí | G1 ("Navegador, T3a"): el visitante va a `/login` y vuelve a `/perfil` |
| AUT-014 | Perfil para los tres roles | Sí | G1 ("Navegador, T3a"): los tres roles llegan a `/perfil`; 7.8 (recarga directa) |
| AUT-016 | Solo se guarda el hash | Sí | SP: "guarda solo el hash del token, con vencimiento a 30 días" |
| AUT-016 | Sesiones independientes | Sí | SP: "las sesiones de un mismo usuario son independientes" |
| AUT-016 | Credenciales inválidas | Sí | AR: "login %s no crea ninguna sesión (AUT-016)" (contraseña incorrecta) |
| AUT-016 | Usuario borrado | Sí | SP: "borrar el usuario borra sus sesiones y tokens" |
| AUT-016 | El cambio de contraseña cierra las demás | Sí | CC: "la sesión actual renueva y las demás responden 401" |
| AUT-027 | Cierre en otra pestaña | Sí | Observación 8.3 de `sesion-persistente` (cerrar en una lleva la otra al ingreso); G4; `sesion.ts` mantiene la suscripción |
| AUT-027 | Renovación en otra pestaña | Sí | Observación 8.3 de `sesion-persistente` (la renovación se refleja en la otra); la renovación no cambió |
| AUT-027 | Nombre editado en otra pestaña | Sí | G4 ("queda el nombre nuevo y la otra pestaña lo muestra"), ver la nota sobre la barra; script 8.3 (9 de 9) |
| AUT-027 | Guardado durante una renovación | Parcial | G4 con la renovación **simulada** (candado retenido 900 ms y nombre anterior reescrito) y script 8.3 (renovación en curso, con y sin Web Locks); no se observó una renovación real simultánea |
| AUT-027 | La sesión se cerró mientras se guardaba | Sí | G4 (cierre durante el guardado: va a `/login` y la sesión no se repone); script 8.3 |
| AUT-031 | Registro desde la página | Sí | "Navegador, cierre": registro real, rol `JUGADOR`, teléfono `5491155551234` y "Mi Perfil" en la barra |
| AUT-031 | Aviso del teléfono | Sí | "Navegador, cierre": aviso y prefijo a la vista |
| AUT-031 | Las contraseñas no coinciden | Sí | guion 4.6 de `registro-jugadores` (archivo), código de registro sin cambios |
| AUT-031 | Teléfono incompleto | Sí | guion 4.6 de `registro-jugadores` (archivo), código de registro sin cambios |
| AUT-031 | Correo ya registrado | Sí | guion 4.6 de `registro-jugadores` (archivo), código de registro sin cambios (409) |
| AUT-031 | Datos rechazados por el servidor | Sí | guion 4.6 de `registro-jugadores` (archivo), código de registro sin cambios (400 con mensajes por campo) |
| AUT-031 | Límite de intentos | Sí | guion 4.6 de `registro-jugadores` (archivo), código de registro sin cambios (429) |
| AUT-031 | Barra sin sesión | Sí | guion 4.6 de `registro-jugadores` (archivo), código de registro sin cambios (barra sin sesión); guion G2 de `pagina-publica-negocio` (archivo), previo al cambio (opciones del visitante); comando `opcionesDeNavegacion` (abajo) |
| AUT-031 | Barra con sesión | Sí | "Navegador, cierre": "Mi Perfil" y sin "Crear cuenta", también tras recargar |
| AUT-031 | Usuario que ya tiene sesión | Sí | guion 4.6 de `registro-jugadores` (archivo), código de registro sin cambios (usuario con sesión abre `/registro`) |
| ADM-057 | Visitante | Sí | comando `opcionesDeNavegacion` (abajo); guion G2 de `pagina-publica-negocio` (archivo), previo al cambio |
| ADM-057 | Jugador | Sí | comando `opcionesDeNavegacion` (abajo); "Texto fijo Mi Perfil" |
| ADM-057 | Dueño | Sí | comando `opcionesDeNavegacion` (abajo); "Texto fijo Mi Perfil" |
| ADM-057 | SUPER_ADMIN | Sí | comando `opcionesDeNavegacion` (abajo); "Texto fijo Mi Perfil"; la marca "ReservaCanchas": guion G2 de `pagina-publica-negocio` (archivo), previo al cambio |
| ADM-057 | Cerrar sesión desde el menú | Sí | guion G2 de `pagina-publica-negocio` (archivo), previo al cambio ("Cerrar sesión" desde el menú lleva a `/login` con el panel cerrado); `handleLogout` sin cambios |
| ADM-057 | Ir al perfil desde el menú | Sí | "Texto fijo Mi Perfil" (44 px, abre `/perfil` y cierra el menú) |
| ADM-057 | Ir al perfil desde la barra en línea | Sí | "Texto fijo Mi Perfil" (con `click()`) y "Navegador, cierre": `Tab` y `Enter` reales abren `/perfil` |
| ADM-057 | Nombre largo | Sí | "Texto fijo Mi Perfil" (nombre largo, 320 a 1280 px, sin desplazamiento ni texto cortado) |
| NEG-003 | Slug reservado | Sí | `altaNegocio.test.ts`: "slug %j: 400 con el campo del slug y no crea negocio ni dueño" (`admin`) |
| NEG-003 | Cada ruta del frontend está reservada | Sí | `slugNegocio.test.ts`: "incluye como mínimo las rutas propias...", "rechaza el reservado %s" y "el alta rechaza %s..." (`admin`, `perfil`) |
| NEG-003 | Cambio de dirección a `perfil` | Sí | `slugNegocio.test.ts`: "rechaza una dirección %s" ("reservado del perfil", a nivel de esquema); `edicionNegocio.test.ts`: "rechaza una dirección %s con 400 en la dirección" (HTTP, con `admin`; la dirección no cambia) |
| NEG-003 | `perfil` no resuelve como negocio | Sí | `resolutorNegocio.test.ts`: "un slug mal formado o reservado (%s) responde 404 sin consultar la base" (`perfil`) |
| NEG-003 | Comprobación previa sin coincidencias | Sí | Tarea 0.6: consulta en la base de desarrollo el 2026-12-23, sin filas |
| NEG-003 | Un negocio ya usa `perfil` | Parcial | Procedimiento de despliegue: la consulta documentada en `docs/operacion/despliegue.md` se ejecutó en `reservas_prueba` (sin filas con `perfil`; con `principal` encuentra el negocio). No se provocó un negocio con ese slug |

### Huecos y observaciones

No se corrigió código.

- **Sin evidencia:** ninguno.
- **Parciales:** AUT-027 "Guardado durante una renovación" (renovación simulada) y NEG-003 "Un negocio ya usa `perfil`" (procedimiento de despliegue).
- **AUT-034, rechazo 1:** con `passwordNueva` ausente, el mensaje es el genérico de Zod en inglés y no uno de AUT-002 (`backend/src/modules/auth/auth.dto.ts:11-12`, `z.string()` sin mensaje). D3 lo acepta y la prueba "sin passwordNueva indica el campo" solo exige el campo.
- **AUT-032, usuario borrado:** con un cuerpo inválido, `PATCH` y `PUT` responden 400 antes que 401 (interpretación 3 del diseño). Un cuerpo que no es JSON válido responde 500 como en toda la API (interpretación 1).
- **AUT-037, envío en curso:** dos `click()` sintéticos en la misma tarea envían dos pedidos; con eventos reales no ocurre (G2). G6 observó un solo pedido con doble clic real.

## Cierre: lo no verificado y riesgos residuales (10.5)

No verificado, queda para el usuario:

- Firefox (todo se probó en Chromium).
- Lector de pantalla real (solo árbol de accesibilidad).
- Teléfono real (solo anchos emulados).
- Gestores de contraseñas y autocompletado real (Chrome sugiere un campo de usuario oculto en el formulario de contraseña; la spec no lo pide).
- El procedimiento de reversa y la consulta del slug `perfil` en bases distintas de la de desarrollo.

Riesgos residuales del diseño:

- Hasta 15 minutos de acceso con un token de acceso ya emitido en una sesión cerrada (aceptado, AUT-035).
- Sin Web Locks (HTTP fuera de `localhost`), una renovación de otra pestaña puede reponer el nombre anterior hasta la siguiente renovación.
- No hay escritura atómica entre pestañas: un cierre justo entre leer y escribir podría dejar un `user` sin tokens; no restaura la sesión.
- Varios cambios correctos simultáneos cuentan para el límite hasta que terminan.
- **El límite de intentos vive en memoria:** se reinicia con el servidor y no se comparte entre procesos.
- La normalización del teléfono está copiada en el frontend; un desvío da un 400 visible.
- El alta de dueño sigue admitiendo cuentas sin teléfono (N.º 21).

## Fase 11: documentación (11.1 a 11.5)

| Tarea | Archivo | Qué se hizo |
|---|---|---|
| 11.1 | `docs/producto/hoja-de-ruta.md` | Decisión del correo resuelta y anotada en el N.º 22; desfase del teléfono anotado en el N.º 21; "AUT-033 en adelante" del N.º 22 corregido a AUT-039 |
| 11.2 | `docs/producto/glosario.md` | Términos "Perfil propio", "Sesión conservada" y "Acceso residual"; "Sesión" suma la revocación por cambio de contraseña |
| 11.3 | `docs/arquitectura/vision-general.md` | Módulo `perfil` con sus tres endpoints, el segundo limitador y la ruta `/perfil` |
| 11.4 | `.claude/skills/dominio-reservas/SKILL.md` | Sección "Perfil y cambio de contraseña", tabla de bloqueos y mapa de módulos; frontmatter intacto |
| 11.5 | `docs/operacion/despliegue.md` | Consulta previa del slug `perfil`, orden de reversa y límite en memoria |

Ningún documento ni skill vivo decía que la barra muestra el nombre del usuario (búsqueda en `docs/`, `.claude/skills/` y `README.md`, sin `bitacora.md`). También 12.1: se corrigió el texto (reemplazos AUT-003, 014, 016, 027 y 031), sin ejecutarla; la AUT-031 de la delta conserva los 10 escenarios de la vigente.

Verificación de las tareas de documentación: sin código ni pruebas nuevas (TDD no aplica) y sin frontera de ejecución. Reversa: los cinco archivos de la tabla.

### Navegador, cierre (orquestador)

Chromium contra `reservas_prueba`, con el código de `cb514b0`. Cubre los huecos que dejó el repaso de 10.4.

- Registro real desde `/registro`: aviso "El negocio verá este número" y prefijo `+54 9` a la vista; sesión `JUGADOR`, teléfono guardado `5491155551234` y barra con "Mi Perfil", sin "Crear cuenta", también tras recargar.
- `Tab` real por la barra (negocio, "Turnos Disponibles", "Mis Reservas", "Mi Perfil") y `Enter` real: abre `/perfil`.
- `/admin` con jugador y con `SUPER_ADMIN`: terminan en `/principal`, sin ver el panel y con la sesión guardada.
