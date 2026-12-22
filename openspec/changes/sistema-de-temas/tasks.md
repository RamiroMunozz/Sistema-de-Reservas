# Tareas: sistema-de-temas (N.º 17)

Desglose de `proposal.md`, `design.md` (D1 a D15, guiones G0 a G7) y las delta specs `specs/administracion` (ADM-059, ADM-060, ADM-013, ADM-034, ADM-042, ADM-056, ADM-057) y `specs/reservas` (RES-021). Solo frontend: ningún archivo de `backend/` cambia. El frontend no tiene pruebas automáticas ni TDD: se verifica con lint, build, los scripts `verificar:paleta` y `verificar:contraste` y los guiones en el navegador. Base: `desarrollo` en `ac3a19b`.

## Review Workload Forecast

| Campo | Valor |
|---|---|
| Líneas cambiadas estimadas (altas + bajas, sin `openspec/`) | Diseño: ~1.890 en total más ~30 a ~50 de las insignias de 8.4. Real probable: ~1.900 a ~2.400 |
| Riesgo contra el presupuesto de 400 | Alto para el total; por tramo: Medio en T1 a T4 y T5a, Bajo en T3b, T5b y T6 |
| PR encadenados recomendados | Sí (como commits secuenciales por tramo en `desarrollo`, sin PR) |
| División sugerida | 8 commits de código (T1, T2, T3a, T3b, T4, T5a, T5b, T6) más documentación y archivo |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | pending (práctica fija del proyecto: un commit del usuario por tramo en `desarrollo`, sin PR; a confirmar antes de aplicar) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: pending
400-line budget risk: High

Cada tramo se mide al cerrarlo (`git diff --numstat` más los archivos nuevos); si pasa de 400, se consulta al usuario (partirlo o `size:exception`).

### Suggested Work Units

"Lint y build" es `npm.cmd run lint` y `npm.cmd run build` desde `frontend`, sin `VITE_API_URL`. La reversa es `git revert` del tramo, en orden inverso.

| Unidad | Objetivo | Commit sugerido | Prueba específica | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|---|
| T1 (~280) | Tokens, armazón e ingreso | `refactor(frontend): agregar tokens de tema y migrar el armazón y el ingreso` | Lint, build, CSS emitido (1.3) | G0 de barra, ingreso y registro | Vuelven las clases de paleta del armazón; sin efecto en otras pantallas |
| T2 (~280) | Jugador e invitado | `refactor(frontend): migrar a tokens las pantallas del jugador y del invitado` | Lint, build, `verificar:paleta` | G0 de turnos, "Mis reservas" e invitado | Las tres páginas y sus mapas de estado |
| T3a (~285) | `AdminDashboard.tsx` | `refactor(panel): migrar a tokens el panel del dueño` | Lint, build, `verificar:paleta` | G0 del panel | `AdminDashboard.tsx` y los tonos de seña e invitado |
| T3b (~135) | Celdas, detalles, barra de bloqueo y filtros | `refactor(panel): migrar a tokens las celdas y los detalles de la grilla` | Lint, build, `verificar:paleta` | G0 de grilla y ventanas | Componentes del tramo y `cobroPanel.ts` |
| T4 (~330) | Secciones, estadísticas y gráficos | `refactor(panel): migrar a tokens las secciones y las estadísticas` | Lint, build, `verificar:paleta` en cero | G0 de secciones y G7 | Componentes del tramo y `graficos.ts` |
| T5a (~270) | Cinco paletas y arranque sin parpadeo | `feat(frontend): agregar las cinco paletas y aplicar el tema antes del primer pintado` | `verificar:contraste`, lint, build | G3 y G7 cambiando `data-theme` a mano | Vuelven los valores provisionales y se quita el script del `<head>` |
| T5b (~170) | Selector "Tema" y preferencia | `feat(frontend): agregar el selector de tema en la barra y en el menú` | Lint, build, los dos scripts | G1, G2, G3 y G5 (barra) | Quita selector y proveedor; la clave `tema` queda inocua |
| T6 (~170) | Estilo sobrio | `style(frontend): mostrar los estados como palabra con línea y suavizar radios` | Lint, build, los dos scripts | G4, G5, G6 y regresión | Vuelven las insignias teñidas y los radios anteriores |

