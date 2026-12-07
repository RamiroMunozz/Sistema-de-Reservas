# Propuesta: correccion-pruebas-sesion

Cambio posterior a `correccion-pertenencia-invitado` (punto 2 de la bitácora). Base: `desarrollo` en `99ca62d`. Fuente: `exploration.md` de este cambio (2026-12-04).

## Intención

Quedan abiertos pendientes menores que no se pueden explotar hoy, pero que dejan reglas de las specs sin pruebas, sugerencias de revisión sin atender y vulnerabilidades en las herramientas de desarrollo:

- **Sesión.** Cinco sugerencias de la revisión de `correccion-sesion`: un `orderBy` duplicado (`sesion.service.ts:69`), una nota incompleta del orden de bloqueos (`dominio-reservas/SKILL.md:64`), ninguna prueba de una espera que supere `lock_timeout`, el escenario "Contadores separados" de AUT-023 probado con un cuerpo inválido en lugar de un ingreso correcto, y la regla "el 429 del cupo cuenta como intento fallido" sin escenario ni prueba.
- **Pruebas faltantes de cambios anteriores.** El barrido de vencidas con dos negocios (NEG-010), el contenido de la semilla (NEG-012), el slug repetido por INSERT directo (NEG-004), las métricas con `COMPLETED` (ADM-005, ADM-006), el cambio de `depositPercent` sin efecto en reservas previas (PAG-022), la reserva no creada en anticipacion S5 y la cancha inactiva fuera del listado público (CAN-001). Además, varias pruebas citan requisitos NEG con números desfasados.
- **Página del invitado (R3-001).** Cada regreso a la pestaña visible dispara una consulta sin separación mínima y el intervalo no se reinicia. Cambiar de pestaña muchas veces puede agotar el cupo de la consulta (120 cada 15 minutos por IP, RES-030); con la vista ya cargada, la confirmación del pago deja de actualizarse sin mostrar error.
- **Specs.** NEG-002 y NEG-003 dicen que el error indica el campo `slug`, pero el código responde `negocio.slug`. La observación 4 de `reservas` y las observaciones 2 y 3 de `pagos` describen transiciones que ya no son ciertas.
- **Dependencias de desarrollo.** `npm audit` informa vulnerabilidades solo de desarrollo (Vitest, `cross-spawn` y otras); la de `cross-spawn` afecta a Windows, que es el equipo de desarrollo.

Por qué ahora: es el paso 2 de la bitácora y el último cambio de correcciones antes de Mercado Pago. Conviene tener cubiertas las reglas vigentes antes de tocar más código.

Éxito: cada regla citada tiene una prueba que la observa, las specs describen lo que hace el sistema, la página del invitado no puede consultar más de una vez cada 10 segundos y `npm audit` queda sin las vulnerabilidades corregibles sin `--force`.

## Alcance

### Dentro del alcance

- **T1. Sesión.**
  - Borrar el `orderBy` duplicado de `sesion.service.ts:69` (refactor cubierto por las pruebas existentes de `limiteSesiones` y AUT-030).
  - Completar la nota de orden de bloqueos en `.claude/skills/dominio-reservas/SKILL.md`: el ingreso y el borrado de usuario toman varias sesiones, y los dos bloquean antes al usuario.
  - Prueba `db` de una espera que supera `lock_timeout` en `crearSesion` y en `rotar`: con la fila retenida más de 5 s, la operación se rechaza (55P03) sin efectos, y tiene éxito cuando se suelta la fila. Se caracteriza el comportamiento actual; la respuesta HTTP no cambia (decisión 7).
  - Prueba del escenario "Contadores separados" de AUT-023 con un ingreso con credenciales correctas que responde 200.
  - Escenario nuevo en AUT-023 y su prueba: 30 respuestas 429 del cupo por sesión cuentan como intentos fallidos y la siguiente la corta el limitador por IP.
- **T2. Pruebas faltantes** (decisión 2).
  - Barrido de vencidas con dos negocios: dos `PENDING` vencidas, una en cada negocio, pasan a `EXPIRED`.
  - Contenido de la semilla: una prueba nueva observa la base ya sembrada; la semilla nunca se ejecuta dentro de la suite (decisión 4).
  - INSERT directo con slug repetido rechazado por la base (`$executeRaw`).
  - Métricas: una reserva `COMPLETED` no suma a la recaudación ni a las confirmadas.
  - Cambiar `depositPercent` no altera la seña de reservas ya creadas.
  - anticipacion S5: la prueba asevera que no se llama a `crearReserva`.
  - Una cancha inactiva de un negocio activo no aparece en el listado público.
  - Corregir todos los rótulos NEG desfasados de las pruebas del backend, uno por uno contra `openspec/specs/negocios/spec.md` (decisión 3).
  - Aclarar en NEG-002 y NEG-003 que el campo del error es `negocio.slug` (decisión 5).
