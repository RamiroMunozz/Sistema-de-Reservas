# Propuesta: despliegue (N.º 25)

Fecha: 2026-12-25. Adelantado por el usuario; el N.º 22 `panel-super-admin` queda en pausa.

## Por qué

El sistema solo funciona en la máquina de desarrollo. Se quiere publicarlo completo y gratis para mostrarlo, probarlo desde el celular y usarlo en la tesis. Hoy no se puede, por tres motivos comprobados en el código:

- **El arranque de producción está roto**: `start` ejecuta `dist/server.js` y `tsc` emite `dist/src/server.js`.
- **Una base nueva queda inutilizable**: la migración `20261125120000_negocios` crea el negocio `principal` sin dueño, la semilla está prohibida en producción (y sus contraseñas son públicas) y no hay otra forma de crear el `SUPER_ADMIN`.
- **No hay forma de crear un complejo**: ninguna ruta lo hace, solo la semilla. Sin complejo, el dueño no puede cargar canchas.

## Decidido por el usuario

- Render (backend como servicio web gratuito y frontend como sitio estático) y Neon (PostgreSQL), en sus planes gratuitos.
- Se acepta que el backend se duerma tras 15 minutos sin tráfico y tarde cerca de un minuto en despertar. Pasar a un plan pago debe ser solo cambiar el plan.
- El usuario crea las cuentas y carga los secretos en los paneles: nunca por el chat ni en el repositorio.

## Qué cambia

### Dentro del alcance

1. **Compilación de producción**: `tsconfig` propio para compilar solo `src`, con salida en `dist/server.js`. La CI ejecuta además `npm run build` y comprueba que exista ese archivo.
2. **`render.yaml`** en la raíz: los dos servicios, la rama `main`, Node 24, el control de salud en `/health`, la reescritura de todas las rutas a `index.html` y los nombres de las variables, sin valores secretos.
3. **Migraciones al publicar**: `prisma migrate deploy` en la compilación del backend.
4. **Carga inicial** (`backend/scripts/`): crea el `SUPER_ADMIN`, completa el negocio `principal` con su nombre y su dueño, y crea su primer complejo.
5. **Aviso mientras el servidor despierta**, y un error con "Reintentar" en la página pública. Hoy, si falla la carga, dice "No se encontraron canchas disponibles para este filtro.", que es falso.
6. **Guía paso a paso** en `docs/operacion/despliegue.md`, más `variables-entorno.md` y la hoja de ruta.
7. **Publicación y verificación** con la web en línea.

### Fuera del alcance

- Dominio propio, correo, CAPTCHA, CSP del frontend, varias instancias y Mercado Pago con dinero real.
- Rotación de `MERCADOPAGO_CLAVE_CIFRADO`: sigue pendiente y se anota en la hoja de ruta como trabajo aparte.
- Alta de complejos desde la API o el panel. Un segundo negocio creado con `POST /plataforma/negocios` tampoco tendría complejo: se anota para el N.º 22.
- Validaciones del alta por la plataforma (N.º 22), cambios de negocio y Dockerfiles de desarrollo.

## Dominios y requisitos

### Dominios nuevos

Ninguno. La compilación, el blueprint y la guía son operación: van en `docs/` y no generan requisitos.

### Dominios modificados

- `negocios`: agrega **NEG-041, carga inicial de una base nueva**. NEG-007 (alta por la plataforma), NEG-012 (semilla) y NEG-024 (seña por defecto) no cambian.
- `administracion`: agrega **ADM-069, aviso de servidor iniciando** en todas las pantallas.
- `reservas`: agrega **RES-050, error de carga con reintento** en la página pública. La fase de specs comprueba antes si corresponde modificar uno existente de `canchas`.
- `autenticacion`: sin cambios. AUT-024 ya conserva la sesión ante un error de red, un 5xx o la espera de 10 segundos.

## Enfoque

