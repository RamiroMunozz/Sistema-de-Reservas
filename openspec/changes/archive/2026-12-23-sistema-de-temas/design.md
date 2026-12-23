# Diseño: sistema-de-temas (N.º 17)

Fecha: 2026-12-21; enmendado el 2026-12-22. Base: `desarrollo` en `ac3a19b`; la enmienda se escribe sobre `b7a71fc` (T1 commiteado). Insumos: `proposal.md` (enmendada el 2026-12-22), `exploration.md`, `muestra-temas.html`, las delta specs (`specs/administracion`, `specs/negocios`, `specs/reservas`, enmendadas el 2026-12-22) y el código real de `frontend/` y `backend/`. Espejo en Engram: `sdd/sistema-de-temas/design`.

> **Enmienda del 2026-12-22.** El tema deja de ser una preferencia del visitante guardada en el navegador: lo elige el dueño para su negocio, se guarda en el servidor y el navegador solo lo guarda como caché para pintar sin esperar a la API. Cambian D5 y D6 (rehechas), D7 y D8 (obsoletas), D13 (la comprobación de coincidencia pasa a D23) y las secciones "Flujo de datos", "Cambios por archivo y tramos", "Interfaces y contratos", "Estrategia de verificación", "Matriz de amenazas" y "Migración y despliegue". Se agregan D16 a D23 (backend, caché, regla del tema por pantalla, sección del panel y coherencia de listas). No cambian D1 a D4, D9 a D12, D14 ni D15. T1 (`b7a71fc`) no se toca.

## Enfoque técnico

Tokens semánticos por tema (enfoque A de la exploración) y tema del negocio en el servidor:

1. Cada tema es un bloque `[data-theme="<id>"]` de `frontend/src/index.css` con variables `--tema-*` y su `color-scheme`. `:root` comparte el bloque de "Oscuro", así que sin atributo también rige "Oscuro" (ya aplicado en T1: `frontend/src/index.css:9-34`).
2. Un único bloque `@theme inline` traduce los nombres de Tailwind a esas variables (`frontend/src/index.css:42-66`). Las utilidades cambian de valor al cambiar `data-theme` en `<html>`, sin recompilar ni volver a renderizar.
3. El tema de cada negocio vive en la columna `negocios.tema` (texto con `CHECK`, valor por defecto `oscuro`), lo cambia solo su dueño con `PATCH /api/v1/admin/tema` y lo informan las dos vistas que el frontend ya consulta: `GET /api/v1/negocios/:slug` y `GET /api/v1/admin/negocio`.
4. En el frontend, una regla pura (`temaDePantalla`) decide el tema vigente con la pantalla, el rol, el negocio que informó la página y el negocio del dueño, ya resueltos por `NegocioProvider`. El proveedor aplica el resultado a `<html>` y mantiene una caché por slug en `localStorage`. Un script en línea del `<head>` lee esa caché para fijar `data-theme` antes del primer pintado.
5. La migración de clases va primero (T1 a T4) con valores provisionales que copian la paleta actual. Después vienen las cinco paletas (T5a), el backend (TB1 y TB2), el tema por pantalla con su caché (T5b1), la sección "Tema" del panel (T5b2) y el estilo de estados, radios y tarjeta (T6).
6. Los tres mapas de estado repetidos y los colores de insignias, avisos e iconos pasan a un único módulo (`utils/estilosEstado.ts`, creado en T1).

Requisitos que implementa: ADM-059, ADM-060, ADM-061, ADM-062, ADM-013, ADM-034, ADM-042 y ADM-052 (delta de `administracion`); NEG-034, NEG-001, NEG-006 y NEG-007 (delta de `negocios`); RES-021 (delta de `reservas`). Restricciones que respeta sin modificarlas: ADM-009, ADM-012, ADM-025, ADM-040, ADM-044, ADM-048 a ADM-051, ADM-053, ADM-054, ADM-056, ADM-057, ADM-058, NEG-005, NEG-008, NEG-029, NEG-030 y NEG-031.

## Verificaciones hechas en esta fase

| Punto | Resultado | Fuente |
|---|---|---|
| Versión de Tailwind | 4.3.3 | `frontend/node_modules/tailwindcss/package.json` |
| `@theme inline` existe en 4.3.3 | Verificado (y aplicado en T1) | `frontend/node_modules/tailwindcss/dist/lib.mjs`, línea 32; `frontend/src/index.css:42` |
| `rounded-*` usa el espacio `--radius` | Verificado | `lib.mjs` línea 12; `node_modules/tailwindcss/theme.css` líneas 397 a 404 |
| `--color-*: initial` borra la paleta por defecto | Sin verificar: se confirma en el build de T5a | — |
| Modificadores de opacidad sobre un token `inline` | Sin verificar en esta fase: lo confirma el build (tarea de T1) | — |
| `::backdrop` hereda variables del `<dialog>` | Sin verificar; mitigado con respaldo dentro del `var()` (D11) | `frontend/src/index.css:65` |
| Precedente de restricciones `CHECK` en migraciones Prisma | Verificado: seis migraciones agregan `CHECK` a mano (siete archivos lo nombran según `rg -l CHECK backend/prisma/migrations`; en `20261217120000_estado_bloqueado` solo aparece en un comentario) y el esquema lo anota en comentarios | `backend/prisma/migrations/20261119120000_reserva_invitado/migration.sql:63-77`, `20261208163641_politica_cobro/migration.sql:23`, `20261217120100_bloqueo_de_turnos/migration.sql:12`; `backend/prisma/schema.prisma:173, 208, 259` |
| Ningún enum del esquema usa `@map` en sus valores | Verificado (todos los `@map` son de campos) | `backend/prisma/schema.prisma` (búsqueda de `@map(`) |
| Patrón Zod 4 de la política (`z.enum(<enum>, "<mensaje>")`) | Verificado en el código con un enum de Prisma; la forma con una tupla `as const` es la misma API y se confirma en el RED de TB2 | `backend/src/modules/admin/admin.dto.ts:95-100` |
| `edicionNegocioSchema` descarta claves desconocidas | Verificado: es `z.object` sin `.strict()`, así que un `tema` enviado a `PATCH /admin/negocio` se descarta | `backend/src/modules/negocios/negocio.dto.ts:38-45` |
| El código de `/reserva/<código>` es un secreto | Verificado: es el token de acceso de la reserva de invitado (consulta, cancelación y pago) | `backend/src/modules/public/public.routes.ts:14-21`; `reservaInvitado.service.ts:125, 282` |
| Context7 | No disponible para este agente (sin la herramienta). Quedan para comprobar en ejecución: `@default("oscuro")` en la migración generada por Prisma 5.22 y que `migrate dev` no marque deriva por el `CHECK` (lo respalda el precedente del repositorio) | — |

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
**Motivo:** cubre los roles que el código ya usa (ver el mapa de clases) con 22 tokens (21 colores y el velo con alfa; son los 22 `--tema-*` de `frontend/src/index.css:12-33` y las 22 filas de la tabla de D3). `acento-texto` y `acento` tienen el mismo valor en las cinco paletas finales, pero se conservan separados porque en los valores provisionales difieren (`emerald-400` y `emerald-500`) y así T1 a T4 no cambian la paleta visible. `neutro` toma el valor de `texto-suave` en cada tema, pero se nombra aparte porque es un color de estado.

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

Valores provisionales de T1 a T4 (solo el bloque de `:root` y `oscuro`, copiados de `theme.css` de Tailwind 4.3.3; ya aplicados en `frontend/src/index.css:9-34`): `fondo` y `campo` slate-950 `oklch(12.9% 0.042 264.695)`, `superficie` slate-900 `oklch(20.8% 0.042 265.755)`, `superficie-alta` y `borde` slate-800 `oklch(27.9% 0.041 260.031)`, `borde-fuerte` slate-700 `oklch(37.2% 0.044 257.287)`, `texto-fuerte` `#fff`, `texto` slate-200 `oklch(92.9% 0.013 255.508)`, `texto-suave` y `neutro` slate-400 `oklch(70.4% 0.04 256.788)`, `texto-tenue` slate-500 `oklch(55.4% 0.046 257.417)`, `acento` emerald-500 `oklch(69.6% 0.17 162.48)`, `acento-hover`, `acento-texto` y `exito` emerald-400 `oklch(76.5% 0.177 163.223)`, `sobre-acento` slate-950, `aviso` amber-400 `oklch(82.8% 0.189 84.429)`, `error` red-400 `oklch(70.4% 0.191 22.216)`, `info` sky-400 `oklch(74.6% 0.16 232.661)`, `bloqueo` violet-400 `oklch(70.2% 0.183 293.541)`, `devuelto` rose-400 `oklch(71.2% 0.194 13.428)`, `velo` `rgb(0 0 0 / 0.7)`. Radios provisionales: `--radius-control: 0.5rem` y `--radius-panel: 0.75rem`.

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

Con la enmienda, el cliente ya no elige tema: un negocio puede quedar en cualquiera de los cinco, así que los cinco deben pasar el script sin excepciones (ya era la regla).

### D5. Arranque sin parpadeo con caché por pantalla (rehecha)

**Elección:** `data-theme="oscuro"` fijo en `<html>` de `frontend/index.html` como valor inicial (T5a) y, en T5b1, un script en línea, síncrono, al principio del `<head>`, que lee la caché de D19 y fija `data-theme` antes del primer pintado según la ruta:

| Ruta (`location.pathname`) | Tema que fija el script |
|---|---|
| `/reserva/<código>` | "Oscuro" (D20) |
| `/admin` | El del slug de `panel` de la caché, solo si la sesión guardada (`localStorage["user"]`) es de un `DUENO` con el mismo `id` que `panel.usuario`; si no, "Oscuro" |
| `/login`, `/registro`, `/mis-reservas` | "Oscuro" |
| `/` o más de un segmento | "Oscuro" |
| `/<slug>` | El de `<slug>` en la caché; si no hay, "Oscuro" |

