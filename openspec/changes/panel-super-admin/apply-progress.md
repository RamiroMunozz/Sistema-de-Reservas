# Apply progress: panel-super-admin (N.º 22)

Mode: Strict TDD. Delivery: `ask-on-risk`, one user commit per slice on `desarrollo`, up to 650 lines per slice.

## Phase 0: preparation (done)

- 0.1 and 0.2: branch `desarrollo`, base `bbc2af7` (planning commit), clean tree at the start of T1.
- 0.3: `reservas_prueba` (port 5434) with 18 migrations, none pending; seed reloaded on 2026-12-28.
- 0.4: backend baseline `unit` 2168 of 2168 in 71 files and `db` 971 of 971 in 51 files, nothing skipped.
- 0.5: `tsc`, lint, build and the three `verificar` checks correct.

The baselines in 0.3 to 0.5 were reported by the coordinator; the T1 executor did not rerun the full suites.

## T1: business sign-up with its first complex (tasks 1.1 to 1.4 done)

### TDD cycle evidence

| Task | Test file | Layer | Safety net | RED | GREEN | Triangulate | Refactor |
|---|---|---|---|---|---|---|---|
| 1.1 | `tests/altaNegocio.test.ts` | db (supertest) | `altaNegocio`, `cargaInicial`, `temaNegocio`, `concurrenciaSlugs`: 58/58; `slugNegocio`, `registroJugador`, `matrizDePermisos`, `cargaInicialReglas`: 435/435 | 12 new cases failed: no complex created, court creation 400, trimmed email 400, invalid bodies answered 201 | `altaNegocio` and `cargaInicial` 41/41 | 14 new cases | None needed |
| 1.2 | same | db | same | 1 case failed: expected 500, got 201 (no complex written) | passes | Single scenario; forced by a temporary `CHECK` on `complexes` | None needed |
| 1.3 | `tests/cargaInicial.test.ts` | db | included above | N/A: pure extraction (approval tests) | `cargaInicial` green | N/A | `complejoSchema` moved to `complejo.dto.ts` |
| 1.4 | covered by 1.1 and 1.2 | db | same | see 1.1 and 1.2 | see 1.1 | see 1.1 | None needed |

Characterization (passed before the change, not RED): 73-byte password rejected with `dueno.password`; the 409 cases for email, slug and previous address.

### Work unit evidence

| Evidence | Result |
|---|---|
| Focused tests | `npm run test:db -- tests/altaNegocio.test.ts tests/cargaInicial.test.ts tests/temaNegocio.test.ts tests/concurrenciaSlugs.test.ts`: 72/72. `npm run test:unit -- tests/slugNegocio.test.ts tests/registroJugador.test.ts tests/matrizDePermisos.test.ts tests/cargaInicial tests/flujoCargaInicial`: 478/478. `npx tsc --noEmit`: no errors |
| Runtime harness | N/A: supertest over the application against `reservas_prueba` |
| Rollback boundary | Code only: `modules/negocios` (`complejo.dto.ts`, `negocio.dto.ts`, `cargaInicial.dto.ts`, `negocio.service.ts`) and the five test files |

### Size

275 changed lines (additions plus deletions, new file included, without `openspec/`): 96 in code and 179 in tests.

### Deviations

- `negocio.controller.ts` did not need changes (1.4 mentions an adjustment): it already passes the parsed body and returns the service result.
- `slugNegocio`, `registroJugador`, `temaNegocio` and `concurrenciaSlugs` fixtures now send the owner phone and the complex.

### Pending

- 1.5: fixtures adjusted and focused tests green; the full Cierre B (`test:unit` and `npm test`) is run by the coordinator.
- 1.6 (measured above, under the limit) and 1.7 (user commit).

## Next

T2 (tasks 2.1 to 2.6).

### Cierre B de T1 (2026-12-28, repetido por el orquestador)

- `test:unit` con `DATABASE_URL` inalcanzable: 2168 de 2168 en 71 archivos.
- `test:db` completo en tres partes (`--shard`), cada una sobre una copia de `reservas_prueba` con la semilla recargada, borrada al terminar: 333, 249 y 403, en total 985 de 985 en 51 archivos.
- Sin fallos ni pruebas omitidas. `tsc --noEmit` sin errores.
- Medición: 275 líneas (96 de código y 179 de pruebas), por debajo del límite.
- Tareas 1.5 y 1.6 cumplidas. Queda 1.7, el commit del usuario.

## T2: renovar el token de un negocio suspendido (tareas 2.1 a 2.4)

Modo: TDD estricto. Entrega `ask-on-risk`, un commit del usuario por tramo; el tramo queda dentro del presupuesto de 400 líneas.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 2.1 | `tests/conexionMercadoPago.test.ts` | unit | 9 archivos unit de Mercado Pago: 364 de 364 | 3 casos fallan: dos con 503 sin conexión y el del rechazo porque no se escribe `REVOCADA` | pasan | dos vencimientos (2 y -1 días) y refresh token rechazado | No hizo falta |
| 2.2 | `concurrenciaRenovacionMercadoPago`, `webhookPago`, `reembolsoPago` | db y unit (supertest) | 4 archivos db: 55 de 55 | concurrencia: 503 sin conexión; webhook: 0 renovaciones; reembolso: 503 en lugar de 200 | pasan | consulta de pago, devolución y base real | No hizo falta |
| 2.3 | cubierta por 2.1 y 2.2 | unit y db | igual | ver 2.1 y 2.2 | unit 368 de 368, db 56 de 56 | ver 2.1 y 2.2 | comentario de `errores.ts` |
| 2.4 | `tests/aislamientoReservasPagos.test.ts`, `tests/oauthMercadoPago.test.ts` (sin cambios) | db y unit | igual | Caracterización: no hubo RED, el comportamiento ya existía | pasa | con cuenta (400) e invitado (404), sin reserva, sin pedir cliente y sin preferencia | No hizo falta |

