# Diseño: deporte-libre-canchas (N.º 19)

Base: `desarrollo` en `2c549db`. Lo citado con archivo y línea se leyó en el código. No se ejecutaron pruebas ni se consultó ninguna base. Context7 no estuvo disponible en esta fase: lo que depende de documentación externa figura en "Sin verificar".

## Enfoque técnico

Una función pura decide la forma única del deporte. El servidor la aplica con Zod en el alta, la edición y el filtro; la base la respalda con un `CHECK`; el frontend tiene una copia idéntica, vigilada por una prueba, que usa para rotular, filtrar y detectar cambios.

El frontend se adelanta a la migración: como el rótulo normaliza lo que recibe, muestra igual `FUTBOL_5` y `fútbol 5`.

**Orden de aplicación: T1, T3, T2 y T4** (se conservan los nombres de la propuesta).

| Decisión | Tema | Tramo |
|---|---|---|
| D1 a D3 | Normalización y validación | T1 |
| D4 a D8 | Migración, reversa y pruebas con base | T2 |
| D9 | Orden de los tramos | — |
| D10 a D13 | Copia, rótulo, filtro y formulario de transición | T3 |
| D14 a D18 | Combobox y validación del formulario | T4 |

## Normalización (T1)

### D1. Módulo puro `backend/src/modules/courts/deporte.ts`

```ts
export const LARGO_MINIMO_DEPORTE = 2;
export const LARGO_MAXIMO_DEPORTE = 40;

// Lista cerrada (CAN-023). Un Map y no un objeto: "constructor" no debe encontrar nada.
const TILDES: ReadonlyMap<string, string> = new Map([
  ["futbol", "fútbol"],
  ["padel", "pádel"],
  ["basquet", "básquet"],
  ["basquetbol", "básquetbol"],
  ["voley", "vóley"],
]);

// Una palabra está delimitada por el inicio o el fin del texto, un espacio o un guion.
const PALABRA = /[^ -]+/g;
const LETRAS_Y_NUMERO = /^(\p{L}{2,})(\d+)$/u;

export const normalizarDeporte = (texto: string): string =>
  texto
    .normalize("NFC")
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(PALABRA, (palabra) => palabra.replace(LETRAS_Y_NUMERO, "$1 $2"))
    .replace(PALABRA, (palabra) => TILDES.get(palabra) ?? palabra);

/** Mensaje de error de un deporte ya normalizado, o `null` si es válido. */
export const errorDeDeporte = (deporte: string): string | null => {
  const largo = [...deporte].length;
  if (largo < LARGO_MINIMO_DEPORTE || largo > LARGO_MAXIMO_DEPORTE) {
    return `El deporte debe tener entre ${LARGO_MINIMO_DEPORTE} y ${LARGO_MAXIMO_DEPORTE} caracteres.`;
  }
  if (!/^[\p{L}\d -]+$/u.test(deporte)) {
    return "El deporte solo admite letras, números, espacios y guiones.";
  }
  if (!/\p{L}/u.test(deporte)) return "El deporte debe tener al menos una letra.";
  return null;
};
```

- **Orden**: el de CAN-023. Separar el número va antes que las tildes: `futbol8` pasa a `futbol 8` y recién ahí `futbol` es una palabra completa.
- **Solo palabras completas**: `f8` tiene una letra; `3x3` y `futbol5x5` no son letras seguidas de dígitos hasta el final. Ninguno cambia.
- **Sin aserciones hacia atrás** (`(?<=...)`): recorrer palabras es más legible y evita que un navegador sin ese soporte falle al cargar el código copiado (D10).
- **Largo en caracteres y no en unidades UTF-16**: `char_length` de PostgreSQL cuenta caracteres. Con `texto.length`, una sola letra fuera del plano básico mediría 2, pasaría la validación y chocaría con el `CHECK` (500).
- **`toLowerCase()` y no `toLocaleLowerCase()`**: el resultado no debe depender del entorno.
- **Idempotencia**: la salida está en NFC, sin guion bajo, con espacios simples y en minúsculas. Una palabra ya separada no vuelve a coincidir con letras más dígitos, y las palabras con tilde no son claves del diccionario. Una marca combinante que no se compone queda en el texto y la rechaza la validación.

Límites que surgen de la spec: `Futbol-8` da `fútbol-8`, distinto de `fútbol 8`; no se unifican.

**Alternativas descartadas**: una sola expresión regular (ilegible); aserciones hacia atrás (compatibilidad); quitar todas las tildes (cambia lo que se muestra).

### D2. `deporteSchema`, un solo esquema para las tres entradas

En `backend/src/modules/courts/court.dto.ts`:

```ts
export const deporteSchema = z
  .string("El deporte es obligatorio y debe ser un texto.")
  .transform(normalizarDeporte)
  .superRefine((deporte, contexto) => {
    const mensaje = errorDeDeporte(deporte);
    if (mensaje !== null) contexto.addIssue({ code: "custom", message: mensaje });
  });
```

T1 lo crea con sus pruebas, sin conectarlo. T2 lo usa en:

| Lugar | Hoy | Queda |
|---|---|---|
| Filtro, `court.dto.ts:9` | `z.enum([...]).optional()` | `deporteSchema.optional()` |
| Alta, `admin.dto.ts:37` | `z.enum([...])` | `deporteSchema` |
| Edición, `admin.dto.ts:53` | hereda por `.partial()` | sin cambios: hereda `deporteSchema` |

