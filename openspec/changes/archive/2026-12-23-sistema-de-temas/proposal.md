# Propuesta: sistema-de-temas (N.º 17)

Fecha: 2026-12-21; enmendada el 2026-12-22. Base: `desarrollo` en `ac3a19b` (T1 aplicado sobre `1db0059`, sin commitear). Insumos: `exploration.md` (Engram #273), `muestra-temas.html` (paletas aprobadas), las decisiones del usuario del 2026-12-21 y la decisión del 2026-12-22 (tema por negocio), que prevalecen sobre la fila 17 de la hoja de ruta y sobre la exploración. Espejo en Engram: `sdd/sistema-de-temas/proposal`.

> **Enmienda del 2026-12-22.** El tema deja de ser una preferencia de cada visitante guardada en el navegador: lo elige el dueño para su negocio y se guarda en el servidor. Cambian la intención, el alcance (entra el backend), el arranque sin parpadeo, la ubicación del selector, los tramos T5a y T5b, los riesgos, la reversa y los criterios de éxito. No cambian los cinco temas, los tokens, la migración de T1 a T4 ni el estilo sobrio de T6. T1 ya aplicado (tokens `--tema-*` en `index.css`, `estilosEstado.ts` y `verificar:paleta`) no se toca. La sección "Impacto en los artefactos siguientes" guía a specs, diseño y tareas.

## Intención

El usuario quiere que la aplicación se vea más limpia y profesional. La paleta actual (azul noche `slate` con verde neón `emerald`, cajas de color llenas y mucho redondeo) le parece genérica, "de IA". Además, los colores están fijos como clases de paleta de Tailwind en 37 archivos (964 clases en 481 líneas), sin tokens, así que no se puede ofrecer más de un tema y los cambios de interfaz siguientes (N.º 18) tendrían que rehacer sus colores.

El tema es parte de la imagen de cada negocio: el dueño elige uno de los cinco para su negocio y todos sus clientes lo ven en las páginas de ese negocio. Los clientes no lo cambian.

Por qué ahora: el N.º 18 va a agregar colores por estado en la grilla. Si los tokens y el estilo de estado existen antes, los componentes nuevos nacen con ellos y el contraste se diseña una sola vez.

Éxito: cinco temas sobrios; cada negocio con su tema, elegido solo por su dueño y "Oscuro" por defecto; las pantallas que no pertenecen a un negocio siempre en "Oscuro"; ninguna clase de paleta en `frontend/src`; contraste AA verificado en los cinco; estados presentados como palabra con línea fina en lugar de cajas llenas; y sin cambios de disposición ni de flujos.

## Decisiones del usuario

### 2026-12-21 (vigentes)

1. Cinco temas: **Oscuro**, **Claro**, **Lino**, **Bosque suave** y **Cacao**. Reemplazan a Dark, Light y Neutro de la hoja de ruta. Los valores de partida son los de `muestra-temas.html`; se ajustan solo lo necesario para cumplir el contraste.
2. El tema oscuro actual se reemplaza y no se conserva como opción. El nuevo "Oscuro" es el tema por defecto y el de respaldo. Nada llamativo: tonos apagados, limpios y agradables a la vista.
3. El cambio incluye estilo además de color (alcance acotado más abajo).
4. Se mantiene de los supuestos informados: no se sigue `prefers-color-scheme` y se corrigen los contrastes que hoy fallan. **Quedan sin efecto por la decisión del 2026-12-22:** preferencia en `localStorage` por navegador, elección del visitante y "guardarla en la cuenta en el N.º 20".

Temas claros: Claro y Lino. Temas oscuros: Oscuro, Bosque suave y Cacao. Cada tema declara su `color-scheme` para que los controles nativos (campo de fecha, `select`, barras de desplazamiento) coincidan.

### 2026-12-22 (prevalece)

5. **El tema lo elige el dueño (`DUENO`) para su negocio** y se guarda en el servidor. Jugador, invitado y visitante no pueden cambiarlo ni ven un selector. El `SUPER_ADMIN` tampoco elige el tema de un negocio.
6. **"Oscuro" es el valor por defecto de todo negocio**, existente o nuevo, y el tema fijo de las pantallas que no pertenecen a un negocio: ingreso, registro, "Mis reservas" (mezcla negocios), la raíz mientras redirige y las pantallas del súper admin (hoy no existen en el frontend).
7. **Cuando el dueño cambia el tema, todas las páginas de su negocio lo muestran a todos:** la página pública de turnos (`/:slug`, también por una dirección anterior), la reserva de invitado (`/reserva/<código>`) de ese negocio y su panel (`/admin`).

## Alcance

### Incluido

1. **Tokens semánticos** (enfoque A de la exploración; aplicado en T1): variables CSS por `[data-theme]` en `frontend/src/index.css`, expuestas a Tailwind con `@theme inline`. Familias mínimas: fondo, superficie, superficie alta, campo, borde, borde fuerte, cuatro niveles de texto, acento (con su variante al pasar el puntero y su texto), texto sobre acento, estados (éxito, aviso, error, información, bloqueo, devuelto, neutro), velo de modales y radios.
2. **Migración de los 37 archivos** de `frontend/src` a los tokens, incluidos los casos especiales: rayado "Fuera de horario" (`AdminDashboard.tsx`), SVG de `GraficoColumnas.tsx` y series de `utils/graficos.ts`, chips de `utils/cobroPanel.ts`, los tres mapas de estado repetidos (`AdminDashboard.tsx`, `MyBookingsPage.tsx`, `ReservaInvitadoPage.tsx`), `color-scheme` de `CampoFecha.tsx`, `VentanaDialogo.tsx` y los dos modales propios.
3. **Cinco paletas** con los valores de la muestra, ajustadas por contraste.
4. **Tema del negocio en el servidor (nuevo, backend):**
   - Campo de tema en el modelo `Negocio` (`backend/prisma/schema.prisma`) con migración Prisma y valor por defecto `oscuro`: los negocios existentes quedan en "Oscuro" y el alta (NEG-007) no pide tema.
   - Lista blanca de los cinco identificadores validada con Zod. Representación en la base (enum de Prisma con `@map` a los identificadores del frontend, como `PoliticaCobro`, o texto con lista blanca) a decidir en el diseño.
   - Edición solo por el `DUENO` de su propio negocio: el negocio sale siempre del token (`obtenerIdNegocio(req)`, `soloDueno`), nunca del cuerpo. **Recomendación: ruta propia `PATCH /api/v1/admin/tema`**, con el precedente de `PATCH /api/v1/admin/politica-cobro`, en lugar de extender `PATCH /api/v1/admin/negocio`. Motivos: `editarDelDueno` corre entero bajo el bloqueo global de slugs `pg_advisory_xact_lock(5, 0)` y en una transacción que no necesita el tema; ADM-053 exige "al menos `nombre` o `slug`" y dice que cualquier otro campo no tiene efecto (habría que reescribir su contrato y sus mensajes); y la sección del panel guarda el tema aparte del nombre y la dirección. Alternativa: extender `PATCH /admin/negocio` (una ruta menos, pero mezcla el tema con el bloqueo y modifica ADM-053).
   - Lectura: `tema` en la vista pública `GET /api/v1/negocios/:slug` (NEG-006; la usan la página de turnos y, ya hoy, la reserva de invitado para el nombre de la barra) y en `GET /api/v1/admin/negocio` (ADM-052; el panel ya la consulta al iniciar sesión el dueño desde `NegocioProvider`). Así no hace falta una consulta nueva para aplicar el tema.
   - TDD estricto en el backend: `npm run test:unit` para iterar y `npm test` contra `reservas_prueba` para lo que usa la base.
5. **Tema según la pantalla (frontend):** una regla pura decide el tema vigente a partir de la ruta, el rol y los datos ya resueltos por `NegocioProvider`:
   - `/:slug` y `/reserva/<código>`: el tema del negocio de la pantalla (el que la página informa con `informarNegocioDeLaPantalla`, que pasa a llevar también el tema).
   - `/admin` con rol `DUENO`: el tema de su negocio (`negocioDelDueno`).
   - Cualquier otra pantalla, un negocio inexistente o inactivo (404), un error de red o la espera de la respuesta sin caché: "Oscuro".
   - **No se usa el "último negocio visitado"** (`ultimoNegocio`, NEG-030) para el tema: ese dato sigue rigiendo solo el nombre de la barra. Una pantalla sin negocio va en "Oscuro" aunque la barra muestre el nombre del último visitado.
   - El tema se reutiliza desde `NegocioProvider` (ya distingue pantalla, rol, negocio de la pantalla y negocio del dueño con `pantallaDeRuta` y `negocioAMostrar`); no hace falta un estado independiente de la sesión como el `TemaProvider` del diseño anterior.
6. **Arranque sin parpadeo con el tema en el servidor:** el navegador pasa a ser **caché, no preferencia**. El script en línea del `<head>` (con `try/catch` y lista blanca) fija `data-theme` antes de pintar con el último tema conocido para esa pantalla: por slug para `/:slug`, una entrada del panel para `/admin`, y "Oscuro" para las rutas fijas sin negocio o sin caché. Al llegar la respuesta de la API, el tema real reemplaza al de la caché y la actualiza. Consecuencias aceptadas: la primera visita a un negocio con tema distinto de "Oscuro" muestra "Oscuro" hasta que responde la API, y tras un cambio del dueño un cliente con caché ve el tema anterior hasta esa respuesta. La reserva de invitado no conoce el slug antes de la API; el diseño decide si guarda caché por código o acepta ese destello. Ninguna caché inválida o inaccesible muestra un error (cae en "Oscuro").
7. **Sección "Tema" en el panel del dueño** (en lugar del selector de la barra): propuesta en la pestaña "Canchas", junto a "Datos del negocio" y "Política de cobro" (`AdminDashboard.tsx:1234-1238`), con los cinco temas por nombre y un botón "Guardar tema", como "Guardar política". Al guardar, el panel del dueño cambia de inmediato y el resto de las páginas de su negocio lo muestran a sus clientes en la siguiente carga.
8. **Sin selector en la barra ni en el menú** para ningún rol: ADM-056 y ADM-057 quedan como están vigentes.
9. **Estilo sobrio**, acotado a la presentación de los elementos que ya existen:
   - Estados (de reserva en el historial, "Mis reservas" y la página del invitado; de cobro en el chip de la tarjeta): palabra con una línea fina del color del estado, sin fondo lleno. El texto sigue siendo el mismo.
   - Bordes de 1 px con el token de borde; sin sombras marcadas ni degradados.
   - Radio de 6 px en botones, campos y chips; radio moderado (8 px como máximo) en tarjetas, paneles y ventanas.
   - Botones sobrios: primario con fondo de acento plano; secundario con superficie y borde; destructivo con texto y borde de error.
10. **Corrección de contrastes** que hoy fallan (lista de la exploración), que desaparecen al pasar a los tokens verificados.
11. **Verificación:** en el frontend, sin pruebas automáticas, el script de contraste WCAG por tema, `verificar:paleta` en cero, lint, build y guiones en el navegador; en el backend, pruebas unitarias y con base (TDD estricto).

### Límite del cambio de estilo (para que no derive en rediseño)

El estilo cambia color, borde, radio, sombra y peso tipográfico de los elementos existentes, y nada más. Concretamente NO cambia:

- Disposición, orden, cantidad ni ubicación de elementos, pestañas, secciones o columnas (la sección "Tema" es la única pieza nueva de interfaz y se suma a una pestaña existente).
- Dimensiones fijadas por spec: filas de la grilla de igual alto (~112 px más borde, ADM-044), columnas de 200 px como mínimo, áreas táctiles de 40 a 44 px, la barra sin desborde a 320, 360 y 412 px (ADM-056).
- Textos, rótulos, mensajes, iconos, flujos, cantidad de clics, foco, teclado ni comportamiento de los diálogos.
- Tipografía (familia y tamaños), salvo el peso de los rótulos de estado.

### Fuera de alcance

- Colores por estado de la reserva en las tarjetas de la "Grilla del Día", filtros por estado del dueño, animaciones de "Estadísticas", filtro de "Ingresos por día" y grilla horizontal: todo es del N.º 18. La tarjeta de la grilla solo pasa su chip de cobro al estilo nuevo y conserva la atenuación de `COMPLETED`.
- **Elección del tema por el cliente** (jugador, invitado o visitante) y la **variante híbrida** en la que el jugador alterna entre claro y oscuro sobre el tema del negocio: descartadas por ahora; quedan como posible mejora futura.
- Tema por usuario o en la cuenta (antes previsto para el N.º 20), seguir `prefers-color-scheme` y sincronizar en vivo otras pestañas abiertas.
- Más temas, marca visual del negocio (logo, colores propios) y un editor de colores.
- Elección del tema de un negocio por el `SUPER_ADMIN` y pantallas del súper admin (N.º 21).
- Rediseño de disposición o de flujos, nuevas pantallas y cambios de textos.
- Pruebas automáticas del frontend (N.º 23 `calidad-ci`).

## Capacidades

### Capacidades nuevas

Ninguna. El tema del negocio se especifica en `negocios` (modelo, valor por defecto, vista pública) y en `administracion` (edición por el dueño, sección del panel, tema según la pantalla y estilo).

### Capacidades modificadas

- `negocios`:
  - **NEG-034 (nuevo, a confirmar en specs): tema del negocio.** Cada negocio tiene uno de los cinco temas; "Oscuro" por defecto para los existentes y los nuevos; lista blanca; solo lo cambia su dueño. Precedente de forma: NEG-024 (política de cobro).
  - **NEG-006 (modificado):** la consulta pública agrega `tema`.
  - **NEG-001 y NEG-007:** revisar en specs si el modelo y el alta deben nombrar el campo (el alta no lo pide; toma el valor por defecto).
- `administracion`:
  - **ADM-059 (reescrito respecto de la delta vigente): tema visual por negocio.** Cinco temas; tema del negocio en sus páginas (turnos, reserva de invitado y panel); "Oscuro" en las pantallas sin negocio y como respaldo; el cliente no lo elige; caché en el navegador sin parpadeo para el tema conocido; sin `prefers-color-scheme`; `color-scheme` coherente; contraste AA en los cinco temas.
  - **ADM-061 (nuevo, a confirmar en specs): edición del tema por el dueño.** API de edición (acceso solo `DUENO`, aislamiento entre negocios, 400 ante un identificador fuera de la lista) y sección "Tema" del panel. Precedente: ADM-024 (política de cobro en el panel). La fase de specs decide si la API va aquí o en un requisito aparte, como ADM-053 y ADM-054.
  - **ADM-052 (modificado):** `GET /admin/negocio` agrega `tema` (hoy excluye explícitamente la política de cobro; el tema es un dato editable de la sección del dueño).
  - **ADM-060, ADM-013, ADM-034 y ADM-042:** sin cambios respecto de la delta vigente (estilo, color de estado por token, campo de fecha según el tema y gráficos a 3:1 en los cinco temas).
  - **ADM-056 y ADM-057: salen de la delta.** Quedan como están vigentes (sin selector "Tema"; vuelve la exigencia de desborde de la spec vigente).
- `reservas`:
  - **RES-021 (modificado):** "Mis reservas" se muestra siempre en "Oscuro" (mezcla negocios) y con la presentación de estado de ADM-060; el escenario "Estado en el tema elegido" se reescribe.
  - Revisar en specs si la reserva de invitado (`/reserva/<código>`) necesita mencionar el tema de su negocio en su requisito o si basta con ADM-059.

Requisitos revisados que NO se modifican, pero que el cambio debe respetar:

- ADM-012 y ADM-051: la celda "Bloqueado" se distingue sin depender solo del color (rótulo, ícono y un patrón o borde propio).
- ADM-044 y ADM-025: "chip" designa el bloque de una línea con el texto del cobro, no una píldora con fondo.
- ADM-040: el sentido de la comparación no depende solo del color.
- ADM-048 y ADM-049: el botón del modo activo y la selección se distinguen sin depender solo del color.
- ADM-009, NEG-029 y NEG-030: el nombre de la barra y el último negocio visitado no cambian; el tema no usa el último visitado.
- ADM-053 y ADM-054: si se adopta la ruta propia, no cambian (salvo, opcionalmente, nombrar `tema` entre los campos sin efecto de `PATCH /admin/negocio`).
- Reglas multi-tenant de AGENTS.md: el dueño solo edita su propio negocio; el negocio sale del token.

## Enfoque

Tokens semánticos por `[data-theme]` expuestos con `@theme inline` (enfoque A de la exploración), migrando primero sin cambio visual y aplicando después paletas, tema del negocio y estilo:

1. **Migración visualmente neutra (T1 a T4):** sin cambios por la enmienda. T1 ya está aplicado.
2. **Paletas y arranque (T5a):** las cinco paletas, el script de contraste y el script del `<head>`, que ahora lee la caché por pantalla en lugar de una preferencia.
3. **Tema del negocio en el servidor (TB, nuevo):** migración, validación, edición por el dueño y exposición en las dos vistas, con TDD estricto. Puede aplicarse en cualquier momento antes de T5b; se recomienda justo antes, para que T5b consuma la API real.
4. **Tema según la pantalla y sección del panel (T5b, rehecho):** regla pura del tema por ruta, integración con `NegocioProvider`, caché, sección "Tema" en "Canchas". Ya no toca la barra ni el menú.
5. **Estilo (T6):** sin cambios.

Alternativas descartadas: sobrescribir la paleta de Tailwind por tema y variantes `dark:` (de la exploración); migrar pantalla por pantalla; extender `PATCH /admin/negocio` (ver alcance 4); usar el último negocio visitado para las pantallas sin negocio (el usuario fijó "Oscuro"); un endpoint nuevo solo para leer el tema (las dos vistas existentes alcanzan).

## Tramos y estimación

Estimación anterior: ~1.900 a 2.400 líneas reales. Con la enmienda: **unas 2.200 a 2.800 líneas cambiadas** (agregadas más borradas). Riesgo alto contra el presupuesto de 400: tramos encadenados, un commit por tramo en `desarrollo`, sin PR.

| Tramo | Contenido | Líneas estimadas |
|---|---|---|
| T1 | Tokens, armazón e ingreso (aplicado, sin commitear) | ~280 |
| T2 | Jugador e invitado y módulo único de estados | ~280 |
| T3a | `AdminDashboard.tsx` | ~285 |
| T3b | Celdas, detalles y filtros | ~135 |
| T4 | Secciones, estadísticas y gráficos | ~330 |
| T5a | Cinco paletas, contraste y script del `<head>` con caché por pantalla | ~270 a 300 |
| **TB (nuevo)** | Backend: migración y campo, Zod, `PATCH /admin/tema`, `tema` en `GET /negocios/:slug` y `GET /admin/negocio`; pruebas unitarias y con base (acceso, aislamiento, lista blanca, valor por defecto, vistas) | ~350 a 450 (código ~80 a 100; el resto, pruebas) |
| T5b (rehecho) | Regla pura del tema por ruta, integración con `NegocioProvider` y las páginas, caché, sección "Tema" en el panel y cliente de la API | ~250 a 330 (antes ~170; ya no incluye selector en la barra ni la segunda línea de D8) |
| T6 | Estilo sobrio | ~170 |

> **Nota del diseño (2026-12-22).** El diseño enmendado ajustó este plan: el script del `<head>` pasó de T5a a T5b1 (nace junto con quien escribe la caché), T5b se partió en T5b1 (tema por pantalla y caché) y T5b2 (sección "Tema"), y TB se partió en TB1 (modelo y vistas) y TB2 (edición). Las estimaciones por tramo vigentes son las de `design.md` (sección "Cambios por archivo y tramos": T5a ~255, TB1 ~230, TB2 ~280, T5b1 ~290, T5b2 ~140, total ~2.645); las de esta tabla quedan como referencia histórica.

TB puede pasar de 400 por las pruebas con base (precedente: T1b de `pagina-publica-negocio`, 961 líneas). Regla acordada: medir cada tramo y consultar si pasa de 400 (partir en TB1, modelo y vista pública, y TB2, edición, o `size:exception`).

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `frontend/src/index.css` | Modificado | Tokens, cinco temas, `@theme inline`, radios y `color-scheme` (T1 hecho) |
| `frontend/index.html` | Modificado | Script en línea que fija `data-theme` desde la caché por pantalla |
| `frontend/src/context/NegocioContext.tsx` (y su definición) | Modificado | Expone el tema vigente y lo aplica; el negocio de la pantalla y el del dueño llevan `tema` |
| `frontend/src/utils/` | Nuevo y modificado | Regla pura del tema (lista blanca, respaldo, tema por pantalla, caché); `negocioActual.ts` si se reutiliza `pantallaDeRuta`; módulo de estados; `cobroPanel.ts` y `graficos.ts` a tokens |
| `frontend/src/api/negocios.ts` y `frontend/src/types/index.ts` | Modificado | `tema` en `NegocioVisible` y `NegocioDelDueno`; cliente de `PATCH /admin/tema` |
| `frontend/src/pages/BookingsPage.tsx`, `ReservaInvitadoPage.tsx` | Modificado | Informan el tema de su negocio junto con el nombre |
| `frontend/src/pages/AdminDashboard.tsx` y una sección nueva en `frontend/src/components/` | Modificado y nuevo | Sección "Tema" en la pestaña "Canchas" |
| `frontend/src/components/Navbar.tsx` | Modificado solo por la migración de T1 | Sin selector |
| `frontend/src/pages/*.tsx` y `frontend/src/components/*.tsx` | Modificado | 37 archivos de clases de paleta a tokens; radios y estados |
| `frontend/scripts/` | Nuevo | `verificar:paleta` (hecho) y contraste WCAG |
| `backend/prisma/schema.prisma` y `backend/prisma/migrations/` | Modificado y nuevo | Campo de tema en `Negocio` con valor por defecto `oscuro` |
| `backend/src/modules/admin/` (`admin.routes.ts`, controlador, DTO, servicio) | Modificado | `PATCH /admin/tema` bajo `soloDueno` |
| `backend/src/modules/negocios/` (`negocio.service.ts`, `negocio.controller.ts`) | Modificado | `tema` en `resolverPorSlug` y la vista pública, y en `leerNegocioDelDueno` |
| `backend/prisma/seed.ts` | Revisar | La semilla toma el valor por defecto; ajustar solo si fija campos explícitos |
| `openspec/specs/negocios`, `administracion`, `reservas` | Modificado al archivar | Ver "Capacidades" |
| `docs/operacion/despliegue.md`, skills `prisma-migraciones` y `dominio-reservas` | Modificado | Reversa manual de la migración, convención del tema |

## Supuestos

1. Identificadores: `oscuro`, `claro`, `lino`, `bosque-suave` y `cacao`, iguales en la base (o mapeados), la API, el frontend y el script del `<head>`.
2. La sección "Tema" va en la pestaña "Canchas", junto a "Datos del negocio" y "Política de cobro"; orden de las opciones: Oscuro, Claro, Lino, Bosque suave y Cacao.
3. El tema se guarda con un botón explícito ("Guardar tema") y se aplica al panel del dueño al confirmarse el guardado; no hay vista previa antes de guardar (ver la decisión abierta).
4. Las otras páginas abiertas del negocio (de clientes o del propio dueño en otra pestaña) cambian al recargar; no se sincronizan en vivo.
5. Un dueño que visita la página pública de otro negocio ve el tema de ese negocio (el tema sigue a la URL, no al usuario).
6. Una dirección anterior del negocio muestra el tema del negocio vigente (la vista pública ya resuelve al negocio vigente).
7. Los nombres de los temas no se traducen ni se explican en la interfaz.

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Las paletas apagadas no alcanzan AA en algún par | Media | Script de contraste con la lista de pares por tema; ajuste mínimo registrado. Mitiga también que el jugador ya no elija tema: los cinco pasan AA |
| Destello de "Oscuro" en la primera visita a un negocio con otro tema, o del tema anterior tras un cambio del dueño | Alta (esperado) | Caché por pantalla en el navegador; se acepta y se documenta en ADM-059; el guion mide el arranque con y sin caché |
| El script del `<head>` duplica la lista de rutas fijas de `pantallaDeRuta` y la lista blanca (tercera copia con el backend) | Media | Comprobación de coincidencia de identificadores y rutas en el script de verificación; comentario de copia en cada lugar |
| Un dueño cambia el tema de otro negocio | Baja | Negocio tomado siempre del token (`soloDueno`, `obtenerIdNegocio`); pruebas de aislamiento con base; el cuerpo solo acepta `tema` |
| Valor de tema fuera de la lista en la base o en la respuesta | Baja | Zod en la entrada, restricción en la base (enum o `CHECK`) y respaldo "Oscuro" en el frontend |
| El tema se resuelve tarde en el panel (consulta del dueño en curso o con error) | Media | Caché del panel; ante error, "Oscuro"; el panel no espera al tema para funcionar |
| El estilo deriva en rediseño | Media | Límite explícito del estilo; la verificación compara medidas de ADM-044 y ADM-056 antes y después |
| El bloqueo deja de distinguirse en escala de grises | Media | Patrón propio (rayado o punteado) y escenario repetido en los cinco temas |
| Invadir el N.º 18 | Media | Fuera de alcance explícito |
| `slate-950` y `text-white` con varios roles | Alta | Migración por rol y revisión en el tema claro durante T5a |
| Tamaño: TB con pruebas con base supera 400 | Alta | Medir y consultar; partir TB en dos |
| Script en línea incompatible con una futura CSP | Baja | Script mínimo con `try/catch`; la CSP se trata en `despliegue` (N.º 24) |
| Sin pruebas de frontend: regresiones visuales | Media | Guiones en el navegador en los cinco temas y regresión de los guiones de `tarjetas-grilla-filtro-cancha` y `bloqueo-de-turnos` |

## Plan de reversa

- Cada tramo es un commit propio en `desarrollo`; se revierte con `git revert` del tramo, en orden inverso.
- T1 a T4 son visualmente neutros: revertir T6, T5b, TB y T5a devuelve el aspecto actual con los tokens ya puestos; revertir todo devuelve las clases de paleta.
- **TB tiene migración:** revertir el commit no borra la columna de una base ya migrada. La columna con valor por defecto es inocua para el código anterior (Prisma ignora columnas que el esquema no declara). La reversa manual de la columna (y del enum, si se usa) se documenta en `docs/operacion/despliegue.md`, como las migraciones anteriores.
- Revertir T5b sin TB deja la API exponiendo `tema` sin consumidor: inocuo.
- La caché del navegador es inocua para la versión anterior, que la ignora.
- Si un tema concreto falla en producción, se puede quitar de la lista blanca del frontend: los negocios que lo tienen se ven en "Oscuro" hasta que su dueño elija otro (el backend lo sigue aceptando hasta un cambio propio).

## Dependencias

- La migración de TB se aplica en la base de desarrollo y en `reservas_prueba` antes de correr la API con el código nuevo (lección del 2026-12-21: `P2021` por una migración sin aplicar).
- El N.º 18 depende de este (usa sus tokens de estado).
- Consultas a Context7 antes de TB (Prisma 5.22: `@map` en valores de enum y valores por defecto en la migración; si no indexa 5.22, verificar en ejecución) y antes de T5b (React 19: derivar el tema al renderizar sin `setState` síncrono en un efecto). T1 ya verificó `@theme inline` (tarea 0.3).

## Criterios de éxito

- [ ] La búsqueda de clases de paleta de Tailwind en `frontend/src` da cero resultados, salvo excepciones declaradas en el diseño.
- [ ] El script de contraste pasa en los cinco temas: 4,5:1 para texto normal, 3:1 para texto grande, bordes de controles y elementos gráficos (ADM-042).
- [ ] Un negocio existente y uno nuevo tienen "Oscuro" sin intervención (migración y alta).
- [ ] El dueño cambia el tema desde la sección "Tema" del panel; su panel cambia de inmediato y, al recargar, la página de turnos, la reserva de invitado y una dirección anterior de su negocio muestran el tema nuevo a un visitante sin sesión, a un jugador y a un invitado.
- [ ] Ningún cliente ni el `SUPER_ADMIN` ve un selector de tema; la barra y el menú no cambian (ADM-056 y ADM-057 vigentes).
- [ ] La API rechaza un tema fuera de la lista (400), un usuario que no es `DUENO` (401 o 403 según el caso) y no permite cambiar el tema de otro negocio; las pruebas unitarias y con base pasan (`npm run test:unit` y `npm test` contra `reservas_prueba`), con `tsc` sin errores.
- [ ] Ingreso, registro, "Mis reservas" y la raíz se ven en "Oscuro" aunque el último negocio visitado tenga otro tema.
- [ ] Con caché, recargar la página de un negocio o el panel no muestra ni un fotograma de otro tema; sin caché o con caché ilegible, abre en "Oscuro" sin error y pasa al tema del negocio al responder la API.
- [ ] Los estados se muestran como palabra con línea fina, sin fondo lleno, en el historial, "Mis reservas", la página del invitado y el chip de cobro; botones y campos con radio de 6 px.
- [ ] Sin cambios de disposición: filas de la grilla iguales con tolerancia de 1 px (ADM-044), columnas de 200 px como mínimo, sin desborde a 320, 360 y 412 px, áreas táctiles intactas.
- [ ] El bloqueo se distingue de una reserva y de una celda libre en escala de grises en los cinco temas.
- [ ] Lint y build del frontend correctos en cada tramo; regresión de los guiones de `tarjetas-grilla-filtro-cancha` y `bloqueo-de-turnos` sin defectos en "Oscuro" y recorrido de las pantallas principales en los otros cuatro.

## Impacto en los artefactos siguientes

Para guiar las enmiendas de specs, diseño y tareas (esta propuesta no los modifica):

### Delta specs

- `administracion`:
  - ADM-059: reescribir. Quedan obsoletos la regla "Cualquier persona DEBE poder elegir el tema", la de "preferencia en el navegador, una por navegador" y los escenarios "Primera visita" (menciona el selector), "Elegir un tema", "La preferencia persiste", "Valor guardado desconocido" y "Almacenamiento inaccesible" (pasan a hablar de la caché) y "Sin parpadeo al cargar" (pasa a "con caché"). Se conservan "Sistema operativo en modo claro", "Controles nativos" y "Contraste en los cinco temas".
  - ADM-056 y ADM-057: retirar de la delta (también la exigencia nueva de 768 px y la segunda línea de la barra, que existían solo por el selector).
  - ADM-061 (nuevo): edición del tema por el dueño y sección "Tema".
  - ADM-052: agregar `tema`.
  - ADM-060, ADM-013, ADM-034 y ADM-042: sin cambios. Revisar la introducción de la delta ("elegibles por cualquier persona", "donde ya viven la barra y el menú").
- `negocios` (delta nueva): NEG-034 (nuevo) y NEG-006 (modificado); revisar NEG-001 y NEG-007.
- `reservas`: RES-021 con "Mis reservas" fijo en "Oscuro"; reescribir "Estado en el tema elegido".

### Diseño

- **D5 (arranque sin parpadeo): rehacer.** La clave `tema` como preferencia desaparece; el script lee una caché por pantalla (slug, panel) y aplica "Oscuro" a las rutas fijas. Revisar la nota de que cerrar sesión no borra la clave.
- **D6 (regla pura, proveedor y selector): rehacer.** Se conservan `IdTema`, `TEMAS`, `esTema` y `aplicarTema`; `guardarTema` pasa a escribir la caché; el `TemaProvider` independiente de la sesión, por fuera de `AuthProvider`, queda obsoleto (el tema se deriva en `NegocioProvider` o junto a él); `SelectorTema` en la barra y `opcionesDeNavegacion` con `"tema"` quedan obsoletos; aparece la sección del panel.
- **D7 (`Esc` del menú y del `select`): obsoleto.** No hay `select` en la barra. Confirmar que la sección "Tema" (pestaña "Canchas") no convive con el modo "Bloquear turnos" (pestaña de la grilla).
- **D8 (segunda línea de la barra): obsoleto.** La barra conserva su ancho actual.
- **D4 y D13 (contraste y verificación):** la comprobación de coincidencia de identificadores suma la lista del backend y, si el script del `<head>` replica rutas fijas, también esas rutas.
- **Nuevas decisiones:** representación en la base (enum con `@map` o texto), ruta de edición (recomendada `PATCH /admin/tema`), forma de la caché, tema de la reserva de invitado antes de la API, ubicación del tema en el contexto.
- **Secciones a rehacer:** "Flujo de datos", "Interfaces y contratos" (API y tipos), "Matriz de amenazas" (entrada del servidor y aislamiento), "Migración y despliegue" (ahora hay migración Prisma y reversa manual) y "Cambios por archivo y tramos" (TB).
- D1 a D3, D9 a D12, D14 y D15: sin cambios.

### Tareas

- El encabezado ("Solo frontend: ningún archivo de `backend/` cambia"), la regla de fuera de alcance "backend" y la 9.1 ("confirmar que no cambió `backend/`") quedan obsoletos.
- 6.2 cambia (script con caché); 6.3 suma la coincidencia con el backend.
- La fase 7 (7.1 a 7.6) se rehace: regla del tema por pantalla, integración con `NegocioProvider`, sección "Tema", sin selector en la barra ni D8. Los guiones G1, G2 y G5 cambian (sin `Esc` del selector; la barra no se mide por el selector).
- Fase nueva de TB con TDD estricto (RED, GREEN y REFACTOR), migración aplicada en desarrollo y en `reservas_prueba`, y verificación en ejecución con HTTP real.
- Fase 10: sumar el skill `prisma-migraciones` y la reversa en `docs/operacion/despliegue.md`.
- Fases 0 a 5 y 8: sin cambios (T1 ya aplicado).

## Preguntas abiertas para el orquestador

1. **Vista previa antes de guardar (decisión de producto).** Se propone que el dueño elija el tema y lo confirme con "Guardar tema", y que su panel cambie recién al guardar (supuesto 3), igual que "Política de cobro". La alternativa es que al elegir el panel muestre el tema como vista previa sin publicarlo hasta guardar (más cómodo para comparar, algo más de código y un estado "sin guardar" que hay que revertir al salir). No bloquea specs ni diseño: si el usuario no objeta, rige el supuesto 3.

Supuestos que el usuario puede objetar sin bloquear: ubicación de la sección en "Canchas" (supuesto 2), ruta propia `PATCH /admin/tema` (alcance 4) y el destello aceptado en la primera visita (alcance 6).
