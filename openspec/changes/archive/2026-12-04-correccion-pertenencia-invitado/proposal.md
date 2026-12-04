# Propuesta: correccion-pertenencia-invitado

Segundo cambio de correcciones de la hoja de ruta. Base: `desarrollo` en `14bc286`. Fuente: `exploration.md` de este cambio (2026-12-04).

## Intención

Quedan problemas abiertos de las auditorías de `multi-tenant-negocios` y `reserva-invitado` que hoy no se pueden explotar, pero que contradicen las reglas del proyecto o molestan al usuario:

- **Datos de más en las respuestas.** El jugador recibe la fila completa de la reserva, con `negocioId`, `accessTokenHash`, `mpPreferenceId` y `depositPaidAtCancel` (W6). `POST /bookings/admin/create` tampoco filtra los campos. El detalle público de una cancha expone el complejo completo, con `negocioId` y `depositPercent` (S6).
- **Pertenencia incompleta.** Cancelar una reserva y crear su preferencia de pago responden 403 ante una reserva ajena y 404 ante una inexistente. Eso revela que la reserva existe y rompe la regla "ajeno igual a inexistente" (AGENTS.md). Las dos operaciones `update` de `admin.service.ts` no filtran por negocio (S3). Además sigue en el código `resolverNegocioFijo`, que ya no se usa.
- **Página del invitado frágil.** El sondeo de la página consume el mismo cupo por IP que pagar y cancelar (W3). La cuenta regresiva depende del reloj del navegador (W4). "Reservar de nuevo" siempre lleva a `principal`, aunque la reserva sea de otro negocio.
- **Panel y specs desactualizados.** "Todas las Reservas" muestra estados en inglés, los rótulos de reembolso no coinciden con ADM-017 y se ofrece "Cancelar" en reservas `COMPLETED` (el backend responde 409). Varias specs citan rutas viejas (RES-020, RES-030, ADM-011, CAN-014) o un reembolso parcial que no existe (PAG-024).

Por qué ahora: es el paso 2 de la bitácora, antes de `registro-jugadores`. Conviene cerrar la deuda de pertenencia antes de sumar funciones.

Éxito: las respuestas solo traen los campos que el cliente usa, una reserva ajena responde igual que una inexistente, la página del invitado no depende del reloj local ni le quita cupo a pagar y cancelar, y las specs describen el sistema real.

## Alcance

Decisión confirmada por el usuario (2026-12-04): dividir. Este cambio incluye solo las unidades U1 a U4.

### Dentro del alcance

- **U1. Respuestas con lista blanca.**
  - Crear reserva (`POST /bookings`) y `GET /bookings/my-bookings` devuelven la vista del jugador. Esta vista se amplía con `court` (`name`, `sport`) y `negocio`.
  - `POST /bookings/admin/create` devuelve la vista del dueño (`incluirParaVistaAdmin` y `armarVistaAdmin`), con `totalPrice` como número.
- **U2. Pertenencia.**
  - Cancelar (`PATCH` del jugador) y crear la preferencia de pago buscan la reserva por id y por usuario a la vez, y responden 404 si no es del usuario (decisión 2).
  - Las dos operaciones `update` de `admin.service.ts` (cancha y seña) filtran por negocio en el mismo `where`. El "no encontrado" de Prisma se traduce a 404 (decisión 3).
  - El detalle público de cancha usa el mismo `select` del complejo que el listado (decisión 5).
  - Se borran `resolverNegocioFijo` y su prueba.
- **U3. Página del invitado.**
  - La consulta por token (`GET`) tiene un limitador propio, separado del de pagar y cancelar. La página pausa el sondeo cuando la pestaña está oculta (decisión 6).
  - La vista pública agrega `segundosRestantes`. El cliente calcula el plazo desde el momento en que recibe la respuesta (decisión 7).
  - La vista pública agrega el slug del negocio. "Reservar de nuevo" enlaza a `/<slug>` (decisión 8).
  - Se corrige RES-030 en este tramo (ruta y límite propio de la consulta).
