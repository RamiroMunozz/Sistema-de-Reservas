# Progreso de aplicación: tarjetas-grilla-filtro-cancha

Modo: TDD estricto (Vitest) en el backend; estándar en el frontend (sin pruebas automáticas hasta `calidad-ci`). Fuente de verdad: este archivo y `tasks.md`. Base: `desarrollo` en `8f03c47`.

## Tramo T1 (fases 0 y 1, `courtId` en el listado del dueño)

Hechas (2026-12-14): 0.1 (commit `8f03c47`, del usuario), 0.2, 0.3 y 1.1 a 1.6. Pendientes del tramo: 0.4 y 1.7 (orquestador) y 1.8 (commit del usuario). Modo: TDD estricto.

### Línea de base (0.3, sobre `8f03c47`)

- `npx.cmd tsc --noEmit` (backend): sin errores.
- `npm.cmd run test:unit` (backend): 1245 de 1245 (56 archivos).
- `npm.cmd test` (backend, `reservas_prueba` en 5434, `migrate deploy` sin pendientes y semilla recargada): 1657 de 1657 (81 archivos).
- `npm.cmd run lint` y `npm.cmd run build` (frontend, sin `VITE_API_URL`): correctos; `git status` limpio (sin `dist/`).

### Evidencia del ciclo TDD

| Tareas | RED observado | GREEN observado | REFACTOR |
|---|---|---|---|
| 1.1 y 1.4 esquema (`listadoAdmin.test.ts`) | `npm.cmd run test:unit -- tests/listadoAdmin.test.ts`: 6 fallos de 28 por la razón correcta (Zod descarta `courtId`: `expected {} to deeply equal { courtId }` en los tres casos de aceptación; `expected true to be false` con `cancha-1`, vacío y repetido). `date` y `month` juntos con `courtId` pasa como resguardo | mismo comando con `courtId: uuidSchema("El courtId").optional()`: 28 de 28 | Sin cambios |
| 1.2, 1.3 y 1.5 servicio (`listadoAdminFiltros.test.ts`) | Con la DTO revertida a propósito (`git stash` del archivo, restaurado después) y `reservas_prueba`: 14 fallos de 31: casos 1 a 3 y la inactiva (devuelven también reservas de otras canchas), 404 de ajena, inexistente y ajena con `date` (200 en vez de 404), cancha propia sin reservas (`[ Array(1) ]` en vez de `[]`), tres 400 (200 en vez de 400) y tres `errors` con `courtId`. Con la DTO restaurada y sin servicio: 8 fallos (los de filtro y 404); los 400 ya pasan | `buscarCanchaPropia` y `courtId` en el `where`: 31 de 31; `rutasAdminReservas.test.ts` en verde sin cambios | Sin cambios |

Notas del RED:

- El caso de la cancha propia inactiva NO pasó por accidente: la prueba crea además una reserva de la cancha principal y exige solo la de la inactiva, así que falla antes del servicio (devolvía las dos). Es un RED legítimo, más fuerte que el previsto.
- El orden fue 1.1, 1.4 (DTO), 1.2, 1.3, luego 1.5: la DTO se hizo antes del RED con base; para observar el RED de las tareas 1.3 se revirtió temporalmente el archivo y se restauró. Sin pérdida de cambios.
- Resguardos que pasaron desde el inicio (no cuentan como RED): sin `courtId` (caso 8), `date`, `month` y `courtId` juntos, y los 401 y 403 existentes.
- La prueba del caso 6 (ajena ≡ inexistente) compara el estado y el cuerpo sin `instance`: el cuerpo de error (`errorHandler.ts`) incluye `instance` con la URL pedida, distinta por el id. `type`, `title`, `status` y `detail` coinciden. El mensaje de la cancha viaja en `detail` y los errores de validación como `errors[].field`.

### Archivos

- Modificados: `backend/src/modules/bookings/booking.dto.ts`, `backend/src/modules/bookings/booking.service.ts`, `backend/tests/listadoAdmin.test.ts` y `backend/tests/listadoAdminFiltros.test.ts`. Sin archivos nuevos de código. `booking.controller.ts`, `filtrosReserva.ts` y `pertenencia.ts` sin cambios (`buscarCanchaPropia` no filtra por `isActive`, verificado en `pertenencia.ts:35-37`).
- `openspec/changes/tarjetas-grilla-filtro-cancha/tasks.md` (marcas) y este archivo.

### Verificación (1.6, sobre el árbol del tramo)

