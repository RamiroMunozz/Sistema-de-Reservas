# Tareas: panel-estados-filtros-animaciones (N.º 18)

Desglose de `proposal.md`, `design.md` (D1 a D17) y la delta `specs/administracion/spec.md` (ADM-063 a ADM-065 nuevos; ADM-012, ADM-013, ADM-025, ADM-041, ADM-042, ADM-044, ADM-047, ADM-060 y, desde T2c, ADM-017 modificados). Base: `desarrollo` en `1a4cead`.

Solo frontend: ningún archivo del backend cambia y no hay dependencias nuevas. El TDD estricto no aplica: no hay cambios de backend y el frontend no tiene runner de pruebas (`calidad-ci`, N.º 23), por lo que no hay tareas RED y GREEN. Cada tramo se verifica con lint, build, los scripts `verificar:paleta`, `verificar:contraste` y `verificar:temas`, y los guiones en el navegador.

## Review Workload Forecast

| Campo | Valor |
|---|---|
| Líneas cambiadas estimadas (altas + bajas, sin `openspec/`) | ~1.335 a ~1.800 en los siete tramos de código: T1a 120-170, T1b 120-180, T2 200-280, T2b 250-300, T2c 180-250, T3 190-260, T4 275-360; más la documentación |
| Riesgo contra el presupuesto de 400 | Alto para el total; por tramo: Bajo en T1a, T1b y T3; Medio en T2 y T4 |
| PR encadenados recomendados | Sí (como commits secuenciales por tramo en `desarrollo`, sin PR) |
| División sugerida | 7 commits de código (T1a, T1b, T2, T2b, T2c, T3, T4) más documentación y archivo |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | stacked-to-main, resuelta como práctica del proyecto: un commit del usuario por tramo en `desarrollo`, sin PR (integración en `main` por fast-forward al cerrar el día) |

Decision needed before apply: No
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

Cada tramo se mide antes de su commit (`git diff --numstat` más los archivos nuevos). Si pasa de unas 400 líneas, se consulta al usuario (partirlo o `size:exception`). Si T4 supera 400, el corte natural es el hook con las tarjetas y contadores por un lado, y los gráficos por otro.

### Suggested Work Units

"Comandos del tramo" significa los de la sección "Cierre de cada tramo". La reversa es `git revert` del commit del tramo.

| Unidad | Objetivo | Commit sugerido | Prueba específica | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|---|
| T1a (~120-170) | Estado por color y palabra en la grilla; "Jugada" en azul | `feat(panel): distinguir por color y palabra el estado de las reservas en la grilla` | `verificar:contraste` (con fallo provocado en un color de tarjeta) y comandos del tramo | G1, G2 y G3 | Vuelven la tarjeta sin color de estado, el gris y "Completada"; independiente |
| T1b (~120-180) | Editor de horarios con un renglón por día | `feat(panel): mostrar el editor de horarios con un renglón por día` | Comandos del tramo | G4 | Vuelve el editor apilado; independiente |
| T2 (~200-280) | Filtros por estado y por pago | `feat(panel): filtrar el historial por estado y por pago` | Comandos del tramo | G5 y G6 | Quita el módulo, el componente y los estados del panel; independiente |
| T2b (~280) | El mismo color por estado en listas y filtros | `feat(frontend): usar el mismo color por estado en listas y filtros` | `verificar:contraste` (con fallo provocado y token quitado) y comandos del tramo | G11 | Vuelven las tarjetas y filtros sin color de estado; requiere revertir solo sus archivos |
| T2c (~200) | El pago por color en filtros y tarjetas | `feat(panel): identificar el pago por color en filtros y tarjetas` | `verificar:contraste`, comprobación de la regla etiqueta y filtro, y comandos del tramo | G12 | Vuelven los filtros de pago sin color y el aviso de reembolso en la tarjeta; independiente |
| T3 (~190-260) | Series ocultables, tabla reducida y tonos | `feat(panel): reducir la tabla de ingresos y ocultar series desde la leyenda` | Comandos del tramo | G7 y G8 | Vuelven la tabla completa y la leyenda fija; requiere revertir antes T4 |
| T4 (~275-360) | Animaciones de "Estadísticas" | `feat(panel): animar las estadísticas al entrar en pantalla` | Comandos del tramo | G9 y G10 | "Estadísticas" vuelve sin animación; independiente |

### Orden y dependencias

- Todo es secuencial, con un solo escritor: fase 0, T1a, T1b, T2, T2b, T2c, T3, T4, verificación final, documentación y archivo.
- `AdminDashboard.tsx` se comparte entre T1a y T2, y `GraficoColumnas.tsx` entre T3 y T4, por lo que los tramos no se aplican en paralelo.
- T2 usa la etiqueta "Jugada" que deja T1a. T2b depende de T1a y T2. T2c depende de T2b. T4 depende de T3. T1b no depende de ningún otro tramo.
- Paralelizable: solo las capturas de la línea de base (0.5) con la lectura de medidas y las tareas de documentación 7.1 y 7.2.