| Entrada | Alta | Edición | Filtro |
|---|---|---|---|
| Ausente | 400, "es obligatorio" | No se modifica | Sin filtro |
| `""`, `"   "`, `"___"` | 400, largo | 400, largo | 400, largo |
| `null`, número o arreglo | 400, "es obligatorio" | 400 | 400: un parámetro repetido llega como arreglo |
| `"11"`, `"--"` | 400, al menos una letra | 400 | 400 |
| `"fútbol/8"` | 400, caracteres | 400 | 400 |

- El campo de `errors` es `sport` sin indicarlo: `errorHandler.ts:19-22` arma `field` con la ruta del problema.
- Un valor informa **un solo** error, como `duracionSchema` (`admin.dto.ts:128`).
- Hay precedente de validación después de `transform` (`maxPrice`, `court.dto.ts:17-24`) y de `transform` opcional (`isIndoor`, `:13-16`).

**Alternativa descartada**: poner el esquema en `deporte.ts`. El módulo dejaría de ser puro y no podría copiarse al frontend, que no tiene Zod.

### D3. El servicio no cambia

`court.service.ts:50` ya compara por igualdad, y `if (filters.sport)` es seguro porque el esquema rechaza el texto vacío. `admin.service.ts:73` y `:93` escriben el DTO ya normalizado. Los controladores no cambian: validan en `court.controller.ts:19` y `admin.controller.ts:27,45`.

Los textos para Mercado Pago (`payment.service.ts:181` y `reservaInvitado.service.ts:63-64`) pasan solos de `PADEL` a `pádel` con T2.

## Migración (T2)

### D4. SQL de `20261224120000_deporte_texto`

El nombre debe ordenar después de `20261222155720_tema_negocio`. Se escribe a mano; no se usa el SQL que genere Prisma. Archivo en UTF-8 sin BOM.

```sql
-- Deporte de la cancha como texto normalizado (CAN-012, CAN-023). Conserva los datos.
-- Reversa: prisma/reversas/20261224120000_deporte_texto.sql (ver docs/operacion/despliegue.md).

-- Sin ELSE a propósito: un valor no contemplado da nulo y la columna NOT NULL detiene la migración.
ALTER TABLE "courts"
  ALTER COLUMN "sport" TYPE VARCHAR(40)
  USING (CASE "sport"::text
    WHEN 'FUTBOL_5' THEN 'fútbol 5'
    WHEN 'FUTBOL_7' THEN 'fútbol 7'
    WHEN 'PADEL' THEN 'pádel'
    WHEN 'TENIS' THEN 'tenis'
  END);

DROP TYPE "Sport";

-- Restricción manual (Prisma no la representa). Las tildes y los caracteres permitidos los
-- garantiza modules/courts/deporte.ts. La lista explícita de mayúsculas acentuadas cubre las
-- bases cuya configuración regional hace que lower() solo convierta letras sin tilde.
ALTER TABLE "courts"
  ADD CONSTRAINT "courts_sport_normalizado"
  CHECK (
    char_length("sport") BETWEEN 2 AND 40
    AND "sport" = btrim("sport")
    AND position('  ' in "sport") = 0
    AND "sport" = lower("sport")
    AND "sport" !~ '[ÁÉÍÓÚÜÑ]'
  );
```

En `schema.prisma`: se borra `enum Sport` (`:21-26`), `sport` (`:233`) pasa a `String @db.VarChar(40)` y un comentario sobre `Court` nombra la restricción.

- **Índice**: `courts_complex_id_sport_idx` se conserva; PostgreSQL lo reconstruye al cambiar el tipo. `@@index([complexId, sport])` no cambia y no hacen falta índices nuevos.
- **Bloqueo**: `ALTER TABLE` toma acceso exclusivo de `courts` y reescribe la tabla. Con pocas canchas es instantáneo.

### D5. `lower()` y la configuración regional: se conserva y se neutraliza

`lower()` depende de `LC_CTYPE`. Con la configuración `C` solo convierte letras sin tilde: `Ángulo` pasaría el control. **La dependencia solo puede volver más permisivo el `CHECK`, nunca rechazar un deporte válido**, porque lo que guarda la aplicación ya está en minúsculas. Tampoco impide restaurar un respaldo en otra base.

La expresión `!~ '[ÁÉÍÓÚÜÑ]'` cierra ese hueco para el español con cualquier configuración. Queda fuera solo una mayúscula de otro alfabeto o con otro signo (`Ç`), escrita por SQL directo en una base con configuración `C`.

**Alternativas descartadas**:

| Alternativa | Motivo |
|---|---|
| Solo `lower("sport")` | Con `C` acepta `Ángulo` |
| `lower("sport" COLLATE "C")` | Determinista, pero nunca detecta las mayúsculas acentuadas |
| `COLLATE "und-x-icu"` | La migración falla si el servidor no tiene ICU |
| `!~ '[[:upper:]]'` | Misma dependencia que `lower()` |

### D6. Atomicidad

