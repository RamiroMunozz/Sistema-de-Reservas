# Progreso de aplicación: sistema-de-temas (N.º 17)

Modo: estándar (el frontend no tiene TDD). Almacén: hybrid.

## Estado

| Tarea | Estado | Evidencia |
|---|---|---|
| 0.2 | hecha | Rama `desarrollo`, árbol limpio, `reservas_prueba` y `sports_booking_postgres` arriba (`docker.exe ps`). Línea de base: `eslint` sin errores, `tsc -b` sin errores, `vite build` correcto. Conteo inicial de `verificar:paleta`: 966 |
| 0.3, 0.4, 0.5 | pendientes | Las tareas son del orquestador y requieren Context7 y chrome-devtools, que el ejecutor de apply no tiene. Sin capturas de G0 ni medidas de G5 |
| 1.1 a 1.7 | hechas | Ver abajo |
| 1.8 | parcial | Lint, build y `verificar:paleta` hechos; falta G0 de barra, ingreso y registro (navegador) |
| 0.1, 1.9 | del usuario | Commits |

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
