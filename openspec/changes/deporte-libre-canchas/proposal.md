# Propuesta: deporte-libre-canchas

Cambio N.º 19 de la hoja de ruta. Base: `desarrollo` en `2c549db`. Fuente: `exploration.md` de este cambio. Backend, base de datos y frontend. No se ejecutaron pruebas ni se consultó ninguna base para esta propuesta.

## Intención

El deporte de una cancha es hoy un `enum Sport` con cuatro valores (`FUTBOL_5`, `FUTBOL_7`, `PADEL`, `TENIS`). Un dueño con canchas de fútbol 8, 9 u 11, o de otro deporte, no puede cargarlas con su nombre real, y sumar un valor exige una migración y cambios en varios archivos. Además, casi todas las pantallas muestran el valor crudo (`FUTBOL_5`).

**Resultado buscado:** el dueño escribe el deporte de su cancha con ayuda de sugerencias, el sistema lo guarda de una única forma y el jugador lo lee bien escrito y filtra sin opciones duplicadas.

## Decisiones del usuario (no se reabren)

| N.º | Decisión |
|---|---|
| 1 | El deporte se guarda como texto normalizado en la propia cancha, sin tabla de deportes. |
| 2 | El dueño lo escribe en un combobox con sugerencias (fútbol 5, 7, 8, 9 y 11, pádel y tenis) y opción libre. |

## Supuestos confirmados por el usuario (2026-12-23)

Propuestos por la exploración y confirmados por el usuario, los cuatro sin cambios.

| | Decisión | Por qué | Si se hubiera rechazado |
|---|---|---|---|
| (a) | Los botones del filtro público muestran solo los deportes de las canchas cargadas, más "Todos los Deportes" | Con texto libre no hay lista cerrada, y un botón sin canchas lleva a una lista vacía | Cambian CAN-013 y T3 |
| (b) | Diccionario corto de tildes: fútbol, pádel, básquet, básquetbol y vóley | Evita duplicar "fútbol 8" y "futbol 8" con una sola columna | Cambian CAN-009 y T1; deduplicar cualquier palabra pide una segunda columna clave y cambia también T2 |
| (c) | Combobox propio y accesible, no `<datalist>` | `<datalist>` no toma los temas y tiene fallos conocidos en móviles (según la exploración) | T4 baja a unas pocas decenas de líneas |
| (d) | Alta de cancha sin deporte preseleccionado y con el campo obligatorio (hoy preselecciona `FUTBOL_5`) | Evita cargar un deporte equivocado sin notarlo | Cambian CAN-014 y T4 |

Detalles menores, que rigen salvo indicación contraria:

- El deporte normalizado tiene de 2 a 40 caracteres: letras, dígitos, espacios y guiones, con al menos una letra.
- Los valores anteriores (`FUTBOL_5`, `PADEL`, etc.) se siguen aceptando como entrada porque se normalizan solos; las respuestas devuelven siempre el valor nuevo.
- Tras un alta correcta, el formulario conserva el deporte elegido, como hoy.

## Alcance

### Dentro del alcance

- Migración de `courts.sport` de enum a texto, con conversión de los datos y restricción en la base.
- Función única de normalización en el servidor, usada en el alta, la edición y el filtro.
- Filtro `?sport=` por texto normalizado.
- Rótulo legible del deporte en todas las pantallas que hoy muestran el valor crudo.
- Botones del filtro público derivados de las canchas (supuesto a).
- Combobox de deporte en el alta y en la edición de cancha.
- Semilla, fixtures y pruebas del backend.
- Delta specs de `canchas` y `administracion`.
- Al cerrar: glosario, hoja de ruta, skills `dominio-reservas` y `prisma-migraciones`, y reversa en `docs/operacion/despliegue.md`.

### Fuera del alcance

- Tabla o catálogo de deportes por negocio, y su administración.
- Unificar sinónimos o errores de escritura ("f8", "fútbol ocho", "paddle").
- La superficie: sigue como enum y se muestra como hoy.
- Enviar el filtro público de deporte al servidor o guardarlo en la URL.
- Iconos o colores por deporte.
- Estadísticas o filtros del panel por deporte.
- Pruebas automáticas del frontend (`calidad-ci`, N.º 23).