- `npm.cmd run test:unit` con `DATABASE_URL=postgresql://x:x@127.0.0.1:1/x`: 1252 de 1252 (1245 + 7 casos nuevos del esquema); sin errores de conexión (clasificación correcta).
- `npx.cmd tsc --noEmit`: sin errores.
- `npm.cmd test` contra `reservas_prueba` (semilla recargada): 1680 de 1680 (1657 + 7 unitarias + 16 con base), 81 archivos.
- `git -c core.whitespace=cr-at-eol diff --check`: limpio. Los cuatro archivos son LF.
- Líneas del tramo: 184 altas y 9 bajas = 193 (previstas ~180-230; por debajo de 400).

### Desviaciones y hallazgos

- Sin desviaciones de diseño. Context7 no se consultó (no disponible para el agente); el comportamiento de `courtId` repetido con Express 5 quedó verificado por las pruebas con base (400 con `errors` que contiene `courtId`).
- La tarea 0.4 (Context7) y la 1.7 (curl en 3100) son del orquestador y siguen pendientes.

- Tareas 0.4 y 1.7 hechas por el orquestador (2026-12-14): Context7 confirmó el analizador `simple` de Express 5, `onClose` y `onCancel` de `<dialog>` en React y la variante `backdrop:` de Tailwind 4; la verificación en ejecución de `courtId` en 3100 contra `reservas_prueba` dio los resultados esperados (detalle en `tasks.md`) y `courtId[x]=1` sin `courtId` responde 200 sin filtro. Datos borrados y proceso detenido.

## Tramo T2 (fase 2, selector de cancha y aviso de error del historial)

Hechas (2026-12-14): 2.1 a 2.5 y 2.7. Pendientes: 2.6 (guion G1, orquestador) y 2.8 (commit del usuario). Modo: estándar (frontend sin pruebas automáticas).

### Cambios

- `frontend/src/utils/canchasPanel.ts`: `OpcionCancha` y `opcionesDeCancha`.
- `frontend/src/utils/filtroReservas.ts`: `consultaDelFiltro(filtro, idCancha)` con `URLSearchParams`, `mensajeSinReservas(modo, nombreCancha?)` y `periodoDelFiltro(filtro, conCancha)`.
- `frontend/src/components/SelectorCancha.tsx` (nuevo, presentacional).
- `frontend/src/pages/AdminDashboard.tsx`: estados `canchaHistorial`, `errorListaCanchas` y `errorHistorial`; selector junto a `FiltroReservas`; aviso "No se pudieron cargar las reservas." (`role="alert"`) que reemplaza la lista y el mensaje vacío; el `.catch` del historial vacía la lista; estadísticas sin `courtId` y con " (todas las canchas)" en el título.
- Sin tocar: `EstadisticasDelPeriodo.tsx`, `FiltroReservas.tsx`, backend. Archivos en LF (verificado con `tr -cd '\r' | wc -c`).

### Verificación

- `npm.cmd run lint`: sin errores. `npm.cmd run build` (sin `VITE_API_URL`): correcto; sin `dist/` en `git status`.
- Líneas del tramo: 98 altas y 14 bajas (tres archivos modificados) más 54 de `SelectorCancha.tsx` = 166 (previstas ~155-195; por debajo de 400).

### Desviaciones y notas

- Textos visibles según la delta spec (ADM-013), no el diseño: D5 ("de esta cancha") y D6 (aviso largo de lista de canchas) quedaron superados. El nombre de la cancha en los mensajes vacíos es el nombre sin complejo ni "(inactiva)".
- Decisión del usuario (2026-12-14) para el fallo del historial: aviso fijo, lista vaciada, aviso quitado al iniciar un pedido nuevo (manejadores y `.then`), nuevo pedido al cambiar el filtro. Si el efecto se reejecuta por cambio de pestaña, el aviso persiste hasta que el pedido responda bien.
- Con `sinLista` el `<select>` se fuerza a "Todas las canchas" y no ofrece otras opciones, aunque `canchaHistorial` tuviera un valor.
- Context7 no se consultó: ninguna API nueva de librería (solo `useId`, `URLSearchParams`, `<select>`).
- Pendiente del orquestador: G1 (2.6). Commit del usuario: 2.8.

## Tramo T3a (fase 3, ventana de detalle, chip de cobro y botón provisorio)

