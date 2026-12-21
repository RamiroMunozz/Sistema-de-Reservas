# Diseño: sistema-de-temas (N.º 17)

Fecha: 2026-12-21. Base: `desarrollo` en `ac3a19b`. Insumos: `proposal.md`, `exploration.md`, `muestra-temas.html`, las delta specs (`specs/administracion`, `specs/reservas`) y el código real de `frontend/`. Espejo en Engram: `sdd/sistema-de-temas/design`.

## Enfoque técnico

Tokens semánticos por tema (enfoque A de la exploración):

1. Cada tema es un bloque `[data-theme="<id>"]` de `frontend/src/index.css` con variables `--tema-*` y su `color-scheme`. `:root` comparte el bloque de "Oscuro", así que sin atributo también rige "Oscuro".
2. Un único bloque `@theme inline` traduce los nombres de Tailwind a esas variables (`--color-fondo: var(--tema-fondo)`). Las utilidades (`bg-fondo`, `text-texto-suave`, `border-borde-fuerte`, etc.) quedan con `var(--tema-*)` adentro y cambian de valor al cambiar `data-theme` en `<html>`, sin recompilar ni volver a renderizar.
3. Un script en línea del `<head>` de `index.html` fija `data-theme` antes del primer pintado. Un proveedor de React (`TemaProvider`) lee ese atributo como estado inicial, y el selector "Tema" (en la barra y en el menú) lo cambia y lo guarda en `localStorage`.
4. La migración va primero (T1 a T4) con valores provisionales que copian la paleta actual: cada tramo reemplaza clases de paleta por tokens sin cambiar la paleta visible. Después vienen las cinco paletas (T5a), el selector (T5b) y el estilo de estados, radios y tarjeta (T6).
5. Los tres mapas de estado repetidos y los colores de insignias, avisos e iconos pasan a un único módulo (`utils/estilosEstado.ts`). Así el estilo de T6 cambia un archivo y algunas llamadas, no cada pantalla.

Requisitos que implementa: ADM-059, ADM-060, ADM-013, ADM-034, ADM-042, ADM-056 y ADM-057 (delta de `administracion`) y RES-021 (delta de `reservas`). Restricciones que respeta sin modificarlas: ADM-012, ADM-025, ADM-040, ADM-044, ADM-048 a ADM-051, ADM-058, ADM-009 y NEG-029.

## Verificaciones hechas en esta fase

| Punto | Resultado | Fuente |
|---|---|---|
| Versión de Tailwind | 4.3.3 | `frontend/node_modules/tailwindcss/package.json` |
| `@theme inline` existe en 4.3.3 | Verificado: el analizador de opciones de `@theme` acepta `reference`, `inline`, `default`, `static` y `prefix(...)` | `frontend/node_modules/tailwindcss/dist/lib.mjs`, línea 32 (función que devuelve las banderas de opción) |
| `rounded-*` usa el espacio `--radius` | Verificado: `themeKeys:["--radius"]`; los valores por defecto son `--radius-lg: 0.5rem`, `--radius-xl: 0.75rem`, `--radius-2xl: 1rem` | `lib.mjs` línea 12; `node_modules/tailwindcss/theme.css` líneas 397 a 404 |
| Valores oklch de la paleta actual (para los valores provisionales) | Copiados de `theme.css` | `node_modules/tailwindcss/theme.css` |
| `--color-*: initial` borra la paleta por defecto | Sin verificar en el código: se confirma en el build de T5a (una clase `bg-slate-900` de prueba no debe generar CSS) | — |
| Modificadores de opacidad sobre un token `inline` (`bg-error/10` emite `color-mix(... var(--tema-error) 10%, transparent)`) | Sin verificar: se confirma en el build de T1 inspeccionando el CSS generado | — |
| `::backdrop` hereda variables del `<dialog>` | Sin verificar en navegador; mitigado con un valor de respaldo dentro del `var()` (D11) | — |
| Context7 | No disponible para esta fase; ningún punto queda sujeto solo a Context7 | — |

## Decisiones de arquitectura

### D1. Variables por tema y `@theme inline`

**Elección:** paleta en CSS plano (`[data-theme] { --tema-*: ... }`) y un solo `@theme inline { --color-<token>: var(--tema-<token>); }`.
**Alternativas descartadas:** (a) `@theme { --color-fondo: #17181a }` y redefinir `--color-fondo` en cada `[data-theme]`: funciona, pero duplica el valor por defecto en dos lugares y Tailwind solo emite en `:root` los valores usados. (b) Sobrescribir la paleta de Tailwind (`--color-slate-900`) por tema: sin semántica, y `slate-950` y `text-white` cumplen varios roles (exploración). (c) Variantes `dark:`: no escalan a cinco temas.
**Motivo:** con `inline`, la utilidad lleva `var(--tema-x)` y resuelve en el elemento, así que el valor sale siempre del `data-theme` de `<html>`. La paleta queda en un solo lugar por tema, legible por el script de contraste (D13).

### D2. Lista de tokens

Colores (nombre de Tailwind → variable):

| Token | Uso |
|---|---|
| `fondo` | Fondo de la página y paneles hundidos dentro de una tarjeta (pozos, celdas atenuadas) |
| `superficie` | Tarjetas, barra, ventanas, tablas, botón secundario |
| `superficie-alta` | Paso del puntero sobre filas y opciones, tarjeta ocupada de la grilla (T6), separación dentro de una superficie |
| `campo` | Fondo de campos, `select`, `textarea` y campo de fecha |
| `borde` | Bordes decorativos: tarjetas, tablas, separadores, líneas de la cuadrícula de los gráficos |
| `borde-fuerte` | Bordes que delimitan controles (campos, `select`, botones secundarios y destructivos); eje cero de los gráficos |
| `texto-fuerte` | Títulos, montos destacados, texto al pasar el puntero (antes `text-white`) |
| `texto` | Texto normal |
| `texto-suave` | Texto secundario (rótulos, detalles) |
| `texto-tenue` | Ayudas, horas de la grilla, marcadores de posición; cumple 4,5:1 igual que los demás |
| `acento` | Fondo del botón primario, pestaña, filtro y modo seleccionados, anillo de foco, borde de campo con foco |
| `acento-hover` | Fondo del botón primario al pasar el puntero |
| `acento-texto` | Texto e iconos de acento (enlaces, marca de la barra, icono del calendario) |
| `sobre-acento` | Texto sobre cualquier fondo lleno de color: acento, acento-hover, error (confirmación destructiva) y bloqueo (modo activo) |
| `exito`, `aviso`, `error`, `info`, `bloqueo`, `devuelto`, `neutro` | Colores de estado: texto, línea de estado, borde de avisos y series de gráficos |
| `velo` | Fondo detrás de las ventanas modales (con alfa) |

Radios (iguales en los cinco temas, en `@theme` normal): `--radius-control` (botones, campos, chips) y `--radius-panel` (tarjetas, paneles, ventanas).

**Alternativas descartadas:** un token por cada tono actual (`error-texto`, `error-fondo`, etc.): duplica nombres que en las paletas finales tienen el mismo valor; las variantes translúcidas se expresan con modificadores (`bg-error/10`).
**Motivo:** cubre los roles que el código ya usa (ver el mapa de clases) con 23 colores. `acento-texto` y `acento` tienen el mismo valor en las cinco paletas finales, pero se conservan separados porque en los valores provisionales difieren (`emerald-400` y `emerald-500`) y así T1 a T4 no cambian la paleta visible. `neutro` toma el valor de `texto-suave` en cada tema, pero se nombra aparte porque es un color de estado.

### D3. Cinco paletas

