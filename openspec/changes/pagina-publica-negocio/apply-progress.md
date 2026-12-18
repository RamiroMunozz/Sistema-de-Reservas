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