Hechas (2026-12-14): 3.1 a 3.5. Pendientes: 3.6 (G3), 3.7 y 3.8 (G4) del orquestador y 3.9 (commit del usuario). Modo: estándar (frontend sin pruebas automáticas).

### Cambios

- `frontend/src/utils/cobroPanel.ts`: `TonoResumenCobro`, `ResumenDeCobro`, `resumenDeCobro(estado, cobro)` (D10) y `CLASES_RESUMEN_COBRO`.
- `frontend/src/components/VentanaDialogo.tsx` (nuevo): `<dialog>` con `showModal()` guardado contra StrictMode, foco inicial en "Cerrar", devolución del foco, `aria-modal`, `aria-labelledby`, `onClose`, clic en el fondo con guarda de `pointerdown`, `backdrop:bg-black/70`.
- `frontend/src/components/DetalleReserva.tsx` (nuevo): contenido del detalle (cancha, turno, estado, precio, chip, contacto o "Sin teléfono de contacto.", seña y bloque de cobro de `CobroReserva`).
- `frontend/src/pages/AdminDashboard.tsx`: `idReservaDetalle` y `reservaDetalle` derivada de `dailyBookings`; `nombreDeLaReserva`; `irAPestana`; botón provisorio "Ver detalle" (icono `Info`) en el pie de la tarjeta actual; la ventana se dibuja antes de los modales del final, fuera del bloque de carga. Sin cambios en `CobroReserva.tsx`, el backend ni el tamaño o la estructura de la tarjeta.
- Archivos en LF (verificado con `tr -cd '\r' | wc -c`).

### Verificación

- `npm.cmd run lint`: sin errores. `npm.cmd run build` (sin `VITE_API_URL`): correcto; sin `dist/` en `git status`.
- Líneas del tramo: 283 (AdminDashboard 66 altas y 5 bajas, cobroPanel 37, DetalleReserva 93 y VentanaDialogo 82); previstas ~230-280, por debajo de 400.

### Desviaciones y notas

- `onClose` está en los tipos instalados de React (`tsc -b` correcto): no hizo falta el respaldo con `addEventListener`. `backdrop:` sin respaldo (confirmado por el orquestador en la documentación; el efecto visual se ve en G4).
- Diseño D7 decía que la limpieza hace `close()`. Se omitió: en StrictMode (desarrollo) el remontaje simulado dispararía el evento `close` de forma asíncrona con la ventana ya reabierta y `onClose` la cerraría. Quitar el `<dialog>` del documento basta para sacarlo de la capa superior y restaurar la interactividad. Hay que confirmar en G4 (desmontar al cerrar, foco devuelto, fondo otra vez interactivo).
- La insignia "Invitado" del detalle es local (`EtiquetaInvitado` no se exporta de la página); T3b puede unificarla.
- La delta spec y el diseño no difieren en lo que toca T3a. Los escenarios de ADM-016 y ADM-025 sobre la tarjeta sin teléfono ni cobro completos se cumplen recién en T3b (la tarjeta actual sigue mostrándolos).

### Guiones G3 y G4 de T3a (2026-12-15, Chromium, `reservas_prueba`)

- 3.6 (G3), 3.7 y 3.8 (G4): correctos en `vite preview` y en `vite dev` (StrictMode). Detalle con nombre completo, insignia, teléfono con enlace `wa.me` o "Sin teléfono de contacto.", seña, saldo y cobro; registrar, cambiar y borrar (con confirmación) actualizan el detalle y la tarjeta sin cerrarlo; error del servidor visible en el detalle; `PENDING` sin "Registrar cobro"; cerrar sin acción no hace pedidos; una reserva que desaparece cierra la ventana. Foco inicial en "Cerrar", foco atrapado, Esc, "Cerrar" y clic en el fondo cierran, `::backdrop` visible, árbol de accesibilidad `dialog` modal con nombre "Reserva de ...", fondo inerte, consola sin errores.
- Defecto hallado y corregido: en `vite dev`, al cerrar con "Cerrar" o con el clic en el fondo el foco quedaba en `body`, porque el segundo montaje de StrictMode tomaba el botón "Cerrar" como elemento anterior. Arreglo en `VentanaDialogo.tsx`: el origen del foco se guarda una sola vez en un `ref` (14 líneas). Reverificado en dev (Cerrar, fondo y Esc) y en preview (Cerrar): el foco vuelve al botón "Ver detalle". La revisión de Gentle AI de este arreglo se omitió (`declined_this_candidate`).
- Confirmado: omitir `close()` en la limpieza del efecto (desvío de D7) funciona también con StrictMode.
- Sin verificar: Firefox (no instalado), lector de pantalla real, clic y arrastre reales con ratón (se usaron eventos sintéticos y `elementFromPoint`), error de servidor distinto de 404, `prefers-reduced-motion` (corresponde a T3b).

