# Propuesta: sesión persistente

## Intención

Hoy la sesión de un usuario dura 15 minutos contados desde que inicia sesión, sin importar si está usando el sistema. Pasado ese plazo:

- El panel del dueño sigue visible, pero muestra datos vacíos o viejos, sin avisar (`AdminDashboard.tsx` solo hace `console.error`).
- El jugador y el dueño tienen que volver a ingresar cada 15 minutos.
- El cierre de sesión es solo local: el servidor no puede revocar nada.

Esto hace que el sistema no se pueda ofrecer a un negocio real: un dueño no puede atender el panel durante una jornada sin que se le corte la sesión.

El objetivo es que la sesión dure mientras el usuario la use al menos una vez cada 30 días, que se renueve sola sin que el usuario lo note y que se pueda revocar desde el servidor.

## Decisiones ya tomadas por el usuario

- Se usa un token de refresco (refresh token).
- El token de acceso sigue durando 15 minutos y se renueva automáticamente.
- La sesión vence si pasan 30 días sin uso, y es revocable.
- Por ahora el token de refresco se guarda en `localStorage`. La cookie `httpOnly` se revisa en el cambio `despliegue`.
- Pagos, webhook de Mercado Pago, reserva de invitado y OAuth de Mercado Pago no se modifican.
- Quienes ya tengan una sesión abierta deberán ingresar una vez más.

## Alcance

### Incluido

1. **Modelo de sesión en la base.** Tablas nuevas de sesión y de token de refresco. El token es opaco y solo se guarda su hash SHA-256 (el mismo criterio que `modules/public/tokenAcceso.ts`). Al borrar un usuario se borran sus sesiones (cascada).
2. **Migración aditiva**, solo con tablas nuevas, sin tocar `users` ni las restricciones manuales existentes.
3. **Emisión del token de refresco** en el inicio de sesión y en el registro: la respuesta suma `refreshToken` a la forma actual.
4. **`POST /api/v1/auth/refresh`.** Recibe el token de refresco, lo rota (entrega uno nuevo y el anterior deja de servir) y devuelve un token de acceso nuevo. Relee de la base el rol y el negocio del usuario, así un cambio de rol o la baja del usuario surten efecto en la próxima renovación.
5. **Rotación con detección de reúso.** Gracia de 60 segundos para pedidos casi simultáneos y para una respuesta que se perdió en la red. Si alguien usa un token viejo cuyo reemplazo ya se usó, se revoca la sesión completa. La decisión corre en una transacción con bloqueo de fila (`FOR UPDATE`).
6. **`POST /api/v1/auth/logout`.** Revoca la sesión en el servidor. Responde 204 siempre, aunque la sesión no exista o ya esté cerrada.
7. **Vencimiento por inactividad.** La sesión vence a los 30 días sin renovaciones. Cada renovación extiende el plazo.
8. **Limitador propio para `refresh`:** 30 fallos cada 15 minutos, separado del de registro e inicio de sesión (AUT-010 no cambia).
9. **Cliente (frontend):**
   - Guarda el token de refresco en `localStorage`.
   - Interceptor de respuestas en `api/axios.ts`: ante un 401, renueva y reintenta el pedido una sola vez.
   - Una sola renovación a la vez, compartida entre pedidos y entre pestañas (promesa compartida y `navigator.locks`).
   - Solo un 400 o un 401 de la renovación cierra la sesión. Un error de red o un 5xx no la cierra.
   - El cierre de sesión llama a `logout` en el servidor y limpia los datos locales.
   - Las pestañas se sincronizan: cerrar sesión o renovar en una se refleja en las demás (evento `storage`).
   - `LoginPage` vuelve a la página de origen después de ingresar (hoy siempre va a `/`).
10. **Sesiones previas.** Una sesión guardada sin token de refresco se trata como cerrada: el usuario ingresa una vez más.
11. **Documentación:** spec `autenticacion` (delta), `docs/operacion/variables-entorno.md` o el documento de operación que corresponda (rotar `JWT_SECRET` ya no cierra las sesiones), glosario si aplica, y la hoja de ruta.
12. **Corrección documental en `reservas`.** La observación 12 de `openspec/specs/reservas/spec.md` está desactualizada. Se verificó contra `frontend/src/pages/MyBookingsPage.tsx`:
    - Dice que ofrece "Cancelar" en reservas `COMPLETED`. Falso: el botón solo aparece en `PENDING` o `CONFIRMED` no iniciadas (líneas 158-161), como ya exige RES-021.
    - Las demás afirmaciones de esa observación también están desactualizadas: hay rótulos por estado (líneas 27-32), se muestran los minutos con `getUTCMinutes()` (líneas 151-156) y la fecha usa `timeZone: "UTC"` (línea 149).
    - Ver "Pendiente para el orquestador", punto 1.

### Fuera de alcance

