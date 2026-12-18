# Informe de archivo: bloqueo-de-turnos (N.º 15)

**Fecha de archivo**: 2026-12-18
**Proyecto**: sistema-de-reservas (rama `desarrollo`, `HEAD` en `67b6cfc` al empezar el archivo)
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-18-bloqueo-de-turnos/`

## Resumen

El dueño bloquea turnos de sus canchas, en lote y con repetición, y los libera, sin que cuenten como reservas. Un bloqueo es una fila de `Booking` con estado `BLOCKED` (`userId` del dueño, `totalPrice` 0, sin pagos, con `nota` de hasta 200 caracteres y `serieId` cuando el pedido tuvo repetición): ocupa el turno por la restricción `bookings_sin_solapamiento` y el bloqueo por cancha, y el jugador y el invitado lo ven ocupado sin la nota (409 al reservarlo). `filtroReservaReal` lo excluye de listados, "Mis reservas", cancelación, link de pago, webhook, topes, métricas, recaudación y ocupación (RES-045). El dueño lo crea desde la "Grilla del Día" con el modo explícito "Bloquear turnos" (clic, Shift+clic, teclado o arrastre con captura de puntero y desplazamiento automático) y una barra flotante con nota, repetición ("No repetir", "Cada semana" o "Todos los días", hasta una fecha o por cantidad) y vista previa que omite lo ocupado, fuera de horario o ya iniciado (nunca se cancela una reserva); lo libera desde la ventana de detalle de la celda "Bloqueado", por turno o "esta y las siguientes de la serie". Tope de 200 turnos y 12 meses por pedido. El editor de horarios informa aparte cuántos bloqueos futuros quedan fuera del nuevo horario (`bloqueosFueraDelHorario`). No hay sección ni listado de bloqueos (decisión del usuario del 2026-12-17).

Estado al cierre, según `tasks.md` (fuente de mayor rango):

- 133 de 133 casillas marcadas, 0 sin marcar (conteo verificado con `rg`). Al archivar quedaban sin marcar las 7 de la fase 14 (14.1 a 14.7), que se ejecutaron y marcaron aquí con su evidencia. La 14.6 se marcó con una salvedad: los pendientes están en este informe, pero NO se tocó el "Próximo paso" de `docs/bitacora.md` por indicación expresa (lo actualiza `/cerrar-sesion`).
- Las casillas de commit del usuario (1.13, 2.9, 3.11, 4.7, 5.6, 8.11, 9.8, 10.8, 11.10, 12.8 y 13.4) y las de verificación 0.10, 8.9 y 10.7 ya estaban marcadas con su evidencia antes de archivar; no se tocaron.
- No hubo `verify-report` (la verificación fue la fase 12 de `tasks.md` y los guiones; no hay artefacto de `sdd-verify`). No se afirma una verificación formal de SDD ni se persistió `verify-report` en Engram.
- `apply-progress.md` (Engram #255, espejo previo al cierre) y las cifras de `tasks.md` anteriores a la fase 12 son instantáneas; los números finales son los de 12.1 y los de "Arreglos finales antes de archivar" de `apply-progress.md`. Los "pendientes" de G5, 0.10, 8.9 y 10.7 de las secciones de T5a2 y T5b de esas instantáneas se cerraron después (ver "Verificación").

## Mapa de commits

Todos del usuario, en `desarrollo`, publicados hasta `67b6cfc`; `main` y `origin/main` siguen en `2899d65` (la integración por fast-forward queda para `/cerrar-sesion`).

| Commit | Contenido |
|---|---|
| `ed049c9` | T1a a T2b: estado `BLOCKED`, dos migraciones, restricción `bookings_bloqueo_coherente`, módulo puro de expansión y clasificación, `filtroReservaReal` en los consumidores, `nota` y `serieId` en la vista del dueño y `bloqueosFueraDelHorario` (un solo commit; `size:exception`) |
| `2e0e31e` | T3a1: DTO del pedido de bloqueo (~430 líneas) |
| `53a973a` | T3a2: vista previa y creación en lote (~1.204 líneas; `size:exception`) |
| `03e46b3` | Arreglo de la prueba del tope de turnos (dependía de la versión de Zod) |
| `75c7a5a` | T3b: liberación por turno y por serie (~553 líneas; `size:exception`) |
| `b012755` | T4: celda "Bloqueado", detalle y liberación (~406 líneas, con dos correcciones de accesibilidad de G1) |
| `5c83375` | T5a1: modo "Bloquear turnos", clic y teclado (~312 líneas) |
| `86a7172` | T5a2: arrastre con captura de puntero y desplazamiento automático (~250 líneas) |
| `91f0ce7` | T5b: barra flotante con nota, repetición y vista previa y aviso del editor (~432 líneas; `size:exception`) |
| `8565079` | Arreglo del ".." al final de los avisos de error (`mensajeDeError.ts`) |
| `00dbe06` | Botones del bloqueo de turnos responsivos en pantallas angostas |
| `3328156` | Documentación: glosario y skills `dominio-reservas` y `prisma-migraciones`, ADR 0003 y reversa manual en operación |
| `ac8d026`, `e172537`, `086585e`, `20737ac`, `c8fd868`, `fc22eeb`, `958bd94`, `2899d65`, `52bfd75`, `4121edd`, `d773907`, `a7d6a7b`, `29b2793`, `91576c4`, `3b64fab`, `dc96cb3`, `67b6cfc`, `0295ddc`, `2684bb9`, `da42d76` | Exploración, propuesta, delta specs, diseño, tareas, registro de avance en `openspec/` y cierres de sesión |

Sin commit al momento de archivar (el usuario los hace):

- Los arreglos finales de `apply-progress.md` ("Arreglos finales antes de archivar"): `bloqueo.service.ts` y `bloqueoRutas.test.ts` (log `[BLOQUEO]` al crear), y `BarraBloqueo.tsx`, `CampoFecha.tsx`, `EditorHorarios.tsx`, `VentanaDialogo.tsx` y `AdminDashboard.tsx` (foco, turno manual sobre `VentanaDialogo` y áreas táctiles), más el `tasks.md` y el `apply-progress.md` de esa tarea.
- Este archivo: las specs vigentes de `reservas`, `administracion` y `canchas`, `docs/producto/hoja-de-ruta.md` y la carpeta movida con `git mv` (renombrados en el índice, sin commit).

Contradicción sin resolver entre fuentes (se registra sin elegir): el pedido de archivo decía que la responsividad de los botones quedaba sin commit; `git log` muestra `00dbe06` (el arreglo de clases de Tailwind) y `67b6cfc` (su registro en `openspec/`) ya commiteados, y `git status` al empezar solo listaba como modificados los archivos de los arreglos finales anteriores. Se tomó `git log` como evidencia. Las ediciones de `AdminDashboard.tsx`, `BarraBloqueo.tsx`, `CampoFecha.tsx` y `VentanaDialogo.tsx` sin commit pueden mezclar ambos juegos de cambios: el usuario debe revisarlas con `git diff` antes de commitear.

CI (según `tasks.md` 12.8, hecha por el usuario): en verde en `3328156` y `8565079` y en todos los commits del cambio desde `dc96cb3`; `migrate deploy` con las dos migraciones corre en la CI. No se volvió a consultar `gh` al archivar. La CI de `4121edd` y `d773907` había fallado por la versión de Zod (local 4.4.3, CI 4.6.7) y la corrigió `03e46b3`.

## Verificación

Estado final (de `tasks.md` 12.1 y de "Arreglos finales antes de archivar" de `apply-progress.md`; las cifras anteriores de `apply-progress` se descartan):

| Comprobación | Resultado |
|---|---|
| `npx.cmd tsc --noEmit` (backend) | Sin errores |
| `npm.cmd run test:unit` (sin base) | 1492 de 1492 (61 archivos) |
| `npm.cmd test` contra `reservas_prueba` con `DATABASE_URL_PRUEBA` | 2080 de 2080 en 92 archivos al cerrar 12.1; 2081 de 2081 en 92 archivos con la prueba nueva del log de creación (cifra reportada por el escritor de los arreglos finales, sin que el archivo la haya corrido de nuevo) |
| `prisma migrate deploy` y semilla sobre `reservas_prueba` | Sin migraciones pendientes (12) |
| Frontend `npm.cmd run lint` y `npm.cmd run build` | Correctos (también tras los arreglos finales y la responsividad) |
| Alcance (12.5) | 44 archivos de `backend/` y `frontend/` de `958bd94` a `HEAD`, diff vacío en lo que no debía tocarse, sin `any` nuevo; `getOccupiedSlots` no se revisó a fondo |
| HTTP real (6.11 y 7.7) | Correctos |
| G1 a G4 (Chromium, `reservas_prueba`, 2026-12-18) | Correctos con salvedades |
| Regresión de G1 a G4 de `tarjetas-grilla-filtro-cancha` (12.3) | Correcta, sin defectos, en escritorio 1400x900 y táctil emulado 375 px |
| G5 (12.2, teléfono real en la misma red) | Correcto en los 8 pasos (arrastre sin desplazar, desplazamiento desde horas y encabezado, autoscroll en dos ejes, barra con teclado virtual y `showPicker()`, lote, detalle y liberación por turno y por serie, jugador e invitado con 409); modelo y navegador del teléfono sin registrar |
| Arreglos finales A1 a A7 (Chromium a 320, 360, 412 y 1400 px) | Correctos; cierran 8.9 y 10.7 |
| Responsividad: sin desborde horizontal ni cortes a 320, 360 y 412 px, barra a ancho completo y botones de 44 px | Correcta tras el arreglo (antes desbordaba 372 y 373 px a 320 y 360 px) |
| Criterios de éxito de `proposal.md` (12.6) | 1 a 12 y 14 cubiertos; los parciales (2 y 7) quedaron cerrados por el G5 y el 13 por la CI en verde; las casillas de `proposal.md` no se tocaron |

## Requisitos

### Agregados (9)

- `reservas`: RES-041 (pedido de bloqueo de turnos), RES-042 (vista previa), RES-043 (creación en lote, omitiendo los ocupados), RES-044 (liberación) y RES-045 (un bloqueo no es una reserva).
- `administracion`: ADM-048 (modo "Bloquear turnos"), ADM-049 (selección de turnos libres en la grilla), ADM-050 (barra flotante) y ADM-051 (detalle del bloqueo y liberación).

### Modificados (14)

- `reservas` (7): RES-007, RES-010, RES-011, RES-013, RES-014, RES-016 y RES-022.
- `administracion` (5 reemplazados completos y 2 con edición manual de una frase): ADM-004, ADM-005, ADM-012, ADM-037 y ADM-047; ADM-008 (frase y escenario "Bloqueos fuera del listado") y ADM-013 (frase).
- `canchas` (2 reemplazados completos y 1 con edición manual de una frase): CAN-006 y CAN-021; CAN-020 (la respuesta del `PUT` también trae `bloqueosFueraDelHorario`).

### Sin cambios de texto, a propósito

RES-001, RES-004, RES-012, RES-015, RES-017, RES-020, RES-021, RES-023, RES-026, RES-031, RES-035, RES-038 y RES-039; ADM-006, ADM-016, ADM-025, ADM-026 a ADM-036, ADM-038 a ADM-046; CAN-005, CAN-016, CAN-017 y CAN-022; dominios `pagos`, `autenticacion` y `negocios`.

### Conteos

| Dominio | Antes | Después | Observaciones |
|---|---|---|---|
| `reservas` | 40 (RES-001 a RES-040) | 45 (RES-001 a RES-045) | 18 a 21 de la delta y 22 nueva (log `[BLOQUEO]` también al crear) |
| `administracion` | 47 (ADM-001 a ADM-047) | 51 (ADM-001 a ADM-051) | 30 a 33 de la delta y 34 nueva (frase extra del aviso del editor) |
| `canchas` | 22 (CAN-001 a CAN-022) | 22 | 16 reescrita y 17 nueva; la 5 sigue vigente |

Además se ampliaron el propósito de `reservas` y de `administracion`, "Fuera de alcance" de los tres dominios (en `canchas` se reemplazó "Bloqueo de turnos (cambio siguiente)") y la evidencia de los tres.

## Fusión (puente de formato)

La composición nativa `sdd-archive-compose` rechaza el formato de encabezados del proyecto (`### RES-NNN:`, `## AGREGADO`, `## MODIFICADO`), así que se usó el puente de formato de los archivos anteriores, sin pasar texto de requisitos por el modelo: un script de Python (fuera del repositorio, ejecutado desde la línea de comandos) sustituyó cada bloque modificado de la spec vigente por el de la delta (de su encabezado `### ID:` al siguiente encabezado `###` o `##`) e insertó los requisitos nuevos antes de "Fuera de alcance". En RES-022 el bloque vigente termina en la sección heredada "Indicaciones para el archivo", que no se tocó. El propósito, las frases de ADM-008, ADM-013 y CAN-020, "Fuera de alcance", las observaciones y la evidencia se editaron con reemplazos exactos de texto tomados de las "Indicaciones para el archivo" de cada delta, más las dos observaciones nuevas (reservas 22 y administracion 34). La evidencia de los requisitos nuevos se cargó a nivel de archivo y no de línea (el frontend no tiene pruebas automáticas y los números de línea cambian con el código).

