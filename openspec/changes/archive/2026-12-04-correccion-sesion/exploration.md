## Exploración: advertencias-sesion

Verificado por lectura de código el 2026-12-03. Las rutas son relativas a la raíz del repositorio. No existe `.codegraph/`.

### Estado actual

La sesión usa un token de refresco rotativo (`backend/src/modules/auth/sesion.service.ts`, con la regla pura en `reglaRotacion.ts`), una gracia de 60 s, el caso "respuesta perdida" y un limitador de 30 fallos por IP. El cliente (`frontend/src/api/sesion.ts`) comparte una promesa de renovación, usa `navigator.locks` si existe y corta a los 10 s.

### Áreas afectadas

- `backend/src/modules/auth/sesion.service.ts`: invalidación de hijos, cupo y purga (advertencias 1 y 2).
- `backend/src/modules/auth/reglaRotacion.ts`: umbrales y funciones puras.
- `backend/src/core/middlewares/limitadorRenovacion.ts` y `auth.routes.ts`: solo si se agrega el limitador por IP.
- `backend/tests/{reglaRotacion,rutasSesion,sesionPersistente,concurrenciaRenovacionSesion}.test.ts`.
- `frontend/src/components/Navbar.tsx`: advertencia 3.
- `frontend/src/api/sesion.ts` y `frontend/src/context/AuthContext.tsx`: advertencia 4 y comentario de la 1.
- `openspec/specs/autenticacion/spec.md`, mediante delta.

### Advertencia 1: sin `navigator.locks`, dos pestañas pueden quedarse con un token anulado

**Vigente.** `frontend/src/api/sesion.ts:159-163` ejecuta la renovación sin candado si falta `navigator.locks`. Web Locks solo existe en contextos seguros (HTTPS o localhost).

La gracia por sí sola no falla: dos renovaciones dentro de los 60 s crean hermanos válidos. El fallo aparece tras una respuesta perdida:

1. Una renovación con T0 llega al servidor (T0 queda usado y nace T1), pero la respuesta se pierde o supera los 10 s. Las pestañas conservan T0.
2. Pasados más de 60 s, las pestañas A y B renuevan a la vez con T0.
3. El servidor las ordena. Para A decide `respuesta_perdida` (`reglaRotacion.ts:51`), anula T1 y emite T2. Para B decide lo mismo, anula T2 (`sesion.service.ts:164-169`) y emite T3.
4. A recibe T2, ya anulado, y lo guarda (`sesion.ts:127-143`). B recibe T3, ve que lo guardado cambió y es del mismo usuario, y descarta T3.
5. En la siguiente renovación se presenta T2, un token invalidado: se revoca la sesión (`reglaRotacion.ts:38-40`) y se cierran las dos pestañas.

El comentario de `sesion.ts:159` no vale para este caso.

| Opción | A favor | En contra | Esfuerzo |
|---|---|---|---|
| A. Servidor: en `respuesta_perdida`, anular solo los hijos sin usar creados hace más de 60 s | Cubre cualquier cliente, sin migración | Quedan hermanos válidos (ya pasa con la gracia); modifica AUT-019 | Bajo |
| B. Cliente: candado propio sobre `localStorage` | No toca el servidor | No es atómico y no hay pruebas de frontend | Medio |
| C. Cliente: la última respuesta pisa lo guardado | Pocas líneas | El orden de llegada no garantiza el orden del servidor | Bajo, frágil |
| D. Elección de líder con `BroadcastChannel` | Coordina entre pestañas | Complejidad desproporcionada | Alto |

**Recomendación: A.** Hay que pasar `createdAt: ahora` en el `create` de `rotar` (`sesion.service.ts:177-179`) para filtrar y probar con el reloj de la prueba.

- **Specs:** modifica AUT-019 y AUT-025.
- **Migración:** no.
- **Pruebas:** RED en `unit` para el umbral. En `db`: pasados 5 minutos, dos renovaciones con T0 dejan T1 anulado y T2 y T3 utilizables, en secuencia y en paralelo.

