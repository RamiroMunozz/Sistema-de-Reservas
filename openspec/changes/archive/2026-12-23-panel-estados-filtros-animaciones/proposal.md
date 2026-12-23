# Propuesta: panel-estados-filtros-animaciones

Cambio N.º 18 de la hoja de ruta, posterior a `sistema-de-temas` (N.º 17). Base: `desarrollo` en `1a4cead`. Fuentes: `exploration.md` de este cambio y el plan aprobado por el usuario el 2026-12-23. Solo frontend. AD = `frontend/src/pages/AdminDashboard.tsx`; "adm" = `openspec/specs/administracion/spec.md`.

## Problema

- **Grilla del Día:** el estado de la reserva no se distingue de un vistazo. La tarjeta solo informa el cobro; una jugada se diferencia de una confirmada por un atenuado y un icono (`TarjetaReservaGrilla.tsx:58-62`).
- **Todas las Reservas:** se filtra por día, mes y cancha, pero no por estado ni por pago (AD:1720-1738).
- **Horarios de la cancha:** el editor apila siete recuadros en una ventana de 28 rem (`VentanaDialogo.tsx:66`, `EditorHorarios.tsx:309-317`).
- **Ingresos por día:** la tabla lista todos los días del mes aunque casi todos valgan $0 (`GraficoColumnas.tsx:90-101`).
- **Estadísticas:** tarjetas y gráficos aparecen sin transición; el usuario pidió animaciones suaves.

## Objetivo

El dueño reconoce el estado por color y palabra, encuentra reservas por estado y pago, carga la semana de una cancha en una vista compacta y lee los ingresos sin filas vacías, sin perder accesibilidad ni contraste en los cinco temas.

## Decisiones del usuario (no se reabren)

| N.º | Decisión |
|---|---|
| 1 | Editor de horarios en una ventana ancha, con un renglón por día. |
| 2 | Tarjeta de la grilla teñida (fondo y borde): confirmada en verde, pendiente en naranja, jugada en azul. Ajuste del 2026-12-23: colores propios y opacos por tema en lugar de un tinte con opacidad, más vivos en los temas claros e intermedios en los oscuros. |
| 3 | "Todas las Reservas" con un filtro por estado y otro aparte por pago. |
| 4 | Las canceladas no aparecen en la grilla (el turno queda "Libre"); siguen en rojo en "Todas las Reservas". |
| 5 | La jugada pasa de gris a azul también en "Todas las Reservas", "Mis reservas" y la página del invitado. |
| 6 | El panel dice "Jugada" en lugar de "Completada". |
| 7 | En el filtro del dueño, "Confirmadas" no incluye las jugadas. |
| 8 | La tabla de "Ingresos por día" muestra solo los días con movimientos, con opción de ver todos. El gráfico conserva todos los días. La leyenda permite ocultar series sin cambiar totales ni tabla. |
| 9 | Animaciones solo en "Estadísticas", en cada entrada a la pestaña, y ninguna con movimiento reducido. |

## Resoluciones del orquestador (2026-12-23, fase de specs)

1. El gráfico "Turnos por estado" se alinea con los tonos de la reserva: confirmados en éxito, jugados en información, pendientes en aviso y cancelados en error. Motivo: el usuario aprobó que un color signifique siempre lo mismo y pidió la cancelada en rojo. Va en T3.
2. Las specs fijan el comportamiento de la tarjeta (fondo y borde del estado, estado escrito, 96 px de alto y contraste de sus textos); los valores de color por tema los fija el diseño.
3. La delta de ADM-047 incluye la frase sobre los bloqueos que el editor ya muestra.
4. El contenido de "Estadísticas" nunca depende de la animación: sin observador o con movimiento reducido se ve el estado final.

## Alcance

### Dentro del alcance