## Revisión 14.4

Con `rg` y un script de lectura sobre las specs vigentes, comparadas contra `HEAD` y contra las deltas:

- `reservas`: 45 encabezados `### RES-`, del 1 al 45 en orden, sin duplicados ni faltantes. `administracion`: 51, del 1 al 51. `canchas`: 22, del 1 al 22.
- Los requisitos que cambiaron respecto de `HEAD` son exactamente los esperados: en `reservas` RES-007, 010, 011, 013, 014, 016 y 022 (modificados) y RES-041 a RES-045 (nuevos); en `administracion` ADM-004, 005, 008, 012, 013, 037 y 047 (modificados) y ADM-048 a ADM-051 (nuevos); en `canchas` CAN-006, CAN-020 y CAN-021. Ninguno más.
- Cada bloque de las deltas (los 12 de `reservas`, 9 de `administracion` y 2 de `canchas`), con su título, es idéntico al de la spec vigente. ADM-008, ADM-013 y CAN-020 difieren de la delta a propósito (edición manual).
- Sin secciones `## AGREGADO` ni `## MODIFICADO` en las specs vigentes y sin "Indicaciones para el archivo" nuevas: `reservas` conserva las dos heredadas (antes y después, 2) y las otras dos specs no tienen ninguna. Las observaciones nuevas están en "Observaciones", no dentro de requisitos.
- No se rehízo la comprobación, requisito por requisito, de que los escenarios de RES-001, RES-023 y los topes siguen cumpliéndose con un bloqueo presente: la respalda `backend/tests/bloqueoConsumidores.test.ts` y las suites completas de 12.1.

