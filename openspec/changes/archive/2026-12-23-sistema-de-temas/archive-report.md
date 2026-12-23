# Informe de archivo: sistema-de-temas (N.º 17)

**Fecha de archivo**: 2026-12-23
**Proyecto**: sistema-de-reservas (rama `desarrollo`, `HEAD` en `210ef2d`)
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-23-sistema-de-temas/`

## Resumen

La aplicación tiene cinco temas ("Oscuro", "Claro", "Lino", "Bosque suave" y "Cacao") y un estilo sobrio común. El tema lo elige el dueño para su negocio (columna `negocios.tema`, `oscuro` por defecto; `PATCH /api/v1/admin/tema`; sección "Tema" en la pestaña "Canchas") y lo ven todas las personas en las páginas de ese negocio. Las pantallas sin negocio quedan en "Oscuro" y los clientes no tienen selector. El navegador guarda una caché del tema para pintar antes de que responda la API. Los estados pasan a palabra con línea fina, con radios de 6 y 8 px y sin sombras marcadas.

Estado al cierre, según `tasks.md`:

- 102 de 103 casillas marcadas. Sin marcar: **13.4** (usuario: commit de documentación), que sigue pendiente.
- Las casillas 14.1 a 14.4 se marcaron al archivar, con su evidencia.
- No hubo `verify-report`: la verificación fue la fase 12 de `tasks.md` y los guiones G0 a G7. No se afirma una verificación formal de SDD.
- Las filas "pendiente" y "parcial" de la tabla de estado de `apply-progress.md` (0.3 a 0.5, cierres de tramo y commits) son instantáneas anteriores: `tasks.md` las registra hechas.

## Requisitos fusionados

| Dominio | Modificados | Agregados | Antes | Después | Observaciones nuevas |
|---|---|---|---|---|---|
| `administracion` | ADM-013, ADM-034, ADM-042 y ADM-052 | ADM-059 a ADM-062 | 58 | 62 | 38 a 40 |
| `negocios` | NEG-001, NEG-006 y NEG-007 | NEG-034 | 33 | 34 | Ninguna |
| `reservas` | RES-021 | Ninguno | 48 | 48 | Ninguna |

También se ajustaron el propósito y la evidencia de los tres dominios y "Fuera de alcance" de `administracion` y `negocios`, que decían que los colores quedaban fuera. El propósito de `administracion` recoge las definiciones de "páginas de un negocio", "pantallas sin negocio" y "caché del tema" que estaban en la introducción de la delta. ADM-056 y ADM-057 no se tocaron.

**Aclaración agregada al archivar**: ADM-060 (spec vigente) suma la frase "El deporte de la cancha en la página de turnos no es un estado: se muestra como texto simple y tenue, sin fondo ni línea." Fue una recomendación del orquestador y el usuario pidió continuar sin objetarla. La delta archivada no la incluye.

### Puente de formato

`sdd-archive-compose` no acepta el formato del proyecto (`### ID:`, `## AGREGADO`, `## MODIFICADO`) y no se invocó, igual que en los archivos anteriores. Un script de Python fuera del repositorio sustituyó cada bloque modificado por el de la delta, insertó los nuevos antes de "Fuera de alcance" en orden de ID y agregó la frase de ADM-060. El texto de los requisitos no pasó por el modelo. Las secciones "Indicaciones para el archivo" de las deltas no se copiaron.

### Revisión de las specs

Con un script de lectura sobre las specs vigentes, comparadas con `HEAD` y con las deltas:

- 62, 34 y 48 requisitos, sin IDs duplicados ni saltos, y en orden.
- Los 54, 30 y 47 requisitos no modificados son idénticos byte por byte a `HEAD`.
- Los 8, 4 y 1 bloques de las deltas coinciden con los de las specs vigentes (salvo la frase de ADM-060).
- Sin secciones `## AGREGADO` ni `## MODIFICADO`. `reservas` conserva sus dos "Indicaciones para el archivo" heredadas (antes 2, después 2).

## Commits