Cualquier excepción (almacenamiento bloqueado, JSON ilegible, tipos inesperados) o un valor fuera de la lista blanca deja "Oscuro", sin error visible. El script replica la clasificación de `pantallaDeRuta` (`frontend/src/utils/negocioActual.ts:25-36`), incluida la ruta `/reserva/:codigo` antes del corte por cantidad de segmentos:

```html
<html lang="es" data-theme="oscuro">
  <head>
    <meta charset="UTF-8" />
    <script>
      // Copia de TEMAS (src/utils/tema.ts) y de las rutas fijas de pantallaDeRuta
      // (src/utils/negocioActual.ts). Las comprueba `npm run verificar:temas` (D23).
      (function () {
        var temas = ["oscuro", "claro", "lino", "bosque-suave", "cacao"];
        var rutasFijas = ["login", "registro", "mis-reservas"];
        var tema = "oscuro";
        try {
          var segmentos = location.pathname.split("/").filter(Boolean);
          var primero = (segmentos[0] || "").toLowerCase();
          var slug = null;
          if (segmentos.length === 1 && rutasFijas.indexOf(primero) === -1) {
            var cache = JSON.parse(localStorage.getItem("cacheTemas") || "null");
            if (primero === "admin") {
              var usuario = JSON.parse(localStorage.getItem("user") || "null");
              if (cache && cache.panel && usuario && usuario.role === "DUENO" &&
                  usuario.id === cache.panel.usuario) slug = cache.panel.slug;
            } else {
              slug = segmentos[0];
            }
            var negocios = (cache && cache.negocios) || [];
            for (var i = 0; slug !== null && i < negocios.length; i++) {
              if (negocios[i][0] === slug && temas.indexOf(negocios[i][1]) !== -1) {
                tema = negocios[i][1];
              }
            }
          }
        } catch (e) {
          // Caché ilegible o almacenamiento bloqueado: queda "Oscuro" (ADM-059).
        }
        document.documentElement.setAttribute("data-theme", tema);
      })();
    </script>
    ...
```

`/reserva/<código>` tiene dos segmentos y cae en "Oscuro" por el primer `if`. El bloque `html { background-color: var(--tema-fondo); }` ya existe (`frontend/src/index.css:69-74`): el lienzo toma el fondo del tema antes de que React monte `#root`.

Después del arranque, el tema lo gobierna `NegocioProvider` (D21) con la misma regla, así que el primer render coincide con lo que fijó el script: la misma caché y la misma sesión, que `AuthProvider` restaura desde las mismas claves (`frontend/src/api/sesion.ts:46-60`).

**Alternativas descartadas:**
- Fijar el tema solo desde React: pinta "Oscuro" y luego cambia en cada carga con caché, contra "Sin parpadeo con caché" (ADM-059).
- Script externo en `public/` (`<script src="/tema-inicial.js">`): sería compatible con una CSP sin `unsafe-inline` y más fácil de probar, pero suma un pedido bloqueante antes del primer pintado. Se elige el script en línea y su prueba extrae el código de `index.html` (D23). Queda como opción para `despliegue` (N.º 24) si la CSP lo exige.
- Borrar la entrada `panel` al cerrar sesión desde `api/sesion.ts`: no cubre una sesión que vence o se descarta sin pasar por `limpiarSesion` (`sesion.ts:71-75`) ni un segundo dueño en el mismo navegador. Comparar `panel.usuario` con el `id` de la sesión guardada cubre los tres casos sin tocar `sesion.ts`.
- Cookie leída por el servidor: no hay renderizado en el servidor.

**Motivo:** con caché, el atributo ya está puesto cuando llega el primer pintado (en el build la hoja de estilos es bloqueante; en `vite dev` el CSS se inyecta por JS y puede haber un destello, por eso G1 corre sobre `vite build` y `vite preview`). Sin caché, el destello de "Oscuro" es el aceptado por ADM-059.

**CSP:** el script en línea requiere `'unsafe-inline'` o un hash si `despliegue` (N.º 24) agrega una CSP; se anota allí.

### D6. Regla pura del tema y contrato con `NegocioProvider` (rehecha)

Se conservan `IdTema`, `TEMAS`, `TEMA_POR_DEFECTO`, `esTema` y `aplicarTema` del diseño anterior; `CLAVE_TEMA`, `guardarTema` y `temaDelDocumento` desaparecen (no hay preferencia). Todo en un módulo puro nuevo, `frontend/src/utils/tema.ts` (T5b1):

```ts
export type IdTema = "oscuro" | "claro" | "lino" | "bosque-suave" | "cacao";
export interface Tema { id: IdTema; nombre: string }
/** Orden de la sección "Tema" (ADM-062); copia en index.html y en el backend (D23). */
export const TEMAS: readonly Tema[] = [
  { id: "oscuro", nombre: "Oscuro" },
  { id: "claro", nombre: "Claro" },
  { id: "lino", nombre: "Lino" },
  { id: "bosque-suave", nombre: "Bosque suave" },
  { id: "cacao", nombre: "Cacao" },
];
export const TEMA_POR_DEFECTO: IdTema = "oscuro";
export const esTema = (valor: unknown): valor is IdTema =>
  TEMAS.some((tema) => tema.id === valor);
/** Un valor desconocido del servidor o de la caché vale "Oscuro" (ADM-059). */
export const normalizarTema = (valor: unknown): IdTema =>
  esTema(valor) ? valor : TEMA_POR_DEFECTO;
export const aplicarTema = (id: IdTema): void => {
  document.documentElement.dataset.theme = id;
};
```

La caché (D19) y la regla `temaDePantalla` (D21) viven en el mismo archivo. El tema activo **se deriva en `NegocioProvider`** (`frontend/src/context/NegocioContext.tsx`), que ya sabe qué pantalla es (`pantallaDeRuta(pathname)`, línea 188), qué negocio informó la página (`dePantalla`, líneas 53 y 139-160) y cuál es el negocio del dueño (`negocioDelDueno`, líneas 162-174, consultado con `GET /admin/negocio` en las líneas 93-110). No hay un `TemaProvider` aparte.

**Alternativas descartadas:**
- `TemaProvider` independiente de la sesión (diseño anterior): duplicaría la detección de pantalla y negocio, y tendría que escuchar a `NegocioProvider` igual.
- Usar `negocioMostrado` (`NegocioContext.tsx:187-195`) como fuente del tema: en las pantallas "otra" devuelve el último negocio visitado (`negocioActual.ts:61-63`), justo lo que ADM-059 prohíbe para el tema.
- Tipar `tema` como `IdTema` en los tipos de la API: confiaría en el servidor sin validar. Se tipa como `string` y se normaliza al usarlo (`normalizarTema`).

### D7. `Esc` del menú y de la lista del `select` (obsoleta)

Obsoleta por la enmienda del 2026-12-22: no hay selector en la barra ni en el menú, y ADM-056, ADM-057 y ADM-058 quedan como están vigentes. La sección "Tema" (D22) vive en la pestaña "Canchas" y el modo "Bloquear turnos" solo existe en la "Grilla del Día" (su manejador de `Esc` está en `AdminDashboard.tsx:464`), así que no conviven. La sección usa botones de opción, sin manejadores de teclado propios.

### D8. Barra en línea con el selector: segunda línea por encima de `md` (obsoleta)

Obsoleta por la enmienda del 2026-12-22: sin selector, la barra conserva su ancho y su comportamiento actuales (ADM-056 vigente). No se agrega `flex-wrap` ni `min-w-24` a la barra.

### D9. Módulo único de estilos de estado

`frontend/src/utils/estilosEstado.ts` (creado en T1, completo en T2, T3a y T4):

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

`--color-velo: var(--tema-velo, rgb(0 0 0 / 0.6))` en `@theme inline` (aplicado en `frontend/src/index.css:65`). Si un navegador no hiciera heredar las variables al `::backdrop` del `<dialog>`, se usa el valor de respaldo, un velo oscuro neutro válido en los cinco temas. Los dos modales propios (`AdminDashboard` y `BookingsPage`) usan `bg-velo` sobre un `div` y no dependen de `::backdrop`.

### D12. `color-scheme`

Cada bloque `[data-theme]` declara `color-scheme: dark` o `light`. La propiedad se hereda, así que el campo de fecha, los `select`, las barras de desplazamiento y el lienzo siguen al tema sin clases por componente. Se elimina `[color-scheme:dark]` de `CampoFecha.tsx` en T1: como `:root` provisional ya es `dark`, no hay cambio visible. El comentario de `CampoFecha` ("para el tema oscuro") pasa a citar ADM-034 y el tema vigente. El icono propio del calendario usa `text-acento-texto` y sigue visible en los cinco temas, porque el par `acento-texto`/`campo` está declarado.

### D13. Scripts de verificación (Node, sin dependencias)

Carpeta `frontend/scripts/` (archivos `.mjs`: fuera del alcance de `eslint.config.js`, que solo mira `ts` y `tsx`):

1. **`clases-paleta.mjs` (T1, aplicado):** recorre `frontend/src/**/*.{ts,tsx}` y lista archivo, línea y clase para:
   - utilidades de color con paleta de Tailwind, con cualquier variante delante: `(bg|text|border|divide|ring|ring-offset|outline|fill|stroke|placeholder|shadow|from|via|to|accent|caret|decoration)-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}(/\d+)?`;
   - `-(white|black)(/\d+)?` con los mismos prefijos;
   - colores literales dentro de valores arbitrarios (`\[[^\]]*(#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(|oklch\()`) y `[color-scheme:`.

   Un valor arbitrario con `var(--color-...)` está permitido. Termina con código 1 si encuentra algo e imprime el total; en T1 a T3b sirve para medir lo que falta y desde el cierre de T4 debe dar cero. Sin excepciones declaradas.