El ayudante `ConexionMercadoPagoServiceFalso` no distingue un negocio suspendido: los casos nuevos de `webhookPago` y `reembolsoPago` delegan `ejecutar` al servicio real (`vi.importActual`) con la base y la red simuladas, para que el fallo sea observable.

### Evidencia de la unidad de trabajo

| Evidencia | Resultado |
|---|---|
| Pruebas específicas | `npm.cmd run test:unit -- tests/conexionMercadoPago.test.ts tests/conexionMercadoPagoFalsa.test.ts tests/webhookPago.test.ts tests/reembolsoPago.test.ts tests/oauthMercadoPago.test.ts tests/rutasMercadoPagoDueno.test.ts tests/preferenciaPago.test.ts tests/adaptadorMercadoPago.test.ts tests/avisoConfiguracionMercadoPago.test.ts`: 368 de 368 en 9 archivos. `npm.cmd run test:db -- tests/concurrenciaRenovacionMercadoPago.test.ts tests/aislamientoMercadoPago.test.ts tests/aislamientoReservasPagos.test.ts tests/migracionConexionMercadoPago.test.ts` (semilla recargada, `reservas_prueba`): 56 de 56 en 4 archivos. `npx.cmd tsc --noEmit`: sin errores |
| Prueba en ejecución | N/A: Mercado Pago simulado |
| Reversa | Restaurar la condición en `renovarBajoBloqueo`, el comentario de `errores.ts` y las cinco pruebas; reactivar antes los negocios suspendidos |

### Quién llama a la renovación

`renovar` es privado; lo alcanzan `obtenerCliente` y `ejecutar`.

- `obtenerCliente`: reserva con cuenta y reserva de invitado, siempre después de `validarTurnoReservable` (exige negocio activo; el invitado además resuelve el slug solo entre activos).
- `ejecutar`: link de pago de una reserva `PENDING` existente (cuenta e invitado), alta de la preferencia del invitado recién creado, webhook, devolución e invalidación de links.
- Pagar una `PENDING` que ya existía en un suspendido queda permitido (D8).
- Suspender entre la validación y la inserción sigue abierto hasta T5a.

### Tamaño

266 líneas agregadas más borradas sin `openspec/`: 16 de código y 250 de pruebas. No hay archivos nuevos.

### Pendiente

- 2.5: Cierre B completo (lo ejecuta el coordinador) y 2.6: commit del usuario.
- Sin prueba propia: el link de pago de una `PENDING` existente de un suspendido con el token por renovar.

### Siguiente

T3a1 (tareas 3.1 a 3.5), después de 2.5 y 2.6.

### Cierre B de T2 (2026-12-28, repetido por el orquestador)

- `test:unit` con `DATABASE_URL` inalcanzable: 2172 de 2172 en 71 archivos.
- `test:db` completo en tres partes, cada una sobre una copia de `reservas_prueba` con la semilla recargada, borrada al terminar: 333, 249 y 404, en total 986 de 986 en 51 archivos.
- Sin fallos ni pruebas omitidas. `tsc --noEmit` sin errores.
- Medición: 266 líneas (16 de código y 250 de pruebas), por debajo del límite.
- Tarea 2.5 cumplida. Queda 2.6, el commit del usuario.

## T3a1: dueños existentes en las pruebas con base (tareas 3.1 a 3.3)

Tramo solo de pruebas: `git diff --stat -- backend/src` vacío. No hay comportamiento nuevo, así que no hay RED de producción. Red de seguridad: la línea de base `db` de 986 de 986 (Cierre B de T2).

### Comprobación con mutación temporal

`backend/src/core/middlewares/auth.ts` (limpio antes de mutar) confirmó también al `DUENO` (cuenta existente, activa, con el mismo rol y negocio) y anotó cada rechazo, con su archivo y su ruta, en un registro temporal fuera del repositorio. La mutación se deshizo con `git checkout`.

| Corrida `test:db` | Resultado |
|---|---|
| Mutación, pruebas sin adaptar | 198 fallos y 788 correctas; 13 archivos fallidos |
| Mutación, primera adaptación | 3 fallos y 983 correctas (dueño de B sin convertir en `aislamientoAdmin`) |
| Mutación, adaptación completa | 986 de 986 en 51 archivos y ningún rechazo anotado |
| Sin mutación (final) | 986 de 986 en 51 archivos |

Rechazos antes de adaptar: cuenta inexistente en `aislamientoAdmin`, `altaNegocio`, `cobroEnLugar`, `concurrenciaSlugs`, `edicionNegocio`, `edicionPerfil`, `listadoAdminFiltros`, `ocupacionRutas`, `recaudacionRutas`, `rutasAdminReservas` y `temaNegocio`; cuenta existente con otro rol (un jugador firmado como dueño) en `concurrenciaReservas` y `liberarAlCrearReservaBase`, que no figuraban en la tarea 3.2.

