# Progreso de aplicación: sistema-de-temas (N.º 17)

Modo: estándar (el frontend no tiene TDD). Almacén: hybrid.

## Estado

| Tarea | Estado | Evidencia |
|---|---|---|
| 0.2 | hecha | Rama `desarrollo`, árbol limpio, `reservas_prueba` y `sports_booking_postgres` arriba (`docker.exe ps`). Línea de base: `eslint` sin errores, `tsc -b` sin errores, `vite build` correcto. Conteo inicial de `verificar:paleta`: 966 |
| 0.3, 0.4, 0.5 | pendientes | Las tareas son del orquestador y requieren Context7 y chrome-devtools, que el ejecutor de apply no tiene. Sin capturas de G0 ni medidas de G5 |
| 1.1 a 1.7 | hechas | Ver abajo |
| 1.8 | parcial | Lint, build y `verificar:paleta` hechos; falta G0 de barra, ingreso y registro (navegador) |
| 2.1 a 2.4 | hechas | Ver "T2: resultados" |
| 2.5 | parcial | Lint, build, `verificar:paleta` y conteo hechos; falta G0 de turnos (con su modal), "Mis reservas" e invitado (navegador, del orquestador) |
| 3.1 a 3.4 | hechas | Ver "T3a: resultados" |
| 3.5 | parcial | Lint, build, `verificar:paleta` y conteo hechos; falta el G0 de las pestañas del panel (navegador, del orquestador) |
| 0.1, 1.9, 2.6 | del usuario | Commits (2.6 pendiente) |
| 7.1 a 7.8 | hechas | Ver "TB1: resultados" |
| 7.10 | parcial | Parte estática y medición hechas; falta la 7.9 (orquestador: base 5433 y HTTP real) |
| 8.2 a 8.7 | hechas | Ver "TB2: resultados" |
| 8.9 | parcial | Parte estática y medición hechas; falta la 8.8 (orquestador) |
| 9.1 a 9.11 | hechas | Ver "T5b1: resultados" |
| 9.12, 9.13 | hechas | G1 y G2 hechos (ver "T5b1: guiones G1 y G2"); commit `660f436` |
| 10.1 a 10.3 | hechas | Ver "T5b2: resultados" |
| 10.4, 10.5 | hechas | G5 y G3 (ver "T5b2: guiones G5 y G3"); commit `dc5c129` |
| 11.1 a 11.5 | hechas | Ver "T6: resultados" |
| 11.6 | parcial | Lint, build, tres scripts y medición hechos; faltan G4, disposición y G6 (orquestador) |

## T1: resultados

- `npm run lint` (eslint): sin errores. `tsc -b`: sin errores. `vite build`: correcto.
- `verificar:paleta`: 966 al inicio, 863 al cerrar T1; cero en los 8 archivos del tramo (`App.tsx`, `Navbar.tsx`, `ProtectedRoute.tsx`, `RaizDelSitio.tsx`, `CampoFecha.tsx`, `VentanaDialogo.tsx`, `LoginPage.tsx`, `RegistroPage.tsx`).
- 1.3 confirmado en `dist/assets/*.css`: `.bg-fondo{background-color:var(--tema-fondo)}`; `bg-error/10` emite `@supports (color:color-mix(...)){...color-mix(in oklab, var(--tema-error) 10%, transparent)}` con `var(--tema-error)` (con un respaldo a color pleno sin `color-mix`); `backdrop:bg-velo::backdrop{background-color:var(--tema-velo,#0009)}` (el respaldo del velo llega al CSS); `rounded-control` y `rounded-panel` usan `var(--radius-control)` y `var(--radius-panel)`; `html{background-color:var(--tema-fondo);color:var(--tema-texto)}`; el bloque `:root,[data-theme=oscuro]` lleva `color-scheme:dark` y los 22 `--tema-*` de color más `--tema-velo`.
- Lo que el diseño dejó sin verificar de Tailwind 4.3.3: modificadores de opacidad sobre token `inline` (confirmado, ver arriba). `--color-*: initial` queda para 6.5 (T5a). `::backdrop` heredando variables sigue sin verificar en navegador (mitigado por el respaldo del `var()`).
- Tamaño: 212 agregadas y 53 borradas = 265 líneas (incluye 56 de `clases-paleta.mjs`, 73 de `index.css` y 26 de `estilosEstado.ts`). Dentro del presupuesto de 400.

## Desvíos y notas

- `index.css`: el bloque lleva 22 colores `--tema-*` más `--tema-velo` (23 en total, como D2).
- Los avisos de error de `LoginPage` y `RegistroPage` usan `clasesAviso("error")` (borde y fondo al 30 % y 10 %, antes 20 % y 10 %): deriva permitida por D3.
- "Panel Canchero" y "Crear cuenta" de la barra pasan a botón secundario (`bg-superficie border-borde-fuerte text-texto`), según la fila de botones teñidos de D10; antes eran verdes translúcidos. Deriva visible aceptada por D15.
- El icono de `CampoFecha` pasa el hover a `hover:text-acento-hover` (igual valor que `acento-texto` en los valores provisionales: sin cambio visible hasta T5a).
- `shadow-xl` de las tarjetas de ingreso se conserva hasta 8.5.

## T2: resultados

- `eslint`: sin errores. `tsc -b`: sin errores. `vite build`: correcto (el CSS emite `border-error` con `var(--tema-error)` y `color-mix(` para los modificadores de opacidad).
- `verificar:paleta`: 863 al abrir T2 y 652 al cerrar (211 menos); cero en `MyBookingsPage.tsx`, `BookingsPage.tsx`, `ReservaInvitadoPage.tsx` y `estilosEstado.ts`.
- Tamaño: 140 agregadas y 120 borradas = 260 líneas (BookingsPage 43/42, MyBookingsPage 30/33, ReservaInvitadoPage 42/45, estilosEstado 25/0). Dentro del presupuesto de 400. Finales de línea preservados.
- `estilosEstado.ts`: agrega `TONO_ESTADO_RESERVA` (`Record<EstadoAgenda, TonoEstado>`), el mapa `INSIGNIA` (hasta T6: `border border-<tono>/30 bg-<tono>/20 text-<tono>`) y `clasesInsignia`. `ESTILOS_ESTADO` desaparece de las dos páginas; `ETIQUETAS_*` sin cambios.

