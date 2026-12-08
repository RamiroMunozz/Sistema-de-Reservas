# Propuesta: edicion-canchas

Cambio N.º 10 de `docs/producto/hoja-de-ruta.md`. Base: `desarrollo` en `f91377c`. Fuente: `exploration.md` de este cambio (2026-12-07), contrastada de nuevo con el código en esta fase (ver "Verificación en el código").

## Intención

El dueño solo puede dar de alta canchas desde el panel. No puede editarlas, desactivarlas ni reactivarlas, aunque el backend ya ofrece `PATCH /api/v1/admin/courts/:id`:

- La pestaña "Canchas" de `AdminDashboard` muestra una lista sin acciones (observación 9 de `canchas`).
- `GET /admin/complexes` devuelve solo canchas activas: una cancha desactivada desaparece del panel y no se puede reactivar desde la interfaz.
- Sus reservas futuras siguen vigentes pero dejan de verse en la grilla del día, porque las columnas salen de las canchas activas (observación 14 de `administracion`).
- El alta no ofrece `FUTBOL_7` y exige un precio mínimo de 1000 con paso de 500 que el backend no pide (observación 10 de `canchas`).
- El backend no limita el nombre ni el precio: un nombre de más de 100 caracteres o un precio de 100.000.000 responden 500 (`VarChar(100)`, `Decimal(10,2)`), un nombre de espacios se acepta y `0.001` se guardaría como 0,00 (inferido en la exploración).
- CAN-002, CAN-003, CAN-005 y CAN-015 citan rutas que ya no existen (las reales son `/api/v1/negocios/:slug/courts...`).

Por qué ahora: es el siguiente cambio de la hoja de ruta y la exploración ya tiene las decisiones de producto cerradas.

Éxito: el dueño edita nombre, deporte, superficie, techada, precio y complejo de una cancha; la desactiva sabiendo cuántas reservas futuras conserva y la reactiva desde el panel; la grilla sigue mostrando las reservas de una cancha inactiva; y el backend responde 400, nunca 500, ante nombres o precios fuera de rango.

## Decisiones confirmadas

El usuario aprobó estas decisiones el 2026-12-07 (las 1 a 7, en la sección "Decisiones confirmadas por el usuario" de `exploration.md`; las 8 y 9, tras esta propuesta). No se reabren.

| N.º | Punto | Resolución |
|---|---|---|
| 1 | Reservas futuras al desactivar | Se mantienen; se bloquean las nuevas (ya ocurre: 400 "La cancha no está disponible.") y la confirmación indica cuántas hay |
| 2 | Grilla del día | La columna de una cancha inactiva aparece, rotulada "Inactiva", solo los días en que tiene reservas; la cancha inactiva no se ofrece en el turno manual |
| 3 | Precio y señas existentes | Sin cambios: `totalPrice` y `depositAmount` ya se guardan al crear la reserva |
| 4 | Nombre, deporte y superficie con reservas futuras | Se pueden cambiar |
| 5 | Mover de complejo | Permitido cuando el negocio tiene más de un complejo |
| 6 | Límites | Nombre de 3 a 100 caracteres; precio de 1 a 99.999.999,99 con dos decimales como máximo; sin mínimo de 1000 ni paso de 500 en el panel |
| 7 | Rutas viejas en las specs | Se corrigen |
| 8 | Reserva futura (contador) | `PENDING` no vencida y `CONFIRMED` cuyo turno todavía no empezó; quedan fuera el turno en curso, `COMPLETED`, `CANCELLED` y `EXPIRED` |
| 9 | Recorte del nombre | Se quitan los espacios de los extremos antes de medir y de guardar |

## Alcance

### Dentro del alcance

- **T1. Validación de nombre y precio (backend, TDD estricto).**
  - `canchaBaseSchema` (`admin/admin.dto.ts`): `name` recortado antes de validar, de 3 a 100 caracteres; `pricePerSlot` de 1 a 99.999.999,99 con dos decimales como máximo. Rige para el alta (CAN-009) y para la modificación (CAN-010), que hereda las reglas por `partial()`.
  - Pruebas RED de los casos que hoy dan 500 o se aceptan (nombre largo, nombre de espacios, precio fuera de rango, tres decimales) antes de tocar el esquema.