### Cambios

- `crearDuenoDePrueba(idNegocio)` en `tests/ayudantes/negociosDePrueba.ts`: devuelve el dueño activo del negocio y lo crea si no tiene. En `principal` devuelve el de la semilla. `borrarNegocioDePrueba` ya elimina la cuenta.
- 13 archivos de prueba adaptados. Ninguna aserción cambió.
- `rutasAdminReservas`: el primer bloque usa un negocio propio sin reservas en lugar del identificador de negocio inexistente.
- `concurrenciaReservas`: la carga manual ya no queda a nombre del jugador, así que la limpieza borra por cancha y no por titular. En "usuario y admin simultáneos" los dos pedidos dejan de compartir el titular y siguen compartiendo la cancha.

### Tokens `DUENO` restantes (tarea 3.3)

Lista de pendientes vacía. Los demás tokens ya eran de cuentas creadas por la propia prueba (`aislamientoReservasPagos`, `bloqueoConsumidores`, `bloqueoLiberacion`, `bloqueoRutas`, el caso de recaudación de `cobroEnLugar`, `edicionEmpleado`, `eliminacionEmpleado`, `empleadoDesactivado`, `empleadoOperacion`, `empleados`, `horarioReservasRutas`, `horariosCanchaRutas` y `telefonoDelPersonal`). En `cargaInicial`, `contenidoSemilla`, `migracionEmpleados` y `sesionPersistente` las menciones son filas o aserciones de rol, no tokens firmados por la prueba.

### Verificación y tamaño

- `test:unit` con `DATABASE_URL` inalcanzable: 2172 de 2172 en 71 archivos.
- `test:db` completo: 986 de 986 en 51 archivos. Después se reformatearon dos `conToken` (`concurrenciaReservas` y `liberarAlCrearReservaBase`), repetidos solos: 14 de 14.
- `tsc --noEmit` (incluye `tests`): sin errores.
- 197 líneas (155 agregadas y 42 borradas), sin `openspec/`.

### Pendiente

- 3.4: Cierre B del coordinador. 3.5: commit del usuario.
- Siguiente: T3a2 (tareas 4.1 a 4.6).

### Cierre B de T3a1 (2026-12-28, repetido por el orquestador)

- `test:unit` con `DATABASE_URL` inalcanzable: 2172 de 2172 en 71 archivos.
- `test:db` completo en tres partes, cada una sobre una copia de `reservas_prueba` con la semilla recargada, borrada al terminar: 333, 249 y 404, en total 986 de 986 en 51 archivos.
- Sin fallos ni pruebas omitidas. `tsc --noEmit` sin errores. Después de las pruebas solo queda el dueño de la semilla: el ayudante no deja cuentas sueltas.
- `backend/src` sin cambios. Lectura del diff completo: ninguna aserción modificada ni eliminada.
- Medición: 197 líneas, todas de pruebas, por debajo del límite.
- Tarea 3.4 cumplida. Queda 3.5, el commit del usuario.

## T3a2: cuenta del dueño simulada en las pruebas sin base (tareas 4.1 a 4.4)

Modo: TDD estricto. Tramo solo de pruebas, sin comportamiento nuevo: no hay RED de producción. La evidencia es la mutación temporal de 4.4. Red de seguridad: `unit` 2172 de 2172 (Cierre B de T3a1). `git diff --stat -- backend/src` vacío al terminar.

### Comprobación con mutación temporal

`backend/src/core/middlewares/auth.ts` (limpio antes de cada mutación) confirmó también al `DUENO` con la lectura de D1 (`activo`, `role`, `negocioId`, `permisos` y `negocio.activo`), leyendo `negocio.activo` de la respuesta, y anotó cada rechazo en un registro temporal fuera del repositorio. Se deshizo con `git checkout` después de cada corrida.

| Corrida `test:unit` | Resultado |
|---|---|
| Mutación, pruebas sin adaptar | 383 fallos y 1789 correctas; 20 archivos fallidos |
| Mutación, primera adaptación | 13 fallos: 3 de la matriz, 9 de `rutasMercadoPagoDueno` (el token lleva su propio negocio) y 1 de `validacionReservas` (bloque que heredaba la respuesta nula del ingreso) |
| Mutación, adaptación completa | 3 fallos y 2169 correctas; los demás rechazos anotados son los 401 del empleado desactivado, previstos por la matriz |
| Sin mutación (final) | 2172 de 2172 en 71 archivos |

Los tres fallos que quedan, en `tests/matrizDePermisos.test.ts`, son los que D3 prevé cambiar en T3b (tarea 5.2):

1. "authenticate con los demás roles > deja pasar al DUENO en el mismo turno, sin consultar la base".
2. "lectura de la cuenta en una ruta con acceso (D29) > el empleado provoca una sola lectura, que trae sus accesos": fija el `select` sin `negocio`.
3. "lectura de la cuenta en una ruta con acceso (D29) > el dueño no provoca ninguna".

### Cambios

