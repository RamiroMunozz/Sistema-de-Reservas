# Tareas: perfil-usuario (N.º 20)

Desglose de `proposal.md`, `design.md` (D1 a D21) y las delta specs de `autenticacion` (AUT-032 a AUT-038 nuevos; AUT-003, AUT-014, AUT-016 y AUT-027 modificados), `administracion` (ADM-057 modificado) y `negocios` (NEG-003 modificado). Base: `desarrollo` en `76f362f`. La fuente técnica es `design.md`: las tareas citan sus decisiones por número. Donde la propuesta difiere, rige el diseño.

Orden de aplicación, sin reordenar: T1a, T1b, T2a, T2b1, T2b2, T2c, T3a, T3b y T4. Un commit del usuario por tramo en `desarrollo`, sin PR. T2b y T3 se dividen en dos para respetar el presupuesto de 400 líneas.

TDD estricto en el backend: cada comportamiento tiene tarea RED (fallo observado y registrado), GREEN y REFACTOR. El frontend no tiene pruebas automáticas (`calidad-ci`, N.º 23): se verifica con lint, build, `verificar:paleta`, `verificar:contraste`, `verificar:temas` y los guiones G1 a G7. La matriz de amenazas del diseño no aplica. Sin migración.

## Review Workload Forecast

Líneas estimadas: altas más bajas, con pruebas, sin `openspec/`.

| Tramo | Contenido | Estimado | Riesgo contra 400 |
|---|---|---|---|
| T1a | Slug reservado, módulo y `GET` | 200-280 | Bajo |
| T1b | `PATCH` | 270-380 | Medio |
| T2a | Guarda del ingreso y revocación | 300-400 | Medio a alto |
| T2b1 | Servicio de cambio de contraseña | 230-330 | Medio |
| T2b2 | Pruebas de concurrencia | 100-170 | Bajo |
| T2c | DTO, límite y ruta `PUT` | 260-370 | Medio |
| T3a | Ruta, barra, copias y página de solo lectura | 180-260 | Bajo |
| T3b | Edición, sesión guardada y teléfono | 270-360 | Medio |
| T4 | Formulario de contraseña | 170-250 | Bajo |

| Campo | Valor |
|---|---|
| Líneas estimadas | Unas 1.980 a 2.800, más la documentación |
| Riesgo contra el presupuesto de 400 | Alto en el total; cada tramo se planifica por debajo de 400 |
| Margen de error | En este repositorio los tramos con base suelen superar lo estimado; los candidatos a pasar de 400 son T1b, T2a y T2c |
| PR encadenados recomendados | Sí, como commits secuenciales por tramo en `desarrollo`, sin PR |
| División sugerida | T1a, T1b, T2a, T2b1, T2b2, T2c, T3a, T3b, T4 (nueve commits de código), más documentación y archivo |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | No hay PR: un commit del usuario por tramo (se registra como stacked-to-main, práctica del proyecto) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

No se pide `size:exception`: la división en nueve tramos ya está decidida. Cada tramo se mide antes de su commit; si supera 400, se informa y se consulta al usuario.

### Suggested Work Units

No hay PR: cada unidad es un commit. La reversa es `git revert` en orden inverso, sin migración.

| Unidad | Objetivo | Commit sugerido | Prueba específica (desde `backend/` o `frontend/`) | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|---|
| T1a | Consulta del perfil y slug reservado | `feat(perfil): consultar el perfil propio y reservar la dirección perfil` | `npm run test:unit -- tests/rutasPerfil.test.ts tests/slugNegocio.test.ts tests/resolutorNegocio.test.ts` | N/A: la ruta se prueba con supertest y aún no hay interfaz | La dirección `perfil` vuelve a estar libre |
| T1b | Edición de datos por API | `feat(perfil): editar nombre, apellido y teléfono` | `npm run test:db -- tests/edicionPerfil.test.ts` | HTTP real contra `reservas_prueba` (2.8) | Los datos editados siguen siendo válidos |
| T2a | Guarda del ingreso y revocación | `fix(auth): impedir el ingreso con una contraseña ya cambiada` | `npm run test:db -- tests/guardaIngreso.test.ts` | Ingreso y renovación reales (3.10) | Solo después de revertir T2c y T2b |
| T2b1 | Servicio de cambio, sin ruta | `feat(perfil): cambiar la contraseña y cerrar las demás sesiones` | `npm run test:db -- tests/cambioContrasena.test.ts` | N/A: sin ruta expuesta | Después de T2c |
| T2b2 | Carreras deterministas | `test(perfil): cubrir las carreras del cambio de contraseña` | `npm run test:db -- tests/concurrenciaCambioContrasena.test.ts` | N/A: solo pruebas | Independiente |
| T2c | Ruta `PUT` con límite | `feat(perfil): exponer el cambio de contraseña con límite por usuario` | `npm run test:unit -- tests/rutasCambioContrasena.test.ts` | HTTP real contra `reservas_prueba` (6.9) | Primera del backend: alcanza con esta y T4 para retirar el cambio |
| T3a | Acceso a la página, solo lectura | `feat(frontend): acceder a Mi perfil desde la barra` | `npm run verificar:temas` | G1 y la parte de barra de G5 | Sin datos |
| T3b | Edición de datos personales | `feat(frontend): editar los datos personales del perfil` | `npm run build` | G2 a G5 | Sin datos |
| T4 | Formulario de contraseña | `feat(frontend): cambiar la contraseña desde el perfil` | `npm run build` | G6 y G7 | Sin datos |

### Orden y dependencias

