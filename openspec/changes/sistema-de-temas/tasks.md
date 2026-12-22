# Tareas: sistema-de-temas (N.º 17)

Desglose de `proposal.md` (enmendada el 2026-12-22), `design.md` (D1 a D23, con D5 y D6 rehechas, D7 y D8 obsoletas y guiones G0 a G7 rehechos) y las delta specs `specs/administracion` (ADM-059 a ADM-062 nuevos; ADM-013, ADM-034, ADM-042 y ADM-052 modificados), `specs/negocios` (NEG-034 nuevo; NEG-001, NEG-006 y NEG-007 modificados) y `specs/reservas` (RES-021 modificado). El tema ya no es una preferencia del visitante: lo elige el dueño para su negocio, se guarda en el servidor (`negocios.tema`) y el navegador solo lo guarda como caché para pintar sin esperar a la API. ADM-056 y ADM-057 NO cambian (sin selector en la barra).

El cambio toca frontend y backend. Backend (TB1 y TB2): TDD estricto con el skill `testing-backend` (RED observado, GREEN, REFACTOR). Frontend: sin pruebas automáticas ni TDD (`calidad-ci`, N.º 23); se verifica con lint, build, los scripts `verificar:paleta`, `verificar:contraste` y `verificar:temas`, y los guiones en el navegador. Base: `desarrollo` en `ac3a19b`; esta versión se rehízo sobre `b7a71fc` (T1 commiteado).

## Review Workload Forecast

| Campo | Valor |
|---|---|
| Líneas cambiadas estimadas (altas + bajas, sin `openspec/`) | Diseño: ~2.645 en total (con T1) más ~30 a ~50 de las insignias de 8.4 (ahora 11.4). Real probable: ~2.600 a ~3.300 (las pruebas con base de TB1 y TB2 suelen pesar 1,5 a 2 veces lo estimado) |
| Riesgo contra el presupuesto de 400 | Alto para el total; por tramo: Medio en T1 a T4, T5a, TB1, TB2 y T5b1; Bajo en T3b, T5b2 y T6. TB1 y TB2 juntos (~510) superan 400 por las pruebas con base: se parten en dos commits |
| PR encadenados recomendados | Sí (como commits secuenciales por tramo en `desarrollo`, sin PR) |
| División sugerida | 11 commits de código (T1 hecho, T2, T3a, T3b, T4, T5a, TB1, TB2, T5b1, T5b2, T6) más documentación y archivo |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | stacked-to-main, resuelta como práctica fija del proyecto: un commit del usuario por tramo en `desarrollo`, sin PR (integración en `main` por fast-forward al cerrar el día) |

Decision needed before apply: No
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

Cada tramo se mide al cerrarlo (`git diff --numstat` más los archivos nuevos); si pasa de 400, se consulta al usuario (partirlo o `size:exception`).

### Suggested Work Units

"Lint y build" es `npm.cmd run lint` y `npm.cmd run build` desde `frontend`, sin `VITE_API_URL`. "Pruebas del backend" es `npm run test:unit` (iterar) y `npm test` contra `reservas_prueba` con `DATABASE_URL_PRUEBA` definida (con solo `DATABASE_URL` las pruebas con base se omiten y parece verde sin serlo), desde `backend`. La reversa es `git revert` del tramo, en orden inverso; la de la base está en la fase 13 y en `design.md` ("Migración y despliegue").

| Unidad | Objetivo | Commit sugerido | Prueba específica | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|---|
| T1 (~280, hecho) | Tokens, armazón e ingreso | `refactor(frontend): agregar tokens de tema y migrar el armazón y el ingreso` (`b7a71fc`) | Lint, build, CSS emitido (1.3) | G0 de barra, ingreso y registro | Vuelven las clases de paleta del armazón; sin efecto en otras pantallas |
| T2 (~280) | Jugador e invitado | `refactor(frontend): migrar a tokens las pantallas del jugador y del invitado` | Lint, build, `verificar:paleta` | G0 de turnos, "Mis reservas" e invitado | Las tres páginas y sus mapas de estado |
| T3a (~285) | `AdminDashboard.tsx` | `refactor(panel): migrar a tokens el panel del dueño` | Lint, build, `verificar:paleta` | G0 del panel | `AdminDashboard.tsx` y los tonos de seña e invitado |
| T3b (~135) | Celdas, detalles, barra de bloqueo y filtros | `refactor(panel): migrar a tokens las celdas y los detalles de la grilla` | Lint, build, `verificar:paleta` | G0 de grilla y ventanas | Componentes del tramo y `cobroPanel.ts` |
| T4 (~330) | Secciones, estadísticas y gráficos | `refactor(panel): migrar a tokens las secciones y las estadísticas` | Lint, build, `verificar:paleta` en cero | G0 de secciones y G7 | Componentes del tramo y `graficos.ts` |
| T5a (~255) | Cinco paletas (sin script del `<head>`) | `feat(frontend): agregar las cinco paletas de color` | `verificar:contraste`, lint, build | G3 y G7 cambiando `data-theme` a mano | Vuelven los valores provisionales; se quita `--color-*: initial` |
| TB1 (~230) | Tema en el modelo y en las dos vistas | `feat(backend): agregar el tema al negocio y exponerlo en sus vistas` | `npx vitest run tests/temaNegocio.test.ts` (con base) y pruebas del backend completas | `curl` contra el backend en 3101 y `reservas_prueba`: `GET /negocios/:slug` y `GET /admin/negocio` con `tema`; `CHECK` rechaza `'azul'` | Revertir el código; la columna es inocua (reversa manual de la base en la fase 13) |
| TB2 (~280) | `PATCH /admin/tema` | `feat(backend): permitir al dueño cambiar el tema de su negocio` | `npx vitest run tests/temaNegocioDueno.test.ts tests/temaNegocio.test.ts` y pruebas del backend completas | `curl`: 401, 403, 400, 200 por tema, aislamiento A y B, `PATCH /admin/negocio` que ignora `tema`; `migrate deploy` desde cero | Revertir las cuatro piezas de `admin.*`; el resto de TB1 sigue válido |
| T5b1 (~290) | Tema por pantalla, caché y script del `<head>` | `feat(frontend): aplicar el tema del negocio según la pantalla con caché` | Lint, build, los tres scripts | G1 y G2 contra el backend en 3101 | Vuelve `data-theme="oscuro"` fijo; la clave `cacheTemas` queda inocua |
| T5b2 (~140) | Sección "Tema" del panel | `feat(panel): agregar la sección Tema en la pestaña Canchas` | Lint, build, los tres scripts | G5 y G3 repetido | Quita la sección y `cambiarTemaDelNegocio`; el tema guardado sigue aplicándose |
| T6 (~140) | Estilo sobrio | `style(frontend): mostrar los estados como palabra con línea y suavizar radios` | Lint, build, los tres scripts | G4, G5 de disposición, G6 y regresión | Vuelven las insignias teñidas y los radios anteriores |

### Orden y dependencias

- Todo es secuencial, con un solo escritor: fase 0, T1, T2, T3a, T3b, T4, T5a, TB1, TB2, T5b1, T5b2, T6, verificación, documentación y archivo. `utils/estilosEstado.ts`, `index.css`, `NegocioContext.tsx` y `AdminDashboard.tsx` se comparten entre tramos, así que los tramos de frontend no se aplican en paralelo.
- TB1 y TB2 no dependen de los tramos de frontend y podrían aplicarse antes, pero se hacen justo antes de T5b1 (que consume `tema` de las dos vistas) para aplicar la migración en las dos bases cerca de su uso. TB1 va antes que TB2; TB2 debe estar antes de T5b2 (que consume `PATCH /admin/tema`).
- Paralelizable: solo las consultas y capturas de la fase 0 (0.3 a 0.5 entre sí), las comprobaciones 7.1 y 8.1 (orquestador) y la documentación de la fase 13 (13.1 a 13.3).
- T1 a T4 conservan la paleta visible (D15), por lo que cada commit se puede integrar en `main`. T5a necesita `verificar:paleta` en cero (cierre de T4). T5b1 necesita TB1 (las dos vistas informan `tema`); T5b2 necesita TB2 y T5b1; T6 necesita T2 a T3b (módulo de estados) y T5a.