Las tres sentencias van en ese orden y sin `BEGIN` ni `COMMIT` propios: un `BEGIN` explícito que falla puede dejar la conexión en una transacción abortada justo cuando Prisma registra el fallo. PostgreSQL ejecuta en una transacción implícita las sentencias enviadas juntas; que Prisma 5.22 las envíe así se comprueba en G2, provocando un fallo en la última sentencia sobre una base temporal.

Aunque no fuera atómico, cada `ALTER TABLE` lo es por sí mismo, y el único fallo esperable (un valor no contemplado) ocurre en el primero. Tras un fallo, Prisma bloquea las migraciones siguientes hasta corregir y ejecutar `prisma migrate resolve --rolled-back 20261224120000_deporte_texto`.

### D7. Reversa en un archivo que se puede ensayar

`backend/prisma/reversas/20261224120000_deporte_texto.sql`:

```sql
-- Ejecutar con el código ya revertido y en una sola transacción:
--   psql -1 -v ON_ERROR_STOP=1 -f <este archivo>
-- Antes, listar lo que el enum no puede representar:
--   SELECT id, name, sport FROM courts WHERE sport NOT IN ('fútbol 5','fútbol 7','pádel','tenis');
-- Con alguna de esas canchas la conversión da nulo, la columna NOT NULL la rechaza y no cambia nada.
SET LOCAL client_encoding = 'UTF8';
ALTER TABLE "courts" DROP CONSTRAINT "courts_sport_normalizado";
CREATE TYPE "Sport" AS ENUM ('FUTBOL_5', 'FUTBOL_7', 'PADEL', 'TENIS');
ALTER TABLE "courts"
  ALTER COLUMN "sport" TYPE "Sport"
  USING (CASE "sport"
    WHEN 'fútbol 5' THEN 'FUTBOL_5'
    WHEN 'fútbol 7' THEN 'FUTBOL_7'
    WHEN 'pádel' THEN 'PADEL'
    WHEN 'tenis' THEN 'TENIS'
  END)::"Sport";
DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261224120000_deporte_texto';
```

- **Se detiene sola**: el mismo mecanismo que la ida. No depende de que alguien recuerde la consulta previa, que sirve para saber qué canchas resolver.
- **`client_encoding`**: `psql` en Windows puede no usar UTF-8 y los literales con tilde no coincidirían. El archivo se copia al contenedor (`docker cp`) y se ejecuta con `-f`; no se pasa por una tubería de PowerShell.
- **Archivo y no solo comentario**: las reversas anteriores del proyecto figuran como "no se ejecutaron" en `docs/operacion/despliegue.md`. Un archivo se puede probar. Va fuera de `migrations/` para no mezclarlo con lo que lee Prisma.

**Alternativa descartada**: un bloque `DO` con `RAISE EXCEPTION`. Da un mensaje más claro, pero duplica la lista de valores y complica ejecutarlo sentencia por sentencia en la prueba.

### D8. Pruebas con base y fixtures

**Cómo usan las migraciones las pruebas existentes.** Ninguna ejecuta el historial. Todas corren sobre una base donde `prisma migrate deploy` ya aplicó todo (`ci.yml:70-77`) e insertan con SQL directo o con el cliente. Por eso, tras T2:

| Caso | Qué pasa | Arreglo |
|---|---|---|
| `migracionNegocios.test.ts:71`, `'PADEL'::"Sport"` | Falla: el tipo no existe | `'pádel'`, sin conversión |
| Los demás `INSERT` con `'PADEL'` | Los rechaza el `CHECK` | `'pádel'` |
| `prisma.court.create({ sport: "PADEL" })` | Compila (`sport` es `string`) y falla al ejecutarse | `"pádel"` |
| Objetos simulados sin base | Siguen pasando | Se actualizan igual, para no simular una respuesta imposible |

**Estrategia**: reemplazo literal en el lugar (unas 49 líneas en 33 archivos: `PADEL` a `pádel`, `FUTBOL_5` a `fútbol 5`, `TENIS` a `tenis`; `FUTBOL_7` a `fútbol 7` solo aparece en `seed.ts:91`). `tsc` no detecta los olvidos: al terminar, una búsqueda de `FUTBOL_|PADEL|TENIS` en `backend/tests` y `backend/prisma/seed.ts` solo debe devolver las pruebas de valores anteriores.

**Alternativa descartada**: una constante compartida introducida en un tramo previo. Bajaría T2, pero toca los mismos archivos dos veces y no sirve para los `INSERT` directos.

**Prueba nueva `migracionDeporteTexto.test.ts`** (proyecto `db`, se agrega a `ARCHIVOS_CON_BASE`). Ejecuta los **archivos reales** de ida y vuelta sobre datos anteriores, sin tocar `public`:

1. Abre `prisma.$transaction` con tiempo ampliado, crea un esquema con nombre único y ejecuta `SET LOCAL search_path` a ese esquema solamente.
2. Crea ahí el tipo `Sport`, una tabla `courts` mínima (`id`, `complex_id`, `name`, `sport` NOT NULL, `is_active`), el índice y una tabla `_prisma_migrations` mínima.
3. Lee el `.sql`, quita los comentarios, lo divide por `;` y ejecuta cada sentencia con `$executeRawUnsafe`, que admite una por llamada.
4. Comprueba y lanza un error propio para deshacer todo.

