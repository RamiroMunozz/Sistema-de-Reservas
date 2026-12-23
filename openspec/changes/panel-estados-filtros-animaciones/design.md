# Diseño: panel-estados-filtros-animaciones (N.º 18)

Fuente: `proposal.md`, `exploration.md`, `specs/administracion/spec.md` y `specs/reservas/spec.md` de esta carpeta; las delta specs son el contrato. Base leída: `desarrollo` en `1a4cead`. Solo frontend: ningún archivo de `backend/` cambia.

- AD = `frontend/src/pages/AdminDashboard.tsx`. Las demás rutas son relativas a `frontend/`, salvo indicación.
- No se ejecutó nada: los contrastes están calculados a mano con las fórmulas de `scripts/contraste.mjs:55-70`, y las medidas, sobre las clases. Lo que depende del navegador o de documentación externa figura en "Sin verificar".
- Este agente no tiene Context7: las consultas pendientes están al final.

## Enfoque técnico

1. **T1a.** La tarjeta recibe el estado, toma el fondo y el borde propios de ese estado en cada tema y suma una línea con la palabra. `contraste.mjs` mide esos colores.
2. **T1b.** Un solo marcado para las dos disposiciones del editor: una grilla CSS que cambia en `md`. Cada día es un `role="group"`.
3. **T2.** Módulo puro, componente presentacional y dos estados en AD. La lista filtrada se deriva en cada render, así que toda acción la reaplica sola.
4. **T3.** Dos propiedades opcionales en `GraficoColumnas`. Las series ocultas valen 0 solo para el dibujo.
5. **T4.** Un hook con `IntersectionObserver` y un registro por visita a la pestaña, animaciones CSS pausadas hasta entrar en pantalla y un contador con `requestAnimationFrame`.

Sin dependencias nuevas.

## T1a: colores por estado

### D1. Fondo y borde propios y opacos por tema y estado

**Requisitos**: ADM-063, ADM-060, ADM-059.

**Decisión del usuario (2026-12-23)**: el tinte del 8 % de la primera versión se notaba poco. Se eligieron fondos más vivos en los temas claros y, en los oscuros, un punto intermedio, agradable a la vista pero identificable.

**Elección**: seis tokens por tema en `src/index.css`, `--tema-tarjeta-{confirmada,pendiente,jugada}` y sus `-borde`, con su puente `--color-tarjeta-*` en `@theme inline`. La tabla de `src/utils/estilosEstado.ts` usa clases literales y sin opacidad:

```ts
const TARJETA: Partial<Record<EstadoAgenda, string>> = {
  PENDING: "border-tarjeta-pendiente-borde bg-tarjeta-pendiente",
  CONFIRMED: "border-tarjeta-confirmada-borde bg-tarjeta-confirmada",
  COMPLETED: "border-tarjeta-jugada-borde bg-tarjeta-jugada",
};

export const clasesTarjetaReserva = (estado: EstadoAgenda): string =>
  TARJETA[estado] ?? "border-borde bg-superficie";
```

Valores (fondo y borde):

| Tema | Confirmada | Pendiente | Jugada |
|---|---|---|---|
| Oscuro | `#22372e`, `#5f9c80` | `#3d3324`, `#b8935a` | `#25344a`, `#6f93c0` |
| Claro | `#d3efdd`, `#1f8a4c` | `#fde5c2`, `#c26a08` | `#d5e5fc`, `#2a6fc9` |
| Lino | `#d6ebce`, `#4a8a3c` | `#fbdfb4`, `#c0700f` | `#d3e2f2`, `#3a74b0` |
| Bosque suave | `#2a4a39`, `#74ab88` | `#4a4029`, `#c9a566` | `#2c4459`, `#7fa6cc` |
| Cacao | `#36473a`, `#83ab88` | `#54422a`, `#cfa25e` | `#364556`, `#86a8cc` |

- Los tokens `exito`, `aviso` e `info` no cambian: siguen rigiendo las líneas, los chips y los gráficos.
- La tarjeta deja de declarar `bg-superficie-alta`. El texto es siempre `text-texto` y se quita la rama `completada`.
- `TONO_ESTADO_RESERVA.COMPLETED` pasa de `neutro` a `info`. Lo comparten el historial, "Mis reservas" y la página del invitado (ADM-013).
- El valor por defecto de `clasesTarjetaReserva` no se alcanza: la grilla no recibe `CANCELLED` ni `EXPIRED`, y `BLOCKED` tiene su celda.

Contrastes mínimos por tema, medidos con el script (textos 4,5; iconos y borde sobre `superficie`, 3):

| Tema | Texto | Icono en reposo | Borde | Icono con el puntero encima |
|---|---|---|---|---|
| Oscuro | 4,87 (`neutro`, pendiente) | 4,98 (`error`, pendiente) | 4,98 (confirmada) | 3,25 |
| Claro | 4,83 (`neutro`, jugada) | 5,56 (`error`, jugada) | 3,92 (pendiente) | 4,01 |
| Lino | 4,55 (`neutro`, jugada) | 4,33 (`acento-texto`, jugada) | 3,38 (pendiente) | **2,98** (WhatsApp, jugada) |
| Bosque suave | 4,67 (`neutro`, confirmada) | 4,81 (`error`, confirmada) | 4,47 (confirmada) | 3,35 |
| Cacao | 4,56 (`neutro`, pendiente) | 4,59 (`error`, pendiente) | 4,53 (confirmada) | 3,15 |

- El estado con el puntero encima (`acento/30`, `neutro/30` y `error/10` compuestos sobre el fondo) no entra en el script; el valor de "Lino" queda 0,02 por debajo de 3:1 y se revisa en G1.

**Alternativas descartadas**:

- Tinte con opacidad sobre `superficie` (primera versión, 8 % con tope del 9 % por contraste): se notaba poco y no permitía ajustar cada tema.
- Cambiar `exito`, `aviso` o `info`: alcanzaría a líneas, chips y gráficos ya aprobados.

### D2. `contraste.mjs` mide los colores de la tarjeta

**Requisitos**: ADM-063 (escenario "Contraste de la tarjeta"), ADM-059.

**Elección**: los seis tokens entran en `TOKENS_COLOR`, así que el script falla si a un tema le falta alguno o si no es `#rrggbb`. No hay composición ni lectura de opacidad. Pares nuevos por tema:

| Fondo | A 4,5:1 | A 3:1 |
|---|---|---|
| `tarjeta-confirmada` | `texto`, `neutro`, `exito`, `info` | `acento-texto`, `error`, `texto` |
| `tarjeta-jugada` | `texto`, `neutro`, `info`, `exito` | `acento-texto`, `error`, `texto` |
| `tarjeta-pendiente` | `texto`, `neutro`, `aviso` | `acento-texto`, `error`, `texto` |

