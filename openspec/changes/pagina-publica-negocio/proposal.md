# Propuesta: pagina-publica-negocio

Cambio N.º 16 de la hoja de ruta, posterior a `bloqueo-de-turnos` (N.º 15, archivado el 2026-12-18). Base: `desarrollo` en `c27cf2e`. Fuente: `exploration.md` de este cambio (2026-12-18; Engram `sdd/pagina-publica-negocio/explore`, #261), con las rutas y líneas verificadas allí, y las cuatro decisiones de producto del usuario del 2026-12-18 sobre las brechas B1, B2, B3 y B5 de la exploración.

## Intención

Hoy el sistema es multi-tenant por dentro, pero por fuera todos los negocios se ven iguales y el dueño no controla su identidad:

- **El negocio no aparece en la navegación.** `Navbar.tsx:34` muestra "ReservaCanchas" fijo. Solo `BookingsPage.tsx:178-185` pide `GET /negocios/:slug`, y usa únicamente `politicaCobro`: descarta `nombre` y `slug`. No hay contexto ni hook del negocio, y la `Navbar` está fuera de `<Routes>` (`App.tsx:18`), así que no puede leer `:slug`.
- **"Turnos Disponibles" lleva siempre al negocio `principal`.** El logo y el enlace van a `/` (`Navbar.tsx:30` y `:40`), que redirige a `/principal` fijo (`App.tsx:21`). Con otro negocio, el jugador cae en un negocio ajeno o en "Negocio no encontrado".
- **El dueño no puede cambiar el nombre ni la dirección de su negocio.** No existe ninguna operación de edición (`negocio.service.ts` solo tiene `resolverPorSlug` y `crearConDueno`), ni un `GET /admin/negocio`: el dueño ni siquiera puede consultar su nombre y su slug, porque el `user` del login no trae el negocio (`auth.service.ts:35`, `sesion.service.ts:266`). La prohibición es solo de spec: NEG-007 (`openspec/specs/negocios/spec.md:155` y el escenario de las líneas 200-203) y NEG-008 (línea 207).
- **En el celular la barra no es un menú.** La `Navbar` envuelve sus enlaces en varias líneas (`flex-wrap`, `Navbar.tsx:27`); no hay ningún menú desplegable en el repositorio.
- **"Mis reservas" no se puede filtrar.** `MyBookingsPage.tsx:56` hace un único `GET /bookings/my-bookings` y muestra todo, de todos los negocios, sin filtro por estado ni por día.

Por qué ahora: es el primer pedido del 2026-12-18 y toca la misma barra de navegación que el resto de las mejoras de interfaz; el N.º 17 (temas) va después para migrar a tokens también los componentes nuevos de este cambio.

Éxito: cada pantalla muestra el nombre del negocio que corresponde (el de la página, el del dueño o el último visitado) o la marca de la plataforma; en el celular la barra muestra el nombre y un botón que abre un menú accesible con las opciones de cada rol; "Turnos Disponibles" lleva al negocio correcto; el dueño cambia el nombre y la dirección de su negocio y los enlaces anteriores siguen llevando a la nueva; el jugador filtra "Mis reservas" por estado, por "Con pago en línea" y por día.

## Decisiones del usuario (firmes, no se reabren)

| N.º | Punto | Resolución | Motivo |
|---|---|---|---|
| 1 | Qué edita el dueño (B1) | **Nombre y slug.** El slug anterior queda como **alias** que redirige: tabla de direcciones anteriores; el resolutor busca también en los alias; la respuesta por un alias trae el slug vigente y el frontend navega con `replace`. El 404 genérico de NEG-005 se mantiene. El slug nuevo no puede ser un slug vivo ni el alias de **otro** negocio; unicidad garantizada en la base y `P2002` traducido a 409 (patrón de `negocio.service.ts:60-72`). | Cubre el pedido de cambiar la dirección sin romper los enlaces ya compartidos. El slug no se usa dentro del backend (webhook, OAuth, retornos de pago y links del invitado van por id o token; exploración, sección "Backend de negocios"), así que cambiarlo solo afecta a las URL `/<slug>`. |
| 2 | Qué es "Pagadas" en "Mis reservas" (B3) | **"Con pago en línea"**: reservas `CONFIRMED` o `COMPLETED` con `depositAmount !== null`, calculado en el cliente con los datos que ya llegan (`vistaJugador.ts:39` y `:58`). El rótulo es "Con pago en línea"; no promete "pagada" cuando puede faltar el saldo ni cuenta el cobro en el lugar. La lista blanca de RES-001 no cambia. | La vista del jugador no expone pagos ni `medioCobroLugar` (PAG-032); "totalmente pagada" exigiría un campo derivado en el servidor y tocar RES-001. |
| 3 | Menú por rol (B5) | Menú desplegable por debajo de `md` (768 px). La barra del celular muestra el nombre del negocio y el botón del menú. **Sin sesión:** Turnos Disponibles, Crear cuenta, Iniciar Sesión. **JUGADOR:** Turnos Disponibles, Mis Reservas, su nombre y Cerrar sesión. **DUENO:** lo del jugador más Panel Canchero. **SUPER_ADMIN:** marca de la plataforma, Turnos Disponibles y Cerrar sesión (sin Mis Reservas). | El SUPER_ADMIN no pertenece a ningún negocio ni reserva (NEG-009); el resto replica lo que ya ofrece cada rol (`Navbar.tsx:39-97`). |
| 4 | Navbar sin negocio propio (B2): login, registro, Mis Reservas y super admin | Muestra el **último negocio visitado** (recordado en el navegador) y, si no hay ninguno, la marca "ReservaCanchas". El dueño ve siempre el nombre de su negocio; el SUPER_ADMIN, la marca de la plataforma. "Turnos Disponibles" lleva al último negocio visitado (o al del dueño) y **no** a `/principal` fijo (`App.tsx:21`, `Navbar.tsx:39`). | `/mis-reservas` es multinegocio y login y registro no tienen negocio (exploración, tabla "Cómo llega el negocio al frontend"). |

## Supuestos a confirmar

Rigen esta propuesta mientras el usuario no diga lo contrario; cada uno indica su alternativa.

| Letra | Supuesto | Alternativa |
|---|---|---|
| (a) | **Filtro de "Mis reservas" en el cliente**, con una función pura en `frontend/src/utils/` (nombre a fijar en el diseño). El servidor ya devuelve todo sin paginar (`booking.service.ts:206-212`); RES-010 no cambia. | Filtro en el servidor con parámetros en `GET /bookings/my-bookings`: modifica RES-010, suma pruebas con base y solo conviene si se pagina. |
| (b) | **Filtros de estado, selección única:** "Todas" (por defecto), "Confirmadas" (`CONFIRMED` y `COMPLETED`), "Pendientes" (`PENDING`), "Canceladas" (`CANCELLED` y `EXPIRED`) y "Con pago en línea" (decisión 2). Cada tarjeta conserva su rótulo de estado propio ("Jugada", "Vencida", etc.), así que agrupar no oculta información. Motivo: para el jugador, una reserva jugada sigue siendo una reserva confirmada, y una vencida es una reserva que no se concretó, igual que una cancelada; así no se agregan filtros que el usuario no pidió. "Con pago en línea" se superpone con "Confirmadas" a propósito: no es un estado sino un criterio de cobro. | Un filtro "Jugadas" aparte para `COMPLETED` y "Vencidas" aparte para `EXPIRED` (siete opciones, más ruido en el celular); o filtros de estado combinables entre sí (selección múltiple). |
| (c) | **Filtro de día opcional y combinable** con el de estado (Y lógico): `CampoFecha` vacío por defecto (sin filtro de día) y un botón para quitar la fecha. El día de una reserva es `startTime.slice(0, 10)` (hora del negocio rotulada UTC; AGENTS.md), sin conversión. Mensaje vacío propio cuando la combinación no tiene resultados. El filtro vive en el estado de la página (no se guarda en la URL ni en el navegador). | Guardar el filtro en la URL (`?estado=&dia=`) para compartirlo o conservarlo al recargar. |
| (d) | **Tope de 5 direcciones anteriores por negocio.** Al cambiar el slug por sexta vez se descarta el alias más antiguo, que deja de resolver (404 genérico) y queda libre para otros negocios; la sección de edición avisa antes de confirmar cuál dirección dejará de funcionar. Motivo: sin tope, un dueño podría acaparar direcciones cambiando el slug en ciclo (cada alias bloquea ese slug para todos), y 5 cubre con holgura los cambios legítimos (errores de tipeo, cambio de marca) en la vida de un negocio; es el mismo orden de magnitud que el máximo de 5 `state` de OAuth por negocio. Volver a un slug propio anterior lo reactiva: deja de ser alias y no cuenta para el tope. | Rechazar el sexto cambio con 409 (el dueño queda sin poder cambiar el slug y nadie puede liberarlo, porque el SUPER_ADMIN no edita, NEG-008); o un tope por tiempo (un cambio cada N días). |
| (e) | **Política del alias:** queda vivo para siempre salvo que el dueño vuelva a ese slug o se descarte por el tope (d). El alias de un negocio inactivo no resuelve (mismo 404 que NEG-005) y sigue reservado (no lo puede tomar otro negocio). El alta de un negocio por SUPER_ADMIN (NEG-007) también rechaza con 409 un slug que sea alias de otro negocio. | Liberar los alias de un negocio inactivo (permitiría suplantar enlaces viejos de ese negocio). |
| (f) | **Edición parcial:** `PATCH /admin/negocio` recibe `nombre`, `slug` o ambos (al menos uno), con las mismas reglas del alta (nombre recortado de 2 a 150 caracteres; slug según NEG-002 y NEG-003). El mismo slug vigente no crea alias. 400 con la lista `errors` ante datos inválidos; 409 con un mensaje único ("Esa dirección ya está en uso.") tanto para un slug vivo como para un alias de otro negocio, sin revelar cuál. `GET /admin/negocio` devuelve `nombre` y `slug` (y, si el diseño lo pide, las direcciones anteriores vigentes). | Dos endpoints separados para nombre y para slug. |
| (g) | **Sección "Datos del negocio" en la pestaña "Canchas"**, encima de "Política de cobro" (mismo patrón que `SeccionPoliticaCobro`, `AdminDashboard.tsx:1231-1234`), con los campos nombre y dirección, vista previa de la URL, aviso antes de confirmar un cambio de dirección ("La dirección anterior /<slug> seguirá funcionando y llevará a la nueva") y, si corresponde, el aviso del tope (d); muestra los errores por campo del 400 y el mensaje del 409; al guardar, la `Navbar` se actualiza sin recargar. | Pestaña nueva "Mi negocio": separa mejor los temas, pero suma una pestaña a una barra que ya se desborda a 500 px sin indicador (pendiente del N.º 12) y modifica más ADM-010. |
| (h) | **Nombre del negocio también en el `<title>` del documento**: "<Nombre> · Reservas" donde la `Navbar` muestra un negocio y "ReservaCanchas" en los demás casos (hoy `frontend/index.html:7` dice `sports-booking-client`). | Dejar el título fijo con la marca. |
| (i) | **Qué negocio manda en cada pantalla:** en `/:slug` manda el negocio de la página para todos los roles (también el dueño y el SUPER_ADMIN); en `/reserva/:codigo` el negocio de la reserva (`vista.negocio.slug`, `types/index.ts:304`, con el nombre pedido a `GET /negocios/:slug`); en `/admin` el del dueño; en login, registro, `/mis-reservas` y pantallas sin negocio, la decisión 4. Visitar `/:slug` o `/reserva/:codigo` actualiza el último negocio visitado. Se guarda el slug y, al leerlo, se vuelve a consultar `GET /negocios/:slug` (que por un alias devuelve el slug y el nombre vigentes); si responde 404, se olvida y se muestra la marca. | Que el dueño vea su negocio incluso en la página de otro negocio (confunde al leer la grilla ajena). |
| (j) | **"Turnos Disponibles" sin negocio recordado:** `/` sigue redirigiendo a `/principal` (negocio de la semilla, NEG-011) solo como último recurso, cuando no hay negocio recordado ni sesión de dueño. | Una página `/` con la marca y un mensaje "Ingrese la dirección de su complejo" (sin directorio público de negocios, que no existe). Esta brecha queda abierta para el usuario. |

## Alcance

### Dentro del alcance

- **Tabla de direcciones anteriores** (nombre a fijar en el diseño; por ejemplo `negocio_slugs_anteriores`): `slug` único en la tabla, `negocio_id` con FK, instante de creación e índice por negocio. Migración aditiva, sin reescribir datos.
- **Resolutor con alias**: `resolverPorSlug` (`negocio.service.ts`) y `crearResolverNegocio` (`core/middlewares/negocio.ts:43-68`) buscan por slug vigente y, si no hay, por alias de un negocio activo; el negocio resuelto lleva su slug vigente. Rige para todas las operaciones públicas por slug (consulta, catálogo, disponibilidad y reserva de invitado). Un slug mal formado, reservado, inexistente, de un negocio inactivo o alias de un negocio inactivo responde el mismo 404.
- **`GET /negocios/:slug` por un alias** devuelve el `slug` vigente (el campo ya existe en NEG-006: no cambia la forma de la respuesta).
- **`GET` y `PATCH /admin/negocio`** del dueño (`soloDueno`, negocio del token): consulta y edición del nombre y del slug (supuesto f), con la creación del alias, la reactivación de un alias propio y el tope (d) en una transacción; serialización de los cambios de slug y del alta frente a la carrera entre la tabla de negocios y la de alias (mecanismo en el diseño: por ejemplo `pg_advisory_xact_lock` por slug, como ya se usa para la conexión de Mercado Pago); `P2002` traducido a 409. El alta de NEG-007 rechaza también los alias ajenos (supuesto e).
- **Contexto del negocio en el frontend**: `NegocioProvider` en `App.tsx` (definición y hook en archivos separados por la regla de `react-refresh`, como `AuthContext`) con el negocio actual según la pantalla (supuesto i), el último visitado en `localStorage` y el negocio del dueño (`GET /admin/negocio`).
- **`BookingsPage`**: guarda el `nombre` y el `slug` de `GET /negocios/:slug`, muestra el nombre en la página y, si el slug de la respuesta difiere del de la URL, navega con `replace` al vigente.
- **`Navbar` responsive**: nombre del negocio o marca según la decisión 4 y el supuesto (i); "Turnos Disponibles" al negocio correcto (supuesto j); por encima de `md`, los enlaces en línea como hoy; por debajo, solo el nombre y un botón que abre el menú de la decisión 3. Patrón *disclosure* accesible: botón con `aria-expanded` y `aria-controls` (sin `role="menu"`), foco al primer elemento al abrir, `Esc` cierra y devuelve el foco al botón, cierre al hacer clic o tocar afuera y al elegir una opción, cierre al cambiar de ruta, áreas táctiles de al menos 44 px y animación solo con `motion-safe:`.
- **`/` sin `/principal` fijo** (`App.tsx:21`): redirige al último negocio visitado o al del dueño (supuesto j).
- **`<title>` del documento** con el nombre del negocio (supuesto h).
- **Sección "Datos del negocio" del dueño** (supuesto g).
- **Filtros de "Mis reservas"** (supuestos a, b y c): selector de estado, "Con pago en línea" y día con `CampoFecha`, con su función pura y mensajes vacíos.
- **Specs**: delta specs de `negocios`, `administracion` y `reservas` (ver "Capacidades").
- **Documentos**: glosario (alias o "dirección anterior", "último negocio visitado", "Con pago en línea") y, si corresponde, el skill `dominio-reservas`.

### Fuera del alcance

- **Campo de fecha visible en `BookingsPage.tsx`: ya está hecho** (usa `CampoFecha`, `BookingsPage.tsx:13` y `:410`; cambio `panel-dueno-recaudacion`, tarea 1.6). La hoja de ruta lo repetía por inercia. Solo se reutiliza `CampoFecha` en el filtro nuevo de "Mis reservas".
- Temas y tokens de color (N.º 17): los componentes nuevos usan `slate-*` fijos, como el resto del frontend.
- Filtro "pagadas" o por estado del dueño en "Todas las Reservas" (N.º 18).
- "Totalmente pagada" contando el cobro en el lugar, y cualquier cambio de la lista blanca de RES-001 o de RES-010.
- Edición del negocio por el SUPER_ADMIN y panel de la plataforma (NEG-008 se mantiene; N.º 21). Si el dueño pierde el acceso, nadie puede corregir el nombre (riesgo aceptado).
- Suspender, reactivar o eliminar un negocio, cambiar su dueño, logo, colores u otros datos de marca.
- Directorio o buscador público de negocios.
- Agregar el negocio al `user` del login (`autenticacion` no cambia).
- Perfil de usuario (N.º 20) y recuperación de contraseña (N.º 22).
- Pruebas automáticas del frontend (`calidad-ci`, N.º 23).

## Capacidades

### Capacidades nuevas

Ninguna como dominio nuevo: todo cae en `negocios`, `administracion` y `reservas`. Los requisitos nuevos llevan los próximos IDs libres (hoy NEG-025, ADM-052 y RES-046 en adelante; se confirman en specs).

### Capacidades modificadas

- `negocios`:
  - **Propósito y "Fuera de alcance"** (modificado): la marca del negocio en la navegación y la edición del nombre y del slug dejan de estar fuera de alcance.
  - **NEG-004** (modificado): la unicidad del slug se extiende a las direcciones anteriores (un slug no puede ser a la vez vigente de un negocio y alias de otro, ni alias de dos negocios), también en la base; vale para el alta y para la edición; "Slug repetido" se conserva y se agrega el caso del alias ajeno.
  - **NEG-005** (modificado): un alias de un negocio activo resuelve a ese negocio en todas las operaciones públicas por slug; el alias de un negocio inactivo responde el mismo 404 genérico.
  - **NEG-006** (modificado): la consulta por un alias devuelve el `slug` vigente y el `nombre` actual.
  - **NEG-007** (modificado): se quita "renombrarlo" y "editar sus otros datos" de la prohibición final (el dueño edita nombre y slug por ADM-052); el alta rechaza con 409 un slug que sea alias de otro negocio; se reescribe el escenario "Sin operaciones de plataforma sobre un negocio existente" para que solo hable del SUPER_ADMIN.
  - **NEG-008** (modificado, aclaración): la única operación del SUPER_ADMIN sigue siendo el alta; se agrega un escenario de 403 ante `/api/v1/admin/negocio`.
  - **NEG-025 y siguientes** (nuevos): direcciones anteriores (modelo, alias vivo, reactivación al volver, tope de 5 y descarte del más antiguo, alias reservado aunque el negocio esté inactivo); nombre del negocio en la navegación, en la página y en el `<title>`, con el último negocio visitado y la marca de respaldo; redirección del frontend con `replace` desde un alias; destino de "Turnos Disponibles" y de `/`.
- `administracion`:
  - **ADM-009** (modificado): la `Navbar` muestra el nombre del negocio y, por debajo de `md`, el menú desplegable por rol (decisión 3); "Panel Canchero" sigue solo para `DUENO`, dentro del menú en el celular; escenarios de teclado, `Esc`, clic afuera y cierre al navegar.
  - **ADM-010** (modificado): se actualiza la estructura real del panel (hoy dice "cuatro pestañas"; son cinco: "Estadísticas", "Grilla del Día", "Canchas", "Todas las Reservas" y "Mercado Pago") y se menciona la sección "Datos del negocio" de la pestaña "Canchas".
  - **ADM-052 y siguientes** (nuevos): `GET` y `PATCH /admin/negocio` (respuesta, validación, 400, 409 único, 403 al SUPER_ADMIN y al jugador, aislamiento: solo el negocio del token); sección "Datos del negocio" (campos, vista previa de la URL, aviso del alias y del tope, errores y actualización inmediata de la `Navbar`).
  - **ADM-024** (revisar): "Política de cobro" sigue solo en "Canchas"; solo se ajusta si la sección nueva cambia su ubicación.
- `reservas`:
  - **RES-021** (modificado): `MyBookingsPage` gana los filtros y el mensaje vacío por combinación; lo demás no cambia.
  - **RES-046** (nuevo): filtros de "Mis reservas" (opciones y agrupación del supuesto b, "Con pago en línea" de la decisión 2, día opcional del supuesto c, combinación Y, cálculo en el cliente sin pedidos nuevos).
  - **RES-010 y RES-001**: sin cambios (filtro en el cliente y "Con pago en línea" derivado de campos ya expuestos). Si el usuario elige el filtro en el servidor (alternativa del supuesto a), RES-010 pasa a modificado.
- `autenticacion`, `canchas`, `pagos`: sin cambios.

### Escenarios vigentes que el cambio contradice

- NEG-007, frase final: "NO DEBE haber operaciones para editar sus otros datos, renombrarlo, ...", y el escenario "Sin operaciones de plataforma sobre un negocio existente" (`openspec/specs/negocios/spec.md:200-203`), cuyo "Cuando" incluye "editarlo".
- NEG-008: "Su única operación en este cambio es el alta de NEG-007" sigue siendo cierta para el SUPER_ADMIN, pero conviene aclararla para que no se lea como "nadie edita un negocio".
- ADM-010: "cuatro pestañas" ya está desactualizada respecto del código actual.
- "Slug repetido" de NEG-004 sigue valiendo y se extiende a los alias.

## Enfoque

Enfoque 1 de la exploración: un solo cambio en cuatro tramos.

- **Backend primero, con TDD estricto.** El slug vigente sigue en `Negocio.slug` (no cambia nada de lo que ya lo lee); el alias es una tabla aparte que solo consulta el resolutor y la validación de disponibilidad del slug. Como un `UNIQUE` no cruza tablas, la regla "un slug vive en una sola de las dos tablas" se garantiza con la unicidad de cada tabla más una serialización de los cambios de slug y del alta (mecanismo en el diseño), y la carrera residual termina en `P2002` traducido a 409.
- **Sin 301 en la API.** El `fetch` del frontend no navega con un 301; la respuesta por un alias trae el slug vigente y `BookingsPage` corrige la URL con `navigate(..., { replace: true })`.
- **Un contexto del negocio en el frontend.** La `Navbar` no está dentro de `<Routes>`; las páginas informan su negocio al contexto y la `Navbar` lo lee. La lógica sin DOM (qué negocio mostrar según ruta, rol y recordado; destino de "Turnos Disponibles"; filtro de "Mis reservas") va en utilidades puras de `frontend/src/utils/`, para cubrirlas en `calidad-ci`.
- **Menú sin librerías nuevas.** Patrón *disclosure* propio, con el cierre por `pointerdown` afuera y por `Esc` registrados en manejadores (sin `setState` síncrono en el cuerpo de un `useEffect`, AGENTS.md), y el cierre al cambiar de ruta derivado de la ubicación. El `Esc` del menú tiene prioridad sobre el del modo "Bloquear turnos" (`AdminDashboard.tsx:460-474`), que ya se retira ante un `dialog[open]`.
- **Capas.** Controlador solo HTTP; servicio con Prisma y reglas; DTO con zod reutilizando `slugSchema` y la regla del nombre de `negocio.dto.ts`. Cero `any`.

### Tramos y presupuesto de revisión

Estrategia `ask-on-risk`; un commit por tramo en `desarrollo`, hecho por el usuario, sin PR; presupuesto de ~400 líneas por tramo. En este proyecto las pruebas hacen que los tramos con base pesen de 1,5 a 3 veces lo estimado (bitácora del 2026-12-17 y 2026-12-18).

| Orden | Tramo | Contenido | Líneas estimadas | Riesgo contra 400 |
|---|---|---|---|---|
| 1 | T1 backend | Migración de la tabla de alias; resolutor con alias; `GET /negocios/:slug` con el slug vigente; `GET` y `PATCH /admin/negocio` con alias, reactivación, tope y 409; alta con alias ajenos; pruebas unitarias y con base (`negociosPorSlug`, `slugNegocio`, `resolutorNegocio`, `aislamientoAdmin` y una prueba de migración como `migracionNegocios.test.ts`) | 500-800 (real probable 900-1.500) | Alto: `size:exception` o partición probable (por ejemplo T1a modelo, migración y resolutor; T1b endpoints del dueño). No se decide aquí. |
| 2 | T2 frontend | `NegocioProvider` y su hook, utilidades puras, nombre en `BookingsPage` y redirección desde el alias, `/` sin `/principal` fijo, `<title>`, `Navbar` responsive con el menú accesible por rol | 350-450 | Medio: puede pasar de 400 |
| 3 | T4 frontend | Sección "Datos del negocio" en "Canchas" (formulario, vista previa, avisos, errores 400 y 409, actualización del contexto) | 250-350 | Bajo |
| 4 | T3 frontend | Filtros de "Mis reservas" (función pura, selector de estado, "Con pago en línea", día con `CampoFecha`, mensajes vacíos) | 250-450 | Medio |
| — | Cierre | Guiones del navegador, verificación, glosario, fusión de specs y archivo | solo documentos | — |
| | Total | | ~1.350-2.050 (real probable mayor por T1) | Alto para el total |

Orden: T1, T2, T4, T3. T4 necesita T1 (endpoints) y T2 (contexto para actualizar la `Navbar`); T3 es independiente y puede adelantarse si conviene.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/prisma/schema.prisma` y una migración nueva | Modificado / Nuevo | Tabla de direcciones anteriores |
| `backend/src/modules/negocios/negocio.service.ts` | Modificado | Resolución con alias, edición, tope, alta con alias ajenos, `P2002` |
| `backend/src/core/middlewares/negocio.ts` | Modificado | Resolutor con alias (`crearResolverNegocio`) |
| `backend/src/modules/negocios/negocio.controller.ts`, `negocio.dto.ts` | Modificado | Slug vigente en la respuesta; DTO de edición |
| `backend/src/modules/admin/admin.routes.ts` (y controlador del dueño) | Modificado | `GET` y `PATCH /admin/negocio` |
| `backend/src/modules/negocios/slug.ts` | Sin cambio previsto | Se reutilizan formato y reservados |
| `backend/tests/` | Modificado / Nuevo | Pruebas de alias, edición, aislamiento y migración |
| `frontend/src/App.tsx` | Modificado | `NegocioProvider`, ruta `/` |
| `frontend/src/components/Navbar.tsx` | Modificado | Nombre, destino de "Turnos Disponibles", menú responsive |
| `frontend/src/context/` (contexto y hook del negocio) | Nuevo | Negocio actual, último visitado, negocio del dueño |
| `frontend/src/pages/BookingsPage.tsx` | Modificado | Nombre, redirección desde el alias |
| `frontend/src/pages/ReservaInvitadoPage.tsx` | Modificado | Informa su negocio al contexto |
| `frontend/src/pages/MyBookingsPage.tsx` | Modificado | Filtros |
| `frontend/src/pages/AdminDashboard.tsx` y un componente nuevo de la sección | Modificado / Nuevo | "Datos del negocio" en "Canchas" |
| `frontend/src/utils/` | Nuevo | Negocio a mostrar, destino de navegación, filtro de "Mis reservas" |
| `frontend/src/types/index.ts`, `frontend/index.html` | Modificado | Tipos del negocio del dueño; título base |
| `openspec/specs/{negocios,administracion,reservas}` | Modificado al archivar | Delta specs |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| `/principal` fijo en `App.tsx:21` y `Navbar.tsx:30,40`: con un slug cambiado o varios negocios, el jugador cae en otro negocio o en 404 | Alta sin cambio | T2 quita el destino fijo (supuesto j); guion con dos negocios y con un slug cambiado |
| Colisiones del slug nuevo con reservados, slugs vivos y alias ajenos | Media | Validación con `esSlugValido`, búsqueda en ambas tablas y unicidad en la base; pruebas con base de cada caso, también en el alta |
| Carreras entre dos cambios de slug, o entre un cambio y un alta, sobre las dos tablas | Media | Serialización de los cambios (mecanismo en el diseño), `UNIQUE` en cada tabla y `P2002` traducido a 409 (patrón de `negocio.service.ts:60-72`); prueba de concurrencia como las de `bloqueoCancha` |
| Acaparamiento de direcciones cambiando el slug en ciclo | Baja | Tope de 5 con descarte del más antiguo (supuesto d) |
| Alias huérfanos o de negocios inactivos que resuelven | Baja | FK al negocio; el resolutor exige negocio activo (mismo 404) |
| `Esc` del menú contra el `keydown` global del modo "Bloquear turnos" (`AdminDashboard.tsx:460-474`) | Media | El menú consume su `Esc` antes (o el panel lo ignora con el menú abierto); guion en `/admin` con el modo activo y el menú abierto |
| Foco y estado del menú al navegar: la `Navbar` no se remonta al cambiar de ruta | Media | Cierre derivado de la ubicación; foco al botón solo al cerrar con `Esc`; guion de teclado |
| "Con pago en línea" marca una reserva que el dueño confirmó a mano sin pago: la API permite `PENDING` a `CONFIRMED` por la ruta de estados (`booking.service.ts:47`) | Baja a media | El rótulo dice "Con pago en línea" y no "Pagada"; el diseño verifica si el panel ofrece esa transición y, si sí, se documenta como límite o se agrega en el diseño una condición más; no se toca RES-001 |
| Datos recordados desactualizados (nombre cambiado, negocio dado de baja) | Media | Se guarda el slug y se vuelve a consultar `GET /negocios/:slug`; 404 olvida el recordado |
| Frontend sin pruebas automáticas hasta `calidad-ci` (N.º 23) | Alta | Utilidades puras separadas del DOM; lint, build y guiones del navegador por tramo |
| SUPER_ADMIN sin edición: si el dueño pierde el acceso nadie corrige el nombre | Baja | Riesgo aceptado (NEG-008); queda para el N.º 21 |
| Patrón del menú accesible, `<title>` en React 19 y comportamiento de `pointerdown` en táctil no verificados con Context7 (no se consultó en esta fase) | Media | Verificarlos con Context7 en el diseño; G5 en teléfono real |
| Componentes nuevos con `slate-*` fijos | Baja | Esperado: el N.º 17 los migra a tokens junto con el resto |
| Fusión de specs con el formato `### ID:` | Alta | Delta specs con "(Previously: ...)" y el puente de formato ya usado en los archivos anteriores |
| Tamaño de T1 por encima del presupuesto | Alta | Partición o `size:exception` a decidir por el usuario en tareas |

## Plan de reversa

Cada tramo es un commit independiente en `desarrollo`; se revierte en orden inverso con `git revert`:

- T3: vuelve "Mis reservas" sin filtros; no hay datos involucrados.
- T4: desaparece la sección de edición; los endpoints siguen sin interfaz.
- T2: vuelven la `Navbar` y `/` anteriores (con `/principal` fijo); el contexto desaparece; el `localStorage` recordado queda sin uso.
- T1: **antes de revertir**, si algún negocio cambió su slug, decidir si se conserva el slug nuevo (los enlaces anteriores dejan de funcionar) o se restaura el anterior a mano (`UPDATE negocios SET slug = '<anterior>' WHERE id = '<id>'`, verificando que esté libre). Luego, reversa manual de la migración: `DROP TABLE <tabla de alias>` (nombre definitivo en el diseño) y borrar su fila de `_prisma_migrations`, o una migración nueva que elimine la tabla. La migración es aditiva: revertirla no toca otras tablas.

Las delta specs se fusionan recién al archivar. `main` recibe los tramos solo verificados, según el flujo de cierre del día.

## Plan de verificación

- Backend con TDD estricto: `tsc --noEmit`, `npm run test:unit`, `prisma migrate deploy` y semilla sobre `reservas_prueba`, y `npm test` con `DATABASE_URL_PRUEBA` definida (con solo `DATABASE_URL` parece verde sin serlo).
- Frontend: lint y build.
- Guiones del navegador en Chromium contra `reservas_prueba`:
  - **G1**: nombre en cada ruta y rol (`/:slug`, `/reserva/:codigo`, login, registro, `/mis-reservas`, `/admin`, SUPER_ADMIN), último negocio visitado, marca de respaldo, `<title>` y destino de "Turnos Disponibles" con dos negocios.
  - **G2**: menú por debajo de `md` con ratón y teclado (abrir, foco, `Esc`, clic afuera, elegir, cambiar de ruta), opciones por rol, y mediciones a 320, 360 y 412 px sin desbordes y con áreas táctiles de 44 px.
  - **G3**: edición del nombre y del slug por el dueño (aviso, 400, 409 por slug vivo y por alias ajeno), redirección con `replace` desde el slug anterior, vuelta a un slug propio y tope de 5.
  - **G4**: filtros de "Mis reservas" (cada estado, "Con pago en línea", día, combinación y mensajes vacíos), más la **regresión de la "Grilla del Día"** y del modo "Bloquear turnos" con el menú (incluido `Esc`).
- **G5 en un teléfono real** con el usuario: menú táctil, cierre al tocar afuera, barra con el nombre y redirección desde un alias.

## Dependencias

- `bloqueo-de-turnos` archivado (en `desarrollo`): `Esc` global del modo "Bloquear turnos" y `VentanaDialogo`.
- `panel-dueno-recaudacion`: `CampoFecha`.
- Base descartable `reservas_prueba` (puerto 5434) con la migración nueva aplicada.
- Context7 para el patrón del menú, el `<title>` en React 19 y Pointer Events en táctil (en el diseño).
- Un teléfono real para G5.
- Ninguna dependencia externa nueva.
- Orden en la hoja de ruta: va antes del N.º 17 `sistema-de-temas` (los componentes nuevos se migran a tokens allí) y del N.º 18 (filtros del dueño, que pueden reutilizar la idea de "Con pago en línea" y la función pura del filtro). El N.º 21 `panel-super-admin` podrá agregar la edición por la plataforma.

## Criterios de éxito

1. [ ] En `/:slug` la `Navbar`, la página y el `<title>` muestran el nombre del negocio de la URL, para cualquier rol.
2. [ ] En login, registro y `/mis-reservas`, la `Navbar` muestra el último negocio visitado y, sin ninguno (o si ese negocio responde 404), "ReservaCanchas"; el dueño ve siempre su negocio y el SUPER_ADMIN la marca de la plataforma.
3. [ ] "Turnos Disponibles" y `/` llevan al último negocio visitado o al del dueño, y nunca a `/principal` cuando hay un negocio recordado o una sesión de dueño.
4. [ ] Por debajo de 768 px la barra muestra solo el nombre y el botón del menú; el menú ofrece exactamente las opciones de la decisión 3 para cada rol; se abre y cierra con teclado (foco al primer elemento, `Esc` devuelve el foco al botón), se cierra al tocar afuera, al elegir y al cambiar de ruta; sin desbordes a 320, 360 y 412 px y con áreas táctiles de al menos 44 px; por encima de 768 px la barra se ve en línea como hoy.
5. [ ] Con el menú abierto en `/admin` y el modo "Bloquear turnos" activo, `Esc` cierra el menú sin salir del modo; la "Grilla del Día" y el modo funcionan como antes del cambio.
6. [ ] `PATCH /admin/negocio` cambia el nombre, el slug o ambos; responde 400 con `errors` ante datos inválidos o un slug reservado, y 409 con el mismo mensaje ante un slug vivo o un alias de otro negocio; un SUPER_ADMIN o un jugador reciben 403; un dueño solo edita su negocio.
7. [ ] Tras cambiar el slug de `a` a `b`, `GET /negocios/a` responde con `slug` "b" y las operaciones públicas con `a` funcionan dentro del mismo negocio; abrir `/a` en el navegador termina en `/b` sin dejar `/a` en el historial.
8. [ ] Volver al slug `a` lo reactiva y deja `b` como alias; el sexto cambio descarta el alias más antiguo, que pasa a responder 404 y queda libre; el alias de un negocio inactivo responde el mismo 404 que un slug inexistente.
9. [ ] El alta de un negocio con un slug que es alias de otro responde 409 y no crea nada; la unicidad entre slugs vigentes y alias se sostiene con pedidos concurrentes (prueba con base).
10. [ ] La sección "Datos del negocio" muestra el nombre y la dirección actuales, avisa antes de cambiar la dirección que la anterior seguirá funcionando (y cuál se descarta si se alcanza el tope), muestra los errores del 400 y el mensaje del 409, y al guardar actualiza la `Navbar` sin recargar.
11. [ ] "Mis reservas" filtra por "Todas", "Confirmadas" (con las jugadas), "Pendientes", "Canceladas" (con las vencidas) y "Con pago en línea", y por un día opcional combinable; cada combinación sin resultados muestra su mensaje; no se hacen pedidos nuevos al servidor.
12. [ ] La migración se aplica con `migrate deploy` sobre `reservas_prueba` y en la CI, y su reversa manual está documentada.
13. [ ] `tsc --noEmit`, `test:unit` y `npm test` contra `reservas_prueba` (con `DATABASE_URL_PRUEBA`) en verde; lint y build del frontend en verde; guiones G1 a G4 en Chromium y G5 en un teléfono real corridos y registrados.

## Preguntas abiertas

Quedan como supuestos (a) a (j) para que el usuario los confirme; ninguno bloquea las specs salvo los que cambian requisitos:

- (b), (c) y (d) fijan el texto de RES-046 y NEG-025 y siguientes.
- (g) decide si ADM-010 suma una pestaña o solo una sección.
- (j) es una brecha real: qué hace `/` cuando no hay negocio recordado ni sesión de dueño.

Preguntas de diseño (no bloquean las specs): nombre de la tabla de alias y mecanismo exacto de serialización; si `GET /admin/negocio` devuelve las direcciones anteriores; forma de la clave en `localStorage`; cómo informa cada página su negocio al contexto; si el panel ofrece hoy `PENDING` a `CONFIRMED` sin pago (afecta el riesgo de "Con pago en línea").
