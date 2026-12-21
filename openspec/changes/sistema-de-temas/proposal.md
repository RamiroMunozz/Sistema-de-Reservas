# Propuesta: sistema-de-temas (N.º 17)

Fecha: 2026-12-21. Base: `desarrollo` en `ac3a19b`. Insumos: `exploration.md` (Engram #273), `muestra-temas.html` (paletas aprobadas) y las decisiones del usuario del 2026-12-21, que prevalecen sobre la fila 17 de la hoja de ruta y sobre la exploración. Espejo en Engram: `sdd/sistema-de-temas/proposal`.

## Intención

El usuario quiere que la aplicación se vea más limpia y profesional. La paleta actual (azul noche `slate` con verde neón `emerald`, cajas de color llenas y mucho redondeo) le parece genérica, "de IA". Además, los colores están fijos como clases de paleta de Tailwind en 37 archivos (964 clases en 481 líneas), sin tokens, así que no se puede ofrecer más de un tema y los cambios de interfaz siguientes (N.º 18) tendrían que rehacer sus colores.

Por qué ahora: el N.º 18 va a agregar colores por estado en la grilla. Si los tokens y el estilo de estado existen antes, los componentes nuevos nacen con ellos y el contraste se diseña una sola vez.

Éxito: cinco temas sobrios elegibles por cualquier persona (también sin sesión), con "Oscuro" (nuevo) por defecto; ninguna clase de paleta en `frontend/src`; contraste AA verificado en los cinco; estados presentados como palabra con línea fina en lugar de cajas llenas; y sin cambios de disposición ni de flujos.

## Decisiones del usuario (2026-12-21)

1. Cinco temas: **Claro**, **Oscuro**, **Lino**, **Bosque suave** y **Cacao**. Reemplazan a Dark, Light y Neutro de la hoja de ruta. Los valores de partida son los de `muestra-temas.html`; se ajustan solo lo necesario para cumplir el contraste.
2. El tema oscuro actual se reemplaza y no se conserva como opción. El nuevo "Oscuro" es el tema por defecto y el de respaldo. Nada llamativo: tonos apagados, limpios y agradables a la vista.
3. El cambio incluye estilo además de color (alcance acotado más abajo).
4. Supuestos informados y no objetados: la preferencia se guarda en el navegador (`localStorage`), una por navegador; el visitante también elige; no se sigue `prefers-color-scheme`; se corrigen los contrastes que hoy fallan. Guardarla en la cuenta queda para el N.º 20.

Temas claros: Claro y Lino. Temas oscuros: Oscuro, Bosque suave y Cacao. Cada tema declara su `color-scheme` para que los controles nativos (campo de fecha, `select`, barras de desplazamiento) coincidan.

## Alcance

### Incluido

1. **Tokens semánticos** (enfoque A de la exploración): variables CSS por `[data-theme]` en `frontend/src/index.css`, expuestas a Tailwind con `@theme inline`. Familias mínimas: fondo, superficie, superficie alta, campo, borde, borde fuerte, cuatro niveles de texto, acento (con su variante al pasar el puntero y su texto), texto sobre acento, estados (éxito, aviso, error, información, bloqueo, devuelto, neutro), velo de modales y radios. El diseño fija la lista final.
2. **Migración de los 37 archivos** de `frontend/src` a los tokens, incluidos los casos especiales: rayado "Fuera de horario" (`AdminDashboard.tsx`), SVG de `GraficoColumnas.tsx` y series de `utils/graficos.ts`, chips de `utils/cobroPanel.ts`, los tres mapas de estado repetidos (`AdminDashboard.tsx`, `MyBookingsPage.tsx`, `ReservaInvitadoPage.tsx`), `color-scheme` de `CampoFecha.tsx`, `VentanaDialogo.tsx` y los dos modales propios.
3. **Cinco paletas** con los valores de la muestra, ajustadas por contraste.
4. **Preferencia y arranque sin parpadeo:** script en línea en el `<head>` de `index.html` (con `try/catch`, lista blanca de los cinco identificadores y respaldo "Oscuro") que fija `data-theme` antes de pintar; un proveedor de React que inicializa su estado leyendo `data-theme` y guarda la elección en `localStorage`.
5. **Selector "Tema"** (`<select>` nativo con los cinco nombres) en la barra en línea desde `md` y dentro del menú desplegable por debajo, para todos los roles y para el visitante.
6. **Estilo sobrio**, acotado a la presentación de los elementos que ya existen:
   - Estados (de reserva en el historial, "Mis reservas" y la página del invitado; de cobro en el chip de la tarjeta): palabra con una línea fina del color del estado, sin fondo lleno. El texto sigue siendo el mismo.
   - Bordes de 1 px con el token de borde; sin sombras marcadas ni degradados.
   - Radio de 6 px en botones, campos y chips; radio moderado (a fijar en el diseño, 8 px como máximo) en tarjetas, paneles y ventanas.
   - Botones sobrios: primario con fondo de acento plano; secundario con superficie y borde; destructivo con texto y borde de error (fondo lleno solo en la confirmación de una acción destructiva, si el diseño lo justifica).
7. **Corrección de contrastes** que hoy fallan (lista de la exploración: `slate-500` sobre `slate-900`, `slate-600` sobre `slate-950`, blanco sobre `emerald-600` y `emerald-500`), que desaparecen al pasar a los tokens verificados.
8. **Verificación sin pruebas de frontend:** un script de Node que calcula la relación de contraste WCAG de una lista declarada de pares por tema, y una búsqueda que exige cero clases de paleta en `frontend/src`; además lint, build y guiones en el navegador.

### Límite del cambio de estilo (para que no derive en rediseño)

El estilo cambia color, borde, radio, sombra y peso tipográfico de los elementos existentes, y nada más. Concretamente NO cambia:

- Disposición, orden, cantidad ni ubicación de elementos, pestañas, secciones o columnas.
- Dimensiones fijadas por spec: filas de la grilla de igual alto (~112 px más borde, ADM-044), columnas de 200 px como mínimo, áreas táctiles de 40 a 44 px, la barra sin desborde a 320, 360 y 412 px (ADM-056).
- Textos, rótulos, mensajes, iconos, flujos, cantidad de clics, foco, teclado ni comportamiento de los diálogos.
- Tipografía (familia y tamaños), salvo el peso de los rótulos de estado.

Un ajuste que necesite mover o redimensionar algo queda fuera y se anota para un cambio posterior.

### Fuera de alcance

- Colores por estado de la reserva en las tarjetas de la "Grilla del Día", filtros por estado del dueño, animaciones de "Estadísticas", filtro de "Ingresos por día" y grilla horizontal: todo es del N.º 18. En este cambio la tarjeta de la grilla solo pasa su chip de cobro al estilo nuevo y conserva la atenuación de `COMPLETED`; no gana una línea por estado de la reserva (la de la muestra ilustra el estilo y la usará el N.º 18).
- Guardar la preferencia en la cuenta (N.º 20) y seguir `prefers-color-scheme`.
- Más temas, temas por negocio, marca visual del negocio (logo, colores; fuera de alcance de `negocios`) y un editor de colores.
- Rediseño de disposición o de flujos, nuevas pantallas y cambios de textos.
- Backend, API y base de datos.
- Pruebas automáticas del frontend (N.º 23 `calidad-ci`).

## Capacidades

### Capacidades nuevas

Ninguna. No se crea un dominio nuevo: el tema es transversal y se especifica en `administracion`, donde ya viven la barra y el menú (ADM-056 y ADM-057).

### Capacidades modificadas

- `administracion`:
  - **ADM-059 (nuevo): tema visual de toda la aplicación.** Cinco temas con sus nombres, "Oscuro" por defecto y de respaldo ante un valor ausente, desconocido o ilegible; preferencia por navegador, también para el visitante; aplicada antes de pintar (sin parpadeo); sin seguir `prefers-color-scheme`; `color-scheme` coherente; contraste AA en los cinco temas (4,5:1 para texto normal y 3:1 para texto grande, bordes de controles y elementos gráficos).
  - **ADM-060 (nuevo, a confirmar en specs): estilo visual común.** Estados como palabra con línea fina, sin fondo lleno; bordes finos; radio de 6 px en controles. Puede fusionarse en ADM-059 si la fase de specs lo prefiere; se propone aparte para que cada requisito exprese una sola regla.
  - **ADM-056 (modificado):** el panel desplegable incluye el selector "Tema" por debajo de `md`, con las mismas reglas de foco, `Esc`, área táctil y cierre (elegir un tema no tiene por qué cerrar el panel: lo decide el diseño).
  - **ADM-057 (modificado):** la lista exclusiva de opciones por rol agrega "Tema" para los cuatro casos (visitante, `JUGADOR`, `DUENO` y `SUPER_ADMIN`), en una posición fija.
  - **ADM-013 (modificado, solo la frase del color):** los colores por estado pasan de nombres de matiz de Tailwind ("ámbar", "verde", "rojo", "gris") a los tokens de estado de cada tema (aviso, éxito, error y neutro), con la presentación de ADM-060. Las etiquetas, el escenario "Color por estado" y lo demás no cambian. El N.º 18 vuelve a modificar ADM-013 por los filtros; no se pisan.
  - **ADM-042 (modificado):** el contraste de 3:1 de los elementos gráficos se exige en los cinco temas (pasa de DEBERÍA a DEBE, porque se verifica con el script).
- `reservas`:
  - **RES-021 (modificado):** una frase que remite a ADM-059 y ADM-060 para "Mis reservas" (tema y presentación del estado).

Requisitos revisados que NO se modifican, pero que el cambio de estilo debe respetar (restricciones para el diseño y la verificación):

- ADM-012 y ADM-051: la celda "Bloqueado" se distingue sin depender solo del color, por rótulo, ícono y un patrón o borde propio. Como las reservas también ganan líneas finas, el bloqueo conserva un patrón distinto (el rayado o un borde punteado), no solo otra línea.
- ADM-044 y ADM-025: "chip" designa el bloque de una línea con el texto del cobro, no una píldora con fondo; pasar a palabra con línea fina no cambia el requisito. Se aclara en ADM-060.
- ADM-040: el sentido de la comparación no depende solo del color (flecha y signo): sin cambios.
- ADM-048 y ADM-049: el botón del modo activo y la selección se distinguen sin depender solo del color: el estilo sobrio conserva borde y marca.
- ADM-009 y NEG-029: el nombre del negocio en la barra no cambia.

## Enfoque

Tokens semánticos por `[data-theme]` expuestos con `@theme inline` (enfoque A de la exploración), migrando primero sin cambio visual y aplicando después paletas y estilo:

1. **Migración visualmente neutra (T1 a T4):** el tema por defecto toma provisionalmente los valores actuales, así que cada tramo reemplaza clases de paleta por tokens sin cambiar lo que se ve (salvo los contrastes corregidos, si el diseño decide adelantarlos). Así cualquier commit intermedio se puede integrar en `main` al cerrar el día sin publicar un tema a medias, y la revisión de cada tramo es mecánica. En esta fase los tres mapas de estado se reúnen en un único módulo y los radios pasan a tokens, para que el estilo de T6 cambie pocos lugares.
2. **Temas y selector (T5):** valores de las cinco paletas, ajustes de contraste, script del `<head>`, proveedor, selector y `color-scheme`. A partir de aquí se ve el Oscuro nuevo.
3. **Estilo (T6):** presentación de estados como palabra con línea, botones sobrios, valores de radio y bordes.

Alternativas descartadas (de la exploración): sobrescribir la paleta de Tailwind por tema (rompe `text-white` y `slate-950`, que cumple tres roles, y no da semántica) y variantes `dark:` (no escalan a cinco temas). También se descarta migrar y reestilar pantalla por pantalla: deja commits con dos estilos mezclados y bloquea la integración en `main` durante días.

El diseño debe verificar con Context7 `@theme inline` y la emisión de variables de Tailwind 4.3.3 (la exploración usó la documentación oficial sin Context7).

## Tramos y estimación

La exploración estimó de 1.300 a 1.500 líneas para tres temas sin estilo. Con dos temas más (unas 60 a 80 líneas de CSS y pares del script de contraste), los radios y botones (unas 159 clases de radio en 30 archivos, en su mayoría en líneas que ya se tocan por color) y el módulo único de estados, la estimación pasa a **unas 1.800 a 2.300 líneas cambiadas** (agregadas más borradas). Riesgo alto contra el presupuesto de 400: se recomiendan tramos encadenados, un commit por tramo en `desarrollo`, sin PR.

| Tramo | Contenido | Líneas estimadas |
|---|---|---|
| T1 | Tokens y radios en `index.css` (valores actuales), armazón compartido (`Navbar`, `VentanaDialogo`, `CampoFecha`, `ProtectedRoute`, `RaizDelSitio`), `LoginPage`, `RegistroPage`; script de contraste y búsqueda de clases de paleta | ~380 |
| T2 | Pantallas del jugador y del invitado (`BookingsPage`, `MyBookingsPage`, `ReservaInvitadoPage`) y módulo único de estados | ~300 |
| T3 | `AdminDashboard` y celdas de la grilla (tarjeta, bloqueo, libre, barra y detalles) | ~400 |
| T4 | Secciones del panel, editor de horarios, formulario de cancha, estadísticas, gráficos (SVG y `graficos.ts`) y `cobroPanel.ts` | ~400 |
| T5 | Cinco paletas con ajustes de contraste, script del `<head>`, proveedor, selector y `color-scheme` | ~350 |
| T6 | Estilo: estados como palabra con línea, botones sobrios, valores de radio y bordes | ~300 |

Si `AdminDashboard.tsx` (121 líneas con color) hace pasar T3 de 400, se parte en T3a (tabla y celdas) y T3b (resto del panel). Regla acordada en el N.º 16: medir cada tramo y consultar si pasa de 400.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `frontend/src/index.css` | Modificado | Tokens, cinco temas, `@theme inline`, radios y `color-scheme` |
| `frontend/index.html` | Modificado | Script en línea que fija `data-theme` antes de pintar |
| `frontend/src/context/` | Nuevo | Proveedor del tema (estado inicial leído de `data-theme`) |
| `frontend/src/utils/` | Nuevo y modificado | Regla pura del tema (lista blanca, respaldo) y módulo único de estados; `cobroPanel.ts` y `graficos.ts` a tokens |
| `frontend/src/components/Navbar.tsx` | Modificado | Selector "Tema" en la barra y en el menú |
| `frontend/src/pages/*.tsx` y `frontend/src/components/*.tsx` | Modificado | 37 archivos de clases de paleta a tokens; radios y estados |
| Script de verificación (ubicación a definir en el diseño) | Nuevo | Contraste WCAG por tema y búsqueda de clases de paleta |
| `openspec/specs/administracion`, `openspec/specs/reservas` | Modificado al archivar | ADM-059, ADM-060, ADM-056, ADM-057, ADM-013, ADM-042 y RES-021 |
| Backend y base de datos | Sin cambios | — |

## Supuestos

1. Identificadores guardados: `claro`, `oscuro`, `lino`, `bosque-suave` y `cacao`, bajo una única clave de `localStorage` (el nombre lo fija el diseño). Un valor ausente, desconocido o un `localStorage` inaccesible (navegación privada o bloqueo) caen en "Oscuro" sin error visible.
2. Orden del selector: Oscuro, Claro, Lino, Bosque suave y Cacao (el por defecto primero). Rótulo visible "Tema".
3. Posición: por encima de `md`, al final de la barra en línea; por debajo, la última opción del panel. Si a `md` con rol `DUENO` no entra sin desborde, el diseño puede proponer otra forma compacta sin agregar opciones.
4. Cambiar de tema aplica de inmediato en la pestaña actual; no se sincroniza en vivo con otras pestañas abiertas (lo hacen al recargar).
5. El tema no cambia por negocio ni por rol.
6. Los nombres de los temas no se traducen ni se explican en la interfaz.

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Las paletas apagadas no alcanzan AA en algún par (estado sobre superficie, texto suave, acento con su texto, gráficos a 3:1) | Media | Script de contraste con la lista de pares por tema; se ajusta el tono mínimo necesario y se registra cada ajuste respecto de la muestra |
| El estilo deriva en rediseño (mover elementos, cambiar tamaños) | Media | Límite explícito del estilo; la verificación compara medidas de ADM-044 y ADM-056 antes y después |
| El bloqueo deja de distinguirse de una reserva en escala de grises al pasar todo a líneas finas | Media | Conservar un patrón propio (rayado o punteado) y repetir el escenario "Bloqueo distinguible sin color" en los cinco temas |
| Invadir el N.º 18 (colores por estado en la grilla) | Media | Fuera de alcance explícito: la tarjeta no gana línea por estado de la reserva |
| `slate-950` y `text-white` con varios roles: un reemplazo mecánico asigna el token equivocado | Alta | Migración por rol (fondo, campo, texto sobre acento) y revisión en el tema claro durante T5 |
| Parpadeo al cargar o script incompatible con una futura CSP | Baja | Script mínimo con `try/catch`; la CSP se trata en `despliegue` (N.º 24) |
| Ancho de la barra a `md` con rol `DUENO` al sumar el selector | Media | Guion de medición a 768 px con nombre de negocio largo |
| Tamaño: los tramos suelen pesar más de lo estimado | Alta | Medir cada tramo y consultar si pasa de 400; partir T3 |
| Tailwind 4.3.3 no emite variables referenciadas solo desde CSS propio | Baja | Se confirma en el build de T1, antes de migrar pantallas |
| Sin pruebas de frontend: regresiones visuales | Media | Guiones en el navegador en los cinco temas y regresión de los guiones de `tarjetas-grilla-filtro-cancha` y `bloqueo-de-turnos` |

## Plan de reversa

- Solo frontend: sin migraciones, sin cambios de API y sin datos en el servidor.
- Cada tramo es un commit propio en `desarrollo`; se revierte con `git revert` del tramo, en orden inverso.
- Como T1 a T4 son visualmente neutros, revertir T6 y T5 devuelve el aspecto actual con los tokens ya puestos; revertir todo devuelve las clases de paleta.
- La clave de `localStorage` que queda en los navegadores es inocua: la versión anterior la ignora. No hace falta limpiarla.
- Si un tema concreto falla en producción, se puede quitar de la lista blanca: quien lo tenía guardado cae en "Oscuro".

## Dependencias

- Ninguna de backend ni de otros cambios. El N.º 18 depende de este (usa sus tokens de estado).
- Consultas a Context7 antes de T1 (Tailwind 4.3.3: `@theme inline`, `color-scheme`) y antes de T5 (React 19: estado inicial del proveedor sin `setState` síncrono en un efecto).

## Criterios de éxito

- [ ] La búsqueda de clases de paleta de Tailwind (`slate`, `emerald`, `red`, `amber`, `violet`, `sky`, `blue`, `rose`, `white`, `black` y colores arbitrarios) en `frontend/src` da cero resultados, salvo excepciones declaradas en el diseño.
- [ ] El script de contraste pasa en los cinco temas: 4,5:1 para texto normal, 3:1 para texto grande, bordes de controles y elementos gráficos (ADM-042).
- [ ] Sin preferencia guardada, la aplicación abre en "Oscuro"; con un valor desconocido o sin `localStorage`, también.
- [ ] La elección persiste al recargar y no hay parpadeo de otro tema al cargar (guion en el navegador con recarga forzada).
- [ ] El visitante, el jugador, el dueño y el `SUPER_ADMIN` pueden elegir tema desde la barra y desde el menú (ADM-056 y ADM-057).
- [ ] Los estados se muestran como palabra con línea fina, sin fondo lleno, en el historial, "Mis reservas", la página del invitado y el chip de cobro; botones y campos con radio de 6 px.
- [ ] Sin cambios de disposición: filas de la grilla iguales con tolerancia de 1 px (ADM-044), columnas de 200 px como mínimo, sin desborde a 320, 360 y 412 px, áreas táctiles intactas.
- [ ] El bloqueo se distingue de una reserva y de una celda libre en escala de grises en los cinco temas.
- [ ] Lint y build del frontend correctos en cada tramo; regresión de los guiones G1 a G4 de `tarjetas-grilla-filtro-cancha` y de `bloqueo-de-turnos` sin defectos en el tema por defecto, y recorrido de las pantallas principales en los otros cuatro.
- [ ] Ningún archivo de backend modificado.

## Preguntas abiertas para el orquestador

Ninguna bloquea las specs ni el diseño; se informan como supuestos (sección "Supuestos") para que el usuario los objete si no está de acuerdo:

1. Posición y orden del selector en la barra y en el menú (supuestos 2 y 3).
2. Si elegir un tema desde el menú desplegable lo cierra o lo deja abierto (se propone dejarlo abierto para comparar temas; lo cierra la regla general de ADM-056 al elegir un enlace o botón).
3. Si ADM-060 va aparte o dentro de ADM-059 (decisión de la fase de specs).