Además, cada borde `tarjeta-*-borde` contra `superficie` a 3:1.

### D3. Línea de estado dentro de 96 px, con medidas verticales en píxeles

**Requisitos**: ADM-044, ADM-063.

**Elección**: orden titular, palabra de estado, chip, y abajo precio y acciones. La palabra va en una línea propia:

```tsx
{palabraEstado && (
  <span className={`truncate text-[10px] font-semibold leading-[16px] ${clasesInsignia(TONO_ESTADO_RESERVA[estado])}`}>
    {palabraEstado}
  </span>
)}
```

- Presentación de ADM-060: línea de 2 px y palabra. En la confirmada pagada las dos líneas son verdes y se distinguen por el texto y por la separación.
- Separación entre líneas: de `gap-1` a `gap-[2px]`.
- Cuentas: 96 − 2 de borde − 16 de relleno = 78 px. Contenido: 3 × 16 + 2 × 2 + 24 de acciones = 76 px. Sobran 2 px.
- **Las medidas verticales de la tarjeta pasan de `rem` a píxeles**, porque su alto ya es fijo en píxeles (`canchasPanel.ts:28`): `p-2` a `p-[8px]`, `leading-4` a `leading-[16px]` y `size-6` a `size-[24px]`, también en el botón compacto de WhatsApp (AD:279). A tamaño normal el resultado es idéntico.

| Tamaño de letra del navegador | Con medidas en `rem` y tres líneas | Con medidas en píxeles |
|---|---|---|
| 100 % | Entra, sobran 2 px | Entra, sobran 2 px |
| 125 % | Faltan unos 21 px: se cortan líneas | Entra: el texto de 12 px pasa a 15 px en líneas de 16 px |
| 150 % | Se corta más | Los bloques entran; el titular y el precio (18 px) pueden perder 1 o 2 px arriba o abajo |

El zoom de página escala todo por igual y no afecta. A 150 % la versión actual también se corta: no es una regresión.

**Alternativas descartadas**: poner el estado en la línea del titular (compite con "Invitado" y contradice "línea propia"); reducir las acciones a menos de 24 px; dejar que la tarjeta crezca (ADM-044 lo prohíbe).

### D4. Propiedades de la tarjeta, nombre accesible y etiqueta "Jugada"

**Requisitos**: ADM-012, ADM-013, ADM-063.

**Elección**: `completada` se reemplaza por dos propiedades:

```ts
estado: EstadoAgenda;
/** "Confirmada" o "Jugada" en su línea; `null` en una pendiente, cuyo chip ya lo dice. */
palabraEstado: string | null;
```

- `ETIQUETAS_ESTADO` sigue en AD:160-167, con `COMPLETED: "Jugada"`. Alimenta el historial, el detalle y la tarjeta. AD pasa `palabraEstado={booking.status === "PENDING" ? null : ETIQUETAS_ESTADO[booking.status]}`.
- Nombre accesible: `Ver detalle: Ana Pérez, 18:00 hs, Confirmada, Pagada`. En una pendiente: `Ver detalle: Ana Pérez, 18:00 hs, Pendiente de pago`.
- `jugado` y `puedeCancelar` no cambian.

**Alternativa descartada**: unificar las tres tablas de rótulos. No son iguales: la página del invitado dice "Pendiente de pago" para `PENDING` (`ReservaInvitadoPage.tsx:52`), y "Mis reservas" no incluye `BLOCKED`. Las otras dos ya dicen "Jugada" y no se tocan.

**Anillo de foco**: el botón dibuja su anillo sobre el pseudoelemento `after:inset-0` y la tarjeta tiene `overflow-hidden`, así que por fuera se recortaba. Se comprobó en el navegador y el orquestador agregó `focus-visible:after:ring-inset` en T1a.

## T1b: editor de horarios

### D5. Cada día es un `div role="group"` con `aria-labelledby`

**Requisito**: ADM-047 ("Nombres accesibles", "Un renglón por día").

**Elección**: se reemplaza `fieldset`/`legend` por `<div role="group" aria-labelledby={idDia}>`, con el nombre del día en un `<span id={idDia}>` visible. Es un elemento normal de la grilla en las dos disposiciones, y el grupo se llama "Viernes".

**Alternativas descartadas**:

- `fieldset` como grilla con `legend` visible: el navegador trata la `legend` de forma especial y no la ubica como celda.
- `legend` oculta más un texto visible con `aria-hidden`: funciona, pero duplica el nombre.
- `<table>`: exige otro marcado para el celular.

### D6. Un solo marcado con grilla que cambia en `md`

**Requisito**: ADM-047.

```tsx
const COLUMNAS = "md:grid-cols-[7rem_5rem_repeat(3,minmax(0,1fr))] md:items-center md:gap-3";

// Una vez, antes de los siete días:
<div aria-hidden="true" className={`hidden text-xs text-texto-suave md:grid ${COLUMNAS}`}>
  <span>Día</span><span>Cerrado</span><span>Apertura</span><span>Cierre</span><span>Turno</span>
</div>

// Cada día:
<div role="group" aria-labelledby={idDia}
  className={`rounded-panel border p-3 md:rounded-none md:border-0 md:border-b md:px-0 md:py-1.5 ${bordeDelDia}`}>
  <div className={`grid grid-cols-3 gap-2 ${COLUMNAS}`}>
    <span id={idDia} className="col-span-3 text-sm font-bold text-texto-fuerte md:col-span-1">Viernes</span>
    <label className="col-span-3 flex items-center gap-2 text-xs md:col-span-1 md:min-h-9">
      <input type="checkbox" /> <span className="md:sr-only">Cerrado</span>
    </label>
    {/* tres celdas: <label className="... md:sr-only"> y <select> */}
  </div>
  {/* nota de medianoche y errores, debajo de la grilla */}
</div>
```

- **Punto de corte: `md` (768 px).** Por debajo queda como hoy: día, "Cerrado" y los tres selectores en una línea, con sus rótulos.
- **Rótulos una sola vez**: el encabezado es `aria-hidden`; en pantalla ancha los `label` de cada control pasan a `md:sr-only`. Siguen en el DOM y nombran el control con "Apertura", "Cierre", "Turno" o "Cerrado".
- La casilla va dentro de su `label`, que ocupa la celda: el área que responde al clic no se reduce a la casilla.
- Los errores y la nota van dentro del grupo y debajo de los controles. `bordeDelDia` es `border-error` o `border-borde`, como hoy.
- El orden del DOM es el visual, así que `Tab` recorre día por día.
- Estado, validación, cuerpo del `PUT` y avisos no cambian.

