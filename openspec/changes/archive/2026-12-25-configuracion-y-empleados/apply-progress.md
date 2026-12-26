# Avance de aplicación: configuracion-y-empleados

Modo: TDD estricto. Entrega: `ask-on-risk`, cadena `stacked-to-main` (un commit del usuario por tramo en `desarrollo`, sin PR).

## Estado

- Hechas: fases 0 a 2 (T1 en `17d1e01`), T2a (en `59383d0`), T2b (en `450fe2b`, 614 líneas aceptadas), T3a (en `a32e0d5`, 481 líneas aceptadas), T3b1 (en `6449101`, 515 líneas aceptadas), T3b2 (en `69db6b1`, 603 líneas aceptadas, incluida la 7.11), T4a (en `4860c1a`, 358 líneas, con G0 correcto), T4b (en `f426186`, 403 líneas aceptadas, con G1 y G2 correctos), T4c (en `8465554`, 514 líneas aceptadas, con G7 correcto), T4d (en `cd2ee33`, 189 líneas, con G8 correcto), T5a (servidor, en `e6c5f56`, 440 líneas aceptadas, con 10.14 sin fugas), la documentación de la ampliación (`b6bafb9`) T5b1 (en `4ab2e6e`, 400 líneas) T5b2 (en `0d5bd56`, 643 líneas aceptadas, con 10d.10 sin hallazgos críticos, altos ni medios) T5c1 (en `2d079ca`, 342 líneas), T5c2 (en `337e8ea`, 910 líneas aceptadas) T5c3 (en `e2a081b`, 803 líneas aceptadas) T5d1 (en `132bcd0`, 102 líneas) T5d2 (en `31c68b1`, 521 líneas aceptadas), T6a (en `baa46c9`, 643 líneas aceptadas), T6b (en `5c078cd`, 290 líneas) las fases 12 y 13 (la 13 con su commit `4183bda`) y la fase 14 (archivo del 2026-12-25): 230 de 232 tareas marcadas.
- Pendientes: el ingreso del dueño en la base de desarrollo, ya migrada (10c.4, usuario) y el commit del archivo (14.4, usuario).
- T1 midió 452 líneas y se aceptó en un solo commit; T2a mide 356; T2b mide 614; T3a mide 481; T3b1 mide 515; T3b2 mide 603; T4a mide 358; T4b mide 403 (aceptadas); T4c mide 514 (aceptadas); T4d mide 189; T5a mide 440; T5b1 mide 400; T5b2 mide 643; T5c1 mide 342; T5c2 mide 910 (aceptadas); T5c3 mide 803 (aceptadas); T5d1 mide 102; T5d2 mide 521 (aceptadas); T6a mide 643 (aceptadas); T6b mide 290.

## Fase 0

