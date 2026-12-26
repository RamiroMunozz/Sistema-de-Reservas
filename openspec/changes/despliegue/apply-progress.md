# Avance: despliegue (N.º 25)

**Estado:** T1 terminado, a la espera del commit del usuario. Rama `desarrollo`, base `e8df603`.

## Línea de base (1.2)

Entre `5c078cd` y `e8df603` solo hay documentación, así que vale la verificación final del N.º 21 sobre `5c078cd`: `tsc` sin errores, `unit` 2090 de 2090, `db` 962 de 962, lint, build y los tres `verificar` correctos. No se repitió la suite `db` en este tramo.

## T1: compilación, blueprint y CI (2026-12-25)

- **RED (1.3):** con `backend/dist` borrada, `npm run build` termina en 0 y emite `dist/{prisma,src,tests}`, sin `dist/server.js`; `npm start` falla con `Cannot find module ... dist\server.js`.
- **GREEN (1.4):** con `tsconfig.build.json`, `dist/` contiene solo `app.js`, `core`, `modules` y `server.js`. `tsc --noEmit` sin errores.
- **Ejecución real:** `node dist/server.js` con `NODE_ENV=production` contra `reservas_prueba`, en el puerto 3101: `/health` 200, `GET /negocios/principal` 200, CORS con el origen de la web y `RateLimit-Policy` con `pk` (D9). Sin variables de Mercado Pago en el comando.
- **`render.yaml` (1.5):** nombres `turnos-canchas-api` y `turnos-canchas-web`, que figuraban libres el 2026-12-25. Campos contrastados con la documentación oficial del blueprint el mismo día. Sin secretos.
- **CI (1.6):** pasos de D4 agregados. Se comprueban en la próxima corrida.
