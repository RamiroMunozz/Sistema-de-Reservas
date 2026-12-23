# Progreso de aplicación: deporte-libre-canchas

Modo: TDD estricto en el backend. Entrega: un commit del usuario por tramo en `desarrollo` (ask-on-risk, stacked-to-main, sin PR).

Estado: fase 0, T1, T3 (con G1), T2 (con G3 y la base de desarrollo, commit `266bfb0`) y el código de T4 (4.1 a 4.8 y 4.12) aplicados. Pendiente: 4.9 a 4.11 (guiones G4 a G6, orquestador), 4.13 (commit del usuario) y las fases 5 a 7.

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

## T2: migración y API (2026-12-23)

Base `6282d4c`. `size:exception` aceptada por el usuario (3.1). Puerta previa a 3.9: el usuario detuvo su backend y el puerto 3000 se comprobó libre antes de `prisma generate`. Solo se usaron bases del contenedor `reservas_prueba`.

Red de seguridad antes de tocar nada: semilla y `npm test` 2296 de 2296 (99 archivos).

### Evidencia del ciclo TDD

| Tarea | Archivo de prueba | Capa | Red de seguridad | RED observado | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 3.2, 3.5, 3.6, 3.8 | `backend/tests/migracionDeporteTexto.test.ts` | Base | No aplica (nuevo) | 12 de 12 fallidas: `ENOENT ... migration.sql` y columna `USER-DEFINED` | 10 de 12 y, tras corregir dos aserciones, 12 de 12 | Los siete casos de D8, con seis rechazos del `CHECK` o del tipo | Comentario sobre el código 23502 |
| 3.3, 3.11 | `backend/tests/validacionCanchas.test.ts` | Unidad (HTTP simulado) | 2296 de 2296 | 16 fallidas, 75 en verde (`expected 'FUTBOL_5' to be 'fútbol 5'`, 400 en lugar de 200 y 201) | 91 de 91 | 8 variantes en alta y edición, 8 o 9 inválidos, edición sin `sport` | Sin cambios |
| 3.4, 3.11 | `backend/tests/integration.test.ts` | Base | 2296 de 2296 | 3 fallidas y el bloque de canchas propias fallado en su `beforeAll` (`Invalid value for argument sport. Expected Sport.`) | 16 de 16 | Valor anterior, sin tilde, exacto, combinado, vacío y cinco mal formados | Se quitó un `any` preexistente |
| 3.7 a 3.10, 3.12, 3.13 | Suite completa | Base | 2296 de 2296 | No aplica: datos, esquema y reemplazos literales | Ver el cierre | Triangulación omitida: estructural | Sin cambios |

Los cinco casos de 400 del filtro pasaban ya en RED (el enum también respondía 400): quedan como protección contra regresiones.

### G2 (3.7, 3.8, 3.16 y 3.18)

- 3.7 (columna todavía `Sport`): semilla más 5 canchas cargadas con SQL; 8 canchas (activas e inactivas, los cuatro deportes), 56 horarios y 8 reservas. Resúmenes fuera del repositorio (`scratchpad/g2/antes.txt` y `despues.txt`).
- 3.8: `migrate deploy` aplicó `20261224120000_deporte_texto`. Conteos 8, 56 y 8 iguales; `md5` de canchas sin `sport` (`8f0aaa90...`), de horarios (`1453826c...`) y de reservas (`59176b40...`) idénticos; solo cambió `sport`. Columna `character varying(40)` NOT NULL, índice `courts_complex_id_sport_idx` conservado y `datctype` `en_US.utf8`.
- 3.16: base `deporte_tmp`, 15 migraciones desde cero; `migrate diff --from-url ... --to-schema-datamodel prisma/schema.prisma --exit-code`: "No difference detected", salida 0.
- 3.18 A (atomicidad): copia de la migración fuera del repositorio con el `CHECK` en `BETWEEN 100 AND 101`, aplicada con `prisma migrate deploy`: `P3018`, `23514`. La columna siguió como `Sport`, el tipo existe, sin `CHECK`, datos intactos y registro sin terminar. `migrate resolve --rolled-back` y `deploy` con el SQL real funcionaron. D6 queda comprobado.
- 3.18 B (reversa con `fútbol 8`): `psql -1 -v ON_ERROR_STOP=1`, salida 3, `column "sport" of relation "courts" contains null values`; columna, `CHECK`, registro y datos sin cambios.
- 3.18 C (reversa sin deportes libres): salida 0; columna `Sport` con los cuatro valores, sin `CHECK` y `DELETE 2` en `_prisma_migrations` (la fila revertida y la aplicada). `migrate status` la muestra pendiente. `deporte_tmp` eliminada.

