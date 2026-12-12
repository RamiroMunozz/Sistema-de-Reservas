# Tareas: panel-dueno-recaudacion (N.º 12)

Base: `desarrollo` en `92bcd2c`. Fuentes: `proposal.md` (decisiones 1 a 10), `design.md` (D1 a D15, plan de tramos y guiones G1 a G6) y `specs/` de este cambio (ADM-026 a ADM-034, requisitos modificados de `administracion` y PAG-031).

## Review Workload Forecast

| Campo | Valor |
|---|---|
| Líneas cambiadas estimadas (altas + bajas, con pruebas, sin `openspec/`) | ~1.600 en total |
| Riesgo contra el presupuesto de 400 | Alto para el total; bajo o medio por tramo (ninguno supera ~400; T2a1 es el más ajustado) |
| PR encadenados recomendados | Sí (como commits secuenciales en `desarrollo`, sin PR; el presupuesto de ~400 líneas es de revisión por tramo) |
| División sugerida | 5 commits: T1, T2a1, T2a2, T2b, T3 |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | stacked-to-main (decisión ya tomada: commits secuenciales en `desarrollo`, uno por tramo, hechos por el usuario) |

Decision needed before apply: No
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: Medium

La decisión de cadena ya está tomada (`stacked-to-main`), así que no hace falta consultar antes de aplicar. Ningún tramo supera ~400 líneas, por lo que no se prevé `size:exception`. Si al medir algún tramo pasa de 400, se detiene antes del commit y se consulta. No se recortan pruebas, comentarios ni documentación para entrar en el presupuesto.

| Tramo | Fase | Líneas previstas | Riesgo | Nota |
|---|---|---|---|---|
| T1 | 1 | ~250 | Bajo | Frontend: `CampoFecha`, `SelectorMes`, `meses.ts`, grilla simétrica |
| T2a1 | 2 | ~380 | Medio | Backend: cálculo puro y PAG-031; al límite. Si se pasa, la prueba del instante conservado (D9) va en un commit propio antes del módulo |
| T2a2 | 3 | ~350 | Medio | Backend: endpoint con pruebas de base |
| T2b | 4 | ~330 | Medio | Frontend: resumen del mes, lista por día, refresco |
| T3 | 5 | ~300 | Bajo | Filtros del listado (backend con TDD) y pestaña |
| Total | | ~1.600 | | Supera la estimación de la propuesta (~1.100 a 1.200) por las pruebas con base de T2a2 y T3 y por mover `SelectorMes` a T1 |

### Suggested Work Units

Las pruebas específicas se corren desde `backend` (`npx.cmd vitest run <archivos>`; las de base, con las variables de "Entorno de verificación").

| Unidad | Objetivo | Commit sugerido | Prueba específica | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|---|
| T1 | Grilla simétrica y campo de fecha visible (ADM-012, ADM-034) | `feat(panel): simetrizar la grilla y unificar el campo de fecha` | `npm.cmd run lint` y `npm.cmd run build` | G1 y G2 en 4173 | `CampoFecha.tsx`, `SelectorMes.tsx`, `meses.ts`, `canchasPanel.ts` y los dos usos del campo |
| T2a1 | Cálculo puro por fecha de ingreso e instante del cobro fijo (PAG-031, ADM-027 a ADM-030) | `feat(recaudacion): calcular la recaudación por fecha de ingreso` | `npx.cmd vitest run tests/horaNegocio.test.ts tests/recaudacionPorFecha.test.ts` y `tests/cobroEnLugar.test.ts` contra `reservas_prueba` | N/A: funciones puras sin consumidor; el instante fijo lo cubre la prueba con base | `recaudacionPorFecha.ts`, exportes de `recaudacion.ts`, `fechaDelNegocio` y `registrarCobroEnLugar` |
| T2a2 | Endpoint `GET /admin/recaudacion` (ADM-026) | `feat(admin): agregar la recaudación por fecha de ingreso` | `npx.cmd vitest run tests/recaudacionRutas.test.ts` (con base) | Pedido al backend en 3100 contra `reservas_prueba` | `admin.dto.ts`, `admin.service.ts`, `admin.controller.ts`, `admin.routes.ts` y su prueba |
| T2b | Resumen del mes, lista por día y refresco (ADM-011, ADM-014, ADM-031 a ADM-033) | `feat(panel): mostrar la recaudación por mes y por día` | `npm.cmd run lint` y `npm.cmd run build` | G3 y G4 en 4173 | `ResumenDelMes.tsx`, `RecaudacionPorDia.tsx`, tipos y `AdminDashboard.tsx` |
| T3 | Filtros del historial por día y por mes (ADM-008, ADM-013) | `feat(reservas): filtrar el historial del dueño por día o por mes` | `npx.cmd vitest run tests/listadoAdmin.test.ts` y `tests/listadoAdminFiltros.test.ts` (con base) | G5 en 4173 | `booking.dto.ts`, `filtrosReserva.ts`, `booking.service.ts`, `booking.controller.ts`, `FiltroReservas.tsx` y `AdminDashboard.tsx` |

La reversa se hace con `git revert` en orden inverso: T3 y T2b primero, después T2a2, T2a1 y T1. T2a2 no se revierte sin revertir antes T2b. Sin migraciones ni datos que revertir.

### Orden y dependencias

