# Informe de archivo: `politica-cobro`

**Fecha de archivo**: 2026-12-11
**Ruta archivada**: `openspec/changes/archive/2026-12-11-politica-cobro/`
**Almacén**: hybrid (archivos como fuente de verdad; espejos Engram condensados, no reemplazan los archivos)
**Observaciones Engram localizadas (mem_search)**: proposal #201, spec #202, design #203, tasks #205, verify-report #215. Apply-progress #207 es snapshot intermedio y no se usó como fuente de estado final.

## Estado al cierre

Hechos finales de la orquestación (mandan sobre snapshots anteriores, según la jerarquía de Final-State Authority):

- Tareas: 104 de 104 marcadas en `tasks.md` (archivado sin cambios de bytes). Las tareas 3.14, 6.6 y 6.9 quedaron cumplidas el 2026-12-11 con pagos reales verificados en la base.
- `sdd-verify` corrió sobre `87dfffb`: 0 críticos, 2 avisos (el aviso 2, de CI, quedó resuelto), 6 sugerencias. Fuente: `verify-report.md` (snapshot de verificación). CI en verde en `87dfffb` y `6887e49`.
- El criterio 4 del 8.2 (pago real por webhook) y el criterio 9 quedan cumplidos con los pagos reales.
- Commits: los hace el usuario. Esta fase no commiteó. Los renombres del cambio quedaron en el índice (`git mv`); las specs fusionadas quedaron como cambios sin commitear.

## Desviación registrada: puente de formato en la composición

`gentle-ai sdd-archive-compose` rechazó las specs vigentes con `canonical spec has no "### Requirement:" headings to compose against`, porque el proyecto usa `### ID: Nombre` y las deltas usan `## AGREGADO` / `## MODIFICADO`. El usuario autorizó (2026-12-11) un puente de formato, igual que en `edicion-canchas`. Pasos ejecutados, todos en copias temporales del scratchpad salvo la instalación final:

1. Copias de la spec vigente y de la delta con `### ID:` a `### Requirement: ID:`, y `## AGREGADO` / `## MODIFICADO` a `## ADDED Requirements` / `## MODIFIED Requirements`. Se quitó la sección "Indicaciones para el archivo" de la copia de la delta (no es requisito).
2. Composición nativa `gentle-ai sdd-archive-compose` en las cinco specs: exit 0 en todas.
3. Desviación adicional: en `pagos`, la composición nativa rechazó la modificación de PAG-020 y PAG-022 porque la delta cambia sus títulos (la búsqueda es por nombre exacto). En la copia temporal de la vigente se renombraron los dos encabezados al título nuevo de la delta (`Preferencia de la reserva de invitado`, `Cálculo del monto en línea`); el cuerpo de la fusión es el de la delta.
4. Reversión del encabezado puente (`### Requirement: ` a `### `) sobre la salida.
5. Instalación con `cp` a `spec.md.compose-tmp` y `mv` a `openspec/specs/<dominio>/spec.md`, con `diff -r` de readback vacío en los cinco archivos.
6. Ediciones manuales (solo las indicadas por "Indicaciones para el archivo" de cada delta), fuera de los requisitos.

## Conteos de requisitos por dominio

| Dominio | Antes | Después | Agregados | Modificados |
|---|---|---|---|---|
| `reservas` | 36 | 40 | RES-037 a RES-040 | 11 |
| `pagos` | 29 | 32 | PAG-030 a PAG-032 | 8 |
| `administracion` | 22 | 25 | ADM-023 a ADM-025 | 3 |
| `negocios` | 23 | 24 | NEG-024 | 3 |
| `canchas` | 19 | 19 | ninguno | 2 (CAN-001, CAN-004) |
| `autenticacion` | 31 | 31 | sin delta | sin cambios |

Verificación por dominio: sin IDs duplicados; ningún ID agregado existía antes; todos los IDs modificados existían antes; la diferencia contra la vigente anterior contiene solo cambios de requisitos de la delta y ediciones manuales listadas abajo.

