# Exploración: pagina-publica-negocio (N.º 16)

Fecha: 2026-12-18. Base: `desarrollo` en `c27cf2e`. Solo lectura; hechos verificados con archivo y línea, lo demás va marcado como suposición. Sin índice CodeGraph en el repositorio. Espejo en Engram: `sdd/pagina-publica-negocio/explore` (#261).

## Objetivo del cambio

Fila N.º 16 de `docs/producto/hoja-de-ruta.md`: el nombre del negocio en el navbar y en la página, edición del nombre (y, a decidir, del slug con redirección) por el dueño, navbar responsive con menú desplegable (en el celular solo el nombre del negocio en la barra), filtro de "Mis reservas" del jugador por estado y por día, y el campo de fecha visible en `BookingsPage.tsx`. Sin spec nueva: se agregan o modifican requisitos en `negocios`, `administracion` y `reservas`.

## Hallazgo que cambia el alcance

El campo de fecha de `BookingsPage.tsx` ya está hecho: usa `CampoFecha` (`BookingsPage.tsx:13` y `:410`; cambio archivado `panel-dueno-recaudacion`, tarea 1.6). La hoja de ruta lo repetía por inercia. Queda fuera del alcance; `CampoFecha` solo se reutiliza en el filtro nuevo de "Mis reservas".

## 1. Estado actual

### Cómo llega el negocio al frontend

- `frontend/src/App.tsx:18-44`: `<Navbar />` está fuera de `<Routes>`, por lo que no puede usar `useParams`. Rutas: `/` (redirige a `/principal`, línea 21, slug fijo en el código), `/login`, `/registro`, `/reserva/:codigo`, `/mis-reservas`, `/admin` y `/:slug` (`BookingsPage`).
- No existe contexto ni hook del negocio. Solo `BookingsPage.tsx:178-185` llama a `GET /negocios/:slug` y usa únicamente `politicaCobro`; descarta `nombre` y `slug`.
- `GET /negocios/:slug` (`backend/src/modules/negocios/negocio.controller.ts:24-32`) devuelve `{ nombre, slug, politicaCobro }` (NEG-006); el resolutor está en `backend/src/core/middlewares/negocio.ts:43-68`.
- El `user` que recibe el frontend no trae el negocio: `auth.service.ts:35` y `sesion.service.ts:266` quitan `negocioId`, y el tipo `User` (`frontend/src/types/index.ts:309-315`) no lo tiene. El token sí lo lleva (`middlewares/negocio.ts:18`). El dueño no puede saber su nombre ni su slug sin un endpoint nuevo: hoy no existe `GET /admin/negocio` (solo `GET /admin/politica-cobro`, `admin.routes.ts:17-18`).

| Pantalla | Fuente del nombre | Nota |
|---|---|---|
| `/:slug` | `GET /negocios/:slug` | Ya se pide; falta guardar el nombre. |
| `/reserva/:codigo` | `vista.negocio.slug` (`types/index.ts:304`) | Solo viene el slug, sin nombre. |
| `/mis-reservas` | cada reserva trae `negocio.{nombre,slug}` (`vistaJugador.ts:10,65`) | Es multinegocio: no hay un negocio único. |
| `/admin` | falta el endpoint del dueño | |
| `/login`, `/registro` | ninguna | Se podría recordar el último negocio visitado (suposición). |
| SUPER_ADMIN | ninguna | No hay página de super admin en el frontend (es el N.º 21). |

### Qué ve cada rol hoy en `Navbar.tsx`

Todos ven el logo "ReservaCanchas" fijo (línea 34) y "Turnos Disponibles" a `/` (línea 39). Sin sesión: "Crear cuenta" e "Iniciar Sesión" (80-96). Con sesión: "Mis Reservas" (46), nombre y apellido y cerrar sesión (66-78). DUENO: además "Panel Canchero" (55). SUPER_ADMIN: igual que un jugador. La barra ya envuelve en varias líneas en pantallas angostas (`flex-wrap`, línea 27); no es un menú.

Defecto vinculado: "Turnos Disponibles" va a `/`, que redirige a `/principal` fijo; con otro slug o varios negocios cae en el negocio equivocado o en "Negocio no encontrado".

### Backend de negocios

- Modelo (`schema.prisma:139-155`): `Negocio{id, nombre VarChar(150), slug @unique VarChar(40), activo, politicaCobro, createdAt}`.
- `negocio.service.ts`: solo `resolverPorSlug` y `crearConDueno`; no hay operación de edición. `slug.ts`: formato `^[a-z0-9]+(-[a-z0-9]+)*$`, de 3 a 40 caracteres y `SLUGS_RESERVADOS`. `negocio.dto.ts`: `slugSchema` y nombre de 2 a 150 caracteres.
- Lo que prohíbe editar es solo la spec: NEG-007 (`openspec/specs/negocios/spec.md:155`) dice que no debe haber operaciones para editar sus otros datos ni renombrarlo; el escenario "Sin operaciones de plataforma" está en las líneas 200-203 y NEG-008 (línea 207) dice que la única operación del SUPER_ADMIN es el alta. Ninguna prueba afirma la ausencia de la edición.
- El slug no se usa internamente: el webhook usa el id (`core/integraciones/mercadoPago.ts:157`), los retornos de pago van a `/mis-reservas` y `/reserva/<token>`, el retorno de OAuth a `/admin?...` y el `state` de OAuth y los links privados del invitado van por id y token. Fuera de `modules/negocios` y el resolutor, el slug solo aparece en vistas de solo lectura (`vistaPublica.ts`, `vistaJugador.ts`, `reservaInvitado.service.ts:43`). Conclusión: cambiar el slug solo rompe URLs `/<slug>` ya compartidas, marcadores y el redirect fijo `/principal`.
- Alias y redirección: hace falta una tabla de slugs anteriores (por ejemplo `negocio_slugs_anteriores(slug UNIQUE, negocio_id)`) y que `resolverPorSlug` busque también ahí. Un 301 de la API no sirve para el `fetch` del frontend: la respuesta del alias trae el slug vigente y `BookingsPage` hace `navigate(..., { replace: true })` si difiere del de la URL. El 404 genérico de NEG-005 se mantiene. El slug nuevo no puede ser ni un slug vivo ni el alias de otro negocio.
- Quién edita: el DUENO de su negocio (el negocio sale del token, `soloDueno`, `middlewares/negocio.ts:23-27`); el SUPER_ADMIN no puede (NEG-008). La UI viviría en el panel: `SeccionPoliticaCobro` solo se ve en "Canchas" (`AdminDashboard.tsx:1231-1234`); una sección "Datos del negocio" similar o una pestaña nueva.

### "Mis reservas"

- `MyBookingsPage.tsx:56`: un solo `GET /bookings/my-bookings`, sin filtro ni paginación; el servidor devuelve todo ordenado por `startTime desc` (`booking.service.ts:206-212`, con `filtroReservaReal()`, que excluye `BLOCKED`).
- Estados (`MyBookingsPage.tsx:18-24`): `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED` y `EXPIRED` (este último, el efectivo, `estadoSena.ts:26-34`).
- La vista del jugador expone `status`, `totalPrice`, `depositAmount`, `expiresAt`, `paymentMethod`, `court` y `negocio` (`vistaJugador.ts:24-42`); no expone `depositStatus`, pagos ni `medioCobroLugar` (línea 21, PAG-032).
- "Pagadas" derivable con lo que hay: `CONFIRMED` o `COMPLETED` con `depositAmount !== null` tuvo su monto en línea acreditado (suposición razonable, sin verificar contra el flujo del webhook); no distingue seña de total ni cuenta el cobro en el lugar. El sentido completo exige un campo derivado en el servidor (cambia la lista blanca de RES-001 y RES-010). La derivación del panel está en `frontend/src/utils/cobroPanel.ts:93-121`.
- `utils/filtroReservas.ts` es del dueño (consulta de `GET /bookings/admin/all`) y no sirve tal cual; `CampoFecha` sí. El día del turno sale de `startTime.slice(0,10)` o `getUTC*` (AGENTS.md).

### Menú desplegable y reglas del frontend

- No hay ningún menú, popover ni patrón de clic afuera en el repo. `VentanaDialogo.tsx` es un `<dialog>` modal y no sirve para un menú de navegación.
- Existe un `keydown` global de `Escape` para el modo "Bloquear turnos" (`AdminDashboard.tsx:460-474`); se retira si hay `dialog[open]`. Un menú abierto debe tener prioridad sobre él.
- Patrón recomendado (de conocimiento general, sin verificar con Context7): disclosure (botón con `aria-expanded` y `aria-controls`, sin `role="menu"`), foco al primer elemento al abrir, `Esc` devuelve el foco al botón, cierre con `pointerdown` fuera y al elegir. AGENTS.md: sin `setState` síncrono en el cuerpo de un `useEffect`. Animaciones con `motion-safe:` (el repo ya lo usa).
- Breakpoints: solo los predeterminados de Tailwind 4 (`sm:` y `lg:` en `Navbar.tsx`; `md:` en `BookingsPage` y `MyBookingsPage`).
- El Navbar necesita un contexto (`NegocioProvider` en `App.tsx`, con definición y hook por separado por la regla de `react-refresh`, como `AuthContext`). `frontend/index.html:7` tiene `<title>sports-booking-client</title>`.

## 2. Specs vigentes afectadas

- `negocios` (último NEG-024; siguiente libre **NEG-025**): NEG-004 (unicidad: ampliar a alias), NEG-005 (resolución: un alias vivo resuelve al negocio vigente), NEG-006 (la respuesta del alias trae el slug vigente), NEG-007 (su última frase prohíbe renombrar y editar: es el que más cambia), NEG-008 (la "única operación es el alta" ya no vale tal cual), NEG-002 y NEG-003 (formato y reservados: se reutilizan).
- `administracion` (último ADM-051; siguiente libre **ADM-052**): ADM-009 (acceso al panel y navbar), ADM-010 (enumera "cuatro pestañas": ya está desactualizada, hoy son cinco) y requisitos nuevos de la sección de edición del dueño.
- `reservas` (último RES-045; siguiente libre **RES-046**): RES-021 (la página gana el filtro de día y estado), RES-010 (solo si el filtro va al servidor) y RES-001 (solo si "pagadas" se resuelve en el servidor).
- `autenticacion`: sin cambios salvo que se agregue `negocio` al `user` del login (no se recomienda).
- Escenarios que el cambio contradice: NEG-007 ("Sin operaciones de plataforma sobre un negocio existente", líneas 200-203, y la frase final) y la frase de NEG-008. "Slug repetido" de NEG-004 debe seguir valiendo y extenderse a los alias.

## 3. Pruebas

- Backend con base (afectadas o ampliables): `negociosPorSlug.test.ts`, `slugNegocio.test.ts`, `resolutorNegocio.test.ts`, `altaNegocio.test.ts` (no debe cambiar) y `aislamientoAdmin.test.ts` (nueva ruta del dueño). Prueba de migración de la tabla de alias, como `migracionNegocios.test.ts`. Ninguna prueba fija la prohibición de editar, así que no hay pruebas que se rompan por la spec.
- Solo en navegador (el frontend no tiene pruebas hasta `calidad-ci`): Navbar y menú (foco, `Esc`, clic afuera, 320 a 412 px, táctil), el nombre en cada ruta, la redirección de un slug anterior y el filtro de "Mis reservas". Criterio de los cambios anteriores: guiones G1 a G4 en Chromium y G5 en teléfono real.

## 4. Brechas de decisión (no resueltas; con recomendación)

- **B1. ¿Solo el nombre o también el slug?** A) solo nombre: sin migración, no rompe URLs, no cubre el pedido de cambiar la dirección. B) nombre y slug con alias que redirige (recomendada): cumple el pedido y el slug no se usa dentro del backend; cuesta una tabla nueva, el resolutor con fallback, colisiones y alias huérfanos. C) slug sin alias: más simple pero rompe enlaces compartidos. Política si B: el alias queda vivo salvo que el dueño vuelva a ese slug; el slug nuevo no puede coincidir con un slug vivo ni con un alias ajeno; el alias de un negocio dado de baja no resuelve; tope de alias por negocio a decidir; `App.tsx:21` deja de depender de `/principal`.
- **B2. ¿Qué muestra el navbar sin negocio** (login, registro, `/mis-reservas`, SUPER_ADMIN)? Recomendación: el último negocio visitado (guardado en el navegador) y, si no hay, la marca "ReservaCanchas"; el dueño ve siempre su negocio; SUPER_ADMIN la marca de plataforma. Abierto: adónde lleva "Turnos Disponibles".
- **B3. ¿Qué es "pagadas"?** (i) monto en línea acreditado (`CONFIRMED` o `COMPLETED` con `depositAmount`), solo cliente, no distingue seña de total; (ii) totalmente pagada contando el cobro en el lugar, con campo derivado en el servidor (toca RES-001 y PAG-032, ~150 a 250 líneas). Recomendación: (i) rotulado "Con pago en línea" para no prometer "pagada" cuando falta el saldo.
- **B4. ¿Filtro en el servidor o en el cliente?** El servidor ya devuelve todo sin paginar: recomendación, cliente con una función pura en `frontend/src/utils/`. Abierto: `COMPLETED` y `EXPIRED` no tienen filtro propio entre los cinco pedidos.
- **B5. ¿Qué entra en el menú por rol?** Propuesta: sin sesión (Turnos Disponibles, Crear cuenta, Iniciar Sesión); JUGADOR (Turnos Disponibles, Mis Reservas, nombre, Cerrar sesión); DUENO (lo del jugador más Panel Canchero); SUPER_ADMIN (marca de plataforma, Turnos Disponibles, Cerrar sesión). Abierto: desde qué ancho se colapsa (`sm` o `md`).

