# Propuesta: perfil-usuario

Cambio N.º 20 de la hoja de ruta. Base: `desarrollo` en `76f362f`. Fuente: `exploration.md` de este cambio. Backend y frontend, sin migración. No se ejecutaron pruebas ni se consultó ninguna base para esta propuesta.

## Intención

Una persona con cuenta no puede corregir su nombre ni su teléfono, ni cambiar su contraseña: solo existen registro, ingreso, renovación y cierre de sesión. Un teléfono mal escrito deja al dueño sin forma de contactar al jugador, y quien sospecha que otra persona conoce su contraseña no puede hacer nada.

**Resultado buscado:** cada usuario consulta sus datos, corrige nombre, apellido y teléfono, y cambia su contraseña con la sesión iniciada; al hacerlo, los demás dispositivos dejan de tener acceso.

## Decisiones del usuario (2026-12-23, no se reabren)

El correo se muestra pero **no se edita**. Se reconsidera en el N.º 22 `recuperacion-contrasena`, junto con la verificación de correo.

Además, confirmó los cinco supuestos de la exploración, con un cambio en el 3: el teléfono es obligatorio para **todos** los roles.

| N.º | Decisión | Consecuencia |
|---|---|---|
| 1 | Al cambiar la contraseña se cierran las demás sesiones y la actual sigue abierta | Los otros dispositivos deben ingresar de nuevo, pero un token de acceso ya emitido en ellos vale hasta 15 minutos más |
| 2 | Los tres roles tienen perfil, incluido `SUPER_ADMIN` | El `SUPER_ADMIN` gana una opción en la barra; sin perfil, no tendría forma de cambiar su contraseña desde el sistema |
| 3 | El teléfono es obligatorio para `JUGADOR`, `DUENO` y `SUPER_ADMIN`, y no se puede vaciar | Los datos personales no se guardan sin un teléfono válido, ni siquiera para cambiar solo el nombre (ver "Teléfono y cuentas antiguas") |
| 4 | Las reservas anteriores muestran los datos actuales del usuario, como hoy, sin guardar una copia | Al editar el nombre o el teléfono, el dueño los ve cambiados también en turnos ya jugados |
| 5 | Página `/perfil`, enlazada desde "Mi Perfil" en la barra; `perfil` pasa a ser slug reservado | Ningún negocio puede usar esa dirección, y si alguno ya la usa hay que resolverlo antes (ver "Slug `perfil`") |

## Criterios técnicos fijados

- La contraseña nueva no puede ser igual a la actual. Se compara contra el hash guardado y no solo el texto: una contraseña antigua de más de 72 bytes equivale, para bcrypt, a sus primeros 72.
- Editar nombre o teléfono no pide la contraseña.
- La contraseña actual incorrecta responde **400**, no 401: un 401 dispararía la renovación y el reintento.
- Los endpoints quedan **fuera de `/auth/`**: el interceptor no renueva en esas rutas y el perfil fallaría al vencer el token de acceso.
- Hay guarda contra la carrera entre un ingreso con la contraseña anterior y el cierre de sesiones.
- El límite de intentos del cambio de contraseña es por usuario, no por IP.
- Sin migración: la columna del teléfono sigue admitiendo nulo por las cuentas antiguas.

## Alcance

### Dentro del alcance

- Consulta y edición del perfil propio, y cambio de contraseña con cierre de las demás sesiones.
- Página `/perfil` con dos formularios independientes y acceso desde la barra, en línea y en el menú.
- Actualización inmediata del nombre en la sesión guardada y en las demás pestañas.
- Reserva del slug `perfil`.
- Delta specs de `autenticacion`, `administracion` y `negocios`.
- Al cerrar: hoja de ruta, glosario, `docs/arquitectura/vision-general.md` (rutas) y skill `dominio-reservas`.

### Fuera del alcance