- `tests/ayudantes/tokens.ts`: `cuentaDeDuenoActivo(negocioId)` y `buscarDuenoActivo`.
- 19 archivos de prueba de 4.2 y 4.3 más `tests/matrizDePermisos.test.ts`, que ahora responde como dueño a las cuentas firmadas como tal. Ninguna aserción cambió ni se quitó.
- `authRoles.test.ts` no necesitó cambios: ningún pedido del dueño llega a `authenticate`.
- Donde `user.findUnique` ya servía para otra cosa: `rutasPerfil` responde por cuenta, `rutasCambioContrasena` cambia la respuesta solo en el caso del dueño (el ingreso sigue sin encontrar la cuenta) y `validacionReservas` conserva la respuesta nula en la prueba del límite de ingreso.
- Adelanto menor de 5.4: las simulaciones de empleado de `matrizDePermisos`, `payloadJwt` y `rutasPerfil` ya incluyen `negocio: { activo: true }`, para que la mutación mostrara solo lo previsto en D3.

### Verificación y tamaño

- `test:unit` con `DATABASE_URL` inalcanzable: 2172 de 2172 en 71 archivos.
- `tsc --noEmit`: sin errores.
- 199 líneas (150 agregadas y 49 borradas) en 21 archivos, sin `openspec/`.

### Pendiente

- 4.5: Cierre B (lo ejecuta el coordinador; `test:db` no se corrió en este tramo) y 4.6: commit del usuario.
- Siguiente: T3b (tareas 5.1 a 5.6).

### Cierre B de T3a2 (2026-12-28, repetido por el orquestador)

- `test:unit` con `DATABASE_URL` inalcanzable: 2172 de 2172 en 71 archivos.
- `test:db` completo en tres partes, cada una sobre una copia de `reservas_prueba` con la semilla recargada, borrada al terminar: 333, 249 y 404, en total 986 de 986 en 51 archivos.
- Sin fallos ni pruebas omitidas. `tsc --noEmit` sin errores.
- `backend/src` sin cambios. Lectura del diff completo: ninguna aserción modificada ni eliminada.
- Medición: 199 líneas, todas de pruebas, por debajo del límite.
- Tarea 4.5 cumplida. Queda 4.6, el commit del usuario.

## T3b: `confirmarPersonal`, el dueño se confirma en la base (tareas 5.1 a 5.4)

Modo: TDD estricto. Entrega `ask-on-risk`, un commit del usuario por tramo; dentro del presupuesto de 400 líneas. Base `788ce3d`.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 5.1 | `tests/confirmacionPersonal.test.ts` (nuevo) | unit (supertest) | `unit` 2172 de 2172 (Cierre B de T3a2) | 13 casos fallan: el dueño pasa (200 en lugar de 401 y 500; 404 en la ruta real), el `select` no trae `negocio` y no existe `req.negocioSuspendido` | pasan | dueño y empleado; cinco motivos de 401; activo y suspendido | No hizo falta |
| 5.2 | `tests/matrizDePermisos.test.ts` | unit | igual | 3 casos fallan: el dueño no consultaba la base y el `select` no traía `negocio` | pasan | jugador y plataforma siguen en el mismo turno | No hizo falta |
| 5.3 | cubierta por 5.1 y 5.2 | unit y db | `empleadoDesactivado` y `concurrenciaDesactivacion`: 36 de 36 | ver 5.1 y 5.2 | `unit` 2193 de 2193 en 72 archivos | ver 5.1 | No hizo falta |
| 5.4 | todo `tests/` | unit y db | igual | N/A: limpieza | sin referencias a `permisosDelEmpleado` en `backend/` | N/A | Se borró `estadoEmpleado.ts`; las simulaciones de empleado ya traían `negocio.activo` desde T3a2 |
| Prueba con base pedida por el coordinador | `tests/empleadoDesactivado.test.ts` | db | 36 de 36 | con el `auth.ts` anterior restaurado de forma temporal: 200 en lugar de 401 | 325 de 325 en 14 archivos | agenda, alta de empleado (sin crear) y perfil | No hizo falta |

Caracterización (pasaba antes del cambio): los rechazos y el 500 del empleado (incluido el token `EMPLEADO` de una cuenta que ya es `DUENO`), y que `JUGADOR` y `SUPER_ADMIN` no consultan.

La primera corrida de la prueba con base falló por un motivo equivocado (la restricción `users_inactivo_solo_empleado` al desactivar al dueño) y se corrigió la preparación; el RED válido es el de la tabla, observado después de implementar.

### Evidencia de la unidad de trabajo

| Evidencia | Resultado |
|---|---|
| Pruebas específicas | `npm.cmd run test:unit` completo con `DATABASE_URL` inalcanzable: 2193 de 2193 en 72 archivos. `npm.cmd run test:db` de sesión, empleados y perfil (`empleadoDesactivado`, `concurrenciaDesactivacion`, `concurrenciaEmpleados`, `edicionEmpleado`, `eliminacionEmpleado`, `empleados`, `empleadoOperacion`, `telefonoDelPersonal`, `edicionPerfil`, `cambioContrasena`, `concurrenciaCambioContrasena`, `sesionPersistente`, `concurrenciaRenovacionSesion`, `guardaIngreso`), semilla recargada en `reservas_prueba`: 325 de 325 en 14 archivos. `npx.cmd tsc --noEmit`: sin errores |
| Prueba en ejecución | N/A: supertest sobre la aplicación |
| Reversa | Restaurar `auth.ts`, `express.d.ts` y `estadoEmpleado.ts`, borrar `estadoPersonal.ts` y las pruebas del tramo; revertir antes T4, T5, T8 y T9 |

### Usos revisados