- Aplicación secuencial con un solo escritor: T1, T2a1, T2a2, T2b y T3. T3 solo depende de T1 y puede ir antes de T2b si conviene; el orden por defecto es el de las fases.
- T2a1 no depende de T1 (backend puro). T2a2 depende de T2a1. T2b depende de T1 (`SelectorMes`, `meses.ts`) y de T2a2 (el endpoint). T3 depende de T1 (`CampoFecha`, `SelectorMes`).
- En cada tramo de backend el orden es RED, GREEN y REFACTOR, con el fallo observado anotado en la tarea. Los 401 y 403 de una ruta de `admin` pasan antes de que exista (`router.use(soloDueno)`) y no cuentan como RED.
- El frontend no tiene pruebas automáticas hasta `calidad-ci`: se verifica con lint, build y guion en el navegador.
- `main` no recibe el cambio hasta completar el cambio (se integra por fast-forward al cerrar el día, con todo verificado).

### Entorno de verificación

- Comandos: `npm.cmd`, `npx.cmd` y `docker.exe`. No se leen archivos de entorno.
- Pruebas con base: solo `reservas_prueba` (puerto 5434), con `DATABASE_URL` y `DATABASE_URL_PRUEBA` definidas en línea con `postgresql://prueba:prueba@localhost:5434/reservas_prueba` (ver `docs/operacion/variables-entorno.md`), después de `npx.cmd prisma migrate deploy` y `npx.cmd prisma db seed`. La semilla se recarga antes de cada corrida.
- Archivos de prueba con base nuevos: se agregan a `backend/tests/clasificacion/archivosConBase.ts` y usan `describe.skipIf(!DATABASE_URL_PRUEBA)`.
- Datos de prueba de la recaudación con base: negocios propios con `crearNegocioDePrueba`, filas con `createdAt`, `refundedAt` y `cobradoEnLugarEn` fijados a mano en fechas lejanas (2031), y limpieza en `afterAll` porque otras pruebas cuentan reservas y pagos.
- Navegador, sin tocar los servidores abiertos: backend en 3100 (`PORT=3100`, `FRONTEND_URL=http://localhost:4173` y la `DATABASE_URL` anterior, `npm.cmd run dev`); frontend con `VITE_API_URL=http://localhost:3100/api/v1`, `npm.cmd run build` y `npm.cmd run preview -- --port 4173`. Al terminar cada guion se compila de nuevo sin `VITE_API_URL` y se borran los datos de prueba.
- Pagos en línea reales (vendedor de prueba, ngrok y base de desarrollo, guion G6): son operaciones remotas; las ejecuta el usuario o requieren su autorización explícita.
- Cierre de cada commit de backend: `npm.cmd run test:unit`, `npx.cmd tsc --noEmit`, `npm.cmd test` si el tramo toca la base, y conteo de líneas. Cierre de cada commit de frontend: `npm.cmd run lint`, `npm.cmd run build` y conteo de líneas.

### Reglas del proyecto que rigen las tareas

- Cero `any`, `tsc --noEmit` y lint sin errores. Controladores solo HTTP; Prisma y reglas de negocio en servicios.
- `startTime` y `endTime` son hora de reloj con rótulo UTC; `createdAt`, `refundedAt` y `cobradoEnLugarEn` son instantes reales. Nunca se comparan sin convertir (`horaDelNegocio`, `instanteDesdeHoraDelNegocio`, `fechaDelNegocio`).
- Todo filtra por `negocioId` del token. Sin `setState` síncrono en el cuerpo de un `useEffect`.
- Matriz de amenazas del diseño: N/A (el diseño la marca así); el aislamiento multi-tenant y los permisos del endpoint se prueban en T2a2 y T3.
- Los commits los hace el usuario, uno por tramo, en Conventional Commits en español y sin atribución a IA.

## Fase 0: preparación

- [x] 0.1 (usuario) Commitear `openspec/changes/panel-dueno-recaudacion/tasks.md` (mensaje sugerido: `docs(openspec): planificar las tareas de panel-dueno-recaudacion`). La exploración, la propuesta, el diseño y las specs ya están en `desarrollo` (`c5d656d`, `99c1b7c`, `ddbefe8` y `92bcd2c`).
- [x] 0.2 Línea de base desde `backend`: `npx.cmd tsc --noEmit`, `npm.cmd run test:unit` y `npm.cmd test` contra `reservas_prueba`; desde `frontend`: `npm.cmd run lint` y `npm.cmd run build`. Anotar el resultado antes de cambiar código. **Resultado (2026-12-12, sobre `d9ebba8`):** `tsc --noEmit` sin errores; `test:unit` 1159 de 1159; `npm test` contra `reservas_prueba` (5434, `migrate deploy` sin pendientes, semilla recargada) 1499 de 1499; `lint` sin errores y `build` correcto.

## Fase 1: T1, grilla simétrica y campo de fecha (frontend)

Sin pruebas automáticas (frontend): la verificación es lint, build y los guiones G1 y G2. (ADM-012, ADM-034)

