# Diseño: panel-estados-filtros-animaciones (N.º 18)

Fuente: `proposal.md`, `exploration.md` y `specs/administracion/spec.md` de esta carpeta; la delta spec es el contrato. Base leída: `desarrollo` en `1a4cead`. Solo frontend: ningún archivo de `backend/` cambia.

- AD = `frontend/src/pages/AdminDashboard.tsx`. Las demás rutas son relativas a `frontend/`, salvo indicación.
- No se ejecutó nada: los contrastes están calculados a mano con las fórmulas de `scripts/contraste.mjs:55-70`, y las medidas, sobre las clases. Lo que depende del navegador o de documentación externa figura en "Sin verificar".
- Este agente no tiene Context7: las consultas pendientes están al final.

## Enfoque técnico

1. **T1a.** La tarjeta recibe el estado, toma un tinte del 8 % sobre `superficie` con borde pleno del tono y suma una línea con la palabra. `contraste.mjs` lee la opacidad del propio código y mide el color compuesto.
2. **T1b.** Un solo marcado para las dos disposiciones del editor: una grilla CSS que cambia en `md`. Cada día es un `role="group"`.
3. **T2.** Módulo puro, componente presentacional y dos estados en AD. La lista filtrada se deriva en cada render, así que toda acción la reaplica sola.
4. **T3.** Dos propiedades opcionales en `GraficoColumnas`. Las series ocultas valen 0 solo para el dibujo.
5. **T4.** Un hook con `IntersectionObserver` y un registro por carga de página, animaciones CSS pausadas hasta entrar en pantalla y un contador con `requestAnimationFrame`.

Sin dependencias nuevas.

## T1a: colores por estado

### D1. Tinte del 8 % sobre `superficie`, con borde pleno del tono

**Requisitos**: ADM-063, ADM-060, ADM-059.

**Elección**: una tabla nueva en `src/utils/estilosEstado.ts`, con clases literales:

```ts
/** ADM-063: fondo y borde de la tarjeta de la grilla. El tinte se compone sobre el `superficie` del contenedor. */
const TARJETA: Partial<Record<EstadoAgenda, string>> = {
  PENDING: "border-aviso bg-aviso/8",
  CONFIRMED: "border-exito bg-exito/8",
  COMPLETED: "border-info bg-info/8",
};

export const clasesTarjetaReserva = (estado: EstadoAgenda): string =>
  TARJETA[estado] ?? "border-borde bg-superficie";
```

- La tarjeta deja de declarar `bg-superficie-alta`. Detrás de ella solo está `bg-superficie` del contenedor de la grilla (AD:1369): la celda no tiene fondo (AD:1441). Es el mismo mecanismo de `CeldaBloqueoGrilla.tsx:33` (`bg-bloqueo/10`).
- El texto es siempre `text-texto`. Se quita la rama `completada` (`TarjetaReservaGrilla.tsx:58-62`).
- `TONO_ESTADO_RESERVA.COMPLETED` pasa de `neutro` a `info` (`estilosEstado.ts:22`). Lo comparten el historial, "Mis reservas" y la página del invitado (ADM-013).
- El valor por defecto de `clasesTarjetaReserva` no se alcanza: la grilla no recibe `CANCELLED` ni `EXPIRED`, y `BLOCKED` tiene su celda.

**Por qué 8 % y no 10 %**: con 10 %, "Invitado" (neutro) sobre el tinte de aviso da 4,46:1 en "Cacao" y no cumple. Con 9 % el mínimo es 4,55:1; con 8 %, 4,67:1. Se elige 8 % por el margen. **El tope es 9 %.** El borde pleno y la palabra llevan el peso de la distinción; el fondo la refuerza.

| Base y opacidad | Par más justo | Contraste | Resultado |
|---|---|---|---|
| `superficie-alta`, 10 % | Lino: aviso sobre tinte de aviso | 4,30 | No cumple |
| `superficie-alta`, 8 % | Cacao: neutro sobre tinte de aviso | 4,09 | No cumple |
| `superficie`, 10 % | Cacao: neutro sobre tinte de aviso | 4,46 | No cumple |
| `superficie`, 9 % | Cacao: neutro sobre tinte de aviso | 4,55 | Cumple, justo |
| **`superficie`, 8 %** | Cacao: neutro sobre tinte de aviso | **4,67** | **Cumple** |