### HTTP real (3.17)

Backend propio en el 3101 contra `reservas_prueba`, detenido por PID; semilla recargada después.

| Pedido | Respuesta |
|---|---|
| `POST /admin/courts` con "Futbol  8" y "Hockey" | 201 con `fútbol 8` y `hockey` |
| `POST /admin/courts` con "fútbol/8" | 400 en `sport` |
| `?sport=FUTBOL_5` y `?sport=f%C3%BAtbol%205` | 200, las mismas canchas |
| `?sport=futbol8` y `?sport=HOCKEY` | 200 con la cancha correspondiente |
| `?sport=golf` | 200 `[]` |
| `?sport=golf!` y `?sport=` | 400 en `sport` |

### Cierre técnico (3.15)

| Comando (desde `backend/`) | Resultado |
|---|---|
| `tsc --noEmit` (incluye `tests/` y `prisma/`) | Sin errores |
| `npm run test:unit` con `DATABASE_URL` inalcanzable | 1660 de 1660 (64 archivos) |
| Semilla y `npm test` contra `reservas_prueba` | 2353 de 2353 (100 archivos), sin omitidas ni fallos |

3.13: `FUTBOL_`, `PADEL` y `TENIS` quedan solo en las pruebas de valores anteriores (`deporte.test.ts`, `migracionDeporteTexto.test.ts`, `validacionCanchas.test.ts` e `integration.test.ts`).

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `migracionDeporteTexto`, `validacionCanchas` e `integration`: 12, 91 y 16 en verde |
| Ejecución real | 3.17 (HTTP) y G2 (tablas de arriba). G3 (3.19) pendiente |
| Límite de reversa | Respaldo, script de `prisma/reversas/`, `git revert` y `prisma generate` (D7) |

### Tamaño (3.20)

572 líneas (altas más bajas, sin `openspec/`): código 22 (`schema.prisma` 11, `seed.ts` 6, DTO 5), SQL 45 (27 y 18) y pruebas 505 (237 del archivo nuevo y 268 en 34 archivos modificados). Estimado 380 a 550; excedido en 22, con `size:exception` aceptada.

### Desvíos del diseño

Ninguno en el código ni en el SQL (D2 a D7 tal como figuran). En las pruebas:

- Prisma 5.22 informa la violación de NOT NULL solo con el código `23502` (`Message: N/A`), así que esas dos aserciones buscan el código.
- Los 41 caracteres los rechaza `VARCHAR(40)` ("value too long") antes que el `CHECK`.
- El filtro sobre `fútbol 8`, coincidencia exacta y precio usa un negocio de prueba propio, para no alterar `principal`.

## T4: combobox del deporte (2026-12-23)

Base `266bfb0`. Solo frontend; el backend y las dos copias de `deporte.ts` no cambian.

### Evidencia del ciclo TDD

El frontend no tiene corredor de pruebas hasta `calidad-ci`: no hay RED ni GREEN de las tareas 4.1 a 4.7. Las funciones puras se comprobaron con un guion descartable fuera del repositorio (`scratchpad/t4.mts`, escrito después del código), que no queda como prueba del proyecto.

### Cierre técnico (4.8)