- Todo es secuencial y con un solo escritor: fase 0, los nueve tramos en orden, verificación final, documentación y archivo.
- T1b depende de T1a; T2b1 de T2a; T2b2 de T2b1; T2c de T2a y T2b1; T3a de T1a; T3b de T3a y T1b; T4 de T3b y T2c.
- La ruta de contraseña se expone recién en T2c, cuando ya existen la guarda, la revocación y el límite.
- Archivos compartidos entre tramos: `backend/src/modules/perfil/` (T1a, T1b, T2b1, T2c), `backend/src/modules/auth/sesion.service.ts` (T1a, T2a), `frontend/src/pages/PerfilPage.tsx` y `frontend/src/api/perfil.ts` (T3a, T3b, T4).
- Paralelizable: solo las tareas 11.1 a 11.5 entre sí.

### Reglas que rigen las tareas

- Cero `any`; sin supresiones nuevas de lint ni de TypeScript; sin `setState` síncrono en el cuerpo de un `useEffect`; solo tokens del tema; textos, identificadores y comentarios nuevos en español neutro. Los mensajes de la API se copian literalmente de las specs.
- Fuera de alcance: lo que enumera la propuesta (correo, recuperación, borrado de cuenta, lista de sesiones, panel del súper admin y teléfono en el alta de dueño).
- Los commits los hace el usuario, en Conventional Commits en español y sin atribución a IA. Los agentes no publican.
- Las pruebas con base y los guiones usan solo la base descartable `reservas_prueba` (puerto 5434), nunca la de desarrollo.
- El resultado de cada tramo se registra en `apply-progress.md` del cambio: RED y GREEN observados, comandos, líneas, desvíos y lo no verificado.

### Comprobaciones de cierre

- **Backend** (desde `backend/`): `npx tsc --noEmit`, `npm run test:unit` y, con `DATABASE_URL` y `DATABASE_URL_PRUEBA` apuntando a `reservas_prueba` y la semilla recargada, `npm test` sin pruebas omitidas.
- **Frontend** (desde `frontend/`): `npm run lint`, `npm run build`, `npm run verificar:paleta`, `npm run verificar:contraste` y `npm run verificar:temas`.
- **Medición:** `git diff --numstat` más las líneas de los archivos sin seguimiento (`git ls-files --others --exclude-standard`), sin `openspec/`.
- **Entorno:** desde los agentes usar `npm.cmd` o los binarios de `node_modules/.bin`; si `prisma db seed` falla por el `PATH`, ejecutar la semilla con el binario `tsx`. Los guiones usan Chromium y servidores propios en puertos libres; no se tocan los del usuario.

### Trazabilidad de requisitos

| Requisito | Tareas |
|---|---|
| AUT-003 (sin hash en el perfil) | 1.1, 1.5, 2.3 |
| AUT-014 (ruta protegida) | 7.3, 7.9 |
| AUT-016 (excepción del cambio de contraseña) | 3.6, 3.7, 4.1, 4.3 |
| AUT-027 (pestañas y nombre guardado) | 8.3, 8.9 |
| AUT-032 (consulta del perfil) | 1.1, 1.3 a 1.6 |
| AUT-033 (edición) | 2.1 a 2.6, 2.8, 4.1 |
| AUT-034 (cambio de contraseña) | 3.6, 3.7, 4.1 a 4.3, 6.1 a 6.6, 6.9 |
| AUT-035 (cierre de sesiones y carreras) | 3.2 a 3.5, 4.1 a 4.3, 5.1 a 5.4, 6.7 |
| AUT-036 (límite por usuario) | 6.3 a 6.6 |
| AUT-037 (página, datos personales) | 7.2, 7.3, 8.1, 8.2, 8.4 a 8.11 |
| AUT-038 (formulario de contraseña) | 9.1 a 9.7 |
| ADM-057 (nombre como enlace) | 7.4, 7.5, 7.9, 7.10 |
| NEG-003 (slug reservado) | 0.6, 1.2, 1.7, 7.6 |

## Fase 0: preparación

- [x] 0.1 (usuario) Commitear la carpeta `openspec/changes/perfil-usuario/` y el cambio pendiente de `docs/producto/hoja-de-ruta.md`. Mensaje sugerido: `docs(openspec): planificar perfil-usuario con propuesta, specs, diseño y tareas`. Criterio de hecho: árbol limpio.
- [x] 0.2 Confirmar la rama `desarrollo` y la base `76f362f` más el commit de 0.1; anotar la línea de base en `openspec/changes/perfil-usuario/apply-progress.md`. Criterio de hecho: rama y commit registrados.
- [x] 0.3 Comprobar `reservas_prueba`: contenedor encendido, `npx prisma migrate deploy` sin pendientes y semilla recargada; anotar la cantidad de migraciones. Criterio de hecho: estado registrado.
- [x] 0.4 Línea de base del backend: `tsc`, `test:unit` y `npm test` con las dos variables y sin omitidas. Criterio de hecho: números anotados; todo fallo previo identificado por nombre.
- [x] 0.5 Línea de base del frontend: lint, build y los tres scripts `verificar`. Criterio de hecho: resultados anotados.
- [x] 0.6 Consulta previa del slug `perfil` (vigente y direcciones anteriores) en la base de desarrollo (propuesta, sección "Slug `perfil`"; NEG-003). Hecha el 2026-12-23: sin filas.
- [x] 0.7 Confirmar con Context7 el comportamiento de `keyGenerator` en `express-rate-limit` 8 (D11). Hecha el 2026-12-23, en la fase de diseño.

## Fase 1: T1a, slug reservado, módulo y `GET` (200-280 líneas)

Implementa D1, D2, D4 y la parte del backend de D19. Cubre AUT-032, AUT-003 y NEG-003.