Funciona porque el SQL no califica los nombres con un esquema y porque el DDL de PostgreSQL es transaccional. Cada caso que espera un error usa su propia transacción.

| Caso | Resultado esperado |
|---|---|
| Cuatro deportes, activas e inactivas | Valores nuevos; misma cantidad, `id`, `name` e `is_active` |
| Tipo `Sport` con un quinto valor `GOLF` y una cancha que lo usa | Falla por nulo |
| `Pádel`, ` pádel`, `fútbol  8`, `a`, 41 caracteres, `Ángulo` | Rechazados |
| `fútbol 8`, `vóley playa`, 2 y 40 caracteres | Aceptados |
| Ida y reversa sin deportes libres | Vuelven los cuatro valores y se borra el registro |
| Ida, cancha `fútbol 8` y reversa | Falla |
| En `public`: `information_schema` y `pg_type` | `character varying(40)`, NOT NULL, y el tipo `Sport` no existe |

La conservación de horarios y reservas (CAN-012) se comprueba en G2 con la base completa.

## Orden de los tramos

### D9. T1, T3, T2, T4: ningún commit intermedio deja la aplicación incoherente

| Commit | Qué queda funcionando |
|---|---|
| **T1** | Todo igual. Código nuevo sin conectar, con pruebas |
| **T3** | Con el servidor actual: rótulos legibles en todas las pantallas y botones según las canchas. El formulario conserva el selector de cuatro valores y envía `FUTBOL_5`, que el servidor actual acepta |
| **T2** | El servidor guarda y devuelve `fútbol 5`. Rótulos, botones y filtro no cambian a la vista porque el frontend normaliza. El selector sigue enviando `FUTBOL_5`, que se normaliza; la edición reconoce `fútbol 5` como su opción (D13). La API ya acepta deportes libres |
| **T4** | Combobox en el alta y la edición. Cambio completo |

**Límite entre T2 y T4**: una cancha con un deporte libre creada directamente por la API se rotula y filtra bien, pero el selector de edición muestra la primera opción. Si no se toca, el valor se conserva y no se envía. Desde la interfaz no se puede llegar a ese estado.

Cada commit se puede integrar en `main`. La restricción "no integrar entre T2 y T3" de la propuesta deja de hacer falta.

**Alternativas descartadas**: el orden de la propuesta (deja botones que no encuentran canchas y un selector que no reconoce el valor); T4 antes que T2 (el servidor actual rechazaría cualquier deporte fuera de los cuatro).

**T2 no se divide**: esquema, DTO, fixtures y migración cambian juntos o la suite falla. Lo que se podía sacar ya está en T1 (`deporteSchema` y sus pruebas).

## Frontend, rótulos y filtro (T3)

### D10. Copia idéntica del módulo, vigilada por una prueba

`frontend/src/utils/deporte.ts` es **el mismo archivo** que `backend/src/modules/courts/deporte.ts`, con el mismo encabezado, que nombra las dos ubicaciones y la prueba. Lo que es solo del frontend va en otro módulo (D11).

`backend/tests/deporteCopiaFrontend.test.ts` (proyecto `unit`) lee ambos archivos, unifica los finales de línea y exige que sean iguales.

- **Archivo completo y no solo la normalización**: T4 necesita también `errorDeDeporte`. El 400 del servidor trae un `detail` genérico (`errorHandler.ts:17`), que no dice qué corregir. Son unas 50 líneas.
- **Comparar el texto y no los resultados**: cubre todas las entradas y no solo una lista de casos, sin importar código entre proyectos.
- **Corre sola**: la integración continua ejecuta `test:unit`, pero no los guiones `verificar:*` del frontend (`ci.yml:63-68` y `:98-102`).

**Alternativas descartadas**: copia libre como `horaNegocio.ts` (nada avisa si se desvía); guion `.mjs` en el frontend (la integración continua no lo corre); paquete compartido (reestructura el repositorio por 50 líneas); que el servidor devuelva el rótulo (cambia más contratos y no resuelve CAN-018).

### D11. `frontend/src/utils/rotuloDeporte.ts`

```ts
/** Rótulo de un deporte: normalizado y con mayúscula inicial. Acepta también los valores anteriores. */
export const rotuloDeporte = (deporte: string): string => {
  const normalizado = normalizarDeporte(deporte);
  return normalizado.charAt(0).toUpperCase() + normalizado.slice(1);
};

/** Deportes distintos de las canchas, normalizados y en orden natural del español (CAN-013). */
export const deportesDeCanchas = (canchas: ReadonlyArray<{ sport: string }>): string[] =>
  [...new Set(canchas.map((cancha) => normalizarDeporte(cancha.sport)))].sort((a, b) =>
    a.localeCompare(b, "es", { numeric: true }),
  );
```

Normalizar dentro del rótulo es lo que hace tolerante a T3. Después de T2 no cambia nada, porque es idempotente, y se conserva.

El tipo `Sport` (`types/index.ts:1`) se elimina y sus usos (`:92,204,278`) pasan a `string`.