Contrastes de la opción elegida (mínimo 4,5 en textos y 3 en iconos):

| Tema | "Invitado" sobre éxito / aviso / info | Éxito sobre éxito / info | Info sobre éxito / info | Aviso sobre aviso | Icono más justo, en reposo |
|---|---|---|---|---|---|
| Oscuro | 5,41 / 5,36 / 5,46 | 6,42 / 6,47 | 5,99 / 6,04 | 6,63 | error 5,48 |
| Claro | 5,46 / 5,51 / 5,48 | 7,14 / 7,17 | 6,31 / 6,34 | 5,68 | error 6,28 |
| Lino | 4,80 / 4,84 / 4,80 | 5,42 / 5,42 | 5,34 / 5,35 | 4,84 | acento 4,57 |
| Bosque suave | 4,72 / 4,74 / 4,77 | 5,64 / 5,70 | 5,20 / 5,26 | 5,85 | error 4,85 |
| Cacao | 4,68 / **4,67** / 4,72 | 5,45 / 5,49 | 5,21 / 5,24 | 5,72 | error 4,70 |

- La palabra de estado y los chips "Pagada" y "Saldo" son los pares de éxito e información.
- Titular y precio usan `texto`, siempre muy por encima (en "Lino", el tema más justo, unos 10:1).
- Con el puntero encima, el icono de acento queda sobre `acento/30` compuesto con el tinte. El mínimo es 3,12:1 en "Lino": cumple 3:1.

**Alternativas descartadas**:

- Conservar `superficie-alta`: no cumple ni con 8 %.
- Una opacidad por tema o por tono: más reglas para un beneficio que no se nota.
- Aclarar el token `neutro` de "Cacao" y usar 10 %: cambia insignias de otras pantallas ya aprobadas.
- Una variable `color-mix` propia por estado: Tailwind ya genera ese `color-mix` con la clase literal.

### D2. `contraste.mjs` mide el color compuesto y lee la opacidad del código

**Requisitos**: ADM-063 (escenario "Contraste sobre el tinte"), ADM-059.

En el CSS ya generado, `bg-bloqueo/10` es `color-mix(in oklab, var(--tema-bloqueo) 10%, transparent)`. Mezclar con `transparent` conserva el color y solo cambia el alfa, y el navegador compone ese alfa en sRGB. La fórmula equivalente por canal es `round(base × (1 − a) + tono × a)`.

**Elección**:

- El script lee `src/utils/estilosEstado.ts` y extrae tono y opacidad con `/border-(exito|aviso|info) bg-\1\/(\d+)/g`. Si no encuentra exactamente los tres tonos, suma una falla. Así la opacidad tiene una sola fuente.
- Una función nueva `componer(tono, base, opacidad)` devuelve `#rrggbb`, que `relacion` ya sabe medir.
- Pares nuevos por tema, con el mismo formato de salida (`neutro / aviso 8 % sobre superficie`):

| Tinte | A 4,5:1 | A 3:1 |
|---|---|---|
| éxito | `texto`, `neutro`, `exito`, `info` | `acento-texto`, `error`, `texto` |
| info | `texto`, `neutro`, `info`, `exito` | `acento-texto`, `error`, `texto` |
| aviso | `texto`, `neutro`, `aviso` | `acento-texto`, `error`, `texto` |

El estado con el puntero encima no entra en el script: está calculado en D1 y se revisa en G1.

**Alternativa descartada**: escribir la opacidad también en el script. Un cambio en la clase dejaría la verificación en verde midiendo otro color.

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

**Anillo de foco, a comprobar**: el botón dibuja su anillo por fuera del pseudoelemento `after:inset-0` (`TarjetaReservaGrilla.tsx:68`), y la tarjeta tiene `overflow-hidden`. Es posible que hoy quede recortado. Si G1 lo confirma, se agrega `focus-visible:after:ring-inset` en T1a. Además, en "Oscuro" y "Claro" el acento es igual al borde de éxito: el anillo debe verse también en una confirmada.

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