2. **`contraste.mjs` (T5a):** lee `frontend/src/index.css`, extrae cada bloque cuyo selector incluya `[data-theme="<id>"]` y sus declaraciones `--tema-<token>: #rrggbb`, y calcula los pares de D4 con la fórmula de D4. Imprime una tabla por tema (par, relación, mínimo, "ok" o "FALLA") y termina con código 1 si falla algún par o si a un tema le falta un token declarado. **Cambio de la enmienda:** la comprobación de que los identificadores coincidan en todas las copias sale de este script y pasa a `coherencia-temas.mjs` (D23), que además cubre el backend y las rutas fijas.
3. **`coherencia-temas.mjs` (T5b1):** ver D23.

Se agregan a `frontend/package.json` (que hoy tiene `verificar:paleta`, `frontend/package.json:11`): `"verificar:contraste": "node scripts/contraste.mjs"` (T5a) y `"verificar:temas": "node scripts/coherencia-temas.mjs"` (T5b1). No se suman a la CI en este cambio: el frontend entra a la CI con `calidad-ci` (N.º 23), que puede adoptarlos.

### D14. Cierre de la paleta por defecto (T5a)

Con la migración terminada (cero resultados del script de paleta al cierre de T4), T5a agrega `@theme { --color-*: initial; }` antes del bloque `inline`. Desde ahí, una clase de paleta que se cuele en el futuro no genera CSS y se nota en pantalla (y la detecta el script). Si el build mostrara que `initial` no borra el espacio en 4.3.3, se quita la línea y queda solo el script. Se anota como desvío, sin bloquear el tramo.

### D15. Neutralidad de paleta, no de estructura (T1 a T4)

**Elección:** T1 a T4 conservan la paleta visible (valores provisionales de D3), pero cada línea migrada ya escribe el rol y la forma finales del botón (primario plano, secundario con borde, destructivo con texto y borde) y los radios por token. T6 queda para lo que cambia el aspecto a propósito: valores finales de los radios, insignias y avisos como línea y palabra (módulo de D9), tarjeta ocupada de la grilla y limpieza de sombras restantes.
**Alternativas descartadas:** (a) neutralidad estricta: obligaría a crear tokens por cada tono actual y a volver a tocar en T6 cada botón (unas 120 líneas más de revisión); (b) estilo y paleta pantalla por pantalla: deja commits con dos estilos mezclados (descartado en la propuesta).
**Motivo:** cada línea se toca una sola vez, y un commit intermedio integrado en `main` se ve coherente con el aspecto actual (mismos colores; botones teñidos que pasan a secundarios o destructivos con borde; un botón "Pagar" que pasa de celeste a verde).

### D16. Representación del tema en la base: texto con `CHECK` (nueva)

**Elección:** columna `tema VARCHAR(20) NOT NULL DEFAULT 'oscuro'` en `negocios`, con la restricción `negocios_tema_valido CHECK ("tema" IN ('oscuro', 'claro', 'lino', 'bosque-suave', 'cacao'))`. En `backend/prisma/schema.prisma` (modelo `Negocio`, líneas 139-156):

```prisma
  politicaCobro PoliticaCobro @default(SENA) @map("politica_cobro")
  // La migración <timestamp>_tema_negocio agrega negocios_tema_valido (CHECK con los cinco temas, NEG-034),
  // que Prisma no representa. La lista vive en src/modules/negocios/tema.ts.
  tema          String        @default("oscuro") @db.VarChar(20)
```

Migración `backend/prisma/migrations/<timestamp>_tema_negocio/migration.sql` (la primera sentencia la genera `prisma migrate dev --create-only`; la segunda se agrega a mano, como en `20261208163641_politica_cobro/migration.sql:23`):

```sql
-- AlterTable
ALTER TABLE "negocios" ADD COLUMN "tema" VARCHAR(20) NOT NULL DEFAULT 'oscuro';

-- Lista blanca del tema (NEG-034); Prisma no representa restricciones CHECK.
ALTER TABLE "negocios" ADD CONSTRAINT "negocios_tema_valido"
  CHECK ("tema" IN ('oscuro', 'claro', 'lino', 'bosque-suave', 'cacao'));
```

En PostgreSQL 11 o posterior, `ADD COLUMN ... DEFAULT` constante no reescribe la tabla y deja `oscuro` en las filas existentes (NEG-034, "Negocios existentes"). El alta (`negocio.service.ts:153-156`) no indica tema y toma el valor por defecto, igual que la semilla (`backend/prisma/seed.ts:23-27`), que no necesita cambios.

Lista blanca y conversión en `backend/src/modules/negocios/tema.ts` (nuevo):

```ts
/** Lista blanca del tema (NEG-034). Copias: frontend/src/utils/tema.ts, frontend/index.html y el CHECK de la migración. */
export const TEMAS_NEGOCIO = ["oscuro", "claro", "lino", "bosque-suave", "cacao"] as const;
export type TemaNegocio = (typeof TEMAS_NEGOCIO)[number];
export const TEMA_POR_DEFECTO: TemaNegocio = "oscuro";
export const esTemaNegocio = (valor: unknown): valor is TemaNegocio =>
  TEMAS_NEGOCIO.some((tema) => tema === valor);
/** El CHECK garantiza la lista; si igual llegara otro valor, se informa el respaldo (sin `as`). */
export const temaDeLaBase = (valor: string): TemaNegocio =>
  esTemaNegocio(valor) ? valor : TEMA_POR_DEFECTO;
```

**Alternativas descartadas:**
- Enum de Prisma (precedente `PoliticaCobro`, `schema.prisma:65-69`): un valor de enum de Prisma tiene que ser un identificador válido, así que `bosque-suave` exigiría `BOSQUE_SUAVE @map("bosque-suave")`. El cliente de Prisma expone el nombre del esquema (`BOSQUE_SUAVE`) y no el valor mapeado, así que hace falta una traducción en cada lectura y escritura para cumplir el identificador de la API (ADM-061, NEG-006). Además, quitar un valor de un enum de PostgreSQL no tiene reversa simple (el precedente de `BLOCKED` lo documenta en `docs/operacion/despliegue.md:14`). Sin precedente en el repositorio de `@map` en valores de enum. (No se pudo consultar Context7; el argumento no depende de esa consulta.)
- Texto sin `CHECK`: NEG-034 exige rechazar un valor fuera de la lista "ni siquiera por una escritura directa en la base".

**Motivo:** el valor de la base, el de la API y el del frontend son el mismo texto, sin capa de traducción; el `CHECK` sigue la convención del repositorio para restricciones que Prisma no representa; la reversa es un `DROP CONSTRAINT` y un `DROP COLUMN`.

### D17. Edición: ruta propia `PATCH /api/v1/admin/tema` (nueva)

**Elección:** ruta nueva en `backend/src/modules/admin/admin.routes.ts`, con el patrón de la política de cobro (`admin.routes.ts:19-20`, `admin.controller.ts:137-152`, `admin.service.ts:214-228`). Ya hereda `router.use(soloDueno)` (`admin.routes.ts:11`), que encadena `authenticate`, `requireRole(["DUENO"])` y `asignarNegocioDelDueno` (`backend/src/core/middlewares/negocio.ts:23-27`): 401 sin token, 403 a `JUGADOR` y `SUPER_ADMIN`, y el negocio sale del token (`negocio.ts:18`).

- **DTO** (`admin.dto.ts`, junto a `politicaCobroSchema`):

  ```ts
  export const temaSchema = z.object({
    tema: z.enum(TEMAS_NEGOCIO, "El tema debe ser oscuro, claro, lino, bosque-suave o cacao"),
  });
  export type CambioTemaDTO = z.infer<typeof temaSchema>;
  ```

  `z.object` descarta las claves desconocidas, así que `nombre`, `slug`, `activo`, `politicaCobro` o un identificador de negocio no tienen efecto (ADM-061). Un cuerpo vacío, un número, `""`, `"Oscuro"` o `"bosque suave"` fallan con el `ZodError` que el manejador de errores ya convierte en 400 con `errors` (precedente: `politicaCobroDueno.test.ts`).
- **Controlador** (`AdminController.cambiarTema`): solo HTTP, como `cambiarPoliticaCobro`: `temaSchema.parse(req.body)`, `adminService.cambiarTema(obtenerIdNegocio(req), datos)`, `res.status(200).json(...)`.
- **Servicio** (`AdminService.cambiarTema`): `prisma.negocio.update({ where: { id: idNegocio }, data: { tema: dto.tema }, select: { tema: true } })` envuelto en `traducirNoEncontrado` con `MENSAJE_NEGOCIO_NO_ENCONTRADO` (como `admin.service.ts:219-227`), y devuelve `{ tema: temaDeLaBase(resultado.tema) }`. Sin bloqueo asesor ni transacción: es una sola fila y "enviar el tema vigente no es un conflicto".
- **Respuesta:** `{ "tema": "<id>" }` (ADM-061: "responde 200 con el tema guardado"), con la misma forma que `{ politicaCobro }`.

**Alternativas descartadas:** extender `PATCH /admin/negocio` (`negocio.service.ts:66-131`): corre entero bajo `conBloqueoDeSlugs` y obligaría a reescribir ADM-053 ("al menos `nombre` o `slug`", `negocio.dto.ts:38-45`). Poner `cambiarTema` en `NegocioService`: posible, pero rompe el paralelo con la política (dato editable del negocio en `AdminService`); la lectura sí va en `NegocioService` porque reutiliza sus dos consultas existentes (D18).
**Motivo:** la decisión ya recomendada por la propuesta y fijada por ADM-061; cero cambios en ADM-053. Que `PATCH /admin/negocio` ignore `tema` lo garantiza `edicionNegocioSchema` (descarta la clave) y lo fija una prueba con base de TB2 (ver "Estrategia de verificación").

### D18. Lectura del tema en las dos vistas existentes (nueva)

**Elección:** sin endpoint de lectura propio. `tema` se agrega a:

- `GET /api/v1/admin/negocio` (ADM-052): `leerNegocioDelDueno` (`negocio.service.ts:31-56`) suma `tema: true` al `select` y devuelve `tema: temaDeLaBase(negocio.tema)`; la interfaz `NegocioDelDueno` (líneas 24-29) gana `tema: TemaNegocio`. Como `editarDelDueno` devuelve `leerNegocioDelDueno(tx, ...)` (línea 119), la respuesta de `PATCH /admin/negocio` también trae `tema` (sin cambiarlo).
- `GET /api/v1/negocios/:slug` (NEG-006): `resolverPorSlug` (`negocio.service.ts:135-140`) suma `tema: true` al `select` y convierte con `temaDeLaBase`; `NegocioPublico` (líneas 16-21) gana `tema: TemaNegocio`, y `NegocioController.obtener` (`negocio.controller.ts:53-61`) lo agrega a la respuesta. Como el resolutor busca por slug vigente o anterior en una sola consulta (`OR` de la línea 137), una dirección anterior informa el tema del negocio vigente sin código extra. `req.negocio` (tipado con `NegocioPublico` en `backend/src/core/types/express.d.ts:9`) queda con el tema disponible para las demás rutas públicas, que no lo exponen.

**Alternativa descartada:** `GET /api/v1/admin/tema`: la propuesta y ADM-052 ya fijan `GET /admin/negocio` como lectura del tema propio, y el panel ya la consulta al iniciar (`NegocioContext.tsx:93-110`).
**Motivo:** cero consultas nuevas en el frontend; el costo es una columna más en una consulta por clave.

### D19. Caché del tema en el navegador (nueva)

**Elección:** una sola clave de `localStorage`, `cacheTemas`, con JSON:

```json
{
  "negocios": [["principal", "lino"], ["norte", "cacao"]],
  "panel": { "usuario": "<id del dueño>", "slug": "principal" }
}
```

- `negocios`: pares `[slug vigente, tema]`, del menos al más reciente; como máximo **20** (al agregar uno nuevo o refrescar uno existente, pasa al final y se descarta el primero si se excede el tope). Se usa una lista y no un objeto porque un slug con forma de número (por ejemplo `123`) cambiaría el orden de las claves de un objeto en JavaScript.
- `panel`: el slug del negocio del dueño que abrió el panel, con su `id`; su tema se busca en `negocios`, así que la página pública y el panel del mismo negocio comparten una sola entrada.
- La caché la escribe solo `NegocioProvider` (D21), y siempre con un dato que llegó de la API: el negocio que informa una página, el negocio del dueño consultado o el recién guardado. Un 404 de la página de un negocio borra la entrada de ese slug. Un error de red no la toca.
- Lectura con `try/catch` y validación de forma (`leerCacheTemas`): un JSON ilegible, otra forma o un tema fuera de la lista valen "sin caché" (ADM-059, "Caché desconocida"). Escritura con `try/catch` (`guardarCacheTemas`): sin almacenamiento, la aplicación funciona y no recuerda nada.
- La clave `tema` del diseño anterior no existe (nunca se publicó).

**Alternativas descartadas:**
- Una clave por negocio (`tema:<slug>`): sin un lugar donde aplicar el tope, la cantidad de claves crece sin límite.
- Guardar el tema del panel aparte (`panel: { tema }`): dos copias del mismo dato que pueden diferir tras guardar desde el panel y visitar la página pública.
- Sin tope: crece con cada negocio visitado.

**Motivo:** un solo `JSON.parse` en el script del `<head>`, entradas acotadas, un dato por negocio. El tope de 20 hace que un negocio visitado hace mucho vuelva a "sin caché" (destello aceptado); ver la contradicción 1 con la spec.

### D20. Reserva de invitado: sin caché por código, destello aceptado (nueva)

**Elección:** en `/reserva/<código>`, el script del `<head>` y la regla de D21 aplican "Oscuro" hasta que `ReservaInvitadoPage` informa el negocio. Hoy la página consulta primero `GET /public/bookings/<código>` (`ReservaInvitadoPage.tsx:158-195`) y, con el slug de esa vista, `GET /negocios/<slug>` (líneas 197-221), que pasa a traer el tema. Al informarlo, el panel aplica el tema y la caché del slug se actualiza (así, la página pública de ese negocio ya abre sin destello).

**Alternativas descartadas:**
- Caché por código (`["<código>", "<slug>"]`): el código es el token de acceso de la reserva (consulta, cancelación y pago; `public.routes.ts:14-21`). Copiarlo a `localStorage` lo expone a cualquier script de la página y lo hace persistir aunque se borre el historial.
- Caché por un resumen del código: el script del `<head>` es síncrono y `crypto.subtle` es asíncrono; un resumen propio en JavaScript agrega código al arranque para un beneficio marginal (una página que el invitado abre pocas veces).
- Aplicar la caché del slug apenas llega la vista pública de la reserva (antes de `GET /negocios/<slug>`): acorta el destello sin eliminarlo, y obliga a informar un estado intermedio "slug conocido, negocio sin confirmar" a `NegocioProvider`. No compensa.
- Agregar `tema` a `GET /public/bookings/<código>`: cambia la vista pública de la reserva (RES), y el tema igual llega después del primer pintado.

**Motivo:** ADM-059 ya acepta el destello en la reserva de invitado. Ver la contradicción 2 con la spec (su redacción sugiere que con el tema conocido no habría destello).

### D21. `temaDePantalla` y su integración en `NegocioProvider` (nueva)

**Regla pura** (`frontend/src/utils/tema.ts`):

```ts
/** Lo que la página informó de su negocio: `undefined` todavía no; `null` 404; `"error"` red o servidor. */
export type TemaInformado = { slug: string; tema: IdTema } | null | "error" | undefined;

export const temaDePantalla = ({
  pantalla,
  rol,
  idUsuario,
  informado,
  negocioDelDueno,
  cache,
}: {
  pantalla: Pantalla;
  rol: Rol | null;
  idUsuario: string | null;
  informado: TemaInformado;
  negocioDelDueno: EstadoNegocioDelDueno;
  cache: CacheTemas;
}): IdTema => {
  switch (pantalla.tipo) {
    case "negocio":
      if (informado === undefined) return temaEnCache(cache, pantalla.slug) ?? TEMA_POR_DEFECTO;
      return informado === null || informado === "error" ? TEMA_POR_DEFECTO : informado.tema;
    case "reserva":
      return informado !== undefined && informado !== null && informado !== "error"
        ? informado.tema
        : TEMA_POR_DEFECTO;
    case "panel":
      if (rol !== "DUENO") return TEMA_POR_DEFECTO;
      if (negocioDelDueno.estado === "listo") return normalizarTema(negocioDelDueno.datos.tema);
      if (negocioDelDueno.estado !== "cargando") return TEMA_POR_DEFECTO; // error o inactivo
      return cache.panel !== null && cache.panel.usuario === idUsuario
        ? (temaEnCache(cache, cache.panel.slug) ?? TEMA_POR_DEFECTO)
        : TEMA_POR_DEFECTO;
    case "otra":
      return TEMA_POR_DEFECTO;
  }
};
```

La firma **no recibe el negocio recordado** (`ultimoNegocio`): la regla "el tema no usa el último negocio visitado" (ADM-059, NEG-030) queda garantizada por construcción y no por disciplina. Las pantallas "otra" (ingreso, registro, "Mis reservas", la raíz y cualquier ruta futura de la plataforma) dan "Oscuro" (RES-021, ADM-059).

**Cambios en `NegocioProvider`** (`frontend/src/context/NegocioContext.tsx`):

1. `informarNegocioDeLaPantalla` (líneas 139-160) pasa a recibir `(ruta, negocio: NegocioDeLaPantalla | null | "error")`, con `NegocioDeLaPantalla = NegocioVisible & { tema: string }`. El estado `dePantalla` guarda también el tema normalizado, y `esElMismoNegocio` (líneas 43-46) compara además el tema para `dePantalla`. Para la barra no cambia nada: `"error"` se trata como "todavía no informó" (`undefined`) en `negocioAMostrar`, que es lo que hoy ocurre cuando la página falla sin informar (`BookingsPage.tsx:234-236`). La verificación del recordado (`setVerificacion`, líneas 151-157) guarda solo `{ nombre, slug }`.
2. Estado de la caché con inicializador perezoso, sin efecto: `const [cache, setCache] = useState(leerCacheTemas)`. Las actualizaciones son funciones puras (`conTemaDeNegocio`, `sinNegocio`, `conPanel`) que se llaman desde callbacks: `informarNegocioDeLaPantalla` (negocio → `conTemaDeNegocio`; `null` en una pantalla de negocio → `sinNegocio`; `"error"` → nada), el `.then` de la consulta del dueño (líneas 97-100) y `actualizarNegocioDelDueno` (líneas 117-136): `conTemaDeNegocio(slug, tema)` y `conPanel(idUsuario, slug)`. La persistencia va en un efecto que no llama a `setState`: `useEffect(() => guardarCacheTemas(cache), [cache])`, con la misma forma que el efecto del título (líneas 199-201).
3. Derivación al renderizar: `const temaVigente = temaDePantalla({ pantalla: pantallaDeRuta(pathname), rol, idUsuario: idUsuario ?? null, informado, negocioDelDueno, cache })`, donde `informado` es el de `dePantalla` solo si `dePantalla.ruta === pathname` (como la línea 191).
4. Aplicación al DOM: `useLayoutEffect(() => aplicarTema(temaVigente), [temaVigente])`. Se usa `useLayoutEffect` y no `useEffect` para que, al navegar dentro de la aplicación (por ejemplo, de `/mis-reservas` a `/principal` con caché), el cambio ocurra antes del pintado. No llama a `setState`.
5. El contexto expone `temaVigente: IdTema` (`negocioContextDef.ts`), para que la sección "Tema" (D22) muestre el vigente sin recalcularlo.

**Páginas:**
- `BookingsPage.tsx:200`: `informarNegocioDeLaPantalla(\`/${slug}\`, { nombre, slug, tema })`; en el `catch` (líneas 227-236), un error que no es 404 informa `"error"` (hoy solo registra en la consola).
- `ReservaInvitadoPage.tsx:205-216`: informa `{ nombre, slug, tema }` y, ante un error que no es 404, `"error"`.

