# Tareas: deporte-libre-canchas (N.º 19)

Desglose de `proposal.md`, `design.md` (D1 a D18) y las delta `specs/canchas/spec.md` (CAN-023 nuevo; CAN-002, CAN-003, CAN-009, CAN-010, CAN-012, CAN-013, CAN-014 y CAN-018 modificados) y `specs/administracion/spec.md` (ADM-013 modificado). Base: `desarrollo` en `2c549db`. Donde la propuesta difiere, rige el diseño.

Orden de aplicación: T1, T3, T2 y T4 (D9). Las fases siguen ese orden; los nombres de los tramos se conservan.

TDD estricto en el backend: cada comportamiento tiene tarea RED (fallo observado y registrado), GREEN y REFACTOR. El frontend no tiene pruebas (`calidad-ci`, N.º 23): se verifica con lint, build, los scripts `verificar:paleta`, `verificar:contraste` y `verificar:temas`, y los guiones G1 a G6. La matriz de amenazas del diseño no aplica.

## Review Workload Forecast

| Campo | Valor |
|---|---|
| Líneas estimadas (altas + bajas, sin `openspec/`) | T1 190-280; T3 170-250; T2 380-550; T4 270-390. Total 1.010-1.470, más la documentación |
| Riesgo contra el presupuesto de 400 | Alto. T1 y T3: Bajo. T2: Alto (cerca del 85 % son pruebas y reemplazos literales). T4: Medio |
| Margen de error | En este repositorio los tramos con base o con componentes nuevos suelen superar lo estimado; T2 puede pasar de 550 y T4 de 400 |
| PR encadenados recomendados | Sí, como commits secuenciales por tramo en `desarrollo`, sin PR |
| División sugerida | T1, T3, T2, T4 (cuatro commits de código), más documentación y archivo |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | No aplica PR: un commit del usuario por tramo en `desarrollo` (se registra como stacked-to-main, práctica del proyecto) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

La decisión pendiente es sobre T2: aceptar que supere las 400 líneas (`size:exception`). No se divide, porque esquema, DTO, fixtures y migración cambian juntos o la suite falla (D9). T1 y T3 pueden aplicarse sin esa respuesta. Si cualquier otro tramo pasa de 400 al medirlo, se consulta antes de su commit; el corte natural de T4 es el componente por un lado y su integración en el formulario por otro.

### Suggested Work Units

No hay PR: cada unidad es un commit. La reversa es `git revert` del commit, salvo en T2 (ver 6.5).

| Unidad | Objetivo | Commit sugerido | Prueba específica | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|---|
| T1 | Normalización y esquema Zod, sin conectar | `feat(canchas): normalizar el deporte de una cancha` | `npm run test:unit` | N/A: el código no está conectado | Código sin uso; independiente |
| T3 | Rótulos y botones según las canchas | `feat(frontend): mostrar el rótulo del deporte y filtrar según las canchas` | `npm run test:unit` (copia del módulo) | G1, con el servidor anterior a T2 | Vuelven los valores crudos y los botones fijos; si T2 ya está aplicado, revertirlo antes |
| T2 | Deporte como texto en la base y en la API | `feat(canchas): guardar el deporte como texto normalizado` | `npm test` contra `reservas_prueba` | G2 y G3 | Reversa con respaldo, script SQL y `git revert`; T3 tolera ambos formatos |
| T4 | Combobox en alta y edición | `feat(panel): elegir o escribir el deporte en un combobox` | Lint y build | G4, G5 y G6 | Vuelve el selector de cuatro valores; independiente |

### Orden y dependencias

- Secuencial, con un solo escritor: fase 0, T1, T3, T2, T4, verificación final, documentación y archivo.
- T3 depende de T1 (copia del módulo). T2 depende de T1 (`deporteSchema`) y de T3 (coherencia en pantalla). T4 depende de T2 (el servidor debe aceptar deportes libres) y de T3.
- `FormularioCancha.tsx`, `rotuloDeporte.ts`, `canchasPanel.ts` y `AdminDashboard.tsx` se comparten entre T3 y T4: no se aplican en paralelo.
- Paralelizable: solo la documentación de la fase 6 entre sí.

