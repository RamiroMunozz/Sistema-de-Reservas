# Informe de archivo: panel-dueno-recaudacion (N.º 12)

**Fecha de archivo**: 2026-12-14
**Proyecto**: sistema-de-reservas (rama `desarrollo`)
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-14-panel-dueno-recaudacion/`

## Resumen

Panel del dueño: grilla del día simétrica con muchas canchas y campo de fecha visible; recaudación por fecha de ingreso del dinero (`GET /admin/recaudacion`); filtros Día y Mes en "Todas las reservas"; tarjetas de estadísticas en la grilla y en el historial; y pestaña "Estadísticas" (primera de la barra, con un único filtro Día o Mes, comparación con el mes anterior, gráficos con tabla accesible y `GET /admin/ocupacion`).

Estado al cierre, según `tasks.md` (fuente de mayor rango, con las marcas de los tramos 0 a 7) y los registros de `apply-progress.md`:

- Tareas de aplicación (fases 0 a 7): 122 de 122 hechas.
- Tareas de archivo (fase 8): 8.1, 8.2, 8.2b, 8.3, 8.4 y 8.6 ejecutadas en este archivo (ver "Tareas de archivo"). 8.5 queda como pendiente operativo heredado y aceptado.
- Las casillas de la fase 8 de `tasks.md` se marcaron después del archivo, a pedido del usuario y tras verificar el resultado en las specs vigentes: 128 de 129 (8.1 a 8.4, 8.2b y 8.6 marcadas; 8.5 sin marcar). El estado de la fase 8 es el descrito en este informe.

## Tareas de archivo (fase 8)

| Tarea | Estado al cierre | Nota |
|---|---|---|
| 8.1 Fusión de las delta specs | Ejecutada | `openspec/specs/administracion/spec.md` (25 a 43 requisitos) y `openspec/specs/pagos/spec.md` (PAG-031 modificado). Ver "Fusión". |
| 8.2 Observaciones 17 a 21 | Ejecutada | Texto tomado de "Indicaciones para el archivo" de la delta. |
| 8.2b Observación 22 y escenario de ADM-029 | Ejecutada | Observación 22 y escenario "Cobro en el lugar sobre una reserva anterior que mueve montos entre meses". |
| 8.3 Hoja de ruta | Ejecutada | `docs/producto/hoja-de-ruta.md`, entrada N.º 12 en estado "hecho" con ruta de archivo. |
| 8.4 Revisión de la fusión | Ejecutada | Sin hallazgos. Ver "Revisión 8.4". |
| 8.5 Reembolso directo con cuenta real | **Pendiente, aceptado y heredado** | No resuelto. Ver "Pendientes". |
| 8.6 Pendiente para `calidad-ci` (N.º 17) | Registrado | Anotado abajo; no es una prueba hecha. |

## Mapa de commits

| Tramo | Commit |
|---|---|
| T1 (grilla simétrica y campo de fecha) | `01d7633` |
| T2a1 (cálculo por fecha de ingreso) | `73e33c4` |
| T2a2 (endpoint de recaudación) | `c10421f` |
| T2b (resumen del mes) | `009c031` |
| T3 (filtros Día y Mes en "Todas las reservas") | `e764b87` |
| Fase 5b (ajustes de interfaz) | `b5a4937` |
| Fase 5c (estadísticas según la fecha elegida) | `7173894` |
| Corrección de `CampoFecha` | `acf5001` |
| T5d1 (cálculo de la ocupación) | `f1cfb93`, `a49043c` |
| T5d2 (endpoint `GET /admin/ocupacion`) | `a49043c` |
| T5d3 (primitivas de gráficos) | `7b11740`, `e6ce2cc` |
| T5d4 (pestaña "Estadísticas") | `3bf277f`, `659e5ff`, `bf40997` |
| Fase 6 (verificación final y guiones) | `8c6b835`, `c213c50` |
| Fase 7 (documentación) | `6d770af` |

Los commits posteriores a `bf40997` son solo de documentación (`6d770af`, `8c6b835`, `c213c50`, `cf8dc2e`). El código evaluado en la verificación es el de `bf40997`.

## Verificación

Resultados registrados en `tasks.md` 6.1 (2026-12-14, sobre `bf40997`, árbol limpio). Este archivo no ejecutó pruebas nuevas: no cambió código.

- `npx.cmd tsc --noEmit`: sin errores.
- `npm.cmd run test:unit`: 1245 de 1245 (56 archivos).
- `npm.cmd test` contra `reservas_prueba`: 1657 de 1657 (81 archivos).
- Frontend `npm.cmd run lint`: sin errores. `npm.cmd run build` sin `VITE_API_URL`: correcto (1906 módulos).
- Migraciones: `prisma migrate deploy` sin pendientes y `prisma db seed` correcto contra `reservas_prueba`.

Guiones del navegador (`apply-progress.md`, "Estado de los guiones G1 a G10"):

- G1 a G5, G7 y G8: correctos (2026-12-12).
- G6 (pagos reales, tarea 6.4): **pasa con límites**. Los tres movimientos cayeron el mismo día, así que "cada monto en su día" con pagos reales no se probó (lo cubren las pruebas con base y G4). El reembolso directo por API respondió 401 con el vendedor de prueba y sigue sin verificar.
- G9: correcto (2026-12-14, ejecutado por el orquestador).
- G10: **pasa con limitación**. Escala de grises parcial: "En línea", "En el lugar" y "Devuelto" casi idénticos (falta patrón o forma). Daltonismo no simulado. Contraste de series 7,0 a 11,7 (sobre 3:1). Defectos 1 y 2 corregidos durante la fase 5d, antes de la verificación final (claves de React con canchas homónimas y desborde de la barra de pestañas; ver `apply-progress.md`, "Correcciones tras G9 y G10").

## Requisitos

### Agregados (`administracion`, 18)

ADM-026 Recaudación por fecha de ingreso; ADM-027 Pagos en línea y devoluciones en la recaudación; ADM-028 Cobro en el lugar en la recaudación; ADM-029 Reservas anteriores y partición sin doble conteo; ADM-030 Día del negocio en la recaudación; ADM-031 Selector de mes del panel; ADM-032 Recaudación por día en el panel; ADM-033 Actualización de las estadísticas tras las acciones del dueño; ADM-034 Campo de fecha del panel; ADM-035 Estadísticas del período elegido; ADM-036 Ocupación por período; ADM-037 Turnos que cuentan en la ocupación; ADM-038 Capacidad ofrecida por cancha; ADM-039 Pestaña "Estadísticas" y filtro único; ADM-040 Tarjetas y comparación con el mes anterior; ADM-041 Gráficos del tablero; ADM-042 Accesibilidad de los gráficos; ADM-043 Carga, error y vacío del tablero.

### Modificados

- `administracion`: ADM-004, ADM-005, ADM-006, ADM-008, ADM-011 (título nuevo: "Resumen del mes en la pestaña "Estadísticas""), ADM-012, ADM-013, ADM-014 y ADM-024.
- `pagos`: PAG-031 ("Corrección del cobro en el lugar").

### Ediciones de texto en `administracion` (según "Indicaciones para el archivo")

- Propósito: agrega la recaudación por fecha de ingreso y la ocupación por fecha del turno.
- ADM-001: la lista de rutas incluye `GET /recaudacion` y `GET /ocupacion`.
- Observación 4: admite los filtros `date` y `month`.
- Observaciones 5, 11 y 12: marcadas como resueltas por este cambio.
- Observaciones 17 a 21: agregadas.
- Observación 22 (8.2b): limitación aceptada del cobro en el lugar sobre una reserva anterior.
- ADM-029: escenario agregado de una reserva anterior con seña y saldo cobrado en otro día (en noviembre y diciembre antes y después del cobro).
- Evidencia: ver "Pendientes".

### Conteos

| Spec | Antes | Después |
|---|---|---|
| `openspec/specs/administracion/spec.md` (`rg -c "^### ADM-"`) | 25 | 43 |
| `openspec/specs/pagos/spec.md` (`rg -c "^### PAG-"`) | 32 | 32 |

## Fusión (puente de formato)

`gentle-ai sdd-archive-compose` rechazó la fusión con `CANONICAL: canonical spec has no "### Requirement:" headings to compose against` (exit 1, sin escribir nada). Las specs vigentes usan `### ADM-NNN:` y `### PAG-NNN:`, así que se usó el puente autorizado para este cambio. Se usó un script de reemplazo por identificador: copió los bloques de requisitos de las delta specs (ADM-004 a ADM-014, ADM-024, PAG-031 y ADM-026 a ADM-043) sin reescribirlos, verificó que cada identificador apareciera exactamente una vez, y escribió el resultado con archivo temporal y `mv`. Las observaciones 17 a 21 se tomaron de las indicaciones de la delta con el mismo criterio. El texto escrito a mano se limita a la observación 22, al escenario de ADM-029, a las ediciones de texto listadas arriba y a la nota de evidencia.

