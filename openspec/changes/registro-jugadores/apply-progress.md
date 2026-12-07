# Progreso de aplicación: registro-jugadores

Modo: TDD estricto (backend). Entrega: `stacked-to-main`, tramos T1, T2, T3a y T3b.

## Estado

- T1 (tareas 1.1 a 1.11): completo, sin commitear.
- Pendiente: 1.12 (commit del usuario), fase 2 (T2), fase 3 (T3a), fase 4 (T3b) y fase 5 (cierre).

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

RED conjunto de 1.5 y 1.6: 25 fallan y 6 pasan (resguardos).

## Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npx.cmd vitest run tests/registroJugador.test.ts`: 31/31 |
| Verificación en ejecución | `registroConcurrente.test.ts` contra `reservas_prueba` (puerto 5434): 2/2 |
| Verificación del tramo | `tsc --noEmit` 0; `test:unit` 969/969 con `DATABASE_URL` inalcanzable; `npm test` 1250/1250 con la semilla recargada |
| Límite de reversa | `core/validacion/telefono.ts`, `core/errors/unicidad.ts`, `auth.dto.ts`, `auth.service.ts`, `public.dto.ts`, `negocio.service.ts` y sus pruebas |

## Presupuesto de revisión

533 líneas autoradas (altas + bajas, sin artefactos de `openspec/`), sobre el presupuesto de 400. División prevista en la tabla de tramos:

1. Extracción (1.3 y 1.4), 67 líneas: `telefono.ts`, `unicidad.ts`, `public.dto.ts`, `negocio.service.ts`.
2. Validación (1.5 a 1.10), 466 líneas, de las cuales unas 345 son pruebas. Requiere `size:exception` o una decisión del usuario.

## Desviaciones del diseño

- La transacción del registro pasó a un método privado `crearCuentaConSesion` que contiene el `try/catch` de D4. Mismo comportamiento.
