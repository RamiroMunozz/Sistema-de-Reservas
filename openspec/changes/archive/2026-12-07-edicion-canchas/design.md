# Diseño: edicion-canchas

Cambio N.º 10. Base: `desarrollo` en `f91377c`. Entradas: `proposal.md` (decisiones 1 a 9, cerradas) y `exploration.md`. Las delta specs se escriben en paralelo: este diseño cita los requisitos por su ID vigente (CAN-009, CAN-010, CAN-014, ADM-012, ADM-019) y no depende de la redacción final. Cuando dice "requisito del contrato de `/admin/complexes`", se refiere al que la fase de specs ubique (CAN-016 nuevo o dentro de CAN-014).

## Enfoque técnico

Tres tramos independientes, en el orden de la propuesta:

- **T1 (backend, TDD estricto).** Se endurece `canchaBaseSchema` en `admin/admin.dto.ts`. Como `updateCourtSchema` es `canchaBaseSchema.partial()`, el alta (CAN-009) y la modificación (CAN-010) heredan las mismas reglas sin código duplicado. No cambia el servicio.
- **T2 (backend con TDD estricto y frontend).** `AdminService.listarComplejos` deja de filtrar por `isActive` y agrega `reservasFuturas` a cada cancha, calculado en la misma consulta con un `_count` filtrado de Prisma. El filtro de "reserva futura" (decisión 8) se agrega como función pura a `bookings/filtrosReserva.ts`, junto a los filtros compartidos existentes. En el mismo commit, el panel filtra lo que recibe según el consumidor (ver "Consumidores de `GET /admin/complexes`"), muestra las inactivas en la pestaña "Canchas" y ofrece desactivar y reactivar con el `PATCH {isActive}` existente.
- **T3 (frontend).** Un componente nuevo `FormularioCancha` reemplaza el formulario de alta inline y se reutiliza en un modal de edición. La edición envía al `PATCH` existente solo los campos que cambiaron.

Se reutiliza todo lo que ya garantiza la pertenencia: `updateCourt` verifica la cancha con `buscarCanchaPropia` y el complejo de destino con `buscarComplejoPropio`, y escribe con `where: { id, complex: { negocioId } }`. No se agregan rutas, controladores ni migraciones.

## Decisiones de arquitectura

### D1. Límites de nombre y precio en el esquema base

**Elección:** en `canchaBaseSchema`:

- `name: z.string().trim().min(3, ...).max(100, ...)`. En Zod 4, `.trim()` reescribe el valor antes de los controles siguientes, así que `min` y `max` miden el nombre recortado y el servicio recibe y guarda el valor recortado (decisión 9).
- `pricePerSlot: z.number().min(1, ...).max(99_999_999.99, ...).refine(tieneHastaDosDecimales, ...)`, con `tieneHastaDosDecimales = (valor: number) => Math.round(valor * 100) / 100 === valor`.
- Los límites quedan en constantes exportadas del DTO (`LARGO_MINIMO_NOMBRE_CANCHA = 3`, `LARGO_MAXIMO_NOMBRE_CANCHA = 100`, `PRECIO_MINIMO_CANCHA = 1`, `PRECIO_MAXIMO_CANCHA = 99_999_999.99`) para que los mensajes y las pruebas no repitan números sueltos.

**Alternativas descartadas:**

- `z.number().multipleOf(0.01)`: su comportamiento con flotantes binarios (por ejemplo, `1.13`, que no es exacto en binario) depende de la implementación interna de la biblioteca. Una función propia hace explícita la regla y la cubren pruebas con valores conflictivos.
- Comparar con una expresión regular sobre `String(valor)`: funciona en este rango (de 1 a 1e8 nunca hay notación exponencial), pero depende del formato de conversión a texto. El redondeo es aritmético y no depende del formato.
- Validar en el servicio: rompe la convención de validar con Zod en el DTO y duplicaría la regla entre alta y modificación.

