# Avance de la aplicación: pagina-publica-negocio (N.º 16)

## Tramo T1a (fase 1, tareas 1.1 a 1.10, 1.12 y 1.13), 2026-12-18

Modo: TDD estricto en el backend. Base: solo `reservas_prueba` (puerto 5434). Sin commits.

### Tareas

Hechas: 1.1 a 1.10, 1.12 y 1.13. No hechas por diseño: 1.11 (orquestador), 1.14 y 1.15 (usuario).

### Ciclo RED / GREEN observado

| Tarea | RED (salida real) | GREEN |
|---|---|---|
| 1.1 | `migracionDireccionesAnteriores.test.ts`: 7 de 7 fallan con `relation "negocio_direcciones_anteriores" does not exist` | 1.3: 8 de 8 (se agregó la prueba de `P2002`) |
| 1.4 | `resolutorNegocio.test.ts`: falla 1; `where` recibido `{ slug, activo: true }` frente al esperado con `OR`. El caso nuevo (slug vigente por alias) pasa por accidente (doble de Prisma) | 9 de 9 |
| 1.5 | `negociosPorSlug.test.ts`: 3 fallan con 404 (consulta 200, catálogo/cancha/disponibilidad 200, reserva de invitado 201). Pasan por accidente: 404 del inactivo y slug vigente | 25 de 25 |
| 1.7 | `altaNegocio.test.ts`: 2 fallan con `expected 201 to be 409` (alias de activo y de inactivo). Pasan por accidente: slug libre y carrera de dos altas (resguardo `UNIQUE` y `P2002`) | 18 de 18 |

### Archivos

- Nuevos: `backend/prisma/migrations/20261218120000_direcciones_anteriores/migration.sql`, `backend/src/modules/negocios/direcciones.ts`, `backend/tests/migracionDireccionesAnteriores.test.ts`.
- Modificados: `backend/prisma/schema.prisma`, `backend/src/modules/negocios/negocio.service.ts`, `backend/tests/resolutorNegocio.test.ts`, `backend/tests/negociosPorSlug.test.ts`, `backend/tests/altaNegocio.test.ts`, `backend/tests/clasificacion/archivosConBase.ts`.

### Cierre

- `tsc --noEmit`: sin errores.
- Control de clasificación (`test:unit`, sin base): 1493 de 1493 (61 archivos; línea base 1492 más 1).
- `migrate deploy` (sin pendientes tras aplicar la nueva) y semilla (con `tsx.cmd prisma/seed.ts`).
- `npm test` completo con base: 2098 de 2098 (93 archivos; línea base 2081 en 92 más 17 pruebas y 1 archivo).
- Sin `any` nuevo. Sin procesos levantados.

### Líneas del tramo (altas + bajas): 402

- Código: 66 (`schema.prisma` 16, `negocio.service.ts` 13, `direcciones.ts` 37).
- Pruebas: 310 (`migracionDireccionesAnteriores` 148, `negociosPorSlug` 102, `altaNegocio` 36, `resolutorNegocio` 23, `archivosConBase` 1).
- Migración: 26 (incluye cabecera y reversa manual).
- Pasa de 400 por 2 líneas: decisión del usuario (no se cortó ni se decidió `size:exception`).

### Desvíos y hallazgos

- `prisma generate` dio `EPERM` al renombrar la DLL del motor, pero el cliente JS y los tipos quedaron actualizados (comprobado en `index.d.ts` e `index.js`); `tsc` y las pruebas lo confirman. Conviene regenerar con los procesos de Node cerrados.
- `prisma migrate dev --create-only` creó la carpeta `20261218183241_direcciones_anteriores`; se renombró a `20261218120000_...` antes de aplicarla.
- `prisma db seed` falla desde el agente (`"tsx" no se reconoce`, PATH): se usó `./node_modules/.bin/tsx.cmd prisma/seed.ts`.
- El mensaje de un error de consulta cruda trae el código de PostgreSQL (`23505`) y no el nombre del índice: la prueba de unicidad afirma el código y comprueba el nombre del índice en `pg_indexes`. La FK sí trae su nombre.
- Prisma 5.22 (sin verificar con Context7, ahora observado en ejecución): `direccionesAnteriores: { some: { slug } }` dentro de un `OR` funciona (resolución por alias en las seis rutas); el `P2002` de `negocio_direcciones_anteriores_slug_key` llega con `meta.target` que contiene `slug` (`violaUnicidadDe(error, "slug")` da `true`). El `meta.target` del `P2002` de un `INSERT` por el cliente es lo observado; la consulta SQL exacta (`EXISTS`) no se inspeccionó.
- La prueba de concurrencia de dos altas con el mismo slug libre ya pasaba antes del bloqueo (resguardo); el bloqueo asesor global se verifica de forma específica en T1b (2.10 y 2.11).

### Sin verificar

- 1.11 (orquestador): migración desde cero en base vacía y `curl` con un alias por SQL.
- Bloqueo `pg_advisory_xact_lock(5, 0)` bajo carrera real (T1b, 2.10 y 2.11).

## Tramo T1b (fase 2, tareas 2.1 a 2.12 y 2.14), 2026-12-18

Modo: TDD estricto en el backend. Base: solo `reservas_prueba` (puerto 5434). Sin commits. Tramo completo, sin cortes.

### Tareas

Hechas: 2.1 a 2.12 y 2.14. No hechas por diseño: 2.13 (orquestador) y 2.15 (usuario). 0.5 (Context7) quedó sin consulta previa: Zod 4.6.7 ya estaba instalado y el comportamiento se observó en ejecución (2.1).

### Ciclo RED / GREEN / mutación observado

