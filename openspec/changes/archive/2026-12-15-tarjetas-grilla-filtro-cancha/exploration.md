# Exploración: tarjetas-grilla-filtro-cancha

Fecha: 2026-12-14. Espejo en Engram: `sdd/tarjetas-grilla-filtro-cancha/explore` (#231). Exploración de solo lectura; no hay propuesta, specs, diseño ni tareas.

## Pedido del usuario

- Las tarjetas de reserva de la "Grilla del Día" del panel del dueño, con muchas canchas y reservas, se deforman: deben tener un tamaño acorde y simétrico y no romperse nunca; si hace falta, más scroll, pero la tarjeta debe verse clara.
- Filtrar por cancha las reservas del canchero.

## Hallazgos

### La grilla (`frontend/src/pages/AdminDashboard.tsx`)

- El contenedor tiene solo `overflow-x-auto` (:1073). La tabla es `table-fixed` con `minWidth = 96 + n*176` (:1074-1076; `utils/canchasPanel.ts:23-28`). Hay 15 filas, de 08:00 a 22:00 (`timeSlots`, :414-430).
- El `thead` no es sticky en vertical (:1084). La columna de hora sí es sticky a la izquierda (:1086 y :1112).
- La celda ocupada es una tarjeta sin alto fijo (:1130-1224). La celda libre es un `div h-10` con "Libre" o "No disponible" (:1226). El alto de cada fila lo fija la tarjeta más alta de esa fila.
- Bloques de la tarjeta: nombre más `EtiquetaInvitado` (:1137-1148, :191); fila de teléfono, `EtiquetaSena` y chip PENDING (:1150-1162, :197-215; los chips no tienen `nowrap` y se parten en dos líneas); `CobroReserva` (`components/CobroReserva.tsx:43-143`, vía `renderCobro` :677) con "En línea / Saldo / medio", "Cobrado en el lugar (X) el dd/mm/aaaa hh:mm hs", "Registrar cobro", "Cambiar a X" y "Borrar cobro"; pie con precio, `BotonWhatsApp` (:217-241), jugado, desmarcar y cancelar (:1166-1223).
- La grilla no muestra `refundDue` ni `ListaPagos`: eso solo está en "Todas las Reservas" (:1481-1546).
- La agenda diaria excluye CANCELLED y EXPIRED (`booking.service.ts:295-316`, `filtroOcupaTurno`; `getBookingForSlot` :887-915): en la grilla solo aparecen PENDING vigente, CONFIRMED y COMPLETED.
- `CobroReserva` solo se muestra en CONFIRMED y COMPLETED (`utils/cobroPanel.ts:31`). La reserva con cuenta o de carga manual no tiene insignia de invitado. Sin teléfono, o si es del propio dueño, no hay contacto (`contactoDeReserva` :163-180).

### Alto estimado por variante

Cálculo con ~132 px de ancho útil y `text-[10px]` de ~13 px de línea; la celda suma 20 px de padding.

| Variante | Tarjeta | Fila con celda |
|---|---|---|
| Invitado CONFIRMED con cobro en el lugar y seña, con teléfono | ~285 px | ~305 px |
| Invitado CONFIRMED con seña pagada, sin cobro en el lugar | ~215 px | ~235 px |
| Reserva con cuenta CONFIRMED, saldo pendiente, con "Registrar cobro" | ~190 px | ~210 px |
| COMPLETED con cobro | ~200 px | ~220 px |
| PENDING vigente (sin bloque de cobro) | ~100 px | ~120 px |
| Carga manual del dueño o PENDING sin teléfono ni seña | ~70 px | ~90 px |
| Celda "Libre" o "No disponible" | 40 px | ~60 px |

La mayor coincide con lo que mide el usuario en su captura (~290 px). El bloque de cobro con sus botones son unos 130 px, casi la mitad de la tarjeta grande.

- De un vistazo: nombre, insignia INVITADO, estado de cobro resumido, precio.
- Detalle: teléfono, "En línea / Saldo / medio", fecha y hora del cobro.
- Acciones poco frecuentes: Registrar, Cambiar y Borrar cobro. Frecuentes: jugado, cancelar y WhatsApp.

### "Todas las Reservas"

- Es una lista de filas, no de tarjetas (:1407-1572). `FiltroReservas` tiene los modos todas, día y mes; las estadísticas solo aparecen con día o mes (:1417-1427). Carga `GET /bookings/admin/all${consultaDelFiltro}` (:489-515; `utils/filtroReservas.ts:33-37`).
- Backend: `listadoAdminSchema = { date?, month? }` con `refine` excluyente (`booking.dto.ts:55-62`; un parámetro repetido llega como arreglo y da 400). `getAllAdmin` toma el negocio del token con `obtenerIdNegocio(req)` (`booking.controller.ts:99-111`). `getAllBookingsForAdmin` filtra por `{ negocioId, startTime: rango }` (`booking.service.ts:280-293`; `rangoDelListado` en `filtrosReserva.ts:31-47`). Pruebas en `backend/tests/listadoAdminFiltros.test.ts`, contra la base descartable.
- Para `courtId`: agregar `courtId: uuidSchema("El courtId").optional()` al DTO (combinable con `date` o `month`; el `refine` excluyente se conserva), agregarlo al `where` del servicio y validar la pertenencia con `buscarCanchaPropia(idNegocio, courtId)` (`modules/negocios/pertenencia.ts:29-44`): 404 igual para ajena e inexistente. Alternativa: no validar y devolver `[]` (seguro, porque `negocioId` ya está en el `where`, pero no avisa del error). UUID inválido o parámetro repetido da 400.
- Selector de canchas: `GET /admin/complexes` ya se pide al montar (:434-457) y `courts` es el `flatMap` (:348). Incluye las inactivas (`columnasDeLaGrilla` las filtra por `isActive`, `canchasPanel.ts:38-48`). Para el historial hay que ofrecerlas todas, marcando "(inactiva)", y con varios complejos conviene mostrar su nombre.
- Estadísticas del período (`EstadisticasDelPeriodo.tsx:44-73`): piden `/admin/metrics` (cuenta por `createdAt`, `admin.service.ts:273-312`) y `/admin/recaudacion` (tres consultas por fecha de ingreso, `:161-236`). Ninguno acepta `courtId`.
- "Mis reservas": en el menú es la pantalla del jugador (`Navbar.tsx:46-53`, `MyBookingsPage.tsx:153`), sin filtro de cancha. La pestaña del dueño se llama "Todas las Reservas" (ADM-013).

## Requisitos afectados

- ADM-012 (grilla): hoy "DEBE mostrar nombre, datos de cobro de ADM-025 y precio" y el escenario "Pago por Mercado Pago" exige que la celda diga "Mercado Pago". Se modifica si la tarjeta resume. El alto fijo, el sticky vertical y las filas iguales son requisitos nuevos.
- ADM-025: el cobro se ve y se opera "en la grilla y en Todas las Reservas"; sus escenarios asumen los botones a la vista. Con un detalle aparte pasan a "desde el detalle".
- ADM-016: pide en la grilla marca de invitado, nombre, teléfono, seña y botón de contacto; los escenarios cambian si el teléfono pasa al detalle.
- RES-022: acciones de jugado, desmarcar y cancelar en la celda; cambia solo si pasan a un detalle.
- ADM-008 y ADM-013: agregar `courtId` con su 400/404 y el selector de cancha.
- ADM-035: qué cuentan las tarjetas con cancha elegida.
- Sin cambio: ADM-014, ADM-017, ADM-024, PAG-030 y PAG-031.

## Decisiones de producto planteadas (se preguntan de a una)

### D1. Diseño de la tarjeta

| Opción | Clics de acciones | Accesibilidad | Riesgo de rotura | Líneas |
|---|---|---|---|---|
| A: tarjeta fija de ~96 px con lo esencial; detalle y cobro en un modal al tocarla | Jugado, cancelar y WhatsApp: 1. Cobrar, cambiar o borrar cobro: 3 | Exige modal con foco atrapado, Esc, `role="dialog"` y `aria-modal` (el modal actual de turno manual, :1622, no los tiene) | Bajo | ~380-450 |
| B: alto fijo con scroll interno | 1 a 2 | Mala: scroll anidado dentro de una grilla con scroll en dos ejes | Medio | ~80-100 |
| C: bloques colapsados con "Ver más" | Igual que A | Si "Ver más" expande en la celda se rompe el alto fijo; si flota, converge a A | Medio | ~150-250 |
| D: A con panel lateral en vez de modal | Igual que A | No tapa la grilla; cuidar foco y Esc | Bajo | A + ~30 |

Recomendación de la exploración: A, afinada: un solo chip de estado ("Pagada", "Seña $300 · Saldo $700" o "Pendiente de pago"), icono de WhatsApp con `aria-label`, jugado y cancelar; opcional un botón "Cobrar" cuando hay saldo, para que cobrar cueste 2 clics como hoy.

### D2. Dimensiones

Alto de fila fijo de ~112 px (tarjeta ~96 px más padding), igual para "Libre" y "No disponible"; columna de al menos ~200 px (hoy 176); scroll en los dos ejes con encabezado de canchas sticky arriba y columna de hora sticky a la izquierda (la esquina con `z-20`); contenedor con `max-h` tipo `calc(100vh - X)`. Con 15 filas de 112 px son ~1.700 px de alto total. Alternativa: ~96 px si el contenido entra.

### D3. Filtro por cancha

- Backend `courtId` (recomendado: alineado con `date` y `month`, con TDD, menos datos; ~220-280 líneas, casi todas de prueba) o solo cliente (~30-50 líneas, pero el listado no tiene paginación).
- Selección única con "Todas las canchas" (recomendado) frente a múltiple.
- Independiente de día y mes; con el modo "Todas" más cancha se pide solo `?courtId=`.
- Cancha ajena o inexistente: 404 con el mismo mensaje (recomendado, por la regla del proyecto) o lista vacía.
- Estadísticas con cancha elegida: (1) dejarlas del negocio y aclarar "(todas las canchas)" en el título (recomendado); (2) ocultarlas; (3) extender `/admin/metrics` y `/admin/recaudacion` con `courtId` (~+150 líneas; para un cambio posterior).

## Alcance estimado por tramo (~400 líneas)

- T1, backend `courtId` con TDD estricto: `booking.dto.ts` (+6), `booking.service.ts` y `filtrosReserva.ts` (+15), `listadoAdminFiltros.test.ts` (+200). ~220-280.
- T2, frontend del filtro: selector de cancha, `utils/filtroReservas.ts`, cableado en `AdminDashboard.tsx` (:381-383, :489-515, :1409), mensaje de lista vacía. ~120-160.
- T3, tarjeta y grilla (partible en T3a y T3b): T3a `TarjetaReservaGrilla.tsx` nueva (~90), resumen de estado en `cobroPanel.ts` (~40), constantes de alto y ancho, grilla de alto fijo con sticky en dos ejes; T3b `DetalleReservaModal.tsx` (~150) reutilizando `CobroReserva` y `BotonWhatsApp`. ~380-450.
- Total ~720-890 líneas: tres tramos, o cuatro con T3 partido.
- Verificación: sin tests de frontend hasta `calidad-ci`; guiones del navegador con 12 o más canchas (una inactiva) y reservas de todas las variantes (alto igual por fila, encabezado y hora fijos al scrollear, nombres largos, cobro desde el detalle, `courtId` con día y mes); backend con `tsc`, `test:unit` y `npm test`.

## Suposiciones a confirmar

1. "Mis reservas" del canchero es la pestaña "Todas las Reservas" y no `/mis-reservas` del jugador.
2. El filtro por cancha es solo para el historial; no se pidió filtrar la grilla del día por cancha.
3. "Más scroll" significa aceptar scroll vertical con filas de alto fijo; falta confirmar ~96 px o ~112 px.
4. Con cancha elegida, las tarjetas de estadísticas pueden seguir siendo del negocio con el título aclarado.
5. No se pidió cambiar las filas de "Todas las Reservas" a tarjetas de tamaño fijo.

## Riesgos

- El modal actual de turno manual no tiene `role="dialog"` ni `aria-modal`; el detalle nuevo debe cumplirlos.
- Cobrar pasa de 2 a 3 clics con la opción A (mitigable con un atajo "Cobrar").
- El sticky vertical exige un contenedor con alto máximo; probar en 375 px.
- Los escenarios de ADM-025 y "la celda dice Mercado Pago" de ADM-012 deben reescribirse en las delta specs; la fusión necesita el puente de formato.
- Con cancha elegida, las estadísticas pueden confundir si no se aclara su alcance.
- Una tarjeta fija trunca nombres largos y no muestra el detalle de un vistazo.
- La carga de `/admin/complexes` falla en silencio (:448-452): sin ella el selector queda vacío.
