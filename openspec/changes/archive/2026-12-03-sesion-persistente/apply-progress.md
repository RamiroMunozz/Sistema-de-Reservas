# Progreso de implementación: sesión persistente

Modo: TDD estricto en el backend (primera tanda); el frontend no tiene corredor de pruebas y la documentación no lo requiere (segunda tanda). Tareas completas: 47 de 55 (fases 1 a 7 y 9). Pendientes: fase 8 (prueba manual en el navegador, orquestador) y fase 10 (verificación final). La segunda tanda no commiteó ni preparó cambios.

- Primera tanda: fases 1 a 5 (S1a, S1b, S1c, S2a y S2b), commiteadas por el usuario hasta `b9d604b`.
- Fase 6: hecha por el usuario y el orquestador (base de desarrollo migrada con respaldo; ver `tasks.md`).
- Segunda tanda: fases 7 (S3, cliente) y 9 (S4, documentación). No se tocó ninguna base ni archivos `.env`.

## Línea base (tarea 1.1)

- `npm.cmd run test:unit`: 821 de 821 en 43 archivos.
- `npx.cmd tsc --noEmit`: sin errores.
- Frontend: `npm.cmd run lint` y `npm.cmd run build` sin errores.

## Evidencia del ciclo TDD

| Tareas | Prueba | Capa | Red de seguridad | RED observado | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.2 a 1.4 | `reglaRotacion.test.ts` | unit | N/A (nuevo) | "Cannot find module reglaRotacion.js" | 15 de 15 | 7 casos y límites | Sin cambios necesarios |
| 1.5 a 1.8 | migración | estructural | línea base | N/A (esquema y SQL) | `migrate deploy` y `migrate diff` sin diferencias | Omitida: estructural | N/A |
| 2.1 a 2.5 | `sesionPersistente.test.ts` | db | N/A (nuevo) | "Cannot find module sesion.service.js" | 20 de 20 | Escenarios de AUT-016 a AUT-022 | Sin cambios necesarios |
| 3.1 a 3.2 | `concurrenciaRenovacionSesion.test.ts` | db | N/A (nuevo) | No hubo: pasó en la primera corrida | 3 de 3 | Sin `FOR UPDATE` (temporal, restaurado) falló solo el caso del bloqueo retenido | N/A |
| 4.1 a 4.7 | `rutasSesion.test.ts` | unit | línea base | 23 fallos de 25 (rutas inexistentes; los 2 de JSON inválido en login y refresh ya pasaban). Con el diseño literal de D7, 2 fallos (500 en vez de 204) | 26 de 26 | Cuerpos inválidos, JSON inválido y demasiado grande, limitador. El caso con barra final y mayúsculas no tuvo un RED de comportamiento propio | Sin cambios necesarios |
| 5.1 a 5.6 | `authRoles.test.ts`, `rutasSesion.test.ts`, `sesionPersistente.test.ts` | unit y db | unit en verde | 4 fallos unit (sin `refreshToken`) y 4 fallos db (400 en refresh y sesiones sin limpiar) | 34 de 34 unit y 24 de 24 db. Los 2 casos "no crea sesión" pasaban antes (guardas) | Registro, ingreso, dueño, credenciales inválidas, flujo HTTP | Sin cambios necesarios |
| 7.1 a 7.7 | sin pruebas automáticas (frontend, cambio `calidad-ci`) | N/A | línea base | N/A: no hay corredor de pruebas | lint y build correctos | N/A | N/A |
| 9.1 a 9.6 | documentación | N/A | N/A | N/A | relectura contra el código | N/A | N/A |

## Evidencia por unidad de trabajo

| Unidad | Prueba enfocada | Comprobación en ejecución | Reversa |
|---|---|---|---|
| S1a | `test:unit -- reglaRotacion`: 15 de 15 | `migrate deploy` en `reservas_prueba`, `migrate diff` sin diferencias; `npm test` 1017 de 1017 | Revertir el commit; las tablas pueden quedar sin uso |
| S1b | `test:db -- sesionPersistente`: 20 de 20 | `npm test` 1037 de 1037 | Servicio y prueba nuevos |
| S1c | `test:db -- concurrenciaRenovacionSesion`: 3 de 3 | `npm test` 1040 de 1040 | Prueba y su línea en la clasificación |
| S2a | `test:unit -- rutasSesion`: 26 de 26; `test:unit` 862 de 862; `tsc` correcto | N/A: el flujo HTTP contra la base se prueba en S2b | Quitar las dos rutas |
| S2b | `test:unit -- authRoles rutasSesion`: 34 de 34 | `npm test` 1074 de 1074 en 61 archivos; `test:unit` 866 de 866, también con `DATABASE_URL` inalcanzable y `DATABASE_URL_PRUEBA` vacía; `tsc` correcto; `migrate diff` sin diferencias | Revertir el commit; el cliente actual ignora el campo nuevo |
| S3 | `npm.cmd run lint`: código 0; `npm.cmd run build`: código 0, 1883 módulos | Pendiente: fase 8 (prueba manual en el navegador, orquestador) | `frontend/src/api/sesion.ts` (nuevo), `api/axios.ts`, `context/AuthContext.tsx`, `context/authContextDef.ts`, `pages/LoginPage.tsx`; el backend sigue sirviendo al cliente anterior |
| S4 | N/A (solo documentación) | N/A: lectura contra el código (`MyBookingsPage.tsx`, `auth.ts`, migración) | Revertir los cinco archivos de documentación |

