# Informe de archivo: `edicion-canchas`

**Fecha de archivo**: 2026-12-07
**Ruta archivada**: `openspec/changes/archive/2026-12-07-edicion-canchas/`
**Almacén**: hybrid (archivos como fuente de verdad; espejos Engram de spec, diseño y propuesta desactualizados, no tocados)
**Observaciones Engram leídas**: ninguna. Los localizadores de hybrid son rutas de archivo y se leyeron como archivos.

## Estado al cierre

- Tareas: 42 de 42 marcadas en `tasks.md` (archivado sin cambios de bytes); 0 pendientes.
- Commits (verificados en `git log`): `a0bc324` (planificación y T1), `0ac2ea5` (T2a), `63a9664` (T2b), `a2ead14` (T2c), `61a546f` (T3a), `02952c5` (T3b), `7f585b1` (bitácora).
- Pruebas (dato de la orquestación, no re-ejecutado en esta fase): `test:unit` 1014/1014, `npm test` 1298/1298, `tsc`, lint y build correctos; guiones manuales 3.11, 4.5, 5.5 y 6.5 correctos.
- Revisión de Gentle AI: aprobada para T2a a T3b, con aviso no bloqueante R3-001 (`canchasPanel.ts` sin pruebas automáticas; queda para `calidad-ci`). T1 (`a0bc324`) sin revisión.
- `sdd-verify`: no ejecutado (opcional). No hay `verify-report`.

## Specs sincronizadas

| Dominio | Requisitos antes | Requisitos después | Acción |
|---|---|---|---|
| `canchas` | 15 (CAN-001 a CAN-015) | 19 (CAN-001 a CAN-019) | Modificados CAN-002, CAN-003, CAN-005, CAN-014, CAN-015; agregados CAN-016 a CAN-019 |
| `administracion` | 22 (ADM-001 a ADM-022) | 22 | Modificado ADM-012 |

Ediciones fuera de requisitos (según las "Indicaciones para el archivo" de cada delta):
- `canchas`: eliminada la sección suelta "Indicaciones para el archivo" entre CAN-014 y CAN-015; "Fuera de alcance" (complejos) reemplazado por el texto de la delta; observaciones 9 y 10 marcadas como resueltas por `edicion-canchas`.
- `administracion`: eliminada la sección suelta "Indicaciones para el archivo" entre ADM-017 y ADM-018 (sus ediciones ya estaban aplicadas en el texto vigente); observación 14 marcada como parcialmente resuelta (canchas inactivas; horas fijas siguen vigentes).

### Cómo se compuso la fusión

`gentle-ai sdd-archive-compose` rechazó las specs del repositorio con el mensaje `canonical spec has no "### Requirement:" headings to compose against`, porque el proyecto usa `### CAN-NNN:` / `### ADM-NNN:` y secciones `## AGREGADO` / `## MODIFICADO`. Se usó un puente de formato sobre copias fuera del repositorio:
1. Copias de la spec vigente y de la delta en el scratchpad; `### CAN-`/`### ADM-` a `### Requirement: CAN-`/`ADM-`; `## AGREGADO`/`## MODIFICADO` a `## ADDED Requirements`/`## MODIFIED Requirements`; se quitó la sección "Indicaciones para el archivo" de la copia de la delta.
2. `gentle-ai sdd-archive-compose --canonical ... --delta ... --output ...`: exit 0 en ambas specs.
3. Se revirtió el encabezado (`### Requirement: ` a `### `) sobre la salida.
4. Sobre la salida composed: eliminación de las secciones sueltas y ediciones de "Fuera de alcance" y observaciones, con `perl` sobre la copia de trabajo.
5. Instalación con `cp` al `.compose-tmp` y `mv` a `openspec/specs/<dominio>/spec.md`.

Desviación a registrar: el paso 1 y 4 no son la composición nativa directa que describe el skill. El contenido de los requisitos no se reescribió a mano; las ediciones manuales son solo las indicadas por las deltas.

## Lectura de verificación (diff -r)

Fusión (salida composed vs spec instalada):
```
== readback canchas
(sin salida; exit=0)
== readback administracion
(sin salida; exit=0)
```

Archivo (snapshot previo al movimiento vs carpeta archivada):
```
diff -r "$snapshot/source" "openspec/changes/archive/2026-12-07-edicion-canchas"
(sin salida; diff_exit=0)
```

Movimiento: `git mv openspec/changes/edicion-canchas openspec/changes/archive/2026-12-07-edicion-canchas` (exit 0). La carpeta activa ya no existe. Los archivos quedan registrados en el índice como renombres (`R`), y `tasks.md` como `RM` (renombre con cambios de contenido en el árbol de trabajo, anteriores al archivo). Ningún commit ni push.

## Artefactos archivados

- `proposal.md`, `exploration.md`, `design.md`, `tasks.md`: presentes.
- `specs/canchas/spec.md`, `specs/administracion/spec.md`: presentes (deltas).
- `verify-report.md`: ausente (no se ejecutó `sdd-verify`).

## Riesgos y hallazgos no resueltos

- Las pruebas del cierre y la revisión de T1 provienen de la orquestación y no se re-ejecutaron en esta fase.
- T1 (`a0bc324`) sin revisión de Gentle AI.
- R3-001 (`canchasPanel.ts` sin pruebas automáticas): aviso no bloqueante, pendiente para `calidad-ci`.
- Las observaciones 9 y 10 de `canchas` y la 14 de `administracion` conservan su texto histórico, con la marca de resolución al inicio.
- Espejos Engram de spec, diseño y propuesta de `edicion-canchas` desactualizados: no se actualizaron. Los archivos del archivo son la fuente de verdad.
- No se tocó `docs/` (lo hace el orquestador).
- Entrega (ramas, push, PR): decisión de ordinary repository policy; fuera de esta fase.