**Fundamento:** el redondeo es correcto para todo valor que sea el double más cercano a un decimal de dos cifras: `Math.round(v * 100)` da el entero exacto y la división por 100 vuelve al mismo double. Rechaza `1.005` y `10.001`, y acepta `1.13`, `19.99` y `99999999.99`. Los límites coinciden con `VarChar(100)` y `Decimal(10,2)` de `schema.prisma`, así que la base ya no puede responder 500 por estos campos.

`max(100)` cuenta unidades UTF-16, y PostgreSQL cuenta caracteres: un nombre con emojis se rechaza antes de llegar al límite real. Es más estricto que la base, nunca más laxo: no da 500.

### D2. Contador de reservas futuras en `GET /admin/complexes`, con `_count` filtrado

**Elección:** `listarComplejos` selecciona todas las canchas (sin `where: { isActive: true }`), ordenadas por nombre, e incluye `_count: { select: { bookings: { where: { negocioId: idNegocio, ...filtroReservaFutura(ahora) } } } }`. El servicio aplana el resultado: cada cancha sale con sus campos actuales más `reservasFuturas: number`, sin `_count`. Una sola consulta y un único `ahora = new Date()` por pedido.

**Alternativas descartadas:**

- `prisma.booking.groupBy({ by: ["courtId"] })` aparte y unir en memoria: dos consultas y un paso de unión sin beneficio.
- Calcular en el panel con todo el historial (`/bookings/admin/all`): descarga todas las reservas del negocio y repite en el navegador la regla de la hora del negocio. Descartado en la exploración.
- Endpoint nuevo `GET /admin/courts/:id/reservas-futuras`: agrega ruta, controlador y pruebas de pertenencia para un dato que el panel ya pide al cargar.

**Fundamento:** el filtro `negocioId` en el `where` del conteo es redundante con la relación cancha-complejo-negocio, pero cumple la regla de filtrar siempre por negocio y protege ante una reserva con `negocioId` inconsistente. El `_count` con `where` es estable en Prisma desde la versión 4.16; el proyecto usa 5.22.

### D3. Filtro `filtroReservaFutura` en `filtrosReserva.ts`

**Elección:**

```ts
/** Reservas futuras de una cancha (decisión 8): PENDING no vencida o CONFIRMED cuyo turno no empezó. */
export const filtroReservaFutura = (ahora: Date): Prisma.BookingWhereInput => ({
  status: { in: [BookingStatus.PENDING, BookingStatus.CONFIRMED] },
  startTime: { gt: horaDelNegocio(ahora) },
  OR: noVencidaPendiente(ahora),
});
```

- `startTime` es hora de reloj del negocio con rótulo UTC, así que se compara con `horaDelNegocio(ahora)`, nunca con `ahora`.
- `gt` (estricto): un turno que empieza exactamente ahora ya empezó y queda fuera, igual que el turno en curso.
- `noVencidaPendiente` es el mismo núcleo que usan `filtroOcupaTurno` y `filtroNoVencida`: una `PENDING` con `expiresAt` pasado que el barrido todavía no pasó a `EXPIRED` no cuenta; una `PENDING` sin `expiresAt` sí.
- `COMPLETED`, `CANCELLED` y `EXPIRED` quedan fuera por el `in`.

**Alternativas descartadas:** combinar `filtroOcupaTurno(ahora)` con otro `status` en un `AND`. Da el mismo resultado, pero obliga a un `AND` anidado y a razonar la intersección de `notIn` con `in`. La propuesta menciona `filtroOcupaTurno`: se reutiliza su núcleo (`noVencidaPendiente`), que es la parte compartida de la regla.

**Fundamento:** una función pura permite probar con unidad la conversión de hora con un `ahora` fijo, sin base ni temporizadores falsos, y deja la regla al lado de las otras definiciones de estado de reserva.

### D4. El panel filtra según el consumidor, en el mismo commit que el endpoint

**Elección:** el estado `complejos` guarda la respuesta completa (activas e inactivas). Cada consumidor deriva lo suyo en el render con funciones puras de `frontend/src/utils/canchasPanel.ts`. No se guardan listas filtradas en otro estado.

**Alternativas descartadas:** filtrar al recibir y guardar dos estados (activas e inactivas): duplica la fuente de verdad y obliga a sincronizarlas en cada alta, edición y cambio de estado.