- **U4. Panel y specs.**
  - "Todas las Reservas" usa `ETIQUETAS_ESTADO` y los colores de cada estado.
  - Los rótulos de reembolso de la reserva se alinean con ADM-017 (decisión 9).
  - "Cancelar" se oculta en reservas `COMPLETED`, en el historial y en la grilla (decisión 9).
  - Cancelar desde el historial usa la respuesta del servidor y solo resta de las confirmadas si la reserva estaba confirmada.
  - Se corrige el comentario de `BookingsPage.tsx:237`.
  - Se corrigen las specs RES-020, ADM-011, CAN-014 y PAG-024 (decisión 10). Las observaciones y la sección "Fuera de alcance" obsoletas se editan a mano al archivar.

### Fuera del alcance

- **U5. Sesión y pruebas faltantes** (los agregados del 2026-12-04 y las pruebas de caracterización de W5, S6 y CAN-010, entre otras). Pasa a un cambio posterior, por ejemplo `correccion-pruebas-dependencias`.
- **U6. Dependencias de desarrollo** (`npm audit`; decisión 11). Pasa al mismo cambio posterior, en un commit aparte.
- **W7** (el dueño de un negocio inactivo sigue operando). Se difiere a `panel-super-admin` (decisión 4).
- `registro-jugadores`: nombre en blanco en la barra y máximos de longitud en `auth.dto.ts`.
- `edicion-canchas`: `GET /admin/complexes` devuelve solo las canchas activas.
- Las correcciones de Mercado Pago (tercer cambio de correcciones).
- El tipo de estado de `MyBookingsPage.tsx:13` sin `EXPIRED`. Es opcional y hoy no se puede alcanzar.
- Migraciones de base de datos: no hay ninguna prevista.

## Decisiones confirmadas

Las decisiones 1 a 10 fueron confirmadas por el usuario (2026-12-04), las 2 a 10 tal como se recomendaban.

| N.º | Decisión | Resolución | Tramo |
|---|---|---|---|
| 2 | 403 o 404 en reservas ajenas | 404, al cancelar y al crear la preferencia | U2 |
| 3 | Traer S3 desde `edicion-canchas` | Sí | U2 |
| 4 | W7 | Diferir a `panel-super-admin` | fuera |
| 5 | Qué expone el detalle de cancha | `id`, `name`, `address` y `phone` del complejo, como el listado | U2 |
| 6 | W3 | Limitador propio de la consulta (120 cada 15 minutos) y pausa con la pestaña oculta | U3 |
| 7 | W4 | `segundosRestantes` en la vista pública | U3 |
| 8 | Slug del negocio en la vista pública | Sí | U3 |
| 9 | "Cancelar" en `COMPLETED` y rótulos de reembolso | Ocultar el botón y alinear los rótulos con ADM-017 | U4 |
| 10 | PAG-024 | Ajustar la spec al reembolso total | U4 |

La decisión 11 (dependencias) corresponde a U6 y queda fuera.

Detalle que depende de la decisión 6: si el límite de la consulta es configurable, se agrega una variable de entorno. Su nombre y su valor por defecto se fijan en el diseño. `docs/operacion/variables-entorno.md` lo actualiza el agente; los `.env.example` los edita el usuario a mano.

## Capacidades

### Capacidades nuevas

Ninguna.

### Capacidades modificadas

| Dominio | Requisito | Qué cambia | Tramo |
|---|---|---|---|
| `reservas` | RES-001 | La respuesta de la creación usa la vista del jugador (lista blanca) | U1 |
| `reservas` | RES-010 | `my-bookings` devuelve solo los campos de la vista del jugador | U1 |
| `reservas` | RES-016 | La creación del dueño devuelve la vista del dueño | U1 |
| `reservas` | RES-011 | Una reserva ajena responde 404, igual que una inexistente | U2 |
| `pagos` | PAG-001, PAG-003 | La preferencia de una reserva ajena responde 404 | U2 |
| `canchas` | CAN-004 | El detalle expone del complejo solo los campos del listado | U2 |
| `reservas` | RES-028 | La vista pública agrega `segundosRestantes` y el slug del negocio | U3 |
| `reservas` | RES-030 | Ruta corregida y límite propio, obligatorio, para la consulta por token | U3 |
| `reservas` | RES-034 | Cuenta regresiva sin el reloj local, sondeo en pausa con la pestaña oculta y "Reservar de nuevo" hacia `/<slug>` | U3 |
| `reservas` | RES-020 | Rutas por slug | U4 |
| `administracion` | ADM-011 | La ruta del panel es `/admin/complexes` | U4 |
| `administracion` | ADM-013 | Estados con su etiqueta en español y rótulos de reembolso como en ADM-017 | U4 |
| `administracion` | ADM-014 | Sin "Cancelar" en `COMPLETED`; el historial se actualiza con la respuesta del servidor | U4 |
| `canchas` | CAN-014 | Ruta corregida | U4 |
| `pagos` | PAG-024 | El reembolso devuelve el saldo completo, sin `amount` | U4 |

