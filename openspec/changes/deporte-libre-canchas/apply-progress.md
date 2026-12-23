# Progreso de aplicación: deporte-libre-canchas

Modo: TDD estricto en el backend. Entrega: un commit del usuario por tramo en `desarrollo` (ask-on-risk, stacked-to-main, sin PR).

Estado: fase 0, T1 y T3 aplicados (tareas 0.1 a 0.6, 1.1 a 1.9, 2.1 a 2.10 y 2.12; 3.1 aceptada por el usuario). Pendiente: 2.11 (guion G1, orquestador), 2.13 (commit del usuario) y las fases 3 a 7.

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

## T3: rótulos y botones (2026-12-23)

Base `44c301d` (commit del usuario de T1, tarea 1.9).

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED observado | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 2.1 y 2.2 | `backend/tests/deporteCopiaFrontend.test.ts` | Unidad | `deporte.test.ts` 87 de 87 | 1 fallida: `ENOENT ... frontend/src/utils/deporte.ts` | 88 de 88 (con `deporte.test.ts`) | Omitida: comprobación estructural con un único resultado posible (igualdad de dos archivos) | Sin cambios necesarios |
| 2.3 a 2.9 | No hay pruebas de frontend (`calidad-ci`) | — | — | No aplica | Lint, build y `verificar:*` | — | — |

### Cierre técnico (2.10)

| Comando | Resultado observado |
|---|---|
| `tsc --noEmit` (backend) | Sin errores |
| `npm run test:unit` con `DATABASE_URL` inalcanzable | 1625 de 1625 (64 archivos) |
| `npm run lint` (frontend) | Sin errores |
| `npm run build` | Correcto, 1941 módulos |
| `verificar:paleta` | Total 0 |
| `verificar:contraste` | Todos los pares en 5 temas; el más ajustado 4,56 |
| `verificar:temas` | 5 temas en 5 copias, 4 rutas fijas y 35 casos |

`npm test` con base no se corrió: el tramo no toca código del servidor (solo el comentario de cabecera de `deporte.ts`).

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `vitest run tests/deporteCopiaFrontend.test.ts tests/deporte.test.ts`: 88 de 88 |
| Ejecución real | Guion en `tsx` sobre las funciones puras: `FUTBOL_5` da "Fútbol 5"; orden `3x3 básquet, fútbol 5, fútbol 11, pádel` sin repetir; `cambiosDeCancha` sobre `pádel` no envía `sport` con "PADEL" ni "pádel" y sí con "TENIS". El recorrido en navegador es G1 (2.11), pendiente |
| Límite de reversa | `frontend/src/utils/deporte.ts`, `rotuloDeporte.ts`, `backend/tests/deporteCopiaFrontend.test.ts`, las 2 líneas de cabecera de `deporte.ts` y los cambios de `types/index.ts`, `BookingsPage.tsx`, `AdminDashboard.tsx`, `MyBookingsPage.tsx`, `ReservaInvitadoPage.tsx`, `FormularioCancha.tsx` y `canchasPanel.ts` |

### Tamaño (2.12)

207 líneas (altas más bajas, sin `openspec/`): 135 en archivos modificados (`git diff --numstat`) y 72 en los tres nuevos. Dentro del estimado de 170 a 250.

### Desvíos del diseño

Ninguno en el comportamiento. Ajustes de clases por el ancho con textos de 40 caracteres (D11 pide revisarlo):

- Historial: la fila de datos suma `flex-wrap`, y el texto del deporte va en un `span` con `min-w-0 break-words` (icono con `shrink-0`). Lo mismo en "Mis reservas".
- Reserva de invitado y lista de canchas: el bloque de texto suma `min-w-0 break-words`.
- Tarjeta de turnos: la fila suma `gap-2`, y el nombre y el deporte `min-w-0 break-words` (el deporte, alineado a la derecha).

Sin medir en navegador: queda para G1 (2.11) y G6 (4.11).

## No verificado

- `lc_ctype` de la base de desarrollo (tarea 3.23, con consentimiento).
- `deporteSchema.optional()` en el filtro y `.partial()` en la edición: se prueban al conectarlo en T2.
- T3 en navegador (G1, 2.11): rótulos, botones, regreso a "Todos los Deportes", selector del formulario y anchos.

## Commit sugerido (tarea 2.13, usuario)

`feat(frontend): mostrar el rótulo del deporte y filtrar según las canchas`

## G1 (tarea 2.11), 2026-12-23, orquestador

Chromium, frontend compilado aparte y backend propio (código anterior a T2) contra `reservas_prueba`, con cinco canchas de los cuatro deportes.

| Punto | Resultado |
|---|---|
| Botones | "Todos los Deportes", "Fútbol 5", "Fútbol 7", "Pádel", "Tenis", sin repetir |
| Filtrar por "Pádel" | Dos canchas, 0 pedidos nuevos |
| Desactivar la única cancha de tenis y cambiar la fecha | Vuelve a "Todos los Deportes"; "Pádel" elegido se conserva al cambiar la fecha |
| Negocio sin canchas | Solo "Todos los Deportes" y estado vacío |
| Slug inexistente | "Negocio no encontrado" |
| Rótulos | Correctos en turnos, "Mis reservas", reserva de invitado, grilla, lista de canchas, historial y turno manual; sin valores crudos |
| Edición sin cambios | No envía el `PATCH` |
| Edición de Pádel a Tenis | `PATCH` solo con `sport` |
| Alta con Fútbol 7 y 750.50 | `POST` con `FUTBOL_7` y 750.5 |
| 360 px con 40 letras sin espacios (texto simulado en el DOM) | Sin desborde en turnos, grilla y lista de canchas; ver defecto |

**Defecto corregido**: en el historial del dueño la página medía 466 px a 360 px de ancho. Faltaba `min-w-0` en el contenedor del icono y el deporte. Se corrigió ahí y en "Mis reservas" (mismo marcado); repetido, ambas miden 360. Después del arreglo: lint, `tsc -b`, compilación y scripts `verificar` correctos.

No comprobado en G1: la página del invitado con 40 letras (queda para G6).
