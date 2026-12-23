## Exploración: deporte-libre-canchas (hoja de ruta N.º 19), 2026-12-23

Solo lectura, sin ejecutar pruebas ni consultar bases. Decisión del usuario cerrada: texto normalizado en la propia cancha (sin tabla de deportes). "Verificado" = leído en el código; "supuesto" o "sin verificar" se indica.

### 1. Usos actuales (verificado)

**Base y semilla**
- `backend/prisma/schema.prisma:21-26` (enum `Sport`), `:233` (`sport Sport`), `:244` (`@@index([complexId, sport])`).
- `backend/prisma/migrations/20260826202621_init_schema/migration.sql:5` (tipo), `:47` (columna), `:89` (índice `courts_complex_id_sport_idx`).
- `backend/prisma/seed.ts:79,91,103` (FUTBOL_5, FUTBOL_7, PADEL).

**Backend**
- Validan: `courts/court.dto.ts:9` (filtro), `admin/admin.dto.ts:37` (alta y, vía `.partial()`, edición).
- Filtra: `courts/court.service.ts:50` (igualdad). Es el único uso que compara. Ninguno ordena por deporte.
- Escribe: `admin/admin.service.ts:73` (`updateCourt` pasa el DTO entero, `:93`).
- Exponen: `admin.service.ts:387,427` (detalle de métricas), `bookings/vistaJugador.ts:9,64`, `public/vistaPublica.ts:18,36,80`, `public/reservaInvitado.service.ts:42,60-64`.
- Texto para Mercado Pago: `payments/payment.service.ts:181` ("Turno para deporte: X") y `reservaInvitado.service.ts:63-64` ("Seña del turno de X", "Pago del turno de X"). Hoy envían el valor crudo (`PADEL`).

**Frontend**
- Tipo: `types/index.ts:1` (`Sport`), usado en `:92,204,278`; `:324` ya es `string`.
- `components/FormularioCancha.tsx:27-32` (mapa de etiquetas), `:96` (conserva el deporte tras el alta), `:153-164` (`<select>` nativo).
- `utils/canchasPanel.ts:172` (envío), `:194` (compara para detectar cambios en la edición).
- `pages/BookingsPage.tsx:150` (estado), `:263-266` (filtro en el cliente), `:455-469` (botones fijos; etiqueta `replace("_"," ")`), `:495` (tarjeta, valor crudo).
- Muestran el valor crudo: `AdminDashboard.tsx:1455` (encabezado de grilla), `:1729` (lista de canchas), `:1898` (historial, respaldo "Deporte"), `:2095` (turno manual); `MyBookingsPage.tsx:295`; `ReservaInvitadoPage.tsx:424`.
- `AdminDashboard.tsx:150` (tipo local), `:236` (alta por defecto `FUTBOL_5`), `:2047` (edición).
- Ningún icono, color ni orden depende del deporte.

**Pruebas** (`backend/tests`)
- Comportamiento: `integration.test.ts:43-46` (filtro `FUTBOL_5`).
- INSERT con SQL directo y `'PADEL'`: `liberarAlCrearReservaBase:70`, `migracionBloqueoTurnos:76`, `migracionNegocios:69` (con cast `::"Sport"` en `:71`, se rompe al borrar el tipo), `migracionPoliticaCobro:68`, `migracionReservaInvitado:113,286,453,525`, `rutasAdminReservas:315`.
- Fixtures Prisma o mocks con `PADEL`, `FUTBOL_5` o `TENIS`: unas 30 ubicaciones en aislamientoAdmin, aislamientoReservasPagos, ayudantes/reservasDePrueba, bloqueo*, cobro*, concurrenciaReservas, horario*, listadoAdminFiltros, metricasAdmin, negociosPorSlug, ocupacionRutas, recaudacionRutas, topesPorTitular, respuestasListaBlanca, rutasPublicasToken, vistaPublica, validacionCanchas, etc.
- El frontend no tiene pruebas.

**Documentación**: `docs/producto/glosario.md:9`, `docs/producto/hoja-de-ruta.md` (fila 19, `:47`, decisión abierta 4 en `:62`, `:69`).

### 2. Contrato actual del filtro (CAN-002, CAN-003)
- `GET /api/v1/negocios/:slug/courts?sport=` acepta los 4 valores del enum, combinable con `surface`, `isIndoor`, `maxPrice`, `complexId`. Fuera del enum: 400 con `errors[].field = sport`.
- **No tiene consumidor en el frontend**: `BookingsPage` pide el catálogo sin parámetros (`:187`) y filtra en el cliente (`:263-266`), como exige CAN-013. No hay deporte en la URL (es `useState`).
- En el cliente no hay valor inválido posible (botones fijos).

