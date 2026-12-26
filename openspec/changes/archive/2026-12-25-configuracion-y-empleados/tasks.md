# Tareas: configuracion-y-empleados (N.º 21)

Desglose de `proposal.md`, `design.md` (D1 a D41) y las delta specs de `autenticacion`, `negocios`, `administracion`, `reservas` y `canchas`. Base: `desarrollo` en `f811279` hasta T5a y en `e6c5f56` desde T5b1. La fuente técnica es `design.md`: las tareas citan sus decisiones por número. Donde la propuesta difiere, rige el diseño.

Orden de aplicación, sin reordenar: T1, T2a, T2b, T3a, T3b1, T3b2, T4a, T4b, T4c, T4d, T5a (cerrados), T5b1, migración de la base de desarrollo (fase 10c), T5b2, T5c1, T5c2, T5c3, T5d1, T5d2, T6a y T6b. Un commit del usuario por tramo en `desarrollo`, sin PR.

**No integrar en `main` hasta cerrar T5d2.** El cierre de sesión (`/cerrar-sesion`) integra `desarrollo` en `main`: si se cierra una sesión entre T1 y T5d2, hay que omitir esa integración.

TDD estricto en el backend: cada comportamiento tiene tarea RED (fallo observado y registrado), GREEN y REFACTOR. El frontend no tiene ejecutor de pruebas (`calidad-ci`): se verifica con lint, build, `verificar:paleta`, `verificar:contraste`, `verificar:temas` y los guiones G0 a G10.

## Review Workload Forecast

Líneas agregadas más borradas, con pruebas, sin `openspec/`. La mudanza de código cuenta dos veces.

Tramos cerrados, medidos: T1 452, T2a 356, T2b 614, T3a 481, T3b1 515, T3b2 603, T4a 358, T4b 403, T4c 514, T4d 189 y T5a 440 (4.925 en total). Lo que falta:

| Tramo | Contenido | Estimado | Riesgo contra 400 |
|---|---|---|---|
| T5b1 | Migración de accesos y eliminación, con reversa | 270-350 | Medio |
| T5b2 | Permisos en las rutas | 330-430 | Alto |
| T5c1 | Alta, listado y perfil con accesos | 260-340 | Medio |
| T5c2 | Edición de la cuenta | 400-500 | Alto |
| T5c3 | Eliminación de la cuenta | 400-500 | Alto |
| T5d1 | Rol, rutas y tema del empleado | 170-230 | Bajo |
| T5d2 | Panel según los accesos | 330-430 | Alto |
| T6a | "Empleados": lista, alta y estado | 450-560 | Alto |
| T6b | "Empleados": editar y eliminar | 130-200 | Bajo |

| Campo | Valor |
|---|---|
| Líneas estimadas | 2.740 a 3.540 pendientes (7.665 a 8.465 en todo el cambio), más la documentación |
| Riesgo contra el presupuesto de 400 | Alto; T5b2, T5c2, T5c3, T5d2 y T6a pueden pasarlo |
| Margen de error | Los tramos con base de este repositorio suelen superar lo estimado (T2b: 614 contra 150-210) |
| PR encadenados recomendados | Sí, como commits secuenciales por tramo en `desarrollo`, sin PR |
| División sugerida | T5b1, T5b2, T5c1, T5c2, T5c3, T5d1, T5d2, T6a y T6b (nueve commits de código), más documentación y archivo |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | No hay PR: un commit del usuario por tramo (se registra como stacked-to-main, práctica del proyecto) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

No se pide `size:exception` por adelantado. Cada tramo se mide antes de su commit; si supera 400, se informa y se consulta al usuario antes del commit. **Nunca se recortan pruebas para entrar en el presupuesto.**

### Suggested Work Units

No hay PR: cada unidad es un commit. Las pruebas con base llevan las dos variables de "Comandos".

| Unidad | Objetivo | Commit sugerido | Prueba específica (desde `backend/` o `frontend/`) | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|---|
| T1 | Rol `EMPLEADO` y cuenta activa en base y token | `feat(empleados): agregar el rol de empleado y la cuenta activa` | `npm run test:db -- tests/migracionEmpleados.test.ts` | Migración desde cero, sin deriva y reversa en base temporal | Script de reversa; el valor del enum queda |
| T2a | Permisos por ruta | `feat(permisos): abrir la operación diaria al empleado` | `npm run test:unit -- tests/matrizDePermisos.test.ts` | N/A: la matriz usa supertest sobre la aplicación | Solo código |
| T2b | Operación y aislamiento con base | `test(permisos): cubrir la operación del empleado en su negocio` | `npm run test:db -- tests/empleadoOperacion.test.ts` | N/A: solo pruebas | Independiente |
| T3a | Alta y listado de empleados | `feat(empleados): crear y listar empleados del negocio` | `npm run test:db -- tests/empleados.test.ts` | HTTP real contra `reservas_prueba` (5.10) | Las cuentas creadas quedan sin pantalla |
| T3b1 | Cuenta inactiva sin acceso | `feat(auth): rechazar a un empleado desactivado` | `npm run test:db -- tests/empleadoDesactivado.test.ts` | N/A: sin ruta para desactivar | Después de T3b2 |
| T3b2 | Desactivar y reactivar | `feat(empleados): desactivar y reactivar con cierre de sesiones` | `npm run test:db -- tests/concurrenciaDesactivacion.test.ts` | HTTP real contra `reservas_prueba` (7.10) | Primero en revertirse dentro de T3 |
| T4a | Seña junto a la política de cobro | `refactor(frontend): mover la seña a la política de cobro` | `npm run build` | G0 | Sin datos |
| T4b | Pestaña "Configuración" | `feat(frontend): reunir la configuración en una pestaña` | `npm run build` | G1 y G2 | Sin datos |
| T4c | Pie común y secciones existentes | `feat(frontend): ordenar los formularios de Configuración` | `npm run build` | G7 | Sin datos |
| T4d | Tema con vista previa | `feat(frontend): elegir el tema con vista previa` | `npm run build` | G8 | Sin datos |
| T5a | Teléfono de las cargas del personal (cerrado) | `fix(reservas): ocultar el teléfono de las cargas del personal` | `npm run test:db -- tests/telefonoDelPersonal.test.ts` | N/A: supertest sobre la aplicación | Solo código |
| T5b1 | Accesos y eliminación en la base | `feat(empleados): agregar los accesos y la marca de cuenta eliminada` | `npm run test:db -- tests/migracionPermisos.test.ts` | Migración desde cero, sin deriva y reversas en base temporal (10b.7) | Script de reversa de D28 |
| T5b2 | Acceso por ruta | `feat(permisos): exigir el acceso de cada ruta al empleado` | `npm run test:unit -- tests/matrizDePermisos.test.ts` | `empleadoOperacion.test.ts` con base | Solo código; devuelve el acceso operativo completo |
| T5c1 | Alta, listado y perfil con accesos | `feat(empleados): asignar accesos en el alta y mostrarlos en el perfil` | `npm run test:unit -- tests/esquemasEmpleados.test.ts` | N/A: supertest sobre la aplicación | Solo código |
| T5c2 | Edición | `feat(empleados): editar la cuenta de un empleado` | `npm run test:db -- tests/edicionEmpleado.test.ts` | HTTP real contra `reservas_prueba` (10f.9) | Solo código |
| T5c3 | Eliminación | `feat(empleados): eliminar la cuenta de un empleado` | `npm run test:db -- tests/eliminacionEmpleado.test.ts` | HTTP real contra `reservas_prueba` (10g.9) | Código; lo eliminado no se recupera |
| T5d1 | Rol, rutas y tema | `feat(frontend): reconocer la cuenta de empleado` | `npm run verificar:temas` | G4 | Sin datos |
| T5d2 | Panel según los accesos | `feat(frontend): mostrar el panel según los accesos` | `npm run build` | G3 y G9 | Sin datos |
| T6a | Lista, alta y estado | `feat(frontend): gestionar empleados desde Configuración` | `npm run build` | G5 y G6 | Sin datos |
| T6b | Editar y eliminar | `feat(frontend): editar y eliminar empleados` | `npm run build` | G10 | Sin datos |

### Orden y dependencias

- Todo es secuencial y con un solo escritor. T2b depende de T2a; T3a de T1 y T2a; T3b1 de T3a; T3b2 de T3b1; T4b de T4a; T4c de T4b; T4d de T4c. T5b1 depende de T5a; T5b2 de T5b1; T5c1 de T5b2; T5c2 de T5c1; T5c3 de T5c2; T5d1 de T5c3; T5d2 de T5d1; T6a de T5d2; T6b de T6a.
- T3b1 va antes que T3b2 para que no exista una desactivación sin sus protecciones, y T5b2 antes que las pantallas.
- La fase 2 (hecha) y la fase 10c (base de desarrollo) no bloquean las pruebas, que van contra `reservas_prueba`. Desde que T5b1 regenera el cliente de Prisma y hasta la fase 10c, el backend de desarrollo falla.
- Archivos compartidos pendientes: `backend/src/modules/admin/admin.routes.ts` (T5b2, T5c2, T5c3), `backend/tests/matrizDePermisos.test.ts` (T5b2, T5c2, T5c3), `backend/src/modules/empleados/` (T5c1 a T5c3), `backend/src/modules/perfil/perfil.service.ts` (T5c1, T5c3), `frontend/src/types/index.ts` (T5d1, T5d2, T6a), `frontend/src/pages/AdminDashboard.tsx` (T5d2), `frontend/src/components/SeccionEmpleados.tsx` y `FormularioEmpleado.tsx` (T6a, T6b).
- Paralelizable: solo las tareas de la fase 13 entre sí.

### Reglas que rigen las tareas

- Cero `any`; sin supresiones nuevas de lint ni de TypeScript; sin `setState` síncrono en el cuerpo de un `useEffect`; solo tokens del tema; textos, identificadores y comentarios nuevos en español neutro. Los mensajes de la API se copian literalmente de las specs. Finales de línea LF.
- Todo dato se filtra por el negocio del token; un recurso ajeno responde igual que uno inexistente.
- Fuera de alcance: accesos distintos de las seis casillas o a "Configuración", historial de acciones, que el empleado recupere solo una contraseña olvidada, recuperar una cuenta eliminada, pantalla de plataforma, desactivar, editar o eliminar dueños o clientes y tope de cargas manuales.
- Los commits los hace el usuario, en Conventional Commits en español y sin atribución a IA. Los agentes no commitean ni publican.
- Las pruebas con base y los guiones usan solo la base descartable `reservas_prueba` (puerto 5434), nunca la de desarrollo.
- El resultado de cada tramo se registra en `apply-progress.md` del cambio: RED y GREEN observados, comandos, líneas, desvíos y lo no verificado.

### Comandos

Backend, desde `backend/`. Toda corrida con base define las dos variables y recarga la semilla antes. Con solo `DATABASE_URL`, `npm test` omite pruebas y parece verde sin serlo.

```bash
export DATABASE_URL="postgresql://prueba:prueba@localhost:5434/reservas_prueba"
export DATABASE_URL_PRUEBA="postgresql://prueba:prueba@localhost:5434/reservas_prueba"
npx prisma migrate deploy
npx prisma db seed
npm test
npm run test:db -- tests/<archivo>.test.ts
npm run test:unit -- tests/<archivo>.test.ts
npx tsc --noEmit
```

Frontend, desde `frontend/`:

```bash
npm run lint
npm run build
npm run verificar:paleta
npm run verificar:contraste
npm run verificar:temas
```

