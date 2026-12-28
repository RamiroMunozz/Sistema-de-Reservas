# Propuesta: panel-super-admin (N.º 22)

Fecha: 2026-12-28. Base: `exploration.md` (2026-12-25), corregida por lo que cambió con `despliegue` (N.º 25).

## Por qué

La cuenta de plataforma ingresa a la web, pero no tiene ninguna pantalla propia, y la única operación del sistema es `POST /api/v1/plataforma/negocios`. Eso deja cinco huecos comprobados en el código:

- **Un negocio nuevo no puede operar**: el alta no crea un complejo, ninguna ruta lo hace y sin complejo no se pueden cargar canchas.
- **El alta acepta datos incompletos**: el teléfono del dueño es opcional y no se valida (`negocio.dto.ts`), aunque AUT-033 lo exige a toda cuenta.
- **Suspender no está resuelto**: solo se hace a mano en la base. El dueño suspendido puede cambiar casi todo, y si hay que renovar el token de Mercado Pago, los pagos en curso no se registran y las devoluciones fallan (NEG-022).
- **Un dueño que pierde el acceso no tiene salida**: nadie puede reponer su contraseña ni reemplazarlo.
- **No se puede dar de baja un negocio** ni liberar su dirección.

Se considera logrado cuando la plataforma administra los negocios desde la web, sin tocar la base y sin que ningún cliente pierda un turno, un pago o su historial.

## Decidido por el usuario

1. **Alcance completo**: lista con buscador, alta, suspender y reactivar, editar nombre y dirección, restablecer la contraseña del dueño, cambiar el dueño y eliminar.
2. **Suspender** frena las reservas nuevas y respeta las existentes. Los pagos en curso se registran aunque haya que renovar el token. Reactivar devuelve todo como estaba.
3. **El dueño suspendido** entra con un aviso y solo atiende lo reservado: ve la grilla y las reservas, cobra, marca jugado, cancela, devuelve pagos y desactiva empleados. No carga reservas, no cambia canchas, precios, horarios ni configuración, y no crea empleados.
4. **Cambiar el dueño**: la cuenta anterior se da de baja (no ingresa, sus cargas conservan su nombre, su correo queda libre y pierde también su cuenta de cliente). El nuevo es una cuenta nueva o un empleado activo de ese negocio. Los demás empleados siguen. El panel avisa que Mercado Pago sigue cobrando en la cuenta anterior hasta reconectar.
5. **Eliminar**: solo un negocio suspendido, sin turnos por jugar ni devoluciones pendientes, y escribiendo su nombre. Desaparece y libera su dirección; el dueño y los empleados pierden sus cuentas; se borra la conexión de Mercado Pago; las reservas y los pagos se conservan y cada jugador sigue viendo su historial. No se deshace.
6. La plataforma usa una cuenta aparte de las de los dueños.
7. **Devoluciones que impiden eliminar** (2026-12-28): solo las obligatorias (`REQUIRED`). Las que quedan a criterio del canchero (`AT_DISCRETION`) no lo impiden: se informa su cantidad antes de confirmar y, una vez eliminado el negocio, ya no se pueden devolver desde el sistema.
8. **Otras acciones del dueño suspendido** (2026-12-28): también puede editar, reactivar y eliminar empleados, y liberar turnos bloqueados. Crear empleados y bloquear turnos siguen impedidos.
9. **Diseño visual** (2026-12-28): aprobado sobre una muestra navegable, con la administración de los negocios dentro de "Configuración", en la cuenta de plataforma.

## Qué cambia

### Dentro del alcance

