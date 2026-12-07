# Informe de verificación: registro-jugadores

Fecha: 2026-12-07. Rama `desarrollo`, HEAD `8d6cd91` (commits `0b78264`, `1ec8488`, `fc57b74`, `8614159` y `8d6cd91`). Modo: TDD estricto (backend).

## Veredicto

Aprobado con observaciones: 0 CRÍTICOS, 2 ADVERTENCIAS y 3 SUGERENCIAS. No se encontró ningún requisito de las delta specs sin implementar.

## Tareas

36 tareas: 35 marcadas. Sin marcar: 4.8 (commit de T3b, a cargo del usuario); el commit existe (`8d6cd91`). No se modificó `tasks.md`.

## Ejecución

| Comando | Resultado |
|---|---|
| `npx.cmd tsc --noEmit` (backend) | salida 0 |
| `npm.cmd run test:unit` con `DATABASE_URL` inalcanzable | salida 0; 49 archivos, 970 de 970 |
| `prisma migrate deploy` y `db seed` en `reservas_prueba` (5434) | sin migraciones pendientes; semilla cargada |
| `npm.cmd test` contra `reservas_prueba` | salida 0; 67 archivos, 1251 de 1251 |
| `vitest run` de `registroJugador`, `respuestasListaBlanca`, `registroConcurrente`, `datosInvitado` y `reservaInvitadoCrear` | 5 archivos, 95 de 95 |
| `npm.cmd run lint` (frontend) | salida 0 |
| `npm.cmd run build` (frontend, salida en un directorio temporal) | salida 0 |

La semilla reemplazó los datos de `reservas_prueba`. La prueba manual en el navegador (2.6, 3.6, 4.6 y 4.7) no se repitió: se toma lo observado por el orquestador.

## Cumplimiento por requisito

El frontend no tiene pruebas automáticas por regla del proyecto (`calidad-ci`): sus escenarios se apoyan en lint, build, lectura del código y prueba manual.

| Requisito | Evidencia | Estado |
|---|---|---|
| AUT-001 | `registroJugador.test.ts:169-265`, `registroConcurrente.test.ts:30-48`, `rutasSesion.test.ts` (rol y negocio) | Cumple |
| AUT-002 | `registroJugador.test.ts:64-132` y `232-256`, `registroConcurrente.test.ts:50-66` | Cumple |
| AUT-012 | `frontend/src/utils/ingreso.ts`; manual 3.6 y 4.7 | Cumple (ver S1) |
| AUT-031 | `RegistroPage.tsx`, `Navbar.tsx`, `App.tsx`; manual 4.6 | Cumple |
| ADM-008 | `vistaAdmin.ts:14-20`; `respuestasListaBlanca.test.ts:292-335` | Cumple (ver W1) |
| ADM-016 | `contactoDeReserva` en `AdminDashboard.tsx`; manual 2.6 | Cumple |
| NEG-007 | `auth.dto.ts` (`contrasenaSchema`); `registroJugador.test.ts:135-150` | Cumple |
| RES-013 | `booking.service.ts:235` y `258` (`include` compartido); manual 2.6 | Cumple (ver W1) |
| RES-016 | `respuestasListaBlanca.test.ts:292-335` | Cumple |

Diseño: D1 a D9 respetados. Desviaciones registradas en `apply-progress.md` (método `crearCuentaConSesion` y constante `MENSAJE_TELEFONO_INVALIDO`), sin cambio de comportamiento. `datosInvitado.test.ts` y `reservaInvitadoCrear.test.ts` no cambiaron. No se agregaron tipos `any`. La hoja de ruta registra la condición de no ofrecer el registro hasta `politica-cobro`.

## TDD estricto

| Control | Resultado |
|---|---|
| Tabla de evidencia en `apply-progress.md` | Presente |
| Archivos de prueba declarados | Existen |
| GREEN | Confirmado por la ejecución actual |
| RED | Declarado como observado (25 de 31; carrera `[201, 500]`; 2 en la lista blanca); no se puede reproducir después. El total de 31 casos coincide con el archivo |
| Triangulación | Adecuada en el backend |
| Red de seguridad | Línea de base 938 de 938 y 7 de 7 |

Capas de las pruebas del cambio: unit (esquemas y servicio con Prisma simulado), integración HTTP (supertest) y base de datos (2 casos). Sin E2E. Cobertura: no hay herramienta configurada. Calidad de las aserciones: no se encontraron tautologías, bucles vacíos ni pruebas que no ejerciten código de producción.

## Hallazgos

### CRÍTICOS

Ninguno.

### ADVERTENCIAS

- **W1.** Los escenarios con `user.phone` de los listados (ADM-008 "Reserva con cuenta y teléfono" y "Cuenta sin teléfono", RES-013 "Reserva con cuenta") no tienen prueba automática sobre `GET /admin/all` ni `GET /admin/daily`: `backend/tests/rutasAdminReservas.test.ts:349` y `:423` no lo comprueban, y `respuestasListaBlanca.test.ts:292-335` solo cubre `POST /admin/create`. El comportamiento depende del `include` compartido (`booking.service.ts:235` y `:258`) y de la prueba manual 2.6.
- **W2.** `openspec/changes/registro-jugadores/apply-progress.md:10-11` (y las filas "Pendiente" de las líneas 45, 54 y 62) quedó desactualizado: indica T3b sin commitear y las pruebas manuales pendientes. `tasks.md:98` (4.8) sigue sin marcar. Conviene reconciliarlos antes de archivar.

### SUGERENCIAS

- **S1.** `frontend/src/utils/ingreso.ts:18-21` y `:29` comparan las rutas de ingreso de forma exacta. Con `/registro/` o `/Login` escritos a mano, esa ruta podría quedar como origen y destino, contra AUT-012. Inferido de la lectura del código; no se probó en el navegador.
- **S2.** El 409 por la consulta previa (`auth.service.ts:27-29`) no tiene una prueba determinista sobre el registro: la prueba concurrente puede resolverse por cualquiera de los dos caminos.
- **S3.** Los escenarios "Nombre en el límite", "Contraseña en el límite de bytes" (AUT-002) y la contraseña de 73 bytes del alta de dueño (NEG-007) se prueban solo sobre el esquema, no por HTTP.

## Pendiente para el archivo

Fusionar las cuatro delta specs, aplicar las "Indicaciones para el archivo" de `autenticacion` (observaciones 1, 8 y 10) y actualizar el estado de la fila 9 de `docs/producto/hoja-de-ruta.md`.