Valores de partida: `muestra-temas.html`. Ningún valor de la muestra necesitó ajuste según el cálculo estimado (ver D4); se agregan los tokens que la muestra no define (`superficie-alta`, `campo`, `borde-fuerte`, `texto-fuerte`, `texto-tenue`, `acento-hover`, `info`, `devuelto`, `neutro` y `velo`). Esquema: Claro y Lino `light`; Oscuro, Bosque suave y Cacao `dark`.

| Token | Oscuro | Claro | Lino | Bosque suave | Cacao |
|---|---|---|---|---|---|
| `fondo` | `#17181a` | `#f6f7f8` | `#ede6d9` | `#26302c` | `#342e2a` |
| `superficie` | `#202225` | `#ffffff` | `#f7f2e8` | `#2e3a35` | `#3e3732` |
| `superficie-alta` | `#2a2c30` | `#eef0f2` | `#efe7d8` | `#36443e` | `#48403a` |
| `campo` | `#17181a` | `#ffffff` | `#fdfbf6` | `#222b27` | `#362f2b` |
| `borde` | `#34373b` | `#dfe2e6` | `#e0d6c4` | `#414f49` | `#524a43` |
| `borde-fuerte` | `#70757c` | `#838a93` | `#877d6a` | `#7f8f87` | `#988c80` |
| `texto-fuerte` | `#f3f4f5` | `#111418` | `#2a251f` | `#f1f4f1` | `#f7f2eb` |
| `texto` | `#e7e8ea` | `#1d2024` | `#38322a` | `#e6ebe6` | `#efe8df` |
| `texto-suave` | `#9ea3aa` | `#5b626b` | `#6b6255` | `#a9b6ae` | `#bdb1a4` |
| `texto-tenue` | `#8f949b` | `#646b74` | `#6e6558` | `#a3b0a8` | `#b8ac9f` |
| `acento` | `#8dbba9` | `#24594a` | `#5d6b4f` | `#c9d5c4` | `#d9c7ae` |
| `acento-hover` | `#a3c9ba` | `#1c4a3d` | `#4e5a42` | `#dae3d6` | `#e6d8c3` |
| `acento-texto` | `#8dbba9` | `#24594a` | `#5d6b4f` | `#c9d5c4` | `#d9c7ae` |
| `sobre-acento` | `#12211c` | `#ffffff` | `#fbf8f1` | `#1f2925` | `#2c2622` |
| `exito` | `#8dbba9` | `#24594a` | `#4c6144` | `#a9ccae` | `#b3c7a5` |
| `aviso` | `#cdb277` | `#7a5a14` | `#825c1f` | `#dcc48e` | `#dfc28a` |
| `error` | `#d9928e` | `#963a36` | `#91473b` | `#e0a89f` | `#e2a596` |
| `info` | `#93aecb` | `#305b82` | `#3f5f7d` | `#a3bfd9` | `#a9bfd6` |
| `bloqueo` | `#a3abbd` | `#4d5566` | `#565d70` | `#b4bed3` | `#bcc0d0` |
| `devuelto` | `#c99aae` | `#8a4560` | `#8a4a62` | `#d4a9bb` | `#d8a7b4` |
| `neutro` | `#9ea3aa` | `#5b626b` | `#6b6255` | `#a9b6ae` | `#bdb1a4` |
| `velo` | `rgb(0 0 0 / 0.6)` | `rgb(17 20 24 / 0.4)` | `rgb(56 50 42 / 0.4)` | `rgb(0 0 0 / 0.55)` | `rgb(0 0 0 / 0.55)` |

Valores provisionales de T1 a T4 (solo el bloque de `:root` y `oscuro`, copiados de `theme.css` de Tailwind 4.3.3): `fondo` y `campo` slate-950 `oklch(12.9% 0.042 264.695)`, `superficie` slate-900 `oklch(20.8% 0.042 265.755)`, `superficie-alta` y `borde` slate-800 `oklch(27.9% 0.041 260.031)`, `borde-fuerte` slate-700 `oklch(37.2% 0.044 257.287)`, `texto-fuerte` `#fff`, `texto` slate-200 `oklch(92.9% 0.013 255.508)`, `texto-suave` y `neutro` slate-400 `oklch(70.4% 0.04 256.788)`, `texto-tenue` slate-500 `oklch(55.4% 0.046 257.417)`, `acento` emerald-500 `oklch(69.6% 0.17 162.48)`, `acento-hover`, `acento-texto` y `exito` emerald-400 `oklch(76.5% 0.177 163.223)`, `sobre-acento` slate-950, `aviso` amber-400 `oklch(82.8% 0.189 84.429)`, `error` red-400 `oklch(70.4% 0.191 22.216)`, `info` sky-400 `oklch(74.6% 0.16 232.661)`, `bloqueo` violet-400 `oklch(70.2% 0.183 293.541)`, `devuelto` rose-400 `oklch(71.2% 0.194 13.428)`, `velo` `rgb(0 0 0 / 0.7)`. Radios provisionales: `--radius-control: 0.5rem` y `--radius-panel: 0.75rem`.

Deriva tolerada en T1 a T4 (aceptada a cambio de no duplicar tokens): dentro de una misma familia se unifica en un tono (por ejemplo `text-slate-300` y `text-slate-200` pasan a `texto`; `bg-red-500/10` pasa a `bg-error/10`, sobre red-400), los botones con `rounded-xl` pasan a 8 px y las tarjetas con `rounded-2xl` a 12 px. Ninguna deriva cambia una medida fijada por spec.

### D4. Contraste: pares declarados y cálculo

Fórmula (WCAG 2.x): cada canal `c = v/255` se linealiza (`c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4`), luminancia `L = 0.2126 R + 0.7152 G + 0.0722 B`, relación `(Lclara + 0.05) / (Loscura + 0.05)`.

Pares declarados por tema (los evalúa `frontend/scripts/contraste.mjs`, D13):

- **Texto normal, 4,5:1:** `texto-fuerte`, `texto`, `texto-suave` y `texto-tenue` sobre `fondo`, `superficie` y `superficie-alta`; `texto` y `texto-tenue` sobre `campo`; `acento-texto` sobre `fondo`, `superficie` y `superficie-alta`; `sobre-acento` sobre `acento`, `acento-hover`, `error` y `bloqueo`; `exito`, `aviso`, `error`, `info`, `bloqueo`, `devuelto` y `neutro` sobre `fondo`, `superficie` y `superficie-alta` (palabra de estado, chip de la tarjeta y avisos).
- **Gráficos y bordes de controles, 3:1:** `borde-fuerte` sobre `superficie`, `fondo`, `campo` y `superficie-alta`; `acento` (anillo de foco, borde con foco) sobre `superficie`, `fondo` y `campo`; los colores de estado como relleno o línea quedan cubiertos por los pares de 4,5:1.
- **Excluidos:** `borde` (decorativo, ADM-060), `velo` y controles deshabilitados (ADM-059).

Valores estimados a mano (linealización interpolada en pasos de 16; error de ±0,1), **sin medir con el script**. El script de T5a es la verificación real; un par que falle se ajusta con el cambio mínimo de luminosidad y se anota en `apply-progress.md` como desvío respecto de esta tabla.

