# Avance: despliegue (N.º 25)

**Estado:** T1 y T2a commiteados; T2b terminado, a la espera del ensayo y del commit del usuario. Rama `desarrollo`, base `e8df603`.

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