### Reglas que rigen las tareas

- Cero `any`; sin `setState` síncrono en el cuerpo de un `useEffect`; solo tokens del tema; identificadores, textos y comentarios nuevos en español.
- Fuera de alcance: catálogo de deportes, sinónimos, superficie, filtro en el servidor desde la página pública, estadísticas por deporte, pasar "Editar Cancha" a `VentanaDialogo`.
- Los commits los hace el usuario, uno por tramo, en Conventional Commits en español y sin atribución a IA. Los agentes no publican.
- Las pruebas con base y los guiones usan solo la base descartable `reservas_prueba` (puerto 5434), nunca la de desarrollo.
- El resultado de cada tramo se registra en `apply-progress.md` del cambio: RED y GREEN observados, comandos, líneas, desvíos y lo no verificado.

### Cierre de cada tramo

- Backend (desde `backend/`): `npx tsc --noEmit` y `npm run test:unit`; con base, `npm test` con `DATABASE_URL` y `DATABASE_URL_PRUEBA` apuntando a `reservas_prueba`, semilla recargada y sin pruebas omitidas.
- Frontend (desde `frontend/`): `npm run lint`, `npm run build`, `npm run verificar:paleta`, `npm run verificar:contraste` y `npm run verificar:temas`.
- Medición: `git diff --numstat` más las líneas de los archivos nuevos.
- Entorno: desde los agentes usar `npm.cmd` o los binarios de `node_modules/.bin`; `prisma db seed` puede fallar por el `PATH` (ejecutar `prisma/seed.ts` con el binario `tsx`). Guiones en Chromium, con servidores propios en puertos libres; no se tocan los del usuario.

### Trazabilidad de requisitos

| Requisito | Tareas |
|---|---|
| CAN-002 (filtro por deporte normalizado) | 3.4, 3.11, 3.17, 3.19 |
| CAN-003 (validación del filtro) | 1.5, 1.6, 3.4, 3.11 |
| CAN-009 (alta) | 1.5, 1.6, 3.3, 3.11 |
| CAN-010 (modificación) | 3.3, 3.11 |
| CAN-012 (modelo, `CHECK` y conservación) | 0.4, 3.2, 3.5 a 3.10, 3.16, 3.18, 3.22 a 3.24 |
| CAN-013 (catálogo público) | 2.5, 2.11 |
| CAN-014 (gestión de canchas y combobox) | 2.8, 4.1 a 4.7, 4.9 a 4.11 |
| CAN-018 (edición) | 2.8, 2.9, 4.5 a 4.7, 4.9 |
| CAN-023 (normalización y rótulo) | 1.1 a 1.4, 2.1 a 2.3, 2.6, 2.7, 2.11, 3.19, 4.11 |
| ADM-013 (rótulo en el historial) | 2.6, 2.11 |

## Fase 0: preparación

- [x] 0.1 (usuario) Commitear la carpeta `openspec/changes/deporte-libre-canchas/`, hoy sin seguimiento. Mensaje sugerido: `docs(openspec): planificar deporte-libre-canchas con propuesta, specs, diseño y tareas`. Criterio de hecho: árbol limpio.
- [x] 0.2 Confirmar la rama `desarrollo` y la base `2c549db` más el commit de 0.1; anotar la línea de base en `openspec/changes/deporte-libre-canchas/apply-progress.md`. Criterio de hecho: rama y commit registrados.
- [x] 0.3 Comprobar el estado de `reservas_prueba`: contenedor encendido, `npx prisma migrate deploy` sin pendientes y semilla recargada; anotar la cantidad de migraciones (14 según la bitácora). Criterio de hecho: estado registrado.
- [x] 0.4 Registrar `SHOW lc_ctype` de `reservas_prueba` (D5, CAN-012). El de la base de desarrollo se consulta en 3.23, con consentimiento. Criterio de hecho: valor anotado.
- [x] 0.5 Línea de base de pruebas del backend: `tsc`, `test:unit` y `npm test` con las dos variables y sin omitidas (última registrada: 1.537 unitarias y 2.208 en total). Criterio de hecho: números anotados; todo fallo previo identificado por nombre.
- [x] 0.6 Línea de base del frontend: lint, build y los tres scripts `verificar`. Criterio de hecho: resultados anotados.