### Reglas que rigen las tareas

- Cero `any`; sin `setState` síncrono en el cuerpo de un `useEffect`; un archivo de componente exporta solo componentes; clases de Tailwind completas y literales; solo tokens del tema.
- Las propiedades nuevas de componentes compartidos son opcionales y conservan el comportamiento actual por defecto (excepción: `TarjetaReservaGrilla`, de un solo uso).
- Identificadores, textos y comentarios nuevos en español.
- Fuera de alcance: backend, orientación de la grilla, filtro en el servidor, filtros de "Mis reservas", celda "Bloqueado" y modo de bloqueo, validaciones del editor, animaciones fuera de "Estadísticas".
- Los commits los hace el usuario, uno por tramo, sin atribución a IA; sin push desde los agentes.

### Cierre de cada tramo

Desde la carpeta `frontend`: `npm.cmd run lint`, `npm.cmd run build` sin `VITE_API_URL`, `npm.cmd run verificar:paleta` (en cero), `npm.cmd run verificar:contraste` y `npm.cmd run verificar:temas` (si `npm.cmd` falla por la ruta, usar los binarios de `node_modules/.bin` o `node scripts/<script>.mjs`). Después: revisión en el navegador por el orquestador con el guion del tramo, medición de líneas, registro en `apply-progress.md` (resultados, líneas, desvíos y lo no verificado) y commit del usuario.

### Entorno de los guiones

Chromium (chrome-devtools) sobre `vite build` con `VITE_API_URL=http://localhost:3101/api/v1` (fuera de la compilación final) y `vite preview` en un puerto libre (4174 a 4178); backend en 3101 con `FRONTEND_URL` de ese origen y `DATABASE_URL` de la base descartable `reservas_prueba` (puerto 5434; nunca la de desarrollo ni la de los archivos de entorno). Datos que cubran los cinco estados, un bloqueo, un invitado, señas, cobros en el lugar y devoluciones pendientes y hechas. El tema se cambia en la sección "Tema" del panel o con `PATCH /api/v1/admin/tema`. Las capturas van a una carpeta externa junto al repositorio (capturas-panel). No se tocan los servidores del usuario; al terminar se detienen los propios y se recompila sin `VITE_API_URL`.

### Trazabilidad de requisitos

| Requisito | Tareas |
|---|---|
| ADM-012 (tarjeta con estado, sin color de estado en otras celdas) | 1.1, 1.3, 1.4, 1.5, 1.10 |
| ADM-013 ("Jugada" en información; filtros y su mensaje vacío) | 1.2, 1.5, 1.10, 3.4, 3.7, 4.2 |
| ADM-025 (chip de una jugada sin atenuado) | 1.3, 1.10 |
| ADM-035 (las tarjetas no siguen los filtros) | 3.3, 3.7 |
| ADM-041 (series ocultables y tonos de "Turnos por estado") | 4.1, 4.2, 4.4, 4.6, 4.8 |
| ADM-042 (tabla reducida; reglas de animación y accesibilidad) | 4.3, 4.5, 4.6, 4.9, 5.11 |
| ADM-044 (línea de estado dentro de 96 px, sin atenuado) | 1.3, 1.4, 1.5, 1.10 |
| ADM-047 (un renglón por día) | 2.1 a 2.3, 2.6 |
| ADM-060 (color de fondo por estado solo en la tarjeta de la grilla) | 1.1, 1.10, 6.4 |
| ADM-063 (colores de estado, palabra y contraste) | 1.1, 1.3, 1.4, 1.6 a 1.8, 1.10, 1.11 |
| ADM-064 (filtros por estado y pago) | 3.1 a 3.5, 3.7, 3.8, 3.13, 3.17 |
| Color por estado en listas y filtros (ADM-013, ADM-060, ADM-063, ADM-064, RES-021, RES-046) | 3.11 a 3.17 |
| Pago por color en filtros y tarjetas (ADM-013, ADM-017, ADM-060, ADM-064) | 3.19 a 3.27 |
| ADM-065 (animaciones) | 5.1 a 5.8, 5.10, 5.11, 5.14, 5.20 a 5.22, 5.25 |
| Cambio de fecha sin saltos (ADM-011, ADM-012, ADM-035, ADM-043) | 5.17 a 5.19, 5.23 a 5.25 |

## Fase 0: preparación