## T2: desvíos y derivas visibles esperables para el G0

- Insignia de estado: "Jugada" y "Vencida" pasan de `slate-300` y `slate-400` a un solo `neutro` (slate-400), con fondo y borde de `slate-400` en lugar de `slate-500`; "Pendiente", "Confirmada" y "Cancelada" iguales (mismo oklch).
- "Pagar" y "Cancelar" de "Mis reservas": "Pagar" pasa de verde translúcido a primario lleno (`bg-acento`, conserva `border border-acento` para no cambiar la medida); "Cancelar" pasa de rojo translúcido con relleno al pasar el puntero a destructivo con borde (`border-error text-error hover:bg-error/10`).
- "Pagar" de `BookingsPage` (acción del modal) e invitado: de celeste a verde primario (D10, cambio de rol). "Reservar de nuevo" sin cambio de color.
- "Reintentar", "Copiar enlace" y "Cancelar reserva" del invitado: de `slate-800` a secundario (`bg-superficie`, hover `superficie-alta`, `border-borde-fuerte`): más oscuro en reposo.
- Avisos con `clasesAviso` (error, éxito, aviso): borde y fondo al 30 % y 10 %; el texto interior del aviso de éxito del enlace pasa de `emerald-300` a `exito` (emerald-400) y el de aviso de `amber-300` a `aviso` (amber-400): un poco más saturados.
- Texto pequeño `slate-300` y `slate-200` pasa a `texto` (slate-200) y `slate-600` de turnos cerrados a `texto-tenue` (slate-500): un poco más claro. "Ocupado" de `rose-500` a `error` (red-400).
- Chips de deporte y filtros: sin selección con `bg-fondo` (igual que slate-950) y borde `borde-fuerte` (slate-700, antes slate-800) en los campos y chips de filtro: borde un poco más visible. Radios: controles a 0.5 rem y paneles a 0.75 rem (antes `rounded-lg` 0.5 rem, `rounded-xl` 0.75 rem y `rounded-2xl` 1 rem en tarjetas: tarjetas un poco menos redondeadas).
- `shadow-lg` y `shadow-2xl` de tarjetas y modal se conservan hasta T6.

## T3a: resultados

- `eslint`: sin errores. `tsc -b`: sin errores. `vite build`: correcto; el CSS emite `--color-borde:var(--tema-borde)` (el rayado "Fuera de horario" usa `var(--color-borde)` y resuelve), `bg-bloqueo`, `border-texto-fuerte`, `bg-velo`, `border-error` y `bg-fondo/60` con `var(--tema-*)`.
- `verificar:paleta`: 652 al abrir T3a y 400 al cerrar (252 menos); cero en `AdminDashboard.tsx` y `estilosEstado.ts`.
- Tamaño: 160 agregadas y 149 borradas = 309 líneas (`AdminDashboard.tsx` 148/149, `estilosEstado.ts` 12/0). Dentro del presupuesto de 400. Finales de línea preservados (LF).
- `estilosEstado.ts`: agrega `TONO_SENA` y `TONO_INVITADO` (importa el tipo `EstadoSenaPanel` de `cobroPanel`). `CLASES_ESTADO`, `CLASES_SENA` y los colores de `EtiquetaInvitado` desaparecen de `AdminDashboard.tsx`; el historial usa `clasesInsignia(TONO_ESTADO_RESERVA[...])`.
- Tareas 3.1 a 3.4 hechas; 3.5 parcial (lint, build, paleta y conteo hechos; falta el G0 de las pestañas del panel, del orquestador).

## T3a: desvíos y derivas visibles esperables para el G0

- Insignias de seña, "Invitado" y de pagos del historial: pasan de fondo sin borde a `clasesInsignia` (con `border border-<tono>/30`: 2 px más de alto y ancho) y de `rounded` (0.25 rem) a `rounded-control` (0.5 rem). "Invitado" pasa de violeta a neutro (slate-400); "Seña reembolsada" de slate-300 a `devuelto` (rose-400, `TONO_SENA`); "Completada" y "Vencida" de slate-300 a neutro (slate-400); "Bloqueado" de violet-300 a `bloqueo` (violet-400).
- Insignia "Inactiva" de la cancha: de `amber-400` sin borde a `clasesInsignia("aviso")` con borde.
- Botones: "Cargar Turno Manual" pierde `shadow-lg shadow-emerald-500/20` (D10) y el hover pasa a `acento-hover`; "Guardar" de seña pasa el hover de emerald-600 a `acento-hover` (emerald-300); "Reembolsar" (celeste teñido), "Reactivar" (verde teñido), "Editar" y "Horarios" pasan a secundario (`bg-superficie`, borde `borde-fuerte`; "Editar" y "Horarios" de slate-800 a `superficie`, más oscuros en reposo); "Desactivar" y "Cancelar" del historial pasan a destructivo con borde, sin relleno lleno al pasar el puntero; "Cancelar" del modal de turno manual pasa a secundario con borde (2 px más de alto) y los dos botones del modal tienen radio 0.5 rem (antes `rounded-xl`).
- "Bloquear turnos": en reposo de `slate-950` a `bg-superficie` (D10; más claro); activo de `bg-violet-500 border-violet-300` a `bg-bloqueo border-texto-fuerte` (borde blanco en lugar de violeta claro) y la marca "Activo" de `violet-200` a `texto-fuerte`. "Refrescar" de `slate-950` a `bg-superficie`.
- Avisos con `clasesAviso` (alta de cancha, grilla, seña, reembolso, errores, turno manual): borde y fondo al 30 % y 10 %; el aviso del modo de bloqueo pasa de `violet-950/40` con texto `violet-100` a `bloqueo` al 10 % con texto violeta 400.
- Radios: tarjetas y paneles de `rounded-2xl` (1 rem) y `rounded-xl` (0.75 rem) a `rounded-panel` (0.75 rem); controles de `rounded-lg` y `rounded-xl` a `rounded-control` (0.5 rem). Las celdas "En curso", "Fuera de horario" y "Libre" pasan de `rounded-lg` a `rounded-control` (mismo 0.5 rem: sin cambio).
- Rayado "Fuera de horario": de `rgb(30 41 59 / 0.5)` a `var(--color-borde)` pleno (slate-800): franjas más marcadas (D10 y 3.3). Celda "En curso": `bg-slate-950/60` a `bg-fondo/60`. Texto de las celdas pasa de `slate-600` a `texto-tenue` (slate-500): un poco más claro.
- Fecha, encabezados y textos: `slate-300` a `texto` (slate-200), `slate-400` a `texto-suave`, `slate-500` y `slate-600` a `texto-tenue`; campos de la pestaña "Canchas" y del modal con `bg-campo` y borde `borde-fuerte` (antes `slate-800`): borde un poco más visible. `border-slate-800/60` de las filas pasa a `border-borde/60` (mismo valor).
- Sin cambios (T6 o T3b): `shadow-lg`, `shadow` y `shadow-2xl` de tarjetas, grilla y modal; `rounded-full` del estado en el historial; `CLASES_RESUMEN_COBRO` y los componentes de celda, detalle y filtros (T3b).