## Fase 1: T1, normalización (190-280 líneas)

Implementa D1 a D3. Cubre CAN-023, CAN-003 y CAN-009.

- [x] 1.1 RED: crear `backend/tests/deporte.test.ts` con los escenarios de normalización de CAN-023 (variantes, valores anteriores, NFC descompuesto, diccionario, solo palabras completas, fuera del diccionario, `3x3` y `f8`, sinónimos, idempotencia sobre cada salida y `constructor`). Criterio de hecho: falla porque el módulo no existe, y el fallo queda registrado.
- [x] 1.2 GREEN: crear `backend/src/modules/courts/deporte.ts` con `normalizarDeporte`, el diccionario como `Map` y las constantes de largo (D1; CAN-023). Criterio de hecho: 1.1 en verde.
- [x] 1.3 RED: en `backend/tests/deporte.test.ts` agregar `errorDeDeporte`: largos 1, 2, 40 y 41 medidos tras normalizar (45 que queda en 40 y 40 que queda en 41), letra fuera del plano básico, vacío, sin letras y caracteres no permitidos, con el texto exacto de cada mensaje. Criterio de hecho: falla porque la función no existe.
- [x] 1.4 GREEN: en `backend/src/modules/courts/deporte.ts` agregar `errorDeDeporte`, con el largo en caracteres (D1; CAN-023). Criterio de hecho: 1.3 en verde.
- [x] 1.5 RED: en `backend/tests/deporte.test.ts` probar `deporteSchema`: ausente, `null`, número, arreglo y vacío; un solo error por valor, texto exacto y salida normalizada (D2; CAN-003, CAN-009). Criterio de hecho: falla porque `deporteSchema` no existe.
- [x] 1.6 GREEN: en `backend/src/modules/courts/court.dto.ts` agregar `deporteSchema` sin conectarlo (D2). Criterio de hecho: 1.5 en verde y el comportamiento de la API sin cambios.
- [x] 1.7 REFACTOR y cierre: limpiar con las pruebas en verde; `tsc`, `test:unit` (también con una `DATABASE_URL` inalcanzable) y `npm test` sin regresiones respecto de 0.5. Criterio de hecho: todo en verde.
- [x] 1.8 Control de tamaño: medir altas más bajas de T1 (estimado 190-280) y registrar. Criterio de hecho: número anotado; si pasa de 400, consultado.
- [x] 1.9 (usuario) Commit: `feat(canchas): normalizar el deporte de una cancha`. Criterio de hecho: commit registrado. Hecho: `44c301d`.

## Fase 2: T3, rótulos y botones (170-250 líneas)

Implementa D10 a D13. Cubre CAN-013, CAN-023, CAN-014, CAN-018 y ADM-013. El servidor todavía usa el enum.