- [x] 0.1 (usuario) Commitear la carpeta `openspec/changes/panel-estados-filtros-animaciones/` (hoy sin trackear). Mensaje sugerido: `docs(openspec): planificar panel-estados-filtros-animaciones con propuesta, specs, diseño y tareas`.
- [x] 0.2 (orquestador) Consulta de Context7 sobre React 19 (D15). Resuelta: una referencia de función puede devolver una limpieza, y StrictMode ejecuta en desarrollo un ciclo extra de montaje y limpieza. No hace falta el reemplazo con `useState` previsto en el diseño.
- [x] 0.3 (orquestador) Contrastes del tinte al 8 % sobre `superficie` (D1), recalculados con un script propio. Mínimos: 5,39 en Oscuro, 5,45 en Claro, 4,58 en Lino (`acento-texto` sobre `info`; es un icono), 4,74 en Bosque suave y 4,67 en Cacao. La medición definitiva es la de 1.7. Reemplazada por la decisión del 2026-12-23 (fase 1).
- [x] 0.4 Corrección del texto de ADM-047 ("apilarse"). La sección "Correcciones propuestas a las specs" de `design.md` (read-only) la lista como pendiente, pero ya está aplicada en la delta.
- [x] 0.5 Confirmar la rama `desarrollo`, el árbol limpio y la base descartable encendida; anotar en `apply-progress.md` la línea de base de lint, build y los tres scripts.
- [x] 0.6 (orquestador) Línea de base en el navegador sobre `1a4cead`: grilla (alto de filas y tarjetas, texto del navegador al 100 %, 125 % y 150 %), historial, editor de horarios con el cuerpo de su pedido de guardado, ventanas de diálogo (ancho) y "Estadísticas", a 1280, 768 y 360 px.
- [x] 0.7 Las comprobaciones de Tailwind 4 pendientes del diseño se cierran sobre el CSS compilado en el tramo que usa cada clase (1.8, 2.4 y 5.8); anotar en cada una lo observado.

## Fase 1: T1a, colores por estado (~120-170 líneas)

Implementa D1 a D4. Requisitos ADM-012, ADM-013, ADM-025, ADM-044, ADM-060 y ADM-063.

Decisión del usuario (2026-12-23): el tinte del 8 % se notaba poco; la tarjeta usa fondo y borde propios y opacos por tema y estado, sin opacidad (D1). Las tareas 1.1, 1.6, 1.7 y 1.8 se rehicieron con ese criterio.

- [x] 1.1 En `frontend/src/utils/estilosEstado.ts` agregar la tabla `TARJETA` (fondo y borde por estado con los tokens `--tema-tarjeta-*` de `frontend/src/index.css`, seis por tema con su puente `@theme`, clases literales y sin opacidad) y `clasesTarjetaReserva`, con `border-borde bg-superficie` por defecto (D1; ADM-063, ADM-060).
- [x] 1.2 En `frontend/src/utils/estilosEstado.ts` pasar `TONO_ESTADO_RESERVA.COMPLETED` de `neutro` a `info`; alcanza al historial, "Mis reservas" y la página del invitado; `EXPIRED` sigue en neutro (D1; ADM-013).
- [x] 1.3 En `frontend/src/components/TarjetaReservaGrilla.tsx` reemplazar la propiedad `completada` por `estado` y `palabraEstado`, aplicar `clasesTarjetaReserva` en lugar de `bg-superficie-alta`, usar `text-texto` en todos los estados y quitar el atenuado de la jugada (D1, D4; ADM-012, ADM-025, ADM-044, ADM-063).
- [x] 1.4 En `frontend/src/components/TarjetaReservaGrilla.tsx` sumar la línea de estado (entre el titular y el chip, con `clasesInsignia`), incluir el estado en el nombre accesible del botón ("Confirmada", "Jugada" o "Pendiente de pago"), usar separación de 2 px y pasar las medidas verticales a píxeles (relleno 8, líneas 16, acciones 24) (D3, D4; ADM-044, ADM-063).
- [x] 1.5 En `frontend/src/pages/AdminDashboard.tsx` cambiar la etiqueta de `COMPLETED` a "Jugada", pasar `estado` y `palabraEstado` (nulo en una pendiente) a la tarjeta y fijar en 24 px el botón compacto de WhatsApp; comprobar que "Completada" no queda en ningún texto de la interfaz (D3, D4; ADM-012, ADM-013).
- [x] 1.6 En `frontend/scripts/contraste.mjs` sumar los seis tokens de tarjeta y los pares de D2 (textos a 4,5; iconos y borde sobre `superficie` a 3), fallando si falta un token (D2; ADM-063, ADM-059).
- [x] 1.7 Ejecutar `verificar:contraste` en verde en los cinco temas; oscurecer a mano un color de tarjeta y quitar un token, comprobar que el script falla en ambos casos y deshacer los cambios (D2; ADM-063, escenario "Contraste de la tarjeta").
- [x] 1.8 Compilar y comprobar en el CSS generado que las seis clases `bg-tarjeta-*` y `border-tarjeta-*-borde` usan las variables del tema y que los cinco temas declaran los seis tokens (D1).
- [x] 1.9 Cierre técnico del tramo: lint, build, `verificar:paleta`, `verificar:contraste` y `verificar:temas`.
- [x] 1.10 (orquestador) Guiones G1 (cinco temas, escala de grises, nombre accesible, marcar y desmarcar jugado, foco visible en las tres tarjetas, color real del fondo contra el del tema, icono con el puntero encima en la jugada de "Lino", celdas "Libre" y "Bloqueado" sin color de estado), G2 (tarjeta de 96 px y filas de 113 px con tolerancia de 1 px, nombre largo, "Invitado", seña y saldo, texto al 125 % y al 150 % contra 0.6) y G3 (azul y "Jugada" en historial, detalle, "Mis reservas" e invitado; modo "Bloquear turnos" igual). El anillo de foco se recortaba y el orquestador ya agregó `focus-visible:after:ring-inset` en `frontend/src/components/TarjetaReservaGrilla.tsx` (D3, D4; ADM-012, ADM-013, ADM-025, ADM-044, ADM-060, ADM-063).
- [x] 1.11 (orquestador) Mostrar al usuario capturas de las tarjetas (tres estados, temas oscuros y claros) antes del commit. Si pide otros colores, cambiarlos en `frontend/src/index.css` y repetir 1.7 y 1.9.
- [x] 1.12 Medir las líneas del tramo y registrar resultados y desvíos en `apply-progress.md`; si pasa de 400, consultar.
- [x] 1.13 (usuario) Commit: `feat(panel): distinguir por color y palabra el estado de las reservas en la grilla`. Hecho: `2896f70`.

