# Propuesta: correccion-sesion

## Intención

La revisión de `sesion-persistente` dejó cuatro advertencias abiertas, y la exploración (`exploration.md`) encontró un hueco más: un usuario puede tener sesiones activas sin límite. Hay que corregirlas antes de ofrecer el sistema:

1. **Sin `navigator.locks`, dos pestañas pueden perder la sesión.** Después de una "respuesta perdida", dos renovaciones simultáneas con el mismo token hacen que una pestaña guarde un reemplazo que el servidor ya anuló. En la siguiente renovación se revoca la sesión y se cierran las dos pestañas. Pasa fuera de HTTPS y de `localhost`, donde no existe Web Locks.
2. **Las renovaciones exitosas no tienen límite.** Cada renovación crea una fila. El limitador actual solo cuenta los fallos, y la limpieza no borra los tokens que nunca se usaron.
3. **Tras cerrar sesión, el siguiente ingreso vuelve a la página anterior.** `logout()` se aplica antes que la navegación a `/login`, así que `ProtectedRoute` redirige con `state.from` y `LoginPage` vuelve a ese origen.
4. **`leerSesion` borra claves y su nombre no lo dice.**
5. **Sesiones activas sin máximo.** Cada ingreso exitoso crea una sesión y un token, sin tope por usuario.

Lo que se busca: una sesión que no se pierde sin motivo, un crecimiento acotado de filas por sesión y por usuario, y un cierre de sesión que no deje rastros de la página anterior.

## Alcance

### Dentro del alcance

- **Advertencia 1 (servidor).** En el caso "respuesta perdida" (AUT-019), anular solo los reemplazos sin usar emitidos hace más de 60 segundos. Los más recientes siguen válidos, igual que ya pasa con la gracia de AUT-018. `rotar` pasa a fijar `createdAt` con el reloj del servicio para poder filtrar y probarlo. Se corrige el comentario de `frontend/src/api/sesion.ts` (línea 159 aprox.), que hoy describe mal este caso.
- **Advertencia 2 (servidor).**
  - Cupo de 30 renovaciones exitosas cada 15 minutos por sesión, contado en la base dentro de la transacción ya bloqueada por sesión. Solo se evalúa cuando la decisión es emitir un token. Al superarlo responde 429 sin efectos: no marca el token como usado, no emite otro y no revoca la sesión. En el cliente, el 429 ya conserva la sesión (AUT-024).
  - Sin limitador adicional por IP.
  - Purga: al rotar, borrar los tokens de la sesión usados hace más de 30 días y los nunca usados creados hace más de 30 días, salvo el token presentado y los que tienen un reemplazo emitido hace menos de 15 minutos (para que la purga no libere cupo).
- **Máximo de 10 sesiones activas por usuario.** Al crear una sesión nueva (ingreso o registro) que supere el máximo, se cierra la sesión menos usada. El ingreso nunca se rechaza por este motivo. Se serializa por usuario para que dos ingresos simultáneos no dejen 11 sesiones.
- **Advertencia 3 (cliente, solo la pestaña que cierra).** En `Navbar.tsx`, ejecutar `logout()` y `navigate("/login")` dentro de un mismo `startTransition`. Si en el navegador no se confirma la corrección, se usa una marca de cierre voluntario en `AuthContext`. Las otras pestañas no cambian: siguen yendo a `/login` y conservan la ubicación de origen.
- **Advertencia 4.** Renombrar `leerSesion` a `restaurarSesionODescartar` (`frontend/src/api/sesion.ts` y su único uso en `AuthContext.tsx`).
- Delta spec de `autenticacion` y la documentación que mencione los nombres o reglas que cambian.

### Fuera del alcance

- **Resto del inventario de la "Segunda pasada"** de `exploration.md`. Se reparte en dos cambios SDD posteriores:
  - **Pertenencia, respuestas y página del invitado:** W6 ("Mis reservas" con campos internos), S3 (`update` sin negocio), S6 (detalle público de cancha), 403 frente a 404 de reservas ajenas (S5), W3 y W4 de la página del invitado, lista blanca de `POST /bookings/admin/create`, `resolverNegocioFijo` sin uso, menores del frontend, pruebas faltantes, specs obsoletas (RES-020, RES-030, ADM-011, PAG-024) y W7 (dueño de un negocio inactivo).
  - **Mercado Pago:** carrera entre `desconectar` y el callback (4.1), tope de `state` (4.2), webhook con 502 repetido (4.3), pagos de la cuenta anterior (4.4) y rotación de la clave de cifrado (4.5).