## Enfoque

### Normalización

Módulo puro `backend/src/modules/courts/deporte.ts`, con TDD estricto. Orden: forma Unicode NFC, guion bajo a espacio, recorte y colapso de espacios, minúsculas, separación del número pegado a una palabra de dos o más letras (`futbol8`, pero no `3x3`) y restauración de tildes del diccionario. El largo y los caracteres se validan después de normalizar. Aplicarla dos veces da el mismo resultado.

| Entrada | Se guarda | Se muestra |
|---|---|---|
| `Futbol 8`, `FÚTBOL  8`, `futbol8` | `fútbol 8` | Fútbol 8 |
| `FUTBOL_5` | `fútbol 5` | Fútbol 5 |
| `PADEL` | `pádel` | Pádel |

La mayúscula inicial es solo presentación.

### API

- `POST` y `PATCH` de canchas: `sport` pasa a ser texto normalizado; un valor inválido responde 400 con `errors[].field` igual a `sport`.
- `GET /negocios/:slug/courts?sport=`: normaliza y compara por igualdad. Un deporte válido sin canchas responde 200 con lista vacía (hoy, 400). Vacío, repetido o con caracteres no permitidos sigue en 400.
- **Cambio de contrato:** las respuestas con `sport` pasan de `PADEL` a `pádel`. El único cliente conocido es el frontend propio, que no usa `?sport=`.
- Las descripciones enviadas a Mercado Pago ("Seña del turno de X") pasan solas de `PADEL` a `pádel`, sin tocar ese código.

### Frontend

- Una función de rótulo compartida reemplaza los valores crudos y el mapa de etiquetas de `FormularioCancha.tsx`.
- Botones de deporte sin repetir y en orden natural (Fútbol 5 antes que Fútbol 11). Si el elegido desaparece al recargar, se vuelve a "Todos los Deportes".
- `ComboboxDeporte.tsx` con el patrón combobox de WAI-ARIA, teclado completo, opciones de 40 px o más y solo tokens `--tema-*`.

## Migración

1. **Respaldo previo** de la base de desarrollo con `pg_dump`, guardado fuera del repositorio. Sin respaldo no se aplica.
2. SQL escrito a mano, en este orden: convertir la columna a `VARCHAR(40)` con `USING CASE` para los cuatro valores, borrar el tipo `Sport` y agregar el `CHECK` `courts_sport_normalizado` (largo, sin espacios sobrantes y en minúsculas). Un valor no contemplado daría nulo y la columna obligatoria haría fallar la migración, sin perder datos en silencio.
3. Probarla primero en `reservas_prueba`, desde cero y con filas de los cuatro deportes; después, en desarrollo.
4. Prisma no modela el `CHECK`: se documenta en el esquema y en el skill `prisma-migraciones`. Las tildes y los caracteres permitidos los garantiza la aplicación, no la base.
5. El código y la migración se despliegan juntos: el cliente de Prisma anterior espera el enum.

## Plan de reversa

Manual, documentado en la cabecera del `migration.sql` y en `docs/operacion/despliegue.md`:

1. Respaldar la base.
2. Buscar deportes que el enum no puede representar:
   `SELECT id, name, sport FROM courts WHERE sport NOT IN ('fútbol 5', 'fútbol 7', 'pádel', 'tenis');`
3. **Si hay filas, la reversa se detiene.** No se reasignan deportes en silencio: el usuario decide el valor de cada cancha o se restaura el respaldo previo, con pérdida de lo cargado después.
4. Si no hay filas: quitar el `CHECK`, crear el tipo `Sport`, volver la columna al enum con el `CASE` inverso, quitar el registro de `_prisma_migrations` y revertir el código.

Por tramo, en orden inverso con `git revert`: T4 (vuelve el selector) y T3 (vuelven los botones fijos) no tocan datos. Los botones fijos no coinciden con los valores nuevos, por lo que T3 solo se revierte junto con T2. T2 exige los pasos anteriores. T1 es código sin uso.

