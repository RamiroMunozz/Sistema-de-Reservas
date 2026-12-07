# Exploración: correccion-pruebas-sesion

Verificado por lectura de código el 2026-12-04 en `desarrollo` (`99ca62d`), sin ejecutar pruebas, comandos ni `npm audit` (las cifras de auditoría son las que pasó el orquestador). No existe `.codegraph/`. `B/` = `backend/src`, `T/` = `backend/tests`, `F/` = `frontend/src`, `S/` = `openspec/specs`.

Copia fiel de la observación de Engram `sdd/correccion-pruebas-sesion/explore` (N.º 147).

## Estado actual

Quedan pendientes de verificación (pruebas faltantes), cinco sugerencias de `correccion-sesion`, una sugerencia de revisión en la página del invitado (R3-001), una observación de specs ya obsoleta y vulnerabilidades solo de desarrollo. Mercado Pago queda fuera.

## 1. Sugerencias de sesión

| Punto | Estado y evidencia | Cambio | Líneas | Capa | Delta |
|---|---|---|---|---|---|
| `orderBy` duplicado | Vigente. `B/modules/auth/sesion.service.ts:69`; `limiteSesiones.ts:13-16,29-30` ya ordena | Borrar la línea; sin RED (refactor cubierto por `limiteSesiones` y pruebas AUT-030) | 1 | unit y db existentes | No |
| Nota de orden de bloqueos | Vigente. `.claude/skills/dominio-reservas/SKILL.md:64` dice que solo el ingreso toma varias sesiones; la fila `:61` (borrar usuario, cascada) también | Decir que ingreso y borrado de usuario toman varias, ambos bloqueando antes al usuario | 2-4 | docs | No |
| Espera que supera `lock_timeout` | Vigente. `sesion.service.ts:55` (`crearSesion`) y `:142` (`rotar`); `T/concurrenciaRenovacionSesion.test.ts` solo prueba esperas de 300 ms | Retener la fila más de 5 s (usuario `FOR NO KEY UPDATE` y sesión `FOR UPDATE`), esperar rechazo 55P03, sin efectos, y éxito al soltar. Transacción retenedora con `timeout` mayor a 5 s y plazo de prueba de unos 20 s. Caracterización, sin RED | 40-70 | db | No |
| AUT-023 contadores separados | Vigente. `T/rutasSesion.test.ts:293-300` usa cuerpo inválido (400); ya hay ingreso correcto simulado en `:246-261`; escenario en `S/autenticacion/spec.md:531-534` | Ingreso con credenciales correctas que responde 200. Caracterización | 15-25 | unit | No |
| 429 del cupo en el limitador por IP | Vigente. La regla está en `S/autenticacion/spec.md:521` y `:639`, sin escenario ni prueba; `B/core/middlewares/limitadorRenovacion.ts:7-16` | Escenario nuevo en AUT-023 y prueba: 30 respuestas 429 del servicio y la 31 la corta el limitador (verificar 30 llamadas, el texto es idéntico). Caracterización | 20-30 | unit | Sí: `autenticacion`, AUT-023 MODIFICADO |

Subtotal: 80-130.

## 2. Pruebas faltantes