- **T2. Canchas inactivas en el panel (backend con TDD estricto y frontend).**
  - `GET /admin/complexes` (`AdminService.listarComplejos`) devuelve todas las canchas del complejo, activas e inactivas, y para cada una la cantidad de reservas futuras. La prueba `aislamientoAdmin.test.ts:342-362`, que hoy exige solo activas, cambia en el mismo commit que el filtrado del panel.
  - Panel: la lista de "Canchas" muestra también las inactivas con su estado y ofrece desactivar (con confirmación que dice cuántas reservas futuras conserva) y reactivar, ambas con el `PATCH {isActive}` existente.
  - Grilla del día: columnas de las canchas activas más las inactivas con reservas ese día, rotuladas "Inactiva".
  - Turno manual: el selector de cancha (`AdminDashboard.tsx:1478-1486`) lista solo canchas activas.
- **T3. Edición en el panel (frontend).**
  - Formulario compartido por alta y edición (componente propio, fuera de `AdminDashboard.tsx`), con `FUTBOL_7`, precio con dos decimales y sin mínimo de 1000 ni paso de 500, y nombre con máximo 100.
  - Edición de nombre, deporte, superficie, techada, precio y complejo (el selector de complejo solo aparece si hay más de uno), con el `PATCH` parcial existente enviando únicamente lo que cambió.
  - La lista y la grilla se actualizan con la respuesta del servidor; los errores muestran el `detail` o `message` del servidor.
- **Specs.** Delta specs de `canchas` y `administracion` (ver "Capacidades"), incluidas las rutas corregidas y las observaciones que se resuelven.

### Fuera del alcance

- Gestión de complejos (alta, edición, baja) y su `depositPercent`.
- Horarios (`CourtSchedule`) y duración del turno.
- Eliminación de canchas: no hay `DELETE` y no se agrega.
- Cancelar o reprogramar las reservas futuras de una cancha desactivada: se conservan y el dueño las opera como hoy desde la grilla y el historial.
- Cerrar la ventana mínima entre la validación de la reserva y su creación durante la cual se puede desactivar la cancha, y bloquear el pago de una reserva `PENDING` de una cancha desactivada (riesgos aceptados de la exploración).
- Unificar los mensajes de "cancha inexistente" entre rutas (observación 12 de `canchas`).
- Pruebas automáticas del frontend: `calidad-ci` (N.º 14).

## Capacidades

### Capacidades nuevas

Ninguna. Todo cae dentro de `canchas` y `administracion`.

### Capacidades modificadas

- `canchas`:
  - CAN-009: límites de `name` (recortado, de 3 a 100) y de `pricePerSlot` (de 1 a 99.999.999,99, dos decimales).
  - CAN-010: mismas reglas en la modificación; escenario de mover la cancha a otro complejo del mismo negocio; escenario de reactivar.
  - CAN-014: la pestaña "Canchas" lista activas e inactivas, permite editar, desactivar con confirmación y contador, y reactivar; el formulario ofrece `FUTBOL_7` y el precio sin mínimo de 1000 ni paso de 500.
  - CAN-002, CAN-003, CAN-005 y CAN-015: rutas corregidas a `/api/v1/negocios/:slug/courts...`, sin cambio de comportamiento.
  - Contrato de `GET /admin/complexes` (hoy sin requisito propio que lo describa en el backend): todas las canchas y la cantidad de reservas futuras de cada una. La fase de specs decide si es un requisito nuevo (CAN-016) o parte de CAN-014.
  - Observaciones 9 y 10 resueltas.
- `administracion`:
  - ADM-012: columnas de la grilla (activas más inactivas con reservas ese día, rotuladas "Inactiva"); el turno manual no ofrece canchas inactivas.
  - Observación 14 resuelta en lo relativo a las canchas inactivas (la lista fija de 08:00 a 22:00 sigue igual).
