# Informe de verificación: correccion-mercadopago (parcial)

Fecha: 2026-12-07. Diagnóstico opcional sobre `b677de8` (`desarrollo`). Modo: TDD estricto (backend). Almacén: híbrido.

## Veredicto

**Falla parcial: 1 crítico, 3 advertencias, 3 sugerencias.** Las pruebas, los tipos, el lint y el build están en verde. El hallazgo crítico es un caso de NEG-017 que ninguna prueba cubre y que se reprodujo. La regla del 404 (PAG-017, PAG-028, fase 4) queda **pendiente** por la verificación manual 3.1; no es una falla.

## Alcance

- Revisado: T1a, T1b y la tarea 3.2; NEG-015, NEG-017, NEG-019 y NEG-020 en lo implementado.
- Artefactos leídos: delta specs, `design.md`, `tasks.md` y `apply-progress.md`.
- CodeGraph no se usó (el repositorio no tiene índice y solo se podía escribir este informe).

## Estado de las tareas (sin modificar)

| Tareas | Estado observado |
|---|---|
| 1.1 a 1.12, 2.1 a 2.4, 3.2 | Marcadas; el código y los documentos están en `b677de8` |
| 1.0, 1.13, 2.5 | Sin marcar (del usuario); el contenido ya está commiteado en `b677de8` |
| 3.1 | Pendiente (usuario) |
| 4.1 a 4.5 | Pendientes, bloqueadas por 3.1. Confirmado: `payment.service.ts` no tiene la regla del 404 |
| 5.1, 5.2 | Pendientes |

## Comandos ejecutados

| Comando | Salida | Resultado |
|---|---|---|
| `npx.cmd tsc --noEmit` (backend) | 0 | Sin errores |
| `npm.cmd run test:unit` con `DATABASE_URL` inalcanzable | 0 | 48 archivos, 933/933 |
| `prisma migrate deploy` y `prisma db seed` en `reservas_prueba` (5434) | 0 | Sin migraciones pendientes; semilla cargada |
| `npm.cmd test` contra `reservas_prueba` | 0 | 65 archivos, 1209/1209 |
| `test:unit -- oauthMercadoPago conexionMercadoPago rutasMercadoPagoDueno webhookPago` | 0 | 208/208 |
| `test:db -- aislamientoMercadoPago concurrenciaRenovacionMercadoPago` | 0 | 19/19 |
| `npm.cmd run lint` (frontend) | 0 | Sin errores |
| `npm.cmd run build -- --outDir <carpeta temporal>` (frontend) | 0 | Correcto |
| Sonda sin archivos (`node --import tsx` por entrada estándar), `fetch` simulado, base `reservas_prueba` | 0 | Ver C1 y W1; los negocios de prueba se borraron |

`git status` quedó limpio después de las corridas (antes de escribir este informe).

## Cumplimiento por requisito

| Requisito | Estado | Evidencia en ejecución |
|---|---|---|
| NEG-015, tope de 5 | Cumple | Prueba `db` del sexto inicio: quedan los 5 más nuevos, el otro negocio conserva 3 y el `state` descartado responde 400. Unitarias del recorte y de los rechazos sin `state` |
| NEG-017, validar al llegar y consumir al guardar | **Cumple en parte** | Prueba `db` de dos canjes que prosperan y de la desconexión en medio; unitarias de las salidas en error. Fallan los casos C1 y W1 |
| NEG-019, la desconexión prevalece | Cumple | Prueba `db` de la carrera: `DESCONECTADA`, sin tokens ni `state`, registro sin secretos. Orden inverso cubierto de forma secuencial |
| NEG-020, reconexión y cuenta anterior | Cumple lo implementado; la salida 404 está pendiente | `db`: otra cuenta y `REVOCADA`; `webhookPago`: `collector_id` distinto y link de la cuenta anterior. Ver W2 |
| PAG-017 (404) y PAG-028 (404) | Pendiente | No implementado a propósito |

### Reglas multi-tenant

Todo borrado de un `state` concreto filtra por `id` y `negocioId` (`validarState`, `descartarState`, `guardarConexion`); el recorte y la desconexión filtran por `negocioId`. La única excepción es la purga global de vencidos de `iniciarConexion`, previa al cambio y exigida por NEG-015 (relacionada con W1). El negocio sale siempre de la fila del `state` o del token del dueño. No se encontró `any` en el diff.

## Hallazgos

### Crítico

**C1. Dos callbacks con el mismo `state` y el mismo `code` pueden no conectar ninguno (NEG-017).**