## Hallazgos

1. **La CI usa Zod 4.6.7 y local tenía 4.4.3**: en 4.6.7 un arreglo con el tope superado no informa los errores de sus elementos, y una prueba de T3a1 dependía de eso (la CI falló en `4121edd` y `d773907`; `03e46b3` debilitó la aserción para exigir solo el tope).
2. **`npm ci` falla con `EPERM`** si VS Code tiene abierta la DLL del motor de Prisma y deja `node_modules` a medias; tras `npm ci` hay que correr `npx prisma generate` (no ejecuta los scripts de instalación).
3. **Con solo `DATABASE_URL`, `npm test` da pasadas y omitidas y parece verde sin serlo**: las pruebas con base solo corren con `DATABASE_URL_PRUEBA`.
4. **Los tramos con pruebas con base pesan de 3 a 5 veces lo estimado** (T3a2 midió ~1.204 líneas); `size:exception` aceptada en T1a a T2a (un solo commit), T3a1, T3a2, T3b y T5b.
5. **El modo de arrastre en el teléfono choca con el scroll táctil**: por eso el modo es explícito y las celdas "Libre" llevan `touch-action: none` solo dentro del modo.
6. **La base de desarrollo (5433) no tenía las dos migraciones** de T1a y las estadísticas del panel fallaban hasta correr `prisma migrate deploy` (hecho el 2026-12-18); `VITE_API_URL` debe terminar en `/api/v1`.
7. **El modal de turno manual** abierto dentro del modo no se cerraba con `Esc` ni salía del modo; en los arreglos finales pasó a `VentanaDialogo` y abrirlo sale primero del modo.
8. **Responsividad:** la fila de botones de la grilla, sin `flex-wrap`, desbordaba la página a 320 y 360 px con el modo activo y dejaba la barra fija cortada 52 px; se arregló con 9 líneas de clases de Tailwind en 4 archivos.
9. **Context7** no indexa Prisma 5.22: las tareas 0.4 y 0.5 quedaron con el respaldo de precedentes y pruebas, y la 0.9 (`showPicker()`) se aplicó sin consulta previa y quedó respaldada por G3 y G5. `inert` tipado y la regla `react-hooks/purity` sí se confirmaron.
10. **Comportamiento especificado, no pendiente:** `Esc` con una selección solo la cancela (la segunda pulsación sale del modo, ADM-049) y `Esc` no actúa con un diálogo abierto.
11. **Las omisiones de revisión de Gentle AI** (trabajo SDD: el gancho de cierre la ofreció en cada turno y no se lanzó) no consta que hayan tenido revisión aprobada para el código de este cambio; cada tramo se verificó con TDD estricto en el backend, la suite completa contra la base descartable, HTTP real y guiones en el navegador.
12. Las pruebas del backend con Prisma real solo se corrieron contra la base descartable `reservas_prueba` (nunca la de desarrollo).