| Tarea | RED (salida real) | GREEN |
|---|---|---|
| 2.1 | `slugNegocio.test.ts`: 17 de 17 casos nuevos fallan con `TypeError: Cannot read properties of undefined (reading 'parse')` (importaciones sin definir) | 2.2: 58 de 58 |
| 2.4 | `edicionNegocio.test.ts`: 21 de 25 fallan (`expected 404 to be 200` x8, `to be 400` x3, `to be 409` x3, slug viejo en el enlace anterior, forma del GET). Pasan por accidente (resguardo): 401 sin token, 403 de `JUGADOR`, 403 de `SUPER_ADMIN` y el 404 de `PATCH /admin/negocio/<id>` (Express) | 2.5 y 2.6: 25 de 25 |
| 2.8 | 4 de 10 casos nuevos fallan (volver a una dirección propia: alias duplicado; sexto cambio: 6 anteriores; descartada: 409 en vez de 200; tope lleno: 6 anteriores). Pasan por accidente 6: primer cambio, mismo slug, solo nombre, orden, 409 de inactivo y falla a mitad (la revierte la transacción) | 2.9: 35 de 35 |
| 2.10 | No hay RED: el bloqueo existe desde 1.8 y 2.6, así que los 4 escenarios (5 repeticiones cada uno) pasan al primer intento (resguardo) | 4 de 4 |
| 2.11 (mutación) | Sin `pg_advisory_xact_lock(5, 0)` falla solo el escenario (d), dos cambios del mismo negocio a la vez: `expected [ 200, 409 ] to deeply equal [ 200, 200 ]` (el segundo choca con la dirección anterior repetida). Los escenarios (a), (b) y (c) no fallan sin el bloqueo | Restaurado; 4 de 4; `git diff` de `direcciones.ts` solo con las adiciones del tope |

Límite de la prueba (2.11): (a) dos cambios al mismo slug libre, (b) alta contra cambio y (c) cambio contra pedido de la dirección anterior los garantizan igual el `UNIQUE` de `negocios.slug` (que da `P2002` traducido al 409) y la visibilidad atómica de cada transacción; el bloqueo es defensa en profundidad para ellos y es imprescindible para (d).

### Archivos

- Nuevos: `backend/tests/edicionNegocio.test.ts`, `backend/tests/concurrenciaSlugs.test.ts`.
- Modificados: `backend/src/modules/negocios/negocio.dto.ts` (`nombreNegocioSchema`, `edicionNegocioSchema`, `EdicionNegocioDTO`), `negocio.service.ts` (`NegocioDelDueno`, `obtenerDelDueno`, `editarDelDueno`), `negocio.controller.ts` (`obtenerDelDueno`, `editarDelDueno`), `direcciones.ts` (`TOPE_DIRECCIONES_ANTERIORES`, `descartarExcedentes`), `backend/src/modules/admin/admin.routes.ts` (`GET` y `PATCH /negocio`), `backend/tests/slugNegocio.test.ts` y `backend/tests/clasificacion/archivosConBase.ts` (las dos pruebas nuevas).

### Cierre

- `tsc --noEmit`: sin errores. Sin `any` nuevo.
- Control de clasificación (`test:unit`, sin base): 1510 de 1510 (61 archivos; 1493 más 17).
- `migrate deploy` sin pendientes y semilla recargada (`tsx.cmd prisma/seed.ts`).
- `npm test` con base: 2154 de 2154 (95 archivos; 2098 más 35 de `edicionNegocio`, 4 de `concurrenciaSlugs` y 17 de `slugNegocio`). Zod 4.6.7 (sin `npm ci`).
- Sin procesos levantados.

### Líneas del tramo (altas + bajas)

| Punto | Código | Pruebas | Total |
|---|---|---|---|
| 2.7 (hasta `PATCH` base, sin reactivación ni tope) | 161 (`admin.routes` 4, `negocio.controller` 31, `negocio.dto` 27, `negocio.service` 99) | 447 (`slugNegocio` 85, `edicionNegocio` 360, `archivosConBase` 2) | 608 |
| Final (tramo completo) | 206 (`admin.routes` 4, `direcciones` 26, `negocio.controller` 31, `negocio.dto` 27, `negocio.service` 118) | 755 (`slugNegocio` 85, `edicionNegocio` 514, `concurrenciaSlugs` 154, `archivosConBase` 2) | 961 |

Sin migración en este tramo. Pasa de 400 en los dos puntos; no se decidió corte ni `size:exception` (lo decide el usuario).

### Desvíos y hallazgos

- Sin desvíos del diseño. Detalle de D6: `editarDelDueno` lee las direcciones anteriores propias dentro de la misma consulta del negocio y la reactivación se decide en memoria; `slugOcupadoPorOtro` solo se llama cuando no es reactivación (su `NOT: { id }` ya excluye al propio negocio).
- La reversión por "falla a mitad" se forzó con una dirección anterior de otro negocio igual al slug vigente del propio: el `create` del alias falla con `P2002` y el 409 es el de la operación.
- Con el `superRefine` del objeto y los dos campos ausentes, Zod 4.6.7 informa los dos errores (`nombre` y `slug`) con el mismo mensaje.
- El control de clasificación falla mientras una prueba registrada en `archivosConBase.ts` no existe: en 2.7 fue el único fallo esperado.

### Sin verificar

- 2.13 (orquestador): HTTP real con dos dueños, 400, 409, 403 y dos `PATCH` en paralelo.
- 0.5 con Context7 (Zod): solo observado en ejecución con 4.6.7; Zod 4.4.3 no se probó.

## Tramo T2a (fase 3, tareas 3.1 a 3.12 y 3.14, más 0.6), 2026-12-21

Modo: estándar (frontend sin runner de pruebas; TDD estricto solo en el backend). Sin commits.

### Tareas

Hechas: 0.6, 3.1 a 3.12 y 3.14. No hechas por diseño: 3.13 (guion G1, orquestador) y 3.15 (usuario).

0.6 (verificado por el orquestador con Context7): react.dev (documentación actual, no indexa la 19 aparte) indica que solo debe haber un `<title>` a la vez y que con varios el comportamiento es indefinido, así que D14 con `document.title` se mantiene. La documentación de React Router 7.18 NO afirma que `useLocation().key` cambie al navegar a la misma ruta: sin verificar, respaldo G1 y G2.