## Capacidades

### Capacidades nuevas

Ninguna como dominio. La fase de specs decide si la normalización queda en CAN-009 o en un requisito nuevo de `canchas`.

### Capacidades modificadas

`canchas`:

| Requisito | Hoy | Cambio |
|---|---|---|
| CAN-002 | `sport` con cuatro valores | Filtro por texto normalizado |
| CAN-003 | Fuera de la enumeración, 400 (ejemplo `GOLF`) | Válido sin canchas, 200 con lista vacía; mal formado, 400 |
| CAN-009 | `sport` sin reglas propias | Normalización, largo y caracteres |
| CAN-010 | Hereda las reglas de CAN-009 | Mismo texto; escenarios de deporte en la edición |
| CAN-012 | Enumera los cuatro valores | Texto normalizado de hasta 40 caracteres |
| CAN-013 | Opciones fijas `ALL`, `FUTBOL_5`, etc. | Opciones según las canchas; se reemplaza el escenario "Sin resultados", que supone un deporte sin canchas; rótulo legible |
| CAN-014 | Cuatro deportes; escenario que envía `FUTBOL_7` | Combobox con sugerencias y texto libre, sin preselección |
| CAN-018 | Mismas opciones que el alta | Hereda CAN-014; escenario de edición con un deporte libre |

`administracion`: ADM-013 precisa que "el deporte" es el rótulo legible.

Revisados sin cambio de texto: CAN-017, ADM-007 (solo cambia el formato del valor), ADM-060, RES-001, RES-010, RES-021 y RES-028. `pagos` y `negocios` no se modifican. La hoja de ruta ubica el alta y la edición de cancha en `administracion`, pero esos requisitos están en `canchas`.

## Áreas afectadas

| Área | Impacto | Tramo |
|---|---|---|
| `backend/src/modules/courts/deporte.ts` y sus pruebas | Nuevo | T1 |
| `backend/prisma/schema.prisma`, migración nueva y `seed.ts` | Modificado / Nuevo | T2 |
| `backend/src/modules/courts/court.dto.ts`, `backend/src/modules/admin/admin.dto.ts` | Modificado | T2 |
| `backend/tests/` (unas 30 ubicaciones con valores del enum) | Modificado | T2 |
| `frontend/src/types/index.ts`, función de rótulo | Modificado / Nuevo | T3 |
| `frontend/src/pages/BookingsPage.tsx`, `MyBookingsPage.tsx`, `ReservaInvitadoPage.tsx`, `AdminDashboard.tsx` | Modificado | T3 |
| `frontend/src/components/ComboboxDeporte.tsx` | Nuevo | T4 |
| `frontend/src/components/FormularioCancha.tsx`, `frontend/src/utils/canchasPanel.ts` | Modificado | T4 |

## Tramos y presupuesto

Un commit del usuario por tramo en `desarrollo`, sin PR. Líneas cambiadas estimadas (adiciones más borrados):

| Orden | Tramo | Estimado | Riesgo contra 400 |
|---|---|---|---|
| 1 | T1 Normalización y pruebas unitarias | 180-300 | Bajo |
| 2 | T2 Migración, esquema, DTO, filtro, semilla, fixtures y pruebas con base | 350-700 | **Alto** |
| 3 | T3 Tipos, rótulos y botones dinámicos | 130-220 | Bajo |
| 4 | T4 Combobox en alta y edición | 250-400 | Medio |
| | Total | 910-1.620 | Alto: tramos separados |

- **T2 no se puede dividir con limpieza:** el esquema, los DTO y los fixtures cambian juntos o la suite no pasa. Con `ask-on-risk`, se consulta al usuario antes de T2 si el pronóstico de tareas o la medición superan 400.
- **Entre T2 y T3 la aplicación queda incoherente:** los botones fijos del filtro no encuentran canchas y el selector de edición no reconoce el valor guardado. No se integra en `main` hasta terminar T3. El diseño puede evaluar adelantar T3, porque los botones derivados de los datos funcionan con ambos formatos.

## Qué está verificado y qué no

