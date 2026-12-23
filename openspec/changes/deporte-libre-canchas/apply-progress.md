# Progreso de aplicación: deporte-libre-canchas

Modo: TDD estricto en el backend. Entrega: un commit del usuario por tramo en `desarrollo` (ask-on-risk, stacked-to-main, sin PR).

Estado: fase 0 y T1 aplicados (tareas 0.1 a 0.6 y 1.1 a 1.8). Pendiente: 1.9 (commit del usuario) y las fases 2 a 7.

## Fase 0: preparación y línea de base (2026-12-23)

| Tarea | Resultado |
|---|---|
| 0.1 | Commit del usuario `fc30de8` |
| 0.2 | Rama `desarrollo`, `HEAD` `fc30de8` sobre la base `2c549db`, árbol limpio al empezar |
| 0.3 | Contenedor `reservas_prueba` encendido (puerto 5434, PostgreSQL 16.15); `prisma migrate deploy`: 14 migraciones, ninguna pendiente; semilla recargada |
| 0.4 | `lc_ctype` = `en_US.utf8` (`lc_collate` igual, codificación `UTF8`); `lower('ÁNGULO')` da `ángulo` |
| 0.5 | `tsc --noEmit` sin errores; `test:unit` 1537 de 1537 (62 archivos); `npm test` con las dos variables 2208 de 2208 (97 archivos), sin omitidas ni fallos |
| 0.6 | `lint` y `build` correctos; `verificar:paleta` total 0; `verificar:contraste` todos los pares en 5 temas (el más ajustado 4,56); `verificar:temas` 35 casos correctos |

`SHOW lc_ctype` falla en PostgreSQL 16 (`unrecognized configuration parameter "lc_ctype"`: el parámetro ya no existe). Se consultó con `SELECT datcollate, datctype FROM pg_database WHERE datname = current_database()`. La tarea 3.23 debe usar la misma consulta si la base de desarrollo es de la misma versión.

## T1: normalización y esquema Zod, sin conectar

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED observado | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.1 y 1.2 | `backend/tests/deporte.test.ts` | Unidad | No aplica (archivo nuevo) | `Cannot find module '../src/modules/courts/deporte.js'`; 1 suite fallida, sin pruebas ejecutadas | 50 de 50 | Todos los escenarios de normalización de CAN-023, idempotencia sobre cada salida, `constructor` y `toString` | Sin cambios necesarios |
| 1.3 y 1.4 | `backend/tests/deporte.test.ts` | Unidad | 50 de 50 | 23 fallidas, 50 en verde (`TypeError: errorDeDeporte is not a function`) | 73 de 73 | Largos 1, 2, 40 y 41; 45 a 40; 40 a 41; letra suplementaria; vacío; sin letras; caracteres | Sin cambios necesarios |
| 1.5 y 1.6 | `backend/tests/deporte.test.ts` | Unidad | Línea de base completa (2208 de 2208) para `court.dto.ts` | 14 fallidas, 73 en verde (`Cannot read properties of undefined (reading 'safeParse')` y `'parse'`) | 87 de 87; `tsc` sin errores | Tres salidas normalizadas, cuatro tipos inválidos y siete textos inválidos con un solo error | Sin cambios necesarios |
| 1.7 | — | — | — | — | Ver el cierre | — | Revisado: sin duplicación ni `any` |

87 pruebas nuevas, todas de unidad. Funciones puras nuevas: `normalizarDeporte` y `errorDeDeporte`.

### Cierre (1.7)

| Comando (desde `backend/`) | Resultado |
|---|---|
| `tsc --noEmit` | Sin errores |
| `npm run test:unit` con `DATABASE_URL` inalcanzable y sin `DATABASE_URL_PRUEBA` | 1624 de 1624 (63 archivos) |
| Semilla y `npm test` contra `reservas_prueba` | 2295 de 2295 (98 archivos), sin omitidas |

Después se recargó la semilla.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/deporte.test.ts`: 87 de 87 |
| Ejecución real | No aplica: `deporteSchema` y el módulo no están conectados a ninguna ruta |
| Límite de reversa | `backend/src/modules/courts/deporte.ts`, `backend/tests/deporte.test.ts` y las 10 líneas agregadas en `court.dto.ts` |

### Tamaño (1.8)

257 líneas (altas más bajas, sin `openspec/`): `court.dto.ts` 10, `deporte.ts` 42 y `deporte.test.ts` 205. Dentro del estimado de 190 a 280 y bajo el presupuesto de 400.

### Desvíos del diseño

Ninguno en el código: D1 y D2 tal como figuran, con comentarios agregados. El encabezado común de las dos copias queda para la tarea 2.2 (D10).

## No verificado

- `lc_ctype` de la base de desarrollo (tarea 3.23, con consentimiento).
- `deporteSchema.optional()` en el filtro y `.partial()` en la edición: se prueban al conectarlo en T2.

## Commit sugerido (tarea 1.9, usuario)

`feat(canchas): normalizar el deporte de una cancha`