| Punto | Estado y evidencia | Cambio | Líneas | Capa | Delta |
|---|---|---|---|---|---|
| Barrido con dos negocios (NEG-010, escenario "Barrido de plataforma") | Falta. `T/barridoVencidas.test.ts` simula Prisma sin negocios; ninguna prueba db llama a `ejecutarBarridoDeVencidas` | Dos `PENDING` vencidas en dos negocios pasan a `EXPIRED` (en `aislamientoReservasPagos`) | 30-50 | db | No |
| Contenido de la semilla (NEG-012) | Falta. `T/guardaSemilla.test.ts` solo prueba la guarda; `backend/prisma/seed.ts` | Prueba que observe la base sembrada (no ejecutar la semilla dentro de la suite: borra todo). Archivo nuevo en `ARCHIVOS_CON_BASE` | 35-55 | db | No |
| INSERT directo con slug repetido (NEG-004) | Falta en `T/migracionNegocios.test.ts`; `altaNegocio.test.ts:107` solo cubre HTTP | Caso con `$executeRaw` | 10-20 | db | No |
| Numeración NEG desfasada (multi-tenant W3) | Vigente y más amplia: `T/migracionNegocios.test.ts:118,141,153,159,224`; también `metricasAdmin.test.ts:48`, `aislamientoAdmin.test.ts:15`, `aislamientoReservasPagos.test.ts:45,536`, `altaNegocio.test.ts:9-10`, `cancelacionBajoBloqueo.test.ts:340`, `validacionReservas.test.ts:607`, `negociosPorSlug.test.ts:37` (revisar uno por uno contra `S/negocios`; coherencia de reserva es RES-036, aislamiento NEG-010, migración NEG-011) | Corregir rótulos | 12-30 | unit y db (solo texto) | No |
| Métricas con `COMPLETED` (ADM-005, ADM-006; reserva-invitado S6) | Falta: `T/metricasAdmin.test.ts:139,221` no admiten `COMPLETED` | Caso: no suma recaudación ni confirmadas | 15-25 | unit | No |
| Cambio de `depositPercent` sin efecto en reservas previas (PAG-022 "Cambio posterior") | No hallada | Crear reserva con seña, PATCH del porcentaje, releer. En `aislamientoAdmin` | 25-40 | db | No |
| Invitado en `PATCH /admin/:id/status` | Resuelto (`T/respuestasListaBlanca.test.ts`) | Ninguno | 0 | | |
| anticipacion S5 | Vigente: `T/reservaInvitadoCrear.test.ts:623-630` no asevera que no se cree la reserva. La prueba de la constante de zona (`horaNegocio.test.ts:11`) se deja | `expect(crearReserva).not.toHaveBeenCalled()` | 1-3 | unit | No |
| Cancha inactiva fuera del listado público (CAN-001; deuda-auditoria sugerencia 3 sobre CAN-010) | Falta: `T/negociosPorSlug.test.ts:106` solo crea cancha en un negocio inactivo | Cancha `isActive: false` en el negocio A; el listado sigue devolviendo solo la activa | 8-15 | db | No |
| multi-tenant S4: campo del error de slug | Vigente: `S/negocios/spec.md:32-61` dice `slug`; el código y `altaNegocio.test.ts:100` usan `negocio.slug` | Aclarar la spec (opcional, decisión) | 5-15 (artefacto) | docs | Sí, si entra |

Subtotal sin S4: 135-240. Todas son de caracterización: no se puede declarar RED.

## 3. R3-001, consulta al volver a la pestaña visible

Vigente. `F/pages/ReservaInvitadoPage.tsx:170-186`: cada `visibilitychange` a visible incrementa `recarga` sin separación, y el intervalo no se reinicia, así que puede haber dos consultas seguidas. El cupo es 120 por 15 min por IP (RES-030); el intervalo usa 45, quedan 75 cambios de pestaña. Con el cupo agotado y la vista ya cargada, el error no se muestra y la confirmación deja de actualizarse hasta que se libera la ventana. Impacto bajo.

| Enfoque | A favor | En contra | Esfuerzo |
|---|---|---|---|
| A. Separación mínima de 10 s aplicada a visibilidad e intervalo, con `useRef` de la última consulta | Tope 90 por pestaña; pocas líneas | Volver antes de 10 s espera al siguiente intervalo; cambia RES-034 | Bajo |
| B. Separación solo en visibilidad | Intervalo intacto | Tope 45 + 900/M: exige M de al menos 12 s (15 s da 105) | Bajo |
| C. Aceptar | Sin trabajo | Queda el riesgo | Nulo |

Recomendado A. Líneas 15-30; sin pruebas de frontend (lint, build, navegador). Delta: `reservas` RES-034 (escenario "La pestaña vuelve a estar visible").

## 4. Observación 4 de la spec `reservas`

Verificada: obsoleta. `S/reservas/spec.md:1374`.

- "CANCELLED ante pago rechazado": falso. `B/modules/payments/payment.service.ts:284-292` solo procesa `approved` (PAG-016).
- "Sin bloqueo de cancha": falso. Clasificación y reactivación dentro de `conBloqueoDeCancha` (`:363-400`).
- "CONFIRMED sin TRANSICIONES_PERMITIDAS": cierto en forma (`:485-491`, `:596-602`), pero `PENDING` a `CONFIRMED` está permitida (`booking.service.ts:28-35`) y `EXPIRED` a `CONFIRMED` la autoriza RES-014 (`S/reservas/spec.md:509`) y PAG-012/PAG-015. `CANCELLED` nunca cambia (`:500-507`).