### Reglas que rigen las tareas

- Cero `any`; sin `setState` síncrono en el cuerpo de un `useEffect`; un archivo de componente exporta solo componentes; clases de Tailwind completas y literales (D9). Lo nuevo, en español.
- Backend: controladores solo HTTP, reglas y Prisma en servicios; el negocio sale siempre del token (`asignarNegocioDelDueno`); TDD estricto; `tsc --noEmit` sin errores.
- Migración por rol del elemento, no por clase (tabla de D10). Radios en las mismas líneas que se tocan por color.
- El estilo cambia solo color, borde, radio, sombra y peso: no cambian disposición, textos, iconos, foco, teclado, flujos ni las medidas de ADM-044 y ADM-056.
- Fuera de alcance: colores por estado en la grilla y filtros del dueño (N.º 18), preferencia de tema en la cuenta del usuario (N.º 20), pruebas del frontend (N.º 23), selector de tema para clientes (el cliente no elige tema), `prefers-color-scheme`, pantallas del `SUPER_ADMIN`.
- Los commits los hace el usuario, uno por tramo, sin atribución a IA.
- Estimación por tramo: unas 400 líneas es una heurística de planificación, no un tope; si un tramo medido pasa de 400 se consulta.

### Cierre de cada tramo de frontend (lo cita la tarea de cierre)

Desde `frontend`: `npm.cmd run lint`, `npm.cmd run build` sin `VITE_API_URL` y `npm.cmd run verificar:paleta` (más `verificar:contraste` desde T5a y `verificar:temas` desde T5b1; si `npm.cmd` falla por la ruta, usar `./node_modules/.bin/` o `node scripts/<script>.mjs`); contar las líneas cambiadas y consultar si pasan de 400; anotar resultados, conteo de paleta y desvíos en `apply-progress.md`.

### Cierre de cada tramo de backend (TB1 y TB2)

Desde `backend`: `npx tsc --noEmit` sin errores, `npm run test:unit` y `npm test` contra `reservas_prueba` con `DATABASE_URL_PRUEBA` definida (anotar archivos y pruebas pasadas contra la línea de base de 7.2); contar las líneas cambiadas y consultar si pasan de 400; anotar resultados y desvíos en `apply-progress.md`.

### Entorno de los guiones

Chrome-devtools sobre `vite build` (con `VITE_API_URL=http://localhost:3101/api/v1`, fuera de `dist`) y `vite preview` en un puerto libre (4174 a 4178); backend en 3101 con `FRONTEND_URL` de ese origen y `DATABASE_URL` de `reservas_prueba` (puerto 5434; nunca la de desarrollo ni la de `.env`), con la migración de tema ya aplicada allí (7.5). `emulate` para 320, 360 y 412 px. Para cambiar el tema de un negocio en los guiones: la sección "Tema" (desde T5b2), `PATCH /admin/tema` con `curl` o `UPDATE negocios SET tema = '...'` en `reservas_prueba`; antes de TB1, `document.documentElement.dataset.theme` desde la consola. No se tocan los servidores del usuario; al terminar se detienen los propios y se recompila sin `VITE_API_URL`.

### Trazabilidad de requisitos

| Requisito | Tareas |
|---|---|
| ADM-059 (tema por negocio, respaldo "Oscuro", caché, sin parpadeo, controles nativos, contraste) | 1.2, 1.5, 6.1 a 6.6, 9.1 a 9.13, 10.4, 12.2 |
| ADM-060 (línea y palabra, radios, botones, bloqueo distinguible, sin cambios de disposición) | 2.1, 3.1, 4.2, 11.1 a 11.6 |
| ADM-061 (`PATCH /admin/tema`: lista blanca, solo `DUENO`, solo el propio negocio, campos ajenos sin efecto) | 8.1 a 8.9 |
| ADM-062 (sección "Tema" en "Canchas", guardar explícito, error conservando la selección) | 10.1 a 10.4 |
| ADM-013 (color de estado por token) | 2.1, 3.2, 11.2, 11.6 |
| ADM-034 (campo de fecha según el tema) | 1.5, 6.6 |
| ADM-042 (gráficos a 3:1 en los cinco temas) | 5.2, 5.5, 6.3, 6.6 |
| ADM-052 (`tema` en `GET /admin/negocio`) | 7.3, 7.4, 7.7, 7.9, 9.6, 10.2 |
| NEG-034 (columna con valor por defecto y `CHECK`, independencia entre negocios) | 7.3, 7.5, 7.6, 7.9, 8.3, 8.8 |
| NEG-001 (el negocio nuevo toma `oscuro`) | 7.3, 7.5 |
| NEG-006 (`tema` en `GET /negocios/:slug`, también por dirección anterior) | 7.3, 7.4, 7.7, 7.9, 9.9 |
| NEG-007 (el alta no pide tema; el dueño edita el tema por ADM-061) | 7.3, 8.3, 8.8 |
| RES-021 ("Mis reservas" en "Oscuro" y con el estado de ADM-060) | 2.2, 9.12, 11.2, 11.6 |

## Fase 0: preparación

