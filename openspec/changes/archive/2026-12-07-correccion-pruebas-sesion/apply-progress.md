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

## T2b (pruebas `unit` y texto): completo, tareas 2.8 a 2.12

Modo: Strict TDD (backend). Caracterización sin RED honesto. Safety net previo: metricasAdmin y reservaInvitadoCrear, 63 de 63.

| Tarea | Resultado |
|---|---|
| 2.8 | Dos casos nuevos en `metricasAdmin.test.ts` (ADM-005 conteo con `COMPLETED`; ADM-006 recaudación 0 y `confirmedCount` 0), tipo del ayudante ampliado. Sin RED. No vacuidad: `b.status !== "CANCELLED"` en `admin.service.ts` hace fallar los dos nuevos (y dos existentes); revertido. |
| 2.9 | `expect(crearReserva).not.toHaveBeenCalled()` en el caso S5; el `beforeEach` ya hace `mockReset` de `crearReserva`. Sin RED. No vacuidad: pedir a 60 minutos hace fallar el caso (503 en lugar de 400, falla en la aserción de estado antes de la nueva); la aserción nueva no se puede aislar sola porque un 400 correcto ya implica que no se creó la reserva. Revertido. |
| 2.10 | Rótulos corregidos (ver abajo). `rg "NEG-0(0[1-9]|1[0-2])" backend/tests` leído contra la spec; NEG-013 a NEG-023 recorridos: todos correctos, sin cambio. |
| 2.11 | Confirmado: la delta NEG-002/003 dice `negocio.slug` y `altaNegocio.test.ts:100` lo prueba. Sin cambios. |
| 2.12 | `tsc --noEmit` limpio; `test:unit` 922 de 922; `npm test` contra `reservas_prueba` 1196 de 1196. `git status`: solo 9 archivos de prueba; `admin.service.ts` sin cambios. |

Rótulos (confirmados contra el contenido): `migracionNegocios` NEG-012 a NEG-011 (negocio principal; sin huérfanos), NEG-007 a RES-036 (trigger y rutas de creación; los de `:153/:159/:224` del diseño corresponden a estos tras el desplazamiento de líneas de T2a); `metricasAdmin`, `aislamientoAdmin` (encabezado), `aislamientoReservasPagos` (encabezado y "reserva del jugador") y `cancelacionBajoBloqueo` a NEG-010; `validacionReservas` a NEG-010 y RES-036; `altaNegocio` encabezado a NEG-002 a NEG-004 y NEG-007 a NEG-009 (los casos cubren formato, reservados, unicidad, alta, alcance y un dueño por negocio; ninguno prueba NEG-005, 006, 010 ni 011); `negociosPorSlug` encabezado a NEG-005, NEG-006, NEG-010 y el `describe` de `GET /negocios/:slug` a NEG-005, NEG-006. Sin cambio y ya correctos: `migracionNegocios` NEG-004, NEG-001 y la prueba NEG-011 original; `contenidoSemilla` NEG-012; NEG-010 de `depositPercent`, `validacionCanchas` y `aislamientoAdmin:312`.

Líneas de T2b: +48 / -15 (metricasAdmin +36/-2, migracionNegocios +5/-5, resto 1 a 2 líneas por archivo). Muy bajo el presupuesto.

Pendiente del usuario: revisión de Gentle AI y commit (sugerencia: `test(negocios): cubrir COMPLETED y S5 y corregir rótulos NEG`). T3 y T4 sin aplicar.

## T3 (página del invitado): completo, tareas 3.1 a 3.5 (3.6 manual y 3.7 final a cargo del orquestador y el usuario)

Modo: sin pruebas automáticas (el frontend no las tiene hasta `calidad-ci`); verificación con lint y build. Solo se toca `frontend/src/pages/ReservaInvitadoPage.tsx`.

