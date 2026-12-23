# Informe de archivo: deporte-libre-canchas (N.º 19)

**Fecha de archivo**: 2026-12-23
**Proyecto**: sistema-de-reservas (rama `desarrollo`, `HEAD` en `c2d36e5`)
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-23-deporte-libre-canchas/`

## Resumen

El deporte de una cancha deja de ser el `enum Sport` de cuatro valores y pasa a ser texto libre normalizado en `courts.sport` (`VARCHAR(40)`), con una sola regla (CAN-023) para el alta, la modificación y el filtro. El dueño elige una sugerencia o escribe el deporte en un combobox, los botones de la página pública salen de las canchas cargadas y todas las pantallas muestran un rótulo legible. La migración conservó las canchas existentes, también en la base de desarrollo. Cambiaron el backend, la base de datos y el frontend.

Estado al cierre, según `tasks.md`:

- Todas las casillas marcadas salvo **7.4** (usuario: commit del archivo).
- La casilla 6.6 (`c2d36e5`) ya estaba marcada, sin commitear, al empezar el archivo; queda para el commit del archivo.
- No hubo `verify-report`: la verificación fue la fase 5 de `tasks.md` y los guiones G1 y G3 a G6 (G2 fue la comprobación de la migración). No se afirma una verificación formal de SDD.
- Las menciones "pendiente" de los tramos de `apply-progress.md` son instantáneas anteriores: `tasks.md` las registra hechas.

## Requisitos fusionados

| Dominio | Modificados | Agregados | Antes | Después |
|---|---|---|---|---|
| `canchas` | CAN-002, CAN-003, CAN-009, CAN-010, CAN-012, CAN-013, CAN-014 y CAN-018 | CAN-023 (después de CAN-022) | 22 | 23 |
| `administracion` | ADM-013 | Ninguno | 65 | 65 |

Las deltas no traían indicaciones sobre observaciones ni otras secciones, así que fuera de los requisitos no cambió nada. Las líneas "Motivo" y "(Previously: ...)" se conservan, como en el resto de las specs vigentes.

### Puente de formato

`sdd-archive-compose` no acepta el formato del proyecto (`### ID:`, `## AGREGADO`, `## MODIFICADO`) y no se invocó, igual que en los archivos anteriores. Un script de Python fuera del repositorio sustituyó cada bloque modificado por el de la delta e insertó CAN-023. El texto de los requisitos no pasó por el modelo.

### Revisión de las specs

Con un script de lectura sobre las specs vigentes, comparadas con `HEAD` y con las deltas:

- 23 y 65 requisitos, sin IDs duplicados ni faltantes y en orden.
- Los 9 bloques de `canchas` y el de `administracion` son iguales a la delta.
- Los 14 y 64 requisitos restantes son idénticos a `HEAD`, igual que todo el texto fuera de los requisitos.
- UTF-8 sin BOM y finales de línea LF, como en `HEAD`.

### Texto desactualizado que no se corrigió

Ninguna delta lo indica:

- `canchas`, observación 1: dice que solo `integration.test.ts` cubre `GET /courts` y que nada prueba CAN-002, CAN-003, CAN-009, CAN-010 ni CAN-012; este cambio agregó pruebas de esos requisitos.
- `canchas`, sección "Evidencia": CAN-002, CAN-003, CAN-009, CAN-010, CAN-012, CAN-013, CAN-014 y CAN-018 citan líneas anteriores al cambio o no citan las pruebas nuevas, y no hay entrada para CAN-023.
- `administracion`, sección "Evidencia": las líneas de ADM-013 son anteriores a los cambios recientes.
- `canchas`, observación 10: menciona los valores `FUTBOL_*`, pero está marcada como resuelta y es registro histórico.

## Commits

Líneas: altas más bajas sin `openspec/`, según `apply-progress.md`.

| Commit | Contenido | Líneas |
|---|---|---|
| `fc30de8` | Planificación | |
| `44c301d` | T1: normalización y esquema Zod | 257 |
| `6282d4c` | T3: rótulos y botones según las canchas | 215 |
| `266bfb0` | T2: deporte como texto en la base y en la API | 572 |
| `1448528` | T4: combobox del deporte | 256 |
| `c2d36e5` | Documentación | 41 agregadas y 8 quitadas |

`266bfb0` supera el presupuesto de 400 líneas con `size:exception` aceptada por el usuario (cerca del 85 % son pruebas).

Sin commit al terminar el archivo (lo hace el usuario): las dos specs vigentes, `docs/producto/hoja-de-ruta.md` y la carpeta del cambio movida con `git mv`, con `tasks.md` y este informe.

## Verificación (según `apply-progress.md`, fase 5, sobre `1448528`)

