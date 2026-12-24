# Tareas: configuracion-y-empleados (N.º 21)

Desglose de `proposal.md`, `design.md` (D1 a D26) y las delta specs de `autenticacion`, `negocios`, `administracion`, `reservas` y `canchas`. Base: `desarrollo` en `f811279`. La fuente técnica es `design.md`: las tareas citan sus decisiones por número. Donde la propuesta difiere, rige el diseño.

Orden de aplicación, sin reordenar: T1, T2a, T2b, T3a, T3b1, T3b2, T4a, T4b, T4c, T4d, T5 y T6. Un commit del usuario por tramo en `desarrollo`, sin PR.

**No se integra en `main` antes de cerrar T5.** El cierre de sesión (`/cerrar-sesion`) integra `desarrollo` en `main`: si se cierra una sesión entre T1 y T5, hay que omitir esa integración.

TDD estricto en el backend: cada comportamiento tiene tarea RED (fallo observado y registrado), GREEN y REFACTOR. El frontend no tiene ejecutor de pruebas (`calidad-ci`): se verifica con lint, build, `verificar:paleta`, `verificar:contraste`, `verificar:temas` y los guiones G0 a G8.

## Review Workload Forecast

Líneas agregadas más borradas, con pruebas, sin `openspec/`. La mudanza de código cuenta dos veces.

| Tramo | Contenido | Estimado | Riesgo contra 400 |
|---|---|---|---|
| T1 | Migraciones, reversa, rol y token | 300-380 | Medio |
| T2a | Permisos por ruta y prueba de la matriz | 300-390 | Medio a alto |
| T2b | Operación del empleado con base | 150-210 | Bajo |
| T3a | API de empleados | 380-450 | Alto |
| T3b1 | Protecciones de la cuenta inactiva | 250-310 | Medio |
| T3b2 | Desactivación, sesiones y carreras | 250-310 | Medio |
| T4a | La seña pasa a la tarjeta de la política | 300-350 | Medio |
| T4b | Pestaña "Configuración" | 290-350 | Medio |
| T4c | Pie común y secciones existentes | 300-400 | Medio a alto |
| T4d | Tema con vista previa | 170-220 | Bajo |
| T5 | Panel del empleado y contacto oculto | 330-420 | Alto |
| T6 | Sección "Empleados" | 400-480 | Alto |

| Campo | Valor |
|---|---|
| Líneas estimadas | 3.420 a 4.270, más la documentación |
| Riesgo contra el presupuesto de 400 | Alto en el total; cada tramo se planifica en torno a 400 o menos |
| Margen de error | Los tramos con base de este repositorio suelen superar lo estimado (`perfil-usuario`: 476, 518 y 445) |
| PR encadenados recomendados | Sí, como commits secuenciales por tramo en `desarrollo`, sin PR |
| División sugerida | T1, T2a, T2b, T3a, T3b1, T3b2, T4a, T4b, T4c, T4d, T5, T6 (doce commits de código), más documentación y archivo |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | No hay PR: un commit del usuario por tramo (se registra como stacked-to-main, práctica del proyecto) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

No se pide `size:exception` por adelantado. Cada tramo se mide antes de su commit; si supera 400, se informa y se consulta al usuario antes del commit. **Nunca se recortan pruebas para entrar en el presupuesto.** Para T5, el corte previsto es servidor (teléfono) y pantalla.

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
| T5 | Panel del empleado y teléfono oculto | `feat(frontend): mostrar el panel según el rol` | `npm run verificar:temas` | G3 y G4 | Sin datos |
| T6 | Sección "Empleados" | `feat(frontend): gestionar empleados desde Configuración` | `npm run build` | G5 y G6 | Sin datos |

### Orden y dependencias