## No verificado

- Firefox (no instalado), un lector de pantalla real y `showModal()` en móviles.
- `showPicker()` abriendo el selector visual de fecha (en Chromium se comprobó que la llamada no falla; en el teléfono real el usuario ejecutó el paso y salió bien, sin detallar modelo ni navegador).
- Contraste medido de los chips y de `COMPLETED`, `prefers-reduced-motion` y cancelar turno con confirmación (la regresión de 12.3 no los cubrió).
- Autoscroll en dos ejes con 12 canchas en un teléfono (en Chromium se probó con eventos sintéticos).
- `Reintentar` de la vista previa fallida (se probó por desvío de la red; la confirmación no tiene reintento) y el 400 de 12 meses al confirmar (solo se vio en la vista previa).
- Context7 para Prisma 5.22 (sin documentación).
- La CI no se consultó de nuevo al archivar (la última corrida verde registrada es la de `8565079`/`3328156`); la del arreglo de la responsividad y la de los arreglos finales sin commit no existen aún.

## Pendientes (no implementados)

1. **Pruebas automáticas del frontend** para `calidad-ci` (N.º 18): `utils/seleccionGrilla.ts` (incluidos `textoDeOmitido` y los textos de la barra), `utils/grillaDelDia.ts`, el hook `useArrastreSeleccion`, el aviso del editor (`textoDelAviso`), además de los de `horarios-por-cancha` (`utils/horarios.ts`, `validarSemana`).
2. **Firefox, lector de pantalla real y `showModal()`/`showPicker()` en móviles** (modo, barra y `<dialog>`): verificarlos.
3. **Rejilla con `tabindex` itinerante y flechas** si `Tab` resulta impráctico en el modo (D18).
4. **Sin listado de bloqueos** (observación 30 de `administracion`): un día por vez, con el ícono de serie y la cantidad liberada como única vista general.
5. **Pasar el modal de "Editar Cancha" a `VentanaDialogo`** (el de turno manual ya pasó en los arreglos finales); su X mide 20x20 px y "Guardar Cambios" es angosto a 320 px.
6. **Áreas táctiles menores a 40 px:** selects de hora y duración del editor de horarios (66x35 px), checkbox "Cerrado" (16x16 px), botón del calendario de `CampoFecha` (36x34 px; el campo mide 34), botón de cerrar de `VentanaDialogo` (28x28 px), select de repetición (35 px) y radios de fin de repetición (13x13 px).
7. **La barra con repetición ocupa 480 de 640 px de alto a 320 px** (usable, con scroll interno) y el editor de horarios queda abierto tras guardar (comportamiento previo, sin comparar con el diseño).
8. **El título "Panel Administrativo" desborda la página con el texto al 150 %** (ajeno a este cambio).
9. **Aviso del editor de horarios:** un bloqueo desalineado (por ejemplo, de 90 minutos sobre una grilla de 60) cuenta como "fuera del nuevo horario" aunque la ventana lo cubra; la frase extra agregada en los arreglos finales lo explica (observación 34 de `administracion`), pero conviene revisar el texto.
10. **El foco al salir del modo desde una celda** vuelve al botón "Bloquear turnos" (arreglado en los arreglos finales); verificar con lector de pantalla.
11. **Una selección de rectángulo a 375 px dio 29 turnos en lugar de 220** en un primer intento tras recargar (G4): sin reproducir, parece un artefacto del script del guion; sin confirmar.
12. **Un bloqueo que cruza la medianoche no se ve "En curso" en la grilla del día siguiente** (observación 31 de `administracion`, igual a la 26).
13. **`getOccupiedSlots` y `GET /negocios/:slug/bookings/availability`** quedaron sin consumidores (candidatos a borrar en otro cambio).
14. **Revisión de Gentle AI:** ningún tramo la tuvo; decidir si se hace una revisión acumulada o se acepta (el rango acumulado falla con `lens_context_budget_exceeded`).
15. **Heredados abiertos de `horarios-por-cancha`** (17 en su `archive-report.md`) que siguen abiertos: `role="alert"` y `aria-*` en los errores por día del editor, el día cerrado que vuelve a 08:00 a 23:00 al destildar "Cerrado", el cierre `00:00` en la grilla y en la pantalla del jugador, `@db.Time` con otras zonas del proceso, el rótulo "de HH:MM a HH:MM hs" del modal de `BookingsPage`, la reversa manual de `court_schedules` a ubicar en `despliegue`, y precios por franja, feriados y excepciones por fecha.
16. **Heredados abiertos de `tarjetas-grilla-filtro-cancha`** (en su `archive-report.md`): estadísticas por cancha (`/admin/metrics` y `/admin/recaudacion` con `courtId`), la tarjeta "Reservas canceladas" que mostró `...` en el teléfono, el sticky en dos ejes y el `<dialog>` en Firefox y con lector de pantalla, el contraste de la insignia "Invitado" y de los iconos de acción, y pruebas del frontend (`consultaDelFiltro`, `resumenDeCobro`).
17. **Defecto cosmético del ".." al final de los mensajes del servidor:** corregido en `8565079` para los avisos de error del frontend; el 400 del servidor ya trae su punto, así que no queda pendiente salvo regresiones.
18. **Integrar `desarrollo` en `main`** por fast-forward (`/cerrar-sesion`) con las verificaciones de cierre, y commitear los arreglos finales y este archivo.
19. **Bitácora:** el "Próximo paso" de `docs/bitacora.md` no se actualizó (indicación expresa); `/cerrar-sesion` debe reflejar estos pendientes, el N.º 15 archivado y el estado de integración.