- **Entorno:** desde los agentes usar `npm.cmd`, `npx.cmd` y `docker.exe` o los binarios de `node_modules/.bin`; si `prisma db seed` falla por el `PATH`, ejecutar la semilla con el binario `tsx`.
- **Cierre de backend:** `tsc`, `test:unit` y `test:db` completos (o `npm test`), sin pruebas omitidas.
- **Cierre de frontend:** los cinco comandos.
- **Medición:** `git diff --numstat` más las líneas de los archivos sin seguimiento (`git ls-files --others --exclude-standard`), sin `openspec/`.
- **Guiones:** Chromium y servidores propios en puertos libres; no se tocan los del usuario.

### Amenazas del diseño y su prueba RED

| Amenaza | Comportamiento seguro | Tarea RED |
|---|---|---|
| Ruta del dueño accesible al empleado | 403 y la matriz falla ante una ruta sin clasificar | 3.1 |
| Token vigente de un desactivado | 401 en toda ruta con sesión | 6.1, 6.2 |
| Caída de la base que deja pasar | 500, sin continuar | 6.1 |
| Dueño que gestiona cuentas ajenas o la propia | Mismo 404, sin cambios | 7.1 |
| Escalada por el cuerpo (`role`, `negocioId`) | Se descartan y el servicio los fija | 5.1 |
| Sesión creada a la vez que la desactivación | No queda sesión que permita renovar | 7.3 |
| Averiguar si una cuenta está desactivada | Solo con la contraseña correcta | 6.1 |
| Averiguar correos con el alta o la edición | Aceptada por el diseño | N/A |
| Ruta sin permiso o con el equivocado | 403; la matriz lo detecta | 10d.1 |
| Empleado que se da permisos a sí mismo | Rutas de empleados solo del dueño; `PATCH /perfil` ignora `permisos` | 10e.2, 10f.1 |
| Permiso revocado que sigue sirviendo | Se lee en cada pedido | 10d.2 |
| Editar o eliminar una cuenta ajena | Mismo 404, sin cambios | 10f.1, 10g.1 |
| Cuenta eliminada que revive | Ninguna operación la alcanza y el perfil exige cuenta activa | 10f.1, 10g.3 |
| Datos personales en el log | Solo identificadores y nombres de campos | 10f.1, 10g.1 |
| Confiar en la pantalla para negar | El servidor decide | 10d.2 |

## Fase 0: preparación

- [x] 0.1 (usuario) Commitear `openspec/changes/configuracion-y-empleados/` y los cambios pendientes de `docs/producto/decisiones.md` y `docs/producto/hoja-de-ruta.md`. Mensaje sugerido: `docs(openspec): planificar configuracion-y-empleados con propuesta, specs, diseño y tareas`. Criterio de hecho: árbol limpio.
- [x] 0.2 Confirmar la rama `desarrollo` y la base (`f811279` más el commit de 0.1) y anotarlas en `openspec/changes/configuracion-y-empleados/apply-progress.md`. Criterio de hecho: rama y commit registrados.
- [x] 0.3 Comprobar `reservas_prueba`: contenedor encendido, `migrate deploy` sin pendientes y semilla recargada; anotar la cantidad de migraciones. Criterio de hecho: estado registrado.
- [x] 0.4 Línea de base del backend: `tsc`, `test:unit` y `npm test` con las dos variables. Criterio de hecho: números anotados, sin omitidas, y todo fallo previo identificado por nombre.
- [x] 0.5 Línea de base del frontend: lint, build y los tres `verificar`. Criterio de hecho: resultados anotados.
- [x] 0.6 Consultar la documentación de PostgreSQL (15 y la versión de la CI) sobre `ADD VALUE` seguido de su uso en otra migración y la exclusión parcial con un enum en el predicado; y de Prisma 5.22 sobre `migrate deploy` por archivo y `migrate diff` con restricciones manuales. Criterio de hecho: respuesta y fuente anotadas, o "no disponible" con el precedente de `20261217120000` y `20261217120100`.
- [x] 0.7 Consultar la documentación de Express 5.2 y de la versión instalada de `router` (`app.router.stack`, `layer.match`, `layer.path`, rechazo de un middleware asíncrono) y de Zod (`discriminatedUnion` con cuatro objetos; local 4.4.3, lockfile 4.6.7). Criterio de hecho: anotado, con la versión instalada comprobada.
- [x] 0.8 Consultar la documentación de React 19 (referencias y efectos para la barra de pestañas, regla `react-hooks`) y de Tailwind 4 (columna arbitraria, y utilidades de `@theme inline` dentro de un `data-theme` anidado). Criterio de hecho: anotado, con lo no confirmado explícito.
- [x] 0.9 Comprobar en `backend/` que `bcrypt.compare` contra `'!'` devuelve falso y no lanza: `node -e "require('bcrypt').compare('x','!').then(console.log,console.error)"`. Criterio de hecho: salida `false` registrada. Si lanza, detenerse: la reversa (D3) usa un hash bien formado de un valor aleatorio y se actualiza `openspec/changes/configuracion-y-empleados/design.md` antes de T1.
- [x] 0.10 Anotar las versiones instaladas de Prisma, Express, `router`, bcrypt y Zod frente al lockfile. Criterio de hecho: tabla en `openspec/changes/configuracion-y-empleados/apply-progress.md`.

## Fase 1: T1, migraciones, reversa, rol y token (300-380 líneas)

Implementa D1 a D4. Cubre NEG-009, AUT-006 y AUT-015.

- [x] 1.1 RED: crear `backend/tests/migracionEmpleados.test.ts` (proyecto `db`, patrón de `backend/tests/migracionDeporteTexto.test.ts` (read-only)) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`: varios empleados aceptados, segundo dueño, empleado sin negocio e inactivo que no sea empleado rechazados, datos previos válidos, y reversa (sesiones revocadas, contraseña `'!'` que no coincide, cuentas `JUGADOR` sin negocio, restricciones anteriores, filas de migración borradas). Criterio de hecho: falla porque los SQL no existen y el fallo queda registrado.
- [x] 1.2 GREEN: crear `backend/prisma/migrations/20261225120000_rol_empleado/migration.sql` con solo el valor del enum (D1). Criterio de hecho: `IF NOT EXISTS` y ninguna otra sentencia.
- [x] 1.3 GREEN: crear `backend/prisma/migrations/20261225120100_empleados_y_cuenta_activa/migration.sql` con la columna, las tres restricciones y el índice (D2). Criterio de hecho: se conservan los nombres de las restricciones existentes.
- [x] 1.4 GREEN: crear `backend/prisma/reversas/20261225120100_empleados_y_cuenta_activa.sql` (D3). Criterio de hecho: 1.1 en verde.
- [x] 1.5 GREEN: en `backend/prisma/schema.prisma` agregar `EMPLEADO`, `activo`, `@@index([negocioId])` y el comentario de las tres restricciones manuales. Criterio de hecho: `prisma generate` y `tsc` sin errores; los fixtures tipados que fallen se completan.
- [x] 1.6 RED: en `backend/tests/payloadJwt.test.ts` agregar token de `EMPLEADO` con negocio válido, sin negocio y con negocio no UUID, y `armarPayloadJwt` de un empleado sin negocio; en `backend/tests/ayudantes/tokens.ts` ampliar `RolDePrueba` a los cuatro roles. Criterio de hecho: los casos nuevos fallan.
- [x] 1.7 GREEN: en `backend/src/core/config/security.ts` agregar `EMPLEADO`, `ROLES_DEL_PERSONAL`, `RolDelPersonal`, `esRolDelPersonal`, el cuarto objeto del esquema y `armarPayloadJwt` (D4). Criterio de hecho: 1.6 en verde y el rol `ADMIN` sigue dando 401.
- [x] 1.8 REFACTOR: limpiar código y pruebas. Criterio de hecho: sin duplicación ni `any`; `backend/tests/migracionNegocios.test.ts` (read-only) y `backend/tests/migracionConexionMercadoPago.test.ts` (read-only) en verde.
- [x] 1.9 En bases temporales del contenedor descartable: `migrate deploy` desde cero; `migrate deploy` sobre una base con la semilla anterior; `npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code` con resultado 0; reversa con `psql -1 -v ON_ERROR_STOP=1` y nuevo `migrate deploy`. Borrar las bases temporales. Criterio de hecho: cada resultado registrado.
- [x] 1.10 Comprobaciones de cierre del backend. Criterio de hecho: todo en verde, frente a 0.4.
- [x] 1.11 Medir las líneas de T1. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 1.12 (usuario) Commit: `feat(empleados): agregar el rol de empleado y la cuenta activa`.

## Fase 2: migración de la base de desarrollo (usuario)

Desde T1 el cliente de Prisma pide la columna `activo`: el backend de desarrollo falla hasta aplicar estas migraciones. **Nunca es automática**: ningún agente la ejecuta sin autorización expresa para esta base y esta operación.

- [x] 2.1 (usuario) Autorizar de forma expresa la migración de la base de desarrollo (puerto 5433). Criterio de hecho: autorización registrada en `openspec/changes/configuracion-y-empleados/apply-progress.md`; sin ella, las tareas 2.2 a 2.4 no se ejecutan.
- [x] 2.2 Respaldar con `pg_dump` fuera del repositorio y comprobar que el archivo no está vacío y se puede listar con `pg_restore -l`. Criterio de hecho: nombre y fecha del respaldo registrados.
- [x] 2.3 Aplicar `npx prisma migrate deploy` y comprobar con `migrate diff` que no hay deriva. Criterio de hecho: dos migraciones aplicadas y resultado 0.
- [x] 2.4 Comprobar el ingreso de un dueño y la consulta del negocio en el entorno de desarrollo. Criterio de hecho: respuestas 200 registradas sin tokens ni contraseñas.

## Fase 3: T2a, permisos y prueba de la matriz (300-390 líneas)

Implementa D5 a D7. Cubre AUT-009, AUT-040, ADM-001, ADM-052, ADM-054, CAN-011 y RES-017.

- [x] 3.1 RED: crear `backend/tests/matrizDePermisos.test.ts` (proyecto `unit`, Prisma simulado) con la matriz de AUT-040 de las rutas existentes como datos, las rutas públicas, el inventario recursivo del router, la igualdad de conjuntos en los dos sentidos y el comportamiento por rol y sin token (D7). Criterio de hecho: falla porque el empleado recibe 403 en las rutas del personal; fallo registrado.
- [x] 3.2 GREEN: en `backend/src/core/middlewares/negocio.ts` renombrar a `asignarNegocioDelPersonal` y agregar `personalDelNegocio` (D5). Criterio de hecho: 401 antes que 403.
- [x] 3.3 GREEN: reordenar `backend/src/modules/admin/admin.routes.ts`: cinco rutas del personal con permiso propio y después `router.use(soloDueno)` (D6). Criterio de hecho: comentario que indica que las rutas nuevas van debajo.
- [x] 3.4 GREEN: en `backend/src/modules/bookings/booking.routes.ts` pasar las diez rutas a `personalDelNegocio`; corregir el comentario de roles en `backend/src/modules/perfil/perfil.routes.ts`. Criterio de hecho: 3.1 en verde; reembolso y Mercado Pago sin cambios.
- [x] 3.5 Comprobar que el inventario detecta una ruta sin clasificar y un prefijo no reconocido con una mutación temporal. Criterio de hecho: fallo observado y mutación deshecha.
- [x] 3.6 RED: en `backend/tests/bloqueoRutas.test.ts` y `backend/tests/bloqueoLiberacion.test.ts` exigir que las líneas `[BLOQUEO]` digan "La cuenta". Criterio de hecho: fallan con "El dueño".
- [x] 3.7 GREEN: en `backend/src/modules/bookings/bloqueo.service.ts` cambiar los tres textos y renombrar `idDueno` a `idUsuario`. Criterio de hecho: 3.6 en verde.
- [x] 3.8 REFACTOR: limpiar con las pruebas en verde. Criterio de hecho: sin `any`; controladores sin reglas de rol.
- [x] 3.9 Comprobaciones de cierre del backend. Criterio de hecho: todo en verde, sin omitidas.
- [x] 3.10 Medir las líneas de T2a. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 3.11 (usuario) Commit: `feat(permisos): abrir la operación diaria al empleado`.

## Fase 4: T2b, operación del empleado con base (150-210 líneas)

Cubre AUT-040, CAN-011, CAN-016, RES-013, RES-014, RES-016, RES-017, RES-041 a RES-045, ADM-008, ADM-019, ADM-052, ADM-054, AUT-032 y AUT-033. El teléfono del personal (RES-049) se cubre en T5a.

- [x] 4.1 Crear `backend/tests/empleadoOperacion.test.ts` (proyecto `db`), agregarlo en `backend/tests/clasificacion/archivosConBase.ts` y crear los empleados directamente con Prisma; ajustar `backend/tests/ayudantes/negociosDePrueba.ts` solo si el borrado de un negocio no elimina a sus empleados. Criterio de hecho: las 15 rutas del personal responden 2xx sobre su negocio.
- [x] 4.2 En el mismo archivo, con ids de B: misma respuesta que para un recurso inexistente y B sin cambios (canchas, horarios, historial por cancha, estado, cobro, alta manual, bloqueos y liberación por turno y por serie). Criterio de hecho: cada ruta con id cubierta.
- [x] 4.3 En el mismo archivo: `userId` del empleado en la carga y el bloqueo, bloqueo creado por el dueño liberado por el empleado y al revés, desmarcar "jugado", vista previa, "Mis reservas" sin bloqueos, seña y métricas 403, y consulta y edición del propio perfil. Criterio de hecho: escenarios de las specs citados por ID.
- [x] 4.4 RED: como el código ya existe, observar el fallo por mutación temporal (devolver una ruta a `soloDueno` y, aparte, quitar el filtro por negocio en una búsqueda). Criterio de hecho: qué prueba falla con cada mutación queda registrado, también las que ninguna detecta.
- [x] 4.5 GREEN: deshacer las mutaciones. Criterio de hecho: sin cambios en código de producción y archivo en verde. Si algo falla sin mutación, detenerse: es un defecto de T1 o T2a.
- [x] 4.6 REFACTOR y comprobaciones de cierre del backend. Criterio de hecho: todo en verde, sin omitidas.
- [x] 4.7 Revisar fugas entre negocios de T2a y T2b con el agente `revisor-multitenant` (lo lanza el orquestador). Criterio de hecho: informe registrado y hallazgos corregidos o consultados.
- [x] 4.8 Medir las líneas de T2b. Criterio de hecho: número anotado.
- [x] 4.9 (usuario) Commit: `test(permisos): cubrir la operación del empleado en su negocio`.

## Fase 5: T3a, API de empleados (380-450 líneas)

Implementa D8 y D9. Cubre NEG-035, NEG-036, NEG-038, AUT-004, AUT-006, AUT-015 y AUT-040.

- [x] 5.1 RED: crear `backend/tests/empleados.test.ts` (proyecto `db`) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`: alta válida e ingreso con `role` `EMPLEADO`, inválidos por campo, correo de cliente, dueño y empleado de B con otras mayúsculas (409 sin modificar), `role`, `negocioId` y `activo` ignorados, tres empleados, dos altas simultáneas con el mismo correo, listado de activos e inactivos solo del propio negocio, lista vacía, empleado 403 y log sin correo, teléfono ni contraseña. Criterio de hecho: falla porque las rutas no existen.
- [x] 5.2 RED: en `backend/tests/matrizDePermisos.test.ts` agregar las filas `GET` y `POST` de empleados. Criterio de hecho: falla la igualdad de conjuntos.
- [x] 5.3 GREEN: mover `MENSAJE_CORREO_EN_USO` a `backend/src/modules/auth/mensajes.ts` y usarlo en `backend/src/modules/auth/auth.service.ts` y `backend/src/modules/negocios/negocio.service.ts`. Criterio de hecho: sin copias y pruebas existentes en verde.
- [x] 5.4 GREEN: crear `backend/src/modules/empleados/empleados.dto.ts` con `altaEmpleadoSchema` igual a `registerSchema` (D8). Criterio de hecho: reglas reutilizadas.
- [x] 5.5 GREEN: crear `backend/src/modules/empleados/empleados.service.ts` con `listar` y `crear`, `CAMPOS_DE_EMPLEADO`, traducción de `P2002` a 409 y la línea `[EMPLEADOS]` después de confirmar (D9). Criterio de hecho: no crea sesión ni toca cuentas existentes.
- [x] 5.6 GREEN: crear `backend/src/modules/empleados/empleados.controller.ts` y declarar `GET` y `POST` en `backend/src/modules/admin/admin.routes.ts`, debajo de `router.use(soloDueno)`. Criterio de hecho: 5.1 y 5.2 en verde; sin `PATCH`.
- [x] 5.7 REFACTOR: limpiar con las pruebas en verde. Criterio de hecho: sin `any`; Prisma solo en el servicio.
- [x] 5.8 Comprobar que la igualdad de correos con otras mayúsculas sale de la normalización del registro, no de una regla nueva. Criterio de hecho: anotado con la línea del DTO.
- [x] 5.9 Comprobaciones de cierre del backend. Criterio de hecho: todo en verde, sin omitidas.
- [x] 5.10 Con HTTP real contra `reservas_prueba`: ingresar como dueño, crear un empleado, listarlo e ingresar como él. Criterio de hecho: códigos 200, 201, 200 y 200 registrados sin tokens ni contraseñas.
- [x] 5.11 Medir las líneas de T3a. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 5.12 (usuario) Commit: `feat(empleados): crear y listar empleados del negocio`.