### Orden y dependencias

- Todo es secuencial, con un solo escritor: fase 0, T1, T2, T3a, T3b, T4, T5a, T5b, T6, verificación, documentación y archivo. `utils/estilosEstado.ts`, `index.css`, `Navbar.tsx` y `AdminDashboard.tsx` se comparten entre tramos, así que los tramos no se aplican en paralelo.
- Paralelizable: solo las consultas y capturas de la fase 0 (0.3 a 0.5 entre sí) y la documentación de la fase 10 (10.1 y 10.2).
- T1 a T4 conservan la paleta visible (D15), por lo que cada commit se puede integrar en `main`. T5a necesita `verificar:paleta` en cero (cierre de T4). T6 necesita T2 a T3b (módulo de estados) y T5a.

### Reglas que rigen las tareas

- Cero `any`; sin `setState` síncrono en el cuerpo de un `useEffect`; un archivo de componente exporta solo componentes; clases de Tailwind completas y literales (D9). Lo nuevo, en español.
- Migración por rol del elemento, no por clase (tabla de D10). Radios en las mismas líneas que se tocan por color.
- El estilo cambia solo color, borde, radio, sombra y peso: no cambian disposición, textos, iconos, foco, teclado, flujos ni las medidas de ADM-044 y ADM-056.
- Fuera de alcance: backend, colores por estado en la grilla y filtros del dueño (N.º 18), preferencia en la cuenta (N.º 20), pruebas del frontend (N.º 23).
- Los commits los hace el usuario, uno por tramo, sin atribución a IA.

### Cierre de cada tramo (lo cita la tarea de cierre)

Desde `frontend`: `npm.cmd run lint`, `npm.cmd run build` sin `VITE_API_URL` y `npm.cmd run verificar:paleta` (si `npm.cmd` falla por la ruta, usar `./node_modules/.bin/` o `node scripts/<script>.mjs`); contar las líneas cambiadas y consultar si pasan de 400; anotar resultados, conteo de paleta y desvíos en `apply-progress.md`.

### Entorno de los guiones

Chrome-devtools sobre `vite build` (con `VITE_API_URL=http://localhost:3101/api/v1`, fuera de `dist`) y `vite preview` en un puerto libre (4174 a 4178); backend en 3101 con `FRONTEND_URL` de ese origen y `DATABASE_URL` de `reservas_prueba` (puerto 5434; nunca la de desarrollo ni la de `.env`). `emulate` para 320, 360 y 412 px. No se tocan los servidores del usuario; al terminar se detienen los propios y se recompila sin `VITE_API_URL`.

### Trazabilidad de requisitos

| Requisito | Tareas |
|---|---|
| ADM-059 (cinco temas, respaldo, persistencia, sin parpadeo, controles nativos, contraste) | 1.2, 1.5, 6.1 a 6.6, 7.1 a 7.3, 7.6 |
| ADM-060 (línea y palabra, radios, botones, bloqueo distinguible, sin cambios de disposición) | 2.1, 3.1, 4.2, 8.1 a 8.6 |
| ADM-013 (color de estado por token) | 2.1, 3.2, 8.2, 8.6 |
| ADM-034 (campo de fecha según el tema) | 1.5, 6.6 |
| ADM-042 (gráficos a 3:1 en los cinco temas) | 5.2, 5.5, 6.3, 6.6 |
| ADM-056 (selector en el menú, `Esc`, 44 px, sin desborde) | 7.3 a 7.6 |
| ADM-057 (opciones por rol con "Tema" al final) | 7.4, 7.6 |
| RES-021 (tema y estado en "Mis reservas") | 2.2, 8.2, 8.6 |