## Riesgos y desvíos del archivo

- `sdd-archive-compose` no se usó (formato del proyecto rechazado); la fusión fue por script y revisión 14.4, no por la composición nativa.
- La evidencia de los requisitos nuevos está a nivel de archivo, no de línea.
- `git mv` dejó los renombrados en el índice (sin commit); las ediciones de `openspec/specs/{reservas,administracion,canchas}/spec.md`, `docs/producto/hoja-de-ruta.md` y el `tasks.md` archivado quedan sin stage. `tasks.md` y `apply-progress.md` ya tenían ediciones sin commit de los arreglos finales antes de moverse y se movieron con ellas.
- `tasks.md` archivado: la tabla "Resumen de tareas" (0 de 133, de la planificación) se reemplazó por el recuento final (133 de 133) y se marcaron 14.1 a 14.7 con su evidencia, por pedido de la tarea 14.7; no se reescribieron otras casillas ni `apply-progress.md`.
- Las observaciones 22 de `reservas` y 34 de `administracion` no estaban en las deltas: se agregaron al archivar para reflejar lo hecho en los arreglos finales (log de creación y frase extra del aviso del editor). Las deltas archivadas no las mencionan.
- No se integró `main`, no se commiteó ni se publicó nada, no se tocó código de `backend/` ni de `frontend/` ni `docs/bitacora.md`.