## Líneas cambiadas por unidad (adiciones más eliminaciones, aproximadas)

| Unidad | Líneas | Archivos |
|---|---|---|
| S1a | 283 | `schema.prisma`, `migration.sql`, `reglaRotacion.ts`, `reglaRotacion.test.ts`, `tokenAcceso.ts`, skill `prisma-migraciones` |
| S1b | 605 (supera 400) | `sesion.service.ts`, `sesionPersistente.test.ts`*, `archivosConBase.ts`* |
| S1c | 121 | `concurrenciaRenovacionSesion.test.ts`, `archivosConBase.ts`* |
| S2a | 320 | `limitadorRenovacion.ts`, `auth.dto.ts`, `auth.controller.ts`, `auth.routes.ts`, `rutasSesion.test.ts`* |
| S2b | 280 | `auth.service.ts`, `authRoles.test.ts`, `rutasSesion.test.ts`*, `sesionPersistente.test.ts`* |
| S3 | 369 | `sesion.ts` (189, nuevo), `axios.ts` (72), `AuthContext.tsx` (74), `authContextDef.ts` (3), `LoginPage.tsx` (31) |
| S4 | 29 (sin artefactos SDD) | `variables-entorno.md` (14), `glosario.md` (5), skill `dominio-reservas` (4), `hoja-de-ruta.md` (2), `specs/reservas/spec.md` (4) |

Los archivos con asterisco se comparten entre unidades del backend.

## Desviaciones del diseño

1. D7: un manejador de error dentro del router no recibe los errores del parser global, porque Express saltea los routers ante un error. `authRoutes` exporta `[router, absorberCuerpoInvalidoEnLogout]`; el manejador se limita al `POST` de `/logout`. `app.ts` no se tocó.
2. D9 y la tabla de archivos se alinearon con AUT-017: 400 solo ante `refreshToken` ausente, vacío o no texto; `TOKEN_VALIDO` se usa solo en el cierre (`cierreSesionSchema`).
3. La transacción de renovación usa `maxWait` 5 s y `timeout` 10 s, como el bloqueo de cancha.
4. D10: `leerSesion` (que limpia) se usa solo al restaurar al cargar; se agregó `consultarSesion`, sin escrituras, para los cambios de otra pestaña, el interceptor, la renovación y el cierre. Motivo: otra pestaña guarda las claves de a una y limpiar ante un estado a medias borraría una sesión buena. Anotado en `design.md`.
5. D11: si la sesión guardada cambió durante la renovación pero es del mismo usuario, el resultado es `renovada` y no se llama a `logout` (revocaría la sesión compartida cuando falta `navigator.locks`). Se pide el cierre del token recibido solo si ya no hay sesión o es de otro usuario. Anotado en `design.md`.
6. Tarea 9.4: además de la fila de `auth`, se actualizó la fila del cliente HTTP del mapa de módulos para incluir `sesion.ts`. También se actualizó la referencia de líneas de la observación 12 en "Evidencia".
7. `Navbar.tsx` no cambió: la firma de `logout` es la misma.

## Riesgos y observaciones

- S1b supera el presupuesto de 400 líneas: se sugiere aceptar `size:exception` (servicio con sus pruebas).
- El cliente no tiene pruebas automáticas: AUT-012 a AUT-014 y AUT-024 a AUT-027 quedan sin comprobar hasta la fase 8.
- Fase 8, a observar: al cerrar sesión desde una ruta protegida, `ProtectedRoute` podría redirigir con `from` antes de que `Navbar` navegue a `/login`, y el siguiente ingreso volvería a esa ruta.
- Respuesta perdida repetida sin `navigator.locks`: dos pestañas que reintenten a la vez el mismo token viejo emiten dos reemplazos y el segundo invalida al primero (D3, caso 7). El candado lo evita.
- `POST /auth/refresh` con JSON inválido responde 500, igual que las demás rutas; no está en el alcance.
- `MyBookingsPage` no declara el estado `EXPIRED` (registrado en la observación 12, sin corregir código).

## Commits sugeridos

Ya hechos por el usuario: planificación, S1a y la sesión persistente del backend (`5bb6fea`, `2b15328`, `b9d604b`). Pendientes:

1. `feat(frontend): renovar la sesión automáticamente y cerrarla en el servidor` (los cinco archivos de S3).
2. `docs(auth): documentar la sesión persistente y corregir la observación de Mis reservas` (S4 y los artefactos SDD actualizados).