## T3b: resultados

- `eslint`: sin errores. `tsc -b`: sin errores. `vite build`: correcto; el CSS emite `border-bloqueo`, `bg-bloqueo/10`, `hover:bg-error/10`, `bg-acento/30`, `hover:bg-neutro/30`, `text-aviso`, `rounded-t-panel` y `border-borde-fuerte`.
- `verificar:paleta`: 400 al abrir T3b y 269 al cerrar (131 menos); cero en los diez archivos del tramo (`CeldaBloqueoGrilla`, `CeldaLibreSeleccionable`, `BarraBloqueo`, `TarjetaReservaGrilla`, `DetalleReserva`, `DetalleBloqueo`, `CobroReserva`, `FiltroReservas`, `SelectorCancha` y `cobroPanel.ts`) y en `estilosEstado.ts`.
- Tamaño: 88 agregadas y 81 borradas = 169 líneas de código (BarraBloqueo 19/18, CeldaBloqueoGrilla 2/2, CeldaLibreSeleccionable 2/2, CobroReserva 11/11, DetalleBloqueo 11/11, DetalleReserva 13/9, FiltroReservas 4/4, SelectorCancha 3/3, TarjetaReservaGrilla 15/13, cobroPanel 0/7, estilosEstado 8/1). Dentro del presupuesto de 400. Finales de línea preservados (LF).
- `estilosEstado.ts`: agrega `TONO_RESUMEN_COBRO` (importa el tipo `TonoResumenCobro`). `CLASES_RESUMEN_COBRO` se borra de `cobroPanel.ts`; la tarjeta y el detalle usan `clasesInsignia(TONO_RESUMEN_COBRO[tono])`.
- Tareas 4.1 a 4.3 hechas; 4.4 parcial (lint, build, paleta y conteo hechos; falta el G0 de grilla, detalle de reserva, detalle de bloqueo y barra flotante, del orquestador).

## T3b: desvíos y derivas visibles esperables para el G0

- Chip de cobro (tarjeta y detalle) e insignia "Invitado" (tarjeta y detalle): pasan de fondo sin borde a `clasesInsignia` (con `border border-<tono>/30`: 2 px más de alto y ancho; la tarjeta mantiene sus 96 px por su altura fija) y de `rounded` (0.25 rem) a `rounded-control` (0.5 rem). "Pendiente" de amber-300 a `aviso` (amber-400), "Saldo" de sky-300 a `info` (blue-400 provisional) y "Pagada" de emerald-300 a `exito` (emerald-400). "Invitado" de violeta a neutro (slate-400).
- Tarjeta ocupada: `border-acento/30 bg-acento/10 text-acento-texto` (provisional de D10; emerald-300 pasa a emerald-400 en el texto); la `COMPLETED` de `slate-950/80` a `bg-fondo/80`. Radio de `rounded-xl` a `rounded-panel` (0.75 rem, igual). Acciones de la tarjeta: "Marcar como jugado" de emerald-400 a `acento-texto`; "Desmarcar jugado" de slate-300 a `texto`; "Cancelar turno" de rose-400 a `error` (red-400) con hover `error/10` (antes 30 %).
- Celda de bloqueo: `bg-violet-950/40` con texto `violet-100` y borde `violet-400/60` pasa a `bg-bloqueo/10`, texto `texto` y borde doble `bloqueo` pleno (violet-400): fondo más claro y borde más marcado; la nota de `violet-200` a `texto-suave`; radio de `rounded-xl` a `rounded-control` (0.75 a 0.5 rem, D10: celdas de la grilla).
- Celda libre seleccionable: borde de `slate-700` a `borde` (slate-800, igual que la celda "Libre" de `AdminDashboard`), texto de `slate-300` a `texto`; la incluida usa `bg-acento/10 ring-acento` (check conservado).
- Barra flotante: `shadow-2xl shadow-black/50` pasa a `shadow-sm` con `border-borde-fuerte` (D10); el borde del contenedor sube de `slate-700` a `borde-fuerte` (igual valor); `rounded-t-2xl` (1 rem) a `rounded-t-panel` (0.75 rem). "Bloquear turnos" (confirmar) de violeta a primario verde (`bg-acento`); "Cancelar" a secundario (`bg-superficie` en lugar de `slate-800`, más oscuro en reposo). "Reintentar" de la vista previa pasa de rojo claro a destructivo con borde (`border-error text-error`). Los avisos de error usan `clasesAviso("error")` con `rounded-panel`. Campos con `bg-campo` y borde `borde-fuerte` (antes `slate-800`: borde más visible).
- Detalle de bloqueo: "Confirmar" de `bg-rose-500 text-white` a `bg-error text-sobre-acento hover:opacity-90`; "Liberar turno" y "Liberar esta y las siguientes de la serie" de rosa teñido sin borde a destructivo con borde (`border-error text-error hover:bg-error/10`, 2 px más de alto: `min-h-11` los mantiene en 44 px); "Volver" a secundario (`bg-superficie`).
- `CobroReserva`: "Registrar cobro" y "Cambiar a …" pasan de verde y celeste teñidos a secundario (`bg-superficie`, borde `borde-fuerte`); "Borrar cobro" a destructivo con borde, sin relleno al pasar el puntero; radio de `rounded` a `rounded-control`.
- `FiltroReservas`: opción elegida de `bg-emerald-600 text-white` a `bg-acento text-sobre-acento` (emerald-500 con texto slate-950: más claro); contenedor `bg-campo` con borde `borde-fuerte` (antes `slate-800`); radios a `rounded-control`. `SelectorCancha`: `bg-campo`, borde `borde-fuerte` y radio `rounded-control`.
- Sin cambios: foco (solo los colores del anillo pasan a `acento`), disposición, textos, iconos, teclado y medidas de ADM-044. `SelectorMes.tsx` queda para T4 (tarea 5.4).