### Evidencia de la unidad de trabajo

| Evidencia | Resultado |
|---|---|
| Comprobación específica | `npm.cmd run lint`: sin errores. `npm.cmd run build` sin `VITE_API_URL`: correcto (`tsc -b` y Vite, 1926 módulos) |
| Verificación en ejecución | N/A en esta tanda: el guion G1 (3.13) lo ejecuta el orquestador; ninguna conducta se observó en el navegador |
| Límite de reversa | Los 6 archivos modificados y los 7 nuevos de `frontend/`; vuelven la barra fija, `/` a `/principal` y el título técnico. Sin datos ni backend |

### Archivos

- Nuevos: `frontend/src/api/negocios.ts`, `context/negocioContextDef.ts`, `context/useNegocio.ts`, `context/NegocioContext.tsx`, `utils/ultimoNegocio.ts`, `utils/negocioActual.ts`, `components/RaizDelSitio.tsx`.
- Modificados: `frontend/index.html`, `src/App.tsx`, `src/types/index.ts`, `src/components/Navbar.tsx`, `src/pages/BookingsPage.tsx`, `src/pages/ReservaInvitadoPage.tsx`.

### Líneas del tramo (altas + bajas): 573

- Archivos existentes: 165 (125 altas, 40 bajas; `App.tsx` 68, casi todo reindentado por el proveedor). Archivos nuevos: 408 (`NegocioContext.tsx` 204, `negocioActual.ts` 102).
- Corte natural: 3.1 a 3.7 = 487 y 3.8 a 3.12 = 86. La primera parte compila sola; la segunda depende de la primera. La primera sigue sobre 400.
- Corte alternativo con las dos partes bajo 400: 3.1 a 3.5 = 195 y 3.6 a 3.12 = 378 (misma dependencia).
- La compilación separada se deduce de las importaciones; no se compiló cada parte por separado.
- No se decidió corte ni `size:exception` (lo decide el usuario).

### Desvíos y detalles respecto del diseño

- `consultarNegocioPublico` y `consultarNegocioDelDueno` devuelven el cuerpo ya extraído (T4 debe usar ese valor, no `res.data`).
- `EstadoRecordado` es una unión discriminada por `estado`.
- `BookingsPage` no quita el indicador de carga mientras redirige (evita un instante de grilla vacía), muestra el nombre solo si el negocio cargado es el de la URL y suma `pathname`, `navigate` e `informarNegocioDeLaPantalla` a las dependencias del efecto.
- La redirección desde una dirección anterior no conserva parámetros de consulta ni fragmento (D13 navega a `/<slug>`).

### Riesgos para los tramos siguientes

- T4: `actualizarNegocioDelDueno` actualiza solo el negocio del dueño; el nombre ya verificado del último visitado queda en memoria hasta recargar o volver a abrir su página (se vería al cerrar sesión justo después de renombrar).
- T2b: la barra todavía no recorta un nombre largo (`truncate` es de la fila única de T2b).

### Sin verificar

- 3.13 (guion G1): todos los escenarios de NEG-029 a NEG-033 en el navegador.
- `useLocation().key` (0.6), que usa el menú de T2b.

## Guion G1 (tarea 3.13), 2026-12-21

Resultado: pasa, sin defectos. Chromium (chrome-devtools), `vite preview` en 4174 con el código de T2a sin commitear, backend en 3101 contra `reservas_prueba`; datos propios con prefijo `b16c4000-`, borrados al terminar. Actualiza el "Sin verificar" de T2a respecto de 3.13.

- Nombre, título, logo y "Turnos Disponibles" correctos para visitante, jugador, dueño y `SUPER_ADMIN` en `/:slug`, `/reserva/:codigo`, `/login`, `/registro` y `/mis-reservas`; `/admin` del dueño con su negocio; jugador y `SUPER_ADMIN` redirigidos desde `/admin`, visitante a `/login`.
- Dueño en la página de otro negocio: manda el de la página y "Turnos Disponibles" sigue en el suyo. Negocio inexistente, inactivo y alias de un inactivo: marca y "Negocio no encontrado", sin pisar el recordado.
- Recordado: se actualiza al visitar, sobrevive al cierre de sesión, se olvida si el negocio se borra por SQL o su slug queda descartado, y un alias recordado pasa al vigente.
- Alias: redirige a la vigente con `replace` (carga completa y navegación interna). Dirección descartada por el tope (seis `PATCH`): 404 con la URL intacta.
- `/`: recordado, dueño y sin recordado (`/principal`).
- Consola: solo los 404 de red de los negocios inexistentes.

Sin verificar: recordado con error de red (backend caído), parpadeo de nombre durante la carga, Firefox, y el cambio de título al guardar desde el panel (T4). Las navegaciones internas se probaron con `pushState` y `popstate` además de clics en la barra.

## Tramo T2b (fase 4, tareas 4.1 a 4.7 y 4.10, más 0.7 y 3.15), 2026-12-21

Modo: estándar (frontend sin runner de pruebas). Sin commits del agente. T2a quedó commiteado por el usuario en `9c81585` (3.15).

### Tareas

Hechas: 0.7, 3.15, 4.1 a 4.7 y 4.10. No hechas por diseño: 4.8 y 4.9 (datos y guion G2, orquestador) y 4.11 (usuario).

0.7 (verificado por el orquestador con Context7): el disclosure de navegación de WAI-ARIA APG no usa `role="menu"`, con `aria-expanded` y `aria-controls` opcional; el `Esc` de sus ejemplos es discutido (issue 2830), así que rige la spec. Tailwind (documentación actual): preflight fuerza `display:none` en `[hidden]` y `md` = `48rem`. Sin verificar: `pointerdown` en Safari de iOS y Chrome de Android (G2 y G5). El ícono `Menu` se comprobó en los tipos instalados de `lucide-react`.