| Par | Oscuro | Claro | Lino | Bosque suave | Cacao |
|---|---|---|---|---|---|
| `texto-suave` / `superficie` | 6,3 | 6,2 | 5,4 | 5,6 | 5,6 |
| `texto-suave` / `fondo` | 7,0 | 5,8 | 4,8 | 6,5 | 6,4 |
| `texto-tenue` / `superficie-alta` | 4,6 | 4,7 | 4,7 | 4,55 | 4,56 |
| `texto-tenue` / `fondo` | 5,8 | 5,0 | 4,6 | 6,0 | 6,0 |
| `sobre-acento` / `acento` | 7,8 | 8,1 | 5,4 | 9,8 | 9,0 |
| `acento-texto` / `superficie` | 7,4 | 8,1 | 5,1 | 7,8 | 7,1 |
| `acento-texto` / `superficie-alta` | 6,5 | 7,1 | 4,6 | 6,7 | 6,1 |
| `sobre-acento` / `error` | 6,7 | 7,1 | 6,3 | 7,3 | 7,1 |
| `sobre-acento` / `bloqueo` | 7,2 | 7,5 | 6,2 | 8,0 | 8,2 |
| `exito` / `superficie` | 7,4 | 8,1 | 6,1 | 6,7 | 6,5 |
| `aviso` / `superficie` | 7,7 | 6,4 | 5,4 | 7,0 | 6,8 |
| `aviso` / `superficie-alta` | 6,8 | 5,6 | 4,9 | 6,0 | 5,9 |
| `error` / `superficie` | 6,4 | 7,1 | 5,9 | 5,8 | 5,6 |
| `error` / `superficie-alta` | 5,6 | 6,2 | 5,4 | 5,0 | 4,9 |
| `info` / `superficie` | 6,9 | 7,1 | 6,0 | 6,2 | 6,2 |
| `bloqueo` / `superficie` | 6,9 | 7,5 | 5,9 | 6,4 | 6,4 |
| `devuelto` / `superficie` | 6,6 | 6,7 | 5,8 | 5,8 | 5,6 |
| `devuelto` / `superficie-alta` | 5,8 | 5,9 | 5,2 | 5,0 | 4,9 |
| `borde-fuerte` / `superficie` | 3,4 | 3,5 | 3,6 | 3,5 | 3,6 |
| `borde-fuerte` / `fondo` | 3,8 | 3,25 | 3,3 | 4,0 | 4,1 |
| `borde-fuerte` / `campo` | 3,8 | 3,5 | 3,9 | 4,3 | 4,0 |
| `borde-fuerte` / `superficie-alta` | 3,0 | 3,05 | 3,3 | 3,0 | 3,1 |

Pares con margen chico (a vigilar en el script): `borde-fuerte` sobre `superficie-alta` en Oscuro, Claro y Bosque suave (3,0 a 3,05), `texto-tenue` en los cinco (de 4,55 a 4,7), y en Lino `acento-texto` y `texto-tenue` sobre `fondo` (4,6). Si fallan, se oscurece (temas claros) o aclara (temas oscuros) el valor de un paso de 4 a 8 en cada canal.

Contraste de la línea de estado y de los gráficos (ADM-042 y ADM-059, 3:1): todos los colores de estado superan 4,5:1 sobre `superficie`, así que cumplen también como relleno y línea.

### D5. Arranque sin parpadeo

**Elección:** script en línea, síncrono, al principio del `<head>` de `frontend/index.html`, y `data-theme="oscuro"` fijo en `<html>` como valor inicial:

```html
<html lang="es" data-theme="oscuro">
  <head>
    <meta charset="UTF-8" />
    <script>
      // Copia de TEMAS y CLAVE_TEMA de src/utils/tema.ts (ADM-059): mantener iguales.
      (function () {
        var temas = ["oscuro", "claro", "lino", "bosque-suave", "cacao"];
        var tema = "oscuro";
        try {
          var guardado = window.localStorage.getItem("tema");
          if (temas.indexOf(guardado) !== -1) tema = guardado;
        } catch (e) {
          // Almacenamiento bloqueado: queda "Oscuro", sin error visible.
        }
        document.documentElement.setAttribute("data-theme", tema);
      })();
    </script>
    ...
```

Además, en `index.css` (capa `base`): `html { background-color: var(--tema-fondo); color: var(--tema-texto); }`, para que el lienzo tenga el fondo del tema antes de que React monte `#root` (hoy el lienzo es blanco hasta el primer render).

**Alternativas descartadas:** fijar el tema en un efecto de React (pinta primero el tema por defecto); seguir `prefers-color-scheme` (excluido por ADM-059); una cookie leída por el servidor (no hay renderizado en el servidor).
**Motivo:** en el build, la hoja de estilos es bloqueante y el atributo ya está puesto cuando llega el primer pintado. En `vite dev` el CSS se inyecta por JS y puede verse un destello: por eso el guion G1 se corre sobre `vite build` y `vite preview`. La clave `tema` sigue la convención de `ultimoNegocio` (sin prefijo, camelCase). Cerrar sesión no la borra: `api/sesion.ts` solo borra `token`, `refreshToken` y `user`.

**CSP:** el script en línea requiere `'unsafe-inline'` o un hash si en `despliegue` (N.º 24) se agrega una CSP; se anota allí.

### D6. Regla pura, proveedor y selector

Archivos nuevos, con la misma separación que `NegocioContext` (definición, gancho y proveedor en archivos distintos por `react-refresh/only-export-components`):

```ts
// frontend/src/utils/tema.ts
export type IdTema = "oscuro" | "claro" | "lino" | "bosque-suave" | "cacao";
export interface Tema { id: IdTema; nombre: string }
/** Orden del selector (ADM-056); copia de los identificadores en index.html. */
export const TEMAS: readonly Tema[] = [
  { id: "oscuro", nombre: "Oscuro" },
  { id: "claro", nombre: "Claro" },
  { id: "lino", nombre: "Lino" },
  { id: "bosque-suave", nombre: "Bosque suave" },
  { id: "cacao", nombre: "Cacao" },
];
export const TEMA_POR_DEFECTO: IdTema = "oscuro";
export const CLAVE_TEMA = "tema";
export const esTema = (valor: unknown): valor is IdTema =>
  TEMAS.some((tema) => tema.id === valor);
/** El tema que fijó el script del `<head>`; ante cualquier otro valor, el de respaldo. */
export const temaDelDocumento = (): IdTema => {
  const valor = document.documentElement.dataset.theme;
  return esTema(valor) ? valor : TEMA_POR_DEFECTO;
};
export const aplicarTema = (id: IdTema): void => {
  document.documentElement.dataset.theme = id;
};
/** Sin almacenamiento, el tema se aplica igual mientras la página esté abierta (ADM-059). */
export const guardarTema = (id: IdTema): void => {
  try {
    localStorage.setItem(CLAVE_TEMA, id);
  } catch {
    // Sin almacenamiento no se recuerda la elección.
  }
};
```

```ts
// frontend/src/context/temaContextDef.ts
export interface TemaContextType {
  tema: IdTema;
  cambiarTema: (id: IdTema) => void;
}
export const TemaContext = createContext<TemaContextType | undefined>(undefined);

// frontend/src/context/useTema.ts: lanza si se usa fuera del proveedor (como useNegocio).

// frontend/src/context/TemaContext.tsx
export const TemaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Inicializador perezoso: sin efecto ni setState en el cuerpo de un efecto.
  const [tema, setTema] = useState<IdTema>(temaDelDocumento);
  const cambiarTema = useCallback((id: IdTema) => {
    aplicarTema(id); // en el manejador del evento, antes del render
    guardarTema(id);
    setTema(id);
  }, []);
  return <TemaContext.Provider value={{ tema, cambiarTema }}>{children}</TemaContext.Provider>;
};
```

`TemaProvider` envuelve todo en `App.tsx` (por fuera de `AuthProvider`): el tema no depende de la sesión ni del rol.