- [x] 1.1 RED: crear `backend/tests/rutasPerfil.test.ts` (proyecto `unit`) para el `GET`: los tres roles, `phone` nulo y sin normalizar, 401 sin token, usuario borrado, identificador ajeno en la dirección, `select` sin `passwordHash` y forma exacta de la respuesta. Criterio de hecho: falla porque la ruta no existe (404) y el fallo queda registrado.
- [x] 1.2 RED: en `backend/tests/slugNegocio.test.ts` y `backend/tests/resolutorNegocio.test.ts` agregar `perfil` en el alta, en la edición del dueño y en el resolutor público (404 con el cuerpo de un slug inexistente). Criterio de hecho: fallan porque `perfil` todavía se acepta.
- [x] 1.3 Crear `backend/src/modules/auth/mensajes.ts` con `MENSAJE_SESION_INVALIDA` y usarlo en `backend/src/modules/auth/sesion.service.ts` en lugar de la constante privada (D4). Criterio de hecho: `rutasSesion` y `registroJugador` siguen en verde.
- [x] 1.4 GREEN: crear `backend/src/modules/perfil/perfil.service.ts` con `PerfilPropio`, `CAMPOS_DEL_PERFIL` y `obtener` (401 si no existe) (D2, D4). Criterio de hecho: sin desestructurar ni `omit`.
- [x] 1.5 GREEN: crear `backend/src/modules/perfil/perfil.controller.ts` (identificador desde el token) y `backend/src/modules/perfil/perfil.routes.ts` con `authenticate` en todo el router, sin `requireRole` (D1). Criterio de hecho: el controlador no lee parámetros ni consulta.
- [x] 1.6 GREEN: montar el router en `backend/src/app.ts` bajo api/v1/perfil (D1). Criterio de hecho: 1.1 en verde.
- [x] 1.7 GREEN: agregar `perfil` a los slugs reservados en `backend/src/modules/negocios/slug.ts` (D19). Criterio de hecho: 1.2 en verde.
- [x] 1.8 REFACTOR: limpiar código y pruebas con todo en verde. Criterio de hecho: sin duplicación nueva ni `any`.
- [x] 1.9 Comprobaciones de cierre del backend. Criterio de hecho: `tsc`, `test:unit` y `npm test` en verde, con números anotados frente a 0.4.
- [x] 1.10 Medir las líneas de T1a. Criterio de hecho: número anotado; si pasa de 400, consultado.
- [x] 1.11 (usuario) Commit: `feat(perfil): consultar el perfil propio y reservar la dirección perfil`.

## Fase 2: T1b, `PATCH` (270-380 líneas)

Implementa D2, D3 y D4. Cubre AUT-033 y AUT-003.

- [x] 2.1 RED: en `backend/tests/rutasPerfil.test.ts` agregar el `PATCH` con los escenarios de AUT-033: normalización, tabla de inválidos por campo con su `errors`, teléfono de 5 y 16 dígitos, tres roles sin teléfono, campos ajenos ignorados, sin cuerpo (400 y no 500), 401 sin token, `P2025` (401) y ninguna escritura ante un 400. Criterio de hecho: falla porque la ruta no existe.
- [x] 2.2 RED: crear `backend/tests/edicionPerfil.test.ts` (proyecto `db`) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`: guardado real, otra cuenta intacta, teléfono antiguo válido e inválido, sesiones y tokens sin cambios, reserva pasada con los datos nuevos y reserva de invitado sin cambios. Criterio de hecho: falla por la ruta ausente, sin pruebas omitidas.
- [x] 2.3 GREEN: exportar `nombreDeCuentaSchema` en `backend/src/modules/auth/auth.dto.ts` y crear `backend/src/modules/perfil/perfil.dto.ts` con `edicionPerfilSchema` (D3). Criterio de hecho: reglas reutilizadas, sin copias.
- [x] 2.4 GREEN: agregar `editar` en `backend/src/modules/perfil/perfil.service.ts`, con `data` campo por campo, el mismo `select` y `P2025` convertido en 401 (D2, D4). Criterio de hecho: no usa `traducirNoEncontrado`.
- [x] 2.5 GREEN: agregar `editar` en `backend/src/modules/perfil/perfil.controller.ts` (validar `req.body ?? {}`) y la ruta `PATCH` en `backend/src/modules/perfil/perfil.routes.ts` (D1, D3). Criterio de hecho: 2.1 y 2.2 en verde.
- [x] 2.6 REFACTOR: limpiar con las pruebas en verde. Criterio de hecho: sin `any`.
- [x] 2.7 Comprobaciones de cierre del backend. Criterio de hecho: todo en verde, sin omitidas.
- [x] 2.8 Con HTTP real contra `reservas_prueba`, ingresar, consultar, editar y volver a consultar el perfil. Criterio de hecho: respuestas registradas sin tokens ni contraseñas.
- [x] 2.9 Medir las líneas de T1b. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
  - Medido: 476 líneas (48 de producción y 428 de pruebas y su clasificación). Pasa de 400: falta la consulta al usuario antes de 2.10.
- [x] 2.10 (usuario) Commit: `feat(perfil): editar nombre, apellido y teléfono`.
  - Commit `7a75a7e`, comprobado con git. El usuario aceptó que T1b mida 476 líneas.

## Fase 3: T2a, guarda del ingreso y revocación (300-400 líneas)

Implementa D5 a D7 y D21. Cubre AUT-035, AUT-034 (token de la sesión) y AUT-016.

- [x] 3.1 Crear `backend/tests/ayudantes/retencionDeFilas.ts` con `retenerFila`, `esperarEnCola` y `enOrden` (D21). No mover el ayudante interno de `backend/tests/concurrenciaRenovacionSesion.test.ts` (read-only). Criterio de hecho: compila, sin esperas fijas y con vencimiento menor que los 5 s de `lock_timeout`.
- [x] 3.2 RED: crear `backend/tests/guardaIngreso.test.ts` (proyecto `db`) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`: la transacción que retiene la fila de `users` escribe otro hash y el ingreso que esperaba debe responder 401 sin sesión ni token; usuario borrado entre lecturas, 401. Criterio de hecho: falla porque hoy el ingreso crea la sesión, con el fallo registrado.
  - Sin verificar (diseño): que el `SELECT ... FOR NO KEY UPDATE` que esperó devuelva el hash nuevo con Prisma 5.22, y que `pg_blocking_pids` muestre la cola. Se comprueba aquí y en 3.4. Si el hash llega viejo: detenerse, leer el hash con una segunda sentencia dentro de `bloquearUsuario` después del bloqueo y registrar el desvío de D5. Si la cola no se ve: ajustar la consulta del ayudante (cadena de esperas por `pg_locks`) sin sustituirla por esperas fijas; si tampoco sirve, consultar.
  - Comprobado el 2026-12-23: la sentencia que esperó devuelve el hash nuevo y `pg_blocking_pids` muestra la cola, también con dos esperas encadenadas. No hizo falta el desvío de D5.