| Comando | Resultado observado |
|---|---|
| `npm run lint` (frontend) | Sin errores ni avisos |
| `npm run build` | Correcto, 1943 módulos |
| `verificar:paleta` | Total 0 |
| `verificar:contraste` | Todos los pares en 5 temas; el más ajustado 4,56 |
| `verificar:temas` | 5 temas en 5 copias, 4 rutas fijas y 35 casos |
| `npm run test:unit` (backend, `DATABASE_URL` inalcanzable) | 1660 de 1660 (64 archivos) |

`npm test` con base no se corrió (el servidor no cambia).

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `tsx scratchpad/t4.mts`: "futbol" da las cinco de fútbol; "futbol8" da "Fútbol 8"; vacío, espacios y `___` dan "Falta el deporte de la cancha."; `a`, `11`, `fútbol/8` y 41 caracteres dan el mensaje de `errorDeDeporte`; "PADEL" y "Pádel" sobre `pádel` no generan cambios y "Hockey" envía `hockey` |
| Ejecución real | Pendiente: G4, G5 y G6 (4.9 a 4.11, orquestador). No se levantó ningún servidor |
| Límite de reversa | `ComboboxDeporte.tsx`, `utils/clasesCampo.ts` y los cambios de `FormularioCancha.tsx`, `AdminDashboard.tsx`, `canchasPanel.ts` y `rotuloDeporte.ts` |

### Tamaño (4.12)

256 líneas (altas más bajas, sin `openspec/`): 69 en archivos modificados (`FormularioCancha.tsx` 32, `rotuloDeporte.ts` 21, `canchasPanel.ts` 12, `AdminDashboard.tsx` 4) y 187 en los nuevos (`ComboboxDeporte.tsx` 184, `clasesCampo.ts` 3). Bajo el estimado de 270 a 390 y el presupuesto de 400.

### Desvíos del diseño

Ninguno en el comportamiento. `CLASES_CAMPO` pasó de `FormularioCancha.tsx` a `utils/clasesCampo.ts` para que lo use también el combobox: importarlo desde el formulario crearía un ciclo y mezclaría exportaciones en un archivo de componente.

### Sin comprobar hasta los guiones

- Toda la interacción: apertura por clic (también al pulsar el rótulo "Deporte", que hace clic en el campo), flechas, Enter, Escape, Tab, cierre al perder el foco y toque.
- `scrollIntoView`, posición y recorte de la lista dentro de "Editar Cancha", y alto de las opciones.
- Arrastrar la barra de desplazamiento de la lista con el ratón: la lista cancela `mousedown` (D15) y hay que confirmar que la barra responde.
- Aviso nativo de campo obligatorio, deporte conservado tras un alta y árbol de accesibilidad.
- Alineación con "Superficie" desde 640 px: el campo usa `text-sm` y el selector vecino `text-xs`, así que sus altos difieren unos píxeles.

## No verificado

- `datctype` de la base de desarrollo y la migración sobre ella (3.22 a 3.24, con consentimiento).
- PostgreSQL 15 (el de la CI): todo se ejecutó en 16.15.
- T2 en navegador (G3, 3.19).

## Commit sugerido (tarea 3.21, usuario)

`feat(canchas): guardar el deporte como texto normalizado`

El backend de desarrollo no debe arrancar con este código hasta migrar su base (3.23 y 3.24): el cliente generado ya espera `sport` como texto.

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

## G3 (tarea 3.19), 2026-12-23, orquestador

Chromium, mismo frontend compilado en G1 y backend propio con el código de T2 contra `reservas_prueba` migrada. Además de los cuatro deportes, dos canchas creadas por la API con "Hockey" y "futbol11".

| Punto | Resultado |
|---|---|
| Botones | "Fútbol 5", "Fútbol 7", "Fútbol 11", "Hockey", "Pádel", "Tenis", en orden natural y sin repetir |
| Filtrar por "Pádel" | Dos canchas |
| Rótulos | Correctos en turnos, reserva de invitado, "Mis reservas", grilla, historial, lista de canchas y turno manual |
| Edición | El selector reconoce "fútbol 5"; sin cambios no envía el `PATCH`; pasar a Tenis envía solo `sport` y responde 200 |
| Consola | Sin errores ni avisos |