**Alternativas descartadas:**
- Leer `localStorage` durante el render: lectura externa mutable dentro del render. El estado `cache` con inicializador perezoso es la única lectura, y después la caché solo cambia por las funciones del propio proveedor.
- `useEffect` para aplicar el tema: deja un fotograma con el tema anterior al navegar dentro de la aplicación.
- Tratar el error de red como "sin informar" (seguir con la caché): más cómodo, pero ADM-059 exige "Oscuro" ante un error de red o del servidor.

**Motivo:** reutiliza lo que el proveedor ya resuelve, sin `setState` dentro de un efecto (regla del proyecto, AGENTS.md), seguro con el doble montaje de StrictMode (el inicializador solo lee y las actualizaciones son puras).

### D22. Sección "Tema" del panel (nueva)

**Elección:** componente nuevo `frontend/src/components/SeccionTema.tsx`, montado en la pestaña "Canchas" de `AdminDashboard.tsx` dentro del bloque de las líneas 1233-1240, **después** de `SeccionPoliticaCobro` (se suma al final para no mover las secciones existentes; ADM-062 dice "junto a").

- Datos: `useNegocio()` → `negocioDelDueno`, `actualizarNegocioDelDueno`, `recargarNegocioDelDueno` y `temaVigente`. Sin consulta propia (ADM-052 ya trae el tema), con los mismos tres estados que `SeccionDatosNegocio` (`SeccionDatosNegocio.tsx:183-210`): cargando, error con "Reintentar" y listo.
- Formulario: `fieldset` con `legend` "Tema" y cinco botones de opción (`name="tema"`) en el orden de `TEMAS`, con el nombre visible de cada tema y filas de 44 px de alto (`min-h-11`; precedente real de la clase en `SeccionDatosNegocio.tsx:51`, `:172` y `:211`; "Política de cobro" es el modelo de la forma, no de la altura). Sin descripciones (ADM-062).
- Estado sin efectos: `const [seleccion, setSeleccion] = useState<IdTema | null>(null)`; `elegido = seleccion ?? guardado`, con `guardado = normalizarTema(negocioDelDueno.datos.tema)`. "Guardar tema" está deshabilitado si `elegido === guardado` o durante el envío. Elegir una opción solo cambia `seleccion`: no toca `<html>` ni la caché (ADM-062, "Elegir no publica").
- Guardar: `cambiarTemaDelNegocio(elegido)` → `PATCH /admin/tema` con `{ tema }` solamente. Con éxito: `actualizarNegocioDelDueno({ ...datos, tema: respuesta.tema })` (el proveedor recalcula `temaVigente`, aplica el tema en el `useLayoutEffect` y actualiza la caché del negocio y del panel), `setSeleccion(null)` y la confirmación "Tema guardado." con `role="status"`. Con error: se muestra `mensajeDeError(err, "No se pudo guardar el tema.")` (`frontend/src/utils/mensajeDeError.ts:19`: usa el `detail` o `message` del servidor y, ante un 400, agrega los mensajes de `errors`; sin respuesta del servidor, el texto por defecto) con `role="alert"`, se conserva `seleccion` (a diferencia de la política, que la revierte en `SeccionPoliticaCobro.tsx:140`) y el panel mantiene el tema anterior porque `negocioDelDueno` no cambió.
- Estilo: el de las secciones vecinas ya migradas (tokens; T4 migra `SeccionDatosNegocio` y `SeccionPoliticaCobro`).

**Alternativas descartadas:** un `select` (la política usa botones de opción y con cinco opciones se ven todas sin abrir nada); vista previa al elegir (pregunta abierta de la propuesta, resuelta por el supuesto 3: sin vista previa); consulta propia a `GET /admin/negocio` (duplica la del proveedor).
**Motivo:** el patrón de "Política de cobro" (elegir y confirmar) con la fuente de datos de "Datos del negocio".

### D23. Coherencia de las copias: `verificar:temas` (nueva)

La lista de temas existe en cinco lugares y las rutas fijas en tres. `frontend/scripts/coherencia-temas.mjs` (T5b1, Node sin dependencias) termina con código 1 e imprime la diferencia si algo no coincide:

1. **Identificadores, mismo conjunto y mismo orden:** bloques `[data-theme="<id>"]` de `frontend/src/index.css`, `id: "..."` de `TEMAS` en `frontend/src/utils/tema.ts`, la lista `temas` del script de `frontend/index.html`, `TEMAS_NEGOCIO` de `backend/src/modules/negocios/tema.ts` y la lista del `CHECK` en la migración `backend/prisma/migrations/*_tema_negocio/migration.sql` (el orden se exige solo entre `tema.ts`, `index.html` y el backend; en el CSS y el `CHECK`, el conjunto).
2. **Rutas fijas:** el conjunto de rutas de un segmento de `frontend/src/App.tsx` (`path="/<literal>"`, sin `/`, `/:slug` ni `*`), las de `pantallaDeRuta` (la lista `["login", "registro", "mis-reservas"]` más `admin` de `negocioActual.ts:31-32`) y las del script (`rutasFijas` más `admin`) deben coincidir; `reserva/:codigo` se comprueba aparte (dos segmentos).
3. **Comportamiento del script:** extrae el script en línea de `index.html` y lo ejecuta con `node:vm` contra una tabla de casos, con `location`, `localStorage` (incluido uno que lanza) y `document.documentElement` simulados: `/principal` con y sin caché, `/Principal`, `/reserva/abc` con caché, `/admin` con sesión `DUENO` coincidente, con otro `id` y sin sesión, `/login`, `/registro`, `/mis-reservas`, `/`, `/a/b`, caché ilegible, tema `"rosa"` en la caché y almacenamiento que lanza. Cada caso compara el `data-theme` resultante con el esperado.

**Alternativas descartadas:** importar `pantallaDeRuta` desde TypeScript en el script (requiere un cargador de TypeScript en Node, una dependencia nueva); generar el script del `<head>` desde `tema.ts` en el build (un complemento de Vite para un script de 30 líneas).
**Motivo:** las copias son inevitables (el script corre antes del bundle y el backend no comparte código con el frontend); una comprobación ejecutable convierte la deriva en un error visible. Los comentarios de copia en cada lugar remiten a este script.

## Flujo de datos

```
                       ┌──────────── backend ─────────────────────────────────────────────┐
PATCH /admin/tema ───► soloDueno (token → idNegocio) ─► temaSchema (Zod, lista blanca)
                         └─► AdminService.cambiarTema ─► negocios.tema (CHECK) ─► { tema }
GET /negocios/:slug ─► resolverNegocio ─► resolverPorSlug (slug vigente o anterior, + tema)
                         └─► NegocioController.obtener ─► { nombre, slug, politicaCobro, tema }
GET /admin/negocio ──► soloDueno ─► leerNegocioDelDueno ─► { nombre, slug, direccionesAnteriores, tema }
                       └──────────────────────────────────────────────────────────────────┘

Carga de la página
index.html <head>: script ─ lee localStorage["cacheTemas"] (y "user" en /admin) ─ lista blanca
   └─► <html data-theme="..."> ─► index.css [data-theme] ─► @theme inline ─► utilidades
main.tsx ─► App ─► AuthProvider ─► BrowserRouter ─► NegocioProvider
                                                     ├─ cache = useState(leerCacheTemas)
                                                     ├─ BookingsPage / ReservaInvitadoPage
                                                     │     └─ informarNegocioDeLaPantalla(ruta, {nombre, slug, tema} | null | "error")
                                                     │           └─ setDePantalla, setCache(conTemaDeNegocio | sinNegocio)
                                                     ├─ consulta GET /admin/negocio (DUENO)
                                                     │     └─ setConsultaDelDueno, setCache(conTemaDeNegocio + conPanel)
                                                     ├─ render: temaVigente = temaDePantalla(pantalla, rol, idUsuario, informado, negocioDelDueno, cache)
                                                     ├─ useLayoutEffect: aplicarTema(temaVigente)  (antes del pintado)
                                                     └─ useEffect: guardarCacheTemas(cache)        (sin setState)

Guardar en el panel
SeccionTema ─ "Guardar tema" ─► PATCH /admin/tema ─► { tema }
   └─► actualizarNegocioDelDueno({...datos, tema}) ─► temaVigente cambia ─► aplicarTema ─► caché
Clientes del negocio: siguiente carga ─► script (caché vieja, si la hay) ─► API ─► tema nuevo ─► caché
```

## Cambios por archivo y tramos

Cada tramo es un commit en `desarrollo` (lo hace el usuario), con lint, build y la verificación de su fila. Las líneas son cambiadas (agregadas más borradas), estimadas: una línea con color migrada cuenta 2. Regla acordada en el N.º 16: medir cada tramo y consultar si pasa de 400.

**Orden recomendado:** T2, T3a, T3b, T4, T5a, TB1, TB2, T5b1, T5b2, T6. TB1 y TB2 no dependen de los tramos de frontend y pueden aplicarse en cualquier momento desde `b7a71fc`, pero deben ir antes de T5b1 (consume `tema` de las dos vistas) y T5b2 (consume `PATCH /admin/tema`). Se recomiendan justo antes de T5b1, para aplicar la migración en las dos bases cerca de su uso. Respecto de la propuesta: el script del `<head>` pasa de T5a a T5b1 (en T5a nadie escribiría la caché y el script solo podría dar "Oscuro"; en T5b1 nace junto con quien la escribe y con su comprobación), y T5b se parte en dos para quedar cada parte por debajo de 400.