- Editar o verificar el correo, y recuperar la contraseña (N.º 22).
- Borrar la cuenta, foto y preferencias.
- Lista visible de sesiones y "cerrar todas las sesiones".
- Panel del `SUPER_ADMIN` (N.º 21) y edición de cuentas ajenas.
- Invalidar al instante los tokens de acceso ya emitidos.
- El teléfono en el alta de dueño por la plataforma (`backend/src/modules/negocios/negocio.dto.ts`), donde sigue siendo opcional y sin validar. **Desfase conocido** con la decisión 3, para el N.º 21 `panel-super-admin`.
- Normalizar en bloque los teléfonos antiguos: cada uno se normaliza cuando su titular guarda.
- Pruebas automáticas del frontend (`calidad-ci`, N.º 23).

## Enfoque

### API

Módulo nuevo `backend/src/modules/perfil/`. Exige sesión, no rol; el usuario es siempre el del token y ningún id viene del cliente.

| Endpoint | Entrada | Respuesta |
|---|---|---|
| `GET /api/v1/perfil` | Ninguna | 200 con id, correo, nombre, apellido, teléfono y rol; nunca el hash |
| `PATCH /api/v1/perfil` | `firstName`, `lastName` y `phone`, los tres obligatorios | 200 con el perfil vigente; 400 con `errors` |
| `PUT /api/v1/perfil/contrasena` | `passwordActual`, `passwordNueva` y `refreshToken` de la sesión actual | 204 sin cuerpo; 400; 429 |

- Nombre, apellido, teléfono y contraseña nueva usan las reglas del registro (AUT-002), sin copiarlas. `passwordActual` solo debe ser no vacía.
- `email`, `role`, `negocioId` y cualquier otro campo enviado al `PATCH` se ignoran.
- `phone` omitido, nulo, vacío o inválido responde 400 con el campo `phone` y no guarda nada, para cualquier rol. Exigir los tres campos hace cumplir la regla sin depender de lo que haya guardado.
- El teléfono se agrega solo a la respuesta del perfil: la forma del usuario en ingreso y renovación no cambia.

### Teléfono y cuentas antiguas

- **Sin teléfono** (hoy, el dueño y el `SUPER_ADMIN` de la semilla): lo completa la primera vez que guarda sus datos. Mientras tanto usa el sistema con normalidad, ve su perfil y puede cambiar la contraseña, que es una operación aparte.
- **Guardado sin normalizar:** se muestra. Si es válido, se normaliza al guardar; si no lo es, se pide corregirlo.

### Cambio de contraseña y sesiones

1. bcrypt corre fuera de la transacción.
2. La transacción bloquea la fila del usuario (el mismo orden de bloqueos que `crearSesion`), relee el hash y rechaza si cambió mientras tanto.
3. Comprueba que el `refreshToken` sea de una sesión activa **de ese usuario**; si no, 400 sin cambios.
4. Guarda el hash nuevo y revoca las demás sesiones en la misma transacción. La actual conserva sus tokens.
5. Se registra una línea de log con el id del usuario y la cantidad de sesiones cerradas, sin contraseñas ni tokens.

**Guarda del ingreso:** hoy `login` compara la contraseña y después crea la sesión sin volver a mirar el hash. Pasa a releerlo tras el bloqueo y, si cambió, responde el 401 "Credenciales inválidas" vigente, sin sesión ni token de acceso.

**Límite:** 10 intentos fallidos en 15 minutos por usuario, con el mensaje 429 vigente y un contador independiente del de ingreso y del de renovación.

### Slug `perfil`

Reservarlo no solo impide usarlo en adelante. El resolutor del negocio público rechaza los slugs reservados (`backend/src/core/middlewares/negocio.ts:49`), por lo que un negocio que ya lo usara respondería 404. Antes de T1a, en cada base donde se despliegue, se ejecuta esta consulta de solo lectura:

```sql
SELECT 'vigente' AS origen, id::text, slug FROM negocios WHERE slug = 'perfil'
UNION ALL
SELECT 'anterior', id::text, slug FROM negocio_direcciones_anteriores WHERE slug = 'perfil';
```

- **Sin filas:** se continúa.
- **Con filas, vigente o anterior:** el cambio se detiene y decide el usuario; no se renombra ningún negocio en silencio. Hay dos salidas: acordar con el dueño otra dirección, sabiendo que los enlaces `/perfil` ya compartidos dejan de funcionar porque el alias tampoco se resuelve; o usar otra ruta para la página (por ejemplo, `/mi-perfil`).

