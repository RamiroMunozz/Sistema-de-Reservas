# Diseño: tarjetas-grilla-filtro-cancha (N.º 13)

Fuente: `proposal.md` (decisiones 1 a 4 y suposiciones 1 a 5, no se reabren) y `exploration.md` de esta carpeta, más los criterios fijados por el usuario el 2026-12-14. Base verificada: `desarrollo` en `9151735`. Este diseño resuelve los siete puntos abiertos de la propuesta; cada afirmación sobre el código cita la ruta y la línea leídas en esta fase.

Versiones reales (de `package.json`): React 19.2, Vite 8.2 (no 7), Tailwind 4.3, TypeScript 6.0, `eslint-plugin-react-hooks` 7.1; backend Express 5.2 y Zod 4.4. Context7 no estuvo disponible para este agente: ninguna afirmación sobre el comportamiento de `<dialog>` en React o en los navegadores, ni sobre variantes de Tailwind, quedó verificada contra documentación. Lo que depende de eso se marca "sin verificar" y se confirma en los guiones del navegador (G3 y G4).

## Enfoque técnico

1. **Filtro en el servidor.** `courtId` se suma al esquema del listado del dueño y al `where`, junto a `negocioId` y al rango de `date` o `month`. La pertenencia se verifica en el servicio con `buscarCanchaPropia`, que no filtra por `isActive` (`backend/src/modules/negocios/pertenencia.ts:29-44`): una cancha propia inactiva es válida sin tocar esa función.
2. **Componentes presentacionales y contenedor único.** La tarjeta (`TarjetaReservaGrilla`), la ventana de detalle (`DetalleReserva`) y el selector (`SelectorCancha`) reciben datos ya calculados y callbacks; `AdminDashboard.tsx` sigue siendo el contenedor que pide a la API y guarda el estado. Así no hay que mover a otros archivos los ayudantes internos del panel (`contactoDeReserva`, `nombreDelInvitado`, `BotonWhatsApp`, `AdminBooking`, `AdminDashboard.tsx:83-241`).
3. **Ventana con el elemento nativo `<dialog>` y `showModal()`.** Una base genérica (`VentanaDialogo`) da Esc, fondo inerte, `::backdrop`, foco inicial y devolución del foco; el detalle de la reserva la usa. La base sirve después para el modal de turno manual, fuera de alcance.
4. **Alto fijo por construcción.** La tarjeta y el marcador "Libre" o "No disponible" miden exactamente lo mismo (`ALTO_TARJETA_GRILLA`, 96 px, con `overflow-hidden`) y la celda tiene un relleno fijo; ninguna fila puede crecer porque ningún contenido puede.
5. **Un único contenedor de scroll** con alto máximo y `overflow-auto`, encabezado `sticky top-0`, columna de horas `sticky left-0` y esquina por encima de ambos.
6. **Sin migraciones ni dependencias nuevas.**

## Decisiones de arquitectura

### D1. `courtId` en el esquema del listado (ADM-008)

**Elección**:

```ts
// booking.dto.ts
// Filtros del listado del dueño (ADM-008): por el día o por el mes del turno, nunca los dos, y
// opcionalmente por cancha. Un parámetro repetido llega como arreglo y falla el `string`.
export const listadoAdminSchema = z
  .object({
    date: fechaSchema.optional(),
    month: mesSchema.optional(),
    courtId: uuidSchema("El courtId").optional(),
  })
  .refine((consulta) => !(consulta.date && consulta.month), {
    message: "Usá date o month, no los dos a la vez.",
    path: ["month"],
  });
```

- `courtId` compone con el `refine` sin cambiarlo: el refine solo mira `date` y `month`, así que `courtId` vale solo, con `date` o con `month`; `date` y `month` juntos siguen dando 400 con o sin `courtId`.
- Parámetro repetido (`?courtId=a&courtId=b`): Express 5 entrega un arreglo y `z.string()` lo rechaza: 400. Es el mismo mecanismo que ya prueba `listadoAdminFiltros.test.ts:208-209` para `date` y `month`.
- Vacío (`?courtId=`): la cadena vacía no es UUID: 400. El frontend nunca lo envía (omite el parámetro en "Todas las canchas").
- Sintaxis con corchetes (`?courtId[x]=y`): con el analizador de consultas por defecto de Express 5 (sin verificar con documentación) la clave llega como `"courtId[x]"`, que Zod descarta por desconocida; el listado responde como sin filtro. No se agrega un caso: no filtra nada ajeno, porque `negocioId` sigue en el `where`.
- Zod 4 valida el UUID según el RFC (versión y variante): las pruebas usan `randomUUID()` para el id inexistente, no ceros ni cadenas inventadas.

**Alternativas descartadas**: un esquema aparte para `courtId` validado en el controlador (dos `parse` para una misma consulta y el tipo `ListadoAdminDTO` partido); aceptar `courtId` como lista separada por comas (es selección múltiple, fuera de alcance).

### D2. Pertenencia de la cancha y capas (ADM-008, punto 4 del pedido)

**Elección**: la verificación va en el servicio, no en el controlador.

```ts
// booking.service.ts
async getAllBookingsForAdmin(idNegocio: string, filtro: ListadoAdminDTO = {}) {
  // Cancha ajena o inexistente: el mismo 404 (NEG-007). Una propia inactiva es válida:
  // buscarCanchaPropia no filtra por isActive.
  if (filtro.courtId) {
    await buscarCanchaPropia(idNegocio, filtro.courtId);
  }
  const rango = rangoDelListado(filtro);
  const reservas = await prisma.booking.findMany({
    where: {
      negocioId: idNegocio,
      ...(filtro.courtId ? { courtId: filtro.courtId } : {}),
      ...(rango ? { startTime: rango } : {}),
    },
    include: incluirParaVistaAdmin,
    orderBy: { startTime: "desc" },
  });
  // ... sin cambios
}
```

- `buscarCanchaPropia(idNegocio, id)` busca `where: { id, complex: { negocioId: idNegocio } }` sin `isActive` (`pertenencia.ts:35-37`) y lanza `NotFoundError("Cancha no encontrada")`. No se modifica: sus otros consumidores no cambian.
- El controlador (`booking.controller.ts:99-111`) no cambia: ya hace `listadoAdminSchema.parse(req.query)` y pasa el filtro; el `ZodError` da 400 en `errorHandler.ts:12-13`.
- Lectura y consulta no van en transacción: aunque la cancha cambiara de complejo entre ambas, el `negocioId` del `where` impide ver reservas ajenas, y una cancha no cambia de negocio (solo de complejo dentro del mismo, CAN-018).
- `rangoDelListado` (`filtrosReserva.ts:31-47`) no cambia: recibe el mismo `ListadoAdminDTO`, que ahora también trae `courtId`, y lo ignora.

