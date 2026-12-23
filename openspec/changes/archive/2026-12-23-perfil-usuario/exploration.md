## Exploración: perfil-usuario (N.º 20), base `76f362f`, 2026-12-23

### Estado actual

**Modelo** (`backend/prisma/schema.prisma:77-94`): `User` tiene `email` (único, 255), `passwordHash`, `firstName` y `lastName` (100), `phone` (`String?`, 30), `role`, `negocioId`, `updatedAt`. El teléfono es opcional en la base para todos los roles; no hay unicidad sobre él. Restricciones SQL: un dueño por negocio y negocio solo para `DUENO`. **No hace falta migración** mientras el correo no sea editable.

**Autenticación**
- Rutas: solo `register`, `login`, `refresh` y `logout` (`auth/auth.routes.ts:9-12`). No existe ningún endpoint de perfil ni de contraseña.
- Validadores (`auth/auth.dto.ts`): `contrasenaSchema` (l. 11-19, exportado: 8 caracteres, una mayúscula, un número, 72 bytes); `nombreDeCuentaSchema` (l. 22-30, **no exportado**: recorte, 2 a 100); `telefonoSchema(campo)` (`core/validacion/telefono.ts:14-22`, 8 a 15 dígitos, normaliza). La regla del correo está en línea (l. 33-41).
- El alta de dueño no usa esas reglas: nombre con `trim` después del largo y teléfono libre de hasta 30, opcional (`negocios/negocio.dto.ts:61-71`).
- Hash bcrypt de 12 rondas (`core/config/security.ts:6,44-53`).
- JWT de 15 minutos con `userId`, `role` y `negocioId` (dueño); sin nombre, teléfono ni id de sesión (`security.ts:12-25,55-60`). Editar el nombre no deja nada viejo en el token. `authenticate` no consulta la base (`core/middlewares/auth.ts:17-24`).
- Límites por IP: `limitadorAutenticacion`, 10 fallos en 15 minutos, una sola instancia para registro e ingreso (`core/middlewares/limitadorAutenticacion.ts:7-16`); renovación, 30 (`limitadorRenovacion.ts`).
- Sesiones: token de refresco opaco con hash SHA-256, rotación con gracia de 60 s, cupo de 30, máximo de 10 sesiones (`auth/sesion.service.ts`, `reglaRotacion.ts`, `limiteSesiones.ts:2`). Orden de bloqueos: fila de `users` y después `sesiones_usuario` (`sesion.service.ts:54-66`). No existe "revocar todas menos una"; la revocación es `revocadaEn` (l. 74-77, 132-135). La sesión se ubica desde cualquier token de su cadena (l. 122-127).
- Forma del usuario en ingreso y renovación: `{ id, email, firstName, lastName, role }`, sin teléfono (`auth.service.ts:107-113`, `sesion.service.ts:25-31`).

**Frontend**
- `api/sesion.ts` es el único dueño de `token`, `refreshToken` y `user` en `localStorage`; `guardarSesion` avisa a la pestaña (l. 95-100) y el evento `storage` a las demás (l. 195-210). `AuthContext.tsx:22-31` relee ante el aviso. No existe una función para actualizar solo `user`: hay que agregarla.
- La renovación reemplaza `user` con datos frescos (`sesion.ts:152-156`): otros dispositivos ven el nombre nuevo en su próxima renovación.
- **El interceptor no renueva ante un 401 en ninguna URL que empiece con `/auth/`** (`api/axios.ts:39-45`), más amplio que AUT-013 (registro, ingreso, renovación y cierre). Endpoints de perfil bajo `/auth/` fallarían a los 15 minutos sin renovar.
- La barra muestra nombre y apellido como `span` sin enlace (`components/Navbar.tsx:113-124`); el `SUPER_ADMIN` no tiene esa opción (`utils/opcionesNavegacion.ts:19`).
- Rutas fijas replicadas en cuatro lugares: `App.tsx:25-49`, `utils/negocioActual.ts:32`, `frontend/index.html:11` y `backend/src/modules/negocios/slug.ts:7-20`; `scripts/coherencia-temas.mjs:61-80` compara las del frontend. **`perfil` no es slug reservado**: un negocio podría tenerlo hoy y la ruta fija lo taparía.
- El teléfono del registro se escribe como 10 dígitos con `+54 9` fijo (`utils/telefono.ts:2-16`, `pages/RegistroPage.tsx:167-193`).