**Migraciones en la compilación, no en el arranque.** Si una migración falla, la publicación se detiene y sigue en línea la versión anterior. En el arranque se repetirían en cada despertar y lo harían más lento. Consecuencia: la migración se aplica con el código anterior todavía en línea, así que las futuras deben ser compatibles con él; las que no lo sean exigen suspender el servicio, y la guía lo indica.

**Dependencias de desarrollo en la compilación.** TypeScript y la CLI de Prisma son `devDependencies`: se instala con `npm ci --include=dev`.

**Conexión directa a Neon, sin pooler.** Hay una sola instancia con un solo cliente de Prisma, así que el pooler no aporta. `migrate deploy` usa un bloqueo de sesión que no funciona con un pooler en modo transacción. Los `pg_advisory_xact_lock` funcionan en ambos casos. Alcanza con `DATABASE_URL`; con varias instancias habría que revisarlo.

**Carga inicial desde la máquina del usuario:**

- Pide todo por teclado, incluida la cadena de conexión. Contraseñas y cadena no se muestran, no se imprimen ni quedan en el historial.
- Usa solo la conexión ingresada, nunca la de `backend/.env`. Muestra el servidor y la base, sin credenciales, y pide confirmación antes de escribir.
- Valida las dos cuentas con `registerSchema`, igual que `altaEmpleadoSchema`.
- Trabaja en una sola transacción. Se niega, sin cambiar nada, si existe algún usuario, algún complejo o un negocio distinto del `principal` que deja la migración. Así, ejecutarla dos veces no duplica ni pisa datos.
- No reutiliza `NegocioService.crearConDueno`, que respondería 409 porque `principal` ya existe. Conserva ese slug, al que redirige la raíz; el dueño puede cambiarlo después y el anterior sigue funcionando.

**Política de cobro.** El negocio nace con seña (NEG-024), y sin Mercado Pago conectado las reservas públicas responden 503. La guía incluye el paso de elegir "pago en el lugar" en "Configuración" o conectar la cuenta de prueba.

**Servidor dormido.** Los pedidos comunes no tienen tiempo máximo, así que esperan el despertar: falta avisarlo. Pasados unos segundos sin respuesta se muestra un aviso global, que se quita al responder. El límite de 10 segundos de la renovación se mantiene: solo se renueva después de un 401, cuando el servidor ya está despierto.

**`TRUST_PROXY` se mide, no se supone.** Con la web publicada se agota un límite desde una red y se comprueba que otra (datos móviles) no quede bloqueada, y que enviar un `X-Forwarded-For` falso no lo eluda. No hace falta código de diagnóstico.