- **T3. Página del invitado (R3-001).** Separación mínima de 10 s entre consultas, aplicada tanto al regreso a la pestaña visible como al intervalo, con un `useRef` del momento de la última consulta (enfoque A, decisión 1). Ajuste de RES-034.
- **T4. Dependencias de desarrollo.** `npm audit fix` sin `--force` en `backend/` y `frontend/`, en un commit aparte. Se espera que solo cambien los `package-lock.json`.
- **Al archivar.** Marcar resueltas la observación 4 de `reservas` y las observaciones 2 y 3 de `pagos` (decisión 6). Es una edición documental, sin delta.

### Fuera del alcance

- Todas las correcciones de Mercado Pago (carrera entre `desconectar` y el callback, tope de `state`, webhook con 502, pagos de la cuenta anterior y rotación de la clave). Son el próximo cambio.
- Cambiar la respuesta ante una espera que supera `lock_timeout` (hoy, presumiblemente, un error no traducido). Solo se caracteriza.
- Limpiar el resto de las observaciones y la sección Evidencia de `pagos`, que no se verificaron.
- Ejecutar la semilla dentro de la suite.
- `npm audit fix --force` o cambios de versión mayor; cualquier vulnerabilidad que solo se corrija así queda informada y pendiente.
- Pruebas automáticas del frontend (cambio `calidad-ci`).
- `registro-jugadores`, `edicion-canchas` y `politica-cobro`.
- Migraciones de base de datos: no hay ninguna prevista.
- Cualquier archivo `.env*`: no se lee, no se edita ni se compara.

## Decisiones confirmadas

El usuario confirmó las siete recomendaciones de la exploración el 2026-12-04.

| N.º | Decisión | Resolución | Tramo |
|---|---|---|---|
| 1 | R3-001 | Corregir con separación mínima de 10 s en visibilidad e intervalo (enfoque A) | T3 |
| 2 | Pendientes viejos (W3, W5, S6, anticipacion S5, CAN-001) | Incluirlos | T2 |
| 3 | Numeración NEG | Corregir todas las citas desfasadas de las pruebas del backend | T2 |
| 4 | Prueba de la semilla | Observar la base sembrada; nunca ejecutar la semilla en la suite | T2 |
| 5 | Campo del error de slug | Aclarar NEG-002 y NEG-003: el campo es `negocio.slug` | T2 |
| 6 | Observaciones obsoletas | Solo las de transiciones: observación 4 de `reservas` y 2 y 3 de `pagos` | Archivo |
| 7 | Espera mayor a `lock_timeout` | Caracterizar con una prueba, sin cambiar la respuesta | T1 |

## Capacidades

### Capacidades nuevas

Ninguna.

### Capacidades modificadas

| Dominio | Requisito | Qué cambia | Tramo |
|---|---|---|---|
| `autenticacion` | AUT-023 | Escenario nuevo: los 429 del cupo por sesión cuentan como intentos fallidos del limitador por IP | T1 |
| `negocios` | NEG-002, NEG-003 | El error de un slug inválido o reservado indica el campo `negocio.slug` | T2 |
| `reservas` | RES-034 | Separación mínima de 10 s entre consultas, también al volver a la pestaña visible; escenario "La pestaña vuelve a estar visible" ajustado | T3 |

Las demás pruebas de T1 y T2 observan reglas ya escritas y no cambian specs. Las observaciones obsoletas se editan a mano al archivar, sin delta. La fase de specs confirma el texto exacto de cada delta.

## Enfoque