**Alternativas descartadas**: no verificar y devolver `[]` (seguro porque `negocioId` está en el `where`, pero oculta el error y contradice la decisión 3); verificar en el controlador (regla "controladores solo HTTP" de `AGENTS.md`); una función nueva `buscarCanchaPropiaInactivaIncluida` (innecesaria: la actual ya acepta inactivas).

### D3. Pruebas de T1 (TDD estricto)

**Elección**: RED observado antes de tocar `booking.dto.ts` y `booking.service.ts`.

- `backend/tests/listadoAdmin.test.ts` (unitaria, proyecto `unit`), nuevo `describe` o casos dentro del de `listadoAdminSchema`:
  - acepta solo `courtId`; `courtId` con `date`; `courtId` con `month`;
  - rechaza `courtId` que no es UUID (`"cancha-1"`, `""`), repetido (arreglo de dos UUID) y `date` y `month` juntos aunque venga `courtId`.
  - RED esperado: hoy Zod descarta `courtId` y el `safeParse` de un valor inválido da éxito; los casos de rechazo fallan.
- `backend/tests/listadoAdminFiltros.test.ts` (con base, ya en `archivosConBase.ts`):
  - Preparación: en `beforeAll`, una segunda cancha activa de A (`canchaA2`) y una inactiva de A (`canchaInactivaA`, `isActive: false`). `crearReserva` gana un parámetro opcional de cancha (hoy elige por negocio, `:68`). Fechas en 2031 y 2032, como el resto del archivo.
  - Casos nuevos (`describe("filtro por cancha (?courtId=)")`):
    1. solo `courtId`: devuelve las reservas de esa cancha, de todas las fechas y estados (incluidas `CANCELLED` y `EXPIRED`), en orden descendente, y no las de `canchaA2`;
    2. `courtId` con `date`: solo las de esa cancha y ese día;
    3. `courtId` con `month`: solo las de esa cancha y ese mes;
    4. cancha propia inactiva: 200 con sus reservas;
    5. cancha de otro negocio (`canchaB`, que tiene reservas): 404, sin reservas de B en el cuerpo;
    6. cancha inexistente (`randomUUID()`): 404 con el mismo `status` y el mismo cuerpo que el caso 5 (se comparan los dos cuerpos con `toEqual`);
    7. cancha propia sin reservas: 200 y `[]`;
    8. sin `courtId`: devuelve las reservas de las dos canchas de A (no regresión).
  - En el `it.each` de pedidos inválidos (`:203-219`): `courtId` no UUID, vacío, repetido y `date`, `month` y `courtId` juntos.
  - RED esperado: los casos 1 a 3 devuelven también las de `canchaA2`; el 4 pasa por accidente (devuelve todo) y no cuenta como RED; los 5 y 6 dan 200 en vez de 404; los inválidos dan 200.
- Comandos, desde `backend/`: `npm.cmd run test:unit` para iterar la unitaria; `npm.cmd test` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` apuntando a `reservas_prueba` (puerto 5434), después de recargar la semilla; `npx.cmd tsc --noEmit` al cerrar. Control de clasificación: `test:unit` con una `DATABASE_URL` inalcanzable.

### D4. Selector de cancha: componente propio (ADM-013, punto 5 abierto)

**Elección**: `frontend/src/components/SelectorCancha.tsx`, presentacional, al lado de `FiltroReservas` dentro de la pestaña "Todas las Reservas". No se extiende `FiltroReservas`, porque también lo usa la pestaña "Estadísticas" con `modos={["dia","mes"]}` (`FiltroReservas.tsx:12-13`), que no filtra por cancha.

```tsx
interface OpcionCancha {
  id: string;
  /** "Cancha 1", "Cancha 1 · Complejo Norte", "Cancha 3 (inactiva)". */
  etiqueta: string;
}

