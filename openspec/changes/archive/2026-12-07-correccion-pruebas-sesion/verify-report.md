# Verify report: correccion-pruebas-sesion

Fecha: 2026-12-07. HEAD `eade540`, base `99ca62d`. Modo: Strict TDD (backend), hybrid.

## Veredicto
0 CRITICAL, 2 WARNING, 4 SUGGESTION. Implementación completa; listo para archivar tras 5.1/5.2.

## Chequeos ejecutados (resultados observados)
| Comando | Resultado |
|---|---|
| `backend: npx.cmd tsc --noEmit` | exit 0, sin errores |
| `backend: npm.cmd run test:unit` | 48 archivos, 922/922 |
| `backend: npm.cmd test` (reservas_prueba, 5434) | 65 archivos, 1196/1196 |
| `frontend: npm.cmd run lint` | exit 0, sin salida |
| `frontend: npm.cmd run build` | correcto (tsc -b + vite build) |
| `npm.cmd audit` backend y frontend | 0 vulnerabilidades en ambos |
No corridos: CI remota (se toma de tasks.md 4.5: corrida 47750317305 en verde, no verificada por esta fase); prueba de navegador 3.6 (reportada en tasks.md, no repetida).

## Cumplimiento de requisitos
- AUT-023: casos "Contadores separados" (login 200 tras agotar límite) y "429 del cupo cuentan como fallo" en `rutasSesion.test.ts`; `limitadorRenovacion.ts` y `auth.routes.ts` sin cambios desde 99ca62d. OK.
- AUT-030 / lock_timeout: casos A y B en `concurrenciaRenovacionSesion.test.ts` (describe "espera mayor a lock_timeout"). OK.
- NEG-002/003: la delta dice `negocio.slug`; `altaNegocio.test.ts:100` lo aserta (`e.field === "negocio.slug"`). OK.
- NEG-004/010/012, ADM-005/006, PAG-022, CAN-001, anticipacion S5: pruebas presentes y verdes.
- RES-034 (`ReservaInvitadoPage.tsx`): consulta automática y regreso de pestaña respetan 10 s (`consultarSiEstaVisible`); "Actualizar estado" y "Reintentar" pasan por `solicitarConsultaManual` (ignoran dentro de 10 s, envían fuera de ellos); carga inicial y recarga (`consultar` desde el efecto de carga) no tienen guarda, por lo que consultan de inmediato; sin `any`; el `setState` está en el callback del temporizador, no en el cuerpo del efecto. Los escenarios antes/después de la separación coinciden con el código. Es verificación estática más la prueba manual reportada en 3.6.

## Strict TDD
- Apply-progress documenta por tarea "sin RED honesto (caracterización)" y la no vacuidad con su alteración; no hay tabla "TDD Cycle Evidence" literal, pero sí una tabla por tramo con equivalente (safety net en T2a/T2b, no vacuidad por tarea). Aceptable para un cambio de caracterización.
- 2.9: documentada: la aserción `not.toHaveBeenCalled` no se puede aislar (un 400 correcto ya implica que no se creó la reserva); la alteración (pedir a 60 min) falla antes en el status. Aserción redundante conocida, declarada.
- 1.3: documentado que la alteración del diseño (retener la sesión revocada) no sirve; se usó otra fila.
- 2.4/2.1: desvíos del diseño documentados (sin `negocios_slug_key`; UUID inexistente).
- Producción: `git diff 99ca62d..HEAD -- backend/src` solo muestra el borrado de `orderBy` y un comentario en `sesion.service.ts`. Sin alteraciones residuales. `core/` y `auth.routes.ts` sin cambios (diff vacío).
- Calidad de aserciones: sin tautologías ni ghost loops detectados en lo nuevo; el único `any` del diff es `expect.any(String)` (matcher), no el tipo. Cero `any` tipado en lo nuevo (backend/tests y frontend/src).
- Capas: casi todo `db` (barrido, semilla, slug, seña, cancha inactiva, concurrencia) y `unit` (métricas, S5, rutas de sesión); frontend sin pruebas (hasta `calidad-ci`).

## Tareas
Marcadas hasta 4.5 salvo 3.7. Pendientes: 3.7, 5.1, 5.2 (5.1/5.2 son de esta fase y el archivo).

## Cobertura de revisión
T1 y T2a revisados y aprobados por Gentle AI. T2b, T3 y T4 sin revisión por decisión del usuario: hallazgo informativo, no crítico.

## Hallazgos
### CRITICAL
Ninguno.
### WARNING
1. `tasks.md` 3.7 sigue `[ ]` aunque el commit de T3 (`1ac7f1f`) existe; inconsistente con "todas hasta 4.5". Marcarla con el commit y la nota de revisión omitida.
2. T3 (`1ac7f1f`) cambia comportamiento de UI sin pruebas automáticas ni revisión independiente; la evidencia es solo la prueba manual reportada en 3.6. Riesgo aceptado por el usuario y por el diseño del proyecto.
### SUGGESTION
1. `apply-progress.md` no tiene sección de T4 (la evidencia está solo en tasks.md 4.4/4.5) ni registra la prueba manual 3.6.
2. `tasks.md` tiene cambios sin commitear (4.4/4.5 a `[x]`, más conversión de fin de línea que reescribe todo el archivo: diff completo, 2 líneas de contenido). Conviene commitear con LF consistente.
3. Comportamiento de T3: los botones solo se deshabilitan tras un clic ignorado, no al terminar una consulta automática (límite de `react-hooks/refs`, documentado en apply-progress); cumple RES-034, pero la UX puede sorprender.
4. 4.4: "CI en verde" figura como pendiente en el texto aunque 4.5 cita la corrida en verde; unificar la nota.