- [x] 1.1 Crear `frontend/src/utils/meses.ts` con `mesDelNegocio` (`YYYY-MM`, con `fechaDelNegocio` de `frontend/src/utils/horaNegocio.ts` (read-only)), `desplazarMes` (cambia el año de diciembre a enero y viceversa), `rangoDelMes` (último día con `Date.UTC(anio, mes, 0)`, bisiesto incluido) y `etiquetaDelMes` (`Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" })`, "diciembre de 2026"). Funciones puras, sin `any` (D14). (ADM-031)
- [x] 1.2 Crear `frontend/src/components/SelectorMes.tsx` con `{ mes, onCambio, maximo?, deshabilitado? }`: botón "Mes anterior", etiqueta con `aria-live="polite"` y botón "Mes siguiente" (deshabilitado si `mes === maximo`), ambos `type="button"` con `aria-label`. Queda sin consumidor hasta T2b y T3 (D14). (ADM-031)
- [x] 1.3 Verificar con Context7 la utilidad `scheme-dark` de Tailwind 4.3 y el soporte de `showPicker()` (pregunta abierta del diseño); si Context7 no está disponible, anotarlo y seguir con la propiedad arbitraria `[color-scheme:dark]` y `try/catch` con `focus()` de D12. Anotar la conclusión en la tarea. **Conclusión:** Context7 no está disponible para este agente; no se verificó `scheme-dark` ni `showPicker()`. Se usó `[color-scheme:dark]` y `showPicker()` en `try/catch` con `focus()` (D12). Queda para el guion G1.
- [x] 1.4 Crear `frontend/src/components/CampoFecha.tsx` con `{ valor, onCambio, etiqueta, id?, className? }`: `<input type="date">` con `[color-scheme:dark]` y `[&::-webkit-calendar-picker-indicator]:hidden`, botón `type="button"` con el icono `Calendar` de lucide y `aria-label="Abrir calendario"` que llama a `showPicker()` en `try/catch` con `focus()` de respaldo (D12). (ADM-034)
- [x] 1.5 En `frontend/src/pages/AdminDashboard.tsx` (alrededor de `:1067-1075`): reemplazar el `<input type="date">` de la grilla por `CampoFecha`, conservando dentro de `onCambio` el orden actual (`setLoadingDaily(true)` antes de `setSelectedDate`). (ADM-012, ADM-034) Con el campo nuevo, `onCambio` conserva `setLoadingDaily(true)` antes de `setSelectedDate`.
- [x] 1.6 En `frontend/src/pages/BookingsPage.tsx` (alrededor de `:437-442`): reemplazar solo el campo de fecha por `CampoFecha`, sin tocar el filtro de "Mis reservas". (ADM-034) Se quitó también el icono decorativo `CalendarIcon` que estaba junto al campo (y su importación), para que el icono propio de `CampoFecha` sea el único.
- [x] 1.7 En `frontend/src/utils/canchasPanel.ts`: `ANCHO_COLUMNA_HORARIO = 96`, `ANCHO_MINIMO_CANCHA = 176` y `anchoMinimoDeLaGrilla(cantidad)` (D13). (ADM-012)
- [x] 1.8 En `frontend/src/pages/AdminDashboard.tsx` (grilla, alrededor de `:1104-1253`, D13): `table-fixed border-separate border-spacing-0` con `style={{ minWidth: anchoMinimoDeLaGrilla(columnas.length) }}` y sin `min-w-[700px]`; `<colgroup>` con la columna del horario de ancho fijo y un `<col />` por cancha; columna del horario `sticky left-0 z-10 bg-slate-900` en encabezado y celdas; bordes de `tr` y `divide-y` pasados a cada `th` y `td` (`border-b border-slate-800/60`); celdas con `min-w-0`; nombre de la cancha con `truncate block` y `title`; nombre del jugador sin `max-w-[110px]` y con `truncate min-w-0`. (ADM-012)
- [x] 1.9 Verificación: `npm.cmd run lint` y `npm.cmd run build` (sin `VITE_API_URL`); contar las líneas del tramo (previstas ~250). **Resultado:** `lint` sin errores y `build` correcto. Líneas del tramo: 223 (68 en archivos modificados, altas más bajas, y 155 en archivos nuevos).
- [x] 1.10 (Resultado 2026-12-12: pasa en Chromium; Firefox no está instalado y quedó sin verificar; en `AdminDashboard` queda un `Calendar` decorativo junto a "Fecha de la grilla:", duplicado con el del campo; "Mis reservas" no tiene `CampoFecha`, se probó "Turnos Disponibles") Guion G1 (chrome-devtools en Chromium y, si hay, Firefox; backend en 3100 contra `reservas_prueba`, `vite preview` en 4173 con `VITE_API_URL`): el icono se ve sobre el fondo oscuro y hay uno solo, el botón abre el calendario oscuro, escribir la fecha con el teclado funciona y cambiar la fecha recarga la grilla; lo mismo en "Mis reservas". Anotar el resultado. (ADM-034)
- [x] 1.11 (Resultado 2026-12-12: pasa; con 2, 6 y 12 canchas las columnas miden 575, 191,7 y 176 px, el horario 96 px y queda fijo al desplazar, nombres recortados con `title`, a 375 px se desplaza; datos de prueba borrados y frontend recompilado sin `VITE_API_URL`) Guion G2 (mismo entorno): con 2, 6 y 12 canchas (una inactiva con reserva, cargadas por SQL y borradas al terminar) las columnas tienen el mismo ancho; el horario queda fijo al desplazar en horizontal; los nombres largos se recortan con el texto completo en el `title`; a 375 px se puede desplazar. Recompilar sin `VITE_API_URL` y borrar los datos de prueba. Anotar el resultado. (ADM-012)
- [ ] 1.12 (usuario) Commit de T1: `feat(panel): simetrizar la grilla y unificar el campo de fecha`.