**Verificado en el código o en las specs:** los usos de `sport` en backend y frontend; que el filtro del servidor es el único que compara; que `BookingsPage` filtra en el navegador; que no hay un combobox reutilizable; y el texto vigente de los requisitos de `canchas`.

**Supuesto o sin verificar:**

- Que Prisma genere un borrado y alta de la columna en lugar de convertirla: se comprueba con `--create-only`, sin aplicar ese SQL.
- El comportamiento de `lower()` con tildes, que depende de la configuración regional de la base: lo cubre la prueba de migración.
- Que una falla a mitad de la migración no deje la base a medias: se comprueba en `reservas_prueba`.
- Los fallos de `<datalist>` en móviles: provienen de la exploración y no se reprodujeron.
- El combobox en móviles reales, con lector de pantalla y dentro de la ventana "Editar Cancha" (posible recorte de la lista).
- Que no haya clientes externos de la API.

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Pérdida del deporte de las canchas si se aplica el SQL generado sin editar | Media | SQL a mano, revisión, prueba con datos y respaldo |
| Reversa imposible sin intervención si ya hay deportes libres | Alta con el uso | Consulta previa que detiene la reversa; respaldo |
| T2 supera 400 líneas | Alta | Consulta al usuario antes de aplicarlo |
| Fixtures sin actualizar que fallan al ejecutarse y no en `tsc` | Media | Búsqueda de los valores viejos y suite completa con base |
| Pruebas de migraciones anteriores que usan el tipo `Sport` (`migracionNegocios.test.ts:71`) | Alta | Ajustarlas en T2 |
| Errores de escritura del dueño que crean botones de más | Media | Sugerencias visibles; se corrige editando la cancha |
| Tildes fuera del diccionario que duplican un deporte | Baja a media | Límite aceptado en (b); ampliar el diccionario no corrige las filas ya guardadas |
| Combobox con defectos de accesibilidad o en móviles | Media | Patrón WAI-ARIA, guion con teclado y a 360 px; lo no probado se informa |

## Dependencias

- Base descartable `reservas_prueba` para las pruebas y los guiones.
- Respaldo de la base de desarrollo antes de aplicar la migración.
- Ninguna dependencia de paquetes nueva.

## Criterios de éxito

1. [ ] `Futbol 8`, `FÚTBOL  8`, `futbol8` y `fútbol 8` se guardan como `fútbol 8`, tanto en el alta como en la edición, y normalizar dos veces no cambia el resultado.
2. [ ] Un deporte vacío, sin letras, con caracteres no permitidos o de 41 caracteres responde 400 con el campo `sport` y no modifica nada.
3. [ ] La migración convierte los cuatro valores, conserva la cantidad de canchas y el resto de sus datos, elimina el tipo `Sport` y rechaza por `CHECK` un valor sin normalizar escrito con SQL directo.
4. [ ] Las migraciones se aplican desde cero y `migrate diff` no muestra diferencias.
5. [ ] La reversa se ensaya en `reservas_prueba`: se detiene con una cancha de fútbol 8 y se completa sin deportes fuera del enum.
6. [ ] `?sport=FUTBOL_5` y `?sport=fútbol 5` (codificado) devuelven las mismas canchas; `?sport=golf` responde 200 con lista vacía; `?sport=` responde 400.
7. [ ] La página pública muestra un botón por deporte existente, sin duplicados y en orden natural, y filtra sin pedidos nuevos.
8. [ ] Ninguna pantalla muestra `FUTBOL_5`, `FUTBOL_7`, `PADEL` ni `TENIS`.
9. [ ] El dueño crea y edita una cancha con una sugerencia y con un deporte libre, con ratón y solo con teclado; el alta no preselecciona deporte y no se envía sin él; guardar una edición sin cambios no envía el `PATCH`.
10. [ ] El combobox se ve y funciona en los cinco temas, a 360 y 1280 px, también dentro de "Editar Cancha", en Chromium.
11. [ ] `tsc`, `test:unit` y `npm test` con base en verde, sin omitidas; en el frontend, lint, build, `verificar:paleta`, `verificar:contraste` y `verificar:temas` en verde.