- Requisito: "Con dos callbacks simultáneos con el mismo `state` solo uno completa la conexión", con el `code` de un solo uso como desempate.
- Causa: si Mercado Pago rechaza el segundo canje y esa respuesta llega antes de que el primero guarde, el perdedor entra en el `finally` de `procesarCallback` y borra el `state` (`oauthMercadoPago.service.ts:87-91`). El ganador recibe `count: 0` y lanza `StateNoDisponibleError`.
- Evidencia en ejecución: 3 de 3 intentos dieron `["error","error"]` sin fila de conexión (canje aceptado a los 300 ms, rechazo a los 20 ms).
- Límite: el comportamiento y los tiempos de Mercado Pago son simulados; no están verificados contra el servicio real.
- Impacto: falla cerrada (no hay conexión indebida ni fuga); el dueño debe iniciar de nuevo. Con el código anterior, el segundo pedido recibía 400 y el primero conectaba.
- El diseño (D4) acepta esta consecuencia solo para `code` distintos. La prueba `db` actual solo cubre dos canjes que prosperan.
- Decisión del usuario: corregir el código o ajustar el texto de NEG-017 antes de fusionarlo.

### Advertencias

**W1. Un `state` que vence durante el canje puede rechazarse si otro negocio inicia una conexión (NEG-017).** La delta dice que NO DEBE rechazarse por vencer durante el canje. Reproducido: sin otro inicio, `conectado`; con el inicio de otro negocio en medio, `error` sin conexión, porque la purga global lo borra. `design.md` (D2 y "Preguntas abiertas") lo describe, pero la casilla sigue sin marcar y la delta no recoge la excepción. La ventana es muy estrecha.

**W2. La delta de NEG-020 afirma un comportamiento todavía no implementado.** Dice que el 404 y el `collector_id` distinto responden 200; hoy un 404 responde 502. La nota "pendiente de verificación manual" de ese requisito solo habla de la causa. No conviene fusionar ese texto, ni las reglas del 404 de PAG-017 y PAG-028, antes de completar 3.1 y la fase 4.

**W3. Entrega distinta de la planificada.** `b677de8` junta T1a, T1b, 3.2 y los artefactos (557 líneas autoradas sin contar `openspec/`), con el mensaje "Aplicamos arreglos", que no es un Conventional Commit. `tasks.md` preveía commits y revisiones separados; la `size:exception` registrada cubre solo T1a. No se verificó si hubo revisión de este commit.

### Sugerencias

- S1. Agregar una prueba para el caso de C1 y una prueba con base de "los `state` del otro negocio no cambian" al desconectar (hoy solo se comprueba el filtro con Prisma simulado).
- S2. Cubrir de punta a punta "`state` que vence durante el canje": la prueba actual solo comprueba que el `where` no lleva `venceEn`.
- S3. Actualizar `apply-progress.md` (todavía dice "en el índice de git, esperando el commit") y el espejo de tareas en Engram.

## TDD estricto

| Control | Resultado | Detalle |
|---|---|---|
| Evidencia registrada | Sí | Tablas de T1a y T1b en `apply-progress.md` |
| Archivos de prueba existen | Sí | Todos los citados |
| GREEN confirmado | Sí | Todos pasan hoy |
| RED | No verificable de forma independiente | Pruebas y código están en el mismo commit; se toma lo registrado |
| Triangulación | Parcial | Adecuada, salvo el escenario de C1 |
| Red de seguridad previa | Registrada | 133/133 y 17/17 (T1a); 32/32 y 11/11 (T1b) |
| Caracterizaciones sin RED | Declaradas | 1.1, 1.2, 1.7 y "sin sobrantes" (con comprobación de no vacuidad registrada, no repetida aquí) |

**Capas:** unitarias (Vitest, Prisma simulado): `oauthMercadoPago` y `conexionMercadoPago`. Integración HTTP con `supertest` y Prisma simulado: `rutasMercadoPagoDueno`. Integración con PostgreSQL real: `aislamientoMercadoPago` y `concurrenciaRenovacionMercadoPago`. No hay E2E.

**Cobertura:** omitida; no hay herramienta de cobertura instalada.

**Calidad de las aserciones:** revisado el diff de pruebas; no hay tautologías, bucles sobre colecciones posiblemente vacías ni pruebas sin código de producción. Las aserciones sobre llamadas y orden en las unitarias están acopladas a la implementación, pero cada comportamiento principal tiene además una prueba con base.

**Métricas:** tipos sin errores. El backend no tiene linter configurado en sus scripts.

## Próximo trabajo recomendado

1. Decidir C1 (y W1): corregir con TDD o ajustar la delta.
2. Ejecutar 3.1 y, según el resultado, la fase 4.
3. Antes de archivar: 5.1, 5.2 y no fusionar texto sobre el 404 sin verificar.
