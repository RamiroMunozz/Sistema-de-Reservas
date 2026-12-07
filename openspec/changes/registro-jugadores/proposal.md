# Propuesta: registro-jugadores

Cambio N.º 9 de `docs/producto/hoja-de-ruta.md`. Base: `desarrollo` en `42b47b6`. Fuente: `exploration.md` de este cambio (2026-12-07), verificada de nuevo contra el código en esta fase (ver "Verificación en el código").

## Intención

Un jugador no puede crear su cuenta desde la web: `POST /api/v1/auth/register` existe y funciona, pero no hay página, botón ni enlace que lo use (observación 1 de `autenticacion`). Además, el endpoint tiene huecos que hoy no se notan porque nadie lo llama desde la interfaz:

- Sin máximos de longitud: un valor largo llega a Prisma y responde 500.
- `min(2)` y `.email()` se aplican antes de `trim()`: un nombre de dos espacios se guarda vacío y un correo con espacios en los extremos probablemente se rechaza, contra AUT-002.
- Dos registros simultáneos con el mismo correo: el segundo recibe un `P2002` sin traducir (500 en vez de 409).
- La contraseña no tiene máximo y bcrypt solo usa los primeros 72 bytes.
- La barra muestra un nombre en blanco (`Navbar.tsx:66` lee `user.name`, que el servidor no envía) y el tipo `User` del frontend no coincide con la API.
- Al ingresar desde la barra estando en `/<slug>`, el jugador vuelve a `/` y pierde el negocio.

Además, el dueño hoy no puede contactar a un jugador con cuenta: el panel solo muestra el teléfono y el enlace de WhatsApp del invitado (ADM-016), y la vista del dueño limita el usuario a `id`, `firstName`, `lastName` y `email` (`bookings/vistaAdmin.ts:15-17`).

Por qué ahora: es el siguiente cambio de la hoja de ruta, y las cuatro correcciones previas ya están archivadas.

Éxito: un visitante crea su cuenta de jugador desde `/registro` (con teléfono obligatorio), queda con sesión y vuelve a la página donde estaba; el endpoint nunca responde 500 por datos largos, espacios o registros simultáneos; y el dueño ve el teléfono del jugador con cuenta y su enlace de WhatsApp como con los invitados.

## Decisiones confirmadas

El usuario aprobó estas decisiones el 2026-12-07. No se reabren.

| N.º | Punto | Resolución |
|---|---|---|
| 1 | Publicar antes de `politica-cobro` | Sí. Condición escrita en la hoja de ruta y en esta propuesta: el registro **no se ofrece a negocios reales** hasta `politica-cobro` (N.º 11), porque la reserva con cuenta nace `CONFIRMED` sin cobro ni limitador (`booking.service.ts:97-123`) |
| 2 | Teléfono | **Obligatorio** en el registro, con el mismo formato y la misma normalización que la reserva de invitado (`public/public.dto.ts`: quita espacios, guiones, paréntesis y un `+` inicial; de 8 a 15 dígitos). El panel del dueño muestra el teléfono del jugador con cuenta y el enlace de WhatsApp como con el invitado. La columna `users.phone` sigue opcional (las cuentas existentes no lo tienen): sin migración. El teléfono del alta de dueño (`negocios/negocio.dto.ts`) no cambia. Reemplaza la recomendación "opcional" de la exploración |
| 3 | Destino tras registrarse o ingresar desde la barra | Vuelve a la página donde estaba (cambia AUT-012) |
| 4 | Ubicación de "Crear cuenta" | Barra de navegación y página de ingreso; no en el modal de reserva de invitado |
| 5 | Confirmar contraseña | Sí: campo "Confirmar contraseña", validado en el frontend |
| 6 | Fuera de alcance | Verificación de correo, CAPTCHA, recuperación de contraseña y tope de registros exitosos |

## Alcance

### Dentro del alcance