## T4: resultados

- `eslint`: sin errores. `tsc -b`: sin errores. `vite build`: correcto; el CSS emite `fill-exito`, `fill-info`, `fill-devuelto`, `fill-aviso`, `fill-neutro`, `bg-devuelto`, `stroke-borde-fuerte`, `stroke-borde`, `fill-texto-fuerte`, `stroke-texto-fuerte`, `accent-acento`, `bg-superficie-alta`, `border-superficie`, `focus-visible:outline-acento`, `rounded-panel` y `rounded-control` con `var(--tema-*)`.
- `verificar:paleta`: 269 al abrir T4 y 0 al cerrar (código de salida 0): cero en todo `frontend/src`.
- Tamaño: 180 agregadas y 161 borradas = 341 líneas de código (estimado ~330; dentro de 400; sin `size:exception`). Finales de línea preservados (LF). Archivos: `EditorHorarios`, `FormularioCancha`, `SeccionDatosNegocio`, `SeccionMercadoPago`, `SeccionPoliticaCobro`, `GraficoColumnas`, `GraficoBarrasHorizontales`, `BarraComposicion`, `GraficosDelTablero`, `TablaDelGrafico`, `TarjetaEstadistica`, `TarjetasDelTablero`, `EstadisticasDelPeriodo`, `TableroEstadisticas`, `SelectorMes`, `utils/graficos.ts` y `utils/estilosEstado.ts`.
- `estilosEstado.ts`: agrega `ICONO` y `clasesIcono` (hasta T6: `border border-<tono>/30 bg-<tono>/20 text-<tono>`). `TarjetaEstadistica` cambia `colorIcono: string` por `tono: TonoEstado` y sus dos usuarios pasan `tono` (`exito`, `info`, `aviso`, `error`). `colorValor` se conserva (por defecto `text-texto-fuerte`).
- `graficos.ts`: series renombradas a `exito`, `info`, `devuelto`, `aviso` y `neutro` (`esmeralda`, `cielo`, `rosa`, `ambar`, `pizarra` desaparecen); `GraficosDelTablero` y `GraficoColumnas` (la serie "devuelto") actualizados. "Ver datos en tabla", leyendas y SVG accesibles sin cambios de estructura.
- Tareas 5.1 a 5.4 hechas; 5.5 parcial (lint, build, paleta y conteo hechos; faltan el G0 de secciones y "Estadísticas" y el G7, del orquestador).

## T4: desvíos y derivas visibles esperables para el G0 y el G7

- Avisos (errores y confirmaciones de las secciones, del editor de horarios, del formulario de cancha y del tablero) pasan a `clasesAviso` (borde y fondo al 30 % y 10 %, igual que antes salvo el texto `slate-300` del aviso "No se pudo verificar la conexión" que pasa a `neutro` slate-400); radios de `rounded-xl` (0.75 rem) a `rounded-panel` (0.75 rem, igual).
- "Reintentar" de las estadísticas: de rojo teñido con relleno al pasar el puntero a destructivo con borde `error` (D10). "Reconectar" de Mercado Pago: de celeste teñido a secundario (`bg-superficie`, borde `borde-fuerte`); "Desconectar": de rojo teñido con relleno a destructivo con borde. "Guardar" del editor, del formulario de cancha y de datos, política y Mercado Pago: de emerald-500 con hover claro u oscuro a primario `acento` con hover `acento-hover`. "Cancelar" del editor y del formulario de cancha: de `slate-800` a secundario (`bg-superficie`, con borde: más oscuro en reposo y 2 px más alto en el formulario). Botón "Restablecer" de datos: de `slate-950` a `bg-superficie`.
- Campos del editor, del formulario y de datos de negocio: `bg-campo` con borde `borde-fuerte` (antes `slate-800`): borde un poco más visible; radios de 0.5 rem a 0.5 rem (`rounded-control`). Opción de política de cobro sin elegir: `bg-fondo` con borde `borde-fuerte` y hover `texto-tenue`; elegida: `border-acento bg-acento/10`; radio de `rounded-xl` a `rounded-panel`.
- Insignias "Conectado", "No conectado" y "Vigente" (política): de fondo sin borde y `rounded` (0.25 rem) a `clasesInsignia` (con borde: 2 px más de alto y ancho) y `rounded-control` (0.5 rem); "No conectado" de `slate-300` a `neutro`.
- Recuadro del icono de las tarjetas de estadística: de `rounded-xl` a `rounded-control` (0.75 a 0.5 rem); el icono de "Reservas Confirmadas" pasa de blue-400 a `info` (sky-400 provisional: de azul a celeste); los demás colores iguales.
- Gráficos (G7): "En línea" y "Jugados" de `emerald-400` a `exito` (emerald-400, igual); "En el lugar" y "Confirmados" de `sky-400` a `info` (sky-400: igual); "Devuelto" de `rose-400` igual (`devuelto`); "Pendientes" `amber-400` igual; "Cancelados" `slate-400` igual (`neutro`). La barra de ranking de `GraficoBarrasHorizontales` (era `emerald-400` fijo) pasa a `bg-exito`. Pistas de las barras y de la composición de `slate-800` a `superficie-alta` (igual valor); cortes de la composición `border-superficie` (slate-900, igual). Cuadrícula `stroke-borde` (slate-800, igual); eje cero `stroke-borde-fuerte` (de slate-500 a slate-700: más tenue en el valor provisional); columna resaltada `stroke-texto-fuerte` y rótulo `fill-texto-fuerte` (blanco, igual); rótulos de ejes `fill-texto-suave` (slate-400, igual).
- Marcador de carga de `TarjetasDelTablero`: `bg-slate-700` pasa a `bg-borde-fuerte` (igual valor; en los temas claros será un gris medio, a revisar en T5a).
- `FormularioCancha`: el checkbox "Activa" conserva `rounded` y no recibe `accent-*` (el azul nativo del navegador no cambia; D10 no lo lista); su `text-emerald-500` pasa a `text-acento` (sin efecto sin el plugin de formularios). `EditorHorarios` ("Cerrado") sí usa `accent-acento` (ya tenía `accent-emerald-500`).
- Sombras `shadow-lg` de tarjetas y gráficos se conservan hasta T6. Foco, disposición, textos, iconos, teclado y medidas sin cambios.

