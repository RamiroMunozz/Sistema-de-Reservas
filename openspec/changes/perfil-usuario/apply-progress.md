# Progreso de aplicación: perfil-usuario (N.º 20)

Modo: TDD estricto (Vitest). Entrega: un commit del usuario por tramo en `desarrollo`, sin PR.
Alcance aplicado hasta ahora: fase 0, fase 1 (T1a, commit `b7c0a76`) y fase 2 (T1b, 2.1 a 2.9, sin commit). La fase 3 en adelante está pendiente.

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

## Fase 2: T1b, `PATCH` del perfil

1.11 comprobada con git: commit del usuario `b7c0a76` (`feat(perfil): consultar el perfil propio y reservar la dirección perfil`), árbol limpio antes de editar.

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 2.1, 2.3 a 2.5 | `tests/rutasPerfil.test.ts` | unit (supertest) | 11 de 11 antes de editar | 28 fallan y 12 pasan de 40: la ruta `PATCH` no existe (404 en lugar de 200, 400, 401 o 500). De las pruebas nuevas, solo "sin token responde 401" pasaba de antemano, porque `authenticate` cubre todo el router | 40 de 40 | Normalización; ausente y tabla de inválidos por campo; 5 y 16 dígitos; tres roles sin teléfono; dueño y súper admin editan; campos ajenos; sin cuerpo; sin token; `P2025` (401) y otro código (500) | Sin cambios necesarios |
| 2.2, 2.3 a 2.5 | `tests/edicionPerfil.test.ts` | db | N/A (archivo nuevo) | 6 de 6 fallan con 404 contra `reservas_prueba`, sin omitidas | 6 de 6 | Guardado y otra cuenta intacta; cuenta sin teléfono; teléfono antiguo válido e inválido; sesiones y tokens; reserva pasada e invitado | Sin cambios necesarios |

Pruebas nuevas: 35 (29 en `rutasPerfil` y 6 en `edicionPerfil`). Pruebas de aprobación: ninguna. Funciones puras nuevas: ninguna (el DTO reutiliza las reglas del registro).

### Cierre (2.6 y 2.7)

| Comando (desde `backend/`) | Resultado |
|---|---|
| `tsc --noEmit` | Sin errores |
| `vitest run --project unit` con `DATABASE_URL` inalcanzable | 1704 de 1704 (65 archivos), sin omitidas |
| `prisma migrate deploy` sobre `reservas_prueba` | 15 migraciones, sin pendientes |
| `tsx prisma/seed.ts` sobre `reservas_prueba` | Semilla recargada |
| `vitest run` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` en `reservas_prueba` | 2403 de 2403 (102 archivos), sin omitidas |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/rutasPerfil.test.ts`: 40 de 40; `vitest run --project db tests/edicionPerfil.test.ts`: 6 de 6 |
| Comprobación en ejecución (2.8) | Servidor propio en el puerto 3101 contra `reservas_prueba`, secreto ficticio, arrancado desde un directorio sin `.env`; detenido al terminar y puerto libre |
| Límite de reversa | `perfil/perfil.dto.ts`, `editar` en servicio, controlador y rutas, el `export` en `auth/auth.dto.ts`, `edicionPerfil.test.ts`, su línea en `archivosConBase.ts` y el bloque `PATCH` de `rutasPerfil.test.ts` |

HTTP real observado (usuario creado para la prueba y borrado al final):

| Pedido | Resultado |
|---|---|
| Registro e ingreso | 201 y 200 |
| `GET /perfil` | 200 con los datos del registro |
| `PATCH` con espacios, teléfono con formato y `role` ajeno | 200; "Luisa", "Gómez", `5491144443333`, rol `JUGADOR` |
| `GET /perfil` posterior | 200 con los datos nuevos |
| `PATCH` sin `phone` | 400, `errors` en `phone` ("phone es obligatorio") |
| `PATCH` sin cuerpo | 400, `errors` en `firstName`, `lastName` y `phone` |
| `PATCH` sin token | 401 |
| `GET /perfil` final | 200, sin cambios tras los rechazos |

### Medición (2.9)

Altas más bajas, sin `openspec/`: 476 líneas. En archivos existentes, 251 (`git diff --numstat`); en archivos nuevos, 225 (`edicionPerfil.test.ts` 213 y `perfil.dto.ts` 12). Producción: 48; pruebas y clasificación: 428.

**Pasa del presupuesto de 400** y del estimado de 270 a 380. No se recortaron pruebas. Falta la consulta al usuario antes del commit 2.10 (`ask-on-risk`): es una unidad cohesiva y casi todo son pruebas.

### Desvíos del diseño

Ninguno. Con `firstName` o `lastName` ausentes o nulos, el mensaje es el genérico de Zod en inglés, como anticipa D3.

## Pendiente

- 2.10 (usuario): commit `feat(perfil): editar nombre, apellido y teléfono`, previa consulta por las 476 líneas.
- Fases 3 a 12.
