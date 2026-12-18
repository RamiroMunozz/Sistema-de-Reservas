# Avance de la aplicación: pagina-publica-negocio (N.º 16)

## Tramo T1a (fase 1, tareas 1.1 a 1.10, 1.12 y 1.13), 2026-12-18

Modo: TDD estricto en el backend. Base: solo `reservas_prueba` (puerto 5434). Sin commits.

### Tareas

Hechas: 1.1 a 1.10, 1.12 y 1.13. No hechas por diseño: 1.11 (orquestador), 1.14 y 1.15 (usuario).

### Ciclo RED / GREEN observado

| Tarea | RED (salida real) | GREEN |
|---|---|---|
| 1.1 | `migracionDireccionesAnteriores.test.ts`: 7 de 7 fallan con `relation "negocio_direcciones_anteriores" does not exist` | 1.3: 8 de 8 (se agregó la prueba de `P2002`) |
| 1.4 | `resolutorNegocio.test.ts`: falla 1; `where` recibido `{ slug, activo: true }` frente al esperado con `OR`. El caso nuevo (slug vigente por alias) pasa por accidente (doble de Prisma) | 9 de 9 |
| 1.5 | `negociosPorSlug.test.ts`: 3 fallan con 404 (consulta 200, catálogo/cancha/disponibilidad 200, reserva de invitado 201). Pasan por accidente: 404 del inactivo y slug vigente | 25 de 25 |
| 1.7 | `altaNegocio.test.ts`: 2 fallan con `expected 201 to be 409` (alias de activo y de inactivo). Pasan por accidente: slug libre y carrera de dos altas (resguardo `UNIQUE` y `P2002`) | 18 de 18 |

### Archivos

- Nuevos: `backend/prisma/migrations/20261218120000_direcciones_anteriores/migration.sql`, `backend/src/modules/negocios/direcciones.ts`, `backend/tests/migracionDireccionesAnteriores.test.ts`.
- Modificados: `backend/prisma/schema.prisma`, `backend/src/modules/negocios/negocio.service.ts`, `backend/tests/resolutorNegocio.test.ts`, `backend/tests/negociosPorSlug.test.ts`, `backend/tests/altaNegocio.test.ts`, `backend/tests/clasificacion/archivosConBase.ts`.

### Cierre

- `tsc --noEmit`: sin errores.
- Control de clasificación (`test:unit`, sin base): 1493 de 1493 (61 archivos; línea base 1492 más 1).
- `migrate deploy` (sin pendientes tras aplicar la nueva) y semilla (con `tsx.cmd prisma/seed.ts`).
- `npm test` completo con base: 2098 de 2098 (93 archivos; línea base 2081 en 92 más 17 pruebas y 1 archivo).
- Sin `any` nuevo. Sin procesos levantados.

### Líneas del tramo (altas + bajas): 402

- Código: 66 (`schema.prisma` 16, `negocio.service.ts` 13, `direcciones.ts` 37).
- Pruebas: 310 (`migracionDireccionesAnteriores` 148, `negociosPorSlug` 102, `altaNegocio` 36, `resolutorNegocio` 23, `archivosConBase` 1).
- Migración: 26 (incluye cabecera y reversa manual).
- Pasa de 400 por 2 líneas: decisión del usuario (no se cortó ni se decidió `size:exception`).

### Desvíos y hallazgos

- `prisma generate` dio `EPERM` al renombrar la DLL del motor, pero el cliente JS y los tipos quedaron actualizados (comprobado en `index.d.ts` e `index.js`); `tsc` y las pruebas lo confirman. Conviene regenerar con los procesos de Node cerrados.
- `prisma migrate dev --create-only` creó la carpeta `20261218183241_direcciones_anteriores`; se renombró a `20261218120000_...` antes de aplicarla.
- `prisma db seed` falla desde el agente (`"tsx" no se reconoce`, PATH): se usó `./node_modules/.bin/tsx.cmd prisma/seed.ts`.
- El mensaje de un error de consulta cruda trae el código de PostgreSQL (`23505`) y no el nombre del índice: la prueba de unicidad afirma el código y comprueba el nombre del índice en `pg_indexes`. La FK sí trae su nombre.
- Prisma 5.22 (sin verificar con Context7, ahora observado en ejecución): `direccionesAnteriores: { some: { slug } }` dentro de un `OR` funciona (resolución por alias en las seis rutas); el `P2002` de `negocio_direcciones_anteriores_slug_key` llega con `meta.target` que contiene `slug` (`violaUnicidadDe(error, "slug")` da `true`). El `meta.target` del `P2002` de un `INSERT` por el cliente es lo observado; la consulta SQL exacta (`EXISTS`) no se inspeccionó.
- La prueba de concurrencia de dos altas con el mismo slug libre ya pasaba antes del bloqueo (resguardo); el bloqueo asesor global se verifica de forma específica en T1b (2.10 y 2.11).

### Sin verificar

- 1.11 (orquestador): migración desde cero en base vacía y `curl` con un alias por SQL.
- Bloqueo `pg_advisory_xact_lock(5, 0)` bajo carrera real (T1b, 2.10 y 2.11).

## Tramo T1b (fase 2, tareas 2.1 a 2.12 y 2.14), 2026-12-18

Modo: TDD estricto en el backend. Base: solo `reservas_prueba` (puerto 5434). Sin commits. Tramo completo, sin cortes.

### Tareas

Hechas: 2.1 a 2.12 y 2.14. No hechas por diseño: 2.13 (orquestador) y 2.15 (usuario). 0.5 (Context7) quedó sin consulta previa: Zod 4.6.7 ya estaba instalado y el comportamiento se observó en ejecución (2.1).

