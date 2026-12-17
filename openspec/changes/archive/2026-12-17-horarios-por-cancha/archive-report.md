# Informe de archivo: horarios-por-cancha (N.º 14)

**Fecha de archivo**: 2026-12-17
**Proyecto**: sistema-de-reservas (rama `desarrollo`, árbol limpio en `a400374` al empezar el archivo)
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-17-horarios-por-cancha/`

## Resumen

Cada cancha tiene un horario por día de la semana (apertura, cierre y duración del turno, en múltiplos de 15 minutos, con días cerrados y cierre pasada la medianoche) que el dueño edita desde el panel. Un módulo único (`backend/src/modules/courts/horarios.ts`, con copia mínima en `frontend/src/utils/horarios.ts`) resuelve el horario aplicable a un turno; lo usan la disponibilidad pública (CAN-005), la validación de toda reserva de jugador, invitado y dueño (RES-004, 400 "El turno está fuera del horario de la cancha."), la capacidad ofrecida del tablero en minutos (ADM-038) y el aviso de reservas futuras fuera del horario (CAN-021). `PUT /admin/courts/:id/horarios` reemplaza los 7 días en una transacción y `GET /admin/complexes` trae `schedules`. En el frontend, la grilla del día arma sus filas por la unión de los turnos de las canchas y de las reservas (celdas "En curso" y "Fuera de horario", filas de alto fijo), el turno manual y `BookingsPage` usan los turnos reales con su `endTime`, y la pestaña "Canchas" ofrece el editor de horarios. Una cancha sin horario cargado se comporta como antes (08:00 a 23:00, turnos de 60 minutos).

Estado al cierre, según `tasks.md` (fuente de mayor rango):

- Tareas de aplicación y verificación (fases 0 a 10): todas hechas. Las casillas de los commits del usuario (3.9, 4.14, 5.11, 6.10, 7.6, 8.7, 9.7 y 10.4) estaban sin marcar y se marcaron al archivar con la evidencia de `git log ddebffe..HEAD` y de `gh run list` (ver "Mapa de commits"). Las de la fase 6 a 9 que ya estaban marcadas (6.1 a 6.9, 7.1 a 7.5, 8.1 a 8.6 y 9.1 a 9.6) no se tocaron.
- Tareas de archivo (fase 11): 11.1 a 11.7 ejecutadas en este archivo. En total, 97 de 97 casillas marcadas (conteo verificado con `rg`); ninguna quedó sin marcar.
- No hubo `verify-report` (la verificación fue la fase 9 de `tasks.md` y los guiones G1 a G4; no hay artefacto de `sdd-verify`). No se persistió `verify-report` en Engram.
- Las cifras de `apply-progress.md` (observación de Engram #245, espejo previo al cierre) y de `tasks.md` anteriores a la fase 9 se tratan como instantáneas; los números finales son los de 9.1.

## Mapa de commits

Todos del usuario, en `desarrollo`, publicados (`desarrollo` y `origin/desarrollo` en `a400374`; `main` y `origin/main` siguen en `ff3bde4`: la integración por fast-forward queda para `/cerrar-sesion`).

| Commit | Contenido |
|---|---|
| `3ddcde5`, `8c699ab` | Propuesta, delta specs, diseño (D1 a D18) y 97 tareas (2026-12-15) |
| `3da2ea3` | T1a: módulo puro `horarios.ts` (460 líneas, excepción de tamaño aceptada) |
| `343b7da` | T1b1: horas de las pruebas viejas dentro del defecto (48 líneas) |
| `57bce5c` | T1b2: paso "dentro del horario" de `validarTurnoReservable` (411 líneas) |
| `be9b96d`, `6b8c456` | T2a1: turnos de la disponibilidad; T2a2: capacidad en minutos con el cruce de la medianoche (404 líneas) |
| `4d4d0d2`, `f24cf0f` | T2b1: `validarSemana` y DTO (413 líneas); T2b2: `PUT` de horarios, aviso y `schedules` (570 líneas) |
| `07e46d4` | T3: grilla del dueño y turno manual (361 líneas) |
| `d5e691f` | T4: `BookingsPage` con los turnos reales (130 líneas) |
| `211452b` | T5: editor de horarios (441 líneas, excepción aceptada) |
| `d037754`, `1113678`, `79696c2`, `d735248`, `a9051ee`, `6138ed3`, `e378031`, `d6c606a`, `8921745`, `2370ad7` | Registro de avance y de los guiones G1 a G4 en `tasks.md` y `apply-progress.md` |
| `a400374` | Documentación: glosario y skill `dominio-reservas` (10.4) |

CI (`gh run list --branch desarrollo`, 2026-12-17): en verde `a400374` (corrida 50091389043), `8921745`, `d6c606a`, `e378031`, `6138ed3`, `211452b`, `d735248`, `79696c2`, `1113678`, `d037754`, `ff3bde4`, `f24cf0f`, `4d4d0d2`, `6b8c456`, `be9b96d`, `57bce5c`, `343b7da` y `3da2ea3`. `2370ad7` y `a9051ee` figuran `cancelled` (reemplazadas por el push siguiente, `a400374` y `211452b`). `07e46d4` y `d5e691f` no tienen corrida propia en la lista.

## Verificación

Estado final (sobre `e378031`, de `tasks.md` 9.1; no se copian cifras anteriores de `apply-progress.md`):

| Comprobación | Resultado |
|---|---|
| `npx.cmd tsc --noEmit` (backend) | Sin errores |
| `npm.cmd run test:unit` (sin base) | 1381 de 1381 (58 archivos) |
| `npm.cmd test` contra `reservas_prueba` con `DATABASE_URL_PRUEBA` | 1874 de 1874 (85 archivos; sin esa variable corre 1409 y omite 465) |
| Frontend `npm.cmd run lint` y `npm.cmd run build` | Correctos |
| Fuera de alcance intacto, sin `any` nuevo (9.4) | Correcto |
| G1 a G4 (Chromium, `reservas_prueba`, 2026-12-17) | Correctos; un defecto cosmético (G3) y un matiz (G4: el "100 %" solo vale para la franja de madrugada; la cancha de prueba quedó en 33,3 %) |
| Criterios de éxito de `proposal.md` (9.5) | Los 13 cumplidos con evidencia; las casillas de `proposal.md` no se tocaron |

No hay `sdd-verify` ni `verify-report`: no se afirma una verificación formal de SDD. El frontend no tiene pruebas automáticas; su verificación es lint, build y los guiones.

## Requisitos

### Agregados (5)

- `canchas`: CAN-020 (edición del horario de una cancha), CAN-021 (aviso de reservas futuras fuera del nuevo horario) y CAN-022 (horario aplicable a un turno).
- `administracion`: ADM-046 (horario de cada cancha en el listado del panel) y ADM-047 (editor de horarios de la pestaña "Canchas").

### Modificados (5)

CAN-005 (generación de turnos de la disponibilidad), RES-004 (validación de turno reservable), RES-020 (grilla de reserva del jugador), ADM-012 (grilla del día del panel) y ADM-038 (capacidad ofrecida por cancha).

### Sin cambios

CAN-006, CAN-016, CAN-017, RES-005, RES-012, RES-013, RES-016, RES-022, RES-023, ADM-001, ADM-008, ADM-013, ADM-016, ADM-025, ADM-037, ADM-039 a ADM-045; dominios `pagos`, `autenticacion` y `negocios`.

### Conteos

- `canchas`: 19 a 22 requisitos (CAN-001 a CAN-022). Observaciones: 2 a 6 actualizadas (3, 4 y 6 resueltas) y 14 a 16 nuevas.
- `administracion`: 45 a 47 requisitos (ADM-001 a ADM-047). Observaciones: 14 resuelta, 20 reescrita, 21 aclarada y 26 a 29 nuevas.
- `reservas`: 40 requisitos, sin cambio de cantidad (solo RES-004 y RES-020 reemplazados). Observaciones: 5, 7 y 15 actualizadas (7 y 15 resueltas) y 17 nueva.

## Fusión (puente de formato)

La composición nativa `sdd-archive-compose` rechaza el formato de encabezados del proyecto (`### CAN-NNN:`, `## AGREGADO`, `## MODIFICADO`), así que se usó el puente de formato de `edicion-canchas`, `politica-cobro`, `panel-dueno-recaudacion` y `tarjetas-grilla-filtro-cancha`, sin pasar texto de requisitos por el modelo: un script de Python (fuera del repositorio, ejecutado desde la línea de comandos) sustituyó cada bloque por rangos de líneas de la delta, con aserciones previas de que cada rango empezaba en el encabezado esperado, y insertó los requisitos nuevos antes de "Fuera de alcance". El propósito, las viñetas de "Fuera de alcance", las observaciones y la evidencia se editaron a mano con texto de las "Indicaciones para el archivo" de cada delta; las referencias de evidencia se cargaron con números de línea del código vigente al archivar y, para el frontend sin pruebas, a nivel de archivo.