## Fase 2: T1b, editor de horarios (~120-180 líneas)

Implementa D5 a D7. Requisito ADM-047.

- [x] 2.1 En `frontend/src/components/VentanaDialogo.tsx` agregar la propiedad opcional `ancho` ("normal" por defecto, con el valor actual, o "ancha" de 48 rem) (D7; ADM-047 "Otras ventanas sin cambios").
- [x] 2.2 En `frontend/src/components/EditorHorarios.tsx` reemplazar `fieldset` y `legend` de cada día por `div role="group"` con `aria-labelledby` al nombre visible del día (D5; ADM-047 "Nombres accesibles").
- [x] 2.3 En `frontend/src/components/EditorHorarios.tsx` armar un solo marcado con grilla que cambia en `md`: encabezado `aria-hidden` una sola vez, rótulos `md:sr-only`, errores y nota de medianoche debajo de los controles de su día, y `ancho="ancha"` en la ventana; estado, validación, cuerpo del guardado y avisos sin cambios (D6, D7; ADM-047).
- [x] 2.4 Compilar y comprobar en el CSS generado que `md:sr-only` y la clase de columnas `md:grid-cols-[...]` de D6 se emiten dentro de la consulta de `md` (D6); anotar lo observado.
- [x] 2.5 Cierre técnico del tramo: lint, build, `verificar:paleta`, `verificar:contraste` y `verificar:temas`.
- [x] 2.6 (orquestador) Guion G4: a 1280x720 los siete renglones sin desplazar; a 768 y 360 px sin desborde horizontal; árbol de accesibilidad (grupo "Viernes", control "Apertura"); orden de `Tab`; nota de medianoche y errores bajo su día; cuerpo del guardado igual al de 0.6; ancho de las demás ventanas igual (D5 a D7; ADM-047).
- [x] 2.7 Medir las líneas del tramo y registrar en `apply-progress.md`; si pasa de 400, consultar.
- [x] 2.8 (usuario) Commit: `feat(panel): mostrar el editor de horarios con un renglón por día`. Hecho: `ea35363`.

## Fase 3: T2, filtros de estado y pago (~200-280 líneas)

Implementa D8 a D10. Requisitos ADM-064, ADM-013 y ADM-035.

- [x] 3.1 Crear `frontend/src/utils/filtroEstadoPago.ts` con los tipos, `OPCIONES_ESTADO`, `OPCIONES_PAGO`, `MENSAJE_SIN_COINCIDENCIAS` y `filtrarPorEstadoYPago` (función pura; pago con `muestraCobro` y `saldoPendiente`, devolución con `refundDue` no nulo) (D8; ADM-064).
- [x] 3.2 Crear `frontend/src/components/FiltrosEstadoPago.tsx` con dos grupos `role="group"` ("Estado" y "Pago"), botones `aria-pressed` de 44 px que se acomodan en varias líneas y `GrupoDeOpciones` interno (D9; ADM-064).
- [x] 3.3 En `frontend/src/pages/AdminDashboard.tsx` agregar `filtroEstado` y `filtroPago` con `useState` y montar el componente entre las tarjetas de estadísticas y la lista, visible también con lista vacía o error (D9; ADM-064, ADM-035).
- [x] 3.4 En `frontend/src/pages/AdminDashboard.tsx` derivar `reservasFiltradas` al renderizar, sin efectos, y ordenar los casos: cargando, error, lista vacía del servidor (mensajes actuales), sin coincidencias y filas; ningún filtro pide datos (D10; ADM-064, ADM-013).
- [x] 3.5 En `frontend/src/pages/AdminDashboard.tsx` sacar el aviso de reembolso de la rama con reservas, entre los filtros y la lista, con `role="status"` si es éxito y `role="alert"` si es error (D10; ADM-064 "Aviso de reembolso con la lista vacía").
- [x] 3.6 Cierre técnico del tramo: lint, build, `verificar:paleta`, `verificar:contraste` y `verificar:temas`.
- [x] 3.7 (orquestador) Guion G5: cada opción de estado y de pago, combinada entre sí y con día, mes y cancha; sin pedidos nuevos en la red; persistencia al cambiar de modo y pestaña, y reinicio al recargar; los dos mensajes vacíos; tarjetas sin cambios; `Enter` y `Espacio`; 360 px (D8 a D10; ADM-064, ADM-013, ADM-035).
- [x] 3.8 (orquestador) Guion G6: cancelar, registrar cobro y reembolsar con un filtro activo; aviso visible con la lista vacía. Sin Mercado Pago conectado, simular la respuesta del reembolso en el navegador y anotarlo (D10; ADM-064).
- [x] 3.9 Medir las líneas del tramo y registrar en `apply-progress.md`; si pasa de 400, consultar.
- [x] 3.10 (usuario) Commit: `feat(panel): filtrar el historial por estado y por pago`. Hecho: `7014dd1`.