- [x] 2.1 RED: crear `backend/tests/deporteCopiaFrontend.test.ts` (proyecto `unit`), que lee los dos archivos del módulo, unifica finales de línea y exige igualdad (D10; CAN-023). Criterio de hecho: falla porque la copia no existe.
- [x] 2.2 GREEN: crear `frontend/src/utils/deporte.ts` como copia idéntica de `backend/src/modules/courts/deporte.ts`, con el encabezado común en ambos que nombra las dos ubicaciones y la prueba (D10). Criterio de hecho: 2.1 en verde; REFACTOR sin divergencias.
- [x] 2.3 Crear `frontend/src/utils/rotuloDeporte.ts` con `rotuloDeporte` y `deportesDeCanchas` (orden `es` con números por valor) (D11; CAN-023, CAN-013). Criterio de hecho: compila; `FUTBOL_5` da "Fútbol 5".
- [x] 2.4 En `frontend/src/types/index.ts` eliminar el tipo `Sport` y usar `string` en sus tres usos (D11). Criterio de hecho: sin referencias al tipo al terminar 2.8.
- [x] 2.5 En `frontend/src/pages/BookingsPage.tsx`: estado `deporteElegido` con `null` para "Todos los Deportes", botones derivados de las canchas, filtro por forma normalizada, regreso a "Todos" junto a `setCourts`, rótulo en la tarjeta y ajuste de texto largo (`min-w-0`, `break-words`, `max-w-full`) (D12; CAN-013). Criterio de hecho: sin botones fijos, sin parámetro `sport` en los pedidos y sin `setState` síncrono en efectos.
- [x] 2.6 En `frontend/src/pages/AdminDashboard.tsx` aplicar el rótulo en la grilla (con `truncate` y `title`), la lista de canchas, el historial (conservando el respaldo "Deporte") y el turno manual (D11; CAN-023, CAN-014, ADM-013). Criterio de hecho: los cuatro lugares usan `rotuloDeporte`.
- [x] 2.7 En `frontend/src/pages/MyBookingsPage.tsx` y `frontend/src/pages/ReservaInvitadoPage.tsx` aplicar el rótulo (D11; CAN-023). Criterio de hecho: ninguna de las dos muestra el valor crudo.
- [x] 2.8 En `frontend/src/components/FormularioCancha.tsx` mantener el selector de transición: lista de los cuatro valores anteriores rotulada con `rotuloDeporte`, `value` por forma normalizada, sin `Sport` ni `as Sport` (D13; CAN-014, CAN-018). Criterio de hecho: el alta envía `FUTBOL_5` por defecto y la edición reconoce ambos formatos.
- [x] 2.9 En `frontend/src/utils/canchasPanel.ts` hacer que `cambiosDeCancha` compare el deporte normalizado (D13; CAN-018). Criterio de hecho: guardar sin cambios no genera `sport`.
- [x] 2.10 Cierre técnico: `tsc` y `test:unit` en el backend; lint, build y los tres scripts `verificar` en el frontend. Criterio de hecho: todo en verde.
- [x] 2.11 Guion G1 (orquestador), con el servidor anterior a T2: rótulos en turnos, "Mis reservas", reserva de invitado, grilla, lista de canchas, historial y turno manual; botones sin repetir, en orden natural y sin deportes ausentes; filtrar sin pedidos nuevos; desactivar la única cancha del deporte elegido, cambiar la fecha y ver "Todos los Deportes"; negocio sin canchas; slug inexistente y rutas propias; alta y edición con el selector; guardar sin cambios no envía el pedido; ancho de 360 px (CAN-013, CAN-023, ADM-013). Criterio de hecho: cada punto registrado como correcto o con su defecto corregido. Hecho el 2026-12-23; un defecto corregido (ver `apply-progress.md`).
- [x] 2.12 Control de tamaño: medir T3 (estimado 170-250). Criterio de hecho: número anotado; si pasa de 400, consultado.
- [x] 2.13 (usuario) Commit: `feat(frontend): mostrar el rótulo del deporte y filtrar según las canchas`. Criterio de hecho: commit registrado. Hecho: `6282d4c`.

## Fase 3: T2, migración y API (380-550 líneas)

Implementa D2 y D4 a D8. Cubre CAN-002, CAN-003, CAN-009, CAN-010, CAN-012 y CAN-023.