1. **Pantalla `/plataforma`**, solo para `SUPER_ADMIN` y destino al ingresar. En el menú se llama "Configuración" y contiene la sección "Negocios". Lista los negocios con buscador: nombre, dirección, estado, fecha de alta, contacto del dueño, canchas activas, próximas reservas y si tiene Mercado Pago conectado. Sin datos de clientes, importes ni tokens.
2. **Alta completa**: negocio, dueño con las reglas del registro (teléfono obligatorio) y **primer complejo** (nombre y dirección obligatorios, teléfono opcional), todo o nada. El negocio queda listo para cargar canchas.
3. **Suspender y reactivar**, con los límites de las decisiones 3 y 8 aplicados en el servidor y reflejados en el panel, con un aviso fijo. Rigen igual para los empleados, además de sus accesos.
4. **Renovación del token de Mercado Pago** también en un negocio suspendido.
5. **Editar nombre y dirección** con las reglas del dueño: la dirección anterior sigue funcionando, con tope de 5.
6. **Restablecer la contraseña del dueño**: la plataforma escribe una provisoria y se cierran sus sesiones.
7. **Cambiar el dueño** y **eliminar un negocio**, según las decisiones 4 y 5.
8. **Dueño confirmado en la base en cada pedido**, como ya ocurre con el empleado: sin eso, un dueño dado de baja conserva hasta 15 minutos de acceso total.
9. Documentación, incluida la reversa en `docs/operacion/despliegue.md`.

### Fuera del alcance

- **Editar los datos de un complejo existente** (nombre, dirección y teléfono). Es una tarea del dueño, no de la plataforma: corresponde a "Datos del negocio" de su panel, con su propio formulario, su ruta y sus reglas de acceso, y este cambio ya es grande. El alta captura esos datos bien desde el principio. Consecuencia: un error se sigue corrigiendo solo en la base, y el teléfono del complejo es público (`court.service.ts`). Se recomienda como cambio chico aparte.
- Agregar un segundo complejo, o crear el que falte a un negocio dado de alta antes de este cambio.
- Editar el correo del dueño. Si está mal o se perdió, se cambia el dueño por una cuenta nueva.
- Correos automáticos, recuperación de contraseña (N.º 23) y segundo factor para la plataforma.
- Motivo o fecha de suspensión, historial de acciones en pantalla, facturación, métricas económicas y entrar al panel como si se fuera el dueño.
- Deshacer una eliminación, cancelar reservas desde la plataforma y revocar la autorización dentro de Mercado Pago (hoy tampoco lo hace la desconexión).
- Pruebas automáticas del frontend (N.º 24).

## Dominios y requisitos

Último ID vigente, verificado en las specs: NEG-041, ADM-069, RES-049, CAN-023, PAG-032 y AUT-042. Se numera desde **NEG-042** y **ADM-070**. AUT-043 en adelante está reservado para `recuperacion-contrasena`: este cambio no crea requisitos `AUT`. Si hicieran falta, los siguientes libres son RES-050, CAN-024 y PAG-033.

### Dominios nuevos

Ninguno. La plataforma opera sobre negocios y cuentas ya definidos en `negocios`.

### Dominios modificados

- `negocios`:
  - Agrega desde NEG-042: lista de la plataforma, suspender y reactivar, límites del negocio suspendido, edición por la plataforma, restablecer la contraseña del dueño, cambiar el dueño y eliminar.
  - Modifica NEG-001 (negocio eliminado), NEG-007 (alta y operaciones de la plataforma), NEG-008 (qué lee y hace el `SUPER_ADMIN`), NEG-010 (los agregados de la lista), NEG-019 (el suspendido no desconecta), NEG-022 (no conecta, pero sí renueva), NEG-032 (destino de la raíz para la plataforma) y NEG-040 (la marca de eliminada también se usa en estas bajas). Revisar NEG-003, NEG-028 y NEG-029, "Fuera de alcance" y la observación 2.
- `administracion`:
  - Agrega desde ADM-070: pantalla de la plataforma, formulario de alta, acciones con sus confirmaciones, y aviso y límites en el panel del suspendido.
  - Modifica ADM-009 y ADM-057 (destino y menú de la plataforma), ADM-052 (informa si está suspendido), ADM-066 a ADM-068 (qué se ve suspendido) y "Fuera de alcance". Revisar ADM-010, ADM-021 y ADM-059.
- `autenticacion`: modifica AUT-039 (el dueño también se confirma en la base) y AUT-040 (rutas nuevas y columna del suspendido). Revisar AUT-012 y AUT-014.
- `pagos`: modifica PAG-007 y PAG-017, que tratan al "inactivo con el token por renovar" como sin conexión (la exploración citaba PAG-001 por error).
- `reservas`: modifica RES-023 por el mismo texto, RES-016 (carga del personal suspendido) y RES-001, RES-010, RES-028 y RES-034 (sin enlace a un negocio eliminado).
- `canchas`: sin cambios; el bloqueo de sus rutas queda en NEG y en AUT-040.