**Alternativas descartadas:** estado local en el selector (las dos instancias, barra y menú, quedarían desincronizadas al cambiar el ancho); `useSyncExternalStore` sobre el atributo con un `MutationObserver` (más código sin beneficio, porque el único escritor es `cambiarTema`); escuchar el evento `storage` para sincronizar otras pestañas (supuesto 4: no se sincroniza).
**Motivo:** sigue el patrón del proyecto, no usa efectos (regla de hooks del proyecto y ADM-056) y es seguro con el doble montaje de StrictMode (el inicializador solo lee).

**Selector** (`frontend/src/components/SelectorTema.tsx`):

```tsx
export const SelectorTema: React.FC<{ enMenu: boolean }> = ({ enMenu }) => {
  const { tema, cambiarTema } = useTema();
  const id = useId();
  return (
    <div className={enMenu ? "flex min-h-11 items-center justify-between gap-3 px-3" : "flex items-center gap-2"}>
      <label htmlFor={id} className="text-sm font-medium text-texto-suave">Tema</label>
      <select
        id={id}
        value={tema}
        onChange={(evento) => {
          if (esTema(evento.target.value)) cambiarTema(evento.target.value);
        }}
        // Con el panel cerrado, el `Esc` del selector no llega al modo "Bloquear turnos" (ADM-056).
        onKeyDown={(evento) => {
          if (evento.key === "Escape") evento.stopPropagation();
        }}
        className={`${enMenu ? "min-h-11" : "min-h-9"} rounded-control border border-borde-fuerte bg-campo px-2 text-sm text-texto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acento`}
      >
        {TEMAS.map((opcion) => (
          <option key={opcion.id} value={opcion.id}>{opcion.nombre}</option>
        ))}
      </select>
    </div>
  );
};
```

El selector es una opción más de la barra: `opcionesDeNavegacion` agrega `"tema"` como último elemento para los cuatro casos (visitante, `JUGADOR`, `DUENO` y `SUPER_ADMIN`), y `renderizarOpcion` de `Navbar.tsx` gana el caso `"tema"`. Así el orden de ADM-057 ("siempre el último") sale de la misma lista que ya recorren la barra y el menú. Cambiar el valor no cambia de ruta ni toca `abiertoEn`, así que el panel sigue abierto y el foco queda en el `select` (ADM-056). El `pointerdown` sobre el `select` ocurre dentro del panel y no lo cierra. El foco inicial del panel sigue yendo al primer `a[href], button`, que nunca es el selector.

### D7. `Esc` del menú y de la lista del `select` (ADM-056 y ADM-058)

Orden de los manejadores para un `keydown` de `Esc`:

1. Menú abierto: el manejador del menú está en fase de captura sobre `document` (`Navbar.tsx:46-52`) y llama a `stopPropagation()`. Cierra el panel y devuelve el foco al botón, aunque el foco estuviera en el selector. El evento no llega al `select` ni al modo "Bloquear turnos". Sin cambios de código.
2. Lista del `select` desplegada: en Chromium y en Windows la lista nativa consume el `Esc` y la página no recibe el `keydown`. Solo se cierra la lista y el panel sigue abierto, lo que ADM-056 admite ("PUEDE cerrar solo la lista"). En un navegador que sí entregue el evento a la página se aplica el punto 1. Ambos comportamientos cumplen la spec; el guion G2 registra cuál ocurre en Chromium.
3. Menú cerrado y foco en el selector de la barra en línea: el `onKeyDown` del `select` llama a `stopPropagation()`. React 19 escucha en la raíz (`#root`), así que la propagación se corta antes de llegar al `document` en fase de burbuja, donde escucha el modo "Bloquear turnos" (`AdminDashboard.tsx:473`). La selección y el modo quedan intactos (escenario nuevo de ADM-056).

**Alternativa descartada:** que el manejador del modo ignore los eventos cuyo `target` sea un `select`: acopla `AdminDashboard` a un detalle de la barra y cambia el comportamiento del modo con otros `select` de la página (ADM-058: "el comportamiento del modo sin el menú NO DEBE cambiar").

### D8. Barra en línea con el selector: segunda línea por encima de `md`

Estimación a 768 px con `DUENO` y `text-sm` (anchos de texto aproximados): "Turnos Disponibles" 155 px, "Mis Reservas" 112 px, "Panel Canchero" 153 px, nombre 97 px (`max-w-20` más borde y relleno), cerrar sesión 30 px, separaciones 64 px: 611 px. El área útil es 720 px (768 menos `sm:px-6`); hoy le quedan unos 97 px al nombre. El selector suma unos 168 px (rótulo, `select` del ancho de "Bosque suave" y separación) y no entra en una sola línea.

**Elección:** el contenedor en línea pasa a `hidden md:flex min-w-0 flex-wrap items-center justify-end gap-x-4 gap-y-1 py-2`, y el nombre gana un ancho mínimo (`min-w-24`). Si no entra todo en una línea, las últimas opciones (el selector, y si hace falta "Cerrar sesión") bajan a una segunda línea de la barra, alineadas a la derecha y en el mismo orden. Desde unos 900 px, todo entra en una línea. La delta de ADM-056 se ajustó para admitirlo.
**Alternativas descartadas:** (a) mover el corte de la barra en línea de `md` a `lg`: obliga a modificar ADM-009, ADM-056, ADM-057 y ADM-058 y cambia la navegación entre 768 y 1023 px. (b) Un selector solo con icono y `aria-label`: rompe el rótulo visible "Tema" que exige ADM-056. (c) Achicar tipografía o separaciones: fuera del límite del cambio de estilo. (d) Un corte distinto por rol: dos consultas de medios y clases por rol, poco claro.
**Motivo:** cumple "sin desborde y todas las opciones visibles" con el menor cambio. El guion G5 mide 768 px con dueño y nombre largo, y 1024 px con una sola línea.

### D9. Módulo único de estilos de estado

`frontend/src/utils/estilosEstado.ts` (nuevo en T1, completo en T2, T3a y T4):

```ts
export type TonoEstado = "exito" | "aviso" | "error" | "info" | "bloqueo" | "devuelto" | "neutro";

/** ADM-013: aviso, éxito, error y neutro; el bloqueo solo aparece en la grilla. */
export const TONO_ESTADO_RESERVA: Record<EstadoAgenda, TonoEstado> = {
  PENDING: "aviso", CONFIRMED: "exito", CANCELLED: "error",
  COMPLETED: "neutro", EXPIRED: "neutro", BLOCKED: "bloqueo",
};
/** ADM-060: seña del historial. */
export const TONO_SENA: Record<EstadoSenaPanel, TonoEstado> = {
  PENDING: "aviso", PAID: "exito", COBRADO_EN_LUGAR: "exito", REFUNDED: "devuelto",
};
/** ADM-060: chip de cobro y resumen del detalle. */
export const TONO_RESUMEN_COBRO: Record<TonoResumenCobro, TonoEstado> = {
  pendiente: "aviso", saldo: "info", pagada: "exito",
};
export const TONO_INVITADO: TonoEstado = "neutro";

/** Color de una insignia; la tipografía la pone quien la usa. */
export const clasesInsignia = (tono: TonoEstado): string => INSIGNIA[tono];
/** Caja de aviso (errores, confirmaciones). */
export const clasesAviso = (tono: TonoEstado): string => AVISO[tono];
/** Recuadro del icono de una tarjeta de estadística. */
export const clasesIcono = (tono: TonoEstado): string => ICONO[tono];
```

Los mapas `INSIGNIA`, `AVISO` e `ICONO` usan clases completas (Tailwind solo detecta literales):

