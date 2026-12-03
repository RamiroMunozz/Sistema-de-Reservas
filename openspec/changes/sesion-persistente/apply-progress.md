# Progreso de implementación: sesión persistente

Modo: TDD estricto (backend). Alcance de esta tanda: fases 1 a 5 (S1a, S1b, S1c, S2a y S2b), por decisión del usuario de implementar solo el backend. Tareas completas: 31 de 55. Pendientes: fases 6 a 10. Sin commits ni cambios en el área de preparación.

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

## Evidencia por unidad de trabajo

| Unidad | Prueba enfocada | Comprobación en ejecución | Reversa |
|---|---|---|---|
| S1a | `test:unit -- reglaRotacion`: 15 de 15 | `migrate deploy` en `reservas_prueba`, `migrate diff` sin diferencias; `npm test` 1017 de 1017 | Revertir el commit; las tablas pueden quedar sin uso |
| S1b | `test:db -- sesionPersistente`: 20 de 20 | `npm test` 1037 de 1037 | Servicio y prueba nuevos |
| S1c | `test:db -- concurrenciaRenovacionSesion`: 3 de 3 | `npm test` 1040 de 1040 | Prueba y su línea en la clasificación |
| S2a | `test:unit -- rutasSesion`: 26 de 26; `test:unit` 862 de 862; `tsc` correcto | N/A: el flujo HTTP contra la base se prueba en S2b | Quitar las dos rutas |
| S2b | `test:unit -- authRoles rutasSesion`: 34 de 34 | `npm test` 1074 de 1074 en 61 archivos; `test:unit` 866 de 866, también con `DATABASE_URL` inalcanzable y `DATABASE_URL_PRUEBA` vacía; `tsc` correcto; `migrate diff` sin diferencias | Revertir el commit; el cliente actual ignora el campo nuevo |

## Líneas cambiadas por unidad (adiciones más eliminaciones, aproximadas)

| Unidad | Líneas | Archivos |
|---|---|---|
| S1a | 283 | `schema.prisma`, `migration.sql`, `reglaRotacion.ts`, `reglaRotacion.test.ts`, `tokenAcceso.ts`, skill `prisma-migraciones` |
| S1b | 605 (supera 400) | `sesion.service.ts`, `sesionPersistente.test.ts`*, `archivosConBase.ts`* |
| S1c | 121 | `concurrenciaRenovacionSesion.test.ts`, `archivosConBase.ts`* |
| S2a | 320 | `limitadorRenovacion.ts`, `auth.dto.ts`, `auth.controller.ts`, `auth.routes.ts`, `rutasSesion.test.ts`* |
| S2b | 280 | `auth.service.ts`, `authRoles.test.ts`, `rutasSesion.test.ts`*, `sesionPersistente.test.ts`* |

Los archivos con asterisco se comparten entre unidades: `archivosConBase.ts` (S1b y S1c), `sesionPersistente.test.ts` (S1b y S2b; el bloque "flujo HTTP" y los imports de `app`, `supertest` y `hashPassword` son de S2b) y `rutasSesion.test.ts` (S2a y S2b; el doble de Prisma, `crearSesion` y el bloque "registro e inicio de sesión" son de S2b). Para commitear por unidad hace falta `git add -p`.

## Desviaciones del diseño

1. D7: un manejador de error dentro del router no recibe los errores del parser global, porque Express saltea los routers ante un error. `authRoutes` exporta `[router, absorberCuerpoInvalidoEnLogout]`; el manejador se limita al `POST` de `/logout`. `app.ts` no se tocó.
2. D9 y la tabla de archivos se alinearon con AUT-017: 400 solo ante `refreshToken` ausente, vacío o no texto; `TOKEN_VALIDO` se usa solo en el cierre (`cierreSesionSchema`).
3. La transacción de renovación usa `maxWait` 5 s y `timeout` 10 s, como el bloqueo de cancha.

## Riesgos y observaciones

- S1b supera el presupuesto de 400 líneas: se sugiere aceptar `size:exception` (servicio con sus pruebas).
- Respuesta perdida repetida sin `navigator.locks`: dos pestañas que reintenten a la vez el mismo token viejo emiten dos reemplazos y el segundo invalida al primero (D3, caso 7). El candado de S3 lo evita.
- `POST /auth/refresh` con JSON inválido responde 500, igual que las demás rutas; no está en el alcance.
- Antes de levantar este backend contra la base de desarrollo hay que hacer la fase 6: sin las tablas fallan el registro y el inicio de sesión.

## Commits sugeridos

0. `docs(openspec): planificar sesion-persistente`
1. `feat(auth): agregar las tablas de sesión, su migración y la regla de rotación`
2. `feat(auth): agregar el servicio de sesión con rotación y revocación`
3. `test(auth): probar la renovación concurrente de la sesión con la base real`
4. `feat(auth): exponer la renovación y el cierre de sesión`
5. `feat(auth): entregar el token de refresco en el registro y el inicio de sesión`