**Fundamento:** el riesgo principal de la propuesta es que un consumidor empiece a ofrecer canchas inactivas para reservar. Con valores derivados, cada consumidor declara su filtro en un solo lugar y la tabla siguiente es verificable línea por línea.

### D5. Columnas de la grilla: activas más inactivas con reservas ese día

**Elección:** `columnasDeLaGrilla(canchas, reservasDelDia)` devuelve, en el orden de `canchas`, las activas y las inactivas para las que `reservasDelDia` tiene al menos una reserva (`(b.courtId || b.court?.id) === cancha.id`). Basta con eso porque `GET /bookings/admin/daily` ya aplica `filtroOcupaTurno`: no devuelve `CANCELLED`, `EXPIRED` ni `PENDING` vencidas.

- El encabezado de una columna inactiva muestra el rótulo "Inactiva" debajo del deporte.
- Las celdas vacías de una columna inactiva muestran "No disponible" en lugar de "Libre", para no sugerir que se puede reservar ahí.
- Las celdas con reserva se muestran igual que en una cancha activa: el dueño la opera como hoy (decisión 1 y fuera del alcance).

**Alternativa descartada:** mostrar siempre la columna de toda cancha inactiva. Va contra la decisión 2.

**Fundamento:** una reserva entre las 23:00 y las 08:00 hace aparecer la columna sin celda visible, porque la lista fija de horas no cambia (observación 14, fuera del alcance). Es coherente con la decisión 2 ("los días en que tiene reservas") y no se corrige aquí.

### D6. Turno manual: solo canchas activas, con selección derivada

**Elección:** el modal recorre `complejos` y lista solo `canchasActivas(complejo.courts)`; omite el `optgroup` de un complejo sin canchas activas. El valor efectivo del selector se deriva en el render: si `manualCourtId` no está entre las activas, se usa la primera activa o `""`. El envío usa ese valor derivado y no envía nada si es `""`.

**Alternativa descartada:** corregir `manualCourtId` con un `useEffect` cuando cambia la lista. Es `setState` síncrono en un efecto, prohibido por las reglas del proyecto, y se puede desincronizar.

**Fundamento:** si el dueño desactiva la cancha que estaba elegida, el modal nunca la ofrece ni la envía. El backend sigue respondiendo 400 "La cancha no está disponible." como red de seguridad.

### D7. Desactivar con contador recién leído; reactivar sin confirmación

**Elección:** al pulsar "Desactivar":

1. Se vuelve a pedir `GET /admin/complexes` y se reemplaza `complejos` con la respuesta.
2. Se toma `reservasFuturas` de esa cancha en la respuesta nueva y se pide `window.confirm` con el número. Ejemplo: `¿Desactivar "Cancha 1"? Tiene 3 reservas futuras, que se mantienen. No se podrán hacer reservas nuevas.` Con 0, el texto lo dice explícitamente.
3. Si se confirma, `PATCH /admin/courts/:id { isActive: false }`.

"Reactivar" envía `PATCH { isActive: true }` sin confirmación, porque no restringe nada. Mientras el pedido está en curso, los botones de esa cancha quedan deshabilitados (`canchaEnCurso: string | null`). Los errores se muestran con `mensajeDeError` en un aviso propio de la lista.

**Alternativa descartada:** usar el contador cargado al abrir el panel. Puede tener horas de antigüedad, y el número es justamente lo que el dueño decide en la confirmación (decisión 1).

**Fundamento:** un pedido más, solo en la acción destructiva. Si la relectura falla o la cancha ya no aparece, se muestra el error y no se desactiva. `window.confirm` es el patrón vigente del panel (cancelación y reembolso).

### D8. Actualización del estado con la respuesta del servidor

**Elección:** `reemplazarCancha(complejos, canchaActualizada)` (función pura en `canchasPanel.ts`) quita la cancha de todos los complejos, la inserta en el de `canchaActualizada.complexId`, ordena por nombre como el backend y conserva el `reservasFuturas` anterior, porque `PATCH` devuelve la fila de `Court` sin el contador. El valor conservado es correcto: el contador no depende de `isActive`, del nombre, del precio ni del complejo. El alta inserta la cancha nueva con `reservasFuturas: 0`.