### 3. Specs que cambian
- **canchas**: CAN-002 (filtro por texto normalizado), CAN-003 (un deporte desconocido deja de ser 400; el ejemplo `GOLF` pasa a 200 con lista vacía), CAN-009 (reglas del texto), CAN-012 (modelo y valores), CAN-013 (botones derivados de las canchas; cambia el escenario "Sin resultados"), CAN-014 (combobox y sugerencias). CAN-010 y CAN-018 heredan las reglas de CAN-009 y CAN-014: tocarlas solo para añadir escenarios. CAN-017 no cambia. Actualizar evidencia.
- **administracion**: la hoja de ruta menciona "alta y edición de cancha en administracion", pero esos requisitos están en `canchas`. ADM-013 (`spec.md:903`, muestra "el deporte") conviene precisar que es el rótulo. ADM-007 (`:289`) no cambia de texto, solo el formato del valor. ADM-060 (`:3800`, deporte como texto tenue) no cambia.
- **reservas**: RES-001, RES-010, RES-021 y RES-028 mencionan `court.sport` sin fijar valores: no cambian.
- **pagos** y **negocios**: sin menciones que cambien.

### 4. Normalización

| Opción | A favor | En contra |
|---|---|---|
| A. Una columna canónica (minúsculas, conserva tildes) | Simple | "fútbol 8" y "futbol 8" duplican |
| A2. A más diccionario corto de tildes (recomendada) | Una columna, sin duplicados en los deportes esperados, migración simple | Una palabra fuera del diccionario puede duplicarse por tilde |
| B. Columna visible más columna clave sin tildes | Deduplica cualquier palabra | Dos columnas; dos canchas pueden mostrar rótulos distintos para la misma clave; hay que elegir cuál va en el filtro |
| C. Guardar sin tildes | Deduplica siempre | Muestra "Futbol" y "Padel": inaceptable |

**Recomendada A2**, en el servidor (`modules/courts/deporte.ts`, puro): NFC; guion bajo a espacio; recorte y colapso de espacios; minúsculas (`es-AR`); separar letra y número pegados ("futbol8" a "futbol 8"); restaurar tildes de una lista cerrada (futbol, padel, basquet, basquetbol, voley). Caracteres: letras Unicode, dígitos, espacio y guion, con al menos una letra. Largo de 2 a 40 medido ya normalizado; `VARCHAR(40)`.
- "fútbol 8", "Futbol 8" y "FÚTBOL  8" se guardan como `fútbol 8` y se muestran "Fútbol 8" (primera letra en mayúscula, solo presentación).
- No se unifican sinónimos ("f8", "fútbol ocho", "paddle"): fuera de alcance.

### 5. Migración
Supuesto a comprobar con `--create-only`: Prisma genera DROP y ADD de la columna, que borra datos. No se halló fuente que confirme el SQL exacto. Escribir el SQL a mano:
1. `ALTER TABLE "courts" ALTER COLUMN "sport" TYPE VARCHAR(40) USING (CASE "sport"::text WHEN 'FUTBOL_5' THEN 'fútbol 5' WHEN 'FUTBOL_7' THEN 'fútbol 7' WHEN 'PADEL' THEN 'pádel' WHEN 'TENIS' THEN 'tenis' END);`
2. `DROP TYPE "Sport";`
3. `CHECK courts_sport_normalizado`: `char_length("sport") BETWEEN 2 AND 40 AND "sport" = btrim("sport") AND position('  ' in "sport") = 0 AND "sport" = lower("sport")`. Prisma no lo modela: comentar en el esquema y en el skill. `lower()` sobre "Ú" depende de la codificación y el locale (UTF8 supuesto): probarlo en la prueba de migración. Tildes y caracteres permitidos quedan en la aplicación.
- Archivo en UTF-8 sin BOM.
- `courts_complex_id_sport_idx` se conserva: PostgreSQL lo reconstruye al cambiar el tipo. No hacen falta índices nuevos.
- Respaldo `pg_dump` de la base de desarrollo antes de aplicar.
- **Reversa (manual, en la cabecera del SQL y `docs/operacion/despliegue.md`)**: comprobar primero `SELECT id, name, sport FROM courts WHERE sport NOT IN ('fútbol 5','fútbol 7','pádel','tenis')`. Si hay filas, abortar: el enum no las puede representar y no se deben reasignar en silencio (decide el dueño de los datos, o se restaura el respaldo). Si no hay: quitar el CHECK, `CREATE TYPE`, `ALTER COLUMN ... TYPE "Sport" USING CASE` inverso, revertir el código y el registro en `_prisma_migrations`.