- `permisosDelEmpleado` solo lo usaba `authenticate`. `req.permisos` solo lo lee `exigirPermiso`, y el dueño pasa por su rol.
- `authenticate` es el único que verifica el token de acceso. Ingreso y renovación no pasan por él y no cambian (`rotar` ya rechaza cuentas inactivas).
- `req.negocioSuspendido` todavía no lo lee nadie: un negocio suspendido conserva el acceso que tenía (T4a).

### Desvíos

- La base no admite un `DUENO` inactivo (`users_inactivo_solo_empleado`, citado en D15): la prueba con base da de baja al dueño como lo hará D15 (rol `EMPLEADO`, inactivo y eliminado). El caso "dueño con `activo: false`" queda solo como defensa en la prueba unitaria.
- Una cuenta sin dato del negocio se informa como suspendida (cerrado ante la duda); la base lo impide.

### Tamaño

301 líneas agregadas más borradas sin `openspec/`, con los dos archivos nuevos: 78 de código y 223 de pruebas.

### Pendiente

- 5.5: Cierre B (la suite completa la ejecuta el coordinador) y 5.6: commit del usuario.
- Fase 32: `dominio-reservas` todavía nombra `permisosDelEmpleado` y `estadoEmpleado.ts`, y `testing-backend` no menciona `negocio.activo` ni al dueño simulado.
- Siguiente: T4a (tareas 6.1 a 6.7).

### Cierre B de T3b (2026-12-28, repetido por el orquestador)

- `test:unit` con `DATABASE_URL` inalcanzable: 2193 de 2193 en 72 archivos.
- `test:db` completo en tres partes, cada una sobre una copia de `reservas_prueba` con la semilla recargada, borrada al terminar: 334, 249 y 404, en total 987 de 987 en 51 archivos.
- Sin fallos ni pruebas omitidas. `tsc --noEmit` sin errores.
- Un token del personal sin negocio no llega a la condición nueva de `authenticate`: `verifyAccessToken` lo rechaza antes (`payloadJwtSchema` exige `negocioId`).
- Medición: 301 líneas (78 de código y 223 de pruebas), por debajo del límite.
- Hallazgo para T8a2, comprobado en el código: el `state` de Mercado Pago no guarda qué cuenta lo inició. Se agregó a NEG-047, a D16 y a las tareas 22.1 y 22.4 que el cambio de dueño borre los `state`.
- Tarea 5.5 cumplida. Queda 5.6, el commit del usuario.

## T4a: `exigirNegocioActivo` y columna de suspensión en la matriz (tareas 6.1 a 6.5)

Modo: TDD estricto. Entrega `ask-on-risk`, un commit del usuario por tramo. Base `bf60deb`.

Las 13 rutas de D2 coinciden con las 13 marcadas "403" en AUT-040 y con las rutas registradas. Toda ruta de escritura del personal que no está entre ellas figura como "Permitido" en la spec. No hay contradicción entre spec y diseño.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 6.1 | `tests/matrizDePermisos.test.ts` | unit (supertest) | 308 de 308 en el archivo | 38 casos fallan: las rutas bloqueadas responden 500, 409 o 400 en lugar de 403 | pasan | dueño y empleado con el acceso; cuerpo válido y cuerpo vacío | La fila de la matriz pasó a `Fila` |
| 6.2 | mismo | unit | igual | 3 casos fallan: `exigirNegocioActivo is not a function` | pasan | suspendido, sin dato y activo | No hizo falta |
| 6.3 a 6.5 | cubiertas por 6.1 y 6.2 | unit | igual | ver 6.1 y 6.2 | 432 de 432 en el archivo | ver 6.1 | Rutas largas en varias líneas |

Caracterización (pasaba antes del cambio): las rutas permitidas, el 403 de acceso del empleado sin permiso con el negocio suspendido, las rutas de cuenta y los controles con el negocio activo.

### Cómo se observa "sin escrituras" y "sin Mercado Pago"

La simulación de Prisma ahora anota toda operación posterior a la confirmación de la cuenta (cualquier modelo, `$transaction` y consultas en crudo) y la hace fallar; el adaptador de Mercado Pago anota cada llamada. Las rutas bloqueadas exigen ambos registros vacíos y una sola lectura de la cuenta. Controles: con el negocio activo, el mismo pedido válido de las 13 rutas deja al menos una operación anotada, y conectar llega a `armarUrlAutorizacion`.

### Evidencia de la unidad de trabajo

| Evidencia | Resultado |
|---|---|
| Pruebas específicas | `npm.cmd run test:unit -- tests/matrizDePermisos.test.ts`: 432 de 432. `npm.cmd run test:unit` completo con `DATABASE_URL` inalcanzable: 2317 de 2317 en 72 archivos. `npm.cmd run test:db` de los archivos con negocios inactivos o dirección (`aislamientoReservasPagos`, `altaNegocio`, `concurrenciaRenovacionMercadoPago`, `edicionNegocio`, `negociosPorSlug`, `sesionPersistente`, `temaNegocio`, `concurrenciaSlugs`, `concurrenciaEmpleados`), `reservas_prueba` sin migraciones pendientes y con la semilla recargada: 233 de 233 en 9 archivos. `npx.cmd tsc --noEmit`: sin errores |
| Prueba en ejecución | N/A: la matriz usa supertest sobre la aplicación |
| Reversa | Quitar `exigirNegocioActivo` de `negocio.ts` y de los tres archivos de rutas, y restaurar la matriz; reactivar antes los negocios suspendidos |