- Todo es secuencial y con un solo escritor. T2b depende de T2a; T3a de T1 y T2a; T3b1 de T3a; T3b2 de T3b1; T4b de T4a; T4c de T4b; T4d de T4c; T5 de T2a, T3b1 y T4b; T6 de T3b2 y T5.
- T4a a T4d no dependen de T2 ni de T3, pero se mantienen en este orden.
- T3b1 va antes que T3b2 para que no exista una desactivación sin sus protecciones.
- La fase 2 (base de desarrollo) es de usuario y no bloquea los tramos, que se prueban contra `reservas_prueba`.
- Archivos compartidos entre tramos: `backend/src/modules/admin/admin.routes.ts` (T2a, T3a, T3b2), `backend/tests/matrizDePermisos.test.ts` (T2a, T3a, T3b1, T3b2), `backend/src/modules/empleados/` (T3a, T3b2), `frontend/src/pages/AdminDashboard.tsx` (T4a, T4b, T5), `frontend/src/components/SeccionConfiguracion.tsx` (T4b, T6), `frontend/src/components/SeccionPoliticaCobro.tsx` (T4a, T4b, T4c), `frontend/src/components/SeccionMercadoPago.tsx` (T4b, T4c).
- Paralelizable: solo las tareas 0.6 a 0.10 entre sí y las de la fase 13 entre sí.

### Reglas que rigen las tareas

- Cero `any`; sin supresiones nuevas de lint ni de TypeScript; sin `setState` síncrono en el cuerpo de un `useEffect`; solo tokens del tema; textos, identificadores y comentarios nuevos en español neutro. Los mensajes de la API se copian literalmente de las specs. Finales de línea LF.
- Todo dato se filtra por el negocio del token; un recurso ajeno responde igual que uno inexistente.
- Fuera de alcance: permisos personalizados, historial de acciones, restablecer la contraseña de un empleado, pantalla de plataforma, desactivar dueños o clientes y tope de cargas manuales.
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
- **Cierre de backend:** `tsc`, `test:unit` y `npm test` sin pruebas omitidas.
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
| Averiguar correos con el alta | Aceptada por el diseño | N/A |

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

Cubre AUT-040, CAN-011, CAN-016, RES-013, RES-014, RES-016, RES-017, RES-041 a RES-045, ADM-008, ADM-019, ADM-052, ADM-054, AUT-032 y AUT-033. El teléfono del personal (RES-049) se cubre en T5.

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

## Fase 10: T5, panel del empleado y contacto oculto (330-420 líneas)

Implementa D15 y D20 a D23. Cubre RES-049, RES-013, RES-016, ADM-008, ADM-009, ADM-016, ADM-017, ADM-019, ADM-035, ADM-039, ADM-045, ADM-057, ADM-059, ADM-067, AUT-012, AUT-014, AUT-041, NEG-029 y NEG-032.