- [x] 3.3 RED: en `backend/tests/authRoles.test.ts` hacer que el `$queryRaw` simulado devuelva el hash del usuario simulado; en `backend/tests/rutasSesion.test.ts` simular `bloqueoUsuario.js`; agregar el caso de hash cambiado (401, `crearSesion` sin llamar, sin token de acceso). Criterio de hecho: el caso nuevo falla.
- [x] 3.4 GREEN: crear `backend/src/modules/auth/bloqueoUsuario.ts` con `bloquearUsuario` (D5) y usarla en `crearSesion` de `backend/src/modules/auth/sesion.service.ts`, sin cambiar firma ni comportamiento. Criterio de hecho: registro y sesiones sin regresiones.
- [x] 3.5 GREEN: aplicar la guarda en `backend/src/modules/auth/auth.service.ts`: comparar los hashes bajo el bloqueo y generar el token de acceso después de la transacción (D6). Criterio de hecho: 3.2 y 3.3 en verde.
- [x] 3.6 RED: en `backend/tests/guardaIngreso.test.ts` agregar `cerrarDemas`: token actual, rotado, rotado hace 5 minutos, invalidado, ajeno, desconocido, de sesión cerrada y vencida (`null` sin escribir), conteo de cerradas, otros usuarios intactos y tokens sin modificar. Criterio de hecho: falla porque el método no existe.
- [x] 3.7 GREEN: agregar `cerrarDemas` en `backend/src/modules/auth/sesion.service.ts` (D7). Criterio de hecho: 3.6 en verde.
- [x] 3.8 REFACTOR: limpiar con las pruebas en verde. Criterio de hecho: sin `any` ni modos de prueba en producción.
- [x] 3.9 Comprobaciones de cierre del backend. Criterio de hecho: todo en verde, con `guardaIngreso` ejecutada y no omitida.
- [x] 3.10 Con HTTP real contra `reservas_prueba`, comprobar registro, ingreso y renovación. Criterio de hecho: códigos 201, 200 y 200 registrados.
- [x] 3.11 Medir las líneas de T2a. Criterio de hecho: número anotado; si pasa de 400, informado y consultado antes del commit.
  - Medido: 518 líneas (71 de producción y 447 de pruebas, ayudante y clasificación). Pasa de 400: falta la consulta al usuario antes de 3.12.
- [x] 3.12 (usuario) Commit: `fix(auth): impedir el ingreso con una contraseña ya cambiada`.
  - Commit `d85ed34`, comprobado con git. El usuario aceptó que T2a mida 518 líneas.

## Fase 4: T2b1, servicio de cambio de contraseña (230-330 líneas)

Implementa D8 y D10, sin ruta. Cubre AUT-034 y AUT-035.