- [x] 3.1 (usuario) Antes de aplicar: aceptar que T2 supere 400 líneas (`size:exception`), por `ask-on-risk`. Criterio de hecho: respuesta registrada; sin ella no empieza la fase. Aceptado por el usuario el 2026-12-23.
- [x] 3.2 RED: crear `backend/tests/migracionDeporteTexto.test.ts` y agregarlo en `backend/tests/clasificacion/archivosConBase.ts`; esquema temporal con `search_path`, ejecución de los SQL reales y los siete casos de D8 (conversión, quinto valor, rechazos del `CHECK`, aceptados, reversa completa, reversa detenida y catálogo de `public`) (CAN-012). Criterio de hecho: falla porque los SQL no existen; en su primera ejecución en verde queda comprobado que `SET LOCAL search_path` aísla la transacción.
- [x] 3.3 RED: en `backend/tests/validacionCanchas.test.ts` agregar alta y edición: normalización ("Futbol 8", "FÚTBOL  8", "futbol8", "fútbol 8", `FUTBOL_5`, "Hockey"), límites 2, 40 y 41, inválidos con `errors` en `sport` sin escribir, edición sin `sport` y edición inválida que no cambia el nombre (CAN-009, CAN-010). Criterio de hecho: falla porque el esquema aún es un enum.
- [x] 3.4 RED: en `backend/tests/integration.test.ts` agregar el filtro: "fútbol 5", `FUTBOL_5`, `Futbol8`, coincidencia exacta, combinado con `maxPrice`, `golf` con lista vacía, y vacío, `11`, `golf!`, 41 caracteres y repetido con 400 (CAN-002, CAN-003). Criterio de hecho: falla contra el enum, por el motivo esperado.
- [x] 3.5 GREEN: crear `backend/prisma/migrations/20261224120000_deporte_texto/migration.sql` a mano, en UTF-8 sin BOM y sin `BEGIN` (D4 a D6; CAN-012). Criterio de hecho: las tres sentencias en el orden del diseño.
- [x] 3.6 GREEN: crear `backend/prisma/reversas/20261224120000_deporte_texto.sql` (D7; CAN-012). Criterio de hecho: contenido según D7, con `client_encoding`.
- [x] 3.7 Antes de migrar, primera parte de G2: cargar con SQL en `reservas_prueba` canchas de los cuatro deportes, activas e inactivas, con horarios y reservas; guardar fuera del repositorio conteos y un resumen de `courts`, `court_schedules` y `bookings` (CAN-012). Criterio de hecho: resumen guardado con la columna todavía como enum.
- [x] 3.8 Aplicar la migración en `reservas_prueba` con `prisma migrate deploy` y comparar con 3.7 (CAN-012, escenario de conservación). Criterio de hecho: misma cantidad e iguales datos, salvo `sport` convertido.
- [x] 3.9 GREEN: en `backend/prisma/schema.prisma` borrar `enum Sport`, declarar `sport` como `String @db.VarChar(40)` y comentar la restricción manual; ejecutar `prisma generate` sin procesos que retengan el motor (D4). Criterio de hecho: cliente generado.
- [x] 3.10 GREEN: actualizar los valores en `backend/prisma/seed.ts` y ajustar `backend/tests/migracionNegocios.test.ts` (quitar la conversión al tipo `Sport`) (D8). Criterio de hecho: la semilla carga y no quedan usos del tipo.
- [x] 3.11 GREEN: conectar `deporteSchema` en `backend/src/modules/courts/court.dto.ts` (filtro) y `backend/src/modules/admin/admin.dto.ts` (alta; la edición lo hereda) (D2, D3; CAN-002, CAN-009, CAN-010). Criterio de hecho: 3.3 en verde; servicios y controladores sin cambios.
- [x] 3.12 GREEN: reemplazo literal de los valores anteriores en los archivos restantes de `backend/tests/` (unas 49 líneas en 33 archivos en total con 3.10), incluidos los objetos simulados (D8). Criterio de hecho: `tsc` en verde.
- [x] 3.13 Buscar `FUTBOL_`, `PADEL` y `TENIS` en `backend/tests/` y `backend/prisma/seed.ts`; `tsc` no detecta olvidos (D8). Criterio de hecho: solo aparecen en las pruebas de valores anteriores.
- [x] 3.14 REFACTOR: limpiar pruebas y código con todo en verde. Criterio de hecho: sin duplicación nueva ni `any`.
- [x] 3.15 Recargar la semilla y correr el cierre técnico completo del backend: `tsc`, `test:unit` (también sin base) y `npm test` sin omitidas; 3.2 y 3.4 en verde. Criterio de hecho: números anotados frente a 0.5.
- [x] 3.16 Segunda parte de G2 en una base temporal: migraciones desde cero y `prisma migrate diff` sin diferencias (CAN-012). Criterio de hecho: ambos resultados registrados.
- [x] 3.17 Comprobar con HTTP real contra `reservas_prueba` que `?sport=FUTBOL_5` y `?sport=fútbol 5` codificado devuelven las mismas canchas y que un deporte libre creado por la API se devuelve normalizado (CAN-002, CAN-023). Criterio de hecho: respuestas registradas.
- [x] 3.18 Tercera parte de G2, en la base temporal: fallo provocado en la última sentencia de una copia de la migración fuera del repositorio, para comprobar la atomicidad (D6); reversa con `psql -1`, copiando el archivo al contenedor, detenida con una cancha `fútbol 8` y completa sin ella (D7). Criterio de hecho: tres resultados registrados y base temporal eliminada.
- [x] 3.19 Guion G3 (orquestador): repetir los puntos principales de G1 con el servidor nuevo y sin tocar el frontend (CAN-002, CAN-013, CAN-023). Criterio de hecho: rótulos, botones y selector sin cambios a la vista. Hecho el 2026-12-23 (ver `apply-progress.md`).
- [x] 3.20 Control de tamaño: medir T2 (estimado 380-550), separando código, SQL y pruebas. Criterio de hecho: número anotado e informado al usuario antes del commit. Hecho: 572 líneas (ver `apply-progress.md`).
- [x] 3.21 (usuario) Commit: `feat(canchas): guardar el deporte como texto normalizado`. Criterio de hecho: commit registrado. Hecho: `266bfb0`.