### Advertencia 2: las renovaciones exitosas no tienen límite

**Vigente.** `limitadorRenovacion.ts:7-16` usa `skipSuccessfulRequests: true` y `auth.routes.ts:11` no tiene otro limitador. Cada renovación crea una fila.

La limpieza (`sesion.service.ts:184-189`) solo borra tokens con `usadoEn` de más de 30 días. Los tokens nunca usados no se borran mientras la sesión viva.

| Opción | A favor | En contra | Esfuerzo |
|---|---|---|---|
| A. Segundo limitador por IP que cuente todas las renovaciones | Simple, se prueba en `unit` | En memoria, afecta IP compartidas, no limita por sesión | Bajo |
| B. Cupo por sesión en la base, dentro de la transacción bloqueada; superado, 429 sin efectos | Persistente, no afecta a otros usuarios | No frena a quien abre sesiones nuevas | Medio |
| C. Purga: al rotar, borrar los tokens de la sesión creados hace más de 30 días aunque no se hayan usado, salvo el presentado | Elimina las huérfanas | No limita el ritmo; un anulado muy viejo da 401 sin revocar | Bajo |

**Recomendación: B + C**, con A como refuerzo opcional. El 429 no cierra la sesión en el cliente (AUT-024). El cupo se evalúa solo cuando la decisión es emitir. Cupo sugerido: 30 cada 15 minutos por sesión.

**Hueco relacionado:** el ingreso exitoso tampoco tiene límite y crea una sesión y un token (`auth.service.ts:81-84`). Para acotar el crecimiento total hace falta un máximo de sesiones activas por usuario.

- **Specs:** agrega AUT-028 (cupo) y, si se separa, AUT-029 (purga); modifica AUT-023.
- **Migración:** no.
- **Pruebas:** `unit` para el cupo y el 429; `db` para el 429 sin efectos, la ventana, el aislamiento entre sesiones y la purga.

### Advertencia 3: tras un cierre voluntario, el siguiente ingreso vuelve a la página anterior

**Vigente.** Causa identificada por lectura:

1. `Navbar.tsx:10-13` llama a `logout()` y después a `navigate("/login")`.
2. `logout` (`AuthContext.tsx:31-37`) actualiza con prioridad urgente, mientras React Router 7.18.7 envuelve el cambio de ubicación en `startTransition`.
3. React renderiza primero sin sesión y todavía en la ruta protegida. `ProtectedRoute.tsx:26-27` redirige a `/login` con `state.from`.
4. `LoginPage.tsx:15-22,45` vuelve a ese origen.

| Opción | A favor | En contra | Esfuerzo |
|---|---|---|---|
| A. `startTransition(() => { logout(); navigate("/login") })` en `Navbar` | Pocas líneas, AUT-014 intacto | Depende de las prioridades de React; exige verificación manual | Bajo |
| B. Marca de cierre voluntario en `AuthContext` | Explícita | Estado nuevo | Bajo a medio |
| C. `<BrowserRouter useTransitions={false}>` | Una línea | Cambia toda la navegación | Bajo |
| D. `LoginPage` ignora `from` si ingresa otro usuario | Cubre otras pestañas | No resuelve el mismo usuario | Medio |

**Recomendación: A**, con B como alternativa si el navegador no la confirma.

- **Specs:** modifica AUT-012 y AUT-026.
- **Migración:** no.
- **Pruebas:** lint, build y navegador.

### Advertencia 4: `leerSesion` borra claves y su nombre no lo indica

**Vigente.** `frontend/src/api/sesion.ts:66-75`; su único uso está en `AuthContext.tsx:6,17`.

| Opción | A favor | En contra | Esfuerzo |
|---|---|---|---|
| A. Renombrar a `restaurarSesionODescartar` | Cambio mínimo y explícito | Sigue escribiendo en el inicializador de `useState` | Bajo |
| B. Separar `descartarRestos()` y usar `consultarSesion` en el estado | Inicializador sin efectos | Dependencia de orden | Bajo |