## T5a: resultados

- `eslint`: sin errores. `tsc -b`: sin errores. `vite build`: correcto. `verificar:paleta`: 0 (código de salida 0). `verificar:contraste`: código de salida 0, los cinco temas pasan todos los pares sin excepciones.
- Tamaño: `index.css` 137/23, `index.html` 1/1, `package.json` 2/1 y `scripts/contraste.mjs` nuevo (119) = 284 líneas de código (estimado ~255; dentro de 400; sin `size:exception`). Finales de línea preservados (LF).
- 6.1: cinco bloques `[data-theme]` con los 22 tokens de D3 y su `color-scheme` (`light` en Claro y Lino; `dark` en el resto). `:root` queda unido al bloque `oscuro`. El identificador del tema Bosque suave es `bosque-suave` (D3 y D5). El velo de Oscuro pasa de `rgb(0 0 0 / 0.7)` (provisional) a `rgb(0 0 0 / 0.6)` (D3).
- 6.2: `<html lang="es" data-theme="oscuro">`, sin script (va en 9.10).
- 6.3: `scripts/contraste.mjs` (JS plano, sin dependencias): evalúa los pares de D4 más `acento-texto` sobre `campo` (citado por D12); falla si a un tema le falta alguno de los 22 tokens o si un color no es `#rrggbb`. `package.json` agrega `verificar:contraste`.
- 6.4: ningún par falló; no hay desvíos respecto de D3 (cero valores ajustados). Par más ajustado por tema: Oscuro `borde-fuerte`/`superficie-alta` 3,01 (mín 3,0); Claro `borde-fuerte`/`superficie-alta` 3,05; Lino `acento-texto`/`fondo` 4,60 (mín 4,5); Bosque suave `borde-fuerte`/`superficie-alta` 3,01; Cacao `texto-tenue`/`superficie-alta` 4,56. `borde-fuerte`/`superficie` (eje cero de los gráficos): ≥3,4 en los cinco temas.
- 6.5: `@theme { --color-*: initial; }` antes del bloque `inline`. Comprobado con un archivo temporal (`bg-red-500 text-slate-300 bg-fondo`): el CSS construido no contiene `bg-red-500`, `text-slate-300` ni `--color-red-500`, y sí `.bg-fondo`; `initial` borra la paleta en Tailwind 4.3.3. Archivo de prueba retirado (la línea se conserva).
- 6.6 abierta: faltan el G3 (cambiar `data-theme` desde la consola: restos de otro tema, campos en Claro, calendario y lista de un `select`) y el G7 en los cinco temas, del orquestador.

## T5a: desvíos y derivas visibles esperables para el G3 y el G7

- La paleta visible cambia de verdad en este tramo: Oscuro deja el azul noche y el verde neón por los valores de D3 (gris neutro `#17181a` con acento verde apagado `#8dbba9`); el texto sobre acento pasa a `#12211c`.
- Los temas claros no se activan solos (el script del `<head>` va en 9.10): para verlos hay que cambiar `data-theme` desde la consola. Marcador de carga de `TarjetasDelTablero` (`bg-borde-fuerte`): ahora gris medio en los claros, a revisar en el G7.
- El eje cero de los gráficos (`stroke-borde-fuerte`) pasa de 1,8:1 a ≥3,4:1 sobre `superficie`.

## TB1: resultados (2026-12-22)