## Fase 3b: T2b, el mismo color por estado en listas y filtros (~280 líneas)

Implementa D18. Requisitos ADM-013, ADM-060, ADM-063, ADM-064, RES-021 y RES-046. Pedido del usuario del 2026-12-23.

- [x] 3.11 En `frontend/src/index.css` agregar los tokens `--tema-tarjeta-{cancelada,vencida}` y sus `-borde` en los cinco temas con su puente `@theme inline`, y en `frontend/src/utils/estilosEstado.ts` ampliar `clasesTarjetaReserva` con `CANCELLED` y `EXPIRED` (D18; ADM-013).
- [x] 3.12 Aplicar `clasesTarjetaReserva` a las filas de "Todas las Reservas" y a las tarjetas de "Mis reservas", y ajustar los textos y bordes que no contrastan sobre esos fondos, sin cambiar disposición, textos ni acciones (D18; ADM-013, ADM-060, RES-021).
- [x] 3.13 Crear `frontend/src/components/BotonDeFiltro.tsx`, declarar el estado de cada opción y usar el componente en `FiltrosEstadoPago` y en `MyBookingsPage` (D18; ADM-064, RES-046).
- [x] 3.14 En `frontend/scripts/contraste.mjs` sumar los tokens y los pares de las listas y los filtros; comprobar que falla con un color alterado y con un token quitado (D18; ADM-013).
- [x] 3.15 Cierre técnico del tramo: lint, `tsc -b`, build, `verificar:paleta`, `verificar:contraste`, `verificar:temas` y clases nuevas en el CSS compilado.
- [x] 3.16 Medir las líneas del tramo y registrar en `apply-progress.md`.
- [x] 3.17 (orquestador) Guion G11: en los cinco temas, tarjetas de los cinco estados en "Todas las Reservas" (con insignias, pagos, cobro y acciones) y, en "Oscuro", en "Mis reservas"; opciones de estado sin elegir y elegidas, ancho sin cambios, foco visible sobre la elegida, teclado, escala de grises, botones con el puntero encima, detalle de la reserva y 360 px (D18; ADM-013, ADM-064, RES-021, RES-046).
- [x] 3.18 (usuario) Commit: `feat(frontend): usar el mismo color por estado en listas y filtros`. Hecho: `d6c3274`.

## Fase 3c: T2c, el pago por color en filtros y tarjetas (~200 líneas)

Implementa D19. Requisitos ADM-013, ADM-017, ADM-060 y ADM-064. Pedido del usuario del 2026-12-23.

- [x] 3.19 En `frontend/src/index.css` agregar los tokens `--tema-pago-{pagada,saldo,devolucion}` con `-texto` y `-borde` en los cinco temas y su puente `@theme inline` (D19; ADM-013).
- [x] 3.20 En `frontend/src/utils/filtroEstadoPago.ts` agregar la función pura `etiquetasDePago`, sus rótulos y el color de cada opción de pago, y hacer que `filtrarPorEstadoYPago` la reutilice (D19; ADM-064, escenario "Etiqueta y filtro coinciden").
- [x] 3.21 En `frontend/src/pages/AdminDashboard.tsx` mostrar las etiquetas junto al estado, permitir que la primera línea se parta y quitar el aviso de `refundDue`, comprobando que la lista de pagos conserva la diferencia para todos los motivos (D19; ADM-013, ADM-017).
- [x] 3.22 En `frontend/src/utils/estilosEstado.ts` y `frontend/src/components/BotonDeFiltro.tsx` dar color a las opciones de pago sin duplicar el botón (D19; ADM-064, ADM-060).
- [x] 3.23 En `frontend/scripts/contraste.mjs` sumar los tokens y medir texto sobre etiqueta (4,5) y borde contra `fondo` y las cinco tarjetas (3); comprobar que falla con un color alterado y con un token quitado (D19; ADM-013).
- [x] 3.24 Cierre técnico del tramo: lint, `tsc -b`, build, `verificar:paleta`, `verificar:contraste`, `verificar:temas`, clases en el CSS compilado y comprobación temporal de la equivalencia entre etiqueta y filtro.
- [x] 3.25 Medir las líneas del tramo y registrar en `apply-progress.md`.
- [x] 3.26 (orquestador) Guion G12: en los cinco temas, las tres etiquetas sobre las cinco tarjetas y las opciones de pago sin elegir y elegidas; ancho sin cambios, foco, teclado, escala de grises, 360 px, etiqueta contra filtro y motivos de reembolso en la lista de pagos. Mostrar capturas al usuario antes del commit; si pide otros tonos, cambiarlos en `frontend/src/index.css` y repetir 3.24 (D19; ADM-013, ADM-017, ADM-064).
- [x] 3.27 (usuario) Commit: `feat(panel): identificar el pago por color en filtros y tarjetas`. Hecho: `34834d1`.
- [x] 3.28 (orquestador) Igualar la tonalidad de los colores de pago con la de los estados en los cinco temas, medir el contraste y verlo en el navegador.
- [x] 3.29 (usuario) Commit: `style(panel): igualar la tonalidad de los colores de pago con la de los estados`. Hecho: `869d742`.