| Tarea | Resultado |
|---|---|
| 3.1 | `useRef` importado; `SEPARACION_MINIMA_MS = 10_000` con comentario; `ultimaConsultaRef = useRef(0)`; `consultar` fija la referencia antes del `await`. |
| 3.2 | `consultarSiEstaVisible` retorna si `Date.now() - ultimaConsultaRef.current < SEPARACION_MINIMA_MS`; comentario del sondeo actualizado; dependencias `[estaPendiente]` intactas. |
| 3.3 | "Actualizar estado" llama a `solicitarConsultaManual`; queda deshabilitado con el texto "Esperá unos segundos para volver a consultar" mientras dura la espera. |
| 3.4 | "Reintentar" usa el mismo ayudante (`if (solicitarConsultaManual()) setCargando(true)`), mismo estado y mismo texto. Carga inicial y recarga no pasan por el ayudante: no se demoran. |
| 3.5 | `npm.cmd run lint` sin salida (0 errores, 0 advertencias); `npm.cmd run build` (`tsc -b && vite build`) correcto. |

Decisión de diseño (3.3/3.4): la opción barata. Un único ayudante `solicitarConsultaManual()` (manejador, lee la referencia y `Date.now()` solo ahí) devuelve si pidió la recarga. Si el clic cae dentro de la separación, guarda en el estado `esperaManualMs` los milisegundos que faltan; un `useEffect` con `setTimeout` lo vuelve a `null` al cumplirse (el `setState` está en el callback del temporizador, no en el cuerpo del efecto). Mientras no es `null`, ambos botones se muestran deshabilitados con el motivo. No hay cuenta regresiva en segundos (evita un segundo intervalo). Consecuencia: el botón solo se deshabilita tras un clic ignorado (no al terminar una consulta automática, porque la referencia no se lee al renderizar, regla `react-hooks/refs`); el clic dentro de la separación nunca envía, que es lo que exige RES-034. Un clic que dispara una consulta fija la referencia en el efecto de carga, así que el siguiente clic ya queda ignorado.

Líneas de T3: +48 / -9 en `ReservaInvitadoPage.tsx` (estimación 45-75; presupuesto 400).

Sin verificar: 3.6 (prueba manual en el navegador con Network) y 3.7 (revisión y commit del usuario).

## Cierre de T3 (tareas 3.6 y 3.7) y T4 (dependencias)

### T3: prueba manual 3.6 (2026-12-07)

Observado en el navegador con DevTools (Network filtrada por `public/bookings`): backend en el puerto 3100 contra `reservas_prueba`, `vite build` con `VITE_API_URL` apuntando a 3100 servido con `vite preview` en el puerto 4173. Resultado de los pasos 2 a 8: sondeo automático cada 20 s; con la consulta automática a menos de 10 s del último envío, se omite; dos clics seguidos en "Actualizar estado" y en "Reintentar" envían un solo GET y muestran "Esperá unos segundos para volver a consultar"; pestaña oculta más de 10 s consulta de inmediato al volver; tras cancelar la reserva, ningún GET en 45 s; consola sin mensajes. Reserva de prueba borrada de la base y servidores cerrados.

Pendiente aceptado: los botones se deshabilitan solo tras un clic ignorado (limitación de la regla `react-hooks/refs`, ver la decisión de 3.3 y 3.4 arriba).

3.7: commit `1ac7f1f` del usuario. Revisión de Gentle AI omitida por decisión del usuario; la evidencia es lint, build y la prueba manual 3.6.

### T4: `npm audit fix` sin `--force` (commit `eade540`, del usuario)

- Backend: 4 vulnerabilidades antes (2 moderadas y 2 altas: `@vitest/mocker`/`vitest`, `source-map-js`, `vite`) y 0 después; `--omit=dev` en 0 antes y después.
- Frontend: 12 vulnerabilidades antes (9 moderadas, 2 altas y 1 crítica: `brace-expansion`, `cross-spawn`, `minimatch`, la cadena de eslint/typescript-eslint y `zod`) y 0 después; `--omit=dev` en 0 antes y después.
- Solo cambiaron `backend/package-lock.json` y `frontend/package-lock.json`; sin cambios en `package.json`.
- Verificación del 2026-12-07 sobre `eade540`: `tsc` sin errores, `test:unit` 922 de 922, `npm test` 1196 de 1196 contra `reservas_prueba`, lint y build del frontend correctos.
- Revisión de Gentle AI omitida por decisión del usuario (código generado por `npm audit fix`).
