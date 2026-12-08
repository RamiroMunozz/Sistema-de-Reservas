# Progreso de aplicación: politica-cobro

Modo: TDD estricto. Entrega: `ask-on-risk`, cadena `stacked-to-main` (commits secuenciales en `desarrollo`, hechos por el usuario). Base: `b527ec2`.

## Estado

- Completas: 0.1, 0.2 y 1.1 a 1.18 (20 tareas). 1.12 hecha por el usuario en `d9ee2a7`.
- Pendiente inmediata: 1.19 (usuario): commit de T1c.
- Siguiente tramo: T2 (2.1 a 2.5), sin empezar.
- 1.7 confirmada: el usuario commiteó `f6cbc90`; su salida (transmitida por el orquestador) muestra que `migrate deploy` aplicó `20261208163641_politica_cobro` en la base de desarrollo (5433) y que `prisma generate` terminó correctamente. Esto cierra el aviso de `EPERM` de más abajo.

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

## T1b: regla pura y derivaciones (1.8 a 1.11, sobre `cb408de`)

Red de seguridad antes de editar: `test:unit` 1014 de 1014 y `tsc` sin errores.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.8 | `politicaCobro.test.ts` | Unidad | N/A (archivo nuevo) | `Cannot find module '../src/modules/bookings/politicaCobro.js'` | 13 de 13 | Tres políticas, redondeo, política sin regla y 7 casos trasladados de `sena.test.ts` | No hizo falta |
| 1.9 | `politicaCobro.test.ts` | Unidad | 13 de 13 | 11 fallan (funciones inexistentes), 13 pasan | 24 de 24 | Total, seña, reembolsado, `AMOUNT_MISMATCH`, duplicado, cobro con cada medio, precedencia, saldo no negativo, monto numérico y dato heredado | No hizo falta |
| 1.10 | `politicaCobro` y `reservaInvitadoCrear` | Unidad | Incluida en la inicial | La importación nueva falló en 1.8 | 67 de 67 | Omitida: traslado de código | No hizo falta |
| 1.11 | Suite completa | Unidad y base | No aplica | No aplica | `npm test` 1323 de 1323 | No aplica | Sin cambios adicionales |

Pruebas nuevas: 24 casos (7 trasladados). Funciones puras nuevas: `condicionesDeCobro`, `cobradoOnline`, `saldoPendiente`, `derivarMedioFinal` y `montoCobrado`; `calcularSena` se trasladó.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/politicaCobro.test.ts tests/reservaInvitadoCrear.test.ts`: 67 de 67 |
| Verificación en ejecución | N/A: funciones puras sin consumidor nuevo; la seña del invitado no cambia. Además, `migrate deploy`, `db seed` y `npm test` en `reservas_prueba`: 1323 de 1323 (68 archivos) |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1031 de 1031; `git diff --check` sin avisos |
| Límite de reversa | `politicaCobro.ts` y su prueba, restitución de `sena.ts`, `sena.test.ts` y la importación en `reservaInvitado.service.ts` |

Archivos (372 líneas: 317 altas y 55 bajas):

- `backend/src/modules/bookings/politicaCobro.ts` (nuevo, 112)
- `backend/tests/politicaCobro.test.ts` (nuevo, 204)
- `backend/src/modules/public/reservaInvitado.service.ts` (1 alta, 1 baja)
- `backend/src/modules/public/sena.ts` (borrado, 16)
- `backend/tests/sena.test.ts` (borrado, 38)

Desvíos: ninguno. Hasta T4, `MINUTOS_DE_VENCIMIENTO` del servicio de invitado convive con `MINUTOS_PARA_PAGAR`.

## T1c: política del dueño y lecturas públicas (1.13 a 1.18, sobre `a8edec3`)

Red de seguridad antes de editar: `test:unit` 1031 de 1031, `tsc` sin errores y las cuatro suites existentes del tramo 49 de 49 en `reservas_prueba`.

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.13 y 1.15 | `politicaCobroDueno.test.ts` | Unidad, HTTP | N/A (archivo nuevo) | 12 fallan (404 en lugar de 200 o 400); los de 401 y 403 pasan por la guarda del router | 38 de 38 junto con `aislamientoAdmin` | Tres políticas, dos lecturas distintas, cuatro cuerpos inválidos, identificador ajeno y negocio inexistente | No hizo falta |
| 1.14 y 1.15 | `aislamientoAdmin.test.ts` | Base | 49 de 49 con las otras tres suites | 3 fallan (404 en lugar de 200) | Incluidas en las 38 | Consulta inicial, cambio sin tocar B y política en línea sin conexión | No hizo falta |
| 1.16 y 1.17 | `negociosPorSlug`, `detalleCanchaPublico`, `resolutorNegocio` | Base y unidad | Incluida en las 49 | 7 fallan (sin `politicaCobro` ni `depositPercent`) | 68 de 68 con las cinco suites | Política por defecto y cambiada; porcentaje en listado y detalle | No hizo falta |
| 1.18 | Suite completa | Unidad y base | No aplica | No aplica | `npm test` 1342 de 1342 | No aplica | Sin cambios adicionales |

Pruebas nuevas: 19 casos (15 sin base y 4 con base). Sin funciones puras nuevas ni pruebas de aprobación.

| Evidencia de la unidad | Resultado |
|---|---|
| Prueba específica | `npx.cmd vitest run` de las cinco suites del tramo: 68 de 68 |
| Verificación en ejecución | Backend en el puerto 3100 contra `reservas_prueba`, con el dueño de la semilla: GET 200 `SENA`; PATCH 200 `EN_EL_LUGAR`, visible en `/negocios/principal`; valor ajeno 400 con `errors`; sin token 401; `depositPercent` 30 en listado y detalle; restaurado a `SENA`. Se detuvo solo ese servidor |
| Cierre | `tsc` sin errores; `test:unit` (base inalcanzable) 1046 de 1046; `npm test` 1342 de 1342 (69 archivos); `git diff --check` sin avisos |
| Límite de reversa | Módulos `admin`, `negocios` y `courts`, y las cinco pruebas del tramo |

Archivos (366 líneas: 351 altas y 15 bajas):

- `backend/src/modules/admin/admin.dto.ts`, `admin.service.ts`, `admin.controller.ts` y `admin.routes.ts`
- `backend/src/modules/negocios/negocio.service.ts` y `negocio.controller.ts`
- `backend/src/modules/courts/court.service.ts`
- `backend/tests/politicaCobroDueno.test.ts` (nuevo, 166)
- `backend/tests/aislamientoAdmin.test.ts`, `negociosPorSlug.test.ts`, `detalleCanchaPublico.test.ts` y `resolutorNegocio.test.ts`

Desvíos: ninguno respecto de D15 y D16. Agregado menor: las rutas de la política responden 404 "Negocio no encontrado." si el negocio del token no existe, con `traducirNoEncontrado`.
