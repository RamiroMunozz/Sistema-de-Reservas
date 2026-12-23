# Informe de archivo: perfil-usuario (N.º 20)

**Fecha de archivo**: 2026-12-23
**Proyecto**: sistema-de-reservas (rama `desarrollo`, `HEAD` en `1cfc625`)
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-23-perfil-usuario/`

## Resumen

Cada usuario de los tres roles consulta su perfil en `/perfil`, corrige su nombre, apellido y teléfono (obligatorio para todos) y cambia su contraseña con la sesión iniciada, lo que cierra las demás sesiones y conserva la actual. El correo se muestra y no se edita. La barra ofrece "Mi Perfil" en lugar del nombre del usuario y `perfil` es slug reservado. Cambiaron el backend y el frontend, sin migración.

Estado al cierre, según `tasks.md`:

- Todas las casillas marcadas salvo **12.4** (usuario: commit del archivo).
- Al archivar se marcaron 11.6 (commit `1cfc625`) y 12.1 a 12.3.
- No hubo `verify-report`: la verificación fue la fase 10 de `tasks.md` y los guiones G1 a G7. No se afirma una verificación formal de SDD.
- Las menciones "pendiente" de los tramos de `apply-progress.md` son instantáneas anteriores: `tasks.md` las registra hechas.

## Requisitos fusionados

| Dominio | Modificados | Agregados | Antes | Después |
|---|---|---|---|---|
| `autenticacion` | AUT-003, AUT-014, AUT-016, AUT-027 y AUT-031 | AUT-032 a AUT-038 (después de AUT-031) | 31 | 38 |
| `administracion` | ADM-057 | Ninguno | 65 | 65 |
| `negocios` | NEG-003 | Ninguno | 34 | 34 |

Las líneas "Motivo" y "(Previously: ...)" se conservan, como en el resto de las specs vigentes. No se copió la frase propia de la delta de ADM-057 ("El escenario "SUPER_ADMIN" se reemplaza porque...; "Jugador" y "Dueño" se ajustan porque..."): es una indicación de fusión y no parte del requisito. La delta archivada la conserva. Los preámbulos de las deltas tampoco se copiaron.

Fuera de los requisitos no se cambió nada: ningún encabezado, propósito ni observación.

### Puente de formato

`sdd-archive-compose` no acepta el formato del proyecto (`### ID:`, `## AGREGADO`, `## MODIFICADO`) y no se invocó, igual que en los archivos anteriores. Un script de Python fuera del repositorio sustituyó cada bloque modificado por el de la delta e insertó los nuevos. El texto de los requisitos no pasó por el modelo.

### Revisión de las specs

Con el mismo script, comparando las specs escritas con `HEAD` y con las deltas:

- 38, 65 y 34 requisitos, sin IDs duplicados ni faltantes y en orden.
- Los requisitos no modificados (26, 64 y 33) son idénticos a `HEAD`, igual que todo el texto fuera de la sección de requisitos.
- Los 14 bloques fusionados son iguales a la delta, salvo la frase de ADM-057 indicada.
- Finales de línea LF.

### Textos relacionados que no se corrigieron

Ninguno contradice de forma directa un requisito de la delta; quedaron incompletos:

- `canchas`, requisito de `BookingsPage` en `/:slug`: enumera `/login`, `/reserva/:codigo`, `/mis-reservas` y `/admin` como rutas que conservan sus páginas, sin `/registro` ni `/perfil`.
- `autenticacion`, "Propósito": no menciona el perfil ni el cambio de contraseña.
- `autenticacion`, observación 9: dice que "el límite de intentos" cuenta por IP; se refiere al de registro e ingreso (AUT-010), y el de AUT-036 cuenta por usuario.
- `autenticacion`, observación 5: la baja del usuario no surte efecto hasta que vence el token; las tres operaciones del perfil responden 401 en ese caso (AUT-032).
- Las secciones "Evidencia" no tienen referencias para AUT-032 a AUT-038 ni actualizan las de AUT-003 y AUT-014.

En las specs vigentes no queda ninguna mención a que la barra muestre el nombre del usuario ni otra lista de slugs reservados sin `perfil`.

## Commits

| Commit | Contenido | Líneas (sin `openspec/`) |
|---|---|---|
| `047a68d` | Planificación | |
| `b7c0a76` | T1a: consulta del perfil y slug reservado | 271 |
| `7a75a7e` | T1b: edición de nombre, apellido y teléfono | 476 |
| `d85ed34` | T2a: ingreso con contraseña ya cambiada | 518 |
| `572a6ce` | T2b1: servicio de cambio de contraseña | 425 |
| `a063048` | T2b2: pruebas de concurrencia | 285 |
| `f0a39cb` | T2c: ruta `PUT` con límite | 445 |
| `60a568f` | T3a: acceso a la página, solo lectura | 157 |
| `fa18164` | T3b: edición de datos personales | 378 |
| `fecbca2` | T4: formulario de contraseña | 264 |
| `cb514b0` | Botón fijo "Mi Perfil" en la barra | 116 agregadas y 37 quitadas, con `openspec/` |
| `1cfc625` | Documentación | |

T1b, T2a, T2b1 y T2c superan el presupuesto de 400 líneas; el usuario aceptó o commiteó cada tramo con esa medida, según `tasks.md`.

Sin commit al terminar el archivo (lo hace el usuario): las tres specs vigentes, `docs/producto/hoja-de-ruta.md` y la carpeta del cambio movida con `git mv`, con `tasks.md` y este informe.