- [x] 4.1 RED: crear `backend/tests/cambioContrasena.test.ts` (proyecto `db`) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`; contra el servicio: cambio correcto, orden de los rechazos de D8 (pasos 2 a 8), 400 y nunca 401 ni 403, igualdad también con una contraseña antigua de más de 72 bytes, salida de una contraseña larga, tres roles con y sin teléfono, token ya rotado, demás sesiones cerradas y la actual viva, otros usuarios intactos, falla provocada tras revocar que deshace todo, usuario borrado y línea de log sin secretos. Criterio de hecho: falla porque el servicio no existe. Hashes preparados con 4 rondas; el escrito por el servicio se comprueba con 12.
- [x] 4.2 GREEN: crear `backend/src/modules/perfil/cambioContrasena.service.ts` con `CambioContrasenaService.cambiar` según la secuencia de D8 (bcrypt fuera de la transacción, errores lanzados dentro) y el orden de bloqueos de D9; recibe una interfaz con `passwordActual`, `passwordNueva` y `refreshToken`, compatible con el DTO de T2c. Criterio de hecho: casos de rechazo y de éxito de 4.1 en verde.
- [x] 4.3 GREEN: agregar en el mismo archivo la línea `[PERFIL]` con `console.info`, después de confirmar la transacción (D10). Criterio de hecho: 4.1 completa en verde; ninguna línea ante un rechazo.
- [x] 4.4 REFACTOR: limpiar con las pruebas en verde. Criterio de hecho: sin `any`.
- [x] 4.5 Comprobaciones de cierre del backend. Criterio de hecho: todo en verde, sin omitidas.
- [x] 4.6 Medir las líneas de T2b1. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
  - Medido: 425 líneas (67 de producción y 358 de pruebas y su clasificación). Pasa de 400: falta la consulta al usuario antes de 4.7.
- [x] 4.7 (usuario) Commit: `feat(perfil): cambiar la contraseña y cerrar las demás sesiones`.
  - Commit `572a6ce`, comprobado con git. El usuario commiteó el tramo con sus 425 líneas.

## Fase 5: T2b2, pruebas de concurrencia (100-170 líneas)

Implementa D9 y D21. Cubre AUT-035.

- [x] 5.1 Crear `backend/tests/concurrenciaCambioContrasena.test.ts` (proyecto `db`) con la tabla de carreras de D21, en los dos órdenes donde corresponde: ingreso contra cambio, dos cambios, renovación de otra sesión y de la actual, cierre de la actual; más ingreso, renovación y cambio a la vez sin error de bloqueo. Agregarlo en `backend/tests/clasificacion/archivosConBase.ts`. Criterio de hecho: usa `enOrden`, sin esperas fijas.
- [x] 5.2 RED: como el servicio ya existe, observar el fallo por mutación temporal en `backend/src/modules/perfil/cambioContrasena.service.ts` (quitar la relectura del hash del paso 7 y, aparte, el bloqueo del paso 6). Criterio de hecho: qué escenario falla con cada mutación queda registrado, también los que ninguna detecta.
  - Observado el 2026-12-23: sin la comparación del hash fallan los dos escenarios de dos cambios; sin el bloqueo fallan cuatro (detalle en `apply-progress.md`).
- [x] 5.3 GREEN: deshacer las mutaciones y correr el archivo tres veces seguidas. Criterio de hecho: `git diff` sin cambios en producción y tres ejecuciones en verde.
- [x] 5.4 REFACTOR y cierre del backend: limpiar las pruebas y ejecutar las comprobaciones. Criterio de hecho: todo en verde, sin omitidas. Si una carrera falla sin mutación, detenerse e informar: es un defecto de T2a o T2b1.
- [x] 5.5 Medir las líneas de T2b2. Criterio de hecho: número anotado.
  - Medido: 285 líneas (solo pruebas y su clasificación), sin código de producción. Supera la previsión de 100 a 170 y queda bajo 400.
- [x] 5.6 (usuario) Commit: `test(perfil): cubrir las carreras del cambio de contraseña`.
  - Commit `a063048`, comprobado con git.

## Fase 6: T2c, DTO, límite y ruta `PUT` (260-370 líneas)

Implementa D3, D11 y D12. Cubre AUT-034, AUT-035 (acceso residual) y AUT-036.

- [x] 6.1 RED: crear `backend/tests/rutasCambioContrasena.test.ts` (proyecto `unit`, `vi.resetModules()` y aplicación nueva por caso): cuerpo inválido y sin cuerpo con `errors` y sus mensajes, contraseña nueva débil o de más de 72 bytes, 204 sin cuerpo e identificador desde el token aunque el pedido envíe otro. Criterio de hecho: falla porque la ruta no existe.
- [x] 6.2 RED: en `backend/tests/cambioContrasena.test.ts` agregar por HTTP: ingreso con la anterior 401 y con la nueva 200, sesión actual que renueva, las demás 401, acceso residual con el token de acceso anterior y cuenta sin teléfono. Criterio de hecho: falla por la ruta ausente.
- [x] 6.3 RED: en `backend/tests/rutasCambioContrasena.test.ts` agregar el límite: 401 sin contar, 400 que cuentan, undécimo intento 429, otro usuario desde la misma IP, mismo usuario desde otra IP (`TRUST_PROXY=1`), 9 fallos más un éxito, independencia del límite de ingreso, y `GET`, `PATCH`, ingreso y renovación sin afectar. Criterio de hecho: falla porque no hay límite.
- [x] 6.4 GREEN: crear `backend/src/core/middlewares/limitadorCambioContrasena.ts` con las opciones de `limitadorAutenticacion` y el `keyGenerator` por usuario que lanza sin sesión (D11). Criterio de hecho: contador propio.
- [x] 6.5 GREEN: agregar `cambioContrasenaSchema` en `backend/src/modules/perfil/perfil.dto.ts` y `cambiarContrasena` en `backend/src/modules/perfil/perfil.controller.ts` (D3). Criterio de hecho: mensajes iguales a AUT-034.
- [x] 6.6 GREEN: agregar la ruta `PUT` para la contraseña en `backend/src/modules/perfil/perfil.routes.ts`, en orden autenticación, límite y controlador (D1, D11). Criterio de hecho: 6.1 a 6.3 en verde.
- [x] 6.7 REFACTOR: limpiar con las pruebas en verde. Criterio de hecho: sin `any`.
- [x] 6.8 Comprobaciones de cierre del backend. Criterio de hecho: todo en verde, sin omitidas.
- [x] 6.9 Con HTTP real contra `reservas_prueba`, cambiar la contraseña de una cuenta creada para la prueba: 204, ingreso anterior 401, nuevo 200 y línea de log. Criterio de hecho: resultados registrados sin contraseñas ni tokens.
- [x] 6.10 Medir las líneas de T2c. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
  - Medido: 445 líneas (55 de producción y 390 de pruebas). Pasa de 400: falta la consulta al usuario antes de 6.11.
- [x] 6.11 (usuario) Commit: `feat(perfil): exponer el cambio de contraseña con límite por usuario`.
  - Commit `f0a39cb`, comprobado con git. El usuario commiteó el tramo con sus 445 líneas.

## Fase 7: T3a, ruta, barra, copias y página de solo lectura (180-260 líneas)

Implementa D15 (carga), D18 y D19. Cubre AUT-014, AUT-037 (carga), ADM-057 y NEG-003.

- [x] 7.1 En `frontend/scripts/coherencia-temas.mjs` agregar la comprobación de las rutas fijas contra los slugs reservados del backend (`backend/src/modules/negocios/slug.ts` (read-only)) y los casos de la pantalla de perfil de D19 (jugador, dueño, `SUPER_ADMIN`, mayúsculas y caché con `perfil`). Criterio de hecho: `verificar:temas` falla antes de 7.3 y el fallo queda registrado.
  - RED del 2026-12-23: cuatro casos de `/perfil` fallan. La comprobación de slugs, probada quitando `perfil` del backend de forma temporal, también falla.
- [x] 7.2 Agregar el tipo `PerfilPropio` en `frontend/src/types/index.ts` y crear `frontend/src/api/perfil.ts` con `consultarPerfil` (D15). Criterio de hecho: sin `any`.
- [x] 7.3 Crear `frontend/src/pages/PerfilPage.tsx` de solo lectura (título "Mi perfil", carga, error "No se pudo cargar tu perfil.", `key` por usuario) y registrarla en `frontend/src/App.tsx` bajo `ProtectedRoute` sin rol; agregar `perfil` en `frontend/src/utils/negocioActual.ts` y en `rutasFijas` de `frontend/index.html` (D15, D19). Criterio de hecho: `verificar:temas` en verde.
- [x] 7.4 En `frontend/src/utils/opcionesNavegacion.ts` agregar la opción de usuario a `SUPER_ADMIN` (D18). Criterio de hecho: orden de ADM-057.
- [x] 7.5 En `frontend/src/components/Navbar.tsx` convertir el nombre en enlace, en línea y en el menú, con las clases de D18 y `title` con el nombre completo. Criterio de hecho: el menú se cierra al elegirlo.
- [x] 7.6 Comprobaciones de cierre del frontend, más `test:unit` del backend. Criterio de hecho: todo en verde.
- [x] 7.7 Preparar en `reservas_prueba` las cuentas de los tres roles y levantar servidores propios. Criterio de hecho: puertos anotados.
- [x] 7.8 Recargar la página de perfil con la dirección directa y comprobar el tema y el nombre de la barra sin destello. Criterio de hecho: resultado registrado.
- [x] 7.9 Guion G1 (orquestador): los tres roles llegan al perfil desde la barra (768 y 1280 px) y el menú (360 px), con puntero y teclado; visitante a login y vuelta; el menú se cierra (AUT-014, ADM-057). Criterio de hecho: cada punto correcto o con su defecto corregido.
- [x] 7.10 Guion G5, parte de la barra (orquestador): nombre largo de dueño y de `SUPER_ADMIN` a 320, 360, 768 y 1280 px en los cinco temas, sin desplazamiento horizontal. Criterio de hecho: medidas registradas.
  - Sin verificar (diseño): el ancho a 768 px con el enlace, en especial para `SUPER_ADMIN`. Si desborda: ajustar el ancho máximo del nombre en `frontend/src/components/Navbar.tsx` sin ocultar el enlace y repetir G1 y 7.10.
- [x] 7.11 Medir las líneas de T3a. Criterio de hecho: número anotado; si pasa de 400, consultado.
  - Medido: 157 líneas en `frontend/`.
- [x] 7.12 (usuario) Commit: `feat(frontend): acceder a Mi perfil desde la barra`.
  - Commit `60a568f`, comprobado con git.

## Fase 8: T3b, edición, sesión guardada y teléfono (270-360 líneas)

Implementa D13, D15 a D17. Cubre AUT-027 y AUT-037.

- [x] 8.1 En `frontend/src/utils/telefono.ts` agregar `TelefonoGuardado`, `clasificarTelefono` y `telefonoAEnviar`, con el comentario que nombra `backend/src/core/validacion/telefono.ts` (read-only) (D16). Comprobarlas con un guion descartable fuera del repositorio. Criterio de hecho: las cuatro filas de D16 y el campo vaciado dan lo esperado.
  - Guion descartable: RED 0 de 20; GREEN 20 de 20.
- [x] 8.2 En `frontend/src/utils/mensajeDeError.ts` agregar `camposConError` (D17). Criterio de hecho: devuelve los `field` de `errors` y lista vacía en otro caso.
  - Guion descartable: RED 0 de 6; GREEN 6 de 6.
- [x] 8.3 En `frontend/src/api/sesion.ts` hacer genérica `conCandado` y agregar `actualizarNombreGuardado` (D13). Criterio de hecho: no escribe tokens, ni sin sesión, ni con otra cuenta; nunca rechaza.
  - Guion descartable con `localStorage` y candado simulados: RED 0 de 9; GREEN 9 de 9. `npm run build` compila la versión genérica sin tipos añadidos.
  - Sin verificar (diseño): los tipos de `conCandado` genérica. Se comprueban con `npm run build`. Si no compila: tipar de forma explícita el resultado de `locks.request`, sin `any` ni supresiones; si no es posible, consultar.
- [x] 8.4 Agregar `editarPerfil` en `frontend/src/api/perfil.ts` (D15). Criterio de hecho: envía siempre los tres campos.
  - El tipo `CambiosDePerfil` exige los tres campos; build en verde.
- [x] 8.5 Crear `frontend/src/components/FormularioDatosPersonales.tsx`: correo de solo lectura, campos con su autocompletado, teléfono con prefijo y avisos, validación previa, comprobación del usuario vigente, "Guardando...", "Datos guardados." y actualización del nombre (D13, D15, D16). Criterio de hecho: textos iguales a AUT-037; sin efectos para inicializar.
  - Textos, autocompletado y avisos de teléfono observados con renderizado en el servidor (5 de 5). El envío se observa en G2 a G4.
- [x] 8.6 En el mismo componente, aplicar el foco y los anuncios de D17 (`role="alert"`, `role="status"`, `aria-invalid`, `aria-describedby`, `aria-required`, `readOnly` durante el envío). Criterio de hecho: repetir un error vuelve a mover el foco.
  - Implementado. Sin marcar: el foco al repetir un error se observa en G2 y G3.
- [x] 8.7 En `frontend/src/pages/PerfilPage.tsx` reemplazar la vista de solo lectura por la sección "Datos personales" (D15). Criterio de hecho: sin formulario durante la carga ni ante el error.
  - Observado sin formulario durante la carga (renderizado en el servidor). El estado de error se observa en G2.
- [x] 8.8 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde.
  - `lint`, `build`, `verificar:paleta` (0), `verificar:contraste` y `verificar:temas` (39 casos) correctos; `backend/` sin cambios.
- [x] 8.9 Guiones G2 y G4 (orquestador): envío único con doble clic, barra sin recargar, tokens sin cambios, error de un campo, sin red y carga fallida; dos pestañas, renovación demorada, cierre durante el guardado, ingreso de otra cuenta y token vencido con una sola renovación (AUT-027, AUT-037). Criterio de hecho: cada punto registrado.
  - Sin verificar (diseño): el foco del botón tras deshabilitarse y habilitarse (G2). Si se pierde, devolverlo al botón con una referencia en `frontend/src/components/FormularioDatosPersonales.tsx` y repetir G2.
- [x] 8.10 Guion G3 (orquestador): los cinco valores de teléfono de D21, cargados con SQL en `reservas_prueba`; vacío, 8 dígitos y campo precargado vaciado; foco y pedidos enviados. Criterio de hecho: cada caso registrado con el valor enviado.
- [x] 8.11 Guion G5 completo (orquestador): 320, 360, 768 y 1280 px en los cinco temas, nombre largo, solo teclado y árbol de accesibilidad. Criterio de hecho: sin desplazamiento horizontal; capturas fuera del repositorio.
- [x] 8.12 Medir las líneas de T3b. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
  - Medido: 378 líneas en `frontend/`; no requiere consulta.
- [x] 8.13 (usuario) Commit: `feat(frontend): editar los datos personales del perfil`.
  - Commit `fa18164`, comprobado con git.

## Fase 9: T4, formulario de contraseña (170-250 líneas)

Implementa D14 y D20. Cubre AUT-038.

- [x] 9.1 Agregar `cambiarContrasena` en `frontend/src/api/perfil.ts`, sin tocar `frontend/src/api/axios.ts` (read-only) (D14). Criterio de hecho: envía las dos contraseñas y el token de refresco.
  - Envío observado con un guion descartable: `PUT /perfil/contrasena` con las dos contraseñas y el token de refresco; `axios.ts` sin cambios.
- [x] 9.2 Crear `frontend/src/components/FormularioContrasena.tsx`: tres campos con su autocompletado, confirmación antes de enviar, lectura de `consultarSesion()` al enviar, comprobación del usuario vigente, "Cambiando..." y éxito que vacía los campos sin tocar la sesión (D14, D20). Criterio de hecho: las contraseñas viven solo en el estado del componente.
  - Guion descartable sobre el componente real con dobles de los hooks (11 de 11). El comportamiento en el navegador queda para G6 y G7.
- [x] 9.3 En el mismo componente, agregar la función pura `campoDelCambio`, el destino del foco de la tabla de D20 y los anuncios de D17. Criterio de hecho: cada fila de la tabla implementada.
  - `campoDelCambio` en `frontend/src/utils/campoDelCambio.ts`: 12 de 12. La fila de la confirmación y el foco de cada fila, en el guion del componente. El foco y los anuncios en el navegador quedan para G6.
- [x] 9.4 En `frontend/src/pages/PerfilPage.tsx` agregar la sección "Contraseña", independiente de la carga del perfil y con la misma clave por usuario (D15). Criterio de hecho: disponible aunque falle la carga.
  - Guion descartable con la carga fallida: aviso, sin formulario de datos y "Contraseña" presente con la clave del usuario. En el navegador queda para G7.
- [x] 9.5 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde.
  - `lint`, `build`, `verificar:paleta` (0), `verificar:contraste` y `verificar:temas` (39 casos) correctos; `git diff` de `backend` y `axios.ts` vacío.
- [x] 9.6 Guion G6 (orquestador): cambio correcto con otra sesión abierta que se cierra, confirmación distinta, actual incorrecta sin renovación, débil, igual, límite de intentos y foco en cada caso. Criterio de hecho: cada punto registrado.
- [x] 9.7 Guion G7 (orquestador): token de acceso vencido con una sola renovación y sesión viva, datos personales sin guardar que se conservan, carga fallida con "Contraseña" disponible, almacenamiento sin contraseñas y G5 repetido con las dos secciones. Criterio de hecho: cada punto registrado.
- [x] 9.8 Medir las líneas de T4. Criterio de hecho: número anotado; si pasa de 400, consultado.
  - Medido: 264 líneas en `frontend/` (57 en archivos existentes y 207 en nuevos); no requiere consulta.
- [x] 9.9 (usuario) Commit: `feat(frontend): cambiar la contraseña desde el perfil`.
  - Commit `fecbca2`, comprobado con git. Después, `cb514b0` ("Mi Perfil" como botón fijo de la barra).

## Fase 10: verificación final

- [x] 10.1 Con el árbol limpio y la semilla recargada, correr las comprobaciones de cierre completas de backend y frontend. Criterio de hecho: todo en verde y sin omitidas, con los números anotados frente a 0.4 y 0.5.
  - 2483 de 2483 sin omitidas (`unit` 1730 en 66 archivos y `db` 753 en 40, corridos por proyecto) frente a 2353 de la línea de base; `tsc`, lint, build y los tres `verificar:*` correctos, sobre `cb514b0`.
- [x] 10.2 Revisar el alcance con `git diff --stat 76f362f..HEAD`. Criterio de hecho: solo archivos previstos en el diseño; sin migraciones, sin cambios de esquema ni dependencias nuevas; cada desvío explicado.
  - 50 archivos, todos del cambio; sin diferencias en `backend/prisma`, `package*.json` ni `axios.ts`. Desvío: `Navbar.tsx` con el botón "Mi Perfil", a pedido del usuario (D18).
- [x] 10.3 Buscar en las líneas agregadas `any`, `eslint-disable`, `@ts-ignore` y `@ts-expect-error`. Criterio de hecho: ninguna aparición nueva.
  - Ninguna aparición; la única coincidencia de `any` es `expect.any(String)` en una prueba.
- [x] 10.4 Repasar los 15 criterios de éxito de `openspec/changes/perfil-usuario/proposal.md` (read-only) y los escenarios de las tres delta specs, cada uno con su evidencia (prueba, guion o comando). Criterio de hecho: tabla en `openspec/changes/perfil-usuario/apply-progress.md`.
  - Tabla en `apply-progress.md`: criterios 14 con evidencia y 1 parcial (el 15, pendiente de 10.1); escenarios 99 con evidencia, 6 parciales y 1 sin evidencia, de 106.
- [x] 10.5 Registrar lo no verificado: Firefox, lector de pantalla y teléfono real (quedan para el usuario) y los riesgos residuales del diseño. Criterio de hecho: lista anotada.
  - Lista anotada en `apply-progress.md`.
- [x] 10.6 Limpiar: recargar la semilla de `reservas_prueba`, devolver los temas de prueba a `oscuro`, detener los procesos propios, borrar los guiones descartables y recompilar el frontend sin `VITE_API_URL`. Criterio de hecho: puertos propios libres y árbol sin archivos sueltos.
  - Semilla recargada (tema `oscuro`, sin cuentas de guion), puertos propios libres, `dist` sin la dirección de prueba. Los guiones descartables están fuera del repositorio.
- [x] 10.7 (usuario) Publicar `desarrollo` y confirmar la CI en verde. Criterio de hecho: ejecución en verde anotada.
  - CI en verde en `cb514b0`.

## Fase 11: documentación

- [x] 11.1 En `docs/producto/hoja-de-ruta.md` registrar que el correo se muestra y no se edita (se reconsidera en el N.º 22) y anotar en el N.º 21 el desfase del teléfono en el alta de dueño (opcional y sin validar). Criterio de hecho: ambas anotaciones.
  - Anotados el correo (decisión y N.º 22) y el teléfono del alta de dueño (N.º 21).
- [x] 11.2 En `docs/producto/glosario.md` agregar o actualizar los términos del cambio (perfil propio, sesión conservada, acceso residual). Criterio de hecho: acordes con AUT-032 a AUT-036.
  - Agregados "Perfil propio", "Sesión conservada" y "Acceso residual"; "Sesión" actualizada.
- [x] 11.3 En `docs/arquitectura/vision-general.md` agregar el módulo `perfil`, sus tres endpoints y la ruta del frontend. Criterio de hecho: rutas al día.
  - Módulo `perfil`, tres endpoints, limitador y ruta `/perfil`.
- [x] 11.4 En `.claude/skills/dominio-reservas/SKILL.md` documentar la tabla de bloqueos de D9 con el cambio de contraseña, la guarda del ingreso, el límite por usuario y el mapa de módulos; frontmatter intacto. Criterio de hecho: sección agregada.
  - Sección "Perfil y cambio de contraseña", bloqueos y mapa de módulos; frontmatter intacto.
- [x] 11.5 En `docs/operacion/despliegue.md` documentar la consulta de solo lectura del slug `perfil` que se ejecuta en cada base antes de desplegar (detenerse si devuelve filas) y el orden de reversa. Criterio de hecho: consulta y pasos incluidos.
  - Consulta previa, orden de reversa y límite en memoria; pasos no ejecutados.
- [x] 11.6 (usuario) Commit: `docs: documentar el perfil de usuario`.
  - Commit `1cfc625`, comprobado con git (igual a `origin/desarrollo`).

## Fase 12: archivo (las ejecuta `sdd-archive`)

- [x] 12.1 Fusionar la delta en `openspec/specs/autenticacion/spec.md` con el puente de formato de los archivos anteriores: agregar AUT-032 a AUT-038 y reemplazar AUT-003, 014, 016, 027 y 031. Criterio de hecho: 38 requisitos, sin identificadores duplicados ni faltantes.
  - `autenticacion`: de 31 a 38 requisitos, en orden y sin duplicados; los 26 no tocados, idénticos a `HEAD`.
- [x] 12.2 Reemplazar ADM-057 en `openspec/specs/administracion/spec.md` y NEG-003 en `openspec/specs/negocios/spec.md`. Criterio de hecho: mismas cantidades de requisitos que antes y el resto sin cambios.
  - `administracion` sigue en 65 requisitos y `negocios` en 34; solo cambian ADM-057 y NEG-003.
- [x] 12.3 Marcar el N.º 20 como `hecho` en `docs/producto/hoja-de-ruta.md`, escribir `openspec/changes/perfil-usuario/archive-report.md` con los pendientes y mover la carpeta a `openspec/changes/archive/`. Criterio de hecho: informe completo y casillas al día.
  - N.º 20 `hecho`, `archive-report.md` escrito y carpeta movida con `git mv`; `diff -r` contra la copia previa, vacío.
- [ ] 12.4 (usuario) Commit: `docs(openspec): archivar perfil-usuario y fusionar sus specs`.