**Uso de nombre y teléfono en otras partes**
- Las reservas con cuenta no copian nombre ni teléfono: la vista del dueño los lee del `User` actual (`bookings/vistaAdmin.ts:15-21`). Editar el perfil **cambia también las reservas pasadas** en grilla, detalle, historial (`AdminDashboard.tsx:202-206,1909-1910`) y el enlace de WhatsApp (l. 215-232). Las de invitado guardan instantánea y no cambian.
- El nombre del dueño aparece en sus cargas manuales; su teléfono no se muestra en ningún lado (l. 227).
- Topes por titular: la cuenta se cuenta por `userId` y el invitado por `guestPhone` (`bookings/bloqueoCancha.ts:81-84`). Cambiar el teléfono no afecta ningún tope.

**Roles y datos antiguos**: la semilla deja al dueño y al `SUPER_ADMIN` sin teléfono y al jugador con `+5492604998877` sin normalizar (`prisma/seed.ts:39-59`); el `SUPER_ADMIN` tiene contraseña fija de desarrollo (l. 33). ADM-016 ya contempla teléfonos con símbolos y cuentas sin teléfono.

### Áreas afectadas
- Nuevo `backend/src/modules/perfil/` (routes, controller, service, dto); `app.ts`; `auth.dto.ts` (exportar validadores); `auth.service.ts` y `sesion.service.ts` (revocación y guarda de la carrera); limitador nuevo; `negocios/slug.ts`.
- Frontend: nueva `pages/PerfilPage.tsx`, `App.tsx`, `Navbar.tsx`, `opcionesNavegacion.ts`, `negocioActual.ts`, `index.html`, `api/sesion.ts`, `context/AuthContext`, `types/index.ts`, `utils/telefono.ts`.
- Specs: `autenticacion` (nuevos AUT-032+; modificar AUT-016), `administracion` (ADM-057: hoy dice "texto, no enlace"), `negocios` (NEG-003), skill `dominio-reservas`.

### Enfoques

**Endpoints**
| Opción | A favor | En contra |
|---|---|---|
| A. `/api/v1/perfil` (`GET`, `PATCH`) y `PUT /api/v1/perfil/contrasena` (recomendada) | El interceptor renueva sin tocarlo; la identidad sale del token; módulo propio | Módulo nuevo |
| B. `/api/v1/auth/perfil` | Junto a la autenticación | Exige cambiar la exclusión de `axios.ts` (riesgo sobre AUT-013) |
| C. `/api/v1/usuarios/:id` | REST clásico | Id enviado por el cliente, contrario a las reglas |

Sin `requireRole`: solo `authenticate`; el usuario es siempre `req.user.userId`. `PATCH` parcial con `z.object` (descarta `role`, `email`, `negocioId`), como `edicionNegocioSchema`. `phone` se agrega solo a la respuesta de perfil, no a la sesión.

**Sesiones al cambiar la contraseña**
| Opción | A favor | En contra |
|---|---|---|
| A. Revocar las demás y conservar la actual (recomendada) | Sin carrera con la renovación; sin tokens nuevos | El cliente envía el `refreshToken` en el cuerpo; no rota la cadena actual |
| B. Revocar todas y emitir una nueva | Rota todo | Una renovación de otra pestaña puede recibir 401 antes de que se guarden los tokens nuevos y cerrar la sesión (`sesion.ts:158-169`); hay que tomar el mismo Web Lock |
| C. No revocar | Mínimo | Quien conozca la contraseña anterior sigue dentro; inaceptable |

Con A: el `refreshToken` debe corresponder a una sesión activa de ese usuario; si no, 400 sin cambios. Los JWT de acceso ya emitidos en otros dispositivos siguen valiendo hasta 15 minutos (AUT-006, observación 5 de la spec); revocarlos al instante exigiría `tokenVersion` y consulta en cada petición: no recomendado.

**Concurrencia (necesaria)**: `login` compara la contraseña fuera de la transacción (`auth.service.ts:91-105`), así que un ingreso con la contraseña vieja en vuelo puede crear una sesión después de la revocación. Solución: el cambio bloquea la fila de `users` (`FOR NO KEY UPDATE`, mismo orden que `crearSesion`), actualiza el hash y revoca; el ingreso y el propio cambio releen `passwordHash` tras el bloqueo y rechazan si cambió. bcrypt queda fuera de la transacción. Contra la renovación no hace falta nada más: `rotar` bloquea la fila de sesión y relee (l. 154-198).

**Límite y códigos**: contraseña actual incorrecta responde **400** con "La contraseña actual es incorrecta." (precedente de 400 de negocio en RES-004); un 401 dispararía renovación y reintento (doble intento) y 403 sugiere rol. Limitador propio por `userId` (después de `authenticate`), 10 fallos en 15 minutos, 429 con el texto vigente. `passwordActual`: solo no vacía (hay contraseñas antiguas de más de 72 bytes); `passwordNueva`: `contrasenaSchema`. Registrar una línea de log sin datos sensibles.