### Evidencia de la unidad de trabajo

| Evidencia | Resultado |
|---|---|
| Comprobación específica | `npm.cmd run lint`: sin errores. `npm.cmd run build` sin `VITE_API_URL`: correcto (`tsc -b` y Vite, 1927 módulos) |
| Verificación en ejecución | N/A en esta tanda: el guion G2 (4.9) lo ejecuta el orquestador; ninguna conducta se observó en el navegador |
| Límite de reversa | `frontend/src/components/Navbar.tsx` y `frontend/src/utils/opcionesNavegacion.ts`; la barra vuelve a la versión de T2a. Sin datos ni backend |

### Archivos y líneas (altas + bajas): 271

- Nuevo: `frontend/src/utils/opcionesNavegacion.ts` (22).
- Modificado: `frontend/src/components/Navbar.tsx` (181 altas, 68 bajas). `AdminDashboard.tsx` sin cambios.
- Bajo las 400 líneas; no se necesita corte.

### Desvíos y detalles respecto del diseño

- D18, estado: además de derivar `abierto` de `location.key`, la clave guardada se descarta durante el render al cambiar de ubicación. Sin esto, "Atrás" y luego "Adelante" reabriría el menú (la clave de la entrada vuelve a coincidir).
- D18, foco: en lugar de `primerElementoRef`, se enfoca el primer enlace o botón dentro de la referencia del panel.
- D17: el nombre del usuario en la barra en línea se recorta a `max-w-40`, para que un nombre largo no desborde la fila a 768 px; en el panel se ajusta en varias líneas. El enlace del negocio lleva `title` con el nombre completo (se recorta con `truncate`, que resuelve la observación de T2a).
- En la barra en línea, "Crear cuenta" e "Iniciar Sesión" (y el nombre y "Cerrar sesión") quedan separados por el `gap-4` común, antes `gap-2` y `gap-3`.

### Sin verificar

- 4.9 (guion G2): todos los escenarios de ADM-056 a ADM-058 en el navegador, incluidos el ancho de la fila a 320 px y justo en 768 px.
- `useLocation().key` al navegar a la misma ruta (0.6); el `onClick` de cada opción cierra el menú sin depender de eso.
- `pointerdown` táctil real (G5).

## Guion G2 (tareas 4.8 y 4.9), 2026-12-21

Resultado: pasa, con una observación visual a 768 px. Actualiza el "Sin verificar" de T2b respecto de 4.9. Chromium (chrome-devtools, `emulate`), `vite preview` en 4174 con el código de T2b sin commitear, backend en 3101 contra `reservas_prueba`; datos propios `b16c4000-` (negocio de 150 caracteres), borrados al terminar.

- 320, 360, 412 y 400 px (rol dueño): una línea, sin desplazamiento horizontal, nombre recortado, botón y opciones de 44 px o más.
- Teclado: `Enter` y `Espacio` abren y enfocan la primera opción; `Tab` y `Shift+Tab` en orden y sin atrapar el foco; `Esc` cierra y devuelve el foco, también con el foco fuera del panel. Clic afuera cierra sin mover el foco.
- Misma ruta y otra ruta cierran. Atrás y Adelante (`history.back` y `history.forward`) con el menú abierto o cerrado: nunca se reabre.
- Cambio de 767 y 400 px a 900 px con el panel abierto: se cierra y no reaparece al volver.
- Opciones por rol en el menú y en la barra en línea (visitante, jugador, dueño, `SUPER_ADMIN`): exactas; el `SUPER_ADMIN` ve "ReservaCanchas" en `/mis-reservas` y el nombre del negocio en `/:slug`. "Cerrar sesión" desde el menú lleva a `/login` con el panel cerrado.
- `prefers-reduced-motion`: el panel y el botón del menú no tienen animación ni transición.
- ADM-058: con dos turnos seleccionados y el menú abierto, `Esc` cierra solo el menú (también con el foco en la nota); el segundo cancela la selección y el tercero sale del modo. Con el menú abierto en el modo sin selección, `Esc` cierra solo el menú.
- Consola sin errores ni avisos (solo avisos informativos de formulario).

Observación: a 768 px exactos, el dueño con nombre de usuario largo (recortado a 160 px) deja al nombre del negocio 26 px y se lee "C.."; a 820 px tiene 78 px, a 900 px 158 px y a 1024 px 266 px. La barra en línea mide 650 px. No hay desborde ni segunda línea. No se corrigió.

Sin verificar: Safari de iOS, Chrome de Android y `pointerdown` táctil real (G5), Firefox, lector de pantalla real.

### Corrección de la observación a 768 px, 2026-12-21

`Navbar.tsx`: el nombre del usuario en la barra en línea pasa de `max-w-40` a `max-w-20 lg:max-w-40` (corrección del orquestador). `npm.cmd run lint` sin errores y build correcto. Medido con rol dueño, nombre de usuario largo y negocio de 150 caracteres (ancho visible del nombre del negocio): 768 px, 106 px (antes 26; se lee "Complej..."); 820 px, 158 px (antes 78); 900 px, 238 px (antes 158); 1024 px, 266 px (sin cambio). En los cuatro anchos hay una sola línea (barra de 65 px de alto) y `scrollWidth` igual a `innerWidth`. Por debajo de `lg` el nombre del usuario queda recortado a 80 px ("Maximil..."). Datos `b16c4000-` borrados al terminar.

## Tramo T4 (fase 5, tareas 5.1 a 5.7 y 5.9, más 4.11), 2026-12-21

Modo: estándar (frontend sin runner de pruebas). Sin commits del agente. T2b quedó commiteado por el usuario en `57f20f2` (4.11).

### Tareas

Hechas: 4.11, 5.1 a 5.7 y 5.9. No hechas por diseño: 5.8 (guion G3, orquestador) y 5.10 (usuario).

### Evidencia de la unidad de trabajo

