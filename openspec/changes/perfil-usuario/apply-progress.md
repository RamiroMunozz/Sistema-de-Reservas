# Progreso de aplicación: perfil-usuario (N.º 20)

Modo: TDD estricto (Vitest). Entrega: un commit del usuario por tramo en `desarrollo`, sin PR.
Alcance aplicado hasta ahora: fase 0 y fase 1 (T1a). La fase 2 en adelante está pendiente.

## Fase 0: línea de base (2026-12-23)

| Tarea | Resultado observado |
|---|---|
| 0.1 | Commit de planificación del usuario `047a68d` (incluye `docs/producto/hoja-de-ruta.md`); árbol limpio antes de editar |
| 0.2 | Rama `desarrollo`, igual a `origin/desarrollo`, en `047a68d` (`76f362f` más el commit de 0.1) |
| 0.3 | Contenedor `reservas_prueba` encendido (puerto 5434); `prisma migrate deploy`: 15 migraciones, sin pendientes; semilla recargada con `tsx prisma/seed.ts` |
| 0.4 | `tsc --noEmit` sin errores; proyecto `unit` 1660 de 1660 (64 archivos); suite completa 2353 de 2353 (100 archivos), sin omitidas ni fallos previos |
| 0.5 | `lint`, `build`, `verificar:paleta` (Total: 0), `verificar:contraste` (todos los pares cumplen en 5 temas) y `verificar:temas` (5 temas, 4 rutas fijas, 35 casos) correctos |

0.6 y 0.7 ya estaban hechas en la planificación.

## Fase 1: T1a, slug reservado, módulo y `GET`

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.1, 1.4 a 1.6 | `tests/rutasPerfil.test.ts` | unit (supertest) | N/A (archivo nuevo) | 11 de 11 fallan: la ruta no existe (404 en lugar de 200 o 401; `findUnique` sin llamar) | 11 de 11 | Tres roles, `phone` nulo y sin normalizar, sin token, token inválido y vencido, usuario borrado, identificador ajeno | Sin cambios necesarios |
| 1.2, 1.7 | `tests/slugNegocio.test.ts`, `tests/resolutorNegocio.test.ts` | unit | Suite de base en verde | 4 fallan y 66 pasan: `perfil` aceptado en la lista, el alta, la edición y el resolutor (consultaba la base) | 82 de 82 junto con `rutasPerfil` | Alta, edición del dueño y resolutor público | Sin cambios necesarios |
| 1.3 | `tests/rutasSesion.test.ts`, `tests/registroJugador.test.ts` | unit (aprobación) | Suite de base en verde | N/A: refactor sin cambio de comportamiento (mover la constante) | 72 de 72 junto con `rutasPerfil` | Omitida: una constante, un solo resultado posible | Es el refactor |

Pruebas nuevas: 15 (11 en `rutasPerfil`, 3 en `slugNegocio` y 1 en `resolutorNegocio`).

### Cierre (1.9)

| Comando (desde `backend/`) | Resultado |
|---|---|
| `tsc --noEmit` | Sin errores |
| `vitest run --project unit` con `DATABASE_URL` inalcanzable | 1675 de 1675 (65 archivos) |
| `vitest run` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en `reservas_prueba`, semilla recargada | 2368 de 2368 (101 archivos), sin omitidas |

El frontend no se modificó en T1a; su línea de base es la de 0.5.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/rutasPerfil.test.ts tests/slugNegocio.test.ts tests/resolutorNegocio.test.ts`: 82 de 82 |
| Comprobación en ejecución | N/A: la ruta se prueba con supertest contra `app` y todavía no hay interfaz (tabla de unidades de `tasks.md`) |
| Límite de reversa | `backend/src/modules/perfil/`, `auth/mensajes.ts`, el montaje en `app.ts`, el import en `sesion.service.ts`, `perfil` en `negocios/slug.ts` y las tres pruebas |

### Medición (1.10)

Altas más bajas, sin `openspec/`: 271 líneas (14 en archivos existentes según `git diff --numstat`, 257 en archivos nuevos, de las cuales 178 son de `rutasPerfil.test.ts`). Dentro del presupuesto de 400 y del estimado de 200 a 280.

### Desvíos del diseño

Ninguno.

## Pendiente

- 1.11 (usuario): commit `feat(perfil): consultar el perfil propio y reservar la dirección perfil`.
- Fases 2 a 12.
