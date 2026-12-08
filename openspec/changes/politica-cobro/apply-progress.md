# Progreso de aplicación: politica-cobro

Modo: TDD estricto. Entrega: `ask-on-risk`, cadena `stacked-to-main` (commits secuenciales en `desarrollo`, hechos por el usuario). Base: `b527ec2`.

## Estado

- Completas: 0.1, 0.2 y 1.1 a 1.6 (8 tareas).
- Pendiente inmediata: 1.7 (usuario): commit de T1a y migración en la base de desarrollo.
- Siguiente tramo: T1b (1.8 a 1.12), sin empezar.

## Línea de base (0.2, sobre `b527ec2`)

`tsc` sin errores; `test:unit` 1014 de 1014 (49 archivos); `npm test` 1298 de 1298 (67 archivos); en `frontend`, lint y build correctos.

## Evidencia TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.1 a 1.3 | `migracionPoliticaCobro.test.ts` | Base | N/A (archivo nuevo); línea de base 1298 de 1298 | 6 fallan, 1 pasa (resguardo) | 7 de 7 | Negocio nuevo y existente; par completo aceptado; medio sin instante e instante sin medio rechazados | Consulta de la política extraída a `leerPolitica` |
| 1.4 | `migracionPoliticaCobro.test.ts` | Base | 7 de 7 | Esperado `EN_EL_LUGAR`, recibido `SENA` | 8 de 8 | Crear con política, cambiarla y no tocar otro negocio | No hizo falta |
| 1.5 | `altaNegocio.test.ts` | Base | Incluida en la línea de base | Sin RED (resguardo, así lo pide la tarea) | 23 de 23 junto con 1.1 a 1.4 | No aplica | No hizo falta |
| 1.6 | Documento | No aplica | No aplica | No aplica | No aplica | Omitida: solo documentación | No aplica |

Pruebas nuevas: 8 (todas con base). Sin funciones puras nuevas ni pruebas de aprobación.

El cambio en `vistaAdmin.ts` y en `reservasDePrueba.ts` respondió a un fallo observado de `tsc` (columnas nuevas en el tipo de `Booking`); no cambia ninguna respuesta.

## Evidencia de la unidad T1a

| Evidencia | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run migracionPoliticaCobro altaNegocio`: 23 de 23 |
| Verificación en ejecución | `migrate deploy`, `db seed` y `npm test` en `reservas_prueba`: 1306 de 1306; `migrate diff` vacío |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1014 de 1014; `git diff --check` sin avisos |
| Límite de reversa | Esquema (con una migración nueva de reversa), `vistaAdmin.ts`, pruebas, ayudantes y skill `prisma-migraciones` |

## Archivos (246 líneas: 236 altas y 10 bajas)

- `backend/prisma/schema.prisma`
- `backend/prisma/migrations/20261208163641_politica_cobro/migration.sql` (nuevo)
- `backend/src/modules/bookings/vistaAdmin.ts`
- `backend/tests/migracionPoliticaCobro.test.ts` (nuevo)
- `backend/tests/altaNegocio.test.ts`
- `backend/tests/ayudantes/negociosDePrueba.ts`
- `backend/tests/ayudantes/reservasDePrueba.ts`
- `backend/tests/clasificacion/archivosConBase.ts`
- `.claude/skills/prisma-migraciones/SKILL.md`

## Desvíos y avisos

- Desvío menor: el diseño no listaba el ajuste de tipos en `vistaAdmin.ts` ni en `reservasDePrueba.ts`.
- El orden de las columnas de `bookings` en la migración es el que generó Prisma, distinto del ejemplo de D2; el contenido es el mismo.
- `prisma generate` terminó con `EPERM` al reemplazar `query_engine-windows.dll.node` (el archivo estaba en uso; no se identificó el proceso). Los tipos y el JavaScript del cliente sí quedaron regenerados y las pruebas pasan. Falta repetir `npx prisma generate` con los procesos de Node del backend detenidos.
- El cliente regenerado ya espera las columnas nuevas: un backend local que se reinicie contra la base de desarrollo fallará hasta aplicar la migración allí (tarea 1.7).