### Tamaño

414 líneas agregadas más borradas sin `openspec/`: 67 de código y 347 de pruebas. Sin archivos nuevos. Debajo del límite de 650.

### Observaciones

- `express.json` corre antes de `authenticate`: un JSON ilegible responde 400 antes del 401 o del 403. Comportamiento global anterior, sin cambios.
- Las rutas permitidas se comprueban solo como "ni 401 ni 403" con la base simulada; su funcionamiento con datos reales es la tarea 7.3 (T4b).

### Pendiente

- 6.6: el refactor está hecho; falta el Cierre B (lo ejecuta el coordinador). 6.7: commit del usuario.
- Siguiente: T4b (tareas 7.1 a 7.6).

### Cierre B de T4a (2026-12-28, repetido por el orquestador)

- `test:unit` con `DATABASE_URL` inalcanzable: 2317 de 2317 en 72 archivos.
- `test:db` completo en tres partes, cada una sobre una copia de `reservas_prueba` con la semilla recargada, borrada al terminar: 334, 249 y 404, en total 987 de 987 en 51 archivos.
- Sin fallos ni pruebas omitidas. `tsc --noEmit` sin errores.
- Lectura del diff completo y comparación de las 33 rutas del personal con AUT-040: 13 bloqueadas y 20 permitidas, sin diferencias.
- Medición: 414 líneas (67 de código y 347 de pruebas), por debajo del límite de 650.
- Tarea 6.6 cumplida. Queda 6.7, el commit del usuario.

## T4b: dato `suspendido` y pruebas con base (tareas 7.1 a 7.4)

Modo: TDD estricto. Entrega `ask-on-risk`, un commit del usuario por tramo. Base `7f9e541`.

`NegocioDelDueno` suma `suspendido` (`!activo`, D4). Lo entregan `GET` y `PATCH /admin/negocio`; `PATCH /admin/tema` responde solo `{ tema }` y no cambia. `activo` se lee pero no sale en la respuesta.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 7.1 | `tests/limitesSuspendido.test.ts` (nuevo) | db (supertest) | N/A (nuevo); línea de base de T4a: `db` 987 de 987 | 2 casos fallan: el cuerpo no trae `suspendido`. El 404 de la página pública pasó (caracterización) | pasan | activo y suspendido, dueño y empleado | No hizo falta |
| 7.2 | mismo, `edicionNegocio`, `temaNegocio`, `empleadoOperacion` | db | igual | 9 aserciones de cuerpo exacto fallan al sumar el campo; se actualizaron | ver abajo | ver 7.1 | No hizo falta |
| 7.3 | `tests/limitesSuspendido.test.ts` | db | N/A | Sin RED: caracterización de T4a | 10 de 10 en el archivo | control de reactivación, empleado y negocio B | No hizo falta |
| 7.4 | mismo | db | N/A | Sin RED: caracterización | pasan | jugador e invitado | No hizo falta |

Las primeras corridas de 7.3 fallaron por errores de la preparación de la prueba (la conexión `CONECTADA` exige `venceEn`; la ruta es `/api/v1/negocio/mercadopago`), no del producto.

### Qué se comprueba en la base

- Bloqueadas: las 13 rutas como dueño y las 6 accesibles como empleado responden 403 con el texto exacto; la foto completa del negocio (canchas, horarios, reservas, pagos, cuentas, conexión, `state`, direcciones) no cambia; la conexión sigue `CONECTADA` y no se arma la URL de autorización. Control: tras reactivar, los 13 pedidos del dueño responden 2xx y la conexión queda `DESCONECTADA`.
- Atención: agenda; cobro registrado, cambiado y borrado; estado `COMPLETED`, `CONFIRMED` y `CANCELLED`; devolución con `refundedAt` y el cliente del negocio en el doble; bloqueo y serie borrados; empleado editado, desactivado, reactivado y eliminado.
- Token previo: 403, sin reserva nueva, sesión sin revocar, `/perfil` y renovación 200.
- Aislamiento: el negocio B crea una cancha y responde `suspendido` falso.
- Jugador e invitado consultan y cancelan; queda `CANCELLED`.

Todavía no existe la ruta para suspender (es T5c, fase 12): se usa `negocio.activo = false` por Prisma, sobre negocios propios de la prueba.

### Evidencia de la unidad de trabajo

| Evidencia | Resultado |
|---|---|
| Pruebas específicas | `npm.cmd run test:db -- tests/limitesSuspendido.test.ts`: 10 de 10. Con `edicionNegocio`, `temaNegocio`, `empleadoOperacion`, `concurrenciaSlugs`, `aislamientoAdmin`, `altaNegocio` y `negociosPorSlug`: 189 de 189 en 8 archivos. `test:unit` con `DATABASE_URL` inalcanzable: 2317 de 2317 en 72 archivos. `npx.cmd tsc --noEmit`: sin errores |
| Prueba en ejecución | N/A: supertest sobre la aplicación con la base `reservas_prueba` |
| Reversa | Quitar `suspendido` de `negocio.service.ts`, restaurar las aserciones y borrar `limitesSuspendido.test.ts` y su línea en `archivosConBase.ts` |

### Desvíos y observaciones

