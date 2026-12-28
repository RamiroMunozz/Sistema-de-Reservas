# Avance: despliegue (N.º 25)

**Estado:** terminado y archivado el 2026-12-28 (55 de 57 tareas; sin marcar la 6.12, opcional, y la 7.3, el commit del usuario). Rama `desarrollo`, base `e8df603`.

## Línea de base (1.2)

Entre `5c078cd` y `e8df603` solo hay documentación, así que vale la verificación final del N.º 21 sobre `5c078cd`: `tsc` sin errores, `unit` 2090 de 2090, `db` 962 de 962, lint, build y los tres `verificar` correctos. No se repitió la suite `db` en este tramo.

## T1: compilación, blueprint y CI (2026-12-25)

- **RED (1.3):** con `backend/dist` borrada, `npm run build` termina en 0 y emite `dist/{prisma,src,tests}`, sin `dist/server.js`; `npm start` falla con `Cannot find module ... dist\server.js`.
- **GREEN (1.4):** con `tsconfig.build.json`, `dist/` contiene solo `app.js`, `core`, `modules` y `server.js`. `tsc --noEmit` sin errores.
- **Ejecución real:** `node dist/server.js` con `NODE_ENV=production` contra `reservas_prueba`, en el puerto 3101: `/health` 200, `GET /negocios/principal` 200, CORS con el origen de la web y `RateLimit-Policy` con `pk` (D9). Sin variables de Mercado Pago en el comando.
- **`render.yaml` (1.5):** nombres `turnos-canchas-api` y `turnos-canchas-web`, que figuraban libres el 2026-12-25. Campos contrastados con la documentación oficial del blueprint el mismo día. Sin secretos.
- **CI (1.6):** pasos de D4 agregados. Se comprueban en la próxima corrida.

Commit de T1: `1857791` (planificación en `84b6e8c`). CI en verde, incluidos los pasos "Compilar para producción" y "Arrancar el backend compilado", y las pruebas con base que no se habían repetido en local.

## T2a: reglas y servicio de la carga inicial (2026-12-25)

- **RED:** reglas, módulo inexistente; servicio vacío que lanza, 8 de 9 fallan (la restante, la de atomicidad, la cubre su mutación).
- **GREEN:** reglas 32 de 32 y servicio 9 de 9.
- **Mutaciones detectadas:** bloqueo `(6, 0)`, cada motivo de negativa, transacción, comparación de correos y control de `/` y `@` en `leerDestino`.
- **Cierre, repetido por el orquestador:** `tsc` sin errores, `unit` 2122 de 2122, `db` 971 de 971 sin omitidas y sin bases temporales sobrantes.
- **`revisor-multitenant`:** sin fugas entre negocios. Un registro público simultáneo solo deja un jugador de más o hace fallar la carga entera; se acepta.
- **Tamaño:** unas 498 líneas (143 de código); el usuario aceptó un solo commit.
- **Desvíos:** `negocio.update` filtra por `slug`, único. En 2.1, Context7 no estuvo disponible: las opciones de Prisma se comprobaron en los tipos instalados y en ejecución.
- **Para T2b:** `leerDestino` debe rechazar también una cadena con fragmento (`#`) o con el parámetro `host`, que harían mostrar un destino falso o parte de la contraseña. Los errores de Prisma se propagan crudos: el flujo nunca imprime su mensaje (D15).

Commit de T2a: `f84730a`, con la CI en verde.

## T2b: conversación, consola y script (2026-12-25)

- **RED:** flujo y consola, 37 fallan; `leerDestino` con fragmento o `host`, 3 fallan; conexión explícita, 8 fallan. **GREEN:** 77 de 77.
- **Mutaciones detectadas:** sin `CARGAR`, imprimir `error.message`, sin comparar contraseñas, URL del entorno, eco activo, con historial y sin descartar lo tecleado entre preguntas.
- **Cierre, repetido por el orquestador:** `tsc` sin errores, `unit` 2167 de 2167, `db` 971 de 971, `build` sin `scripts` en `dist` y salida 1 sin terminal interactiva.
- **Agregado del orquestador, posterior a esas corridas:** reconectar antes de guardar, porque Neon suspende la base a los 5 minutos. RED 1 de 43, GREEN 43 de 43 y `tsc` sin errores. En una base real, al cortar la conexión antes de guardar: sin reconexión, error P1017 y nada guardado; con reconexión, carga completa.
- **Desvíos:** `$connect()` explícito, porque Prisma 5.22 solo informa el código de una conexión fallida al conectar; una cadena mal formada se vuelve a pedir. En 3.1, Context7 no estuvo disponible: `readline` se comprobó en los tipos y en ejecución.
- **Tamaño:** unas 681 líneas (295 de `scripts/`); el usuario aceptó un solo commit.
- **Pendiente:** ensayo del usuario en PowerShell (3.8) contra la base temporal `ensayo_carga` (puerto 5434), que después borra el agente.

## T3: aviso global y errores de carga (2026-12-25)