interface SelectorCanchaProps {
  /** "" = todas las canchas. */
  valor: string;
  opciones: OpcionCancha[];
  onCambio: (idCancha: string) => void;
  /** Falló GET /admin/complexes: se muestra el aviso y el selector queda deshabilitado. */
  sinLista: boolean;
}
```

- `<label>` visible "Cancha" asociado al `<select>` (`useId`); primera opción `value=""` "Todas las canchas".
- Función pura en `utils/canchasPanel.ts`:

```ts
export const opcionesDeCancha = (complejos: ComplejoAdmin[]): OpcionCancha[] => {
  const conComplejo = complejos.length > 1;
  return complejos.flatMap((complejo) =>
    complejo.courts.map((cancha) => ({
      id: cancha.id,
      etiqueta:
        `${cancha.name}${conComplejo ? ` · ${complejo.name}` : ""}` +
        `${cancha.isActive ? "" : " (inactiva)"}`,
    })),
  );
};
```

  Orden: el de `GET /admin/complexes` (complejos y canchas ya ordenados por nombre, `reemplazarCancha` mantiene el orden, `canchasPanel.ts:70-72`). Se eligió el nombre del complejo dentro del texto de la opción y no `<optgroup>`: con el selector cerrado, `<optgroup>` no muestra el complejo y dos canchas del mismo nombre en complejos distintos serían indistinguibles.
- Estado en `AdminDashboard.tsx`: `const [canchaHistorial, setCanchaHistorial] = useState("")`, separado de `filtroHistorial`: cambiar de modo (Todas, Día, Mes) conserva la cancha y cambiar la cancha conserva el modo.
- Cancha que ya no existe en la lista (no ocurre hoy: las canchas no se borran) no se trata aparte; el servidor respondería 404 y se mostraría el error de carga (D6).

**Alternativas descartadas**: agregar la cancha a `FiltroReservas` con una prop (mezcla el período con la cancha y obliga a tocar el tablero); un combobox con búsqueda (dependencia o ~150 líneas, innecesario con decenas de canchas).

### D5. Consulta, carga y carrera (ADM-013)

**Elección**:

```ts
// utils/filtroReservas.ts
/** Parámetros de `GET /bookings/admin/all` (ADM-008); vacío en "Todas" sin cancha. */
export const consultaDelFiltro = (filtro: FiltroReservas, idCancha = ""): string => {
  const parametros = new URLSearchParams();
  if (filtro.modo === "dia") parametros.set("date", filtro.fecha);
  if (filtro.modo === "mes") parametros.set("month", filtro.mes);
  if (idCancha) parametros.set("courtId", idCancha);
  const texto = parametros.toString();
  return texto ? `?${texto}` : "";
};
```

- `consultaHistorial = consultaDelFiltro(filtroHistorial, canchaHistorial)` (`AdminDashboard.tsx:383`). El efecto de carga (`:489-515`) ya depende de `consultaHistorial`: no cambia.
- `setLoadingBookings(true)` va en el manejador del selector, junto a `setCanchaHistorial(id)`, igual que `FiltroReservas` (`:1411-1415`); nunca en el cuerpo del efecto.
- Carrera al cambiar rápido de cancha o de modo: cada ejecución del efecto tiene su propia bandera `isMounted` y la limpieza la apaga cuando cambia `consultaHistorial`, así que una respuesta vieja nunca escribe `allBookings` ni apaga `loadingBookings`. No hace falta `AbortController`: el pedido viejo termina en el servidor sin efecto visible. Se mantiene el patrón del archivo.
- Mensaje de lista vacía: `mensajeSinReservas(modo, conCancha)`. Textos propuestos (los exactos los fija la delta spec de ADM-013; si difieren, gana la spec):

| Modo | Sin cancha (sin cambio) | Con cancha |
|---|---|---|
| Todas | "No hay reservas registradas en el sistema." | "No hay reservas de esta cancha." |
| Día | "No hay reservas para este día." | "No hay reservas de esta cancha para este día." |
| Mes | "No hay reservas para este mes." | "No hay reservas de esta cancha para este mes." |

- Error de carga del historial (decisión del usuario, 2026-12-14): estado `const [errorHistorial, setErrorHistorial] = useState(false)` en `AdminDashboard.tsx`. Se limpia al iniciar un pedido nuevo (en el manejador del cambio de filtro, modo, fecha, mes o cancha, junto a `setLoadingBookings(true)`, y en el `.then` del pedido correcto); al fallar, el `.catch` del pedido (callback asíncrono, protegido por `isMounted`) lo pone en verdadero y vacía la lista visible (`setAllBookings([])`), así la lista anterior no parece la del filtro nuevo. Se muestra como aviso "No se pudieron cargar las reservas." en lugar de la lista y del mensaje de lista vacía, con `role="alert"` o `role="status"` según el patrón del archivo. Sin `setState` síncrono en el cuerpo de un `useEffect`: el indicador de carga y el error se actualizan en el manejador del cambio de filtro o en el `.then`/`.catch` del pedido, como ya se prevé para la carga. Al volver a cambiar el filtro se vuelve a pedir y el aviso desaparece (ADM-013).
- Estadísticas (decisión 4): `periodoDelFiltro(filtro, conCancha)` agrega " (todas las canchas)" al título cuando hay una cancha elegida ("Resumen del día: lunes 14 de diciembre (todas las canchas)"). `EstadisticasDelPeriodo` ya recibe el título por prop (`AdminDashboard.tsx:1420-1425`): no cambia. Sus pedidos tampoco.

### D6. Aviso si falla `/admin/complexes` (punto abierto 5)

**Elección**: estado `const [errorListaCanchas, setErrorListaCanchas] = useState(false)`, puesto en verdadero dentro del `.catch` de la carga de complejos (`AdminDashboard.tsx:448-452`, callback asíncrono, no cuerpo del efecto), sin otro cambio en ese efecto. En "Todas las Reservas", con `sinLista`, el selector queda deshabilitado en "Todas las canchas" y debajo aparece "No se pudo cargar la lista de canchas: el filtro por cancha no está disponible." (`role="status"`). El historial sigue funcionando sin filtro. La grilla no cambia su comportamiento ante ese fallo (hoy queda sin columnas).

Error del listado (por ejemplo, 404 de la cancha): se resuelve con el estado `errorHistorial` descrito en D5.

**Alternativa descartada**: reintentar la carga de complejos desde el selector (reintento y estado de carga nuevos para un caso raro).

### D7. Ventana de detalle: `<dialog>` nativo con base propia (punto abierto 2)

**Elección**: `frontend/src/components/VentanaDialogo.tsx`, genérica, y `frontend/src/components/DetalleReserva.tsx`, que la usa.

```tsx
interface VentanaDialogoProps {
  titulo: string;
  /** Lo llama el botón de cierre, Esc (evento `close`) y el clic en el fondo. */
  onCerrar: () => void;
  children: React.ReactNode;
}
```

Comportamiento:

- Se monta solo cuando hay algo que mostrar (render condicional en el contenedor). Un efecto sin estado:

```ts
useEffect(() => {
  const dialogo = referencia.current;
  if (!dialogo) return;
  const anterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  if (!dialogo.open) dialogo.showModal(); // guarda contra el doble montaje de StrictMode
  referenciaCerrar.current?.focus();      // foco inicial determinista: el botón "Cerrar"
  return () => {
    if (dialogo.open) dialogo.close();
    if (anterior?.isConnected) anterior.focus(); // devolución del foco a la tarjeta
  };
}, []);
```

  No llama a `setState`: cumple la regla de `AGENTS.md` y `react-hooks`.
- Esc: el navegador cierra el diálogo y dispara `close`; `onClose={onCerrar}` sincroniza el estado de React. Se usa `close` y no `cancel` para cubrir también el cierre forzado de Chromium tras Esc repetidos (sin verificar con documentación).
- Fondo inerte y foco atrapado: `showModal()` pone el resto del documento inerte; Tab recorre solo el diálogo (y la interfaz del navegador, que es el comportamiento esperado de un modal nativo). Sin trampa de foco a mano.
- `aria-modal`: el `<dialog>` abierto con `showModal()` ya se expone como modal; igual se agregan `aria-modal="true"` y `aria-labelledby` (al `<h2>` del título, con `useId`) porque la spec lo exige de forma explícita y no cuesta nada. `role="dialog"` es el rol implícito de `<dialog>`; se puede escribir explícito por la misma razón.
- Clic en el fondo: los clics en `::backdrop` llegan al propio `<dialog>`. El contenido va en un `div` interno que ocupa toda la caja (el `<dialog>` con `p-0`), así que `event.target === event.currentTarget` solo ocurre en el fondo. Para no cerrar al terminar una selección de texto arrastrada afuera, se exige que el `pointerdown` también haya empezado en el fondo (una referencia booleana). Cerrar no pierde nada: las operaciones de cobro se guardan al tocarlas.
- Devolución del foco: a mano, en la limpieza del efecto, al elemento que tenía el foco al abrir (el botón de la tarjeta). No se depende de la restauración nativa del navegador porque la tarjeta podría volver a pintarse. Si ese elemento ya no está en el documento, el foco queda en el `body` (caso D8).
- Estilos: `<dialog>` trae estilos del agente de usuario (borde, relleno, colores, `max-width` y `max-height`). Se fijan explícitamente: `m-auto w-[min(28rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-0 text-slate-200` y el fondo con `backdrop:bg-black/70`. Si la variante `backdrop:` de Tailwind 4.3 no aplicara (sin verificar), el equivalente es `[&::backdrop]:bg-black/70`. Está en la capa superior: no necesita `z-index` ni portal.
- React 19 admite `onClose` y `onCancel` en `<dialog>` con sus tipos (sin verificar con documentación; si los tipos faltaran, se registra el evento con `addEventListener` en el mismo efecto).

Costo estimado: `VentanaDialogo` ~70 líneas.

**Alternativas descartadas**:

- Componente propio con `div role="dialog"` y trampa de foco: hay que escribir el ciclo de Tab sobre los enfocables, Esc, `inert` en el resto de la aplicación (React 19 acepta `inert` como booleano) y un portal; ~60 a 80 líneas más y más superficie de error, para lo que el navegador ya da.
- Librería (Radix, Headless UI): dependencia nueva para un solo componente.

Modal de turno manual (`AdminDashboard.tsx:1622-1709`, sin `role="dialog"`, sin Esc ni foco): fuera de alcance. Conviene que un cambio posterior lo pase a `VentanaDialogo` (~10 líneas de cambio: envolver el formulario y quitar el `div` fijo); el de edición de cancha (`:1582-1619`) igual. Se registra como pendiente.

### D8. Contenido y origen de datos del detalle (ADM-045, punto 4 del pedido)

**Elección**:

- Estado en `AdminDashboard.tsx`: `const [idReservaDetalle, setIdReservaDetalle] = useState<string | null>(null)`. La reserva mostrada se deriva en cada render, sin copiarla:

```ts
const reservaDetalle = idReservaDetalle
  ? (dailyBookings.find((reserva) => reserva.id === idReservaDetalle) ?? null)
  : null;
```

- Refresco tras una operación de cobro: `aplicarCambioDeCobro` ya reemplaza la reserva en `dailyBookings` con la vista del servidor y llama a `refrescarResumen()` (`:635-652`). El detalle se vuelve a pintar con los datos nuevos sin cerrarse; la tarjeta de atrás también, y las tarjetas del día se vuelven a pedir (ADM-035). `cobroEnCurso` y `errorCobro` siguen siendo los del panel y `CobroReserva` los muestra dentro del detalle.
- Si la reserva desaparece de la agenda (`reservaDetalle` nulo con un id puesto), la ventana no se pinta y su limpieza devuelve el foco si puede; no hay efecto que corrija el estado. Para que un id viejo no reabra la ventana si la reserva vuelve a aparecer, `setIdReservaDetalle(null)` va en los manejadores que recargan o cambian la agenda: cambio de fecha (`:1030-1033`), botón "Refrescar" (`:1046-1049`), cambio de pestaña, `handleDailyStatusChange` (`:693-708`) y alta de turno manual (`:731-733`). Con la ventana abierta esos controles están inertes, así que en la práctica solo la cierra el usuario; la limpieza es defensiva.
- La ventana se pinta fuera del bloque `loadingDaily ? ... : tabla` (`:1068`), junto a los otros modales del final (`:1581`), para que un "Cargando grilla del día..." no la desmonte.
- Contenido de `DetalleReserva` (presentacional; el contenedor le pasa lo calculado):

```tsx
interface DetalleReservaProps {
  titulo: string;               // "Reserva de Ana Pérez"
  esInvitado: boolean;          // insignia
  cancha: string;               // nombre de la cancha
  turno: string;                // formatearTurnoUTC(startTime): "14/12/2026 a las 18:00 hs"
  estado: string;               // ETIQUETAS_ESTADO[status]
  resumen: ResumenDeCobro | null; // el mismo chip de la tarjeta (D10)
  telefono: string | null;      // de contactoDeReserva; null: "Sin teléfono de contacto."
  contacto: React.ReactNode;    // <BotonWhatsApp /> con texto
  sena: React.ReactNode;        // <EtiquetaSena /> (estado y monto de la seña)
  precio: string;               // formatearMonto(totalPrice)
  cobro: React.ReactNode;       // renderCobro(reserva): "En línea / Saldo / medio",
                                // "Cobrado en el lugar (medio) el dd/mm/aaaa hh:mm hs" y acciones
  onCerrar: () => void;
}
```

  `CobroReserva` no cambia: devuelve `null` en `PENDING` (`cobroPanel.ts:31`), y para esa variante el detalle muestra el chip "Pendiente de pago". El medio final ("Mercado Pago", "Efectivo" o "Sin registrar") se lee en el detalle, dentro de `CobroReserva`; con eso se sostiene el escenario reescrito "Pago por Mercado Pago" de ADM-012. Marcar jugado, desmarcar y cancelar no se repiten en el detalle (quedan en la tarjeta, decisión 2).
- Usar props ya calculadas evita mover `AdminBooking`, `contactoDeReserva` y `BotonWhatsApp` fuera de `AdminDashboard.tsx` (un movimiento de ~150 líneas que duplicaría el diff de T3a).

**Alternativas descartadas**: copiar la reserva al abrir (`useState(reserva)`: no ve el resultado del cobro sin sincronizar a mano); un efecto que cierre la ventana cuando la reserva desaparece (`setState` en un efecto, prohibido).

### D9. Grilla: sticky en dos ejes y medidas (punto abierto 4)

**Elección**:

```ts
// utils/canchasPanel.ts — medidas de la grilla del día (ADM-012 y ADM-044)
export const ANCHO_COLUMNA_HORARIO = 96;  // sin cambio
export const ANCHO_MINIMO_CANCHA = 200;  // era 176
export const ALTO_TARJETA_GRILLA = 96;   // tarjeta y marcador "Libre"/"No disponible"
export const RELLENO_CELDA_GRILLA = 8;   // por lado: fila = 96 + 2 × 8 + 1 de borde = 113 px
```

- Contenedor único (reemplaza `AdminDashboard.tsx:1073`): `overflow-auto max-h-[max(20rem,calc(100dvh-10rem))] bg-slate-900 border border-slate-800 rounded-2xl`. `100dvh` sigue la barra del navegador móvil; el mínimo de 20 rem garantiza unas tres filas visibles aunque la ventana sea baja. Ningún ancestro entre la tabla y este contenedor tiene `overflow`, condición para que los dos `sticky` funcionen a la vez.
- Tabla: se conserva `table-fixed border-separate border-spacing-0` y el `colgroup` (`:1074-1083`). `border-separate` es obligatorio: con `border-collapse` los bordes de las celdas `sticky` no viajan con ellas (decisión ya tomada en D13 de `panel-dueno-recaudacion`). Los bordes siguen en las celdas (`border-b`), no en `tr`.
- Capas, todas con fondo opaco `bg-slate-900`:
  - celdas del encabezado: `sticky top-0 z-20`;
  - esquina "Horario": `sticky top-0 left-0 z-30`;
  - celdas de hora: `sticky left-0 z-10`;
  - tarjetas: `relative isolate` (crean su propio contexto de apilamiento con `z-index` automático), así que sus capas internas nunca tapan a las celdas fijas.
- Alto de fila: no se fija `height` en `td` (los navegadores tratan el alto de una celda como mínimo y aplican `box-sizing` de forma desigual). El alto sale del contenido: tarjeta y marcador con `style={{ height: ALTO_TARJETA_GRILLA }}` y `overflow-hidden`, celda con `p-2` (8 px). Como ningún contenido puede medir otra cosa, todas las filas miden 113 px (112 de contenido y relleno, más 1 px del borde inferior). La celda de hora tiene una sola línea ("08:00 hs") y entra holgada.
- El encabezado de canchas (nombre truncado con `title`, deporte e "Inactiva", `:1089-1105`) no cambia, salvo las clases `sticky`.
- Se quita `hover:bg-slate-950/40` del `tr` (`:1111`): con celdas fijas opacas el efecto solo se veía en parte.
- 375 px: el contenedor ocupa el ancho (con el relleno de la página), la columna de horas fija toma 96 px y queda ~250 px para canchas: una columna de 200 px completa y parte de la siguiente; se desplaza en horizontal con la hora fija y en vertical con el encabezado fijo. Con ~667 px de alto, el alto máximo es ~507 px (unas cuatro filas). Encadenamiento del scroll: al llegar al final de la grilla sigue desplazándose la página (sin `overscroll-contain`, para no atrapar al usuario).
- 15 filas × 113 px ≈ 1.700 px de alto total; el scroll vertical es esperado (decisión del usuario: "más scroll").

**Alternativas descartadas**: dos contenedores (uno horizontal y otro vertical; rompe uno de los dos `sticky`); `height` en `td` con `box-sizing` (desigual entre motores); grilla CSS en vez de tabla (reescritura completa, pierde la semántica de tabla para lectores de pantalla).

### D10. Resumen del estado de cobro (chip; punto abierto 3)

**Elección**: función pura en `utils/cobroPanel.ts`, usada por la tarjeta y el detalle.

```ts
export type TonoResumenCobro = "pendiente" | "saldo" | "pagada";

export interface ResumenDeCobro {
  texto: string;
  tono: TonoResumenCobro;
}

/**
 * Chip de una línea de la tarjeta de la grilla (ADM-012). No muestra el medio ni la fecha
 * del cobro: eso está en el detalle (ADM-045). `null` en los estados que la agenda no muestra.
 */
export const resumenDeCobro = (
  estado: BookingStatus,
  cobro: Pick<CobroReservaAdmin, "cobradoOnline" | "saldoPendiente">,
): ResumenDeCobro | null => {
  if (estado === "PENDING") return { texto: "Pendiente de pago", tono: "pendiente" };
  if (!muestraCobro(estado)) return null; // CANCELLED, EXPIRED
  if (cobro.saldoPendiente <= 0) return { texto: "Pagada", tono: "pagada" };
  if (cobro.cobradoOnline > 0) {
    return {
      texto: `Seña ${formatearMonto(cobro.cobradoOnline)} · Saldo ${formatearMonto(cobro.saldoPendiente)}`,
      tono: "saldo",
    };
  }
  return { texto: `Saldo ${formatearMonto(cobro.saldoPendiente)}`, tono: "saldo" };
};
```

Casos (para los guiones, porque el frontend no tiene pruebas automáticas hasta `calidad-ci`):

| # | Estado | `cobradoOnline` | `saldoPendiente` | Cobro en el lugar | Chip |
|---|---|---|---|---|---|
| C1 | `PENDING` vigente | cualquiera | cualquiera | — | "Pendiente de pago" |
| C2 | `CONFIRMED` seña pagada | 300 | 700 | no | "Seña $300 · Saldo $700" |
| C3 | `CONFIRMED` total en línea pagado | 1.000 | 0 | no | "Pagada" |
| C4 | `CONFIRMED` en el lugar, sin pagos (incluida la carga manual del dueño) | 0 | 1.000 | no | "Saldo $1.000" |
| C5 | `CONFIRMED` seña pagada y saldo cobrado | 300 | 0 | sí | "Pagada" |
| C6 | `CONFIRMED` sin seña, cobrado en el lugar | 0 | 0 | sí | "Pagada" |
| C7 | `COMPLETED` con cobro | — | 0 | sí | "Pagada" (tarjeta atenuada) |
| C8 | `COMPLETED` con saldo | 300 | 700 | no | "Seña $300 · Saldo $700" (atenuada) |
| C9 | `CONFIRMED` con seña devuelta (el pago reembolsado no cuenta en `cobradoOnline`) | 0 | 1.000 | no | "Saldo $1.000" |
| C10 | `CANCELLED` o `EXPIRED` | — | — | — | sin chip (no aparecen en la grilla, RES-013) |

- Colores (sobre `bg-slate-900`): pendiente `bg-amber-500/20 text-amber-300`, saldo `bg-sky-500/20 text-sky-300`, pagada `bg-emerald-500/20 text-emerald-300`. Siempre texto, nunca solo color.
- "Seña" es lo cobrado en línea (`cobradoOnline`), el mismo dato que hoy muestra "En línea" (`CobroReserva.tsx:65-67`). El texto lo fija el usuario.

### D11. Tarjeta compacta: anatomía y accesibilidad (punto abierto 1 y pedido de accesibilidad)

**Elección**: `frontend/src/components/TarjetaReservaGrilla.tsx`, presentacional.

```tsx
interface TarjetaReservaGrillaProps {
  idReserva: string;
  nombre: string;                 // titular; texto completo también en `title`
  esInvitado: boolean;
  resumen: ResumenDeCobro | null; // D10
  precio: string;                 // formatearMonto(totalPrice)
  completada: boolean;            // COMPLETED: atenuada
  hora: string;                   // "18:00", para los nombres accesibles
  contacto: React.ReactNode;      // <BotonWhatsApp compacto /> o null
  /** "marcar" en CONFIRMED, "desmarcar" en COMPLETED, null en PENDING. */
  jugado: "marcar" | "desmarcar" | null;
  puedeCancelar: boolean;
  onAbrir: () => void;
  onJugado: () => void;
  onCancelar: () => void;
}
```

Anatomía (alto 96 px, `p-2`, borde de 1 px; ancho útil ~166 px a 200 px de columna):

| Línea | Alto | Contenido | Clases |
|---|---|---|---|
| 1 | 16 px | icono de usuario, nombre, insignia "Invitado" | `text-xs font-semibold leading-4`; nombre `truncate min-w-0` con `title`; insignia `shrink-0` |
| 2 | 18 px | chip de cobro | `text-[10px] leading-4 px-1.5 rounded whitespace-nowrap truncate max-w-full` con `title` |
| — | flexible | espacio | `flex-col justify-between` |
| 3 | 24 px | precio a la izquierda; WhatsApp, jugado o desmarcar y cancelar a la derecha | precio `text-xs font-semibold`; botones `size-6` (24 × 24, objetivo mínimo de WCAG 2.2) con icono de 14 px |

16 + 4 + 18 + 24 = 62 px de 80 útiles: entra con holgura y ningún texto puede partir de línea (todo con `whitespace-nowrap` o `truncate`). La hora no se repite (está en la fila).

Variantes: invitado (insignia); cuenta (sin insignia); carga del dueño (sin insignia y sin WhatsApp, porque `contactoDeReserva` devuelve `null`, `AdminDashboard.tsx:175`); sin teléfono (sin WhatsApp; el hueco queda vacío y los otros botones no se mueven porque van alineados a la derecha); `PENDING` (chip "Pendiente de pago", sin jugado, con cancelar); `CONFIRMED` (marcar jugado y cancelar); `COMPLETED` (desmarcar en el mismo lugar que marcar, sin cancelar, atenuada); con o sin seña (solo cambia el chip).

Accesibilidad y teclado:

- La tarjeta no es un `div` con `role="button"`: contendría botones, y un control interactivo dentro de otro no es válido. Patrón de "enlace estirado": el bloque de nombre, insignia, chip y precio es un `<button type="button">` real ("abrir detalle") cuyo pseudo-elemento `after:absolute after:inset-0` cubre toda la tarjeta; los botones de acción van `relative z-[1]` por encima. Tocar cualquier parte libre de la tarjeta abre el detalle; tocar una acción ejecuta solo la acción, sin `stopPropagation`.
- Nombre accesible del botón principal: `aria-label="Ver detalle: {nombre}, {hora} hs, {chip}"`. Contenido del botón solo con `span` (contenido de frase válido).
- Acciones con `aria-label` y `title` iguales: "Contactar a {nombre} por WhatsApp" (es un `<a>`, como hoy), "Marcar como jugado", "Desmarcar jugado", "Cancelar turno". `BotonWhatsApp` gana la prop `compacto` (solo icono, con `aria-label`); sin ella sigue igual que hoy (historial y detalle).
- Orden de tabulación: botón principal, WhatsApp, jugado o desmarcar, cancelar; celda por celda, fila por fila (orden del DOM). Enter y Espacio son nativos de `<button>`.
- Foco visible: `focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-emerald-400` en el principal (el anillo rodea la tarjeta entera) y `focus-visible:ring-2` en cada acción.
- Contraste: la `COMPLETED` se atenúa con fondo y borde (`bg-slate-950/80 border-slate-800`) y texto `text-slate-400`, no con `opacity` ni con `text-slate-500` (hoy, `:1133`, ~4,2:1 sobre `slate-950`, por debajo de 4,5:1 para texto chico; valor estimado, a medir en G2).
- Cancelar sigue sin confirmación desde la grilla, como hoy (`:1208-1221`); no se cambia.

Atajo "Cobrar" en la tarjeta: **no se agrega** (decisión 2 del usuario). Hubiera entrado en la línea 3 (24 px más), pero cobrar exige elegir el medio y eso abre un segundo control que no entra en 96 px. Cobrar pasa de 2 a 3 clics: aceptado.

"Desmarcar jugado" (suposición 5): queda en la tarjeta, en el mismo botón y lugar que "Marcar como jugado". No se mueve al detalle.

### D12. Tramos y orden de reversa

| Tramo | Contenido | Archivos | Depende de | Specs | Líneas aprox. |
|---|---|---|---|---|---|
| T1 | `courtId` en el DTO, verificación y filtro en el servicio, pruebas unitarias y con base (TDD estricto) | `booking.dto.ts`, `booking.service.ts`, `listadoAdmin.test.ts`, `listadoAdminFiltros.test.ts` | — | ADM-008 | ~180-230 |
| T2 | `SelectorCancha`, `opcionesDeCancha`, `consultaDelFiltro` con cancha, mensajes vacíos, título "(todas las canchas)", aviso sin lista, aviso de error del historial | `SelectorCancha.tsx`, `canchasPanel.ts`, `filtroReservas.ts`, `AdminDashboard.tsx` | T1 | ADM-013, ADM-035 | ~155-195 |
| T3a | `VentanaDialogo`, `DetalleReserva`, `resumenDeCobro`, estado `idReservaDetalle`, botón provisorio "Ver detalle" (icono `Info` con `aria-label`) en el pie de la tarjeta actual | `VentanaDialogo.tsx`, `DetalleReserva.tsx`, `cobroPanel.ts`, `AdminDashboard.tsx` | — | ADM-045, ADM-025, ADM-016 | ~230-280 |
| T3b | `TarjetaReservaGrilla`, `BotonWhatsApp compacto`, constantes, contenedor con alto máximo y sticky en dos ejes, marcador de alto fijo; se quita el botón provisorio y el bloque de la celda actual (`:1129-1229`) | `TarjetaReservaGrilla.tsx`, `canchasPanel.ts`, `AdminDashboard.tsx` | T3a | ADM-012, ADM-044, RES-022 | ~300-370 |
| Total | | | | | ~865-1.075 |

- `resumenDeCobro` va en T3a (el detalle ya muestra el chip) para que T3b quede más chico.
- Ningún tramo debería pasar de 400 líneas: no se prevé `size:exception`. El más ajustado es T3b, porque reemplaza ~100 líneas de la celda (cuentan como borradas). Si pasa de 400, se parte en **T3b1** (tarjeta nueva en la celda, sin tocar el contenedor; la grilla queda funcional con tarjetas fijas y marcador de 40 px) y **T3b2** (constantes, marcador de 96 px, contenedor con alto máximo y sticky). T3a, si pasa, se parte en `VentanaDialogo` sola (sin uso) y el detalle con su cableado.
- T1 y T2 no dependen de T3 y pueden ir antes o después; el orden propuesto es T1, T2, T3a, T3b. T3b antes que T3a dejaría el cobro inaccesible desde la grilla.
- Reversa (cada tramo es un commit, sin migraciones): T3b (vuelve la celda de alto variable con el botón provisorio "Ver detalle" de T3a, que T3b había quitado, así que el cobro sigue accesible), luego T3a (desaparecen la ventana y el chip; la celda queda como hoy), luego T2 (el historial pierde el selector; el backend acepta `courtId` sin uso), luego T1 (Zod vuelve a descartar `courtId`: un cliente que lo envíe recibe el listado completo, nunca datos ajenos).

## Flujo de datos

```
"Todas las Reservas"                                   Backend
────────────────────                                   ───────
FiltroReservas ─ modo/fecha/mes ─┐
SelectorCancha ─ idCancha ───────┤ (manejadores: setLoadingBookings(true) + set...)
                                 ▼
consultaDelFiltro(filtro, idCancha) ─▶ GET /bookings/admin/all?date|month&courtId
                                        listadoAdminSchema.parse (400: UUID, repetido, date+month)
                                        getAllBookingsForAdmin
                                          buscarCanchaPropia(idNegocio, courtId) (404 ajena ≡ inexistente)
                                          where { negocioId, courtId?, startTime? }
efecto [activeTab, consultaHistorial] ◀─ [vista del dueño]   (respuesta vieja: isMounted = false, se ignora)
periodoDelFiltro(filtro, conCancha) ─▶ EstadisticasDelPeriodo (negocio entero, "(todas las canchas)")

"Grilla del Día"
────────────────
dailyBookings ─▶ TarjetaReservaGrilla ─ onAbrir ─▶ idReservaDetalle
                     │ jugado/cancelar ─▶ PATCH status ─▶ recarga de la agenda (id del detalle a null)
                     ▼
reservaDetalle = dailyBookings.find(id) ─▶ VentanaDialogo ▸ DetalleReserva ▸ CobroReserva
                                              │ registrar/cambiar/borrar
                                              ▼
                     aplicarCambioDeCobro ─▶ PUT/DELETE /bookings/admin/:id/cobro
                       reemplazarReserva(dailyBookings) ─▶ detalle y tarjeta repintados
                       refrescarResumen() ─▶ tarjetas del día (ADM-035)
Esc / Cerrar / fondo ─▶ onCerrar ─▶ id a null ─▶ limpieza: close() + foco a la tarjeta
```

## Cambios por archivo

| Archivo | Acción | Tramo | Descripción |
|---|---|---|---|
| `backend/src/modules/bookings/booking.dto.ts` | Modificar | T1 | `courtId` opcional en `listadoAdminSchema` |
| `backend/src/modules/bookings/booking.service.ts` | Modificar | T1 | `buscarCanchaPropia` y `courtId` en el `where` de `getAllBookingsForAdmin` |
| `backend/src/modules/bookings/booking.controller.ts` | Sin cambio | — | Ya pasa el filtro validado (`:99-111`) |
| `backend/src/modules/bookings/filtrosReserva.ts` | Sin cambio | — | `rangoDelListado` ignora `courtId` |
| `backend/src/modules/negocios/pertenencia.ts` | Sin cambio | — | `buscarCanchaPropia` no filtra por `isActive` |
| `backend/tests/listadoAdmin.test.ts` | Modificar | T1 | Casos del esquema con `courtId` |
| `backend/tests/listadoAdminFiltros.test.ts` | Modificar | T1 | Canchas extra, `crearReserva` con cancha, casos de `courtId`, 400 nuevos |
| `frontend/src/components/SelectorCancha.tsx` | Crear | T2 | Selector con "Todas las canchas" y aviso sin lista |
| `frontend/src/utils/canchasPanel.ts` | Modificar | T2, T3b | `opcionesDeCancha` (T2); `ANCHO_MINIMO_CANCHA = 200`, `ALTO_TARJETA_GRILLA`, `RELLENO_CELDA_GRILLA` (T3b) |
| `frontend/src/utils/filtroReservas.ts` | Modificar | T2 | `consultaDelFiltro` con cancha, `mensajeSinReservas` y `periodoDelFiltro` con `conCancha` |
| `frontend/src/components/VentanaDialogo.tsx` | Crear | T3a | Base de diálogo modal nativo |
| `frontend/src/components/DetalleReserva.tsx` | Crear | T3a | Contenido del detalle |
| `frontend/src/utils/cobroPanel.ts` | Modificar | T3a | `resumenDeCobro`, `ResumenDeCobro`, `TonoResumenCobro` |
| `frontend/src/components/TarjetaReservaGrilla.tsx` | Crear | T3b | Tarjeta compacta de alto fijo |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | T2, T3a, T3b | Selector, aviso sin lista y aviso de error del historial (T2); estado y ventana de detalle, botón provisorio (T3a); grilla, tarjeta, `BotonWhatsApp compacto` (T3b) |
| `frontend/src/components/CobroReserva.tsx` | Sin cambio | — | Se usa dentro del detalle |
| `frontend/src/components/EstadisticasDelPeriodo.tsx` | Sin cambio | — | El título llega por prop |
| `frontend/src/components/FiltroReservas.tsx` | Sin cambio | — | Lo comparte el tablero |

## Interfaces y contratos

`GET /api/v1/bookings/admin/all` (ADM-008), negocio siempre del token:

| Consulta | Respuesta |
|---|---|
| sin parámetros | 200, historial completo (sin cambio) |
| `?courtId=<uuid propia>` | 200, reservas de esa cancha (activa o inactiva), todos los estados, `startTime` descendente |
| `?courtId=<uuid>&date=YYYY-MM-DD` o `&month=YYYY-MM` | 200, intersección |
| `?courtId=<uuid ajena o inexistente>` | 404 `{ message: "Cancha no encontrada" }` (mismo cuerpo en los dos casos) |
| `?courtId=x`, `?courtId=`, `?courtId=a&courtId=b`, `?date&month&courtId` | 400 (`ZodError`) |

Los tipos del frontend (`OpcionCancha`, `ResumenDeCobro`, `TonoResumenCobro` y las props) están en D4, D8, D10 y D11. Sin `any`.

## Estrategia de pruebas

| Tramo | Capa | Qué se prueba | Cómo |
|---|---|---|---|
| T1 | Unitaria (`listadoAdmin.test.ts`) | Esquema con `courtId` (D3) | `npm.cmd run test:unit`, RED antes del DTO |
| T1 | Base (`listadoAdminFiltros.test.ts`) | Casos 1 a 8 y 400 nuevos (D3); aislamiento y "ajeno ≡ inexistente" | `npm.cmd test` contra `reservas_prueba`, RED antes del servicio |
| T1 | Tipos | `npx.cmd tsc --noEmit` | Al cerrar el tramo |
| T2, T3a, T3b | Frontend | Sin pruebas automáticas hasta `calidad-ci` | `npm.cmd run lint` y `npm.cmd run build` en cada tramo, y guiones |

`metricasAdmin.test.ts`, `recaudacion*.test.ts` y el resto de la suite deben seguir en verde (sin cambios esperados).

### Guiones en el navegador

Backend en 3100 contra `reservas_prueba` y `vite preview` en 4173, compilado con `VITE_API_URL=http://localhost:3100/api/v1` (volver a compilar sin ella al terminar), sin tocar los servidores abiertos. Datos por SQL en `reservas_prueba` sobre un negocio de prueba: 12 canchas en dos complejos (una inactiva con reservas ese día, nombres de 60 o más caracteres en dos de ellas), y en un mismo día reservas de cada caso C1 a C9 de D10, un invitado con nombre largo, una reserva con cuenta, una carga manual del dueño, una sin teléfono, y reservas de otro negocio en las mismas fechas. En SQL, `booking_payments.id` necesita un valor explícito (`gen_random_uuid()`) y una conexión `CONECTADA` falsa necesita tokens y vencimiento ficticios.

- **G1 (T2, filtro por cancha)**: el selector lista "Todas las canchas" y las 12, la inactiva con "(inactiva)" y todas con el complejo; elegir una cancha en "Todas", "Día" y "Mes" lista solo sus reservas (contrastar con la base); cambiar de modo conserva la cancha y viceversa; los mensajes vacíos de cada modo con cancha; las estadísticas dicen "(todas las canchas)" y sus valores no cambian al elegir cancha; cambiar rápido entre tres canchas deja la lista de la última (pestaña de red: las respuestas viejas no la pisan); con `/admin/complexes` bloqueado (backend detenido al abrir y vuelto a levantar) aparece el aviso y el historial carga sin filtro; desde la consola o con `curl` con el token del dueño, `courtId` ajeno y un UUID aleatorio dan el mismo 404 y un valor mal formado o repetido da 400.
- **G2 (T3b, grilla)**: a 1400, 800 y 375 px, todas las filas miden lo mismo (medir con las herramientas: 113 px, ocupadas, "Libre" y "No disponible"); ninguna tarjeta cambia de alto con ninguna variante; nombres y chips largos recortados en una línea con el texto completo en el `title`; al desplazar en vertical el encabezado queda fijo y opaco; al desplazar en horizontal la columna de horas queda fija y opaca; la esquina queda por encima de ambos; las tarjetas pasan por debajo de las celdas fijas; contraste del texto de la `COMPLETED` medido (≥ 4,5:1).
- **G3 (T3a y T3b, detalle y cobro)**: tocar la tarjeta (zona libre y botón principal) abre el detalle; tocar WhatsApp, jugado, desmarcar o cancelar no lo abre; el detalle muestra teléfono (o "Sin teléfono de contacto."), seña, "En línea / Saldo / medio" y "Cobrado en el lugar (medio) el dd/mm/aaaa hh:mm hs"; registrar en efectivo, cambiar a Mercado Pago y borrar (con la confirmación) actualizan el detalle sin cerrarlo, la tarjeta de atrás (chip) y las tarjetas del día; un error del servidor se ve en el detalle.
- **G4 (T3a y T3b, teclado y lector)**: con solo teclado, Tab llega a la tarjeta con foco visible, Enter y Espacio abren el detalle, el foco inicial está en "Cerrar", Tab y Mayús+Tab no salen del diálogo, Esc cierra y el foco vuelve a la misma tarjeta; el botón "Cerrar" y el clic en el fondo también cierran y devuelven el foco; arrastrar una selección de texto desde el diálogo hacia afuera no lo cierra; el árbol de accesibilidad muestra `dialog`, modal y el nombre "Reserva de ..."; los botones de icono tienen nombre. En Chromium y, si se instala, en Firefox (hoy no está instalado: queda registrado como no verificado).
- **G5 (usuario, opcional)**: el mismo recorrido en el teléfono real del dueño (desplazamiento táctil en los dos ejes y apertura del detalle).

## Matriz de amenazas

N/A: el cambio no toca enrutamiento de procesos, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de archivos ejecutables ni integración de procesos. El único límite de seguridad es el multi-tenant del parámetro nuevo `courtId`, cubierto por D2 y por los casos 5, 6 y 8 de D3 (cancha ajena ≡ inexistente, `negocioId` siempre del token y en el `where`).

## Migración y despliegue

Sin migración ni índices: `bookings.courtId` y `bookings.negocioId` ya existen. Cada tramo es un commit del usuario en `desarrollo`; la reversa es la de D12.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| Comportamiento de `<dialog>` sin verificar con documentación (Esc, foco inicial, `onClose` en React 19, variante `backdrop:`) | Devolución del foco y foco inicial a mano; guion G4; respaldos descritos en D7 (`addEventListener`, `[&::backdrop]:`) |
| Firefox no está instalado: el sticky en dos ejes y el diálogo solo se prueban en Chromium | Registrarlo como no verificado; probarlo cuando se instale |
| T3b cerca del presupuesto por las líneas borradas de la celda | Partición T3b1 y T3b2 (D12) |
| Textos de mensajes vacíos y del aviso distintos de la delta spec escrita en paralelo | La spec gana; ajustar en tareas |
| Error de carga del historial (incluido un 404 de cancha) dejaba la lista anterior bajo el filtro nuevo | Aviso y lista vacía al fallar (D5, decisión del usuario) |
| El alto exacto de la fila (113 px) difiere del "~112 px" de la propuesta por el borde | Criterio medible: todas las filas iguales; el número es indicativo |

## Preguntas abiertas

- [x] Resuelta por el usuario el 2026-12-14: si falla la carga de "Todas las Reservas" (red, 500 o 404 de una cancha) se muestra el aviso "No se pudieron cargar las reservas.", se vacía la lista anterior y se puede reintentar al cambiar de filtro (D5, T2, ADM-013).
- [ ] Verificar en la implementación (sin Context7 en esta fase): `onClose` de `<dialog>` en los tipos de React 19, la variante `backdrop:` de Tailwind 4.3 y el analizador de consultas por defecto de Express 5 (D1).
- [x] Atajo "Cobrar" (no), `<dialog>` nativo (sí), textos del chip (D10), alto y contenedor (D9), aviso sin lista (D6), mensajes vacíos (D5, sujetos a la spec) y lugar de "Desmarcar jugado" (tarjeta): resueltos.