**Alternativa descartada:** volver a pedir `GET /admin/complexes` después de cada edición: un pedido más sin información nueva.

**Fundamento:** cumple el criterio de la propuesta ("la lista y la grilla se actualizan con la respuesta del servidor"). Mover de complejo queda reflejado en la lista, en la grilla y en el modal del turno manual sin otra lógica.

### D9. `FormularioCancha`: un componente para alta y edición

**Elección:** `frontend/src/components/FormularioCancha.tsx`, presentacional y controlado por el padre en lo que respecta al envío:

- Guarda en estado local los valores del formulario, inicializados desde `valoresIniciales`. El padre monta la edición con `key={cancha.id}`: cambiar de cancha reinicia el estado sin efectos.
- Deporte y superficie salen de mapas `Record<Sport, string>` y `Record<Surface, string>`. El tipo obliga a listar `FUTBOL_7` ("Fútbol 7") y cualquier valor futuro del enumerado. `FUTBOL_5` pasa a rotularse "Fútbol 5".
- Precio: `type="number"`, `inputMode="decimal"`, `min={1}`, `max={99999999.99}`, `step={0.01}`. Se guarda como texto y se valida antes de enviar con `validarFormularioCancha`. Nombre: `maxLength={100}`.
- El selector de complejo aparece solo en modo edición y solo si hay más de un complejo. En el alta se conserva el selector actual, fuera del formulario, porque también elige el complejo del porcentaje de seña (ADM-009).
- `onEnviar(valores): Promise<boolean>`. En alta, si devuelve `true`, el formulario vuelve a vaciar nombre, precio y techada y conserva deporte y superficie, como hoy. En edición, el padre cierra el modal.
- El padre le pasa `enviando` y `error` (texto ya armado con `mensajeDeError`, que muestra `detail` o `message` y los errores por campo).

La edición se abre en un modal con el mismo patrón visual del modal de turno manual (`fixed inset-0`, botón de cierre).

**Alternativas descartadas:**

- Todo dentro de `AdminDashboard.tsx`: el archivo ya supera las 1500 líneas. Descartado en la exploración.
- Edición en línea dentro de la tarjeta: la lista usa dos columnas angostas y el formulario no entra sin reacomodar la grilla.
- Estado del formulario en el padre: obliga a duplicar el estado entre alta y edición, o a sincronizarlo con efectos.

**Fundamento:** un solo lugar para los límites y los rótulos. El alta deja de exigir un mínimo de 1000 con paso de 500 y ofrece `FUTBOL_7`, la edición recibe exactamente el mismo formulario, y `AdminDashboard.tsx` adelgaza en vez de crecer.

### D10. `PATCH` con solo lo que cambió

**Elección:** `cambiosDeCancha(original: CanchaAdmin, datos: DatosCancha): CambiosCancha` compara campo por campo: nombre recortado, deporte, superficie, `Number(precio)` contra `Number(original.pricePerSlot)`, techada y complejo. Devuelve solo los distintos. Si no hay cambios, el modal se cierra sin pedido.

**Fundamento:** decisión de la propuesta. Evita reescribir campos que otro dueño u otra pestaña pudo cambiar, y deja en el registro de la base solo lo que el dueño tocó.

## Consumidores de `GET /admin/complexes` en el frontend

Búsqueda sobre `frontend/src`: la única llamada es `AdminDashboard.tsx:385`. `BookingsPage` usa la ruta pública `/negocios/:slug/courts` y no cambia. `SeccionMercadoPago` no lee canchas.