## Revisión 11.5

Con `rg` y un script de lectura sobre las specs vigentes (resultado idéntico a `HEAD` para todo lo no tocado):

- `canchas`: 22 encabezados `### CAN-`, del 1 al 22 en orden, sin duplicados ni faltantes. `administracion`: 47, del 1 al 47. `reservas`: 40, sin cambios de cantidad.
- Cada bloque de los 10 requisitos de las deltas (CAN-005, CAN-020 a CAN-022, RES-004, RES-020, ADM-012, ADM-038, ADM-046 y ADM-047) es idéntico, incluido el título, al de la delta.
- Los requisitos que cambiaron respecto de `HEAD` son exactamente esos diez (CAN-005, RES-004, RES-020, ADM-012 y ADM-038 modificados; los cinco restantes, agregados); ninguno más.
- Sin secciones `## AGREGADO` ni `## MODIFICADO` en las specs vigentes y sin "Indicaciones para el archivo" nuevas. Las dos "Indicaciones para el archivo" de `reservas` (líneas 1073 y 1647) son heredadas y ya figuraban en `HEAD`; la lista numerada dentro de ADM-041 también ya existía y es contenido del requisito. Las observaciones nuevas están en "Observaciones", no dentro de requisitos.
- No se rehízo la comprobación de 11.2 de que los escenarios con horas de turno de RES-005, RES-013, RES-016, RES-022 y RES-023 siguen cumpliendo la regla de horario; la respalda solo el ajuste de pruebas de T1b1 (2.1 a 2.5) y las suites completas de 9.1.

