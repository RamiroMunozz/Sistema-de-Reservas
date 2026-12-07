# Progreso de aplicación: registro-jugadores

Modo: TDD estricto (backend). Entrega: `stacked-to-main`, tramos T1, T2, T3a y T3b.

## Estado

- T1 (tareas 1.1 a 1.12): completo y commiteado por el usuario (`0b78264` y `1ec8488`).
- T2 (tareas 2.1 a 2.5 y 2.7): completo y commiteado por el usuario (`8614159`).
- T3a (tareas 3.1 a 3.5 y 3.7): completo y commiteado por el usuario (`fc57b74`). De 3.6 están hechos `lint` y `build`; falta la prueba manual.
- T3b (tareas 4.1 a 4.5): completo, sin commitear.
- Pendiente: 2.6, 3.6, 4.6 y 4.7 (pruebas manuales, a cargo del orquestador), 4.8 (commit del usuario) y fase 5 (cierre).

## Evidencia del ciclo TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.2 | suite unit y `tsc` | Línea de base | 938/938, `tsc` 0 | No aplica | No aplica | No aplica | No aplica |
| 1.3 | `datosInvitado.test.ts`, `reservaInvitadoCrear.test.ts` (sin editar) | Unit (aprobación) | 938/938 | No aplica: refactor | 938/938 | No aplica: sin comportamiento nuevo | `tsc` 0 |
| 1.4 | pruebas existentes de `negocios` | Unit (aprobación) | 938/938 | No aplica: refactor | 938/938 | No aplica: movimiento sin cambios | `tsc` 0 |
| 1.5, 1.8 | `registroJugador.test.ts` | Unit | Archivo nuevo | Observado | 31/31 | Límites en ambos lados, bytes ASCII y multibyte | `nombreDeCuentaSchema` y constantes |
| 1.6, 1.9 | `registroJugador.test.ts` | Unit y HTTP (Prisma simulado) | Archivo nuevo | Observado: `P2002` sin traducir, 201 en lugar de 400, 500 en lugar de 409 | 31/31 | `target` como arreglo y como nombre; otro `P2002` y otro error | `crearCuentaConSesion` |
| 1.7, 1.9 | `registroConcurrente.test.ts` | DB | Archivo nuevo | Carrera observada: `[201, 500]` | 2/2 | Resguardo de contraseña larga (ya pasaba, sin RED) | Sin cambios |
| 1.10 | cuatro archivos existentes | Unit y DB | `tsc` y `test:unit` fallaron sin `phone` (1 prueba y 1 error de tipos) | No aplica | 969/969 unit; 1250/1250 total | No aplica | No aplica |
| 2.1, 2.2 | `respuestasListaBlanca.test.ts` | HTTP (Prisma simulado) | 7/7 | Observado: 2 fallan (falta `phone` en las claves del usuario), 6 pasan | 8/8; unit 970/970; `tsc` 0 | Dueño con teléfono y dueño sin teléfono (`null`) | `crearConTitular` y `crearComoDueno` en la prueba |
| 2.3, 2.4 | Sin pruebas de frontend (`calidad-ci`) | Lint y build | No aplica | No aplica | `lint` y `build` correctos | Pendiente en 2.6 (manual) | `contactoDeReserva` como función pura |
| 3.1 a 3.5 | Sin pruebas de frontend (`calidad-ci`) | Lint y build | No aplica | No aplica | `lint` y `build` correctos | Pendiente en 3.6 (manual) | `ingreso.ts` y `telefono.ts` como funciones puras compartidas |
| 4.1 a 4.5 | Sin pruebas de frontend (`calidad-ci`) | Lint y build | No aplica | No aplica | `lint` y `build` correctos | Pendiente en 4.6 y 4.7 (manual) | Mensaje del teléfono como constante compartida |

RED conjunto de 1.5 y 1.6: 25 fallan y 6 pasan (resguardos).

## Evidencia de la unidad de trabajo T1

