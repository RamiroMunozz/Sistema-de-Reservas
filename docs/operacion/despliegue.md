# Despliegue

Guía para publicar el sistema gratis: [Render](https://render.com) (backend y web) y [Neon](https://neon.com) (base PostgreSQL). Los comandos son para **PowerShell** en Windows.

**Estado:** publicado el 2026-12-25 y probado hasta el 2026-12-28, sin Mercado Pago. Lo marcado "a comprobar al publicar" sigue sin verificar; los botones y menús de Render y Neon pueden llamarse distinto.

**Secretos.** La cadena de conexión, las contraseñas y las claves se escriben solo en los paneles o en su propia terminal. Nunca en un chat, una captura ni un archivo del repositorio, que es público.

| Qué | Dirección |
|---|---|
| Web | `https://turnos-canchas-web.onrender.com` |
| Backend (API) | `https://turnos-canchas-api.onrender.com` |

## Antes de empezar

1. Tenga cuentas en GitHub, Neon y Render, con GitHub conectado a Render.
2. Compruebe que la integración continua está en verde en `desarrollo`.
3. Publique ese código en `main`, que es la rama que Render usa:

```powershell
git switch main
git merge --ff-only desarrollo
git push origin main
git switch desarrollo
```

## Primera publicación

### 1. Crear la base en Neon

1. Cree un proyecto con **PostgreSQL 16** y región de Virginia (este de EE. UU.).
2. Copie la conexión **directa**: el nombre del servidor no debe contener `-pooler`.
3. Agregue al final `&connect_timeout=15` (con `?` si la cadena no tiene ningún `?`). Da tiempo a que la base despierte.

La cadena empieza con `postgresql://`. Guárdela en un gestor de contraseñas.

### 2. Crear los servicios en Render

1. Cree un "Blueprint" desde este repositorio, rama `main` (a comprobar al publicar). Render lee `render.yaml`.
2. Cuando pida `DATABASE_URL`, pegue la cadena. Es el único valor que se le pide.
3. Espere a que terminen los dos servicios. La compilación del backend aplica las migraciones al final.

Se espera ver `turnos-canchas-api` y `turnos-canchas-web` publicados.

Si las migraciones fallan por `channel_binding` (a comprobar al publicar), quite solo ese parámetro de `DATABASE_URL` y conserve `sslmode=require`.

### 3. Comparar las direcciones

Si un nombre está ocupado, Render puede agregar un sufijo (a comprobar al publicar). Compare las dos direcciones asignadas con la tabla de arriba. Si difieren:

1. Corrija `BACKEND_URL`, `FRONTEND_URL` y `VITE_API_URL` en `render.yaml`, sin barra final.
2. Commitee en `desarrollo` y publique en `main` (paso 3 de "Antes de empezar").
3. Confirme que la web se volvió a compilar: `VITE_API_URL` queda fija al compilar.

| Dirección mal puesta | Síntoma |
|---|---|
| `FRONTEND_URL` | La web carga, pero todo falla por CORS. |
| `VITE_API_URL` | Falla toda carga de datos. |
| `BACKEND_URL` | Falla solo Mercado Pago. |

### 4. Comprobar el backend

```powershell
curl.exe https://turnos-canchas-api.onrender.com/health
```

Se espera una respuesta con `"status":"ok"`. Puede tardar si el servidor estaba dormido.

### 5. Carga inicial

**Hágala enseguida y no comparta el enlace antes.** Crea la cuenta de plataforma, la del dueño y el primer complejo. Si alguien se registra antes, la carga se niega.

1. Abra **PowerShell** (no Git Bash) en la carpeta del repositorio, con el mismo código publicado. Cierre el backend local si está en marcha.
2. Prepare y ejecute:

```powershell
cd backend
npm.cmd ci
npx.cmd prisma generate
npm.cmd run carga:inicial
```

3. Pegue la cadena de conexión y presione Enter. **No se ve nada**, es correcto.
4. Revise que "Servidor" y "Base" sean los de Neon.
5. Complete las dos cuentas, con correos distintos. Cada contraseña pide 8 caracteres o más, una mayúscula y un número, y se escribe dos veces. Guárdelas: todavía no se pueden recuperar.
6. Complete el negocio y el complejo.
7. Revise el resumen y escriba `CARGAR`.

Se espera ver "Carga completa. Ya puede ingresar en la web con las dos cuentas."

**Si dice "No se puede cargar. La base ya tiene usuarios."** y el proyecto es nuevo y sin datos que conservar:

1. En Neon, borre esa base y cree otra vacía, con PostgreSQL 16 (a comprobar al publicar).
2. Actualice `DATABASE_URL` en Render con la nueva cadena.
3. Publique otra vez el backend, para que aplique las migraciones.
4. Repita la carga.

No haga esto si la base ya tiene datos reales.

### 6. Dejar el sistema listo para reservar

El negocio nace con la política "Seña en línea". Sin Mercado Pago conectado, **las reservas públicas responden 503** porque no hay cómo cobrar la seña.

1. Ingrese en la web con la cuenta del dueño.
2. Vaya a "Configuración", sección "Política de cobro".
3. Elija "Pago en el lugar" y presione "Guardar política". La otra salida es [conectar Mercado Pago](#mercado-pago-de-prueba-opcional).
4. En la pestaña "Canchas", cree una cancha.
5. Compruebe que la cuenta de plataforma ingresa.
6. Compruebe que `admin@sportsbooking.com`, cuenta de desarrollo, **no** ingresa.

### 7. Medir `TRUST_PROXY`

Define cómo se reconoce la dirección de cada visitante para limitar intentos. Mídalo antes de compartir el enlace.

1. Desde la red de casa, ejecute y anote el valor `pk` de la línea `RateLimit-Policy`. La respuesta puede ser un 404: no importa.

```powershell
$url = "https://turnos-canchas-api.onrender.com/api/v1/public/bookings/prueba"
curl.exe -s -D - -o NUL $url
curl.exe -s -D - -o NUL -H "X-Forwarded-For: 1.2.3.4" $url
```

2. Con la cabecera falsa (segundo comando, probado con dos direcciones distintas), `pk` **no** debe cambiar.
3. Conecte la computadora a los datos del celular y repita el primer comando: `pk` **debe** cambiar.
4. Repita al menos 15 veces desde la misma red: `pk` debe ser siempre el mismo.
5. Si falla el paso 3 o el 4, suba `TRUST_PROXY` en `render.yaml` a `2` (después `3`), publique como en el punto 3 y repita.
6. Si falla el paso 2, el valor es demasiado alto: vuelva al anterior.

En Render el valor es `3` (medido el 2026-12-28). Con `1`, los pedidos de una misma casa se repartían entre tres servidores internos de Render, y los visitantes compartían el límite; con pocos pedidos parecía estable.

Si ningún valor cumple, deje `1` y anote la limitación: varias personas compartirían el mismo límite.

### 8. Probar desde el celular

Con datos móviles y después de 15 minutos sin usar la web:

1. Abra la web. Se espera el aviso "El servidor está iniciando. Puede demorar hasta un minuto."
2. Recargue una ruta interna, por ejemplo `/principal`: no debe dar 404.
3. Regístrese, reserve y mire "Mis reservas".
4. Como dueño, compruebe que la reserva aparece en la grilla.

Probado el 2026-12-28 desde un teléfono con datos móviles y sin inconvenientes. Si alguna vez Render muestra su propia página de carga, la pantalla puede fallar en lugar de mostrar el aviso: anótelo.

Render publica solo cuando el commit cambia `backend/` o `frontend/` (`rootDir` de cada servicio). Un commit que solo toca documentación o `render.yaml` no genera una publicación.

## Mercado Pago de prueba (opcional)

Sin esto, el sistema funciona con "Pago en el lugar".

1. En Mercado Pago, cree una aplicación **distinta** de la local, con un vendedor de prueba. Siga [los pasos de la aplicación](variables-entorno.md#aplicación-en-el-panel-de-desarrolladores) con estas direcciones:
   - `redirect_uri`: `https://turnos-canchas-api.onrender.com/api/v1/mercadopago/callback`
   - Webhook: `https://turnos-canchas-api.onrender.com/api/v1/payments/webhook`
2. [Genere una clave de cifrado nueva](variables-entorno.md#clave-de-cifrado-mercadopago_clave_cifrado) y **respáldela** en un gestor de contraseñas antes de usarla.
3. En Render, en `turnos-canchas-api`, cargue a mano las cuatro variables `MERCADOPAGO_*` y publique de nuevo.
4. Como dueño: "Configuración", "Mercado Pago", "Conectar con Mercado Pago".
5. Vuelva a "Política de cobro" si quiere cobrar en línea.
6. Haga un pago de prueba, también con el servidor dormido, y confirme que la reserva queda confirmada. Los plazos de espera y reintento de Mercado Pago están a comprobar al publicar.
7. Tras el siguiente cambio de `render.yaml`, confirme que las cuatro variables siguen cargadas (a comprobar al publicar).

## Respaldo y restauración

El respaldo contiene datos personales: guárdelo **fuera del repositorio**. Se usa el PostgreSQL local de Docker, que debe ser versión 16.

```powershell
# Desde backend/: levanta el contenedor y muestra la versión.
docker compose up -d
docker exec sports_booking_postgres pg_dump --version
# Pide la dirección completa de Neon (Connect, sin "Connection pooling", con la contraseña visible).
$env:CADENA = [regex]::Match((Read-Host 'Pega la direccion de Neon'), 'postgres(ql)?://[^\s''"]+').Value.Replace('-pooler',''); if ($env:CADENA) { 'Direccion leida' } else { 'No se leyo' }
# Respaldar: solo lee la base de Neon.
docker exec -e CADENA sports_booking_postgres sh -c 'pg_dump -d $CADENA -Fc --no-owner --no-acl -f /tmp/neon.dump && echo RESPALDO LISTO'
docker cp sports_booking_postgres:/tmp/neon.dump <carpeta>
# Ensayar la restauración en una base local aparte, sin el parámetro propio de Neon.
docker exec sports_booking_postgres createdb -U dev_user ensayo_neon
docker exec sports_booking_postgres sh -c 'pg_restore --no-owner --no-acl -f /tmp/neon.sql /tmp/neon.dump'
docker exec sports_booking_postgres sh -c 'grep -vE ''^ALTER TABLE ONLY [^ ]+ ALTER COLUMN [^ ]+ SET \(pg_attver=[0-9]+\);$'' /tmp/neon.sql > /tmp/neon_limpio.sql'
docker exec sports_booking_postgres psql -U dev_user -d ensayo_neon -q -1 -v ON_ERROR_STOP=1 -f /tmp/neon_limpio.sql
docker exec sports_booking_postgres psql -U dev_user -d ensayo_neon -c "SELECT (SELECT count(*) FROM users) AS usuarios, (SELECT count(*) FROM bookings) AS reservas;"
docker exec sports_booking_postgres dropdb -U dev_user ensayo_neon
docker exec sports_booking_postgres rm /tmp/neon.dump /tmp/neon.sql /tmp/neon_limpio.sql
```

La dirección queda visible en la ventana: ciérrela al terminar.

Neon agrega a cada columna el parámetro `pg_attver`, que PostgreSQL no reconoce: `pg_restore` directo sobre una base local falla con `unrecognized parameter "pg_attver"`. Por eso el ensayo quita esas líneas. Se comprobó el 2026-12-28 con PostgreSQL 16: la restauración terminó sin errores, con las 18 migraciones. Restaurar sobre una base de Neon (paso 3 de la lista siguiente) no se ensayó; si falla por lo mismo, use `neon_limpio.sql` con `psql`.

Para recuperar datos:

1. Si el problema es reciente (hasta 6 horas; el plazo del plan está a comprobar al publicar), use el historial de Neon.
2. Si no, cree una base **vacía** en Neon y copie el respaldo al contenedor: `docker cp <carpeta>\neon.dump sports_booking_postgres:/tmp/neon.dump`.
3. Restaure: `docker exec -it -e PGSSLMODE=require sports_booking_postgres pg_restore -h <servidor> -U <usuario> -d <base> -W --no-owner --no-acl --exit-on-error /tmp/neon.dump`.
4. Cambie `DATABASE_URL` en Render, publique de nuevo y borre `/tmp/neon.dump` del contenedor.

## Volver atrás

| Situación | Qué hacer |
|---|---|
| La publicación falla | Sigue en línea la versión anterior. Lea el registro, corrija y publique. |
| La versión nueva anda mal | `git revert` del commit en `desarrollo` y publique en `main` como la primera vez. También puede volver a una publicación anterior desde Render (a comprobar al publicar). |
| Problema grave o de seguridad | Suspenda los dos servicios. La base se conserva. |

Volver el código atrás **no revierte las migraciones**. Si la migración no es compatible con el código anterior, restaure un respaldo.

## Cambios con migraciones

Las migraciones se aplican durante la compilación, con el código **anterior** todavía atendiendo. Por eso cada migración debe funcionar también con ese código. Si no puede (borrar o renombrar una columna, por ejemplo): respalde, suspenda el backend, publique y reactívelo (orden exacto en Render a comprobar al publicar).

## Límites del plan gratuito

- El backend se duerme a los 15 minutos sin tráfico y tarda hasta un minuto en despertar.
- Dormido no corre el barrido de reservas vencidas. No retienen el turno: se descartan al consultar.
- Los límites de intentos viven en memoria: se reinician al despertar y no se comparten entre instancias.
- Las horas de Render y el cómputo y espacio de Neon tienen tope mensual. Revise el consumo en los dos paneles; las cifras están a comprobar al publicar.
- No use servicios que mantengan despierto el backend: mientras está activo consulta la base cada minuto y gasta las horas de Neon.

## Problemas frecuentes

| Síntoma | Causa | Arreglo |
|---|---|---|
| `npm` no se puede ejecutar en PowerShell | Política de ejecución de scripts | Use `npm.cmd` y `npx.cmd`. |
| "La carga inicial necesita una terminal interactiva." | Terminal no compatible | Use PowerShell. |
| "La cadena no tiene el formato esperado." | Cadena incompleta, con comillas o texto de más | Cópiela de nuevo desde Neon. |
| "No se pudo llegar al servidor." | Internet, cadena o base dormida | Revise la cadena y pruebe en un minuto. |
| "Faltan las migraciones" | El backend no se publicó bien | Publique el backend y repita. |
| "La base ya tiene usuarios." | Ya se cargó o alguien se registró | Vea el paso 5. |
| Al reservar responde 503 | Política en línea sin Mercado Pago | Vea el paso 6. |
| La primera pantalla tarda | Servidor dormido | Espere hasta un minuto. |
| El backend no arranca tras cargar Mercado Pago | `MERCADOPAGO_CLAVE_CIFRADO` mal formada | Cargue la clave generada de 32 bytes en base64. |

Otras cuestiones de seguridad: [rotación de `JWT_SECRET`](variables-entorno.md#rotación-de-jwt_secret). No hay dominio propio, correo ni CAPTCHA. Los `DockerFile` y `docker-compose.yml` son solo para desarrollo local.

## Reversas y notas por cambio

Son anteriores a la publicación. Una base nueva de Neon ya recibe todas las migraciones, así que los pasos de "antes de desplegar" no hacen falta en la primera publicación. Los comandos con `docker exec <contenedor>` son para una base en Docker: adaptarlos a Neon no se ensayó.

- Reversa del bloqueo de turnos (cambio `bloqueo-de-turnos`). Las reservas no se tocan: los bloqueos se pueden borrar con `DELETE FROM bookings WHERE status = 'BLOCKED';`. Esa sentencia **borra todos los bloqueos de todos los negocios** (y libera sus turnos): antes hay que revisar el alcance con `SELECT negocio_id, count(*) FROM bookings WHERE status = 'BLOCKED' GROUP BY negocio_id;` y filtrar por `negocio_id` si no se quieren borrar todos. El valor `BLOCKED` del enum `BookingStatus` no se puede quitar; la migración `20261217120000_estado_bloqueado` usa `IF NOT EXISTS` para poder reaplicarse. Si además se revierte `20261217120100_bloqueo_de_turnos`, borrar antes los bloqueos, y recién después la restricción `bookings_bloqueo_coherente`, el índice y las columnas `nota` y `serie_id`.
- Reversa de las direcciones anteriores del negocio (cambio `pagina-publica-negocio`, migración `20261218120000_direcciones_anteriores`; estos pasos no se ejecutaron). En este orden:
  1. Revertir el código, primero el frontend (la barra consulta `GET /admin/negocio`) y después el backend: el resolutor y el alta consultan la tabla, así que no se puede borrar con el código actual en ejecución.
  2. Antes de borrar la tabla, listar los negocios que cambiaron de slug: `SELECT n."id", n."slug" AS vigente, d."slug" AS anterior, d."created_at" FROM "negocio_direcciones_anteriores" d JOIN "negocios" n ON n."id" = d."negocio_id" ORDER BY n."id", d."created_at";`.
  3. Decidir por cada negocio si conserva el slug vigente (las direcciones anteriores dejan de resolver) o vuelve a uno anterior: `UPDATE "negocios" SET "slug" = '<anterior>' WHERE "id" = '<id>';`, comprobando que ningún otro negocio lo tenga como vigente (`SELECT "id" FROM "negocios" WHERE "slug" = '<anterior>';`).
  4. Borrar la tabla y el registro de la migración: `DROP TABLE "negocio_direcciones_anteriores";` y `DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261218120000_direcciones_anteriores';`. La alternativa es una migración nueva que borre la tabla. Después, `npx prisma generate`. Las demás tablas no cambian.
- Reversa del tema del negocio (cambio `sistema-de-temas`, migración `20261222155720_tema_negocio`; estos pasos no se ejecutaron). En este orden:
  1. Revertir el código, primero el frontend y después el backend: el backend actual lee la columna, así que no se puede borrar con él en ejecución.
  2. Antes de borrar la columna, guardar los temas elegidos si se quieren conservar: `SELECT "id", "slug", "tema" FROM "negocios" WHERE "tema" <> 'oscuro';`.
  3. Borrar la restricción, la columna y el registro de la migración: `ALTER TABLE "negocios" DROP CONSTRAINT IF EXISTS "negocios_tema_valido";`, `ALTER TABLE "negocios" DROP COLUMN IF EXISTS "tema";` y `DELETE FROM "_prisma_migrations" WHERE "migration_name" = '20261222155720_tema_negocio';`. Después, `npx prisma generate`. Las demás columnas no cambian.
- Reversa del deporte libre (cambio `deporte-libre-canchas`, migración `20261224120000_deporte_texto`, script `backend/prisma/reversas/20261224120000_deporte_texto.sql`). En los comandos, `<contenedor>`, `<usuario>` y `<base>` son los de la base a revertir, y `<carpeta>` está fuera del repositorio. En este orden:
  1. Respaldar la base: `docker exec <contenedor> pg_dump -U <usuario> -Fc -f /tmp/antes_reversa.dump <base>` y `docker cp <contenedor>:/tmp/antes_reversa.dump <carpeta>`.
  2. Consultar los deportes que el enum no representa: `SELECT id, name, sport FROM courts WHERE sport NOT IN ('fútbol 5','fútbol 7','pádel','tenis');`. Si devuelve filas, detenerse: hay que decidir el valor de cada cancha (uno de los cuatro) antes de seguir, o restaurar el respaldo previo a la migración, con pérdida de lo escrito desde entonces.
  3. Copiar el script **antes** del `git revert`, que lo borra: `docker cp backend/prisma/reversas/20261224120000_deporte_texto.sql <contenedor>:/tmp/reversa_deporte.sql`.
  4. Detener el backend: su cliente de Prisma espera la columna como texto y, en ejecución, `prisma generate` puede fallar con `EPERM`.
  5. Revertir el código en orden inverso: primero el combobox (`git revert 1448528`) y después la migración (`git revert 266bfb0`). El segundo también toca `openspec/changes/deporte-libre-canchas/`, así que puede pedir resolver conflictos en esos documentos. La normalización y los rótulos (`44c301d` y `6282d4c`) pueden quedar.
  6. Ejecutar el script en una sola transacción: `docker exec <contenedor> psql -U <usuario> -d <base> -1 -v ON_ERROR_STOP=1 -f /tmp/reversa_deporte.sql`. Se ejecuta con `-f` sobre el archivo copiado, no por una tubería de PowerShell, para no alterar las tildes. Si queda algún deporte libre, falla y no cambia nada. El script también borra el registro de la migración en `_prisma_migrations`.
  7. Desde `backend/`, `npx prisma generate`, y arrancar el backend.

  Qué se ensayó: el script, en una base temporal descartable con PostgreSQL 16.15 (con una cancha `fútbol 8` se detiene sin cambios; sin deportes libres revierte), y sus sentencias en `backend/tests/migracionDeporteTexto.test.ts`. El procedimiento completo (respaldo, restauración, `git revert` y comandos de Docker tal como figuran) no se ensayó, ni se ejecutó en la base de desarrollo.
- Slug reservado `perfil` (cambio `perfil-usuario`): antes de desplegar, en **cada** base, ejecutar esta consulta de solo lectura:

  ```sql
  SELECT 'vigente' AS origen, id::text, slug FROM negocios WHERE slug = 'perfil'
  UNION ALL
  SELECT 'anterior', negocio_id::text, slug FROM negocio_direcciones_anteriores WHERE slug = 'perfil';
  ```

  Sin filas, se continúa. Con filas, detener el despliegue y decidirlo con el usuario: un slug reservado deja de resolver, y ningún negocio se renombra sin avisar. En la base de desarrollo se ejecutó el 2026-12-23 la consulta de la propuesta, sin filas.
- Reversa del perfil de usuario (cambio `perfil-usuario`, sin migración; estos pasos no se ejecutaron). Con `git revert`, en orden inverso al de los commits:
  1. Frontend: `cb514b0`, `fecbca2`, `fa18164` y `60a568f`.
  2. Backend del cambio de contraseña, en este orden: `f0a39cb` (la ruta), `a063048` (pruebas), `572a6ce` (el servicio) y `d85ed34` (la guarda del ingreso). La guarda no se quita con la ruta expuesta.
  3. Datos del perfil y slug: `7a75a7e` y `b7c0a76`. Después de este último, `perfil` vuelve a estar libre como slug.

  Los commits tocan también los documentos de `openspec/changes/perfil-usuario/`, así que el `git revert` puede pedir resolver conflictos en ellos. Los nombres, teléfonos y contraseñas ya cambiados siguen valiendo y las sesiones cerradas no se reabren. Si solo falla el cambio de contraseña, alcanza con revertir `fecbca2` y `f0a39cb`.
- Empleados y accesos (cambio `configuracion-y-empleados`). Los pasos de despliegue y de reversa de este punto no se ejecutaron en producción; los scripts de reversa se probaron en `backend/tests/migracionEmpleados.test.ts` y `migracionPermisos.test.ts`, y la reversa completa se ensayó en una base descartable con el código de `8dacfd4` en ejecución (2026-12-25). La parcial no se ensayó con código anterior. En los comandos, `<contenedor>`, `<usuario>`, `<base>` y `<carpeta>` significan lo mismo que en la reversa del deporte libre.

  **Despliegue**, en este orden:
  1. Respaldar la base: `docker exec <contenedor> pg_dump -U <usuario> -Fc -f /tmp/antes_empleados.dump <base>` y `docker cp <contenedor>:/tmp/antes_empleados.dump <carpeta>`.
  2. Aplicar las tres migraciones con `npx prisma migrate deploy`, desde `backend/`: `20261225120000_rol_empleado`, `20261225120100_empleados_y_cuenta_activa` y `20261226120000_permisos_y_eliminacion`. El código anterior ignora las columnas nuevas.
  3. Desplegar el backend, con su cliente de Prisma regenerado.
  4. Desplegar el frontend. Va después porque necesita `permisos` en `GET /perfil`.

  **Reversa parcial** (solo los accesos, la edición y la eliminación; los empleados siguen existiendo):
  1. Respaldar la base y ver quién quedaría con acceso: `SELECT "id", "negocio_id", "permisos" FROM "users" WHERE "role" = 'EMPLEADO' AND "activo";`. **Al revertir, todo empleado activo recupera el acceso operativo completo** (cobrar, bloquear, historial y canchas), también el que tenía menos accesos. Desactivar antes, desde "Configuración", a quien no deba tenerlo.
  2. Copiar `backend/prisma/reversas/20261226120000_permisos_y_eliminacion.sql` fuera del repositorio **antes** de revertir el código: `docker cp backend/prisma/reversas/20261226120000_permisos_y_eliminacion.sql <contenedor>:/tmp/reversa_permisos.sql`.
  3. Detener el backend.
  4. Ejecutarlo en una sola transacción: `docker exec <contenedor> psql -U <usuario> -d <base> -1 -v ON_ERROR_STOP=1 -f /tmp/reversa_permisos.sql`.
  5. Desplegar el código anterior a `4ab2e6e` (conservando el arreglo de registros `46fd8dd`), con `npx prisma generate`. Ese frontend no reconoce la cuenta de empleado ni tiene la sección "Empleados": los empleados activos solo pueden operar por la API.

  Los accesos asignados y la marca de eliminada se pierden. Las cuentas eliminadas quedan como empleados desactivados con su correo interno, que ese código muestra y permite reactivar, aunque nadie puede ingresar con ellas.

  **Reversa completa** (quita el rol de empleado), en este orden:
  1. Respaldar la base y copiar **los dos** scripts antes de revertir el código: el de la reversa parcial y `docker cp backend/prisma/reversas/20261225120100_empleados_y_cuenta_activa.sql <contenedor>:/tmp/reversa_empleados.sql`.
  2. Detener el backend. Es necesario: en ejecución se podrían crear empleados durante la reversa.
  3. Ejecutar **primero** `20261226120000_permisos_y_eliminacion` (`reversa_permisos.sql`) y **después** `20261225120100_empleados_y_cuenta_activa` (`reversa_empleados.sql`), cada uno con el comando del paso 4 anterior. En el orden inverso, el segundo falla y no cambia nada. El segundo revoca las sesiones, anula las contraseñas, convierte a todos los empleados en `JUGADOR` y restaura las restricciones; borra además el registro de las dos primeras migraciones.
  4. Desplegar el código anterior a `17d1e01` (conservando `46fd8dd`), con `npx prisma generate`, y comprobar que un dueño ingresa y que un ex empleado no.

  Qué no se recupera:
  - El valor `EMPLEADO` queda en el enum `Role`, porque PostgreSQL no permite quitarlo. `prisma migrate diff` contra el esquema anterior lo informa: es una deriva conocida. `migrate deploy` puede volver a aplicar las migraciones gracias a `IF NOT EXISTS`.
  - **Las cuentas eliminadas no se recuperan**: ya perdieron correo, teléfono y contraseña. Solo quedan en un respaldo anterior a la eliminación.
  - **Las cuentas convertidas no recuperan su rol** al volver a avanzar. Conservan su correo, así que hay que restaurar el respaldo o crear cuentas nuevas con otro correo. Sus reservas y bloqueos se conservan, y el teléfono de quien cargó un turno vuelve a mostrarse.

  Sin ninguna cuenta `EMPLEADO` (tampoco desactivada o eliminada), se puede revertir solo el código, sin tocar la base.
- Límite de intentos en memoria: los límites (también el del cambio de contraseña) se reinician con el proceso y no se comparten entre instancias; revisarlo al definir el despliegue.
- Política de seguridad de contenido (CSP): `frontend/index.html` tiene un script en línea en el `<head>` que aplica el tema antes del primer pintado. Una CSP futura para el frontend debe permitirlo (por ejemplo, con su hash); si lo bloquea, la aplicación sigue funcionando, pero cada negocio abre en "Oscuro" hasta que responde la API.