| N.º | Consumidor (ubicación actual) | Qué usa | Filtro después de T2 |
|---|---|---|---|
| 1 | Carga inicial (`:381-399`): `setComplejos` | Respuesta completa | Ninguno: guarda activas e inactivas |
| 2 | Carga inicial (`:392-394`): `setComplexId(complejos[0].id)` | Solo complejos | Ninguno (los complejos no cambian) |
| 3 | Carga inicial (`:395-398`): cancha inicial del turno manual (`primeraCancha`) | Primera cancha | Primera cancha **activa** (D6); el valor efectivo igual se deriva en el render |
| 4 | `courts` derivado (`:296`) | Todas las canchas planas | Pasa a ser la lista completa; cada uso filtra por su cuenta (filas 5 a 7) |
| 5 | Encabezado de la grilla (`:952`) | `courts` | `columnasDeLaGrilla(courts, dailyBookings)`: activas más inactivas con reservas ese día, rotuladas "Inactiva" (D5) |
| 6 | Celdas de la grilla (`:974`) | `courts` | La misma lista de columnas que el encabezado (mismo valor derivado) |
| 7 | Lista de la pestaña "Canchas" (`:1266-1286`) | `courts` | Ninguno: muestra todas, con estado, contador y acciones. Título "Canchas (N)" con la cantidad de activas e inactivas |
| 8 | Selector de complejo del alta y de la seña (`:1106-1127`) | Solo complejos | Ninguno |
| 9 | Porcentaje de seña (`:476-554`) | `complexId` | Ninguno |
| 10 | Alta de cancha (`:670-676`): agrega `res.data` a `complejo.courts` | Respuesta del `POST` | Se agrega con `reservasFuturas: 0`; nace activa como hoy |
| 11 | Modal de turno manual (`:1478-1486`) | `complejo.courts` | Solo activas; se omiten los complejos sin canchas activas (D6) |
| 12 | Edición y cambio de estado (nuevos) | Lista completa | `reemplazarCancha` sobre la lista completa (D8) |
| 13 | Desactivar (nuevo) | Relectura de `/admin/complexes` | Ninguno: toma `reservasFuturas` de la cancha (D7) |

Las filas 1, 3, 5, 6, 7 y 11 cambian en el mismo commit que `listarComplejos` (T2). Ningún commit intermedio deja la grilla o el modal recibiendo inactivas sin filtrar.

## Flujo de datos

Carga y grilla (T2):

```
AdminDashboard ──GET /admin/complexes──→ AdminService.listarComplejos
      │                                    │  complex.findMany (negocioId)
      │                                    │   └─ courts (todas, por nombre)
      │                                    │        └─ _count.bookings where negocioId + filtroReservaFutura(ahora)
      │←── ComplejoAdmin[] (courts: CanchaAdmin[] con reservasFuturas) ──┘
      │
      ├─ lista "Canchas"     ← todas
      ├─ grilla              ← columnasDeLaGrilla(todas, reservas del día)
      └─ modal turno manual  ← canchasActivas(...)
```

Desactivar (T2):

```
clic "Desactivar" → GET /admin/complexes (relectura) → setComplejos
                  → window.confirm("... N reservas futuras ...")
                  → PATCH /admin/courts/:id {isActive:false}
                        └─ updateCourt: buscarCanchaPropia → update where {id, complex:{negocioId}}
                  → reemplazarCancha(complejos, respuesta)  (conserva reservasFuturas)
```

Edición (T3):

```
clic "Editar" → modal <FormularioCancha key={id} modo="edicion">
             → validarFormularioCancha → cambiosDeCancha(original, datos)
             → (sin cambios: cerrar) | PATCH /admin/courts/:id {solo cambios}
                   └─ updateCourtSchema (T1: trim, 3-100, 1-99.999.999,99, 2 decimales)
                   └─ si hay complexId: buscarComplejoPropio
             → reemplazarCancha → lista, grilla y modal actualizados
```

## Cambios por archivo