| Evidencia | Resultado |
|---|---|
| Comprobación específica | `npm.cmd run lint`: sin errores. `npm.cmd run build` sin `VITE_API_URL`: correcto (`tsc -b` y Vite, 1929 módulos) |
| Comprobación de las utilidades | Guion temporal fuera del repositorio con `tsx` sobre `datosNegocio.ts`: avisos (sin cambio, vacía, alias, tope, reactivación) y reparto de errores (400, 409, 500, sin respuesta) como se esperaba |
| Verificación en ejecución | N/A en esta tanda: el guion G3 (5.8) lo ejecuta el orquestador; ninguna conducta se observó en el navegador |
| Límite de reversa | `SeccionDatosNegocio.tsx`, `datosNegocio.ts`, `editarNegocioDelDueno`, `CambiosDeNegocio`, el montaje en `AdminDashboard.tsx` y el bloque nuevo de `actualizarNegocioDelDueno`. Sin datos ni backend |

### Archivos y líneas (altas + bajas): 328

- Nuevos: `frontend/src/components/SeccionDatosNegocio.tsx` (221), `frontend/src/utils/datosNegocio.ts` (66).
- Modificados: `api/negocios.ts` (14), `context/NegocioContext.tsx` (15), `pages/AdminDashboard.tsx` (6), `types/index.ts` (6).
- Bajo las 400 líneas; no se necesita corte.

### Observaciones de T2a resueltas

- El cuerpo y no la respuesta: `editarNegocioDelDueno` devuelve el cuerpo, como las otras dos consultas.
- Último visitado: `actualizarNegocioDelDueno` actualiza slug y verificación (memoria y `localStorage`) cuando el recordado es el slug nuevo o una de las direcciones anteriores propias; un recordado de otro negocio no se toca.
- Reintento: el botón "Reintentar" de la sección llama a `recargarNegocioDelDueno`.

### Desvíos y detalles respecto del diseño

- El reparto de los errores (`erroresDeGuardado`) vive en `datosNegocio.ts` junto a los avisos.
- Un 400 sin `errors` de `nombre` o `slug` se muestra como mensaje general con `mensajeDeError`.
- Editar cualquier campo limpia los errores y la confirmación anteriores.

### Sin verificar

- 5.8 (guion G3): todos los escenarios de ADM-010, ADM-055, NEG-031 y NEG-033 en el navegador, incluida la actualización de la barra, el título y el último visitado al guardar.

## Guion G3 (tarea 5.8), 2026-12-21

Resultado: pasa, sin defectos. Actualiza el "Sin verificar" de T4 respecto de 5.8. Chromium (chrome-devtools, contexto aislado), `vite preview` en 4174 (build fuera de `dist`) con el código de T4 sin commitear, backend en 3101 contra `reservas_prueba`; datos propios `b16c4000-` (negocios `g16-norte` y `g16-sur`), borrados al terminar.

- "Datos del negocio" solo en "Canchas", encima de "Política de cobro"; sin cambios, "Guardar" deshabilitado y sin avisos; solo cambio de nombre, sin aviso de dirección.
- Cambio de nombre (recortado): barra y título actualizados sin recargar. Cambio de dirección: `ultimoNegocio` pasa a la nueva sin recargar.
- Avisos de alias, reactivación y tope (con 5 direcciones: "/g16-d1 dejará de funcionar"; al reactivar, sin aviso de tope).
- 400 (nombre de 1 carácter, "Cancha Norte", dirección vacía) y 409 (slug vivo y dirección anterior ajena): error junto al campo con `role="alert"`, lo escrito conservado, barra y base sin cambios.
- Backend detenido: "No se pudieron guardar los datos del negocio." con lo escrito conservado. Al recargar así, la sección muestra "No se pudieron cargar los datos del negocio." y "Reintentar" (la barra muestra la marca); con el backend de nuevo, "Reintentar" carga los datos.
- `/g16-norte` redirige a la vigente con `replace` ("Atrás" vuelve a `/admin`); volver a la dirección anterior funciona; tras el sexto cambio `/g16-d1` da "Negocio no encontrado" y `/g16-d2` redirige.
- 320 px, dirección de 40 caracteres y nombre de 138: sin desplazamiento horizontal ni desbordes en la sección, controles de 44 px, barra en una línea, antes y después de guardar.
- Cerrar sesión desde el menú: barra, título, enlace y `ultimoNegocio` con los valores nuevos, también tras recargar.
- Consola: solo los 400, 404 y 409 provocados, los errores de red del backend detenido y avisos informativos de formulario.

Sin verificar: un 500 real con `detail` del servidor (solo se probó la caída de red), Firefox, lector de pantalla real y teléfono real.

## Tramo T3 (fase 6, tareas 6.1 a 6.5 y 6.8, más 5.10), 2026-12-21

Modo: estándar (frontend sin runner de pruebas). Sin commits del agente. T4 quedó commiteado por el usuario en `f82b8ae` (5.10).

### Tareas

Hechas: 5.10, 6.1 a 6.5 y 6.8. No hechas por diseño: 6.6 y 6.7 (datos y guion G4, orquestador) y 6.9 (usuario). 0.8 queda SIN VERIFICAR y sin marcar (`showPicker()` en un teléfono y emisión de `""` al borrar el campo en Safari); respaldo G4 y G5.

### Evidencia de la unidad de trabajo

| Evidencia | Resultado |
|---|---|
| Comprobación específica | `npm.cmd run lint`: sin errores. `npm.cmd run build` sin `VITE_API_URL`: correcto (`tsc -b` y Vite, 1930 módulos) |
| Comprobación de la utilidad | Guion temporal fuera del repositorio con `tsx` sobre `filtroMisReservas.ts`: los cinco filtros, solos y combinados con un día, y los tres mensajes dieron lo esperado (incluidos la vencida en "Canceladas", la `CASH` fuera de "Con pago en línea" y el turno de las 23:00 en su día) |
| Verificación en ejecución | N/A en esta tanda: el guion G4 (6.7) lo ejecuta el orquestador; ninguna conducta se observó en el navegador |
| Límite de reversa | `utils/filtroMisReservas.ts`, `permitirVacio` de `CampoFecha.tsx` y `pages/MyBookingsPage.tsx`. Sin datos ni backend |