## Fase 6: T3b1, protecciones de la cuenta inactiva (250-310 líneas)

Implementa D10, D11 y la parte de `rotar` de D12. Cubre AUT-004, AUT-005, AUT-008, AUT-017, AUT-032 y AUT-039. Las pruebas fijan `activo` directamente en la base.

- [x] 6.1 RED: crear `backend/tests/empleadoDesactivado.test.ts` (proyecto `db`) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`: token vigente 401 en panel y cuenta propia sin escribir, cuenta borrada 401, renovación 401, ingreso con contraseña correcta (mensaje de cuenta desactivada, sin sesión) e incorrecta ("Credenciales inválidas"), cambio de contraseña 401, reactivación que permite ingresar, otros roles sin cambios y error de base en `authenticate` que responde 500. Criterio de hecho: falla porque el desactivado conserva el acceso.
- [x] 6.2 RED: en `backend/tests/matrizDePermisos.test.ts` agregar la columna del empleado desactivado (401 en todas las filas) y simular la lectura de la cuenta activa para el empleado activo. Criterio de hecho: la columna nueva falla.
- [x] 6.3 GREEN: crear `backend/src/modules/auth/estadoEmpleado.ts` con `empleadoHabilitado` y aplicarlo en `backend/src/core/middlewares/auth.ts` solo para `EMPLEADO`, con `next()` fuera del `try` y error de base a `next(error)` (D10). Criterio de hecho: los demás roles no consultan y siguen en el mismo turno.
- [x] 6.4 GREEN: en `backend/src/modules/auth/bloqueoUsuario.ts` devolver `passwordHash` y `activo`; ajustar `backend/src/modules/auth/auth.service.ts` (hash primero, después estado), agregar el mensaje en `backend/src/modules/auth/mensajes.ts` y tratar nulo o inactivo como 401 en `backend/src/modules/perfil/cambioContrasena.service.ts` (D11). Criterio de hecho: la decisión se toma bajo el bloqueo.
- [x] 6.5 GREEN: en `backend/src/modules/auth/sesion.service.ts` agregar `activo` al `select` de `rotar`, rechazar la cuenta inactiva y no incluir `activo` en el `user` de la respuesta (D12). Criterio de hecho: 6.1 y 6.2 en verde.
- [x] 6.6 Actualizar por la forma nueva `backend/tests/guardaIngreso.test.ts`, `backend/tests/rutasSesion.test.ts`, `backend/tests/authRoles.test.ts`, `backend/tests/concurrenciaCambioContrasena.test.ts` y `backend/tests/payloadJwt.test.ts`, solo en lo que lo exija. Criterio de hecho: ninguna aserción de comportamiento debilitada.
- [x] 6.7 REFACTOR: limpiar con las pruebas en verde. Criterio de hecho: sin `any` ni caché del estado.
- [x] 6.8 Comprobaciones de cierre del backend. Criterio de hecho: todo en verde, sin omitidas.
- [x] 6.9 Medir las líneas de T3b1. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 6.10 (usuario) Commit: `feat(auth): rechazar a un empleado desactivado`.

## Fase 7: T3b2, desactivación, sesiones y carreras (250-310 líneas)

Implementa D12 a D14. Cubre NEG-037, NEG-038, AUT-016, AUT-039 y AUT-040.

- [x] 7.1 RED: en `backend/tests/empleadoDesactivado.test.ts` agregar por HTTP: desactivar con dos sesiones y reservas cargadas, reactivar (las sesiones anteriores siguen en 401), repetir el estado, campos ajenos sin efecto, `id` no UUID y `activo` inválido (400), mismo 404 para inexistente, empleado de B, dueño propio, dueño ajeno y cliente sin modificar, empleado 403, falla inyectada en `cerrarTodas` (500 y nada cambia) y log solo ante un cambio. Criterio de hecho: falla porque la ruta no existe.
- [x] 7.2 RED: en `backend/tests/matrizDePermisos.test.ts` agregar la fila `PATCH` de empleados. Criterio de hecho: falla la igualdad de conjuntos.
- [x] 7.3 RED: crear `backend/tests/concurrenciaDesactivacion.test.ts` (proyecto `db`), agregarlo en `backend/tests/clasificacion/archivosConBase.ts` y cubrir con `enOrden` de `backend/tests/ayudantes/retencionDeFilas.ts` (read-only) las carreras de D14 en los dos órdenes: ingreso, renovación, cambio de contraseña y reactivación contra la desactivación. Criterio de hecho: falla porque no hay operación; sin esperas fijas.
- [x] 7.4 GREEN: agregar `cerrarTodas` en `backend/src/modules/auth/sesion.service.ts` (D12). Criterio de hecho: revoca solo las activas y devuelve la cantidad.
- [x] 7.5 GREEN: agregar `cambioDeEstadoSchema` en `backend/src/modules/empleados/empleados.dto.ts` y `cambiarEstado` en `backend/src/modules/empleados/empleados.service.ts`, con una transacción y búsqueda por id, negocio y rol a la vez; `SesionService` inyectable (D13). Criterio de hecho: `NotFoundError` con "Empleado no encontrado."; registro después de confirmar.
- [x] 7.6 GREEN: agregar la ruta en `backend/src/modules/admin/admin.routes.ts` y su método en `backend/src/modules/empleados/empleados.controller.ts`. Criterio de hecho: 7.1 a 7.3 en verde.
- [x] 7.7 Observar por mutación temporal qué carrera falla sin el bloqueo de la fila y sin la lectura de `activo` en el ingreso; deshacer y correr el archivo tres veces seguidas. Criterio de hecho: resultados registrados, sin cambios de producción y tres ejecuciones en verde.
- [x] 7.8 REFACTOR: limpiar con las pruebas en verde. Criterio de hecho: sin `any` ni modos de prueba en producción.
- [x] 7.9 Comprobaciones de cierre del backend. Criterio de hecho: todo en verde, sin omitidas.
- [x] 7.10 Con HTTP real contra `reservas_prueba`: desactivar un empleado con sesión abierta, comprobar su 401 en el siguiente pedido y en la renovación, reactivar e ingresar. Criterio de hecho: códigos registrados sin tokens.
- [x] 7.11 Revisar fugas entre negocios de T3a, T3b1 y T3b2 con el agente `revisor-multitenant` (lo lanza el orquestador). Criterio de hecho: informe registrado y hallazgos corregidos o consultados.
- [x] 7.12 Medir las líneas de T3b2. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 7.13 (usuario) Commit: `feat(empleados): desactivar y reactivar con cierre de sesiones`.

## Fase 8: T4a, la seña pasa a la política de cobro (300-350 líneas)

Implementa D19. Cubre ADM-018 y ADM-024. La tarjeta sigue en "Canchas" hasta T4b.

- [x] 8.1 Crear `frontend/src/components/PorcentajeSena.tsx`: selector de complejo propio y `FormularioSena` con `key` por complejo, mudando sin cambiar reglas ni textos la carga y el guardado desde `frontend/src/pages/AdminDashboard.tsx`. Criterio de hecho: sin `setState` síncrono en el efecto.
- [x] 8.2 En `frontend/src/components/SeccionPoliticaCobro.tsx` mostrar la seña en su propia tarjeta debajo de la política (D19) y cambiar el texto a "El porcentaje se ajusta en esta misma sección.". Criterio de hecho: sin formularios anidados.
- [x] 8.3 En `frontend/src/pages/AdminDashboard.tsx` montar la seña debajo de la política, dejar el selector de complejo solo para el alta de cancha y reducir `handleSelectComplex`. Criterio de hecho: el porcentaje ya no se pide al abrir el panel en otra pestaña.
- [x] 8.4 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde.
- [x] 8.5 Guion G0 (orquestador). Criterio de hecho: cada paso registrado.
- [x] 8.6 Medir las líneas de T4a. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 8.7 (usuario) Commit: `refactor(frontend): mover la seña a la política de cobro`.

## Fase 9: T4b, pestaña "Configuración" (290-350 líneas)

Implementa D16 a D18. Cubre ADM-010, ADM-018, ADM-020 a ADM-022, ADM-024, ADM-039, ADM-055, ADM-062 y ADM-066.

- [x] 9.1 Crear `frontend/src/utils/pestanasPanel.ts` con `IdPestana`, `PESTANAS` y `pestanaInicial` (D16). Comprobar `pestanaInicial` con un guion descartable fuera del repositorio. Criterio de hecho: `conectado` y `error` dan "configuracion"; el resto, "grid".
- [x] 9.2 Crear `frontend/src/components/BarraPestanas.tsx` con las clases actuales, el desplazamiento interno de la barra y la pestaña activa a la vista (D18). Criterio de hecho: sin botones repetidos en el panel y sin desplazar la página.
- [x] 9.3 Crear `frontend/src/utils/seccionesConfiguracion.ts` y `frontend/src/components/EncabezadoSeccion.tsx` (D17). Criterio de hecho: orden y rótulos de ADM-066.
- [x] 9.4 Crear `frontend/src/components/SeccionConfiguracion.tsx` (D17): cuatro secciones montadas con una visible, menú lateral desde `lg`, selector "Sección" por debajo y `versionConexion`. Criterio de hecho: lo escrito se conserva al cambiar de sección; "Empleados" queda para T6, sin contenido provisorio.
- [x] 9.5 En `frontend/src/pages/AdminDashboard.tsx` usar la barra nueva, quitar de "Canchas" los datos del negocio, la política con la seña y el tema, reemplazar la pestaña "Mercado Pago" y pasar `seccionInicial` (D16, D18). Criterio de hecho: al volver a la pestaña se abre "Datos del negocio".
- [x] 9.6 En `frontend/src/components/SeccionMercadoPago.tsx` sumar `role="status"` o `role="alert"` al aviso, y en `frontend/src/components/SeccionPoliticaCobro.tsx` actualizar el comentario que nombra la pestaña anterior. Criterio de hecho: sin textos visibles que remitan a "Canchas" o a la pestaña "Mercado Pago".
- [x] 9.7 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde; la columna presente en el CSS compilado.
- [x] 9.8 Guiones G1 y G2 (orquestador). Criterio de hecho: cada paso registrado.
- [x] 9.9 Medir las líneas de T4b. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 9.10 (usuario) Commit: `feat(frontend): reunir la configuración en una pestaña`.

## Fase 9b: T4c, pie común y secciones existentes (300-400 líneas)

Implementa D25. Cubre ADM-018, ADM-020, ADM-021, ADM-024, ADM-055 y ADM-066.

- [x] 9b.1 Crear `frontend/src/components/PieDeFormulario.tsx` con los tres estados, "Descartar" y guardar. Criterio de hecho: estado en `role="status"` y botones de 44 px.
- [x] 9b.2 Aplicarlo en `frontend/src/components/SeccionDatosNegocio.tsx`, con un renglón por campo y el prefijo de la dirección. Criterio de hecho: avisos de dirección, errores por campo y "Enlace público" sin cambios.
- [x] 9b.3 Aplicarlo en `frontend/src/components/SeccionPoliticaCobro.tsx` y `frontend/src/components/PorcentajeSena.tsx`, con las opciones en renglones. Criterio de hecho: mismas reglas y textos de cada opción.
- [x] 9b.4 Reordenar `frontend/src/components/SeccionMercadoPago.tsx` en cuenta y acciones. Criterio de hecho: advertencias y los tres estados de conexión sin cambios.
- [x] 9b.5 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde.
- [x] 9b.6 Guion G7 (orquestador). Criterio de hecho: cada paso registrado.
- [x] 9b.7 Medir las líneas de T4c. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 9b.8 (usuario) Commit: `feat(frontend): ordenar los formularios de Configuración`.

## Fase 9c: T4d, tema con vista previa (170-220 líneas)

Implementa D26. Cubre ADM-062.

- [x] 9c.1 Crear `frontend/src/components/VistaPreviaTema.tsx` con `data-theme` propio y `aria-hidden`. Criterio de hecho: solo tokens, sin controles.
- [x] 9c.2 En `frontend/src/components/SeccionTema.tsx` mostrar las opciones en renglones con muestra de colores y "Vigente", la vista previa con su rótulo y el pie común. Criterio de hecho: elegir no cambia el tema del resto del panel.
- [x] 9c.3 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde, incluida `verificar:paleta` en 0.
- [x] 9c.4 Guion G8 (orquestador). Criterio de hecho: cada paso registrado.
- [x] 9c.5 Medir las líneas de T4d. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 9c.6 (usuario) Commit: `feat(frontend): elegir el tema con vista previa`.

## Fase 10: T5a, teléfono de las cargas del personal (440 líneas, cerrada)

Implementa D15. Cubre RES-049 (teléfono), RES-013, RES-016 y ADM-008. Las tareas de pantalla que estaban en esta fase (10.5 a 10.13, 10.15 y el segundo commit de 10.16) se reubicaron, por la ampliación de accesos:

| Antes | Ahora |
|---|---|
| 10.5, 10.6, 10.7, 10.8, 10.10 y 10.11 | 10h.1 a 10h.6 |
| 10.9 | 10i.2, 10i.4 y 10i.5 |
| 10.12 | 10h.7 y 10i.8 |
| 10.13 (G3 y G4) | 10h.8 (G4) y 10i.9 (G3) |
| 10.15 | 10h.9 y 10i.10 |
| 10.16 (commit de la pantalla) | 10h.10 y 10i.11 |

- [x] 10.1 RED: crear `backend/tests/telefonoDelPersonal.test.ts` (proyecto `db`) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`: carga de un empleado y del dueño sin teléfono en las siete operaciones (historial, agenda, estado, cobro, alta manual y reembolso), personal de B que reserva como cliente en A con teléfono, empleado desactivado sin teléfono y `guestPhone` sin cambios. Criterio de hecho: falla porque el teléfono viaja.
- [x] 10.2 RED: actualizar `backend/tests/respuestasListaBlanca.test.ts` con el `select` del titular con `role` y `negocioId`, y que ninguno salga en la respuesta. Criterio de hecho: falla.
- [x] 10.3 GREEN: en `backend/src/modules/bookings/vistaAdmin.ts` agregar `armarTitular` y `TitularDeReserva` (D15). Criterio de hecho: 10.1 y 10.2 en verde, sin consultas nuevas.
- [x] 10.4 REFACTOR y comprobaciones de cierre del backend. Criterio de hecho: todo en verde, sin omitidas.
- [x] 10.14 Revisar con el agente `revisor-multitenant` la regla del teléfono (D15), según recomienda el diseño. Criterio de hecho: informe registrado.
- [x] 10.16 (usuario) Commit de T5a: `fix(reservas): ocultar el teléfono de las cargas del personal`. Hecho en `e6c5f56`, con 440 líneas aceptadas.