| Archivo | Acción | Tramo | Descripción |
|---|---|---|---|
| `backend/src/modules/admin/admin.dto.ts` | Modificar | T1 | Constantes de límites; `name` con `trim`, `min(3)` y `max(100)`; `pricePerSlot` con `min(1)`, `max(99_999_999.99)` y `refine(tieneHastaDosDecimales)` |
| `backend/tests/validacionCanchas.test.ts` | Modificar | T1 | Casos RED de `POST` y `PATCH` (ver "Estrategia de pruebas"); el mock de Prisma suma `court.create` |
| `backend/src/modules/bookings/filtrosReserva.ts` | Modificar | T2 | `filtroReservaFutura(ahora)`; importa `horaDelNegocio` |
| `backend/tests/filtrosReserva.test.ts` | Modificar | T2 | Prueba pura de `filtroReservaFutura` con `ahora` fijo, junto a las de los filtros existentes |
| `backend/src/modules/admin/admin.service.ts` | Modificar | T2 | `listarComplejos` sin filtro de `isActive`, con `_count` filtrado y aplanado a `reservasFuturas`; tipo de retorno explícito |
| `backend/tests/complejosAdmin.test.ts` | Modificar | T2 | La consulta incluye el conteo filtrado por negocio y la respuesta trae `reservasFuturas` sin `_count` |
| `backend/tests/aislamientoAdmin.test.ts` | Modificar | T2 | `GET /admin/complexes` devuelve activa e inactiva de A con su contador y nada de B; describe nuevo con cancha propia para los casos de la decisión 8 |
| `frontend/src/types/index.ts` | Modificar | T2 | `CanchaAdmin extends Court { reservasFuturas: number }`; `ComplejoAdmin.courts: CanchaAdmin[]`; comentario actualizado. En T3: `DatosCancha` y `CambiosCancha` |
| `frontend/src/utils/canchasPanel.ts` | Crear | T2 (y T3) | T2: `canchasActivas`, `columnasDeLaGrilla`, `reemplazarCancha`, `textoConfirmacionDesactivar`. T3: `validarFormularioCancha`, `cambiosDeCancha` |
| `frontend/src/pages/AdminDashboard.tsx` | Modificar | T2 y T3 | T2: filas 1, 3, 5, 6, 7 y 11 de la tabla de consumidores, botones Desactivar y Reactivar, aviso de la lista. T3: reemplaza el formulario inline por `FormularioCancha`, botón Editar y modal de edición; quita los estados `name`, `sport`, `surface`, `pricePerSlot` e `isIndoor` del padre |
| `frontend/src/components/FormularioCancha.tsx` | Crear | T3 | Formulario compartido por alta y edición (D9) |
| `openspec/changes/edicion-canchas/specs/...` | — | — | Fase de specs, en paralelo; no se toca desde este diseño |

Sin cambios en `schema.prisma`, migraciones, rutas ni controladores.

## Interfaces y contratos

### Respuesta de `GET /api/v1/admin/complexes` (T2)

```ts
// Backend: tipo de retorno de AdminService.listarComplejos
// Todos los campos escalares de Court, como hoy (pricePerSlot es Decimal y se serializa como texto),
// más el contador nuevo.
type CanchaDelPanel = Court & {
  reservasFuturas: number;      // nuevo (decisión 8); isActive ahora puede ser false
};

interface ComplejoDelPanel {
  id: string;
  name: string;
  address: string;
  depositPercent: number;
  courts: CanchaDelPanel[];     // activas e inactivas, por nombre ascendente
}
```

El tipo se infiere del `select` de Prisma y se nombra con `type` exportado desde el servicio. Se escribe sin `any`. Los complejos siguen ordenados por `createdAt` ascendente.

### Frontend

```ts
// types/index.ts
export interface CanchaAdmin extends Court {
  /** PENDING no vencidas y CONFIRMED cuyo turno no empezó (GET /admin/complexes). */
  reservasFuturas: number;
}

export interface ComplejoAdmin {
  id: string;
  name: string;
  address: string;
  depositPercent: number;
  courts: CanchaAdmin[];
}

/** Datos validados del formulario, listos para el POST o para calcular el PATCH. */
export interface DatosCancha {
  complexId: string;
  name: string;          // recortado
  sport: Sport;
  surface: Surface;
  pricePerSlot: number;
  isIndoor: boolean;
}

/** Cuerpo del PATCH /admin/courts/:id. */
export type CambiosCancha = Partial<DatosCancha> & { isActive?: boolean };
```

```ts
// components/FormularioCancha.tsx
export interface ValoresFormularioCancha {
  complexId: string;
  name: string;
  sport: Sport;
  surface: Surface;
  precio: string;        // texto del campo; se valida antes de enviar
  isIndoor: boolean;
}

interface FormularioCanchaProps {
  modo: "alta" | "edicion";
  complejos: ComplejoAdmin[];          // solo para el selector de la edición
  valoresIniciales: ValoresFormularioCancha;
  enviando: boolean;
  error: string | null;
  onEnviar: (datos: DatosCancha) => Promise<boolean>;
  onCancelar?: () => void;             // solo en edición
}
```