### Archivos y líneas (altas + bajas): 191

- Nuevo: `frontend/src/utils/filtroMisReservas.ts` (99).
- Modificados: `frontend/src/pages/MyBookingsPage.tsx` (85: 78 altas, 7 bajas), `frontend/src/components/CampoFecha.tsx` (7: 5 altas, 2 bajas).
- Bajo las 400 líneas; no se necesita corte.

### Desvíos y detalles respecto del diseño

- Sin desvíos del diseño. El mensaje sin resultados va dentro del contenedor de la lista y la marca de "sin reservas" se condiciona a `!cargaFallida`, para no reindentar las tarjetas.
- El campo de día recibe `min-h-11` (44 px) y `min-w-44` por la propiedad `className` ya existente; no tiene rótulo visible, solo el nombre accesible "Filtrar por día".
- Al pulsar "Quitar fecha" el botón desaparece y el foco no se mueve a otro control (ni el diseño ni la spec lo piden).

### Sin verificar

- 6.7 (guion G4): todos los escenarios de RES-021 y RES-046 a RES-048 en el navegador.
- 0.8 y G5: `showPicker()`, aspecto del campo de fecha vacío en Safari de iOS y emisión de `""` al borrarlo.

## Guion G4 (tareas 6.6 y 6.7), 2026-12-21

Resultado: pasa, sin defectos. Actualiza el "Sin verificar" de T3 respecto de 6.7. Chromium (chrome-devtools, es-ES, zona America/Buenos_Aires), `vite preview` en 4174 con el código de T3 sin commitear (compilado fuera de `dist`), backend en 3101 contra `reservas_prueba`. Datos propios `b16c4000-` (negocio, cancha, tres jugadores y nueve reservas), borrados al terminar; sin reset ni semilla. `frontend/dist` quedó compilado sin `VITE_API_URL`.

- Cinco opciones, "Todas" al abrir, y cada filtro con las reservas esperadas ("Jugada" en Confirmadas, vencida fuera de Pendientes y dentro de Canceladas, `CASH` fuera de "Con pago en línea", superposición con Confirmadas).
- Día solo y combinado con los cinco estados; el turno de las 23:00 del 15 aparece el 15 y no el 16.
- "Quitar fecha" conserva el estado; fecha vaciada restablece todos los días.
- Borrado de un solo segmento (día, mes y año) con teclas reales: el campo conserva los otros dos, el filtro de día se quita mientras está incompleto (sin botón "Quitar fecha", lista completa según el estado, también tras cambiar de filtro) y vuelve al completarlo. Sin estado inconsistente.
- Mensajes de RES-048: los tres, "Con pago en línea" sin resultados, sin reservas (sin filtros) y error de carga con el backend detenido (solo "No se pudieron cargar tus reservas.").
- Cancelar con "Pendientes" activo (`PATCH` 200): sale de Pendientes con su mensaje y aparece en Canceladas.
- Recargar vuelve a "Todas" sin fecha; nada del filtro en la URL ni en `localStorage`; ningún pedido al cambiar filtros o día.
- 320 y 375 px (`emulate`): sin desplazamiento horizontal ni desbordes; filtros, campo, calendario y "Quitar fecha" de 44 px de alto.
- Teclado: `Tab`, `Enter` y `Espacio` en los filtros con anillo de foco visible; fecha tipeada, "Abrir calendario" y "Quitar fecha" alcanzables.

Observaciones (no son defectos de la spec): al tipear el año se aplican los años intermedios (0002, 0020, 0203) y se ve "No hay reservas para el 16/01/0002." hasta completarlo; al pulsar "Quitar fecha" el foco pasa al `body`; los botones "Cancelar" de las tarjetas (anteriores a T3, sin cambios) miden 34 px de alto.

Sin verificar: `showPicker()` y el selector táctil, el campo vacío y su borrado en Safari de iOS (0.8, G5), una zona horaria del navegador que cambie de día, el botón "Pagar", Firefox, lector de pantalla y teléfono real.

## Fase 7: verificación final (tareas 7.1, 7.5, 7.3 y 7.4), 2026-12-21

Sobre `4737431`, árbol limpio al empezar. Sin cambios de código ni de specs. Sin defectos.

### 7.1 Comprobaciones completas

| Comprobación | Resultado |
|---|---|
| `zod` | 4.6.7 (no se corrió `npm ci`) |
| `tsc --noEmit` | sin errores |
| Control de clasificación (`unit`, sin base) | 1510 de 1510, 61 archivos |
| `migrate deploy` y semilla (`reservas_prueba`) | sin migraciones pendientes; semilla correcta |
| `npm test` con `DATABASE_URL_PRUEBA` | 2154 de 2154, 95 archivos, sin omitidas |
| Frontend: lint y build sin `VITE_API_URL` | correctos (1930 módulos) |

### 7.5 Fuera de alcance

Correcto. `git diff --stat c27cf2e..HEAD` sin `openspec/` ni `docs/`: 35 archivos, 2588 altas y 128 bajas.

- Backend: la migración `20261218120000_direcciones_anteriores`, `schema.prisma`, `admin.routes.ts`, `negocios/` (`direcciones.ts`, `negocio.controller.ts`, `negocio.dto.ts`, `negocio.service.ts`) y 8 archivos de pruebas.
- Frontend: `index.html`, `App.tsx`, `api/negocios.ts`, `components/` (`CampoFecha`, `Navbar`, `RaizDelSitio`, `SeccionDatosNegocio`), `context/` (`NegocioContext`, `negocioContextDef`, `useNegocio`), `pages/` (`AdminDashboard`, `BookingsPage`, `MyBookingsPage`, `ReservaInvitadoPage`), `types/index.ts` y `utils/` (`datosNegocio`, `filtroMisReservas`, `negocioActual`, `opcionesNavegacion`, `ultimoNegocio`).