- [x] 10.1 RED: crear `backend/tests/telefonoDelPersonal.test.ts` (proyecto `db`) y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`: carga de un empleado y del dueño sin teléfono en las siete operaciones (historial, agenda, estado, cobro, alta manual y reembolso), personal de B que reserva como cliente en A con teléfono, empleado desactivado sin teléfono y `guestPhone` sin cambios. Criterio de hecho: falla porque el teléfono viaja.
- [x] 10.2 RED: actualizar `backend/tests/respuestasListaBlanca.test.ts` con el `select` del titular con `role` y `negocioId`, y que ninguno salga en la respuesta. Criterio de hecho: falla.
- [x] 10.3 GREEN: en `backend/src/modules/bookings/vistaAdmin.ts` agregar `armarTitular` y `TitularDeReserva` (D15). Criterio de hecho: 10.1 y 10.2 en verde, sin consultas nuevas.
- [x] 10.4 REFACTOR y comprobaciones de cierre del backend. Criterio de hecho: todo en verde, sin omitidas.
- [ ] 10.5 En `frontend/scripts/coherencia-temas.mjs` agregar los cuatro casos del empleado y la comparación de la condición de `frontend/index.html` (read-only) con los roles del personal de la utilidad de roles (D23). Criterio de hecho: `verificar:temas` falla antes de 10.11 y el fallo queda registrado.
- [ ] 10.6 Crear `frontend/src/utils/rol.ts` (D20), agregar `EMPLEADO` a `Rol` en `frontend/src/types/index.ts` y usar `ROLES` en `frontend/src/api/sesion.ts`. Criterio de hecho: la sesión de un empleado se conserva al recargar.
- [ ] 10.7 En `frontend/src/components/ProtectedRoute.tsx` cambiar `requiredRole` por `roles` y ajustar `frontend/src/App.tsx` (D21). Criterio de hecho: "Mis reservas" no se monta para el empleado.
- [ ] 10.8 Usar `esDelPersonal` en `frontend/src/context/NegocioContext.tsx`, `frontend/src/utils/negocioActual.ts` y `frontend/src/utils/tema.ts`, y agregar las opciones del empleado en `frontend/src/utils/opcionesNavegacion.ts`. Criterio de hecho: orden de ADM-057.
- [ ] 10.9 En `frontend/src/utils/pestanasPanel.ts` agregar `soloDueno` y `pestanasDelPanel`; en `frontend/src/pages/AdminDashboard.tsx` envolver el panel con `key` por usuario y rol, no montar estadísticas, tarjetas ni configuración, hacer opcional `onReembolsar` y simplificar `contactoDeReserva` (D22). Criterio de hecho: el empleado no pide ninguna ruta solo del dueño.
- [ ] 10.10 En `frontend/src/components/FormularioDatosPersonales.tsx` mostrar "Rol" como texto con `ETIQUETAS_ROL`. Criterio de hecho: los cuatro rótulos de AUT-041, sin campo editable.
- [ ] 10.11 En `frontend/index.html` incluir `EMPLEADO` en la condición del panel (D23). Criterio de hecho: `verificar:temas` en verde.
- [ ] 10.12 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde.
- [ ] 10.13 Guiones G3 y G4 (orquestador). Criterio de hecho: cada paso registrado.
- [x] 10.14 Revisar con el agente `revisor-multitenant` la regla del teléfono (D15), según recomienda el diseño. Criterio de hecho: informe registrado.
- [ ] 10.15 Medir las líneas de T5. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit (corte previsto: servidor y pantalla).
- [ ] 10.16 (usuario) Commit: `feat(frontend): mostrar el panel según el rol`. Si se divide: `fix(reservas): ocultar el teléfono de las cargas del personal` primero. T5 se divide en dos commits: T5a (servidor, 10.1 a 10.4) con `fix(reservas): ocultar el teléfono de las cargas del personal` y T5b (pantalla) con `feat(frontend): mostrar el panel según el rol`.

## Fase 11: T6, sección "Empleados" (380-450 líneas)

Implementa D24. Cubre ADM-066, ADM-068 y AUT-041.

- [ ] 11.1 Agregar `Empleado` y `AltaDeEmpleado` en `frontend/src/types/index.ts` y crear `frontend/src/api/empleados.ts`. Criterio de hecho: sin `any`.
- [ ] 11.2 Agregar `erroresPorCampo` en `frontend/src/utils/mensajeDeError.ts` y comprobarla con un guion descartable fuera del repositorio. Criterio de hecho: agrupa los `errors` de un 400 y devuelve vacío en otro caso.
- [ ] 11.3 Crear `frontend/src/components/FormularioEmpleado.tsx` para la ventana de `frontend/src/components/VentanaDialogo.tsx` (read-only): cinco campos, prefijo de teléfono, nota de contraseña inicial, errores por campo con `aria-invalid` y `aria-describedby`, foco al primero y conservación de lo escrito (D24). Criterio de hecho: textos de ADM-068.
- [ ] 11.4 Crear `frontend/src/components/SeccionEmpleados.tsx`: cargando, error con "Reintentar", vacío "Todavía no hay empleados.", tabla con "Admin" e insignia que se apila por debajo de `md`, botón "Agregar empleado", confirmación al desactivar y botones deshabilitados durante un pedido (D24). Criterio de hecho: la lista se actualiza sin recargar; no ofrece editar ni borrar.
- [ ] 11.5 Montar la sección en `frontend/src/components/SeccionConfiguracion.tsx` como quinta, en el menú y en el selector. Criterio de hecho: orden de ADM-066.
- [ ] 11.6 Comprobaciones de cierre del frontend. Criterio de hecho: todo en verde.
- [ ] 11.7 Guiones G5 y G6 (orquestador). Criterio de hecho: cada paso registrado.
- [ ] 11.8 Medir las líneas de T6. Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit.
- [ ] 11.9 (usuario) Commit: `feat(frontend): gestionar empleados desde Configuración`.

## Guiones del navegador

Todos contra `reservas_prueba`, con servidores propios. Salvo que se indique otra cosa: anchos 320, 360, 768 y 1400 px, sin desplazamiento horizontal de la página.

| Guion | Pasos | Resultado esperado |
|---|---|---|
| G0 (T4a) | 1. Dueño abre "Canchas". 2. Cambia la seña a 40 y guarda. 3. Ingresa 0 y 150. 4. Con dos complejos, cambia el selector. 5. Abre el panel en la grilla con la consola de red. 6. Provoca un error al guardar. | 1. La seña está debajo de "Política de cobro". 2. Se guarda y se ve 40. 3. Aviso de rango, sin pedido. 4. Cada complejo muestra su valor. 5. No se pide la seña. 6. Mensaje del servidor y valor anterior. |
| G1 (T4b) | 1. Dueño abre el panel. 2. Recorre las pestañas. 3. Abre "Configuración" y recorre el menú y, a 360 px, el selector "Sección" con teclado, dejando un nombre sin guardar. 4. Revisa "Canchas". 5. Cambia nombre y tema. 6. Repite en los cinco temas. 7. Hace fallar la consulta de Mercado Pago y, aparte, la del negocio. | 1. "Grilla del Día" activa. 2. Cinco pestañas en el orden de ADM-010. 3. Cuatro secciones en orden (la quinta llega en T6), una visible por vez, el nombre escrito se conserva y la pestaña activa queda a la vista. 4. Solo canchas. 5. Barra y tema se actualizan sin recargar. 6. Sin restos de otro tema. 7. Con Mercado Pago, solo falla esa sección; con la del negocio, "Datos del negocio" y "Tema" fallan juntas y "Reintentar" recupera las dos. |
| G2 (T4b) | 1. Abrir el panel con `mercadopago=conectado` y la API demorada. 2. Igual con `error`. 3. Con un valor desconocido. 4. Cerrar el aviso. 5. Cambiar de pestaña y volver. 6. Desconectar con la política de seña. | 1 y 2. "Configuración" en la sección "Mercado Pago", y aviso de éxito o de error. 3. Grilla, sin aviso. 4. El parámetro desaparece. 5. Se abre en "Datos del negocio". 6. Aparece el aviso de la política. |
| G7 (T4c) | 1. En datos, política y seña: modificar, descartar, modificar y guardar. 2. Escribir otra dirección, una en uso y ninguna. 3. Provocar un error al guardar la política. 4. Ver Mercado Pago conectado, sin conexión y revocado; cancelar las advertencias. 5. Repetir en los cinco temas y con teclado. | 1. "Sin cambios", "Cambios sin guardar" y "Cambios guardados"; descartar no envía pedidos. 2. Avisos y errores de ADM-055. 3. Mensaje y política anterior. 4. Textos y acciones de ADM-020 y ADM-021, sin pedidos al cancelar. 5. Utilizable y sin desborde. |
| G8 (T4d) | 1. Con cada tema vigente, elegir los otros cuatro. 2. Descartar. 3. Guardar y abrir la página pública. 4. Provocar un error. | 1. La vista previa toma los colores del elegido y el resto del panel no cambia; "Vigente" no se mueve. 2. Vuelve al vigente. 3. Panel y página pública cambian, sin recargar el panel. 4. Mensaje, selección conservada y panel con su tema anterior. |
| G3 (T5) | 1. Ingresar como empleado y abrir el panel con la consola de red. 2. Cargar, cobrar, bloquear, liberar y cancelar en la grilla. 3. Filtrar el historial y ver una devolución pendiente. 4. Editar una cancha y sus horarios. 5. Abrir el panel con `mercadopago=conectado`. 6. Ver una carga manual del dueño y una reserva de cliente. | 1. "Grilla del Día", "Canchas" y "Todas las Reservas", sin tarjetas. 2 a 4. Ningún 403 ni ruta solo del dueño; "Devolución pendiente" sin botón; importes visibles. 5. Grilla, sin aviso ni pedido a Mercado Pago. 6. La carga manual no muestra teléfono ni contacto; la de cliente, sí. |
| G4 (T5) | 1. Revisar barra y menú del empleado. 2. Abrir la raíz, la dirección de "Mis reservas" y "Mi Perfil". 3. Recargar el panel y el perfil con un tema distinto de "Oscuro". 4. Dejar el panel del dueño en "Configuración" e ingresar el empleado en otra pestaña. 5. Abrir "Mi Perfil" con los cuatro roles. 6. Recorrer como cliente e invitado la reserva. | 1. "Turnos Disponibles", "Panel Canchero", "Mi Perfil" y "Cerrar sesión". 2. Raíz a su negocio; "Mis reservas" redirige sin pedir reservas. 3. Sin destello. 4. El panel pasa al del empleado. 5. "Súper admin", "Admin", "Cliente" y "Plataforma". 6. Sin cambios. |
| G5 (T6) | 1. Dueño sin empleados abre la sección. 2. Envía el alta vacía y con datos inválidos. 3. Alta con un correo registrado. 4. Alta válida. 5. Desactivar y cancelar la confirmación. 6. Desactivar y confirmar; reactivar. 7. Repetir en los cinco temas y solo con teclado. | 1. "Todavía no hay empleados." y el botón "Agregar empleado". 2. Errores por campo y foco en el primero. 3. "El correo electrónico ya se encuentra en uso", sin perder lo escrito. 4. La ventana se cierra y aparece "Admin" activo. 5. Ningún pedido. 6. La insignia cambia sin recargar. 7. Utilizable y sin desborde. |
| G6 (T6) | 1. Empleado con el panel abierto en otro navegador. 2. El dueño lo desactiva. 3. El empleado hace una acción. 4. Intenta ingresar con la contraseña correcta y con una incorrecta. 5. El dueño lo reactiva y el empleado ingresa. | 3. La acción no se ejecuta y va al ingreso. 4. "Tu cuenta está desactivada. Consulta con el dueño del negocio." y "Credenciales inválidas". 5. Ingresa y ve el panel. |

## Fase 12: verificación final

- [ ] 12.1 Con el árbol limpio y la semilla recargada, correr las comprobaciones de cierre completas de backend y frontend. Criterio de hecho: todo en verde y sin omitidas, con los números frente a 0.4 y 0.5.
- [ ] 12.2 Revisar el alcance con `git diff --stat f811279..HEAD`. Criterio de hecho: solo archivos previstos, sin dependencias nuevas; cada desvío explicado.
- [ ] 12.3 Buscar en las líneas agregadas `any`, `eslint-disable`, `@ts-ignore` y `@ts-expect-error`. Criterio de hecho: ninguna aparición nueva.
- [ ] 12.4 Repasar los 13 criterios de éxito de `openspec/changes/configuracion-y-empleados/proposal.md` (read-only) y los escenarios de las cinco delta specs con su evidencia. Criterio de hecho: tabla en `openspec/changes/configuracion-y-empleados/apply-progress.md`.
- [ ] 12.5 Registrar lo no verificado: Firefox, lector de pantalla y teléfono real. Criterio de hecho: lista anotada.
- [ ] 12.6 Limpiar: recargar la semilla, detener los procesos propios, borrar guiones descartables y bases temporales, y recompilar el frontend sin `VITE_API_URL`. Criterio de hecho: puertos libres y árbol sin archivos sueltos.
- [ ] 12.7 (usuario) Publicar `desarrollo` y confirmar la CI en verde. Criterio de hecho: ejecución anotada.

## Fase 13: documentación

- [ ] 13.1 En `docs/producto/glosario.md` registrar la equivalencia de nombres (Súper admin = `DUENO`; Admin = `EMPLEADO`; Cliente = `JUGADOR`; Plataforma = `SUPER_ADMIN`), "Personal del negocio" y "Cuenta desactivada". Criterio de hecho: acorde con AUT-039 a AUT-041.
- [ ] 13.2 En `docs/producto/decisiones.md` marcar la enmienda de DP-05 como vigente y en `docs/producto/vision.md` quitar "Sin empleados por ahora". Criterio de hecho: sin contradicciones con las specs.
- [ ] 13.3 Actualizar los roles en `docs/arquitectura/adr/0002-multi-tenant.md`, `AGENTS.md` y `openspec/config.yaml`. Criterio de hecho: cuatro roles y quién tiene negocio.
- [ ] 13.4 En `docs/arquitectura/vision-general.md` agregar el módulo `empleados`, sus tres rutas, la matriz resumida y la pestaña "Configuración". Criterio de hecho: rutas al día.
- [ ] 13.5 Actualizar `.claude/skills/dominio-reservas/SKILL.md` (roles, permisos, desactivación, bloqueos de filas y teléfono del personal), `.claude/skills/prisma-migraciones/SKILL.md` (migraciones, restricciones y reversa) y `.claude/skills/testing-backend/SKILL.md` (roles de `payloadDePrueba` y la prueba de la matriz), sin tocar el frontmatter. Criterio de hecho: sin afirmaciones desactualizadas.
- [ ] 13.6 En `docs/operacion/despliegue.md` documentar el orden de despliegue (migraciones antes del código), la reversa en orden (respaldo y copia del script, detener el backend, ejecutar el script, desplegar el código anterior), la deriva conocida del valor `EMPLEADO` y que las cuentas convertidas no recuperan su rol. Criterio de hecho: pasos completos; no ejecutados en producción.
- [ ] 13.7 (usuario) Commit: `docs: documentar los empleados y la pestaña Configuración`.

## Fase 14: archivo (las ejecuta `sdd-archive`)

- [ ] 14.1 Fusionar las delta de `openspec/specs/autenticacion/spec.md` y `openspec/specs/negocios/spec.md` con el puente de formato de los archivos anteriores, aplicando las "Indicaciones para el archivo" y corrigiendo la mención de `panel-super-admin` como N.º 21 (es el 22). Criterio de hecho: 41 y 38 requisitos, sin identificadores duplicados.
- [ ] 14.2 Fusionar en `openspec/specs/administracion/spec.md`, `openspec/specs/reservas/spec.md` y `openspec/specs/canchas/spec.md`. Criterio de hecho: 68 y 49 requisitos; `canchas` con la misma cantidad que antes; los requisitos no tocados, idénticos.
- [ ] 14.3 Marcar el N.º 21 como `hecho` en `docs/producto/hoja-de-ruta.md`, escribir `openspec/changes/configuracion-y-empleados/archive-report.md` con los pendientes y mover la carpeta a `openspec/changes/archive/`. Criterio de hecho: informe completo y casillas al día.
- [ ] 14.4 (usuario) Commit: `docs(openspec): archivar configuracion-y-empleados y fusionar sus specs`. Recién con T5 o posterior cerrado se integra en `main`.

## Trazabilidad de requisitos

Requisitos nuevos y modificados de las delta specs.

| Requisito | Tareas |
|---|---|
| AUT-004 (ingreso) | 5.1, 6.1, 6.4 |
| AUT-005 (mensaje uniforme) | 6.1, 6.4, G6 |
| AUT-006 (token de acceso) | 1.6, 1.7, 5.1 |
| AUT-008 (verificación del token) | 6.1, 6.3 |
| AUT-009 (acceso por rol) | 1.7, 3.1 a 3.4 |
| AUT-012 (sesión en el cliente) | 10.6, G4 |
| AUT-014 (rutas del frontend) | 10.7, G4 |
| AUT-015 (roles y vínculo) | 1.3, 1.5, 1.7, 5.1 |
| AUT-016 (sesiones) | 7.1, 7.4 |
| AUT-017 (renovación) | 6.1, 6.5 |
| AUT-032 (consulta del perfil) | 4.3, 6.1 |
| AUT-033 (edición del perfil) | 4.3 |
| AUT-039 (personal y desactivado) | 6.1 a 6.5, 7.1, 7.3 |
| AUT-040 (matriz) | 3.1 a 3.4, 4.1, 4.2, 5.2, 6.2, 7.2 |
| AUT-041 (rol en "Mi Perfil") | 10.10, G4 |
| NEG-009 (un dueño, varios empleados) | 1.1 a 1.5 |
| NEG-029 (nombre en la barra) | 10.8, G4 |
| NEG-032 (destino de turnos) | 10.8, G4 |
| NEG-035 (alta) | 5.1, 5.3 a 5.6 |
| NEG-036 (listado) | 5.1, 5.5, 5.6 |
| NEG-037 (desactivar y reactivar) | 7.1, 7.4 a 7.6 |
| NEG-038 (aislamiento) | 5.1, 7.1, 7.5 |
| ADM-001 (router de administración) | 3.1 a 3.3 |
| ADM-008 (listado completo) | 4.1, 4.2, 10.1, 10.3 |
| ADM-009 (acceso al panel) | 10.7, 10.8, G3, G4 |
| ADM-010 (estructura del panel) | 9.1, 9.2, 9.5, G1 |
| ADM-016 (invitado y contacto) | 10.3, 10.9, G3 |
| ADM-017 (reembolso) | 3.1, 10.9, G3 |
| ADM-018 (seña) | 8.1 a 8.3, 9b.3, G0, G1, G7 |
| ADM-019 (solo su negocio) | 4.2, 10.9, G3 |
| ADM-020 (sección Mercado Pago) | 9.4, 9.5, 9b.4, G1, G7 |
| ADM-021 (conectar y desconectar) | 9.4, 9b.4, G2, G7 |
| ADM-022 (retorno de Mercado Pago) | 9.1, 9.4, 9.5, 9.6, G2 |
| ADM-024 (política de cobro) | 8.2, 9.4, 9b.3, G0, G2, G7 |
| ADM-035 (estadísticas del período) | 10.9, G3 |
| ADM-039 (pestaña Estadísticas) | 9.1, 10.9, G1, G3 |
| ADM-045 (detalle de la reserva) | 10.3, 10.9, G3 |
| ADM-052 (consulta del negocio) | 3.3, 4.1 |
| ADM-054 (acceso y aislamiento) | 3.1, 3.3, 4.1, 4.3 |
| ADM-055 (datos del negocio) | 9.4, 9.5, 9b.2, G1, G7 |
| ADM-057 (menú por rol) | 10.8, G4 |
| ADM-059 (tema por negocio) | 10.5, 10.8, 10.11, G4 |
| ADM-062 (sección Tema) | 9.4, 9.5, 9c.1, 9c.2, G1, G8 |
| ADM-066 (pestaña Configuración) | 9.2 a 9.5, 9b.1, 11.5, G1, G7 |
| ADM-067 (panel según el rol) | 10.9, G3, G6 |
| ADM-068 (sección Empleados) | 11.1 a 11.5, G5, G6 |
| RES-013 (agenda diaria) | 4.1, 4.2, 10.1, 10.3 |
| RES-014 (transiciones) | 4.2, 4.3 |
| RES-016 (alta manual) | 4.1 a 4.3, 10.1 |
| RES-017 (control de acceso) | 3.1, 3.4 |
| RES-041 (pedido de bloqueo) | 3.1, 4.1, 4.2 |
| RES-042 (vista previa) | 4.1, 4.3 |
| RES-043 (creación en lote) | 3.6, 3.7, 4.1, 4.3 |
| RES-044 (liberación) | 3.6, 3.7, 4.2, 4.3 |
| RES-045 (un bloqueo no es reserva) | 4.3 |
| RES-049 (teléfono del personal) | 10.1 a 10.3, G3 |
| CAN-011 (protección de canchas) | 3.1, 3.3, 4.1, 4.2 |
| CAN-016 (canchas del panel) | 3.3, 4.1, 4.2 |