- **Cierre estático:** lint, compilación con tipos y los tres `verificar`, correctos. 155 líneas.
- **Contador, con un guion de Node:** respuesta, error, tiempo agotado, corte, cancelación y reintento tras 401: ningún pedido queda sin descontar. axios 1.20.0 respeta el adaptador envuelto (comprobado en el código instalado; Context7 no estuvo disponible).
- **G1, hecho por el orquestador en Chrome, con proxy lento:** con 40 s, el aviso aparece a los 5,06 s y se va a los 40,06 s; respuesta rápida, sin aviso; tres pedidos de 7, 9 y 11 s, un solo aviso hasta el último; fallo con el aviso a la vista, se va y queda el error; foco conservado; texto en la región `status`; renovación de sesión de 8 s, aviso y sesión intacta; visible sobre un `<dialog>` abierto y con un solo `POST`. A 360 px sin desborde; contraste de 5,99 a 7,13 en los cinco temas.
- **G2:** error 500 y sin respuesta, reintento con fallo y con éxito, fecha y filtro conservados, una sola cancha con fallo, negocio sin canchas, negocio inexistente, ingreso y registro: correctos. "Reintentar" mide 44 px.
- **Desvío:** `bottom-auto` agregado a las clases de D17.
- **Límites:** a 360 px la caja tapa el título de la página mientras dura la espera; si un `<dialog>` se abre con el aviso ya a la vista, lo tapa. Sin probar: Firefox, lector de pantalla y teléfono real.

## Documentación (2026-12-25)

- Commit de T2b: `6fdfa6a`, con la CI en verde. Ensayo del usuario en su terminal (3.8) contra `ensayo_carga`: la carga se completó, con las dos cuentas, el negocio y el complejo comprobados en la base; la segunda ejecución se negó. No informó el resultado de la flecha arriba. La base de ensayo se borró.
- Guía en `docs/operacion/despliegue.md`, variables de producción en `docs/operacion/variables-entorno.md` y hoja de ruta actualizada (N.º 25 en curso y N.º 22 desde NEG-042 y ADM-070). Revisada completa por el orquestador. Lo que depende de Render, Neon o Mercado Pago está marcado "a comprobar al publicar".

## Publicación (2026-12-25)

- Commits de T3 y documentación: `4efb8b5` y `b2087cf`, con la CI en verde. `main` integrada por fast-forward en `b2087cf`, sin secretos en el rango publicado (búsqueda por patrones).
- PostgreSQL 16 en Neon, confirmado por el usuario. Blueprint creado; las direcciones asignadas coinciden con `render.yaml`.
- Comprobado por HTTP: `/health` 200, `GET /negocios/principal` 200 (migraciones aplicadas), CORS con el origen de la web, `/`, `/principal` y `/login` 200, y la web compilada con la dirección correcta de la API.
- Carga inicial hecha por el usuario contra Neon. La cuenta de desarrollo de la semilla recibe 401.
- `TRUST_PROXY=1`: `pk` estable en cinco pedidos y sin cambios con tres cabeceras `X-Forwarded-For` falsas. Falta comprobar que cambia desde otra red.
- La contraseña del dueño no coincidía al ingresar. El usuario vació las cuentas en Neon con un SQL que se niega si hay reservas, canchas o más de dos usuarios (ensayado antes en una base temporal) y repitió la carga. El dueño ingresó.
- 6.8 casi completa: comprobado por HTTP que el negocio tiene la política `EN_EL_LUGAR` y una cancha visible. Falta el ingreso de la cuenta de plataforma. El usuario dejó Mercado Pago (6.12) para más adelante.

## Respaldo de Neon (2026-12-28)

- 6.11 hecha: el usuario generó el respaldo desde su terminal con la dirección completa de Neon; la copia quedó fuera del repositorio, con la misma suma SHA-256 que el original.
- El ensayo con `pg_restore` directo falló: `unrecognized parameter "pg_attver"`, un parámetro propio de Neon. Sin esas 115 líneas, la restauración en una base local temporal terminó sin errores: 13 tablas, 18 migraciones y las restricciones de exclusión presentes. La base y los archivos temporales se borraron.
- Guía corregida en `docs/operacion/despliegue.md`. Sin ensayar: restaurar sobre una base de Neon.

## Cuenta de plataforma (2026-12-28)

- 6.8 hecha: el usuario ingresó en la web publicada con la cuenta de plataforma. Lo demás ya estaba comprobado en "Publicación".

## `TRUST_PROXY` (2026-12-28)

- Con `1`, 27 pedidos desde la misma red dieron tres `pk` distintos: correspondían a direcciones internas `10.x` de Render. La medición del 2026-12-25, con cinco pedidos, no lo mostró. Los visitantes compartían los límites de intentos.
- El usuario puso `3` en Render. 31 pedidos, 15 de ellos con cabeceras `X-Forwarded-For` falsas de una a tres direcciones: un solo `pk`, que no corresponde a los rangos de Cloudflare revisados. `render.yaml` y la guía actualizados.
- Se pasó de `1` a `3` sin medir `2`.
- Otra red (paso 3 de D9), medida por el cupo visto desde la casa mientras el usuario recargaba desde el celular: con datos móviles no hubo descuentos de más; con el Wi-Fi de la casa sí hubo 4, como corresponde. 6.9 hecha.

## Cierre de la fase 6 (2026-12-28)

- 6.10: el usuario probó la web publicada desde su teléfono, con datos móviles y tras dejar de usarla, e informó "salió todo bien" para toda la guía: aviso, registro, reserva, "Mis reservas", recarga y reserva en la grilla del dueño. No detalló cada paso.
- 6.13: búsqueda por patrones (Neon, Mercado Pago, GitHub, Render, claves privadas y cadenas de conexión) en los archivos versionados y en todo el historial: la única coincidencia es un token inventado de `backend/tests/cifradoTokens.test.ts`. No hay volcados ni archivos `.env` versionados, salvo `.env.example`.
- `4e82ce5` en `main`, con la CI en verde. No generó publicación, porque no cambia `backend/` ni `frontend/`; el código en línea es el de `b2087cf`, con `TRUST_PROXY=3` cargado en el panel.
- Sin comprobar: `channel_binding=require` con Prisma contra Neon; que otra sincronización del blueprint conserve las variables cargadas a mano; restaurar un respaldo sobre Neon; Mercado Pago publicado (6.12); Firefox y lector de pantalla.