- Los cuatro tramos de "Comportamiento por tramo".
- Ampliación del 2026-12-23 (T2b), a pedido del usuario: las tarjetas y los estados usan en los filtros, en "Mis reservas" y en "Todas las Reservas" el mismo color que en la "Grilla del Día". Suma colores de cancelada y vencida por tema, las opciones de filtro de estado con color y la delta spec de `reservas` (RES-021 y RES-046). No cambia la composición de ningún filtro, la página del invitado ni las tarjetas de estadísticas (D18).
- Ampliación del 2026-12-23 (T2c), a pedido del usuario: en "Todas las Reservas" cada tarjeta muestra una etiqueta de pago de color ("Pagada" en turquesa, "Con saldo" en amarillo y "Devolución pendiente" en violeta) y las opciones del filtro por pago usan el mismo color (D19). La etiqueta de devolución reemplaza al rótulo de reembolso de la primera línea, por lo que se modifica también ADM-017. La grilla, el detalle, "Mis reservas" y la página del invitado no cambian.
- Ampliación del 2026-12-23 (T4b), a pedido del usuario: el cambio de fecha deja de saltar. "Estadísticas", la grilla y sus tarjetas conservan lo anterior, atenuado, mientras llega lo nuevo; los números cuentan hasta el valor nuevo, los gráficos vuelven a crecer con otro mes, el marco del día se desliza y la grilla entra con un fundido (D20). Modifica además ADM-011, ADM-035 y ADM-043.
- Medición de contraste de los textos, iconos y bordes de las tarjetas en `frontend/scripts/contraste.mjs`.
- Delta spec de `administracion`.
- Al cerrar: skill `dominio-reservas`, glosario y hoja de ruta.

### Fuera del alcance

- Backend, base de datos y API: los datos ya llegan (`vistaAdmin.ts:97-119`).
- Cambiar la orientación de la "Grilla del Día" o la lista de turnos de `BookingsPage`.
- Filtro en el servidor, paginación y guardar los filtros en la URL o el navegador.
- La agrupación y el funcionamiento de los filtros de "Mis reservas" (RES-046 a RES-048); solo cambia su color.
- La celda "Bloqueado", el modo "Bloquear turnos" y la barra flotante.
- Que las tarjetas de estadísticas sigan los filtros de estado o pago (ADM-035).
- Reglas, validaciones y guardado del editor de horarios.
- Animaciones fuera de "Estadísticas", salvo el fundido y la atenuación de T4b, y dependencias nuevas.
- Pruebas automáticas del frontend (`calidad-ci`, N.º 23).

## Comportamiento por tramo

### T1. Colores en la grilla y editor de horarios

- La tarjeta toma un fondo y un borde propios de su estado, del matiz de su tono: éxito para `CONFIRMED`, aviso para `PENDING`, información para `COMPLETED`. La jugada deja de verse atenuada.
- `CONFIRMED` y `COMPLETED` suman una línea propia con "Confirmada" o "Jugada". La pendiente no la suma: su chip ya dice "Pendiente de pago". El nombre accesible incluye el estado en los tres casos.
- La tarjeta sigue en 96 px y la fila en 113 px; el chip de cobro, las acciones y la celda "Bloqueado" no cambian.
- `COMPLETED` pasa a información en `TONO_ESTADO_RESERVA` (`estilosEstado.ts:22`), que comparten las tres pantallas de la decisión 5. `EXPIRED` sigue en neutro.
- El rótulo "Jugada" (`ETIQUETAS_ESTADO`, AD:165) llega también a la ventana de detalle (AD:1914).
- Editor: en pantallas anchas, un renglón por día (día, "Cerrado", apertura, cierre, turno) con los rótulos una sola vez arriba; en el celular, apilado como hoy. Cada control conserva su etiqueta accesible. Los errores y "cierra al día siguiente a las HH:MM" van debajo de su renglón.
- `VentanaDialogo` recibe un ancho opcional; sin él, queda como hoy en las demás ventanas.

### T2. Filtros de "Todas las Reservas"

