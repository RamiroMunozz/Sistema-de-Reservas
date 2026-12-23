# Informe de archivo: panel-estados-filtros-animaciones (N.º 18)

**Fecha de archivo**: 2026-12-23
**Proyecto**: sistema-de-reservas (rama `desarrollo`, `HEAD` en `91920d9`)
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-23-panel-estados-filtros-animaciones/`

## Resumen

El panel del dueño distingue el estado de cada reserva con color y palabra en la grilla y en el historial, filtra "Todas las Reservas" por estado y por pago e identifica el pago con etiquetas de color, muestra el editor de horarios con un renglón por día, reduce la tabla de "Ingresos por día" a los días con movimientos (con series ocultables), anima "Estadísticas" en cada entrada a la pestaña y cambia de fecha sin saltos. "Mis reservas" usa el mismo color por estado. La jugada pasa de gris a azul y se llama "Jugada". Solo cambió el frontend.

Estado al cierre, según `tasks.md`:

- 107 de 108 casillas marcadas. Sin marcar:
  - **8.4** (usuario: commit del archivo).
- Al archivar se marcaron 5.16 (commit `27d0295`), 7.4 (commit `91920d9`) y 8.1 a 8.3.
- No hubo `verify-report`: la verificación fue la fase 6 de `tasks.md` y los guiones G1 a G13. No se afirma una verificación formal de SDD.
- Las menciones "pendiente" de los tramos de `apply-progress.md` son instantáneas anteriores: `tasks.md` las registra hechas.

## Requisitos fusionados

| Dominio | Modificados | Agregados | Antes | Después |
|---|---|---|---|---|
| `administracion` | ADM-011, ADM-012, ADM-013, ADM-017, ADM-025, ADM-035, ADM-041, ADM-042, ADM-043, ADM-044, ADM-047 y ADM-060 | ADM-063 a ADM-065 | 62 | 65 |
| `reservas` | RES-021 y RES-046 | Ninguno | 48 | 48 |

- **Observaciones de `administracion` corregidas**: la 40 (`verificar:contraste` mide las tarjetas de reserva y las etiquetas de pago en los cinco temas; los fondos con opacidad siguen sin medirse) y la 34 (decía que ADM-047 no nombraba la frase sobre los bloqueos; desde este cambio la incluye en sus escenarios).
- **Nota propia de la delta**: en ADM-065, "este cambio solo agrega" pasó a "solo se suman" en la spec vigente. La delta archivada conserva el texto original.
- **ADM-017**: los escenarios "Rótulo de reembolso obligatorio" y "Rótulo de seña sin reembolsar" se reemplazan por "Devolución obligatoria" y "Devolución a criterio del dueño", según la delta.
- ADM-014 no se modificó: su escenario que espera "Seña sin reembolsar" tras cancelar se cumple con la línea del pago (`apply-progress.md`, T2c).
- La sección "Evidencia" de `administracion` no suma referencias para ADM-063 a ADM-065.

### Puente de formato

`sdd-archive-compose` no acepta el formato del proyecto (`### ID:`, `## AGREGADO`, `## MODIFICADO`) y no se invocó, igual que en los archivos anteriores. Un script de Python fuera del repositorio sustituyó cada bloque modificado por el de la delta e insertó los nuevos después de ADM-062. El texto de los requisitos no pasó por el modelo, salvo la nota de ADM-065.

### Revisión de las specs

Con un script de lectura sobre las specs vigentes, comparadas con `HEAD` y con las deltas:

- 65 y 48 requisitos, sin IDs duplicados ni faltantes, en orden y con finales de línea LF.
- Los 50 y 46 requisitos no modificados son idénticos a `HEAD`.
- Los 15 bloques de `administracion` coinciden con la delta (ADM-065 salvo la frase indicada) y los 2 de `reservas`, sin diferencias.
- Fuera de los requisitos solo cambiaron las observaciones 34 y 40 de `administracion`.

## Commits

Líneas: altas más bajas dentro de `frontend/`.

| Commit | Contenido | Líneas |
|---|---|---|
| `75ba403` | Planificación | |
| `2896f70` | T1a: color y palabra por estado en la grilla | 134 |
| `ea35363` | T1b: editor de horarios con un renglón por día | 89 |
| `7014dd1` | T2: filtros por estado y por pago | 203 |
| `d6c3274` | T2b: mismo color por estado en listas y filtros | 284 |
| `34834d1` | T2c: pago por color en filtros y tarjetas | 260 |
| `869d742` | Tonalidad de los colores de pago | 98 |
| `10bd99a` | T3: tabla reducida y series ocultables | 276 |
| `fc7a8b2` | T4: animaciones de "Estadísticas" | 367 |
| `27d0295` | Animación en cada entrada y T4b (cambio de fecha) | 411 |
| `91920d9` | Documentación | |

`27d0295` supera en 11 líneas el presupuesto de 400 y no se recortó.