## 5. Enfoques y tramos

| Enfoque | Pros | Contras |
|---|---|---|
| 1. Un solo cambio, cuatro tramos (recomendado) | Una verificación en navegador; sigue la hoja de ruta | ~1.350 a ~1.900 líneas; `size:exception` probable |
| 2. Partir en dos cambios (marca y navbar; filtros de "Mis reservas") | Riesgo aislado | Dos cambios SDD y renumerar la hoja |
| 3. Solo nombre, sin slug ni alias | Sin migración | No cumple el pedido |

Tramos (planificación; en este proyecto las pruebas hacen que pesen 1,5 a 3 veces lo estimado): **T1 backend** con TDD (tabla de alias, `GET` y `PATCH /admin/negocio`, resolutor con alias; ~500 a 800 líneas), **T2 frontend** contexto del negocio, nombre en cada ruta y navbar responsive (~350 a 450), **T3 frontend** filtros de "Mis reservas" (~250 a 450), **T4 frontend** sección de edición del dueño (~250 a 350). Orden: T1, T2, T4, T3 (T3 es independiente).

## 6. Riesgos

Cambiar el slug sin alias rompe enlaces; colisiones con reservados, slugs vivos y alias ajenos (probarlas con base); `/principal` fijo en `App.tsx:21`; carreras entre dos cambios de slug (unicidad en la base y traducir `P2002`, patrón de `negocio.service.ts:60-72`); `Esc` del menú contra el del modo "Bloquear turnos"; foco y estado del menú al cambiar de ruta (el Navbar no se remonta); "pagadas" mal definido promete algo falso; sin pruebas de frontend hasta `calidad-ci`; el N.º 17 (temas) viene después, así que los componentes nuevos usarán `slate-*` fijos; si el dueño pierde acceso, nadie puede corregir el nombre (NEG-008), fuera de alcance; el patrón de menú accesible no se verificó con Context7.

## Listo para propuesta

Sí. Antes de `sdd-propose` hay que resolver, de a una: B1, B3 y B5 (B2 y B4 tienen recomendación clara). El campo de fecha de `BookingsPage` sale del alcance.