| Tramo | Archivos | Contenido | Líneas |
|---|---|---|---|
| **T1** Tokens y armazón (aplicado, `b7a71fc`) | `src/index.css`, `src/utils/estilosEstado.ts`, `scripts/clases-paleta.mjs`, `package.json`, `src/App.tsx`, `components/Navbar.tsx`, `VentanaDialogo.tsx`, `CampoFecha.tsx`, `ProtectedRoute.tsx`, `RaizDelSitio.tsx`, `pages/LoginPage.tsx`, `RegistroPage.tsx` | Sin cambios por la enmienda | ~280 |
| **T2** Jugador e invitado | `pages/BookingsPage.tsx`, `pages/MyBookingsPage.tsx`, `pages/ReservaInvitadoPage.tsx`, `utils/estilosEstado.ts` | `TONO_ESTADO_RESERVA`, `clasesInsignia`; se borran los dos `ESTILOS_ESTADO`; botones "Pagar" a primario | ~280 |
| **T3a** Panel | `pages/AdminDashboard.tsx`, `utils/estilosEstado.ts` | Pestañas, barra de la grilla, celdas "En curso", "Fuera de horario" y "Libre", historial, modales propios; `TONO_SENA`, `TONO_INVITADO`; se borran `CLASES_ESTADO` y `CLASES_SENA` | ~285 |
| **T3b** Celdas y detalles | `components/TarjetaReservaGrilla.tsx`, `CeldaBloqueoGrilla.tsx`, `CeldaLibreSeleccionable.tsx`, `BarraBloqueo.tsx`, `DetalleBloqueo.tsx`, `DetalleReserva.tsx`, `CobroReserva.tsx`, `FiltroReservas.tsx`, `SelectorCancha.tsx`, `utils/cobroPanel.ts`, `utils/estilosEstado.ts` | `TONO_RESUMEN_COBRO` en lugar de `CLASES_RESUMEN_COBRO` | ~135 |
| **T4** Secciones y estadísticas | `components/EditorHorarios.tsx`, `FormularioCancha.tsx`, `SeccionDatosNegocio.tsx`, `SeccionMercadoPago.tsx`, `SeccionPoliticaCobro.tsx`, `BarraComposicion.tsx`, `EstadisticasDelPeriodo.tsx`, `GraficoBarrasHorizontales.tsx`, `GraficoColumnas.tsx`, `GraficosDelTablero.tsx`, `SelectorMes.tsx`, `TablaDelGrafico.tsx`, `TableroEstadisticas.tsx`, `TarjetaEstadistica.tsx`, `TarjetasDelTablero.tsx`, `utils/graficos.ts`, `utils/estilosEstado.ts` | Series renombradas; `tono` en las tarjetas de estadística; `clasesIcono`. Cierra con el script de paleta en cero | ~330 |
| **T5a** Paletas | `src/index.css`, `index.html`, `scripts/contraste.mjs` (nuevo), `package.json` | Cinco bloques `[data-theme]` con los valores de D3, `--color-*: initial`, `data-theme="oscuro"` fijo en `<html>` (sin script). Desde aquí se ve el Oscuro nuevo | ~255 |
| **TB1** Tema en el modelo y en las vistas (TDD estricto) | `backend/prisma/schema.prisma`, `backend/prisma/migrations/<timestamp>_tema_negocio/migration.sql` (nuevo), `backend/src/modules/negocios/tema.ts` (nuevo), `negocio.service.ts`, `negocio.controller.ts`; pruebas: `tests/temaNegocio.test.ts` (nuevo, con base) y ajustes en `edicionNegocio.test.ts` (las cuatro comparaciones exactas del cuerpo, líneas 86, ~129, ~147 y ~274), `negociosPorSlug.test.ts` (líneas 134 y 358), `resolutorNegocio.test.ts` (líneas 38 y 65) y `preferenciaPago.test.ts` (línea 138) si el tipo `NegocioPublico` los obliga | Columna con `CHECK`, valor por defecto, `tema` en `GET /admin/negocio` y en `GET /negocios/:slug` (vigente y anterior). Código ~45 | ~230 |
| **TB2** Edición del tema (TDD estricto) | `admin.dto.ts`, `admin.service.ts`, `admin.controller.ts`, `admin.routes.ts`; pruebas: `tests/temaNegocioDueno.test.ts` (nuevo, unitario con Prisma simulado, como `politicaCobroDueno.test.ts`) y casos con base en `tests/temaNegocio.test.ts` o `aislamientoAdmin.test.ts` | `PATCH /admin/tema`: acceso, lista blanca, campos ajenos ignorados, aislamiento, mismo tema, `PATCH /admin/negocio` que ignora `tema`. Código ~45 | ~280 |
| **T5b1** Tema por pantalla y caché | `utils/tema.ts` (nuevo: lista, caché, `temaDePantalla`), `context/NegocioContext.tsx`, `context/negocioContextDef.ts`, `types/index.ts` (`tema` en `NegocioPublico` y `NegocioDelDueno`), `pages/BookingsPage.tsx`, `pages/ReservaInvitadoPage.tsx`, `index.html` (script del `<head>`), `scripts/coherencia-temas.mjs` (nuevo), `package.json` | D5, D6, D19, D20, D21 y D23 | ~290 |
| **T5b2** Sección "Tema" | `components/SeccionTema.tsx` (nuevo), `pages/AdminDashboard.tsx`, `api/negocios.ts` (`cambiarTemaDelNegocio`) | D22 | ~140 |
| **T6** Estilo | `src/index.css` (radios), `utils/estilosEstado.ts`, `components/TarjetaReservaGrilla.tsx`, llamadas de insignias en `AdminDashboard.tsx`, `MyBookingsPage.tsx`, `ReservaInvitadoPage.tsx` y `DetalleReserva.tsx`, sombras restantes | Radios de 6 y 8 px, línea y palabra, avisos e iconos sin relleno, tarjeta ocupada neutra | ~140 |
| | | **Total (con T1)** | **~2.645** |

TB1 y TB2 juntos (~510) superan 400 por las pruebas con base; la partición sigue la propuesta (modelo y vistas, luego edición). Si un tramo medido pasa de 400, se consulta (`size:exception` o partición).

No se borran archivos. `Navbar.tsx` y `opcionesNavegacion.ts` no cambian por la enmienda (solo la migración de T1).

Documentación (fase de documentación de las tareas): sección de temas en el skill `dominio-reservas` (tokens, módulo `estilosEstado.ts`, regla "sin clases de paleta", tema del negocio, caché y scripts), glosario ("Tema", "Token", "Caché del tema"), el mapa de `frontend/src/context/` del skill, el skill `prisma-migraciones` (columna de texto con `CHECK` en lugar de enum cuando los valores no son identificadores) y la reversa manual en `docs/operacion/despliegue.md`.

## Interfaces y contratos

**API (backend):**

| Ruta | Acceso | Cuerpo | Respuesta |
|---|---|---|---|
| `PATCH /api/v1/admin/tema` (nueva) | `DUENO` (`soloDueno`); negocio del token | `{ "tema": "oscuro" \| "claro" \| "lino" \| "bosque-suave" \| "cacao" }`; otras claves se descartan | 200 `{ "tema": "<id>" }`; 400 `errors` (campo `tema`); 401; 403 "No tienes los permisos necesarios para realizar esta acción" |
| `GET /api/v1/admin/negocio` (ADM-052) | `DUENO` | — | 200 `{ nombre, slug, direccionesAnteriores, tema }` |
| `PATCH /api/v1/admin/negocio` (ADM-053, sin cambios de contrato) | `DUENO` | `{ nombre?, slug? }`; `tema` se descarta | 200 `{ nombre, slug, direccionesAnteriores, tema }` (el tema sin cambios) |
| `GET /api/v1/negocios/:slug` (NEG-006) | Público | — | 200 `{ nombre, slug, politicaCobro, tema }` (slug y tema del negocio vigente también por una dirección anterior); 404 sin tema |

**Tipos del backend:** `TEMAS_NEGOCIO`, `TemaNegocio`, `TEMA_POR_DEFECTO`, `esTemaNegocio`, `temaDeLaBase` (`negocios/tema.ts`); `temaSchema`, `CambioTemaDTO` (`admin.dto.ts`); `RespuestaTema = { tema: TemaNegocio }` (`admin.service.ts`); `NegocioPublico.tema` y `NegocioDelDueno.tema` (`negocio.service.ts`).

**Base de datos:** `negocios.tema VARCHAR(20) NOT NULL DEFAULT 'oscuro'` y `negocios_tema_valido` (D16).

**Frontend:**

- `index.css`: los nombres `--tema-<token>` son el contrato entre la paleta y Tailwind. Agregar un tema implica un bloque `[data-theme]` con los 22 tokens, una entrada en `TEMAS`, en el script del `<head>`, en `TEMAS_NEGOCIO` y en el `CHECK` (con una migración nueva); `verificar:temas` comprueba las cinco.
- `utils/tema.ts`: `IdTema`, `Tema`, `TEMAS`, `TEMA_POR_DEFECTO`, `esTema`, `normalizarTema`, `aplicarTema`; `CLAVE_CACHE_TEMAS = "cacheTemas"`, `MAXIMO_NEGOCIOS_EN_CACHE = 20`, `CacheTemas { negocios: ReadonlyArray<readonly [string, IdTema]>; panel: { usuario: string; slug: string } | null }`, `CACHE_VACIA`, `leerCacheTemas()`, `guardarCacheTemas(cache)`, `temaEnCache(cache, slug)`, `conTemaDeNegocio(cache, slug, tema)`, `sinNegocio(cache, slug)`, `conPanel(cache, usuario, slug)`; `TemaInformado`, `temaDePantalla(...)` (D21).
- `types/index.ts`: `NegocioPublico.tema: string`; `NegocioDelDueno.tema: string` (`NegocioVisible` no cambia: `Pick<NegocioPublico, "nombre" | "slug">`, línea 57); `NegocioDeLaPantalla = NegocioVisible & { tema: string }`.
- `negocioContextDef.ts`: `informarNegocioDeLaPantalla(ruta: string, negocio: NegocioDeLaPantalla | null | "error")`; nuevo `temaVigente: IdTema`.
- `api/negocios.ts`: `cambiarTemaDelNegocio(tema: IdTema): Promise<{ tema: string }>`.
- `TonoEstado`, `TONO_ESTADO_RESERVA`, `TONO_SENA`, `TONO_RESUMEN_COBRO`, `TONO_INVITADO`, `clasesInsignia`, `clasesAviso`, `clasesIcono` (D9).
- `ColorDeGrafico` pasa a `"exito" | "info" | "devuelto" | "aviso" | "neutro"`; `COLORES_DE_GRAFICO` conserva su forma `{ relleno, fondo }`.
- `TarjetaEstadistica`: `colorIcono: string` pasa a `tono: TonoEstado`.
- Se elimina `CLASES_RESUMEN_COBRO` de `cobroPanel.ts` (sus únicos consumidores son `TarjetaReservaGrilla` y `DetalleReserva`).
- **Obsoletos respecto del diseño anterior:** `CLAVE_TEMA`, `guardarTema`, `temaDelDocumento`, `TemaContextType`, `TemaProvider`, `useTema`, `SelectorTema`, la opción `"tema"` de `opcionesDeNavegacion`.