- **T1. Validación del registro (backend, TDD estricto).**
  - `registerSchema`: `trim()` antes de validar en `email`, `firstName` y `lastName`; máximos de 255 (`email`) y 100 (`firstName`, `lastName`), alineados con las columnas (`schema.prisma:70-80`) y con `altaNegocioSchema`.
  - `phone` obligatorio, con el esquema de teléfono del invitado compartido (no copiado); se guarda normalizado (solo dígitos, entra en `VarChar(30)`). El mensaje de error nombra el campo `phone`, no `guestPhone`.
  - Contraseña de como máximo 72 bytes (UTF-8) al crearla; el ingreso no se limita (AUT-004 sin cambios), para no dejar afuera contraseñas ya guardadas.
  - `P2002` sobre el correo en `AuthService.register` se traduce al mismo 409 "El correo electrónico ya se encuentra en uso", siguiendo el patrón de `negocios/negocio.service.ts:11,71`.
  - Actualizar las pruebas que registran sin teléfono: `authRoles.test.ts:94`, `rutasSesion.test.ts:226`, `sesionPersistente.test.ts:1044` y `slugNegocio.test.ts:142`.
- **T2. Teléfono del jugador en el panel (backend con TDD estricto y frontend).**
  - `incluirParaVistaAdmin` agrega `phone` al `select` del usuario. Afecta las cuatro consultas de `booking.service.ts` (235, 258, 305, 353) y la de `payment.service.ts:170`, todas por `armarVistaAdmin`. Actualizar `respuestasListaBlanca.test.ts:293,297`.
  - `AdminDashboard.tsx`: la reserva con cuenta muestra el teléfono del usuario, si lo tiene, y el botón de WhatsApp (`BotonWhatsApp` y `utils/whatsapp.ts`), igual que la de invitado. Las cuentas sin teléfono se muestran como hoy, sin botón.
- **T3. Página de registro y navegación (frontend).**
  - `RegistroPage` en `/registro` (el slug ya está reservado, `negocios/slug.ts:12`): nombre, apellido, correo, teléfono (con el mismo prefijo `+54 9` que el formulario del invitado, `BookingsPage.tsx:267`), contraseña y "Confirmar contraseña". Al registrarse usa `login(data)` de `AuthContext` sin cambios y navega al destino.
  - Función de destino compartida entre `LoginPage` y `RegistroPage` (hoy `destinoTrasIngresar` es local de `LoginPage.tsx:15-22`), que también excluye `/registro` como origen.
  - "Crear cuenta" e "Iniciar sesión" en la barra pasan la ubicación actual como origen; los enlaces cruzados entre `/login` y `/registro` conservan el origen recibido.
  - `Navbar` muestra `firstName` y `lastName`; el tipo `User` (`types/index.ts:137-144`) refleja la respuesta real.
  - Sin redirección automática cuando ya hay sesión (competiría con `navigate`, como en AUT-026).
- **Documentación y specs.** Condición de la decisión 1 en la fila 9 de `docs/producto/hoja-de-ruta.md`; observaciones 1, 8 y 10 de `autenticacion` actualizadas.

### Fuera del alcance

- Verificación de correo, CAPTCHA, recuperación de contraseña y tope de registros exitosos (decisión 6); se revisan en `despliegue`.
- Que el 409 revele si un correo está registrado: se mantiene (AUT-001).
- Teléfono del alta de dueño y longitud de la contraseña en el ingreso.
- Completar el teléfono de las cuentas existentes o pedirlo después del registro.
- Botón "Crear cuenta" en el modal de reserva de invitado.
- Cobro o limitador de la reserva con cuenta: es `politica-cobro` (N.º 11).
- Pruebas automáticas del frontend: `calidad-ci` (N.º 14).

## Capacidades

### Capacidades nuevas

Ninguna. La página de registro es un requisito nuevo dentro de `autenticacion`, no una capacidad nueva.

### Capacidades modificadas

