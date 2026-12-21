# Informe de archivo: pagina-publica-negocio (N.º 16)

**Fecha de archivo**: 2026-12-21
**Proyecto**: sistema-de-reservas (rama `desarrollo`, `HEAD` y `origin/desarrollo` en `c63ab24` al empezar)
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-21-pagina-publica-negocio/`

## Resumen

El dueño consulta y edita el nombre y la dirección (`slug`) de su negocio (`GET` y `PATCH /api/v1/admin/negocio`, sección "Datos del negocio" en la pestaña "Canchas"). La dirección anterior queda como alias que sigue resolviendo (tabla `negocio_direcciones_anteriores`, hasta 5 por negocio, con reactivación y cambios serializados por `pg_advisory_xact_lock(5, 0)`). La barra muestra el nombre del negocio que corresponde a cada pantalla, "Turnos Disponibles", el logo y la raíz llevan a ese negocio, el título del documento lo acompaña y, por debajo de 768 px, la barra es un menú desplegable con opciones por rol. "Mis reservas" filtra por estado, "Con pago en línea" y día.

Estado al cierre, según `tasks.md`:

- 101 de 104 casillas marcadas. Sin marcar: 0.5, 1.15 y 8.5.
  - **0.5** (verificación de Zod con Context7): no se hizo. El respaldo es la prueba de 2.1, que observó el comportamiento en ejecución con Zod 4.6.7.
  - **1.15** (usuario: `prisma migrate deploy` sobre la base de desarrollo, puerto 5433): el usuario no confirmó haberla corrido. Queda **pendiente**; sin la tabla nueva el backend falla en esa base.
  - **8.5** (usuario: commit de documentación): la casilla no se tocó, pero el commit existe (`c63ab24`, confirmado con `git log`).
- Las 7 casillas de la fase 9 se marcaron al archivar, con su evidencia.
- Las casillas de `proposal.md` no se tocaron.
- No hubo `verify-report`: la verificación fue la fase 7 de `tasks.md` y los guiones G1 a G5. No se afirma una verificación formal de SDD.

## Ajustes de specs antes de fusionar

Decisión del usuario del 2026-12-21: ajustar dos textos de las delta specs al comportamiento implementado, sin tocar código.

1. **NEG-032**: excepción prevista en el diseño (D14) y en la tarea 3.4. Con sesión de `DUENO`, si falla la consulta de su negocio se aplica el orden de los demás y, sin negocio recordado, la raíz va a `/principal`. Se agregaron dos escenarios.
2. **ADM-055**: con el campo "Dirección" vacío no hay aviso de cambio (D19); el servidor responde 400 al guardar. Se agregó un escenario.

Las deltas archivadas incluyen estos textos ajustados.

## Commits

| Commit | Contenido |
|---|---|
| `35b66b2` | Planificación (exploración, propuesta, specs, diseño y tareas) |
| `058abc9` | T1a: resolver por direcciones anteriores y rechazar altas con direcciones ajenas (402 líneas; `size:exception`) |
| `04b8466` | T1b: consultar y editar nombre y dirección (961 líneas; `size:exception`) |
| `db268cc` | Registro del avance hasta T1b |
| `9c81585` | T2a: nombre en la barra y destino de "Turnos Disponibles" (573 líneas) |
| `57f20f2` | T2b: menú desplegable con opciones por rol |
| `f82b8ae` | T4: sección "Datos del negocio" |
| `4737431` | T3: filtros de "Mis reservas" |
| `74dab0c` | Registro de la verificación final |
| `c63ab24` | Documentación (fase 8) |

Sin commit al terminar el archivo (lo hace el usuario): los ajustes de las dos deltas, las tres specs vigentes, `docs/producto/hoja-de-ruta.md` y la carpeta movida con `git mv`.

`main` y `origin/main` seguían en `9b30b72`: la integración por fast-forward queda para `/cerrar-sesion`.

## Verificación (estado final)

| Comprobación | Resultado |
|---|---|
| `tsc --noEmit` (backend) | Sin errores |
| Pruebas unitarias (sin base) | 1510 de 1510 |
| `npm test` contra `reservas_prueba` | 2154 de 2154 en 95 archivos, sin omitidas |
| Frontend: lint y build | Correctos |
| Guiones G1 a G4 (Chromium) | Correctos; la observación de G2 a 768 px se corrigió y se midió de nuevo (tabla de la tarea 7.7) |
| Guion G5 (iPhone con Chrome) | Correcto, con observaciones |
| CI | `success` en `4737431` (tarea 7.8). No se consultó la corrida de `c63ab24` |
| Criterios de éxito de `proposal.md` | 13 de 13 cumplidos con límites |

El archivo no volvió a correr pruebas, lint ni build.

**Límites**: Firefox, lector de pantalla real, `showPicker()` en otros móviles, Chrome de Android y Safari de iOS como navegador sin verificar; con Context7, sin verificar el `some` dentro de `OR` y el `meta.target` de `P2002` en Prisma 5.22 (los respaldan las pruebas), y que `useLocation().key` cambie al navegar a la misma ruta. Sin el bloqueo `(5, 0)`, la prueba de concurrencia solo falla en el escenario de dos cambios del mismo negocio (mutación 2.11). La reversa de la migración está documentada y no se ejecutó.

## Requisitos fusionados

| Dominio | Modificados | Agregados | Antes | Después | Observaciones nuevas |
|---|---|---|---|---|---|
| `negocios` | NEG-004 a NEG-008 | NEG-025 a NEG-033 | 24 | 33 | 1 a 3 (sección nueva) |
| `administracion` | ADM-009 y ADM-010 | ADM-052 a ADM-058 | 51 | 58 | 35 a 37 |
| `reservas` | RES-021 | RES-046 a RES-048 | 45 | 48 | 23 |

También se ajustaron el propósito y "Fuera de alcance" de los tres dominios y la evidencia (a nivel de archivo, no de línea; `negocios` no tenía sección "Evidencia" y se creó).

### Puente de formato

`sdd-archive-compose` rechaza el formato del proyecto (`### ID:`, `## AGREGADO`, `## MODIFICADO`) y no se invocó, igual que en los archivos anteriores. Un script de Python fuera del repositorio sustituyó cada bloque modificado por el de la delta, insertó los nuevos antes de "Fuera de alcance" y aplicó las ediciones manuales de las "Indicaciones para el archivo". El texto de los requisitos no pasó por el modelo.