- **Vulnerabilidades de las dependencias de desarrollo** (`npm audit`): quedan fuera de este cambio.
- **Limitador de renovaciones por IP:** descartado por decisión del usuario.
- **Advertencia 1 en el cliente** (candado propio sobre `localStorage`, `BroadcastChannel`, etc.): la corrección es solo del servidor.
- **Cambiar el destino de las otras pestañas** tras un cierre voluntario.
- Pendientes de otros cambios de la hoja de ruta: `registro-jugadores`, `edicion-canchas`, `politica-cobro`, `calidad-ci` (pruebas del frontend) y `despliegue` (cookie `httpOnly`, limitadores en memoria).

## Capacidades

### Capacidades nuevas

Ninguna. Todo cae en el dominio existente `autenticacion`.

### Capacidades modificadas

- `autenticacion`:
  - **AUT-019** (respuesta perdida): solo se anulan los reemplazos sin usar emitidos hace más de 60 segundos.
  - **AUT-025** (una sola renovación a la vez): aclarar qué garantiza el servidor cuando el navegador no tiene Web Locks.
  - **AUT-023** (límite de renovaciones fallidas): agregar la referencia al nuevo cupo por sesión. El escenario "Renovaciones exitosas" (más de 30 exitosas responden 200) hoy contradice el cupo y debe ajustarse.
  - **AUT-016** (sesión y token de refresco): crear una sesión puede cerrar la menos usada del mismo usuario.
  - **AUT-012** (sesión en el cliente) y **AUT-026** (cierre de sesión en el cliente): después de un cierre voluntario, el siguiente ingreso en esa pestaña no vuelve a la página anterior.
  - **Agregados sugeridos** (la numeración final la fija `sdd-spec`): AUT-028, cupo de renovaciones por sesión; AUT-029, purga de tokens viejos de la sesión; AUT-030, máximo de 10 sesiones activas por usuario.

## Enfoque