### 7.3 Regresión (chrome-devtools)

Chromium, `vite preview` en 4174 (compilado fuera de `dist`), backend en 3101 contra `reservas_prueba`. Datos propios `b16c4000-` (negocio con nombre de 150 caracteres, dueño, jugador, 13 canchas, una de 90 minutos, reservas en varios estados y bloqueos sueltos, en serie e iniciado).

- Grilla a 1400 px y a 375 px: filas de 113 px, tarjetas de 96 px, columnas de 200 px, encabezado y horario fijos en los dos ejes, sin desplazamiento horizontal de la página, barra de 65 px con el nombre recortado.
- Detalle de la reserva: diálogo modal, foco en "Cerrar", `Esc` y retorno del foco (1400 px); registrar el cobro en efectivo actualiza el chip a "Pagada".
- Modo "Bloquear turnos": clic y clic, Shift+clic, teclado (`Enter`, `Tab`, `Enter`, con anuncio de la cantidad), arrastre de 3x3, misma celda dos veces (1), tarjetas y bloqueos inertes dentro del modo, cambio de fecha descarta el modo, turnos pasados no seleccionables, primer `Esc` cancela la selección y el segundo sale del modo con el foco en el botón.
- Desplazamiento automático en los dos ejes y corte al alejarse del borde y al cancelar.
- Barra con nota y "Cada semana" por 2 veces: "Se bloquearon 18 turnos."; detalle del bloqueo con foco y `Esc`; "Liberar turno" (1) y "esta y las siguientes" (2); un bloqueo iniciado no ofrece liberar.
- Táctil emulado a 375 px: `touch-action` `none` en las celdas libres del modo y `auto` en el horario y el contenedor; barra dentro de la pantalla.
- ADM-058 a 375 px con 3 turnos seleccionados y el menú abierto: el primer `Esc` cierra solo el menú y devuelve el foco al botón; el segundo cancela la selección.
- Consola sin errores ni avisos.

Límites: el desplazamiento automático se probó con eventos de puntero sintéticos y `setPointerCapture` anulado (con eventos sintéticos la captura se pierde al primer desplazamiento); el arrastre normal sí se hizo con la herramienta del navegador. No se repitieron: la confirmación de "Cancelar turno", "Marcar como jugado", "Reintentar" de la vista previa, los 400 por topes, la escala de grises, el contraste medido ni el aviso "No hay turnos libres en la selección.". Sin verificar: gesto táctil real y teléfono (7.2), Firefox y lector de pantalla real.

### 7.4 Limpieza

Datos `b16c4000-` borrados y semilla recargada (1 negocio, 3 usuarios, 3 canchas, 0 reservas); `frontend/dist` compilado sin `VITE_API_URL`; procesos propios detenidos; puertos 3100 a 3103, 4173 a 4178 y 5174 libres. El backend en 3000 y el `vite` en 5173 del usuario no se tocaron. No hay base temporal de 1.11.

Siguen abiertas: 7.2, 7.6, 7.7 y 7.8.

## Guion G5 (tarea 7.2), 2026-12-21

Resultado: pasa. Actualiza el "Siguen abiertas" de la sección anterior respecto de 7.2, 7.6 y 7.7, y los "Sin verificar" de G5 en las secciones de T2b, T3 y G2 a G4. Ejecutado por el usuario en su iPhone (Chrome en iOS, identificado por captura), Wi-Fi local 192.168.1.37, `vite dev --host` en 5174, backend en 3101 contra `reservas_prueba`. Datos de prueba borrados, semilla recargada y puertos 3101 y 5174 libres.

Verificado por el usuario:

- El alias redirige a la dirección vigente, antes y después de cambiarla.
- Barra en una línea con un nombre largo, sin desplazamiento horizontal.
- Menú táctil: abre, cierra al tocar afuera y con el botón, cierra al elegir una opción y al "Cerrar sesión"; opciones del dueño.
- 409 "Esa dirección ya está en uso." conservando lo escrito; aviso de cambio de dirección; nombre nuevo en la barra sin recargar.
- Filtros de "Mis reservas" (con pago en línea, día, "Quitar fecha"); el campo de fecha abre el calendario nativo.
- Arrastre del modo "Bloquear turnos" con desplazamiento automático real (cubre el límite de 7.3, probado allí con eventos sintéticos).

Observaciones (no son defectos):

- Desplazar la página con el menú abierto lo cierra (`pointerdown` afuera, D18).
- Tocar fuera del menú sobre "Bloquear turnos" solo cierra el menú y no activa el botón: el riesgo de D18 no se observó. No se pudo probar sobre un turno de la grilla porque quedaba más abajo.
- El botón "Restablecer" del calendario de iOS no limpia el filtro; "Quitar fecha" sí. La causa NO está verificada.

Sin verificar: toque fuera del menú sobre un turno de la grilla, Chrome de Android, Safari de iOS como navegador, `showPicker()` en otros móviles (tampoco se distinguió si en este iPhone lo abre `showPicker()` o el toque nativo), la emisión de `""` al borrar el campo en iOS, Firefox y lector de pantalla real. Sobre el aspecto del campo de fecha vacío en iOS no se reportaron observaciones: no cuenta como verificado.

Tareas 0.7 y 0.8: cerradas según este guion, con esos límites. Tarea 6.9: hecha con `4737431`.

## Estado de los guiones G1 a G5 (tarea 7.7)