### Frontend

- `PerfilPage.tsx`, protegida para cualquier rol: "Datos personales", con el correo de solo lectura, y "Contraseña" (actual, nueva y confirmación).
- "Mi Perfil" reemplaza al nombre en la barra y enlaza a `/perfil`; en el menú, una fila de 44 px o más. El `SUPER_ADMIN` gana esa opción.
- Tras guardar, una función nueva de `api/sesion.ts` reemplaza solo el `user` guardado y avisa a las pestañas, sin tocar los tokens y sin reponer una sesión ya cerrada.
- El teléfono usa el campo del registro (`+54 9` fijo y 10 dígitos). Si el guardado equivale a `549` más 10 dígitos, se precargan esos 10. Si es válido en otro formato, se muestra como texto y se envía tal cual, salvo que el usuario escriba uno nuevo. Si falta o no es válido, el formulario lo indica y pide completarlo.
- La ruta fija se agrega en los tres lugares del frontend que la replican (`App.tsx`, `negocioActual.ts` e `index.html`). El tema sale de las reglas vigentes.
- Textos nuevos en registro neutro y solo tokens `--tema-*`.

## Capacidades

### Capacidades nuevas

Ninguna como dominio.

### Capacidades modificadas

`autenticacion`, requisitos nuevos:

| Requisito | Contenido |
|---|---|
| AUT-032 | Consulta del perfil propio |
| AUT-033 | Edición de nombre, apellido y teléfono, este último obligatorio para todos los roles, y cuentas antiguas |
| AUT-034 | Cambio de contraseña: validación, códigos y contraseña igual a la actual |
| AUT-035 | Cierre de las demás sesiones y concurrencia con ingreso, renovación y otro cambio |
| AUT-036 | Límite de intentos del cambio de contraseña por usuario |
| AUT-037 | Página de perfil: datos personales |
| AUT-038 | Página de perfil: formulario de contraseña |

Requisitos modificados:

| Requisito | Hoy | Cambio |
|---|---|---|
| AUT-003 | El hash no sale en registro ni ingreso | Tampoco en el perfil |
| AUT-014 | Rutas protegidas: `/mis-reservas` y `/admin` | Suma `/perfil`, con sesión de cualquier rol |
| AUT-016 | Sesiones independientes, salvo el máximo de AUT-030 | Segunda excepción: el cambio de contraseña |
| AUT-027 | Las pestañas reflejan el cierre y la renovación | También la edición del perfil |
| ADM-057 | Nombre y apellido como "texto, no enlace"; `SUPER_ADMIN` sin esa opción | Enlace a `/perfil` para los tres roles |
| NEG-003 | La lista mínima de slugs no incluye `perfil` | La incluye, con su escenario |

Revisados sin cambio de texto: AUT-006, AUT-010, AUT-013, AUT-022, AUT-030, AUT-031, ADM-016, ADM-056, ADM-059 y NEG-029 (sus reglas para "cualquier otra" pantalla ya cubren `/perfil`). `reservas`, `canchas` y `pagos` no se modifican.

## Áreas afectadas

| Área | Impacto | Tramo |
|---|---|---|
| `backend/src/modules/perfil/` (rutas, controlador, servicio, DTO), `backend/src/app.ts` | Nuevo / Modificado | T1a, T1b, T2b, T2c |
| `backend/src/modules/negocios/slug.ts` | Modificado | T1a |
| `backend/src/modules/auth/auth.dto.ts` | Modificado (exporta la regla del nombre) | T1b |
| `backend/src/modules/auth/auth.service.ts`, `sesion.service.ts` | Modificado | T2a |
| `backend/src/core/middlewares/` (limitador por usuario) | Nuevo | T2c |
| `backend/tests/` y `tests/clasificacion/archivosConBase.ts` | Nuevo / Modificado | T1a a T2c |
| `frontend/src/pages/PerfilPage.tsx` | Nuevo | T3, T4 |
| `frontend/src/App.tsx`, `components/Navbar.tsx`, `utils/opcionesNavegacion.ts`, `utils/negocioActual.ts`, `utils/telefono.ts`, `api/sesion.ts`, `types/index.ts`, `frontend/index.html`, `frontend/scripts/coherencia-temas.mjs` | Modificado | T3 |