- **Orden.** Las advertencias 1 y 2 tocan `rotar` (`sesion.service.ts`). Se hacen juntas y en ese orden. Las reglas puras (umbral de 60 s y cupo) van en `reglaRotacion.ts`, con RED en `unit`. Después se prueban contra la base descartable (`db`).
- **Advertencia 1.** La decisión `respuesta_perdida` no cambia. Lo que cambia es el `updateMany` de invalidación: filtra por `createdAt` anterior a `ahora - 60 s` y sin `usadoEn`.
- **Advertencia 2.** Contar los tokens de la sesión creados en los últimos 15 minutos dentro de la transacción con `pg_advisory_xact_lock` de la sesión. Si el conteo es 30 o más, se lanza un error 429 antes de cualquier escritura. Para el 429 se reutiliza el detalle "Demasiados intentos. Probá de nuevo más tarde.". La purga va en la misma transacción.
- **Máximo de sesiones.** En el alta de sesión (`sesion.service.ts`, usado por `auth.service.ts`), serializar por usuario (bloqueo de la fila del usuario o un `pg_advisory_xact_lock` propio). Después, contar las sesiones activas (no revocadas ni vencidas) y revocar las menos usadas hasta dejar 10, la nueva incluida. "Menos usada" se interpreta como la de actividad más antigua (última renovación o, si nunca renovó, creación). `sdd-spec` y `sdd-design` lo deben confirmar.
- **Advertencia 3.** `startTransition` en `Navbar.tsx`. Se verifica a mano en el navegador; si falla, se usa la marca en `AuthContext` (alternativa ya aprobada).
- **Advertencia 4.** Renombre mecánico.
- **Sin migración.** Las columnas necesarias ya existen (`createdAt`, `usadoEn`, revocación y vencimiento de la sesión). `sdd-design` debe confirmar si conviene un índice para el conteo por sesión y fecha. Si hiciera falta, sería la única migración y se avisaría antes.
- **TDD estricto en el backend:** `cd backend && npm run test:unit` para iterar y `npm test` solo contra la base descartable `reservas_prueba`. El frontend no tiene pruebas: lint, build y verificación en el navegador.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/src/modules/auth/sesion.service.ts` | Modificado | Invalidación filtrada, cupo, purga y máximo de sesiones |
| `backend/src/modules/auth/reglaRotacion.ts` | Modificado | Umbrales y funciones puras |
| `backend/src/modules/auth/auth.service.ts` | Modificado (posible) | Alta de sesión con máximo por usuario |
| `backend/tests/{reglaRotacion,rutasSesion,sesionPersistente,concurrenciaRenovacionSesion}.test.ts` | Modificado | Pruebas `unit` y `db` nuevas |
| `frontend/src/components/Navbar.tsx` | Modificado | `startTransition` en el cierre |
| `frontend/src/context/AuthContext.tsx` | Modificado | Renombre; marca de cierre solo si hace falta |
| `frontend/src/api/sesion.ts` | Modificado | Renombre y comentario corregido |
| `openspec/changes/correccion-sesion/specs/autenticacion/spec.md` | Nuevo | Delta spec |
| `.claude/skills/dominio-reservas/SKILL.md`, `docs/` | Modificado (menor) | Solo si nombran lo que cambia |

## Pronóstico y entrega

| Unidad | Contenido | Líneas |
|---|---|---|
| U1 | Advertencia 1 (servidor) y comentario del cliente | 60-100 |
| U2 | Advertencia 2: cupo y purga | 135-205 |
| U3 | Máximo de 10 sesiones activas | 90-140 |
| U4 | Advertencias 3 y 4 (frontend) | 15-30 |
| Docs | Delta spec y documentación | 10-20 |
| **Total** | | **310-495** |

La fusión de specs al archivar suma unas 40 a 60 líneas más. **Riesgo frente al presupuesto de 400: alto.** Con la estrategia "preguntar si hay riesgo", hay que decidir antes del apply cómo se corta la entrega. La propuesta es un commit por unidad en `desarrollo` (U1 y U2 juntas o seguidas, porque tocan `rotar`), con una revisión por tramo de unas 400 líneas. Los commits los hace el usuario y no hay PR.

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| La carrera de la advertencia 1 no se reproduce en `db` y no hay RED observable | Media | Prueba con reloj controlado: pasados 5 minutos, dos renovaciones con T0, en secuencia y en paralelo; no se declara RED sin observarlo |
| Sin la base descartable, las advertencias 1 y 2 y el máximo quedan sin evidencia | Media | Correr `npm test` contra `reservas_prueba` recién sembrada antes de cerrar cada unidad |
| `startTransition` no corrige el destino en el navegador | Media | Alternativa ya aprobada: marca de cierre voluntario en `AuthContext` |
| El cupo cierra la sesión de un usuario legítimo | Baja | El 429 no tiene efectos y el cliente conserva la sesión (AUT-024); 30 cada 15 minutos está muy por encima del uso normal |
| Dos ingresos simultáneos superan el máximo | Media | Serializar por usuario dentro de la transacción y probarlo en paralelo en `db` |
| Cerrar "la menos usada" cierra la sesión que el usuario sigue usando | Baja | Ordenar por actividad más reciente; confirmar el criterio en specs |
| El conteo por sesión es lento sin índice | Baja | Revisarlo en el diseño; solo se agrega una migración si hace falta |
| La entrega supera las 400 líneas | Alta | Entrega por unidades (ver Pronóstico) |

## Plan de reversa

- Cada unidad es un commit separado en `desarrollo`: se revierte con `git revert <commit>` sin tocar las demás. Primero U3, después U2 y U1; U4 es independiente.
- No hay migración prevista, así que no hace falta revertir datos. Las filas que borró la purga y las sesiones que cerró el máximo no se recuperan, pero eso solo obliga a esos usuarios a volver a iniciar sesión.
- Si se agregara un índice, su migración se revierte con una migración nueva que lo borre, nunca con `migrate reset` sobre una base con datos.
- La delta spec se descarta borrando `openspec/changes/correccion-sesion/` antes de archivar.

## Dependencias

- Base descartable `reservas_prueba` (puerto 5434) con migraciones y semilla, para las pruebas `db`.
- Un navegador fuera de un contexto seguro (por ejemplo, la IP de la red local) para reproducir la advertencia 1 a mano si se quiere, y cualquier navegador para la advertencia 3.

## Criterios de éxito

- [ ] Tras una respuesta perdida, dos renovaciones simultáneas con el mismo token dejan a ambas pestañas con un token válido y la sesión vigente (prueba `db`).
- [ ] La renovación número 31 de una sesión dentro de 15 minutos responde 429 sin efectos, y otra sesión del mismo usuario no se ve afectada.
- [ ] Al rotar, se borran los tokens de la sesión usados hace más de 30 días y los nunca usados creados hace más de 30 días, salvo el presentado y los que tienen un reemplazo emitido hace menos de 15 minutos.
- [ ] Un usuario nunca tiene más de 10 sesiones activas, incluso con ingresos simultáneos, y el ingreso número 11 responde 200 y cierra la sesión menos usada.
- [ ] Después de un cierre voluntario, el siguiente ingreso en esa pestaña lleva a la página por defecto, no a la anterior (verificado en el navegador).
- [ ] `leerSesion` ya no existe; `restaurarSesionODescartar` la reemplaza.
- [ ] `npm run test:unit`, `npm test` contra la base descartable y `npx tsc --noEmit` en el backend, y `npm run lint` y `npm run build` en el frontend, en verde.