| Commit | Contenido | Líneas |
|---|---|---|
| `a2c5408` | Planificación inicial | |
| `b7a71fc` | T1: tokens, armazón e ingreso | 265 |
| `a1d714c` | Replanificación: tema por negocio | |
| `96bf2ea` | T2: turnos, "Mis reservas" e invitado | 260 |
| `2de1ef3` | T3a: panel del dueño | 309 |
| `6cf786a` | T3b: celdas y detalles de la grilla | 169 |
| `7319977` | T4: secciones y estadísticas | 341 |
| `e6308bd` | T5a: cinco paletas y verificación de contraste | 284 |
| `c7637fe` | TB1: tema en el modelo y en las dos vistas | 277 |
| `a02dbfa` | TB2: `PATCH /api/v1/admin/tema` | 299 |
| `660f436` | T5b1: tema por pantalla, caché y script del `<head>` | 582 (`size:exception`) |
| `dc5c129` | T5b2: sección "Tema" del panel | 173 |
| `210ef2d` | T6: estilo sobrio | 145 |

Sin commit al terminar el archivo (lo hace el usuario): la documentación de la fase 13 (`dominio-reservas`, `prisma-migraciones`, glosario y `despliegue.md`), las tres specs vigentes, `docs/producto/hoja-de-ruta.md` y la carpeta del cambio movida con `git mv`, con `tasks.md`, `apply-progress.md` y este informe. La integración en `main` queda para el cierre de la sesión.

## Verificación (estado final)

Según "Cierre de la verificación" de `apply-progress.md` y las tareas 12.1 a 12.5, sobre `210ef2d`:

| Comprobación | Resultado |
|---|---|
| `tsc --noEmit` (backend) | Sin errores |
| Pruebas unitarias (sin base) | 1537 de 1537 (62 archivos) |
| `npm test` contra `reservas_prueba` | 2208 de 2208 (97 archivos), sin omitidas |
| Frontend: lint, build, `verificar:paleta`, `verificar:contraste`, `verificar:temas` | Correctos (paleta en 0) |
| Guiones G0 a G7 (Chromium) | Correctos; la regresión 12.2 sin defectos |
| Migración `20261222155720_tema_negocio` | Aplicada en las dos bases |
| CI | En verde en `210ef2d` (tarea 12.5) |
| Criterios de éxito de `proposal.md` | 13 de 13; el de contraste "en lo medido" y el de fotogramas solo en Chromium |

El archivo no volvió a correr pruebas, lint ni build.

## Desvíos del diseño

- **D3**: `texto-suave` cambió en Bosque suave (`#abb8b0`) y Cacao (`#bfb3a6`) para llegar a 4,5:1 sobre fondos con opacidad.
- **D9 y D10**: se pasaron a línea y palabra insignias que D9 no enumeraba (pagos, "Inactiva", "Conectado", "No conectado" y "Vigente"); se quitaron además `rounded-control` y el relleno horizontal; el paso del puntero de "WhatsApp" usa `bg-acento/10` y la nota de la celda bloqueada `text-texto`.
- **Deporte de la cancha**: texto simple y tenue (ver la aclaración de ADM-060).
- **Decisiones de T4 sin respaldo literal en el diseño**: aviso "No se pudo verificar la conexión" en `neutro`, icono de tarjeta con `rounded-control` y marcador de carga en `bg-borde-fuerte`.
- **D22**: `temaVigente` no se consume en `SeccionTema`; el `legend` "Tema" es solo para lectores de pantalla y "Política de cobro" se envolvió con `mb-10`.
- **D5**: el script del `<head>` tiene guardas extra para coincidir con `leerCacheTemas`; `EstadoNegocioDelDueno` se importa de `utils/negocioActual.ts`.
- **Fuera del diseño**: se corrigió que la aplicación quedara en blanco con `localStorage` bloqueado (lectura y borrado en `api/sesion.ts`); borde de error opaco en `SeccionDatosNegocio` y `EditorHorarios`, y horas libres de `BookingsPage` con `bg-acento/5` y `border-borde-fuerte`.

## Pendientes (no implementados)

