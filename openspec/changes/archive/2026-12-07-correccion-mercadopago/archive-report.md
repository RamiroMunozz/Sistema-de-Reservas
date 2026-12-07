# Informe de archivo: correccion-mercadopago

**Fecha de archivo**: 2026-12-07
**Modo de almacenamiento**: hybrid (`openspec/` y Engram, proyecto `sistema-de-reservas`)
**Carpeta archivada**: `openspec/changes/archive/2026-12-07-correccion-mercadopago/`
**Rama**: `desarrollo`. No se hicieron commits, pushes, resets ni restores. Los cambios quedan sin commitear, salvo el índice de `git mv`.

## Fuentes leídas

Los artefactos se leyeron desde sus rutas en `openspec/` (modo hybrid). No se recuperó ninguna observación de Engram, así que no hay IDs de observación leídos. Artefactos presentes: `proposal.md`, `design.md`, `exploration.md`, `specs/negocios/spec.md`, `specs/pagos/spec.md`, `tasks.md`, `apply-progress.md` (snapshot intermedio) y `verify-report.md` (snapshot intermedio).

## Sincronización de specs

Se usó el comando nativo `gentle-ai sdd-archive-compose` sobre copias fuera del repositorio (carpeta temporal de scratchpad). Las copias llevaban un puente de formato: `### NEG-0xx:` y `### PAG-0xx:` pasaron a `### Requirement: ...` y `## MODIFICADO` pasó a `## MODIFIED Requirements`. Al terminar, el puente se revirtió; las specs finales mantienen el formato `###` en español.

| Dominio | Acción | Detalle |
|---|---|---|
| `negocios` | Actualizado | 4 requisitos modificados: NEG-015, NEG-017, NEG-019 y NEG-020. 0 añadidos, 0 eliminados. Se añadió el límite aceptado de mejor esfuerzo al resumen de NEG-017 y a su motivo. |
| `pagos` | Actualizado | 2 requisitos modificados: PAG-017 y PAG-028. 0 añadidos, 0 eliminados. Observación 18 añadida al final de `## Observaciones`. |

Requisitos no tocados por las deltas: sin cambios (verificado con `diff`; solo cambian las secciones modificadas).

Ajustes posteriores a la composición, documentados por transparencia:
- El compositor dejó sin línea en blanco los encabezados `### NEG-021` y `### PAG-029`. Se restauró la línea en blanco.
- El compositor copió la sección `## OBSERVACIONES` de la delta de `pagos` dentro de la sección PAG-028 de la spec principal. Se retiró esa copia y la observación 18 se insertó solo una vez, tras la 17, con `awk`. Es un defecto del compositor con secciones finales de la delta que no son requisitos.
- Se conservan dos particularidades previas de la spec principal, sin cambios: en `negocios` falta la línea en blanco antes de `### NEG-004`, y en `pagos` antes de `### PAG-025`.

Comandos de composición (cada uno con salida 0):
- `gentle-ai sdd-archive-compose --canonical <copia> --delta <copia> --output <copia>` para `negocios` y para `pagos`.

## Lectura de verificación (diff -r)

Instalación de las specs principales (copia compuesta frente a la spec instalada). Salida verbatim:

```
== readback negocios (installed vs composed scratch)
exit=0
== readback pagos (installed vs composed scratch)
exit=0
```

Archivo de la carpeta (snapshot previo al movimiento frente a la carpeta archivada). Salida verbatim:

```
git mv exit=0
== readback diff -r (snapshot vs archived)
diff exit=0
```

Ambas lecturas no mostraron diferencias. El snapshot incluye las ediciones de este archivo.

## Ediciones de texto solicitadas antes del movimiento

- `apply-progress.md`, estado T2: la fila de 3.2 dice "Hecho y commiteada en `b677de8`". Así coincide con `tasks.md` y con `git show --stat b677de8`, que incluye `docs/producto/hoja-de-ruta.md`.
- `tasks.md`: la fila de secuencia de 3.2 dice "commiteada en `b677de8`" y la descripción de 4.5 dice "3.2 ya está commiteada en `b677de8`". Las casillas no se modificaron.
- `specs/negocios/spec.md` (delta): el límite aceptado de descarte de `state` tras un intento fallido aparece en la fila de NEG-017 y en su motivo.

## Hoja de ruta

Solo se modificó la fila 4 de la tabla de orden de `docs/producto/hoja-de-ruta.md`: estado `hecho` y ruta de archivo. `docs/bitacora.md` no se tocó.

## Estado final del cambio

Fuentes por rango. Las de rango 1 (`tasks.md`) y las de rango 2 (indicaciones de lanzamiento) se citan por separado, porque hay contradicciones (ver abajo).