| Lugar | Cambio |
|---|---|
| `AdminDashboard.tsx:1455` | Rótulo, con `truncate` y `title`: 40 caracteres no entran en la columna de 200 px |
| `AdminDashboard.tsx:1729`, `:2095` | Rótulo; en `:1729`, revisar el ajuste de línea con 40 caracteres |
| `AdminDashboard.tsx:1898` | Rótulo, conservando el respaldo "Deporte"; revisar el ajuste de línea con 40 caracteres |
| `BookingsPage.tsx:495` | Rótulo, con `min-w-0` y `break-words` en la fila (`:492-496`): una palabra de 40 letras puede desbordar a 360 px |
| `MyBookingsPage.tsx:295`, `ReservaInvitadoPage.tsx:424` | Rótulo |

### D12. Filtro público: opciones derivadas y reinicio en la carga

En `BookingsPage.tsx`, el estado (`:150`) pasa a `deporteElegido: string | null`, con `null` para "Todos los Deportes". `deportesDeCanchas(courts)` se calcula en el render, y el filtro (`:263-266`) compara `normalizarDeporte(c.sport)`.

El regreso a "Todos" va junto a `setCourts(loadedCourts)` (`:204`):

```ts
const deportes = deportesDeCanchas(loadedCourts);
setDeporteElegido((previo) =>
  previo !== null && deportes.includes(previo) ? previo : null,
);
```

Es el único lugar donde cambian las canchas. Corre en la función asíncrona, después de esperar la respuesta, igual que los `setState` vecinos: no hay `setState` síncrono en el cuerpo del efecto. La forma funcional evita agregar una dependencia.

**Alternativa descartada**: derivar el filtro vigente en el render sin tocar el estado. Si el deporte reaparece en otra carga, el filtro se activaría solo; la spec pide volver a "Todos".

Los botones conservan sus clases y suman `max-w-full break-words` por los nombres largos. Antes de la primera respuesta solo se ve "Todos los Deportes".

### D13. Formulario de transición y detección de cambios

- `FormularioCancha` conserva el selector. Su `value` es la opción cuya forma normalizada coincide con la del valor recibido, así reconoce `FUTBOL_5` y `fútbol 5`. Son unas 6 líneas que T4 elimina. El mapa `Record<Sport, string>` (`:27`) pasa a una lista de los cuatro valores anteriores rotulada con `rotuloDeporte`, y se quitan el import de `Sport` y el `as Sport` (`:156`).
- `cambiosDeCancha` (`canchasPanel.ts:194`) queda en su forma definitiva:

```ts
if (normalizarDeporte(datos.sport) !== normalizarDeporte(original.sport)) {
  cambios.sport = datos.sport;
}
```

## Combobox (T4)

### D14. Contrato de `ComboboxDeporte`

```ts
interface ComboboxDeporteProps {
  /** `id` del campo, para el `label` del formulario. */
  id: string;
  /** Texto del campo, controlado por el formulario. */
  valor: string;
  onCambio: (texto: string) => void;
}
```

En `rotuloDeporte.ts` se agregan `SUGERENCIAS_DEPORTE` (las siete de CAN-014, en ese orden) y `filtrarSugerencias(texto)`, que compara con `includes` sobre la forma normalizada y sin tildes. Así `futbol` y `futbol8` encuentran lo esperado. Al ser puras quedan listas para `calidad-ci`.

**Estado interno**: `lista: "cerrada" | "completa" | "filtrada"` y `activo: number | null`. Lo demás se deriva:

```ts
const opciones = lista === "filtrada" ? filtrarSugerencias(valor) : SUGERENCIAS_DEPORTE;
const desplegada = lista !== "cerrada" && opciones.length > 0;
```

`completa` y `filtrada` separan "abrir muestra todas" de "escribir filtra": al editar una cancha de "Hockey", abrir ofrece las siete.

**Alternativas descartadas**: `<datalist>` (decisión del usuario); un combobox genérico (tiene un solo uso).

### D15. Eventos, foco y toque

| Evento | Efecto |
|---|---|
| Recibir el foco | Nada. Si abriera, taparía el aviso nativo de campo obligatorio |
| Clic en el campo cerrado | Abre `completa` |
| Clic en el botón de la flecha | Abre `completa` o cierra, y deja el foco en el campo |
| Escribir | `onCambio`, `filtrada`, sin opción activa |
| Flecha abajo o arriba, cerrada | Abre `completa`, con la primera o la última activa |
| Flecha abajo o arriba, abierta | Opción siguiente o anterior, en ciclo |
| Enter con opción activa | `preventDefault`, elige y cierra |
| Enter sin opción activa | Cierra y deja que el formulario se envíe, como en los demás campos |
| Escape con la lista abierta | `preventDefault`, `stopPropagation` y cierra; el texto no cambia |
| Escape con la lista cerrada | No interviene |
| Tab o pérdida del foco | Cierra sin elegir |
| Clic o toque en una opción | Elige y cierra |

- **La opción no roba el foco**: la lista y el botón cancelan `mousedown`. Cancelar `pointerdown` no alcanza para evitar el cambio de foco. Se elige en `click`: desplazar la lista con el dedo no elige nada.
- **`tabIndex={-1}` en la lista y en el botón**: algunos navegadores hacen enfocable con Tab una zona con desplazamiento. Sin esto, Tab podría caer en la lista y no en "Superficie".
- **Composición de texto**: las teclas se ignoran mientras `nativeEvent.isComposing` es verdadero.
- **Inicio y Fin** quedan para el cursor del texto.
- **Resaltado con el puntero**: solo CSS. Si cambiara `activo`, pasar sobre una opción parcialmente visible desplazaría la lista.