- 7.2 nombra `temaNegocioDueno.test.ts`, que solo prueba `PATCH /admin/tema` y no necesitó cambios; las aserciones exactas estaban además en `temaNegocio.test.ts` y `empleadoOperacion.test.ts`.
- El frontend no se tocó. El campo adicional no lo rompe (lectura del código, sin ejecutar): `NegocioContext` toma solo `slug` y `tema`, `SeccionDatosNegocio` arma los cambios desde el formulario y `SeccionTema` conserva el objeto recibido.

### Tamaño

551 líneas agregadas más borradas sin `openspec/`, con el archivo nuevo: 4 de código y 547 de pruebas. Debajo del límite de 650.

### Pendiente

- 7.5: Cierre B (la suite completa la ejecuta el coordinador) y 7.6: commit del usuario.
- Siguiente: T6a (tareas 8.1 a 8.6).

### Cierre B de T4b (2026-12-28, repetido por el orquestador)

- `test:unit` con `DATABASE_URL` inalcanzable: 2317 de 2317 en 72 archivos.
- `test:db` completo en tres partes, cada una sobre una copia de `reservas_prueba` con la semilla recargada, borrada al terminar: 349, 244 y 404, en total 997 de 997 en 52 archivos.
- Sin fallos ni pruebas omitidas. `tsc --noEmit` sin errores.
- Lectura del diff completo y de la prueba nueva.
- Medición: 551 líneas (4 de código y 547 de pruebas), por debajo del límite de 650.
- Tarea 7.5 cumplida. Queda 7.6, el commit del usuario.

## T6a: lista base de la plataforma (tareas 8.1 a 8.4)

Modo: TDD estricto. Entrega `ask-on-risk`, un commit del usuario por tramo. Base `482b85c`.

`GET /api/v1/plataforma/negocios` (solo `SUPER_ADMIN`) devuelve los negocios ordenados por nombre e id, con `id`, `nombre`, `slug`, `activo`, `createdAt`, `dueno`, `canchasActivas`, `mercadoPagoConectado` y `empleadosActivos`. `PlataformaService` tiene `listar` y `obtener` (D10) y `ConexionMercadoPagoService` suma `negociosConectados(ids)`.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 8.1 | `tests/plataformaLista.test.ts` (nuevo) | db | `altaNegocio` 32 de 32 | La suite falla: no existe `plataforma.service.js` | 10 de 10 | activo y suspendido, con y sin dueño, dos negocios, conexión en tres estados, orden con nombres iguales, inexistente | Restauración de los espías en `afterEach` |
| 8.2 | `tests/matrizDePermisos.test.ts` | unit | 432 de 432 | 1 falla de 439: la fila no existe en la aplicación | 439 de 439 | cuatro roles, sin token, empleado con los seis y desactivado | No hizo falta |
| 8.3 | `tests/plataformaLista.test.ts` | db | `conexionMercadoPago` (unit) | Incluido en el RED de 8.1 | pasa | `CONECTADA`, `REVOCADA`, `DESCONECTADA` y sin fila; una sola lectura | No hizo falta |
| 8.4 | mismo | db | N/A (nuevos) | Incluido en el RED de 8.1 | pasa | ver 8.1 | No hizo falta |

El RED de 8.1 es de módulo inexistente: no hubo fallos de aserción caso por caso. En la matriz, los casos de 401 y 403 ya pasaban antes de crear la ruta porque el router de la plataforma los responde primero.

### Evidencia de la unidad de trabajo

| Evidencia | Resultado |
|---|---|
| Pruebas específicas | `npm.cmd run test:db -- tests/plataformaLista.test.ts tests/altaNegocio.test.ts tests/limitesSuspendido.test.ts tests/aislamientoMercadoPago.test.ts tests/concurrenciaRenovacionMercadoPago.test.ts` (semilla recargada): 74 de 74 en 5 archivos. `test:unit` de `conexionMercadoPago`, `matrizDePermisos`, `oauthMercadoPago`, `rutasMercadoPagoDueno` y `controlClasificacion`: 578 de 578. `test:unit` completo con `DATABASE_URL` inalcanzable: 2324 de 2324 en 72 archivos. `npx.cmd tsc --noEmit`: sin errores |
| Prueba en ejecución | N/A: supertest sobre la aplicación con la base `reservas_prueba` |
| Reversa | Borrar `plataforma.service.ts`, `plataforma.controller.ts`, `plataforma.dto.ts` y `plataformaLista.test.ts`; quitar la ruta, `negociosConectados`, la fila de la matriz y la línea de `archivosConBase.ts` |

### Desvíos y observaciones

- Lista vacía: la base es compartida y no se vacía; la prueba simula solo `prisma.negocio.findMany`. El diseño no decía cómo probarlo.
- `obtener` todavía no tiene quien lo llame (lo usan T5c, T7 y T8, D10); tiene sus dos pruebas.
- `empleadosActivos` sale sin orden fijado: ni la spec ni el diseño piden uno.

### Lo que falta de NEG-042 (T6b)

- `proximasReservas` (turnos por jugar, D18) y `devoluciones { obligatorias, aCriterio }`: no están en la respuesta ni en el tipo. T6b debe sumarlos a `NegocioDePlataforma` y a las dos aserciones de claves exactas de `plataformaLista.test.ts`.
- Excluir los negocios eliminados es de T9 (la columna todavía no existe).

### Tamaño

392 líneas agregadas más borradas sin `openspec/`, con los archivos nuevos: 134 de código y 258 de pruebas (incluida la clasificación). Debajo del límite de 650.