## Enfoque

**Una sola lectura del personal.** `authenticate` hoy consulta la base solo para el empleado (`permisosDelEmpleado`). Se amplía al dueño y trae en la misma consulta si el negocio está activo. Costo: una lectura por clave primaria en cada pedido del dueño.

**Límites declarados por ruta.** Un middleware nuevo se agrega a cada ruta bloqueada, igual que `conPermiso`, y `matrizDePermisos.test.ts` obliga a clasificar toda ruta. Responde 403 con un texto propio; no 401, que haría renovar o cerrar la sesión. Se descartó validar en cada servicio (fácil de olvidar) y bloquear por método (impediría cancelar y cobrar).

| Con el negocio suspendido | Operaciones |
|---|---|
| Permitido | Ver grilla, reservas, canchas, estadísticas y configuración; cambiar el estado de una reserva; cobrar; devolver; editar, desactivar, reactivar y eliminar empleados; liberar bloqueos; "Mi Perfil" |
| Bloqueado | Cargar turnos; bloquear turnos; crear o editar canchas y horarios; datos, política, seña y tema; conectar o desconectar Mercado Pago; crear empleados |

**Mercado Pago.** Se quita de `renovarBajoBloqueo` la condición de negocio activo. No habilita cobros de reservas nuevas, que ya se rechazan antes por `negocio.activo`.

**Alta.** Reutiliza `registerSchema` para el dueño y la regla del complejo de la carga inicial (`cargaInicial.dto.ts`), dentro de la transacción de `crearConDueno`. El cuerpo gana un dato obligatorio; ninguna pantalla usa hoy esa ruta.

**Baja de cuentas.** El dueño anterior y el personal de un negocio eliminado quedan en el mismo estado que un empleado eliminado (NEG-040). No se borra ninguna fila, así las cargas conservan su nombre. Primero sale el dueño anterior y después entra el nuevo, en una transacción, porque la base admite un solo dueño por negocio. Un correo de otra cuenta responde 409: nunca se convierte una cuenta ajena. El empleado promovido vuelve a ingresar.

**Eliminación lógica.** Un borrado físico destruiría historial y pagos. Se marca el negocio, se reemplaza su slug por un valor imposible de pedir, se borran sus direcciones anteriores, su conexión y sus `state`, y se da de baja al personal, todo en una transacción. Las condiciones se comprueban de nuevo dentro de ella; si no se cumplen, responde 409 con el motivo y la cantidad, sin datos de clientes. El servidor valida el nombre escrito.

**Una sola migración**, en el tramo de eliminar: columna `negocios.eliminado_en`, nula, y una restricción que exige que un eliminado esté inactivo. Es compatible con el código anterior, que sigue atendiendo durante la compilación en Render: no conoce la columna, no escribe `activo` y las filas existentes la cumplen.

**Registro.** Cada acción deja una línea `[PLATAFORMA]` con ids y nombres de campos, sin datos personales ni contraseñas.

## Áreas afectadas

| Área | Impacto | Descripción |
|---|---|---|
| `backend/src/modules/negocios/` | Modificado y nuevo | Rutas, servicio y validación de la plataforma |
| `backend/src/core/middlewares/auth.ts`, `negocio.ts`; `modules/auth/estadoEmpleado.ts` | Modificado | Confirmación del dueño y límite del suspendido |
| `backend/src/modules/admin/admin.routes.ts`, `bookings/booking.routes.ts`, `mercadopago/mercadoPago.routes.ts` | Modificado | Rutas bloqueadas |
| `backend/src/modules/mercadopago/conexionMercadoPago.service.ts` | Modificado | Renovación, estado de varios negocios y borrado |
| `backend/src/modules/empleados/empleados.service.ts` | Modificado | Baja de cuenta compartida |
| `backend/prisma/` | Nuevo | Migración y script de reversa |
| `backend/tests/` | Modificado y nuevo | Matriz, concurrencia y pruebas con tokens de dueño |
| `frontend/src/` (`App.tsx`, `utils/negocioActual.ts`, `utils/opcionesNavegacion.ts`, `context/NegocioContext.tsx`, `pages/AdminDashboard.tsx`) | Modificado y nuevo | Pantalla, navegación y aviso |
| `frontend/index.html`, `frontend/scripts/coherencia-temas.mjs` | Modificado | Ruta fija nueva |
| `docs/` y skills del proyecto | Modificado | Hoja de ruta, glosario, ADR 0002, DP-16, despliegue |