**Recomendación: A.** Sin cambios de specs ni migración.

### Decisiones de producto

1. Cupo de renovaciones: valor por sesión (sugerido: 30 cada 15 minutos) y si se suma el limitador por IP.
2. Máximo de sesiones activas por usuario: si entra en este cambio.
3. Otras pestañas tras un cierre voluntario: si conservan la ubicación de origen (sugerencia: sí, como hoy).

### Pronóstico de líneas cambiadas

| Parte | Total |
|---|---|
| Advertencia 1 | 60-100 |
| Advertencia 2 (B + C) | 135-205 |
| Advertencia 3 | 5-15 |
| Advertencia 4 | 5-8 |
| Documentación | 10-20 |
| **Total** | **215-350** |

Opcionales: limitador por IP, 40 a 60; máximo de sesiones, 50 a 80. La fusión de specs al archivar suma unas 40 a 60. Riesgo frente al presupuesto de 400: medio, y alto con ambos opcionales.

### Riesgos

- Falta reproducir la carrera de la advertencia 1 (RED en `db`) y confirmar la corrección de la 3 en el navegador.
- Sin la base descartable, las advertencias 1 y 2 quedan sin evidencia.
- El limitador por IP está en memoria y depende de `TRUST_PROXY`.
- Las advertencias 1 y 2 tocan `rotar`; conviene implementarlas juntas y en ese orden.

### Lista para propuesta

Sí, una vez respondidas las decisiones.

---

## Segunda pasada: resto de los problemas abiertos

Verificado por lectura de código el 2026-12-03, sin ejecutar nada. `B/` es `backend/src` y `F/` es `frontend/src`. Detalle resumido también en Engram, `sdd/correccion-advertencias/explore`.

### Vigentes

| Origen | Punto | Evidencia | Corrección recomendada | Líneas |
|---|---|---|---|---|
| Sesión | Sesiones activas sin máximo (alcance aprobado; valor pendiente, sugerido 10) | `B/modules/auth/sesion.service.ts:40-56`, `auth.service.ts:81-84` | Bloquear la fila del usuario y borrar las menos usadas | 90-140 |
| multi-tenant W6 | "Mis reservas" expone campos internos | `B/modules/bookings/booking.service.ts:116-145` | Extender `vistaJugador.ts` | 110-170 |
| multi-tenant S3 | `update` sin negocio en el `where` (hoy en `edicion-canchas`) | `B/modules/admin/admin.service.ts:40-43,73-77` | Filtrar por negocio | 40-60 |
| multi-tenant S6 | El detalle público de cancha expone `negocioId` y `depositPercent` | `B/modules/courts/court.service.ts:43-51` | Mismo `select` que el listado | 30-50 |
| multi-tenant 403 y S5 | Reserva ajena responde 403 | `payment.service.ts:75-83`, `booking.service.ts:174-178` | 404 uniforme (decisión) | 80-130 |
| reserva-invitado W3 | El sondeo comparte el límite con pagar y cancelar | `F/pages/ReservaInvitadoPage.tsx:35`, `limitadorPublico.ts:32-34` | Limitador propio y pausa con la pestaña oculta | 50-80 |
| reserva-invitado W4 | La cuenta regresiva usa el reloj del navegador | `ReservaInvitadoPage.tsx:101,151,168-173` | `segundosRestantes` en la vista pública | 70-120 |
| reserva-invitado | `POST /bookings/admin/create` devuelve la fila completa | `booking.service.ts:353-375` | Lista blanca | 50-80 |
| Mercado Pago 4.1 | Carrera entre `desconectar` y el callback | `oauthMercadoPago.service.ts:73,97,106` | Columna `consumido_en` (migración) | 130-200 |
| Mercado Pago 4.2 | `state` pendientes sin tope | `oauthMercadoPago.service.ts:51-58` | Conservar los 5 más nuevos | 60-90 |
| Mercado Pago 4.3 | Webhook con 502 repetido | `payment.service.ts:307-327` | 200 ante un 404 (decisión; estado real no verificado) | 50-90 |
| Mercado Pago 4.4 | Pagos de la cuenta anterior solo en el log | `payment.service.ts:275-280,628-636` | Tabla de pagos en revisión y panel (opcional, decisión; migración) | 250-350 + 150-200 |
| Mercado Pago 4.5 | Clave de cifrado sin rotación | `B/core/config/cifrado.ts:15-16,52-62,94` | Clave anterior y recifrado (decisión) | 180-260 |
| multi-tenant W7 | El dueño de un negocio inactivo sigue operando | `B/core/middlewares/negocio.ts:9-20` | Decisión; posible `panel-super-admin` | 150-300 |
| Specs | RES-020, RES-030, ADM-011, PAG-024 y observaciones obsoletas | `reservas/spec.md:651,672,1020,1024`; `administracion/spec.md:352,365,691,710`; `pagos/spec.md:745` | Delta y edición de observaciones | 80-140 |
| Menores | `resolverNegocioFijo` sin uso; etiquetas de reembolso; cancelar desde el historial; comentario viejo; pruebas faltantes | `negocio.ts:70-71`; `F/pages/AdminDashboard.tsx:657-680,1303-1304`; `BookingsPage.tsx:237` | Incluir | ver E6, E9, E10 |
| Dependencias | Vulnerabilidades de desarrollo | Requiere ejecutar `npm audit` | Corregir sin saltos mayores | sin estimar |

