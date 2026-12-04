# Informe de archivo: correccion-pertenencia-invitado

**Fecha de archivo**: 2026-12-04
**Modo de almacenamiento**: hybrid (openspec + Engram)
**Carpeta archivada**: `openspec/changes/archive/2026-12-04-correccion-pertenencia-invitado/`
**Commit de referencia**: HEAD `51166b5` (sin commits ni push realizados en este archivo)

## Estado al cierre

- Tareas: 63 de 63 marcadas `[x]` en `tasks.md`. La tarea 3.13 se marcó al cierre con la nota de que el `.env.example` raíz lo versionó el usuario en `51166b5` (1 línea agregada, verificado con `git show --stat`); su contenido no fue leído ni revisado por ningún agente. `backend/.env.example` no existe ni estuvo versionado; la ruta de la tarea era incorrecta. El código usa 120 por defecto.
- Implementación: U1 (`c8fcf0d`), U2a (`79194a8`), U2b (`8b1cecb`), U3 (`cb932e7`), U4 (`026a691`), cierre de marcas (`90a2757`).
- Revisiones de Gentle AI aprobadas y reconocidas según el launch prompt: U1 sin hallazgos; `review-f33671c4c1123e99` (U2a); `review-cd798a7f350f0112` (U2b); `review-cd0e2421c0db7f24` (U2a+U2b); `review-d4cbc485db01f360` (U3+U4, con una sugerencia no bloqueante R3-001 en `frontend/src/pages/ReservaInvitadoPage.tsx:179`: la consulta al volver a una pestaña visible no tiene separación mínima y podría consumir el cupo de 120); `review-e650db7c13d3ff94` (marcas de `tasks.md`, sin hallazgos).
- Pruebas (según el launch prompt, no re-ejecutadas por este agente): `test:unit` 919/919; `npm test` 1182/1182 contra `reservas_prueba`; `tsc` limpio; lint y build del frontend en verde; pruebas de navegador 3.15 y 4.8 aprobadas.
- No existe `verify-report`. La evidencia de verificación es la sección "Avance" de `tasks.md`.

## Specs sincronizadas

Método: `gentle-ai sdd-archive-compose` (exit 0 en los cuatro dominios) sobre copias de trabajo en un directorio temporal fuera del repositorio. Para cumplir el formato que exige el comando, en las copias se renombraron los encabezados `### ID:` a `### Requirement: ID:` y `## MODIFICADO` a `## MODIFIED Requirements`; el resultado se revirtió a `### ID:` antes de copiarlo al repositorio. No se usó Read/Write para copiar contenido.

| Dominio | Acción | Requisitos antes | Requisitos después | Modificados | Idénticos sin cambio |
|---|---|---|---|---|---|
| reservas | Actualizada (MODIFICADO) | 36 | 36 | 9 | 27 |
| pagos | Actualizada (MODIFICADO) | 29 | 29 | 4 | 25 |
| canchas | Actualizada (MODIFICADO) | 15 | 15 | 2 | 13 |
| administracion | Actualizada (MODIFICADO) | 22 | 22 | 4 | 18 |

Comprobaciones: sin IDs duplicados; ningún encabezado `### Requirement` residual; los bloques de los requisitos no modificados son idénticos byte a byte (script de comparación por bloque, 0 cambios inesperados en los cuatro dominios).

Indicaciones para el archivo aplicadas a mano:
- `reservas`: "Fuera de alcance" actualizado a "Política de cobro por negocio (objetivo, no implementado)."; observaciones 2, 3 y 11 marcadas como resueltas; observación 13 sin la parte de "Marcar como jugado" ni el rótulo "MP", conservando `TRANSFER` y que `MERCADOPAGO` no se acepta.
- `pagos`: "Fuera de alcance" actualizado a "Política de cobro por negocio (objetivo, no implementado)."
- `canchas`: se eliminó el punto de aislamiento de "Fuera de alcance"; observación 10 sin la afirmación del `complexId` ni la de "no hay selector de complejo".
- `administracion`: se eliminaron los puntos de roles y aislamiento de "Fuera de alcance"; observación 11 sin la resta de confirmadas fuera de `CONFIRMED` (se conserva el resto); observación 12 con `GET /admin/complexes`; observación 13 sin la parte de cancelar en `COMPLETED`; observación 14 con `GET /admin/complexes`; observación 15 marcada como obsoleta (rol `DUENO`); observación 16 marcada como resuelta.

## Pendientes y observaciones no tratadas

- `reservas`, observación 4 (el módulo de pagos cambia estados sin `TRANSICIONES_PERMITIDAS`): no se marcó como resuelta ni obsoleta, porque la indicación exige verificarla contra `pagos` (PAG-012 a PAG-016) y no se hizo esa verificación. Queda abierta.
- Observaciones de `pagos` y de `canchas` no mencionadas por las indicaciones (por ejemplo, `pagos` 2, 4 y 5; `canchas` 9) quedan como estaban.
- La sugerencia R3-001 de la revisión de U3+U4 no es parte de la spec y queda como hallazgo no bloqueante.

## Readback de archivo (verbatim)

Composición y escritura de specs (copia de trabajo frente al archivo en el repositorio), cuatro dominios: `diff -r` sin salida, exit 0.

Movimiento de la carpeta (snapshot previo `cp -R` en `$TMPDIR`, luego `git mv`):

```
git mv exit=0
diff -r exit=0
```
(`diff -r "$snap/source" "$dest"` sin salida; la carpeta origen ya no existe.)

## Fuentes y observaciones de Engram

No se leyeron observaciones de Engram para este archivo: los artefactos proposal, spec, design y tasks se leyeron como archivos de openspec (modo hybrid con locators de ruta). Ningún ID de observación fue usado como fuente.