- `reservas`: sin cambios. RES-022 remite a la carga del turno manual; la exclusión de canchas inactivas del selector se escribe en ADM-012 salvo que la fase de specs prefiera RES-022.

## Enfoque

Opciones recomendadas de la exploración: formulario compartido por alta y edición, y contador de reservas futuras calculado en el backend dentro de `GET /admin/complexes`.

- **Backend, TDD estricto.** Se reutiliza el `PATCH` actual, que ya verifica pertenencia de la cancha y del complejo de destino y escribe filtrando por negocio. El contador se calcula en el servicio, filtrado por negocio, con los filtros compartidos de reservas que ocupan el turno (`filtroOcupaTurno`) y la hora actual del negocio (`horaDelNegocio`), porque `startTime` es hora de reloj rotulada UTC. Sin migraciones.
- **Panel.** El cambio de `/admin/complexes` y el filtrado por `isActive` en el panel (grilla, turno manual) van en el mismo commit, para que en ningún punto intermedio el panel ofrezca canchas inactivas para reservar. El precio se sigue recibiendo como texto (`Decimal`) y se convierte al mostrarlo; la hora de la grilla sigue usando `getUTCHours()` y `getUTCMinutes()`.
- **Frontend.** Sin pruebas automáticas: lint, build y prueba manual en el navegador (backend en 3100 contra `reservas_prueba` y `vite preview` en 4173, sin tocar los servidores abiertos).
- **Entrega.** Commits secuenciales en `desarrollo`, sin PR; el usuario hace los commits. La estrategia de cadena no se decide en esta propuesta (ver "Tamaño estimado").

### Tamaño estimado

| Tramo | Contenido | Líneas |
|---|---|---|
| T1 | Esquema de nombre y precio, pruebas nuevas | 60-110 |
| T2 | `/admin/complexes` con inactivas y contador, prueba de aislamiento, lista con estado, desactivar y reactivar, grilla, turno manual | 180-280 |
| T3 | Formulario compartido, edición y movimiento de complejo | 220-320 |
| Total | | 460-710 |