### 6. Compatibilidad
El único cliente es el frontend propio y no usa `?sport=`. No hace falta una capa de alias: con "guion bajo a espacio" más el diccionario, `FUTBOL_5`, `FUTBOL_7`, `PADEL` y `TENIS` normalizan solos a los valores nuevos, en el cuerpo y en el filtro. Por defecto: aceptarlos por esa vía y documentarlo con una prueba; las respuestas devuelven siempre el valor nuevo.

Filtro nuevo: `?sport=` se normaliza con la misma función; texto válido sin coincidencias responde 200 `[]`; vacío, repetido o con caracteres no permitidos, 400.

Frontend: botones "Todos los Deportes" más los deportes distintos de las canchas cargadas, ordenados con `localeCompare("es", { numeric: true })`; usar `null` en lugar de `"ALL"`; si el elegido desaparece al recargar, volver a "Todos".

### 7. Combobox
- No existe combobox ni listbox reutilizable ni librería de componentes (`frontend/package.json:15-22`). Hay `<select>` nativos, `VentanaDialogo` y el menú de `Navbar.tsx:202`.

| Opción | A favor | En contra |
|---|---|---|
| `<input list>` + `<datalist>` | ~15 líneas, texto libre nativo | El desplegable no usa los tokens de tema; fallos en móviles: sin soporte en Firefox para Android (Mozilla bug 1840724) y regresión en iOS 26 (WebKit 2026); con un valor precargado suele filtrar las sugerencias (conocimiento general, no verificado aquí) |
| Componente propio (patrón WAI-ARIA combobox) | Temas y comportamiento controlados | ~150 a 220 líneas; accesibilidad a verificar a mano |
| `<select>` con "Otro" y campo de texto | Accesible y simple | No es el combobox pedido |

**Recomendado: componente propio** `ComboboxDeporte.tsx`: `role="combobox"` con `aria-expanded`, `aria-controls`, `aria-autocomplete="list"`, `aria-activedescendant`; `listbox` y `option`; flechas, Enter (sin enviar el formulario si elige), Esc, Tab; al abrir muestra todas y filtra al escribir sin tildes; selección con puntero sin perder foco; opciones de 40 px o más; solo tokens `--tema-*`. Sugerencias: Fútbol 5, 7, 8, 9, 11, Pádel y Tenis. Alta con campo vacío y obligatorio (reemplaza el `FUTBOL_5` por defecto).
Sin verificar: móviles reales, lector de pantalla, los cinco temas, lista dentro del modal "Editar Cancha" (posible recorte).

### 8. Estimación (líneas cambiadas, adiciones más borrados)

| Tramo | Contenido | Estimado |
|---|---|---|
| T1 | `deporte.ts` y pruebas unitarias (TDD) | 180 a 300 |
| T2 | migración, esquema, DTO, filtro, semilla, fixtures y pruebas con base | 350 a 700 (riesgo de superar 400) |
| T3 | frontend: tipos, rótulos, botones dinámicos | 130 a 220 |
| T4 | combobox e integración en alta y edición | 250 a 400 |

Total: 900 a 1.600. T2 es atómico (el esquema, el DTO y los fixtures deben cambiar juntos). Entre T2 y T3 los botones del filtro público dejan de coincidir: no integrar en `main` entre ambos. El formulario viejo sigue guardando bien gracias a la normalización de `FUTBOL_5`.

### 9. Riesgos y decisiones
Riesgos: pérdida de datos si se aplica el SQL generado sin editar; el CHECK hace fallar en ejecución (no en `tsc`) los fixtures que no se actualicen; reversa imposible sin intervención si ya hay deportes libres; valores libres con errores de tipeo crean botones extra (se corrigen editando la cancha); `cambiosDeCancha` debe comparar normalizado para no enviar un PATCH inútil.

Decisiones que requieren al usuario: ninguna bloquea la propuesta. Confirmar en ella los valores por defecto: (a) botones del filtro solo con los deportes existentes; (b) diccionario corto de tildes; (c) combobox propio; (d) alta sin deporte preseleccionado. Con `ask-on-risk`, consultar antes de T2 si supera 400 líneas.

Fuera de alcance: superficie (también se muestra cruda, por ejemplo `SINTETICO`), tabla de deportes, sinónimos.
