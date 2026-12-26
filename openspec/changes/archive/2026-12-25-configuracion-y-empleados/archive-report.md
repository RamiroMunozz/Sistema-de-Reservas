# Informe de archivo: configuracion-y-empleados (N.º 21)

**Fecha de archivo**: 2026-12-25
**Proyecto**: sistema-de-reservas (rama `desarrollo`, `HEAD` en `4183bda`)
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-25-configuracion-y-empleados/`

## Resumen

Un dueño crea, lista, edita, desactiva, reactiva y elimina las cuentas de sus empleados, y asigna a cada una seis accesos (cobrar, bloquear turnos, ver todas las reservas, administrar canchas y horarios, ver estadísticas y recaudación, reembolsar pagos). El empleado tiene el rol `EMPLEADO`, opera el panel según sus accesos y pierde el acceso en el momento en que se desactiva o se elimina su cuenta. La pestaña "Configuración" reúne las secciones del dueño, incluida "Empleados". El cambio tocó backend, base de datos y frontend, con tres migraciones y dos reversas.

Estado al cierre, según `tasks.md`:

- 230 de 232 casillas marcadas.
- Sin marcar, a propósito: **10c.4** (usuario: ingreso del dueño en la base de desarrollo, ya migrada) y **14.4** (usuario: commit de este archivo).
- Marcadas en esta fase: 13.7 (commit `4183bda`) y 14.1 a 14.3.

Verificación: no hubo `verify-report` en `openspec/`. Existe una observación de Engram (#349) que registra 0 críticos, 3 advertencias y 7 sugerencias sobre `5c078cd`; las tres advertencias eran la reversa sin código anterior en ejecución, la cobertura visual incompleta y la gestión de canchas y el reembolso por un empleado. Se resolvieron en la fase 12, salvo el reembolso real, Firefox, lector de pantalla y teléfono real. La verificación de referencia es la fase 12 de `apply-progress.md` (sobre `5c078cd`) y los guiones G0 a G10, según lo registrado en cada tramo.

## Requisitos fusionados

| Dominio | Modificados | Agregados | Antes | Después |
|---|---|---|---|---|
| `autenticacion` | AUT-004, AUT-005, AUT-006, AUT-008, AUT-009, AUT-012, AUT-014, AUT-015, AUT-016, AUT-017, AUT-032 y AUT-033 | AUT-039 a AUT-042 | 38 | 42 |
| `negocios` | NEG-009, NEG-029 y NEG-032 | NEG-035 a NEG-040 | 34 | 40 |
| `administracion` | ADM-001, ADM-002, ADM-008, ADM-009, ADM-010, ADM-016, ADM-017, ADM-018, ADM-019, ADM-020, ADM-021, ADM-022, ADM-024, ADM-026, ADM-035, ADM-036, ADM-039, ADM-045, ADM-052, ADM-054, ADM-055, ADM-057, ADM-059 y ADM-062 | ADM-066 a ADM-068 | 65 | 68 |
| `reservas` | RES-013, RES-014, RES-016, RES-017 y RES-041 a RES-045 | RES-049 | 48 | 49 |
| `canchas` | CAN-011 y CAN-016 | Ninguno | 23 | 23 |
| `pagos` | Ninguno (no tiene delta) | Ninguno | 32 | 32 |

Escenarios de las cinco delta specs: 539 (145 con título nuevo, 102 con texto cambiado y 292 iguales), según #349.

### Puente de formato

`gentle-ai sdd-archive-compose` no se invocó. El encargo del orquestador indicó que no acepta el formato del proyecto (`### ID:`, `## AGREGADO`, `## MODIFICADO`); esa negativa no se comprobó en esta sesión. La fusión la hizo un script de Python fuera del repositorio (en el directorio temporal de la sesión): cada bloque modificado se sustituyó por el de la delta, y los agregados se insertaron literales antes de `## Fuera de alcance`, en orden de ID. El texto de los requisitos no pasó por el modelo. Esto se aparta de la composición nativa que pide el skill `sdd-archive` y queda registrado como desvío.

### Comprobación del script