## Fase 2: T2a1, cálculo por fecha de ingreso e instante del cobro (backend, TDD estricto)

### Hora del negocio (D1)

- [x] 2.1 RED en `backend/tests/horaNegocio.test.ts`: `fechaDelNegocio` devuelve `2026-08-31` para `2026-09-01T02:59:59.999Z`, `2026-09-01` para `2026-09-01T03:00:00.000Z` y `2027-01-01` / `2026-12-31` en el cambio de año. Registrar el fallo observado. (ADM-030) **RED observado:** `npm.cmd run test:unit -- tests/horaNegocio.test.ts` falló 5 casos nuevos con `TypeError: fechaDelNegocio is not a function` (11 pasaron).
- [x] 2.2 GREEN en `backend/src/core/tiempo/horaNegocio.ts`: `fechaDelNegocio(instante): string` (`YYYY-MM-DD`) sobre `horaDelNegocio`, igual a la del frontend. `horaNegocio` en verde. (ADM-030) **GREEN:** mismo comando, 16 de 16.

### Instante del cobro fijo (D9)

- [x] 2.3 RED con base en `backend/tests/cobroEnLugar.test.ts` (alrededor de `:320-342`): renombrar la prueba "cambia el medio con un instante nuevo..." a "cambia el medio conservando el instante del cobro..." y cambiar su aserción por `expect(despues.cobradoEnLugarEn).toEqual(primero.cobradoEnLugarEn)`; agregar el caso "borrar y volver a registrar fija un instante nuevo, posterior al primero" (este último ya se cumple: resguardo, sin RED) y cambiar el medio dos veces sin mover el instante. Registrar el fallo observado. (PAG-031, ADM-028) **RED observado:** `npx.cmd vitest run tests/cobroEnLugar.test.ts` (contra `reservas_prueba`) falló 2 de 31: el cambio de medio y el doble cambio renovaban el instante; el caso de borrar y volver a registrar pasó como resguardo. Se usó una espera de 5 ms entre registros para que los instantes difieran.
- [x] 2.4 GREEN en `backend/src/modules/bookings/booking.service.ts` (`registrarCobroEnLugar`, alrededor de `:404-409`): con `esCobroNuevo` (ya existe, `:398`), `data: esCobroNuevo ? { medioCobroLugar: medio, cobradoEnLugarEn: new Date() } : { medioCobroLugar: medio }`; actualizar el comentario de la función (`:366-370`, "se renueva también al cambiar el medio") para decir que el instante es el del primer registro. `cobroEnLugar` y `cobroEnLugarRutas` en verde contra `reservas_prueba`. (PAG-031) **GREEN:** `cobroEnLugar` y `cobroEnLugarRutas` 43 de 43 contra `reservas_prueba`.

### Cálculo puro (D1, D2, D8)