| Mapa | Hasta T6 (paleta actual) | Desde T6 (estilo sobrio) |
|---|---|---|
| `INSIGNIA` | `border bg-<tono>/20 text-<tono> border-<tono>/30` | `border-l-2 border-<tono> bg-transparent pl-1.5 text-<tono>` |
| `AVISO` | `border bg-<tono>/10 border-<tono>/30 text-<tono>` | `border bg-superficie border-<tono> text-<tono>` |
| `ICONO` | `border bg-<tono>/20 text-<tono> border-<tono>/30` | `border border-borde bg-transparent text-<tono>` |

Quienes los usan:

- `ETIQUETAS_*` de cada página se quedan donde están: los textos difieren ("Pendiente" en el panel, "Pendiente de pago" en la página del invitado) y no cambian.
- `CLASES_ESTADO` y `CLASES_SENA` de `AdminDashboard.tsx` se reemplazan por los tonos del módulo, igual que `ESTILOS_ESTADO` de `MyBookingsPage.tsx` y de `ReservaInvitadoPage.tsx`, `CLASES_RESUMEN_COBRO` de `cobroPanel.ts` y los `colorIcono` de las tarjetas de estadística.
- `TarjetaEstadistica` cambia su propiedad `colorIcono: string` por `tono: TonoEstado`.
- La insignia "Invitado" (`EtiquetaInvitado`, `TarjetaReservaGrilla` y `DetalleReserva`) usa `TONO_INVITADO`.

En T6, las llamadas quitan además `rounded-full` y el relleno horizontal derecho, porque una línea izquierda con radio se dibuja curva.

**Motivo:** reúne en un archivo los tres mapas repetidos (proposal) y deja el estilo de T6 en un solo lugar. Es un módulo puro: no importa React y sigue la convención de `utils/` para reglas puras.

### D10. Migración por rol: mapa de clase actual a token

Regla general: se decide por el **rol del elemento**, no por la clase. Se escriben clases completas. Los modificadores de opacidad sobre tokens están permitidos (`bg-acento/10`, `bg-fondo/60`).

| Clase actual | Rol | Token |
|---|---|---|
| `bg-slate-950` (raíz de `App.tsx`, contenedores de página) | Página | `bg-fondo` |
| `bg-slate-950` en `input`, `select`, `textarea`, `CampoFecha` | Campo | `bg-campo` |
| `bg-slate-950` y `/60`, `/80` dentro de una tarjeta (pozos, celdas "En curso" y "Fuera de horario", tarjeta `COMPLETED`, rótulo "Activo") | Hundido | `bg-fondo` (con el mismo modificador) |
| `bg-slate-950` en botones secundarios (`AdminDashboard.tsx:1292`, `:1309`) | Botón secundario | `bg-superficie` |
| `text-slate-950` sobre `bg-emerald-*`, `bg-sky-500`, `bg-violet-500` | Texto sobre color | `text-sobre-acento` |
| `bg-slate-900` | Tarjeta, barra, ventana, tabla | `bg-superficie` |
| `bg-slate-800`, `hover:bg-slate-800`, `hover:bg-slate-700` | Paso del puntero, separación | `bg-superficie-alta`, `hover:bg-superficie-alta` |
| `border-slate-800`, `divide-slate-800` en tarjetas, tablas, separadores y la barra | Borde decorativo | `border-borde`, `divide-borde` |
| `border-slate-800` y `border-slate-700` en campos, `select` y botones | Borde de control | `border-borde-fuerte` |
| `border-slate-700` en tarjetas y en la barra flotante | Borde decorativo | `border-borde` |
| `hover:border-slate-500` y `hover:border-slate-600` | Borde de control al pasar el puntero | `hover:border-texto-tenue` |
| `border-slate-900` (separadores de `BarraComposicion`) | Corte entre partes | `border-superficie` |
| `text-white` en títulos, montos y textos destacados | Texto fuerte | `text-texto-fuerte` |
| `hover:text-white`, `focus:text-white` en enlaces, botones neutros e iconos | Texto fuerte al pasar el puntero | `hover:text-texto-fuerte`, `focus:text-texto-fuerte` |
| `text-white` sobre `bg-emerald-600` (filtros seleccionados de `FiltroReservas` y `MyBookingsPage`) | Texto sobre acento | `text-sobre-acento` (y el fondo pasa a `bg-acento`) |
| `text-white` sobre `bg-rose-500` (`DetalleBloqueo.tsx:123`) y `hover:text-white` sobre `hover:bg-red-500` | Texto sobre error | `text-sobre-acento` en la confirmación; en los botones teñidos, ver los destructivos |
| `text-slate-100`, `text-slate-200`, `text-slate-300` | Texto normal | `text-texto` |
| `text-slate-400` | Secundario | `text-texto-suave` |
| `text-slate-500`, `text-slate-600`, `placeholder-slate-*` | Terciario | `text-texto-tenue`, `placeholder:text-texto-tenue` (corrige los contrastes que hoy fallan, desde T5a) |
| `fill-slate-400` (rótulos de ejes) | Texto de gráfico | `fill-texto-suave` |
| `stroke-slate-800` (cuadrícula) | Decorativo | `stroke-borde` |
| `stroke-slate-500` (eje cero) | Elemento gráfico | `stroke-borde-fuerte` |
| `stroke-white`, `fill-white` (columna resaltada) | Elemento gráfico | `stroke-texto-fuerte`, `fill-texto-fuerte` |
| `bg-emerald-500` con `hover:bg-emerald-400` o `hover:bg-emerald-600` (botón lleno) | Primario | `bg-acento hover:bg-acento-hover text-sobre-acento` |
| `bg-emerald-500 text-slate-950` en pestañas activas | Selección | `bg-acento text-sobre-acento` |
| `bg-sky-500` (botones "Pagar" de `BookingsPage.tsx:135` y `ReservaInvitadoPage.tsx:541`) | Primario | `bg-acento hover:bg-acento-hover text-sobre-acento` (cambio de rol: deja de haber dos colores de botón lleno) |
| `bg-violet-500` en el botón de confirmar de `BarraBloqueo.tsx:303` | Primario de la barra | `bg-acento hover:bg-acento-hover text-sobre-acento` |
| `bg-violet-500 border-violet-300` del modo activo (`AdminDashboard.tsx:1291`) | Selección del modo (ADM-048) | `bg-bloqueo border-texto-fuerte text-sobre-acento`, con la marca "Activo" (`bg-fondo text-texto-fuerte`) |
| Botón teñido de verde, celeste o violeta (`bg-x-500/10 hover:bg-x-500 text-x-400 border-x-500/30`) | Secundario | `bg-superficie border border-borde-fuerte text-texto hover:bg-superficie-alta` |
| Botón teñido de rojo o rosa | Destructivo | `border border-error text-error hover:bg-error/10` (sin relleno lleno al pasar el puntero) |
| `bg-rose-500 text-white` de la confirmación de liberar | Confirmación destructiva | `bg-error text-sobre-acento hover:opacity-90` |
| `text-emerald-400`, `text-emerald-300` en enlaces, marca e iconos | Acento | `text-acento-texto` |
| `text-emerald-*` y `bg-emerald-*/x` con significado de éxito (avisos, confirmada, pagada) | Éxito | `exito` (por el módulo de D9) |
| `focus:border-emerald-500`, `ring-emerald-400` | Foco | `focus:border-acento`, `ring-acento` |
| `bg-emerald-500/10 ring-2 ring-emerald-400` (celda libre incluida) | Selección (ADM-049) | `bg-acento/10 ring-2 ring-acento` (el check se conserva) |
| `border-emerald-500/30 bg-emerald-500/10 text-emerald-300` (tarjeta de la grilla) | Turno ocupado | hasta T6, `border-acento/30 bg-acento/10 text-acento-texto`; en T6, `border-borde bg-superficie-alta text-texto` (la `COMPLETED`: `border-borde bg-fondo text-texto-suave`) |
| `red-*` en textos y avisos | Error | `error` (avisos por `clasesAviso("error")`) |
| `rose-400` del icono "Cancelar turno" de la tarjeta | Error | `text-error hover:bg-error/10` |
| `amber-*` | Aviso | `aviso` |
| `sky-*` en el chip "Saldo" | Información | `info` |
| `blue-*` (iconos de las tarjetas de estadística) | Información | `tono="info"` |
| `violet-*` en la celda y el detalle del bloqueo | Bloqueo | `bloqueo` (la celda: `border-4 border-double border-bloqueo`) |
| `violet-*` en la insignia "Invitado" | Atributo, no estado | `neutro` (`TONO_INVITADO`) |
| Series `esmeralda`, `cielo`, `rosa`, `ambar` y `pizarra` (`utils/graficos.ts`) | Gráficos | Se renombran a `exito`, `info`, `devuelto`, `aviso` y `neutro`, con `fill-<tono>` y `bg-<tono>` |
| `bg-black/70` y `backdrop:bg-black/70` | Velo | `bg-velo`, `backdrop:bg-velo` |
| `shadow-lg shadow-emerald-500/20` | Brillo decorativo | Se elimina |
| `shadow-2xl shadow-black/50` (barra flotante) | Separación de una capa fija | `shadow-sm` más `border-borde-fuerte` |
| `rgb(30_41_59/0.5)` del rayado "Fuera de horario" | Patrón | `bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--color-borde)_6px_12px)]` |
| `[color-scheme:dark]` de `CampoFecha` | Esquema | Se elimina: `color-scheme` se hereda de `<html>` (D12) |