| Evidencia | Valor |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/registroJugador.test.ts`: 31/31 |
| Verificación en ejecución | `registroConcurrente.test.ts` contra `reservas_prueba` (puerto 5434): 2/2 |
| Verificación del tramo | `tsc --noEmit` 0; `test:unit` 969/969 con `DATABASE_URL` inalcanzable; `npm test` 1250/1250 con la semilla recargada |
| Límite de reversa | `core/validacion/telefono.ts`, `core/errors/unicidad.ts`, `auth.dto.ts`, `auth.service.ts`, `public.dto.ts`, `negocio.service.ts` y sus pruebas |

## Evidencia de la unidad de trabajo T2

| Evidencia | Valor |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/respuestasListaBlanca.test.ts`: 8/8 |
| Verificación en ejecución | Pendiente: prueba manual 2.6 (panel en `vite preview` con backend en 3100) |
| Verificación del tramo | `tsc --noEmit` 0; `test:unit` 970/970 con `DATABASE_URL` inalcanzable; `npm test` 1251/1251 contra `reservas_prueba` con la semilla recargada; `lint` y `build` del frontend correctos |
| Límite de reversa | `vistaAdmin.ts`, `respuestasListaBlanca.test.ts`, `tests/ayudantes/reservasDePrueba.ts` y `AdminDashboard.tsx` |

## Evidencia de la unidad de trabajo T3a

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm.cmd run lint` en `frontend`: salida 0; `npm.cmd run build`: salida 0 (1884 módulos) |
| Verificación en ejecución | Pendiente: prueba manual 3.6 (ingreso desde la barra, redirección, cierre de sesión, nombre en la barra y teléfono del invitado) |
| Límite de reversa | `utils/ingreso.ts`, `utils/telefono.ts`, `LoginPage.tsx`, `BookingsPage.tsx`, `Navbar.tsx` y `types/index.ts` |

## Evidencia de la unidad de trabajo T3b

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm.cmd run lint` en `frontend`: salida 0; `npm.cmd run build`: salida 0 (1885 módulos) |
| Verificación en ejecución | Pendiente: pruebas manuales 4.6 (AUT-031) y 4.7 (AUT-012) en el navegador |
| Límite de reversa | `RegistroPage.tsx`, la ruta en `App.tsx`, los enlaces y el ajuste de ancho en `Navbar.tsx` y `LoginPage.tsx`, la constante del mensaje en `utils/telefono.ts` y `BookingsPage.tsx`, y la fila 9 de la hoja de ruta |

## Presupuesto de revisión

- T1: 533 líneas autoradas (altas + bajas, sin artefactos de `openspec/`), commiteadas en dos partes: extracción (67) y validación (466, unas 345 de pruebas).
- T2: 160 líneas autoradas (123 altas y 37 bajas), dentro del presupuesto de 400.
- T3a: 86 líneas autoradas (57 altas y 29 bajas), dentro del presupuesto de 400.
- T3b: 320 líneas autoradas (303 altas y 17 bajas, 255 de ellas en `RegistroPage.tsx`), dentro del presupuesto de 400.

## Desviaciones del diseño

- T1: la transacción del registro pasó a un método privado `crearCuentaConSesion` que contiene el `try/catch` de D4. Mismo comportamiento.
- T2: ninguna en el código de producción. Además de lo previsto, `tests/ayudantes/reservasDePrueba.ts` suma `phone` al tipo del usuario para que las pruebas compilen. En "Todas las Reservas", el teléfono de una reserva con cuenta va en una línea propia, porque el bloque de datos del titular es exclusivo del invitado.
- T3a: ninguna. El mensaje de error del teléfono sigue en `BookingsPage.tsx`; T3b debe mostrar el mismo texto en el registro (D8).
- T3b: el mensaje de error del teléfono pasó a la constante `MENSAJE_TELEFONO_INVALIDO` de `utils/telefono.ts`, usada por `BookingsPage.tsx` y `RegistroPage.tsx` (el texto no cambia). La barra pasa a varias líneas en pantallas angostas; falta confirmarlo en el navegador (4.6).

## Estado final al archivar (2026-12-07)

Esto reemplaza lo que este registro dice arriba sobre pendientes: T3b quedó commiteado en `8d6cd91`, las pruebas manuales 2.6, 3.6, 4.6 y 4.7 pasaron y la fase 5 está hecha.