## Trazabilidad de observaciones de Engram

| Artefacto | Observación |
|---|---|
| `sdd/bloqueo-de-turnos/explore` | #248 |
| `sdd/bloqueo-de-turnos/proposal` | #249 |
| `sdd/bloqueo-de-turnos/spec` | #250 |
| `sdd/bloqueo-de-turnos/design` | #252 |
| `sdd/bloqueo-de-turnos/tasks` | #253 (espejo de la planificación; actualizado al archivar con el estado final, ver abajo) |
| `sdd/bloqueo-de-turnos/apply-progress` | #255 (espejo de T5b; actualizado al archivar con el estado final, ver abajo) |
| `sdd/bloqueo-de-turnos/verify-report` | No existe |
| `sdd/bloqueo-de-turnos/archive-report` | Este informe |

## Verificación del movimiento

`git mv openspec/changes/bloqueo-de-turnos openspec/changes/archive/2026-12-18-bloqueo-de-turnos`, con una copia previa recursiva (`cp -R`) en un directorio temporal. `diff -r` de la copia contra el destino: salida vacía, código 0. El origen ya no existe. Archivos: `apply-progress.md`, `design.md`, `exploration.md`, `proposal.md`, `specs/administracion/spec.md`, `specs/canchas/spec.md`, `specs/reservas/spec.md` y `tasks.md`, más este informe (aditivo). Después del movimiento solo `tasks.md` se modificó (casillas 14.1 a 14.7 con su evidencia y el resumen final), por pedido de la tarea 14.7.