## Tramo T3b (fase 4, tarjeta compacta y grilla de filas iguales)

Hechas (2026-12-15): 4.1 a 4.5. Pendientes: 4.6 a 4.8 (guiones G2, G3 y G4, del orquestador) y 4.9 (commit del usuario). Modo: estándar (frontend sin pruebas automáticas). `tasks.md`: 31 casillas marcadas.

- `canchasPanel.ts`: `ANCHO_MINIMO_CANCHA = 200`, `ALTO_TARJETA_GRILLA = 96`, `RELLENO_CELDA_GRILLA = 8`.
- `AdminDashboard.tsx`: `BotonWhatsApp` con `compacto`; contenedor único con scroll en dos ejes, encabezado, esquina y horas fijos y opacos; marcadores de 96 px; la celda ocupada usa `TarjetaReservaGrilla`; se quitó el botón provisorio "Ver detalle".
- `TarjetaReservaGrilla.tsx` (nuevo, 130 líneas) según D11.
- `npm.cmd run lint` sin errores y `npm.cmd run build` correcto sin `VITE_API_URL`; sin `dist/` en `git status`. Líneas del tramo: 315 (altas más bajas, sin generados); no se partió.
- Sin desvíos del diseño. Nota: el precio de la tarjeta usa `formatearMonto(Number(totalPrice))` ("$5.400"), distinto del `toLocaleString` anterior (que mostraba "$5.400" con el signo aparte).
- A medir en G2: alto real de las filas (~113 px), contraste de la `COMPLETED` y de los chips, y la superposición de capas (tarjeta `isolate` contra celdas fijas).

### Guiones G2, G3 y G4 de T3b (2026-12-15, Chromium, `reservas_prueba`, preview y `vite dev`)

- 4.6 (G2): correcto. 13 columnas y 15 filas; todas las filas miden 113 px (diferencia 0) a 1400, 800 y 375 px; tarjeta de 96 px; columnas de 200 px; nombres y chips largos recortados con `title`; con 1 y 2 canchas las columnas reparten el ancho; un solo contenedor con scroll, encabezado y horas fijos, sin fugas de tarjetas bajo las celdas fijas; contraste de `COMPLETED` 7,5:1 o más; sin desborde de página; sin claves duplicadas con canchas homónimas.
- 4.7 (G3) y 4.8 (G4): correctos, salvo un defecto. El detalle abre desde la tarjeta; contacto, jugado, desmarcar y cancelar no lo abren; la tarjeta no muestra teléfono, medio ni botón de cobro; registrar, cambiar y borrar el cobro repintan el chip sin recargar; `PENDING` muestra "Pendiente de pago". Tabulación principal, contacto, jugado, cancelar; Enter y Espacio abren y el foco vuelve a la tarjeta; nombres accesibles correctos; `prefers-reduced-motion` sin animaciones (solo transiciones de color de 0,15 s); consola sin errores.
- Defecto hallado y corregido: "Desmarcar jugado" quedaba 28 px a la derecha de "Marcar como jugado" porque en `COMPLETED` desaparece "Cancelar turno" y las acciones van alineadas a la derecha. Arreglo en `TarjetaReservaGrilla.tsx`: hueco de `size-6` donde iría "Cancelar turno". Verificado con lint y build; la posición se razona por la estructura (misma secuencia y mismo ancho), sin repetir el guion en el navegador.
- Sin verificar: Firefox, lector de pantalla real, táctil real, `showModal` en móviles, contraste de la insignia "Invitado" y de los iconos de acción.

## Cierre: verificación final, documentación y estado de los guiones (2026-12-15, sobre `5ce4e7f`)

Hechas: 5.2, 6.1, 6.2, 6.3, 7.1 y 7.3. `tasks.md`: 40 de 53 marcadas. No se hicieron 5.1 (G5, usuario, opcional), 6.4 (usuario), 7.2 (opcional, decide el usuario) ni la fase 8 (archivo).

### Verificación final (6.1)