Antes de escribir, el script verificó, y la misma comprobación se repitió después contra una copia de las specs previa a la fusión (igual a `HEAD`):

- Conteos: 42, 40, 68, 49 y 23; sin IDs repetidos; `pagos` byte a byte igual.
- Requisitos no tocados idénticos: 26 de `autenticacion`, 31 de `negocios`, 41 de `administracion`, 39 de `reservas` y 21 de `canchas`.
- Cada bloque modificado y cada agregado es igual al de su delta, sin la línea de encabezado de sección.
- El texto fuera de los requisitos (encabezados, "Indicaciones para el archivo" heredadas de `reservas`, "Fuera de alcance", "Observaciones" y "Evidencia") quedó como estaba antes de los cambios manuales listados abajo.
- Finales de línea LF, sin BOM, como antes.

## Cambios fuera de los requisitos

| Archivo | Cambios |
|---|---|
| `autenticacion/spec.md` | "Propósito": roles corregidos (`JUGADOR`, `DUENO`, `EMPLEADO` y `SUPER_ADMIN`) y una mención del empleado y sus accesos. Observación 5: aclara que el `EMPLEADO` se confirma en la base en cada pedido (AUT-039) y que la limitación sigue para los demás roles. Observación 12 nueva: "los tres roles" de AUT-034 rige también para un empleado. Evidencia: 16 entradas nuevas. |
| `negocios/spec.md` | "Propósito": mención de los empleados, sus accesos y NEG-035 a NEG-040. "Fuera de alcance": aplicada la indicación de fusión; `panel-super-admin` pasa a N.º 22. Evidencia: 9 entradas nuevas y `calidad-ci` pasa a N.º 24. |
| `administracion/spec.md` | "Propósito": mención de ADM-066 a ADM-068 y de los accesos (ADM-067). "Fuera de alcance": se quita "empleados" de la gestión de usuarios y la sección vive en "Configuración". Observación 42 nueva: equivalencia para el empleado con los requisitos que nombran al dueño (adaptada). Evidencia: 27 entradas nuevas; `calidad-ci` pasa a N.º 24 en tres menciones. |
| `reservas/spec.md` | "Propósito": mención del personal, sus permisos y RES-049. Observación 24 nueva: equivalencia para el empleado (adaptada). Evidencia: 10 entradas nuevas; `calidad-ci` pasa a N.º 24 en dos menciones. |
| `canchas/spec.md` | "Propósito": mención del empleado con `ADMINISTRAR_CANCHAS`. Observación 18 nueva: equivalencia para el empleado (adaptada). Evidencia: 2 entradas nuevas. |
| `pagos/spec.md` | Sin cambios. |

Las entradas de Evidencia son `archivo:línea` cuando el ancla se halló, y solo archivo cuando el requisito se prueba en un archivo de pruebas. Todas las rutas se comprobaron por existencia antes de escribirlas. Los guiones se citan como referencias a `tasks.md`.

## Hoja de ruta y tareas

- `docs/producto/hoja-de-ruta.md`: N.º 21 pasa a `hecho`, con la ruta del archivo. La fila 2b de la tabla de requisitos (N.º 23, `recuperacion-contrasena`) dice "AUT-043 en adelante"; se comprobó y no se cambió.
- `tasks.md`: marcadas 13.7 y 14.1 a 14.3; sin marcar 10c.4 y 14.4.
- `apply-progress.md`: encabezado de estado actualizado (230 de 232, fases 12 a 14 terminadas, pendientes 10c.4 y 14.4).

## Commits