```ts
// utils/canchasPanel.ts
export const canchasActivas: (canchas: CanchaAdmin[]) => CanchaAdmin[];
export const columnasDeLaGrilla: (
  canchas: CanchaAdmin[],
  reservasDelDia: ReadonlyArray<{ courtId?: string; court?: { id?: string } }>,
) => CanchaAdmin[];
export const reemplazarCancha: (complejos: ComplejoAdmin[], cancha: Court) => ComplejoAdmin[];
export const textoConfirmacionDesactivar: (nombre: string, reservasFuturas: number) => string;
export const validarFormularioCancha: (
  valores: ValoresFormularioCancha,
) => { ok: true; datos: DatosCancha } | { ok: false; mensaje: string };
export const cambiosDeCancha: (original: CanchaAdmin, datos: DatosCancha) => CambiosCancha;
```

`validarFormularioCancha` repite los límites del backend: nombre recortado de 3 a 100; precio que cumpla `^\d+(\.\d{1,2})?$`, de 1 a 99.999.999,99. El backend sigue siendo la autoridad: un 400 se muestra con `mensajeDeError`.

Sin cambios en `POST /admin/courts` ni en `PATCH /admin/courts/:id` más allá de la validación de T1: siguen respondiendo la fila de `Court`, con `pricePerSlot` como texto.

## Estrategia de pruebas

TDD estricto en el backend: RED observado antes de cada cambio de producción, con `npm run test:unit` para los archivos de unidad y `npm test` contra `reservas_prueba` (puerto 5434, con la semilla recargada) para `aislamientoAdmin.test.ts`. El frontend no tiene pruebas automáticas hasta `calidad-ci` (N.º 14).

| Capa | Qué se prueba | Cómo |
|---|---|---|
| Unidad, T1 (`validacionCanchas.test.ts`) | `POST` y `PATCH` responden 400 con `field: "name"`: 101 caracteres, `"  ab  "` (2 tras recortar), solo espacios. Aceptan 100 caracteres y 3 tras recortar. | `supertest` con Prisma simulado; `it.each` sobre las dos rutas; comprobar que no se llamó a `create` ni a `update` |
| Unidad, T1 | El nombre se guarda recortado: `"  Cancha 2  "` llega a `create` y a `update` como `"Cancha 2"` | Aserción sobre los argumentos del mock |
| Unidad, T1 | `pricePerSlot` responde 400 con `field: "pricePerSlot"` para `0.99`, `100000000`, `99999999.991`, `10.001` y `1.005`. Acepta `1`, `1.13`, `19.99` y `99999999.99`. | Igual que arriba; los casos aceptados verifican el valor que llega al mock |
| Unidad, T1 | El caso actual `pricePerSlot: 0` sigue en 400 | Prueba existente, sin cambios |
| Unidad, T2 (`filtroReservaFutura`) | Con `ahora = 2026-12-07T21:00:00.000Z` (18:00 en Buenos Aires), `startTime.gt` es `2026-12-07T18:00:00.000Z`; `status.in` es `[PENDING, CONFIRMED]`; `OR` es el de `noVencidaPendiente(ahora)` | Función pura, sin base |
| Unidad, T2 (`complejosAdmin.test.ts`) | `findMany` recibe el conteo con `where` que incluye `negocioId` del token; la respuesta trae `reservasFuturas` y no `_count`; ya no hay `where: { isActive: true }` en `courts` | Mock de `complex.findMany` que devuelve una cancha con `_count: { bookings: 2 }` |
| Base, T2 (`aislamientoAdmin.test.ts`, ADM-019) | El dueño de A recibe `Cancha A activa` (`isActive: true`) y `Cancha A inactiva` (`isActive: false`), en ese orden, con su contador; nada de B | Se reemplaza la aserción actual de "solo activas" |
| Base, T2 (describe nuevo, cancha propia) | Cuentan: `CONFIRMED` futura, `PENDING` futura sin `expiresAt`, `PENDING` futura con `expiresAt` dentro de 10 minutos. No cuentan: `CONFIRMED` en curso (empieza 30 minutos antes de `horaDelNegocio(new Date())`), `CONFIRMED` pasada, `PENDING` futura con `expiresAt` vencido sin barrer, `COMPLETED` futura, `CANCELLED` futura, `EXPIRED` futura. Una reserva futura de B no se cuenta para A. | Reservas creadas con horas relativas a `horaDelNegocio(new Date())`, en turnos sin solapamiento (restricción `EXCLUDE`); limpieza en `afterAll`. El contador espera exactamente 3 |
| Manual, T2 | La lista muestra activas e inactivas con estado y contador. Desactivar muestra la confirmación con el número correcto y la cancha queda inactiva. Reactivar la devuelve. La grilla muestra la columna "Inactiva" solo un día con reservas de esa cancha y no la muestra otro día. El modal de turno manual no ofrece la cancha inactiva, incluso si era la elegida. | Backend en 3100 contra `reservas_prueba` y `vite preview` en 4173, compilado con `VITE_API_URL=http://localhost:3100/api/v1` (y recompilado sin ella al terminar) |
| Manual, T3 | Alta con `FUTBOL_7` y precio `1234.56`. La edición cambia nombre, deporte, superficie, techada, precio y complejo (con dos complejos; el selector no aparece con uno). Sin cambios no hay pedido (pestaña Red). Un error del servidor (por ejemplo, un nombre de 101 caracteres forzado desde DevTools) muestra el `detail`. Una reserva existente conserva `totalPrice` y seña tras cambiar el precio. | Mismo entorno; guion por escenario de CAN-014 y CAN-010 |
| Estático | `tsc --noEmit` (backend), `npm run lint` y `npm run build` (frontend) en cada tramo | Comandos del proyecto |