- **Un tramo por commit, en el orden T1, T2, T3, T4.** Cada tramo tiene sus pruebas, su delta (si corresponde), su commit y su revisión propios en `desarrollo`, sin PR. Los commits los hace el usuario.
- **TDD estricto en el backend, con una salvedad honesta.** Casi todo el cambio es caracterización de comportamiento que ya existe: esas pruebas pasan en verde desde el primer intento y no se puede declarar RED. Para cada una se registra "caracterización, sin RED" y, cuando sea práctico, se comprueba que la prueba detecta una falla (por ejemplo, alterando a mano la aserción o el dato y volviendo atrás). El borrado del `orderBy` es un refactor cubierto por pruebas existentes. Los cambios de specs y de documentación no llevan prueba.
- **Pruebas `db` solo contra `reservas_prueba`** (puerto 5434), nunca contra la `DATABASE_URL` de `backend/.env`. La prueba de la semilla supone la base sembrada antes de la corrida y se agrega a `ARCHIVOS_CON_BASE`. La prueba del barrido debe tolerar otras `PENDING` vencidas de la base descartable: asevera sobre sus propias reservas, no sobre totales.
- **Prueba de `lock_timeout`:** una transacción retenedora con `timeout` mayor a 5 s bloquea la fila (usuario `FOR NO KEY UPDATE`, sesión `FOR UPDATE`) y la prueba tiene un plazo propio de unos 20 s. Se asevera el rechazo, la ausencia de efectos y el éxito al soltar.
- **R3-001 sin pruebas automáticas.** Se verifica con `npm run lint`, `npm run build` y una prueba en el navegador (cambios rápidos de pestaña sin consultas a menos de 10 s; el intervalo sigue consultando). Sin `setState` síncrono en el cuerpo de un `useEffect`.
- **T4 en un commit aparte**, al final o antes de T1 si se prioriza la seguridad (en ese caso T1 y T2 se verifican con el Vitest nuevo). Después de `npm audit fix` se revisa `git status`, porque el `postinstall` del backend ejecuta `prisma skills sync`.
- **Reglas del proyecto:** cero `any`, controladores delgados, UTC estricto y todo en español.

## Áreas afectadas

`B/` es `backend/src`, `F/` es `frontend/src` y `T/` es `backend/tests`.

| Área | Impacto | Tramo |
|---|---|---|
| `B/modules/auth/sesion.service.ts` | Modificado (se borra una línea) | T1 |
| `.claude/skills/dominio-reservas/SKILL.md` | Modificado (nota de bloqueos) | T1 |
| `T/concurrenciaRenovacionSesion.test.ts` (o un archivo `db` nuevo) | Modificado o nuevo | T1 |
| `T/rutasSesion.test.ts` | Modificado | T1 |
| `T/aislamientoReservasPagos.test.ts`, `T/aislamientoAdmin.test.ts`, `T/migracionNegocios.test.ts`, `T/negociosPorSlug.test.ts`, `T/metricasAdmin.test.ts`, `T/reservaInvitadoCrear.test.ts` | Modificado | T2 |
| Archivo nuevo de prueba de la semilla y la lista `ARCHIVOS_CON_BASE` | Nuevo y modificado | T2 |
| `T/altaNegocio.test.ts`, `T/cancelacionBajoBloqueo.test.ts`, `T/validacionReservas.test.ts` (solo rótulos) | Modificado | T2 |
| `F/pages/ReservaInvitadoPage.tsx` | Modificado | T3 |
| `backend/package-lock.json`, `frontend/package-lock.json` | Modificado (generado) | T4 |
| `openspec/changes/correccion-pruebas-sesion/specs/{autenticacion,negocios,reservas}/spec.md` | Nuevo (delta) | T1 a T3 |
| `openspec/specs/reservas/spec.md`, `openspec/specs/pagos/spec.md` (observaciones) | Modificado al archivar | Archivo |

## Pronóstico y entrega

| Tramo | Exploración | Presupuesto (código, pruebas y delta) |
|---|---|---|
| T1 | 80-130 | 110-190 |
| T2 | 135-240 más el delta NEG | 200-360 |
| T3 | 15-30 más el delta RES-034 | 30-70 |
| T4 | autoradas cerca de 0 | lock generado, sin estimar |
| Total autorado | 230-400 | 340-620 |