**Límite transitorio hasta T4**: al editar una cancha con un deporte fuera de los cuatro anteriores (solo se crea por la API), el selector muestra "Fútbol 5". Guardar otro campo no altera el deporte: cambiar el nombre de la cancha de hockey envió solo `name` y siguió como "Hockey".

Repetido por el orquestador: `tsc --noEmit` sin errores, `test:unit` 1660 de 1660 y `migracionDeporteTexto` 12 de 12.

## Base de desarrollo (tareas 3.22 a 3.24), 2026-12-23, orquestador

- Consentimiento explícito del usuario para respaldar y migrar.
- `sports_booking_db` (puerto 5433): PostgreSQL 16.15, `datctype` `en_US.utf8`, UTF8. Backend de desarrollo detenido.
- Respaldo `respaldo_antes_deporte_2026-12-23.dump` en la carpeta que contiene al repositorio: 86.681 bytes, `pg_restore --list` con 13 tablas de datos y la misma suma SHA-256 que el original.
- `migrate deploy` aplicó solo `20261224120000_deporte_texto`; `migrate diff` sin diferencias; `prisma generate` correcto.
- Antes y después: 3 canchas, 21 horarios, 35 reservas y 11 pagos; mismo `md5` de canchas sin `sport` y de reservas. Deportes: `fútbol 5`, `fútbol 7` y `pádel`.
- Consulta pública de canchas de `principal` con un backend temporal en el 3101: 200 con los tres deportes convertidos. El backend del usuario en el 3000 lo arranca el usuario.

## G4 a G6 (tareas 4.9 a 4.11), 2026-12-23, orquestador

Chromium, frontend de T4 compilado aparte y backend propio contra `reservas_prueba`. Sin defectos.

**G4, alta y edición**

| Punto | Resultado |
|---|---|
| Alta inicial | Campo vacío y obligatorio; enviarlo muestra el aviso nativo, enfoca el campo, no abre la lista y no envía pedidos |
| Solo espacios, `fútbol/8`, `8` | Mensaje propio de cada caso y 0 pedidos |
| Sugerencia (Fútbol 7, 750.50) | 201 con `fútbol 7` y 750.5 |
| Texto libre "  Mini   Tenis " | 201 con `mini tenis` |
| Tras el alta | Se vacía el nombre y se conserva el deporte |
| Error del servidor (404 provocado cambiando la URL en el navegador) | Mensaje y datos conservados, en alta y edición; el reintento de la edición guardó |
| Edición de "Hockey" | Muestra "Hockey" y ofrece las siete sugerencias; sin cambios no hay pedido |
| "PADEL" sobre "Pádel" | 0 pedidos |
| Campo borrado | Lo frena el aviso nativo |
| Cancha inactiva | Cambia el deporte y sigue inactiva |
| Complejos | Con uno solo no hay selector; con dos, mover envía solo `complexId` |

**G5, teclado (teclas reales)**: el foco no abre; las flechas abren y recorren en ciclo; Enter elige sin enviar; Tab cierra sin elegir y pasa a "Superficie"; en "Editar Cancha", Escape cierra la lista y no la ventana; Enter sin opción activa envía. En el árbol de accesibilidad: `combobox` obligatorio con autocompletado de lista, expandido o no, y `listbox` con siete opciones y la activa seleccionada.

**G6, medidas**: a 360x640 con toque emulado, opciones de 40 px, campo de 42 px, botón de 40x42 px y las siete opciones alcanzables en los dos formularios. Cinco temas por 360 y 1280 px por seis pantallas más la lista abierta (70 combinaciones), con un deporte de 40 letras: ningún desborde horizontal. En la fila de deporte y superficie los altos difieren en 2 px.

Sin comprobar: arrastrar con el ratón la barra de la lista, lector de pantalla real, Firefox y teléfono real. Al guardar en "Editar Cancha" el foco queda en `body`: ese modal no usa `VentanaDialogo` (pendiente ya registrado en la bitácora).