- `autenticacion`:
  - AUT-001: `phone` obligatorio en el cuerpo; escenario de dos registros simultáneos con el mismo correo (409, una sola cuenta).
  - AUT-002: `trim()` antes de validar; máximos 255/100; teléfono con el formato y la normalización de RES-024; contraseña de como máximo 72 bytes al crearla.
  - AUT-012: tras ingresar o registrarse desde la barra, vuelve a la página de origen (incluido `/<slug>`); `/registro` no es destino; se conserva el comportamiento tras un cierre voluntario (AUT-026).
  - Requisito nuevo (siguiente número libre, AUT-031): página de registro en el frontend (campos, confirmación de contraseña, errores 400/409/429 con `utils/mensajeDeError.ts`, enlaces cruzados con `/login`, botón en la barra y nombre visible en la barra).
  - Observaciones 1, 8 y 10.
- `administracion`:
  - ADM-008: el usuario de cada reserva incluye `phone`.
  - ADM-016 (y la referencia de ADM-012/ADM-013 a las reservas con cuenta): la reserva con cuenta muestra el teléfono y el botón de WhatsApp cuando el usuario tiene teléfono.
- `reservas`:
  - RES-013 y RES-016: el usuario de la vista del dueño incluye `phone` (`reservas/spec.md:472,585,600`).
- `negocios`: solo si se confirma el punto abierto 1 (NEG-007, contraseña del alta de dueño también con máximo de 72 bytes).

## Enfoque

Enfoque A de la exploración: página `RegistroPage` separada, con la función de destino compartida, en lugar de pestañas dentro de `LoginPage` (mezclaría dos formularios, no daría `/registro` propio y arriesgaría AUT-012).

- **Backend, TDD estricto.** Primero las pruebas RED (incluida la de correo con espacios, para confirmar el hueco 4 de la exploración, que es inferido), después los esquemas. El esquema de teléfono se extrae de `public.dto.ts` a un módulo compartido con el nombre del campo como parámetro, sin cambiar el comportamiento ni los mensajes de la reserva de invitado (`datosInvitado.test.ts` y `reservaInvitadoCrear.test.ts` deben seguir en verde sin cambios). El `P2002` se traduce en el servicio, no en el controlador.
- **Panel.** Un solo punto de cambio en el backend (`incluirParaVistaAdmin`); en el frontend se reutiliza `armarEnlaceWhatsApp`, que ya descarta lo que no es dígito, así que los teléfonos viejos con `+` o espacios (por ejemplo, los de la semilla) también arman un enlace válido.
- **Frontend.** Sin pruebas automáticas: lint, build y prueba manual en el navegador (backend en 3100 contra `reservas_prueba` y `vite preview` en 4173, sin tocar los servidores abiertos), incluida la barra en pantalla chica.
- **Entrega.** Commits secuenciales en `desarrollo` (`stacked-to-main`, sin PR), uno o más por tramo, cada tramo dentro de unas 400 líneas. El usuario hace los commits.

### Tamaño estimado

| Tramo | Contenido | Líneas |
|---|---|---|
| T1 | DTO, teléfono compartido, `P2002`, pruebas nuevas y actualizadas | 170-240 |
| T2 | Vista del dueño, prueba de lista blanca y panel | 80-140 |
| T3 | Página, utilidad de destino, rutas, barra, tipos, enlaces y hoja de ruta | 260-320 |
| Total | | 510-700 |