**Alternativa descartada**: dos marcados con `hidden md:block`. Duplica los siete días, los `id` y el estado del foco.

### D7. `VentanaDialogo` con `ancho?: "normal" | "ancha"`

**Requisito**: ADM-047 ("Otras ventanas sin cambios").

```ts
const ANCHOS = {
  normal: "w-[min(28rem,calc(100vw-2rem))]", // valor actual y por defecto
  ancha: "w-[min(48rem,calc(100vw-2rem))]",
} as const;
```

Solo `EditorHorarios` pasa `ancho="ancha"`. Con 48 rem quedan 45,5 rem de contenido: 7 del día, 5 de "Cerrado", 3 de separaciones y unos 10 por selector.

**Los siete días entran en 1280x720 sin desplazar.** El alto disponible es 720 − 32 = 688 px. Estimación:

| Parte | Alto |
|---|---|
| Relleno de la ventana | 40 px |
| Título | 52 px |
| Encabezado de columnas | 24 px |
| Siete renglones de 34 + 12 + 1 px | 329 px |
| Separaciones y botones | 60 px |
| Total | unos 505 px |

Quedan unos 180 px para avisos. Con muchos errores a la vez, la ventana se desplaza en vertical, como hoy.

**Alternativa descartada**: una propiedad `className` libre. Permitiría pisar el alto o el desplazamiento de la ventana.

## T2: filtros de estado y pago

### D8. Módulo puro `src/utils/filtroEstadoPago.ts`

**Requisito**: ADM-064.

```ts
export type FiltroEstadoPanel = "TODAS" | BookingStatus;
export type FiltroPago = "TODOS" | "PAGADAS" | "CON_SALDO" | "DEVOLUCION_PENDIENTE";

export interface OpcionDeFiltro<T extends string> { valor: T; rotulo: string }
export const OPCIONES_ESTADO: ReadonlyArray<OpcionDeFiltro<FiltroEstadoPanel>>;
export const OPCIONES_PAGO: ReadonlyArray<OpcionDeFiltro<FiltroPago>>;
export const MENSAJE_SIN_COINCIDENCIAS = "No hay reservas que coincidan con los filtros.";

interface ReservaFiltrable {
  status: EstadoAgenda;
  saldoPendiente: number;
  refundDue?: "REQUIRED" | "AT_DISCRETION" | null;
}

export const filtrarPorEstadoYPago: <T extends ReservaFiltrable>(
  reservas: T[], estado: FiltroEstadoPanel, pago: FiltroPago,
) => T[];
```

- Estado: `estado === "TODAS" || reserva.status === estado`. El valor de la opción es el estado del servidor, así que no hace falta una tabla de equivalencias.
- Pago: "Pagadas" es `muestraCobro(status) && saldoPendiente <= 0`; "Con saldo", lo mismo con `> 0`; "Devolución pendiente", `refundDue != null`. Reutiliza `muestraCobro` y el corte del chip (`cobroPanel.ts:31-32` y `112-113`), de modo que filtro y chip no pueden contradecirse.
- Módulo aparte de `filtroReservas.ts`, que arma la consulta al servidor, y de `filtroMisReservas.ts`, que agrupa distinto.

### D9. Componente `FiltrosEstadoPago` y su lugar en AD

**Requisitos**: ADM-064, ADM-035.

```ts
interface FiltrosEstadoPagoProps {
  estado: FiltroEstadoPanel;
  pago: FiltroPago;
  onEstado: (estado: FiltroEstadoPanel) => void;
  onPago: (pago: FiltroPago) => void;
}
```

- Un subcomponente interno `GrupoDeOpciones<T extends string>` dibuja el rótulo visible y un `role="group"` con `aria-labelledby` ("Estado", "Pago"). Los botones usan `aria-pressed` y las clases de `MyBookingsPage.tsx:195-199` (44 px de alto, se acomodan en varias líneas).
- **Ubicación: entre las tarjetas de estadísticas y la lista** (después de AD:1749). Las tarjetas no siguen estos filtros; dejarlos debajo evita sugerir lo contrario. Se muestran siempre, también con lista vacía o error.
- Estado: `filtroEstado` y `filtroPago` con `useState` en AD, junto a `canchaHistorial` (AD:498). AD no se desmonta al cambiar de pestaña, así que se conservan; al recargar vuelven a "Todas" y "Todos".

### D10. Lista derivada, tres casos vacíos y aviso de reembolso afuera

**Requisito**: ADM-064.

```tsx
const reservasFiltradas = filtrarPorEstadoYPago(allBookings, filtroEstado, filtroPago);
```

- Se calcula en el render, sin efecto ni copia en estado. Cancelar, cobrar y reembolsar ya reemplazan la reserva en `allBookings` con la vista del servidor (AD:729, 760 y 1022), que trae `status`, `saldoPendiente` y `refundDue`: el filtro se reaplica solo.
- Orden de la lista: cargando, error, `allBookings.length === 0` (`mensajeSinReservas`), `reservasFiltradas.length === 0` (`MENSAJE_SIN_COINCIDENCIAS`), y por último las filas.
- El aviso de reembolso (AD:1767-1775) sale de la rama con reservas y queda entre los filtros y la lista. Suma `role="status"` si es éxito y `role="alert"` si es error, porque la fila puede desaparecer a la vez.
- Ningún filtro toca `loadingBookings` ni `consultaHistorial`, así que no hay pedidos nuevos.

**Alternativa descartada**: guardar la lista filtrada en estado. Obliga a sincronizarla en cada acción.

## T2b: el mismo color por estado en listas y filtros

### D18. Cancelada y vencida, tarjetas de las listas y filtros de estado

**Requisitos**: ADM-013, ADM-060, ADM-063, ADM-064, RES-021, RES-046.

**Pedido del usuario (2026-12-23)**: las tarjetas y sus estados usan también en los filtros, en "Mis reservas" y en "Todas las Reservas" el color que tienen en la "Grilla del Día".

**Tokens nuevos** (fondo y borde), junto a los de D1 y con su puente `@theme inline`:

| Tema | Cancelada | Vencida |
|---|---|---|
| Oscuro | `#442a2a`, `#bd7672` | `#2b2d31`, `#7d828a` |
| Claro | `#fbdcda`, `#c0403a` | `#e9ebee`, `#747b85` |
| Lino | `#f8dad3`, `#b8503f` | `#ebe5d8`, `#85796a` |
| Bosque suave | `#523532`, `#d08a80` | `#36423d`, `#8b9a91` |
| Cacao | `#593631`, `#d38c7e` | `#463f39`, `#a09385` |