- [x] 2.5 RED en `backend/tests/recaudacionPorFecha.test.ts` (nuevo, unitario, con `Prisma.Decimal`): `diasDelRango` (febrero de 28 y de 29 días, diciembre a enero, un solo día) y `movimientosDePago` (pago en el rango suma el día del pago; seña pagada a las 22:00 del 31 cae el 31; pago y devolución el mismo día dan neto 0; pago de otro período devuelto dentro resta sin sumar; pago no válido, devuelto o no, no produce nada). Registrar el fallo observado (módulo inexistente). (ADM-027, ADM-030) **RED observado:** `npm.cmd run test:unit -- tests/recaudacionPorFecha.test.ts` no cargó el archivo (módulo `recaudacionPorFecha.js` inexistente, "no tests").
- [x] 2.6 GREEN en `backend/src/modules/admin/recaudacionPorFecha.ts` (nuevo, sin Prisma Client): tipos `TipoDeMovimiento`, `Movimiento`, `MontosDelDia`, `RecaudacionDelDia`, `RecaudacionPorFecha`, `diasDelRango` (con `Date.UTC` sobre la cadena, sin instantes) y `movimientosDePago`. (ADM-027) **GREEN (parcial del archivo):** `diasDelRango` y `movimientosDePago` en verde (7 casos); el resto seguía en RED por funciones inexistentes (25 fallos).
- [x] 2.7 RED en el mismo archivo: `movimientoDeCobroEnLugar` (cobro de 1000 con seña de 300 aporta 700; sin pagos, 1000; con la seña devuelta no se descuenta; nunca negativo; sin `cobradoEnLugarEn` devuelve `null`) y `movimientosDeReservaAnterior` (sin seña `CONFIRMED` aporta el total en el lugar; con seña aporta los pagos en línea; `COMPLETED` aporta 0; sin seña con pago del total aporta en línea; imputada al `createdAt` de la reserva). Incluir `esReservaAnterior` (política y medio nulos). Registrar el fallo observado. (ADM-028, ADM-029) **RED observado:** tras 2.6, `test:unit -- tests/recaudacionPorFecha.test.ts` dio 25 fallos (`movimientoDeCobroEnLugar`, `esReservaAnterior`, `movimientosDeReservaAnterior` y `agruparPorDia` inexistentes).
- [x] 2.8 GREEN: `movimientoDeCobroEnLugar` y `movimientosDeReservaAnterior` en `backend/src/modules/admin/recaudacionPorFecha.ts`, y en `backend/src/modules/admin/recaudacion.ts` exportar `recaudacionAnterior` (hoy privada, `:26`) y agregar `esReservaAnterior(reserva)` que `recaudacionDeReserva` pasa a usar (sin cambio de comportamiento; `recaudacion.test.ts` y `metricasAdmin.test.ts` siguen en verde). (ADM-029) **GREEN:** 21 de 32; los 11 restantes dependen de `agruparPorDia`.
- [x] 2.9 RED en el mismo archivo de pruebas: `agruparPorDia` (agrupa por `fechaDelNegocio(instante)`; descarta movimientos fuera del rango y de monto 0; `porDia` denso y ascendente; día con neto negativo; `total` igual a la suma de `porDia`; bordes 21:00 a 24:00 del último día del mes). Registrar el fallo observado. (ADM-026, ADM-030) **RED observado:** los 11 casos que dependen de `agruparPorDia` fallaron (la función no existía).
- [x] 2.10 GREEN: `agruparPorDia` en `backend/src/modules/admin/recaudacionPorFecha.ts` (suma con `Prisma.Decimal` y conversión a número al final). (ADM-026) **GREEN:** `recaudacionPorFecha.test.ts` 32 de 32.
- [x] 2.11 REFACTOR y verificación: `npm.cmd run test:unit`, `npx.cmd tsc --noEmit`, `npm.cmd test` contra `reservas_prueba` (por `cobroEnLugar`); `recaudacion.test.ts` y `metricasAdmin.test.ts` sin cambios y en verde. Contar las líneas del tramo (previstas ~380); si pasan de 400, separar 2.3 y 2.4 en un commit propio anterior. **Resultado (2026-12-12):** `test:unit` 1196 de 1196 (54 archivos); `tsc --noEmit` sin errores; `npm.cmd test` contra `reservas_prueba` (semilla recargada) 1538 de 1538 (76 archivos), con `recaudacion.test.ts` y `metricasAdmin.test.ts` sin cambios y en verde; `git -c core.whitespace=cr-at-eol diff --check` limpio. Líneas del tramo: 663 (78 de altas y bajas en 5 archivos modificados y 585 en 2 nuevos, de ellas 406 de pruebas); previstas ~380. Pasa de 400: separar 2.3 y 2.4 (46 líneas) no alcanza (quedan 617); se recomienda `size:exception` (decide el usuario).
- [ ] 2.12 (usuario) Commit de T2a1: `feat(recaudacion): calcular la recaudación por fecha de ingreso` (o, si se separa por tamaño, primero `fix(cobro): conservar el instante del cobro al cambiar el medio`).

## Fase 3: T2a2, endpoint de recaudación (backend, TDD estricto)

- [ ] 3.1 RED con base en `backend/tests/recaudacionRutas.test.ts` (nuevo): 400 con `errors` por formato incorrecto, fecha inexistente (`2026-02-31`), parámetro faltante, rango invertido y 32 días; 31 días responde 200. Los 401 y 403 se escriben pero no cuentan como RED. Registrar el fallo observado. (ADM-026)
- [ ] 3.2 RED en el mismo archivo: forma de la respuesta (`periodo`, `total` con `enLinea`, `enLugar`, `devuelto` y `neto`, `porDia` denso con un elemento por día, un solo día, mes bisiesto con 29 elementos, días sin movimientos en 0, neto negativo por una devolución de otro período) y aislamiento: pagos, cobros y anteriores del negocio B no aparecen para A aunque el pedido traiga un identificador de B. Registrar el fallo observado. (ADM-026)
- [ ] 3.3 RED en el mismo archivo, imputación: seña de una reserva `CANCELLED` sin devolver suma y su cobro en el lugar no; `DUPLICATE_PAYMENT` y `AMOUNT_MISMATCH` devueltos no restan; seña pagada en un mes por un turno del siguiente suma en el mes del pago; borde del mes por `createdAt` del pago (`2026-09-01T02:59:59.999Z` y `T03:00:00.000Z`); cobro con medio cambiado conserva su día; cobro borrado y vuelto a registrar suma el día nuevo. Registrar el fallo observado. (ADM-027, ADM-028, ADM-030, PAG-031)
- [ ] 3.4 RED en el mismo archivo, sin doble conteo: reserva anterior con un pago válido cuenta una vez, por el `createdAt` de la reserva; reserva anterior con cobro en el lugar registrado cuenta por el libro (pago por su `createdAt`, saldo por `cobradoEnLugarEn`) y no por `createdAt`; al borrar el cobro vuelve al criterio anterior; anterior con pago devuelto no suma ni resta; anterior `COMPLETED` o `CANCELLED` no suma. Registrar el fallo observado. (ADM-029)
- [ ] 3.5 Agregar `recaudacionRutas.test.ts` a `backend/tests/clasificacion/archivosConBase.ts`.
- [ ] 3.6 GREEN en `backend/src/modules/admin/admin.dto.ts`: `recaudacionQuerySchema` (sobre `metricsQuerySchema`, con las dos validaciones de `refine` de D7) y `RecaudacionQueryDTO`. Comprobar que los `refine` corren solo si los campos pasaron; si no, reemplazar por `superRefine` (nota de D7). (ADM-026)
- [ ] 3.7 GREEN en `backend/src/modules/admin/admin.service.ts`: `AdminService.obtenerRecaudacion(idNegocio, dto)` con `prisma.$transaction([...])` y `isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead` (primer uso en el código; comprobarlo con Prisma 5.22 contra `reservas_prueba`), las tres consultas de D2 (pagos del libro, cobros en el lugar y anteriores) y la llamada al módulo puro; `desde` y `hasta` con `instanteDesdeHoraDelNegocio` como `getMetrics`; montos a número al responder. (ADM-026 a ADM-030)
- [ ] 3.8 GREEN en `backend/src/modules/admin/admin.controller.ts` y `backend/src/modules/admin/admin.routes.ts`: `obtenerRecaudacion` (valida con `recaudacionQuerySchema`, negocio del token) y `router.get("/recaudacion", ...)` detrás de `soloDueno`. `recaudacionRutas` en verde. (ADM-026)
- [ ] 3.9 REFACTOR y verificación: `npm.cmd run test:unit`, `npx.cmd tsc --noEmit`, `npm.cmd test` contra `reservas_prueba`; `metricasAdmin.test.ts` y `recaudacion.test.ts` sin cambios y en verde. Contar las líneas del tramo (previstas ~350).
- [ ] 3.10 Verificación en ejecución: con el backend en 3100 contra `reservas_prueba`, un pedido de `GET /api/v1/admin/recaudacion?startDate=2031-01-01&endDate=2031-01-31` con el dueño de la base descartable devuelve 31 elementos en `porDia` y, con datos de 2031 cargados por SQL, los montos esperados. Borrar los datos de prueba y anotar el resultado.
- [ ] 3.11 (usuario) Commit de T2a2: `feat(admin): agregar la recaudación por fecha de ingreso`.