**ARIA**:

| Elemento | Atributos |
|---|---|
| Campo | `type="text"`, `role="combobox"`, `aria-expanded={desplegada}`, `aria-controls` (solo desplegada), `aria-autocomplete="list"`, `aria-activedescendant` (solo con opción activa), `autoComplete="off"`, `required` |
| Lista | `<ul role="listbox" aria-label="Deportes sugeridos">` |
| Opción | `<li role="option" id aria-selected={i === activo}>` |
| Botón | `type="button"`, `aria-label="Mostrar deportes sugeridos"`, `aria-expanded` |

Sin coincidencias la lista no se muestra y `aria-expanded` es falso.

### D16. Lista dentro de "Editar Cancha"

**Cómo es hoy la ventana** (`AdminDashboard.tsx:2022-2059`): un `div` fijo, no un `<dialog>`. Cierra con la X y con "Cancelar"; **no cierra con Escape** ni con un clic en el fondo. Su contenido tiene `max-h-full overflow-y-auto relative`, y el fondo, `backdrop-blur-sm`.

- **Escape** ya cumple la spec sin más. `preventDefault` y `stopPropagation` se agregan igual: hay un oyente de Escape en `document` (`:485-499`) y está pendiente pasar esta ventana a `VentanaDialogo`, donde Escape sí cierra.
- **Recorte**: una lista `absolute` dentro de un contenedor con desplazamiento no queda inalcanzable; amplía el área desplazable. El riesgo es que se abra fuera de la vista.

**Decisión**: lista `absolute top-full inset-x-0 z-20` dentro de un contenedor `relative`, con `max-h-60 overflow-y-auto`. Un efecto que depende de `desplegada` llama a `scrollIntoView({ block: "nearest" })` sobre la lista, y otro, que depende de `activo`, sobre la opción. Solo tocan el DOM, sin `setState`.

**Alternativas descartadas**:

| Alternativa | Motivo |
|---|---|
| `position: fixed` con coordenadas | `backdrop-blur-sm` convierte al fondo en su bloque contenedor y las coordenadas quedan mal |
| Portal a `body` | Hay que recalcular la posición al desplazar, y quedaría inerte cuando la ventana pase a `<dialog>` |
| Lista en el flujo | Sin recorte, pero empuja el formulario al abrir y al filtrar |
| Pasar la ventana a `VentanaDialogo` ahora | Fuera de alcance; el diseño ya lo admite |

### D17. Medidas y tokens

- **Opciones**: `min-h-10` (40 px), `text-sm text-texto-fuerte` sobre `bg-superficie-alta`, con `border-borde-fuerte`; puntero, `hover:bg-superficie`; activa, `bg-acento text-sobre-acento`.
- **Sin pares nuevos de contraste**: `contraste.mjs:89-99` ya mide todos en los cinco temas. Sin sombra: el borde alcanza.
- **Campo**: las clases de `CLASES_CAMPO` (`FormularioCancha.tsx:43`), con espacio a la derecha para el botón de 40 px.
- **Ancho**: la fila de deporte y superficie (`:148`) pasa de `grid-cols-2` a `grid-cols-1 sm:grid-cols-2`. A 360 px, media columna mide unos 134 px, y con el botón quedarían unos 86 para el texto.

### D18. Obligatorio, validación y valores iniciales

- **Vacío**: `required` nativo, igual que "Nombre de Cancha" (`:139`). El navegador impide el envío e informa el faltante.
- **Solo espacios o mal formado**: `validarFormularioCancha` normaliza; si queda vacío informa "Falta el deporte de la cancha."; si no, usa `errorDeDeporte`. El mensaje sale en el `role="alert"` del formulario (`:103-110`), sin pedido al servidor.
- **`datos.sport`** sale normalizado. El servidor lo normaliza igual: es la autoridad.
- **Alta**: `VALORES_ALTA_CANCHA.sport` (`AdminDashboard.tsx:236`) pasa a `""`. Tras crear, el texto se conserva: `FormularioCancha.tsx:97` ya limpia solo nombre, precio y techada.
- **Edición**: parte de `rotuloDeporte(canchaEditada.sport)` (`:2047`). Guardar sin tocar, o escribir "PADEL" sobre "Pádel", no envía nada (D13).

## Flujo de datos

```text
texto del dueño ──> validarFormularioCancha (copia) ──> POST o PATCH ──> deporteSchema
                                                                             │
          ?sport= ──> deporteSchema ──> igualdad <── courts.sport (CHECK) <──┘
                                                          │
           respuestas con "fútbol 8" <────────────────────┘
                  ├──> rotuloDeporte ──> "Fútbol 8" en las pantallas
                  └──> deportesDeCanchas ──> botones del filtro (sin pedidos nuevos)
```

## Archivos y tramos

Un commit del usuario por tramo. Las líneas suman agregadas y quitadas.