### Base de desarrollo (solo después de verificar en `reservas_prueba`)

- [x] 3.22 (usuario) Dar consentimiento explícito para respaldar y migrar la base de desarrollo, con 3.8, 3.15, 3.16 y 3.18 en verde (CAN-012). Criterio de hecho: respuesta registrada; sin ella no se ejecutan 3.23 ni 3.24. Autorizado por el usuario el 2026-12-23.
- [x] 3.23 Con el backend de desarrollo detenido, registrar su configuración regional (`datctype` de `pg_database`; PostgreSQL 16 no tiene `SHOW lc_ctype`) y respaldarla con `pg_dump` fuera del repositorio. Criterio de hecho: archivo de respaldo con tamaño mayor que cero y legible con `pg_restore --list`; sin respaldo no se continúa. Hecho el 2026-12-23 (ver `apply-progress.md`).
- [x] 3.24 Aplicar la migración en la base de desarrollo con `prisma migrate deploy`, ejecutar `prisma generate` y arrancar el backend (CAN-012). Criterio de hecho: `migrate diff` sin diferencias, canchas con los deportes convertidos y la consulta pública de canchas en 200. Hecho el 2026-12-23 (ver `apply-progress.md`).

## Fase 4: T4, combobox (270-390 líneas)

Implementa D14 a D18. Cubre CAN-014 y CAN-018.