## Fase 4: T2b, resumen del mes (frontend)

Sin pruebas automáticas (frontend): lint, build y guiones G3 y G4. (ADM-011, ADM-014, ADM-031 a ADM-033)

- [ ] 4.1 En `frontend/src/types/index.ts`: mover `MetricsSummary` desde `AdminDashboard.tsx` y agregar `MontosDelDia`, `RecaudacionDelDia` y `RecaudacionPorFecha`, iguales al contrato de D7/D8. (ADM-026)
- [ ] 4.2 Crear `frontend/src/components/RecaudacionPorDia.tsx` (presentacional): solo los días con algún valor distinto de 0, del más reciente al más antiguo, con fecha ("lun 7 dic"), neto y desglose `es-AR` con prefijo `$`; aclaración fija ("Una misma reserva puede sumar en dos días: la seña el día del pago y el saldo el día del cobro. Las devoluciones restan el día en que se hacen."); vacía: "No hubo ingresos en este mes.". (ADM-032)
- [ ] 4.3 Crear `frontend/src/components/ResumenDelMes.tsx` con `{ version }` (D15): estado propio (`mes` inicial `mesDelNegocio(new Date())`, `metricas`, `recaudacion`, `cargando`, `error`); efecto con dependencias `[mes, version]` que pide juntos `GET /admin/metrics` y `GET /admin/recaudacion` con `rangoDelMes(mes)` y bandera `isMounted`; `cargando` se activa en el manejador de `SelectorMes` antes de `setMes`, nunca en el cuerpo del efecto; el refresco por `version` es silencioso y conserva los valores; tres tarjetas ("Recaudación" con neto y desglose "En línea", "En el lugar" y "Devuelto"; "Reservas Confirmadas"; "Reservas Canceladas") con "..." mientras carga; `SelectorMes` con `maximo` en el mes en curso; error "No se pudo cargar el resumen." con "Reintentar", error en la consola y valores previos conservados. No muestra `totalRevenueARS`. (ADM-011, ADM-031, ADM-032)
- [ ] 4.4 En `frontend/src/pages/AdminDashboard.tsx` (alrededor de `:997-1043` y `:416-460`): quitar `metrics`, `loadingMetrics`, `MetricsSummary` local y el bloque de tarjetas; separar la carga de complejos de la de métricas (un fallo de una no vacía la otra); montar `ResumenDelMes` con `version={versionResumen}` en el lugar de las tarjetas. (ADM-011)
- [ ] 4.5 En `frontend/src/pages/AdminDashboard.tsx`: estado `versionResumen` y `refrescarResumen = () => setVersionResumen((v) => v + 1)`, llamado tras una respuesta correcta de registrar, cambiar o borrar el cobro (`aplicarCambioDeCobro`, alrededor de `:645-647`) y de un cambio de estado en la grilla (marcar o desmarcar jugado y cancelar, alrededor de `:699-701`). (ADM-033)
- [ ] 4.6 En `frontend/src/pages/AdminDashboard.tsx`: llamar a `refrescarResumen` tras la cancelación desde el historial (alrededor de `:875-893`, reemplazando el ajuste local de las tarjetas), el reembolso de un pago (alrededor de `:614-623`) y el alta de un turno manual (alrededor de `:725-733`); sin llamarlo si el servidor responde un error. (ADM-014, ADM-033)
- [ ] 4.7 Verificación: `npm.cmd run lint` y `npm.cmd run build` (sin `VITE_API_URL`); contar las líneas del tramo (previstas ~330).
- [ ] 4.8 Guion G3 (chrome-devtools, backend en 3100 y `vite preview` en 4173 con `VITE_API_URL`; reservas, pagos y cobros de prueba cargados por SQL): cambiar de mes con las flechas actualiza las tres tarjetas y la lista; "Mes siguiente" se deshabilita en el mes en curso; registrar un cobro, cambiar el medio, borrarlo, marcar y desmarcar jugado, cancelar desde la grilla y desde el historial, reembolsar y cargar un turno manual actualizan las tarjetas sin recargar; con el backend detenido aparece "No se pudo cargar el resumen." y "Reintentar" funciona. Anotar el resultado. (ADM-011, ADM-014, ADM-033)
- [ ] 4.9 Guion G4 (mismo entorno): una reserva con seña pagada un día y saldo cobrado otro aparece en los dos días con la aclaración; un día con devolución muestra neto negativo; un mes sin ingresos muestra "No hubo ingresos en este mes."; la hora de noche del último día del mes cae en ese mes. Recompilar sin `VITE_API_URL` y borrar los datos de prueba. Anotar el resultado. (ADM-032)
- [ ] 4.10 (usuario) Commit de T2b: `feat(panel): mostrar la recaudación por mes y por día`.