## Tramos

Líneas totales, pruebas incluidas. Cada tramo es un commit del usuario en `desarrollo`, sin PR.

| Tramo | Contenido | Líneas |
|---|---|---|
| T1 | Alta corregida con primer complejo | 250 a 380 |
| T2 | Renovación del token en suspendidos | 80 a 150 |
| T3 | Dueño confirmado en la base y pruebas adaptadas | 300 a 450 |
| T4 | Límites del suspendido, dato en la consulta y matriz | 350 a 500 |
| T5 | Suspender y reactivar (API) | 200 a 300 |
| T6 | Lista (API) | 300 a 400 |
| T7 | Editar y restablecer la contraseña (API) | 300 a 400 |
| T8a y T8b | Cambiar el dueño: cuenta nueva; promover un empleado y concurrencia | 400 a 600 |
| T9a y T9b | Migración y eliminar; condiciones y concurrencia | 500 a 700 |
| F1 | Ruta, navegación, destino al ingresar y lista | 350 a 500 |
| F2 | Alta desde la pantalla | 270 a 370 |
| F3 | Aviso y acciones ocultas del suspendido | 250 a 400 |
| F4 | Suspender, editar y restablecer | 300 a 400 |
| F5 | Cambiar el dueño y eliminar | 350 a 450 |

Total estimado al proponer: 4200 a 6000 líneas en 16 tramos (`tasks.md` lo corrigió a entre 7500 y 11200 en 30, y el usuario aprobó tramos de hasta 650), más la documentación. **Riesgo sobre el presupuesto de 400 líneas: alto**, sobre todo en T3, T4 y F1: `tasks` debe partirlos o consultar al usuario antes de aplicar (`ask-on-risk`). El cambio anterior salió por encima de lo estimado.

Reglas de orden, porque cada integración en `main` se publica sola:

- T2, T3 y T4 van antes que T5: suspender nunca pierde un pago ni deja acciones abiertas.
- T3 va antes que T8 y T9.
- Cada operación de la API va antes que su botón, y F3 antes que F4: nadie queda suspendido sin ver el aviso.
- T8, T9 y F5 van al final. Si hay que recortar, el resto ya sirve por sí solo.

## Riesgos

| Riesgo | Probabilidad | Mitigación |
|---|---|---|
| Eliminar o cambiar el dueño por error: no se deshace | Baja | Suspensión previa, nombre escrito, resumen de consecuencias y respaldo antes de usarlo |
| Alguien accede a la cuenta de plataforma, que no tiene segundo factor | Baja | Contraseña fuerte elegida por el usuario en producción. La contraseña conocida de la semilla existe solo en bases locales |
| Confirmar al dueño en la base rompe pruebas que usan dueños inexistentes | Alta | Tramo propio (T3) con un ayudante de pruebas |
| Una reserva ya validada se inserta justo después de suspender | Baja | Es una reserva válida que se respeta; el diseño resuelve esa carrera para eliminar |
| Un pago llega después de eliminar y no se registra | Baja | Eliminar exige que no haya pendientes vigentes; queda la advertencia de revisión manual en el registro |
| El suspendido no tiene Mercado Pago conectado y no puede devolver | Media | Reactivarlo, reconectar, devolver y volver a suspender; la pantalla lo explica |
| Tras cambiar el dueño, se sigue cobrando en la cuenta del anterior | Alta hasta reconectar | Aviso en el panel (decisión 4) |
| La cuenta dada de baja tenía turnos propios en otros negocios: siguen reservados, sin teléfono de contacto | Baja | Consecuencia de la decisión 4, igual que hoy al eliminar un empleado; se avisa antes de confirmar |
| Suspender o eliminar `principal` deja la raíz en "Negocio no encontrado" para visitantes nuevos | Media | Aviso específico en la confirmación |
| La dirección liberada la toma otro negocio y los enlaces viejos llevan a él | Baja | Consecuencia de la decisión 5; se avisa al confirmar |