NEG-010 no cambia: S3 es una corrección de implementación de una regla que ya existe. La fase de specs confirma el alcance exacto de cada delta. Si alguna corrección termina sin cambio de comportamiento observable, se quita de esta tabla.

## Enfoque

- **Un tramo por unidad, en el orden U1, U2, U3, U4.** Cada tramo tiene su delta de spec, sus pruebas, su commit y su revisión propios en `desarrollo`, sin PR. Los commits los hace el usuario.
- **Backend con TDD estricto.**
  - Primero la prueba en rojo: lista blanca de campos, 404 por id y usuario, `where` con negocio, `select` del detalle, `segundosRestantes`, slug y límite propio.
  - Para iterar se usa `npm run test:unit`.
  - Las pruebas `db` corren solo contra `reservas_prueba` (puerto 5434), nunca contra la `DATABASE_URL` de `backend/.env`.
- **Se reutiliza lo que ya existe.** `vistaJugador.ts` y `vistaAdmin.ts` para las respuestas, el patrón de `pertenencia.ts` (buscar por id y por dueño en el mismo `where`) y el `select` del listado de canchas.
- **Se ajustan las pruebas que hoy esperan 403.** Están en `preferenciaPago.test.ts`, `validacionReservas.test.ts` y `cancelacionBajoBloqueo.test.ts`. También se ajusta `depositPercent.test.ts` por S3.
- **Frontend sin pruebas automáticas.** Se verifica con `npm run lint`, `npm run build` y una prueba en el navegador. La página del invitado y el panel se prueban a mano en U3 y U4.
- **Las reglas del proyecto se mantienen:** cero `any`, controladores delgados, UTC estricto (`segundosRestantes` se calcula en el servidor desde `expiresAt`, que es un instante real) y nada de `setState` síncrono en un `useEffect`.

## Áreas afectadas

`B/` es `backend/src`, `F/` es `frontend/src` y `T/` es `backend/tests`.

| Área | Impacto | Tramo |
|---|---|---|
| `B/modules/bookings/booking.service.ts`, `vistaJugador.ts`, `vistaAdmin.ts` | Modificado | U1, U2 |
| `B/modules/payments/payment.service.ts` | Modificado (404) | U2 |
| `B/modules/admin/admin.service.ts` | Modificado (`where` con negocio) | U2 |
| `B/modules/courts/court.service.ts` | Modificado (`select` del detalle) | U2 |
| `B/core/middlewares/negocio.ts` | Se borra `resolverNegocioFijo` | U2 |
| `B/modules/public/vistaPublica.ts`, `public.routes.ts` | Modificado (`segundosRestantes`, slug, limitador) | U3 |
| `B/core/middlewares/limitadorPublico.ts` | Modificado (limitador de la consulta) | U3 |
| `F/pages/ReservaInvitadoPage.tsx`, `F/types/index.ts` | Modificado | U3 |
| `F/pages/AdminDashboard.tsx`, `F/pages/BookingsPage.tsx` | Modificado | U4 |
| `T/` (pruebas nuevas y ajustadas, por ejemplo `resolutorNegocio.test.ts` y `depositPercent.test.ts`) | Modificado | U1 a U3 |
| `openspec/changes/correccion-pertenencia-invitado/specs/{reservas,pagos,canchas,administracion}/spec.md` | Nuevo (delta) | U1 a U4 |
| `docs/operacion/variables-entorno.md` | Modificado, si hay variable nueva | U3 |

