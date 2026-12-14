# Propuesta: tarjetas-grilla-filtro-cancha

Cambio posterior a `panel-dueno-recaudacion` (N.º 12, archivado el 2026-12-14). Base: `desarrollo` en `c354a69`. Fuente: `exploration.md` de este cambio (2026-12-14; Engram `sdd/tarjetas-grilla-filtro-cancha/explore`, #231), con las rutas y líneas verificadas allí, y las decisiones del usuario del 2026-12-14.

## Intención

Pedido del usuario: "Así se ven las tarjetas en la grilla cuando hay muchas canchas y reservas. Quiero que tengan un tamaño acorde, simétrico, y que no se rompan nunca, por más canchas o reservas que haya. De última que haya más scroll, pero que la tarjeta se vea clara y bien. Además quiero que en 'mis reservas' también se pueda filtrar por cancha para el canchero."

Dos problemas del panel del dueño:

- **Tarjetas de la "Grilla del Día" sin tamaño propio.** La celda ocupada (`frontend/src/pages/AdminDashboard.tsx:1130-1224`) no tiene alto fijo: apila nombre, insignia, teléfono, chips de seña y estado (sin `nowrap`, se parten en dos líneas), el bloque de `CobroReserva` (~130 px con sus botones) y el pie de acciones. Según la variante, la tarjeta mide de ~70 px a ~285 px y la fila hasta ~305 px (medición del usuario en su captura: ~290 px); la celda libre mide 40 px. Como el alto de cada fila lo fija la tarjeta más alta, la grilla queda asimétrica: filas de alturas muy distintas y tarjetas vecinas de tamaños dispares. Además el encabezado de canchas no queda fijo al desplazarse en vertical (`:1084`) y el contenedor solo tiene `overflow-x-auto` (`:1073`).
- **"Todas las Reservas" sin filtro por cancha.** El historial del dueño se filtra por día o por mes (ADM-008, ADM-013), pero no por cancha; con muchas canchas, el canchero no puede ver el historial de una sola.

Por qué ahora: N.º 12 dejó la grilla simétrica en ancho, pero no en alto; y los cambios siguientes de la hoja de ruta (`horarios-por-cancha`, `bloqueo-de-turnos`) vuelven a tocar ADM-012 y ADM-013, así que conviene fijar antes la forma de la tarjeta y del filtro.

Éxito: con cualquier cantidad de canchas y reservas, todas las filas de la grilla miden lo mismo, cada tarjeta se lee clara y nunca se deforma (lo que no entra se recorta), la grilla se desplaza en los dos ejes con encabezado y horario fijos, el detalle y el cobro siguen accesibles desde una ventana de detalle, y el historial se filtra por cancha, combinado con día o mes.

## Decisiones confirmadas (no se reabren)

El usuario cerró estas decisiones el 2026-12-14, sobre D1 a D3 de `exploration.md`.

| N.º | Punto | Resolución |
|---|---|---|
| 1 (D1) | Diseño de la tarjeta | Compacta, de tamaño fijo, con el detalle al tocarla (opción A). Muestra nombre, insignia de invitado, un solo chip de estado de cobro resumido (p. ej. "Pagada", "Seña $300 · Saldo $700", "Pendiente de pago") y precio, más WhatsApp (icono con `aria-label`), marcar jugado y cancelar a un clic. El detalle (teléfono, "En línea / Saldo / medio", fecha y hora del cobro, registrar, cambiar y borrar cobro) se abre en una ventana de detalle accesible: `role="dialog"`, `aria-modal`, foco atrapado y devuelto al cerrar, cierre con Esc. Un botón "Cobrar" directo en la tarjeta cuando hay saldo es una mejora a evaluar en el diseño, no un requisito, salvo que el diseño lo justifique por el costo de clics. |
| 2 (D2) | Dimensiones | Fila fija de ~112 px y columna de canchas de ~200 px (hoy 176 px). Todas las filas miden lo mismo, ocupadas o libres ("Libre" y "No disponible" con el mismo alto). Scroll en los dos ejes dentro de un contenedor con alto máximo, con el encabezado de canchas fijo arriba y la columna de horas fija a la izquierda. Nombres largos y chips truncados (`truncate`): nunca se parten ni hacen crecer la tarjeta. |
| 3 (D3) | Filtro por cancha | Del lado del servidor: parámetro `courtId` opcional en `GET /api/v1/bookings/admin/all`, combinable con `date` o `month` (que siguen siendo excluyentes entre sí). Selección única con la opción "Todas las canchas". Cancha ajena o inexistente: 404 con el mismo mensaje ("ajeno ≡ inexistente", `backend/src/modules/negocios/pertenencia.ts`). UUID inválido o parámetro repetido: 400. El selector ofrece todas las canchas del negocio, incluidas las inactivas marcadas "(inactiva)", con el nombre del complejo si el negocio tiene más de uno. |
| 4 | Estadísticas con cancha elegida | Siguen siendo de todo el negocio, con el título aclarado "(todas las canchas)". No se extienden `/admin/metrics` ni `/admin/recaudacion`. |

## Suposiciones explícitas

1. "Mis reservas" del canchero es la pestaña "Todas las Reservas" del panel del dueño (ADM-013), no la pantalla `/mis-reservas` del jugador (`MyBookingsPage.tsx`).
2. El filtro por cancha es solo para ese historial: la "Grilla del Día" no se filtra por cancha.
3. Las filas de "Todas las Reservas" siguen siendo filas: no se convierten a tarjetas de tamaño fijo.
4. No cambia el comportamiento de la API de cobro (PAG-030, PAG-031) ni la regla de qué reservas aparecen en la grilla (RES-013: solo `PENDING` vigente, `CONFIRMED` y `COMPLETED`).
5. "Desmarcar jugado" (RES-022) ocupa en la tarjeta el mismo lugar que "Marcar como jugado" en una `COMPLETED`, también a un clic. El decisor 1 no lo nombra; si el diseño necesita moverlo a la ventana de detalle, lo plantea como punto abierto.

## Alcance

### Dentro del alcance

- **T1. `courtId` en el listado del dueño (backend, TDD estricto).**
  - `listadoAdminSchema` (`booking.dto.ts:55-62`) acepta `courtId: uuidSchema(...).optional()`; el `refine` excluyente entre `date` y `month` se conserva; un parámetro repetido (llega como arreglo) o un UUID inválido dan 400.
  - El servicio verifica la pertenencia con `buscarCanchaPropia(idNegocio, courtId)` (`pertenencia.ts:29-44`) antes de listar: ajena o inexistente, 404 con el mismo mensaje. Luego agrega `courtId` al `where` junto a `negocioId` y al rango de `rangoDelListado` (`booking.service.ts:280-293`, `filtrosReserva.ts:31-47`). Una cancha inactiva propia es válida.
  - El controlador (`booking.controller.ts:99-111`) solo pasa el parámetro validado; sin lógica de negocio.
  - Pruebas en `backend/tests/listadoAdminFiltros.test.ts` contra la base descartable: solo, con `date`, con `month`, cancha inactiva, cancha de otro negocio, cancha inexistente, UUID inválido, parámetro repetido, sin `courtId` igual que hoy.
- **T2. Selector de cancha en "Todas las Reservas" (frontend).**
  - Selector de selección única con "Todas las canchas" (inicial), todas las canchas del negocio desde `GET /admin/complexes` (ya pedido al montar, `AdminDashboard.tsx:434-457`), las inactivas con "(inactiva)" y el nombre del complejo si hay más de uno.
  - `utils/filtroReservas.ts` arma la consulta combinando el modo (Todas, Día, Mes) con `courtId`; en modo "Todas" con cancha elegida se pide solo `?courtId=`. Se vuelve a pedir al cambiar la cancha.
  - Mensaje de lista vacía que contemple la cancha elegida (texto exacto en specs).
  - Tarjetas de estadísticas del período (ADM-035) con el título aclarado "(todas las canchas)" cuando hay una cancha elegida; los pedidos de estadísticas no cambian.
- **T3. Tarjeta compacta, grilla de alto fijo y ventana de detalle (frontend).** Partible en dos tramos (ver "Enfoque"):
  - Componente nuevo de tarjeta de la grilla (p. ej. `components/TarjetaReservaGrilla.tsx`) de alto fijo, con nombre truncado, insignia de invitado, un chip de estado de cobro resumido, precio y acciones a un clic (WhatsApp con `aria-label`, jugado o desmarcar, cancelar). Al tocarla abre el detalle.
  - Resumen del estado de cobro como función pura (p. ej. en `utils/cobroPanel.ts`), a partir de los datos que hoy usa `CobroReserva`.
  - Grilla: constantes de alto de fila (~112 px) y ancho de columna (~200 px) en `utils/canchasPanel.ts`; todas las celdas del mismo alto; contenedor con alto máximo y `overflow` en los dos ejes; encabezado `sticky top-0` y columna de horas `sticky left-0`, con la esquina por encima de ambos.
  - Componente nuevo de ventana de detalle (p. ej. `components/DetalleReservaModal.tsx`) accesible, que reutiliza `CobroReserva` y `BotonWhatsApp` y muestra teléfono, "En línea / Saldo / medio", fecha y hora del cobro, y registrar, cambiar y borrar cobro.
- **Specs.** Delta specs de `administracion` y `reservas` (ver "Capacidades").

### Fuera del alcance

- Filtrar la "Grilla del Día" por cancha.
- Convertir las filas de "Todas las Reservas" en tarjetas.
- Selección múltiple de canchas.
- Extender `/admin/metrics` o `/admin/recaudacion` con `courtId` (estadísticas por cancha): queda para un cambio posterior.
- Cambios en la API de cobro (PAG-030, PAG-031) o en qué reservas aparecen en la grilla (RES-013).
- Filtros en `/mis-reservas` del jugador (siguen en `pagina-publica-negocio`).
- Volver accesible el modal actual de turno manual (`AdminDashboard.tsx:1622`, sin `role="dialog"` ni `aria-modal`): se registra como pendiente; el diseño puede reutilizar la misma base si sale gratis.
- Paginación del historial.
- Pruebas automáticas del frontend (`calidad-ci`).
- Migraciones o índices nuevos: no se prevén (el filtro usa columnas existentes).

## Capacidades

### Capacidades nuevas

Ninguna. Todo cae dentro de `administracion` y `reservas`.

### Capacidades modificadas

- `administracion`:
  - **ADM-008** (modificado): parámetro opcional `courtId`, combinable con `date` o `month`; 404 igual para cancha ajena o inexistente; 400 por UUID inválido o parámetro repetido; sin `courtId`, el listado de hoy.
  - **ADM-012** (modificado): la celda ocupada muestra la tarjeta compacta (nombre, insignia, estado de cobro resumido y precio) en vez de los datos de cobro completos de ADM-025; se reescribe el escenario "Pago por Mercado Pago" (hoy "la celda dice 'Mercado Pago'") para que el medio se lea en el chip resumido o en el detalle, según fije la spec; columna mínima de ~200 px.
  - **ADM-044** (nuevo, número a confirmar en specs): grilla de alto fijo. Todas las filas con el mismo alto, ocupadas, "Libre" o "No disponible"; tarjeta de tamaño fijo con recorte de textos y chips; scroll en los dos ejes en un contenedor con alto máximo, encabezado de canchas fijo arriba y horario fijo a la izquierda; escenarios con 12 o más canchas, nombres largos, todas las variantes de reserva y 375 px.
  - **ADM-045** (nuevo, número a confirmar en specs): ventana de detalle de la reserva de la grilla. Se abre al tocar la tarjeta; `role="dialog"`, `aria-modal`, nombre accesible, foco atrapado y devuelto a la tarjeta, cierre con Esc y con un botón; contenido del detalle y operaciones de cobro; tras una operación refleja los datos del servidor en la ventana y en la tarjeta.
  - **ADM-016** (modificado solo en la grilla): el teléfono pasa de la celda a la ventana de detalle; la insignia de invitado, el nombre, el estado de la seña (dentro del chip resumido) y el botón de contacto siguen en la tarjeta. "Todas las Reservas" no cambia.
  - **ADM-025** (modificado solo en la grilla): en la grilla, el cobro se ve resumido en la tarjeta y se opera desde la ventana de detalle; en "Todas las Reservas" sigue igual. Los escenarios que asumen los botones a la vista en la grilla pasan a "desde el detalle".
  - **ADM-013** (modificado): selector de cancha con "Todas las canchas", inactivas marcadas y nombre del complejo; combinación con los tres modos; mensaje de lista vacía con cancha elegida.
  - **ADM-035** (modificado): en "Todas las Reservas", con una cancha elegida, las tarjetas siguen siendo de todo el negocio y su título agrega "(todas las canchas)".
  - Sin cambio: ADM-014, ADM-017, ADM-024, ADM-034, ADM-036 a ADM-043.
- `reservas`:
  - **RES-022** (modificado solo en lo que cambia por la ventana): "Marcar como jugado", "Desmarcar jugado" y "Cancelar turno" siguen en la tarjeta a un clic; se aclara que la tarjeta abre la ventana de detalle (ADM-045) y que el cobro se opera desde allí (ADM-025). Si la suposición 5 se confirma, el comportamiento de las acciones no cambia y el ajuste es solo de redacción.
  - Sin cambio: RES-013, RES-016, RES-017.
- `pagos`: sin cambios (PAG-030, PAG-031, PAG-032).

## Enfoque

- **Filtro en el servidor.** `courtId` se suma al `where` junto al aislamiento por negocio, como `date` y `month`; la pertenencia se valida con la función ya usada en el proyecto (`buscarCanchaPropia`) para devolver 404 uniforme y no una lista vacía engañosa. Validación en el DTO con zod (`uuidSchema`), sin `any`. TDD estricto: RED con las pruebas de rutas y aislamiento antes de tocar el servicio.
- **Tarjeta sin detalle inline.** La tarjeta pasa a un componente propio de alto fijo (`h-*` y `overflow-hidden`), con una sola fila por bloque y `truncate` en cada texto, de modo que ningún contenido pueda cambiar su alto. El estado de cobro se resume con una función pura para que la tarjeta y la ventana usen el mismo criterio. `CobroReserva` no se reescribe: se mueve a la ventana.
- **Grilla de alto fijo con sticky en dos ejes.** Un único contenedor de scroll (alto máximo tipo `calc(100vh - X)`, `overflow-auto`) para que `sticky top-0` del encabezado y `sticky left-0` de la hora funcionen a la vez; la esquina con un `z-index` mayor; fondos opacos en ambos. Las constantes de alto y ancho viven en `utils/canchasPanel.ts` junto al ancho mínimo actual.
- **Ventana de detalle accesible sin librería nueva.** El diseño elige entre el elemento nativo `<dialog>` con `showModal()` (Esc e inercia del fondo nativos; la devolución del foco se hace a mano) o un componente propio con trampa de foco; ambos sin dependencias nuevas. Context7 no estuvo disponible en las sesiones anteriores: el soporte se confirma en el navegador.
- **Costo de clics.** Hoy cobrar cuesta 2 clics ("Registrar cobro" y el medio); con la ventana pasa a 3 (tarjeta, "Registrar cobro", medio). El diseño evalúa el atajo "Cobrar" en la tarjeta cuando hay saldo, contra el espacio disponible en ~96 px de tarjeta.
- **Frontend sin pruebas automáticas.** Lint, build y guiones del navegador (backend en 3100 contra `reservas_prueba` y `vite preview` en 4173).
- **Entrega.** Estrategia `ask-on-risk`; un commit por tramo en `desarrollo`, hecho por el usuario, sin PR. Orden: T1, T2, T3a, T3b. T1 y T2 no dependen de T3. Cada tramo deja el panel funcional:
  - **T3a, ventana de detalle:** el componente de la ventana, abierto desde la tarjeta actual (que conserva su contenido), con el cobro y el teléfono operables allí. El panel sigue completo.
  - **T3b, tarjeta compacta y grilla de alto fijo:** la tarjeta nueva reemplaza la celda, quita de la celda lo que ya vive en la ventana y fija alto, ancho, scroll y sticky.
  - Si se hiciera T3b antes que T3a, un commit intermedio dejaría el cobro inaccesible desde la grilla; por eso la ventana va primero.

### Tamaño estimado

| Tramo | Contenido | Líneas aprox. |
|---|---|---|
| T1 | DTO, servicio, controlador y pruebas de `courtId` (TDD estricto, casi todo pruebas) | ~220-280 |
| T2 | Selector, `filtroReservas.ts`, cableado en `AdminDashboard.tsx`, mensaje vacío, título "(todas las canchas)" | ~120-160 |
| T3a | Ventana de detalle accesible, reutilizando `CobroReserva` y `BotonWhatsApp`, abierta desde la tarjeta actual | ~180-220 |
| T3b | Tarjeta compacta, resumen de cobro, constantes y grilla de alto fijo con sticky en dos ejes | ~220-260 |
| Total | | ~740-920 |

Riesgo contra el presupuesto de 400: alto para el total, bajo por tramo con la partición propuesta. T3 en un solo commit (~380-450) podría superar el presupuesto y necesitar `size:exception`; con T3a y T3b no hace falta. La cadena se confirma con el usuario antes de aplicar (`ask-on-risk`).

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/src/modules/bookings/booking.dto.ts` | Modificado | `courtId` en `listadoAdminSchema` |
| `backend/src/modules/bookings/booking.service.ts`, `filtrosReserva.ts` | Modificado | Pertenencia de la cancha y filtro en `getAllBookingsForAdmin` |
| `backend/src/modules/bookings/booking.controller.ts` | Modificado (mínimo) | Pasa el parámetro validado |
| `backend/src/modules/negocios/pertenencia.ts` | Sin cambio previsto | Se reutiliza `buscarCanchaPropia` |
| `backend/tests/listadoAdminFiltros.test.ts` | Modificado | Casos de `courtId` |
| `frontend/src/utils/filtroReservas.ts` | Modificado | Consulta con `courtId` |
| `frontend/src/utils/cobroPanel.ts` | Modificado | Resumen del estado de cobro |
| `frontend/src/utils/canchasPanel.ts` | Modificado | Constantes de alto de fila y ancho de columna |
| `frontend/src/components/TarjetaReservaGrilla.tsx` (nombre a fijar) | Nuevo | Tarjeta compacta de alto fijo |
| `frontend/src/components/DetalleReservaModal.tsx` (nombre a fijar) | Nuevo | Ventana de detalle accesible |
| `frontend/src/components/CobroReserva.tsx` | Sin cambio o mínimo | Se usa dentro de la ventana |
| `frontend/src/components/EstadisticasDelPeriodo.tsx` | Modificado (mínimo) | Título "(todas las canchas)" |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado | Grilla, selector de cancha y cableado de la ventana |
| `frontend/src/types/index.ts` | Modificado (quizá) | Tipos del resumen de cobro o del filtro |
| `openspec/specs/{administracion,reservas}` | Modificado al archivar | Delta specs de este cambio |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| La ventana de detalle no cumple la accesibilidad (foco, Esc, `aria-modal`); el modal actual de turno manual no la cumple y sirve de mal ejemplo | Media | Requisito propio (ADM-045) con escenarios de foco y Esc; guion de teclado en el navegador; no copiar el modal actual |
| Sticky vertical y horizontal a la vez fallan si hay más de un contenedor de scroll o fondos transparentes; en 375 px el contenedor de alto máximo puede quedar muy bajo | Media | Un solo contenedor de scroll con alto máximo; fondos opacos y `z-index` en la esquina; guion a 375 px y en pantalla ancha |
| Cobrar pasa de 2 a 3 clics | Alta (aceptado) | El diseño evalúa el atajo "Cobrar" en la tarjeta; si no entra en ~96 px, se acepta el costo |
| Una tarjeta fija trunca nombres largos y oculta el detalle de un vistazo | Media | `title` con el texto completo en nombres truncados; el detalle siempre a un toque |
| Reescritura de escenarios de ADM-012 ("la celda dice 'Mercado Pago'") y ADM-025 (botones a la vista en la grilla); la fusión al archivar rechaza el formato `### ID:` | Alta | Delta specs con "(Previously: ...)"; fusión con el puente de formato ya usado en `edicion-canchas` y `politica-cobro` |
| La carga de `/admin/complexes` falla en silencio (`AdminDashboard.tsx:448-452`) y el selector queda solo con "Todas las canchas" | Media | El diseño decide si muestra un aviso; el historial sigue funcionando sin filtro |
| Las estadísticas con cancha elegida confunden si no se aclara su alcance | Media | Título "(todas las canchas)" (decisión 4) |
| `buscarCanchaPropia` podría filtrar por `isActive` y rechazar una cancha inactiva propia | Baja | Verificarlo en el diseño; prueba específica de cancha inactiva en T1 |
| `AdminDashboard.tsx` sigue creciendo | Media | Tarjeta y ventana en componentes propios; el cableado queda en el panel |
| Frontend sin pruebas automáticas | Media | Lint, build y guiones del navegador con todas las variantes |

## Plan de reversa

Cada tramo es un commit independiente en `desarrollo`, sin migraciones:

- T3b: `git revert`; la celda vuelve a la tarjeta actual (con la ventana de T3a disponible) y la grilla a su alto variable.
- T3a: `git revert` (después de revertir T3b); desaparece la ventana y la celda queda como hoy.
- T2: `git revert`; el historial pierde el selector; el backend sigue aceptando `courtId` sin uso.
- T1: `git revert` (después de revertir T2); el listado vuelve a rechazar `courtId` como parámetro desconocido o a ignorarlo, según el esquema actual.

Las delta specs se fusionan recién al archivar. `main` no recibe el cambio hasta completarlo y verificarlo.

## Dependencias

- `panel-dueno-recaudacion` archivado (ya en `desarrollo`): filtro `date` y `month` (ADM-008), `FiltroReservas`, `EstadisticasDelPeriodo` (ADM-035) y la grilla `table-fixed` (ADM-012).
- Base descartable `reservas_prueba` (puerto 5434) para `npm test`.
- Ninguna dependencia externa nueva.

## Criterios de éxito

- [ ] Con 12 o más canchas (una inactiva con reservas ese día) y reservas de todas las variantes (invitado con seña y cobro en el lugar, con cuenta con saldo, `COMPLETED` con cobro, `PENDING` vigente, carga manual del dueño), todas las filas de la grilla tienen el mismo alto, incluidas "Libre" y "No disponible", y ninguna tarjeta cambia de tamaño.
- [ ] Nombres de titular y de cancha largos y chips de estado se recortan en una línea, sin partirse ni ensanchar la columna.
- [ ] Al desplazarse en vertical el encabezado de canchas queda fijo arriba; al desplazarse en horizontal la columna de horas queda fija; ambos opacos, también a 375 px.
- [ ] Desde la tarjeta: WhatsApp, marcar o desmarcar jugado y cancelar a un clic; tocarla abre la ventana de detalle con teléfono, "En línea / Saldo / medio" y fecha y hora del cobro.
- [ ] Desde la ventana se registra, cambia y borra el cobro; la ventana y la tarjeta reflejan la respuesta del servidor y las tarjetas del día se refrescan (ADM-035).
- [ ] La ventana tiene `role="dialog"`, `aria-modal`, atrapa el foco, se cierra con Esc y devuelve el foco a la tarjeta.
- [ ] `GET /bookings/admin/all?courtId=` devuelve solo reservas de esa cancha, solo o combinado con `date` o `month`; responde 404 igual para cancha ajena o inexistente y 400 por UUID inválido o parámetro repetido; sin `courtId`, lo mismo que hoy.
- [ ] El selector de "Todas las Reservas" ofrece "Todas las canchas" y todas las canchas del negocio, las inactivas marcadas "(inactiva)" y con el complejo si hay más de uno; el listado se vuelve a pedir al cambiar la cancha.
- [ ] Con una cancha elegida en los modos "Día" o "Mes", las tarjetas de estadísticas siguen siendo del negocio y su título dice "(todas las canchas)".
- [ ] `tsc --noEmit`, `test:unit` y `npm test` contra `reservas_prueba` en verde; lint y build del frontend en verde; guiones del navegador de la grilla, la ventana (incluido el teclado) y el filtro por cancha con día y mes, corridos y registrados.

## Decisión menor a confirmar

**Lugar en la hoja de ruta** (`docs/producto/hoja-de-ruta.md`, no editada por esta fase). Recomendación: intercalarlo como **N.º 13** y correr los siguientes un número (`horarios-por-cancha` pasa a N.º 14, `bloqueo-de-turnos` a N.º 15, etc.), como se hizo el 2026-12-03 y el 2026-12-11; tiene sentido porque `bloqueo-de-turnos` modifica ADM-012 y ADM-013 y conviene que parta de la tarjeta y el filtro nuevos. Alternativa: registrarlo como cambio intercalado sin número (p. ej. "12b"), sin renumerar. Decidido: el usuario resolvió el 2026-12-14 intercalarlo como N.º 13 y correr los siguientes un número.

## Puntos abiertos (para el diseño)

1. Atajo "Cobrar" en la tarjeta cuando hay saldo: si entra en ~96 px junto a las demás acciones y si se justifica por el costo de clics.
2. Ventana nativa `<dialog>` con `showModal()` o componente propio con trampa de foco; devolución del foco y comportamiento al cerrar tras una operación.
3. Texto exacto del chip resumido para cada combinación (seña pendiente, seña pagada con saldo, total pagado, cobrado en el lugar con su medio, sin monto en línea, `PENDING` vigente) y si el chip incluye el medio final ("Mercado Pago", "Efectivo") para sostener el escenario reescrito de ADM-012.
4. Alto máximo del contenedor de la grilla (`calc(100vh - X)`) y alto exacto de la tarjeta (~96 px) dentro de la fila de ~112 px.
5. Aviso cuando falla `/admin/complexes` y el selector queda vacío.
6. Mensaje de lista vacía con cancha elegida en cada modo.
7. Ubicación de "Desmarcar jugado" (suposición 5).