- Recuperación de contraseña y verificación de correo.
- Pantalla para ver o cerrar sesiones abiertas, y "cerrar todas las sesiones".
- Cookie `httpOnly` para el token de refresco (se revisa en `despliegue`).
- Consultar la base en cada pedido para validar el token de acceso: `authenticate` sigue confiando en el token durante sus 15 minutos (observación 5 de `autenticacion`, acotada a ese plazo).
- Unificar el formato de los 401 (`{ message }` frente a `{ detail }`, observación 4).
- Página de registro en el frontend.
- Cualquier cambio en pagos, webhook, reserva de invitado u OAuth de Mercado Pago.
- Rotación de `JWT_SECRET` y de la clave de cifrado de Mercado Pago.

## Capacidades

### Capacidades nuevas

Ninguna. La sesión persistente es parte del dominio `autenticacion`.

### Capacidades modificadas

- `autenticacion`:
  - **AUT-001 y AUT-004:** la respuesta de registro e inicio de sesión suma `refreshToken`.
  - **AUT-006:** se quita "No se emite refresh token"; el token de acceso sigue en 15 minutos.
  - **AUT-012:** el cliente guarda también el token de refresco; una sesión sin él se trata como cerrada; `isAuthenticated` deja de depender solo del token de acceso; la vuelta a la página de origen al ingresar.
  - **AUT-013:** el cliente renueva ante un 401 y reintenta una vez.
  - **Requisitos nuevos (AUT-016 en adelante):** renovación con rotación, detección de reúso y gracia de 60 segundos; vencimiento por 30 días sin uso; cierre de sesión en el servidor (204 idempotente); limitador de `refresh`; renovación única compartida entre pestañas; sincronía del cierre entre pestañas.
  - **"Fuera de alcance" y observaciones 2, 3 y 5:** se actualizan al archivar.
- `reservas`: sin cambios de requisitos. Solo se corrige el texto de la observación 12 (ver punto 12 del alcance).

## Enfoque

Se sigue el diseño previo aprobado por el usuario y registrado en `exploration.md`.

- **Backend.** Un servicio de sesión (`modules/auth/`) concentra la emisión, la rotación y la revocación. La regla de rotación (¿se acepta este token, se trata como respuesta perdida o se revoca la sesión?) se aísla en una función pura que se prueba sin base. El controlador solo maneja HTTP. El error de reúso se lanza después de confirmar la transacción, para que la revocación quede guardada.
- **Frontend.** Un pequeño almacén de sesión maneja las claves de `localStorage`. El interceptor de respuestas usa ese almacén y una sola renovación compartida. `AuthContext` escucha el evento `storage`.
- **Pruebas.** TDD estricto en el backend: la función de rotación y el servicio en `unit`; la concurrencia de la rotación y la cascada en `db`, contra la base descartable. El frontend no tiene pruebas (cambio `calidad-ci`): se verifica con lint, build y una prueba manual en el navegador.

### Entrega estimada (presupuesto de 400 líneas por unidad)

| Unidad | Contenido | Líneas aprox. |
|---|---|---|
| S1 | Esquema, migración, función de rotación y servicio de sesión | 350 |
| S2 | Rutas, controlador, DTO, limitador, cambios en login y registro | 300 |
| S3 | Cliente: almacén, interceptor, contexto, cierre y vuelta al origen | 320 |
| S4 | Documentación, specs y observación 12 de `reservas` | 80 |