- [x] 4.1 En `frontend/src/utils/rotuloDeporte.ts` agregar `SUGERENCIAS_DEPORTE` (las siete de CAN-014, en orden) y `filtrarSugerencias`, sin distinguir mayúsculas ni tildes (D14; CAN-014). Criterio de hecho: "futbol" devuelve las cinco de fútbol y "futbol8" devuelve "Fútbol 8". Hecho: comprobado con un guion descartable (ver `apply-progress.md`).
- [x] 4.2 Crear `frontend/src/components/ComboboxDeporte.tsx` con el contrato `id`, `valor`, `onCambio`, los estados de lista y opción activa, y los roles y atributos ARIA de D15 (D14, D15; CAN-014). Criterio de hecho: abrir muestra todas y escribir filtra; sin coincidencias no hay lista y se admite el texto. Hecho en el código; lint y build correctos. El comportamiento en navegador falta comprobarlo en G4 y G5.
- [x] 4.3 En `frontend/src/components/ComboboxDeporte.tsx` completar teclado, ratón y toque según la tabla de D15: foco sin abrir, flechas en ciclo, Enter con y sin opción activa, Escape, Tab, `mousedown` cancelado, `tabIndex={-1}` en lista y botón, y composición de texto (CAN-014). Criterio de hecho: cada fila de la tabla implementada. Hecho en el código, fila por fila; falta comprobar teclado, ratón y toque en G5 y G6.
- [x] 4.4 En `frontend/src/components/ComboboxDeporte.tsx` ubicar la lista con posición absoluta y desplazamiento propio, `scrollIntoView` en efectos sin `setState`, opciones de 40 px o más y solo tokens del tema (D16, D17; CAN-014). Criterio de hecho: `verificar:paleta` y `verificar:contraste` en verde. Hecho; `verificar:paleta` y `verificar:contraste` en verde. Posición y desplazamiento faltan en G6.
- [x] 4.5 En `frontend/src/components/FormularioCancha.tsx` reemplazar el selector por el combobox con su `label`, quitar el mapa y la lógica de transición y pasar la fila de deporte y superficie a una columna por debajo de `sm` (D17, D18; CAN-014, CAN-018). Criterio de hecho: tras un alta se conserva el deporte y el campo es obligatorio. Hecho en el código; la conservación tras un alta y el aviso de campo obligatorio faltan en G4.
- [x] 4.6 En `frontend/src/utils/canchasPanel.ts` hacer que `validarFormularioCancha` normalice, informe "Falta el deporte de la cancha." o el mensaje de `errorDeDeporte` y entregue el valor normalizado (D18; CAN-014, CAN-018). Criterio de hecho: con un deporte inválido no hay pedido al servidor. Hecho: comprobado con un guion descartable; la ausencia del pedido en navegador falta en G4.
- [x] 4.7 En `frontend/src/pages/AdminDashboard.tsx` dejar `sport` vacío en `VALORES_ALTA_CANCHA` e iniciar la edición con `rotuloDeporte` (D18; CAN-014, CAN-018). Criterio de hecho: el alta no preselecciona deporte. Hecho en el código; falta verlo en G4.
- [x] 4.8 Cierre técnico: lint (reglas de hooks), build, los tres scripts `verificar` y `test:unit` del backend (la copia del módulo sigue igual). Criterio de hecho: todo en verde. Hecho (ver `apply-progress.md`).
- [x] 4.9 Guion G4 (orquestador): alta con sugerencia (fútbol 7 con precio 750.50), con deporte libre, vacía, con solo espacios y con `fútbol/8`; deporte conservado; edición de "Hockey" con todas las sugerencias; "PADEL" sobre "Pádel" sin pedido; campo borrado; cancha inactiva; mover de complejo y complejo único; error del servidor en alta y edición (CAN-014, CAN-018). Criterio de hecho: cada punto registrado. Hecho el 2026-12-23 (ver `apply-progress.md`).
- [x] 4.10 Guion G5 (orquestador): solo teclado en el alta y en "Editar Cancha" (flechas, Enter sin enviar, Escape sin cerrar la ventana, Tab) y árbol de accesibilidad con la lista abierta y cerrada (CAN-014). Criterio de hecho: sin trampas de foco y opción activa anunciada. Hecho el 2026-12-23 (ver `apply-progress.md`).
- [x] 4.11 Guion G6 (orquestador): cinco temas a 360 y 1280 px y ventana de 360x640; alto de las opciones, todas alcanzables en ambos formularios, sin desplazamiento horizontal, toque emulado y deporte de 40 caracteres en todas las pantallas (CAN-014, CAN-023). Criterio de hecho: medidas y capturas registradas fuera del repositorio. Hecho el 2026-12-23 (ver `apply-progress.md`).
- [x] 4.12 Control de tamaño: medir T4 (estimado 270-390). Criterio de hecho: número anotado; si pasa de 400, consultado antes del commit. Hecho: 256 líneas (ver `apply-progress.md`).
- [x] 4.13 (usuario) Commit: `feat(panel): elegir o escribir el deporte en un combobox`. Criterio de hecho: commit registrado. Hecho: `1448528`.

## Fase 5: verificación final