## Estrategia de verificación

Backend con TDD estricto (configuración del proyecto): `npm run test:unit` para iterar y `npm test` contra `reservas_prueba` (con `DATABASE_URL_PRUEBA` definida; con solo `DATABASE_URL` las pruebas con base se omiten y parece verde sin serlo). El frontend no tiene pruebas automáticas (`calidad-ci`, N.º 23): por tramo, `npm run lint`, `npm run build` y los scripts. Los guiones se corren con chrome-devtools sobre `vite build` y `vite preview` contra `reservas_prueba` (backend en 3101).

| Capa | Qué | Cómo |
|---|---|---|
| Unitaria (backend, TB2) | Acceso (401 sin token o con token inválido; 403 con el mensaje exacto a `JUGADOR` y `SUPER_ADMIN`, sin tocar la base), lista blanca (los cinco aceptados; `"azul"`, `"Oscuro"`, `"bosque suave"`, `""`, un número, cuerpo vacío y solo `nombre` con 400 y `errors` del campo `tema`), campos ajenos descartados (el `update` recibe solo `{ tema }` y el `where` es el negocio del token), respuesta `{ tema }` | `tests/temaNegocioDueno.test.ts`, Prisma simulado como `politicaCobroDueno.test.ts:9-16`; `esTemaNegocio` y `temaDeLaBase` |
| Con base (backend, TB1) | Valor por defecto en el alta y en la semilla; `CHECK` que rechaza `'azul'` con `$executeRaw` (NEG-034); `GET /negocios/:slug` con `tema` (vigente y dirección anterior, 404 sin tema); `GET /admin/negocio` con `tema` y sin datos internos | `tests/temaNegocio.test.ts` contra `reservas_prueba` |
| Con base (backend, TB2) | Aislamiento A y B (el dueño de A cambia el suyo enviando el id y el slug de B en cuerpo y consulta; B no cambia), campos ajenos no modifican nombre, slug, `activo` ni política; mismo tema responde 200; `PATCH /admin/negocio` con `nombre` y `tema` cambia solo el nombre (ADM-061) | `tests/temaNegocio.test.ts` o `aislamientoAdmin.test.ts` |
| Ejecución real (TB2) | `migrate deploy` desde cero y sobre una base con datos; los mismos casos por HTTP con `curl` | Verificación en ejecución con el backend en 3101 contra `reservas_prueba` |
| Estático | Cero clases de paleta | `npm run verificar:paleta` (cuenta decreciente en T1 a T3b; cero desde T4) |
| Estático | Contraste AA de los cinco temas | `npm run verificar:contraste` (desde T5a) |
| Estático | Coherencia de listas, rutas fijas y comportamiento del script del `<head>` | `npm run verificar:temas` (desde T5b1, D23) |
| Build | `@theme inline` y modificadores de opacidad | Buscar en `dist/assets/*.css` una regla `.bg-fondo{background-color:var(--tema-fondo)}` y una `color-mix(` con `var(--tema-error)`; T5a: una clase de paleta de prueba no genera CSS |
| Navegador | Guiones G0 a G7 | Ver abajo |

Para cambiar el tema de un negocio en los guiones se usa la sección "Tema" (desde T5b2) o, antes, `PATCH /admin/tema` con `curl` o un `UPDATE negocios SET tema = ...` en `reservas_prueba`. Para el recorrido visual de T5a (antes del backend) se fija `document.documentElement.dataset.theme` a mano desde la consola.

Guiones en el navegador:

- **G0. Neutralidad (T1 a T4, por tramo):** capturas antes (commit base) y después de las pantallas del tramo en 1280 y 360 px. Se aceptan las derivas de D3 y D15; un elemento sin color (transparente por un token mal escrito) es defecto. Además, consola sin errores.
- **G1. Arranque y caché (T5b1, ADM-059):** con `principal` en `claro` (por SQL o `curl`):
  1. Pestaña limpia (sin `cacheTemas`): `/principal` abre en "Oscuro" y pasa a "Claro" al responder la API; `cacheTemas` queda con `["principal", "claro"]`.
  2. Recarga forzada con la CPU 6 veces más lenta y traza de rendimiento con capturas: ningún fotograma con el fondo de "Oscuro" (`#17181a`); el primero ya tiene `#f6f7f8`.
  3. `prefers-color-scheme: light` emulado con el negocio en `oscuro`: se ve "Oscuro".
  4. `cacheTemas` con `{`, con otra forma y con el tema `"rosa"`: "Oscuro" hasta la API, luego "Claro", sin errores en la consola.
  5. Almacenamiento bloqueado (script de inicio que hace lanzar a `localStorage`): "Oscuro", luego "Claro"; la página funciona y no hay errores.
  6. Caché desactualizada: caché `lino`, negocio `claro` → "Lino" hasta la API, luego "Claro" y la caché queda en `claro`.
  7. Slug inexistente con una entrada en la caché: "Oscuro", sin error de tema, y la entrada se borra. API caída (backend detenido o pedido bloqueado) con caché: termina en "Oscuro".
  8. Dirección anterior `/a` de un negocio en `lino`: termina en "Lino" en `/b` (sin caché para `/a`, el destello es esperado).
  9. `/reserva/<código>` de una reserva de `principal` en `claro`: "Oscuro" hasta las dos respuestas, luego "Claro" (destello aceptado, D20); `cacheTemas` no contiene el código.
- **G2. Pantallas sin negocio y navegación (T5b1, ADM-059, RES-021):** con `ultimoNegocio = "principal"` y caché `cacao`: `/login`, `/registro`, `/mis-reservas` (jugador) y `/` mientras redirige se ven en "Oscuro" (`data-theme` en cada una; en `/`, captura durante la redirección) y la barra muestra "Negocio principal". Navegación dentro de la aplicación de `/principal` (en `cacao`) a `/mis-reservas` y de vuelta: "Oscuro" y luego "Cacao", sin fotogramas intermedios con el otro tema. Ningún rol ve un selector de tema en la barra ni en el menú (ADM-056 y ADM-057 vigentes).
- **G3. Recorrido en los cinco temas (T5a, y repetido tras T5b2):** ingreso, registro, turnos disponibles (con su modal), "Mis reservas", página del invitado y las cinco pestañas del panel, con el detalle de reserva, el detalle de bloqueo, la barra de bloqueo, el modal de edición de cancha y la sección "Tema". Se buscan restos de otro tema y campos con fondo equivocado en Claro (D10). En cada tema se abren el calendario de `CampoFecha` y la lista de un `select`, que deben tener el esquema que corresponde (ADM-059 y ADM-034).
- **G4. Estados e insignias (T6, ADM-060, ADM-013, RES-021):** estados en el historial (con el negocio en "Lino"), "Mis reservas" (siempre en "Oscuro"), la página del invitado, el chip de cobro (tres variantes), el resumen del detalle, la seña e "Invitado". Estilos calculados: `background-color` transparente, `border-left-width` de 2 px, color del texto y de la línea igual al token. Botones primario, secundario y destructivo y un campo: radio de 6 px, borde de 1 px y `box-shadow` nulo.
- **G5. Panel y sección "Tema" (T5b2, ADM-059, ADM-062):**
  1. Dueño con el negocio en `bosque-suave` y caché del panel: `/admin` desde el primer pintado en "Bosque suave" (traza con CPU lenta).
  2. La sección se ve solo en "Canchas", después de "Política de cobro", con las cinco opciones en orden y la vigente marcada; "Guardar tema" deshabilitado; filas de 44 px o más.
  3. Elegir "Lino": el panel sigue en "Bosque suave", el botón se habilita; en otra ventana sin sesión, `/principal` sigue en "Bosque suave".
  4. "Guardar tema": confirmación, el panel pasa a "Lino" sin recargar, `cacheTemas` actualizada (entrada del negocio y `panel`); la ventana sin sesión, al recargar, se ve en "Lino" (también un jugador y la página de una reserva de invitado de ese negocio).
  5. Error: con el pedido `PATCH /admin/tema` bloqueado en las herramientas del navegador, se ve el mensaje, la selección se conserva y el panel no cambia.
  6. Otro dueño en el mismo navegador: cerrar sesión, ingresar con el dueño de otro negocio y abrir `/admin`: el primer pintado no usa el tema del dueño anterior.
  7. El dueño abre la página pública de otro negocio: se ve el tema de ese negocio.
  8. El modo "Bloquear turnos" de la "Grilla del Día" sigue igual tras cambiar de pestaña y guardar un tema (ADM-048 a ADM-051).
  9. Un jugador y un `SUPER_ADMIN` no ven la sección en ningún lugar.