### D15. Hook `useEntradaEnPantalla` con registro por carga de página

**Requisito**: ADM-065.

```ts
// src/hooks/useEntradaEnPantalla.ts
export type FaseDeEntrada = "espera" | "animando" | "final";

/** Claves de lo ya animado desde que se cargó la página; se vacía solo al recargar. */
const yaAnimadas = new Set<string>();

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
      setFase(puedeAnimar() ? "animando" : "final");
    }, { threshold: 0.2 });
    observador.observe(elemento);
    return () => observador.disconnect();
  }, [clave]);
  return [referencia, fase];
};
```

- **Una vez**: la clave se registra cuando empieza la animación. Un elemento que nunca se vio se anima la primera vez que aparece, aunque ya se haya cambiado de mes.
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

**Requisitos**: ADM-065 ("Valor final accesible"), ADM-040.

```tsx
interface ContadorProps { clave: string; valor: number; formatear: (valor: number) => string }
```

- Usa `useEntradaEnPantalla` con su propia clave. `TarjetasDelTablero` lo pasa como `valor` en lugar del texto. Se monta cuando hay datos, porque antes está el esqueleto.
- `animando`: un efecto arranca `requestAnimationFrame`; `setAvance` se llama solo dentro del cuadro, y la limpieza lo cancela. Dura 700 ms, con desaceleración. Se muestra `formatear(Math.round(valor * avance))`.
- `espera`: muestra el valor final con `motion-safe:opacity-0`. No se dibuja un "0" que parezca un dato real.
- `final`, o con el conteo terminado: solo el texto `formatear(valor)`, exacto y sin duplicados. Si los datos se vuelven a pedir, el valor nuevo aparece directamente.
- **Lectores de pantalla**: mientras no terminó, el valor final va en un `sr-only` y la copia animada en `aria-hidden="true"` con `tabular-nums`. No hay región viva.
- Un porcentaje nulo ("—") se muestra sin contador.

**Alternativa descartada**: animar el número con CSS (`@property`). No permite el formato `es-AR` ni el signo.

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
| T1a | `src/components/TarjetaReservaGrilla.tsx` | Modificar: propiedades, tinte, línea y medidas | 45 |
| T1a | `src/pages/AdminDashboard.tsx` | Modificar: "Jugada", propiedades y botón de 24 px | 10 |
| T1a | `scripts/contraste.mjs` | Modificar: composición y pares nuevos | 50 |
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

**Comandos por tramo**, desde `frontend/`: `npm run lint`, `npm run build`, `npm run verificar:paleta`, `npm run verificar:contraste` y `npm run verificar:temas`. En T1a, además, probar que el script falla al subir a mano una opacidad a 10 (se deshace).

**Al cierre**: `npx tsc --noEmit`, `npm run test:unit` y `npm test` en `backend/` contra la base descartable, y comprobar que el cambio no toca `backend/`. El frontend no tiene pruebas automáticas; `filtroEstadoPago.ts` y `tieneMovimientos` quedan listos para `calidad-ci`.

**Guiones en Chromium**, contra `reservas_prueba`, con teclado y en los cinco temas donde haya color:

| Guion | Tramo | Contenido | Requisitos |
|---|---|---|---|
| G1 | T1a | Confirmada, pendiente y jugada en los cinco temas y en escala de grises; nombre accesible; marcar y desmarcar jugado; foco visible en los tres tintes; color real del fondo contra el del script | ADM-012, ADM-025, ADM-063 |
| G2 | T1a | Tarjeta de 96 px y filas de 113 px con nombre largo, "Invitado", seña y saldo; letra al 125 % y al 150 % comparada con la versión actual | ADM-044 |
| G3 | T1a | Azul y "Jugada" en historial, detalle, "Mis reservas" y página del invitado; bloqueo y modo "Bloquear turnos" sin cambios | ADM-013, ADM-060, ADM-063 |
| G4 | T1b | Editor a 1280x720, 768 y 360 px; árbol de accesibilidad; `Tab`; nota y errores bajo su día; cuerpo del `PUT` igual; ancho de las demás ventanas | ADM-047 |
| G5 | T2 | Cada opción de estado y pago, combinada con día, mes y cancha; sin pedidos nuevos en la red; persistencia y recarga; los mensajes vacíos; 360 px | ADM-064, ADM-013, ADM-035 |
| G6 | T2 | Cancelar, cobrar y reembolsar con un filtro activo; aviso con la lista vacía | ADM-064 |
| G7 | T3 | Ocultar cada serie y las tres; eje, texto emergente, totales, tabla y tarjetas; cambio de mes y de pestaña; teclado; los otros gráficos sin botones | ADM-041 |
| G8 | T3 | Tabla reducida, día con neto 0, "Ver todos los días" y mes sin movimientos; tonos de "Turnos por estado" | ADM-041, ADM-042 |
| G9 | T4 | Entrada al desplazarse; una vez al volver, cambiar de mes y pasar de "Mes" a "Día"; devolución que crece hacia abajo; recarga | ADM-065 |
| G10 | T4 | Movimiento reducido; `IntersectionObserver` borrado antes de cargar; valor accesible durante el conteo; tabla sin animación; grilla e historial sin animaciones | ADM-065, ADM-042 |

G6 necesita un reembolso con éxito. Sin Mercado Pago conectado se simula la respuesta en el navegador y se deja anotado.

## Matriz de amenazas

No aplica: el cambio no toca enrutamiento, comandos, subprocesos, automatización de VCS ni integración de procesos. `contraste.mjs` solo suma la lectura de un archivo propio del repositorio.

## Migración y reversa

No hay datos, migraciones ni API. Cada tramo se revierte con `git revert`, en orden inverso. T3 requiere revertir antes T4, porque comparten `GraficoColumnas.tsx`; los demás son independientes.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| El tinte del 8 % se ve muy suave, sobre todo en los temas oscuros | Borde pleno y palabra; captura al usuario en G1. Puede subir a 9 % sin cambiar el diseño; más que eso exige tocar el token `neutro` de "Cacao" |
| Solo 2 px de margen en la tarjeta | Medidas en píxeles (D3) y G2 |
| Un elemento queda en espera si el observador existe pero no avisa | Las cifras siguen en el árbol de accesibilidad; el observador siempre informa el estado inicial. G9 recorre todos los elementos |
| Al salir una fila de la lista filtrada, el foco vuelve al documento | Ya ocurre con otras acciones; el aviso de reembolso se anuncia. No se agrega manejo de foco |
| Diez botones de filtro ocupan varias líneas a 360 px | Se acomodan sin desborde; se revisa en G5 |
| Las estimaciones de frontend suelen quedar cortas | Medir cada tramo antes del commit y consultar si supera 400 |

## Correcciones propuestas a las specs

No se editaron.

1. **ADM-047, "apilarse".** El texto pide que en pantalla angosta los controles de cada día se apilen; la propuesta dice "apilado como hoy", y hoy los tres selectores comparten una línea. Para que no se lea como uno debajo de otro, reemplazar "En una pantalla angosta los controles de cada día DEBEN apilarse, con sus rótulos en cada día, sin desplazamiento horizontal." por "En una pantalla angosta cada día DEBE mostrarse en su propio bloque, uno debajo del otro, con el nombre del día, "Cerrado" y, debajo, apertura, cierre y turno con sus rótulos, sin desplazamiento horizontal.". En el escenario "Apilado en pantalla angosta", reemplazar "los controles de cada día se ven apilados con sus rótulos" por "cada día se ve en su propio bloque, con sus rótulos".

**Al archivar**, sin ser errores de la delta: la observación 40 de `administracion` y la sección "Temas por negocio" del skill `dominio-reservas` dicen que `verificar:contraste` no mide fondos con opacidad. Desde T1a mide los tintes de la tarjeta; los demás siguen sin medirse.

## Consultas de Context7 pendientes

| Tramo | Tema | Pregunta |
|---|---|---|
| T1a | Tailwind 4 | ¿Se acepta `/8` como modificador de opacidad sin corchetes, y también sobre colores de `@theme inline`? |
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