Radios, en las mismas líneas que se tocan por color:

| Clase actual | Rol | Token |
|---|---|---|
| `rounded`, `rounded-md`, `rounded-lg` y `rounded-xl` en botones, campos, `select`, chips, opciones del menú y celdas de la grilla | Control | `rounded-control` |
| `rounded-xl`, `rounded-2xl` en tarjetas, paneles, ventanas, barra de pestañas y tarjetas de la grilla | Panel | `rounded-panel`; `rounded-t-2xl` pasa a `rounded-t-panel` |
| `rounded-full` en insignias de estado | Insignia | Se conserva hasta T6, que lo quita (D9) |
| `rounded-full` en círculos (iconos y avatares) y `rounded-sm` en las muestras de la leyenda | Forma | Sin cambios |
| `after:rounded-xl` (foco estirado de la tarjeta) | Panel | `after:rounded-panel` |

Casos ambiguos resueltos:

- **`slate-950`:** cumple cuatro roles (página, campo, hundido y texto sobre color) y se resuelve por el elemento. En Claro y Lino, `fondo` es más oscuro que `superficie` y `campo` es blanco: un campo migrado a `bg-fondo` por error se vería gris dentro de una tarjeta blanca. El guion G3 lo detecta en Claro.
- **`text-white`:** sobre un fondo neutro es `texto-fuerte` (oscuro en los temas claros); sobre un fondo de color es `sobre-acento`. Confundirlos deja texto oscuro sobre acento oscuro en Claro, o texto claro sobre fondo blanco.
- **`slate-800`:** como borde es `borde` (decorativo) o `borde-fuerte` (control); como fondo es `superficie-alta`.
- **`emerald`:** acento de marca e interacción (`acento`, `acento-texto`) o éxito (`exito`). En Lino tienen valores distintos (`#5d6b4f` y `#4c6144`).

### D11. Velo y `::backdrop`

`--color-velo: var(--tema-velo, rgb(0 0 0 / 0.6))` en `@theme inline`. Si un navegador no hiciera heredar las variables al `::backdrop` del `<dialog>`, se usa el valor de respaldo, un velo oscuro neutro válido en los cinco temas. Los dos modales propios (`AdminDashboard` y `BookingsPage`) usan `bg-velo` sobre un `div` y no dependen de `::backdrop`.

### D12. `color-scheme`

Cada bloque `[data-theme]` declara `color-scheme: dark` o `light`. La propiedad se hereda, así que el campo de fecha, los `select`, las barras de desplazamiento y el lienzo siguen al tema sin clases por componente. Se elimina `[color-scheme:dark]` de `CampoFecha.tsx` en T1: como `:root` provisional ya es `dark`, no hay cambio visible. El comentario de `CampoFecha` ("para el tema oscuro") pasa a citar ADM-034 y el tema vigente. El icono propio del calendario usa `text-acento-texto` y sigue visible en los cinco temas, porque el par `acento-texto`/`campo` está declarado.

### D13. Scripts de verificación (Node, sin dependencias)

Carpeta `frontend/scripts/` (archivos `.mjs`: fuera del alcance de `eslint.config.js`, que solo mira `ts` y `tsx`):

1. **`clases-paleta.mjs` (T1):** recorre `frontend/src/**/*.{ts,tsx}` y lista archivo, línea y clase para:
   - utilidades de color con paleta de Tailwind, con cualquier variante delante: `(bg|text|border|divide|ring|ring-offset|outline|fill|stroke|placeholder|shadow|from|via|to|accent|caret|decoration)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}(/\d+)?`;
   - `-(white|black)(/\d+)?` con los mismos prefijos;
   - colores literales dentro de valores arbitrarios (`\[[^\]]*(#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(|oklch\()`) y `[color-scheme:`.

   Un valor arbitrario con `var(--color-...)` está permitido. Termina con código 1 si encuentra algo e imprime el total; en T1 a T3b sirve para medir lo que falta y desde el cierre de T4 debe dar cero. Sin excepciones declaradas.
2. **`contraste.mjs` (T5a):** lee `frontend/src/index.css`, extrae cada bloque cuyo selector incluya `[data-theme="<id>"]` y sus declaraciones `--tema-<token>: #rrggbb`, y calcula los pares de D4 con la fórmula de D4. Imprime una tabla por tema (par, relación, mínimo, "ok" o "FALLA") y termina con código 1 si falla algún par o si a un tema le falta un token declarado. Además, comprueba que los cinco identificadores coincidan en `index.css`, en `src/utils/tema.ts` (`id: "..."`) y en el script de `index.html` (lista `temas`). Esto protege la copia de D5.

Se agregan a `frontend/package.json`: `"verificar:paleta": "node scripts/clases-paleta.mjs"` y `"verificar:contraste": "node scripts/contraste.mjs"`. No se suman a la CI en este cambio: el frontend entra a la CI con `calidad-ci` (N.º 23), que puede adoptarlos.

### D14. Cierre de la paleta por defecto (T5a)

Con la migración terminada (cero resultados del script de paleta al cierre de T4), T5a agrega `@theme { --color-*: initial; }` antes del bloque `inline`. Desde ahí, una clase de paleta que se cuele en el futuro no genera CSS y se nota en pantalla (y la detecta el script). Si el build mostrara que `initial` no borra el espacio en 4.3.3, se quita la línea y queda solo el script. Se anota como desvío, sin bloquear el tramo.

### D15. Neutralidad de paleta, no de estructura (T1 a T4)