## Tramos y presupuesto

Un commit del usuario por tramo en `desarrollo`, sin PR. Líneas cambiadas estimadas (adiciones más borrados), con pruebas, que en el backend pesan del 75 al 90 %:

| Orden | Tramo | Estimado | Riesgo contra 400 | Estado si se detiene ahí |
|---|---|---|---|---|
| 1 | T1a Slug reservado, módulo y `GET /perfil` | 170-280 | Bajo | Lectura propia; sin interfaz |
| 2 | T1b `PATCH /perfil` | 240-380 | Medio | Edición completa por API |
| 3 | T2a Guarda del ingreso y "revocar las demás sesiones" en `SesionService`, con pruebas de carrera | 220-350 | Bajo a medio | Sin efecto visible: nadie cambia aún la contraseña |
| 4 | T2b Servicio de cambio de contraseña, sin ruta, con pruebas con base | 250-400 | Medio | Código sin exponer |
| 5 | T2c DTO, limitador y ruta `PUT`, con pruebas HTTP | 220-380 | Medio | Cambio de contraseña completo por API |
| 6 | T3 Página de datos, ruta, barra y refresco del usuario | 300-450 | Medio a alto | Perfil sin sección de contraseña |
| 7 | T4 Formulario de contraseña | 150-250 | Bajo | Cambio completo |
| | Total | 1.550-2.490 | Alto: tramos separados | |

- **Por qué este corte es seguro:** la ruta de contraseña se expone recién en T2c, cuando ya existen la guarda, la revocación y el límite. T2a, T2b y T2c no se reordenan.
- T3 se puede dividir si la medición lo pide: primero la ruta, la barra y la página de solo lectura; después, la edición.
- En cambios anteriores los tramos con base superaron lo estimado. Con `ask-on-risk`, se consulta al usuario si el pronóstico de tareas o la medición de un tramo superan 400.

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Un ingreso con la contraseña anterior crea una sesión después del cierre | Baja, impacto alto | Relectura del hash tras el bloqueo; pruebas de carrera en los dos órdenes |
| Interbloqueo o espera entre cambio, ingreso y renovación | Baja | Mismo orden de bloqueos y `lock_timeout` vigente; prueba simultánea |
| Hasta 15 minutos de acceso residual en otros dispositivos | Segura, acotada | Aceptado en la decisión 1; se documenta en AUT-035 |
| Una cuenta sin teléfono no entiende por qué no puede guardar solo su nombre | Media | Aviso visible en el formulario y error en el campo del teléfono |
| El alta de dueño sigue creando cuentas sin teléfono | Segura hasta el N.º 21 | Desfase conocido; el dueño lo completa en su perfil |
| Un negocio ya usa `perfil` y queda en 404 | Baja | Consulta previa que detiene el cambio |
| Quien tenga una sesión abierta prueba contraseñas o agota el límite del titular | Baja | 10 intentos por usuario; el bloqueo dura 15 minutos y no afecta el ingreso |
| El límite por usuario no se comporta como se espera en `express-rate-limit` 8 | Media | Confirmar con Context7 en el diseño y probar con dos usuarios en la misma IP |
| Una ruta fija olvidada en una de sus copias da un tema o un nombre equivocados | Media | `verificar:temas` con casos de `/perfil` |
| Una renovación en curso repone por un momento el nombre anterior | Baja | Reutilizar el candado de la renovación; lo define el diseño |
| La barra con enlace desborda a 768 px o en móviles | Media | Guion con nombres largos a 320, 360, 768 y 1280 px |
| Un tramo supera 400 líneas | Media a alta | Corte propuesto y consulta previa |

## Plan de reversa

Sin migración, la reversa es solo de código, con `git revert` en orden inverso:

1. T4 y T3 se retiran sin tocar datos; el backend sigue funcionando.
2. T2c se revierte **antes** que T2b y T2a: quitar la guarda con la ruta expuesta reabre la carrera.
3. T1b y T1a. Al revertir T1a, `perfil` vuelve a estar disponible como slug.