| Guion | Resultado | Fecha | Entorno | Sin verificar o límites |
|---|---|---|---|---|
| G1 (contexto, nombre, destino, título) | pasa, sin defectos | 2026-12-21 | Chromium, `vite preview` 4174, backend 3101, `reservas_prueba` | recordado con error de red, parpadeo del nombre durante la carga, Firefox |
| G2 (menú) | pasa; la observación a 768 px se corrigió y se midió de nuevo | 2026-12-21 | Chromium con `emulate`, mismo entorno | Safari de iOS y Android (parcial con G5), Firefox, lector de pantalla |
| G3 (datos del negocio) | pasa, sin defectos | 2026-12-21 | Chromium en contexto aislado, mismo entorno | 500 real con `detail` del servidor, Firefox, lector de pantalla |
| G4 (filtros de "Mis reservas") | pasa, sin defectos, con observaciones | 2026-12-21 | Chromium, es-ES, America/Buenos_Aires, mismo entorno | zona horaria que cambie de día, botón "Pagar", Firefox, lector de pantalla |
| G5 (teléfono real) | pasa, con observaciones | 2026-12-21 | iPhone, Chrome en iOS, `vite dev` 5174, backend 3101 | ver la sección de G5 |

## Criterios de éxito (tarea 7.6)

Las casillas de `proposal.md` no se tocan (se marcan al archivar). Resultado: 13 cumplidos con las salvedades indicadas (el 12 quedó completo en la fase 8).

| N.º | Criterio | Resultado | Evidencia | Salvedades |
|---|---|---|---|---|
| 1 | Nombre en `/:slug` y en el título, cualquier rol | cumplido | G1 (3.13), G3 (5.8) | Firefox |
| 2 | Último visitado o marca; dueño y `SUPER_ADMIN` | cumplido | G1 | recordado con error de red |
| 3 | "Turnos Disponibles" y `/` | cumplido | G1 | Firefox |
| 4 | Menú por debajo de 768 px, teclado, anchos y 44 px | cumplido | G2 (4.9), corrección a 768 px, G5 | anchos y teclado solo en Chromium; lector de pantalla |
| 5 | `Esc` del menú con el modo "Bloquear turnos" | cumplido | G2, regresión 7.3 | se probó con teclado en Chromium |
| 6 | `PATCH /admin/negocio` | cumplido | pruebas 2.4, ejecución real 2.13 (25 de 25), suite 7.1 | ninguna |
| 7 | Alias y redirección con `replace` | cumplido | prueba 1.5, ejecución 1.11, G1, G3, G5 | en G5 no se observó el historial |
| 8 | Reactivación, tope de 5 y alias de un inactivo | cumplido | pruebas 1.5 y 2.8, ejecución 2.13, G3 | ninguna |
| 9 | Alta con alias ajeno y concurrencia | cumplido | pruebas 1.7 y 2.10, mutación 2.11 | sin el bloqueo solo falla el escenario de dos cambios del mismo negocio |
| 10 | Sección "Datos del negocio" | cumplido | G3, G5 | 500 con `detail`, lector de pantalla |
| 11 | Filtros de "Mis reservas" | cumplido | G4 (6.7), G5 | en iOS "Restablecer" del calendario no limpia el filtro ("Quitar fecha" sí); causa sin verificar |
| 12 | Migración con `migrate deploy` en `reservas_prueba` y en la CI, reversa documentada | cumplido | 1.3, 1.11 y 7.1 en `reservas_prueba`; CI en verde en `4737431` (7.8); reversa en la cabecera de `migration.sql` y en `docs/operacion/despliegue.md` (8.4) | la reversa no se ejecutó |
| 13 | `tsc`, pruebas, lint, build y guiones G1 a G5 | cumplido | 7.1 (sobre `4737431`: 1510 de 1510 y 2154 de 2154) y G1 a G5 | es local; la CI se cuenta en el criterio 12 |

Sin verificar en general: Firefox, lector de pantalla real, `showPicker()` en otros móviles, y con Context7 el `some` dentro de `OR` y el `meta.target` de `P2002` en Prisma 5.22 (0.4; los respaldan las pruebas), y que `useLocation().key` cambie al navegar a la misma ruta (0.6; G1 y G2 sin defectos). La tarea 0.5 sigue sin marcar.

Siguen abiertas: 7.8 (usuario), 1.15 (usuario), 0.5 y la fase 8.

## Fase 8: documentación (tareas 8.1 a 8.4), 2026-12-21

Modo: solo documentación, sobre `74dab0c` (TDD no aplica). Sin cambios de código, specs ni migraciones. Sin commits. Cada afirmación se contrastó con el esquema, la migración, el backend y el frontend.

Quedan abiertas: 1.15 (usuario), 0.5, 8.5 (usuario) y la fase 9. La lista "Siguen abiertas" de la fase 7 es anterior a esta sección.

### Archivos

| Archivo | Cambio |
|---|---|
| `docs/producto/glosario.md` | 6 filas nuevas; "Negocio" y "Slug" ajustadas |
| `.claude/skills/dominio-reservas/SKILL.md` | datos y dirección del negocio, filtro de "Mis reservas", clave `(5, 0)` y mapa de módulos |
| `.claude/skills/prisma-migraciones/SKILL.md` | migración `20261218120000_direcciones_anteriores` y aviso de `--create-only` |
| `docs/arquitectura/adr/0002-multi-tenant.md` | raíz `/` y direcciones anteriores |
| `docs/arquitectura/vision-general.md` | rutas del frontend y prefijos `/admin` y `/negocios/:slug` |
| `docs/operacion/despliegue.md` | reversa manual de la migración |

### Evidencia de la unidad

| Evidencia | Valor |
|---|---|
| Prueba enfocada | N/A: no cambia código |
| Verificación en ejecución | N/A: solo documentación; el SQL de la reversa no se ejecutó |
| Límite de reversa | los 6 archivos de la tabla, más `tasks.md` y este archivo |

### Fuera del alcance de la fase (no corregido)

- `docs/producto/vision.md` sigue listando la marca del negocio en la página pública como objetivo.
- `docs/arquitectura/vision-general.md` y el "Estado actual" del ADR 0002 tienen desfases anteriores a este cambio (rutas de reserva, el "Flujo de reserva y pago" y el archivo pendiente de `multi-tenant-negocios`).
