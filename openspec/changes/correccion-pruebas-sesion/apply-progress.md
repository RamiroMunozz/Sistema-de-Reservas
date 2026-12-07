# Progreso de apply: correccion-pruebas-sesion

## T1 (sesión): completo, tareas 1.1 a 1.7

Modo: Strict TDD (backend). Casi todo es caracterización: no hay RED honesto.

| Tarea | Resultado |
|---|---|
| 1.1 | Refactor sin RED: borrado el `orderBy` duplicado de `crearSesion`. `limiteSesiones` y los casos AUT-030 con base siguen en verde. |
| 1.2 | Nota de orden de bloqueos en `.claude/skills/dominio-reservas/SKILL.md` (línea 64). |
| 1.3 | Caracterización `db` caso A (`crearSesion`), sin RED. No vacuidad: retener una fila de otro usuario hace fallar la prueba ("La operación debía rechazarse por lock_timeout"). Hallazgo: la alteración del diseño (retener la sesión revocada) NO falla, porque el `deleteMany` de `crearSesion` también espera esa fila y da 55P03; no sirve como alteración. |
| 1.4 | Caracterización `db` caso B (`renovar`), sin RED. No vacuidad: retener `randomUUID()` en lugar de la sesión hace fallar la prueba. |
| 1.5 | AUT-023 contadores separados, con ingreso correcto (200, `crearSesion` una vez). No vacuidad: `/login` con `limitadorRenovacion` da 429 y la prueba falla (esperaba 200). Revertido. |
| 1.6 | AUT-023 el 429 del cupo cuenta como fallo. No vacuidad: `requestWasSuccessful` que excluye 429 hace que `renovar` se llame 31 veces y la prueba falla. Revertido. |
| 1.7 | `tsc --noEmit` limpio; `test:unit` 920 de 920; `npm test` contra `reservas_prueba` (5434) 1185 de 1185. Sin alteraciones residuales en el diff. |

Forma observada del error de `lock_timeout` bajo Prisma 5.22: `PrismaClientKnownRequestError`, `code` `P2010`, `meta` `{ code: "55P03", message: "ERROR: canceling statement due to lock timeout" }`; el mensaje contiene "Code: `55P03`". Se asevera por el mensaje con `55P03`, como dice D3.

Rótulos NEG: no caen en T1. 23505 / `negocios_slug_key`: es de T2.4, sin observar todavía.

Líneas de T1: aprox. +160 / -5 (concurrencia +119/-1, rutasSesion +40 netas, sesion.service -1, SKILL +1/-1).

Pendiente del usuario: revisión de Gentle AI del tramo y commit (sugerencia: `test(sesion): cubrir lock_timeout y AUT-023; refactor del orderBy`). (T1 ya commiteado: `1a6657c`.)

## T2a (pruebas `db`): completo, tareas 2.1 a 2.7

Modo: Strict TDD (backend). Todo es caracterización de comportamiento existente: no hay RED honesto en ninguna tarea. Safety net previo: 4 archivos tocados, 67 de 67 en verde.

| Tarea | Resultado |
|---|---|
| 2.1 | Barrido con dos negocios en `aislamientoReservasPagos.test.ts`. Sin RED. No vacuidad: `negocioId` ajeno en el `where` del barrido hace que las dos vencidas queden `PENDING` y la prueba falle; revertido. |
| 2.2 | `contenidoSemilla.test.ts` nuevo (5 pruebas, solo lectura, sin importar `seed.ts`). Sin RED. No vacuidad: rol esperado del dueño cambiado a `JUGADOR` falla ("expected 'DUENO' to be 'JUGADOR'"); revertido. |
| 2.3 | Agregado a `archivosConBase.ts` (entre `concurrenciaReservas` y `integration`). `test:unit` con `DATABASE_URL` inalcanzable: 920 de 920 (incluye `controlClasificacion`). |
| 2.4 | INSERT con slug repetido en `migracionNegocios.test.ts`. Sin RED. No vacuidad: slug libre inserta sin error y la prueba falla ("expected 1 to be an instance of Error"); revertido. |
| 2.5 | `depositPercent` posterior (PAG-022) en `aislamientoAdmin.test.ts`. Sin RED. No vacuidad: `booking.updateMany` temporal en `updateDepositPercent` deja `depositAmount` en 1 y falla ("expected 1 to be 400"); revertido. |
| 2.6 | Cancha inactiva (CAN-001) en `negociosPorSlug.test.ts`. Sin RED. No vacuidad: crearla activa hace fallar el caso nuevo y el existente "lista solo las canchas"; revertido. |
| 2.7 | `tsc --noEmit` limpio; `test:unit` 920 de 920; `npm test` contra `reservas_prueba` (5434) 1194 de 1194 (1185 de T1 + 9 pruebas nuevas). Sin alteraciones residuales (`git status`: solo 5 archivos de prueba modificados y `contenidoSemilla.test.ts` nuevo; `barridoVencidas.ts` y `admin.service.ts` sin cambios). |

Forma observada del 23505 bajo Prisma 5.22 (`$executeRaw`): mensaje `Invalid \`prisma.$executeRaw()\` invocation: Raw query failed. Code: \`23505\`. Message: \`Key (slug)=(principal) already exists.\``. NO trae el nombre del índice `negocios_slug_key` (sí existe en la base). La prueba asevera `23505` y además `Key (slug)=(principal) already exists` (en lugar de `negocios_slug_key`), más una sola fila con slug `principal`. Desvío menor del diseño (que decía conservar solo `23505` si faltaba el nombre).

Desviaciones del diseño:
- 2.5: la reserva de invitado creada en `FECHA_RESERVA` rompía las pruebas de métricas y de listado completo de A (cuentan todas las reservas del negocio, no solo del día). Se creó en esa fecha igual (12:00, sin solaparse) pero se borra en un `finally` dentro del mismo caso; el `describe` "seña" corre antes que esas pruebas.
- 2.1: la alteración de no vacuidad usó un UUID inexistente en lugar de `negocioA.id` (el servicio no conoce los ids de la prueba); sigue haciendo fallar la prueba.

Líneas de T2a (autoradas): +189 / -1 (aislamientoReservasPagos +49, aislamientoAdmin +36, migracionNegocios +19, negociosPorSlug +18/-1, archivosConBase +1, contenidoSemilla +65 nuevo). Dentro de la estimación 145-205 y del presupuesto de 400.

Pendiente del usuario: revisión de Gentle AI del tramo y commit (sugerencia: `test(negocios): cubrir barrido, semilla, slug y seña posterior`). T2b (2.8 a 2.12) sin aplicar.