## Hallazgos

1. **La decisión inicial "cierre máximo 23:59" chocaba con "múltiplos de 15 minutos"** (el último cierre posible era 23:45): se resolvió con el cruce de la medianoche (cierre menor que la apertura cierra al día siguiente; `00:00` equivale a las 24:00).
2. **Diseño y specs se escribieron en paralelo** y necesitaron una pasada de alineación que corrigió dos requisitos no implementables tal como estaban (orden de validación de RES-004 y mensajes de error del editor, que el 400 trae en `errors[]`).
3. **Recuento de pruebas viejas a ajustar:** 8 lugares en 3 archivos (no ~68 en 21), más un test de concurrencia que la validación rompió (3.6).
4. **Tamaño de los tramos:** T1a (460), T1b2 (411), T2a2 (404), T2b1 (413), T2b2 (570) y T5 (441) pasaron de 400 líneas, casi todo pruebas; excepciones aceptadas por el usuario. Un agente de apply midió el tamaño recién al final (T2b2).
5. **Context7:** no indexa Prisma 5.22 (devolvió la actual), así que `@db.Time` se verificó en ejecución (sin corrimiento, también con `TZ=America/Argentina/Buenos_Aires`). Zod 4.4: el `superRefine` del objeto corre tras un fallo de `regex` o `refine` y no tras un error de tipo.
6. **Una reserva desalineada cargada por SQL** no marca ocupado el turno de madrugada contiguo (CAN-006: la disponibilidad solo mira reservas que empiezan ese día); por la API siempre quedan alineadas.
7. **Defecto cosmético de G3 (sin corregir):** el aviso general de un 400 del editor termina con ".." porque `frontend/src/utils/mensajeDeError.ts:27` agrega "." a mensajes que ya lo traen (helper compartido preexistente).
8. **Las omisiones de revisión de Gentle AI** no se podían registrar con archivos nuevos sin trackear (`invalid_request`) ni si el usuario commiteaba antes de responder (`stale_target_identity`); no consta una revisión de Gentle AI aprobada para el código de este cambio (ver la bitácora).
9. **Estado de los espejos previos:** `tasks.md` (#244) y `apply-progress` (#245) se actualizaron en Engram al archivar (ver trazabilidad); los espejos anteriores decían 69 de 97 tareas.

## No verificado

- Firefox (no instalado): ningún guion se corrió allí (el `<select>` del editor y la grilla con muchas filas).
- `@db.Time` con la zona del proceso: probado en UTC y con `TZ=America/Argentina/Buenos_Aires` (resultado idéntico), no con otras zonas (por ejemplo, UTC con offset positivo); sin documentación de Prisma 5.22 en Context7.
- `superRefine` de Zod 4.4.3: confirmado con la documentación de la serie 4 y la observación en ejecución, no con la documentación exacta de 4.4.3.
- `<input type="time">`: no se consultó (el editor usa `<select>`).
- Cierre `00:00`: probado solo por API (G4), no en la grilla del dueño ni en la pantalla del jugador.
- Claves duplicadas de React en modo desarrollo (el build de producción no las emite), selección de valores con teclado real en el editor, error 500 del editor, la pantalla del jugador tras recargar el cierre del editor, la carrera entre un `PUT` y una reserva concurrente (D11) y tokens de un segundo dueño.
- Las pruebas con base solo corren con `DATABASE_URL_PRUEBA` definida.

## Pendientes (no implementados)

1. **Pruebas automáticas del frontend** para `calidad-ci` (N.º 18): `utils/horarios.ts`, `validarSemana` del editor y `utils/grillaDelDia.ts`, más una prueba contra la desalineación de las dos copias de la generación de turnos.
2. **Defecto cosmético del ".."** en `frontend/src/utils/mensajeDeError.ts:27` (helper compartido).
3. **Accesibilidad del editor:** los errores por día no tienen `role="alert"`, `aria-describedby` ni `aria-invalid` (solo el aviso general los tiene; ADM-047 no lo exige).
4. **Día cerrado que vuelve a 08:00 a 23:00 al destildar "Cerrado"**, porque la fila guardada (`openTime` igual a `closeTime`) no conserva los valores previos.
5. **Firefox:** verificar el `<select>` del editor y la grilla con muchas filas (y el resto de lo "No verificado").
6. **Context7:** lo que quedó sin verificar con documentación (`@db.Time` con otras zonas del proceso, `superRefine` de Zod 4.4.3).
7. **`getOccupiedSlots` y `GET /bookings/availability`** quedaron sin consumidores en el frontend: candidatos a borrar en otro cambio.
8. **Cierre `00:00` solo verificado por API:** probarlo en la grilla del dueño y en la pantalla del jugador.
9. **"100 %" de ocupación:** el texto de 9.2 solo vale para la franja de madrugada (60 de 60); la cancha de prueba quedó en 33,3 %. Aclarado aquí; no hay defecto de código.
10. **Reversa manual a documentar en operación (`despliegue`):** `DELETE FROM court_schedules WHERE court_id = '<id>'` vuelve una cancha al horario por defecto; no se agregó a `docs/operacion/` (10.3).
11. **Observación 26 de `administracion`:** una reserva que cruza la medianoche no se ve "En curso" en la grilla del día siguiente.
12. **Rótulo "de HH:MM a HH:MM hs"** del modal de `BookingsPage` (único texto no fijado por la spec).
13. **Pasar el modal de turno manual y el de edición de cancha a `VentanaDialogo`** (pendiente heredado del N.º 13).
14. **Precios por franja, feriados y excepciones por fecha** (fuera de alcance de este cambio).
15. **Pruebas con base que solo corren con `DATABASE_URL_PRUEBA`:** documentar o hacer más visible la omisión de 465 pruebas sin esa variable.
16. **Heredados abiertos de `panel-dueno-recaudacion`:** rótulo de la "Grilla del Día", escala de grises de los gráficos, selector de Día a Mes, reembolso directo por API con una cuenta real y verificación con Context7 de `isolationLevel`, `scheme-dark` y `showPicker()` (ver su `archive-report.md`).
17. **Integrar `desarrollo` en `main`** por fast-forward (`/cerrar-sesion`).

Punto de enganche del N.º 15 `bloqueo-de-turnos`: el bloqueo se suma como el paso 4 de `validarTurnoReservable` (comentario ya puesto), como intervalo ocupado de `marcarDisponibilidad(turnos, ocupados)`, como una variante nueva de `CeldaDeLaGrilla` y, si se modela como `Booking` con estado `BLOCKED`, `filtroOcupaTurno` ya lo cuenta como ocupado; `horarios.ts` no cambia.

## Riesgos y desvíos del archivo

- `sdd-archive-compose` no se usó (formato del proyecto rechazado); la fusión fue por script y revisión 11.5, no por la composición nativa.
- La evidencia de los requisitos nuevos usa números de línea del código al archivar (backend) y archivos (frontend); los números de línea cambian con el código.
- Las casillas 3.9, 4.14, 5.11, 6.10, 7.6, 8.7, 9.7 y 10.4 se marcaron por la evidencia de `git log` y `gh run list`, no por una verificación nueva; 6.10 y 7.6 no tienen corrida de CI propia. La tabla "Resumen de tareas" de `tasks.md` (53 de 97 al 2026-12-15) se reemplazó por el recuento final.
- `git mv` dejó los renombrados en el índice (sin commit); las ediciones de `openspec/specs/{canchas,reservas,administracion}/spec.md`, `docs/producto/hoja-de-ruta.md`, `docs/bitacora.md` y `tasks.md` archivado quedan sin stage. `docs/bitacora.md` solo se actualizó en "Próximo paso" y "Cambios SDD"; el cierre completo lo hace `/cerrar-sesion`.
- No se integró `main` ni se commiteó nada.

## Trazabilidad de observaciones de Engram

| Artefacto | Observación |
|---|---|
| `sdd/horarios-por-cancha/explore` | #240 |
| `sdd/horarios-por-cancha/proposal` | #241 |
| `sdd/horarios-por-cancha/spec` | #242 |
| `sdd/horarios-por-cancha/design` | #243 |
| `sdd/horarios-por-cancha/tasks` | #244 (espejo actualizado al archivar con el estado final) |
| `sdd/horarios-por-cancha/apply-progress` | #245 (espejo actualizado al archivar con el estado final) |
| `sdd/horarios-por-cancha/verify-report` | No existe |
| `sdd/horarios-por-cancha/archive-report` | Este informe |

## Verificación del movimiento

`git mv openspec/changes/horarios-por-cancha openspec/changes/archive/2026-12-17-horarios-por-cancha`, con una copia previa (`cp -R`) en un directorio temporal. `diff -r` de la copia contra el destino: salida vacía, código 0. El origen ya no existe. Archivos: `apply-progress.md`, `design.md`, `exploration.md`, `proposal.md`, `specs/administracion/spec.md`, `specs/canchas/spec.md`, `specs/reservas/spec.md` y `tasks.md`, más este informe (aditivo). Después del movimiento solo `tasks.md` se modificó (casillas con su evidencia y el resumen), por pedido expreso de la tarea 11.7.