| Comprobación | Resultado |
|---|---|
| `npx.cmd tsc --noEmit` (backend) | Sin errores |
| `npm.cmd run test:unit` con `DATABASE_URL=postgresql://x:x@127.0.0.1:1/x` | 1252 de 1252 (56 archivos); esperado 1245 + 7 de T1 |
| `npx.cmd prisma migrate deploy` en `reservas_prueba` (5434) | 10 migraciones, ninguna pendiente |
| `npx.cmd prisma db seed` | Correcto |
| `npm.cmd test` contra `reservas_prueba` | 1680 de 1680 (81 archivos); esperado 1657 + 23 de T1 |
| Frontend `npm.cmd run lint` | Sin errores |
| Frontend `npm.cmd run build` sin `VITE_API_URL` | Correcto (1910 módulos) |

`git status` limpio después de las pruebas (sin `dist/`). Sin fallos ni pruebas omitidas.

### Fuera de alcance (5.2)

`git diff --stat 8f03c47 5ce4e7f`: 16 archivos (backend: `booking.dto.ts`, `booking.service.ts` y dos pruebas; frontend: `DetalleReserva`, `SelectorCancha`, `TarjetaReservaGrilla`, `VentanaDialogo`, `AdminDashboard`, `canchasPanel`, `cobroPanel`, `filtroReservas`; documentos). Intactos: `/admin/metrics`, `/admin/recaudacion`, `CobroReserva.tsx`, `EstadisticasDelPeriodo.tsx`, `FiltroReservas.tsx`, `pertenencia.ts`, el modal de turno manual y el de edición de cancha.

### Estado de los guiones G1 a G4 (6.3)

| Guion | Tramo | Fecha | Entorno | Resultado |
|---|---|---|---|---|
| G1 selector de cancha y aviso de error | T2 | 2026-12-14 | Chromium, `reservas_prueba`, preview | Correcto, 10 puntos |
| G3 y G4 ventana de detalle | T3a | 2026-12-15 | Chromium, `reservas_prueba`, `vite preview` y `vite dev` (StrictMode) | Correcto; un defecto de foco en dev, corregido (`3a62362`) y reverificado |
| G2 grilla de filas iguales | T3b | 2026-12-15 | Chromium, `reservas_prueba`, preview y dev | Correcto: filas de 113 px (diferencia 0) a 1400, 800 y 375 px |
| G3 y G4 con la tarjeta compacta | T3b | 2026-12-15 | ídem | Correcto; un defecto de alineación de "Desmarcar jugado", corregido y verificado solo por estructura, sin repetir el guion |

Sin verificar: G5 (táctil real del dueño, 5.1); Firefox (no instalado: sticky en dos ejes y `<dialog>`); `showModal()` en navegadores móviles; lector de pantalla real; clic y arrastre reales con ratón (eventos sintéticos y `elementFromPoint`); error de servidor distinto de 404 en la ventana; contraste de la insignia "Invitado" y de los iconos de acción; la posición de "Desmarcar jugado" tras su corrección no se repitió en el navegador. Context7 sí estuvo disponible (0.4): `onClose` y `backdrop:` confirmados en documentación y con `tsc` y G4.

### Documentación (7.1 y 7.3)

- 7.1: `docs/producto/glosario.md` ganó cinco filas (tarjeta de la grilla, chip de cobro, ventana de detalle, fila de la grilla y selector de cancha); ninguna existía.
- 7.3: sin coincidencias que describan la celda de la grilla ni el historial en `docs/arquitectura/` y `docs/operacion/`; sin cambios.

### Guion G5, teléfono real (2026-12-15, usuario)

- Entorno: iPhone, navegador móvil, Wi‑Fi local; `vite dev --host --port 5174 --bypass-lock` con `VITE_API_URL` a la IP local y backend en 3100 (`FRONTEND_URL` a la IP local), base de desarrollo.
- Resultado: la grilla se desplaza con el dedo en los dos ejes con el encabezado de canchas y la columna de horas fijos; la tarjeta pasa por debajo de la columna de horas sin transparencias; los botones de la tarjeta son cómodos; la ventana de detalle abre y cierra bien.
- Hallazgo y corrección: `frontend/index.html` declaraba `lang="en"`; el traductor automático del navegador móvil reescribía los textos y el detalle del cobro mostraba datos cruzados al cambiar el medio (React actualiza el texto original, no el traducido). Corregido a `lang="es"`; el usuario confirmó que quedó bien.
- Sin verificar: Firefox y lector de pantalla real. Anotado como observación fuera de alcance: la tarjeta "Reservas canceladas" mostraba `...` en la captura (probable carga en curso).