## Verificación final (fase 5), 2026-12-23, orquestador, sobre `1448528`

- Backend, contra `reservas_prueba` con la semilla recargada: `tsc --noEmit` sin errores; suite completa (proyectos `unit` y `db`) 2353 de 2353 en 100 archivos, sin omitidas; 15 migraciones, ninguna pendiente.
- Frontend: lint, build y `verificar:paleta` (0), `verificar:contraste` y `verificar:temas` (35 casos) correctos. El build final se hizo sin `VITE_API_URL`.
- Diff de `fc30de8` a `1448528` en `backend` y `frontend`: 55 archivos, +1133 y -137. Sin `any`, `eslint-disable` ni `@ts-` nuevos. Sin `FUTBOL_*`, `PADEL`, `TENIS` ni el tipo `Sport` en `backend/src`, `frontend/src`, el esquema y la semilla.
- CI: `266bfb0` (T2) y `1448528` (T4) en verde con PostgreSQL 15.
- Limpieza: semilla recargada (tema `oscuro`) y puertos propios libres.

| Criterio de la propuesta | Evidencia |
|---|---|
| 1. Normalización e idempotencia | `deporte.test.ts`, `validacionCanchas.test.ts`, 3.17 |
| 2. Deportes inválidos dan 400 en `sport` | `validacionCanchas.test.ts`, 3.17 |
| 3. Migración conserva datos y `CHECK` | `migracionDeporteTexto.test.ts`, 3.7 y 3.8, base de desarrollo |
| 4. Migraciones desde cero, sin diferencias | 3.16 y CI |
| 5. Reversa ensayada | 3.18 |
| 6. Filtro `?sport=` | `integration.test.ts`, 3.17 |
| 7. Botones de la página pública | G1 y G3 |
| 8. Sin valores anteriores a la vista | G1, G3 y búsqueda en el código |
| 9. Alta y edición con ratón y teclado | G4 y G5 |
| 10. Cinco temas a 360 y 1280 px | G6: alta en las 70 combinaciones y "Editar Cancha" en los cinco temas a 360 y 1280 px (siete opciones de 40 px o más, todas alcanzables, sin desborde) |
| 11. Controles en verde | Esta sección |

**No verificado (queda para el usuario)**: teléfono real con teclado virtual, Firefox, lector de pantalla y arrastrar con el ratón la barra de la lista.

## Fase 6: documentación (tareas 6.1 a 6.5), 2026-12-23

Documentación pura sobre `1448528`: sin ciclo RED/GREEN ni pruebas (N/A, no cambia código). Modo: estándar para este tramo.

| Tarea | Archivo | Cambio |
|---|---|---|
| 6.1 | `docs/producto/glosario.md` | Fila "Cancha" sin el enum; "Deporte normalizado" y "Rótulo del deporte" |
| 6.2 | `docs/producto/hoja-de-ruta.md` | Alta y edición en `canchas`; decisión del N.º 19 (texto normalizado, sin tabla). El estado del N.º 19 no se cambió |
| 6.3 | `.claude/skills/dominio-reservas/SKILL.md` | Sección "Deporte de la cancha" y mapa de módulos |
| 6.4 | `.claude/skills/prisma-migraciones/SKILL.md` | Migración, `courts_sport_normalizado` y carpeta de reversas |
| 6.5 | `docs/operacion/despliegue.md` | Reversa en siete pasos, con lo ensayado y lo no ensayado |

| Evidencia | Valor |
|---|---|
| Comprobación | Contraste contra el código, la migración y el script de reversa; sin CR ni BOM en los archivos editados; fuera de `openspec/`, 41 líneas agregadas y 8 quitadas |
| Ejecución real | N/A: no hay frontera de ejecución; los comandos de la reversa no se ejecutaron |
| Límite de reversa | Los cinco archivos de la tabla y las casillas 6.1 a 6.5 |

Pendiente: 6.6 (commit del usuario) y fase 7 (`sdd-archive`).