Sin commit al terminar el archivo (lo hace el usuario): las dos specs vigentes, `docs/producto/hoja-de-ruta.md` y la carpeta del cambio movida con `git mv`, con `tasks.md` y este informe. La integración en `main` queda para el cierre de la sesión.

## Verificación (estado final)

| Comprobación | Resultado |
|---|---|
| `tsc --noEmit` (backend) | 0 errores |
| Pruebas unitarias (`test:unit`) | 1537 de 1537 |
| `npm test` contra `reservas_prueba` | 2208 de 2208 (97 archivos), sin omitidas |
| `backend/` desde `1a4cead` | Sin cambios |
| Frontend: lint y build | Correctos |
| `verificar:paleta`, `verificar:contraste`, `verificar:temas` | Correctos |
| Guiones G1 a G13 (Chromium) | Hechos, con los límites listados abajo |

La suite del backend se corrió sobre `fc7a8b2`, antes de T4b, que solo toca el frontend. El archivo no volvió a correr pruebas, lint ni build.

Los 13 criterios de éxito de `proposal.md` están marcados; el 11 se amplió con T4b y lo comprobó el guion G13. La CI de `91920d9` terminó en verde.

## Pendientes (no implementados o sin verificar)

1. **Commit del archivo** (8.4).
2. **Sin verificar**: Firefox, lector de pantalla real y teléfono real.
3. **Importes** de siete cifras o más a 360 px, y neto negativo durante el conteo.
4. **Foco sobre un control de la grilla** durante un refresco (`inert`).
5. **Falla al cargar otra fecha**: las tarjetas de resumen de la grilla y del historial muestran los valores del período anterior bajo el título nuevo, con el aviso (ADM-035, comportamiento previo).
6. **Escala de grises**: los cuatro tonos de "Turnos por estado" se parecen; se distinguen por orden y leyenda.
7. **Reembolso del guion G6**: usó una respuesta simulada (la base de prueba no tiene Mercado Pago conectado). El aviso de un reembolso fallido no se comprobó.
8. **Pruebas del frontend** para `calidad-ci` (N.º 23): `filtroEstadoPago.ts`, `tieneMovimientos`, `Contador` y `useConservado`.
9. **Contraste**: el script no mide los estados con el puntero encima, los fondos con opacidad ni el anillo interior de la opción elegida (2,93:1 en la pendiente de "Lino", calculado en T2b).
10. **Editor de horarios**: los selectores miden 35 px de alto y la casilla "Cerrado" 16x16 px; sigue abierto el pendiente de áreas táctiles de `bloqueo-de-turnos`.
11. **Aviso de reembolso**: al quedar fuera de la lista, se ve también mientras la lista carga o falla, hasta que otro reembolso lo reemplace.

## Desvíos del diseño

- **T1a**: el tinte del 8 % se reemplazó por fondos opacos por tema, por decisión del usuario; el icono del titular pasó a 14 px.
- **T2c**: el anillo interior de una opción de pago elegida usa el color del texto; después se quitaron los tokens `-texto` al igualar la tonalidad.
- **T4**: `animationend` deja la fase en "final" y el conteo suma los decimales del valor final. El registro de animaciones ya vistas se quitó después, al animar en cada entrada.
- **T4b**: se agregó el texto "No se pudo cargar la grilla del día.".
- Ampliaciones pedidas durante la aplicación: T2b, T2c, la animación en cada entrada y T4b.

## Trazabilidad de observaciones de Engram

| Artefacto | Observación |
|---|---|
| `sdd/panel-estados-filtros-animaciones/explore` | #289 |
| `sdd/panel-estados-filtros-animaciones/decisiones` | #290 |
| `sdd/panel-estados-filtros-animaciones/proposal` | #291 |
| `sdd/panel-estados-filtros-animaciones/spec` | #292 |
| `sdd/panel-estados-filtros-animaciones/design` | #293 |
| `sdd/panel-estados-filtros-animaciones/tasks` | #294 (espejo desactualizado; vale el archivo) |
| `sdd/panel-estados-filtros-animaciones/apply-progress` | #296 |
| `sdd/panel-estados-filtros-animaciones/verify-report` | No existe |

Se leyeron los archivos de `openspec/` (fuente de verdad); de los espejos solo se vieron las vistas previas de la búsqueda.

## Verificación del movimiento

Copia previa recursiva (`cp -R`) en un directorio temporal, `git mv openspec/changes/panel-estados-filtros-animaciones openspec/changes/archive/2026-12-23-panel-estados-filtros-animaciones` y `diff -r` de la copia contra el destino: salida vacía, código 0. El origen ya no existe. Archivos: `apply-progress.md`, `design.md`, `exploration.md`, `proposal.md`, `specs/administracion/spec.md`, `specs/reservas/spec.md` y `tasks.md`, más este informe (aditivo). Después del movimiento solo se modificó `tasks.md` (casillas 5.16, 7.4 y 8.1 a 8.3).