1. **Commit de documentación** (tarea 13.4).
2. **Sin verificar**: Firefox, lector de pantalla real, controles nativos en móviles (incluidos los desplegables del calendario y del `select`), arrastre táctil real, sesión vencida que no pasó por `limpiarSesion`, navegación entre negocios medida por fotogramas y la disposición de T6 a 320 y 412 px. Tampoco se repitieron el desplazamiento automático con 12 canchas, el tope de 12 meses ni el 409 del jugador sobre un bloqueo (lo cubren las pruebas), ni el menú del dueño y del `SUPER_ADMIN` en ejecución.
3. **Inicio de sesión con el almacenamiento bloqueado**: `guardarSesion` (`frontend/src/api/sesion.ts`) lanza si `localStorage` está bloqueado y no se puede iniciar sesión.
4. **Guardado cruzado**: si se guarda el nombre o la dirección mientras el `PATCH` del tema está en vuelo, la barra muestra el nombre anterior hasta recargar (observación 39 de `administracion`).
5. **Contraste**: `verificar:contraste` no mide fondos de token con opacidad y su lista de temas no la compara `verificar:temas`. El borde `acento/30` de los botones de turno es tenue.
6. **Controles con el azul del navegador** (comprobado en el código al archivar): los dos radios de `BarraBloqueo.tsx` no tienen `accent-*`, y el checkbox "Cancha Techada (Indoor)" de `FormularioCancha` tampoco (`tasks.md` y `apply-progress.md` lo llaman "Activa").
7. **Modales** (comprobado en el código al archivar): el de `BookingsPage` no atrapa el foco y el de "Editar Cancha" no cierra con `Esc`; ninguno usa `VentanaDialogo`.
8. **Radios sin token**: el checkbox de `FormularioCancha`, el resumen de la tabla y el marcador de carga siguen en 4 px.
9. **Caché con dos pestañas**: la última que escribe pisa las entradas de la otra (observación 38 de `administracion`).
10. **Borrar el worktree `base-temas`** (`Sistema-de-Reservas-worktrees/base-temas`, en `1db0059`). `git worktree list` muestra además uno llamado `revision`, ajeno a este cambio. Hecho el 2026-12-23: `base-temas` borrado.
11. **Pruebas del frontend** para `calidad-ci` (N.º 23): `utils/tema.ts`, `NegocioContext`, `SeccionTema` y `estilosEstado.ts`.
12. **Desfases en la hoja de ruta**: el N.º 18, el N.º 20 y la sección "Mejoras de interfaz, cuenta y canchas" siguen hablando de tres temas y de la preferencia de tema por persona (decisión abierta 3, ya resuelta por este cambio).
13. **Reversa manual de la columna** documentada en `despliegue.md` y no ejecutada. Una CSP futura debe permitir el script en línea del `<head>`.
14. **Sin verificar contra la versión exacta**: Context7 no indexa Tailwind 4.3.3, React 19 ni Prisma 5.22; lo respaldan el build y las pruebas.

## Trazabilidad de observaciones de Engram

| Artefacto | Observación |
|---|---|
| `sdd/sistema-de-temas/explore` | #273 |
| `sdd/sistema-de-temas/proposal` | #274 |
| `sdd/sistema-de-temas/spec` | #275 |
| `sdd/sistema-de-temas/design` | #276 |
| `sdd/sistema-de-temas/tasks` | #277 (espejo desactualizado; vale el archivo) |
| `sdd/sistema-de-temas/apply-progress` | #280 |
| Verificaciones de TB2, T5b1, T5b2 y T6 | #283 a #286 |
| `sdd/sistema-de-temas/verify-report` | No existe |

Se leyeron los archivos de `openspec/` (fuente de verdad); de los espejos solo se vieron las vistas previas de la búsqueda.

## Verificación del movimiento

Copia previa recursiva (`cp -R`) en un directorio temporal, `git mv openspec/changes/sistema-de-temas openspec/changes/archive/2026-12-23-sistema-de-temas` y `diff -r` de la copia contra el destino: salida vacía, código 0. El origen ya no existe. Archivos: `apply-progress.md`, `design.md`, `exploration.md`, `muestra-temas.html`, `proposal.md`, `specs/administracion/spec.md`, `specs/negocios/spec.md`, `specs/reservas/spec.md` y `tasks.md`, más este informe (aditivo). Después del movimiento solo se modificó `tasks.md` (casillas 14.1 a 14.4).