## Fase 5: T3, filtros de "Todas las reservas" (backend con TDD estricto y frontend)

- [ ] 5.1 RED en `backend/tests/listadoAdmin.test.ts` (nuevo, unitario): `listadoAdminSchema` rechaza `date` y `month` juntos, el mes `2026-13`, la fecha `2026-02-31`, el formato `15/12/2026` y un parámetro repetido (arreglo); acepta cada uno solo y ninguno. `rangoDelListado`: día (`T00:00:00.000Z` a `T23:59:59.999Z`), mes de 29 días (`2028-02`), diciembre a enero y sin filtro (`undefined`). Registrar el fallo observado. (ADM-008)
- [ ] 5.2 GREEN en `backend/src/modules/bookings/booking.dto.ts` (`listadoAdminSchema`, `ListadoAdminDTO`, `mesSchema`) y `backend/src/modules/bookings/filtrosReserva.ts` (`rangoDelListado`, con `Date.UTC(anio, mes, 1)` para el mes siguiente). (ADM-008)
- [ ] 5.3 RED con base en `backend/tests/listadoAdminFiltros.test.ts` (nuevo; no se toca `backend/tests/rutasAdminReservas.test.ts`, que no es UTF-8 válido, observación 2): `?date=` devuelve solo los turnos de ese día, incluido el de las 23:00 y no el de las 00:00 del día siguiente; `?month=` devuelve los del mes y no los del 1 del siguiente (con `2028-02` bisiesto y `2026-12`/`2027-01`); `date` y `month` juntos, valores inválidos o repetidos responden 400 sin reservas; sin parámetros devuelve todas, incluidas las `EXPIRED`, en orden descendente; el filtro conserva todos los estados; aislamiento entre negocios. Registrar el fallo observado (los filtros se ignoran). (ADM-008)
- [ ] 5.4 Agregar `listadoAdminFiltros.test.ts` a `backend/tests/clasificacion/archivosConBase.ts`.
- [ ] 5.5 GREEN en `backend/src/modules/bookings/booking.service.ts` (`getAllBookingsForAdmin(idNegocio, filtro: ListadoAdminDTO = {})`, con `startTime: rango` solo si hay rango, conservando `negocioId`, el orden y todos los estados) y `backend/src/modules/bookings/booking.controller.ts` (`getAllAdmin` valida `listadoAdminSchema.parse(req.query)`). `listadoAdmin` y `listadoAdminFiltros` en verde. (ADM-008)
- [ ] 5.6 REFACTOR y verificación de backend: `npm.cmd run test:unit`, `npx.cmd tsc --noEmit` y `npm.cmd test` contra `reservas_prueba` (`rutasAdminReservas.test.ts` sin cambios y en verde).
- [ ] 5.7 Crear `frontend/src/components/FiltroReservas.tsx`: tres modos "Todas" (inicial), "Día" (con `CampoFecha`, inicial el día actual del negocio) y "Mes" (con `SelectorMes`, inicial el mes actual del negocio y sin `maximo`), sin efectos con `setState` síncrono. (ADM-013, ADM-031, ADM-034)
- [ ] 5.8 En `frontend/src/pages/AdminDashboard.tsx` (pestaña "Todas las Reservas"): usar `FiltroReservas`; pedir `GET /bookings/admin/all` sin parámetros en "Todas", con `?date=` en "Día" y con `?month=` en "Mes", y volver a pedirlo al cambiar la fecha o el mes; mensajes vacíos por modo ("No hay reservas registradas en el sistema.", "No hay reservas para este día.", "No hay reservas para este mes."). (ADM-013)
- [ ] 5.9 Verificación de frontend: `npm.cmd run lint` y `npm.cmd run build` (sin `VITE_API_URL`); contar las líneas del tramo completo (previstas ~300).
- [ ] 5.10 Guion G5 (chrome-devtools, backend en 3100 y `vite preview` en 4173 con `VITE_API_URL`): "Todas" lista lo mismo que antes; "Día" con `CampoFecha` y "Mes" con `SelectorMes` filtran por la fecha del turno, incluidos los meses futuros y el cambio de diciembre a enero; los mensajes vacíos corresponden a cada modo; volver a "Todas" pide sin parámetros. Recompilar sin `VITE_API_URL` y borrar los datos de prueba. Anotar el resultado. (ADM-013)
- [ ] 5.11 (usuario) Commit de T3: `feat(reservas): filtrar el historial del dueño por día o por mes`.