## Revisión 8.4

- Identificadores: ADM-001 a ADM-043 sin faltantes ni duplicados; PAG-001 a PAG-032 sin faltantes ni duplicados.
- Ninguna sección de indicaciones ni encabezado de delta (`## AGREGADO`, `## MODIFICADO`, tabla de tramos) quedó dentro de un requisito.
- Las observaciones quedan en `## Observaciones` (1 a 22), no dentro del último requisito.
- El título de ADM-011 coincide con la delta.
- Finales de línea LF sin cambios (sin `\r`).
- Hallazgo menor, preexistente y no tocado: `openspec/specs/pagos/spec.md` contiene una sección "## Indicaciones para el archivo" entre PAG-024 y PAG-025 (heredada de una fusión anterior). Conviene quitarla en un cambio de mantenimiento.

## Pendientes

1. **8.5 (heredado, aceptado)**: reembolso directo por API con una cuenta real antes de ofrecer el sistema. Hoy da 401 con el vendedor de prueba. No está resuelto.
2. **Defecto 3 de G10**: escala de grises casi idéntica en "En línea", "En el lugar" y "Devuelto"; falta patrón o forma como segunda pista.
3. **Selector Día a Mes**: al pasar de Día a Mes arranca en el mes actual (observación de producto).
4. **Rótulo de la "Grilla del Día"**: cuenta por fecha de creación de la reserva; "Estadísticas" cuenta turnos por fecha del turno. Conviene aclararlo en la UI.
5. **`.claude/skills/dominio-reservas/SKILL.md`, línea 23**: dice que "el cobro en el lugar todavía no existe" (desactualizada desde `politica-cobro`).
6. **Sin verificar con Context7**: `isolationLevel` de Prisma 5.22, `scheme-dark` de Tailwind 4.3 y `showPicker()`. Compilan y se probaron, pero no se contrastó la documentación.
7. **Revisión de Gentle AI no hecha** para T5d1 a T5d4: el rango acumulado supera el presupuesto del revisor.
8. **8.6, para `calidad-ci` (N.º 17)**: pruebas automáticas pendientes de `frontend/src/utils/meses.ts`, de `periodoDelFiltro` (`frontend/src/utils/filtroReservas.ts`), de `frontend/src/utils/graficos.ts` y de `frontend/src/utils/tablero.ts` (en especial `periodoDeComparacion` con los recortes de fin de mes y de febrero). Registrado; no hecho.
9. **Evidencia de ADM-026 a ADM-043**: la delta no trae referencias de evidencia y no se cargaron desde el código en este archivo. Queda una nota en la sección "Evidencia" de la spec.
10. **Observación de decisión (6.5)**: cancelar una reserva con el cobro en el lugar ya registrado deja de sumar ese monto el día del cobro, y el sistema no registra la devolución del efectivo. Decisión del usuario: mantener (observación 17).