## Fase 4: T3, "Ingresos por día" y tonos (~190-260 líneas)

Implementa D11 a D14. Requisitos ADM-041, ADM-042 y ADM-013.

- [x] 4.1 En `frontend/src/utils/graficos.ts` reemplazar el color `neutro` por `error` en `ColorDeGrafico` y `COLORES_DE_GRAFICO`, y agregar la función pura `tieneMovimientos(columna)` (alguna parte o el negativo distintos de 0; no usa el neto) (D12, D14; ADM-041, ADM-042).
- [x] 4.2 En `frontend/src/components/GraficosDelTablero.tsx` dar a "Turnos por estado" los tonos jugados `info`, confirmados `exito`, pendientes `aviso` y cancelados `error`, sin cambiar el orden (D14; ADM-041, ADM-013).
- [x] 4.3 En `frontend/src/components/TablaDelGrafico.tsx` agregar la propiedad opcional `resumida` (filas reducidas, rótulo y mensaje vacío) con el botón `aria-pressed` "Ver todos los días" dentro del `details`, encima de la tabla (D12; ADM-042).
- [x] 4.4 En `frontend/src/components/GraficoColumnas.tsx` agregar `seriesOcultables`: estado de series ocultas, copia de columnas con 0 para el dibujo, eje según lo visible (o el completo si lo visible suma 0), texto emergente solo con lo visible y leyenda como botones `aria-pressed` de al menos 32 px; resumen, tabla y totales con los datos completos (D11; ADM-041).
- [x] 4.5 En `frontend/src/components/GraficoColumnas.tsx` agregar `rotuloVerTodas`: filas reducidas con `tieneMovimientos`, `clave` por rótulo, mensaje "Sin ingresos en <mes>." y `sinDatos` con la misma función (D12; ADM-042).
- [x] 4.6 En `frontend/src/components/GraficosDelTablero.tsx` activar en "Ingresos por día" las series ocultables y la tabla reducida, con `key={mes}` para reiniciar ambas al cambiar de mes (D13; ADM-041, ADM-042).
- [x] 4.7 Cierre técnico del tramo: lint, build, `verificar:paleta`, `verificar:contraste` y `verificar:temas`.
- [x] 4.8 (orquestador) Guion G7: ocultar cada serie y las tres; eje, texto emergente, totales, tabla y tarjetas; cambio de mes y de pestaña; teclado; los otros gráficos de columnas sin botones (D11, D13; ADM-041).
- [x] 4.9 (orquestador) Guion G8: tabla reducida, día con neto 0, "Ver todos los días" activado y desactivado, mes sin movimientos, reinicio y tonos de "Turnos por estado" en los cinco temas y en escala de grises (D12 a D14; ADM-041, ADM-042).
- [x] 4.10 Medir las líneas del tramo y registrar en `apply-progress.md`; si pasa de 400, consultar.
- [x] 4.11 (usuario) Commit: `feat(panel): reducir la tabla de ingresos y ocultar series desde la leyenda`. Hecho: `10bd99a`.

## Fase 5: T4, animaciones de "Estadísticas" (~275-360 líneas)

Implementa D15 a D17. Requisitos ADM-065, ADM-040 y ADM-042. Depende de la fase 4.