## Fase 6: verificación final

- [ ] 6.1 `npx.cmd tsc --noEmit`, `npm.cmd run test:unit` (con `DATABASE_URL` inalcanzable), `npx.cmd prisma migrate deploy` y `npx.cmd prisma db seed` en `reservas_prueba`, `npm.cmd test` y, en `frontend`, `npm.cmd run lint` y `npm.cmd run build` sin `VITE_API_URL`. Anotar el resultado.
- [ ] 6.2 Recorrer los criterios de éxito de `proposal.md` (read-only) y anotar cada resultado con su evidencia; marcar como pendiente lo que dependa de G6.
- [ ] 6.3 Registrar en `openspec/changes/panel-dueno-recaudacion/apply-progress.md` el estado de los guiones G1 a G6 del diseño (resultado, fecha y entorno de cada uno; G6 pendiente del usuario).
- [ ] 6.4 (usuario) Guion G6, con ngrok y el vendedor de prueba: pago de una seña, devolución en otro día y cobro en el lugar en un tercer día; cada monto cae en su día en la lista "Por día". Anotar el resultado.
- [ ] 6.5 (usuario) Decidir la pregunta abierta del diseño (no bloquea los tramos): cancelar una reserva con el cobro en el lugar ya registrado hace que ese dinero deje de sumar el día en que se cobró (decisión 3). Recomendación del diseño: mantenerlo. Si se cambia, abre un cambio nuevo (requiere modelar la devolución del efectivo).
- [ ] 6.6 (usuario) Publicar `desarrollo` y confirmar la CI en verde antes de integrar en `main`.

## Fase 7: documentación

- [ ] 7.1 Actualizar `docs/producto/glosario.md` con los términos nuevos: día del negocio, recaudación por fecha de ingreso (en línea, en el lugar, devuelto y neto), reserva anterior y la diferencia entre la recaudación por ingreso y `totalRevenueARS` (por creación). Si ningún término cambia, anotarlo y no editar.
- [ ] 7.2 Actualizar `.claude/skills/dominio-reservas/SKILL.md`: `cobradoEnLugarEn` es el instante del primer registro y cambiar el medio no lo renueva (PAG-031); la recaudación del panel se imputa por fecha de ingreso (ADM-026 a ADM-030). Si el skill no menciona esos términos, anotarlo y no editar.
- [ ] 7.3 Verificar que `docs/arquitectura/` y `docs/operacion/` no cites el criterio anterior de la recaudación del panel (búsqueda con Grep, read-only) y corregir lo que corresponda; anotar el resultado.

## Para el archivo (no son tareas de aplicación; las ejecuta `sdd-archive`)

- [ ] 8.1 Fusionar las delta specs de `administracion` y `pagos` en `openspec/specs/` según sus "Indicaciones para el archivo": propósito, ADM-001 (`GET /recaudacion`), observación 4 (filtros `date` y `month`), observaciones 5, 11 y 12 como resueltas, y las referencias de evidencia de ADM-026 a ADM-034. No copiar la sección de indicaciones dentro de ningún requisito.
- [ ] 8.2 Agregar las observaciones 17 a 19 a `openspec/specs/administracion/spec.md`: 17. cancelar una reserva con el cobro en el lugar registrado hace que ese monto deje de sumar en el día en que se cobró (ADM-028) y el sistema no registra la devolución del efectivo; un mes ya consultado puede bajar. 18. la fecha de un pago en línea es el instante de su registro por el webhook (`BookingPayment.createdAt`), no la aprobación en Mercado Pago: un pago aprobado cerca de medianoche puede caer el día siguiente. 19. una misma reserva puede sumar en dos días (seña y saldo) y un día o mes puede tener neto negativo por devoluciones de períodos anteriores (ADM-026 y ADM-032).
- [ ] 8.2b Observación 20 de `administracion` y escenario de ADM-029 (revisión de Gentle AI del 2026-12-11, R3-retroactive-anterior-shift): al registrar un cobro en el lugar sobre una reserva anterior (sin política ni medio de cobro), sus pagos pasan del día de `createdAt` de la reserva al día de `createdAt` del pago, y vuelven al borrar el cobro; puede mover dinero entre días y meses ya consultados. Registrarlo como limitación aceptada y agregar el escenario con una reserva y un pago de meses distintos (en qué mes cae cada monto antes y después del cobro). Se hace en la delta de specs antes de fusionar (si ya se commiteó, ajustar la delta en el commit de la tarea 8.1).
- [ ] 8.3 Marcar el cambio N.º 12 en `docs/producto/hoja-de-ruta.md`, según la práctica del proyecto, y corregir su entrada: ya no menciona `jugadoEn` ni cita ADM-007 (decisión 1 de la propuesta).
- [ ] 8.4 Revisar la fusión de `sdd-archive-compose`: puede copiar la sección de observaciones de una delta dentro del último requisito.
- [ ] 8.5 Pendiente operativo (heredado, sin cambios): reembolso directo con una cuenta real, antes de ofrecer el sistema.