- Commits (repositorio, rango 1): `b677de8` (T1a, T1b, 3.2 y artefactos), `2baf754` (pruebas de los casos aceptados del `state`), `6d80298` (regla del 404 de PAG-017 y PAG-028). Adicionalmente, `24dc9c2`, `dba1ff2` y `f9e97c7` son commits de documentación.
- Verificación manual del 404 (rango 2, verificada en el registro de la delta de `pagos`): realizada 2026-12-07 contra la API real. Resultado: 404 para el pago `191815764021` y para un id inexistente. La regla se implementó en `6d80298`.
- Hallazgos de `verify-report` (snapshot en el momento de la verificación, rango 3). Estado final según rango 2:
  - C1 (dos callbacks con el mismo `state`) y W1 (`state` que vence durante el canje): resueltos. El usuario aceptó ambos comportamientos, se ajustó NEG-017 y se añadieron pruebas en `2baf754`.
  - W2 (NEG-020 describía un comportamiento no implementado): resuelto. El 404 se verificó y se implementó en `6d80298`.
  - W3 (una sola entrega mezcla los tramos): se mantiene como historia; `b677de8` junta T1a, T1b y artefactos.
  - S1 (pruebas faltantes sobre C1 y sobre el aislamiento al desconectar): el rango 2 no indica su estado. Este archivo no lo verificó.
- Revisiones de Gentle AI: tres revisiones aprobadas y reconocidas (`b677de8`; el rango hasta `2baf754`; los cambios del 404). Ninguna requirió corrección.
- Pruebas: según el rango 2, cierre del 2026-12-07 sobre `6d80298`: `tsc` sin errores y `npm test` 1217 de 1217 contra la base descartable. No se repitieron en este archivo.
- Integración continua: la CI de `6d80298` no está confirmada.

## Tareas

Total: 31. Marcadas: 25. Sin marcar: 6. El archivo conserva las casillas tal como estaban.

| Tarea | Estado en `tasks.md` | Nota |
|---|---|---|
| 1.0 | Sin marcar | Commit de documentación: repositorio muestra `design.md` y `tasks.md` en `b677de8`. Según rango 2, lo hizo el usuario. |
| 1.13 | Sin marcar | Revisión y commit de T1a: `b677de8`. Según rango 2, lo hizo el usuario. |
| 2.5 | Sin marcar | Revisión y commit de T1b: `b677de8`. Según rango 2, lo hizo el usuario. |
| 4.5 | Sin marcar | Revisión y commit de T2: `6d80298`. Según rango 2, lo hizo el usuario. |
| 5.1 | Sin marcar | Según rango 2, cierre del 2026-12-07 sobre `6d80298` (1217 de 1217). No lo verificó este archivo. |
| 5.2 | Sin marcar | Publicar `desarrollo` y confirmar la CI en verde. Pendiente: la CI de `6d80298` no está confirmada. |

Contradicción registrada: según el rango 2, 1.0, 1.13, 2.5, 4.5 y 5.1 están hechos. El rango 1 (`tasks.md`) los muestra sin marcar. Como el rango 1 tiene prioridad para el estado observable, no se marcaron. La evidencia de commits corrobora 1.0, 1.13, 2.5 y 4.5, pero no se afirma que estén completas como casillas.

Snapshots superados (rango 3, no se repiten como estado actual): en `apply-progress.md`, las filas de estado de T2 ("Hecho, sin commitear", línea 12) y de cierre ("Pendiente", línea 13).

## Pendiente y riesgos

- Rotación de `MERCADOPAGO_CLAVE_CIFRADO`: pasa al cambio `despliegue`, como se decidió (NEG-014). No se implementó aquí.
- Fila 4 de la hoja de ruta: conserva la frase "La regla del 404 espera una verificación manual", que ya no es actual. Se dejó porque la instrucción fue cambiar solo el estado y la ruta. Decisión del usuario si se corrige.
- Sección `## Indicaciones para el archivo` de `openspec/specs/pagos/spec.md`: heredada de un archivo anterior. Su primer punto (quitar "Seña, política de cobro por negocio" de "Fuera de alcance") parece aplicado, porque el texto vigente ya dice "Política de cobro por negocio (objetivo, no implementado)". No se eliminó la sección. Decisión del usuario.
- Pruebas y `tsc`: no se volvieron a ejecutar en este archivo.
- Ningún commit: los cambios quedan sin commitear en `desarrollo`, salvo el índice de `git mv`. Commit, push y CI son decisiones del usuario.

## Trazabilidad

- Archivo de spec previo: `openspec/specs/negocios/spec.md` y `openspec/specs/pagos/spec.md`, con los cambios descritos.
- Delta de origen: `openspec/changes/archive/2026-12-07-correccion-mercadopago/specs/`.
- Engram: `sdd/correccion-mercadopago/archive-report` (tipo `architecture`, `capture_prompt: false`).

## Actualización posterior al archivo (2026-12-07)

A pedido del usuario se marcaron las tareas 1.0, 1.13, 2.5, 4.5, 5.1 y 5.2 (31 de 31), con las desviaciones anotadas en `tasks.md`. La CI de `6d80298` quedó en verde (corrida 47868109294). Esto reemplaza lo que este informe dice arriba sobre casillas pendientes y CI sin confirmar.