| Tramo | Archivo | Acción | Líneas |
|---|---|---|---|
| T1 | `backend/src/modules/courts/deporte.ts` | Crear | 50 |
| T1 | `backend/src/modules/courts/court.dto.ts` | Modificar: `deporteSchema`, sin conectar | 15 |
| T1 | `backend/tests/deporte.test.ts` | Crear | 150 |
| T3 | `frontend/src/utils/deporte.ts` | Crear: copia | 52 |
| T3 | `backend/src/modules/courts/deporte.ts` | Modificar: encabezado común | 2 |
| T3 | `backend/tests/deporteCopiaFrontend.test.ts` | Crear | 15 |
| T3 | `frontend/src/utils/rotuloDeporte.ts` | Crear | 20 |
| T3 | `frontend/src/types/index.ts` | Modificar | 7 |
| T3 | `frontend/src/pages/BookingsPage.tsx` | Modificar | 50 |
| T3 | `frontend/src/pages/AdminDashboard.tsx` | Modificar | 14 |
| T3 | `frontend/src/pages/MyBookingsPage.tsx`, `ReservaInvitadoPage.tsx` | Modificar | 6 |
| T3 | `frontend/src/components/FormularioCancha.tsx`, `src/utils/canchasPanel.ts` | Modificar | 25 |
| T2 | `backend/prisma/migrations/20261224120000_deporte_texto/migration.sql` | Crear | 33 |
| T2 | `backend/prisma/reversas/20261224120000_deporte_texto.sql` | Crear | 20 |
| T2 | `backend/prisma/schema.prisma`, `seed.ts` | Modificar | 20 |
| T2 | `backend/src/modules/courts/court.dto.ts`, `src/modules/admin/admin.dto.ts` | Modificar | 6 |
| T2 | `backend/tests/` (33 archivos) | Modificar: valores | 98 |
| T2 | `backend/tests/migracionDeporteTexto.test.ts`, `clasificacion/archivosConBase.ts` | Crear / Modificar | 160 |
| T2 | `backend/tests/validacionCanchas.test.ts`, `integration.test.ts` | Modificar: alta, edición y filtro | 110 |
| T4 | `frontend/src/components/ComboboxDeporte.tsx` | Crear | 200 |
| T4 | `frontend/src/utils/rotuloDeporte.ts` | Modificar: sugerencias | 25 |
| T4 | `frontend/src/components/FormularioCancha.tsx` | Modificar | 50 |
| T4 | `frontend/src/utils/canchasPanel.ts`, `src/pages/AdminDashboard.tsx` | Modificar | 20 |

| Orden | Tramo | Estimado | Riesgo contra 400 | Depende de |
|---|---|---|---|---|
| 1 | T1 normalización | 190-280 | Bajo | — |
| 2 | T3 rótulos y botones | 170-250 | Bajo | T1 |
| 3 | T2 migración | 380-550 | **Alto** | T1; T3 para la coherencia |
| 4 | T4 combobox | 270-390 | Medio | T2 y T3 |

Total: unas 1.010 a 1.470 líneas. **T2 requiere consultar al usuario antes de aplicarlo** (`ask-on-risk`): cerca del 85 % son pruebas y reemplazos literales. En este repositorio los tramos con base suelen superar lo estimado.

Al cerrar, fuera de los tramos: glosario, hoja de ruta, skills `dominio-reservas` y `prisma-migraciones`, y la reversa en `docs/operacion/despliegue.md`.

## Estrategia de pruebas

TDD estricto en el backend (RED, GREEN, REFACTOR).

| Capa | Tramo | Qué | Requisitos |
|---|---|---|---|
| Unidad | T1 | Todos los escenarios de CAN-023; idempotencia sobre cada salida; `constructor`; una letra fuera del plano básico; `deporteSchema` con ausente, nulo, arreglo y vacío, un solo error y texto exacto | CAN-023, CAN-003 |
| Unidad | T3 | Igualdad de las dos copias | CAN-018 |
| Unidad (HTTP simulado) | T2 | Alta y edición: normaliza, 400 con `sport` sin escribir, límites 2, 40 y 41, edición sin `sport` y edición inválida que no cambia el nombre | CAN-009, CAN-010 |
| Base | T2 | Filtro: valor anterior, sin tilde, coincidencia exacta, sin canchas, mal formado y repetido | CAN-002, CAN-003 |
| Base | T2 | Migración, `CHECK` y reversa (D8) | CAN-012 |

**Comandos**. Backend: `npx tsc --noEmit`, `npm run test:unit` y `npm test` contra `reservas_prueba`, sin omitidas (exige `DATABASE_URL` y `DATABASE_URL_PRUEBA`). Frontend: `npm run lint`, `npm run build`, `verificar:paleta`, `verificar:contraste` y `verificar:temas`.

**Guiones** (Chromium, contra `reservas_prueba`):

