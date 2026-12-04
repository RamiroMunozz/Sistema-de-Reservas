# Archivo: correccion-sesion

**Fecha de archivo**: 2026-12-04
**Ubicación**: `openspec/changes/archive/2026-12-04-correccion-sesion/`
**Modo de artefactos**: hybrid (OpenSpec + Engram)

## Estado al cierre

Fuentes, por orden de autoridad: tareas persistidas; hechos finales del lanzamiento; snapshots intermedios (`verify-report`, apply-progress de Engram).

- **Tareas**: 55 de 55 completas en `tasks.md`, según el lanzamiento. Todo el código está commiteado (último tramo `b74bd22` y `cbe7303`). El apply-progress de Engram que indica 51 de 55 es un snapshot anterior y no describe el estado final.
- **Verificación** (`verify-report.md`, al momento de la verificación): aprobada con advertencias, 0 críticos. Tests y build al momento de la verificación: `tsc` sin errores, `test:unit` 885/885, `npm test` 1144/1144 contra `reservas_prueba`, lint y build del frontend correctos. Sin migración.
- **Aclaración posterior a la verificación (sin commitear)**: W1 quedó aclarada en la delta spec. El 429 por cupo de renovaciones cuenta como intento fallido del limitador por IP (AUT-023 y AUT-028). La copia de la delta en Engram no incluye esta aclaración; el archivo es la fuente.
- **W2 (frontend sin pruebas automatizadas)**: abierta; corresponde al cambio `calidad-ci`.
- **Revisión de Gentle AI**: el tramo 3 (`review-f2575ebaf3d44144`) fue aprobado y reconocido, con tres sugerencias no bloqueantes: `orderBy` duplicado en `sesion.service.ts:69`; nota de orden de bloqueos en `.claude/skills/dominio-reservas/SKILL.md:64`; falta una prueba db de espera que supera `lock_timeout` (`sesion.service.ts:55`). La revisión del acumulado `7523218..cbe7303` falló con `lens_context_budget_exceeded` (3023 líneas) y no creó registro; no hay aprobación del acumulado.

## Sincronización de specs

Ejecutada con `gentle-ai sdd-archive-compose` (exit 0) sobre `openspec/specs/autenticacion/spec.md`.

| Sección de la delta | Acción | Requisitos |
|---|---|---|
| AGREGADO | Agregados al final de `## Requisitos` | AUT-028, AUT-029, AUT-030 (3) |
| MODIFICADO | Reemplazo completo por ID | AUT-012, AUT-016, AUT-019, AUT-023, AUT-025, AUT-026 (6) |
| ELIMINADO | Ninguno | 0 |

- Requisitos antes: 27 (AUT-001 a AUT-027). Después: 30 (AUT-001 a AUT-030), sin duplicados.

### Método (puente de formato temporal)

`sdd-archive-compose` exige encabezados `### Requirement:` y secciones `## ADDED`, `## MODIFIED` y `## REMOVED`; el canónico y la delta usan `### AUT-NNN:` y `## AGREGADO`, `## MODIFICADO` y `## ELIMINADO`. El procedimiento siguió el de `sesion-persistente`:

1. Copias de trabajo en el scratchpad de la sesión (fuera del repositorio): canónico, delta y composición se hicieron sobre copias.
2. En las copias, los encabezados `### AUT-NNN:` pasaron a `### Requirement: AUT-NNN:` (identificador conservado) y las tres secciones de la delta se renombraron a sus equivalentes en inglés. Ambas transformaciones son mecánicas (script con reemplazo exacto de encabezados).
3. Composición nativa sobre las copias (exit 0).
4. Reversión de los encabezados en el resultado: 30 encabezados `### AUT-NNN:`, ninguno `### Requirement:`.
5. Verificación del resultado (ver abajo) y escritura de la spec vigente por archivo temporal y `mv`.

Los archivos del repositorio (canónico y delta) no se modificaron en el puente.

### Verificación del resultado

- 30 requisitos, AUT-001 a AUT-030, sin duplicados.
- AGREGADO (AUT-028, 029, 030) y MODIFICADO (AUT-012, 016, 019, 023, 025, 026): cada bloque coincide con la delta. La comparación ignora solo espacios finales de bloque, por el límite de sección de la delta.
- Los 21 requisitos no mencionados por la delta (AUT-001 a AUT-011, 013, 014, 015, 017, 018, 020, 021, 022, 024, 027) coinciden con la versión previa.
- La sección `Observaciones a actualizar` no se filtró (la delta no la contiene).
- Aclaración de W1 presente en AUT-023 y AUT-028.

### Readback de escritura

```
$ diff -r <resultado en scratchpad> openspec/specs/autenticacion/spec.md.compose-tmp
(sin salida, exit 0)
$ diff -r <resultado en scratchpad> openspec/specs/autenticacion/spec.md
(sin salida, exit 0)
```

## Archivo de la carpeta

Movimiento con `git mv` desde `openspec/changes/correccion-sesion/` hacia `openspec/changes/archive/2026-12-04-correccion-sesion/`, con snapshot previo `cp -R`. El `git mv` agregó al índice los renombres (staged). `verify-report.md`, sin seguimiento, viajó con la carpeta.

```
$ diff -r <snapshot previo al movimiento> openspec/changes/archive/2026-12-04-correccion-sesion
(sin salida, exit 0)
```

Este reporte se escribió después del readback y queda fuera de la comparación, por ser aditivo.

## Hallazgos abiertos (no bloquean el archivo)

- W2: frontend sin pruebas automatizadas (`calidad-ci`).
- Sugerencias no bloqueantes de la revisión del tramo 3 (listadas arriba).
- Revisión del acumulado `7523218..cbe7303`: no realizada (falla de contexto del revisor).
- Pendiente de la sesión, fuera de este cambio: actualizar `docs/bitacora.md` y `docs/producto/hoja-de-ruta.md` al cerrar la sesión.
- Commits: sin commit ni push en este archivo; el usuario decide los commits (incluidos los renombres en el índice y la spec vigente modificada).