### Ciclo RED / GREEN / mutación observado

| Tarea | RED (salida real) | GREEN |
|---|---|---|
| 2.1 | `slugNegocio.test.ts`: 17 de 17 casos nuevos fallan con `TypeError: Cannot read properties of undefined (reading 'parse')` (importaciones sin definir) | 2.2: 58 de 58 |
| 2.4 | `edicionNegocio.test.ts`: 21 de 25 fallan (`expected 404 to be 200` x8, `to be 400` x3, `to be 409` x3, slug viejo en el enlace anterior, forma del GET). Pasan por accidente (resguardo): 401 sin token, 403 de `JUGADOR`, 403 de `SUPER_ADMIN` y el 404 de `PATCH /admin/negocio/<id>` (Express) | 2.5 y 2.6: 25 de 25 |
| 2.8 | 4 de 10 casos nuevos fallan (volver a una dirección propia: alias duplicado; sexto cambio: 6 anteriores; descartada: 409 en vez de 200; tope lleno: 6 anteriores). Pasan por accidente 6: primer cambio, mismo slug, solo nombre, orden, 409 de inactivo y falla a mitad (la revierte la transacción) | 2.9: 35 de 35 |
| 2.10 | No hay RED: el bloqueo existe desde 1.8 y 2.6, así que los 4 escenarios (5 repeticiones cada uno) pasan al primer intento (resguardo) | 4 de 4 |
| 2.11 (mutación) | Sin `pg_advisory_xact_lock(5, 0)` falla solo el escenario (d), dos cambios del mismo negocio a la vez: `expected [ 200, 409 ] to deeply equal [ 200, 200 ]` (el segundo choca con la dirección anterior repetida). Los escenarios (a), (b) y (c) no fallan sin el bloqueo | Restaurado; 4 de 4; `git diff` de `direcciones.ts` solo con las adiciones del tope |

Límite de la prueba (2.11): (a) dos cambios al mismo slug libre, (b) alta contra cambio y (c) cambio contra pedido de la dirección anterior los garantizan igual el `UNIQUE` de `negocios.slug` (que da `P2002` traducido al 409) y la visibilidad atómica de cada transacción; el bloqueo es defensa en profundidad para ellos y es imprescindible para (d).

### Archivos

- Nuevos: `backend/tests/edicionNegocio.test.ts`, `backend/tests/concurrenciaSlugs.test.ts`.
- Modificados: `backend/src/modules/negocios/negocio.dto.ts` (`nombreNegocioSchema`, `edicionNegocioSchema`, `EdicionNegocioDTO`), `negocio.service.ts` (`NegocioDelDueno`, `obtenerDelDueno`, `editarDelDueno`), `negocio.controller.ts` (`obtenerDelDueno`, `editarDelDueno`), `direcciones.ts` (`TOPE_DIRECCIONES_ANTERIORES`, `descartarExcedentes`), `backend/src/modules/admin/admin.routes.ts` (`GET` y `PATCH /negocio`), `backend/tests/slugNegocio.test.ts` y `backend/tests/clasificacion/archivosConBase.ts` (las dos pruebas nuevas).

### Cierre

- `tsc --noEmit`: sin errores. Sin `any` nuevo.
- Control de clasificación (`test:unit`, sin base): 1510 de 1510 (61 archivos; 1493 más 17).
- `migrate deploy` sin pendientes y semilla recargada (`tsx.cmd prisma/seed.ts`).
- `npm test` con base: 2154 de 2154 (95 archivos; 2098 más 35 de `edicionNegocio`, 4 de `concurrenciaSlugs` y 17 de `slugNegocio`). Zod 4.6.7 (sin `npm ci`).
- Sin procesos levantados.

### Líneas del tramo (altas + bajas)

| Punto | Código | Pruebas | Total |
|---|---|---|---|
| 2.7 (hasta `PATCH` base, sin reactivación ni tope) | 161 (`admin.routes` 4, `negocio.controller` 31, `negocio.dto` 27, `negocio.service` 99) | 447 (`slugNegocio` 85, `edicionNegocio` 360, `archivosConBase` 2) | 608 |
| Final (tramo completo) | 206 (`admin.routes` 4, `direcciones` 26, `negocio.controller` 31, `negocio.dto` 27, `negocio.service` 118) | 755 (`slugNegocio` 85, `edicionNegocio` 514, `concurrenciaSlugs` 154, `archivosConBase` 2) | 961 |

Sin migración en este tramo. Pasa de 400 en los dos puntos; no se decidió corte ni `size:exception` (lo decide el usuario).

### Desvíos y hallazgos

- Sin desvíos del diseño. Detalle de D6: `editarDelDueno` lee las direcciones anteriores propias dentro de la misma consulta del negocio y la reactivación se decide en memoria; `slugOcupadoPorOtro` solo se llama cuando no es reactivación (su `NOT: { id }` ya excluye al propio negocio).
- La reversión por "falla a mitad" se forzó con una dirección anterior de otro negocio igual al slug vigente del propio: el `create` del alias falla con `P2002` y el 409 es el de la operación.
- Con el `superRefine` del objeto y los dos campos ausentes, Zod 4.6.7 informa los dos errores (`nombre` y `slug`) con el mismo mensaje.
- El control de clasificación falla mientras una prueba registrada en `archivosConBase.ts` no existe: en 2.7 fue el único fallo esperado.

### Sin verificar

- 2.13 (orquestador): HTTP real con dos dueños, 400, 409, 403 y dos `PATCH` en paralelo.
- 0.5 con Context7 (Zod): solo observado en ejecución con 4.6.7; Zod 4.4.3 no se probó.