**Elección:** T1 a T4 conservan la paleta visible (valores provisionales de D3), pero cada línea migrada ya escribe el rol y la forma finales del botón (primario plano, secundario con borde, destructivo con texto y borde) y los radios por token. T6 queda para lo que cambia el aspecto a propósito: valores finales de los radios, insignias y avisos como línea y palabra (módulo de D9), tarjeta ocupada de la grilla y limpieza de sombras restantes.
**Alternativas descartadas:** (a) neutralidad estricta: obligaría a crear tokens por cada tono actual y a volver a tocar en T6 cada botón (unas 120 líneas más de revisión); (b) estilo y paleta pantalla por pantalla: deja commits con dos estilos mezclados (descartado en la propuesta).
**Motivo:** cada línea se toca una sola vez, y un commit intermedio integrado en `main` se ve coherente con el aspecto actual (mismos colores; botones teñidos que pasan a secundarios o destructivos con borde; un botón "Pagar" que pasa de celeste a verde).

## Flujo de datos

```
index.html (<head>)
  └─ script en línea ── lee localStorage["tema"] (try/catch, lista blanca)
         └─ <html data-theme="lino">  ──►  index.css: [data-theme="lino"] { --tema-*: ...; color-scheme }
                                                 └─ @theme inline: --color-fondo: var(--tema-fondo) ...
                                                        └─ utilidades bg-fondo, text-texto, ... (todas las pantallas)
main.tsx ─► App ─► TemaProvider (useState(temaDelDocumento))
                      │
                      └─ Navbar ─► opcionesDeNavegacion(rol) ─► ... , "tema"
                                     └─ SelectorTema (barra o panel)
                                           onChange ─► cambiarTema(id)
                                                         ├─ aplicarTema: <html data-theme=id>   (repinta sin render)
                                                         ├─ guardarTema: localStorage["tema"]   (silencioso si falla)
                                                         └─ setTema(id)                          (valor del select)
```

## Cambios por archivo y tramos

Cada tramo es un commit en `desarrollo` (lo hace el usuario), con lint, build y la verificación de su fila. Las líneas son cambiadas (agregadas más borradas), estimadas: una línea con color migrada cuenta 2. Regla acordada en el N.º 16: medir cada tramo y consultar si pasa de 400.

| Tramo | Archivos | Contenido | Líneas |
|---|---|---|---|
| **T1** Tokens y armazón | `src/index.css` (nuevo contenido), `src/utils/estilosEstado.ts` (nuevo: `TonoEstado`, `clasesAviso`), `scripts/clases-paleta.mjs` (nuevo), `package.json`, `src/App.tsx`, `components/Navbar.tsx`, `components/VentanaDialogo.tsx`, `components/CampoFecha.tsx`, `components/ProtectedRoute.tsx`, `components/RaizDelSitio.tsx`, `pages/LoginPage.tsx`, `pages/RegistroPage.tsx` | `@theme inline` con los 23 colores, radios, bloque `:root, [data-theme="oscuro"]` provisional con `color-scheme: dark`, `html` con fondo del tema; migración del armazón y del ingreso | ~280 |
| **T2** Jugador e invitado | `pages/BookingsPage.tsx`, `pages/MyBookingsPage.tsx`, `pages/ReservaInvitadoPage.tsx`, `utils/estilosEstado.ts` | `TONO_ESTADO_RESERVA`, `clasesInsignia`; se borran los dos `ESTILOS_ESTADO`; botones "Pagar" a primario | ~280 |
| **T3a** Panel | `pages/AdminDashboard.tsx`, `utils/estilosEstado.ts` | Pestañas, barra de la grilla, celdas "En curso", "Fuera de horario" y "Libre", historial, modales propios; `TONO_SENA`, `TONO_INVITADO`; se borran `CLASES_ESTADO` y `CLASES_SENA` | ~285 |
| **T3b** Celdas y detalles | `components/TarjetaReservaGrilla.tsx`, `CeldaBloqueoGrilla.tsx`, `CeldaLibreSeleccionable.tsx`, `BarraBloqueo.tsx`, `DetalleBloqueo.tsx`, `DetalleReserva.tsx`, `CobroReserva.tsx`, `FiltroReservas.tsx`, `SelectorCancha.tsx`, `utils/cobroPanel.ts`, `utils/estilosEstado.ts` | `TONO_RESUMEN_COBRO` en lugar de `CLASES_RESUMEN_COBRO` | ~135 |
| **T4** Secciones y estadísticas | `components/EditorHorarios.tsx`, `FormularioCancha.tsx`, `SeccionDatosNegocio.tsx`, `SeccionMercadoPago.tsx`, `SeccionPoliticaCobro.tsx`, `BarraComposicion.tsx`, `EstadisticasDelPeriodo.tsx`, `GraficoBarrasHorizontales.tsx`, `GraficoColumnas.tsx`, `GraficosDelTablero.tsx`, `SelectorMes.tsx`, `TablaDelGrafico.tsx`, `TableroEstadisticas.tsx`, `TarjetaEstadistica.tsx`, `TarjetasDelTablero.tsx`, `utils/graficos.ts`, `utils/estilosEstado.ts` | Series renombradas; `tono` en las tarjetas de estadística; `clasesIcono`. Cierra con el script de paleta en cero | ~330 |
| **T5a** Paletas | `src/index.css`, `index.html`, `scripts/contraste.mjs` (nuevo), `package.json` | Cinco bloques `[data-theme]` con los valores de D3, `--color-*: initial`, script del `<head>` y `data-theme` en `<html>`. Desde aquí se ve el Oscuro nuevo | ~270 |
| **T5b** Selector | `utils/tema.ts`, `context/temaContextDef.ts`, `context/useTema.ts`, `context/TemaContext.tsx` (nuevos), `components/SelectorTema.tsx` (nuevo), `components/Navbar.tsx`, `utils/opcionesNavegacion.ts`, `src/App.tsx` | Proveedor, selector, opción `"tema"`, segunda línea de la barra (D8) | ~170 |
| **T6** Estilo | `src/index.css` (radios), `utils/estilosEstado.ts`, `components/TarjetaReservaGrilla.tsx`, llamadas de insignias en `AdminDashboard.tsx`, `MyBookingsPage.tsx`, `ReservaInvitadoPage.tsx` y `DetalleReserva.tsx`, sombras restantes | Radios de 6 y 8 px, línea y palabra, avisos e iconos sin relleno, tarjeta ocupada neutra | ~140 |
| | | **Total** | **~1.890** |

Ningún archivo de `backend/` cambia. No se borran archivos.

Documentación (fase de documentación de las tareas): sección de temas en el skill `dominio-reservas` (tokens, módulo `estilosEstado.ts`, regla "sin clases de paleta" y scripts), glosario ("Tema", "Token") y el mapa de `frontend/src/context/` del skill.

## Interfaces y contratos

- `index.css`: los nombres `--tema-<token>` son el contrato entre la paleta y Tailwind. Agregar un tema implica un bloque `[data-theme]` con los 23 tokens, una entrada en `TEMAS` y otra en la lista del script del `<head>` (el script de contraste comprueba las tres).
- `IdTema`, `TEMAS`, `esTema`, `temaDelDocumento`, `aplicarTema`, `guardarTema` (D6).
- `TemaContextType { tema: IdTema; cambiarTema(id: IdTema): void }` (D6).
- `OpcionNavegacion` gana `"tema"`; `opcionesDeNavegacion` lo devuelve último para todos los roles.
- `TonoEstado`, `TONO_ESTADO_RESERVA`, `TONO_SENA`, `TONO_RESUMEN_COBRO`, `TONO_INVITADO`, `clasesInsignia`, `clasesAviso`, `clasesIcono` (D9).
- `ColorDeGrafico` pasa a `"exito" | "info" | "devuelto" | "aviso" | "neutro"`; `COLORES_DE_GRAFICO` conserva su forma `{ relleno, fondo }`.
- `TarjetaEstadistica`: `colorIcono: string` pasa a `tono: TonoEstado`.
- Se elimina `CLASES_RESUMEN_COBRO` de `cobroPanel.ts` (sus únicos consumidores son `TarjetaReservaGrilla` y `DetalleReserva`).