| Commit | Contenido | Líneas medidas (sin `openspec/`) |
|---|---|---|
| `1ed9757` | Planificación y reorden de la hoja de ruta | Documentación |
| `71e1ca1` | Diseño aprobado de "Configuración" | Documentación |
| `8dacfd4` | Bitácora (cierre de sesión) | Documentación |
| `17d1e01` | T1: rol de empleado y cuenta activa | 452 |
| `59383d0` | T2a: permisos por ruta | 356 |
| `450fe2b` | T2b: operación del empleado con base | 614 |
| `a32e0d5` | T3a: alta y listado de empleados | 481 |
| `6449101` | T3b1: rechazo del empleado desactivado | 515 |
| `69db6b1` | T3b2: desactivar y reactivar con cierre de sesiones | 603 |
| `4860c1a` | T4a: seña en la política de cobro | 358 |
| `f426186` | T4b: pestaña "Configuración" | 403 |
| `8465554` | T4c: pie común y secciones existentes | 514 |
| `cd2ee33` | T4d: tema con vista previa | 189 |
| `e6c5f56` | T5a: teléfono de las cargas del personal | 440 |
| `b6bafb9` | Documentación de la ampliación (propuesta, diseño, deltas y tareas) | Documentación |
| `4ab2e6e` | T5b1: accesos y marca de cuenta eliminada | 400 |
| `0d5bd56` | T5b2: acceso por ruta al empleado | 643 |
| `2d079ca` | T5c1: alta, listado y perfil con accesos | 342 |
| `337e8ea` | T5c2: edición de la cuenta | 910 |
| `289a71d` | Bitácora (cierre de sesión) | Documentación |
| `46fd8dd` | Arreglo aparte: pedidos ilegibles sin contenido en el registro | 97 (según el registro de sesión) |
| `e2a081b` | T5c3: eliminación de la cuenta | 803 |
| `132bcd0` | T5d1: reconocer la cuenta de empleado | 102 |
| `31c68b1` | T5d2: panel según los accesos | 521 |
| `baa46c9` | T6a: gestionar empleados desde "Configuración" | 643 |
| `5c078cd` | T6b: editar y eliminar empleados | 290 |
| `4183bda` | Documentación (fase 13) | Documentación |
| `9c0db1c`, `4f94d9b`, `5f42d2a` | Bitácora (cierres de sesión) | Documentación |

Todos están en `desarrollo`. Este archivo no tiene commit: lo hace el usuario (14.4). `main` no se integró en este archivo; la integración queda para el cierre de sesión, a decisión del usuario.

## Verificación

Resultados de la fase 12 (sobre `5c078cd`, con la semilla recargada):

| Comprobación | Resultado |
|---|---|
| `tsc --noEmit` (backend) | Sin errores |
| `test:unit` | 2090 de 2090 en 69 archivos, con una base inalcanzable |
| `test:db` | 962 de 962 en 50 archivos, sin omitidas (línea de base: 753) |
| `lint`, `build` (sin `VITE_API_URL`) y los tres `verificar` | Correctos |
| CI | En verde en `5c078cd` |

