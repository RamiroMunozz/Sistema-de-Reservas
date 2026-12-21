# Exploración: sistema-de-temas (N.º 17)

Fecha: 2026-12-21. Base: `desarrollo` en `ac3a19b`. Solo lectura. Espejo en Engram: `sdd/sistema-de-temas/explore` (#273).

## Estado actual (verificado)

- Tailwind 4.3.3, configurado solo en CSS. `frontend/src/index.css` contiene únicamente `@import "tailwindcss";` y `frontend/tailwind.config.js` está comentado. No hay `@theme`, variantes `dark:` ni variables CSS propias.
- 964 clases de color en 481 líneas de 37 archivos de `frontend/src`:

| Familia | Clases | Rol |
|---|---|---|
| slate | 439 | fondo, superficie, borde, texto y neutro de estados |
| emerald | 195 | marca, acento, foco y éxito |
| red | 122 | error y acciones destructivas |
| white y black | 92 | texto fuerte, texto sobre color y velo de modales |
| violet, sky, blue, rose | 69 | bloqueo, pago en el lugar o enlace de pago, métricas, devuelto |
| amber | 47 | pendiente y aviso |

- Archivos con más líneas con color: `AdminDashboard.tsx` (121), `ReservaInvitadoPage.tsx` (41), `BookingsPage.tsx` (40), `MyBookingsPage.tsx` (29).
- `slate-950` cumple tres roles (fondo de página, fondo de campo y texto sobre acento): un reemplazo mecánico rompe el tema claro.
- Puntos especiales: rayado "Fuera de horario" con `rgb(30_41_59/0.5)` (`AdminDashboard.tsx:1499`); SVG de `GraficoColumnas.tsx` y colores de series en `utils/graficos.ts`; chips en `utils/cobroPanel.ts`; mapas de estado repetidos en `AdminDashboard.tsx`, `MyBookingsPage.tsx` y `ReservaInvitadoPage.tsx`; `color-scheme` solo en `CampoFecha.tsx`; `VentanaDialogo.tsx` y dos modales propios; `index.html` sin script de tema.

## Enfoques

| Enfoque | A favor | En contra |
|---|---|---|
| A. Tokens semánticos por `[data-theme]` expuestos con `@theme inline` | Cumple la hoja de ruta; los componentes nuevos sirven en los tres temas | Toca 481 líneas |
| B. Sobrescribir las variables de la paleta por tema | Unas 100 líneas sin tocar componentes | Sin semántica; rompe `text-white` y `slate-950`; no reemplaza por tokens |
| C. Variantes `dark:` | Estándar de Tailwind | Duplica clases y no escala a tres temas |

Recomendado: A.

- Dark usa los valores actuales; la única diferencia visible es `color-scheme: dark` en la raíz.
- Tokens mínimos: `fondo`, `superficie`, `superficie-alta`, `campo`, `borde`, `borde-fuerte`, `texto-fuerte`, `texto`, `texto-suave`, `texto-tenue`, `acento`, `acento-hover`, `acento-texto`, `sobre-acento`, `exito`, `aviso`, `error`, `info`, `bloqueo`, `devuelto` y `velo`.
- Contra el parpadeo: script inline en `<head>` de `index.html` con `try/catch`, lista blanca y respaldo `dark`; React inicializa su estado leyendo `data-theme`.
- Selector: `<select>` nativo "Tema", en la barra desde `md` y dentro del menú por debajo, también para visitantes. Vigilar el ancho en `md` con rol dueño.

## Specs

El requisito transversal previsto en ADM-009 y RES-021 no encaja: el tema afecta todas las pantallas. Además ADM-056 y ADM-057 fijan de forma exclusiva el contenido de la barra y del menú, así que el selector obliga a modificarlos. Propuesta: ADM-059 (tema visual de toda la aplicación), ajuste de ADM-056 y ADM-057 y referencia desde RES-021. ADM-042 (contraste de gráficos) pasa a exigirse en los tres temas.

## Contraste y verificación

Estimaciones sin confirmar. En Dark ya fallan AA para texto normal: `slate-500` sobre `slate-900`, `slate-600` sobre `slate-950` y blanco sobre `emerald-600` y `emerald-500`. En Light, los textos de acento y de estado necesitan tonos 700.

Sin runner en el frontend: script de Node que calcule la relación WCAG de una lista de pares por tema, búsqueda que exija cero clases de paleta en `src`, lint, build y guiones en el navegador.

## Estimación y tramos

De 1.300 a 1.500 líneas cambiadas; riesgo alto contra 400.

| Tramo | Contenido | Líneas |
|---|---|---|
| T1 | Tokens (solo Dark), armazón compartido, login y registro | ~300 |
| T2 | Pantallas del jugador y del invitado | ~220 |
| T3 | `AdminDashboard` y celdas de la grilla | ~300 |
| T4 | Barras, detalles, secciones y estadísticas | ~360 |
| T5 | Valores Light y Neutro, script y selector | ~300 |

El selector va al final para que ningún commit publique un tema a medias.

## Preguntas de producto

1. Qué es "Neutro" (recomendado: grises grafito oscuros sin tinte azul; alternativa: claro gris suave).
2. Preferencia por navegador o por usuario en el mismo navegador (recomendado: una sola por navegador).
3. Selector también para visitantes (recomendado: sí).
4. Seguir `prefers-color-scheme` (recomendado: no en esta versión).
5. Corregir los contrastes que hoy fallan en Dark (recomendado: sí, con lista declarada).

La preferencia guardada en la cuenta sigue diferida al N.º 20.

## Sin verificar

- Que Tailwind emita las variables de paleta referenciadas solo desde CSS propio (se confirma en el build de T1).
- Compatibilidad del script inline con una futura CSP.
- La apariencia en el navegador.
- Documentación consultada en el sitio oficial de Tailwind, sin Context7.