## Estrategia de verificación

El frontend no tiene pruebas automáticas (`calidad-ci`, N.º 23) ni TDD (configuración del proyecto: TDD estricto solo en el backend). Por tramo: `npm run lint`, `npm run build` y los scripts. Los guiones se corren con chrome-devtools sobre `vite build` y `vite preview` contra `reservas_prueba` (backend en 3101).

| Capa | Qué | Cómo |
|---|---|---|
| Estático | Cero clases de paleta | `npm run verificar:paleta` (cuenta decreciente en T1 a T3b; cero desde T4) |
| Estático | Contraste AA de los cinco temas | `npm run verificar:contraste` (desde T5a) |
| Build | `@theme inline` y modificadores de opacidad | T1: buscar en `dist/assets/*.css` una regla `.bg-fondo{background-color:var(--tema-fondo)}` y una `color-mix(` con `var(--tema-error)`; T5a: comprobar que una clase de paleta de prueba no genera CSS |
| Navegador | Guiones G0 a G7 | Ver abajo |

Guiones en el navegador:

- **G0. Neutralidad (T1 a T4, por tramo):** capturas antes (commit base) y después de las pantallas del tramo en 1280 y 360 px. Se aceptan las derivas de D3 y D15; un elemento sin color (transparente por un token mal escrito) es defecto. Además, consola sin errores.
- **G1. Arranque y persistencia (T5b, ADM-059):** en una pestaña limpia, abre en "Oscuro" y el selector dice "Oscuro". Con `prefers-color-scheme: light` emulado, sigue "Oscuro". Con `localStorage.tema = "rosa"`, "Oscuro" sin errores en consola. Con `localStorage.tema = "claro"`: recarga forzada con la CPU 6 veces más lenta y traza de rendimiento con capturas; ningún fotograma con el fondo de otro tema (se compara el color del primer fotograma con `#f6f7f8`). Almacenamiento bloqueado: script de inicio que redefine `localStorage` para que lance; abre "Oscuro", elegir "Claro" lo aplica y no hay errores. Con "Cacao" elegido, recargar, iniciar sesión y cerrar sesión conservan "Cacao". Con un formulario de registro a medio llenar, cambiar el tema conserva los datos.
- **G2. Selector y menú (T5b, ADM-056 a ADM-058):** por cada rol (visitante, jugador, dueño y súper admin), a 360 px el panel termina en el selector "Tema" con el orden de ADM-057; a 1280 px el selector va al final en línea. Cambiar el tema en el panel lo deja abierto y con el foco en el `select`. `Esc` con el foco en el selector y el panel abierto lo cierra y devuelve el foco al botón; `Esc` con la lista desplegada se registra (solo la lista, o lista y panel). En `/admin` a 1280 px, con el modo "Bloquear turnos" activo, turnos seleccionados y el foco en el selector, `Esc` no toca la selección. Con el panel abierto en el modo, se repiten los escenarios de ADM-058. El selector del panel mide 44 px de alto o más.
- **G3. Recorrido en los cinco temas (T5a y T5b):** ingreso, registro, turnos disponibles (con su modal), "Mis reservas", página del invitado y las cinco pestañas del panel, con el detalle de reserva, el detalle de bloqueo, la barra de bloqueo y el modal de edición de cancha. Se buscan restos de otro tema y campos con fondo equivocado en Claro (D10). En cada tema se abren el calendario de `CampoFecha` y la lista de un `select`, que deben tener el esquema que corresponde (ADM-059 y ADM-034).
- **G4. Estados e insignias (T6, ADM-060, ADM-013, RES-021):** estados en el historial, "Mis reservas" (en Lino), la página del invitado, el chip de cobro (tres variantes), el resumen del detalle, la seña e "Invitado". Estilos calculados: `background-color` transparente, `border-left-width` de 2 px, color del texto y de la línea igual al token. Botones primario, secundario y destructivo y un campo: radio de 6 px, borde de 1 px y `box-shadow` nulo.
- **G5. Disposición (T6 y T5b):** filas de la grilla iguales con tolerancia de 1 px y columnas de 200 px como mínimo (ADM-044), sin desborde horizontal a 320, 360, 412 y 768 px; a 768 px con dueño y nombre de negocio largo, todas las opciones visibles en una o dos líneas sin superposición (D8); a 1024 px, una sola línea; áreas táctiles de 40 a 44 px sin cambios. Se compara contra las medidas del commit base.
- **G6. Escala de grises (T6, ADM-012 y ADM-060):** `document.documentElement.style.filter = "grayscale(1)"` en los cinco temas: el bloqueo (borde doble, candado y rótulo) se distingue de una reserva (borde simple) y de una celda "Libre" (borde punteado).
- **G7. Gráficos (T4 y T5a, ADM-042):** en los cinco temas, las series usan `fill` resuelto desde los tokens, la columna resaltada se ve, la leyenda y "Ver datos en tabla" no cambian; capturas a 500 y 1400 px.
- **Regresión (T6):** guiones G1 a G4 de `tarjetas-grilla-filtro-cancha` y los guiones del navegador de `bloqueo-de-turnos` en "Oscuro"; recorrido de las pantallas principales en los otros cuatro (cubierto por G3).

## Matriz de amenazas

N/A: el cambio no toca rutas, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de ejecutables ni integración de procesos. Solo agrega un script en línea de solo lectura (`localStorage`, con lista blanca y sin `eval`) y dos scripts de Node locales de solo lectura.

## Migración y despliegue

No hay migración de datos: solo cambia el frontend, sin API ni base de datos. Despliegue por tramos encadenados en `desarrollo` (estrategia `ask-on-risk`; riesgo alto contra el presupuesto de 400 líneas). Cada tramo se puede integrar en `main` porque T1 a T4 no cambian la paleta visible y T5a deja un único tema completo ("Oscuro") antes de que exista el selector.

Reversa:

- `git revert` del tramo, en orden inverso (T6, T5b, T5a, T4, ...). Revertir T6 vuelve a las insignias teñidas con los tokens puestos. Revertir T5b quita el selector (la preferencia guardada sigue aplicándose por el script del `<head>`). Revertir T5a vuelve a los valores provisionales (la paleta actual) y quita el script del `<head>` y `--color-*: initial`.
- La clave `tema` que queda en los navegadores es inocua: la versión anterior no la lee.
- Si un tema concreto falla en producción, se quita de las tres listas (bloque de `index.css`, `TEMAS` e `index.html`) y quien lo tenía cae en "Oscuro". El script de contraste avisa si las listas quedan distintas.
- Si `--color-*: initial` rompe algo que no se ve en el build (por ejemplo, un color por defecto de un elemento nativo), se quita esa línea sola (D14).

## Preguntas abiertas

- [ ] Ninguna bloquea las tareas. Decisiones de esta fase para informar al usuario: segunda línea de la barra por encima de `md` cuando no entra (D8, en lugar de mover el corte a `lg`); "Invitado" en neutro y "Seña reembolsada" en devuelto (D9); botones "Pagar" que pasan de celeste a primario (D10); deriva de radios y tonos en T1 a T4 (D3 y D15).
- [ ] Contraste: los valores de D4 son estimados a mano; el script de T5a es la medición real y puede obligar a ajustes mínimos (pares con margen chico listados en D4).
- [ ] Comportamiento real de `Esc` con la lista nativa abierta en Chromium (D7): cualquiera de los dos cumple la spec; G2 lo registra.