## Ediciones manuales aplicadas

- `negocios`: "Fuera de alcance" sin el punto "Política de cobro por negocio (`politica-cobro`, N.º 7)."
- `administracion`: observaciones 6 y 7 marcadas como resueltas para reservas creadas desde el cambio (ADM-006); observación 13 resuelta (ADM-012 y ADM-025).
- `reservas`: RES-034 con "el monto en línea, si lo hay, y su estado (RES-040)" en lugar de "la seña y su estado"; "Fuera de alcance" sin "Política de cobro por negocio (objetivo, no implementado)."; observaciones 1 (resuelta para reservas públicas, RES-037), 12 (resuelta en lo relativo a EXPIRED, RES-021) y 13 (resuelta, RES-003 y RES-020) con la marca al inicio y el texto histórico conservado.
- `pagos`: "Fuera de alcance" sin el punto de política de cobro, y sin "y el pago en efectivo" en el primer punto (pasa a PAG-030 a PAG-032); observaciones 1, 10 y 17 marcadas como resueltas.
- `pagos`: la línea "`MyBookingsPage` no contiene lógica de pago; solo declara el campo `paymentMethod`..." que la delta pide eliminar bajo PAG-019 no existe en la spec vigente; no hubo nada que eliminar.

## Hallazgos pendientes (no resueltos en este archivo)

- Sugerencia A del verify-report: el tope de reservas pendientes por cuenta cuenta también las cargas manuales del dueño. Decisión de spec pendiente; no resuelta aquí.
- Sugerencia B del verify-report: la recaudación tras un reembolso. Decisión de spec pendiente; no resuelta aquí.
- Restos previos en las specs vigentes, anteriores a este cambio: openspec/specs/pagos/spec.md tiene una seccion "Indicaciones para el archivo" entre PAG-024 y PAG-025; openspec/specs/reservas/spec.md tiene dos, entre RES-022 y RES-023 y entre RES-034 y RES-035. La composicion las conservo sin cambios y no añadio ninguna nueva. Su contenido es de archivos anteriores; limpiarlas es una decision aparte porque altera texto ajeno al cambio.
- Riesgo del puente: la composición nativa no acepta el formato del proyecto; cada archivo fusionado depende del puente documentado arriba.

## Artefactos archivados

- `proposal.md`, `exploration.md`, `design.md`, `tasks.md`, `verify-report.md`, `apply-progress.md`: presentes.
- `specs/administracion/spec.md`, `specs/canchas/spec.md`, `specs/negocios/spec.md`, `specs/pagos/spec.md`, `specs/reservas/spec.md`: presentes (deltas).
- `archive-report.md`: este informe, agregado tras el readback de movimiento.

## Lectura de verificación (diff -r)

Fusión (salida compuesta contra la spec instalada, readback tras `mv`):
```
diff -r out/<dominio>.md openspec/specs/<dominio>/spec.md, con cada dominio (administracion, canchas, negocios, pagos, reservas): sin salida
```

Movimiento (snapshot previo `cp -R` contra la carpeta archivada):
```
diff -r "<scratchpad>/snap/source" "openspec/changes/archive/2026-12-11-politica-cobro"
(sin salida; exit=0)
```
El movimiento se hizo con `git mv openspec/changes/politica-cobro openspec/changes/archive/2026-12-11-politica-cobro` (exit 0). La carpeta activa ya no existe y `openspec/changes/` lista solo `archive/`.

## Riesgos y hallazgos no resueltos

- Pruebas y verificación: no se re-ejecutaron en esta fase; los resultados son los de la orquestación y del verify-report.
- Entrega (ramas, push, PR): decisión de ordinary repository policy; fuera de esta fase.
- Espejos Engram de spec, diseño, tareas y propuesta: condensados y posiblemente desfasados; los archivos del archivo son la fuente de verdad.