- [x] 0.1 (usuario) Commitear `openspec/changes/sistema-de-temas/` (hoy sin trackear). Mensaje sugerido: `docs(openspec): planificar sistema-de-temas con propuesta, specs, diseño y tareas`. Hecho en `a2c5408`.
- [x] 0.2 Confirmar rama `desarrollo`, árbol limpio y `reservas_prueba` encendida (`docker.exe ps`); anotar la línea de base de `npm.cmd run lint` y `npm.cmd run build` en `frontend`.
- [x] 0.3 (orquestador) Verificar con Context7 (Tailwind 4.3.3) `@theme inline`, los modificadores de opacidad sobre tokens y `--color-*: initial`; antes de T5b1, el estado inicial perezoso en React 19. Respaldo: las comprobaciones de 1.3 y 6.5. Anotar lo que quede sin verificar. Hecho el 2026-12-22: Context7 no indexa Tailwind 4.3.3 ni React 19 y sirvió la documentación actual. Confirmados `@theme inline` con variables de `[data-theme]`, `--color-*: initial` para quitar la paleta por defecto, los modificadores de opacidad compilados a `color-mix(in oklab, …)` (coincide con el build de 1.3) y que el inicializador perezoso de `useState` corre solo al inicializar (dos veces en desarrollo con StrictMode, por lo que debe ser puro). Sin verificar contra la versión exacta: `--color-*: initial` queda para 6.5.
- [x] 0.4 (orquestador) G0, línea de base sobre el commit base: capturas a 1280 y 360 px de ingreso, registro, turnos, "Mis reservas", invitado, las cinco pestañas del panel y sus ventanas, con datos en `reservas_prueba` que cubran todos los estados, un bloqueo, señas y cobros. Guardar fuera del repositorio. Hecho el 2026-12-22 sobre `1db0059` (worktree hermano `Sistema-de-Reservas-worktrees/base-temas`): 43 capturas en `D:\USUARIO\Desktop\SistemaReserva\capturas-temas\base\` (1280, 360 y una a 768), con 15 reservas cargadas por SQL en `reservas_prueba` (los seis estados, una serie de 3 bloqueos, señas, una devolución y cobros en el lugar). Límites: sin vista previa de serie en el modo de bloqueo y recaudación en un solo día.
- [x] 0.5 (orquestador) Medir la base para G5: alto de filas y ancho de columnas de la grilla (ADM-044), áreas táctiles y ausencia de desborde a 320, 360, 412 y 768 px. Hecho el 2026-12-22 (`capturas-temas\base\medidas.md`): filas de 113 px y tarjetas de 96 px en todos los anchos; columnas de 200 px a 320, 360 y 412 (213 a 768 y 373 a 1280, estiradas); sin desborde horizontal en las cinco pestañas; áreas táctiles por debajo de 40 px ya existentes en la base (pestañas 32 px, iconos de tarjeta 24x24, radios 13x13, entre otras).

## Fase 1: T1, tokens, armazón e ingreso (~280 líneas)

Implementa D1, D2, D3 (valores provisionales), D9 (inicio), D11, D12 y D13 (script de paleta).

- [x] 1.1 Crear `frontend/scripts/clases-paleta.mjs` con los patrones de D13 (archivo, línea, clase y total; código 1 si hay resultados) y agregar `verificar:paleta` en `frontend/package.json`. Anotar el conteo inicial.
- [x] 1.2 En `frontend/src/index.css`: bloque `:root, [data-theme="oscuro"]` con los 22 `--tema-*` provisionales de D3 y `color-scheme: dark`, `@theme inline` (con respaldo en `--color-velo`), `--radius-control` 0.5rem y `--radius-panel` 0.75rem, y fondo y color de `html`.
- [x] 1.3 Compilar y comprobar en `dist/assets/*.css` que `.bg-fondo` usa `var(--tema-fondo)` y que `bg-error/10` emite `color-mix(` con `var(--tema-error)` (antes de migrar pantallas).
- [x] 1.4 Crear `frontend/src/utils/estilosEstado.ts` con `TonoEstado` y `clasesAviso` (columna "Hasta T6" de D9).
- [x] 1.5 Migrar `frontend/src/components/CampoFecha.tsx` (quitar `[color-scheme:dark]`, actualizar el comentario a ADM-034, icono `text-acento-texto`) y `frontend/src/components/VentanaDialogo.tsx` (`backdrop:bg-velo`).
- [x] 1.6 Migrar `frontend/src/App.tsx`, `frontend/src/components/Navbar.tsx`, `frontend/src/components/ProtectedRoute.tsx` y `frontend/src/components/RaizDelSitio.tsx`.
- [x] 1.7 Migrar `frontend/src/pages/LoginPage.tsx` y `frontend/src/pages/RegistroPage.tsx`.
- [x] 1.8 Cierre del tramo y G0 de barra, ingreso y registro contra 0.4 (derivas de D3 y D15 aceptadas; ningún elemento sin color; consola sin errores). Hecho el 2026-12-22 (capturas en `D:\USUARIO\Desktop\SistemaReserva\capturas-temas\t1\`): sin defectos; derivas aceptadas en "Crear cuenta" y "Panel Canchero" (botón secundario); `::backdrop` igual a la base; aviso de error legible; foco visible; `input[type=date]` con `color-scheme: dark`; sin desborde a 360 en las cinco pestañas; consola sin errores salvo el 401 esperado del login fallido. Sin capturar el calendario nativo abierto.
- [x] 1.9 (usuario) Commit de T1. Hecho en `b7a71fc`.

## Fase 2: T2, jugador e invitado (~280 líneas)

Sin cambios por la enmienda (revisada contra D9 y D10). Nota: `BookingsPage.tsx` y `ReservaInvitadoPage.tsx` solo se migran por color aquí; el informe del tema de su negocio se agrega en T5b1 (9.9).

- [x] 2.1 En `frontend/src/utils/estilosEstado.ts` agregar `TONO_ESTADO_RESERVA` y `clasesInsignia`.
- [x] 2.2 Migrar `frontend/src/pages/MyBookingsPage.tsx`: borrar `ESTILOS_ESTADO`, filtros seleccionados a `bg-acento text-sobre-acento`, botones secundarios y destructivos según D10. `ETIQUETAS_*` sin cambios.
- [x] 2.3 Migrar `frontend/src/pages/BookingsPage.tsx` (campos a `bg-campo`, velo del modal, "Pagar" a primario).
- [x] 2.4 Migrar `frontend/src/pages/ReservaInvitadoPage.tsx`: borrar `ESTILOS_ESTADO`, avisos con `clasesAviso`, "Pagar" a primario.
- [x] 2.5 Cierre del tramo y G0 de turnos (con su modal), "Mis reservas" e invitado. Hecho el 2026-12-22 (capturas en `D:\USUARIO\Desktop\SistemaReserva\capturas-temas\t2\`, números 03 a 06, 09 y 10, más 05b, 05c y 10b): sin defectos ni derivas sin respaldo a 1280 y 360 px; derivas de D9, D10 y D15 ("Pagar" primario, "Cancelar" destructivo, "Jugada" y "Vencida" en neutro, bordes de campo más fuertes); foco visible; sin desborde; consola sin errores. Pendiente previo, ajeno a T2: el modal propio de `BookingsPage` no atrapa el foco.
- [x] 2.6 (usuario) Commit de T2. Hecho en `96bf2ea`.

## Fase 3: T3a, panel del dueño (~285 líneas)

Sin cambios por la enmienda. Todo en `frontend/src/pages/AdminDashboard.tsx` salvo 3.1.

- [x] 3.1 En `frontend/src/utils/estilosEstado.ts` agregar `TONO_SENA` y `TONO_INVITADO`.
- [x] 3.2 En `frontend/src/pages/AdminDashboard.tsx` reemplazar `CLASES_ESTADO`, `CLASES_SENA` y `EtiquetaInvitado` por los tonos del módulo, y migrar historial y pagos.
- [x] 3.3 En `frontend/src/pages/AdminDashboard.tsx` migrar pestañas, barra de la grilla (modo activo a `bg-bloqueo border-texto-fuerte` con la marca "Activo"), celdas "En curso", "Fuera de horario" (rayado con `var(--color-borde)`) y "Libre".
- [x] 3.4 En `frontend/src/pages/AdminDashboard.tsx` migrar la pestaña "Canchas", avisos y modales propios (`bg-velo`).
- [x] 3.5 Cierre del tramo y G0 de las pestañas del panel. Hecho el 2026-12-22 (capturas en `D:\USUARIO\Desktop\SistemaReserva\capturas-temas\t3a\`): sin defectos ni derivas sin respaldo a 1280, 768 y 360 px; las doce derivas declaradas tienen respaldo en D9, D10 o D15; medidas de ADM-044 iguales a la base (filas 113, tarjetas 96, columnas 200 a 360 y 213 a 768); sin desborde en las cinco pestañas; foco igual a la base; consola sin errores. Sin comprobar a ojo la celda "Fuera de horario" (no hay datos que la generen; el CSS compilado contiene el rayado con `var(--color-borde)`): queda para el G0 de T3b o la regresión de 12.2. Pendiente previo, ajeno a T3a: el modal "Editar Cancha" no cierra con `Esc`.
- [x] 3.6 (usuario) Commit de T3a. Hecho en `2de1ef3`.

## Fase 4: T3b, celdas, detalles y filtros (~135 líneas)

Sin cambios por la enmienda.

- [x] 4.1 Migrar `frontend/src/components/CeldaBloqueoGrilla.tsx` (`border-4 border-double border-bloqueo`), `frontend/src/components/CeldaLibreSeleccionable.tsx` (selección `bg-acento/10 ring-acento`, check conservado) y `frontend/src/components/BarraBloqueo.tsx` (confirmar a primario, sombra `shadow-sm`).
- [x] 4.2 En `frontend/src/utils/estilosEstado.ts` agregar `TONO_RESUMEN_COBRO`; borrar `CLASES_RESUMEN_COBRO` de `frontend/src/utils/cobroPanel.ts` y usar el tono en `frontend/src/components/TarjetaReservaGrilla.tsx` y `frontend/src/components/DetalleReserva.tsx`; migrar ambos (tarjeta ocupada provisional `border-acento/30 bg-acento/10`).
- [x] 4.3 Migrar `frontend/src/components/DetalleBloqueo.tsx` (confirmación `bg-error text-sobre-acento`), `frontend/src/components/CobroReserva.tsx`, `frontend/src/components/FiltroReservas.tsx` y `frontend/src/components/SelectorCancha.tsx`.
- [x] 4.4 Cierre del tramo y G0 de la grilla, detalle de reserva, detalle de bloqueo y barra flotante. Hecho el 2026-12-22 (capturas en `D:\USUARIO\Desktop\SistemaReserva\capturas-temas\t3b\`): sin defectos ni derivas sin respaldo a 1280 y 360 px; celda "Fuera de horario" vista (rayado con `borde`), provocada cambiando el horario de la Cancha 3 en `reservas_prueba` y restaurado después (confirmado con `GET /admin/complexes`); ADM-044 igual a la base, incluida una tarjeta con "Invitado" y chip de cobro (contenido de 94 px en 96); botones de la barra y del detalle de bloqueo a 44 px; sin desborde; consola sin errores. Observación ajena a T3b: los radios "Hasta una fecha" y "Cantidad de veces" de `BarraBloqueo.tsx` usan el azul por defecto del navegador (sin `accent-*`); se atiende en T6 o en el archivo.
- [x] 4.5 (usuario) Commit de T3b. Hecho en `6cf786a`.

## Fase 5: T4, secciones, estadísticas y gráficos (~330 líneas)

Sin cambios por la enmienda. `frontend/src/components/SeccionDatosNegocio.tsx` y `frontend/src/components/SeccionPoliticaCobro.tsx` quedan migradas aquí: son el modelo de estilo de la sección "Tema" (T5b2).

- [x] 5.1 Migrar `frontend/src/components/EditorHorarios.tsx`, `frontend/src/components/FormularioCancha.tsx`, `frontend/src/components/SeccionDatosNegocio.tsx`, `frontend/src/components/SeccionMercadoPago.tsx` y `frontend/src/components/SeccionPoliticaCobro.tsx` (avisos con `clasesAviso`).
- [x] 5.2 En `frontend/src/utils/graficos.ts` renombrar las series a `exito`, `info`, `devuelto`, `aviso` y `neutro`; ajustar y migrar `frontend/src/components/GraficoColumnas.tsx`, `frontend/src/components/GraficoBarrasHorizontales.tsx`, `frontend/src/components/BarraComposicion.tsx`, `frontend/src/components/GraficosDelTablero.tsx` y `frontend/src/components/TablaDelGrafico.tsx`.
- [x] 5.3 En `frontend/src/utils/estilosEstado.ts` agregar `clasesIcono`; en `frontend/src/components/TarjetaEstadistica.tsx` cambiar `colorIcono` por `tono`, y actualizar y migrar `frontend/src/components/TarjetasDelTablero.tsx` y `frontend/src/components/EstadisticasDelPeriodo.tsx`.
- [x] 5.4 Migrar `frontend/src/components/TableroEstadisticas.tsx` y `frontend/src/components/SelectorMes.tsx`, y cualquier resto que liste `verificar:paleta` hasta dar cero.
- [x] 5.5 Cierre del tramo, G0 de secciones y "Estadísticas", y G7 (series, columna resaltada, leyenda y "Ver datos en tabla" a 500 y 1400 px). Hecho el 2026-12-22 (capturas en `D:\USUARIO\Desktop\SistemaReserva\capturas-temas\t4\`): `verificar:paleta` en 0; G0 sin defectos a 1280 y 360 px, con derivas de D9, D10 y D15; G7 correcto (series distinguibles, columna resaltada, leyendas y las seis tablas legibles a 500 y 1400 px); sin desborde; foco visible; consola sin errores. El eje cero (`borde-fuerte` provisional, slate-700) queda en 1,8:1 sobre `superficie`, por debajo del 3:1 de ADM-042: lo resuelve la paleta final de T5a (`borde-fuerte` #70757c, 3,4:1 estimado en D4); 6.4 debe confirmarlo con `verificar:contraste`. Sin anotar en el diseño: "No se pudo verificar la conexión" en `neutro`, icono de tarjeta con `rounded-control` y marcador de carga en `bg-borde-fuerte` (coherentes con D15). Sin provocar en pantalla: "Reintentar", "Desconectar", "Reconectar" y el aviso de verificación de Mercado Pago.
- [x] 5.6 (usuario) Commit de T4. Hecho en `7319977`.

## Fase 6: T5a, cinco paletas (~255 líneas)

Implementa D3, D4, D13 (contraste) y D14. Depende de 5.4. Con la enmienda, el script del `<head>` no va aquí: pasa a T5b1 (9.10); en este tramo `<html>` solo lleva `data-theme="oscuro"` fijo.

- [x] 6.1 En `frontend/src/index.css` reemplazar los valores provisionales por los de D3: cinco bloques `[data-theme]` (`oscuro` con `:root`), cada uno con los 22 tokens y su `color-scheme` (`light` en Claro y Lino).
- [x] 6.2 En `frontend/index.html` agregar `data-theme="oscuro"` en `<html>` (sin script; el script va en 9.10).
- [x] 6.3 Crear `frontend/scripts/contraste.mjs` con los pares de D4 (lee `frontend/src/index.css`, extrae cada bloque `[data-theme="<id>"]`, falla si a un tema le falta un token declarado; la coincidencia de identificadores entre copias NO va aquí: es de `coherencia-temas.mjs`, 9.11) y agregar `verificar:contraste` en `frontend/package.json`.
- [x] 6.4 Ejecutar `verificar:contraste`; ajustar el mínimo de luminosidad de los pares que fallen (con el cambio mínimo de D4) y anotar cada desvío de D3 en `apply-progress.md`. Los cinco temas deben pasar sin excepciones: un negocio puede quedar en cualquiera.
- [x] 6.5 En `frontend/src/index.css` agregar `@theme { --color-*: initial; }` antes del bloque `inline` y comprobar en el build que una clase de paleta de prueba no genera CSS (si no borra, quitar la línea y anotarlo; retirar la clase de prueba).
- [x] 6.6 Cierre del tramo con `verificar:contraste` en verde, G3 cambiando `data-theme` desde la consola (restos de otro tema, campos en Claro, calendario y lista de un `select`) y G7 en los cinco temas. Hecho el 2026-12-22 (capturas en `D:\USUARIO\Desktop\SistemaReserva\capturas-temas\t5a\`): `verificar:contraste` en verde (comprobado también por el orquestador; pares más ajustados 3,01 y 4,56; eje cero de 3,44 a 3,64) y `verificar:paleta` en 0. G3 sin defectos en los cinco temas: ningún color fijo en el HTML, texto sin contraste bajo, campos de Claro y Lino con fondo claro y borde visible, `color-scheme` del `<html>` y de los controles nativos según el tema. G7 correcto en los cinco temas a 500 y 1400 px. Sin ver: los popups nativos del calendario y del `select` (no salen en las capturas; solo se verificó el `color-scheme` calculado) y el marcador de carga de las tarjetas.
- [x] 6.7 (usuario) Commit de T5a. Hecho en `e6308bd`.

## Fase 7: TB1, tema en el modelo y en las dos vistas (~230 líneas, TDD estricto)

Implementa D16 y D18 (NEG-034, NEG-001, NEG-006, NEG-007, ADM-052). Usa el skill `testing-backend` (`.claude/skills/testing-backend/SKILL.md`) y el skill `prisma-migraciones` (`.claude/skills/prisma-migraciones/SKILL.md`). Las pruebas con base solo cuentan si `DATABASE_URL_PRUEBA` está definida.

- [x] 7.1 (orquestador) Comprobar, con Context7 (Prisma 5.22 no está indexado: se usa la documentación vigente) o en ejecución, los puntos sin verificar del diseño: (a) que `tema String @default("oscuro") @db.VarChar(20)` genere `ADD COLUMN "tema" VARCHAR(20) NOT NULL DEFAULT 'oscuro'` (se cierra en 7.5), y (b) que `prisma migrate dev` no marque deriva por el `CHECK` agregado a mano (se cierra en 7.5; precedente: `20261208163641_politica_cobro/migration.sql:23` y otros cinco). Anotar en `apply-progress.md` lo que quede sin verificar. Hecho en 7.5 (2026-12-22): (a) `prisma migrate dev --create-only` generó exactamente `ALTER TABLE "negocios" ADD COLUMN "tema" VARCHAR(20) NOT NULL DEFAULT 'oscuro';`; (b) con el `CHECK` agregado a mano, `prisma migrate deploy` aplicó la migración y `prisma migrate diff --from-url` (reservas_prueba) y `--from-migrations ... --to-schema-datamodel --shadow-database-url` (base temporal `sombra_tema_tb1`, borrada) dieron "No difference detected" (código 0): sin deriva. Context7 sin respuesta aplicable para Prisma 5.22 (7.1 del orquestador).
- [x] 7.2 Preparar el entorno: leer los dos skills; confirmar `reservas_prueba` encendida (`docker.exe ps`, puerto 5434) y `DATABASE_URL_PRUEBA` definida; anotar la línea de base de `npx tsc --noEmit`, `npm run test:unit` y `npm test` en `backend` (archivos y pruebas pasadas, omitidas en cero). Hecho: skills leídos; `reservas_prueba` arriba (5434) y `DATABASE_URL_PRUEBA` definida. Línea de base: `tsc --noEmit` sin errores, `test:unit` 61 archivos y 1510 pruebas, `npm test` (semilla recargada) 95 archivos y 2154 pruebas, omitidas 0.
- [x] 7.3 RED (con base): crear `backend/tests/temaNegocio.test.ts` contra `reservas_prueba` con: valor por defecto `oscuro` en el alta de negocio (NEG-001, NEG-007: el alta no pide tema) y en la semilla; el `CHECK` rechaza `'azul'` con `$executeRaw` (NEG-034, "Valor fuera de la lista en la base"); `GET /api/v1/negocios/:slug` con `tema` (negocio nuevo en `oscuro`, uno cambiado por SQL a `lino`, y una dirección anterior que devuelve el slug y el tema del negocio vigente; 404 "Negocio no encontrado" sin `tema`); `GET /api/v1/admin/negocio` con `tema` ("oscuro" y "lino", ADM-052), con `toEqual` exacto del cuerpo (sin identificador interno, `activo` ni política). Observar y anotar el RED (columna inexistente o `tema` ausente). RED observado: `tests/temaNegocio.test.ts` (18 pruebas): 17 fallan (`Unknown field "tema"` en el `select`; el `UPDATE` directo falla por columna inexistente) y solo pasa el 404 sin `tema`. Archivo agregado a `ARCHIVOS_CON_BASE`.
- [x] 7.4 RED (ajuste de pruebas existentes): en `backend/tests/edicionNegocio.test.ts` (las cuatro comparaciones exactas del cuerpo, alrededor de las líneas 86, ~129, ~147 y ~274), `backend/tests/negociosPorSlug.test.ts` (líneas 134 y 358), `backend/tests/resolutorNegocio.test.ts` (líneas 38 y 65) y `backend/tests/preferenciaPago.test.ts` (línea 138), agregar `tema` a lo esperado y a los fixtures de `NegocioPublico` si el tipo lo exige. Observar que fallan por la ausencia de `tema`. RED observado: 9 pruebas fallan por la ausencia de `tema` (6 de `edicionNegocio`, 2 de `negociosPorSlug`, 1 de `resolutorNegocio`). `preferenciaPago.test.ts:138` es un fixture de reserva (no `NegocioPublico`): sin cambio.
- [x] 7.5 GREEN 1 (esquema y migración): en `backend/prisma/schema.prisma` (modelo `Negocio`) agregar `tema String @default("oscuro") @db.VarChar(20)` con el comentario del `CHECK` (D16); crear la migración con `prisma migrate dev --create-only --name tema_negocio` (aplica antes las pendientes y nombra la carpeta con la hora actual: renombrarla a `<timestamp>_tema_negocio` posterior a `20261218120000`) y agregar a mano `ALTER TABLE "negocios" ADD CONSTRAINT "negocios_tema_valido" CHECK ("tema" IN ('oscuro', 'claro', 'lino', 'bosque-suave', 'cacao'));` en `backend/prisma/migrations/<timestamp>_tema_negocio/migration.sql`; aplicarla en `reservas_prueba` (`prisma migrate deploy` con su `DATABASE_URL`), comprobar que no hay deriva y ejecutar `npx prisma generate` (si da `EPERM` por la DLL del motor, cerrar el proceso que la usa). Cierra 7.1. Hecho: carpeta `20261222155720_tema_negocio`; aplicada en `reservas_prueba`; `prisma generate` dio `EPERM` por la DLL del motor (los tipos y el cliente JS sí quedaron actualizados: `tsc` y las pruebas ven `tema`). Cierra 7.1.
- [x] 7.6 GREEN 2: crear `backend/src/modules/negocios/tema.ts` con `TEMAS_NEGOCIO` (`as const`), `TemaNegocio`, `TEMA_POR_DEFECTO`, `esTemaNegocio` y `temaDeLaBase` (sin `as` ni `any`), con el comentario de copias del diseño. Hecho: `tema.ts` sin `as` ni `any`.
- [x] 7.7 GREEN 3: en `backend/src/modules/negocios/negocio.service.ts` sumar `tema: true` al `select` de `leerNegocioDelDueno` y de `resolverPorSlug`, convertir con `temaDeLaBase`, y agregar `tema: TemaNegocio` a `NegocioDelDueno` y `NegocioPublico`; en `backend/src/modules/negocios/negocio.controller.ts` (`obtener`) agregar `tema` a la respuesta. Los `select` siguen siendo explícitos (sin datos internos). Hecho: `select` explícitos con `tema: true` y `temaDeLaBase` en `leerNegocioDelDueno` y `resolverPorSlug`; `tema` en las dos interfaces y en `obtener`. GREEN: 95 de 95 en los cinco archivos tocados.
- [x] 7.8 REFACTOR: revisar duplicación y nombres con las pruebas en verde; `npx tsc --noEmit`, `npm run test:unit` y `npm test` completos (sin pruebas omitidas); sin `any` nuevo. Hecho: sin duplicación que quitar; `tsc` sin errores, `test:unit` 61 archivos y 1510 pruebas (también con `DATABASE_URL` inalcanzable), `npm test` 96 archivos y 2172 pruebas, omitidas 0. Un arreglo extra: `migracionDireccionesAnteriores.test.ts` enumeraba las columnas de `negocios` y ahora incluye `tema` (falló una vez con 2171 de 2172 antes del arreglo).
- [x] 7.9 (orquestador) Verificación en ejecución: aplicar la migración en la base de desarrollo (`sports_booking_postgres`, puerto 5433) con `prisma migrate deploy`; con el backend en 3101 contra `reservas_prueba`, por HTTP real: `GET /api/v1/negocios/principal` trae `tema` "oscuro"; tras `UPDATE negocios SET tema = 'lino'`, "lino"; por una dirección anterior trae el slug y el tema del negocio vigente; un slug inexistente responde 404 sin `tema`; `GET /api/v1/admin/negocio` con la cuenta del dueño trae `tema`; un `UPDATE` con `'azul'` lo rechaza el `CHECK`. Devolver los datos de prueba a `oscuro`. Anotar resultados. Hecho el 2026-12-22: respaldo previo de la base de desarrollo con `pg_dump` (`D:\USUARIO\Desktop\SistemaReserva\respaldo_antes_tema_2026-12-22.dump`, 49 KB); `migrate deploy` aplicó `20261222155720_tema_negocio` y `migrate diff` contra el esquema dio "No difference detected"; `prisma generate` correcto en el reintento. Por HTTP real contra `reservas_prueba`: "oscuro", "lino" tras el `UPDATE`, la dirección anterior `principal-vieja-79` (insertada y borrada por SQL) devuelve slug `principal` y tema "lino", 404 "Negocio no encontrado." sin `tema`, `GET /admin/negocio` del dueño con `tema` y `direccionesAnteriores`, y `'azul'` rechazado por `negocios_tema_valido`. Datos devueltos a "oscuro"; backend detenido.
- [x] 7.10 Cierre del tramo de backend (ver "Cierre de cada tramo de backend") y medir las líneas. Parte estática hecha (2026-12-22): `tsc`, `test:unit` y `npm test` en verde (ver 7.8); medido: 277 líneas (código 34, migración 13, pruebas 230), dentro de 400. Cerrada con la 7.9.
- [x] 7.11 (usuario) Commit de TB1. Hecho en `c7637fe`.

## Fase 8: TB2, edición del tema por el dueño (~280 líneas, TDD estricto)

Implementa D17 (ADM-061, NEG-034, NEG-007). Sigue el patrón de la política de cobro (`admin.routes.ts:19-20`, `admin.controller.ts:137-152`, `admin.service.ts:214-228`). Depende de 7.6.

- [ ] 8.1 (orquestador) Comprobar con Context7 o en ejecución (Zod 4.6.7) que `z.enum(TEMAS_NEGOCIO, "<mensaje>")` acepta una tupla `as const` con el mensaje como segundo argumento y que un `ZodError` por ese campo llega como 400 con `errors` de campo `tema`. Se cierra en el RED de 8.2 (el precedente real usa un enum de Prisma: `backend/src/modules/admin/admin.dto.ts:95-100`). Anotar lo que quede sin verificar.
- [ ] 8.2 RED (unitario, Prisma simulado como `backend/tests/politicaCobroDueno.test.ts:9-16`): crear `backend/tests/temaNegocioDueno.test.ts` con `PATCH /api/v1/admin/tema`: 401 sin token y con token inválido; 403 con "No tienes los permisos necesarios para realizar esta acción" a `JUGADOR` y a `SUPER_ADMIN`, sin llamar a Prisma; 200 con `{ tema }` para cada uno de los cinco identificadores; 400 con `errors` del campo `tema` ante `"azul"`, `"Oscuro"`, `"bosque suave"`, `""`, un número, un cuerpo vacío y un cuerpo solo con `nombre`; campos ajenos descartados (`nombre`, `slug`, `activo`, `politicaCobro` e identificador de negocio: el `update` recibe solo `{ tema }` y su `where` es el negocio del token); el negocio inexistente responde con el mensaje de `MENSAJE_NEGOCIO_NO_ENCONTRADO`; y pruebas de `esTemaNegocio` y `temaDeLaBase` (valor de respaldo). Observar y anotar el RED (la ruta no existe).
- [ ] 8.3 RED (con base): agregar en `backend/tests/temaNegocio.test.ts` (o `backend/tests/aislamientoAdmin.test.ts`): aislamiento (dueño de A con el id y el slug de B en el cuerpo y en la consulta cambia el tema de A y B queda igual; NEG-034 "Temas independientes"); campos ajenos no modifican nombre, slug, `activo` ni política (NEG-034 "Cambiar el tema no toca lo demás"); los cinco identificadores quedan guardados y se leen por `GET /admin/negocio` y `GET /negocios/:slug`; el mismo tema responde 200; `PATCH /api/v1/admin/negocio` con `nombre` nuevo y `tema` "claro" cambia solo el nombre y devuelve el `tema` sin cambios (ADM-061, ADM-053). Observar y anotar el RED.
- [ ] 8.4 GREEN 1: en `backend/src/modules/admin/admin.dto.ts` agregar `temaSchema` (`z.enum(TEMAS_NEGOCIO, "El tema debe ser oscuro, claro, lino, bosque-suave o cacao")`) y `CambioTemaDTO`, junto a `politicaCobroSchema`.
- [ ] 8.5 GREEN 2: en `backend/src/modules/admin/admin.service.ts` agregar `AdminService.cambiarTema(idNegocio, dto)`: `prisma.negocio.update({ where: { id: idNegocio }, data: { tema: dto.tema }, select: { tema: true } })` envuelto en `traducirNoEncontrado` con `MENSAJE_NEGOCIO_NO_ENCONTRADO`, que devuelve `{ tema: temaDeLaBase(resultado.tema) }` (tipo `RespuestaTema`); sin bloqueo asesor ni transacción.
- [ ] 8.6 GREEN 3: en `backend/src/modules/admin/admin.controller.ts` agregar `cambiarTema` (solo HTTP: `temaSchema.parse(req.body)`, `adminService.cambiarTema(obtenerIdNegocio(req), datos)`, `res.status(200).json(...)`) y en `backend/src/modules/admin/admin.routes.ts` la ruta `PATCH /tema` (hereda `router.use(soloDueno)`).
- [ ] 8.7 REFACTOR: revisar duplicación con el patrón de la política con las pruebas en verde; `npx tsc --noEmit`, `npm run test:unit` y `npm test` completos; sin `any` nuevo.
- [ ] 8.8 (orquestador) Verificación en ejecución con el backend en 3101 contra `reservas_prueba`: `prisma migrate deploy` desde cero en una base temporal creada y borrada en el contenedor de pruebas (todas las migraciones, sin errores) y sobre `reservas_prueba` con datos; por `curl`: 401 sin token, 403 a `JUGADOR` y a `SUPER_ADMIN`, 400 con `"azul"` y cuerpo vacío, 200 con cada uno de los cinco identificadores, el mismo tema otra vez, dueño de A enviando el id y el slug de B (B sin cambios), `PATCH /api/v1/admin/negocio` con `nombre` y `tema` (cambia solo el nombre), y `tema` en `GET /negocios/:slug` también por una dirección anterior. Devolver los datos de prueba a `oscuro`, detener el backend propio y anotar resultados. Confirmar que la migración está aplicada también en la base de desarrollo (5433).
- [ ] 8.9 Cierre del tramo de backend (ver "Cierre de cada tramo de backend"), medir las líneas y consultar si pasan de 400 (TB1 más TB2 suman ~510 por las pruebas con base).
- [ ] 8.10 (usuario) Commit de TB2.

## Fase 9: T5b1, tema por pantalla, caché y script del `<head>` (~290 líneas)

Implementa D5, D6, D19, D20, D21 y D23. Depende de 7.7 (las dos vistas informan `tema`) y de 6.2. No hay selector en la barra ni en el menú: `frontend/src/components/Navbar.tsx` y `frontend/src/utils/opcionesNavegacion.ts` no cambian en este tramo.

- [ ] 9.1 En `frontend/src/types/index.ts` agregar `tema: string` a `NegocioPublico` y a `NegocioDelDueno` (`NegocioVisible` no cambia) y el tipo `NegocioDeLaPantalla = NegocioVisible & { tema: string }`. El tema se tipa como `string` y se normaliza al usarlo.
- [ ] 9.2 Crear `frontend/src/utils/tema.ts` (parte 1, D6): `IdTema`, `Tema`, `TEMAS` en el orden Oscuro, Claro, Lino, Bosque suave y Cacao, `TEMA_POR_DEFECTO`, `esTema`, `normalizarTema` y `aplicarTema` (`document.documentElement.dataset.theme`), con el comentario de copias de `design.md` (D23).
- [ ] 9.3 En `frontend/src/utils/tema.ts` (parte 2, D19): `CLAVE_CACHE_TEMAS = "cacheTemas"`, `MAXIMO_NEGOCIOS_EN_CACHE = 20`, `CacheTemas`, `CACHE_VACIA`, `leerCacheTemas` (con `try/catch` y validación de forma y de tema en la lista; lo ilegible vale "sin caché"), `guardarCacheTemas` (con `try/catch`), `temaEnCache`, `conTemaDeNegocio` (el slug refrescado pasa al final y se descarta el primero si se excede el tope), `sinNegocio` y `conPanel`. Funciones puras salvo las dos de almacenamiento; la caché nunca guarda el código de una reserva de invitado (D20).
- [ ] 9.4 En `frontend/src/utils/tema.ts` (parte 3, D21): `TemaInformado` (`{ slug; tema } | null | "error" | undefined`) y `temaDePantalla` con los seis parámetros de D21 (`pantalla`, `rol`, `idUsuario`, `informado`, `negocioDelDueno`, `cache`), sin recibir el negocio recordado. Importar los tipos de `frontend/src/utils/negocioActual.ts` (`Pantalla`) y de `frontend/src/context/negocioContextDef.ts` (`EstadoNegocioDelDueno`) con `import type` para no crear un ciclo de valores.
- [ ] 9.5 En `frontend/src/context/negocioContextDef.ts` cambiar la firma de `informarNegocioDeLaPantalla` a `(ruta: string, negocio: NegocioDeLaPantalla | null | "error")` y agregar `temaVigente: IdTema`.
- [ ] 9.6 En `frontend/src/context/NegocioContext.tsx` (estado de la pantalla): ampliar `NegocioDePantalla` con `resultado: "listo" | "noEncontrado" | "error"` y `tema: IdTema | null`. Cómo se guarda el estado `"error"` (D21): `informarNegocioDeLaPantalla(ruta, "error")` guarda `{ ruta, negocio: null, tema: null, resultado: "error" }` y `esElMismoNegocio` compara además `resultado` y `tema`; el `negocioDeLaPantalla` que recibe `negocioAMostrar` es `undefined` ("todavía no informó", como hoy cuando la página falla sin informar) cuando `dePantalla.ruta !== pathname` o `resultado === "error"`, y `negocio` en los demás casos; el `informado` que recibe `temaDePantalla` se arma aparte: `{ slug, tema }` para `"listo"`, `null` para `"noEncontrado"`, `"error"` para `"error"` y `undefined` si no hay estado para esa ruta. `informarNegocioDeLaPantalla` con un negocio guarda `tema: normalizarTema(negocio.tema)`; la verificación del recordado (`setVerificacion`) sigue guardando solo `{ nombre, slug }`.
- [ ] 9.7 En `frontend/src/context/NegocioContext.tsx` (caché y aplicación): `const [cache, setCache] = useState(leerCacheTemas)` (inicializador perezoso, sin efecto); actualizar la caché solo desde callbacks con las funciones puras (`informarNegocioDeLaPantalla`: negocio con `conTemaDeNegocio`, `null` en una pantalla de negocio con `sinNegocio`, `"error"` sin tocarla; el `.then` de la consulta del dueño y `actualizarNegocioDelDueno`: `conTemaDeNegocio` más `conPanel`); `useEffect(() => guardarCacheTemas(cache), [cache])` sin `setState`; derivar `temaVigente` al renderizar con `temaDePantalla({ pantalla: pantallaDeRuta(pathname), rol, idUsuario: idUsuario ?? null, informado, negocioDelDueno, cache })`; `useLayoutEffect(() => aplicarTema(temaVigente), [temaVigente])` (sin `setState`); y exponer `temaVigente` en el valor del contexto.
- [ ] 9.8 Comprobar que no hay cambios de comportamiento en la barra: el nombre mostrado, `destinoTurnos` y el título de la pestaña siguen igual (ADM-056, ADM-057, NEG-029 y NEG-030 vigentes); el tema no usa `negocioMostrado`.
- [ ] 9.9 En `frontend/src/pages/BookingsPage.tsx` (alrededor de la línea 200) informar `{ nombre, slug, tema }` y, en el `catch` (líneas 227 a 236), informar `"error"` ante un error que no es 404; en `frontend/src/pages/ReservaInvitadoPage.tsx` (alrededor de las líneas 205 a 216) informar `{ nombre, slug, tema }` y `"error"` ante un error que no es 404.
- [ ] 9.10 En `frontend/index.html` agregar, al principio del `<head>`, el script en línea de D5 (lista `temas`, `rutasFijas`, clave `cacheTemas`, sesión `user` solo en `/admin` para un `DUENO` con el mismo `id` que `panel.usuario`, `try/catch`, lista blanca, `setAttribute("data-theme", ...)`), con el comentario que remite a `npm run verificar:temas`.
- [ ] 9.11 Crear `frontend/scripts/coherencia-temas.mjs` con las tres comprobaciones de D23 (identificadores en `index.css`, `utils/tema.ts`, `index.html`, `backend/src/modules/negocios/tema.ts` y el `CHECK` de la migración `*_tema_negocio`; rutas fijas de `App.tsx`, `pantallaDeRuta` y el script; comportamiento del script con `node:vm` y la tabla de casos de D23, incluidos `"rosa"`, almacenamiento que lanza y `/admin` con otro `id`) y agregar `verificar:temas` en `frontend/package.json`.
- [ ] 9.12 Cierre del tramo con los tres scripts en verde, lint y build; G1 (arranque y caché: los nueve pasos, con la CPU lenta y traza de rendimiento en el 2) y G2 (pantallas sin negocio y navegación; `useLayoutEffect` sin fotogramas intermedios; ningún selector en la barra ni en el menú) contra el backend en 3101 con el tema cambiado por `UPDATE` o `curl`. Registrar lo no verificado (sesión vencida que no pasó por `limpiarSesion`).
- [ ] 9.13 (usuario) Commit de T5b1.

## Fase 10: T5b2, sección "Tema" del panel (~140 líneas)

Implementa D22 (ADM-062, ADM-061). Depende de 8.6 y 9.7.

- [ ] 10.1 En `frontend/src/api/negocios.ts` agregar `cambiarTemaDelNegocio(tema: IdTema): Promise<{ tema: string }>` (`PATCH /admin/tema` con `{ tema }` solamente).
- [ ] 10.2 Crear `frontend/src/components/SeccionTema.tsx`: `useNegocio()` (`negocioDelDueno`, `actualizarNegocioDelDueno`, `recargarNegocioDelDueno`, `temaVigente`) sin consulta propia; tres estados como `SeccionDatosNegocio` (cargando, error con "Reintentar" y listo); `fieldset` con `legend` "Tema" y cinco botones de opción (`name="tema"`) en el orden de `TEMAS`, solo con el nombre, filas de 44 px (`min-h-11`); estado sin efectos `seleccion: IdTema | null` con `elegido = seleccion ?? guardado` y `guardado = normalizarTema(negocioDelDueno.datos.tema)`; "Guardar tema" deshabilitado si `elegido === guardado` o durante el envío; elegir no toca `<html>` ni la caché.
- [ ] 10.3 En `frontend/src/components/SeccionTema.tsx` (guardar): con éxito, `actualizarNegocioDelDueno({ ...datos, tema: respuesta.tema })`, `setSeleccion(null)` y la confirmación "Tema guardado." con `role="status"`; con error, `mensajeDeError(err, "No se pudo guardar el tema.")` (usa el `detail` o `message` del servidor) con `role="alert"`, conservando `seleccion` y sin cambiar el tema del panel. Estilo con tokens y `clasesAviso`, como las secciones vecinas.
- [ ] 10.4 En `frontend/src/pages/AdminDashboard.tsx` montar `SeccionTema` en la pestaña "Canchas", después de `SeccionPoliticaCobro` (bloque de las líneas 1233 a 1240), sin tocar las demás pestañas ni el modo "Bloquear turnos". Cierre del tramo con los tres scripts, lint y build; G5 (los nueve pasos, con el `PATCH` bloqueado en las herramientas del navegador para el error y dos dueños en el mismo navegador) y G3 repetido con la sección en los cinco temas.
- [ ] 10.5 (usuario) Commit de T5b2.

## Fase 11: T6, estilo sobrio (~140 líneas)

- [ ] 11.1 En `frontend/src/index.css` fijar `--radius-control` en 6 px y `--radius-panel` en 8 px.
- [ ] 11.2 En `frontend/src/utils/estilosEstado.ts` pasar `INSIGNIA`, `AVISO` e `ICONO` a la columna "Desde T6" de D9; quitar `rounded-full` y el relleno derecho en las llamadas de `frontend/src/pages/AdminDashboard.tsx`, `frontend/src/pages/MyBookingsPage.tsx`, `frontend/src/pages/ReservaInvitadoPage.tsx`, `frontend/src/components/DetalleReserva.tsx` y `frontend/src/components/TarjetaReservaGrilla.tsx`.
- [ ] 11.3 En `frontend/src/components/TarjetaReservaGrilla.tsx` dejar la tarjeta ocupada neutra (`border-borde bg-superficie-alta text-texto`; `COMPLETED` en `bg-fondo text-texto-suave`), sin línea ni color por estado.
- [ ] 11.4 Pasar a línea y palabra las insignias con fondo que D9 no enumera y ADM-060 alcanza: pagos del historial y "Inactiva" en `frontend/src/pages/AdminDashboard.tsx` ("Pago válido" éxito, reembolsado devuelto, motivo de reembolso aviso o error, "Inactiva" aviso), "Conectado" y "No conectado" en `frontend/src/components/SeccionMercadoPago.tsx` (éxito y neutro), "Vigente" en `frontend/src/components/SeccionPoliticaCobro.tsx` (éxito) y el deporte en `frontend/src/pages/BookingsPage.tsx` (neutro). Ver "Puntos a confirmar".
- [ ] 11.5 Quitar sombras marcadas y degradados restantes en `frontend/src` (buscar `shadow-` y `gradient`); el rayado de "Fuera de horario" se conserva.
- [ ] 11.6 Cierre del tramo con los tres scripts; G4 (estados e insignias, estilos calculados, radios de 6 px y borde de campos a 3:1), disposición (comparar con 0.5; la barra igual que antes, ADM-056 vigente) y G6 (escala de grises en los cinco temas).
- [ ] 11.7 (usuario) Commit de T6.

## Fase 12: verificación final

- [ ] 12.1 Con el árbol limpio, desde `frontend`: lint, build sin `VITE_API_URL`, `verificar:paleta` en cero, `verificar:contraste` y `verificar:temas`; desde `backend`: `npx tsc --noEmit`, `npm run test:unit` y `npm test` contra `reservas_prueba` con `DATABASE_URL_PRUEBA` (sin pruebas omitidas; comparar con la línea de base de 7.2); confirmar con `git diff --stat ac3a19b..HEAD -- backend` que el backend solo cambió en lo previsto por TB1 y TB2 (esquema, migración, `negocios/tema.ts`, `negocio.service.ts`, `negocio.controller.ts`, `admin.*` y pruebas) y que no hay `any` nuevo en ninguno de los dos.
- [ ] 12.2 (orquestador) Regresión en "Oscuro": guiones G1 a G4 de `tarjetas-grilla-filtro-cancha` y los del navegador de `bloqueo-de-turnos`; recorrido de las pantallas principales en los otros cuatro temas (cambiando el tema del negocio de prueba), incluidos un jugador y una reserva de invitado de ese negocio.
- [ ] 12.3 (orquestador) Confirmar la migración de tema en las dos bases (5433 y 5434), borrar los datos de prueba, devolver los negocios de prueba a `oscuro`, recargar la semilla en `reservas_prueba`, detener los procesos propios y recompilar sin `VITE_API_URL`.
- [ ] 12.4 Recorrer los criterios de éxito de `proposal.md` con su evidencia y registrar en `apply-progress.md` el estado de G0 a G7 y lo no verificado (Firefox, lector de pantalla, controles nativos en móviles, sesión vencida que no pasó por `limpiarSesion`, `useLayoutEffect` al navegar).
- [ ] 12.5 (usuario) Publicar `desarrollo` y confirmar la CI en verde antes de integrar en `main`.

## Fase 13: documentación

- [ ] 13.1 En `.claude/skills/dominio-reservas/SKILL.md` agregar la sección de temas (tema por negocio en `negocios.tema`, lista blanca y `CHECK`, tokens, `estilosEstado.ts`, regla sin clases de paleta, caché `cacheTemas`, `temaDePantalla`, scripts de verificación) y actualizar el mapa de `frontend/src/context/` y `utils/`; frontmatter intacto.
- [ ] 13.2 En `docs/producto/glosario.md` agregar "Tema", "Token", "Colores de estado" y "Caché del tema".
- [ ] 13.3 En `.claude/skills/prisma-migraciones/SKILL.md` agregar la regla de columna de texto con `CHECK` en lugar de enum cuando los valores no son identificadores válidos (caso `bosque-suave`); en `docs/operacion/despliegue.md` documentar la reversa manual de la columna con el formato de las anteriores (primero revertir el código, frontend y luego backend; después `ALTER TABLE "negocios" DROP CONSTRAINT IF EXISTS "negocios_tema_valido"`, `DROP COLUMN IF EXISTS "tema"`, `DELETE FROM "_prisma_migrations"` de la migración `*_tema_negocio` y `npx prisma generate`, con la consulta previa para conservar los temas elegidos) y anotar que una CSP futura debe permitir el script en línea del `<head>` (D5).
- [ ] 13.4 (usuario) Commit: `docs: documentar el sistema de temas por negocio`.

## Para el archivo (las ejecuta `sdd-archive`)

- [ ] 14.1 Fusionar la delta de `administracion` (agregar ADM-059, ADM-060, ADM-061 y ADM-062; reemplazar ADM-013, ADM-034, ADM-042 y ADM-052; ADM-056 y ADM-057 no se tocan) con el puente de formato de los archivos anteriores.
- [ ] 14.2 Fusionar la delta de `negocios` (agregar NEG-034; reemplazar NEG-001, NEG-006 y NEG-007) con el mismo puente de formato.
- [ ] 14.3 Fusionar la delta de `reservas` (reemplazar RES-021) y revisar IDs sin duplicados ni faltantes en los tres dominios.
- [ ] 14.4 Marcar el N.º 17 como hecho en `docs/producto/hoja-de-ruta.md` (con los cinco temas y el tema por negocio), anotar pendientes en `archive-report.md` y marcar estas casillas.

## Puntos a confirmar

1. **Insignias no enumeradas por el diseño (11.4).** ADM-060 dice que las demás insignias con fondo pasan a línea y palabra, pero D9 no incluye las de pagos, "Inactiva", Mercado Pago, "Vigente" ni el deporte. Los colores indicados en 11.4 son una propuesta; el deporte no es un estado y el usuario puede preferir otra presentación.
2. **Tamaño de TB1 y TB2.** Juntos suman ~510 líneas por las pruebas con base; están partidos en dos commits (~230 y ~280). Si alguno medido pasa de 400, se consulta (`size:exception` o partición), como en el N.º 16.
3. **Contraste estimado.** Los valores de D4 son estimaciones a mano; `verificar:contraste` (6.4) es la medición real y puede obligar a ajustes mínimos.