Criterios de éxito de la propuesta: 15 de 15 cumplen, con su evidencia en la fase 12 de `apply-progress.md`. En la primera pasada (#349) los criterios 4 (reversa) y 15 (anchos y temas) estaban en parte; se completaron con el ensayo de la reversa completa con el código anterior y la medición de las secciones de "Configuración" y del panel del empleado. La reversa parcial no se ensayó (12.5).

Escenarios: 539 en las cinco delta specs. Los nuevos y los cambiados se contrastaron por requisito con pruebas, guiones o código. Los iguales (292) no se revisaron uno por uno.

Revisiones de `revisor-multitenant` (4.7, 7.11, 10.14, 10d.10 y 10g.10), registradas en `apply-progress.md`: el hallazgo de 10d.10 (inventario de la matriz de permisos) se corrigió en 10e.5b, y la revisión de T5c1 a T5c3 (10g.10) no tuvo hallazgos críticos, altos ni medios. Revisión de Gentle AI: no se lanzó en el trabajo SDD, según la regla del usuario.

## Decisiones del usuario

- Roles en pantalla: "Súper admin" (`DUENO`), "Admin" (`EMPLEADO`) y "Cliente" (`JUGADOR`). La plataforma (`SUPER_ADMIN`) tiene una cuenta aparte.
- El empleado ve la grilla del día (cargar, cancelar y marcar jugado), con importes y cobros; las demás pantallas dependen de sus accesos. "Configuración" es solo del dueño.
- Seis accesos a elegir al crear o editar; al crear, cuatro vienen marcados (cobrar, bloquear turnos, ver todas las reservas y administrar canchas) y dos no (ver estadísticas y reembolsar). Marcar "Reembolsar" marca "Ver todas las reservas"; desmarcar "Ver todas las reservas" desmarca "Reembolsar".
- El dueño edita la cuenta completa (datos, correo, contraseña y accesos) y puede desactivarla, reactivarla o eliminarla.
- Informado y no objetado: eliminar conserva las reservas y los bloqueos con el nombre de quien los cargó y libera el correo; una contraseña puesta por el dueño cierra las sesiones del empleado, pero un token ya emitido dura hasta 15 minutos; un acceso sumado se ve al recargar.
- Autorización expresa para migrar la base de desarrollo (2.1 y 10c.1).
- Aceptó los tramos que superaban 400 líneas (ver Desvíos) y pidió cerrar T5c3 y detenerse antes de su cierre; el cierre lo hizo el orquestador.

## Desvíos

- **Tamaño**: T1 (452), T2b (614), T3a (481), T3b1 (515), T3b2 (603), T4c (514), T5b2 (643), T5c2 (910), T5c3 (803), T5d2 (521) y T6a (643) superan 400 líneas; el usuario los aceptó en su commit. T5b1 (400) está en el límite.
- **T5c3**: el agente de `sdd-apply` se interrumpió antes del cierre. El RED de 10g.1 no quedó registrado y no se declara. Las mutaciones de 10g.7 muestran que las pruebas detectan la falta de cada comportamiento. El orquestador leyó el diff contra D35 a D37 y NEG-040, cerró los tramos 10g.8 a 10g.11 y no corrigió código.
- **Reversa**: la reversa completa se ensayó con el código de `8dacfd4`; la parcial (con el código anterior, sin volver a la base) no se ensayó.
- **Fase 12, 12.2**: 97 archivos fuera de `openspec/` (8596 líneas agregadas y 825 borradas, más de la mitad en pruebas). Desvío: `errorHandler.ts` y `cuerpoInvalido.test.ts`, el arreglo aparte de `46fd8dd`.
- **Deriva conocida**: el valor `EMPLEADO` del enum, registrada en la fase 12 y documentada en `docs/operacion/despliegue.md` (13.6).
- **Fusión**: una segunda ejecución del script, sin escritura, se detuvo con la aserción "AGREGADO ya existe" y no escribió nada.
- **Casillas y encabezado (conflicto de reglas)**: el skill `sdd-archive` pide no reparar casillas ni reescribir informes históricos durante el archivo. Por encargo del orquestador se marcaron 13.7 y 14.1 a 14.3 en `tasks.md`, y se actualizó el encabezado de `apply-progress.md`. Si se prefiere la regla del skill, basta revertir esas casillas y ese encabezado.
- **Diff de las specs fusionadas**: no hubo `diff -r` de las specs, porque la fusión no es una copia. Sus comprobaciones son las del script (arriba).

## Pendientes

1. **10c.4** (usuario): comprobar el ingreso de un dueño y la consulta del negocio en la base de desarrollo, y que los empleados existentes tienen los cuatro permisos operativos. Sin tokens ni contraseñas en el registro.
2. **14.4** (usuario): commit de este archivo, `docs(openspec): archivar configuracion-y-empleados y fusionar sus specs`.
3. **12.5, sin verificar**:
   - Firefox, lector de pantalla y teléfono real.
   - Mercado Pago real: conexión, desconexión y reembolso hechos por el dueño o por un empleado.
   - La reversa parcial con el código anterior.
   - Carreras de la eliminación con la renovación, el cambio de contraseña propio, el cambio de estado y un alta con el correo liberado: sin prueba propia.
4. **Verify-report (#349)**: sus recorridos de navegador se hicieron después, en la fase 12: gestión de una cancha por un empleado, y reserva y cancelación del cliente y del invitado con pago en el lugar. Quedan el pago en línea y el reembolso por un empleado, que necesitan Mercado Pago conectado (punto 3).
5. **Severidad baja de la fase 12**:
   - `cambioContrasena.service.ts:31`: si la cuenta se elimina entre la autenticación y la lectura previa, responde 400 por contraseña incorrecta y no 401. La contraseña no cambia.
   - "Ingresá" en los avisos del teléfono y de `PorcentajeSena.tsx`: voseo anterior al cambio, compartido con el registro, el perfil y la reserva de invitado. Aceptado en G6.
   - Según la fase 12, `CLAUDE.md`, el ADR 0002 y `openspec/config.yaml` todavía dan por pendiente el Mercado Pago por negocio, y `vision-general.md` describe pasos antiguos del webhook. Es anterior a este cambio: la tarea 13.3 actualizó solo los roles de esos documentos.
6. **T5c3, pendientes de severidad baja** (sin corregir):
   - `GET /perfil`: un pedido autenticado justo antes de la eliminación puede devolver a la propia cuenta su correo interno.
   - Cambio de contraseña propio: si la eliminación confirma antes de la lectura previa, responde 400 y no el 401 de D36. No escribe.
   - Carreras de D36 sin prueba propia: renovación, cambio de contraseña propio, cambio de estado y alta con el correo liberado, contra la eliminación.
   - CI con PostgreSQL 15: en verde en `5c078cd`; navegador cubierto después por G10 y los guiones de T5d2 y T6a.
7. **Preexistente (T3b2)**: `errorHandler.ts` registra el error completo de los demás 500 (los pedidos ilegibles ya no, por `46fd8dd`). Falta comprobar que un error de Prisma no lleve datos personales.
8. **Frontend, en general**: Firefox, lector de pantalla y teléfono real en T5d1, T5d2, T6a y T6b.
9. **Pruebas del frontend**: el cambio no agregó pruebas automáticas del frontend; quedan para `calidad-ci` (N.º 24).
10. **Riesgos aceptados por el usuario**: hasta 15 minutos de acceso con un token emitido antes de una desactivación o eliminación; la contraseña del empleado puesta por el dueño cierra sus sesiones, pero no la de un token ya emitido.
11. **Integración**: `main` sigue sin el cambio. La integración con `main` queda para el cierre de sesión, a decisión del usuario.

## Trazabilidad de observaciones de Engram

Los IDs se localizaron con búsqueda en Engram. Solo #349 se leyó completo con `mem_get_observation`; el resto se identificó por la vista previa de la búsqueda, y el contenido canónico de cada artefacto es el archivo de `openspec/`.

| Artefacto | Observación |
|---|---|
| `sdd/configuracion-y-empleados/explore` | #328 |
| `sdd/configuracion-y-empleados/proposal` | #329 |
| `sdd/configuracion-y-empleados/spec` | #331 (resumen; vale el archivo) |
| `sdd/configuracion-y-empleados/design` | #332 (resumen; vale el archivo) |
| `sdd/configuracion-y-empleados/tasks` | #333 (copia condensada; vale el archivo) |
| `sdd/configuracion-y-empleados/apply-progress` | #337 (copia de 2026-12-24, parcial; vale el archivo) |
| Decisiones | #327, #330 y #335 (diseño visual aprobado) |
| Planificación | #334 |
| Tramos de código | T5d1 #341, T5d2 #342, T6a #344, T6b #346, cierre de T5c3 #340 |
| Verificaciones de tramos | T5d2 #343, T6a #345, T6b #347 |
| Documentación | #348 |
| Verificación final | #350 |
| `sdd/configuracion-y-empleados/verify-report` | #349 |
| Resúmenes de sesión | #336, #338 y #339 |

Los tramos T1 a T5c2 tienen su evidencia en `apply-progress.md`, que es la fuente de verdad; no se localizó una observación de Engram por cada uno.

## Verificación del movimiento

Copia previa recursiva (`cp -R`) de la carpeta del cambio en el directorio temporal de la sesión, `git mv openspec/changes/configuracion-y-empleados openspec/changes/archive/2026-12-25-configuracion-y-empleados` y `diff -r` de la copia contra el destino. La salida fue vacía. Después del movimiento solo se corrigieron este informe y la nota de 14.4 en `tasks.md`. El orquestador repitió la comparación de la fusión con un script propio: sin diferencias.