**Tarjetas**: las filas del historial y las tarjetas de "Mis reservas" usan `clasesTarjetaReserva(estado)`, la misma tabla de D1 ampliada con `CANCELLED` y `EXPIRED`.

**Contraste dentro de las tarjetas**: sobre esos fondos, `texto-tenue` queda bajo 4,5:1 en varios temas, `acento-texto` como texto da 4,33 a 4,43 en "Lino" y `borde-fuerte` queda bajo 3:1. Por eso, dentro de ellas: `texto-tenue` pasa a `texto-suave`; el precio pasa a `texto-fuerte`; el nombre del negocio y el botón de WhatsApp, a `texto`; y los bordes de "Registrar cobro", de sus medios, de "Cambiar a" y de "Reembolsar", a `neutro`. `CobroReserva` y el botón de WhatsApp se comparten con el detalle de la reserva, sobre `superficie`, donde `neutro` y `texto` también cumplen.

**Filtros**: un componente `BotonDeFiltro` sirve a `FiltrosEstadoPago` y a `MyBookingsPage`; las clases viven en `estilosEstado.ts` (`clasesBotonDeFiltro`, `clasesPuntoDeFiltro`). Cada opción declara el estado que nombra (`estado?: BookingStatus`); sin él, conserva el estilo de acento.

| Situación | Estilo |
|---|---|
| Sin elegir | `bg-fondo`, borde del estado y punto del mismo color antes del texto |
| Elegida | Fondo y borde de la tarjeta, `text-texto-fuerte`, tilde en el hueco del punto e `inset-ring` del color del borde |

El anillo usa `inset-ring` y no `ring-inset`: así el anillo de foco (`focus-visible:ring-2`) sigue por fuera. El punto y la tilde ocupan el mismo hueco de 14 px, así que el ancho no cambia.

**Medición**: `contraste.mjs` suma los cuatro tokens y mide, sobre los cinco fondos, los textos que aparecen en las tarjetas; los bordes de estado contra `superficie` y `fondo`; y el relleno de "Pagar" contra la tarjeta pendiente. No mide el estado con el puntero encima ni el anillo interior contra el fondo de su propio botón (2,93:1 en la pendiente de "Lino"; la elección la marca además la tilde).

**Sin cambios**: la página de la reserva de invitado y las tarjetas de estadísticas.

**Alternativas descartadas**: una segunda tabla de colores para las listas (duplica D1); aclarar `texto-tenue`, `acento-texto` o `borde-fuerte` en los temas (alcanzaría a toda la aplicación).

## T2c: el pago por color en filtros y tarjetas

### D19. Etiqueta de pago y su color

**Requisitos**: ADM-013, ADM-017, ADM-060, ADM-064.

**Pedido del usuario (2026-12-23)**: los filtros de pago se identifican por colores y cada tarjeta del historial muestra el pago como una etiqueta de ese color (solo la etiqueta). El usuario pidió una recomendación de colores y los confirma con capturas antes del commit.

**Colores**: turquesa para "Pagada", amarillo para "Con saldo" y violeta para "Devolución pendiente". Azul, naranja y rojo ya significan jugada, pendiente y cancelada, y una etiqueta roja no se distinguiría sobre la tarjeta roja.

**Tokens** `--tema-pago-{pagada,saldo,devolucion}`, con `-borde`, y su puente `@theme inline` (fondo / borde). El texto es `texto-fuerte`:

| Tema | Pagada | Con saldo | Devolución |
|---|---|---|---|
| Oscuro | `#1b3e4a` / `#57a4b8` | `#3f3d1c` / `#b8a748` | `#38304f` / `#9d89cc` |
| Claro | `#cdeef2` / `#0f7f92` | `#fbf0a0` / `#8f7600` | `#e6dcfa` / `#7a4fc0` |
| Lino | `#c9e8e5` / `#1f7d86` | `#f8ec9c` / `#877000` | `#e6d9f0` / `#7d57b0` |
| Bosque suave | `#23494f` / `#72b0bb` | `#4c4b22` / `#c6b85c` | `#443c5e` / `#ae9bd8` |
| Cacao | `#2c494d` / `#80b5bd` | `#544d20` / `#d0be5e` | `#4b3e5c` / `#b8a3da` |

**Ajuste (2026-12-23)**: la primera versión usaba rellenos plenos con texto propio, y el filtro de pago elegido resaltaba más que el de estado. El usuario pidió la misma tonalidad: ahora sigue la receta de las tarjetas, con fondo suave y borde de color, y valores propios en cada tema.

`contraste.mjs` exige 4,5 al texto y 3 al borde contra `fondo` y contra las cinco tarjetas.

**Una sola regla**: `etiquetasDePago(reserva)` en `filtroEstadoPago.ts` devuelve las situaciones de pago, y `filtrarPorEstadoYPago` la reutiliza. La tarjeta y el filtro no pueden contradecirse.

**Etiqueta**: fondo suave y borde de color, `text-[10px]`, `rounded-control`, sin cortes dentro de sí; la primera línea pasa a `flex-wrap`. Reemplaza al aviso de `refundDue`: los cinco motivos conservan en `ListaPagos` su rótulo ("Reembolso obligatorio: …" o "Seña sin reembolsar: …"), y `refundDue` se deriva de esos mismos pagos.

**Filtros**: `BotonDeFiltro` suma la propiedad `pago` junto a `estado`, y `clasesBotonDeFiltro` acepta ambos. El anillo interior usa el color del borde, igual que en los filtros de estado.

**Sin cambios**: la grilla, el detalle, "Mis reservas", la página del invitado, la línea de la seña y las líneas de cobro.

**Alternativas descartadas**: reutilizar `exito`, `aviso` y `error` (repiten los colores de los estados); teñir la tarjeta por pago (el color de la tarjeta ya es el estado).

## T3: "Ingresos por día"

### D11. Series ocultables como opción de `GraficoColumnas`

**Requisito**: ADM-041.

```ts
/** La leyenda oculta y muestra series en el dibujo (ADM-041). */
seriesOcultables?: boolean;
/** Rótulo del control; con él, la tabla parte solo de las filas con movimientos (ADM-042). */
rotuloVerTodas?: string;
```

