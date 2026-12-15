# Informe de archivo: tarjetas-grilla-filtro-cancha (N.º 13)

**Fecha de archivo**: 2026-12-15
**Proyecto**: sistema-de-reservas (rama `desarrollo`)
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-15-tarjetas-grilla-filtro-cancha/`

## Resumen

Panel del dueño (pedido del usuario el 2026-12-14): las tarjetas de la "Grilla del Día" pasan a ser compactas y de tamaño fijo (fila de 113 px y columna de al menos 200 px, igual para celdas libres, ocupadas y no disponibles), con scroll en los dos ejes dentro de un único contenedor, encabezado de canchas, columna de horas y esquina fijos y opacos. La tarjeta muestra nombre, insignia de invitado, un chip de cobro de una línea, precio y las acciones a un clic (contacto, marcar o desmarcar jugado, cancelar). El detalle (teléfono, montos, medio y fecha del cobro, registrar, cambiar y borrar el cobro) se abre en una ventana modal accesible sobre `<dialog>` nativo. "Todas las Reservas" gana el filtro por cancha (`courtId` en `GET /bookings/admin/all`, selección única, combinable con día o mes; cancha ajena o inexistente responde el mismo 404) y un aviso visible si falla la carga del historial.

Estado al cierre, según `tasks.md` (fuente de mayor rango):

- Tareas de aplicación (fases 0 a 7): 47 de 47 hechas.
- Tareas de archivo (fase 8): 8.1 a 8.6 ejecutadas en este archivo; 53 de 53 marcadas (conteo verificado con `rg`). Las casillas pendientes (los commits del usuario 1.8, 2.8, 3.9 y 4.9, la 6.4 y la fase 8) se marcaron después de mover la carpeta, con su evidencia, a pedido del usuario. El archivo de `tasks.md` difiere por eso de la copia previa al movimiento solo en esas marcas y en la tabla "Resumen de tareas".
- No hubo `verify-report` (la verificación fue la fase 6 de `tasks.md` y los guiones; no hay artefacto de `sdd-verify`). No se persistió `verify-report` en Engram.

## Tareas de archivo (fase 8)

| Tarea | Estado al cierre | Nota |
|---|---|---|
| 8.1 Fusión de la delta | Ejecutada | `openspec/specs/administracion/spec.md`: ADM-008, ADM-012, ADM-013, ADM-016, ADM-025 y ADM-035 reemplazados completos; ADM-044 y ADM-045 agregados después de ADM-043; propósito ampliado. Ver "Fusión". |
| 8.2 Observaciones | Ejecutada | Observación 4 aclarada; observaciones 23 a 25 agregadas; referencias de evidencia de ADM-044, ADM-045, ADM-008 (`courtId`), ADM-013 y ADM-035. |
| 8.3 Hoja de ruta | Ejecutada | `docs/producto/hoja-de-ruta.md`: N.º 13 "hecho" con ruta del archivo, sin renumerar. |
| 8.4 Revisión de la fusión | Ejecutada | Ver "Revisión 8.4". |
| 8.5 Mover y marcar | Ejecutada | `git mv` con `diff -r` vacío; 53 de 53 casillas marcadas. |
| 8.6 Informe y pendientes | Ejecutada | Este informe y Engram `sdd/tarjetas-grilla-filtro-cancha/archive-report`. |

## Mapa de commits

Todos del usuario, en `desarrollo`, publicados; CI en verde en `c8c2282` (corrida 49576921865, 2026-12-15).

| Commit | Contenido |
|---|---|
| `9151735`, `0599821`, `8f03c47` | Propuesta, delta spec y diseño, tareas (2026-12-14) |
| `46ddab6` | T1: filtro `courtId` en el backend (TDD estricto, 193 líneas) |
| `37b04fe` | T2: selector de cancha y aviso de error del historial (166 líneas) |
| `f2a8007` | T3a: ventana de detalle, `resumenDeCobro` y botón provisorio (283 líneas) |
| `3a62362` | Arreglo: devolver el foco al abrir la ventana también con StrictMode |
| `5ce4e7f` | T3b: tarjeta compacta y grilla de filas iguales (315 líneas) |
| `a1ba4fc` | Documentación: verificación final, glosario y skill de dominio |
| `c8c2282` | `lang="es"` en `index.html` y registro del guion G5 |

## Verificación

Estado final (sobre `5ce4e7f`, y la CI sobre `c8c2282`), de `tasks.md` 6.1 y del prompt de archivo; no se copian cifras de `apply-progress.md` anteriores a ese cierre:

| Comprobación | Resultado |
|---|---|
| `npx.cmd tsc --noEmit` (backend) | Sin errores |
| `npm.cmd run test:unit` (sin base) | 1252 de 1252 (1245 + 7 de T1) |
| `npm.cmd test` contra `reservas_prueba` | 1680 de 1680 (1657 + 23 de T1) |
| Frontend `npm.cmd run lint` y `npm.cmd run build` | Correctos |
| CI en `c8c2282` | En verde (corrida 49576921865) |
| G1 (T2, 2026-12-14) | Correcto, 10 puntos |
| G2, G3 y G4 (T3a y T3b, 2026-12-15, Chromium, `vite preview` y `vite dev`) | Correctos; filas de 113 px (diferencia 0) a 1400, 800 y 375 px |
| G5 (2026-12-15, usuario, iPhone real) | Correcto; un hallazgo (`lang="en"`), corregido |

No hay `sdd-verify` ni `verify-report`: no se afirma una verificación formal de SDD. El frontend no tiene pruebas automáticas; su verificación es lint, build y los guiones.

## Requisitos

### Agregados (`administracion`, 2)

- ADM-044: Grilla del día de filas iguales y desplazamiento en dos ejes.
- ADM-045: Ventana de detalle de la reserva de la grilla.

### Modificados (`administracion`, 6)

ADM-008 (`courtId`, 400 y 404), ADM-012 (tarjeta compacta), ADM-013 (selector de cancha y aviso de error), ADM-016 (qué queda en la tarjeta y qué en el detalle), ADM-025 (chip de cobro; el cobro se opera desde el detalle) y ADM-035 (título "(todas las canchas)").

### Sin cambios

ADM-001, ADM-014 y ADM-017; dominios `reservas` (RES-022 no se modifica) y `pagos`.

### Conteos

`administracion`: 43 a 45 requisitos (ADM-001 a ADM-045). Observaciones: 22 a 25.

## Fusión (puente de formato)

La composición nativa `sdd-archive-compose` rechaza el formato de encabezados del proyecto (`### ADM-NNN:`, `## AGREGADO`, `## MODIFICADO`), así que se usó el puente de formato de `edicion-canchas`, `politica-cobro` y `panel-dueno-recaudacion`, sin pasar texto de requisitos por el modelo: un script de Python (fuera del repositorio) recortó cada bloque de la delta por sus encabezados y lo sustituyó o insertó en la spec vigente. El propósito, la observación 4, las observaciones 23 a 25 y la evidencia se editaron a mano con texto de las "Indicaciones para el archivo" de la delta.