**Página o ventana**: página `/perfil` protegida (recomendada): dos formularios, administradores de contraseñas, enlace directo, y la reutiliza el N.º 22. Una ventana con `VentanaDialogo` evita reservar el slug pero queda apretada en móvil. Acceso: convertir el nombre de la barra en enlace (no agrega ancho a 768 px; en el menú móvil, fila de 44 px). El tema sale solo: `/perfil` entra como pantalla "otra" (negocio de la barra).

**Refrescar el usuario**: nueva `actualizarUsuarioGuardado(user)` en `sesion.ts` que reescriba solo `user` y avise; las demás pestañas ya reaccionan. Una renovación en curso puede reponer el nombre anterior hasta la siguiente (cosmético); tomar el mismo candado lo evita.

**Teléfono en el formulario**: si el guardado (normalizado) es `549` + 10 dígitos, precargar los 10; en otro formato, mostrarlo como texto y dejar el campo vacío; enviar `phone` solo si el usuario escribe uno. Así una cuenta antigua puede editar su nombre sin verse obligada a reescribir el teléfono.

### Pruebas
Base: `registroJugador.test.ts`, `rutasSesion.test.ts` (simula `sesion.service`), `sesionPersistente.test.ts` y `concurrenciaRenovacionSesion.test.ts` (con base; incluye el máximo y `lock_timeout`), `payloadJwt.test.ts`, `slugNegocio.test.ts`. Faltan: DTO de perfil; `GET`/`PATCH` (por rol, sin token, campos ignorados, teléfono normalizado, cuenta sin teléfono); cambio de contraseña (actual incorrecta, débil, igual, 72 bytes, 429 por cuenta); revocación (otras sí, actual no, otros usuarios intactos); carreras con ingreso, renovación y doble cambio; reserva de `perfil`. Las pruebas con base se agregan a `tests/clasificacion/archivosConBase.ts`. Frontend sin pruebas: guion en navegador y `verificar:temas`, `verificar:paleta`, lint y build.

### Recomendación y tramos (líneas estimadas, con pruebas)
1. T1 backend perfil `GET`/`PATCH` y slug reservado: 450 a 700.
2. T2 backend contraseña, revocación, carreras y límite: 600 a 900.
3. T3 frontend página de datos, ruta, barra y refresco de sesión: 300 a 450.
4. T4 frontend formulario de contraseña: 150 a 250.
Total 1.500 a 2.300. T1 y T2 superan las 400: con `ask-on-risk` hay que consultar antes de aplicar (subdividir o `size:exception`).

### Decisiones del usuario
1. **Correo editable**: recomendado NO (solo lectura hasta el N.º 22). Editarlo sin verificar permite errores de tipeo que dejan la cuenta irrecuperable, ocupar el correo de otra persona (409 y enumeración de cuentas) y secuestro con una sesión abierta (mitigable pidiendo la contraseña, no los tipeos). Esperar a la verificación no agrega código ahora; el N.º 22 puede sumarlo con correo pendiente y confirmación (requiere migración).
2. **Sesiones al cambiar la contraseña**: recomendado cerrar las demás y conservar la actual.
3. **Perfil para `SUPER_ADMIN`**: recomendado SÍ (es la única forma de cambiar su contraseña; agrega la opción en su barra).
4. **Teléfono por rol**: recomendado obligatorio para `JUGADOR` (no se puede borrar) y opcional para `DUENO` y `SUPER_ADMIN`; las cuentas antiguas pueden guardar el nombre sin tocar el teléfono.
5. **Reservas anteriores al editar**: recomendado que reflejen los datos actuales (sin instantánea ni migración).
6. **Ruta `/perfil`**: recomendado reservar `perfil`, comprobando antes que ningún negocio lo use como slug o dirección anterior.

Menor (puede resolverse en la propuesta): rechazar una contraseña nueva igual a la actual (recomendado) y no pedir contraseña para editar nombre o teléfono.

### Riesgos
Carrera ingreso contra cambio; endpoints bajo `/auth/` sin renovación; slug `perfil` ya usado; hasta 15 minutos de acceso residual; sin verificación de teléfono; presupuesto superado en backend. La interfaz actual mezcla voseo y tuteo: los textos nuevos deben seguir un registro neutro.

### No verificado
Base de datos real (slugs `perfil`, teléfonos antiguos): no se consultó. `keyGenerator` por usuario en `express-rate-limit` 8 (confirmar con Context7 en el diseño). No se ejecutaron pruebas ni el navegador; el ancho a 768 px es inferencia del código. CodeGraph no tiene índice en el repositorio.
