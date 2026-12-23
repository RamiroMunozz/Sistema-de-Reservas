# Exploración: panel-estados-filtros-animaciones (N.º 18)

Fecha: 2026-12-23. HEAD `1a4cead`. Solo lectura: no se ejecutó la aplicación ni pruebas. Rutas relativas a la raíz. AD = `frontend/src/pages/AdminDashboard.tsx`; specs adm = `openspec/specs/administracion/spec.md`. Fuente: Engram `sdd/panel-estados-filtros-animaciones/explore` (#289).

Las recomendaciones y las decisiones abiertas son las del momento de explorar. Lo resuelto después está en la última sección, que prevalece.

## Estado actual y áreas afectadas

- "Todas las Reservas": filtros Todas/Día/Mes y cancha van al servidor (`consultaDelFiltro`, `frontend/src/utils/filtroReservas.ts:36-46`; AD:599-630). `GET /bookings/admin/all` no tiene paginación (`backend/src/modules/bookings/booking.service.ts:310-335`; ADM-008). No hay filtro por estado ni por cobro.
- Grilla del día: AD:1366-1525; tarjeta en `frontend/src/components/TarjetaReservaGrilla.tsx`.
- Estadísticas: `TableroEstadisticas.tsx`, `TarjetasDelTablero.tsx`, `GraficosDelTablero.tsx`, `GraficoColumnas.tsx`, `BarraComposicion.tsx`, `GraficoBarrasHorizontales.tsx`, `TablaDelGrafico.tsx`, `utils/graficos.ts`.
- No hace falta backend en ningún punto.

## (a) Filtro por estado

Hechos:

- El servidor ya devuelve el estado efectivo: una `PENDING` vencida llega como `EXPIRED` (`estadoSena.ts:26-34`, `vistaAdmin.ts:97`; ADM-008). El listado excluye `BLOCKED`.
- La lista completa de la combinación día/mes/cancha llega al navegador.
- Las mutaciones (cancelar, cobro, reembolso) reemplazan la reserva en `allBookings` (AD:729-731, 759-760, 1022-1024), así que un filtro en el cliente se reaplica solo.
- Los datos de cobro ya llegan: `saldoPendiente`, `cobradoOnline`, `medioFinal`, `refundDue` (`vistaAdmin.ts:108-119`).

| Opción | A favor | En contra | Esfuerzo |
|---|---|---|---|
| Cliente | Sin pedidos ni backend; se combina con día, mes y cancha filtrando su resultado; `EXPIRED` ya resuelto | Si algún día se pagina, hay que moverlo | Bajo |
| Servidor (`status=`) | Menos datos | El estado efectivo exige condiciones sobre `status` y `expiresAt`, DTO, pruebas y specs nuevas | Medio |

Recomendación: cliente.

- Selección única: Todas, Pendiente, Confirmada, Completada, Cancelada, Vencida (rótulos de ADM-013).
- Se conserva al cambiar de modo, fecha, cancha y pestaña, como `filtroHistorial` y `canchaHistorial`.
- Cobro aparte (segundo control, Y lógico): "Pagada" = `CONFIRMED|COMPLETED` con `saldoPendiente <= 0`; "Con saldo" = los mismos estados con saldo > 0; "Seña sin reembolsar" = `refundDue === "AT_DISCRETION"` (texto de AD:1816). `saldoPendiente` solo mira cobros, no el estado (`politicaCobro.ts:87-93`): sin restringir por estado, una cancelada figuraría "Con saldo". Falta decidir si "Reembolso obligatorio" (`REQUIRED`) entra.
- Reutilizar de "Mis reservas" el patrón, no la lógica: módulo puro con opciones, predicado y mensaje vacío (`utils/filtroMisReservas.ts:15-99`) y grupo de botones con `aria-pressed` (`MyBookingsPage.tsx:184-204`). No reutilizar `tienePagoEnLinea` ni la agrupación "Confirmadas incluye jugadas".
- Cuidados: distinguir lista vacía del servidor (`mensajeSinReservas`) de filtro sin resultados; `avisoReembolso` está dentro de la rama con reservas (AD:1765-1774) y no debe perderse si el filtro deja la lista vacía; las tarjetas de estadísticas no cambian con este filtro (ADM-035); una `PENDING` que vence con la pantalla abierta sigue "Pendiente" hasta el siguiente pedido.
- Specs: ADM-013 (o requisito nuevo). La hoja de ruta cita ADM-045 (ventana de detalle); no se ve que el filtro la afecte.

## (b) Colores por estado en la grilla

Contradicción: ADM-060 dice "La tarjeta de la grilla NO DEBE ganar una línea ni un color por el estado de la reserva" (specs adm:3582). La hoja de ruta lista ADM-012 y ADM-044; también habría que modificar ADM-060 (no lo menciona).

Estados que llegan: `PENDING` vigente, `CONFIRMED`, `COMPLETED` y `BLOCKED` (celda propia). `CANCELLED` y `EXPIRED` no aparecen: el servidor los excluye (`filtrosReserva.ts:16-19`, `booking.service.ts:348`) y el cliente también (`grillaDelDia.ts:23-24`).

Qué los distingue hoy:

| Estado | Señales actuales |
|---|---|
| `PENDING` | Chip "Pendiente de pago" con línea de aviso (`cobroPanel.ts:109-111`); sin botón de jugado (AD:1476-1482) |
| `CONFIRMED` | Chip "Saldo", "Seña y saldo" (info) o "Pagada" (éxito); botón "Marcar como jugado" |
| `COMPLETED` | Fondo y texto atenuados (`TarjetaReservaGrilla.tsx:58-62`); botón "Desmarcar jugado"; mismo chip |
| `BLOCKED` | Borde doble, fondo y rótulo (`CeldaBloqueoGrilla.tsx:33`) |

El chip cubre cobro, no asistencia. El único par débil es Confirmada/Completada (atenuado e icono). El nombre accesible del botón principal incluye el chip pero no "jugada" (`TarjetaReservaGrilla.tsx:53`).

| Alternativa | A favor | En contra | Specs | Líneas |
|---|---|---|---|---|
| 1. No hacerlo | Respeta ADM-060, recién decidido | El pedido queda sin cambio visible | Ninguna | 0 |
| 2. Solo marcar la jugada: palabra o icono "Jugada" en la línea del nombre, sin color nuevo, y en el nombre accesible | Resuelve el único par débil | Quita espacio al nombre (se suma a "Invitado") | ADM-012; ADM-060 si lleva línea | 15-30 |
| 3. Palabra de estado con línea de color en las tres | Cumple el pedido literal | Dos líneas de color con significados distintos (éxito es "Confirmada" y "Pagada"); no puede ganar una fila en 96 px fijos sin revisar ADM-044 | ADM-012, 044, 060 | 40-70 |
| 4. Barra lateral o borde de color por estado | Se ve de lejos | Color sin texto exige otra señal; choca con el estilo sobrio | ADM-012, 044, 060 | 30-60 |

Recomendación: 1, o 2 si al usuario le cuesta distinguir las jugadas. Los tokens de estado ya se miden a 4,5:1 sobre las tres superficies (`scripts/contraste.mjs:38-50`).

## (c) Animaciones

Hechos:

- Hoy solo hay `motion-safe:animate-pulse` en esqueletos y `motion-safe:transition-[width]` en dos gráficos (`GraficoBarrasHorizontales.tsx:74`, `BarraComposicion.tsx:71`), que no se ve en el primer dibujo. No hay `IntersectionObserver` ni `@keyframes` propios en los componentes.
- ADM-042 ya exige respetar `prefers-reduced-motion` (specs adm:2439).
- `TableroEstadisticas` se desmonta al cambiar de pestaña (AD:1220-1226): sus datos y gráficos se montan de cero. Al cambiar de mes pasa por esqueleto (`TableroEstadisticas.tsx:97-103`) y los gráficos se vuelven a montar. Cambiar de día dentro del mes o el refresco por `version` no los remonta. Pasar de "Mes" a "Día" monta tarjetas nuevas.

| Opción | A favor | En contra | Esfuerzo |
|---|---|---|---|
| CSS (`@keyframes`, opacidad y `transform`) más `IntersectionObserver` en un hook propio; contadores con `requestAnimationFrame` | Sin dependencias | Hay que manejar "una vez" y movimiento reducido | Medio |
| Solo CSS al montar | Muy chico | No cumple "al entrar en el viewport"; se repite en cada montaje | Bajo |
| Librería de animación | Menos código propio | Dependencia nueva, descartada | - |

Recomendación: la primera, solo en "Estadísticas" (las tarjetas de grilla e historial quedan fuera).

- Una vez por carga de página: registro a nivel de módulo, leído con inicializador perezoso de `useState` y escrito desde un efecto o el callback del observador. No leer refs durante el render.
- Hooks: `setState` solo en callbacks (observador, `requestAnimationFrame`), nunca en el cuerpo del efecto; desconectar el observador y cancelar el cuadro en la limpieza. Sin observador disponible, mostrar el estado final desde el inicializador.
- Movimiento reducido: sin estado oculto inicial ni contador (`motion-safe:` y `matchMedia` para el contador).
- Accesibilidad: no usar `display:none` ni `visibility:hidden`; no animar las tablas; el contador anima una copia `aria-hidden` y deja el valor final en `sr-only`; `role="img"`, resúmenes y `<title>` no cambian.
- SVG: animar las barras desde la línea cero (`yCero`, `GraficoColumnas.tsx:84`), no desde abajo, por las devoluciones negativas. Sin probar.
- Cambios de filtro: tras la primera animación, los datos nuevos aparecen sin animar.
- Modifica ADM-041 a ADM-043 (o un requisito nuevo), no hace falta tocar ADM-035 a ADM-040.

## (d) Grilla horizontal

Grilla del dueño ("horizontal" = horas en columnas, canchas en filas):

- Lógica pura en índices lógicos: `celdaDeLaGrilla(fila, cancha, ...)` (`grillaDelDia.ts:67-89`), rectángulo y turnos (`seleccionGrilla.ts:38-95`), y el arrastre lee `data-fila`/`data-columna` (`useArrastreSeleccion.ts:54-60`). Si "fila" sigue significando hora, la selección por rectángulo no cambia.
- Cambia: el render de la tabla (AD:1371-1524), `colgroup` y anchos (`canchasPanel.ts:24-33`), encabezados fijos, orden de `Tab` (pasa a recorrer una cancha y luego la siguiente), y el autoscroll mide `thead` y el primer `th` (`useArrastreSeleccion.ts:134-135`): la estructura sirve si se conserva, pero hay que verificarlo.
- 15 horas a 200 px dan unos 3.000 px de ancho; achicar la tarjeta choca con ADM-044.
- Specs: ADM-012, 044, 048, 049 y 050. Estimado 250-450 líneas más repetir los guiones de bloqueo con táctil real.
- La hoja de ruta dice que obliga a rehacer selección y arrastre; por lectura del código eso parece exagerado (no verificado en ejecución). El costo principal es maquetado, especificación y verificación.

`BookingsPage`: hoy cada cancha muestra sus turnos en `grid-cols-3` (línea 523). "Horizontal" = una tira de botones desplazable por cancha (20-50 líneas), o una matriz cancha por hora para toda la página (200 o más). RES-020 pide orden ascendente y no fija la disposición.

Recomendación: si el pedido es la lista del jugador, tira horizontal; si es la grilla del dueño, cambio aparte.

## (e) "Ingresos por día"

Hechos:

- `GraficosDelTablero.tsx:66-95` arma una columna por día de `recaudacion.porDia`, con series "En línea" y "En el lugar" y el negativo "Devuelto".
- `GraficoColumnas.tsx:86-101` arma la tabla con todos los días y columnas En línea, En el lugar, Devuelto y Neto; la leyenda suma las columnas (228-248).
- ADM-041 pide una columna por día del mes (specs adm:2374) y ADM-042 "incluidos todos los días del mes" (2437, escenario 2452). "Solo días con movimientos" activado por defecto contradice ambos textos para la tabla y requiere modificar ADM-042.
- ADM-039 prohíbe un segundo selector de período: estos controles no cambian período ni pedidos.

Implicancias:

- "Con movimientos" = `enLinea`, `enLugar` o `devuelto` distinto de 0, no `neto` (puede dar 0 con movimientos).
- Recomendación: interruptor solo para la tabla; en el gráfico se perderían el eje temporal, los rótulos cada cinco días y el índice del día resaltado.
- Ocultar series: pasar visibilidad, no quitar elementos de `series` (los colores dependen del índice, `GraficoColumnas.tsx:169-174`). La leyenda pasa a botones con `aria-pressed` y conserva sus totales; las tarjetas no cambian. El eje se recalcula con lo visible; "Sin ingresos" sigue dependiendo de los datos completos; la tabla y "Neto" quedan completos.
- `GraficoColumnas` sirve a tres gráficos: las opciones deben ser opcionales.
- El estado se reinicia al cambiar de mes (se remonta); aceptable.

## Partición

| Tramo | Contenido | Líneas est. | Depende de |
|---|---|---|---|
| T1 | Módulo puro y componente de filtro por estado; integración | 160-230 | - |
| T2 | Filtro de cobro | 70-120 | T1 y decisión 3 |
| T3 | "Ingresos por día": solo días con movimientos y series | 120-200 | - |
| T4 | Animaciones | 220-350 | Después de T3 (mismo componente) |
| T5 | Colores, si se aprueba | 0-70 | Decisión 2 |
| T6 | Tira horizontal en `BookingsPage`, si se elige | 20-60 | Decisión 1 |

Orden: T1, T2, T3, T4, T5/T6. Total 570-1.000 líneas, un commit por tramo. La grilla horizontal del dueño (250-450) va en otro cambio. En `sistema-de-temas` un tramo de frontend llegó a 582 líneas: estimaciones con margen.

Pruebas: el frontend no tiene runner (`frontend/package.json`; N.º 23). Posible: lint, build, `verificar:paleta`, `verificar:contraste`, `verificar:temas` y guiones en Chromium (cinco temas, 320/360/412 px, teclado, movimiento reducido emulado). Dejar la lógica en módulos puros para el N.º 23. Sin cambios de backend no hay TDD estricto aplicable.

## Decisiones del usuario (por importancia)

1. "Grilla horizontal": ¿cuál pantalla? Opciones: lista de turnos del jugador; grilla del dueño; ninguna. Recomendación: lista del jugador (o ninguna si no la recuerda como pedido suyo); la del dueño cuesta mucho y va aparte.
2. ¿Quiere colores por estado en las tarjetas, aunque contradice lo decidido en los temas? Opciones: no; marcar solo las jugadas; color en todos. Recomendación: no, o solo las jugadas; el chip ya informa el cobro y cancelados y vencidos no se ven.
3. ¿Además del estado, quiere filtrar por pago? Opciones: no; control aparte (Pagada, Con saldo, Seña sin reembolsar); sumar "Reembolso obligatorio". Recomendación: control aparte con las tres; no son estados de reserva.
4. En "Ingresos por día", ¿ocultar días vacíos solo en la tabla o también en el gráfico, y activado de entrada? Recomendación: solo la tabla, activado, con opción de ver todos.
5. ¿Ocultar series también oculta columnas de la tabla? Recomendación: no, solo el dibujo; la tabla queda completa.
6. ¿Las animaciones se repiten al volver a "Estadísticas" o al cambiar de mes? Recomendación: no, una vez por carga de página.
7. En el filtro del dueño, ¿"Confirmada" incluye las jugadas como en "Mis reservas"? Recomendación: no; "Completada" es una opción propia.

## Riesgos

- Contradicciones con specs vigentes: ADM-060 (colores) y ADM-042 (tabla con todos los días).
- La grilla horizontal afecta el modo de bloqueo; sin táctil ni Firefox verificables.
- Animaciones que oculten contenido si falla el observador.
- AD tiene 2.083 líneas: el filtro debe ir en módulo y componente propios.
- Las tarjetas de estadísticas no siguen el filtro por estado y pueden confundir.

## Listo para propuesta

Sí para (a), (c) y (e). (b) y (d) dependen de las decisiones 1 y 2.

## Aclaraciones posteriores (2026-12-23)

- **"Grilla horizontal"** era el editor de horarios de la cancha (pestaña "Canchas"), no la "Grilla del Día" ni `BookingsPage`. Se resuelve con una ventana ancha y un renglón por día. Quedan descartadas las opciones de la sección (d) y el tramo T6.
- **Colores:** el usuario eligió tarjetas teñidas por estado (confirmada en verde, pendiente en naranja, jugada en azul). Quedan descartadas las cuatro alternativas de la sección (b), incluida la recomendación de no hacerlo.
- **Pago:** el usuario eligió un filtro aparte por pago. "Devolución pendiente" abarca los dos valores de `refundDue`, no solo `AT_DISCRETION`.
- Las decisiones 4 a 7 se aprobaron según lo recomendado, con el rótulo "Jugada" en lugar de "Completada".
- La partición vigente es la de `proposal.md` (T1 a T4).