| Tarea | Resultado |
|---|---|
| 0.1 | Hecha por el usuario en `1ed9757` y `71e1ca1` (y cierre `8dacfd4`). |
| 0.2 | Rama `desarrollo`, HEAD `8dacfd4` (la base `f811279` del diseño más los commits de planificación y cierre), árbol limpio al empezar. |
| 0.3 | `reservas_prueba` encendida (postgres:16-alpine, puerto 5434; la CI usa postgres:15), 15 migraciones sin pendientes y semilla recargada. |
| 0.4 | `tsc` sin errores; `unit` 1730 de 1730 (66 archivos); `npm test` 2483 de 2483 (106 archivos), sin omitidas ni fallos previos. |
| 0.5 | `lint`, `build`, `verificar:paleta` (0), `verificar:contraste` (5 temas) y `verificar:temas` (39 casos) correctos. |
| 0.6 | PostgreSQL 15 (https://www.postgresql.org/docs/15/sql-altertype.html): un valor agregado con `ALTER TYPE ... ADD VALUE` dentro de una transacción no se puede usar hasta el commit; `IF NOT EXISTS` solo emite un aviso. Prisma: `migrate diff --exit-code` devuelve 0 vacío, 1 error y 2 con diferencias (blog de Prisma en github.com/prisma/web; Context7 no confirma que corresponda a 5.22). No disponible: que `migrate deploy` aplique por archivo, restricciones manuales en el diff y exclusión o índice parcial con enum en el predicado. Rige el precedente de `20261217120000` y `20261217120100` y la comprobación de 1.9. |
| 0.7 | Express 5 reenvía al manejador de errores los rechazos de middleware asíncronos (expressjs.com/en/guide/migrating-5) y `app.router` es el router base. `router` 2.2.0 instalado (`lib/layer.js`): `handleRequest` hace `ret.then(null, next)`; `layer.match(path)` devuelve booleano y fija `layer.path` y `layer.params`; con `slash` devuelve path `''`. Zod: `discriminatedUnion` admite varios objetos con literales (zod.dev/api). Zod instalado 4.6.7, igual al lockfile (la tarea decía 4.4.3 local). |
| 0.8 | React: leer refs solo en efectos o manejadores; ref condicional al seleccionado y `scrollIntoView` (react.dev). Tailwind: `@theme inline` emite `var(--...)`, que se resuelve donde se usa, documentado con `[data-theme]`. Sin confirmar por documentación: `grid-cols-[...]` en 4.3.3 y la regla exacta de `react-hooks` sobre `setState` en efectos; se comprueban en T4. Instalados: React 19.2.8, Tailwind 4.3.3, eslint-plugin-react-hooks 7.1.1. |
| 0.9 | `bcrypt.compare('x','!')` devuelve `false` sin lanzar. |
| 0.10 | Tabla siguiente. |

| Paquete | Instalado | Lockfile |
|---|---|---|
| prisma | 5.22.0 | 5.22.0 |
| @prisma/client | 5.22.0 | 5.22.0 |
| express | 5.2.1 | 5.2.1 |
| router | 2.2.0 | 2.2.0 |
| bcrypt | 6.0.0 | 6.0.0 |
| zod | 4.6.7 | 4.6.7 |

## T1: migraciones, reversa, rol y token

### Archivos

- Nuevos: `backend/prisma/migrations/20261225120000_rol_empleado/migration.sql`, `backend/prisma/migrations/20261225120100_empleados_y_cuenta_activa/migration.sql`, `backend/prisma/reversas/20261225120100_empleados_y_cuenta_activa.sql` y `backend/tests/migracionEmpleados.test.ts`.
- Modificados: `backend/prisma/schema.prisma`, `backend/src/core/config/security.ts`, `backend/tests/ayudantes/tokens.ts`, `backend/tests/clasificacion/archivosConBase.ts` y `backend/tests/payloadJwt.test.ts`.

### Evidencia TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.1 a 1.4 | `migracionEmpleados.test.ts` | Base | Archivo nuevo; línea de base 2483/2483 | 12 de 12 fallan (`ENOENT` de los SQL y columna `activo` ausente) | 12 de 12 | Aceptación, rechazo por cada restricción, datos previos y reversa | Sin cambios necesarios |
| 1.5 | `tsc` | Estructural | `tsc` en 0 | `tsc` con 6 errores de rol tras generar el cliente | `tsc` en 0 con 1.7 | Omitida: cambio estructural | Sin cambios necesarios |
| 1.6, 1.7 | `payloadJwt.test.ts` | Unit | Incluida en 1730/1730 | 6 fallan, 25 pasan | 31 de 31 | Con y sin negocio, negocio no UUID, dueño y empleado | Sin cambios necesarios |
| 1.8 | `migracionNegocios`, `migracionConexionMercadoPago`, `migracionEmpleados` | Base | No aplica | No aplica | 42 de 42 | No aplica | Sin duplicación ni `any` |

Los dos casos de 401 (empleado sin negocio o con negocio no UUID) ya pasaban antes de 1.7, porque el rol desconocido se rechazaba; quedan como regresión.

### 1.9: bases temporales en el contenedor `reservas_prueba`

| Comprobación | Resultado |
|---|---|
| `migrate deploy` desde cero | 17 migraciones aplicadas; `migrate diff --exit-code` = 0 |
| `migrate deploy` sobre base previa (15 migraciones) con los datos de la semilla | 2 migraciones aplicadas; 3 usuarios, 1 negocio, 3 canchas y 21 horarios antes y después; usuarios activos; diff = 0 |
| Reversa con `psql -1 -v ON_ERROR_STOP=1`, con un empleado y su sesión | Código 0; empleado convertido a `JUGADOR`, contraseña `!`, sin negocio y sesión revocada; restricciones anteriores; filas de migración borradas |
| Diff tras la reversa contra el esquema anterior | 2: solo la variante `EMPLEADO` del enum (deriva conocida, D3) |
| Nuevo `migrate deploy` | 2 migraciones aplicadas; diff = 0 |

Las bases `tmp_t1_*` se borraron. La semilla actual no corre sobre el esquema anterior (el cliente de Prisma envía `activo`): los datos previos se cargaron con `pg_dump --data-only` desde una copia sembrada sin esa columna.

### 1.10: cierre del backend

- `tsc --noEmit`: 0 errores.
- `unit` con `DATABASE_URL` inalcanzable: 1738 de 1738 (66 archivos).
- `migrate deploy` sobre `reservas_prueba`: 17 migraciones, sin pendientes; semilla recargada.
- `npm test` (dos variables en 5434): 2503 de 2503 (107 archivos), sin omitidas. Semilla recargada al terminar.
- El frontend no se tocó.

### 1.11: líneas

`git diff --numstat` sin `openspec/`: 75 agregadas y 18 borradas (93). Archivos sin seguimiento: 359. **Total: 452.** La prueba de migración aporta 308. No se recortaron pruebas.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run test:db -- tests/migracionEmpleados.test.ts`: 12 de 12 |
| Verificación en ejecución | 1.9: migración desde cero y con datos previos, sin deriva, reversa y nuevo despliegue |
| Límite de reversa | Script de reversa y código de los archivos de T1; el valor `EMPLEADO` queda en el enum |

### Desvíos y pendientes

- Sin desvíos del diseño. Se sumaron casos a la prueba: contenido de la primera migración y `EMPLEADO` con 403 en tres rutas del dueño.
- `prisma generate` dio `EPERM` al reemplazar `query_engine-windows.dll.node` (los servidores en los puertos 3000 y 5173, ajenos a la sesión, seguían abiertos). Los tipos y el cliente quedaron actualizados, y el esquema genera sin errores en una carpeta temporal. Conviene repetir `npx prisma generate` con el backend detenido.
- La base de desarrollo no se tocó. Hasta la fase 2, el backend de desarrollo falla si usa el cliente nuevo.
- No verificado: las migraciones sobre PostgreSQL 15 (la CI) y la base de desarrollo.

## Cierre de T1 y fase 2: base de desarrollo (2026-12-24)

- 1.12: commit del usuario `17d1e01`, con las 452 líneas en un solo commit.
- 2.1: el usuario autorizó de forma expresa migrar la base de desarrollo (puerto 5433) el 2026-12-24.
- 2.2: respaldo `respaldo_antes_empleados_2026-12-24.dump` (48339 bytes, formato propio de `pg_dump`), junto a los anteriores y fuera del repositorio. `pg_restore -l` lo lista, con datos de 13 tablas.
- 2.3: `migrate deploy` aplicó las dos migraciones (15 a 17); `migrate diff --exit-code` dio 0. Se conservaron 2 usuarios, 35 reservas y 1 negocio, con las cuentas activas y las tres restricciones presentes. `prisma generate` terminó sin `EPERM` con el backend detenido.
- 2.4: con un backend temporal en el puerto 3102, `GET /negocios/principal` respondió 200 y un ingreso con un correo inexistente respondió 401, sin errores de base. El usuario ingresó con la cuenta de dueño: `login` 200 y la consulta de su negocio 304 (copia vigente en el navegador), según su captura de la pestaña de red.

## T2a: permisos por ruta y prueba de la matriz (2026-12-24)

Estado: hechas 3.1 a 3.10. Con las fases 0 a 2 (salvo 2.4) son 35 de 155 tareas. Pendientes: 2.4 (usuario), 3.11 (commit del usuario) y T2b en adelante.

### Archivos

- Nuevo: `backend/tests/matrizDePermisos.test.ts`.
- Producción: `backend/src/core/middlewares/negocio.ts` (`asignarNegocioDelPersonal`, `personalDelNegocio`), `backend/src/modules/admin/admin.routes.ts` (cinco rutas del personal antes de `router.use(soloDueno)`), `backend/src/modules/bookings/booking.routes.ts` (diez rutas), `backend/src/modules/bookings/bloqueo.service.ts` y `bloqueo.controller.ts` ("La cuenta" e `idUsuario`) y `backend/src/modules/perfil/perfil.routes.ts` (comentario).
- Pruebas ajustadas: `backend/tests/payloadJwt.test.ts`, `bloqueoRutas.test.ts` y `bloqueoLiberacion.test.ts`.

### Evidencia TDD

Red de seguridad antes de modificar: `unit` 1738 de 1738 (66 archivos) y `bloqueoRutas` más `bloqueoLiberacion` 51 de 51.

| Tarea | Prueba | Capa | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|
| 3.1 | `matrizDePermisos.test.ts` | Unit (supertest, Prisma simulado) | 17 fallan y 167 pasan: 15 filas del personal con `EMPLEADO` en 403 y 2 casos de `personalDelNegocio` (no existía). El inventario ya igualaba a la matriz | 184 de 184 | 36 filas, 4 roles y sin token | Sin cambios necesarios |
| 3.2 a 3.4 | `matrizDePermisos.test.ts`, `payloadJwt.test.ts` | Unit | El de 3.1 | 214 de 214 tras ajustar `payloadJwt` | `DUENO` y `EMPLEADO` reciben el negocio del token; jugador y súper admin en 403 | Sin cambios necesarios |
| 3.6, 3.7 | `bloqueoRutas.test.ts`, `bloqueoLiberacion.test.ts` | Base | 2 fallan y 49 pasan: la línea decía "El dueño" | 51 de 51 | Crear (con y sin serie) y liberar (turno y serie) | Renombrado `idDueno` a `idUsuario` también en el controlador |
| 3.8 | Cierre completo | - | No aplica | En verde | No aplica | Sin `any`; los controladores no tienen reglas de rol |

Ajuste en `payloadJwt.test.ts`: tras 3.4 fallaba "EMPLEADO recibe 403 en GET /api/v1/bookings/admin/all" (500 en vez de 403), ruta que AUT-040 concede al personal. Ese caso se quitó (lo cubre la matriz); `EMPLEADO` sigue en 403 en métricas y reembolso, y los casos de `USER`, `ADMIN`, `JUGADOR` y `SUPER_ADMIN` no cambian.

### 3.5: mutaciones temporales

| Mutación | Fallo observado |
|---|---|
| Ruta `GET /admin/mutacion-sin-clasificar` | "toda ruta registrada está en la matriz o en la lista de públicas": lista la ruta nueva |
| Router montado en `/api/v1/desconocido` | Las dos pruebas de inventario: "Router montado sin un único prefijo reconocido (coinciden: ninguno)" |
| Extra: `GET /admin/metrics` abierta con `personalDelNegocio` | "aplica la matriz al rol EMPLEADO": 400 en lugar de 403 |

Deshechas: `git diff -- backend/src` quedó idéntico al anterior a las mutaciones (`cmp`) y sin restos.

### 3.9: cierre del backend

`tsc`, `unit` y `db` en paralelo, con las dos variables en 5434, `migrate deploy` sin pendientes (17 migraciones) y semilla recargada antes y después.

- `tsc --noEmit`: código 0.
- `unit`: 1921 de 1921 (67 archivos), código 0, sin omitidas.
- `db`: 765 de 765 (41 archivos), código 0, sin omitidas.
- Total: 2686 en 108 archivos, los 108 de `backend/tests`. Frente a T1: más 184 de la matriz y menos 1 caso quitado.
- El frontend no se tocó.

### 3.10: líneas

Sin `openspec/`: 78 agregadas y 62 borradas en archivos seguidos (140) más 216 del archivo nuevo. **Total: 356**, dentro de 400.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run test:unit -- tests/matrizDePermisos.test.ts`: 184 de 184 |
| Verificación en ejecución | N/A: la matriz usa supertest sobre la aplicación; la operación con base es T2b |
| Límite de reversa | Solo código: los archivos de T2a |

### Desvíos y pendientes

- Sin desvíos del diseño. Se sumaron dos casos de `personalDelNegocio` a la matriz y la mutación extra.
- No verificado: respuestas 200 con datos reales y aislamiento del empleado (T2b), revisión multi-tenant (4.7) y la CI. El empleado desactivado todavía no se rechaza (T3b1).

## T2b: operación del empleado con base (2026-12-24)

Estado: hechas 4.1 a 4.6 y 4.8. Con lo anterior son 44 de 155 tareas. Solo pruebas: sin cambios de producción.

### Archivos

- Nuevo: `backend/tests/empleadoOperacion.test.ts` (23 pruebas, proyecto `db`).
- Modificado: `backend/tests/clasificacion/archivosConBase.ts`.
- `negociosDePrueba.ts` no cambió: `borrarNegocioDePrueba` ya elimina los usuarios del negocio, incluidos los empleados.

### Cobertura

| Caso | Requisitos |
|---|---|
| Las 15 rutas del personal en 2xx, más desactivar la cancha | AUT-040, CAN-011, CAN-016, ADM-008, RES-016, RES-041 a RES-044 |
| 13 rutas con id: ajeno igual a inexistente, A y B sin cambios y control propio en 2xx | NEG-010, CAN-011, ADM-008, RES-014, RES-016, RES-041 a RES-044 |
| Listas sin id (complejos, agenda, historial con día y mes, negocio con consulta ajena) | CAN-016, ADM-008, ADM-019, ADM-052, ADM-054, RES-013 |
| Carga y bloqueo a nombre del empleado; el dueño los ve; el historial omite el bloqueo | RES-016, RES-043, RES-013, ADM-008 |
| Liberación cruzada dueño y empleado, por turno y por serie | RES-044 |
| Desmarcar "jugado" sin tocar cobro, monto ni horario | RES-014 |
| Vista previa con un turno ocupado | RES-042 |
| "Mis reservas" sin bloqueos | RES-045 |
| Seña, métricas y edición del negocio en 403 sin cambios | AUT-040, ADM-054 |
| Consulta y edición del propio perfil | AUT-032, AUT-033 |

### Evidencia TDD

El código ya existía (T2a): la primera corrida dio 23 de 23 en verde y el RED se obtuvo por mutación (4.4). Red de seguridad: línea de base de T2a (2686 de 2686); el único archivo modificado es la lista de clasificación.

| Tarea | Prueba | Capa | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|
| 4.1 a 4.3 | `empleadoOperacion.test.ts` | Base | Por mutación (4.4) | 23 de 23 | 13 rutas con id, ajeno, inexistente y propio | Cancha propia para la mudanza de complejo, sin arrastre entre casos; repetido en el cierre |

### 4.4 y 4.5: mutaciones temporales

Cada mutación se aplicó con un guion descartable que restaura el archivo; corre solo `empleadoOperacion.test.ts`. Al terminar, `git diff -- backend/src` quedó vacío.

| Mutación | Resultado | Qué falla |
|---|---|---|
| A1: `POST /admin/courts` a `soloDueno` | 2 fallan | Las 15 rutas; POST courts |
| A2: `PUT .../cobro` a `soloDueno` | 2 fallan | Las 15 rutas; PUT cobro |
| B1: `buscarCanchaPropia` sin negocio | 2 fallan | PUT horarios; historial por cancha |
| B2: `buscarReservaPropia` sin negocio | **Ninguna** | La segunda lectura, bajo el bloqueo, filtra por negocio |
| B3: `buscarBloqueoPropio` sin negocio | 2 fallan | Liberar turno y serie |
| B4: `buscarComplejoPropio` sin negocio | 2 fallan | Alta y mudanza de cancha a un complejo ajeno |
| B5: `validarTurnoReservable` sin negocio | 1 falla | Alta manual |
| B6: canchas del pedido de bloqueo sin negocio | 2 fallan | Vista previa y creación |
| B7: `listarComplejos` sin negocio | 2 fallan | Las 15 rutas; listas sin id |
| B8: agenda sin negocio | 1 falla | Listas sin id |
| B9: historial sin negocio | 1 falla | Listas sin id |
| B10: B2 más la lectura interna del cambio de estado | 1 falla | PATCH status |
| B11: B2 más las lecturas internas del cobro | 2 fallan | PUT y DELETE cobro |
| B12: B1 más el filtro de la escritura de la cancha | 3 fallan | PATCH courts, PUT horarios e historial por cancha |

Con B1 sola, PATCH courts no falla porque la escritura también filtra por negocio (B12 lo confirma). No se mutaron el filtro del borrado de bloqueos ni los de conteos y ocupación.

### 4.6: cierre del backend

Dos variables en 5434, `migrate deploy` sin pendientes (17 migraciones) y semilla recargada antes y después; `tsc`, `unit` y `db` en paralelo.

- `tsc --noEmit`: código 0.
- `unit`: 1921 de 1921 (67 archivos), código 0, sin omitidas.
- `db`: 788 de 788 (42 archivos), código 0, sin omitidas.
- Total: 2709 en 109 archivos, los 109 de `backend/tests`.
- El frontend no se tocó.

### 4.8: líneas

Sin `openspec/`: 1 agregada en archivo seguido más 613 del archivo nuevo. **Total: 614**, por encima de 400 (estimado: 150 a 210). Es una sola unidad cohesiva de pruebas y no se recortaron. Se recomienda `size:exception`; decide el usuario antes del commit.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run test:db -- tests/empleadoOperacion.test.ts`: 23 de 23 |
| Verificación en ejecución | N/A: solo pruebas; recorren la aplicación con supertest sobre `reservas_prueba` |
| Límite de reversa | El archivo nuevo y su línea en `archivosConBase.ts`; independiente del resto |

### Desvíos y pendientes

- Sin desvíos del diseño; el tramo supera la estimación y el límite de 400 líneas.
- No verificado: teléfono del personal (RES-049, T5), empleado desactivado (T3b1), `reservasFuturas` con reservas de otro negocio, revisión multi-tenant (4.7) y la CI con PostgreSQL 15.

### 4.7: revisión multi-tenant de T2a y T2b (2026-12-24)

Agente `revisor-multitenant`, lectura estática, sin ejecutar pruebas. **Sin hallazgos** de ninguna severidad.

- Las 15 rutas del personal toman el negocio del token y filtran por él en lecturas y escrituras, incluidos los conteos (`reservasFuturas` y fuera de horario) y el borrado de bloqueos, que ninguna mutación probó.
- Ninguna consulta de `backend/src` busca usuarios por `negocioId`: sumar empleados no cambia quién es el dueño.
- `GET /admin/complexes` incluye `depositPercent`. No es una fuga: el dato ya es público en los complejos del negocio.
- El historial y la agenda muestran al empleado nombre y correo de quien cargó el turno, incluido el dueño. RES-049 (T5) solo trata el teléfono.
- Corrección posterior en la prueba: un comentario decía "martes" y el 2033-03-07 es lunes.

## T3a: alta y listado de empleados (2026-12-24)

Estado: hechas 5.1 a 5.11. Sin `PATCH` de empleados ni rechazo de cuentas inactivas (T3b1 y T3b2).

### Archivos

- Nuevos: `backend/src/modules/empleados/empleados.dto.ts`, `empleados.service.ts`, `empleados.controller.ts` y `backend/tests/empleados.test.ts` (23 pruebas, proyecto `db`).
- Modificados: `backend/src/modules/admin/admin.routes.ts` (`GET` y `POST` debajo de `router.use(soloDueno)`), `backend/src/modules/auth/mensajes.ts`, `auth.service.ts`, `backend/src/modules/negocios/negocio.service.ts`, `backend/tests/matrizDePermisos.test.ts` y `backend/tests/clasificacion/archivosConBase.ts`.

### Respuestas

| Ruta | Respuesta |
|---|---|
| `GET /api/v1/admin/empleados` | 200 con `[{ id, firstName, lastName, email, phone, activo }]`, de la cuenta más antigua a la más nueva; `[]` sin empleados |
| `POST /api/v1/admin/empleados` | 201 con `{ id, firstName, lastName, email, phone, activo }`; 400 con `errors`; 409 "El correo electrónico ya se encuentra en uso" |

`phone` es `string | null` en el tipo (la columna es opcional); el alta siempre lo exige.

### Evidencia TDD

Red de seguridad antes de modificar: `matrizDePermisos`, `altaNegocio`, `registroConcurrente`, `registroJugador` y `empleadoOperacion`, 258 de 258.

| Tarea | Prueba | Capa | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|
| 5.1 | `empleados.test.ts` | Base | 22 de 23 fallan (404 en lugar de 201, 200, 400 y 409; sin línea de log). Pasa el 403 del empleado, que ya lo daba `router.use(soloDueno)` | 23 de 23 | 10 cuerpos inválidos, 4 titulares del correo, 1 y 3 empleados, lista con datos y vacía | Sin cambios necesarios |
| 5.2 | `matrizDePermisos.test.ts` | Unit | 1 falla: las dos filas no existen en la aplicación | En verde | 2 filas por 4 roles y sin token (10 casos) | Sin cambios necesarios |
| 5.3 | `altaNegocio`, `registroConcurrente`, `registroJugador` | Base | Refactor: pruebas de aprobación en verde antes | En verde después | No aplica: mudanza de una constante | Sin copias del mensaje en `src` |
| 5.4 a 5.6 | Las de 5.1 y 5.2 | Base y unit | Las de 5.1 y 5.2 | 268 de 268 (cinco archivos afectados) y `tsc` en 0 | La de 5.1 | Sin `any`; Prisma solo en el servicio |

Mutaciones temporales sobre `empleados.service.ts` (restaurado al terminar): sin la traducción de `P2002` falla "dos altas simultáneas"; el listado sin filtro de negocio o sin filtro de rol hace fallar "activos e inactivos" y "lista vacía".

### 5.8: igualdad de correos

Sale de la normalización del registro: `registerSchema.email` aplica `.trim().toLowerCase()` (`backend/src/modules/auth/auth.dto.ts`, líneas 33 a 42) y `altaEmpleadoSchema = registerSchema` (`empleados.dto.ts`, línea 6). El servicio no suma ninguna regla. El alta de negocio también guarda el correo del dueño en minúsculas (`negocio.dto.ts`).

### 5.9: cierre del backend

Dos variables en 5434, `migrate deploy` sin pendientes (17 migraciones) y semilla recargada antes y después; `tsc`, `unit` y `db` en paralelo.

- `tsc --noEmit`: código 0.
- `unit`: 1931 de 1931 (67 archivos), código 0, sin omitidas.
- `db`: 811 de 811 (43 archivos), código 0, sin omitidas.
- Total: 2742 en 110 archivos, los 110 de `backend/tests` (frente a T2b: 10 de la matriz y 23 nuevas).
- El frontend no se tocó.

### 5.10: HTTP real

Backend propio en el puerto 3103 contra `reservas_prueba`, con un `JWT_SECRET` descartable; se detuvo solo ese proceso.

| Paso | Código |
|---|---|
| Ingreso del dueño | 200 |
| Alta del empleado | 201 |
| Listado (incluye el creado) | 200 |
| Ingreso del empleado (`role` `EMPLEADO`) | 200 |
| Extra: mismo correo en mayúsculas | 409 |
| Extra: listado con el token del empleado | 403 |

Una sola línea `[EMPLEADOS]`, sin correo, teléfono ni contraseña. El empleado de prueba se borró y la semilla se recargó.

### 5.11: líneas

Sin `openspec/`: 15 en archivos seguidos más 466 en archivos nuevos. **Total: 481** (producción 136, pruebas 345), por encima de 400 (estimado: 380 a 450). No se recortaron pruebas. Se recomienda `size:exception`; decide el usuario antes del commit.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run test:db -- tests/empleados.test.ts`: 23 de 23 |
| Verificación en ejecución | 5.10: HTTP real contra `reservas_prueba` |
| Límite de reversa | El módulo `empleados`, sus dos rutas, las pruebas y la mudanza del mensaje; las cuentas creadas quedan sin pantalla |

### Desvíos y pendientes

- Sin desvíos del diseño; el tramo supera la estimación y el límite de 400 líneas.
- No verificado: rechazo del empleado desactivado (T3b1), `PATCH` (T3b2), revisión multi-tenant (7.11) y la CI con PostgreSQL 15. El frontend todavía descarta la sesión de un empleado (T5).

## T3b1: protecciones de la cuenta inactiva (2026-12-24)

Estado: hechas 6.1 a 6.9. Sin `PATCH` de empleados, `cerrarTodas` ni `cambiarEstado` (T3b2). De D12 solo la parte de `rotar`.

### Archivos

- Nuevos: `backend/src/modules/auth/estadoEmpleado.ts` y `backend/tests/empleadoDesactivado.test.ts` (13 pruebas, proyecto `db`).
- Producción: `backend/src/core/middlewares/auth.ts`, `backend/src/modules/auth/bloqueoUsuario.ts` (devuelve `{ passwordHash, activo }`), `auth.service.ts`, `mensajes.ts` (`MENSAJE_CUENTA_DESACTIVADA`), `sesion.service.ts` (`rotar`) y `backend/src/modules/perfil/cambioContrasena.service.ts`.
- Pruebas: `backend/tests/matrizDePermisos.test.ts`, `guardaIngreso.test.ts`, `rutasSesion.test.ts`, `authRoles.test.ts`, `payloadJwt.test.ts` y `clasificacion/archivosConBase.ts`.

### Evidencia TDD

Red de seguridad antes de modificar: 454 de 454 en los 11 archivos afectados.

| Tarea | Prueba | Capa | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|
| 6.1 | `empleadoDesactivado.test.ts` | Base | 8 fallan y 5 pasan, sobre el código original | 13 de 13 | Desactivada, borrada y cambio de rol; ingreso correcto, incorrecto y en espera; dueño y jugador | La falla inyectada se restaura en `finally` |
| 6.2 | `matrizDePermisos.test.ts` | Unit | 38 fallan y 197 pasan: las 38 filas del empleado desactivado | 235 de 235 | 38 rutas, más 3 roles en el mismo turno | Sin cambios necesarios |
| 6.3 a 6.5 | Las de 6.1 y 6.2 | Base y unit | El de 6.1 y 6.2 | 248 de 248 y `tsc` en 0 | La de 6.1 | Sin `any` ni caché del estado |
| 6.6 | Cuatro archivos existentes | Ambas | 9 fallan y 251 pasan, por la forma nueva | 508 de 508 en 12 archivos | No aplica | Sin aserciones debilitadas |

En el primer RED, la falla inyectada sin consumir pasó al caso siguiente (500 en el ingreso). Se corrigió la prueba y el RED se volvió a observar con los seis archivos de producción restaurados a `HEAD`: 8 fallan por el motivo correcto.

Los 5 casos que ya pasaban antes (renovación activa sin `activo`, contraseña incorrecta, reactivación, dueño y jugador) quedan como regresión, igual que los 3 del mismo turno.

### Pruebas existentes modificadas (6.6)

| Archivo | Cambio | Motivo |
|---|---|---|
| `guardaIngreso.test.ts` | Los tres valores esperados del bloqueo pasan a `{ passwordHash, activo: true }` | D11 |
| `authRoles.test.ts` | La fila simulada de `$queryRaw` suma `activo: true` | D11 |
| `rutasSesion.test.ts` | Los tres retornos simulados de `bloquearUsuario` pasan a la forma nueva | D11; el caso del hash distinto pasaba por la razón equivocada con un texto |
| `payloadJwt.test.ts` | Simula `user.findUnique` y el empleado usa el negocio de esa cuenta | D10 (daba 500 en lugar de 403) |
| `matrizDePermisos.test.ts` | Simula la lectura de la cuenta, agrega la columna del desactivado y 3 casos del mismo turno | 6.2 |

`concurrenciaCambioContrasena.test.ts` no necesitó cambios. `empleadoOperacion` y `empleados` siguen en verde sin cambios: sus empleados existen y están activos.

### Mutaciones temporales

| Mutación | Fallo observado |
|---|---|
| El ingreso decide con `activo` leído antes del bloqueo | "decide con el estado leído bajo el bloqueo de la fila" |
| `authenticate` cede el turno antes de `next()` | Los 3 casos del mismo turno |

Deshechas: `git diff -- src` quedó igual al anterior (`cmp`).

### 6.8: cierre del backend

Dos variables en 5434, `migrate deploy` sin pendientes (17 migraciones) y semilla recargada antes y después; `tsc`, `unit` y `db` en paralelo.

- `tsc --noEmit`: código 0.
- `unit`: 1972 de 1972 (67 archivos), código 0, sin omitidas.
- `db`: 824 de 824 (44 archivos), código 0, sin omitidas.
- Total: 2796 en 111 archivos, los 111 de `backend/tests` (frente a T3a: 41 de la matriz y 13 nuevas).
- El frontend no se tocó.

### 6.9: líneas

Sin `openspec/`: 170 en archivos seguidos más 345 en archivos nuevos. **Total: 515** (producción 100, pruebas 415), por encima de 400 (estimado: 250 a 310). No se recortaron pruebas. Se recomienda `size:exception`; decide el usuario antes del commit.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run test:db -- tests/empleadoDesactivado.test.ts`: 13 de 13 |
| Verificación en ejecución | N/A: todavía no hay ruta para desactivar; las pruebas recorren la aplicación con supertest sobre `reservas_prueba` |
| Límite de reversa | Los archivos de T3b1; sin migraciones ni datos. Se revierte después de T3b2 |

### Desvíos y pendientes

- Sin desvíos del diseño; el tramo supera la estimación y el límite de 400 líneas. Los casos del mismo turno van en la matriz (`unit`, Prisma simulado) y no en `empleadoDesactivado.test.ts`.
- Hasta T3b2, el rechazo de la renovación no revoca la sesión: si la cuenta se reactiva directamente en la base, el token anterior vuelve a servir. El cierre de sesiones al desactivar es T3b2.
- No verificado: `unit` con `DATABASE_URL` inalcanzable (el control de la CI), la CI con PostgreSQL 15, HTTP real (7.10), las carreras de D14 en los dos órdenes (7.3) y la revisión multi-tenant (7.11).

## T3b2: desactivación, sesiones y carreras (2026-12-24)

Estado: hechas 7.1 a 7.12. Pendiente: 7.13 (usuario). Las cantidades finales están en "7.11" al cierre de esta sección.

### Archivos

- Nuevo: `backend/tests/concurrenciaDesactivacion.test.ts` (8 pruebas, proyecto `db`).
- Producción: `backend/src/modules/auth/sesion.service.ts` (`cerrarTodas`), `backend/src/modules/empleados/empleados.dto.ts` (`idEmpleadoSchema`, `cambioDeEstadoSchema`), `empleados.service.ts` (`cambiarEstado`, `SesionService` inyectable), `empleados.controller.ts` y `backend/src/modules/admin/admin.routes.ts` (`PATCH` debajo de `router.use(soloDueno)`).
- Pruebas: `backend/tests/empleadoDesactivado.test.ts` (12 casos nuevos), `matrizDePermisos.test.ts` (una fila) y `clasificacion/archivosConBase.ts`.

### Respuestas

`PATCH /api/v1/admin/empleados/:id` con `{ activo }`: 200 con `{ id, firstName, lastName, email, phone, activo }`; 400 con `errors` (`id` o `activo`); 404 "Empleado no encontrado.". Registro, solo ante un cambio: `[EMPLEADOS] El dueño <id> desactivó|reactivó la cuenta de empleado <id>. Sesiones cerradas: <n>.`

### Evidencia TDD

Red de seguridad antes de modificar: 362 de 362 en seis archivos afectados.

| Tarea | Prueba | Capa | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|
| 7.1 | `empleadoDesactivado.test.ts` | Base | 11 de 12 nuevas fallan (404 en lugar de 200 y 400, sin mensaje de 404, `cerrarTodas` no definida); pasa el 403 del empleado, que ya lo daba `router.use(soloDueno)` | 12 de 12 | Desactivar, reactivar, repetir, campos ajenos, 400, cuatro cuentas ajenas, 403 y falla inyectada | Sin cambios necesarios |
| 7.2 | `matrizDePermisos.test.ts` | Unit | 1 falla: la fila no existe en la aplicación | En verde | 4 roles, sin token y desactivado | Sin cambios necesarios |
| 7.3 | `concurrenciaDesactivacion.test.ts` | Base | 8 de 8 fallan (no hay operación) | 8 de 8 | Los dos órdenes de ingreso, renovación, cambio de contraseña y reactivación | Importaciones partidas en líneas |
| 7.4 a 7.6 | Las anteriores | Base y unit | El de 7.1 a 7.3 | 388 de 388 (siete archivos) y `tsc` en 0 | La de 7.1 y 7.3 | Sin `any`; Prisma solo en el servicio |

En el primer RED falló además "el DUENO sigue operando su cuenta": el bloque nuevo dejaba un dueño en el negocio de la prueba. Se corrigió con su propio `afterAll` y el RED se volvió a observar (20 fallan y 254 pasan en los tres archivos).

### 7.7: mutaciones temporales

| Mutación | Resultado | Qué falla |
|---|---|---|
| `cambiarEstado` sin `FOR NO KEY UPDATE` | 2 de 8 | Los dos órdenes de la reactivación (la cola no se forma) |
| Ingreso sin leer `activo` | 1 de 8 | "ingreso ... detrás de la desactivación" |
| `bloquearUsuario` sin `FOR NO KEY UPDATE` | 3 de 8 | Los dos órdenes del ingreso y el cambio de contraseña detrás de la desactivación |

Las carreras de renovación retienen la fila de la sesión y no dependen del bloqueo del usuario. Cada archivo se restauró idéntico (`cmp`). Después: tres corridas seguidas, 8 de 8 cada una.

### 7.9: cierre del backend

Dos variables en 5434, `migrate deploy` sin pendientes y semilla recargada; `tsc`, `unit` y `db` en paralelo.

- `tsc --noEmit`: código 0.
- `unit`: 1978 de 1978 (67 archivos), código 0, sin omitidas.
- `db`: 844 de 844 (45 archivos), código 0, sin omitidas.
- Total: 2822 en 112 archivos, los 112 de `backend/tests` (frente a T3b1: 6 de la matriz y 20 nuevas).
- El frontend no se tocó.

### 7.10: HTTP real

Backend propio en el puerto 3104 contra `reservas_prueba`, con un `JWT_SECRET` descartable; se detuvo solo ese proceso.

| Paso | Código |
|---|---|
| Ingreso del dueño, alta e ingreso del empleado | 200, 201, 200 |
| Panel del empleado | 200 |
| Desactivar (`activo` falso) | 200 |
| Panel con el mismo token y renovación | 401, 401 |
| Ingreso desactivado (mensaje de cuenta desactivada) | 401 |
| Reactivar (`activo` verdadero) | 200 |
| Renovación con el token anterior | 401 |
| Ingreso y panel tras reactivar | 200, 200 |

Tres líneas `[EMPLEADOS]`, sin correo, teléfono ni nombre. La cuenta de prueba se borró y la semilla se recargó.

### 7.12: líneas

Sin `openspec/`: 323 en archivos seguidos (321 agregadas y 2 borradas) más 232 del archivo nuevo. **Total: 556** (producción 97, pruebas 459), por encima de 400 (estimado: 250 a 310). No se recortaron pruebas. Se recomienda `size:exception`; decide el usuario antes del commit.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run test:db -- tests/concurrenciaDesactivacion.test.ts`: 8 de 8 |
| Verificación en ejecución | 7.10: HTTP real contra `reservas_prueba` |
| Límite de reversa | Los archivos de T3b2; sin migraciones. Se revierte antes que T3b1 |

### Desvíos y pendientes

- Sin desvíos del diseño; el tramo supera la estimación y el límite de 400 líneas.
- No verificado: `unit` con `DATABASE_URL` inalcanzable (el control de la CI), la CI con PostgreSQL 15 y la revisión multi-tenant (7.11). El frontend todavía no usa la ruta (T6) y descarta la sesión de un empleado (T5).

### 7.11: revisión multi-tenant de T3a, T3b1 y T3b2 (orquestador)

El agente `revisor-multitenant` no encontró fugas en producción (lectura estática). Señaló un hueco de cobertura medio y cuatro puntos bajos, todos corregidos:

- M1: ninguna prueba aislaba el negocio ni el rol firmados. Dos casos nuevos cambian un solo dato de la cuenta y esperan 401.
- B1: el `update` y la relectura de `cambiarEstado` filtran también por negocio y rol, además del bloqueo inicial.
- B2: el caso de los campos ajenos ahora desactiva de verdad; antes no había nada que escribir y pasaba siempre.
- B3: caso nuevo que comprueba que las sesiones de otras cuentas no se cierran.
- B4: reactivar a un empleado ajeno da el mismo 404, sin cambios.

Son pruebas de comportamiento ya correcto, sin RED previo. Se comprobó por mutación que detectan la fuga: sin la comparación de negocio falla 1, sin la de rol 1, `cerrarTodas` sin `usuarioId` 2 y el cuerpo completo aplicado al `update` 2. Producción quedó idéntica después (misma suma del diff).

Cierre repetido: `tsc` 0; `unit` 1978 de 1978 en 67 archivos (también con la base inalcanzable, antes de estas correcciones); `db` 847 de 847 en 45. Total: 2825 en 112, sin omitidas; semilla recargada.

Líneas finales de T3b2: **603** (producción 99, pruebas 504).

Preexistente, sin verificar: `errorHandler.ts` registra el error completo en los 500; falta comprobar si un error de Prisma podría incluir datos personales.

## T4a: la seña pasa a la política de cobro (2026-12-24)

Estado: hechas 8.1 a 8.4 y 8.6. Pendientes: 8.5 (guion G0, orquestador) y 8.7 (usuario). Sin cambios en el backend.

### Archivos

- Nuevo: `frontend/src/components/PorcentajeSena.tsx` (tarjeta con selector de complejo propio y `FormularioSena` con `key` por complejo).
- Modificados: `frontend/src/components/SeccionPoliticaCobro.tsx` (la tarjeta anterior queda como `TarjetaPoliticaCobro` y la sección suma la seña debajo; texto "en esta misma sección") y `frontend/src/pages/AdminDashboard.tsx` (sin estado, efecto, guardado, formulario ni `handleSelectComplex` de la seña).

### Diferencias de comportamiento (deducidas del código; sin ver en el navegador)

- La seña está en su tarjeta debajo de la política, no en la columna del alta; el campo tiene ancho máximo `max-w-sm`.
- `deposit-percent` ya no se pide al cargar el panel: se pide cada vez que se entra en "Canchas". Entre tanto se ve "—" con el campo deshabilitado.
- Al salir de "Canchas" se pierden lo escrito sin guardar, el aviso y el complejo elegido para la seña (antes se conservaban).
- El selector de la seña y el del alta son independientes: con más de un complejo hay dos.
- Si se cambia de complejo o de pestaña con un guardado en curso, su respuesta se descarta: no hay aviso y el complejo nuevo no muestra el valor ni "Guardando..." del anterior.

### Cierre del frontend (8.4, en paralelo)

| Comando | Resultado |
|---|---|
| `eslint .` | Código 0 |
| `tsc -b` y `vite build` | Código 0; 1949 módulos |
| `verificar:paleta` | Código 0; total 0 |
| `verificar:contraste` | Código 0; todos los pares cumplen en 5 temas |
| `verificar:temas` | Código 0; 5 temas, 5 rutas fijas y 39 casos |

El frontend no tiene ejecutor de pruebas: no hay evidencia RED y GREEN.

### 8.6: líneas

Sin `openspec/`: 171 en archivos seguidos (28 agregadas y 143 borradas) más 187 del archivo nuevo. **Total: 358**, dentro de 400.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run build`: código 0 |
| Verificación en ejecución | Pendiente: guion G0 (8.5) |
| Límite de reversa | Los tres archivos del frontend; sin datos |

### Desvíos y pendientes

- Sin desvíos del diseño. No verificado: nada en el navegador.

### 8.5: guion G0 (orquestador)

Chromium, compilación de producción en 5190 y backend en 3101 contra `reservas_prueba`, con un segundo complejo cargado (seña 55). Todo correcto:

| Paso | Resultado |
|---|---|
| 1. "Canchas" | La seña está debajo de "Política de cobro"; el texto de la política dice "en esta misma sección" |
| 2. Guardar 40 | `PATCH` 200, "Vigente: 40%" y aviso de éxito |
| 3. 0, 150 y vacío | Aviso de rango, sin pedido (con la validación nativa apartada; la nativa también rechaza 150) |
| 4. Dos complejos | 40 y 55, cada uno con el suyo y sin el aviso del otro; el selector del alta no cambia la seña ni pide nada |
| 5. Panel en la grilla | Cuatro pedidos, ninguno de `deposit-percent`; se pide al entrar en "Canchas" |
| 6. Error al guardar | 404 provocado: "Complejo no encontrado" y el campo vuelve a 40 |

Además: el alta creó la cancha en el complejo de su propio selector (comprobado en la base); sin desplazamiento horizontal a 320, 360 y 768 px; sin formularios anidados. Servidores detenidos y semilla recargada.

No probado: guardar y cambiar de complejo o de pestaña con la respuesta en curso.

## T4b: pestaña "Configuración" (2026-12-24)

Estado: hechas 9.1 a 9.7 y 9.9. Pendientes: 9.8 (guiones G1 y G2, orquestador) y 9.10 (usuario). Sin cambios en el backend.

### Archivos

- Nuevos: `frontend/src/utils/pestanasPanel.ts`, `frontend/src/utils/seccionesConfiguracion.ts`, `frontend/src/components/BarraPestanas.tsx`, `frontend/src/components/EncabezadoSeccion.tsx` y `frontend/src/components/SeccionConfiguracion.tsx`.
- Modificados: `frontend/src/pages/AdminDashboard.tsx`, `SeccionMercadoPago.tsx` (rol del aviso, sin título), `SeccionPoliticaCobro.tsx`, `SeccionDatosNegocio.tsx`, `SeccionTema.tsx` (sin título) y `PorcentajeSena.tsx` (título de `h2` a `h3`).
- Mudanzas: los cinco botones de pestaña a `BarraPestanas`; la elección de la pestaña inicial a `pestanaInicial`; datos, política, seña, tema y Mercado Pago, con `versionConexion`, a `SeccionConfiguracion`.

### Diferencias de comportamiento (deducidas del código; sin ver en el navegador)

- La pestaña "Mercado Pago" se reemplaza por "Configuración" (ícono de engranaje). "Canchas" queda solo con canchas y ya no pide la política, Mercado Pago ni la seña.
- Al entrar en "Configuración" se montan las cuatro secciones: política, Mercado Pago (dos consultas, una por sección) y seña. Antes "Mercado Pago" pedía una.
- Lo escrito y los avisos se conservan al cambiar de sección y se pierden al salir de la pestaña. Al volver se abre "Datos del negocio".
- Las tarjetas pierden su título y su ícono (datos, política, tema y Mercado Pago): el título y una descripción quedan en el encabezado de la sección.
- Aviso nuevo en "Política de cobro" si falla la carga de los complejos: "No se pudo cargar el porcentaje de seña." (antes el campo quedaba deshabilitado sin explicación).
- La barra mueve su desplazamiento interno para dejar a la vista la pestaña activa. El aviso de retorno de Mercado Pago tiene `role="status"` o `role="alert"`.
- La tarjeta de Mercado Pago conserva `max-w-2xl`, más angosta que las demás (tope de 820 px).

### Cierre del frontend (9.1 y 9.7)

Guion descartable de `pestanaInicial` (fuera del repositorio): 8 casos, 0 fallos; `conectado` y `error` dan "configuracion" y el resto "grid".

La primera corrida de `lint` y `build` falló por dos importaciones sin uso (`Layers`, `LayoutGrid`); se quitaron y se repitieron.

| Comando | Resultado |
|---|---|
| `eslint .` | Código 0 |
| `tsc -b` y `vite build` | Código 0; 1954 módulos |
| `verificar:paleta` | Código 0; total 0 |
| `verificar:contraste` | Código 0; todos los pares cumplen en 5 temas |
| `verificar:temas` | Código 0; 5 temas, 5 rutas fijas y 39 casos |

CSS compilado: existe `.lg\:grid-cols-\[13rem_minmax\(0\,1fr\)\]{grid-template-columns:13rem minmax(0,1fr)}` y la regla `[hidden]:where(:not([hidden=until-found])){display:none!important}`.

El frontend no tiene ejecutor de pruebas: no hay evidencia RED y GREEN.

### 9.9: líneas

Sin `openspec/`: 148 en archivos seguidos (25 agregadas y 123 borradas) más 255 de los archivos nuevos. **Total: 403**, 3 sobre 400. No se recortó nada.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run build`: código 0 |
| Verificación en ejecución | Pendiente: guiones G1 y G2 (9.8) |
| Límite de reversa | Los once archivos del frontend; sin datos |

### Desvíos y pendientes

- Sin desvíos del diseño. Las descripciones de las cuatro secciones se redactaron en este tramo: ni las specs ni el diseño las fijan. No verificado: nada en el navegador.

### 9.8: guiones G1 y G2 (orquestador)

Chromium, compilación de producción en 5190 y backend en 3101 contra `reservas_prueba`, con dos complejos y una conexión de Mercado Pago simulada en la base. Las fallas se inyectaron desviando el pedido a una ruta inexistente.

| Guion | Resultado |
|---|---|
| G1.1 y G1.2 | "Grilla del Día" activa; cinco pestañas en el orden de ADM-010 |
| G1.3 | Cuatro secciones, una visible, `aria-current` y foco en el botón usado; el nombre sin guardar se conserva y cambiar de sección no pide nada. Menú con Tab y Enter, y selector con flechas (a 768 px) |
| G1.4 | "Canchas" solo con canchas y sin pedidos al entrar |
| G1.5 y G1.6 | Nombre en la barra y en el título sin recargar; los cinco temas se guardan y se aplican, sin desborde |
| G1.7 | Con Mercado Pago caído, esa sección muestra su error y "Política de cobro" avisa que no pudo verificar la conexión, pero sigue utilizable. Con la consulta del negocio caída fallan "Datos del negocio" y "Tema"; "Reintentar" desde "Tema" recupera las dos |
| G2.1 y G2.2 | `conectado` con cada pedido demorado 2,5 s: "Mercado Pago" y el aviso (`status`) a la vista desde el principio. `error`: aviso de error, sin demora |
| G2.3 a G2.5 | Valor desconocido: grilla sin aviso. "Cerrar" quita el parámetro. Al volver a la pestaña, "Datos del negocio" |
| G2.6 | Al desconectar, la política vuelve a consultar y muestra el aviso |

Anchos 320, 360, 768, 1024 y 1400 px: sin desplazamiento horizontal de la página y la pestaña activa a la vista al cargar (a 1400 px solo se midió el ancho).

Observaciones menores, sin corregir: si el ancho cambia con el panel ya abierto (por ejemplo, al girar el teléfono), la pestaña activa puede quedar cortada hasta elegir otra; ADM-066 solo lo pide al abrir o cambiar de pestaña. "Bosque suave" ocupa dos líneas a 1024 px; T4d rehace esas opciones.

No probado: `error` con la API demorada, los cinco temas a anchos de celular, Firefox, lector de pantalla y teléfono real. Servidores detenidos y semilla recargada.

## T4c: pie común y secciones existentes (2026-12-24)

Hechas 9b.1 a 9b.5 y 9b.7. Sin backend. `SeccionTema` sin cambios (T4d).

### Archivos

Nuevo: `frontend/src/components/PieDeFormulario.tsx`. Modificados: `SeccionDatosNegocio.tsx`, `SeccionPoliticaCobro.tsx`, `PorcentajeSena.tsx` y `SeccionMercadoPago.tsx`.

### Diferencias de comportamiento (deducidas del código; sin ver en el navegador)

- Datos, política y seña terminan con el pie común; desaparecen los avisos de éxito "Datos del negocio actualizados.", "Política de cobro actualizada. Rige para las reservas nuevas." y "Porcentaje de seña actualizado: N%.".
- Seña: el botón de guardar queda deshabilitado sin cambios (antes se podía reenviar el valor vigente). "040" con 40 vigente no cuenta como cambio.
- Foco: "Descartar" lo pasa al estado; al terminar un pedido, si se perdió, vuelve al botón de guardar o, si quedó deshabilitado, al estado.
- Datos: un renglón por campo con ayuda (asociada con `aria-describedby`) y prefijo del origen desde `md`, recortado si es largo.
- Política: opciones en renglones; los avisos sin Mercado Pago y de conexión no verificada quedan arriba de la tarjeta; los errores de carga y guardado tienen `role="alert"`, igual que el de la seña.
- Mercado Pago conectado: un renglón por acción con explicación y botones de 44 px. El tope `max-w-2xl` se quitó tras G7 (ver 9b.6).

Textos nuevos: "Sin cambios", "Cambios sin guardar", "Cambios guardados" y "Descartar" (de la spec); "Se muestra en la barra de navegación."; "Es la parte final del enlace público del negocio."; "Autoriza de nuevo la conexión, con otra cuenta o con la misma."; "Quita la cuenta del negocio y detiene los pagos en línea.".

### Cierre del frontend (9b.5, en paralelo)

| Comando | Resultado |
|---|---|
| `lint` (`eslint .`) | Código 0 |
| `build` (`tsc -b` y `vite build`) | Código 0; 1955 módulos |
| `verificar:paleta` | Código 0; total 0 |
| `verificar:contraste` | Código 0; todos los pares cumplen en 5 temas |
| `verificar:temas` | Código 0; 5 temas, 5 rutas fijas y 39 casos |

El frontend no tiene ejecutor de pruebas: no hay evidencia RED y GREEN.

### 9b.7: líneas

Sin `openspec/`: 430 en archivos seguidos (229 agregadas y 201 borradas, según `git diff --numstat`) más 82 del archivo nuevo. **Total: 512**, 112 sobre 400. No se recortó nada; se recomienda `size:exception`, decide el usuario antes del commit.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run build`: código 0 |
| Verificación en ejecución | Pendiente: guion G7 (9b.6) |
| Límite de reversa | Los cinco archivos del frontend; sin datos |

### Desvíos y pendientes

- Sin desvíos del diseño. No verificado: nada en el navegador. El campo de seña conserva `min` y `max`, así que el navegador puede frenar 0 o 150 con su propio aviso antes del mensaje de la aplicación (como antes).

### 9b.6: guion G7 (orquestador)

Chromium, compilación de producción en 5190 y backend en 3101 contra `reservas_prueba`, con dos complejos, un segundo negocio con la dirección `ocupada` y una conexión de Mercado Pago simulada en la base. Los errores del servidor se inyectaron desviando el pedido a una ruta inexistente.

| Paso | Resultado |
|---|---|
| 1. Pie en datos, política y seña | Los tres estados; sin cambios, los dos botones deshabilitados; descartar no envía pedidos y borra los errores; durante el pedido no se puede descartar ni reenviar. En datos se envía solo lo modificado |
| 2. Dirección | Otra: aviso del alias. En uso: "Esa dirección ya está en uso." junto al campo. Mal formada o vacía: error junto al campo, y la vacía no muestra aviso de dirección. Lo escrito se conserva |
| 3. Error al guardar | Política: mensaje y opción anterior. Seña: mensaje y valor anterior. Datos: mensaje, lo escrito se conserva y el título no cambia |
| 4. Mercado Pago | Conectado, sin conexión y revocado con sus textos y acciones; cancelar las dos advertencias no envía pedidos |
| 5. Temas y teclado | Datos en los cinco temas sin desborde a 1920 px. Enter desde el campo guarda y deja el foco en el estado; el foco no se pierde al guardar ni al descartar |

Seña con 0 o 150: el aviso de rango es el del navegador (`min` y `max`), como antes; con el campo vacío o con 2.5 aparece "Ingresá un número entero entre 1 y 100.". En ningún caso se envía el pedido.

Sin desplazamiento horizontal a 320 px (las tres secciones, en Cacao) ni a 768 px.

Tres ajustes de estilo del orquestador tras mirar las capturas, con los cinco comandos del frontend repetidos en código 0:

- `SeccionDatosNegocio`: el prefijo de "Dirección" se cortaba aunque sobraba lugar (`shrink-0`). Comprobado a 768 px, también con un origen largo, que se recorta sin desborde.
- `PieDeFormulario`: aire entre el texto del estado y el aro de foco.
- `SeccionMercadoPago`: sin `max-w-2xl`, para igualar el ancho de las demás secciones.

No probado: política, seña y Mercado Pago a la vista en los cinco temas, Firefox, lector de pantalla y teléfono real. Servidores detenidos y semilla recargada (borra también el segundo negocio).

## T4d: tema con vista previa (2026-12-24)

Hechas 9c.1 a 9c.3 y 9c.5. Sin backend.

### Archivos

Nuevo: `frontend/src/components/VistaPreviaTema.tsx`. Modificado: `frontend/src/components/SeccionTema.tsx`.

### Diferencias de comportamiento (deducidas del código; sin ver en el navegador)

- Las cinco opciones pasan de una grilla a renglones, con "Vigente" en el tema guardado y una muestra decorativa de cuatro colores (fondo, superficie, texto fuerte y acento).
- Vista previa del tema elegido, rotulada "Vista previa: <tema>": a la derecha de las opciones desde `md` (columna de 18rem para las opciones) y debajo en anchos menores. No es región viva.
- Termina con el pie común: "Descartar" vuelve al vigente y borra el error; "Cambios guardados" reemplaza al aviso "Tema guardado.", y el estado y el foco siguen a `PieDeFormulario`.
- El guardado, la conservación de la selección tras un error, la carga con "Reintentar" y la caché y la barra no cambian.

Textos nuevos: "Vigente", "Vista previa: <tema>" y, dentro del bloque oculto a lectores, "Tu negocio", "Mi Perfil", "17:00", "18:00", "19:00", "18:00 · Cliente de ejemplo", "19:00 · Cliente de ejemplo", "Confirmada", "Pendiente de pago" y "Reservar". "Sin cambios", "Cambios sin guardar", "Cambios guardados" y "Descartar" vienen del pie común.

### Cierre del frontend (9c.3, en paralelo)

| Comando | Resultado |
|---|---|
| `lint` (`eslint .`) | Código 0 |
| `build` (`tsc -b` y `vite build`) | Código 0; 1956 módulos |
| `verificar:paleta` | Código 0; total 0 |
| `verificar:contraste` | Código 0; todos los pares cumplen en 5 temas |
| `verificar:temas` | Código 0; 5 temas, 5 rutas fijas y 39 casos |

CSS compilado: presentes `grid-template-columns:18rem minmax(0,1fr)` y `.bg-texto-fuerte`. El frontend no tiene ejecutor de pruebas: no hay evidencia RED y GREEN.

El renglón elegido conserva `bg-acento/10` (como en la política), que `verificar:contraste` no mide. Calculado aparte sobre `superficie`, en los cinco temas: `texto-fuerte` 8,38 o más y `exito` ("Vigente") 5,17 o más.

### 9c.5: líneas

Sin `openspec/`: 118 en `SeccionTema.tsx` (74 agregadas y 44 borradas) más 71 del archivo nuevo. **Total: 189**, dentro de 400.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run build`: código 0 |
| Verificación en ejecución | Pendiente: guion G8 (9c.4) |
| Límite de reversa | Los dos archivos del frontend; sin datos |

### Desvíos y pendientes

- Sin desvíos del diseño. No verificado: nada en el navegador.

### 9c.4: guion G8 (orquestador)

Chromium, compilación de producción en 5190 y backend en 3101 contra `reservas_prueba`. El error se inyectó desviando el pedido a una ruta inexistente.

| Paso | Resultado |
|---|---|
| 1. Las 25 combinaciones de tema vigente y elegido | Cambia solo la vista previa; el panel y "Vigente" no se mueven; la vista previa de cada tema es igual sin importar el tema del panel. Los 38 tokens `--tema-*` coinciden con los del tema aplicado a la página, en los cinco |
| 2. Descartar | Vuelve al vigente desde los cinco, sin pedidos |
| 3. Guardar | El panel cambia sin recargar, en los cinco. Un visitante vio "Cacao" y, después de otro guardado y de recargar, "Claro" |
| 4. Error | Mensaje, selección conservada, panel con su tema y "Cambios sin guardar"; elegir otro tema borra el mensaje |

Teclado: las flechas recorren las opciones, Enter guarda y el foco pasa al estado. Sin elementos enfocables en la vista previa. Sin desplazamiento horizontal ni textos cortados a 320, 768 y 1024 px; "Bosque suave" vigente ocupa dos líneas a 320 px (57 px). Opciones de 44 px o más.

No probado: Firefox, lector de pantalla y teléfono real. Servidores detenidos y semilla recargada.

## T5a: teléfono de las cargas del personal, servidor (2026-12-24)

Estado: hechas 10.1 a 10.4. Pendientes: T5b (10.5 a 10.13), 10.14 (revisión multi-tenant, orquestador), 10.15 y 10.16 (usuario). Sin cambios en el frontend.

### Archivos

- Producción: `backend/src/modules/bookings/vistaAdmin.ts` (`TitularDeReserva`, `armarTitular`, `role` y `negocioId` en el `select`).
- Pruebas: `backend/tests/telefonoDelPersonal.test.ts` (nuevo, proyecto `db`), `backend/tests/respuestasListaBlanca.test.ts` y `backend/tests/clasificacion/archivosConBase.ts`.

### Comportamiento

`user.phone` es `null` cuando el titular es `DUENO` o `EMPLEADO` del mismo negocio que la reserva, activo o no. `role` y `negocioId` no salen. `guestPhone` no cambia. Sin consultas nuevas.

`armarVistaAdmin` es el único armado de las siete operaciones (historial, agenda, estado, registro y borrado del cobro, alta manual y reembolso). La búsqueda en `backend/src` no encontró otro endpoint que devuelva el teléfono del titular de una reserva.

### Evidencia TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 10.1 y 10.3 | `telefonoDelPersonal.test.ts` | HTTP con base | N/A (nuevo) | 13 de 13 fallan porque el teléfono viaja | 13 de 13 | 8 titulares, dueño y empleado como quien mira, 7 operaciones | Sin cambios necesarios |
| 10.2 y 10.3 | `respuestasListaBlanca.test.ts` | HTTP con Prisma simulado | 14 de 14 | 1 falla (`phone` del dueño) | 15 de 15 | Titular del mismo negocio, de otro negocio y sin teléfono | Sin cambios necesarios |

Red de seguridad previa, con seis archivos afectados (`respuestasListaBlanca`, `reembolsoPago`, `rutasAdminReservas`, `listadoAdminFiltros`, `empleadoOperacion` y `cobroEnLugar`): 152 de 152. RED conjunto: 14 fallas y 14 en verde; GREEN: 28 de 28. La aserción del `select` exacto viene después de la del teléfono en la misma prueba, así que en RED no llegó a ejecutarse.

### Mutaciones temporales (sobre los dos archivos, 28 pruebas)

| Mutación | Fallan |
|---|---|
| Sin comparar el negocio | 12 |
| Sin el rol `EMPLEADO` | 12 |
| Sin el rol `DUENO` | 13 |
| Devolver siempre el teléfono | 14 |
| Devolver el titular completo (con `role` y `negocioId`) | 16 |

El archivo se restauró idéntico (misma suma del archivo y del diff).

### 10.4: cierre del backend

Dos variables en 5434, `migrate deploy` sin pendientes y semilla recargada; `tsc`, `unit` y `db` en paralelo.

- `tsc --noEmit`: código 0.
- `unit`: 1979 de 1979 (67 archivos), código 0, sin omitidas. También pasa (1979 de 1979) con una `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`.
- `db`: 860 de 860 (46 archivos), código 0, sin omitidas.
- Total: 2839 en 113 archivos, los 113 de `backend/tests` (antes 2825 en 112: 1 nueva en `unit` y 13 en `db`).

La semilla se volvió a cargar al terminar.

### Líneas

Sin `openspec/`: producción 45 (40 agregadas y 5 borradas) y pruebas 370 (332 del archivo nuevo, 37 en `respuestasListaBlanca.test.ts` y 1 en la clasificación). **Total: 415**, 15 sobre 400. No se recortó nada; se recomienda `size:exception`, decide el usuario antes del commit.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/telefonoDelPersonal.test.ts tests/respuestasListaBlanca.test.ts`: 28 de 28, código 0 |
| Verificación en ejecución | Las siete operaciones por HTTP (supertest sobre la aplicación) contra `reservas_prueba`, con Mercado Pago simulado. El navegador queda para G3 (T5b) |
| Límite de reversa | Los cuatro archivos del backend; sin datos ni migraciones |

### Desvíos y pendientes

- Sin desvíos del diseño.
- El dueño o empleado que reserva como cliente en su propio negocio también queda sin teléfono: es la regla de RES-049.
- En las pruebas, las reservas previas a cada operación se insertan con Prisma; el alta manual es la única que se crea por HTTP.
- No verificado: la revisión multi-tenant (10.14) y la pantalla.

### 10.14: revisión multitenant de la regla del teléfono

`revisor-multitenant` no encontró fugas ni hallazgos bloqueantes o medios: las siete operaciones pasan por `armarVistaAdmin` y ninguna otra respuesta entrega el teléfono, el rol ni el negocio del titular. Marcó dos huecos bajos en las pruebas, corregidos por el orquestador en `telefonoDelPersonal.test.ts`:

- Los casos exigen que el titular siga presente: se oculta el teléfono, no a quien cargó el turno.
- Caso nuevo: el bloqueo de un empleado aparece en la agenda sin su teléfono.

Mutaciones: devolver `user` nulo para el personal y exceptuar los bloqueos de la regla fallan; la restauración quedó idéntica.

Cierre repetido después del cambio: `tsc` código 0; `unit` 1979 de 1979 en 67 archivos; `db` 861 de 861 en 46 archivos; 2840 pruebas, sin omitidas. Semilla recargada. **T5a mide 440 líneas** (45 de producción y 395 de pruebas).

## T5b1: accesos y eliminación en la base (2026-12-24)

Hechas 10b.2 a 10b.10. Pendiente 10b.11 (commit del usuario). Sin cambios en `backend/src` ni en el frontend.

### Archivos

- Nuevos: `backend/prisma/migrations/20261226120000_permisos_y_eliminacion/migration.sql` (D27), `backend/prisma/reversas/20261226120000_permisos_y_eliminacion.sql` (D28) y `backend/tests/migracionPermisos.test.ts` (13, `db`).
- Modificados: `backend/prisma/schema.prisma` (`PermisoEmpleado`, `permisos`, `eliminadoEn` y el comentario de las cinco restricciones), `backend/tests/migracionEmpleados.test.ts` (suma las dos restricciones; el título pasa de "tres" a "cinco") y `backend/tests/clasificacion/archivosConBase.ts`.

### Evidencia TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 10b.2 a 10b.5 | `migracionPermisos.test.ts` | Base | Archivo nuevo | 13 de 13 fallan: `ENOENT` de los SQL y, en la comprobación de `public`, sin columnas | 13 de 13 | Cada rol, seis valores, marca, lista nula, reversa sola, dos en orden y en orden equivocado | Dos ayudantes de la prueba unidos en uno |
| 10b.3 | `tsc` | Estructural | No aplica | No aplica: cambio de esquema | `tsc` en 0; no hubo fixtures que completar | Omitida: cambio estructural | Sin cambios necesarios |
| 10b.6 | `migracionEmpleados.test.ts` | Base | 12 de 12 | 1 falla (faltan las dos restricciones), 11 pasan | 12 de 12 | No aplica | Sin cambios necesarios |

### 10b.7: bases temporales en el contenedor `reservas_prueba`

| Comprobación | Resultado |
|---|---|
| `migrate deploy` desde cero | 18 migraciones aplicadas; `migrate diff --exit-code` = 0 |
| `migrate deploy` sobre 17 migraciones con la semilla, un empleado activo con sesión y otro inactivo | 1 migración; 5 usuarios, 1 negocio, 3 canchas y 21 horarios antes y después; los dos empleados con los cuatro accesos, los demás roles con la lista vacía; diff = 0 |
| Orden equivocado (reversa de cuentas primero), `psql -1 -v ON_ERROR_STOP=1` | Código 3 por `users_permisos_solo_empleado`; sin daño: 2 empleados, ninguna contraseña `!`, la sesión sigue vigente y 18 filas de migración |
| Reversa de permisos y después la de cuentas | Código 0 las dos; 17 y luego 15 filas de migración; sin tipo ni columnas; restricciones iniciales; empleados convertidos a `JUGADOR`, sin negocio y con la sesión revocada |
| Reversa de permisos sola contra el esquema de `HEAD` | diff = 0 |
| Nuevo `migrate deploy` tras las dos reversas | 3 migraciones; diff = 0 |

La lista `NOT NULL` con `ARRAY[]` por defecto no genera deriva en Prisma 5.22, y `CREATE TYPE` con su uso funciona en un solo archivo: no hizo falta dividir la migración. Las bases `tmp_t5b1_*` se borraron. Los datos previos se sembraron antes de cambiar el esquema.

### 10b.8: mutación temporal

Sin `NOT NULL` en `permisos`: falla "rechaza una lista de accesos nula" y pasan 12. Restaurado con la misma suma SHA-256; 13 de 13.

### 10b.9: cierre del backend

Dos variables en 5434, `migrate deploy` sin pendientes (18) y semilla recargada; `tsc`, `unit` y `db` en paralelo.

- `tsc --noEmit`: código 0.
- `unit`: 1979 de 1979 (67 archivos), código 0, sin omitidas.
- `db`: 874 de 874 (47 archivos), código 0, sin omitidas.
- Total: 2853 en 114 archivos. `reservas_prueba` queda con las 18 migraciones, la semilla recargada y `migrate diff` = 0.

### 10b.10: líneas

Sin `openspec/` ni `docs/`: 22 en archivos seguidos (20 agregadas y 2 borradas) y 378 nuevas (341 de la prueba, 23 de la migración y 14 de la reversa). **Total: 400**, dentro del presupuesto.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run test:db -- tests/migracionPermisos.test.ts` (ejecutada con `vitest run --project db`): 13 de 13, código 0 |
| Verificación en ejecución | 10b.7 |
| Límite de reversa | Script de D28 y los seis archivos del tramo |

### Desvíos y pendientes

- Sin desvíos del diseño. La cabecera de la reversa suma la referencia a `despliegue.md` y el aviso de que devuelve el acceso operativo completo.
- `prisma generate` dio `EPERM` al renombrar la DLL (otro proceso la tiene abierta); el cliente y los tipos quedaron actualizados (comprobado leyendo `permisos` y `eliminadoEn`). Se borró solo el temporal de esa corrida.
- La base de desarrollo no se tocó: su backend falla con el cliente nuevo hasta la fase 10c.
- No verificado: PostgreSQL 15 (la CI), `unit` con `DATABASE_URL` inalcanzable en este tramo y la base de desarrollo.
- Para la fase 13: `docs/operacion/despliegue.md` y el skill `prisma-migraciones` todavía no nombran esta migración ni sus restricciones.

## Fase 10c: base de desarrollo, segunda migración (2026-12-24, orquestador)

- 10c.1: el usuario la autorizó de forma expresa ("autorizo migrar la base de desarrollo") después del commit de T5b1 (`4ab2e6e`).
- 10c.2: respaldo `respaldo_antes_permisos_2026-12-24.dump` (49317 bytes, formato propio de `pg_dump`), junto a los anteriores y fuera del repositorio. `pg_restore -l` lo lista, con datos de 13 tablas.
- 10c.3: `migrate status` mostró como única pendiente `20261226120000_permisos_y_eliminacion`; `migrate deploy` la aplicó (17 a 18) y `migrate diff --exit-code` dio 0. Se conservaron 2 usuarios, 35 reservas y 1 negocio, con las cinco restricciones presentes.
- 10c.4 (sin marcar: falta el ingreso del dueño): con el backend del usuario en el puerto 3000, `GET /negocios/principal` respondió 200 y un ingreso con un correo inexistente, 401. La base no tenía empleados: no hubo accesos que comprobar. **Sin probar:** el ingreso con la cuenta de dueño, que queda para el usuario.

## T5b2: permisos en las rutas (2026-12-24)

Hechas 10d.1 a 10d.9 y 10d.11. Pendientes 10d.10 (orquestador) y 10d.12 (commit del usuario). Sin cambios en el frontend ni en los servicios de negocio. La base de desarrollo no se tocó.

### Archivos

- Nuevo: `backend/src/modules/auth/permisos.ts` (`PERMISOS`, `DEPENDENCIAS`, `ordenarPermisos`).
- Producción: `modules/auth/estadoEmpleado.ts` (`permisosDelEmpleado` reemplaza a `empleadoHabilitado`), `core/middlewares/auth.ts` (`req.permisos`), `core/types/express.d.ts`, `core/middlewares/role.middleware.ts` (`MENSAJE_SIN_PERMISOS`, `exigirPermiso`), `core/middlewares/negocio.ts` (`conPermiso`), `admin/admin.routes.ts`, `bookings/booking.routes.ts` y `payments/payments.routes.ts`.
- Pruebas: `matrizDePermisos`, `empleadoOperacion`, `empleadoDesactivado`, `payloadJwt` y `telefonoDelPersonal`.

### Comportamiento

Orden de códigos: 401, 403 por rol, 403 por acceso y recién después la validación del pedido. El dueño pasa siempre y no suma consultas; el empleado mantiene una sola lectura por pedido, que ahora trae `permisos`. Los accesos no están en el token ni en `req.user`. Estadísticas subió por encima de `router.use(soloDueno)`, que se conserva. El reembolso lo puede hacer un empleado con `REEMBOLSAR`; el controlador y el servicio ya filtraban por el negocio del pedido y no suponen que quien pide es el dueño.

### Evidencia TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 10d.1 | `matrizDePermisos.test.ts` | HTTP con Prisma simulado | 336 de 336 (cinco archivos) | 24 fallan y 258 pasan: el empleado sin accesos pasa y las estadísticas y el reembolso están cerrados | Verde | Sin accesos, con lo necesario, con todos menos ese, seis en rutas del dueño | Sin cambios necesarios |
| 10d.2 | `empleadoOperacion.test.ts` | HTTP con base | Incluida arriba | 5 fallan y 28 pasan | 33 de 33 | Cada acceso, reembolso ajeno, quitar y sumar con el mismo token | Sin cambios necesarios |
| 10d.3 y 10d.4 | Casos de `permisos.ts`, `exigirPermiso` y lectura única en la matriz | Unidad | Incluida arriba | El archivo no carga: `Cannot find module permisos.js` (no se observó el RED de cada aserción) | Verde | Sin `req.permisos`, lista vacía, otros accesos, con el acceso y dueño | `MENSAJE_SIN_PERMISOS` compartido |
| 10d.5 | Las anteriores | Rutas | Incluida arriba | El de 10d.1 y 10d.2 | Verde | No aplica | Sin cambios necesarios |

Los casos de `empleadoOperacion` con un solo acceso operativo pasaban antes del código, porque el empleado entraba en todo; lo que detecta esas rutas es la matriz y el caso "sin accesos".

10d.7: observado con la base. El cliente tipado de Prisma 5.22 devuelve los accesos como textos y conserva el orden guardado (caso "el cliente tipado devuelve los accesos"); no hace falta ordenar al leer. Es una prueba de caracterización: no tuvo RED.

### Pruebas existentes modificadas

- `payloadJwt.test.ts`: la cuenta simulada suma `permisos: []`.
- `empleadoOperacion.test.ts`: los empleados se crean con los cuatro accesos iniciales.
- `telefonoDelPersonal.test.ts`: `empleadoDeA` suma accesos; el reembolso ahora también lo mira el empleado (un caso más).
- `empleadoDesactivado.test.ts`: los empleados se crean con los cuatro accesos; en los casos "dejó de ser empleado" y "solo cambió el rol" se vacía la lista al cambiar el rol, porque `users_permisos_solo_empleado` lo rechaza.
- `matrizDePermisos.test.ts`: clases por acceso (D31).

Ninguna aserción se quitó. La única expectativa que cambió es la de D31: las filas que ahora piden un acceso.

### 10d.8: mutaciones temporales (matriz y `empleadoOperacion`, 325 pruebas)

| Mutación | Fallan |
|---|---|
| Sin `exigirPermiso` en `PUT /bookings/admin/:id/cobro` | 4 |
| `GET /admin/metrics` con `ADMINISTRAR_CANCHAS` | 4 |
| `exigirPermiso` deja pasar sin `req.permisos` | 1 |

Los tres archivos se restauraron con la misma suma SHA-256.

### 10d.9: cierre del backend

Dos variables en 5434, `migrate deploy` sin pendientes y semilla recargada antes y después; `tsc`, `unit` y `db` en paralelo.

- `tsc --noEmit`: código 0.
- `unit`: 2030 de 2030 (67 archivos), código 0.
- `db`: 885 de 885 (47 archivos), código 0.
- Total: 2915 en 114 archivos, sin omitidas (antes 2853: 51 nuevas en `unit` y 11 en `db`).

### 10d.11: líneas

Sin `openspec/` ni `docs/`: producción 115 (63 agregadas y 33 borradas en archivos seguidos, más 19 del archivo nuevo) y pruebas 528 (498 agregadas y 30 borradas). **Total: 643**, 243 sobre 400. No se recortó nada; se recomienda `size:exception`, decide el usuario antes del commit.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/matrizDePermisos.test.ts`: 292 de 292, código 0 |
| Verificación en ejecución | `empleadoOperacion.test.ts`: supertest sobre la aplicación contra `reservas_prueba`, con Mercado Pago simulado |
| Límite de reversa | Solo código (nueve archivos de producción y cinco de pruebas); revertir devuelve el acceso operativo completo |

### Desvíos y pendientes

- Sin desvíos del diseño.
- La tabla de "Pruebas" de `design.md` pide sumar `permisos` a las respuestas esperadas de `empleadoOperacion.test.ts` (perfil). Esas respuestas no traen `permisos` hasta T5c1 (D33): se suma en ese tramo.
- No verificado: `unit` con `DATABASE_URL` inalcanzable, CI con PostgreSQL 15, servidor HTTP real y navegador. Pendiente la revisión multi-tenant (10d.10).

### 10d.10: revisión multi-tenant y comprobación del orquestador

- `revisor-multitenant` (solo lectura): sin hallazgos críticos, altos ni medios. Matriz, orden de códigos, cierre ante fallos, estadísticas y reembolso filtrados por negocio.
- Hallazgo bajo: `inventariar` ignora una capa sin `route` ni `stack`, así que un `router.use("/x", manejador)` por encima de `router.use(soloDueno)` no haría fallar la matriz. Hoy no existe ningún caso. Se corrige en T5c1 (10e.5b).
- Para T5c: la dependencia de `REEMBOLSAR` con `VER_RESERVAS` no tiene restricción en la base; toda escritura de `permisos` debe validarla (10e.1, 10e.3 y T5c2).
- El orquestador leyó el diff completo de producción y de pruebas y repitió el cierre: `tsc` 0, `unit` 2030 de 2030 y `db` 885 de 885.

## T5c1: alta, listado y perfil con accesos (2026-12-24)

Hechas 10e.1 a 10e.7, incluida 10e.5b. Pendiente 10e.8 (commit del usuario). Sin frontend ni cambios de base; la base de desarrollo no se tocó.

### Archivos

- Nuevo: `backend/tests/esquemasEmpleados.test.ts` (27 pruebas, `unit`).
- Producción: `modules/auth/permisos.ts` (`esPermiso`, `errorDePermisos`), `modules/empleados/empleados.dto.ts` (`permisosSchema`, `altaEmpleadoSchema` con `permisos`, `edicionEmpleadoSchema` sin ruta), `modules/empleados/empleados.service.ts` (`permisos` en la respuesta y en el alta; el listado omite las eliminadas) y `modules/perfil/perfil.service.ts` (`permisos`).
- Pruebas modificadas: `empleados`, `rutasPerfil`, `edicionPerfil`, `empleadoOperacion`, `empleadoDesactivado` y `matrizDePermisos`.

### Comportamiento

El alta exige `permisos` (la lista vacía vale) y los guarda en el orden de AUT-042. Un acceso desconocido, repetido o `REEMBOLSAR` sin `VER_RESERVAS` responde 400 con un solo error en `permisos`, sin crear la cuenta. El listado no incluye las cuentas eliminadas y el listado, el alta y el cambio de estado devuelven `permisos`. `GET` y `PATCH /perfil` devuelven `permisos`; los enviados en el `PATCH` se descartan. El `user` de registro, ingreso y renovación no cambia.

### Evidencia TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 10e.1 y 10e.3 | `esquemasEmpleados.test.ts` | Unidad | 422 de 422 (seis archivos) | 24 fallan y 3 pasan, por aserción, con `edicionEmpleadoSchema = registerSchema` de relleno | 27 de 27 | Ocho listas inválidas en alta y edición, vacía, orden, contraseña | Sin cambios necesarios |
| 10e.2 y 10e.4 | `empleados`, `rutasPerfil`, `edicionPerfil`, `empleadoOperacion` | HTTP con base y con Prisma simulado | Incluida arriba | 25 fallan y 90 pasan | 461 de 462; la restante era la forma exacta de `empleadoDesactivado`, adaptada | Cuatro 400, lista vacía, eliminada, cuatro roles, `PATCH` con accesos ajenos | Sin cambios necesarios |
| 10e.5b | `matrizDePermisos.test.ts` | HTTP | Incluida arriba | 2 fallan y 292 pasan: un manejador suelto no hacía fallar el inventario | 294 de 294 | Con nombre y sin nombre | Sin cambios necesarios |

El caso "el ingreso, la renovación y el registro no llevan accesos en `user`" es de caracterización: no depende del código nuevo y no tuvo un RED propio.

10e.5: Zod instalado 4.6.7, igual al lockfile; `ctx.addIssue` dentro de `transform` deja la ruta `permisos` (27 de 27).

10e.5b: la lista explícita reconoce por nombre `helmet`, `cors` y el parser JSON; por referencia `authenticate`, `asignarNegocioDelPersonal`, `errorHandler` y `authRoutes[1]` (el manejador de errores del cierre de sesión, que el inventario detectó al endurecerlo); y `requireRole` por su código, porque crea una función en cada llamada. `router.use("/x", manejador)`, con nombre y sin él, sobre `router.use(soloDueno)`: fallan las dos pruebas del inventario.

### Mutaciones temporales

| Mutación | Fallan |
|---|---|
| Sin exigir `VER_RESERVAS` para `REEMBOLSAR` | 3 |
| Listado sin `eliminadoEn: null` | 1 |
| Alta sin guardar `permisos` | 1 |
| Manejador suelto en `admin.routes.ts` (dos variantes) | 2 cada una |

Todos los archivos mutados se restauraron con la misma suma SHA-256.

### Pruebas existentes modificadas

- `empleados.test.ts`: el alta envía `permisos` y las formas exactas los incluyen; `user` del ingreso pasa a `toStrictEqual`; casos nuevos.
- `rutasPerfil.test.ts`: la fila simulada suma `activo` y `permisos`; `select` y formas exactas suman `permisos`; casos de empleado.
- `edicionPerfil.test.ts`: `permisos` enviado y esperado; caso nuevo de empleado.
- `empleadoOperacion.test.ts`: el perfil esperado suma `permisos` (pendiente de T5b2).
- `empleadoDesactivado.test.ts`: la respuesta de desactivación suma `permisos`.
- `matrizDePermisos.test.ts`: inventario endurecido (10e.5b).

Ninguna aserción se quitó ni se debilitó.

### 10e.6: cierre del backend

Dos variables en 5434, `migrate deploy` sin pendientes y semilla recargada antes y después; `tsc`, `unit` y `db` en paralelo.

- `tsc --noEmit`: código 0.
- `unit`: 2065 de 2065 (68 archivos), código 0.
- `db`: 892 de 892 (47 archivos), código 0.
- Total: 2957 en 115 archivos, sin omitidas (antes 2915: 35 nuevas en `unit` y 7 en `db`).
- `esquemasEmpleados`, `rutasPerfil` y `matrizDePermisos` con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`: 367 de 367.

### 10e.7: líneas

Sin `openspec/` ni `docs/`: producción 55 (50 agregadas y 5 borradas) y pruebas 287 (174 agregadas y 10 borradas en archivos seguidos, más 103 del archivo nuevo). **Total: 342**, dentro de 400.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/esquemasEmpleados.test.ts`: 27 de 27, código 0 |
| Verificación en ejecución | N/A según la tabla de unidades: supertest sobre la aplicación; `empleados` y `edicionPerfil` contra `reservas_prueba` |
| Límite de reversa | Solo código (cuatro archivos de producción y siete de pruebas); revertir devuelve el alta sin accesos |

### Desvíos y pendientes

- Sin desvíos del diseño. Además de lo pedido: el caso permanente de 10e.5b en la matriz.
- `cambiarEstado` todavía alcanza una cuenta marcada como eliminada: lo cierra `bloquearEmpleado` en T5c2 (D35). Hoy ninguna operación marca cuentas como eliminadas.
- No verificado: CI con PostgreSQL 15, servidor HTTP real y navegador.

## T5c2: edición de la cuenta (2026-12-24)

Hechas 10f.1 a 10f.10. Pendiente 10f.11 (commit del usuario). Sin frontend ni cambios de base; la base de desarrollo no se tocó.

### Archivos

- Nuevos: `backend/tests/edicionEmpleado.test.ts` (30 pruebas, `db`) y `backend/tests/concurrenciaEmpleados.test.ts` (7, `db`).
- Producción: `modules/empleados/empleados.service.ts` (`editar`, `bloquearEmpleado` compartido con `cambiarEstado`, `empleadoPropio`, cálculo de cambios y traducción del correo en uso compartida con el alta), `empleados.controller.ts` (`editar`), `empleados.dto.ts` (`EdicionEmpleadoDTO`) y `admin/admin.routes.ts` (`PUT /empleados/:id` debajo de `soloDueno`).
- Pruebas modificadas: `matrizDePermisos.test.ts` (fila `PUT`) y `clasificacion/archivosConBase.ts` (dos archivos).

### Comportamiento

`PUT /api/v1/admin/empleados/:id` responde 200 con `{ id, firstName, lastName, email, phone, activo, permisos }`, 400 con `errors`, 404 "Empleado no encontrado." o 409. El 404 se decide antes que el 409. Sin cambios no escribe ni registra. Una contraseña enviada cierra todas las sesiones del empleado; correo y accesos no las cierran. No cambia `activo`, `role` ni `negocioId`. Ninguna operación alcanza una cuenta eliminada. El registro lleva ids, nombres de campos (nombre, apellido, correo, teléfono, accesos, contraseña) y sesiones cerradas.

### Evidencia TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 10f.1, 10f.4, 10f.5 | `edicionEmpleado.test.ts` | HTTP con base | Cierre de T5c1 (2957 en verde) | 29 de 30 fallan (la ruta no existe; `PATCH` de una eliminada responde 200); el 403 del empleado ya pasaba | 29 de 30: fallaba un dato de la prueba que incumplía dos reglas; 30 de 30 | Nueve 400, cinco 409, cinco cuentas ajenas, falla inyectada | Traducción del `P2002` y condiciones del empleado propio en un solo lugar |
| 10f.2 | `matrizDePermisos.test.ts` | HTTP | La misma | 1 falla (ruta inexistente en la igualdad de conjuntos) | En verde | Siete casos de la fila nueva | Sin cambios |
| 10f.3 | `concurrenciaEmpleados.test.ts` | Base | La misma | Las 7 fallan (`empleados.editar is not a function`) | 7 de 7 | Ingreso y contraseña propia en los dos órdenes, mismo correo con `Promise.all` y con las dos filas retenidas, eliminación confirmada mientras esperaba | Sin cambios |

Total del RED: 37 fallan y 301 pasan en los tres archivos. Los seis archivos afectados, en GREEN, 402 de 403 antes de corregir el dato de la prueba.

### 10f.6: comprobaciones

- Prisma 5.22: el `P2002` de `user.update` trae `meta.target` `["email"]`; `violaUnicidadDe` lo reconoce y no hubo que ampliarlo.
- PostgreSQL 16.15: con `FOR KEY SHARE` retenido sobre la fila, cambiar `firstName` no espera y cambiar `email` espera, así que cambiar `email` pide `FOR UPDATE`. PostgreSQL 15 (CI) sin observar.

### 10f.7: mutaciones temporales

| Mutación | Fallan |
|---|---|
| `bloquearEmpleado` sin `eliminado_en IS NULL` | 3 |
| `editar` sin `cerrarTodas` | 6 |
| `editar` sin traducir el `P2002` (adicional) | 2 |

El servicio se restauró cada vez con la misma suma SHA-256. Después, `concurrenciaEmpleados` y `concurrenciaDesactivacion` tres veces seguidas: 15 de 15 en cada una.

### 10f.8: cierre del backend

Dos variables en 5434, `migrate deploy` sin pendientes y semilla recargada antes y después; `tsc`, `unit` y `db` en paralelo.

- `tsc --noEmit`: código 0.
- `unit`: 2072 de 2072 (68 archivos), código 0.
- `db`: 929 de 929 (49 archivos), código 0.
- Total: 3001 en 117 archivos, sin omitidas (antes 2957: 7 nuevas en `unit` y 37 en `db`).

### 10f.9: HTTP real

Servidor propio en 3101 contra `reservas_prueba`, detenido al terminar (puerto libre) y semilla recargada. Alta 201, ingreso 200 e historial 403 sin accesos; editar datos y accesos 200, historial 200 con el mismo token y la sesión sigue renovando (200); editar correo y contraseña 200, ingreso con la nueva 200 y renovar la sesión anterior 401. Extras: correo en uso 409, `REEMBOLSAR` sin `VER_RESERVAS` 400 en `permisos` y el empleado 403. El registro del servidor no llevó correo, teléfono ni contraseña.

### 10f.10: líneas

Sin `openspec/` ni `docs/`: producción 180 (157 agregadas y 23 borradas) y pruebas 731 (3 agregadas en archivos seguidos y 728 nuevas). **Total: 911**, 511 sobre 400 (estimado 400 a 500). No se recortó nada; se recomienda `size:exception` y decide el usuario antes del commit.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/edicionEmpleado.test.ts`: 30 de 30 |
| Verificación en ejecución | HTTP real en 3101 (10f.9) |
| Límite de reversa | Solo código: cuatro archivos de producción y cuatro de pruebas; revertir quita la edición |

### Desvíos y pendientes

- Sin desvíos del diseño. `bloquearEmpleado` recibe el nivel de bloqueo (`FOR UPDATE` al editar, `FOR NO KEY UPDATE` al cambiar el estado). Además de lo pedido: la carrera de una eliminación confirmada mientras la edición espera y la tercera mutación.
- No verificado: CI con PostgreSQL 15, la suite `unit` completa con `DATABASE_URL` inalcanzable (solo la matriz), navegador y revisión multi-tenant (10g.10).

### Revisión de T5c2 (orquestador)

- El orquestador leyó el diff completo, quitó una importación sin uso de `concurrenciaEmpleados.test.ts` (total: 910 líneas) y repitió el cierre: `tsc` 0, `unit` 2072 de 2072 y `db` 929 de 929; después de quitarla, `tsc` 0 y ese archivo en verde.
- `revisor-multitenant` (solo lectura): sin hallazgos críticos, altos ni medios. Queda sin prueba propia la renovación del token contra una edición con contraseña (D36): `cerrarTodas` la cubre por lectura; se agrega en T5c3.
- **Defecto anterior a este cambio, reproducido:** un JSON mal formado en `POST /auth/login` responde 500 y `errorHandler.ts` registra el error completo, cuya propiedad `body` contiene la contraseña. Alcanza a toda ruta con cuerpo. La corrección se consulta al usuario.

### Arreglo aparte: cuerpos ilegibles (2026-12-24, orquestador, commit propio)

- Propuesto al usuario tras la revisión de T5c2; respondió que continuara. No es una tarea del cambio ni tiene requisito propio: al archivar, evaluar una observación en `autenticacion`.
- `errorHandler.ts`: un error de body-parser responde su estado (400, 413 o 415) con un mensaje genérico y no se registra, porque su propiedad `body` lleva el contenido recibido.
- `backend/tests/cuerpoInvalido.test.ts`: RED con 5 de 6 fallas (500 en lugar de 400, 413 y 415), GREEN 6 de 6. El error reproducido (contraseña en el log del ingreso) ya no ocurre.
- `rutasSesion.test.ts`: dos casos fijaban el 500 anterior para un JSON inválido en `login` y `refresh`; ahora esperan 400. Siguen comprobando que solo `logout` lo absorbe.
- Cierre: `tsc` 0, `unit` 2078 de 2078 y `db` 929 de 929. 97 líneas.

## T5c3: eliminación de la cuenta (2026-12-25)

Hechas 10g.1 a 10g.11. Pendiente 10g.12 (commit del usuario). Código y pruebas escritos por `sdd-apply` el 2026-12-24, interrumpido antes de su cierre; el orquestador leyó el diff completo contra D35 a D37 y NEG-040 e hizo el cierre. No hubo que corregir código.

### Comportamiento

`DELETE /api/v1/admin/empleados/:id` (solo `DUENO`) responde 204 sin cuerpo y anonimiza la cuenta: marca de eliminada, inactiva, sin accesos ni teléfono, contraseña inutilizable y correo interno al azar en `.invalid`; cierra sus sesiones en la misma transacción. Conserva nombre, apellido, rol, negocio, reservas y bloqueos. `PATCH /perfil` exige una cuenta activa bajo bloqueo (401). La vista del personal devuelve `email` nulo para una cuenta eliminada.

### Evidencia

- **RED sin registro:** el agente interrumpido no dejó constancia de haberlo observado, así que no se declara. Las mutaciones de 10g.7 muestran que las pruebas detectan la falta de cada comportamiento.
- **10g.7, mutaciones** (128 pruebas en seis archivos; código restaurado con la misma suma SHA-256):

| Mutación | Fallan |
|---|---|
| `eliminar` sin `cerrarTodas` | 3 |
| `PATCH /perfil` sin mirar `activo` | 5 |
| Correo visible de una cuenta eliminada (adicional) | 14 |

  Después, `concurrenciaEmpleados` y `concurrenciaDesactivacion` tres veces: 23 de 23 en cada una.
- **10g.8:** `tsc` 0, `unit` 2090 de 2090 (69 archivos) y `db` 962 de 962 (50 archivos), sin omitidas. Total: 3052.
- **10g.9, HTTP real** (servidor propio en 3101 contra `reservas_prueba`, detenido; semilla recargada): eliminar 204; después, historial con el token vigente 401, renovación 401, ingreso 401, segundo `DELETE` 404, fuera del listado y alta con el mismo correo 201. El log no llevó correo, teléfono, nombre ni contraseña.
- **10g.10, `revisor-multitenant`** (solo lectura, T5c1 a T5c3): sin fugas y sin hallazgos críticos, altos ni medios.
- **10g.11, líneas:** producción 82 (66 agregadas y 16 borradas) y pruebas 721. Total: 803.

### Pendientes (severidad baja, sin corregir)

- `GET /perfil`: un pedido autenticado justo antes de la eliminación puede devolver a la propia cuenta su correo interno.
- Cambio de contraseña propio: si la eliminación confirma antes de la lectura previa, responde 400 y no el 401 de D36; no escribe.
- Carreras de D36 sin prueba propia: renovación, cambio de contraseña propio, cambio de estado y alta con el correo liberado, contra la eliminación.
- No verificado: CI con PostgreSQL 15 y navegador (la pantalla llega en T5d2 y T6).

## T5d1: rol, rutas y tema del empleado (2026-12-25)

Solo frontend. TDD estricto no aplica (es solo del backend, que no se tocó).

| Archivo | Cambio |
|---|---|
| `frontend/src/utils/rol.ts` (nuevo) | `ETIQUETAS_ROL`, `ROLES`, `ROLES_DEL_PERSONAL`, `ROLES_CON_RESERVAS` y `esDelPersonal` (D20) |
| `frontend/src/types/index.ts`, `frontend/src/api/sesion.ts` | `Rol` suma `EMPLEADO`; la sesión guardada se valida con `ROLES` |
| `frontend/src/components/ProtectedRoute.tsx`, `frontend/src/App.tsx` | `requiredRole` pasa a `roles`; `/admin` para el personal y `/mis-reservas` para todos menos el empleado (D21) |
| `frontend/src/context/NegocioContext.tsx`, `frontend/src/utils/negocioActual.ts`, `frontend/src/utils/tema.ts` | `esDelPersonal` en lugar de comparar con `DUENO`; comentarios al día |
| `frontend/src/utils/opcionesNavegacion.ts` | Opciones del empleado: turnos, panel, usuario y cerrar sesión |
| `frontend/src/components/FormularioDatosPersonales.tsx` | "Rol" como texto, sin campo |
| `frontend/index.html`, `frontend/scripts/coherencia-temas.mjs` | El script del `<head>` incluye `EMPLEADO`; cuatro casos nuevos y comparación de la condición con `ROLES_DEL_PERSONAL` (D23) |

Fallo previo observado de `verificar:temas`, en dos pasos:

1. Solo con 10h.1: `ENOENT` al abrir `src/utils/rol.ts`, que todavía no existía.
2. Con `rol.ts` y sin 10h.6: 4 incoherencias (roles de la condición `["DUENO"]` frente a `["DUENO","EMPLEADO"]`; "panel de un empleado" `oscuro` en lugar de `lino`; "perfil de un empleado con otro negocio visitado" `claro` en lugar de `lino`; "empleado sin su negocio en la caché" `claro` en lugar de `oscuro`). El cuarto caso nuevo, "panel con otro empleado", ya pasaba.

| Comprobación | Resultado |
|---|---|
| `npm run lint` | Sin avisos |
| `npm run build` | Correcto (la primera corrida falló porque faltaba importar `esDelPersonal` en `NegocioContext.tsx`; corregido) |
| `npm run verificar:paleta` | Total 0 |
| `npm run verificar:contraste` | Todos los pares cumplen en 5 temas |
| `npm run verificar:temas` | 5 temas, 5 rutas fijas y 43 casos del script |

Arnés temporal (módulos cargados con Vite en modo SSR, sin puertos, borrado al terminar):

- Sesión guardada: se conserva con `EMPLEADO`, `DUENO`, `JUGADOR` y `SUPER_ADMIN`; se descarta con `ADMIN`.
- Menú del empleado: turnos, panel, usuario y cerrar sesión; los demás roles sin cambios.
- Destino del empleado: su negocio, o el recordado si su consulta falla; la barra muestra su negocio fuera de la página de otro.
- Rutas: `/mis-reservas` no monta la página para el empleado; `/admin` monta solo para dueño y empleado; `/perfil` monta para los cuatro roles.
- "Mi Perfil": "Súper admin", "Admin", "Cliente" y "Plataforma", con los mismos cuatro campos de entrada (ninguno para el rol).

Trabajo por unidad: prueba enfocada `verificar:temas` (43 casos, correcto); ejecución real en el navegador pendiente (G4, del orquestador); reversa: revertir los 11 archivos modificados y borrar `rol.ts`, sin efecto en servidor ni datos.

Líneas: 102 (82 agregadas y 20 borradas, sin `openspec/`), por debajo de la estimación de 170 a 230 y del presupuesto de 400.

Desvíos del diseño: ninguno. Las búsquedas de roles en `frontend/src`, `index.html` y `scripts` no encontraron usos fuera de los que lista D20, D21 y D23.

Pendientes: G4 (10h.8), commit `feat(frontend): reconocer la cuenta de empleado` (10h.10) y T5d2. Hasta T5d2, un empleado ve el panel del dueño con respuestas 403 en lo que no tiene permitido. Firefox y lector de pantalla sin verificar.

### Revisión y guion G4 de T5d1 (orquestador, 2026-12-25)

- Diff leído completo contra D20, D21 y D23, sin correcciones. `lint`, `build`, `verificar:paleta`, `verificar:contraste` y `verificar:temas` repetidos: código 0.
- **G4 correcto** en Chromium, con una compilación aparte en 5190 y el servidor en 3101 contra `reservas_prueba` (tema "Lino"; servidores detenidos y semilla recargada):
  1. Barra del empleado: "Turnos Disponibles", "Panel Canchero", "Mi Perfil" y cerrar sesión, en ese orden, también en el menú a 360 px y sin desborde.
  2. La raíz y "Mis reservas" llevan a `/principal`; en la segunda no sale ningún pedido de reservas propias.
  3. Al recargar el panel, "Lino" queda fijado a los 18,5 ms, sin `<body>` todavía y antes del primer pintado (52 ms): sin destello. En el perfil, la misma secuencia de valores.
  4. Con el panel del dueño en "Configuración", cerrar sesión e ingresar el empleado en otra pestaña lleva la primera a `/login`, con la barra del empleado. Se repite en G3.
  5. Rótulos: "Súper admin", "Admin", "Cliente" y "Plataforma", como texto.
  6. Reserva como cliente (figura en "Mis reservas") y como invitado: sin cambios.
- Previsto hasta T5d2: el panel del empleado muestra las cinco pestañas, con 403 en las estadísticas.

## T5d2: panel según los accesos (2026-12-25)

Solo frontend. TDD estricto no aplica (es solo del backend, que no se tocó). Commit: `31c68b1`.

| Archivo | Cambio |
|---|---|
| `frontend/src/utils/accesos.ts` (nuevo) | `PERMISOS`, `Permiso`, `ACCESOS` y `alternarAcceso` (D38) |
| `frontend/src/api/faltaDePermiso.ts` (nuevo), `frontend/src/api/axios.ts` | Segundo interceptor: solo el 403 con el `detail` exacto avisa a los suscriptores y rechaza como antes; el de renovación del 401 no cambia |
| `frontend/src/hooks/useAccesos.ts` (nuevo) | `GET /perfil` al montar y tras un 403; una consulta a la vez, respuestas viejas descartadas, accesos reemplazados solo si cambiaron (D39) |
| `frontend/src/components/PanelDelEmpleado.tsx` (nuevo) | Carga, "No se pudieron cargar tus accesos." con "Reintentar" y aviso del 403 con botón de cierre |
| `frontend/src/utils/pestanasPanel.ts` | `requiere`, `pestanasDelPanel` y `pestanaInicial(esDueno, search)` (D22) |
| `frontend/src/pages/AdminDashboard.tsx` | Envoltorio con `key` por usuario y rol, `PanelAdministrativo`, `pestanaActiva` y modo de bloqueo derivados, tabla de D39, `contactoDeReserva` sin el usuario actual y correo nulo (D37) |
| `frontend/src/components/CobroReserva.tsx`, `DetalleBloqueo.tsx` | Acciones opcionales: sin el acceso, datos sin botones |
| `frontend/src/types/index.ts` | `PerfilPropio.permisos` |

| Comprobación | Resultado |
|---|---|
| `npm run lint` | Sin avisos |
| `npm run build` | Correcto (la primera corrida falló porque faltaba importar `Permiso` en `types/index.ts`; corregido) |
| `npm run verificar:paleta` | Total 0 |
| `npm run verificar:contraste` | Todos los pares cumplen en 5 temas |
| `npm run verificar:temas` | 5 temas, 5 rutas fijas y 43 casos del script |

Arnés descartable en el directorio temporal de la sesión (Vite en modo SSR sin puertos y el hook transpilado con `useState` y `useEffect` simulados), 43 de 43 correctas:

- Orden de `PERMISOS` y `ACCESOS` igual al de `backend/src/modules/auth/permisos.ts`; dependencias en los dos sentidos.
- Pestañas del dueño y del empleado sin accesos, con los cuatro iniciales y con los seis; el empleado ignora `mercadopago`.
- Interceptor real con un adaptador falso: solo el 403 exacto avisa y el error se rechaza.
- `useAccesos`: un 403 de la propia consulta no hace bucle; "Reintentar"; tres 403 juntos hacen una consulta; si la nueva consulta falla el panel no cambia; desmontado no escribe ni escucha; la respuesta de una pasada anterior del efecto se descarta.
- Dibujo estático: `CobroReserva` y `DetalleBloqueo` sin acciones muestran datos sin botones; el primer dibujo del dueño trae las cinco pestañas sin carga de accesos y el del empleado, solo el aviso de carga.

Trabajo por unidad: prueba enfocada, el arnés; ejecución real en el navegador pendiente (G3 y G9, del orquestador); reversa: revertir los 6 archivos modificados y borrar los 4 nuevos, sin efecto en servidor ni datos.

Líneas: 521 (432 agregadas y 89 borradas, sin `openspec/`; 247 de archivos nuevos). Pasa de la estimación (330 a 430) y del presupuesto de 400; no se recortó ni se dividió. Entrega: tramo de la cadena `stacked-to-main`, con la decisión del usuario pendiente.

10i.7 sin marcar: por lectura, solo `PanelDelEmpleado` monta `useAccesos` y el dueño recibe `PERMISOS` sin consultar, pero no se observó la consola de red.

Desvíos del diseño:

- `PanelDelEmpleado` recibe el panel como función hija en lugar de importarlo, para no crear una importación circular con `AdminDashboard.tsx`.
- `AdminBooking` está declarado en `AdminDashboard.tsx`, no en `types/index.ts` como dice 10i.6.
- En `DetalleBloqueo`, si un 403 al liberar quita el acceso, las acciones desaparecen y el mensaje del error queda dentro de la ventana.

Riesgos y pendientes:

- La pestaña y el modo de bloqueo se derivan: el estado elegido se conserva, así que si el acceso vuelve con el panel abierto (otro 403 posterior) reaparecen hasta que se cambie de pestaña.
- El efecto de `useAccesos` sigue el patrón de `PerfilPage.tsx`; no se consultó la documentación de React 19 (Context7 no disponible).
- En desarrollo, StrictMode pide `/perfil` dos veces al abrir el panel del empleado.
- Pendientes: 10i.7, G3 y G9 (10i.9) y commit `feat(frontend): mostrar el panel según los accesos` (10i.11). Firefox y lector de pantalla sin verificar.

### Revisión y guiones G3 y G9 de T5d2 (orquestador, 2026-12-25)

- Diff leído completo contra D22, D37, D38 y D39, sin correcciones. `lint`, `build`, `verificar:paleta`, `verificar:contraste` y `verificar:temas` repetidos: código 0.
- Entorno: Chromium, compilación aparte en 5190 y servidor en 3101 contra `reservas_prueba` (servidores detenidos y semilla recargada).
- **G3 correcto:**
  1. Nueve juegos de accesos (ninguno, los cuatro iniciales, los seis, cada uno solo y "Reembolsar" con "Ver todas las reservas"): pestañas, tarjetas y botones según D39, "Configuración" nunca, `GET /perfil` siempre primero y ningún pedido con 403.
  2. Acciones con el acceso mínimo: cargar, cancelar, marcar y desmarcar jugado (sin accesos), registrar y borrar cobro, bloquear y liberar, y guardar horarios. "Reembolsar" llega al servidor, que responde 503 porque el negocio no tiene Mercado Pago conectado: el reembolso real no se probó. El alta y la edición de canchas no se enviaron.
  3. Sin el acceso, la reserva con saldo, la cobrada y el bloqueo con su nota se ven sin botones; "Devolución pendiente" se ve sin "Reembolsar".
  4. `/admin?mercadopago=conectado`: grilla, sin aviso ni pedido a Mercado Pago.
  5. Las cargas del personal no ofrecen contacto; las del cliente, sí. La carga de una cuenta eliminada conserva el nombre en la grilla y en el historial.
  6. Dueño: cinco pestañas, los pedidos de siempre y ningún `GET /perfil` (10i.7).
- **G9 correcto:**
  1. `/perfil` lento: solo "Cargando tus accesos...", sin otro pedido. Con error: "No se pudieron cargar tus accesos." y "Reintentar", que recupera el panel.
  2. Quitar el acceso con turnos elegidos, el detalle de cobro abierto, el historial, el detalle de un bloqueo o los horarios abiertos: mensaje del servidor, una consulta de accesos, panel ajustado y sesión abierta. Dos 403 juntos en "Estadísticas" hacen una sola consulta.
  3. Un 403 con otro texto (simulado en el navegador) no consulta los accesos.
- Empleado desactivado con el panel abierto: la siguiente acción lo lleva a `/login`, sin sesión guardada.
- A 360 px: sin desborde y botón de cerrar el aviso de 44x44 px.
- Sin probar: Firefox y lector de pantalla.

## T6a: sección "Empleados", lista, alta y estado (2026-12-25)

Solo frontend. TDD estricto no aplica (es solo del backend, que no se tocó). Commit: `baa46c9`.

| Archivo | Cambio |
|---|---|
| `frontend/src/api/empleados.ts` (nuevo) | `listarEmpleados`, `crearEmpleado` y `cambiarEstadoDeEmpleado` |
| `frontend/src/components/SeccionEmpleados.tsx` (nuevo) | Encabezado propio con "Agregar empleado", carga, error con "Reintentar", vacío, tabla con `role` explícitos (bloques por debajo de `md`), desactivar con confirmación, reactivar y recarga ante un 404 (D40, D41) |
| `frontend/src/components/FormularioEmpleado.tsx` (nuevo) | Alta en `VentanaDialogo` ancha: errores por campo, 409 junto a "Correo", foco al primero, solo lectura durante el envío y ventana que no se cierra |
| `frontend/src/components/CasillasDeAccesos.tsx` (nuevo) | Seis casillas con ayuda y `alternarAcceso` |
| `frontend/src/components/SeccionConfiguracion.tsx`, `frontend/src/utils/seccionesConfiguracion.ts` | Quinta sección, sin encabezado duplicado |
| `frontend/src/types/index.ts` | `Empleado` y `DatosDeEmpleado` |
| `frontend/src/utils/mensajeDeError.ts` | `erroresPorCampo` |

| Comprobación | Resultado |
|---|---|
| `npm run lint` | Sin avisos |
| `npm run build` | Correcto, con el aviso de Vite por un fragmento de más de 500 kB (503,21 kB) |
| `npm run verificar:paleta` | Total 0 |
| `npm run verificar:contraste` | Todos los pares cumplen en 5 temas |
| `npm run verificar:temas` | 5 temas, 5 rutas fijas y 43 casos del script |
| Guion descartable de `erroresPorCampo` (directorio temporal de la sesión, Vite en modo SSR sin puertos) | 5 de 5 |

Trabajo por unidad: prueba enfocada, el guion de `erroresPorCampo`; ejecución real en el navegador pendiente (G5 y G6, del orquestador); reversa: revertir los 4 archivos modificados y borrar los 4 nuevos, sin efecto en servidor ni datos.

Líneas: 643 (641 agregadas y 2 borradas, sin `openspec/`; 592 de archivos nuevos). Pasa de la estimación (450 a 560) y del presupuesto de 400; no se recortó ni se dividió. Entrega: tramo de la cadena `stacked-to-main`, con la decisión del usuario pendiente.

Desvíos y decisiones de implementación:

- La lista se pide al abrir "Configuración" y no al elegir "Empleados": D24 dice "carga al montarse" y D17 mantiene montadas todas las secciones.
- Sin 10 dígitos, el teléfono se envía vacío: el servidor rechaza el alta y devuelve a la vez los errores de los demás campos; en "Teléfono" se muestra `MENSAJE_TELEFONO_INVALIDO`. Ese mensaje existente usa voseo ("Ingresá") y no se cambió.
- "Agregar empleado", "Desactivar", "Reactivar", "Guardar" y "Cancelar" usan `aria-disabled` en lugar de `disabled`, para no perder el foco. "Agregar empleado" lo está mientras no hay lista.
- `FormularioEmpleado` todavía no recibe `empleado` (D40): la edición llega en T6b.
- Las respuestas tardías de una acción dependen de que React ignora las actualizaciones de un componente desmontado; la carga inicial usa la guarda de montaje.
- Los errores de la API no se registran en la consola, para no exponer la contraseña del cuerpo del pedido.

Pendientes: G5 y G6 (11.7), commit `feat(frontend): gestionar empleados desde Configuración` (11.9) y T6b. Sin verificar: navegador, anchos, cinco temas, teclado, Firefox y lector de pantalla.

### Revisión y guiones G5 y G6 de T6a (orquestador, 2026-12-25)

- Diff leído completo contra D24, D40 y D41, sin correcciones. `lint`, `build`, `verificar:paleta`, `verificar:contraste` y `verificar:temas` repetidos: código 0.
- Entorno: Chromium, compilación aparte en 5190 y servidor en 3101 contra `reservas_prueba` (servidores detenidos y semilla recargada).
- **G5 correcto:**
  1. Sin empleados: "Todavía no hay empleados." y "Agregar empleado"; un solo encabezado y "Empleados" quinta en el menú y en el selector.
  2. Alta vacía e inválida: error en cada campo y foco en el primero.
  3. Correo registrado: 409 junto a "Correo", con foco ahí y lo escrito conservado.
  4. Dependencias de las casillas con la tecla Espacio, en los dos sentidos.
  5. Alta sin tocar las casillas: fila "Admin", activa y con los cuatro accesos; el foco vuelve a "Agregar empleado".
  6. Desactivar: cancelar no envía pedidos; al confirmar y al reactivar, la fila cambia sin recargar y el foco se conserva.
  7. Con nombre y correo largos, sin desborde ni textos cortados a 320, 360, 768, 1023, 1024 y 1400 px en los cinco temas, tampoco en la ventana. Botones y casillas de 44 px. Tab en el orden visual y `Esc` cierra.
- Durante el envío (demorado a propósito): un solo pedido, "Cancelar" y "Cerrar" no cierran, las casillas no cambian y una ventana cerrada por el navegador se reabre. `Esc` con el pedido en curso no se probó con teclado real.
- Error al cargar la lista con "Reintentar" y error al cambiar el estado: correctos.
- **G6 correcto:** la empleada desactivada intenta cargar un turno, queda en `/login` sin sesión y la reserva no se crea (0 en la base). Con la contraseña correcta ve "Tu cuenta está desactivada. Consulta con el dueño del negocio."; con una incorrecta, "Credenciales inválidas". Reactivada, ingresa y ve el panel.
- El registro del servidor no contiene las contraseñas usadas.
- Aceptado: el mensaje del teléfono con voseo ("Ingresá") es anterior y se comparte con el registro, el perfil y la reserva de invitado.
- Sin probar: Firefox, lector de pantalla y teléfono real.

## T6b: editar y eliminar empleados (2026-12-25)

Solo frontend. TDD estricto no aplica (es solo del backend, que no se tocó). Commit: `5c078cd`.

| Archivo | Cambio |
|---|---|
| `frontend/src/api/empleados.ts` | `editarEmpleado` (sin la clave `password` si está vacía) y `eliminarEmpleado` |
| `frontend/src/components/FormularioEmpleado.tsx` | Alta y edición en el mismo formulario: datos y accesos precargados, teléfono con el patrón del perfil, "Nueva contraseña" vacía sin `aria-required` y con la nota de D40, 409 junto a "Correo" y 404 de la edición delegado a la sección |
| `frontend/src/components/SeccionEmpleados.tsx` | "Editar", "Desactivar" o "Reactivar" y "Eliminar" en columna (separada, color de peligro, `aria-label` con el nombre), confirmación literal de ADM-068, anuncio en un `role="status"` permanente, foco en "Agregar empleado", recarga ante un 404 y ventana con `key` por empleado |
| `frontend/src/utils/telefono.ts`, `frontend/src/components/FormularioDatosPersonales.tsx` | `avisoDelTelefono` pasa a `telefono.ts`, sin cambios de texto, para que la usen los dos formularios |
| `frontend/src/types/index.ts` | Comentario de `DatosDeEmpleado`: sirve para el alta y la edición |

| Comprobación | Resultado |
|---|---|
| `npm run lint` | Código 0 |
| `npm run build` | Correcto, con el aviso de Vite por un fragmento de más de 500 kB (505,18 kB) |
| `npm run verificar:paleta` | Total 0 |
| `npm run verificar:contraste` | Todos los pares cumplen en 5 temas |
| `npm run verificar:temas` | 5 temas, 5 rutas fijas y 43 casos del script |
| Guion descartable de `api/empleados.ts` (directorio temporal de la sesión, Vite en modo SSR sin puertos, adaptador de axios simulado) | 3 de 3: `PUT` sin `password`, `PUT` con `password` y `DELETE` sin cuerpo |

Trabajo por unidad: prueba enfocada, el guion de `api/empleados.ts`; ejecución real en el navegador pendiente (G10, del orquestador); reversa: revertir los 6 archivos modificados, sin efecto en servidor ni datos.

Líneas: 290 (228 agregadas y 62 borradas, sin `openspec/`). Pasa de la estimación (130 a 200) y no del presupuesto de 400. Entrega: tramo de la cadena `stacked-to-main`.

Desvíos y decisiones de implementación:

- 404 con la ventana de edición abierta: la ventana se cierra, el mensaje del servidor queda en el aviso de la sección (`role="alert"`), se vuelve a pedir la lista y el foco va a "Agregar empleado", porque la fila y su botón "Editar" desaparecen. No queda tapado y lo escrito se descarta, porque la cuenta ya no existe.
- El 404 al eliminar, desactivar o reactivar sigue el mismo camino; en desactivar y reactivar se suma el movimiento del foco.
- El anuncio tras eliminar dice "Se eliminó la cuenta de <nombre>." y es solo para lectores de pantalla; a la vista, la fila sale y el foco queda en "Agregar empleado". El texto no está en las specs.
- Teléfono guardado en otro formato: campo vacío con "Teléfono actual: ..." y se conserva si no se escribe otro. Ausente o no válido: nota del perfil y, si se envía vacío, el servidor lo rechaza en "Teléfono".

Pendientes: G10 (11b.5) y commit `feat(frontend): editar y eliminar empleados` (11b.7). Sin verificar: navegador, anchos, cinco temas, teclado, foco, Firefox y lector de pantalla.

### Revisión y guion G10 de T6b (orquestador, 2026-12-25)

- Diff leído completo contra D40 y D41, sin correcciones. `lint`, `build`, `verificar:paleta`, `verificar:contraste` y `verificar:temas` repetidos: código 0.
- Entorno: Chromium, compilación aparte en 5190 y servidor en 3101 contra `reservas_prueba` (servidores detenidos y semilla recargada).
- **G10 correcto:**
  1. Editar a un activo y a un desactivado: datos y accesos precargados, "Nueva contraseña" vacía y con su nota; la fila cambia sin recargar. Sin contraseña, el `PUT` no lleva la clave y la anterior sigue sirviendo. Con una nueva, la anterior da 401, la nueva ingresa y la sesión abierta no se puede renovar. Correo en uso: mensaje junto a "Correo", fila sin cambios. Un teléfono guardado en otro formato se informa y se conserva.
  2. Eliminar: cancelar no envía pedidos; al aceptar, la fila sale, el foco va a "Agregar empleado", se anuncia y la cuenta ya no ingresa ("Credenciales inválidas").
  3. Cuenta eliminada por otra vía mientras se editaba, y otra al eliminarla: "Empleado no encontrado.", ventana cerrada, lista recargada y foco en "Agregar empleado".
  4. Una carga del eliminado conserva su nombre en la grilla, el detalle y el historial, sin correo ni teléfono.
  5. Con textos largos, sin desborde ni cortes a 320, 360, 768, 1024 y 1400 px en los cinco temas, tampoco en la ventana; las tres acciones miden 44 px de alto. Con teclado: orden de las acciones, Enter abre, `Esc` cierra y el foco vuelve a "Editar".
- `Esc` con teclado real durante el envío (pedido demorado 6 s): la ventana sigue abierta y se cierra al terminar. Cierra lo pendiente de T6a.
- Sin probar: Firefox, lector de pantalla y teléfono real.

## Fase 12: verificación final (2026-12-25, orquestador)

Sobre `5c078cd`, con la semilla recargada. CI en verde en ese commit.

| Comprobación | Resultado | Línea de base (0.4 y 0.5) |
|---|---|---|
| `tsc` | 0 | 0 |
| `unit`, con una base inalcanzable | 2090 de 2090 en 69 archivos | 1730 en 66 archivos |
| `db` | 962 de 962 en 50 archivos, sin omitidas | 753 (2483 en total, 106 archivos) |
| `lint`, `build` (sin `VITE_API_URL`) y los tres `verificar` | 0 | correctos |

- **12.2:** 97 archivos fuera de `openspec/` (8596 líneas agregadas y 825 borradas, más de la mitad en pruebas). Sin dependencias nuevas. Desvío: `errorHandler.ts` y `cuerpoInvalido.test.ts`, el arreglo aparte de `46fd8dd`.
- **12.3:** ninguna aparición. Las únicas coincidencias son cinco `expect.any(...)` de pruebas.

### 12.4: criterios de éxito

Repaso con `sdd-verify` y, después, los recorridos y el ensayo de abajo para lo que quedaba en parte.

| N.º | Criterio | Estado | Evidencia |
|---|---|---|---|
| 1 | Matriz de permisos y ruta sin clasificar | Cumple | `matrizDePermisos.test.ts` |
| 2 | Quitar un permiso rige en el pedido siguiente | Cumple | `empleadoOperacion.test.ts`, G9 |
| 3 | Restricciones de la base | Cumple | `migracionEmpleados.test.ts`, `migracionPermisos.test.ts` |
| 4 | Migraciones sin deriva y reversa utilizable | Cumple | Las anteriores, 1.9, 10b.7 y el ensayo de abajo. Deriva conocida: el valor `EMPLEADO` del enum |
| 5 | Desactivado o eliminado: 401 | Cumple | `empleadoDesactivado.test.ts`, `eliminacionEmpleado.test.ts`, `concurrenciaDesactivacion.test.ts`, G6, G10 |
| 6 | El mismo 404 para ajeno, eliminado e inexistente | Cumple | `edicionEmpleado.test.ts`, `empleadoDesactivado.test.ts`, `eliminacionEmpleado.test.ts` |
| 7 | Correo registrado: 409 sin guardar | Cumple | `empleados.test.ts`, `edicionEmpleado.test.ts`, `concurrenciaEmpleados.test.ts` |
| 8 | Edición de cada dato y de la contraseña | Cumple | `edicionEmpleado.test.ts`, G10 |
| 9 | Eliminar conserva reservas y libera el correo | Cumple | `eliminacionEmpleado.test.ts`, G10 |
| 10 | El empleado opera sin ningún 403 | Cumple | G3 y gestión de canchas de abajo. El reembolso llegó al servidor y respondió 503, sin Mercado Pago conectado |
| 11 | "Configuración" reúne lo anterior y recibe el retorno de Mercado Pago | Cumple | G1, G2, G7, G8. El retorno se simuló por dirección |
| 12 | Sin teléfono del personal ni correo del eliminado | Cumple | `telefonoDelPersonal.test.ts`, `respuestasListaBlanca.test.ts`, G3, G10 |
| 13 | El cliente y el invitado no cambian | Cumple | G4 y recorridos de abajo; ninguna de sus páginas cambió |
| 14 | Comprobaciones sin errores | Cumple | Tabla de arriba |
| 15 | Sin desborde, cinco temas y teclado | Cumple | G1, G5, G7, G8, G10 y medición de abajo, en Chromium |

**Escenarios:** 539 en las cinco delta specs: 145 nuevos, 102 con texto cambiado y 292 iguales. Los nuevos y cambiados se contrastaron por requisito con pruebas, guiones o código; los iguales no se revisaron uno por uno. Sin discrepancias entre specs y código en textos, códigos HTTP, permisos ni orden de secciones.

### Recorridos agregados en el navegador

- Con "Pago en el lugar": el invitado reserva y cancela desde su enlace; un cliente se registra, reserva y cancela desde "Mis reservas".
- Empleado con "Administrar canchas y horarios": crea una cancha, cambia su precio y sus horarios, la desactiva y la reactiva, sin ningún 403.
- El dueño cambia el tema y el empleado lo ve al recargar. En la página de otro negocio, el empleado ve el nombre y el tema de ese negocio, y la barra lo devuelve al suyo.
- "Datos del negocio", "Política de cobro" con la seña, "Mercado Pago" y "Tema" a 320, 360, 768 y 1400 px, y el panel del empleado a 320, 768 y 1400 px, en los cinco temas: sin desborde.

### Ensayo de la reversa completa con el código anterior

Base temporal copiada de la semilla, con un empleado y una cuenta eliminada, cada uno con un turno. La reversa en el orden inverso falla por `users_permisos_solo_empleado` y no cambia nada; en el orden correcto, termina. Con el backend de `8dacfd4` en ejecución: el dueño ingresa, el ex empleado recibe 401, la grilla conserva los dos nombres, las canchas, el historial, las métricas, la recaudación y la ocupación responden 200, el dueño carga un turno y un cliente se registra.

### 12.5: sin verificar

- Firefox, lector de pantalla y teléfono real.
- Con Mercado Pago real: conexión, desconexión y reembolso hechos por el dueño o por un empleado.
- La reversa parcial con el código anterior.
- Carreras de la eliminación con la renovación, el cambio de contraseña, el cambio de estado y un alta con el correo liberado: sin prueba.

### Pendientes de severidad baja

- `cambioContrasena.service.ts:31`: si la cuenta se elimina entre la autenticación y la lectura previa, respondería 400 por contraseña incorrecta y no 401 (deducido del código). La contraseña no cambia.
- "Ingresá" en los avisos del teléfono y de `PorcentajeSena.tsx`: voseo anterior al cambio.
- `CLAUDE.md`, el ADR 0002 y `openspec/config.yaml` todavía dan por pendiente el Mercado Pago por negocio, y `vision-general.md` describe pasos antiguos del webhook: anteriores a este cambio.

### 12.6: limpieza

Servidores propios detenidos, puertos libres, base temporal borrada, semilla recargada y guiones descartables eliminados. La base `reservas_sombra` del contenedor es de cambios anteriores: no se tocó.

## Fase 13: documentación (2026-12-25)

Hecha con `sdd-apply` y revisada contra las rutas, las migraciones, las reversas y `empleados.service.ts`. Además de lo pedido, `variables-entorno.md` pasa a llamar sección a "Mercado Pago".