## Fase 10b: T5b1, migración de accesos y eliminación (270-350 líneas)

Implementa D27 y D28. Cubre AUT-042 y NEG-040 (restricciones de la base).

- [x] 10b.1 (usuario) Commit de la documentación de la ampliación (propuesta, diseño, delta specs, `tasks.md` y hoja de ruta): `docs(openspec): sumar accesos y edición de empleados`. Criterio de hecho: árbol limpio antes de tocar código.
- [x] 10b.2 RED: crear `backend/tests/migracionPermisos.test.ts` (proyecto `db`, patrón de esquema temporal de `backend/tests/migracionEmpleados.test.ts` (read-only)) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`: empleado existente con `COBRAR`, `BLOQUEAR_TURNOS`, `VER_RESERVAS` y `ADMINISTRAR_CANCHAS`; lista vacía en los demás roles; rechazo de permisos en `DUENO`, `JUGADOR` y `SUPER_ADMIN`; rechazo de la marca de eliminado en `DUENO`, `JUGADOR` y empleado activo; `permisos` nulo rechazado; reversa; las dos reversas en orden; y en orden equivocado, falla sin daño. Criterio de hecho: falla porque los SQL no existen y el fallo queda registrado.
- [x] 10b.3 GREEN: en `backend/prisma/schema.prisma` agregar `enum PermisoEmpleado` (seis valores en el orden de AUT-042), `permisos`, `eliminadoEn` y el comentario de las cinco restricciones manuales. Criterio de hecho: `prisma generate` y `tsc` sin errores; los fixtures tipados que fallen se completan.
- [x] 10b.4 GREEN: crear `backend/prisma/migrations/20261226120000_permisos_y_eliminacion/migration.sql` (D27). Criterio de hecho: `NOT NULL` en `permisos` y `cardinality` en el `CHECK`.
- [x] 10b.5 GREEN: crear `backend/prisma/reversas/20261226120000_permisos_y_eliminacion.sql` (D28). Criterio de hecho: 10b.2 en verde.
- [x] 10b.6 Adaptar la lista exacta de restricciones de `backend/tests/migracionEmpleados.test.ts` sumando las dos nuevas, sin quitar aserciones. Criterio de hecho: archivo en verde con las cinco.
- [x] 10b.7 Comprobación sin verificar (Prisma 5.22): en bases temporales del contenedor descartable, `migrate deploy` desde cero y sobre la semilla anterior (`CREATE TYPE` y su uso en un archivo), `migrate diff` con `--exit-code` 0 (lista `NOT NULL` con valor por defecto) y reversas con `psql -1 -v ON_ERROR_STOP=1` en orden. Borrar las bases temporales. Criterio de hecho: cada resultado registrado; si hay deriva, se copia el SQL de `migrate diff`; si falla el archivo único, se divide la migración y se actualizan D27 y D28.
- [x] 10b.8 Mutación temporal: quitar el `NOT NULL` de `permisos` debe hacer fallar una prueba; deshacer. Criterio de hecho: fallo observado y archivo restaurado idéntico.
- [x] 10b.9 REFACTOR y cierre del backend (`tsc`, `test:unit` y `test:db` completos contra `reservas_prueba`, puerto 5434). Criterio de hecho: todo en verde, sin omitidas.
- [x] 10b.10 Medir las líneas de T5b1. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 10b.11 (usuario) Commit: `feat(empleados): agregar los accesos y la marca de cuenta eliminada`. Hecho: `4ab2e6e` (400 líneas).

## Fase 10c: migración de la base de desarrollo (orquestador, tras el commit de T5b1)

La migración queda completa en T5b1: aplicarla enseguida reduce el tiempo en que el backend local falla. **Exige autorización expresa nueva del usuario**: la de la fase 2 no vale. La ejecuta el orquestador; ningún subagente toca esa base.

- [x] 10c.1 (usuario) Autorizar de forma expresa esta migración de la base de desarrollo (puerto 5433). Criterio de hecho: autorización registrada en `openspec/changes/configuracion-y-empleados/apply-progress.md`; sin ella, 10c.2 a 10c.4 no se ejecutan.
- [x] 10c.2 Respaldar con `pg_dump` fuera del repositorio y comprobar que el archivo no está vacío y se lista con `pg_restore -l`. Criterio de hecho: nombre y fecha registrados.
- [x] 10c.3 Aplicar `npx prisma migrate deploy` y comprobar con `migrate diff` que no hay deriva. Criterio de hecho: una migración aplicada y resultado 0.
- [ ] 10c.4 Comprobar el ingreso de un dueño, la consulta del negocio y que los empleados existentes tienen los cuatro permisos operativos. Criterio de hecho: respuestas y conteo registrados, sin tokens ni contraseñas.

## Fase 10d: T5b2, permisos en las rutas (330-430 líneas)

Implementa D29 a D31. Cubre AUT-009, AUT-040, AUT-042, ADM-001, ADM-002, ADM-008, ADM-017, ADM-026, ADM-036, RES-017, RES-041 a RES-044 y CAN-011.

- [x] 10d.1 RED: en `backend/tests/matrizDePermisos.test.ts` agregar la clase `{ permiso }` escrita a mano desde AUT-040, `permisos` configurables en la cuenta simulada, los casos sin permisos, con el necesario (con `REEMBOLSAR`, también `VER_RESERVAS`) y con todos menos ese, el dueño y el empleado con los seis en rutas `dueno`, y una prueba que compare `PERMISOS` con el enum de Prisma (D31). Criterio de hecho: falla porque el empleado sin permisos pasa; fallo registrado.
- [x] 10d.2 RED: en `backend/tests/empleadoOperacion.test.ts` (proyecto `db`): empleado sin permisos opera agenda, alta, cambio de estado y perfil y recibe 403 en lo demás; cada permiso da 2xx con datos reales solo de su negocio (incluidas métricas, recaudación, ocupación y reembolso con Mercado Pago simulado); reembolso de un pago de otro negocio, 404 sin cambios; quitar y sumar un permiso con el mismo token rige en el pedido siguiente sin cerrar la sesión. Criterio de hecho: los casos nuevos fallan.
- [x] 10d.3 GREEN: crear `backend/src/modules/auth/permisos.ts` con `PERMISOS`, `DEPENDENCIAS` y `ordenarPermisos`; en `backend/src/modules/auth/estadoEmpleado.ts` reemplazar `empleadoHabilitado` por `permisosDelEmpleado`; asignar `req.permisos` en `backend/src/core/middlewares/auth.ts` y declararlo en `backend/src/core/types/express.d.ts` (D29). Criterio de hecho: una sola lectura por pedido y solo para empleados.
- [x] 10d.4 GREEN: en `backend/src/core/middlewares/role.middleware.ts` agregar `MENSAJE_SIN_PERMISOS` y `exigirPermiso`, y `conPermiso` en `backend/src/core/middlewares/negocio.ts` (D30). Criterio de hecho: sin `req.permisos` responde 403.
- [x] 10d.5 GREEN: aplicar la tabla de D30 en `backend/src/modules/admin/admin.routes.ts` (estadísticas arriba de `router.use(soloDueno)`), `backend/src/modules/bookings/booking.routes.ts` y `backend/src/modules/payments/payments.routes.ts`. Criterio de hecho: 10d.1 y 10d.2 en verde; servicios sin cambios.
- [x] 10d.6 Adaptar sin quitar aserciones `backend/tests/payloadJwt.test.ts` (`permisos: []`), `backend/tests/empleadoOperacion.test.ts` (cuatro permisos iniciales), `backend/tests/telefonoDelPersonal.test.ts` y `backend/tests/empleadoDesactivado.test.ts` (permisos en la preparación y en lo esperado). Criterio de hecho: otra prueba que falle se adapta con la misma regla y se registra.
- [x] 10d.7 Comprobación sin verificar (Prisma 5.22): el cliente tipado devuelve la lista de permisos como textos y conserva el orden. Criterio de hecho: observado con la base y registrado; si no, se ordena al leer.
- [x] 10d.8 Mutaciones temporales: quitar `exigirPermiso` de una ruta, cambiarle el permiso por otro y dejar pasar sin `req.permisos`. Criterio de hecho: cada una hace fallar una prueba y se deshace.
- [x] 10d.9 REFACTOR y cierre del backend (`tsc`, `test:unit` y `test:db` completos contra `reservas_prueba`, puerto 5434). Criterio de hecho: todo en verde, sin omitidas.
- [x] 10d.10 Revisar fugas entre negocios de T5b2 con el agente `revisor-multitenant` (lo lanza el orquestador). Criterio de hecho: informe registrado y hallazgos corregidos o consultados.
- [x] 10d.11 Medir las líneas de T5b2. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 10d.12 (usuario) Commit: `feat(permisos): exigir el acceso de cada ruta al empleado`. Hecho: `0d5bd56` (643 líneas aceptadas).

## Fase 10e: T5c1, alta, listado y perfil con accesos (260-340 líneas)

Implementa D32 y D33. Cubre AUT-032, AUT-033, AUT-042, NEG-035, NEG-036 y NEG-038. Hasta T5c2, `edicionEmpleadoSchema` queda sin ruta.

- [x] 10e.1 RED: crear `backend/tests/esquemasEmpleados.test.ts` (proyecto `unit`): `permisos` ausente, desconocido, repetido y con `REEMBOLSAR` sin `VER_RESERVAS`; lista vacía válida; orden de `PERMISOS`; un solo error en el campo `permisos` con los mensajes de D32; `password` ausente, vacía y corta en la edición. Criterio de hecho: falla porque los esquemas no existen.
- [x] 10e.2 RED: en `backend/tests/empleados.test.ts`, `backend/tests/rutasPerfil.test.ts` y `backend/tests/edicionPerfil.test.ts`: alta con permisos, 400 sin ellos sin crear la cuenta, lista sin cuentas eliminadas (marcadas en la base) y sin las de otro negocio, `permisos` en `GET` y `PATCH /perfil` por rol, `permisos` enviados a `PATCH /perfil` sin efecto, y `user` de registro, ingreso y renovación sin `permisos`. Criterio de hecho: los casos nuevos fallan.
- [x] 10e.3 GREEN: agregar `errorDePermisos` y `esPermiso` en `backend/src/modules/auth/permisos.ts`, y `permisosSchema`, `altaEmpleadoSchema` y `edicionEmpleadoSchema` en `backend/src/modules/empleados/empleados.dto.ts` (D32). Criterio de hecho: 10e.1 en verde.
- [x] 10e.4 GREEN: en `backend/src/modules/empleados/empleados.service.ts` sumar `permisos` a `CAMPOS_DE_EMPLEADO` y a `insertar`, y filtrar `eliminadoEn: null` en `listar`; sumar `permisos` al perfil en `backend/src/modules/perfil/perfil.service.ts` (D33). Criterio de hecho: 10e.2 en verde.
- [x] 10e.5 Comprobación sin verificar (Zod 4.6.7, la del lockfile): `ctx.addIssue` dentro de `transform` deja la ruta `permisos`. Criterio de hecho: versión instalada anotada y 10e.1 en verde con 4.6.7.
- [x] 10e.5b Endurecer el inventario de `backend/tests/matrizDePermisos.test.ts` (hallazgo de 10d.10): una capa sin `route` ni `stack` que no esté en una lista explícita de middlewares conocidos hace fallar la prueba. Criterio de hecho: un `router.use("/x", manejador)` temporal por encima de `router.use(soloDueno)` la hace fallar y se deshace.
- [x] 10e.6 REFACTOR y cierre del backend (`tsc`, `test:unit` y `test:db` completos contra `reservas_prueba`, puerto 5434). Criterio de hecho: todo en verde, sin omitidas.
- [x] 10e.7 Medir las líneas de T5c1. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [x] 10e.8 (usuario) Commit: `feat(empleados): asignar accesos en el alta y mostrarlos en el perfil`. Hecho: `2d079ca` (342 líneas).

## Fase 10f: T5c2, edición de la cuenta (400-500 líneas)

Implementa D34, el bloqueo compartido de D35 y las carreras de edición de D36. Cubre NEG-038, NEG-039, AUT-016, AUT-040 y AUT-042.

- [x] 10f.1 RED: crear `backend/tests/edicionEmpleado.test.ts` (proyecto `db`) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`: escenarios de NEG-039; mismo 404 para inexistente, empleado de B, dueño propio y ajeno, cliente y cuenta marcada como eliminada, sin cambios; `id` no UUID 400; empleado 403; sin cambios, sin escritura ni log; 409 y falla de `cerrarTodas` (inyectada) sin ningún cambio; log `[EMPLEADOS]` sin datos personales ni contraseña; `PATCH` de una eliminada responde 404. Criterio de hecho: falla porque la ruta no existe.
- [x] 10f.2 RED: agregar la fila `PUT` de empleados en `backend/tests/matrizDePermisos.test.ts`. Criterio de hecho: falla la igualdad de conjuntos.
- [x] 10f.3 RED: crear `backend/tests/concurrenciaEmpleados.test.ts` (proyecto `db`), agregarlo en `backend/tests/clasificacion/archivosConBase.ts` y cubrir con `enOrden`, en los dos órdenes, ingreso y cambio de contraseña propio contra la edición; dos ediciones al mismo correo con `Promise.all` (una 200 y otra 409). Criterio de hecho: falla porque no hay operación; sin esperas fijas.
- [x] 10f.4 GREEN: en `backend/src/modules/empleados/empleados.service.ts` extraer `bloquearEmpleado` (con `eliminado_en IS NULL`, usado por `cambiarEstado`) y crear `editar` (D34, D35, `FOR UPDATE`, hash fuera de la transacción). Criterio de hecho: registro después de confirmar, solo con nombres de campos.
- [x] 10f.5 GREEN: agregar `editar` en `backend/src/modules/empleados/empleados.controller.ts` y `PUT` en `backend/src/modules/admin/admin.routes.ts`, debajo de `router.use(soloDueno)`. Criterio de hecho: 10f.1 a 10f.3 en verde.
- [x] 10f.6 Comprobaciones sin verificar: que `violaUnicidadDe(error, "email")` reconozca el `P2002` de `update` (Prisma 5.22) y el nivel de bloqueo que pide cambiar `email` (PostgreSQL 15 y 16). Criterio de hecho: observado y registrado; si no lo reconoce, se amplía el ayudante.
- [x] 10f.7 Mutaciones temporales: quitar `eliminado_en IS NULL` de `bloquearEmpleado` y quitar `cerrarTodas` de la edición. Criterio de hecho: cada una hace fallar una prueba, se deshace y la concurrencia corre tres veces en verde.
- [x] 10f.8 REFACTOR y cierre del backend (`tsc`, `test:unit` y `test:db` completos contra `reservas_prueba`, puerto 5434). Criterio de hecho: todo en verde, sin omitidas.
- [x] 10f.9 Con HTTP real contra `reservas_prueba`: editar datos, accesos y contraseña de un empleado con sesión, ingresar con la nueva y renovar con la sesión anterior. Criterio de hecho: 200, 200 y 401 registrados sin tokens ni contraseñas.
- [x] 10f.10 Medir las líneas de T5c2. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit. Medido: 911 (producción 180, pruebas 731); falta la decisión del usuario.
- [x] 10f.11 (usuario) Commit: `feat(empleados): editar la cuenta de un empleado`. Hecho: `337e8ea` (910 líneas aceptadas).