- **G6. Escala de grises (T6, ADM-012 y ADM-060):** `document.documentElement.style.filter = "grayscale(1)"` en los cinco temas: el bloqueo (borde doble, candado y rótulo) se distingue de una reserva (borde simple) y de una celda "Libre" (borde punteado).
- **G7. Gráficos (T4 y T5a, ADM-042):** en los cinco temas, las series usan `fill` resuelto desde los tokens, la columna resaltada se ve, la leyenda y "Ver datos en tabla" no cambian; capturas a 500 y 1400 px.
- **Disposición (T6):** filas de la grilla iguales con tolerancia de 1 px y columnas de 200 px como mínimo (ADM-044), sin desborde horizontal a 320, 360 y 412 px; la barra igual que antes (ADM-056 vigente); áreas táctiles de 40 a 44 px sin cambios. Se compara contra las medidas del commit base.
- **Regresión (T6):** guiones G1 a G4 de `tarjetas-grilla-filtro-cancha` y los guiones del navegador de `bloqueo-de-turnos` en "Oscuro"; recorrido de las pantallas principales en los otros cuatro (cubierto por G3).

## Matriz de amenazas

Matriz de aplicabilidad del skill: N/A. El cambio no toca rutas de comandos, comandos de shell, subprocesos, automatización de VCS o PR, clasificación de ejecutables ni integración de procesos (las filas "rutas tipo documentación", "selección de repositorio", "estado del commit", "estado del push" y "comandos de PR" no aplican: no hay ningún límite de ese tipo).

Amenazas propias de la aplicación (multi-tenant y entrada del servidor), con su respuesta y su prueba planificada:

| Amenaza | Respuesta del diseño | Prueba planificada (RED) |
|---|---|---|
| Un dueño cambia el tema de otro negocio (id o slug en el cuerpo o en la consulta; la ruta no tiene parámetros) | El negocio sale solo del token (`asignarNegocioDelDueno`, `negocio.ts:18`); el DTO descarta claves; la ruta no tiene parámetros | TB2 con base: dueño de A con el id y el slug de B en cuerpo y consulta; B sin cambios |
| Un `JUGADOR` o un `SUPER_ADMIN` cambia un tema | `requireRole(["DUENO"])` en `soloDueno` | TB2 unitaria: 403 con el mensaje exacto y sin llamar a Prisma |
| Asignación masiva (`nombre`, `slug`, `activo`, `politicaCobro` junto con `tema`) | `z.object` descarta claves; el servicio escribe solo `{ tema }` | TB2 unitaria (argumento de `update`) y con base (los demás campos iguales) |
| Valor fuera de la lista por la API o por escritura directa | Zod con la lista blanca; `CHECK` en la base | TB2 unitaria (400) y TB1 con base (`$executeRaw` rechazado) |
| Valor inesperado en la respuesta o en la caché inyectado en el DOM | `normalizarTema`/lista blanca antes de `setAttribute`/`dataset`; nunca `innerHTML` ni `eval` | `verificar:temas` (caso `"rosa"`) y G1.4 |
| Filtración del token de la reserva de invitado | La caché no guarda el código (D20) | G1.9 (`cacheTemas` sin el código) |
| Tema de un dueño anterior visible en el panel de otro dueño | `panel.usuario` comparado con el `id` de la sesión guardada | `verificar:temas` (caso `/admin` con otro `id`) y G5.6 |
| Exposición de datos internos al agregar `tema` | `GET /negocios/:slug` y `GET /admin/negocio` suman solo `tema`; los `select` siguen siendo explícitos | TB1 con base: cuerpos comparados con `toEqual` exacto |
| Script en línea y una CSP futura | Script mínimo, sin dependencias externas | Se anota para `despliegue` (N.º 24) |

## Migración y despliegue

**Migración de datos:** `<timestamp>_tema_negocio` (D16). Se crea con `prisma migrate dev --create-only` (recordar que aplica antes las pendientes y nombra la carpeta con la hora actual) y se le agrega el `CHECK` a mano. Se aplica con `prisma migrate deploy` en la base de desarrollo (`sports_booking_postgres`, puerto 5433) y en `reservas_prueba` (puerto 5434) **antes** de correr el backend con el código de TB1 (lección del 2026-12-21: un `P2021` por una migración sin aplicar). Tras cambiar el esquema, `npx prisma generate` (si da `EPERM` por la DLL del motor abierta, cerrar el proceso que la usa).

**Despliegue por tramos** encadenados en `desarrollo` (estrategia `ask-on-risk`; riesgo alto contra el presupuesto de 400 líneas). Cada tramo se puede integrar en `main`: T1 a T4 no cambian la paleta visible; T5a deja un único tema completo ("Oscuro"); TB1 y TB2 agregan una columna y una ruta sin consumidor (inocuas para el frontend anterior); T5b1 aplica el tema de cada negocio (todos en `oscuro` hasta que un dueño cambie el suyo, que solo puede hacerlo desde T5b2 o por la API); T5b2 agrega la sección.

**Reversa:**

- `git revert` del tramo, en orden inverso (T6, T5b2, T5b1, TB2, TB1, T5a, T4, ...).
- Revertir T5b2 quita la sección; el tema guardado sigue aplicándose. Revertir T5b1 devuelve "Oscuro" para todos (queda `data-theme="oscuro"` de T5a); la clave `cacheTemas` queda inocua en los navegadores.
- Revertir TB2 quita la ruta de edición. Revertir TB1 (el código) **no** borra la columna de una base ya migrada; la columna con valor por defecto es inocua para el código anterior (Prisma ignora las columnas que el esquema no declara). Reversa manual de la base, a documentar en `docs/operacion/despliegue.md` con el formato de las anteriores (líneas 14-19): primero revertir el código (frontend y luego backend), después:

  ```sql
  ALTER TABLE "negocios" DROP CONSTRAINT IF EXISTS "negocios_tema_valido";
  ALTER TABLE "negocios" DROP COLUMN IF EXISTS "tema";
  DELETE FROM "_prisma_migrations" WHERE "migration_name" = '<timestamp>_tema_negocio';
  ```

  y `npx prisma generate`. Se pierde el tema elegido por cada dueño; antes, si se quiere conservar, `SELECT "id", "slug", "tema" FROM "negocios" WHERE "tema" <> 'oscuro';`.
- Revertir T5a vuelve a los valores provisionales (la paleta actual) y quita `--color-*: initial`.
- Si un tema concreto falla en producción, se puede quitar de `TEMAS` y del script del `<head>`: los negocios que lo tienen se ven en "Oscuro" (por `normalizarTema`) hasta que su dueño elija otro; el backend lo sigue aceptando hasta un cambio propio (con migración del `CHECK`). `verificar:temas` avisará de la diferencia con el backend, que en ese caso es intencional y debe resolverse en el mismo cambio.
- Si `--color-*: initial` rompe algo que no se ve en el build, se quita esa línea sola (D14).

## Contradicciones con la spec (RESUELTAS)

**Estado:** los tres ajustes propuestos ya se aplicaron en ADM-059 (`specs/administracion/spec.md`, líneas 25 y 26: tope de la caché, indexada por la dirección vigente; destello en la reserva de invitado aunque haya caché; dirección anterior). No queda ninguna contradicción abierta; el texto siguiente se conserva como registro.

1. **ADM-059, regla de la caché:** dice "El navegador DEBE guardar la caché del tema de cada negocio visitado". D19 la acota a los 20 negocios más recientes. Ajuste propuesto: "de los negocios visitados recientemente (con un tope de entradas)"; un negocio que salió de la caché se comporta como una primera visita.
2. **ADM-059, reserva de invitado:** "Lo mismo vale para la página de la reserva de invitado cuando el navegador aún no conoce el tema de ese negocio" sugiere que, si el navegador conoce el tema del negocio, no habría destello. Con D20 la página siempre muestra "Oscuro" hasta la API, porque antes no se sabe de qué negocio es la reserva y el código no se guarda. Ajuste propuesto: "La página de la reserva de invitado PUEDE mostrar 'Oscuro' hasta que responde la API, aunque el navegador tenga la caché de su negocio: el negocio no se conoce antes de consultar la reserva y el código no se guarda en el navegador".
3. **ADM-059, "Sin parpadeo con caché" y dirección anterior (menor):** la caché se guarda por slug vigente; al abrir una dirección anterior `/a`, el script no encuentra caché para `a` y puede verse "Oscuro" hasta la redirección a `/b`. El escenario "Dirección anterior" solo exige el tema final, así que no hay contradicción estricta. Ajuste opcional: aclarar que la caché es por dirección vigente.

Ninguna contradicción bloquea las tareas: si el usuario prefiere el texto actual de la spec para 1 o 2, el cambio de diseño es acotado (sin tope en la caché; o caché por resumen del código, ver las alternativas de D20).

## Preguntas abiertas

- [ ] Ninguna bloquea las tareas. Decisiones de esta fase para informar al usuario: columna de texto con `CHECK` en lugar de enum (D16); tope de 20 negocios en la caché (D19); destello siempre en la reserva de invitado (D20); "Oscuro" ante un error de red aunque haya caché (D21, como exige ADM-059); la sección "Tema" al final de la pestaña "Canchas" (D22); el script del `<head>` en T5b1 y no en T5a, y T5b partido en dos; "Invitado" en neutro y "Seña reembolsada" en devuelto (D9); botones "Pagar" que pasan de celeste a primario (D10); deriva de radios y tonos en T1 a T4 (D3 y D15).
- [ ] Contraste: los valores de D4 son estimados a mano; el script de T5a es la medición real y puede obligar a ajustes mínimos.
- [ ] Sin verificar con Context7 (no disponible en esta fase): `@default("oscuro")` en la migración generada por Prisma 5.22, que `migrate dev` no marque deriva por el `CHECK` (el repositorio ya tiene seis migraciones con `CHECK` agregados a mano), y la forma `z.enum(<tupla as const>, "<mensaje>")` de Zod 4.6.7. Se comprueban en el RED de TB1 y TB2 y en la ejecución real de la migración.
- [ ] Sin verificar en navegador: que `useLayoutEffect` evite el fotograma intermedio al navegar dentro de la aplicación (G2), y el comportamiento del script con una sesión vencida que no pasó por `limpiarSesion` (el panel puede pintar un instante el tema de la caché antes de redirigir a `/login`; aceptable como caché).