- [x] 5.1 Crear `frontend/src/hooks/useEntradaEnPantalla.ts` con `FaseDeEntrada`, el registro por carga de página, la referencia de función con limpieza, `IntersectionObserver` (umbral 0,2), el respaldo en "final" y `clasesDeEntrada` con clases literales (D15, D16; ADM-065).
- [x] 5.2 En `frontend/src/index.css` agregar los `@keyframes` `aparecer`, `crecer-vertical` y `crecer-horizontal` y las clases de entrada dentro de la consulta `screen` y `prefers-reduced-motion: no-preference`, con `.entrada-en-espera` al final (D16; ADM-065).
- [x] 5.3 Crear `frontend/src/components/Contador.tsx`: 700 ms con `requestAnimationFrame` y `setAvance` solo dentro del cuadro, valor final en `sr-only` y copia animada con `aria-hidden`, sin región viva (D17; ADM-065 "Valor final accesible").
- [x] 5.4 En `frontend/src/components/TarjetaEstadistica.tsx` agregar la propiedad opcional `claveDeEntrada`; sin ella no se anima (grilla e historial quedan igual) (D16; ADM-065).
- [x] 5.5 En `frontend/src/components/TarjetasDelTablero.tsx` pasar las claves `tarjeta:dia|mes:<nombre>` y `contador:dia|mes:<nombre>` y usar `Contador` como valor; un porcentaje nulo se muestra sin contador (D15, D17; ADM-065, ADM-040).
- [x] 5.6 En `frontend/src/components/GraficoColumnas.tsx` envolver los rectángulos de cada columna en un `g` con crecimiento vertical desde `yCero`, observando el elemento `role="img"` con la clave `grafico:<título>`; ejes, rótulos y marco del día quedan fuera (D15, D16; ADM-065 "Barras desde el cero", ADM-042).
- [x] 5.7 En `frontend/src/components/BarraComposicion.tsx` y `frontend/src/components/GraficoBarrasHorizontales.tsx` aplicar el crecimiento horizontal con sus claves de gráfico y quitar `motion-safe:transition-[width]` (D15, D16; ADM-065).
- [x] 5.8 Compilar y comprobar en el CSS generado que las clases y los `@keyframes` escritos fuera de `@layer` se conservan, en el mismo orden y dentro de la consulta de medios (D16); anotar lo observado. Observado: los tres `@keyframes` se conservan antes de la consulta `screen` y `prefers-reduced-motion: no-preference`, con las cuatro clases en el orden escrito y `.entrada-en-espera` al final.
- [x] 5.9 Cierre técnico del tramo: lint (reglas de hooks), build, `verificar:paleta`, `verificar:contraste` y `verificar:temas`.
- [x] 5.10 (orquestador) Guion G9: entrada al desplazarse; una sola vez al volver a la pestaña, cambiar de mes y pasar de "Mes" a "Día"; devolución que crece hacia abajo (`transform-origin` en el `g`); umbral a 360 px; recarga que vuelve a animar (D15, D16; ADM-065).
- [x] 5.11 (orquestador) Guion G10: movimiento reducido (sin estado oculto ni conteo); `IntersectionObserver` borrado antes de cargar; valor final en el árbol de accesibilidad durante el conteo; tabla sin animación; grilla e historial sin animaciones (D15 a D17; ADM-065, ADM-042).
- [x] 5.12 Medir las líneas del tramo y registrar en `apply-progress.md`; si pasa de 400, consultar (corte sugerido: hook, tarjetas y contadores; luego gráficos).
- [x] 5.13 (usuario) Commit: `feat(panel): animar las estadísticas al entrar en pantalla`. Hecho: `fc7a8b2`.
- [x] 5.14 Pedido del usuario del 2026-12-23: animar en cada entrada a la pestaña. `olvidarEntradas` en el hook y su llamada al desmontar `TableroEstadisticas` (D15; ADM-065).
- [x] 5.15 (orquestador) Comprobar en el navegador que volver a la pestaña repite conteo y gráficos, y que cambiar de mes no.
- [x] 5.16 (usuario) Commit: `feat(panel): animar las estadísticas en cada entrada y suavizar el cambio de fecha` (incluye T4b; después de 5.25). Hecho: `27d0295`.

### T4b: cambio de fecha sin saltos

Implementa D20. Requisitos ADM-011, ADM-012, ADM-035, ADM-043 y ADM-065. Pedido del usuario del 2026-12-23. Comparte commit con 5.14.