| Comprobación | Resultado |
|---|---|
| `tsc --noEmit` (backend) | Sin errores |
| Suite completa (`unit` y `db`) contra `reservas_prueba` | 2353 de 2353 en 100 archivos, sin omitidas |
| Migraciones | 15, ninguna pendiente; desde cero sin diferencias (3.16) |
| Frontend: lint y build | Correctos |
| `verificar:paleta`, `verificar:contraste`, `verificar:temas` | Correctos (0; 35 casos) |
| Diff de `fc30de8` a `1448528` en `backend` y `frontend` | 55 archivos, +1133 y -137, sin `any`, `eslint-disable` ni `@ts-` nuevos |
| Guiones G1 y G3 a G6 (Chromium) | Hechos; un defecto de ancho corregido en G1 |
| Base de desarrollo | Migrada con respaldo previo; mismos conteos y `md5` sin `sport` |
| CI (PostgreSQL 15) | En verde en `266bfb0` y `1448528` |

La CI de `c2d36e5` (solo documentación) no está registrada en los artefactos. El archivo no volvió a correr pruebas, lint ni build.

## Decisiones

- Texto normalizado en `courts.sport`, sin tabla de deportes.
- Normalización con una lista cerrada de palabras para las tildes; no unifica sinónimos ni errores de escritura.
- Orden de aplicación T1, T3, T2 y T4, para que las pantallas toleren los dos formatos.
- Copia idéntica del módulo de normalización en el frontend, protegida por una prueba de igualdad.
- Migración con script de reversa en `backend/prisma/reversas/`.

## Desvíos

- **Diseño**: ninguno en el comportamiento ni en el SQL.
- **T2**: 572 líneas contra un estimado de 380 a 550.
- **T3**: ajustes de clases para textos de 40 caracteres.
- **T4**: `CLASES_CAMPO` pasó a `frontend/src/utils/clasesCampo.ts` para evitar un ciclo de importación; sus funciones puras se comprobaron con un guion descartable escrito después del código.
- **Pruebas**: Prisma 5.22 informa la violación de NOT NULL solo con el código `23502`; los 41 caracteres los rechaza `VARCHAR(40)` antes que el `CHECK`.

## Pendientes (no implementados o sin verificar)

1. **Commit del archivo** (7.4).
2. **Sin verificar**: teléfono real con teclado virtual, Firefox, lector de pantalla y arrastrar con el ratón la barra de la lista del combobox.
3. **Foco** en `body` al guardar en "Editar Cancha": ese modal no usa `VentanaDialogo` (pendiente previo).
4. **Pruebas del frontend** para `calidad-ci`: `filtrarSugerencias`, `deportesDeCanchas`, `rotuloDeporte` y `validarFormularioCancha`.
5. **Reversa**: el procedimiento completo no se ensayó, solo el script (3.18); el `git revert` puede tener conflictos en `openspec/`.
6. **Sinónimos y errores de escritura** fuera de la lista cerrada quedan como deportes distintos (por ejemplo, "handbol" y "hándbol"): límite aceptado por el usuario.
7. **Respaldo** previo a la migración de la base de desarrollo: `respaldo_antes_deporte_2026-12-23.dump`, en la carpeta que contiene al repositorio.
8. **`docs/bitacora.md`** queda desactualizada hasta el cierre de sesión.
9. **Textos desactualizados** de las specs vigentes, listados arriba.

## Trazabilidad de observaciones de Engram

| Artefacto | Observación |
|---|---|
| `sdd/deporte-libre-canchas/explore` | #307 |
| `sdd/deporte-libre-canchas/proposal` | #308 |
| `sdd/deporte-libre-canchas/spec` | #309 |
| `sdd/deporte-libre-canchas/design` | #310 |
| `sdd/deporte-libre-canchas/tasks` | #311 (espejo desactualizado; vale el archivo) |
| `sdd/deporte-libre-canchas/apply-progress` | #312 (espejo; vale el archivo) |
| `sdd/deporte-libre-canchas/verify-report` | No existe |

Se leyeron los archivos de `openspec/` (fuente de verdad); de los espejos solo se vieron las vistas previas de la búsqueda.

## Verificación del movimiento

Copia previa recursiva (`cp -R`) en un directorio temporal, `git mv openspec/changes/deporte-libre-canchas openspec/changes/archive/2026-12-23-deporte-libre-canchas` y `diff -r` de la copia contra el destino: salida vacía, código 0. El origen ya no existe. Archivos: `apply-progress.md`, `design.md`, `exploration.md`, `proposal.md`, `specs/administracion/spec.md`, `specs/canchas/spec.md` y `tasks.md`, más este informe (aditivo). Después del movimiento solo se modificó `tasks.md` (casillas 7.1 a 7.3).