Riesgo contra el presupuesto de 400: alto para el total, bajo por tramo. La estrategia vigente (`ask-on-risk`) obliga a decidir la cadena antes de aplicar; la propuesta recomienda los tres tramos anteriores.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/src/modules/auth/auth.dto.ts` | Modificado | `registerSchema` con `trim()` primero, máximos, teléfono obligatorio y contraseña de 72 bytes |
| `backend/src/modules/public/public.dto.ts` | Modificado | El esquema de teléfono pasa a un módulo compartido, sin cambiar su comportamiento |
| `backend/src/core/validacion/` | Nuevo o modificado | Esquema de teléfono compartido (ubicación a definir en el diseño) |
| `backend/src/modules/auth/auth.service.ts` | Modificado | `P2002` del correo a 409 |
| `backend/src/modules/bookings/vistaAdmin.ts` | Modificado | `phone` en el usuario de la vista del dueño |
| `backend/tests/*` | Modificado y nuevo | Registro con teléfono; pruebas de validación, carrera y lista blanca |
| `frontend/src/pages/RegistroPage.tsx` | Nuevo | Página `/registro` |
| `frontend/src/pages/LoginPage.tsx` | Modificado | Usa la función de destino compartida; enlace a `/registro` |
| `frontend/src/utils/` | Nuevo | Función de destino compartida |
| `frontend/src/App.tsx` | Modificado | Ruta `/registro` |
| `frontend/src/components/Navbar.tsx` | Modificado | "Crear cuenta", origen en "Iniciar sesión" y nombre real |
| `frontend/src/types/index.ts` | Modificado | Tipo `User` y `phone` en el usuario de la reserva del dueño |
| `frontend/src/pages/AdminDashboard.tsx` | Modificado | Teléfono y WhatsApp de la reserva con cuenta |
| `docs/producto/hoja-de-ruta.md` | Modificado | Condición de la decisión 1 |
| `openspec/specs/{autenticacion,administracion,reservas}` | Modificado al archivar | Delta specs de este cambio |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Cualquiera puede crear una cuenta y bloquear turnos `CONFIRMED` sin pagar | Alta si se ofrece a negocios reales | Condición escrita: no se ofrece a negocios reales hasta `politica-cobro` |
| Extraer el esquema de teléfono cambia los mensajes o el comportamiento de la reserva de invitado | Media | Las pruebas existentes del invitado deben pasar sin cambios |
| `trim()` antes de `.email()` cambia el orden de los errores o los mensajes de AUT-002 | Baja | Pruebas RED de cada regla antes de cambiar el esquema |
| El teléfono del jugador queda visible para el dueño de cada negocio donde reserva | Media | Es la decisión 2; ver el punto abierto 2 sobre el aviso en el formulario |
| Las reservas que crea el dueño a nombre de su propia cuenta muestran su teléfono y un WhatsApp hacia sí mismo | Baja | El diseño revisa el titular de RES-016 y decide si se omite el botón en ese caso |
| La barra no se adapta a pantallas chicas con un botón más | Media | Prueba manual en el navegador en ancho de móvil |
| El frontend no tiene pruebas automáticas | Media | Lint, build y prueba manual guiada por los escenarios de AUT-012 y del requisito nuevo |
| Pasar el origen desde la barra choca con AUT-026 (cierre voluntario) | Baja | El cierre lleva a `/login` sin origen; un clic posterior en la barra es una navegación nueva. El diseño lo fija con un escenario |

## Plan de reversa

Cada tramo es uno o más commits independientes en `desarrollo`, sin migraciones:

- T3: `git revert` de sus commits; quita la página y los enlaces y deja el endpoint como queda tras T1.
- T2: `git revert`; la vista del dueño vuelve a los cuatro campos del usuario y el panel deja de mostrar el teléfono de la cuenta.
- T1: `git revert`; el registro vuelve a aceptar cuentas sin teléfono. Las cuentas creadas mientras tanto conservan su teléfono normalizado, que es válido para el esquema anterior.

Si ya se integró en `main`, se revierte en `desarrollo` y se vuelve a integrar por fast-forward. Las delta specs se fusionan recién al archivar, así que no hay que revertir specs vigentes antes de eso.

## Dependencias

- Base de datos descartable `reservas_prueba` (puerto 5434) para `npm test`.
- Ninguna dependencia externa nueva.
- `politica-cobro` (N.º 11) es requisito para **ofrecer** el registro a negocios reales, no para implementarlo.

## Criterios de éxito

- [ ] `POST /auth/register` responde 400 (no 500) con valores largos, nombres en blanco, teléfono ausente o inválido y contraseña de más de 72 bytes; acepta y normaliza un correo con espacios en los extremos.
- [ ] Dos registros simultáneos con el mismo correo dan un 201 y un 409, y queda una sola cuenta.
- [ ] El ingreso con una contraseña existente de más de 72 bytes sigue funcionando.
- [ ] Las pruebas del invitado pasan sin cambios después de extraer el esquema de teléfono.
- [ ] La vista del dueño incluye `user.phone`, y el panel muestra el teléfono y el WhatsApp de la reserva con cuenta cuando existe.
- [ ] Desde `/<slug>`, "Crear cuenta" y "Iniciar sesión" en la barra vuelven a `/<slug>` con sesión; la barra muestra el nombre real.
- [ ] Tras un cierre voluntario, el siguiente ingreso desde `/login` sigue navegando a `/` (AUT-026).
- [ ] `test:unit`, `npm test`, `tsc --noEmit`, lint y build en verde; prueba manual en el navegador hecha.
- [ ] La hoja de ruta registra la condición de la decisión 1.

## Puntos abiertos para el orquestador

No bloquean la propuesta; afectan a las delta specs.

1. **Máximo de 72 bytes en el alta de dueño (NEG-007).** `contrasenaSchema` se comparte con `altaNegocioSchema`, y `slugNegocio.test.ts:139-163` exige que ambos den los mismos mensajes. La decisión dice "al crear la contraseña", y el alta de dueño también la crea. Recomendación: aplicarlo en `contrasenaSchema` (cubre los dos y conserva la igualdad que prueba ese test) y agregar NEG-007 a las capacidades modificadas. La alternativa es limitar solo el registro y romper esa igualdad.
2. **Aviso en el formulario de registro.** Con la decisión 2, el teléfono queda visible para el dueño de cada negocio donde el jugador reserve. Recomendación: un texto breve bajo el campo ("Lo verá el negocio donde reserves, para contactarte"). Es texto de interfaz; si el usuario no lo quiere, se omite.

## Verificación en el código

Comprobado en esta fase sobre `42b47b6`:

- `auth.dto.ts:10-26`: `.email()` y `min(2)` antes de `.trim()`; `phone: z.string().optional()`; sin máximos. `contrasenaSchema` (líneas 4-8) se exporta y la usa `slugNegocio.test.ts`.
- `auth.service.ts:18-61`: busca el correo antes de crear y no captura `P2002`; guarda `dto.phone` tal cual.
- `public.dto.ts:5-32`: `normalizarTelefono` y `telefonoSchema` (no exportado), con mensaje "guestPhone debe tener entre 8 y 15 dígitos".
- `vistaAdmin.ts:13-19`: usuario limitado a `id`, `firstName`, `lastName`, `email`; lo usan `booking.service.ts` (4 consultas) y `payment.service.ts:170`. `respuestasListaBlanca.test.ts:293` fija esas cuatro claves.
- `AdminDashboard.tsx:147-165`: `BotonWhatsApp` sale si no hay `guestPhone`; `utils/whatsapp.ts` arma `https://wa.me/<dígitos>`.
- `LoginPage.tsx:15-22`: `destinoTrasIngresar` local; `Navbar.tsx:66` lee `user?.name`; `Navbar.tsx:78` enlaza a `/login` sin estado.
- Registro sin teléfono: `authRoles.test.ts:94` (servicio, fallará en tipos), `rutasSesion.test.ts:226`, `sesionPersistente.test.ts:1044` y `slugNegocio.test.ts:142`. La semilla (`prisma/seed.ts:51,69`) crea usuarios con Prisma directo y ya tiene teléfono; ningún script ni el frontend llaman al registro.
- `negocio.service.ts:11,71`: patrón existente para identificar un `P2002` por campo.