| Guion | Tramo | Contenido |
|---|---|---|
| G1 | T3 | Con el servidor **anterior a T2**: rótulos en turnos, "Mis reservas", reserva de invitado, grilla, lista de canchas, historial y turno manual; botones sin repetir y en orden; filtrar sin pedidos nuevos; desactivar la única cancha de un deporte elegido, cambiar la fecha y ver "Todos los Deportes"; negocio sin canchas; alta y edición con el selector; guardar sin cambios no envía el `PATCH` |
| G2 | T2 | Antes de migrar: cargar los cuatro deportes, activas e inactivas, con horarios y reservas, y guardar conteos y un resumen de cada tabla. Migrar y comparar. Migraciones desde cero y `migrate diff` sin diferencias. En una base temporal: fallo provocado en la última sentencia para comprobar la atomicidad (D6), y reversa con `psql`, detenida con `fútbol 8` y completa sin ella |
| G3 | T2 | Repetir los puntos principales de G1 con el servidor nuevo y sin tocar el frontend |
| G4 | T4 | Alta con sugerencia, con deporte libre, vacía, con solo espacios y con `fútbol/8`; deporte conservado tras crear; edición de "Hockey"; "PADEL" sobre "Pádel" sin `PATCH`; campo borrado |
| G5 | T4 | Solo con teclado: flechas, Enter, Escape y Tab en el alta y en "Editar Cancha"; árbol de accesibilidad con la lista abierta y cerrada |
| G6 | T4 | Cinco temas a 360 y 1280 px, y ventana de 360x640: alto de las opciones, todas alcanzables en ambos formularios, sin desplazamiento horizontal; toque emulado; deporte de 40 caracteres en todas las pantallas |

Quedan para el usuario: teléfono real con teclado virtual, Firefox y lector de pantalla.

## Matriz de amenazas

No aplica: el cambio no toca enrutamiento, comandos, subprocesos, automatización de VCS, clasificación de ejecutables ni integración de procesos. La reversa la ejecuta una persona. El texto libre se valida con una lista de caracteres permitidos, se consulta con parámetros de Prisma y React lo escapa al mostrarlo.

## Migración y reversa

**Aplicación de T2 en desarrollo**: detener el backend (el cliente anterior espera el enum, y con el proceso abierto `prisma generate` puede dar `EPERM`), respaldar con `pg_dump` fuera del repositorio, `prisma migrate deploy`, `prisma generate` y arrancar. Sin respaldo no se aplica.

**Reversa**, en orden inverso al de aplicación:

1. **T4**: `git revert`. Vuelve el selector. Con canchas de deporte libre rige el límite descrito en D9.
2. **T2**: respaldo, consulta de deportes libres, detener el backend, `git revert`, script de D7 y `prisma generate`. El archivo de reversa se copia antes de revertir, porque el `git revert` lo borra. Si hay deportes libres se detiene: el usuario decide el valor de cada cancha o restaura el respaldo previo.
3. **T3** y **T1**: `git revert`, sin datos. T3 tolera ambos formatos, así que T2 se puede revertir sin tocarlo.

## Riesgos

| Riesgo | Mitigación |
|---|---|
| T2 supera 400 líneas | Consulta previa; no se divide (D9) |
| Fixtures olvidados que `tsc` no detecta | Búsqueda final y suite con base completa (D8) |
| Las copias del módulo se desvían | Prueba de igualdad en la integración continua (D10) |
| `prisma migrate dev` propone borrar el `CHECK` o recrear la columna | SQL a mano, comentario en el esquema y skill actualizado |
| Una letra poco común que JavaScript y PostgreSQL pasan a minúsculas de forma distinta daría 500 | Muy improbable; se acepta |
| El teclado virtual tapa la lista en un teléfono | `scrollIntoView`; prueba en teléfono real |
| Canchas parecidas que generan botones distintos (`fútbol-8`, "f8") | Límite aceptado; se corrige editando la cancha |

## Observaciones sobre las specs

Ninguna es inviable ni contradictoria. No se editaron. Interpretaciones adoptadas:

1. **CAN-023, "primera letra en mayúscula"**: se toma como el primer carácter. Un deporte que empieza con un número (`3x3 básquet`) se muestra igual, y no "3X3 básquet".
2. **CAN-012, "con mayúsculas"**: se cumple por completo en una base con configuración regional UTF-8. Con `C`, el `CHECK` cubre el español pero no otros alfabetos (D5).
3. **CAN-014, faltante del deporte**: con el campo vacío lo informa el aviso nativo del navegador; con solo espacios, el del formulario.

La propuesta sí queda superada en tres puntos: el orden de los tramos (D9); la reversa por tramo, que decía que T3 solo se revierte junto con T2; y el lugar de la reversa, que pasa de la cabecera de `migration.sql` a un archivo propio al que esa cabecera apunta (D7).

## Sin verificar

| Tema | Cómo se comprueba |
|---|---|
| Prisma 5.22 envía `migration.sql` en una transacción implícita | G2; Context7 no indexa 5.22 según la bitácora |
| Zod 4: `.superRefine` tras `.transform` y dentro de `.partial()` | Comprobado por el orquestador el 2026-12-23 con Zod 4.6.7 en un guion fuera del repositorio; lo fijan las pruebas de T1 y T2 |
| Configuración regional de cada base (`datctype` de `pg_database`) | Se registra en G2; D5 funciona con cualquiera |
| `SET LOCAL search_path` dentro de una transacción de Prisma | Primera ejecución de D8 |
| `preventDefault` de Escape evita el cierre de un `<dialog>` | Al pasar la ventana a `VentanaDialogo`; hoy no hace falta |
| Navegadores que enfocan con Tab una zona desplazable | G5; `tabIndex={-1}` lo evita en cualquier caso |

## Preguntas abiertas

Ninguna bloquea. Pendiente del usuario, antes de T2: aceptar que supere las 400 líneas.