- Línea de base (7.2, sobre e6308bd, `reservas_prueba` con semilla recargada): `tsc --noEmit` sin errores; `test:unit` 61 archivos y 1510 pruebas; `npm test` 95 archivos y 2154 pruebas, omitidas 0.
- RED 7.3: `tests/temaNegocio.test.ts` (18 pruebas, en `ARCHIVOS_CON_BASE`): 17 fallan (`Unknown field "tema"` en el `select` y `UPDATE` directo con columna inexistente); solo pasa el 404 sin `tema`.
- RED 7.4: 9 pruebas fallan por la ausencia de `tema` (6 de `edicionNegocio.test.ts`, 2 de `negociosPorSlug.test.ts`, 1 de `resolutorNegocio.test.ts`, que además espera `tema: true` en el `select`). `preferenciaPago.test.ts:138` no es `NegocioPublico`: sin cambio.
- GREEN 1 (7.5): migración `backend/prisma/migrations/20261222155720_tema_negocio/migration.sql` (columna generada por Prisma más el `CHECK negocios_tema_valido` a mano, con la reversa en la cabecera). 7.1(a): el SQL generado es exactamente `ADD COLUMN "tema" VARCHAR(20) NOT NULL DEFAULT oscuro`. 7.1(b): tras `migrate deploy`, `migrate diff --from-url` y `migrate diff --from-migrations --to-schema-datamodel --shadow-database-url` (base temporal `sombra_tema_tb1` creada y borrada en el contenedor de pruebas) dieron "No difference detected"; no se creó ninguna migración extra ni se reseteó nada. `prisma generate` dio `EPERM` (DLL del motor abierta por otro proceso) pero los tipos y el cliente JS quedaron al día.
- GREEN 2 y 3 (7.6, 7.7): `modules/negocios/tema.ts` (nuevo, sin `as` ni `any`); `negocio.service.ts` (`tema` en los dos `select`, en `NegocioDelDueno` y `NegocioPublico`, con `temaDeLaBase`); `negocio.controller.ts` (`obtener` devuelve `tema`).
- REFACTOR (7.8): sin duplicación. Final: `tsc` sin errores; `test:unit` 61 archivos y 1510 pruebas (también con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`); `npm test` 96 archivos y 2172 pruebas, omitidas 0 (2154 + 18 nuevas). Una corrida intermedia dio 2171 de 2172: `migracionDireccionesAnteriores.test.ts` enumeraba las columnas de `negocios` y ahora incluye `tema`.
- Tamaño (7.10): 277 líneas (altas más bajas): código 34 (`schema.prisma` 3, controlador 4, servicio 11, `tema.ts` 16), migración 13, pruebas 230 (`temaNegocio.test.ts` 215 nuevo y 15 en los ajustes). Estimado ~230; dentro de 400; sin `size:exception`.
- Pendiente del orquestador: 7.9 (migración en la base 5433 y HTTP real), que cierra 7.10.

## TB2: resultados (2026-12-22)

Modo: TDD estricto. Zod instalado: 4.6.7.

- Red de seguridad (sobre befe275, `reservas_prueba` con semilla recargada): `tsc --noEmit` sin errores; `test:unit` 61 archivos y 1510 pruebas; `npm test` 96 archivos y 2172 pruebas.
- RED 8.2: `tests/temaNegocioDueno.test.ts` (nuevo, Prisma simulado, 27 pruebas): 14 fallan con 404 por la ruta inexistente; 13 pasan (401 y 403, heredados de `router.use(soloDueno)`, y las funciones puras de TB1).
- RED 8.3: `tests/temaNegocio.test.ts` (9 pruebas nuevas): 8 fallan con 404; la de `PATCH /admin/negocio` que ignora `tema` ya pasaba (resguardo).
- GREEN (8.4 a 8.6): `temaSchema` y `CambioTemaDTO` en `admin.dto.ts`; `AdminService.cambiarTema` y `RespuestaTema`; `AdminController.cambiarTema`; ruta `PATCH /tema`. 54 de 54 en los dos archivos.
- 8.1 (dato para el orquestador): con Zod 4.6.7, `z.enum(TEMAS_NEGOCIO, "<mensaje>")` compila con la tupla `as const` y los siete casos inválidos responden 400 con `errors` igual a `[{ field: "tema", message }]`. La tarea queda sin marcar.
- TRIANGULATE: cinco identificadores, siete cuerpos inválidos, 404, campos ajenos, aislamiento A y B, tema vigente. REFACTOR (8.7): sin cambios.
- Final: `tsc --noEmit` sin errores; `test:unit` 62 archivos y 1537 pruebas (también con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA`); `npm test` 97 archivos y 2208 pruebas, omitidas 0.
- Tamaño: 299 líneas (altas más bajas): código 42 (controlador 15, servicio 20, DTO 6, rutas 1), pruebas 257 (`temaNegocioDueno.test.ts` 154, `temaNegocio.test.ts` 103). Estimado ~280; dentro de 400; sin `size:exception`. Finales de línea LF.
- Desvíos del diseño: ninguno de comportamiento; el servicio desestructura `tema` del resultado en lugar de `resultado.tema`.
- Reversa: las cuatro piezas de `admin.*` y sus pruebas; TB1 sigue válido.
- Pendiente: 8.8 (orquestador, HTTP real y migración desde cero), que cierra 8.1 y 8.9; 8.10 (usuario).

### TB2: verificación en ejecución (8.8, orquestador, 2026-12-22)

Hecho el 2026-12-22: `migrate deploy` desde cero en una base temporal (creada y borrada) sin errores, y sin pendientes sobre `reservas_prueba`. Por HTTP real: 401 sin token, 403 a `JUGADOR` y `SUPER_ADMIN`, 400 con `"azul"` y cuerpo vacío, 200 con los cinco temas y con el mismo tema repetido; con el id y el slug de B en el cuerpo y en la consulta cambió solo A; los campos ajenos no modificaron nada; `PATCH /admin/negocio` cambió solo el nombre; la dirección anterior devolvió el slug y el tema vigentes. Migración aplicada también en la base de desarrollo (5433). Datos devueltos y backend propio detenido.

## T5b1: resultados (2026-12-23)

Modo: estándar (el frontend no tiene runner de pruebas). Base: a02dbfa.

- Desde `frontend`: `npm.cmd run lint` sin errores; `npm.cmd run build` (sin `VITE_API_URL`) correcto, con el script en línea antes del módulo y de la hoja de estilos en `dist/index.html`; `verificar:paleta` total 0; `verificar:contraste` todos los pares cumplen en 5 temas; `verificar:temas` 5 temas en 5 copias, 4 rutas fijas y 22 casos del script.
- Archivos: nuevos `src/utils/tema.ts` (187) y `scripts/coherencia-temas.mjs` (160); cambiados `index.html`, `package.json`, `context/NegocioContext.tsx`, `context/negocioContextDef.ts`, `pages/BookingsPage.tsx`, `pages/ReservaInvitadoPage.tsx` y `types/index.ts`. Sin cambios en el backend, en `Navbar.tsx` ni en `opcionesNavegacion.ts`.
- Detección de incoherencias: con un identificador alterado en `tema.ts` o en `index.html`, una ruta fija quitada del script y la comparación del dueño reemplazada por `true`, `verificar:temas` terminó con código 1 en los cuatro casos; archivos restaurados y script en verde.
- Comprobación temporal (fuera del repositorio): el script del `<head>` y `temaDePantalla` dieron el mismo tema en 1344 combinaciones de ruta, caché, sesión y almacenamiento bloqueado; las funciones de la caché (tope de 20, orden, misma referencia sin cambios, lectura y escritura) se comportaron como D19.
- Tamaño: 561 líneas (189 altas y 25 bajas en archivos existentes, más 347 de archivos nuevos). Supera las 400 (estimado ~290). Partición posible sin tocar código: `coherencia-temas.mjs` y la línea de `package.json` en un commit aparte (~163), y el resto (~398) en otro; o `size:exception`.
- Límite de reversa: `git revert` del tramo; vuelve `data-theme="oscuro"` fijo y la clave `cacheTemas` queda inocua.
- Pendiente: G1 y G2 (orquestador), que cierran 9.12; 9.13 (usuario). Sin verificar en navegador: el fotograma intermedio al navegar (G2) y la sesión vencida que no pasó por `limpiarSesion`.