Pertenece a este cambio solo como edición documental al archivar: marcarla resuelta, junto con las observaciones 2 y 3 de `pagos` (`S/pagos/spec.md:1033-1034`), igual de obsoletas. Sin código ni delta. Otras observaciones y la sección Evidencia de `pagos` también se ven desactualizadas; no se verificaron.

## 5. Dependencias de desarrollo (commit aparte)

- Backend (`backend/package.json`, lock): `vitest` y `@vitest/mocker` 4.1.11, `vite` 8.2.2 y `source-map-js` 1.2.1 (transitivas). `vitest: ^4.1.11` admite 4.1.12.
- Frontend: lock con `cross-spawn` 7.0.6, `brace-expansion` 5.0.9, `minimatch` 10.2.6, `eslint` 10.9.1, `typescript-eslint` 8.68.0, `zod` 4.4.3 (dev). `vite` 8.4.1 y `source-map-js` 1.3.0 no están en los rangos informados. La lista de 12 que se recibió es parcial.
- Búsqueda web (no confirmada en la fuente oficial): cross-spawn CVE-2026-137199 y 137198, inyección en Windows, corregidas en 7.1.0 o 7.1.1; @vitest/mocker CVE-2026-112949 y 112950, corregidas en 4.1.12.
- Riesgo: bajo en producción (0 vulnerabilidades); medio para el equipo de desarrollo, que es Windows. Corregir con `npm audit fix` sin `--force`; se espera que solo cambien los lock. Verificar `npm audit --omit=dev` en 0, `tsc`, `test:unit`, `npm test` contra la base descartable, lint, build y CI. El `postinstall` del backend ejecuta `prisma skills sync`: revisar `git status`. El diff del lock es generado y puede sumar cientos de líneas.

## Tramos propuestos

| Tramo | Contenido | Líneas (código y pruebas) |
|---|---|---|
| T1 Sesión | sección 1 | 80-130 |
| T2 Pruebas faltantes | sección 2 | 135-240 |
| T3 Página del invitado | R3-001 | 15-30 |
| T4 Dependencias | commit aparte, solo lock | autoradas cerca de 0; lock sin estimar |
| Archivo | observación 4 y observaciones 2-3 de pagos, delta fusionada | docs |

Total autorado 230-400: roza o puede superar 400 en el extremo alto (las estimaciones previas se quedaron cortas, U1 387 frente a 260-330), por eso un commit y revisión por tramo; ninguno supera 400. Orden: T1, T2, T3, T4 (T4 puede ir primero si se prioriza seguridad; entonces T1 y T2 se verifican con el Vitest nuevo).

## Decisiones de producto (sin resolver al explorar)

1. R3-001: corregir o aceptar; si se corrige, separación y alcance (recomendado A, 10 s).
2. Incluir los pendientes viejos (W3, W5, S6, anticipacion S5, CAN-001) (recomendado: sí).
3. Numeración NEG: solo `migracionNegocios` o todas las citas (recomendado: todas).
4. Semilla: observar la base sembrada o ejecutar la semilla (recomendado: observar).
5. multi-tenant S4: aclarar `negocio.slug` en NEG-002/003 (recomendado: sí).
6. Observaciones obsoletas: solo las de transiciones o limpieza completa de `pagos` (recomendado: solo transiciones).
7. Superar `lock_timeout` en la sesión hoy daría error no traducido (presumible 500): caracterizar o cambiar el código (recomendado: caracterizar).

Nota posterior: el usuario confirmó las siete recomendaciones el 2026-12-04 (ver `proposal.md`).

## Riesgos

- Casi todo es caracterización: sin RED bajo TDD estricto.
- La prueba de `lock_timeout` suma más de 5 s por caso y puede ser sensible a la carga.
- Las pruebas db solo corren contra `reservas_prueba` (5434); el clasificador puede bloquear a los agentes.
- La prueba de la semilla depende de que la base esté sembrada.
- El barrido es global: la prueba db afecta cualquier `PENDING` vencida de la base descartable.
- R3-001 solo se verifica a mano.

## Lista para propuesta

Sí, con las decisiones respondidas.