## Fase 10g: T5c3, eliminación de la cuenta (400-500 líneas)

Implementa D35 a D37 (servidor). Cubre NEG-036, NEG-038, NEG-040, AUT-016, AUT-039, AUT-040, RES-049, RES-013, RES-016 y ADM-008.

- [x] 10g.1 RED: crear `backend/tests/eliminacionEmpleado.test.ts` (proyecto `db`) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`: escenarios de NEG-040 (204, datos borrados y conservados, reservas, bloqueos y recaudación iguales, token vigente 401, ingreso y renovación anteriores 401, correo reutilizado, segundo `DELETE` 404, falla de `cerrarTodas` sin cambios, log sin datos personales) y mismo 404 para empleado de B, dueño y cliente. Criterio de hecho: falla porque la ruta no existe.
- [x] 10g.2 RED: agregar la fila `DELETE` en `backend/tests/matrizDePermisos.test.ts`; en `backend/tests/telefonoDelPersonal.test.ts` el correo nulo de una cuenta eliminada en las siete operaciones, con nombre y apellido; en `backend/tests/respuestasListaBlanca.test.ts` el `select` con `eliminadoEn`, que no sale. Criterio de hecho: fallan.
- [x] 10g.3 RED: en `backend/tests/concurrenciaEmpleados.test.ts` cubrir en los dos órdenes ingreso, `PATCH /perfil` y edición contra la eliminación (D36); en `backend/tests/rutasPerfil.test.ts` y `backend/tests/edicionPerfil.test.ts`, `PATCH /perfil` de una cuenta inactiva o ausente responde 401 sin escribir (la simulación suma `$transaction` y `$queryRaw`; el caso `P2025` pasa a fila ausente). Criterio de hecho: fallan.
- [x] 10g.4 GREEN: crear `eliminar` en `backend/src/modules/empleados/empleados.service.ts` con `CONTRASENA_INUTILIZABLE` y correo `.invalid`, su método en `backend/src/modules/empleados/empleados.controller.ts` y `DELETE` en `backend/src/modules/admin/admin.routes.ts` (D35). Criterio de hecho: 10g.1 en verde.
- [x] 10g.5 GREEN: en `backend/src/modules/perfil/perfil.service.ts` pasar `editar` a una transacción con `bloquearUsuario` y exigir cuenta activa (D36). Criterio de hecho: 10g.3 en verde.
- [x] 10g.6 GREEN: en `backend/src/modules/bookings/vistaAdmin.ts` agregar `eliminadoEn` al `select` y devolver `email` nulo (D37). Criterio de hecho: 10g.2 en verde, sin consultas nuevas.
- [x] 10g.7 Mutaciones temporales: quitar `cerrarTodas` de la eliminación y escribir el perfil sin mirar `activo`. Criterio de hecho: cada una hace fallar una prueba, se deshace y la concurrencia corre tres veces en verde.
- [x] 10g.8 REFACTOR y cierre del backend (`tsc`, `test:unit` y `test:db` completos contra `reservas_prueba`, puerto 5434). Criterio de hecho: todo en verde, sin omitidas.
- [x] 10g.9 Con HTTP real contra `reservas_prueba`: eliminar un empleado con sesión, comprobar su 401 y crear otro con su correo. Criterio de hecho: 204, 401 y 201 registrados sin tokens ni contraseñas.
- [x] 10g.10 Cierre del servidor: revisar fugas entre negocios de T5c1 a T5c3 (incluidas edición y eliminación) con el agente `revisor-multitenant` (lo lanza el orquestador). Criterio de hecho: informe registrado y hallazgos corregidos o consultados.
- [x] 10g.11 Medir las líneas de T5c3. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit. Medido: 803 (producción 82, pruebas 721); falta la decisión del usuario.
- [x] 10g.12 (usuario) Commit: `feat(empleados): eliminar la cuenta de un empleado`.

## Fase 10h: T5d1, rol, rutas y tema del empleado (170-230 líneas)

Implementa D20, D21 y D23. Cubre AUT-012, AUT-014, AUT-041, ADM-009, ADM-057, ADM-059, NEG-029 y NEG-032. Hasta T5d2 un empleado vería el panel del dueño con errores 403.

- [x] 10h.1 En `frontend/scripts/coherencia-temas.mjs` agregar los cuatro casos del empleado y la comparación de la condición de `frontend/index.html` (read-only) con los roles del personal de la utilidad de roles (D23). Criterio de hecho: `verificar:temas` falla antes de 10h.6 y el fallo queda registrado.
- [x] 10h.2 Crear `frontend/src/utils/rol.ts` (D20), agregar `EMPLEADO` a `Rol` en `frontend/src/types/index.ts` y usar `ROLES` en `frontend/src/api/sesion.ts`. Criterio de hecho: la sesión de un empleado se conserva al recargar.
- [x] 10h.3 En `frontend/src/components/ProtectedRoute.tsx` cambiar `requiredRole` por `roles` y ajustar `frontend/src/App.tsx` (D21). Criterio de hecho: "Mis reservas" no se monta para el empleado.
- [x] 10h.4 Usar `esDelPersonal` en `frontend/src/context/NegocioContext.tsx`, `frontend/src/utils/negocioActual.ts` y `frontend/src/utils/tema.ts`, y agregar las opciones del empleado en `frontend/src/utils/opcionesNavegacion.ts`. Criterio de hecho: orden de ADM-057.
- [x] 10h.5 En `frontend/src/components/FormularioDatosPersonales.tsx` mostrar "Rol" como texto con `ETIQUETAS_ROL`. Criterio de hecho: los cuatro rótulos de AUT-041, sin campo editable.
- [x] 10h.6 En `frontend/index.html` incluir `EMPLEADO` en la condición del panel (D23). Criterio de hecho: `verificar:temas` en verde.
- [x] 10h.7 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde.
- [x] 10h.8 Guion G4 (orquestador). Criterio de hecho: cada paso registrado.
- [x] 10h.9 Medir las líneas de T5d1. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit. Medido: 102 (82 agregadas y 20 borradas, sin `openspec/`).
- [x] 10h.10 (usuario) Commit: `feat(frontend): reconocer la cuenta de empleado`. Hecho en `132bcd0`, 102 líneas.

## Fase 10i: T5d2, panel según los accesos (330-430 líneas)

Implementa D22, D37 (pantalla), D38 y D39. Cubre ADM-009, ADM-010, ADM-016, ADM-017, ADM-019, ADM-022, ADM-035, ADM-039, ADM-045, ADM-067, AUT-032, AUT-042 y RES-049.

- [x] 10i.1 Crear `frontend/src/utils/accesos.ts` con `PERMISOS`, `Permiso`, `ACCESOS` y `alternarAcceso` (D38), sumar `permisos` a `PerfilPropio` en `frontend/src/types/index.ts` y comprobar `alternarAcceso` con un guion descartable fuera del repositorio. Criterio de hecho: orden de AUT-042 igual al de `backend/src/modules/auth/permisos.ts` (read-only) y dependencias en los dos sentidos.
- [x] 10i.2 En `frontend/src/utils/pestanasPanel.ts` agregar `requiere`, `pestanasDelPanel(esDueno, accesos)` y `pestanaInicial(esDueno, search)` (D22). Criterio de hecho: el empleado ignora `mercadopago`.
- [x] 10i.3 Crear `frontend/src/api/faltaDePermiso.ts`, el interceptor de `frontend/src/api/axios.ts`, `frontend/src/hooks/useAccesos.ts` y `frontend/src/components/PanelDelEmpleado.tsx` (D39): cargando, error con "Reintentar", aviso tras el 403 y nueva consulta. Criterio de hecho: sin `setState` síncrono en el efecto (comprobación sin verificar de React 19; si no, patrón de `frontend/src/pages/PerfilPage.tsx` (read-only)); otro 403 no dispara la consulta.
- [x] 10i.4 En `frontend/src/pages/AdminDashboard.tsx` separar el envoltorio con `key` por usuario y rol (D22), derivar `pestanaActiva` y aplicar la tabla de D39 (estadísticas, historial, "Reembolsar", cobro, bloqueos, canchas y configuración). Criterio de hecho: lo no permitido no se monta ni se pide.
- [x] 10i.5 Hacer opcionales `onRegistrar` y `onBorrar` de `CobroReserva` y `onLiberar` de `DetalleBloqueo` en `frontend/src/components/` (D39) y simplificar `contactoDeReserva`. Criterio de hecho: sin el acceso se ven importes, cobro, bloqueo y nota, sin botones.
- [x] 10i.6 En `frontend/src/types/index.ts` pasar `AdminBooking.user.email` a `string | null` y ajustar `nombreDeLaReserva`, el historial y el contacto en `frontend/src/pages/AdminDashboard.tsx` (D37). Criterio de hecho: una cuenta eliminada conserva su nombre, sin correo.
- [x] 10i.7 Comprobar que el dueño no pide `GET /perfil` al abrir el panel y que su panel no cambia. Criterio de hecho: consola de red registrada.
- [x] 10i.8 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde.
- [x] 10i.9 Guiones G3 y G9 (orquestador). Criterio de hecho: cada paso registrado.
- [x] 10i.10 Medir las líneas de T5d2. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit. Medido: 521 (432 agregadas y 89 borradas, sin `openspec/`; 247 son de archivos nuevos); pasa de 400, falta la decisión del usuario.
- [x] 10i.11 (usuario) Commit: `feat(frontend): mostrar el panel según los accesos`. Hecho en `31c68b1`, 521 líneas aceptadas.

## Fase 11: T6a, sección "Empleados": lista, alta y estado (450-560 líneas)

Implementa D24, D40 (alta) y D41 (lista y estado). Cubre ADM-066, ADM-068, AUT-041, AUT-042, NEG-035 a NEG-037.

- [x] 11.1 Agregar `Empleado` (con `permisos`) y `DatosDeEmpleado` en `frontend/src/types/index.ts` y crear `frontend/src/api/empleados.ts` con `listarEmpleados`, `crearEmpleado` y `cambiarEstadoDeEmpleado`. Criterio de hecho: sin `any`.
- [x] 11.2 Agregar `erroresPorCampo` en `frontend/src/utils/mensajeDeError.ts` y comprobarla con un guion descartable fuera del repositorio. Criterio de hecho: agrupa los `errors` de un 400 y devuelve vacío en otro caso.
- [x] 11.3 Crear `frontend/src/components/CasillasDeAccesos.tsx` y `frontend/src/components/FormularioEmpleado.tsx` (alta) para la ventana de `frontend/src/components/VentanaDialogo.tsx` (read-only): cinco campos, prefijo de teléfono, nota de contraseña inicial, seis casillas con ayuda y los cuatro iniciales marcados, errores por campo con `aria-invalid` y `aria-describedby`, 409 junto a "Correo", foco al primero y conservación de lo escrito (D40). Criterio de hecho: textos de ADM-068 y dependencias de las casillas.
- [x] 11.4 Crear `frontend/src/components/SeccionEmpleados.tsx` (D41): cargando, error con "Reintentar", vacío "Todavía no hay empleados.", tabla con `role` explícitos, accesos e insignia que se apila por debajo de `md`, "Agregar empleado" en su encabezado, confirmación al desactivar y botones deshabilitados durante un pedido. Criterio de hecho: la lista se actualiza sin recargar; "Editar" y "Eliminar" llegan en T6b.
- [x] 11.5 Montar la sección en `frontend/src/components/SeccionConfiguracion.tsx` como quinta, en el menú y en el selector, con la definición en `frontend/src/utils/seccionesConfiguracion.ts` y sin encabezado duplicado. Criterio de hecho: orden de ADM-066.
- [x] 11.6 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde.
- [x] 11.7 Guiones G5 y G6 (orquestador). Criterio de hecho: cada paso registrado.
- [x] 11.8 Medir las líneas de T6a. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit. Medido: 643 (641 agregadas y 2 borradas, sin `openspec/`; 592 son de archivos nuevos); pasa de 400, falta la decisión del usuario.
- [x] 11.9 (usuario) Commit: `feat(frontend): gestionar empleados desde Configuración`. Hecho en `baa46c9`, 643 líneas aceptadas.

## Fase 11b: T6b, editar y eliminar (130-200 líneas)

Implementa D40 (edición) y D41 (acciones). Cubre ADM-068, NEG-039 y NEG-040.

- [x] 11b.1 Agregar `editarEmpleado` y `eliminarEmpleado` en `frontend/src/api/empleados.ts`. Criterio de hecho: el `PUT` omite `password` si está vacía.
- [x] 11b.2 En `frontend/src/components/FormularioEmpleado.tsx` agregar la edición: datos y accesos precargados, "Nueva contraseña" vacía con su nota y `key` por empleado. Criterio de hecho: la contraseña actual no se muestra.
- [x] 11b.3 En `frontend/src/components/SeccionEmpleados.tsx` agregar "Editar" y "Eliminar" (separada, color de peligro, `aria-label` con el nombre, confirmación literal de ADM-068), foco y anuncio tras eliminar, y recarga de la lista ante un 404. Criterio de hecho: cancelar no envía pedidos.
- [x] 11b.4 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde.
- [x] 11b.5 Guion G10 (orquestador). Criterio de hecho: cada paso registrado.
- [x] 11b.6 Medir las líneas de T6b. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit. Medido: 290 (228 agregadas y 62 borradas, sin `openspec/`; no pasa de 400).
- [x] 11b.7 (usuario) Commit: `feat(frontend): editar y eliminar empleados`. Hecho en `5c078cd`.

## Guiones del navegador

Todos contra `reservas_prueba`, con servidores propios. Salvo que se indique otra cosa: anchos 320, 360, 768 y 1400 px, sin desplazamiento horizontal de la página.

| Guion | Pasos | Resultado esperado |
|---|---|---|
| G0 (T4a) | 1. Dueño abre "Canchas". 2. Cambia la seña a 40 y guarda. 3. Ingresa 0 y 150. 4. Con dos complejos, cambia el selector. 5. Abre el panel en la grilla con la consola de red. 6. Provoca un error al guardar. | 1. La seña está debajo de "Política de cobro". 2. Se guarda y se ve 40. 3. Aviso de rango, sin pedido. 4. Cada complejo muestra su valor. 5. No se pide la seña. 6. Mensaje del servidor y valor anterior. |
| G1 (T4b) | 1. Dueño abre el panel. 2. Recorre las pestañas. 3. Abre "Configuración" y recorre el menú y, a 360 px, el selector "Sección" con teclado, dejando un nombre sin guardar. 4. Revisa "Canchas". 5. Cambia nombre y tema. 6. Repite en los cinco temas. 7. Hace fallar la consulta de Mercado Pago y, aparte, la del negocio. | 1. "Grilla del Día" activa. 2. Cinco pestañas en el orden de ADM-010. 3. Cuatro secciones en orden (la quinta llega en T6), una visible por vez, el nombre escrito se conserva y la pestaña activa queda a la vista. 4. Solo canchas. 5. Barra y tema se actualizan sin recargar. 6. Sin restos de otro tema. 7. Con Mercado Pago, solo falla esa sección; con la del negocio, "Datos del negocio" y "Tema" fallan juntas y "Reintentar" recupera las dos. |
| G2 (T4b) | 1. Abrir el panel con `mercadopago=conectado` y la API demorada. 2. Igual con `error`. 3. Con un valor desconocido. 4. Cerrar el aviso. 5. Cambiar de pestaña y volver. 6. Desconectar con la política de seña. | 1 y 2. "Configuración" en la sección "Mercado Pago", y aviso de éxito o de error. 3. Grilla, sin aviso. 4. El parámetro desaparece. 5. Se abre en "Datos del negocio". 6. Aparece el aviso de la política. |
| G7 (T4c) | 1. En datos, política y seña: modificar, descartar, modificar y guardar. 2. Escribir otra dirección, una en uso y ninguna. 3. Provocar un error al guardar la política. 4. Ver Mercado Pago conectado, sin conexión y revocado; cancelar las advertencias. 5. Repetir en los cinco temas y con teclado. | 1. "Sin cambios", "Cambios sin guardar" y "Cambios guardados"; descartar no envía pedidos. 2. Avisos y errores de ADM-055. 3. Mensaje y política anterior. 4. Textos y acciones de ADM-020 y ADM-021, sin pedidos al cancelar. 5. Utilizable y sin desborde. |
| G8 (T4d) | 1. Con cada tema vigente, elegir los otros cuatro. 2. Descartar. 3. Guardar y abrir la página pública. 4. Provocar un error. | 1. La vista previa toma los colores del elegido y el resto del panel no cambia; "Vigente" no se mueve. 2. Vuelve al vigente. 3. Panel y página pública cambian, sin recargar el panel. 4. Mensaje, selección conservada y panel con su tema anterior. |
| G3 (T5d2) | 1. Ingresar como empleado sin accesos, con los cuatro iniciales, con los seis y con cada uno solo, con la consola de red. 2. Usar todo lo que el panel ofrece (cargar, cancelar, marcar, cobrar, bloquear, liberar, historial, canchas, estadísticas y reembolso según el caso). 3. Abrir detalles de una reserva con saldo, de un bloqueo y de una devolución pendiente. 4. Abrir el panel con `mercadopago=conectado`. 5. Ver una carga del personal y una reserva de cliente. 6. Abrir el panel como dueño. | 1. Pestañas, tarjetas y botones según D39; "Configuración" nunca. 2. Ningún 403 ni ruta negada. 3. Sin el acceso, datos visibles sin botones. 4. Grilla, sin aviso ni pedido. 5. La carga no muestra contacto; la de cliente, sí. 6. Igual que antes y sin pedir `/perfil`. |
| G4 (T5d1) | 1. Revisar barra y menú del empleado. 2. Abrir la raíz, la dirección de "Mis reservas" y "Mi Perfil". 3. Recargar el panel y el perfil con un tema distinto de "Oscuro". 4. Dejar el panel del dueño en "Configuración" e ingresar el empleado en otra pestaña (el paso 4 se repite en G3 con T5d2). 5. Abrir "Mi Perfil" con los cuatro roles. 6. Recorrer como cliente e invitado la reserva. | 1. "Turnos Disponibles", "Panel Canchero", "Mi Perfil" y "Cerrar sesión". 2. Raíz a su negocio; "Mis reservas" redirige sin pedir reservas. 3. Sin destello. 4. La barra pasa a la del empleado; el panel cambia recién con T5d2. 5. "Súper admin", "Admin", "Cliente" y "Plataforma". 6. Sin cambios. |
| G5 (T6a) | 1. Dueño sin empleados abre la sección. 2. Envía el alta vacía y con datos inválidos. 3. Alta con un correo registrado. 4. Marcar y desmarcar "Reembolsar pagos" y "Ver todas las reservas" con teclado. 5. Alta válida sin tocar las casillas. 6. Desactivar y cancelar; desactivar, confirmar y reactivar. 7. Repetir en los cinco temas y solo con teclado. | 1. "Todavía no hay empleados." y "Agregar empleado". 2. Errores por campo y foco en el primero. 3. El mensaje junto a "Correo", sin perder lo escrito. 4. Dependencias de ADM-068. 5. "Admin" activo con los cuatro accesos. 6. Sin pedido al cancelar; insignia sin recargar. 7. Utilizable y sin desborde. |
| G6 (T6a) | 1. Empleado con el panel abierto en otro navegador. 2. El dueño lo desactiva. 3. El empleado hace una acción. 4. Intenta ingresar con la contraseña correcta y con una incorrecta. 5. El dueño lo reactiva y el empleado ingresa. | 3. La acción no se ejecuta y va al ingreso. 4. "Tu cuenta está desactivada. Consulta con el dueño del negocio." y "Credenciales inválidas". 5. Ingresa y ve el panel. |
| G9 (T5d2) | 1. Abrir el panel con `/perfil` lento y con error; "Reintentar". 2. Quitar `VER_RESERVAS` con el historial abierto, `COBRAR` con el detalle abierto y `BLOQUEAR_TURNOS` con turnos elegidos, y actuar. 3. Provocar otro 403 distinto. | 1. Carga, "No se pudieron cargar tus accesos." y nada más montado ni pedido. 2. Mensaje del servidor, pestañas y botones ajustados, grilla si corresponde y sesión abierta. 3. No se consultan los accesos. |
| G10 (T6b) | 1. Editar datos, accesos y contraseña de un activo y de un desactivado; correo en uso. 2. Eliminar y cancelar; eliminar y aceptar. 3. Operar sobre una cuenta ya eliminada desde otra ventana. 4. Ver grilla e historial con una carga del eliminado. 5. Cinco temas y teclado. | 1. Precargado, "Nueva contraseña" vacía, fila actualizada; nada se guarda con el 409. 2. Sin pedido al cancelar; la fila sale y el foco va a "Agregar empleado". 3. Mensaje y lista recargada. 4. Nombre conservado, sin correo ni teléfono. 5. Utilizable y sin desborde. |

Las cuentas de G3, G4 y G9 se cargan por la API contra `reservas_prueba`, porque la pantalla llega en T6a.

## Fase 12: verificación final

- [x] 12.1 Con el árbol limpio y la semilla recargada, correr las comprobaciones de cierre completas de backend y frontend. Criterio de hecho: todo en verde y sin omitidas, con los números frente a 0.4 y 0.5.
- [x] 12.2 Revisar el alcance con `git diff --stat f811279..HEAD`. Criterio de hecho: solo archivos previstos, sin dependencias nuevas; cada desvío explicado.
- [x] 12.3 Buscar en las líneas agregadas `any`, `eslint-disable`, `@ts-ignore` y `@ts-expect-error`. Criterio de hecho: ninguna aparición nueva.
- [x] 12.4 Repasar los 15 criterios de éxito de `openspec/changes/configuracion-y-empleados/proposal.md` (read-only) y los escenarios de las cinco delta specs con su evidencia. Criterio de hecho: tabla en `openspec/changes/configuracion-y-empleados/apply-progress.md`.
- [x] 12.5 Registrar lo no verificado: Firefox, lector de pantalla y teléfono real. Criterio de hecho: lista anotada.
- [x] 12.6 Limpiar: recargar la semilla, detener los procesos propios, borrar guiones descartables y bases temporales, y recompilar el frontend sin `VITE_API_URL`. Criterio de hecho: puertos libres y árbol sin archivos sueltos.
- [x] 12.7 (usuario) Publicar `desarrollo` y confirmar la CI en verde. Criterio de hecho: ejecución anotada.

## Fase 13: documentación

- [x] 13.1 En `docs/producto/glosario.md` registrar la equivalencia de nombres (Súper admin = `DUENO`; Admin = `EMPLEADO`; Cliente = `JUGADOR`; Plataforma = `SUPER_ADMIN`), "Personal del negocio", "Cuenta desactivada", "Cuenta eliminada" y "Acceso (permiso)". Criterio de hecho: acorde con AUT-039 a AUT-042 y NEG-040.
- [x] 13.2 En `docs/producto/decisiones.md` marcar la enmienda de DP-05 como vigente y corregir su alcance (accesos por empleado, edición y eliminación), y en `docs/producto/vision.md` quitar "Sin empleados por ahora". Criterio de hecho: sin contradicciones con las specs.
- [x] 13.3 Actualizar los roles en `docs/arquitectura/adr/0002-multi-tenant.md`, `AGENTS.md` y `openspec/config.yaml`. Criterio de hecho: cuatro roles y quién tiene negocio.
- [x] 13.4 En `docs/arquitectura/vision-general.md` agregar el módulo `empleados`, sus cinco rutas, la matriz resumida con los seis permisos y la pestaña "Configuración". Criterio de hecho: rutas al día.
- [x] 13.5 Actualizar `.claude/skills/dominio-reservas/SKILL.md` (roles, permisos por empleado, desactivación, eliminación, bloqueos de filas, teléfono y correo del personal), `.claude/skills/prisma-migraciones/SKILL.md` (las tres migraciones, las cinco restricciones manuales de `users` y las dos reversas en orden) y `.claude/skills/testing-backend/SKILL.md` (roles de `payloadDePrueba` y la prueba de la matriz con permisos), sin tocar el frontmatter. Criterio de hecho: sin afirmaciones desactualizadas.
- [x] 13.6 En `docs/operacion/despliegue.md` documentar el orden de despliegue (las tres migraciones, después el backend y después el frontend), la reversa parcial (desactivar antes a quien no deba tener el acceso operativo completo) y la completa con las dos reversas en orden (respaldo y copia de los dos scripts, detener el backend, ejecutar primero `20261226120000_permisos_y_eliminacion` y después `20261225120100_empleados_y_cuenta_activa`, desplegar el código anterior), la deriva conocida del valor `EMPLEADO`, que las cuentas eliminadas no se recuperan y que las convertidas no recuperan su rol. Criterio de hecho: pasos completos; no ejecutados en producción.
- [x] 13.7 (usuario) Commit: `docs: documentar los empleados y la pestaña Configuración`.

## Fase 14: archivo (las ejecuta `sdd-archive`)

- [x] 14.1 Fusionar las delta de `openspec/specs/autenticacion/spec.md` y `openspec/specs/negocios/spec.md` con el puente de formato de los archivos anteriores, aplicando las "Indicaciones para el archivo" y corrigiendo la mención de `panel-super-admin` como N.º 21 (es el 22) y las de `calidad-ci` como N.º 23 (es el 24) en las specs vigentes que se fusionan. Criterio de hecho: `autenticacion` 42 (38 más AUT-039 a AUT-042) y `negocios` 40 (34 más NEG-035 a NEG-040), sin identificadores duplicados.
- [x] 14.2 Fusionar en `openspec/specs/administracion/spec.md`, `openspec/specs/reservas/spec.md` y `openspec/specs/canchas/spec.md`. Incluir los modificados ADM-002, ADM-026 y ADM-036. Criterio de hecho: `administracion` 68 (65 más ADM-066 a ADM-068), `reservas` 49 (48 más RES-049), `canchas` 23 y `pagos` 32 sin cambios; los requisitos no tocados, idénticos.
- [x] 14.3 Marcar el N.º 21 como `hecho` en `docs/producto/hoja-de-ruta.md` (comprobar que `recuperacion-contrasena` diga "AUT-043 en adelante"), escribir `openspec/changes/configuracion-y-empleados/archive-report.md` con los pendientes y mover la carpeta a `openspec/changes/archive/`. Criterio de hecho: informe completo y casillas al día.
- [ ] 14.4 (usuario) Commit: `docs(openspec): archivar configuracion-y-empleados y fusionar sus specs`. T5d2 está en `31c68b1`: ya se puede integrar en `main`.

## Trazabilidad de requisitos

Requisitos nuevos y modificados de las delta specs.

| Requisito | Tareas |
|---|---|
| AUT-004 (ingreso) | 5.1, 6.1, 6.4 |
| AUT-005 (mensaje uniforme) | 6.1, 6.4, G6 |
| AUT-006 (token de acceso) | 1.6, 1.7, 5.1 |
| AUT-008 (verificación del token) | 6.1, 6.3 |
| AUT-009 (acceso por rol) | 1.7, 3.1 a 3.4, 10d.1, 10d.5 |
| AUT-012 (sesión en el cliente) | 10h.2, G4 |
| AUT-014 (rutas del frontend) | 10h.3, G4 |
| AUT-015 (roles y vínculo) | 1.3, 1.5, 1.7, 5.1 |
| AUT-016 (sesiones) | 7.1, 7.4, 10f.1, 10f.4, 10g.1, 10g.4 |
| AUT-017 (renovación) | 6.1, 6.5 |
| AUT-032 (consulta del perfil) | 4.3, 6.1, 10e.2, 10e.4, 10i.1, 10i.3 |
| AUT-033 (edición del perfil) | 4.3, 10e.2, 10g.3, 10g.5 |
| AUT-039 (personal, desactivado y eliminado) | 6.1 a 6.5, 7.1, 7.3, 10g.1, G6 |
| AUT-040 (matriz) | 3.1 a 3.4, 4.1, 4.2, 5.2, 6.2, 7.2, 10d.1, 10d.5, 10f.2, 10g.2 |
| AUT-041 (rol en "Mi Perfil") | 10h.5, 11.4, G4 |
| AUT-042 (permisos) | 10b.2 a 10b.6, 10d.1 a 10d.5, 10e.1 a 10e.4, 10f.1, 10i.1, 11.3, G3, G9 |
| NEG-009 (un dueño, varios empleados) | 1.1 a 1.5 |
| NEG-029 (nombre en la barra) | 10h.4, G4 |
| NEG-032 (destino de turnos) | 10h.4, G4 |
| NEG-035 (alta) | 5.1, 5.3 a 5.6, 10e.1 a 10e.4, 11.3, G5 |
| NEG-036 (listado) | 5.1, 5.5, 5.6, 10e.2, 10e.4, 11.4 |
| NEG-037 (desactivar y reactivar) | 7.1, 7.4 a 7.6, 10f.4, 11.4, G5 |
| NEG-038 (aislamiento) | 5.1, 7.1, 7.5, 10e.2, 10f.1, 10g.1 |
| NEG-039 (editar) | 10e.1, 10f.1 a 10f.5, 11b.1 a 11b.3, G10 |
| NEG-040 (eliminar) | 10b.2 a 10b.4, 10g.1 a 10g.6, 11b.1, 11b.3, G10 |
| ADM-001 (router de administración) | 3.1 a 3.3, 10d.1, 10d.5 |
| ADM-002 (métricas) | 10d.1, 10d.2, 10d.5 |
| ADM-008 (listado completo) | 4.1, 4.2, 10.1, 10.3, 10d.2, 10d.5, 10g.2, 10g.6 |
| ADM-009 (acceso al panel) | 10h.3, 10h.4, 10i.4, G3, G4 |
| ADM-010 (estructura del panel) | 9.1, 9.2, 9.5, 10i.2, G1, G3 |
| ADM-016 (invitado y contacto) | 10.3, 10i.5, 10i.6, G3 |
| ADM-017 (reembolso) | 3.1, 10d.2, 10d.5, 10i.4, G3 |
| ADM-018 (seña) | 8.1 a 8.3, 9b.3, G0, G1, G7 |
| ADM-019 (solo su negocio) | 4.2, 10d.2, 10i.4, G3 |
| ADM-020 (sección Mercado Pago) | 9.4, 9.5, 9b.4, G1, G7 |
| ADM-021 (conectar y desconectar) | 9.4, 9b.4, G2, G7 |
| ADM-022 (retorno de Mercado Pago) | 9.1, 9.4, 9.5, 9.6, 10i.2, G2, G3 |
| ADM-024 (política de cobro) | 8.2, 9.4, 9b.3, G0, G2, G7 |
| ADM-026 (recaudación) | 10d.1, 10d.2, 10d.5 |
| ADM-035 (estadísticas del período) | 10i.4, G3 |
| ADM-036 (ocupación) | 10d.1, 10d.2, 10d.5 |
| ADM-039 (pestaña Estadísticas) | 9.1, 10i.2, 10i.4, G1, G3 |
| ADM-045 (detalle de la reserva) | 10.3, 10i.5, G3 |
| ADM-052 (consulta del negocio) | 3.3, 4.1 |
| ADM-054 (acceso y aislamiento) | 3.1, 3.3, 4.1, 4.3 |
| ADM-055 (datos del negocio) | 9.4, 9.5, 9b.2, G1, G7 |
| ADM-057 (menú por rol) | 10h.4, G4 |
| ADM-059 (tema por negocio) | 10h.1, 10h.4, 10h.6, G4 |
| ADM-062 (sección Tema) | 9.4, 9.5, 9c.1, 9c.2, G1, G8 |
| ADM-066 (pestaña Configuración) | 9.2 a 9.5, 9b.1, 11.5, G1, G7 |
| ADM-067 (panel según rol y accesos) | 10i.2 a 10i.6, G3, G6, G9 |
| ADM-068 (sección Empleados) | 11.1 a 11.5, 11b.1 a 11b.3, G5, G6, G10 |
| RES-013 (agenda diaria) | 4.1, 4.2, 10.1, 10.3, 10g.2 |
| RES-014 (transiciones) | 4.2, 4.3 |
| RES-016 (alta manual) | 4.1 a 4.3, 10.1, 10g.2 |
| RES-017 (control de acceso) | 3.1, 3.4, 10d.1, 10d.5 |
| RES-041 (pedido de bloqueo) | 3.1, 4.1, 4.2, 10d.1, 10d.5 |
| RES-042 (vista previa) | 4.1, 4.3, 10d.1, 10d.5 |
| RES-043 (creación en lote) | 3.6, 3.7, 4.1, 4.3, 10d.2, 10d.5 |
| RES-044 (liberación) | 3.6, 3.7, 4.2, 4.3, 10d.2, 10d.5 |
| RES-045 (un bloqueo no es reserva) | 4.3 |
| RES-049 (teléfono y correo del personal) | 10.1 a 10.3, 10g.2, 10g.6, 10i.6, G3, G10 |
| CAN-011 (protección de canchas) | 3.1, 3.3, 4.1, 4.2, 10d.1, 10d.5 |
| CAN-016 (canchas del panel) | 3.3, 4.1, 4.2 |