## T5b1: desvíos del diseño y notas

- `EstadoNegocioDelDueno` se importa de `utils/negocioActual.ts`, donde está definido, y no de `context/negocioContextDef.ts` (tarea 9.4).
- Script del `<head>`: mismo criterio que D5, con guardas extra para coincidir con `leerCacheTemas` (`negocios` debe ser un arreglo, una entrada nula se saltea y `panel.usuario` debe ser texto) y toma la primera entrada del slug, como `temaEnCache`.
- Tras una falla de red o del servidor, la ruta queda en "Oscuro" hasta que la página vuelve a informar (también si la falla ocurre al recargar la disponibilidad por cambio de fecha, como pide D21).
- La caché se persiste completa desde el estado de cada pestaña: con dos pestañas abiertas, la última que escribe pisa las entradas de la otra (efecto: un destello de "Oscuro" en la siguiente visita).
- `scripts/contraste.mjs` tiene su propia lista de temas, que `verificar:temas` no compara (D23 no la incluye).

### T5b1: guiones G1 y G2 (9.12, orquestador, 2026-12-23)

Hecho el 2026-12-23: lint, build, `verificar:paleta` (0), `verificar:contraste` y `verificar:temas` en verde; medido: 582 líneas (tamaño consultado al usuario). G1, nueve pasos correctos en Chromium; con la CPU 6 veces más lenta el primer pintado de la página ya es "Claro" (el lienzo vacío previo lo pone el navegador: negro o blanco según su preferencia de color). El paso 5 falló primero: `frontend/src/api/sesion.ts` leía `localStorage` sin protección (defecto previo) y la página quedaba en blanco; se corrigió la lectura y el borrado, y pasó. G2 correcto: ingreso, registro, "Mis reservas" y `/` en "Oscuro"; ida y vuelta por la barra dos veces sin fotogramas con el tema equivocado; sin selector de tema en la barra ni en el menú para visitante y jugador. Sin verificar: menú del dueño y del súper admin en ejecución (sin cambios de código), la sesión vencida que no pasó por `limpiarSesion`, el inicio de sesión con el almacenamiento bloqueado (`guardarSesion` sigue fallando) y Firefox.

## T5b2: resultados (2026-12-23)

Modo: estándar (el frontend no tiene runner de pruebas). Base: 660f436. Entrega: `ask-on-risk`, `stacked-to-main` (un commit por tramo).

| Evidencia | Valor |
|---|---|
| Comprobación enfocada | Desde `frontend`: `npm.cmd run lint` sin errores; `npm.cmd run build` (sin `VITE_API_URL`) correcto; `verificar:paleta` total 0; `verificar:contraste` todos los pares cumplen en 5 temas; `verificar:temas` 5 temas en 5 copias, 4 rutas fijas y 22 casos |
| Comprobación en ejecución | Pendiente: G5 y G3 los hace el orquestador; no se levantaron servidores |
| Límite de reversa | `components/SeccionTema.tsx`, `cambiarTemaDelNegocio` en `api/negocios.ts` y su montaje en `pages/AdminDashboard.tsx`; el tema guardado se sigue aplicando |

- Archivos: nuevo `src/components/SeccionTema.tsx` (156); cambiados `src/api/negocios.ts` (+9) y `src/pages/AdminDashboard.tsx` (+6 y -2). Sin cambios en el backend ni en `Navbar.tsx`.
- Tamaño: 173 líneas (estimado ~140), dentro de 400.

## T5b2: desvíos del diseño y notas

- `temaVigente` (tarea 10.2, D22) no se consume: la selección parte de `negocioDelDueno.datos.tema`, que en el panel es el mismo tema, y una variable sin uso no pasa el lint.
- El `legend` "Tema" es `sr-only` porque el título visible de la sección ya dice "Tema".
- El `div` de "Política de cobro" se envolvió con `mb-10` para separarlo de la sección nueva, como "Datos del negocio".
- Como en D22, al guardar se publica `{ ...datos, tema }` con los datos del momento del envío: si el dueño guarda nombre o dirección mientras el `PATCH` del tema está en vuelo, la barra y la sección vecina vuelven a los datos anteriores hasta recargar (la base queda correcta).

### T5b2: guiones G5 y G3 (10.4, orquestador, 2026-12-23)

Hecho el 2026-12-23: 173 líneas. G5, nueve pasos correctos en Chromium: panel en el tema propio desde el primer pintado con la CPU 6 veces más lenta; sección solo en "Canchas", filas y botón de 44 px; elegir no publica; error de red ("No se pudo guardar el tema.") y 400 real del servidor conservan la selección; guardar cambia el panel sin recargar, y el visitante, el jugador y la reserva de invitado ven el tema nuevo; el segundo dueño no ve el tema del primero; crear bloqueos sigue funcionando (con clics; el arrastre no se repitió); jugador y súper admin no ven la sección. G3 parcial: las cinco pestañas del panel en los cinco temas, con 1430 textos medidos, y la sección a 360 px sin desborde; no se repitieron las ventanas ni las pantallas públicas (T5a).

Insumo para T6 (contraste medido sobre el fondo compuesto, por debajo de 4,5:1 en la insignia teñida): "Invitado" y "No conectado" 3,80 a 4,35 en cuatro temas, "Vigente" 3,52 a 4,17 en cuatro temas, "Confirmada" 4,34 (Bosque suave) y 4,22 (Cacao); y la descripción de la política de cobro elegida, 4,41 (Bosque suave) y 4,43 (Cacao), que T6 no enumera. `verificar:contraste` no los detecta porque no mide fondos con opacidad.

## T6: resultados (2026-12-23)

Modo: estándar (el frontend no tiene runner de pruebas). Base: dc5c129. Entrega: `ask-on-risk`, `stacked-to-main` (un commit por tramo).