## Reversa

Antes de publicar T9, y antes de la primera eliminación o cambio de dueño real, hacer un respaldo de Neon según `docs/operacion/despliegue.md`. Restaurarlo pierde todo lo escrito después: sirve ante un desastre, no para deshacer una sola acción.

- **Falla una pantalla**: revertir solo el frontend. La API sigue protegida por rol.
- **Falla un tramo del backend**: `git revert` en orden inverso, primero el frontend que lo usa.
- **Antes de revertir T2, T4 o T5**: reactivar los negocios suspendidos. Sin T2 vuelven a perderse pagos, sin T4 el dueño suspendido recupera todas las acciones y sin T5 solo se reactiva desde la base.
- **Antes de revertir T3**: revertir T4, T5, T8 y T9, que dependen de él.
- **Migración**: revertir el código no la quita, y no hace falta: el código anterior ignora la columna. **No borrarla si ya hay negocios eliminados**, porque pasarían a verse como suspendidos. El script de reversa debe negarse en ese caso.
- **No se recupera**: las cuentas dadas de baja, la conexión de Mercado Pago ni la dirección de un negocio eliminado.

## Criterios de éxito

- [ ] El `SUPER_ADMIN` ingresa y llega a `/plataforma`; cualquier otro rol recibe 403 en la API y no ve la pantalla.
- [ ] La lista muestra los datos previstos, y su respuesta no contiene clientes, importes ni tokens.
- [ ] Un negocio dado de alta desde la pantalla permite que su dueño ingrese y cargue una cancha sin tocar la base. Sin teléfono del dueño o sin complejo responde 400 y no crea nada.
- [ ] Con el negocio suspendido, su página responde 404, no entran reservas nuevas y los clientes ven y cancelan las suyas.
- [ ] Un pago en curso se registra y una devolución se procesa con el negocio suspendido y el token por renovar.
- [ ] La matriz recorre todas las rutas con el negocio suspendido: las bloqueadas responden 403 sin escribir y las permitidas funcionan. Reactivar devuelve todo.
- [ ] Tras restablecer la contraseña, la anterior no sirve y las sesiones previas no renuevan.
- [ ] Tras cambiar el dueño, el anterior recibe 401 en su siguiente pedido, sus cargas conservan su nombre, su correo se puede registrar y los demás empleados siguen operando.
- [ ] Eliminar responde 409 sin cambios si el negocio está activo, tiene turnos por jugar o devoluciones obligatorias pendientes, o si el nombre no coincide. Con solo devoluciones a criterio del canchero, elimina.
- [ ] Tras eliminar, el negocio no figura, su dirección se puede reutilizar, su personal no ingresa, no queda conexión de Mercado Pago, y las reservas y los pagos son los mismos que antes.
- [ ] La migración se aplica con el código anterior en ejecución, y ese código sigue atendiendo.
- [ ] `npm test`, `tsc --noEmit`, lint, build y las verificaciones de temas correctas; pantallas usables a 360 px.

## Dependencias

- Ninguna externa: usa las cuentas y los servicios actuales.
- Para probar en producción, un negocio de prueba creado desde el panel; nunca el negocio real.
- Respaldo de Neon, que hace el usuario, antes de publicar T9.

## Supuestos

- Una reserva `PENDING` de un negocio suspendido se puede pagar hasta que vence (15 minutos).
- "Turno por jugar" es toda reserva pendiente vigente o confirmada que todavía no terminó. Los bloqueos no impiden eliminar. Un saldo sin cobrar de un turno pasado tampoco.
- La contraseña provisoria se entrega por fuera del sistema y no obliga a cambiarla. Un acceso ya abierto puede durar hasta 15 minutos, igual que con los empleados.
- Se puede cambiar el dueño de un negocio suspendido, no el de uno eliminado.
- Ningún negocio tiene protección especial, tampoco `principal`: solo un aviso.
- En producción no hay negocios sin complejo: el único es `principal`, creado por la carga inicial.

## Decisiones pendientes del usuario

Ninguna. Las dos que abrió esta propuesta se resolvieron el 2026-12-28: decisiones 7 y 8.
