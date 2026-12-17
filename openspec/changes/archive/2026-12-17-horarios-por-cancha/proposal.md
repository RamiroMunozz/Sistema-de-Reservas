# Propuesta: horarios-por-cancha

Cambio N.º 14 de la hoja de ruta, posterior a `tarjetas-grilla-filtro-cancha` (N.º 13, archivado el 2026-12-15). Base: `desarrollo` en `ddebffe`. Fuente: `exploration.md` de este cambio (2026-12-15; Engram `sdd/horarios-por-cancha/explore`, #240), con las rutas y líneas verificadas allí, y las decisiones de producto del usuario del 2026-12-15, incluida la de los turnos que cruzan la medianoche (plan aprobado el mismo día).

## Intención

Hoy todas las canchas reales ofrecen el mismo horario fijo (08:00 a 23:00, turnos de 60 minutos) y nada lo hace cumplir:

- **No hay forma de elegir el horario.** El modelo `CourtSchedule` (`backend/prisma/schema.prisma:228-240`) ya admite un horario por cancha y por día de la semana, pero solo lo crea la semilla; no hay endpoint ni pantalla para editarlo, y `createCourt` no crea filas.
- **Las reservas no se validan contra el horario.** `validarTurnoReservable` (`booking.service.ts:65-114`), único punto usado por jugador, invitado y dueño, solo valida inicio menor que fin, cancha activa y anticipación: se puede reservar a las 03:10 o un turno de 17 minutos.
- **Las grillas son fijas y el cliente inventa el fin del turno.** `BookingsPage.tsx` y `AdminDashboard.tsx` dibujan 15 filas de 08:00 a 22:00 y calculan `endTime` como inicio más una hora (`BookingsPage.tsx:286` y `:344`, `AdminDashboard.tsx:773-776`). La disponibilidad del servidor (`court.service.ts:64-156`) ignora los minutos y nadie la consume.
- **El "default" está duplicado** en la disponibilidad (`court.service.ts`) y en la ocupación (`ocupacion.ts:106-116`), con horas enteras.

Por qué ahora: es la brecha principal frente a ATC registrada en la hoja de ruta, y el N.º 15 `bloqueo-de-turnos` necesita respetar los horarios reales; conviene que parta de un único módulo de horarios y de una validación de turnos con un punto de enganche claro.

Éxito: el dueño elige, por cancha y por día de la semana, apertura, cierre y duración del turno (o deja el día cerrado), incluido un cierre pasada la medianoche; toda reserva, de cualquier vía, solo se crea sobre un turno de ese horario; las grillas del dueño y del jugador muestran los turnos reales con su fin real; las reservas existentes nunca desaparecen de la grilla; y una cancha sin horario cargado se comporta exactamente como hoy.

## Decisiones confirmadas (no se reabren)

El usuario cerró estas decisiones el 2026-12-15 sobre las preguntas de `exploration.md`.

| N.º | Punto | Resolución |
|---|---|---|
| 1 | Flexibilidad | Duración del turno múltiplo de 15 minutos, de 15 minutos a 4 horas; apertura y cierre múltiplos de 15 minutos; todo por cancha y por día de la semana; un día puede quedar cerrado. La granularidad de 15 minutos la fijó el orquestador por el alto fijo de fila (ADM-044) y vive en una constante (se puede bajar a 5). |
| 2 | Turno manual del dueño fuera del horario | No se permite: el dueño se valida igual que el jugador. Los casos especiales los cubre el N.º 15. |
| 3 | Cierre pasada la medianoche | Se admite. En la fila del día D: cierre menor que la apertura = cierra al día siguiente (p. ej. viernes de 18:00 a 01:00); cierre igual a la apertura = día cerrado; cierre mayor que la apertura = mismo día. Un cierre `00:00` con apertura 08:00 equivale a "24:00" sin caso especial. El cierre queda a menos de 24 horas de la apertura. Reemplaza la decisión anterior ("fuera de alcance; cierre máximo 23:59") y resuelve la antigua pregunta abierta 1 (23:45 o 24:00). |
| 4 | Edición con reservas futuras fuera del nuevo horario | Se conservan y se avisa cuántas son, sin bloquear la edición. |
| 5 | Bloqueo de turnos | No entra: queda en el N.º 15. Este cambio deja el punto de enganche. |
| 6 | Día al que pertenece un turno de madrugada | Al día calendario en que empieza: el turno de 00:00 a 01:00 del sábado cuenta en el sábado, aunque venga del horario del viernes. Es lo que ya hacen la grilla del día, `filtrosReserva.ts`, `ocupacion.ts` y la recaudación (filtran por la fecha de `startTime`), así que estadísticas, historial y recaudación no cambian. Sin migración. |

## Alcance

### Dentro del alcance

- **Módulo único de horarios (`backend/src/modules/courts/horarios.ts`, puro).** Constantes del default (08:00 a 23:00, 60 minutos) y de la granularidad (15); resolver el horario aplicable a un inicio de turno (fila del día D o, para un turno de madrugada, la del día D-1; día de la semana con `getUTCDay()`, sin conversión: hora de reloj del negocio rotulada UTC); generar los turnos de un día calendario con minutos, incluidos los de madrugada que vienen del horario del día anterior; validar un turno contra el horario; capacidad del día calendario en minutos. Lo usan la validación de reservas, la disponibilidad y la ocupación; desaparecen las copias del default.
- **Semántica del horario.**
  - Sin fila para el día = default 08:00 a 23:00 con turnos de 60 minutos (las canchas reales siguen igual al desplegar).
  - Apertura igual a cierre = día cerrado (convención ya usada en ADM-038).
  - Cierre mayor que la apertura = horario del mismo día.
  - Cierre menor que la apertura = cruza la medianoche: cierra el día D+1 a esa hora. Un cierre `00:00` con apertura 08:00 es "24:00" de forma natural.
  - Un turno que empieza el día D+1 antes del cierre del día D se valida contra la fila de D (no contra la de D+1). La fila de D+1 rige desde su propia apertura. Entre el cierre de D y la apertura de D+1 la cancha está cerrada.
  - Duración y alineación se calculan en minutos corridos desde la apertura del día D, sin importar el cruce.
- **Validación estricta en el servicio.** Dentro de `validarTurnoReservable`, después de la cancha activa y antes de la regla temporal: el turno tiene un horario aplicable abierto (fila de D, o de D-1 si es de madrugada y empieza antes de ese cierre); el inicio es la apertura más un múltiplo entero de la duración, en minutos corridos; el fin es el inicio más la duración y no pasa del cierre (que puede ser del día siguiente). Incumplimiento: 400 con un mensaje propio (texto exacto en specs), igual para jugador, invitado y dueño, sin depender de la hora del pedido. No es una restricción SQL, porque el horario cambia.
- **Punto de enganche para el N.º 15.** La validación queda como una secuencia de pasos con nombre, donde "turno dentro del horario" es uno de ellos, y la generación de turnos recibe los intervalos ocupados sin conocer su estado; así el bloqueo (estado `BLOCKED` sobre `Booking`) se suma como ocupación y como un paso más, sin rehacer este módulo.
- **Disponibilidad.** `court.service.ts` genera los turnos del día calendario pedido con el módulo (con minutos y `endTime` real), incluidos los de madrugada que vienen del horario del día anterior. El jugador y el invitado usan el endpoint de disponibilidad existente (sin tocar la lista blanca pública).
- **Ocupación.** `ocupacion.ts` toma la capacidad del módulo, ahora en minutos y no en horas enteras (ADM-038). Un cierre anterior a la apertura deja de ser "capacidad 0": cruza la medianoche, y la capacidad del día calendario D+1 suma los minutos de madrugada del horario de D.
- **Lectura y escritura del horario.**
  - `listarComplejos` (`admin.service.ts:75-105`) incluye `schedules` de cada cancha.
  - Endpoint nuevo `PUT /api/v1/admin/courts/:id/horarios`: recibe los 7 días (cada uno cerrado, o apertura, cierre y duración), valida con zod en el DTO (múltiplos de 15, duración de 15 a 240, cierre menor que la apertura admitido como cruce de la medianoche, cierre a menos de 24 horas de la apertura, sin `any`), verifica la pertenencia con `buscarCanchaPropia(idNegocio, id)` (404 igual para ajena o inexistente) y reemplaza los 7 días en una transacción. Responde el horario guardado y la cantidad de reservas futuras que quedan fuera del nuevo horario.
- **Reservas existentes.** No se tocan. Las grillas las siguen mostrando aunque queden fuera del horario o tengan otra duración.
- **Grilla del dueño ("Grilla del Día").** Filas = unión de los inicios de turno de las canchas del día calendario (incluidos los de madrugada que vienen del horario del día anterior) y de los inicios de las reservas del día, en orden ascendente por hora (00:00 primero). La grilla del día D llega hasta las 24:00: sus turnos de madrugada se muestran en la de D+1. Cada celda: tarjeta si una reserva empieza en esa fila; atenuada "en curso" si la cubre una reserva que empezó antes; atenuada "fuera de horario" si la cancha no tiene turno que empiece en esa fila; "Libre" si es un turno libre. El alto fijo de fila (ADM-044) se conserva. El modal de turno manual usa el `endTime` real del turno.
- **Grilla del jugador e invitado (`BookingsPage.tsx`).** Turnos reales de la disponibilidad del día calendario, con su `endTime` y en orden ascendente por hora (los de madrugada primero); el cliente deja de calcularlo.
- **Editor de horarios** en la pestaña "Canchas": componente nuevo por cancha con los 7 días (cerrado o apertura, cierre y duración) y el aviso de reservas fuera del nuevo horario. Permite un cierre menor que la apertura y lo aclara con la nota "cierra al día siguiente a las HH:MM", para que no parezca un error.
- **Textos y documentos.** Rótulos con "08:00 a 23:00" en `GraficosDelTablero.tsx:30` y `TarjetasDelTablero.tsx:40`; comentarios que citan el "N.º 13" en `court.service.ts:89-90` y `ocupacion.ts:97-98`; skill `dominio-reservas` (línea 11); glosario.
- **Specs.** Delta specs de `canchas`, `reservas` y `administracion` (ver "Capacidades").

### Fuera del alcance

- Precios por franja horaria (siguen con `pricePerSlot` por turno).
- Feriados y excepciones por fecha.
- Bloqueo de turnos (N.º 15 `bloqueo-de-turnos`).
- Horario continuo de 24 horas (el cierre queda a menos de 24 horas de la apertura).
- Turnos manuales del dueño fuera del horario.
- Migraciones de datos o de esquema: no se prevén (el modelo actual alcanza).
- Crear filas de horario al dar de alta una cancha (enfoque C, descartado).
- Mover, cancelar o avisar a los titulares de reservas que queden fuera del nuevo horario.
- Pruebas automáticas del frontend (`calidad-ci`).

## Capacidades

### Capacidades nuevas

Ninguna. Todo cae dentro de `canchas`, `reservas` y `administracion`.

### Capacidades modificadas

- `canchas`:
  - **CAN-005** (modificado): turnos generados con minutos por el módulo único para el día calendario pedido, incluidos los de madrugada que vienen del horario del día anterior; día cerrado (apertura igual a cierre) sin turnos propios; cierre menor que la apertura = cruza la medianoche; sin horario para el día, el default de hoy. Escenarios con duración de 90 y de 15 minutos, apertura con minutos (p. ej. 08:30), día cerrado, horario de 18:00 a 01:00 (el turno de 00:00 a 01:00 aparece en el día siguiente), cierre `00:00` y día siguiente que abre a las 18:00.
  - **CAN-020** (nuevo, número a confirmar en specs): `PUT /api/v1/admin/courts/:id/horarios`. Reemplazo de los 7 días en una transacción; validaciones del cuerpo con 400 (incluido el cierre a menos de 24 horas de la apertura; el cierre menor que la apertura es válido); 404 igual para ajena o inexistente; solo `DUENO` del negocio (401 y 403 como el resto de `admin`).
  - **CAN-021** (nuevo, número a confirmar en specs): aviso de reservas futuras fuera del nuevo horario en la respuesta del `PUT`, con la definición exacta de "futura" y de "fuera".
  - Observaciones 2, 3, 4 y 6: se actualizan o se cierran.
- `reservas`:
  - **RES-004** (modificado): nuevo paso "turno dentro del horario de la cancha" antes de la regla temporal, con su mensaje y escenarios (día cerrado, inicio desalineado, duración distinta, fin pasado el cierre, sin horario = default, dueño también rechazado, turno de 00:00 a 01:00 válido con el horario de 18:00 a 01:00 del día anterior, turno a las 01:00 rechazado con ese cierre, madrugada validada contra la fila del día anterior y no contra la del día del turno).
  - Observaciones 5, 7 y 15: se actualizan; la 7 queda resuelta.
  - Sin cambio: RES-013, RES-016, RES-022.
- `administracion`:
  - **ADM-012** (modificado): filas = unión de inicios de turno (incluidos los de madrugada del horario del día anterior) y de reservas, en orden ascendente por hora; la grilla del día llega hasta las 24:00; celdas "en curso" y "fuera de horario"; `endTime` real en el turno manual.
  - **ADM-038** (modificado): capacidad en minutos (no horas enteras) desde el módulo único; "cierre antes de la apertura = capacidad 0" pasa a "cruza la medianoche", y la capacidad del día calendario D+1 suma los minutos de madrugada del horario de D; se quita la cita al "N.º 13" del motivo.
  - **ADM-046** (nuevo, número a confirmar en specs): `schedules` en `GET /admin/complexes` y editor de horarios en la pestaña "Canchas" con el aviso.
  - Observaciones 14 y 20: se actualizan (hoy citan el N.º 13).
  - Sin cambio: ADM-044 (el alto fijo de fila se respeta), ADM-045.
- `pagos`, `autenticacion`, `negocios`: sin cambios.

## Enfoque

Enfoque A de la exploración: una fila por (cancha, día) con el modelo actual, sin migración.

- **Un solo módulo puro.** Toda regla de horario vive en `horarios.ts` y se prueba sin base (TDD estricto, `test:unit`). Tolerante a `schedules` indefinido (= default), para que las pruebas existentes que mockean `prisma.court.findFirst` sin `schedules` sigan valiendo sin reescribirlas todas.
- **Hora del negocio.** `@db.Time` y `startTime`/`endTime` son hora de reloj de Buenos Aires rotulada UTC: se comparan con `getUTCHours`/`getUTCMinutes` y el día con `getUTCDay()`, sin conversión. La regla temporal de RES-004 sigue con `horaDelNegocio`.
- **Cruce de la medianoche en un solo lugar.** El módulo trabaja en minutos corridos desde la apertura del día D (un cierre menor que la apertura suma 24 horas). Para un inicio de turno resuelve primero si cae en la madrugada del horario de D-1 (antes de su cierre) y, si no, usa la fila de D. Ningún otro archivo decide el día de la semana aplicable. Las pruebas nuevas obligatorias del módulo (TDD estricto, `test:unit`) son: turno de 00:00 a 01:00 válido con el horario de 18:00 a 01:00 del día anterior; rechazo de un turno a las 01:00 con cierre 01:00; fila de D+1 que abre a las 18:00 con la madrugada del día anterior (cerrado entre medio); cierre `00:00` (24:00); día cerrado (apertura igual a cierre); alineación con duración de 90; sin fila = default 08:00 a 23:00 / 60.
- **Validación fuera de la transacción.** Igual que hoy, antes de `bloqueoCancha.ts`. Una edición de horario concurrente con una reserva puede dejar una reserva validada contra el horario anterior; el resultado es el mismo que el de una reserva conservada (aparece en la grilla y cuenta en el aviso). El diseño decide si el `PUT` toma el bloqueo de la cancha para evitarlo.
- **Escritura.** `deleteMany` y `createMany` de los 7 días dentro de una transacción de Prisma; el día cerrado se guarda como fila con apertura igual a cierre (no como ausencia de fila, que significa default). Pendiente de verificar contra la documentación de Prisma 5.22 (Context7): la forma de escribir y leer `@db.Time` (fecha base y zona) y el uso de la transacción interactiva.
- **Capas.** Controlador solo HTTP; servicio con Prisma y reglas; DTO con zod. Cero `any`.
- **Frontend.** Las grillas consumen turnos del servidor y su `endTime`; las funciones de armado de filas (unión de inicios, estado de cada celda) van a utilidades puras en `frontend/src/utils/` para que `AdminDashboard.tsx` no crezca. Verificación con lint, build y guiones del navegador (backend en 3100 sobre `reservas_prueba` y `vite preview` en 4173). Pendiente de verificar en el navegador: el control de hora del editor (p. ej. `<input type="time">` con paso de 15 minutos) o un selector propio; lo decide el diseño.
- **Entrega.** Estrategia `ask-on-risk`; un commit por tramo en `desarrollo`, hecho por el usuario, sin PR. Orden pensado para que ningún commit intermedio rompa una pantalla: el editor va al final, de modo que hasta entonces ninguna cancha real tiene horario distinto del default y las grillas nuevas muestran lo mismo que hoy. Esto reordena los tramos de la exploración (allí el editor era T3).

### Tamaño estimado

| Tramo | Contenido | Líneas aprox. |
|---|---|---|
| T1a | `horarios.ts` puro, con el cruce de la medianoche, y sus pruebas unitarias (TDD estricto) | ~250-300 |
| T1b | Paso nuevo en `validarTurnoReservable`, mensaje, ajuste de las pruebas existentes con horas fuera de horario (~68 apariciones en 21 archivos) | ~200-250 |
| T2a | Disponibilidad y ocupación sobre el módulo, textos del tablero y comentarios | ~200-250 |
| T2b | `schedules` en `listarComplejos`, `PUT /admin/courts/:id/horarios` con DTO, servicio, aviso y pruebas contra la base | ~250-300 |
| T3 | Grilla del dueño: filas por unión, celdas "en curso" y "fuera de horario", `endTime` real en el turno manual | ~300-350 |
| T4 | `BookingsPage.tsx` con los turnos reales de la disponibilidad (jugador e invitado) | ~250-300 |
| T5 | Editor de horarios y aviso en la pestaña "Canchas" | ~300-350 |
| Cierre | Verificación, specs, skill y glosario | solo documentos |
| Total | | ~1.800-2.200 |

Riesgo contra el presupuesto de 400: alto para el total, bajo por tramo con esta partición. T1 y T2 se parten de entrada (a y b) porque juntos rondan o pasan las 400 líneas; si T1a, T3 o T5 pasan de 400 al medir antes del commit, se parten en dos. La cadena se confirma con el usuario antes de aplicar (`ask-on-risk`).

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/src/modules/courts/horarios.ts` | Nuevo | Módulo único de horarios |
| `backend/src/modules/bookings/booking.service.ts` | Modificado | Paso "dentro del horario" en `validarTurnoReservable` |
| `backend/src/modules/public/reservaInvitado.service.ts` | Sin cambio previsto | Usa `validarTurnoReservable` |
| `backend/src/modules/courts/court.service.ts` | Modificado | Disponibilidad con el módulo y minutos |
| `backend/src/modules/admin/ocupacion.ts` (ruta a confirmar) | Modificado | Capacidad desde el módulo, en minutos, con la madrugada del día anterior |
| `backend/src/modules/admin/admin.service.ts` | Modificado | `schedules` en `listarComplejos` |
| DTO, servicio, controlador y ruta del `PUT` de horarios (ubicación a fijar en el diseño) | Nuevo | Endpoint de escritura |
| `backend/src/modules/negocios/pertenencia.ts` | Sin cambio previsto | Se reutiliza `buscarCanchaPropia` |
| `backend/tests/` (unas 21 pruebas) | Modificado | Horas de turno dentro del default y casos nuevos |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado | Grilla por unión de filas y turno manual con `endTime` real |
| `frontend/src/pages/BookingsPage.tsx` | Modificado | Turnos reales de la disponibilidad |
| `frontend/src/utils/` (archivo a fijar) | Nuevo o modificado | Armado de filas y estado de celdas |
| `frontend/src/components/` (editor de horarios, nombre a fijar) | Nuevo | Editor y aviso |
| `frontend/src/components/GraficosDelTablero.tsx`, `TarjetasDelTablero.tsx` | Modificado (mínimo) | Rótulos del default |
| `frontend/src/types/index.ts` | Modificado | Tipos del horario y de los turnos |
| `.claude/skills/dominio-reservas/SKILL.md`, glosario | Modificado | Documentación |
| `openspec/specs/{canchas,reservas,administracion}` | Modificado al archivar | Delta specs |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| "Sin fila" deja de significar el default y se cierran las canchas reales al desplegar | Media | Regla única en `horarios.ts` con prueba explícita "sin filas = 08:00 a 23:00 / 60"; escenario en CAN-005 y RES-004 |
| La validación estricta rompe pruebas existentes (horas como 16:10 o 23:30) | Alta | T1b dedicado; tolerar `schedules` indefinido; ajustar solo las horas, sin cambiar lo que cada prueba verifica |
| Reservas existentes fuera del horario o con otra duración desaparecen de la grilla (hoy se buscan por coincidencia exacta de inicio) | Media | Filas = unión de inicios de turno y de reservas; escenario en ADM-012; guion con datos por SQL |
| Canchas con distinta duración en la misma grilla: una reserva larga cubre filas que no son de inicio y el alto fijo impide combinar filas | Alta | Celda "en curso" atenuada; la tarjeta solo en la fila de inicio |
| Muchas filas con granularidad de 15 y duraciones mezcladas | Media | Scroll vertical ya existente (ADM-044); guion con 3 canchas de 60, 90 y 45 minutos |
| Un commit intermedio con horarios no default y grillas viejas (el cliente calcula inicio más una hora) produce 400 al reservar | Media | Editor en el último tramo (T5) |
| Cruce de la medianoche: un turno de madrugada se valida, se ofrece o se cuenta en la capacidad con la fila equivocada, o se pierde entre dos días (no aparece ni en D ni en D+1) | Media | Regla única en `horarios.ts` con las pruebas obligatorias del cruce; disponibilidad, validación, grilla y ocupación usan el mismo resolvedor; guion con una cancha de 18:00 a 01:00 |
| Ambigüedad del día de la semana de la fila aplicable: el turno de 00:30 del sábado se rige por la fila del viernes, pero se muestra y se cuenta en el sábado | Media | El módulo es el único que decide la fila aplicable (D o D-1); el día calendario del turno sigue siendo la fecha de `startTime` (decisión 6); escenarios explícitos en CAN-005, RES-004 y ADM-038; nota "cierra al día siguiente" en el editor |
| Edición del horario concurrente con una reserva | Baja | Mismo trato que una reserva conservada; el diseño decide si el `PUT` toma el bloqueo de la cancha |
| `@db.Time` mal leído o escrito por la zona del servidor | Media | Verificar con Context7 y con una prueba contra la base que lea lo escrito |
| Multi-tenant: escribir el horario de una cancha ajena | Baja | `buscarCanchaPropia` antes de escribir; prueba de aislamiento con 404 igual |
| Reescritura de requisitos con formato `### ID:` al archivar | Alta | Delta specs con "(Previously: ...)"; fusión con el puente de formato ya usado |
| Frontend sin pruebas automáticas | Media | Lint, build y guiones del navegador por tramo |

## Plan de reversa

Cada tramo es un commit independiente en `desarrollo`, sin migraciones. Se revierte en orden inverso con `git revert`:

- T5: desaparece el editor; los horarios ya guardados siguen rigiendo. Para volver al default de una cancha, borrar sus filas de `court_schedules` (con la cancha sin filas, vuelve a 08:00 a 23:00 / 60).
- T4 y T3: las grillas vuelven a 08:00 a 22:00 fijas con fin calculado por el cliente (válido solo mientras las canchas usen el default).
- T2b y T2a: desaparecen el endpoint y `schedules` en el listado; disponibilidad y ocupación vuelven a su cálculo anterior.
- T1b y T1a: la validación vuelve a no mirar el horario.

Las delta specs se fusionan recién al archivar. `main` recibe los tramos solo verificados, según el flujo de cierre del día.

## Dependencias

- `tarjetas-grilla-filtro-cancha` archivado (en `desarrollo`): grilla de alto fijo y scroll en dos ejes (ADM-044) y ventana de detalle (ADM-045).
- `panel-dueno-recaudacion` archivado: `ocupacion.ts` y ADM-038.
- Base descartable `reservas_prueba` (puerto 5434) para `npm test`.
- Ninguna dependencia externa nueva.

## Criterios de éxito

- [ ] Una cancha sin filas de horario ofrece de 08:00 a 23:00 en turnos de 60 minutos en la disponibilidad, la validación, la grilla y la ocupación, igual que antes del cambio.
- [ ] Con un horario de 08:30 a 22:30 en turnos de 90 minutos un día y cerrado otro, la disponibilidad devuelve 9 turnos, de 08:30 a 10:00 hasta 20:30 a 22:00, cada uno con su `endTime` real (el resto hasta el cierre no alcanza para un turno), y ningún turno el día cerrado.
- [ ] Jugador, invitado y dueño reciben 400 con el mensaje propio al reservar en un día cerrado, con inicio desalineado, con otra duración o con fin pasado el cierre; un turno válido del horario se crea.
- [ ] `PUT /admin/courts/:id/horarios` reemplaza los 7 días en una transacción; acepta un cierre menor que la apertura (cruza la medianoche); responde 400 ante duración fuera de 15 a 240, valores que no son múltiplos de 15 o un cierre a 24 horas o más de la apertura; 404 igual para cancha ajena o inexistente; e informa cuántas reservas futuras quedan fuera.
- [ ] Las reservas existentes fuera del nuevo horario no se modifican y siguen visibles en la grilla del dueño.
- [ ] En la grilla del dueño, con canchas de distinta duración, cada reserva aparece en su fila de inicio, las filas que cubre después se ven "en curso" y los inicios que una cancha no ofrece se ven "fuera de horario"; todas las filas mantienen el alto fijo.
- [ ] El turno manual del dueño y la reserva desde `BookingsPage` usan el `endTime` del turno del servidor.
- [ ] Con un horario de viernes de 18:00 a 01:00, el turno de 00:00 a 01:00 del sábado se ofrece en la disponibilidad del sábado, se puede reservar, aparece primero en la grilla del sábado y cuenta en las estadísticas, la recaudación y "Todas las Reservas" del sábado; un turno a las 01:00 se rechaza; si el sábado abre a las 18:00, entre las 01:00 y las 18:00 no hay turnos.
- [ ] Un cierre `00:00` con apertura 08:00 ofrece el último turno de 23:00 a 24:00 sin caso especial.
- [ ] Las pruebas unitarias obligatorias del cruce de la medianoche (ver "Enfoque") existen y pasan, escritas antes del código (TDD estricto).
- [ ] La ocupación del tablero usa la capacidad en minutos del módulo único (escenario con apertura 08:30), y la del sábado suma los minutos de madrugada del horario del viernes.
- [ ] El dueño edita los 7 días de una cancha desde la pestaña "Canchas", ve la nota "cierra al día siguiente a las HH:MM" con un cierre menor que la apertura y ve el aviso cuando corresponde.
- [ ] `tsc --noEmit`, `test:unit` y `npm test` contra `reservas_prueba` en verde; lint y build del frontend en verde; guiones del navegador de las dos grillas y del editor corridos y registrados.

## Preguntas abiertas

La pregunta del cierre máximo (23:45 o 24:00) quedó resuelta por la decisión 3. Las que siguen son para el diseño; solo la 4 puede requerir una confirmación breve del usuario.

1. **Definición de "fuera del nuevo horario" para el aviso (para el diseño).** Recomendación: la misma regla estricta de la validación (una reserva que hoy no se podría crear, incluida la regla de la madrugada), contando las futuras no canceladas ni vencidas.
2. **Bloqueo de la cancha en el `PUT` (para el diseño).** Si la escritura del horario toma `pg_advisory_xact_lock` de cada cancha para no cruzarse con una reserva en curso.
3. **Control de hora del editor (para el diseño).** `<input type="time">` con paso de 15 minutos o selector propio de 96 opciones; verificar en el navegador.
4. **RESUELTA con el usuario el 2026-12-15: el `PUT` rechaza la superposición con 400** (recomendación aceptada, ver abajo). **Superposición entre la madrugada de D y la apertura de D+1.** Ejemplo: viernes de 18:00 a 03:00 y sábado desde las 02:00. La regla aprobada no dice cuál rige entre las 02:00 y las 03:00. Recomendación: que el `PUT` lo rechace con 400 (el cierre de D no puede pasar la apertura de D+1, con el default de 08:00 para un día sin fila y sin restricción si D+1 está cerrado), así el módulo nunca tiene dos filas aplicables a la vez.
