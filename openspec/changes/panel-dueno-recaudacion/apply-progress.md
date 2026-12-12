# Progreso de aplicación: panel-dueno-recaudacion

Modo: estándar en el frontend (sin pruebas automáticas hasta `calidad-ci`); TDD estricto solo rige en el backend. Fuente de verdad: este archivo y `tasks.md`.

## Tramo T1 (fases 0 y 1)

Hechas: 0.1 (del usuario), 0.2, 1.1 a 1.9. Pendientes del tramo: 1.10 y 1.11 (guiones G1 y G2, los corre el orquestador) y 1.12 (commit del usuario).

### Línea de base (0.2, sobre `d9ebba8`)

- `npx.cmd tsc --noEmit` (backend): sin errores.
- `npm.cmd run test:unit` (backend): 1159 de 1159.
- `npm.cmd test` (backend, `reservas_prueba` en 5434, `migrate deploy` sin pendientes y semilla recargada): 1499 de 1499.
- `npm.cmd run lint` y `npm.cmd run build` (frontend): correctos.

### Archivos

- Nuevos: `frontend/src/utils/meses.ts`, `frontend/src/components/SelectorMes.tsx` (sin consumidor hasta T2b y T3), `frontend/src/components/CampoFecha.tsx`.
- Modificados: `frontend/src/utils/canchasPanel.ts`, `frontend/src/pages/AdminDashboard.tsx` (campo de fecha y grilla simétrica), `frontend/src/pages/BookingsPage.tsx` (campo de fecha).

### Verificación

- `npm.cmd run lint` (frontend): sin errores.
- `npm.cmd run build` (frontend, sin `VITE_API_URL`): correcto.
- Líneas del tramo: 223 (68 de altas y bajas en archivos modificados y 155 en archivos nuevos); previstas ~250.

### Desviaciones y hallazgos

- 1.3: Context7 no está disponible para el agente; `scheme-dark` y `showPicker()` quedan sin verificar y se usó `[color-scheme:dark]` con `try/catch` y `focus()` (D12). El guion G1 lo confirma.
- 1.6: se quitó el icono decorativo `CalendarIcon` de "Mis reservas" (y su importación) para que el icono de `CampoFecha` sea el único. En la grilla del dueño se conserva el `Calendar` decorativo junto al texto "Fecha de la grilla:"; si G1 lo ve duplicado, quitarlo.
- `CampoFecha` envuelve el `input` en un `div relative inline-flex`; `className` se aplica al `input`.