## Riesgos y desvíos del archivo

- Corrección posterior (2026-12-14): `sdd-archive` no marcó las casillas de la fase 8 para no reescribir un archivo archivado; el usuario lo señaló y se marcaron 8.1 a 8.4, 8.2b y 8.6 (esta última solo como "registrada": sus pruebas quedan para `calidad-ci`). 8.5 sigue sin marcar.
- El escenario de ADM-029 (8.2b) se agregó solo a la spec vigente. La delta archivada no se modificó.
- Los espejos de Engram `sdd/panel-dueno-recaudacion/tasks` (#224) y `sdd/panel-dueno-recaudacion/apply-progress` (#226) son instantáneas históricas: citan la ruta anterior al archivo y el estado de la fase 8 como pendiente. Este informe es el registro final.
- `proposal.md` y `design.md` no se releyeron completos en esta ejecución; el contenido de este informe sale de la delta, `tasks.md`, `apply-progress.md` y los espejos.

## Trazabilidad de observaciones de Engram

- Leídos y no modificados: `sdd/panel-dueno-recaudacion/tasks` (#224) y `sdd/panel-dueno-recaudacion/apply-progress` (#226).
- Los artefactos de archivo se leyeron por ruta (modo hybrid): `specs/administracion/spec.md`, `specs/pagos/spec.md`, `tasks.md` y `apply-progress.md`.

## Verificación del movimiento

`git mv` del directorio a `openspec/changes/archive/2026-12-14-panel-dueno-recaudacion/` y `diff -r` contra la copia previa al movimiento: sin diferencias. El origen dejó de existir.