Las advertencias marcadas "según informe" en los reportes (multi-tenant W3, W5, S4; anticipacion S1, S5; deuda-auditoria CAN-010) no se reverificaron.

### Fuera de este cambio o sin solución en código

- `registro-jugadores`: nombre en blanco y máximos en `auth.dto.ts`.
- `edicion-canchas`: `GET /admin/complexes` sin inactivas.
- `politica-cobro`: reserva con cuenta sin pago, reembolso real, `expires_in`.
- `calidad-ci`: pruebas del frontend.
- `despliegue`: `auto_return`, cookie `httpOnly`, limitadores en memoria, `docker build`.
- Sin código: reinstalar Git, rama `respaldo-be522a4`.

### Unidades de entrega propuestas

| N.º | Unidad | Líneas | Migración |
|---|---|---|---|
| E1 | Sesión: rotación sin `navigator.locks` y cupo | 160-280 | No |
| E2 | Sesión: purga y máximo de sesiones | 160-270 | No |
| E3 | Listas blancas: W6 y `admin/create` | 160-250 | No |
| E4 | Pertenencia: S3, S6 y 404 uniforme | 150-240 | No |
| E5 | OAuth: tope de `state` y carrera | 190-290 | Sí |
| E6 | Webhook 404 y `resolverNegocioFijo` | 70-130 | No |
| E7 | Rotación de la clave de cifrado | 180-260 | No |
| E8 | Página del invitado: W3 y W4 | 120-200 | No |
| E9 | Frontend menores | 55-100 | No |
| E10 | Pruebas faltantes y dependencias de desarrollo | 100-180 | No |
| E11 | Documentación y specs | 80-140 | No |
| E12 y E13 (opcionales) | Pagos en revisión y su sección del panel | 400-550 | Sí |

Total sin opcionales: unas 1.425 a 2.340 líneas; con opcionales, hasta unas 2.900.

### Decisiones pendientes

1. Un cambio o tres (sesión; pertenencia, listas blancas y página del invitado; Mercado Pago).
2. Máximo de sesiones y qué pasa al superarlo.
3. 404 en lugar de 403 para reservas ajenas.
4. 200 ante un 404 de Mercado Pago en el webhook.
5. Pagos en revisión: registrarlos o mantenerlos aceptados.
6. Rotación de la clave ahora o en `despliegue`.
7. Dueño de un negocio inactivo.
8. Mover S3 desde `edicion-canchas`.
9. Otras pestañas tras un cierre voluntario.