- Estado interno: `const [ocultas, setOcultas] = useState<readonly number[]>([])`, con el índice de la serie y −1 para el negativo, la convención de `TramoDeColumna.indiceDeParte`.
- `columnasDelDibujo` es una copia con 0 en las partes ocultas. Las series no se quitan del arreglo: el color depende del índice (`GraficoColumnas.tsx:169-174`).
- **Eje**: se calcula con lo visible. Si lo visible suma 0 en todo el mes (las tres ocultas, o solo "Devuelto" sin devoluciones), se usa el eje de los datos completos; si no, quedaría un eje de $0 a $1.
- **"Sin ingresos"**: `sinDatos` sigue saliendo de los datos completos.
- **Texto emergente**: nombra solo las series visibles, porque describe lo dibujado. Leyenda, resumen, tabla y tarjetas siguen con los datos completos.
- **Leyenda**: con `seriesOcultables`, cada elemento es un `<button type="button" aria-pressed={visible}>` con el mismo texto, `border-borde-fuerte`, `rounded-control` y al menos 32 px de alto. Oculta: muestra de color hueca y texto tachado, además de `aria-pressed`. Sin la opción, el `<li>` queda igual.

**Alternativas descartadas**: llevar la visibilidad a `GraficosDelTablero` (nadie más la usa); ocultar con CSS (el eje no se ajustaría a lo visible).

### D12. "Ver todos los días" en `TablaDelGrafico`

**Requisito**: ADM-042.

```ts
interface TablaDelGraficoProps {
  // ... las actuales; `filas` sigue siendo la lista completa
  /** Con esto, la tabla parte de `filas` reducidas y ofrece un botón para verlas todas. */
  resumida?: { filas: FilaDeTabla[]; rotuloVerTodas: string; mensajeVacio: string };
}
```

- El botón `aria-pressed`, con texto fijo "Ver todos los días", va dentro del `<details>`, encima de la tabla y fuera de su contenedor desplazable. Estado interno `verTodas`, inicialmente falso.
- Sin filas reducidas y con el botón desactivado se muestra `mensajeVacio` ("Sin ingresos en <mes>.") en lugar de la tabla.
- `GraficoColumnas` arma las filas reducidas con una función pura nueva en `graficos.ts`, `tieneMovimientos(columna)`: alguna parte o el negativo distintos de 0. No usa el neto. `sinDatos` pasa a usar la misma función.
- La fila lleva `clave: columna.rotulo` para que React la conserve al alternar.

**Alternativa descartada**: una casilla. Es válida, pero los demás conmutadores del panel son botones `aria-pressed`.

### D13. Reinicio con `key={mes}`

**Ajuste de T4b (D20)**: la clave pasa del gráfico "Ingresos por día" al contenedor de los seis gráficos.

**Requisitos**: ADM-041, ADM-042.

`GraficosDelTablero` da `key={mes}` a "Ingresos por día". Al cambiar de mes se crean de nuevo el gráfico y su tabla, y vuelven las tres series visibles y el botón desactivado. Al cambiar de pestaña, `TableroEstadisticas` se desmonta (AD:1220). Cambiar de día dentro del mes no reinicia nada.

Hoy el cambio de mes ya desmonta los gráficos por el esqueleto (`TableroEstadisticas.tsx:172`), pero la clave hace explícita la regla y no depende de ese detalle.

**Alternativa descartada**: un efecto que limpie el estado al cambiar `mes`. Incumple la regla de no usar `setState` en el cuerpo de un efecto.

### D14. Colores de "Turnos por estado"

**Requisitos**: ADM-041, ADM-013.

- `ColorDeGrafico` y `COLORES_DE_GRAFICO` cambian `neutro` por `error` (`fill-error`, `bg-error`). `neutro` se quita porque "Cancelados" era su único uso (`GraficosDelTablero.tsx:116`).
- Jugados `info`, confirmados `exito`, pendientes `aviso`, cancelados `error`. El orden de las partes no cambia.
- `error` sobre `superficie` ya se verifica a 4,5:1 en los cinco temas, por encima del 3:1 exigido.

## T4: animaciones

### D15. Hook `useEntradaEnPantalla` con registro por visita a la pestaña

**Reemplazado en parte por D20 (T4b)**: se quitan el registro `yaAnimadas`, `olvidarEntradas` y las claves. Montar equivale a animar; el hook recibe solo `activo` (verdadero por defecto) y exporta `puedeAnimar`. Siguen vigentes las fases, la referencia de función con limpieza, el umbral, `animationend` y el respaldo en "final". Lo que sigue sobre claves y "una vez" queda como registro.

**Requisito**: ADM-065.

```ts
// src/hooks/useEntradaEnPantalla.ts
export type FaseDeEntrada = "espera" | "animando" | "final";

/** Claves de lo ya animado desde que se entró a la sección. */
const yaAnimadas = new Set<string>();
export const olvidarEntradas = (): void => yaAnimadas.clear();

const puedeAnimar = (): boolean =>
  typeof IntersectionObserver !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: no-preference)").matches;

const debeAnimar = (clave: string | null): clave is string =>
  clave !== null && !yaAnimadas.has(clave) && puedeAnimar();

export const useEntradaEnPantalla = <T extends Element>(
  clave: string | null,
): readonly [RefCallback<T>, FaseDeEntrada] => {
  const [fase, setFase] = useState<FaseDeEntrada>(() =>
    debeAnimar(clave) ? "espera" : "final",
  );
  const referencia = useCallback((elemento: T | null) => {
    if (!elemento || !debeAnimar(clave)) return undefined;
    const observador = new IntersectionObserver((entradas) => {
      if (!entradas.some((entrada) => entrada.isIntersecting)) return;
      observador.disconnect();
      yaAnimadas.add(clave);
      elemento.addEventListener("animationend", () => setFase("final"), { once: true });
      setFase(puedeAnimar() ? "animando" : "final");
    }, { threshold: 0.2 });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [clave]);
  return [referencia, fase];
};
```

- **Fin de la animación**: con `animationend` la fase pasa a `final` y se quitan las clases. Sin eso, una barra nueva tras refrescar los datos (una cancha u hora que antes no estaba) heredaría la animación, y ADM-065 pide mostrarla directamente. Agregado en la implementación de T4.
- **Una vez**: la clave se registra cuando empieza la animación. Un elemento que nunca se vio se anima la primera vez que aparece, aunque ya se haya cambiado de mes.
- **Cada entrada a la pestaña** (pedido del usuario, 2026-12-23; antes era una vez por carga de página): `TableroEstadisticas` se desmonta al salir y la limpieza de su efecto llama a `olvidarEntradas`. Cambiar de mes o de día no lo desmonta, así que no repite.
- **StrictMode**: el inicializador solo lee. La segunda conexión de la referencia crea otro observador después de desconectar el primero, y el registro se escribe en la devolución de llamada, que es asíncrona. No se consume la animación en el montaje descartado.
- **Referencia de función y no `useRef` con efecto**: un gráfico puede pasar de "Sin ingresos" a tener dibujo sin remontarse. Un efecto con `useRef` no se enteraría del elemento nuevo y las barras quedarían ocultas; la referencia de función corre cuando el elemento aparece.
- **Reglas de hooks**: no hay `setState` en el cuerpo de un efecto ni lectura de referencias en el render. Devuelve una tupla para que la regla `react-hooks/refs` no confunda un objeto `{ ref, fase }` con una referencia.
- **Sin observador o con movimiento reducido**: `final` desde el primer render.