## Revisión 8.4

- `rg` de `^### ADM-`: 45 encabezados; los números del 1 al 45 en orden, sin duplicados ni faltantes.
- Los títulos de los ocho requisitos de la delta coinciden con los de la spec vigente.
- ADM-001, ADM-009, ADM-014, ADM-017, ADM-026 y ADM-043 son idénticos a la versión anterior (suma de verificación del bloque).
- Sin "Indicaciones para el archivo" ni secciones `## AGREGADO` o `## MODIFICADO` en la spec vigente; las observaciones 23 a 25 están en "Observaciones", no dentro de requisitos.

## Hallazgos

1. **Defecto de foco con StrictMode (corregido, `3a62362`).** En `vite dev`, al cerrar la ventana con "Cerrar" o con el clic en el fondo el foco quedaba en `body`: el segundo montaje de StrictMode tomaba el botón "Cerrar" como elemento anterior. Arreglo en `VentanaDialogo.tsx`: el origen del foco se guarda una sola vez en un `ref`. Reverificado en dev y en preview. Su revisión de Gentle AI se omitió.
2. **Desvío de D7 (confirmado en G4).** La limpieza del efecto de `VentanaDialogo` no llama a `close()`: con StrictMode dispararía `onClose` y cerraría la ventana sola. Quitar el `<dialog>` del documento basta.
3. **"Desmarcar jugado" fuera de lugar (corregido en T3b).** Quedaba 28 px a la derecha de "Marcar como jugado" porque en `COMPLETED` desaparece "Cancelar turno". Arreglo: hueco de `size-6` donde iría "Cancelar turno". Verificado con lint y build y por la estructura; la posición no se repitió en el navegador.
4. **`lang="en"` y traductor móvil (corregido, `c8c2282`).** `frontend/index.html` declaraba `lang="en"`; el traductor automático del navegador del iPhone reescribía los textos y el detalle del cobro mostraba datos cruzados al cambiar el medio. Corregido a `lang="es"`; el usuario confirmó en G5.
5. **Datos `...` en "Reservas canceladas" (sin investigar).** En una captura de G5 la tarjeta "Reservas canceladas" mostraba `...`; se supone una carga en curso, pero no se confirmó con evidencia. No es causa confirmada de nada.
6. Zod 4 exige UUID versión 4 válidos: los datos de prueba inventados dan 400.
7. `buscarCanchaPropia` no filtra por `isActive`: una cancha propia inactiva es válida sin tocar `pertenencia.ts`.
8. Diferencias de textos entre `design.md` (D5 y D6) y la delta spec: rigió la delta spec ("No hay reservas registradas para <cancha>.", "... de <cancha> para este día/mes." y "No se pudieron cargar las canchas.").
9. La revisión de Gentle AI se omitió o no aplicó a los tramos de este cambio (rangos acumulados fuera de presupuesto del revisor; ver la bitácora). No consta una revisión de Gentle AI aprobada para el código de T1 y T2 (según la bitácora) ni para el arreglo de foco; no se verificó la de T3a y T3b.