- Se presupuesta de más porque las estimaciones previas se quedaron cortas (U1 pesó 387 frente a 260-330).
- **T2 es el tramo con riesgo de pasar las 400 líneas.** Si el apply lo acerca a ese límite, se corta en T2a (pruebas `db`: barrido, semilla, slug repetido, `depositPercent` y cancha inactiva) y T2b (pruebas `unit` y texto: métricas con `COMPLETED`, anticipacion S5, rótulos NEG y delta NEG-002/003), cada uno con su commit y su revisión.
- T1 puede crecer si la prueba de `lock_timeout` necesita andamiaje propio para dos operaciones; si pasa de unas 250 líneas, se separa esa prueba en su propio commit.
- T4 es un diff generado: no cuenta para el presupuesto autorado, pero se revisa aparte y se aclara en el commit.
- Estrategia `ask-on-risk`, `stacked-to-main` como commits secuenciales en `desarrollo`, sin PR. Revisar cada tramo por separado también evita el límite del revisor nativo (unas 2.100 líneas por rango).

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Sin RED en casi todo el cambio, bajo TDD estricto | Alta | Registrar cada prueba como caracterización y, cuando sea práctico, comprobar a mano que falla ante un dato alterado |
| La prueba de `lock_timeout` tarda más de 5 s por caso y puede ser sensible a la carga | Media | Plazo propio de unos 20 s, una sola espera por operación y aserciones sobre el código de error, no sobre tiempos exactos |
| La caracterización de `lock_timeout` fija un error no traducido como comportamiento esperado | Media | La prueba asevera el rechazo y la ausencia de efectos, no el código HTTP; cambiar la respuesta queda para un cambio futuro |
| La prueba de la semilla falla si la base descartable no está sembrada | Media | Documentar el requisito en la prueba y en la verificación; el mensaje de falla indica sembrar la base |
| El barrido es global y afecta cualquier `PENDING` vencida de la base descartable | Media | Aseverar solo sobre las reservas creadas por la prueba |
| T2 supera las 400 líneas | Media | Corte previsto en T2a y T2b |
| R3-001 solo se verifica a mano | Alta | Prueba guiada en el navegador antes del commit |
| `npm audit fix` cambia algo más que los lock (por ejemplo, por el `postinstall` de Prisma) | Baja | Revisar `git status` y descartar lo que no sea lock antes del commit |
| Las CVE de la exploración no se confirmaron en la fuente oficial | Media | El commit se apoya en la salida de `npm audit` al momento del apply, no en esas cifras |
| El clasificador de permisos bloquea las pruebas `db` de los agentes | Media | El usuario las corre con `!`, solo contra `reservas_prueba` |
| Al fusionar las specs puede hacer falta de nuevo el puente de formato de `sdd-archive-compose` | Baja | Revisar la fusión en el archivo |

## Plan de reversa

- No hay migración: revertir un tramo no toca la base de datos.
- Cada tramo es un commit propio en `desarrollo`. Se revierte con `git revert <commit>` del tramo, en orden inverso si hay más de uno.
- T4 se revierte solo con su commit, lo que restaura los `package-lock.json` anteriores; después se ejecuta `npm ci` en la carpeta afectada.
- T3 se revierte sin efecto en el backend: la página vuelve al sondeo anterior.
- Las delta specs viven en la carpeta del cambio hasta el archivo. Si se revierte antes de archivar, las specs vigentes no cambian.
- Nada llega a `main` sin verificación completa al cerrar el día. Si un tramo falla, `main` queda en el estado anterior.

## Dependencias

- La base descartable `reservas_prueba` (puerto 5434), con migraciones y semilla cargadas antes de la corrida, para las pruebas `db`.
- El backend y el frontend levantados para la prueba en el navegador de T3.
- Acceso al registro de npm para T4.
- Ninguna dependencia nueva de producción.

## Criterios de éxito

- [ ] `sesion.service.ts` ya no tiene el `orderBy` duplicado y las pruebas de AUT-030 siguen en verde.
- [ ] La nota de bloqueos de `dominio-reservas/SKILL.md` describe el ingreso y el borrado de usuario.
- [ ] Una prueba `db` observa que `crearSesion` y `rotar` se rechazan sin efectos cuando la espera supera `lock_timeout`, y que tienen éxito al soltar la fila.
- [ ] "Contadores separados" de AUT-023 se prueba con un ingreso correcto que responde 200.
- [ ] AUT-023 tiene un escenario y una prueba del 429 del cupo contado por el limitador por IP.
- [ ] Hay pruebas del barrido con dos negocios, del contenido de la semilla, del slug repetido por INSERT directo, de las métricas con `COMPLETED`, del cambio de `depositPercent` y de la cancha inactiva fuera del listado; anticipacion S5 asevera que no se crea la reserva.
- [ ] Ninguna prueba del backend cita un requisito NEG con un número que no corresponde.
- [ ] NEG-002 y NEG-003 indican el campo `negocio.slug`.
- [ ] La página del invitado no consulta más de una vez cada 10 segundos, ni al volver a la pestaña ni por el intervalo, y RES-034 lo describe.
- [ ] `npm audit` no informa vulnerabilidades corregibles sin `--force`, `npm audit --omit=dev` sigue en 0 y solo cambiaron los `package-lock.json`.
- [ ] Al archivar, la observación 4 de `reservas` y las observaciones 2 y 3 de `pagos` quedan marcadas como resueltas.
- [ ] En cada tramo: `npm run test:unit` y `npx tsc --noEmit` sin errores en el backend, y `npm run lint` y `npm run build` correctos en el frontend.
- [ ] Antes de archivar: `npm test` completo contra `reservas_prueba` y CI en verde.
- [ ] Cada tramo autorado tiene menos de 400 líneas y su propia revisión.
