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

Pendiente del usuario: revisión de Gentle AI del tramo y commit (sugerencia: `test(sesion): cubrir lock_timeout y AUT-023; refactor del orderBy`).