**Mercado Pago de prueba.** Una aplicación aparte de la local, porque la `redirect_uri` y el webhook apuntan a una sola dirección. La clave de cifrado y `JWT_SECRET` son nuevos, distintos de los locales.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/package.json`, `backend/tsconfig.build.json` | Modificado y nuevo | Compilación y arranque de producción |
| `render.yaml`, `.github/workflows/ci.yml` | Nuevo y modificado | Blueprint y control de la compilación |
| `backend/scripts/`, `backend/src/modules/negocios/`, `backend/tests/` | Nuevo | Carga inicial y sus pruebas |
| `frontend/src/api/axios.ts`, `App.tsx`, `BookingsPage.tsx` | Modificado | Aviso de espera y error con reintento |
| `docs/operacion/`, `docs/producto/hoja-de-ruta.md` | Modificado | Guía, variables y pendientes |

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Los límites de los planes gratuitos cambiaron o difieren de lo previsto (parte viene de fuentes secundarias) | Media | Comprobarlos en la documentación oficial en el diseño y en los paneles antes de publicar |
| Se agotan las horas de Neon: el barrido consulta cada 60 s y no la deja suspenderse mientras el backend está despierto | Baja con uso de demostración | No usar servicios que mantengan despierto al backend; revisar el consumo en el panel |
| `TRUST_PROXY` mal puesto bloquea a todos o permite eludir los límites | Media | Medición descrita arriba antes de compartir el enlace |
| Los límites de intentos se reinician con cada despertar | Alta | Se acepta para una demostración y se documenta |
| Mercado Pago avisa con el backend dormido y no recibe respuesta a tiempo | Media | Probar un pago con el servidor dormido y confirmar que el reintento lo acredita |
| Con el backend dormido no corre el barrido de vencidas | Media | El diseño comprueba que una reserva vencida no retenga el turno hasta el primer barrido |
| La carga inicial se ejecuta contra la base equivocada | Baja | Conexión explícita, confirmación y negativa si hay datos |
| Se filtra un secreto en el repositorio público | Baja | El blueprint solo declara nombres; revisar el diff antes de cada commit |
| Pérdida de datos en Neon | Baja | Respaldo con `pg_dump` documentado y ensayado; no cargar datos reales de terceros |

## Reversa

- **Publicación fallida**: volver a la publicación anterior desde el panel de Render. Si hubo una migración incompatible, restaurar antes el respaldo.
- **Problema grave o de seguridad**: suspender los dos servicios. La base se conserva, y el entorno local no se ve afectado.
- **Carga inicial equivocada**: antes de usar la web, vaciar la base de Neon, publicar de nuevo para aplicar las migraciones y repetir la carga.
- **Código**: `git revert` de cada tramo. Este cambio no agrega migraciones.
- **Abandono**: eliminar los servicios y el proyecto de Neon, y dar de baja la aplicación de prueba de Mercado Pago.

## Criterios de éxito

- [ ] `npm run build` y `npm start` levantan el backend compilado, y `/health` responde 200; la CI comprueba la compilación.
- [ ] En una base vacía con todas las migraciones, la carga inicial crea las dos cuentas y el complejo; una segunda ejecución se niega sin cambiar nada; ninguna contraseña aparece en la salida.
- [ ] Un push a `main` publica los dos servicios y aplica las migraciones.
- [ ] Desde un celular con datos móviles: abrir `/`, recargar en una ruta interna sin 404, registrarse, reservar y ver la reserva en "Mis reservas".
- [ ] El dueño ingresa, crea una cancha y ve esa reserva en la grilla; el `SUPER_ADMIN` ingresa.
- [ ] Con el servidor dormido aparece el aviso, la pantalla termina de cargar y la sesión guardada se conserva.
- [ ] Los límites por IP distinguen dos redes y no se eluden con un `X-Forwarded-For` falso.
- [ ] Un pago con el vendedor de prueba se acredita por webhook en la web publicada.
- [ ] Un respaldo de Neon se restaura en una base descartable.
- [ ] Ningún secreto en el repositorio, y las cuentas de la semilla no pueden ingresar en la web publicada.

## Estimación

Tres commits de código, cada uno con sus pruebas y dentro del presupuesto de 400 líneas:

| Tramo | Contenido | Líneas aproximadas |
|---|---|---|
| T1 | Compilación, arranque, `render.yaml` y CI | 80 a 130 |
| T2 | Carga inicial, con TDD estricto | 280 a 400 |
| T3 | Aviso y error con reintento en el frontend | 120 a 200 |

Después, un commit de documentación y la publicación, que hace el usuario con la guía. T2 es el que más puede acercarse al límite.

## Dependencias

- Cuentas de GitHub, Render y Neon del usuario, y una aplicación de prueba en Mercado Pago.
- `desarrollo` integrada en `main`, de donde sale la publicación.

## Supuestos

- Se usan las direcciones gratuitas de Render; si el nombre elegido está ocupado, se ajustan las variables de URL.
- Neon con PostgreSQL 16, como en desarrollo, y en la misma región que Render.
- La web nace sin canchas de ejemplo: el dueño las carga desde el panel.
- El cobro de prueba es el último paso: la web se puede mostrar antes con "pago en el lugar".

## Decisiones pendientes del usuario

Ninguna que frene las specs o el diseño. Los supuestos anteriores rigen salvo que el usuario indique otra cosa.