| Evidencia | Valor |
|---|---|
| Comprobación enfocada | Desde `frontend`: `npm.cmd run lint` sin errores; `npm.cmd run build` (sin `VITE_API_URL`) correcto; `verificar:paleta` total 0; `verificar:contraste` todos los pares cumplen en 5 temas; `verificar:temas` 5 temas en 5 copias, 4 rutas fijas y 22 casos |
| Comprobación en ejecución | Pendiente: G4, disposición y G6 los hace el orquestador; no se levantaron servidores |
| Límite de reversa | `git revert` del tramo: 19 archivos de `frontend/src`, solo clases y cuatro valores de `index.css` |

- Tamaño: 70 altas y 69 bajas = 139 líneas (estimado ~140). Finales de línea preservados (LF).
- CSS construido: `--radius-control:.375rem`, `--radius-panel:.5rem`, `border-l-2`, `pl-1.5` y `group-hover:text-texto`.
- Contraste sobre fondo compuesto (alfa en sRGB), después de los cambios, en el orden Oscuro, Claro, Lino, Bosque suave y Cacao: descripción elegida de la política (`texto-suave` sobre `acento/10`) 5,19, 5,28, 4,73, 4,54 y 4,54 (antes 4,44 en Bosque suave y Cacao); "Vigente" (`exito` sobre `acento/10`) 6,16, 6,90, 5,34, 5,31 y 5,17; turnos y "WhatsApp" al pasar el puntero (`acento-texto` sobre `acento/10`) 6,16, 6,90, 4,50, 6,13 y 5,65; destructivos al pasar el puntero (`error` sobre `error/10` sobre `superficie`) 5,42, 6,08, 5,15, 4,80 y 4,63.
- Con `clasesAviso` en `bg-superficie` opaco, los avisos quedan cubiertos por los pares de `verificar:contraste`.

## T6: desvíos del diseño y notas

- `texto-suave` cambia respecto de D3: Bosque suave `#abb8b0` y Cacao `#bfb3a6` (`neutro` conserva el valor anterior).
- El paso del puntero de "WhatsApp" del historial pasa de `bg-acento/30` (3,42 a 4,90) a `bg-acento/10`; los iconos de la tarjeta conservan `acento/30` (elemento gráfico, al menos 3:1).
- La nota de la celda bloqueada usa `group-hover:text-texto`: sobre `bloqueo/20` daba 3,64 a 4,27 en cuatro temas.
- Se quitó también `rounded-control` de las insignias (D9 cita solo `rounded-full` y el relleno derecho).
- El deporte de "Turnos disponibles" va como texto tenue, sin fondo, borde ni línea (decisión del orquestador).
- `shadow-sm` de la barra flotante se conserva (D10).
- Sin tocar y fuera del alcance: el borde de un campo con error (`border-error/60`) da 2,94 en Claro y 2,74 (campo) o 2,65 (tarjeta) en Lino, por debajo de 3:1; el borde `acento/30` de los botones de turno es tenue; los `rounded` sin token del checkbox "Activa", del resumen de la tabla y del marcador de carga siguen en 4 px.

### T6: G4, disposición y G6 (11.6, orquestador, 2026-12-23)

Hecho el 2026-12-23 en Chromium (145 líneas en el tramo). Disposición contra la línea de base (`1db0059`, mismos datos, 360, 768 y 1280 px, 11 pantallas): mismos elementos, textos y orden, sin desbordes; cambian solo el ancho y el alto de las insignias y el espacio que liberan; la sección "Tema" es lo único agregado. G4: insignias con línea de 2 px, sin fondo ni radio; radios de 6 y 8 px; sin sombras ni degradados; borde de campos de 3,25 a 3,56; 4115 textos medidos en los cinco temas. G6: en escala de grises el bloqueo (borde doble y candado), la reserva y "Libre" se distinguen en los cinco temas. Corregido por el orquestador: borde de error opaco en `SeccionDatosNegocio.tsx` y `EditorHorarios.tsx`, y horas libres de `BookingsPage.tsx` con `bg-acento/5` y `border-borde-fuerte` (Lino medía 4,49; ahora 4,76, y el borde 3,44 a 3,64). Sin ver en ejecución: "Conectado", "Inactiva", el motivo de reembolso y la página de la reserva de invitado con el estilo nuevo.

### Cierre de la verificación (fase 12, orquestador, 2026-12-23)

Guiones: G0 por tramo, G1 y G2 (T5b1), G3 y G7 (T5a), G5 (T5b2), y G4 y G6 (T6), correctos en Chromium. G3 se repitió con la sección "Tema" solo en el panel; las pantallas públicas y las del jugador se recorrieron en 12.2.

| Criterio de éxito | Resultado | Evidencia |
|---|---|---|
| Sin clases de paleta | Cumple | `verificar:paleta` en 0 |
| Contraste en los cinco temas | Cumple en lo medido | `verificar:contraste` y medición del texto en el navegador (4115 textos en T6 y 3152 en 12.2) |
| "Oscuro" por defecto en negocios existentes y nuevos | Cumple | Pruebas de TB1 y migración en las dos bases |
| El tema guardado llega a todas las páginas del negocio | Cumple | G5 y 12.2; dirección anterior en 8.8 |
| Ningún cliente ni `SUPER_ADMIN` ve el selector | Cumple | G5, paso 9 |
| La API rechaza lo inválido y lo ajeno | Cumple | 8.8 y suite completa |
| Ingreso, registro, "Mis reservas" y raíz en "Oscuro" | Cumple | G1, G2 y 12.2 |
| Sin fotogramas de otro tema con caché | Cumple en Chromium | Trazas de G1 y G5 |
| Estados con línea y palabra; radio de 6 px | Cumple | G4 |
| Sin cambios de disposición | Cumple | Comparación con `1db0059` a 360, 768 y 1280 px |
| Bloqueo distinguible en escala de grises | Cumple | G6 |
| Lint, build y regresión | Cumple | 12.1 y 12.2 |

Sin verificar: Firefox, lector de pantalla real, controles nativos en móviles, arrastre táctil real, sesión vencida que no pasó por `limpiarSesion` y navegación entre negocios con `useLayoutEffect` medida por fotogramas. La disposición de T6 no se midió a 320 ni a 412 px.

### Fase 13 (documentación, 2026-12-23)

Escritos `dominio-reservas`, `prisma-migraciones`, el glosario y `despliegue.md`. La reversa manual no se ejecutó. Falta 13.4 (commit del usuario).