**Claves**:

| Elemento | Clave | Elemento observado |
|---|---|---|
| Tarjeta | `tarjeta:dia:<nombre>` o `tarjeta:mes:<nombre>` | La tarjeta |
| Contador | `contador:dia:<nombre>` o `contador:mes:<nombre>` | Su `<span>` |
| Gráfico | `grafico:<título>` | El elemento `role="img"` |

Las claves no llevan mes ni fecha: por eso un mes nuevo no repite. Al pasar de "Mes" a "Día" se montan las tarjetas del día, que tienen claves propias y se animan una sola vez; las del mes no se remontan. Se observa el dibujo y no la figura, porque una tabla abierta la haría demasiado alta para el umbral.

**Alternativas descartadas**: `sessionStorage` (sobrevive a la recarga y la spec pide volver a animar); un contexto en AD (más piezas para el mismo alcance).

### D16. Animaciones CSS pausadas hasta entrar en pantalla

**Ajuste de T4b (D20)**: `TarjetaEstadistica` recibe `animaAlEntrar?: boolean` en lugar de `claveDeEntrada`, y `index.css` suma el fundido de la grilla (`fundido`).

**Requisitos**: ADM-065, ADM-042.

```css
/* index.css: entrada de "Estadísticas" (ADM-065) */
@keyframes aparecer { from { opacity: 0; transform: translateY(0.5rem); } }
@keyframes crecer-vertical { from { transform: scaleY(0); } }
@keyframes crecer-horizontal { from { transform: scaleX(0); } }

@media screen and (prefers-reduced-motion: no-preference) {
  .entrada-aparecer { animation: aparecer 400ms ease-out; }
  .entrada-vertical { animation: crecer-vertical 700ms cubic-bezier(0.22, 1, 0.36, 1); }
  .entrada-horizontal { animation: crecer-horizontal 700ms cubic-bezier(0.22, 1, 0.36, 1); transform-origin: left; }
  .entrada-en-espera { animation-play-state: paused; }
}
```

```ts
export const clasesDeEntrada = (fase: FaseDeEntrada, tipo: "aparecer" | "vertical" | "horizontal"): string;
// "final": ""; "animando": "entrada-<tipo>"; "espera": "entrada-<tipo> entrada-en-espera"
```

- Pausada en el instante 0, la animación muestra su cuadro `from`: no hace falta otra clase de estado oculto. Al quitar la pausa continúa desde ahí.
- Los cuadros solo declaran `from`, así que al terminar rige el estilo normal. No hay `fill-mode` ni contextos de apilamiento residuales.
- Todo vive dentro de la consulta de medios. Si el usuario activa el movimiento reducido con la página abierta, el contenido aparece completo; al imprimir, también.
- Son clases escritas a mano porque `.entrada-en-espera` debe ir después de las que fijan `animation`. Con utilidades de Tailwind ese orden no está garantizado.
- Los nombres de clase completos van en una tabla literal en el hook.

**Dónde se aplica**:

| Componente | Aplicación |
|---|---|
| `TarjetaEstadistica` | Propiedad opcional `claveDeEntrada?: string`; `aparecer` en la raíz. Sin ella no se anima: así quedan la grilla y el historial, que usan la misma tarjeta (`EstadisticasDelPeriodo.tsx`) |
| `GraficoColumnas` | Un `<g>` interno por columna, solo con sus rectángulos, con `vertical` y `style={{ transformOrigin: "0px <yCero>px" }}` |
| `BarraComposicion` | Un contenedor interno de las partes, con `horizontal` |
| `GraficoBarrasHorizontales` | Cada barra, con `horizontal` |

- **Crecimiento desde el cero**: con el origen en `yCero` (`GraficoColumnas.tsx:84`), los ingresos crecen hacia arriba y las devoluciones hacia abajo. Eje, rótulos y marco del día elegido quedan fuera del grupo y no se deforman.
- Volver a mostrar una serie no reinicia la animación: el `<g>` animado ya estaba montado.
- Las figuras, leyendas y tablas están siempre visibles. Solo crecen las barras.
- La tarjeta aparece al montarse, también con su esqueleto de carga. El valor cuenta después, cuando hay datos: así no parpadea una tarjeta ya visible.

**Se elimina `motion-safe:transition-[width]`** de `BarraComposicion.tsx:71` y `GraficoBarrasHorizontales.tsx:74`: animaría los datos nuevos, que ADM-065 pide mostrar directamente.

### D17. Componente `Contador`

**Ajuste de T4b (D20)**: las propiedades son `valor` y `formatear`; cuenta también cuando el valor cambia, desde el número visible (400 ms; 700 al entrar), en lugar de mostrarlo directamente.

**Requisitos**: ADM-065 ("Valor final accesible"), ADM-040.

```tsx
interface ContadorProps { clave: string; valor: number; formatear: (valor: number) => string }
```

- Usa `useEntradaEnPantalla` con su propia clave. `TarjetasDelTablero` lo pasa como `valor` en lugar del texto. Se monta cuando hay datos, porque antes está el esqueleto.
- `animando`: un efecto arranca `requestAnimationFrame`; `setAvance` se llama solo dentro del cuadro, y la limpieza lo cancela. Dura 700 ms, con desaceleración. Se muestra la parte entera contada más los decimales del valor final (`Math.trunc(valor * avance) + (valor - Math.trunc(valor))`): un importe con centavos no cambia de cantidad de decimales y un neto negativo no pasa por "$-0".
- `espera`: muestra el valor final con `motion-safe:opacity-0`. No se dibuja un "0" que parezca un dato real.
- `final`, o con el conteo terminado: solo el texto `formatear(valor)`, exacto y sin duplicados. Si los datos se vuelven a pedir, el valor nuevo aparece directamente.
- **Lectores de pantalla**: mientras no terminó, el valor final va en un `sr-only` y la copia animada en `aria-hidden="true"` con `tabular-nums`. No hay región viva.
- Un porcentaje nulo ("—") se muestra sin contador.
- Un valor 0 se muestra directamente; su clave se registra igual al entrar en pantalla, así no cuenta más tarde al cambiar de mes o de día.

**Alternativa descartada**: animar el número con CSS (`@property`). No permite el formato `es-AR` ni el signo.

## T4b: cambio de fecha sin saltos

### D20. Conservar lo anterior mientras carga y animar el cambio

**Requisitos**: ADM-043, ADM-012, ADM-035, ADM-011, ADM-065.