- [x] 5.1 Con el árbol limpio y la semilla recargada: `tsc`, `test:unit`, `npm test` sin omitidas, y en el frontend lint, build y los tres scripts `verificar`. Criterio de hecho: todo en verde, con los números anotados. Hecho el 2026-12-23 (ver `apply-progress.md`).
- [x] 5.2 Recorrer los 11 criterios de éxito de `openspec/changes/deporte-libre-canchas/proposal.md` (read-only) y los escenarios de las dos delta, con su evidencia; comprobar que el diff no agrega `any` y que ninguna pantalla muestra los valores anteriores. Criterio de hecho: cada criterio marcado en `apply-progress.md`. Hecho el 2026-12-23 (ver `apply-progress.md`).
- [x] 5.3 Registrar lo no verificado: teléfono real con teclado virtual, Firefox y lector de pantalla (quedan para el usuario). Criterio de hecho: lista anotada. Hecho el 2026-12-23 (ver `apply-progress.md`).
- [x] 5.4 Recargar la semilla de `reservas_prueba`, devolver los temas de prueba a `oscuro`, detener los procesos propios y recompilar el frontend sin `VITE_API_URL`. Criterio de hecho: puertos propios libres. Hecho el 2026-12-23 (ver `apply-progress.md`).
- [x] 5.5 (usuario) Publicar `desarrollo` y confirmar la CI en verde. Criterio de hecho: ejecución en verde anotada. Hecho: CI en verde en `1448528`.

## Fase 6: documentación

- [x] 6.1 En `docs/producto/glosario.md` actualizar la fila "Cancha" (sin el enum `Sport`) y agregar "Deporte normalizado" y "Rótulo del deporte". Criterio de hecho: términos acordes con CAN-023.
- [x] 6.2 En `docs/producto/hoja-de-ruta.md` corregir que el alta y la edición de cancha están en el dominio `canchas` y no en `administracion`, y registrar la decisión abierta del N.º 19 (texto normalizado, sin tabla). Criterio de hecho: ambas correcciones hechas.
- [x] 6.3 En `.claude/skills/dominio-reservas/SKILL.md` documentar la regla de normalización, la copia del módulo y su prueba, los botones derivados y el combobox; frontmatter intacto. Criterio de hecho: sección agregada.
- [x] 6.4 En `.claude/skills/prisma-migraciones/SKILL.md` agregar la migración `20261224120000_deporte_texto`, la restricción `courts_sport_normalizado` y la carpeta de reversas. Criterio de hecho: lista de migraciones al día.
- [x] 6.5 En `docs/operacion/despliegue.md` documentar la reversa (D7 y sección "Migración y reversa" del diseño): respaldo, consulta de deportes libres, copiar el script antes del `git revert`, detener el backend, `psql -1` y `prisma generate`; indicar qué se ensayó en 3.18. Criterio de hecho: pasos en orden.
- [x] 6.6 (usuario) Commit: `docs: documentar el deporte libre de las canchas`. Criterio de hecho: commit registrado. Hecho: `c2d36e5`.

## Fase 7: archivo (las ejecuta `sdd-archive`)

- [x] 7.1 Fusionar la delta en `openspec/specs/canchas/spec.md` con el puente de formato de los archivos anteriores: agregar CAN-023 y reemplazar CAN-002, 003, 009, 010, 012, 013, 014 y 018; el dominio pasa de 22 a 23 requisitos, sin IDs duplicados ni faltantes. Hecho el 2026-12-23: CAN-023 agregado y ocho requisitos reemplazados; 23 requisitos, sin duplicados ni faltantes, los nueve iguales a la delta y los otros 14 sin cambios (comparación por script contra `HEAD`).
- [x] 7.2 Fusionar la delta en `openspec/specs/administracion/spec.md`: reemplazar ADM-013; el dominio queda en 65 requisitos. Hecho el 2026-12-23: ADM-013 igual a la delta; 65 requisitos, los otros 64 sin cambios.
- [x] 7.3 Marcar el N.º 19 como `hecho` en `docs/producto/hoja-de-ruta.md`, escribir `openspec/changes/deporte-libre-canchas/archive-report.md` con los pendientes y mover la carpeta a `openspec/changes/archive/`. Criterio de hecho: informe completo y casillas al día. Hecho el 2026-12-23: N.º 19 `hecho`, `archive-report.md` escrito y carpeta movida con `git mv` a `openspec/changes/archive/2026-12-23-deporte-libre-canchas/` (`diff -r` sin diferencias).
- [ ] 7.4 (usuario) Commit: `docs(openspec): archivar deporte-libre-canchas y fusionar sus specs`. Criterio de hecho: commit registrado.