## Verificación (fase 10, sobre `cb514b0`)

| Comprobación | Resultado |
|---|---|
| `tsc --noEmit` (backend) | Sin errores |
| Suite completa contra `reservas_prueba` | 2483 de 2483 sin omitidas (`unit` 1730 en 66 archivos y `db` 753 en 40); línea de base 2353 |
| Frontend: lint y build | Correctos |
| `verificar:paleta`, `verificar:contraste`, `verificar:temas` | Correctos (39 casos de temas) |
| Alcance de `76f362f` a `cb514b0` | 50 archivos, del cambio; sin diferencias en `backend/prisma`, `package*.json` ni `axios.ts` |
| Supresiones y `any` | Ninguna nueva |
| Guiones G1 a G7 y cierre (Chromium) | Hechos |
| Criterios de éxito de la propuesta | 15 con evidencia (el 15 se completó con 10.1) |
| Escenarios de las delta specs | 106: 104 con evidencia y 2 parciales |
| CI | En verde en `cb514b0` |

La CI de `1cfc625` (solo documentación) no está registrada en los artefactos. El archivo no volvió a correr pruebas, lint ni build.

Escenarios parciales:

- **AUT-027, "Guardado durante una renovación"**: la renovación se simuló; no se observó una renovación real simultánea.
- **NEG-003, "Un negocio ya usa `perfil`"**: es un procedimiento de despliegue; no se provocó un negocio con ese slug.

## Decisiones del usuario

- El correo se muestra y no se edita; se reconsidera en el N.º 22.
- Al cambiar la contraseña se cierran las demás sesiones y la actual sigue abierta.
- Los tres roles tienen perfil, incluido `SUPER_ADMIN`.
- El teléfono es obligatorio para los tres roles y no se puede vaciar.
- Las reservas anteriores muestran los datos actuales del usuario.
- Página `/perfil` y `perfil` como slug reservado.
- Botón de la barra: opción B de tres muestras y, después, texto fijo "Mi Perfil" para todos.

## Desvíos

- **Barra**: el nombre del usuario se reemplazó por el botón "Mi Perfil" a pedido del usuario; se ajustaron ADM-057, AUT-027, AUT-031 y AUT-037, el diseño y la propuesta.
- **Tamaño**: los tramos indicados arriba superan las 400 líneas; T2b2 (285) supera su estimado de 100 a 170.

## Pendientes (no implementados o sin verificar)

1. **Commit del archivo** (12.4).
2. **Sin verificar**: Firefox, lector de pantalla real, teléfono real y gestores de contraseñas con autocompletado real (Chrome sugiere un campo de usuario oculto en el formulario de contraseña; la spec no lo pide).
3. **Límites de intentos en memoria**: se reinician con el proceso y no se comparten entre procesos.
4. **Mensaje genérico en inglés** de Zod si falta un campo en la API (por ejemplo, `passwordNueva`, `firstName` o `lastName`).
5. **Escenarios parciales**: AUT-027 (renovación simulada) y NEG-003 (hay que ejecutar la consulta del slug `perfil` en cada base antes de desplegar; ver `docs/operacion/despliegue.md`).
6. **Reversa** sin probar.
7. **Alta de dueño** con teléfono opcional y sin validar (N.º 21).
8. **Edición del correo** (N.º 22).
9. **Pruebas del frontend** (N.º 23).
10. **Nombre de la cuenta**: ya no se ve en la barra.
11. **Riesgos residuales del diseño**: hasta 15 minutos de acceso con un token ya emitido en una sesión cerrada; sin Web Locks, una renovación de otra pestaña puede reponer el nombre anterior hasta la siguiente; un cierre justo entre leer y escribir podría dejar un `user` sin tokens, sin restaurar la sesión.
12. **`docs/bitacora.md`** queda desactualizada hasta el cierre de sesión.

## Trazabilidad de observaciones de Engram

| Artefacto | Observación |
|---|---|
| `sdd/perfil-usuario/explore` | #316 |
| `sdd/perfil-usuario/proposal` | #317 |
| `sdd/perfil-usuario/spec` | #318 (espejo; vale el archivo) |
| `sdd/perfil-usuario/design` | #319 (espejo; vale el archivo) |
| `sdd/perfil-usuario/tasks` | #320 (espejo desactualizado; vale el archivo) |
| `sdd/perfil-usuario/apply-progress` | #321 (fases 0 a 9) y #322 (cierre), partidas por el límite de 50000 bytes (#323); vale el archivo |
| `sdd/perfil-usuario/verify-report` | No existe |

Se leyeron los archivos de `openspec/` (fuente de verdad); de los espejos solo se vieron las vistas previas de la búsqueda.

## Verificación del movimiento

Copia previa recursiva (`cp -R`) en un directorio temporal, `git mv openspec/changes/perfil-usuario openspec/changes/archive/2026-12-23-perfil-usuario` y `diff -r` de la copia contra el destino: salida vacía, código 0. El origen ya no existe. Archivos: `apply-progress.md`, `design.md`, `exploration.md`, `proposal.md`, `specs/administracion/spec.md`, `specs/autenticacion/spec.md`, `specs/negocios/spec.md` y `tasks.md`, más este informe (aditivo). Después del movimiento solo se modificó `tasks.md` (casillas 11.6 y 12.1 a 12.3).
