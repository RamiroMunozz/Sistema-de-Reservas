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
| 0.1, 1.9, 2.6 | del usuario | Commits (2.6 pendiente) |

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