### Revisión 9.4

Con un script de lectura sobre las specs vigentes, comparadas con `HEAD` y con las deltas:

- `negocios` 33 (NEG-001 a NEG-033), `administracion` 58 (ADM-001 a ADM-058) y `reservas` 48 (RES-001 a RES-048): sin duplicados, faltantes ni sobrantes, y en orden.
- Cambiaron respecto de `HEAD` exactamente los requisitos modificados de la tabla; los nuevos son exactamente los agregados.
- Los 14, 9 y 4 bloques de las deltas (con su título) son idénticos a los de las specs vigentes.
- Sin secciones `## AGREGADO` ni `## MODIFICADO` y sin indicaciones dentro de requisitos nuevos o modificados. `reservas` conserva sus dos "Indicaciones para el archivo" heredadas (antes 2, después 2).

## Pendientes (no implementados)

1. **Migración en la base de desarrollo** (tarea 1.15).
2. **Verificación de Zod con Context7** (tarea 0.5).
3. **Pruebas automáticas del frontend** para `calidad-ci` (N.º 23): `negocioActual.ts`, `opcionesNavegacion.ts`, `ultimoNegocio.ts`, `filtroMisReservas.ts` y `datosNegocio.ts`.
4. **Migrar a tokens** los componentes nuevos con `slate-*` fijos (N.º 17).
5. **Firefox y lector de pantalla real**: menú y sección "Datos del negocio".
6. **Título del documento**: se mantiene `document.title`; Context7 (0.6) indica que solo debe haber un `<title>`, así que una migración a `<title>` de React 19 exigiría quitar el estático.
7. **Menú y toque afuera** (D18): desplazar la página con el menú abierto lo cierra; no se probó el toque afuera sobre un turno de la grilla (sobre "Bloquear turnos" solo cierra el menú).
8. **Edición del negocio por el `SUPER_ADMIN`** (N.º 21).
9. **Diferencias previas**: ADM-009 describe la comparación del rol sin distinguir mayúsculas; el punto final del 404 de las rutas por slug.
10. **Botón "Restablecer" del calendario de iOS**: no limpia el filtro ("Quitar fecha" sí). Causa sin verificar; RES-047 dice que un campo vaciado a mano equivale a quitar la fecha y eso no está confirmado en iOS.
11. **Filtro por día**: al tipear el año se aplican los años intermedios y se ve el mensaje de lista vacía hasta completarlo.
12. **Botones "Cancelar" de "Mis reservas"**: miden 34 px de alto.
13. **Foco tras "Quitar fecha"**: el botón desaparece y el foco pasa al `body`.
14. **Desfases de documentación anteriores**: `docs/producto/vision.md` (marca en la página pública como objetivo), `docs/arquitectura/vision-general.md` y el "Estado actual" del ADR 0002.
15. **Heredados de `bloqueo-de-turnos`, `horarios-por-cancha` y `tarjetas-grilla-filtro-cancha`**: ver sus `archive-report.md`; no se volvieron a comprobar uno por uno (entre ellos, el modal "Editar Cancha" fuera de `VentanaDialogo`, áreas táctiles menores a 40 px, `getOccupiedSlots` sin consumidores y las estadísticas por cancha).
16. **Integrar `desarrollo` en `main`** y actualizar el "Próximo paso" de `docs/bitacora.md` (`/cerrar-sesion`; este archivo no tocó la bitácora).

## Trazabilidad de observaciones de Engram

| Artefacto | Observación |
|---|---|
| `sdd/pagina-publica-negocio/explore` | #261 |
| `sdd/pagina-publica-negocio/proposal` | #262 |
| `sdd/pagina-publica-negocio/spec` | #263 |
| `sdd/pagina-publica-negocio/design` | #264 |
| `sdd/pagina-publica-negocio/tasks` | #265 (actualizado al archivar) |
| `sdd/pagina-publica-negocio/apply-progress` | #266 (actualizado al archivar) |
| `sdd/pagina-publica-negocio/verificacion-fase7` | #269 |
| `sdd/pagina-publica-negocio/verify-report` | No existe |

De propuesta, specs y diseño se leyeron los archivos (fuente de verdad), no el contenido completo de sus espejos.

## Verificación del movimiento

Copia previa recursiva (`cp -R`) en un directorio temporal, `git mv openspec/changes/pagina-publica-negocio openspec/changes/archive/2026-12-21-pagina-publica-negocio` y `diff -r` de la copia contra el destino: salida vacía, código 0. El origen ya no existe. Archivos: `apply-progress.md`, `design.md`, `exploration.md`, `proposal.md`, `specs/administracion/spec.md`, `specs/negocios/spec.md`, `specs/reservas/spec.md` y `tasks.md`, más este informe (aditivo). Después del movimiento solo se modificó `tasks.md` (fase 9 y "Resumen de tareas").