- [x] 5.17 Crear `frontend/src/hooks/useConservado.ts` (`useConservado` y `clasesDeAtenuado`) (D20).
- [x] 5.18 En `frontend/src/components/TableroEstadisticas.tsx` conservar el período anterior, con su filtro, mientras carga otro mes, atenuado y con `aria-busy` (D20; ADM-043, ADM-011).
- [x] 5.19 En `frontend/src/components/EstadisticasDelPeriodo.tsx` conservar título y valores anteriores en lugar de "..." (D20; ADM-035).
- [x] 5.20 En `frontend/src/components/Contador.tsx` contar desde el número visible cuando cambia el valor (D17, D20; ADM-065).
- [x] 5.21 Quitar `yaAnimadas`, `olvidarEntradas` y las claves del hook y de sus usos; `key={mes}` en el contenedor de los gráficos (D15, D20; ADM-065).
- [x] 5.22 En `frontend/src/components/GraficoColumnas.tsx` sacar el marco del día de las columnas y deslizarlo (D20; ADM-065).
- [x] 5.23 En `frontend/src/pages/AdminDashboard.tsx` y `frontend/src/index.css` conservar la grilla anterior, inerte y atenuada, dibujada con su fecha, con fundido al llegar la nueva y aviso si falla (D20; ADM-012).
- [x] 5.24 Cierre técnico: lint, `tsc -b`, build, `verificar:paleta`, `verificar:contraste`, `verificar:temas`, CSS compilado y medición de líneas.
- [x] 5.25 (orquestador) Guion G13: otro día y otro mes en "Estadísticas" (sin esqueletos ni cambio de altura, conteo desde el valor visible, barras solo con otro mes, marco en los días 1 y último, textos emergentes); Día y Mes; entrada a la pestaña; grilla con otra fecha, cambio rápido, respuesta lenta y fallida, refresco, marcar jugado, modo "Bloquear turnos" y `Esc`; tarjetas del historial; movimiento reducido; StrictMode en `vite dev` (D20).

## Fase 6: verificación final

- [x] 6.1 Con el árbol limpio, en la carpeta del frontend: lint, build sin `VITE_API_URL`, `verificar:paleta`, `verificar:contraste` y `verificar:temas`.
- [x] 6.2 Regresión del backend, sin modificarlo: `npx tsc --noEmit`, `npm run test:unit` y `npm test` contra `reservas_prueba` con `DATABASE_URL_PRUEBA` definida y sin pruebas omitidas (línea de base: 1.537 unitarias y 2.208 en la suite completa).
- [x] 6.3 Comprobar que `git diff --stat 1a4cead..HEAD -- backend` no lista archivos y que el diff del frontend no agrega ningún `any`.
- [x] 6.4 (orquestador) Recorrido de cierre en los cinco temas, a 360, 768 y 1280 px y con teclado: grilla con reservas de todos los estados, celda "Libre" tras cancelar, modo "Bloquear turnos", historial y "Mis reservas" con el color de su estado (T2b) y las etiquetas de pago (T2c), y "Estadísticas" (ADM-060, ADM-063 a ADM-065).
- [x] 6.5 Recorrer los 13 criterios de éxito de `proposal.md` (read-only) con su evidencia y registrar en `apply-progress.md` el estado de G1 a G10 y lo no verificado (Firefox, lector de pantalla real, móviles).
- [x] 6.6 (orquestador) Recargar la semilla de `reservas_prueba`, devolver los negocios de prueba a `oscuro`, detener los procesos propios y recompilar sin `VITE_API_URL`.
- [x] 6.7 (usuario) Publicar `desarrollo` y confirmar la CI en verde.

## Fase 7: documentación

- [x] 7.1 En `.claude/skills/dominio-reservas/SKILL.md` documentar los colores de la tarjeta (tokens `--tema-tarjeta-*`, fondo y borde opacos por tema), los filtros de estado y pago, las animaciones de "Estadísticas" y que `verificar:contraste` mide las tarjetas pero no los fondos con opacidad; frontmatter intacto.
- [x] 7.2 En `docs/producto/glosario.md` agregar los términos que aporten ("Color de estado de la tarjeta", "Con saldo" y "Devolución pendiente"); si no aportan, marcar la tarea con el motivo.
- [x] 7.3 En `docs/producto/hoja-de-ruta.md` registrar cómo se resolvieron los puntos del N.º 18 (orientación de la grilla, "pagadas" como filtro aparte y filtro de "Ingresos por día").
- [x] 7.4 (usuario) Commit: `docs: documentar los estados, filtros y animaciones del panel`. Hecho: `91920d9`.

## Fase 8: archivo (las ejecuta `sdd-archive`)

- [x] 8.1 Fusionar la delta en `openspec/specs/administracion/spec.md` con el puente de formato de los archivos anteriores: agregar ADM-063 a ADM-065 y reemplazar ADM-011, ADM-012, ADM-013, ADM-017, ADM-025, ADM-035, ADM-041, ADM-042, ADM-043, ADM-044, ADM-047 y ADM-060; `administracion` pasa de 62 a 65 requisitos, sin IDs duplicados ni faltantes y con los no modificados idénticos. Fusionar también la delta en `openspec/specs/reservas/spec.md`: reemplazar RES-021 y RES-046; `reservas` queda en 48 requisitos.
- [x] 8.2 En `openspec/specs/administracion/spec.md` actualizar la observación 40: desde este cambio `verificar:contraste` mide los fondos y bordes de la tarjeta de la grilla; los fondos con opacidad siguen sin medirse.
- [x] 8.3 Marcar el N.º 18 como `hecho` en `docs/producto/hoja-de-ruta.md`, anotar los pendientes en `archive-report.md` y marcar las casillas de esta fase.
- [ ] 8.4 (usuario) Commit: `docs(openspec): archivar panel-estados-filtros-animaciones y fusionar sus specs`.