El total (unas 1.050 líneas) supera las 400, así que con la estrategia "preguntar si hay riesgo" se entrega en cuatro unidades, cada una con un commit del usuario en `desarrollo`, sin PR.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/prisma/schema.prisma` | Modificado | Modelos de sesión y token de refresco, relación con `User` |
| `backend/prisma/migrations/<nueva>/migration.sql` | Nuevo | Solo crea tablas e índices |
| `backend/src/modules/auth/` (`auth.routes.ts`, `auth.controller.ts`, `auth.service.ts`, `auth.dto.ts`) | Modificado | Rutas `refresh` y `logout`; login y registro devuelven `refreshToken` |
| `backend/src/modules/auth/` (servicio y regla de sesión) | Nuevo | Emisión, rotación, revocación y vencimiento |
| `backend/src/core/middlewares/` | Nuevo | Limitador de `refresh` |
| `backend/src/core/config/security.ts` | Sin cambio de vigencia | El acceso sigue en 15 minutos |
| `backend/tests/` | Nuevo | Pruebas `unit` y `db`; `archivosConBase.ts` si hay pruebas con base |
| `frontend/src/api/axios.ts` | Modificado | Interceptor de respuestas y renovación única |
| `frontend/src/context/AuthContext.tsx` | Modificado | Token de refresco, sincronía entre pestañas, cierre en el servidor |
| `frontend/src/pages/LoginPage.tsx` | Modificado | Vuelve a `state.from` |
| `frontend/src/components/Navbar.tsx` | Modificado | El cierre llama al servidor |
| `openspec/specs/reservas/spec.md` | Modificado | Solo el texto de la observación 12 |
| `docs/` | Modificado | Operación (`JWT_SECRET`), hoja de ruta, bitácora |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Dos pestañas renuevan a la vez y una cierra la sesión por error | Media | Renovación única con `navigator.locks` y promesa compartida; gracia de 60 s en el servidor; prueba `db` de concurrencia |
| Una respuesta de renovación se pierde y el usuario queda afuera | Media | La regla de "respuesta perdida" acepta el token viejo si su reemplazo nunca se usó |
| La migración borra restricciones manuales (EXCLUDE, CHECK, trigger) | Baja | Generar con `prisma migrate diff`, revisar el SQL y rechazar cualquier `DROP`; aplicar primero en `reservas_prueba` |
| El token de refresco en `localStorage` queda expuesto ante una falla XSS | Media | Riesgo aceptado por ahora; se revisa la cookie `httpOnly` en `despliegue`; el token se rota y el reúso revoca la sesión |
| Rotar `JWT_SECRET` ya no cierra las sesiones | Baja | Documentarlo en operación; las sesiones se cierran con `logout` o al vencer |
| Un cambio de rol tarda hasta 15 minutos en surtir efecto | Baja | La renovación relee rol y negocio; el plazo queda documentado |
| La tabla de sesiones crece con sesiones vencidas | Baja | Se decide en el diseño si se purgan y cuándo |
| Un error de red se interpreta como sesión inválida | Media | Solo un 400 o 401 de `refresh` cierra la sesión |

## Plan de reversa

1. **Código:** revertir los commits de las unidades S1 a S4 en `desarrollo` (cada unidad es un commit propio, así que se pueden revertir por separado, de la última a la primera).
2. **Base de datos:** la migración solo agrega tablas. Hay dos opciones:
   - Dejar las tablas sin uso: no afectan al código anterior.
   - O crear una migración nueva que las borre (Prisma 5 no tiene migraciones "hacia atrás"). Perder esas filas solo obliga a ingresar de nuevo.
   Antes de aplicar la migración en la base de desarrollo (puerto 5433) se hace un respaldo con `pg_dump` dentro del contenedor.
3. **Clientes abiertos:** el frontend anterior ignora la clave del token de refresco en `localStorage` y el campo `refreshToken` de las respuestas, así que una vuelta atrás no rompe a nadie: como mucho, el usuario ingresa de nuevo.
4. Si solo falla el cliente (S3), se puede revertir S3 y dejar el backend: las rutas nuevas no molestan al cliente viejo.

## Seguridad de la migración

- Generar el SQL con `prisma migrate diff` (no `migrate dev`, que no corre en una terminal no interactiva).
- Revisar que el SQL solo tenga `CREATE TABLE`, índices y claves foráneas con `ON DELETE CASCADE` hacia `users`.
- Rechazar cualquier línea que toque `bookings_sin_solapamiento`, `bookings_horario_valido`, `users_un_dueno_por_negocio`, `users_negocio_segun_rol`, `conexiones_mercadopago_tokens_segun_estado` o el trigger `bookings_negocio_coherente`.
- Aplicar primero en `reservas_prueba` (5434) y correr `npm test`; luego respaldar la base de desarrollo y aplicarla ahí con `migrate deploy`.
- Comprobar después con `prisma migrate diff` que no queda diferencia entre el esquema y la base.

## Dependencias

- Ninguna externa. `navigator.locks` está disponible en los navegadores actuales; el diseño define qué hacer si falta.
- Base descartable `reservas_prueba` disponible para las pruebas `db`.

## Criterios de éxito

- [ ] Un usuario que usa el sistema al menos una vez cada 30 días no vuelve a ingresar.
- [ ] Con el token de acceso vencido, el siguiente pedido se renueva y se reintenta sin que el usuario lo note.
- [ ] Dos pestañas abiertas renuevan a la vez sin cerrar la sesión.
- [ ] Reusar un token de refresco ya reemplazado (fuera de la gracia de 60 s) revoca la sesión.
- [ ] `logout` revoca la sesión en el servidor; un `refresh` posterior responde 401.
- [ ] Cerrar sesión en una pestaña la cierra en las demás.
- [ ] Una sesión guardada antes del cambio pide ingresar una sola vez.
- [ ] Un cambio de rol o la baja del usuario se aplican en la siguiente renovación.
- [ ] Al ingresar desde una ruta protegida, el usuario vuelve a esa ruta.
- [ ] Pagos, webhook, reserva de invitado y OAuth de Mercado Pago sin cambios (sus pruebas siguen en verde).
- [ ] `npm run test:unit`, `npm test` (base descartable) y `npx tsc --noEmit` en el backend; `npm run lint` y `npm run build` en el frontend, todos sin errores.
- [ ] La observación 12 de `reservas` describe el comportamiento real de `MyBookingsPage`.

## Pendiente para el orquestador

1. **Observación 12 de `reservas`.** Se pidió corregir solo la afirmación sobre "Cancelar" en `COMPLETED`, pero las otras tres afirmaciones de esa observación también están desactualizadas (ver punto 12 del alcance). Hay que confirmar con el usuario si se corrige solo la frase de "Cancelar" o se reescribe la observación entera. Además, como "Observaciones" no es un requisito, no entra en una delta spec: se propone editar `openspec/specs/reservas/spec.md` directamente en S4.
2. **Negocio inactivo al renovar.** No está decidido qué hace `refresh` si el negocio del dueño está inactivo (¿renueva, responde 401 o 403?). No bloquea la propuesta; afecta a la spec y al diseño.
