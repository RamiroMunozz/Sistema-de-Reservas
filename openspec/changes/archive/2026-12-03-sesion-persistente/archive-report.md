# Informe de archivo: sesion-persistente

- **Fecha de cierre**: 2026-12-03
- **Cambio**: `sesion-persistente` (proyecto `sistema-de-reservas`)
- **Modo de artefactos**: hybrid (archivos en `openspec/` y observaciones en Engram)
- **Carpeta archivada**: `openspec/changes/archive/2026-12-03-sesion-persistente/`
- **Spec vigente sincronizada**: `openspec/specs/autenticacion/spec.md`

## Estado al cierre

Fuentes, en orden de rango (ver la sección Final-State Authority de la fase de archivo):

1. **`tasks.md` archivado**: 55 de 55 tareas marcadas (`[x]`), 0 pendientes. Verificado con conteo de casillas.
2. **Hechos finales del lanzamiento** (más recientes que los snapshots):
   - Commits en `desarrollo`, hechos por el usuario: `5bb6fea`, `2b15328`, `b9d604b`, `5a533e4`, `907f3cd`.
   - Migración de la base de desarrollo aplicada con respaldo, tras confirmación del usuario.
   - Verificación final del 2026-12-03: `tsc` sin errores; `test:unit` 866 de 866; `npm test` 1074 de 1074 contra `reservas_prueba`; lint y build del frontend correctos.
   - Pruebas manuales en el navegador 8.1 a 8.7: aprobadas.
3. **Snapshots intermedios**: `apply-progress` (Engram obs 100) registra 47 de 55 con las fases 8 y 10 pendientes. Ese estado quedó superado por los puntos 1 y 2 y no describe el estado final. No existe `verify-report` para este cambio.

### Hallazgos abiertos (no bloquean el archivo)

- **Presupuesto de revisión**: la entrega S1b superó el presupuesto de 400 líneas (dato del lanzamiento; no recalculado en este archivo).
- **Revisión de Gentle AI de los commits finales**: pendiente. No hay resultado registrado.
- **Observación del lanzamiento, no verificada por este archivo**: tras un cierre voluntario en `/admin`, el siguiente inicio de sesión vuelve a `/admin`. Se relaciona con AUT-012, que pide volver a la ubicación de origen solo si hubo redirección a `/login` desde ella. La delta no cubre este caso. Queda registrada sin corregir.

## Sincronización de specs

Ejecutada con `gentle-ai sdd-archive-compose` (exit 0) sobre `openspec/specs/autenticacion/spec.md`.

| Sección de la delta | Acción | Requisitos |
|---|---|---|
| AGREGADO | Agregados, en orden, al final de `## Requisitos` | AUT-016 a AUT-027 (12) |
| MODIFICADO | Reemplazo completo por ID | AUT-001, AUT-004, AUT-006, AUT-012, AUT-013 (5) |
| ELIMINADO | Ninguno | 0 |

- Requisitos antes: 15. Después: 27. Ningún requisito no mencionado en la delta cambió.
- **Fuera de alcance**: se quitó "Refresh de token"; se conservan recuperación de contraseña y verificación de correo; se agregó la línea sobre pantalla de sesiones abiertas, "cerrar todas las sesiones" y cookie `httpOnly` (cambio `despliegue`). Edición manual, porque la delta lo indica de forma explícita.
- **Observaciones** (edición manual, porque la delta lo indica de forma explícita):
  - 2 y 3: marcadas como resueltas por `sesion-persistente`.
  - 5: acotada a los 15 minutos del token de acceso; la renovación relee rol, negocio y existencia del usuario.
  - 1, 4 y 6 a 11: sin cambios.
  - Las referencias de `## Evidencia` de las observaciones 2, 3 y 5 apuntan al código previo al cambio y no se actualizaron.

### Método y verificación

`sdd-archive-compose` exige encabezados `### Requirement:`, y el canónico usa `### AUT-NNN:`. Se aplicó un puente de formato temporal fuera del repositorio (carpeta scratchpad de la sesión), que se revirtió después de la composición. El script de verificación comprobó:

- 27 requisitos en el resultado; añadidos AUT-016 a AUT-027; eliminados ninguno; requisitos no mencionados por la delta modificados: ninguno.
- Cada bloque AGREGADO y MODIFICADO de la delta aparece byte a byte en el resultado: PASS.
- La sección `Observaciones a actualizar al archivar` de la delta no se filtró al canónico.

Escritura final: copia a `openspec/specs/autenticacion/spec.md.compose-tmp` y `mv` al destino. Readback:

```
$ diff -r <final en scratchpad> openspec/specs/autenticacion/spec.md.compose-tmp
(sin salida, exit 0)
$ diff -r <final en scratchpad> openspec/specs/autenticacion/spec.md
(sin salida, exit 0)
```

## Archivo de la carpeta

Movimiento con `git mv` desde `openspec/changes/sesion-persistente/` (snapshot previo con `cp -R`).

```
$ diff -r <snapshot previo al movimiento> openspec/changes/archive/2026-12-03-sesion-persistente
(sin salida, exit 0)
```

Contenido archivado:

- `proposal.md`: presente.
- `exploration.md`: presente.
- `design.md`: presente.
- `tasks.md`: presente, 55 de 55 completas, 0 pendientes.
- `apply-progress.md`: presente (snapshot intermedio, superado).
- `specs/autenticacion/spec.md`: presente (delta).
- `verify-report.md`: no existe; no se produjo informe separado de `sdd-verify`. No bloquea el archivo.

`git status` tras la operación: renombres preparados por `git mv`; la modificación de `openspec/specs/autenticacion/spec.md` queda sin preparar. No se creó ningún commit.

## Trazabilidad (Engram)

| Artefacto | Observación | Uso |
|---|---|---|
| `sdd/sesion-persistente/proposal` | 96 | Localizada; contenido leído desde `proposal.md` |
| `sdd/sesion-persistente/spec` | 97 | Localizada; contenido leído desde la delta en el archivo |
| `sdd/sesion-persistente/design` | 98 | Localizada; contenido leído desde `design.md` |
| `sdd/sesion-persistente/tasks` | 99 | Localizada; contenido leído desde `tasks.md` |
| `sdd/sesion-persistente/apply-progress` | 100 | Intermedio (47/55); superado por el estado final |
| `sdd/sesion-persistente/verify-report` | ninguna | No existe |

Según el modo hybrid, las lecturas de contenido se hicieron desde los archivos. Los IDs se obtuvieron con búsqueda en Engram para trazabilidad.

## Pendientes no bloqueantes

- Revisión de Gentle AI de los commits finales.
- Confirmar el comportamiento de vuelta a `/admin` tras cierre voluntario (AUT-012).
- S1b superó el presupuesto de 400 líneas (registrado, no corregido).
- Bitácora (`docs/bitacora.md`) y hoja de ruta: no se actualizaron en esta fase.