## No verificado

- Firefox (no instalado): el `position: sticky` en dos ejes y el `<dialog>`.
- Lector de pantalla real (solo el árbol de accesibilidad de Chromium).
- `showModal()` en navegadores móviles distintos del probado en G5 (iPhone).
- Clic y arrastre reales con ratón (se usaron eventos sintéticos y `elementFromPoint`).
- Error de servidor distinto de 404 en la ventana de detalle.
- Contraste de la insignia "Invitado" y de los iconos de acción (el de `COMPLETED`, 7,5:1 o más, sí se midió).
- La posición de "Desmarcar jugado" tras su corrección, en el navegador.

## Pendientes (no implementados)

1. Pasar el modal de turno manual y el de edición de cancha a `VentanaDialogo` (~10 líneas cada uno); hoy el modal de turno manual no tiene `role="dialog"` ni trampa de foco (observación 24).
2. Estadísticas por cancha: `/admin/metrics` y `/admin/recaudacion` con `courtId` (observación 25); la "Grilla del Día" tampoco se filtra por cancha.
3. Verificar en Firefox el sticky en dos ejes y el `<dialog>`, y con un lector de pantalla real.
4. Pruebas automáticas del frontend (`consultaDelFiltro`, `opcionesDeCancha`, `resumenDeCobro`) para `calidad-ci` (N.º 18).
5. Unificar la insignia "Invitado" (la del detalle es local porque `EtiquetaInvitado` no se exporta de la página).
6. Integrar `desarrollo` en `main` por fast-forward (`/cerrar-sesion`, paso 5).
7. Heredados de `panel-dueno-recaudacion` y no atendidos en este cambio: rótulo de la "Grilla del Día" (cuenta por fecha de creación), escala de grises de los gráficos, selector de Día a Mes, y la verificación con Context7 de `isolationLevel`, `scheme-dark` y `showPicker()`.

## Riesgos y desvíos del archivo

- `sdd-archive-compose` no se usó (formato del proyecto rechazado); la fusión fue por script y revisión 8.4, no por la composición nativa.
- Los requisitos nuevos tienen evidencia solo a nivel de archivo (sin números de línea, que cambian) y sin pruebas automáticas de frontend.
- `git mv` dejó los renombrados en el índice (sin commit); las ediciones de `openspec/specs/administracion/spec.md`, `docs/producto/hoja-de-ruta.md` y `tasks.md` archivado quedan sin stage. `docs/bitacora.md` no se tocó (lo hace `/cerrar-sesion`).

## Trazabilidad de observaciones de Engram

| Artefacto | Observación |
|---|---|
| `sdd/tarjetas-grilla-filtro-cancha/explore` | #231 |
| `sdd/tarjetas-grilla-filtro-cancha/proposal` | #232 |
| `sdd/tarjetas-grilla-filtro-cancha/spec` | #233 |
| `sdd/tarjetas-grilla-filtro-cancha/design` | #234 |
| `sdd/tarjetas-grilla-filtro-cancha/tasks` | #235 (espejo anterior al cierre; actualizado en este archivo, ver Engram) |
| `sdd/tarjetas-grilla-filtro-cancha/apply-progress` | #236 (espejo anterior al cierre; actualizado en este archivo, ver Engram) |
| `sdd/tarjetas-grilla-filtro-cancha/verify-report` | No existe |
| `sdd/tarjetas-grilla-filtro-cancha/archive-report` | Este informe |

## Verificación del movimiento

`git mv openspec/changes/tarjetas-grilla-filtro-cancha openspec/changes/archive/2026-12-15-tarjetas-grilla-filtro-cancha`, con una copia previa (`cp -R`) en un directorio temporal. `diff -r` de la copia contra el destino: salida vacía, código 0. El origen ya no existe. Archivos: `apply-progress.md`, `design.md`, `exploration.md`, `proposal.md`, `specs/administracion/spec.md` y `tasks.md`, más este informe (aditivo). Después del movimiento solo `tasks.md` se modificó (casillas y resumen), por pedido expreso de la tarea 8.5.