**Pedido del usuario (2026-12-23)**: al cambiar de fecha, la pantalla salta; que cambie con animación o de forma más sutil.

**Causa, medida en el navegador**: en "Estadísticas", otro mes reemplaza tarjetas y gráficos por esqueletos unos 20 a 30 ms (la página pasa de 1829 a 1488 px y vuelve); otro día cambia los números de golpe y teletransporta el marco. En la grilla, la tabla se reemplaza por "Cargando grilla del día..." y las tarjetas por "..." unos 20 ms (de 1289 a 900 px y vuelve).

**Lo anterior en pantalla**: `useConservado(actual, descartar)` (`src/hooks/useConservado.ts`) devuelve lo actual o lo último que hubo, ajustando estado durante el render, sin efectos ni referencias. Exporta `clasesDeAtenuado`: transición de opacidad de 200 ms, a 0,5 y con 150 ms de retraso al atenuar; con movimiento reducido la duración es 0 y se conserva el retraso.

| Pantalla | Qué se conserva |
|---|---|
| "Estadísticas" | `{ filtro, datos }`; mes y período de comparación salen de ese filtro. Con error se descarta, y el comportamiento es el anterior |
| Tarjetas de la grilla y del historial | `{ titulo, datos }`; con error rige ADM-035, sin cambios |
| Grilla | La agenda ya estaba en estado; se suma `fechaCargada`, con la que se dibuja |

**Grilla**: `inert` y `aria-busy` mientras hay un pedido; atenuada solo si `fechaCargada` difiere de la elegida; la tabla lleva `key` por fecha y el fundido solo tras un cambio de fecha, así que un refresco de la misma fecha no parpadea. El contenedor de desplazamiento no se desmonta. Las respuestas fuera de orden se siguen ignorando con la limpieza del efecto. Si falla otra fecha, se descarta la agenda anterior y se avisa "No se pudo cargar la grilla del día.".

**Gráficos**: `key={mes}` en el contenedor; otro mes los crea de nuevo y las barras crecen; otro día no.

**Marco del día**: un `rect` y un `text` fuera de las columnas, cada uno con `translateX` y `transition-transform` de 300 ms solo sin movimiento reducido, sin eventos de puntero. El rótulo va centrado y limitado a 32 unidades de cada borde, así que no cambia de anclaje.

**Alternativas descartadas**: conservar el registro `yaAnimadas` con el mes en la clave (más estado para el mismo resultado); `View Transitions` (soporte desigual); guardar lo anterior en una referencia (leerla en el render no está permitido).

## Flujo de datos

```text
GET /bookings/admin/all ──> allBookings ──> filtrarPorEstadoYPago ──> lista
                                ^                    ^
      cancelar, cobrar, reembolsar          filtroEstado, filtroPago

recaudacion.porDia ──> columnas ──┬──> leyenda, resumen y tabla (completos)
                                  └──> columnasDelDibujo (0 en lo oculto) ──> eje y barras
```

## Contratos

Los tipos nuevos están en D1, D4, D7, D8, D9, D11, D12, D15 y D17. Todas las propiedades agregadas a componentes compartidos son opcionales y conservan el comportamiento actual por defecto. La excepción es `TarjetaReservaGrilla`, que tiene un único uso.

## Archivos y tramos

Un commit del usuario por tramo, en `desarrollo`. Las líneas suman agregadas y quitadas.

| Tramo | Archivo | Acción | Líneas |
|---|---|---|---|
| T1a | `src/utils/estilosEstado.ts` | Modificar: `TARJETA`, `clasesTarjetaReserva`, `COMPLETED` en info | 15 |
| T1a | `src/components/TarjetaReservaGrilla.tsx` | Modificar: propiedades, colores, línea, medidas y anillo interior | 45 |
| T1a | `src/index.css` | Modificar: seis tokens de tarjeta por tema y su puente `@theme` | 37 |
| T1a | `src/pages/AdminDashboard.tsx` | Modificar: "Jugada", propiedades y botón de 24 px | 10 |
| T1a | `scripts/contraste.mjs` | Modificar: tokens y pares de la tarjeta | 17 |
| T1b | `src/components/VentanaDialogo.tsx` | Modificar: `ancho` | 12 |
| T1b | `src/components/EditorHorarios.tsx` | Modificar: `FilaDelDia` y encabezado | 110 |
| T2 | `src/utils/filtroEstadoPago.ts` | Crear | 75 |
| T2 | `src/components/FiltrosEstadoPago.tsx` | Crear | 75 |
| T2 | `src/pages/AdminDashboard.tsx` | Modificar: estados, lista derivada y aviso | 50 |
| T3 | `src/utils/graficos.ts` | Modificar: `error`, `tieneMovimientos` | 12 |
| T3 | `src/components/GraficoColumnas.tsx` | Modificar: series ocultables y filas reducidas | 110 |
| T3 | `src/components/TablaDelGrafico.tsx` | Modificar: `resumida` | 50 |
| T3 | `src/components/GraficosDelTablero.tsx` | Modificar: opciones, clave y tonos | 15 |
| T4 | `src/hooks/useEntradaEnPantalla.ts` | Crear | 65 |
| T4 | `src/components/Contador.tsx` | Crear | 60 |
| T4 | `src/index.css` | Modificar: animaciones | 35 |
| T4 | `src/components/TarjetaEstadistica.tsx`, `TarjetasDelTablero.tsx` | Modificar: claves y contadores | 65 |
| T4 | `src/components/GraficoColumnas.tsx`, `BarraComposicion.tsx`, `GraficoBarrasHorizontales.tsx` | Modificar: crecimiento | 50 |

| Orden | Tramo | Estimado | Riesgo contra 400 | Depende de |
|---|---|---|---|---|
| 1 | T1a colores | 120-170 | Bajo | — |
| 2 | T1b editor | 120-180 | Bajo | — |
| 3 | T2 filtros | 200-280 | Medio | — (la etiqueta "Jugada" viene de T1a) |
| 4 | T3 ingresos | 190-260 | Bajo | — |
| 5 | T4 animaciones | 275-360 | Medio | T3 (`GraficoColumnas`) |

Total: unas 905 a 1.250 líneas. Si T4 supera 400, el corte natural es el hook con las tarjetas y contadores por un lado, y los gráficos por otro.

## Verificación

**Comandos por tramo**, desde `frontend/`: `npm run lint`, `npm run build`, `npm run verificar:paleta`, `npm run verificar:contraste` y `npm run verificar:temas`. En T1a, además, probar que el script falla al oscurecer a mano un color de tarjeta y al quitar un token (se deshace).