Control de clasificación: `npm run test:unit` debe pasar con una `DATABASE_URL` inalcanzable. Las pruebas nuevas de T1 y de `filtroReservaFutura` son de unidad. Las de base van en `aislamientoAdmin.test.ts`, que ya está en `ARCHIVOS_CON_BASE`.

Interacción entre pruebas del mismo archivo: otros `describe` de `aislamientoAdmin.test.ts` crean reservas en `idCanchaA` (por ejemplo, la sección de seña). La aserción del contador de `Cancha A activa` debe tolerarlo, o leerse antes de esas pruebas. Los casos de la decisión 8 usan una cancha propia para no depender del orden.

## Matriz de amenazas

N/A: el cambio no toca enrutamiento, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de archivos ejecutables ni integración de procesos. La superficie de seguridad relevante es la pertenencia multi-tenant, que se cubre así:

- Lectura: `listarComplejos` filtra complejos por `negocioId` y el conteo agrega `negocioId` al `where`. Lo prueba `aislamientoAdmin.test.ts`.
- Escritura: se reutiliza `updateCourt` sin cambios (`buscarCanchaPropia`, `buscarComplejoPropio`, escritura filtrada por negocio). Ya tiene pruebas de NEG-010 y de complejo ajeno.

## Migración y despliegue

No hace falta migración y no se modifican datos existentes. Ningún nombre guardado supera los 100 caracteres (`VarChar(100)`). Un nombre guardado con espacios en los extremos queda igual hasta que el dueño lo edite; recién entonces se valida y se guarda recortado. Cada tramo se revierte con `git revert` (ver "Plan de reversa" de la propuesta). El frontend de T2 depende del backend de T2 y van en el mismo commit. T3 depende de T1 solo para que el servidor rechace lo que el formulario no debería enviar.

Tamaño por tramo, según la propuesta: T1 de 60 a 110 líneas, T2 de 180 a 280 y T3 de 220 a 320. El diseño no decide la estrategia de cadena: la elige el usuario antes de aplicar (`ask-on-risk`).

## Preguntas abiertas

Ninguna. Las decisiones de producto están cerradas (1 a 9) y las técnicas quedan fijadas en D1 a D10.