### Pendiente

- 8.5: falta la suite `db` completa (la ejecuta el coordinador). 8.6: commit del usuario.
- Siguiente: T6b (tareas 9.1 a 9.5).

### Cierre B de T6a (2026-12-29, ejecutado por el orquestador)

- `test:unit` con `DATABASE_URL` inalcanzable: 2324 de 2324 en 72 archivos.
- `test:db` completo en tres partes, cada una sobre una copia de `reservas_prueba` con la semilla recargada, borrada al terminar: 349, 312 y 346, en total 1007 de 1007 en 53 archivos.
- Sin fallos ni pruebas omitidas. `tsc --noEmit` sin errores.
- Lectura del diff completo, contrastado con D9, D10 y NEG-042.
- Medición: 392 líneas (134 de código y 258 de pruebas).
- Tarea 8.5 cumplida. Queda 8.6, el commit del usuario.

## T6b: turnos por jugar y devoluciones (tareas 9.1 a 9.3)

Modo: TDD estricto. Entrega `ask-on-risk`, un commit del usuario por tramo. Base `4922b54`.

Cada negocio de `GET /api/v1/plataforma/negocios` suma `proximasReservas` y `devoluciones { obligatorias, aCriterio }`. `filtroTurnoPorJugar` (D18) queda en `filtrosReserva.ts`, para la lista y, en T9, para la eliminación. El conteo va en la consulta de negocios (`_count` filtrado) y las devoluciones en una sola consulta de `bookingPayment` limitada a los negocios que se arman: tres consultas en total.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | Refactor |
|---|---|---|---|---|---|---|---|
| 9.1 | `tests/filtrosReserva.test.ts` | unit | 10 de 10 | 3 fallos de 13: `filtroTurnoPorJugar is not a function` | 13 de 13 | estados, fin contra hora del negocio, vencimiento contra instante real | No hizo falta |
| 9.2 | `tests/plataformaLista.test.ts` | db | 10 de 10 | 14 fallos de 22: faltan las claves nuevas, el filtro no existe y la consulta de pagos no se hace | 22 de 22 | en curso, seis límites con instante fijo, estados que no cuentan, cuatro motivos obligatorios y a criterio, dos negocios, sin datos de clientes | Cuenta de jugador borrada en `afterAll`; importes de prueba de 8 dígitos para evitar coincidencias casuales |
| 9.3 | ambos | unit y db | ver 9.1 y 9.2 | ver 9.1 y 9.2 | pasa | ver 9.1 y 9.2 | No hizo falta |

En el primer GREEN quedó una falla por datos de la propia prueba: dos pagos válidos sin devolver sobre la misma reserva (restricción `booking_payments_un_pago_valido`). Se corrigió repartiéndolos en reservas distintas.

### Evidencia de la unidad de trabajo

| Evidencia | Resultado |
|---|---|
| Pruebas específicas | `npm.cmd run test:db -- tests/plataformaLista.test.ts tests/altaNegocio.test.ts tests/limitesSuspendido.test.ts tests/bloqueoConsumidores.test.ts` (semilla recargada): 88 de 88 en 4 archivos. `test:unit` de `filtrosReserva`, `matrizDePermisos`, `filtroReservaReal` y `controlClasificacion`: 464 de 464. `test:unit` completo con `DATABASE_URL` inalcanzable: 2327 de 2327 en 72 archivos. `npx.cmd tsc --noEmit`: sin errores |
| Prueba en ejecución | N/A: supertest sobre la aplicación con la base `reservas_prueba` |
| Reversa | Revertir los cinco archivos del tramo |

### Desvíos y observaciones

- Sin desvíos respecto de D10 y D18.
- Los límites del filtro (termina justo ahora, vencimiento nulo, vigente o pasado) se prueban contra la base en `plataformaLista.test.ts` con un instante fijo; `filtrosReserva.test.ts` solo comprueba la forma del filtro, porque es del proyecto `unit`.
- `bloqueoConsumidores.test.ts` no se modificó: el filtro nuevo admite solo `PENDING` y `CONFIRMED`, y el caso del bloqueo está en `plataformaLista.test.ts`.
- Excluir los negocios eliminados sigue pendiente de T9.

### Tamaño

350 líneas agregadas más borradas sin `openspec/`: 100 de código y 250 de pruebas. Debajo del límite de 650.

### Pendiente

- 9.4: falta la suite `db` completa (la ejecuta el coordinador). 9.5: commit del usuario.
- Siguiente: T5a (fase 10).

### Cierre B de T6b (2026-12-29, ejecutado por el orquestador)

- `test:unit` con `DATABASE_URL` inalcanzable: 2327 de 2327 en 72 archivos.
- `test:db` completo en tres partes, cada una sobre una copia de `reservas_prueba` con la semilla recargada, borrada al terminar: 349, 312 y 358, en total 1019 de 1019 en 53 archivos.
- Sin fallos ni pruebas omitidas. `tsc --noEmit` sin errores.
- Lectura del diff completo, contrastado con D9, D10, D18, NEG-042 y PAG-023. Después de las pruebas solo se reubicó un comentario en `plataforma.dto.ts`, con `tsc` repetido.
- Medición: 350 líneas (100 de código y 250 de pruebas).
- Tarea 9.4 cumplida, y 8.6 marcada con el commit `4922b54`. Queda 9.5, el commit del usuario.