## Fase 0: preparación

- [x] 0.1 (usuario) Commitear `openspec/changes/sistema-de-temas/` (hoy sin trackear). Mensaje sugerido: `docs(openspec): planificar sistema-de-temas con propuesta, specs, diseño y tareas`. Hecho en `a2c5408`.
- [x] 0.2 Confirmar rama `desarrollo`, árbol limpio y `reservas_prueba` encendida (`docker.exe ps`); anotar la línea de base de `npm.cmd run lint` y `npm.cmd run build` en `frontend`.
- [x] 0.3 (orquestador) Verificar con Context7 (Tailwind 4.3.3) `@theme inline`, los modificadores de opacidad sobre tokens y `--color-*: initial`; antes de T5b, el estado inicial perezoso en React 19. Respaldo: las comprobaciones de 1.3 y 6.5. Anotar lo que quede sin verificar. Hecho el 2026-12-22: Context7 no indexa Tailwind 4.3.3 ni React 19 y sirvió la documentación actual. Confirmados `@theme inline` con variables de `[data-theme]`, `--color-*: initial` para quitar la paleta por defecto, los modificadores de opacidad compilados a `color-mix(in oklab, …)` (coincide con el build de 1.3) y que el inicializador perezoso de `useState` corre solo al inicializar (dos veces en desarrollo con StrictMode, por lo que debe ser puro). Sin verificar contra la versión exacta: `--color-*: initial` queda para 6.5.
- [x] 0.4 (orquestador) G0, línea de base sobre el commit base: capturas a 1280 y 360 px de ingreso, registro, turnos, "Mis reservas", invitado, las cinco pestañas del panel y sus ventanas, con datos en `reservas_prueba` que cubran todos los estados, un bloqueo, señas y cobros. Guardar fuera del repositorio. Hecho el 2026-12-22 sobre `1db0059` (worktree hermano `Sistema-de-Reservas-worktrees/base-temas`): 43 capturas en `D:\USUARIO\Desktop\SistemaReserva\capturas-temas\base\` (1280, 360 y una a 768), con 15 reservas cargadas por SQL en `reservas_prueba` (los seis estados, una serie de 3 bloqueos, señas, una devolución y cobros en el lugar). Límites: sin vista previa de serie en el modo de bloqueo y recaudación en un solo día.
- [x] 0.5 (orquestador) Medir la base para G5: alto de filas y ancho de columnas de la grilla (ADM-044), áreas táctiles y ausencia de desborde a 320, 360, 412 y 768 px. Hecho el 2026-12-22 (`capturas-temas\base\medidas.md`): filas de 113 px y tarjetas de 96 px en todos los anchos; columnas de 200 px a 320, 360 y 412 (213 a 768 y 373 a 1280, estiradas); sin desborde horizontal en las cinco pestañas; áreas táctiles por debajo de 40 px ya existentes en la base (pestañas 32 px, iconos de tarjeta 24x24, radios 13x13, entre otras).

## Fase 1: T1, tokens, armazón e ingreso (~280 líneas)

Implementa D1, D2, D3 (valores provisionales), D9 (inicio), D11, D12 y D13 (script de paleta).

- [x] 1.1 Crear `frontend/scripts/clases-paleta.mjs` con los patrones de D13 (archivo, línea, clase y total; código 1 si hay resultados) y agregar `verificar:paleta` en `frontend/package.json`. Anotar el conteo inicial.
- [x] 1.2 En `frontend/src/index.css`: bloque `:root, [data-theme="oscuro"]` con los 23 `--tema-*` provisionales de D3 y `color-scheme: dark`, `@theme inline` (con respaldo en `--color-velo`), `--radius-control` 0.5rem y `--radius-panel` 0.75rem, y fondo y color de `html`.
- [x] 1.3 Compilar y comprobar en `dist/assets/*.css` que `.bg-fondo` usa `var(--tema-fondo)` y que `bg-error/10` emite `color-mix(` con `var(--tema-error)` (antes de migrar pantallas).
- [x] 1.4 Crear `frontend/src/utils/estilosEstado.ts` con `TonoEstado` y `clasesAviso` (columna "Hasta T6" de D9).
- [x] 1.5 Migrar `frontend/src/components/CampoFecha.tsx` (quitar `[color-scheme:dark]`, actualizar el comentario a ADM-034, icono `text-acento-texto`) y `frontend/src/components/VentanaDialogo.tsx` (`backdrop:bg-velo`).
- [x] 1.6 Migrar `frontend/src/App.tsx`, `frontend/src/components/Navbar.tsx`, `frontend/src/components/ProtectedRoute.tsx` y `frontend/src/components/RaizDelSitio.tsx`.
- [x] 1.7 Migrar `frontend/src/pages/LoginPage.tsx` y `frontend/src/pages/RegistroPage.tsx`.
- [x] 1.8 Cierre del tramo y G0 de barra, ingreso y registro contra 0.4 (derivas de D3 y D15 aceptadas; ningún elemento sin color; consola sin errores). Hecho el 2026-12-22 (capturas en `D:\USUARIO\Desktop\SistemaReserva\capturas-temas\t1\`): sin defectos; derivas aceptadas en "Crear cuenta" y "Panel Canchero" (botón secundario); `::backdrop` igual a la base; aviso de error legible; foco visible; `input[type=date]` con `color-scheme: dark`; sin desborde a 360 en las cinco pestañas; consola sin errores salvo el 401 esperado del login fallido. Sin capturar el calendario nativo abierto.
- [ ] 1.9 (usuario) Commit de T1.

## Fase 2: T2, jugador e invitado (~280 líneas)

- [ ] 2.1 En `frontend/src/utils/estilosEstado.ts` agregar `TONO_ESTADO_RESERVA` y `clasesInsignia`.
- [ ] 2.2 Migrar `frontend/src/pages/MyBookingsPage.tsx`: borrar `ESTILOS_ESTADO`, filtros seleccionados a `bg-acento text-sobre-acento`, botones secundarios y destructivos según D10. `ETIQUETAS_*` sin cambios.
- [ ] 2.3 Migrar `frontend/src/pages/BookingsPage.tsx` (campos a `bg-campo`, velo del modal, "Pagar" a primario).
- [ ] 2.4 Migrar `frontend/src/pages/ReservaInvitadoPage.tsx`: borrar `ESTILOS_ESTADO`, avisos con `clasesAviso`, "Pagar" a primario.
- [ ] 2.5 Cierre del tramo y G0 de turnos (con su modal), "Mis reservas" e invitado.
- [ ] 2.6 (usuario) Commit de T2.

## Fase 3: T3a, panel del dueño (~285 líneas)

Todo en `frontend/src/pages/AdminDashboard.tsx` salvo 3.1.

- [ ] 3.1 En `frontend/src/utils/estilosEstado.ts` agregar `TONO_SENA` y `TONO_INVITADO`.
- [ ] 3.2 En `frontend/src/pages/AdminDashboard.tsx` reemplazar `CLASES_ESTADO`, `CLASES_SENA` y `EtiquetaInvitado` por los tonos del módulo, y migrar historial y pagos.
- [ ] 3.3 En `frontend/src/pages/AdminDashboard.tsx` migrar pestañas, barra de la grilla (modo activo a `bg-bloqueo border-texto-fuerte` con la marca "Activo"), celdas "En curso", "Fuera de horario" (rayado con `var(--color-borde)`) y "Libre".
- [ ] 3.4 En `frontend/src/pages/AdminDashboard.tsx` migrar la pestaña "Canchas", avisos y modales propios (`bg-velo`).
- [ ] 3.5 Cierre del tramo y G0 de las pestañas del panel.
- [ ] 3.6 (usuario) Commit de T3a.

## Fase 4: T3b, celdas, detalles y filtros (~135 líneas)

- [ ] 4.1 Migrar `frontend/src/components/CeldaBloqueoGrilla.tsx` (`border-4 border-double border-bloqueo`), `frontend/src/components/CeldaLibreSeleccionable.tsx` (selección `bg-acento/10 ring-acento`, check conservado) y `frontend/src/components/BarraBloqueo.tsx` (confirmar a primario, sombra `shadow-sm`).
- [ ] 4.2 En `frontend/src/utils/estilosEstado.ts` agregar `TONO_RESUMEN_COBRO`; borrar `CLASES_RESUMEN_COBRO` de `frontend/src/utils/cobroPanel.ts` y usar el tono en `frontend/src/components/TarjetaReservaGrilla.tsx` y `frontend/src/components/DetalleReserva.tsx`; migrar ambos (tarjeta ocupada provisional `border-acento/30 bg-acento/10`).
- [ ] 4.3 Migrar `frontend/src/components/DetalleBloqueo.tsx` (confirmación `bg-error text-sobre-acento`), `frontend/src/components/CobroReserva.tsx`, `frontend/src/components/FiltroReservas.tsx` y `frontend/src/components/SelectorCancha.tsx`.
- [ ] 4.4 Cierre del tramo y G0 de la grilla, detalle de reserva, detalle de bloqueo y barra flotante.
- [ ] 4.5 (usuario) Commit de T3b.

## Fase 5: T4, secciones, estadísticas y gráficos (~330 líneas)

- [ ] 5.1 Migrar `frontend/src/components/EditorHorarios.tsx`, `frontend/src/components/FormularioCancha.tsx`, `frontend/src/components/SeccionDatosNegocio.tsx`, `frontend/src/components/SeccionMercadoPago.tsx` y `frontend/src/components/SeccionPoliticaCobro.tsx` (avisos con `clasesAviso`).
- [ ] 5.2 En `frontend/src/utils/graficos.ts` renombrar las series a `exito`, `info`, `devuelto`, `aviso` y `neutro`; ajustar y migrar `frontend/src/components/GraficoColumnas.tsx`, `frontend/src/components/GraficoBarrasHorizontales.tsx`, `frontend/src/components/BarraComposicion.tsx`, `frontend/src/components/GraficosDelTablero.tsx` y `frontend/src/components/TablaDelGrafico.tsx`.
- [ ] 5.3 En `frontend/src/utils/estilosEstado.ts` agregar `clasesIcono`; en `frontend/src/components/TarjetaEstadistica.tsx` cambiar `colorIcono` por `tono`, y actualizar y migrar `frontend/src/components/TarjetasDelTablero.tsx` y `frontend/src/components/EstadisticasDelPeriodo.tsx`.
- [ ] 5.4 Migrar `frontend/src/components/TableroEstadisticas.tsx` y `frontend/src/components/SelectorMes.tsx`, y cualquier resto que liste `verificar:paleta` hasta dar cero.
- [ ] 5.5 Cierre del tramo, G0 de secciones y "Estadísticas", y G7 (series, columna resaltada, leyenda y "Ver datos en tabla" a 500 y 1400 px).
- [ ] 5.6 (usuario) Commit de T4.

## Fase 6: T5a, cinco paletas y arranque (~270 líneas)

Implementa D3, D4, D5, D13 (contraste) y D14. Depende de 5.4.

- [ ] 6.1 En `frontend/src/index.css` reemplazar los valores provisionales por los de D3: cinco bloques `[data-theme]` (`oscuro` con `:root`), cada uno con los 23 tokens y su `color-scheme` (`light` en Claro y Lino).
- [ ] 6.2 En `frontend/index.html` agregar `data-theme="oscuro"` en `<html>` y el script en línea del `<head>` de D5 (clave `tema`, lista blanca, `try/catch`).
- [ ] 6.3 Crear `frontend/scripts/contraste.mjs` con los pares de D4 (tokens faltantes y coincidencia de identificadores entre `index.css` e `index.html`; la de `src/utils/tema.ts` queda activa al crearlo en 7.1) y agregar `verificar:contraste` en `frontend/package.json`.
- [ ] 6.4 Ejecutar `verificar:contraste`; ajustar el mínimo de luminosidad de los pares que fallen y anotar cada desvío de D3 en `apply-progress.md`.
- [ ] 6.5 En `frontend/src/index.css` agregar `@theme { --color-*: initial; }` antes del bloque `inline` y comprobar en el build que una clase de paleta de prueba no genera CSS (si no borra, quitar la línea y anotarlo; retirar la clase de prueba).
- [ ] 6.6 Cierre del tramo con `verificar:contraste` en verde, G3 cambiando `data-theme` desde la consola (restos de otro tema, campos en Claro, calendario y lista de un `select`) y G7 en los cinco temas.
- [ ] 6.7 (usuario) Commit de T5a.

## Fase 7: T5b, selector y preferencia (~170 líneas)

Implementa D6, D7 y D8.

- [ ] 7.1 Crear `frontend/src/utils/tema.ts` (`IdTema`, `TEMAS` en el orden Oscuro, Claro, Lino, Bosque suave, Cacao; `esTema`, `temaDelDocumento`, `aplicarTema`, `guardarTema`).
- [ ] 7.2 Crear `frontend/src/context/temaContextDef.ts`, `frontend/src/context/useTema.ts` y `frontend/src/context/TemaContext.tsx` (inicializador perezoso, sin efectos), y envolver `frontend/src/App.tsx` con `TemaProvider` por fuera de `AuthProvider`.
- [ ] 7.3 Crear `frontend/src/components/SelectorTema.tsx` (rótulo "Tema", `stopPropagation` de `Esc`, 44 px de alto en el menú).
- [ ] 7.4 En `frontend/src/utils/opcionesNavegacion.ts` agregar `"tema"` como última opción de los cuatro casos; en `frontend/src/components/Navbar.tsx` renderizarla en barra y panel.
- [ ] 7.5 En `frontend/src/components/Navbar.tsx` permitir la segunda línea por encima de `md` (`flex-wrap`, `min-w-24` para el nombre, D8).
- [ ] 7.6 Cierre del tramo con los dos scripts; G1 (arranque, persistencia, valor desconocido, almacenamiento bloqueado, sin parpadeo), G2 (roles, `Esc` del menú, del selector y del modo "Bloquear turnos"; registrar qué hace Chromium con la lista abierta), G3 con el selector y la medición de la barra de G5 (320, 360, 412, 768 y 1024 px).
- [ ] 7.7 (usuario) Commit de T5b.

## Fase 8: T6, estilo sobrio (~170 líneas)

- [ ] 8.1 En `frontend/src/index.css` fijar `--radius-control` en 6 px y `--radius-panel` en 8 px.
- [ ] 8.2 En `frontend/src/utils/estilosEstado.ts` pasar `INSIGNIA`, `AVISO` e `ICONO` a la columna "Desde T6" de D9; quitar `rounded-full` y el relleno derecho en las llamadas de `frontend/src/pages/AdminDashboard.tsx`, `frontend/src/pages/MyBookingsPage.tsx`, `frontend/src/pages/ReservaInvitadoPage.tsx`, `frontend/src/components/DetalleReserva.tsx` y `frontend/src/components/TarjetaReservaGrilla.tsx`.
- [ ] 8.3 En `frontend/src/components/TarjetaReservaGrilla.tsx` dejar la tarjeta ocupada neutra (`border-borde bg-superficie-alta text-texto`; `COMPLETED` en `bg-fondo text-texto-suave`), sin línea ni color por estado.
- [ ] 8.4 Pasar a línea y palabra las insignias con fondo que D9 no enumera y ADM-060 alcanza: pagos del historial y "Inactiva" en `frontend/src/pages/AdminDashboard.tsx` ("Pago válido" éxito, reembolsado devuelto, motivo de reembolso aviso o error, "Inactiva" aviso), "Conectado" y "No conectado" en `frontend/src/components/SeccionMercadoPago.tsx` (éxito y neutro), "Vigente" en `frontend/src/components/SeccionPoliticaCobro.tsx` (éxito) y el deporte en `frontend/src/pages/BookingsPage.tsx` (neutro). Ver "Puntos a confirmar".
- [ ] 8.5 Quitar sombras marcadas y degradados restantes en `frontend/src` (buscar `shadow-` y `gradient`); el rayado de "Fuera de horario" se conserva.
- [ ] 8.6 Cierre del tramo con los dos scripts; G4 (estados e insignias, estilos calculados, radios de 6 px y borde de campos a 3:1), G5 (comparar con 0.5) y G6 (escala de grises en los cinco temas).
- [ ] 8.7 (usuario) Commit de T6.

## Fase 9: verificación final

- [ ] 9.1 Con el árbol limpio, desde `frontend`: lint, build sin `VITE_API_URL`, `verificar:paleta` en cero y `verificar:contraste`; confirmar con `git diff --stat ac3a19b..HEAD` que no cambió `backend/` y que no hay `any` nuevo.
- [ ] 9.2 (orquestador) Regresión en "Oscuro": guiones G1 a G4 de `tarjetas-grilla-filtro-cancha` y los del navegador de `bloqueo-de-turnos`; recorrido de las pantallas principales en los otros cuatro temas.
- [ ] 9.3 (orquestador) Borrar los datos de prueba, recargar la semilla, detener los procesos propios y recompilar sin `VITE_API_URL`.
- [ ] 9.4 Recorrer los criterios de éxito de `proposal.md` con su evidencia y registrar en `apply-progress.md` el estado de G0 a G7 y lo no verificado (Firefox, lector de pantalla, controles nativos en móviles).
- [ ] 9.5 (usuario) Publicar `desarrollo` y confirmar la CI en verde antes de integrar en `main`.

## Fase 10: documentación

- [ ] 10.1 En `.claude/skills/dominio-reservas/SKILL.md` agregar la sección de temas (tokens, `estilosEstado.ts`, regla sin clases de paleta, scripts, clave `tema`) y actualizar el mapa de `frontend/src/context/` y `utils/`; frontmatter intacto.
- [ ] 10.2 En `docs/producto/glosario.md` agregar "Tema", "Token" y "Colores de estado"; anotar en `docs/operacion/despliegue.md` que una CSP futura debe permitir el script en línea (D5).
- [ ] 10.3 (usuario) Commit: `docs: documentar el sistema de temas`.

## Para el archivo (las ejecuta `sdd-archive`)

- [ ] 11.1 Fusionar la delta de `administracion` (agregar ADM-059 y ADM-060; reemplazar ADM-013, ADM-034, ADM-042, ADM-056 y ADM-057) con el puente de formato de los archivos anteriores.
- [ ] 11.2 Fusionar la delta de `reservas` (reemplazar RES-021) y revisar IDs sin duplicados ni faltantes.
- [ ] 11.3 Marcar el N.º 17 como hecho en `docs/producto/hoja-de-ruta.md` (con los cinco temas), anotar pendientes en `archive-report.md` y marcar estas casillas.

## Puntos a confirmar

1. **Insignias no enumeradas por el diseño (8.4).** ADM-060 dice que las demás insignias con fondo pasan a línea y palabra, pero D9 no incluye las de pagos, "Inactiva", Mercado Pago, "Vigente" ni el deporte. Los colores indicados en 8.4 son una propuesta; el deporte no es un estado y el usuario puede preferir otra presentación.
2. **Estrategia de cadena.** Confirmar antes de aplicar: un commit por tramo en `desarrollo`, sin PR.