## Pronóstico y entrega

| Tramo | Líneas estimadas (código y pruebas) |
|---|---|
| U1 | 150-250 |
| U2 | 160-270 |
| U3 | 160-270 |
| U4 | 105-200 |
| Total | 580-990 |

- Se toma el extremo alto, porque las estimaciones de `correccion-sesion` se quedaron cortas. Ningún tramo supera las 400 líneas, aun en su extremo alto.
- Estrategia `ask-on-risk`: cada tramo es un commit del usuario con su revisión de Gentle AI, en el orden indicado.
- Revisar cada tramo por separado también evita el límite del revisor nativo (unas 2.100 líneas por rango).
- Si un tramo se acerca a 400 durante el apply, se avisa antes de commitear para decidir el corte.

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| El paso de 403 a 404 y las listas blancas cambian el contrato de la API | Media | No se vieron consumidores en el frontend que dependan de lo que se quita. Se verifica `MyBookingsPage` y el panel en el navegador |
| Las estimaciones se quedan cortas (sobre todo U3) | Media | Un tramo por unidad; avisar antes de pasar las 400 líneas |
| U3 y U4 solo se verifican con lint, build y navegador | Alta | Pruebas manuales guiadas de la página del invitado y del panel antes de cada commit |
| El clasificador de permisos bloquea las pruebas `db` de los agentes | Media | El usuario las corre con `!`, solo contra `reservas_prueba` |
| La variable nueva del limitador queda sin documentar en los `.env.example` | Baja | Valor por defecto en el código; el usuario edita los `.env.example` |
| Alguna decisión confirmada cambia después de las specs | Baja | Cada una afecta un solo tramo |
| Al fusionar las specs puede hacer falta de nuevo el puente de formato de `sdd-archive-compose` | Baja | Revisar la fusión en el archivo |

## Plan de reversa

- No hay migración: revertir un tramo no toca la base de datos.
- Cada tramo es un commit propio en `desarrollo`. Se revierte con `git revert <commit>` del tramo, en orden inverso si hay más de uno (U4, U3, U2, U1).
- Las delta specs viven en la carpeta del cambio hasta el archivo. Si se revierte antes de archivar, las specs vigentes no cambian.
- Si se agrega una variable de entorno, tiene valor por defecto. Revertir no exige tocar el `.env`.
- Nada llega a `main` sin verificación completa al cerrar el día. Si un tramo falla, `main` queda en el estado anterior.

## Dependencias

- La base descartable `reservas_prueba` (puerto 5434), con migraciones y semilla, para las pruebas `db`.
- El backend y el frontend levantados para las pruebas en el navegador de U3 y U4.
- Ninguna dependencia externa nueva.

## Criterios de éxito

- [ ] La creación de reserva y `my-bookings` no devuelven `negocioId`, `accessTokenHash`, `mpPreferenceId` ni `depositPaidAtCancel`. `POST /bookings/admin/create` devuelve la vista del dueño.
- [ ] Cancelar o pagar una reserva ajena responde 404, igual que una inexistente.
- [ ] Las `update` de cancha y de seña no modifican filas de otro negocio y responden 404 ante un id ajeno.
- [ ] El detalle público de cancha no expone `negocioId` ni `depositPercent`.
- [ ] `resolverNegocioFijo` ya no existe.
- [ ] El sondeo de la página del invitado no consume el cupo de pagar y cancelar, y se pausa con la pestaña oculta.
- [ ] La cuenta regresiva es correcta con el reloj del navegador desfasado.
- [ ] "Reservar de nuevo" lleva al negocio de la reserva.
- [ ] El panel muestra los estados en español, los rótulos de ADM-017 y ningún "Cancelar" en `COMPLETED`.
- [ ] RES-020, RES-030, ADM-011, CAN-014 y PAG-024 describen las rutas y el comportamiento reales.
- [ ] En cada tramo: `npm run test:unit` y `npx tsc --noEmit` sin errores en el backend, y `npm run lint` y `npm run build` correctos en el frontend.
- [ ] Antes de archivar: `npm test` completo contra `reservas_prueba`.
- [ ] Cada tramo tiene menos de 400 líneas y su propia revisión.