| Control | Opción | Reservas que muestra |
|---|---|---|
| Estado | Todas | Todas |
| | Pendientes, Confirmadas, Jugadas, Canceladas, Vencidas | `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `EXPIRED`, una a una |
| Pago | Todos | Todas |
| | Pagadas | `CONFIRMED` o `COMPLETED` con `saldoPendiente` 0 |
| | Con saldo | `CONFIRMED` o `COMPLETED` con `saldoPendiente` mayor que 0 |
| | Devolución pendiente | `refundDue` no nulo, en cualquier estado |

- Selección única en cada control, con botones `aria-pressed`. Estado y pago se combinan entre sí y con día, mes y cancha (Y lógico).
- Se filtra en el navegador, sin pedidos nuevos. Cancelar, cobrar o reembolsar con un filtro activo lo reaplica sobre la respuesta del servidor.
- El aviso de reembolso sigue visible aunque la lista quede vacía: hoy está dentro de la rama con reservas (AD:1765-1775).
- Un filtro sin resultados muestra un mensaje propio, distinto del de "no hay reservas" del período.

### T3. "Ingresos por día"

- Tabla: por defecto, solo días con "En línea", "En el lugar" o "Devuelto" distinto de 0. No se usa el neto, que puede dar 0 con movimientos. Un control permite ver todos los días.
- Gráfico: conserva una columna por día y el día resaltado.
- Leyenda: botones `aria-pressed` para "En línea", "En el lugar" y "Devuelto". Ocultar una serie no cambia el color de las demás, sus totales, la tabla ni las tarjetas.
- Los otros dos gráficos que usan `GraficoColumnas` (horarios con más demanda y día de la semana) no cambian.
- "Turnos por estado": confirmados en éxito, jugados en información, pendientes en aviso y cancelados en error (resolución 1).

### T4. Animaciones de "Estadísticas"

- Tarjetas, contadores y gráficos se animan al entrar en pantalla, en cada entrada a la pestaña. Dentro de la misma visita, cambiar de mes o refrescar datos no repite lo ya animado.
- Las barras crecen desde la línea del cero, por las devoluciones negativas.
- El valor final está siempre disponible para lectores de pantalla; las tablas no se animan.
- Con `prefers-reduced-motion`, o si el navegador no puede observar la entrada en pantalla, se muestra directamente el estado final.

## Capacidades

### Capacidades nuevas

Ninguna como dominio. La delta agrega ADM-063 (estado en la tarjeta de la grilla), ADM-064 (filtros por estado y pago) y ADM-065 (animaciones).

### Capacidades modificadas

`administracion`:

| Requisito | Hoy | Cambio |
|---|---|---|
| ADM-012 | Enumera el contenido de la tarjeta sin el estado (adm:606) | Suma el color de estado, la palabra de estado y el estado en el nombre accesible |
| ADM-013 | "Completada", neutro para `COMPLETED`, filtros por período y cancha (adm:877-883, 896-900) | "Jugada", información para `COMPLETED`; filtros de estado y pago con su mensaje vacío |
| ADM-017 | Rótulo de la reserva "Reembolso obligatorio" o "Seña sin reembolsar" | Etiqueta "Devolución pendiente"; la diferencia queda en cada pago (T2c) |
| ADM-025 | Escenario "Chip de una reserva jugada": la tarjeta "se ve atenuada" (adm:1505-1508) | Reemplazar el atenuado por el color de estado. **No figuraba en el plan** |
| ADM-041 | Una columna por día; "la tabla trae todos" (adm:2374, 2381) | Series ocultables desde la leyenda; tabla según ADM-042 |
| ADM-042 | Tabla con todos los días (adm:2437, 2449-2452); movimiento reducido (adm:2439) | Días con movimientos por defecto y control para ver todos; reglas de animación y valor final accesible |
| ADM-044 | Lista de bloques de la tarjeta y `COMPLETED` atenuada (adm:2538, 2574-2577) | Suma la línea de estado; quita el atenuado; conserva medidas y visibilidad de las acciones |
| ADM-047 | Contenido y reglas del editor, sin disposición (adm:2739-2743) | Fija un renglón por día en pantallas anchas y apilado en angostas |
| ADM-060 | Prohíbe línea y color por estado en la tarjeta (adm:3582) | Admite el fondo de estado y la palabra solo en la tarjeta de la grilla; el resto sigue sin fondo lleno |

`reservas`: la ampliación T2b agrega una delta que modifica RES-021 y RES-046. Para el resto del cambio no hacía falta: RES-021 remite el color a ADM-013 sin nombrar el gris (`openspec/specs/reservas/spec.md:1045`), RES-034 no fija color ni rótulo de la jugada (líneas 1603-1607) y RES-046 ya dice "Jugada" (líneas 2410 y 2422). El azul llega a esas pantallas por ADM-013.

Revisados sin cambios: ADM-039, ADM-045 y ADM-048 a ADM-051. ADM-011, ADM-035 y ADM-043 se modifican desde T4b (cambio de fecha sin saltos).

## Comprobaciones

1. **La línea extra entra en 96 px solo si se reduce la separación.** La tarjeta mide 96 px (`canchasPanel.ts:28`) con borde de 1 px y relleno de 8 px (`TarjetaReservaGrilla.tsx:58`): quedan 78 px. Los botones miden 24 px (`TarjetaReservaGrilla.tsx:32`, AD:279) y dejan 54 px para el texto.

   | Texto | Con `gap-1` (4 px, el actual, línea 68) | Con `gap-0.5` (2 px) |
   |---|---|---|
   | Dos líneas de 16 px (hoy) | 36 px, sobran 18 | 34 px, sobran 20 |
   | Tres líneas de 16 px | 56 px, **faltan 2** | 52 px, sobran 2 |

   Con tres líneas la separación debe ser de 2 px o menos. Es un cálculo sobre las clases; se mide en el navegador en T1.
2. **"Completada" y el gris** solo están fijados en ADM-013 (adm:877 y 900). El atenuado de la jugada está en ADM-044 (adm:2538 y 2577) y ADM-025 (adm:1508). Ningún requisito de `reservas` los fija.
3. **`refundDue` alcanza** para "Devolución pendiente": es no nulo si y solo si hay un pago con motivo de reembolso y sin `refundedAt`, en cualquier estado (`estadoSena.ts:58-72`). Cubre los dos rótulos de ADM-017.
4. **`saldoPendiente` alcanza** para "Pagadas" y "Con saldo" solo junto con el estado, porque no lo mira (`politicaCobro.ts:87-93`): una cancelada tendría saldo. `muestraCobro` (`cobroPanel.ts:31-32`) ya expresa esa restricción y el chip usa el mismo corte (`cobroPanel.ts:112-113`).
5. **Ningún requisito fija la disposición del editor.** ADM-047 exige orden de lunes a domingo (adm:2739) y avisos "junto al día" (adm:2741, 2771 y 2776); un aviso debajo del renglón lo cumple.

## Enfoque

- Lógica en módulos puros de `frontend/src/utils/` (filtros, días con movimientos), para cubrirla en el N.º 23, y componentes propios para no agrandar AD.
- Clases literales de tokens para los colores de la tarjeta: Tailwind solo detecta lo escrito.
- Propiedades opcionales en `VentanaDialogo`, `GraficoColumnas` y `TablaDelGrafico`, con el comportamiento actual por defecto.
- Animación con un hook propio (`IntersectionObserver`), CSS y `requestAnimationFrame`; `setState` solo en callbacks.

### Tramos y presupuesto

Un commit del usuario por tramo en `desarrollo`, sin PR. Estrategia `ask-on-risk`: si un tramo medido supera unas 400 líneas, se consulta.

| Orden | Tramo | Líneas estimadas | Riesgo contra 400 |
|---|---|---|---|
| 1 | T1 Colores y editor de horarios | 250-400 | Medio; se puede separar en T1a colores y T1b editor |
| 2 | T2 Filtros de estado y pago | 200-320 | Bajo a medio |
| 3 | T3 "Ingresos por día" | 120-200 | Bajo |
| 4 | T4 Animaciones | 220-350 | Medio |
| | Total | 790-1.270 | Alto para el total: tramos separados |

T4 va después de T3 porque tocan el mismo componente. T1 y T2 son independientes entre sí.

## Áreas afectadas

| Área | Impacto | Tramo |
|---|---|---|
| `frontend/src/utils/estilosEstado.ts` | Modificado | T1 |
| `frontend/src/components/TarjetaReservaGrilla.tsx` | Modificado | T1 |
| `frontend/src/components/VentanaDialogo.tsx`, `EditorHorarios.tsx` | Modificado | T1 |
| `frontend/scripts/contraste.mjs` | Modificado | T1 |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado | T1, T2 |
| Módulo puro y componente de filtros | Nuevo | T2 |
| `frontend/src/components/GraficosDelTablero.tsx`, `GraficoColumnas.tsx`, `TablaDelGrafico.tsx` | Modificado | T3, T4 |
| Hook de animación, `frontend/src/index.css`, tarjetas y demás gráficos del tablero | Nuevo / Modificado | T4 |
| `backend/` | Sin cambios | - |

## Supuestos

Detalles que el plan no fija; rigen salvo indicación contraria y no cambian lo decidido.

- (a) Los filtros de estado y pago se conservan al cambiar de modo, fecha, cancha y pestaña, como los actuales, y vuelven a "Todas" y "Todos" al recargar.
- (b) Un filtro sin resultados muestra "No hay reservas que coincidan con los filtros.".
- (c) En un mes sin movimientos, la tabla de "Ingresos por día" muestra un mensaje en lugar de quedar vacía.
- (d) La visibilidad de las series y "ver todos" se reinician al cambiar de mes o de pestaña.

## Decisión pendiente

Ninguna. La de los colores del gráfico "Turnos por estado" se cerró con la resolución 1: se alinea en T3. Antes usaba éxito para "Jugados", información para "Confirmados" y neutro para "Cancelados" (`GraficosDelTablero.tsx:113-116`).

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Contraste insuficiente sobre el fondo de la tarjeta (en "Lino", `neutro` sobre jugada da 4,55:1) | Media | Fondos opacos propios por tema y medición de textos, iconos y bordes con el script |
| Tarjeta sin margen: sobran 2 px y, con el texto del navegador ampliado, el contenido puede superar los 96 px fijos (al 125 % ya está en el límite) | Media | Separación de 2 px, medición con nombre largo e "Invitado", y prueba con texto ampliado comparada con la versión actual |
| Dos significados del mismo color en la tarjeta: verde es "Confirmada" y "Pagada"; azul es "Jugada" y "Saldo" | Media | Las palabras los distinguen; revisión en escala de grises |
| El color de estado confunde la tarjeta con la celda "Bloqueado" o la selección del modo de bloqueo | Baja | El bloqueo conserva borde doble y rótulo; guion del modo |
| La ventana ancha altera las demás ventanas | Baja | Ancho opcional con el valor actual por defecto |
| Contenido oculto si falla el observador, o animación repetida al remontar | Media | Estado final como respaldo; registro por visita a la pestaña; guion de remontaje |
| Las tarjetas de estadísticas no siguen los filtros nuevos | Media | Conservan el título del período; comportamiento especificado |
| ADM-047 no incluye una frase que el editor ya muestra sobre los bloqueos (`EditorHorarios.tsx:94-96`; adm:2743) | Segura | Desfase previo: la delta de ADM-047 lo recoge o lo deja anotado como observación |
| Sin pruebas automáticas del frontend | Alta | Módulos puros, lint, build, verificadores y guiones en Chromium |

## Plan de reversa

No hay datos, migraciones ni API involucrados. Cada tramo es un commit que se revierte con `git revert`, en orden inverso:

- T4: "Estadísticas" vuelve a aparecer sin animación.
- T3: vuelven la tabla completa y la leyenda fija. Requiere revertir antes T4.
- T2: "Todas las Reservas" queda con los filtros actuales.
- T1: vuelven la tarjeta sin color de estado, el gris y "Completada", y el editor apilado.

Las delta specs se fusionan recién al archivar.

## Dependencias

- `sistema-de-temas` archivado: tokens, `estilosEstado.ts` y verificadores.
- Base descartable `reservas_prueba` para los guiones; nunca la base de desarrollo.
- Ninguna dependencia de paquetes nueva.

## Criterios de éxito

1. [x] En la grilla, las tarjetas confirmada, pendiente y jugada se distinguen por fondo y borde (verde, naranja, azul) y, en escala de grises, por su texto; el nombre accesible incluye el estado.
2. [x] Con nombre largo, "Invitado" y seña con saldo, la tarjeta mide 96 px y todas las filas 113 px (tolerancia de 1 px), sin líneas ni acciones cortadas.
3. [x] `verificar:contraste` mide las tarjetas en los cinco temas: textos a 4,5:1 como mínimo, e iconos y bordes a 3:1.
4. [x] La jugada se ve azul y dice "Jugada" en la grilla, "Todas las Reservas", "Mis reservas" y la página del invitado; "Completada" no aparece en la interfaz.
5. [x] Una reserva cancelada deja la celda "Libre" y sigue en rojo en "Todas las Reservas"; el bloqueo y el modo "Bloquear turnos" funcionan como antes.
6. [x] A 1280 px el editor muestra siete renglones con los rótulos una sola vez; a 360 px queda apilado y sin desborde horizontal. Los errores y la nota de medianoche van bajo su día y el `PUT` envía el mismo cuerpo que antes.
7. [x] Cada opción de estado y pago muestra exactamente las reservas de la tabla de T2, combinada con día, mes y cancha, sin pedidos nuevos.
8. [x] Cancelar, cobrar o reembolsar con un filtro activo actualiza la lista; el aviso de reembolso se ve aunque quede vacía.
9. [x] La tabla de "Ingresos por día" muestra solo días con movimientos, incluido uno con neto 0, y permite ver todos; el gráfico conserva todos los días.
10. [x] Ocultar cualquier serie no cambia totales, tabla, tarjetas ni el color de las demás; los otros gráficos de columnas no cambian.
11. [x] Las animaciones ocurren en cada entrada a la pestaña; con otro mes vuelven a crecer las barras y con otro día no; al cambiar de fecha en "Estadísticas" o en la grilla no hay esqueletos, "..." ni salto de altura, y la grilla anterior no admite acciones; con movimiento reducido no hay ninguna animación.
12. [x] En los cinco temas y a 360, 768 y 1280 px, los guiones por tramo pasan en Chromium, también con teclado.
13. [x] Lint, build, `verificar:paleta`, `verificar:contraste` y `verificar:temas` en verde por tramo; al final, `tsc`, `test:unit` y `npm test` del backend en verde y ningún archivo de `backend/` modificado.