No se deshacen los nombres, teléfonos y contraseñas ya cambiados: son datos válidos para el código anterior. Las sesiones cerradas no se reabren; esos usuarios ingresan de nuevo. Si solo falla el cambio de contraseña, alcanza con revertir T4 y T2c.

## Dependencias

- Resultado de la consulta del slug `perfil` en la base de desarrollo antes de T1a.
- Base descartable `reservas_prueba` para las pruebas y los guiones.
- Ninguna dependencia de paquetes nueva.
- El N.º 22 reutiliza la regla de contraseña y la revocación de sesiones de este cambio.

## Criterios de éxito

1. [ ] Los tres roles obtienen su propio perfil con `GET /perfil`, sin `passwordHash`; sin token responde 401.
2. [ ] `PATCH /perfil` guarda nombre y apellido recortados y teléfono normalizado con las reglas del registro; un valor inválido responde 400 con el campo y no modifica nada.
3. [ ] Un `PATCH` con `email`, `role`, `negocioId` o el id de otro usuario no cambia ninguno de esos datos ni a otra cuenta.
4. [ ] Para los tres roles, guardar sin teléfono, con uno vacío o con uno inválido responde 400 con el campo `phone` y no cambia nada. Una cuenta sin teléfono ve su perfil y cambia su contraseña sin cargarlo, y guarda sus datos al completarlo. Un teléfono antiguo válido como `+5492604998877` queda normalizado al guardar.
5. [ ] Con la contraseña actual correcta y una nueva válida, el cambio responde 204; después, el ingreso con la anterior responde 401 y con la nueva 200.
6. [ ] Una contraseña actual incorrecta, una nueva débil, de más de 72 bytes o igual a la actual, y un `refreshToken` ajeno, desconocido o de una sesión cerrada responden 400 sin cambiar el hash ni cerrar sesiones.
7. [ ] Tras el cambio, la sesión actual renueva con 200, las demás del usuario responden 401 y las de otros usuarios no cambian.
8. [ ] Un ingreso con la contraseña anterior simultáneo al cambio nunca deja una sesión activa, en ninguno de los dos órdenes; de dos cambios simultáneos con la misma contraseña actual, solo uno responde 204.
9. [ ] El intento posterior a 10 fallidos responde 429 para ese usuario, pero no para otro desde la misma IP, y no bloquea su ingreso.
10. [ ] Con el token de acceso vencido, guardar el perfil y cambiar la contraseña funcionan tras una sola renovación; una contraseña actual incorrecta no provoca ninguna renovación.
11. [ ] Crear o renombrar un negocio con el slug `perfil` responde 400, y la consulta previa no devuelve filas en la base de desarrollo.
12. [ ] Desde "Mi Perfil" en la barra, los tres roles llegan a `/perfil`; un visitante es redirigido a `/login` y vuelve a `/perfil` tras ingresar.
13. [ ] Al guardar el nombre, la sesión guardada lo tiene sin recargar, también en otra pestaña abierta, y ambas conservan la sesión.
14. [ ] La página se usa solo con teclado, sin desborde horizontal a 320, 360, 768 y 1280 px, y se ve correctamente en los cinco temas, en Chromium.
15. [ ] `tsc`, `test:unit` y `npm test` con base en verde, sin omitidas; en el frontend, lint, build, `verificar:paleta`, `verificar:contraste` y `verificar:temas` en verde.

## Qué está verificado y qué no

**Verificado en el código o en las specs:** la ausencia de endpoints de perfil, el ingreso que no relee el hash, el orden de bloqueos de las sesiones, el rechazo de slugs reservados en el resolutor, las copias de las rutas fijas y el texto vigente de los requisitos citados.

**Sin verificar:** si algún negocio usa `perfil`, cuántas cuentas antiguas no tienen teléfono normalizado, el límite por usuario en `express-rate-limit` 8 y el ancho de la barra a 768 px. Firefox, lector de pantalla y teléfono real quedan fuera de los guiones y se informan como pendientes.