Riesgo contra el presupuesto de 400: alto para el total, bajo por tramo. Cada tramo es verificable por separado: T1 con pruebas del backend; T2 con pruebas del backend y prueba manual de la grilla, el turno manual y la reactivación; T3 con prueba manual de alta y edición. Con la estrategia vigente (`ask-on-risk`), la cadena se decide con el usuario antes de aplicar; la propuesta recomienda estos tres tramos.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/src/modules/admin/admin.dto.ts` | Modificado | Límites de `name` y `pricePerSlot` |
| `backend/src/modules/admin/admin.service.ts` | Modificado | `listarComplejos` con canchas inactivas y contador de reservas futuras |
| `backend/tests/aislamientoAdmin.test.ts` | Modificado | Ya no exige solo activas en `/admin/complexes` |
| `backend/tests/*` | Nuevo | Validación de nombre y precio, contador de reservas futuras |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado | Lista con estado y acciones, grilla con inactivas, turno manual solo con activas |
| `frontend/src/components/` | Nuevo | Formulario de cancha compartido por alta y edición |
| `frontend/src/types/index.ts` | Modificado | Contador de reservas futuras en el tipo de cancha del panel |
| `openspec/specs/{canchas,administracion}` | Modificado al archivar | Delta specs de este cambio |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Otro consumidor de `/admin/complexes` (selector de complejo, seña, grilla, turno manual) empieza a ofrecer canchas inactivas | Media | El filtrado del panel va en el mismo commit que el cambio del endpoint; el diseño enumera cada consumidor |
| El contador compara `startTime` (hora de reloj) con un instante real y cuenta de más o de menos cerca de la hora actual | Media | Conversión con `horaDelNegocio` y pruebas con hora fija |
| El contador no coincide con lo que el dueño entiende por "reservas futuras" | Baja | Decisión 8 |
| Recortar el nombre cambia el valor guardado de canchas nuevas respecto de hoy | Baja | Solo afecta lo que se envía después del cambio; las canchas existentes no se tocan |
| Una reserva `PENDING` de una cancha desactivada se sigue pagando, y existe una ventana mínima entre validar y crear la reserva | Baja | Aceptado en la exploración; fuera del alcance |
| `AdminDashboard.tsx` ya supera las 1500 líneas y el cambio lo agranda | Media | El formulario va en un componente propio |
| El frontend no tiene pruebas automáticas | Media | Lint, build y prueba manual guiada por los escenarios de CAN-014 y ADM-012 |
| La spec vigente de `canchas` tiene la sección "Indicaciones para el archivo" entre CAN-014 y CAN-015 (resto de una fusión anterior) | Baja | La fase de specs lo señala; la fusión al archivar lo limpia |

## Plan de reversa

Cada tramo es uno o más commits independientes en `desarrollo`, sin migraciones:

- T3: `git revert`; el panel vuelve al formulario de alta actual, sin edición. Las canchas editadas conservan sus valores, que son válidos para el esquema de T1.
- T2: `git revert`; `/admin/complexes` vuelve a devolver solo activas y el panel deja de mostrar inactivas, la grilla vuelve a sus columnas actuales. Las canchas desactivadas siguen desactivadas (reactivables por `PATCH`).
- T1: `git revert`; el esquema vuelve a aceptar nombres sin máximo y precios sin límite. Los datos guardados mientras tanto son válidos para el esquema anterior.

Si ya se integró en `main`, se revierte en `desarrollo` y se vuelve a integrar por fast-forward. Las delta specs se fusionan recién al archivar.

## Dependencias

- Base de datos descartable `reservas_prueba` (puerto 5434) para `npm test`.
- Ninguna dependencia externa nueva.

## Criterios de éxito

- [ ] `POST` y `PATCH /admin/courts` responden 400 (no 500) con un nombre de más de 100 caracteres, de menos de 3 tras recortar o solo de espacios, y con un precio menor que 1, mayor que 99.999.999,99 o con más de dos decimales.
- [ ] `GET /admin/complexes` devuelve las canchas activas e inactivas del negocio, con la cantidad de reservas futuras de cada una, y nada de otro negocio.
- [ ] El dueño desactiva una cancha desde el panel, la confirmación indica cuántas reservas futuras conserva, y la reactiva después.
- [ ] La grilla muestra la columna "Inactiva" de una cancha inactiva solo en los días con reservas, y el turno manual no la ofrece.
- [ ] El dueño edita nombre, deporte (incluido `FUTBOL_7`), superficie, techada, precio con decimales y complejo; las reservas y señas existentes no cambian.
- [ ] Las specs de `canchas` ya no citan rutas inexistentes.
- [ ] `test:unit`, `npm test`, `tsc --noEmit`, lint y build en verde; prueba manual en el navegador hecha.

## Puntos abiertos

Ninguno: los dos que surgieron en esta fase quedaron cerrados como decisiones 8 y 9.

## Verificación en el código

Comprobado en esta fase sobre `f91377c`:

- `admin/admin.dto.ts:4-19`: `name` con `min(3)`, sin máximo ni `trim`; `pricePerSlot` con `positive()`, sin máximo ni límite de decimales; `updateCourtSchema = canchaBaseSchema.partial()`.
- `admin/admin.service.ts:35-49`: `updateCourt` verifica la cancha con `buscarCanchaPropia`, el `complexId` nuevo con `buscarComplejoPropio` y escribe con `where: { id, complex: { negocioId } }`.
- `admin/admin.service.ts:51-66`: `listarComplejos` filtra `courts` con `isActive: true`.
- `AdminDashboard.tsx:296`: las canchas del panel salen de `complejos.flatMap(...courts)`; `:952` y `:974` arman la grilla con ellas; `:1154` ofrece el deporte; `:1185` fija `step={500}`; `:1266` titula "Canchas Activas"; `:1480` lista `complejo.courts` en el turno manual.
- ADM-012 (`administracion/spec.md:385-408`) habla de "una columna por cancha cargada"; ADM-011 también menciona `/admin/complexes`.