**Al cierre**: `npx tsc --noEmit`, `npm run test:unit` y `npm test` en `backend/` contra la base descartable, y comprobar que el cambio no toca `backend/`. El frontend no tiene pruebas automáticas; `filtroEstadoPago.ts` y `tieneMovimientos` quedan listos para `calidad-ci`.

**Guiones en Chromium**, contra `reservas_prueba`, con teclado y en los cinco temas donde haya color:

| Guion | Tramo | Contenido | Requisitos |
|---|---|---|---|
| G1 | T1a | Confirmada, pendiente y jugada en los cinco temas y en escala de grises; nombre accesible; marcar y desmarcar jugado; foco visible en las tres tarjetas; color real del fondo contra el del tema; icono con el puntero encima en la jugada de "Lino" | ADM-012, ADM-025, ADM-063 |
| G2 | T1a | Tarjeta de 96 px y filas de 113 px con nombre largo, "Invitado", seña y saldo; letra al 125 % y al 150 % comparada con la versión actual | ADM-044 |
| G3 | T1a | Azul y "Jugada" en historial, detalle, "Mis reservas" y página del invitado; bloqueo y modo "Bloquear turnos" sin cambios | ADM-013, ADM-060, ADM-063 |
| G4 | T1b | Editor a 1280x720, 768 y 360 px; árbol de accesibilidad; `Tab`; nota y errores bajo su día; cuerpo del `PUT` igual; ancho de las demás ventanas | ADM-047 |
| G5 | T2 | Cada opción de estado y pago, combinada con día, mes y cancha; sin pedidos nuevos en la red; persistencia y recarga; los mensajes vacíos; 360 px | ADM-064, ADM-013, ADM-035 |
| G6 | T2 | Cancelar, cobrar y reembolsar con un filtro activo; aviso con la lista vacía | ADM-064 |
| G7 | T3 | Ocultar cada serie y las tres; eje, texto emergente, totales, tabla y tarjetas; cambio de mes y de pestaña; teclado; los otros gráficos sin botones | ADM-041 |
| G8 | T3 | Tabla reducida, día con neto 0, "Ver todos los días" y mes sin movimientos; tonos de "Turnos por estado" | ADM-041, ADM-042 |
| G9 | T4 | Entrada al desplazarse; de nuevo al volver a la pestaña; sin repetir al cambiar de mes y pasar de "Mes" a "Día"; devolución que crece hacia abajo; recarga | ADM-065 |
| G10 | T4 | Movimiento reducido; `IntersectionObserver` borrado antes de cargar; valor accesible durante el conteo; tabla sin animación; grilla e historial sin animaciones | ADM-065, ADM-042 |

G6 necesita un reembolso con éxito. Sin Mercado Pago conectado se simula la respuesta en el navegador y se deja anotado.

## Matriz de amenazas

No aplica: el cambio no toca enrutamiento, comandos, subprocesos, automatización de VCS ni integración de procesos. `contraste.mjs` solo suma la lectura de un archivo propio del repositorio.

## Migración y reversa

No hay datos, migraciones ni API. Cada tramo se revierte con `git revert`, en orden inverso. T3 requiere revertir antes T4, porque comparten `GraficoColumnas.tsx`; los demás son independientes.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Los fondos propios resultan fuertes o poco distinguibles en algún tema | Valores probados en el navegador y aprobados por el usuario; capturas en G1. Cambiarlos toca solo `index.css` y se vuelve a medir con el script |
| Solo 2 px de margen en la tarjeta | Medidas en píxeles (D3) y G2 |
| Un elemento queda en espera si el observador existe pero no avisa | Las cifras siguen en el árbol de accesibilidad; el observador siempre informa el estado inicial. G9 recorre todos los elementos |
| Al salir una fila de la lista filtrada, el foco vuelve al documento | Ya ocurre con otras acciones; el aviso de reembolso se anuncia. No se agrega manejo de foco |
| Diez botones de filtro ocupan varias líneas a 360 px | Se acomodan sin desborde; se revisa en G5 |
| Las estimaciones de frontend suelen quedar cortas | Medir cada tramo antes del commit y consultar si supera 400 |

## Correcciones propuestas a las specs

No se editaron.

1. **ADM-047, "apilarse".** El texto pide que en pantalla angosta los controles de cada día se apilen; la propuesta dice "apilado como hoy", y hoy los tres selectores comparten una línea. Para que no se lea como uno debajo de otro, reemplazar "En una pantalla angosta los controles de cada día DEBEN apilarse, con sus rótulos en cada día, sin desplazamiento horizontal." por "En una pantalla angosta cada día DEBE mostrarse en su propio bloque, uno debajo del otro, con el nombre del día, "Cerrado" y, debajo, apertura, cierre y turno con sus rótulos, sin desplazamiento horizontal.". En el escenario "Apilado en pantalla angosta", reemplazar "los controles de cada día se ven apilados con sus rótulos" por "cada día se ve en su propio bloque, con sus rótulos".

**Al archivar**, sin ser errores de la delta: la observación 40 de `administracion` y la sección "Temas por negocio" del skill `dominio-reservas` dicen que `verificar:contraste` no mide fondos con opacidad. Desde T1a mide los fondos y bordes propios de la tarjeta; los fondos con opacidad siguen sin medirse.

## Consultas de Context7 pendientes

| Tramo | Tema | Pregunta |
|---|---|---|
| T1a | Tailwind 4 | Resuelta sin consulta: la tarjeta no usa modificadores de opacidad, y el CSS compilado genera las seis clases con las variables del tema. |
| T1b | Tailwind 4 | ¿`md:sr-only` y `md:grid-cols-[7rem_5rem_repeat(3,minmax(0,1fr))]` son válidos tal cual? |
| T4 | React 19 | ¿Una referencia de función puede devolver una limpieza, y cómo la ejecuta StrictMode en el doble montaje? |
| T4 | Tailwind 4 | ¿Las clases y los `@keyframes` escritos fuera de `@layer` en `index.css` se conservan sin cambios en la compilación? |

Si React no admitiera la limpieza en la referencia, el reemplazo es guardar el elemento con `useState` (`ref={setElemento}`) y crear el observador en un efecto que dependa de él.

## Sin verificar en ejecución

- Que el color compuesto del navegador coincida con el del script; puede variar en 1 por canal (G1).
- Los contrastes de D1, calculados a mano; los confirma `verificar:contraste`.
- Las alturas de D3 y D7 (G2 y G4).
- El recorte del anillo de foco de la tarjeta (G1).
- `transform-origin` en unidades del `viewBox` sobre un `<g>` de SVG (G9).
- El umbral de 0,2 sobre un `<svg>` en 360 px de ancho (G9).

## Preguntas abiertas

Ninguna bloquea. No hay decisiones de producto pendientes.
