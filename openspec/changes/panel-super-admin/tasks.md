# Tareas: panel-super-admin (N.º 22)

Desglose de `proposal.md`, `design.md` (D1 a D29) y las delta specs de `negocios`, `administracion`, `autenticacion`, `reservas` y `pagos`. Base: `desarrollo` en `d50aa37`. La fuente técnica es `design.md`; donde las specs fijen textos o comportamientos, rigen las specs.

Orden de aplicación, sin reordenar: T1, T2, T3a1, T3a2, T3b, T4a, T4b, T6a, T6b, T5a, T5b, T5c, T7a, T7b, F1a, F1b, F2, F3, F4a, F4b, T8a1, T8a2, T8b, T9a1, T9a2, T9a3, T9b1, T9b2, F5a y F5b. Respecto del diseño solo se subdividen tramos (T3a, T5, T6, T7, F4, T8a, T9a y T9b) porque la estimación contando pruebas supera el presupuesto; el orden entre tramos se conserva. Un commit del usuario por tramo en `desarrollo`, sin PR.

Cada tramo es publicable solo. Excepción operativa: **no integrar en `main` ningún commit desde T9a1 sin el respaldo de Neon (24.8)**. Si se cierra una sesión en ese punto sin respaldo, se omite la integración.

TDD estricto en el backend: cada comportamiento tiene tarea RED (fallo observado y registrado), GREEN y, si corresponde, REFACTOR. El frontend no tiene ejecutor de pruebas (`calidad-ci`): se verifica con lint, build, `verificar:paleta`, `verificar:contraste`, `verificar:temas` y los guiones GF1 a GF5.

## Review Workload Forecast

Líneas agregadas más borradas, con pruebas y sin `openspec/`. Se estimó con el antecedente del N.º 21 (promedio cercano a 450 líneas por tramo, con tramos de base muy por encima de lo previsto).

| Campo | Valor |
|---|---|
| Líneas estimadas | 7.500 a 11.200 en 30 tramos de código, más la documentación (la propuesta estimaba 4.200 a 6.000) |
| Riesgo contra el presupuesto de 400 | Alto |
| PR encadenados recomendados | Sí, como commits secuenciales por tramo en `desarrollo`, sin PR |
| Tramos que pueden superar 400 | T1, T4a, T5a, F1b, F2, F3, T8a2, T8b, T9b1 y T9b2 |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | No hay PR: un commit del usuario por tramo (se registra como stacked-to-main, práctica del proyecto) |

Decision needed before apply: No (resuelta el 2026-12-28: hasta 650 líneas)
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

El usuario aprobó el 2026-12-28 tramos de hasta 650 líneas cuando partirlos deje algo a medias. Cada tramo se mide y se informa su tamaño antes de su commit; si supera 650 líneas, se frena y se consulta. **Nunca se recortan pruebas para entrar en el presupuesto.**

### Suggested Work Units

No hay PR: cada unidad es un commit. Las pruebas con base requieren las dos variables de "Comandos". Las pruebas específicas se ejecutan desde `backend/`, y las de frontend desde `frontend/`.

| Unidad | Líneas estimadas | Commit sugerido | Prueba específica | Verificación en ejecución | Límite de reversa |
|---|---|---|---|---|---|
| T1 | 320-450 | `feat(plataforma): dar de alta el negocio con su primer complejo` | `npm run test:db -- tests/altaNegocio.test.ts` | N/A: supertest sobre la aplicación | Solo código |
| T2 | 80-180 | `fix(pagos): renovar el token de un negocio suspendido` | `npm run test:unit -- tests/conexionMercadoPago.test.ts` | N/A: Mercado Pago simulado | Reactivar los suspendidos antes de revertir |
| T3a1 | 150-280 | `test(auth): usar dueños existentes en las pruebas con base` | `npm run test:db` | N/A: solo pruebas | Independiente |
| T3a2 | 200-350 | `test(auth): simular la cuenta del dueño en las pruebas sin base` | `npm run test:unit` | N/A: solo pruebas | Independiente |
| T3b | 220-350 | `feat(auth): confirmar al dueño en la base en cada pedido` | `npm run test:unit -- tests/confirmacionPersonal.test.ts` | N/A: supertest | Revertir antes T4, T5, T8 y T9 |
| T4a | 320-420 | `feat(permisos): limitar las rutas del negocio suspendido` | `npm run test:unit -- tests/matrizDePermisos.test.ts` | N/A: la matriz usa supertest | Reactivar los suspendidos antes de revertir |
| T4b | 200-320 | `feat(negocios): informar la suspensión al panel` | `npm run test:db -- tests/limitesSuspendido.test.ts` | N/A: supertest | Solo código |
| T6a | 280-380 | `feat(plataforma): listar los negocios` | `npm run test:db -- tests/plataformaLista.test.ts` | N/A: supertest | Solo código |
| T6b | 220-330 | `feat(plataforma): contar reservas por jugar y devoluciones` | `npm run test:db -- tests/plataformaLista.test.ts` | N/A: supertest | Solo código |
| T5a | 300-420 | `fix(reservas): releer el estado del negocio al reservar` | `npm run test:db -- tests/concurrenciaSuspension.test.ts` | Carreras con filas retenidas | Solo código |
| T5b | 200-320 | `fix(negocios): releer el estado al bloquear y al crear empleados` | `npm run test:db -- tests/concurrenciaSuspension.test.ts` | Carreras con filas retenidas | Solo código |
| T5c | 220-320 | `feat(plataforma): suspender y reactivar negocios` | `npm run test:db -- tests/plataformaEstado.test.ts` | HTTP real contra `reservas_prueba` | Reactivar los suspendidos antes de revertir |
| T7a | 200-300 | `feat(plataforma): editar nombre y dirección` | `npm run test:db -- tests/plataformaEdicion.test.ts` | N/A: supertest | Solo código |
| T7b | 260-380 | `feat(plataforma): restablecer la contraseña del dueño` | `npm run test:db -- tests/plataformaContrasena.test.ts` | N/A: supertest | Solo código; las contraseñas cambiadas quedan |
| F1a | 200-320 | `feat(frontend): dar a la plataforma su ruta y su menú` | `npm run verificar:temas` | GF1 (parte de navegación) | Sin datos |
| F1b | 300-420 | `feat(frontend): listar y buscar negocios` | `npm run build` | GF1 | Sin datos |
| F2 | 320-450 | `feat(frontend): dar de alta un negocio` | `npm run build` | GF2 | Sin datos |
| F3 | 320-480 | `feat(frontend): avisar la suspensión y ocultar acciones` | `npm run build` | GF3 | Sin datos |
| F4a | 250-350 | `feat(frontend): suspender y reactivar negocios` | `npm run build` | GF4 (estado) | Sin datos |
| F4b | 280-400 | `feat(frontend): editar el negocio y restablecer la contraseña` | `npm run build` | GF4 | Sin datos |
| T8a1 | 80-140 | `refactor(auth): extraer la baja de cuenta` | `npm run test:db -- tests/eliminacionEmpleado.test.ts` | N/A: refactor cubierto | Solo código |
| T8a2 | 380-520 | `feat(plataforma): cambiar el dueño por una cuenta nueva` | `npm run test:db -- tests/cambioDueno.test.ts` | N/A: supertest | Código; la cuenta dada de baja no se recupera |
| T8b | 350-500 | `feat(plataforma): promover un empleado a dueño` | `npm run test:db -- tests/concurrenciaCambioDueno.test.ts` | Carreras con filas retenidas | Igual que T8a2 |
| T9a1 | 200-300 | `feat(negocios): agregar la marca de negocio eliminado` | `npm run test:db -- tests/migracionNegocioEliminado.test.ts` | Migración, deriva y reversa en base temporal | Script de reversa, solo sin eliminados |
| T9a2 | 220-340 | `feat(negocios): excluir los eliminados y no enlazarlos` | `npm run test:db -- tests/negocioEliminado.test.ts` | N/A: supertest | No revertir si hay eliminados |
| T9a3 | 200-320 | `fix(pagos): no escribir sobre un negocio eliminado` | `npm run test:db -- tests/negocioEliminado.test.ts` | N/A: Mercado Pago simulado | No revertir si hay eliminados |
| T9b1 | 450-650 | `feat(plataforma): eliminar un negocio` | `npm run test:db -- tests/eliminacionNegocio.test.ts` | HTTP real contra `reservas_prueba` | Lo eliminado no se recupera |
| T9b2 | 300-450 | `test(plataforma): cubrir las carreras de la eliminación` | `npm run test:db -- tests/concurrenciaEliminacionNegocio.test.ts` | Carreras con filas retenidas | Independiente |
| F5a | 280-400 | `feat(frontend): cambiar el dueño` | `npm run build` | GF5 (dueño) | Sin datos |
| F5b | 220-320 | `feat(frontend): eliminar un negocio` | `npm run build` | GF5 | Sin datos |

### Orden y dependencias

- Todo es secuencial y con un solo escritor. T3b depende de T3a2; T4 de T3b; T6a de T4b; T5c de T2, T4, T6 y T5b; T7 de T6; F1a de T4b (dato `suspendido`); F3 antes que F4a; T8 de T3b, T6 y T7; T9 de T8; F5 al final.
- Archivos compartidos: `backend/tests/matrizDePermisos.test.ts` (T3b, T4a, T5c, T6a, T7, T8a2, T9b1), `backend/src/modules/negocios/plataforma.service.ts` y `plataforma.routes.ts` (T6 a T9), `frontend/src/pages/PlataformaPage.tsx` (F1b a F5b).
- Si hay que recortar, T8, T9 y F5 son los últimos: lo anterior sirve por sí solo.
- Paralelizable: solo las tareas 32.1 a 32.4 entre sí.

## Reglas que rigen las tareas

- Cero `any`; sin supresiones nuevas de lint ni de TypeScript; sin `setState` síncrono en el cuerpo de un `useEffect`; solo tokens del tema; controladores delgados; textos, identificadores y comentarios nuevos en español neutro. Los mensajes de la API se copian literalmente de las specs.
- Todo dato se filtra por negocio. Cada ruta nueva suma su fila a la matriz en el mismo tramo.
- Las líneas `[PLATAFORMA]` se escriben después de confirmar y solo si hubo cambio, con ids, cantidades y nombres de campos (D22). Cada tramo que agrega una acción comprueba que no contengan nombres, correos, teléfonos, slugs ni contraseñas.
- Todo archivo de prueba que use la base se agrega a `backend/tests/clasificacion/archivosConBase.ts`.
- Los commits los hace el usuario, en Conventional Commits en español y sin atribución a IA. Los agentes no commitean ni publican.
- Las pruebas y los guiones usan solo la base descartable `reservas_prueba` (puerto 5434). La de desarrollo se migra solo con autorización expresa. Producción nunca se usa para pruebas automáticas.
- El resultado de cada tramo se registra en `apply-progress.md` del cambio: RED y GREEN observados, comandos, líneas, desvíos y lo no verificado.
- Fuera de alcance: editar datos de un complejo, agregar complejos, editar el correo del dueño, historial de acciones en pantalla, entrar al panel como el dueño, cancelar reservas desde la plataforma, deshacer una eliminación y revocar la autorización en Mercado Pago.

## Comandos

Backend, desde `backend/`. Toda corrida con base define las dos variables y recarga la semilla antes. Con solo `DATABASE_URL`, `npm test` omite pruebas y parece verde sin serlo.

```bash
export DATABASE_URL="postgresql://prueba:prueba@localhost:5434/reservas_prueba"
export DATABASE_URL_PRUEBA="postgresql://prueba:prueba@localhost:5434/reservas_prueba"
npx prisma migrate deploy
npx prisma db seed
npm test
npm run test:db -- tests/<archivo>.test.ts
npm run test:unit -- tests/<archivo>.test.ts
npx tsc --noEmit
```

Frontend, desde `frontend/`:

```bash
npm run lint
npm run build
npm run verificar:paleta
npm run verificar:contraste
npm run verificar:temas
```

- **Entorno:** desde los agentes usar `npm.cmd`, `npx.cmd` y `docker.exe`; si la semilla falla por el `PATH`, ejecutarla con el binario `tsx`.
- **Cierre B (backend):** `tsc`, `test:unit` y `npm test` completos con las dos variables y la semilla recargada, sin pruebas omitidas.
- **Cierre F (frontend):** los cinco comandos, más el guion del tramo a 360 y 1280 px, con teclado.
- **Medición:** `git diff --numstat` más las líneas de los archivos sin seguimiento, sin `openspec/`. Si pasa de 400, consultar antes del commit.

## Fase 0: preparación

- [x] 0.1 (usuario) Commitear los artefactos del cambio. Mensaje sugerido: `docs(openspec): planificar panel-super-admin con propuesta, specs, diseño y tareas`. Criterio de hecho: árbol limpio.
- [x] 0.2 Confirmar rama `desarrollo` y commit base y anotarlos en `openspec/changes/panel-super-admin/apply-progress.md`.
- [x] 0.3 Comprobar `reservas_prueba` (puerto 5434): contenedor encendido, `migrate deploy` sin pendientes y semilla recargada (puede conservar datos de demostración). Criterio de hecho: estado y cantidad de migraciones anotados.
- [x] 0.4 Línea de base del backend (Cierre B). Criterio de hecho: números anotados, sin omitidas, y todo fallo previo identificado por nombre.
- [x] 0.5 Línea de base del frontend (lint, build y los tres `verificar`). Criterio de hecho: resultados anotados.

## Fase 1: T1, alta con primer complejo (D9, D11; NEG-007)

- [x] 1.1 RED: en `backend/tests/altaNegocio.test.ts` cubrir: responde 201 con `negocio`, `dueno` y `complejo`; el dueño nuevo ingresa y carga una cancha; sin teléfono o con "abc", sin `complejo`, sin dirección, complejo o nombre del dueño en blanco, contraseña de 73 bytes: 400 con `errors` y ninguna fila; teléfono del complejo vacío queda nulo; correo recortado y en minúsculas; 409 de correo, de slug y de dirección anterior. Ejecutar `npm run test:db -- tests/altaNegocio.test.ts` y observar el fallo.
- [x] 1.2 RED: en el mismo archivo, falla al crear el complejo no deja negocio ni dueño. Criterio de hecho: fallo observado.
- [x] 1.3 GREEN: extraer `complejoSchema` de `backend/src/modules/negocios/cargaInicial.dto.ts` a `backend/src/modules/negocios/complejo.dto.ts` sin cambiar reglas. Criterio de hecho: `npm run test:db -- tests/cargaInicial.test.ts` en verde.
- [x] 1.4 GREEN: en `backend/src/modules/negocios/negocio.dto.ts` usar `registerSchema` para `dueno` y `complejoSchema` para `complejo`; en `negocio.service.ts` (`crearConDueno`) crear el complejo dentro de la transacción y devolver `complejo: { id, name, address }`; ajustar `negocio.controller.ts` en la misma carpeta. Criterio de hecho: 1.1 y 1.2 en verde y el 409 de slug conserva "El slug ya está en uso.".
- [x] 1.5 REFACTOR y ajustar las demás pruebas que usan el alta. Criterio de hecho: Cierre B en verde.
- [x] 1.6 Medir T1 y consultar si supera 650.
- [x] 1.7 (usuario) Commit de T1.

## Fase 2: T2, renovar el token en suspendidos (D8; NEG-022, PAG-007, PAG-017, RES-023)

- [x] 2.1 RED: en `backend/tests/conexionMercadoPago.test.ts` invertir los casos de negocio inactivo con token por renovar (renueva y guarda los dos tokens) y agregar rechazo del refresh token (queda `REVOCADA`). Ejecutar `npm run test:unit -- tests/conexionMercadoPago.test.ts` y observar el fallo.
- [x] 2.2 RED: en `backend/tests/concurrenciaRenovacionMercadoPago.test.ts` invertir el caso de la línea de NEG-022 y en `backend/tests/webhookPago.test.ts` y `backend/tests/reembolsoPago.test.ts` agregar: pago aprobado de un suspendido con token vencido queda `CONFIRMED`; reembolso procesado. Criterio de hecho: fallos observados.
- [x] 2.3 GREEN: en `backend/src/modules/mercadopago/conexionMercadoPago.service.ts` quitar la condición de negocio activo de `renovarBajoBloqueo`; corregir el comentario de `backend/src/modules/mercadopago/errores.ts`. Criterio de hecho: 2.1 y 2.2 en verde.
- [x] 2.4 Comprobar que siguen verdes los rechazos de conexión (`guardarConexion` y OAuth) en `backend/tests/oauthMercadoPago.test.ts` (read-only) y que una reserva nueva de un inactivo se rechaza sin preferencia; agregar ese caso a `backend/tests/aislamientoReservasPagos.test.ts` si falta.
- [x] 2.5 Cierre B y medición.
- [x] 2.6 (usuario) Commit de T2.

## Fase 3: T3a1, dueños existentes en pruebas con base (D1; AUT-039)

- [x] 3.1 Agregar `crearDuenoDePrueba(idNegocio)` a `backend/tests/ayudantes/negociosDePrueba.ts` (un dueño por negocio). Criterio de hecho: devuelve el id de un `DUENO` activo y `borrarNegocioDePrueba` lo elimina.
- [x] 3.2 Usar el ayudante en las pruebas con base que firman dueños inexistentes: `backend/tests/aislamientoAdmin.test.ts`, `cobroEnLugar.test.ts`, `concurrenciaSlugs.test.ts`, `edicionNegocio.test.ts`, `edicionPerfil.test.ts`, `listadoAdminFiltros.test.ts`, `ocupacionRutas.test.ts`, `recaudacionRutas.test.ts`, `rutasAdminReservas.test.ts` y `temaNegocio.test.ts`. Criterio de hecho: `npm run test:db` en verde.
- [x] 3.3 Listar con `rg` los demás tokens `DUENO` de pruebas con base y adaptar los que falten en `backend/tests/`. Criterio de hecho: lista vacía anotada.
- [x] 3.4 Cierre B, medición y registro de que no cambia código de producción.
- [x] 3.5 (usuario) Commit de T3a1.

## Fase 4: T3a2, cuenta del dueño simulada en pruebas sin base (D1, D3; AUT-039)

- [x] 4.1 Agregar en `backend/tests/ayudantes/tokens.ts` una respuesta reutilizable de `prisma.user.findUnique` para un dueño activo (`activo`, `role`, `negocioId`, `permisos`, `negocio.activo`). Criterio de hecho: sin `any`.
- [x] 4.2 Simularla en las pruebas de reservas: `backend/tests/anticipacionReserva.test.ts`, `cancelacionBajoBloqueo.test.ts`, `cobroEnLugarRutas.test.ts`, `liberarAlCrearReserva.test.ts`, `reservaCuentaSegunPolitica.test.ts`, `respuestasListaBlanca.test.ts`, `validacionReservas.test.ts` y `preferenciaPago.test.ts`.
- [x] 4.3 Simularla en el resto: `backend/tests/complejosAdmin.test.ts`, `depositPercent.test.ts`, `metricasAdmin.test.ts`, `politicaCobroDueno.test.ts`, `temaNegocioDueno.test.ts`, `validacionCanchas.test.ts`, `reembolsoPago.test.ts`, `rutasMercadoPagoDueno.test.ts`, `rutasCambioContrasena.test.ts`, `rutasPerfil.test.ts`, `authRoles.test.ts` y `payloadJwt.test.ts`, donde un pedido del dueño llegue a `authenticate`.
- [x] 4.4 Comprobar con una mutación temporal (confirmar también al dueño en `backend/src/core/middlewares/auth.ts`) que solo fallan las pruebas de la matriz previstas en D3; deshacerla. Criterio de hecho: resultado anotado.
- [x] 4.5 Cierre B, incluido `test:unit` con `DATABASE_URL` inalcanzable, y medición.
- [x] 4.6 (usuario) Commit de T3a2.

## Fase 5: T3b, `confirmarPersonal` (D1; AUT-039)

- [x] 5.1 RED: crear `backend/tests/confirmacionPersonal.test.ts` (unit): dueño inexistente, inactivo, con otro rol o negocio: 401 `MENSAJE_SESION_INVALIDA` sin leer datos; base caída: 500; una sola lectura por pedido; `JUGADOR` y `SUPER_ADMIN` no consultan; `req.permisos` solo para empleado y `req.negocioSuspendido` para todo el personal; token `EMPLEADO` de una cuenta que ya es `DUENO`: 401. Ejecutar `npm run test:unit -- tests/confirmacionPersonal.test.ts` y observar el fallo.
- [x] 5.2 RED: en `backend/tests/matrizDePermisos.test.ts` actualizar las tres pruebas que fijan que solo el empleado consulta la base. Criterio de hecho: fallo observado.
- [x] 5.3 GREEN: reemplazar `backend/src/modules/auth/estadoEmpleado.ts` por `backend/src/modules/auth/estadoPersonal.ts` (`confirmarPersonal`, `select` de D1); en `backend/src/core/middlewares/auth.ts` usar `esRolDelPersonal`; agregar `negocioSuspendido?: boolean` en `backend/src/core/types/express.d.ts`. Criterio de hecho: 5.1 y 5.2 en verde.
- [x] 5.4 REFACTOR: ajustar simulaciones de empleado en las pruebas que requieran `negocio.activo` (`backend/tests/`). Criterio de hecho: sin referencias a `permisosDelEmpleado`.
- [x] 5.5 Cierre B y medición.
- [x] 5.6 (usuario) Commit de T3b.

## Fase 6: T4a, `exigirNegocioActivo` y matriz (D2, D3; NEG-044, NEG-019, AUT-040, RES-016)

- [x] 6.1 RED: en `backend/tests/matrizDePermisos.test.ts` tipar `Fila` con `suspendido: "permitido" | "bloqueado"` (escrito a mano desde AUT-040) y agregar el recorrido con negocio suspendido como dueño y empleado con el acceso: bloqueadas, 403 con el texto exacto y sin escrituras ni llamadas a Mercado Pago; permitidas, ni 401 ni ese 403; empleado sin el acceso, 403 de acceso; `/perfil` y reservas propias, sin cambios. Observar el fallo.
- [x] 6.2 RED: agregar casos unitarios del middleware: sin `req.negocioSuspendido` no pasa; orden 401, rol, acceso, suspensión, validación. Criterio de hecho: fallo observado.
- [x] 6.3 GREEN: en `backend/src/core/middlewares/negocio.ts` agregar `MENSAJE_NEGOCIO_SUSPENDIDO` y `exigirNegocioActivo`. Criterio de hecho: 6.2 en verde.
- [x] 6.4 GREEN: aplicarlo en `backend/src/modules/admin/admin.routes.ts` a las 8 rutas de D2 (canchas y horarios, política, tema, negocio, seña y alta de empleado). Criterio de hecho: ninguna ruta de lectura lo lleva.
- [x] 6.5 GREEN: aplicarlo en `backend/src/modules/bookings/booking.routes.ts` (vista previa, bloqueos y alta manual) y en `backend/src/modules/mercadopago/mercadoPago.routes.ts` (conectar y desconectar). Criterio de hecho: `npm run test:unit -- tests/matrizDePermisos.test.ts` en verde.
- [x] 6.6 REFACTOR, Cierre B y medición; consultar si supera 650.
- [x] 6.7 (usuario) Commit de T4a.

## Fase 7: T4b, dato `suspendido` y pruebas con base (D4; ADM-052, NEG-043, NEG-044)

- [x] 7.1 RED: crear `backend/tests/limitesSuspendido.test.ts` (db): `GET` del negocio trae `suspendido` falso y verdadero (dueño y empleado), sin `activo` ni id; `GET /negocios/:slug` sigue en 404 suspendido. Observar el fallo con `npm run test:db -- tests/limitesSuspendido.test.ts`.
- [x] 7.2 GREEN: en `backend/src/modules/negocios/negocio.service.ts` sumar `suspendido` a `NegocioDelDueno`; ajustar las pruebas de la respuesta exacta en `backend/tests/edicionNegocio.test.ts` y `backend/tests/temaNegocioDueno.test.ts`. Criterio de hecho: 7.1 en verde.
- [x] 7.3 Pruebas con datos reales en `limitesSuspendido.test.ts`: cada acción bloqueada no escribe (incluida desconexión, que sigue `CONECTADA`); la atención (cobrar, marcar, desmarcar, cancelar, reembolsar, liberar, editar y eliminar empleados) funciona; token previo a la suspensión responde 403 sin cerrar sesión; negocio B sin efecto. Criterio de hecho: en verde.
- [x] 7.4 En el mismo archivo: jugador e invitado consultan y cancelan sus reservas de un suspendido. Criterio de hecho: en verde.
- [x] 7.5 Cierre B y medición.
- [x] 7.6 (usuario) Commit de T4b.

## Fase 8: T6a, lista base (D9, D10; NEG-042, NEG-008, NEG-010)

- [x] 8.1 RED: crear `backend/tests/plataformaLista.test.ts` (db): orden por nombre e id; activos y suspendidos; dueño (nulo si no hay); canchas activas; `empleadosActivos` sin desactivados, eliminados, teléfono ni permisos; `mercadoPagoConectado`; lista vacía; `fecha` ISO; igualdad exacta de claves. Observar el fallo.
- [x] 8.2 RED: en `backend/tests/matrizDePermisos.test.ts` agregar la fila `GET /plataforma/negocios` (plataforma: 403 a los demás, 401 sin token). Criterio de hecho: fallo observado.
- [x] 8.3 GREEN: en `backend/src/modules/mercadopago/conexionMercadoPago.service.ts` agregar `negociosConectados(ids)`.
- [x] 8.4 GREEN: crear `backend/src/modules/negocios/plataforma.service.ts` (`listar`, `obtener`, armado campo por campo, sin consultas por negocio), `plataforma.controller.ts` y `plataforma.dto.ts` en la misma carpeta, y la ruta en `plataforma.routes.ts`. Criterio de hecho: 8.1 y 8.2 en verde.
- [x] 8.5 REFACTOR, Cierre B y medición. (Refactor, verificación focalizada, `test:unit` y medición hechos; falta la suite `db` completa, que ejecuta el coordinador.)
- [x] 8.6 (usuario) Commit de T6a.

## Fase 9: T6b, turnos por jugar y devoluciones (D10, D18; NEG-042)

- [x] 9.1 RED: en `backend/tests/filtrosReserva.test.ts` casos de `filtroTurnoPorJugar`: `CONFIRMED` y `PENDING` vigente con turno sin terminar (incluido en curso) cuentan; `PENDING` vencida, `BLOCKED`, `CANCELLED` y pasada no. Observar el fallo.
- [x] 9.2 RED: en `backend/tests/plataformaLista.test.ts` agregar `proximasReservas` y `devoluciones { obligatorias, aCriterio }` (solo `refundedAt` nulo; aislamiento entre negocios) y ausencia de clientes, importes, tokens y `mpUserId`. Criterio de hecho: fallo observado.
- [x] 9.3 GREEN: agregar `filtroTurnoPorJugar` en `backend/src/modules/bookings/filtrosReserva.ts` y completar `plataforma.service.ts` (`_count` filtrado y una consulta de `bookingPayment`). Criterio de hecho: 9.1 y 9.2 en verde.
- [x] 9.4 REFACTOR, Cierre B y medición. (Refactor, verificación focalizada, `test:unit` y medición hechos; falta la suite `db` completa, que ejecuta el coordinador.)
- [ ] 9.5 (usuario) Commit de T6b.

## Fase 10: T5a, estado bajo bloqueo en las reservas (D6, D14; NEG-043, RES-001, RES-016, RES-023)

- [ ] 10.1 RED: crear `backend/tests/concurrenciaSuspension.test.ts` (db) con `retenerFila`, `esperarEnCola` y `enOrden`: para reserva de jugador, de invitado y carga manual, en los dos órdenes (suspensión por `UPDATE` directo primero: 400 "La cancha no existe." o 403 de suspensión y ninguna fila; reserva primero: se crea y la suspensión espera). Observar el fallo.
- [ ] 10.2 RED: agregar que dos reservas de canchas distintas no se esperan entre sí. Criterio de hecho: caso escrito y ejecutado.
- [ ] 10.3 GREEN: crear `backend/src/modules/negocios/estadoNegocio.ts` con `leerEstadoConBloqueo` (`FOR SHARE`, por ahora solo `activo`).
- [ ] 10.4 GREEN: llamarlo después de cancha y titular en `backend/src/modules/bookings/booking.service.ts` (`createBooking` y `createAdminBooking`) y en `backend/src/modules/public/reservaInvitado.service.ts`. Criterio de hecho: 10.1 y 10.2 en verde.
- [ ] 10.5 REFACTOR: ajustar simulaciones de `$queryRaw` en las pruebas unitarias de reservas en `backend/tests/`. Criterio de hecho: Cierre B en verde.
- [ ] 10.6 Medir y consultar si supera 650.
- [ ] 10.7 (usuario) Commit de T5a.

## Fase 11: T5b, estado bajo bloqueo en bloqueos y empleados (D6, D14; NEG-044)

- [ ] 11.1 RED: en `backend/tests/concurrenciaSuspension.test.ts` agregar bloqueo de turnos y alta de empleado en los dos órdenes (suspensión primero: 403 sin filas; alta primero: se crea). Observar el fallo.
- [ ] 11.2 RED: bloqueo de varias canchas con suspensión intermedia: responde 403 y lo ya confirmado queda (comportamiento vigente). Criterio de hecho: fallo observado.
- [ ] 11.3 GREEN: releer en `backend/src/modules/bookings/bloqueo.service.ts` (`transaccionDeCancha`, antes de `createMany`).
- [ ] 11.4 GREEN: dar transacción a `insertar` en `backend/src/modules/empleados/empleados.service.ts` y releer dentro. Criterio de hecho: 11.1 y 11.2 en verde y `backend/tests/concurrenciaEmpleados.test.ts` (read-only) sin fallos.
- [ ] 11.5 Cierre B y medición.
- [ ] 11.6 (usuario) Commit de T5b.

## Fase 12: T5c, suspender y reactivar (D5, D9, D22; NEG-043, NEG-008, AUT-040)

- [ ] 12.1 RED: crear `backend/tests/plataformaEstado.test.ts` (db): suspender cambia solo `activo` (reservas, pagos, canchas, cuentas, sesiones y conexión intactos); página pública 404 y sin reservas nuevas; reactivar restaura; repetir el estado no escribe ni registra; sin `activo` o "no": 400; id inexistente 404 "Negocio no encontrado.", mal formado 400; respuesta `NegocioDePlataforma`; una línea `[PLATAFORMA]` sin datos personales. Observar el fallo.
- [ ] 12.2 RED: fila `PATCH /plataforma/negocios/:id/estado` en `backend/tests/matrizDePermisos.test.ts`. Criterio de hecho: fallo observado.
- [ ] 12.3 GREEN: `cambiarEstado` en `backend/src/modules/negocios/plataforma.service.ts` (`lock_timeout` 5 s, `FOR NO KEY UPDATE`) y ruta, controlador y esquema en `plataforma.routes.ts`, `plataforma.controller.ts` y `plataforma.dto.ts`. Criterio de hecho: 12.1 y 12.2 en verde.
- [ ] 12.4 Comprobar pago en curso de extremo a extremo: `PENDING` previa, suspender, webhook aprobado y queda `CONFIRMED` (en `plataformaEstado.test.ts`).
- [ ] 12.5 HTTP real contra `reservas_prueba`: suspender, atender y reactivar; registrar resultados sin tokens.
- [ ] 12.6 Cierre B y medición.
- [ ] 12.7 (usuario) Commit de T5c.

## Fase 13: T7a, editar nombre y dirección (D12; NEG-045, NEG-028)

- [ ] 13.1 RED: crear `backend/tests/plataformaEdicion.test.ts` (db): cambia nombre y slug en un suspendido y la dirección anterior resuelve al reactivar; 409 "Esa dirección ya está en uso." sin cambios de nada; tope de 5; sin campos o slug "admin": 400; `activo` y `tema` ignorados; alias de inactivo sigue reservado; 404; registro con nombres de campos. Observar el fallo.
- [ ] 13.2 RED: fila `PATCH /plataforma/negocios/:id` en la matriz. Criterio de hecho: fallo observado.
- [ ] 13.3 GREEN: renombrar `editarDelDueno` a `editarDatos` en `backend/src/modules/negocios/negocio.service.ts` y su uso en `negocio.controller.ts`; agregar ruta en `plataforma.routes.ts`, `plataforma.controller.ts` y `plataforma.dto.ts`. Criterio de hecho: 13.1 y 13.2 en verde y `backend/tests/concurrenciaSlugs.test.ts` (read-only) sin fallos.
- [ ] 13.4 Cierre B y medición.
- [ ] 13.5 (usuario) Commit de T7a.

## Fase 14: T7b, restablecer la contraseña (D13, D14, D22; NEG-046)

- [ ] 14.1 RED: crear `backend/tests/plataformaContrasena.test.ts` (db): 204; ingresa con la nueva, la anterior 401 "Credenciales inválidas", sesiones sin renovar; contraseña débil o de más de 72 bytes: 400 sin cambios; id de usuario ajeno en el cuerpo ignorado; sin negocio 404; sin dueño 409 "El negocio no tiene un dueño."; también en suspendido. Observar el fallo.
- [ ] 14.2 RED: carreras en los dos órdenes: ingreso con la anterior contra restablecer (no queda sesión renovable) y cambio de dueño simulado antes del bloqueo (409 "El dueño del negocio cambió. Actualiza la lista e intenta de nuevo.", sin tocar al nuevo). Criterio de hecho: fallo observado.
- [ ] 14.3 RED: respuestas y registro sin contraseña ni hash, incluido un 500 forzado (revisar qué registra `errorHandler`). Criterio de hecho: caso ejecutado; si el error registra datos, ese caso falla.
- [ ] 14.4 RED: fila de la ruta de contraseña en la matriz. Criterio de hecho: fallo observado.
- [ ] 14.5 GREEN: implementar en `backend/src/modules/negocios/plataforma.service.ts` (hash fuera, `FOR NO KEY UPDATE`, `cerrarTodas`) con ruta, controlador y esquema; si 14.3 falló, corregir en `backend/src/core/middlewares/errorHandler.ts`. Criterio de hecho: 14.1 a 14.4 en verde.
- [ ] 14.6 Cierre B y medición.
- [ ] 14.7 (usuario) Commit de T7b.

## Fase 15: F1a, ruta, navegación, destino y `slug` nulo (D23, D29; ADM-009, ADM-057, NEG-032, RES-034)

- [ ] 15.1 En `frontend/src/App.tsx` agregar la ruta /plataforma con `ProtectedRoute` y `roles={["SUPER_ADMIN"]}`; crear `frontend/src/pages/PlataformaPage.tsx` mínima. Criterio de hecho: otro rol va a la raíz y sin sesión a /login.
- [ ] 15.2 Separar el destino de la raíz en `frontend/src/utils/negocioActual.ts` y `frontend/src/components/RaizDelSitio.tsx`, y el de `frontend/src/utils/ingreso.ts`: `SUPER_ADMIN` a /plataforma; personal suspendido a /admin; "Turnos Disponibles" y el logo conservan el último visitado; ajustar `frontend/src/context/NegocioContext.tsx` y `negocioContextDef.ts` (`suspendido === true`).
- [ ] 15.3 Menú del `SUPER_ADMIN` en `frontend/src/utils/opcionesNavegacion.ts` y `frontend/src/components/Navbar.tsx`: "Turnos Disponibles", "Configuración" (enlace a `/plataforma`), "Mi Perfil", "Cerrar sesión".
- [ ] 15.4 Sumar `plataforma` a `pantallaDeRuta`, a `rutasFijas` de `frontend/index.html` y a `frontend/scripts/coherencia-temas.mjs`. Criterio de hecho: `npm run verificar:temas` en verde y tema "Oscuro".
- [ ] 15.5 `slug` nulo: tipos en `frontend/src/types/index.ts`; `frontend/src/pages/MyBookingsPage.tsx` sin enlace; `frontend/src/pages/ReservaInvitadoPage.tsx` sin consultar el negocio ni "Reservar de nuevo", con tema "Oscuro". Criterio de hecho: ningún enlace a /null (probar con respuesta simulada en el navegador).
- [ ] 15.6 Guion GF1 (ingreso, destino, menú, otros roles, historial del cliente) y Cierre F.
- [ ] 15.7 Medir.
- [ ] 15.8 (usuario) Commit de F1a.

## Fase 16: F1b, lista y buscador (D24; ADM-070)

- [ ] 16.1 Crear `frontend/src/api/plataforma.ts` con `listarNegocios` y los tipos en `frontend/src/types/index.ts`.
- [ ] 16.2 Crear `frontend/src/utils/plataforma.ts` con el filtro por nombre, dirección, nombre y correo del dueño, sin mayúsculas ni tildes.
- [ ] 16.3 Crear `frontend/src/components/plataforma/ListaDeNegocios.tsx`: la disposición aprobada en D24 (cuatro columnas y botones debajo desde `md`, bloques en pantallas menores), insignia "Activo" o "Suspendido", sin importes ni clientes.
- [ ] 16.4 Completar `frontend/src/pages/PlataformaPage.tsx` con el título "Configuración" y la sección "Negocios" (ADM-070): carga, error con "Reintentar", vacío, sin resultados y buscador sin pedidos nuevos.
- [ ] 16.5 Guion GF1 completo (360 px sin desplazamiento horizontal, controles de 44 px, teclado) y Cierre F.
- [ ] 16.6 Medir y consultar si supera 650.
- [ ] 16.7 (usuario) Commit de F1b.

## Fase 17: F2, alta desde la pantalla (D24, D25; ADM-071)

- [ ] 17.1 Agregar `crearNegocio` en `frontend/src/api/plataforma.ts` y el tipo de errores por campo.
- [ ] 17.2 Crear `frontend/src/components/plataforma/FormularioAltaNegocio.tsx` en `VentanaDialogo`: negocio, dueño (teléfono obligatorio) y complejo; `errors` junto al campo, 409 de correo y de dirección junto a su campo; sin doble envío; cancelar no envía ni conserva la contraseña.
- [ ] 17.3 En `frontend/src/pages/PlataformaPage.tsx` agregar "Agregar negocio" y refrescar la lista tras el alta sin recargar.
- [ ] 17.4 Guion GF2 (errores, 409, ingreso del dueño nuevo que carga una cancha) y Cierre F.
- [ ] 17.5 Medir y consultar si supera 650.
- [ ] 17.6 (usuario) Commit de F2.

## Fase 18: F3, panel suspendido (D26, D27, D28; ADM-066, ADM-067, ADM-068, ADM-073)

- [ ] 18.1 Aviso fijo con `role="status"` en todas las pestañas en `frontend/src/pages/AdminDashboard.tsx`.
- [ ] 18.2 En el mismo archivo: ocultar "Cargar Turno Manual" y "Bloquear turnos", derivar `modoBloqueoActivo` sin efecto, pestaña "Canchas" solo lectura y no montar las ventanas de horarios, edición y turno manual.
- [ ] 18.3 `<fieldset disabled>` con `min-w-0` y sin borde, sin pie, en `frontend/src/components/SeccionDatosNegocio.tsx`, `SeccionPoliticaCobro.tsx`, `PorcentajeSena.tsx` y `SeccionTema.tsx`; verificar que alcance a todos los controles, incluidos los no nativos.
- [ ] 18.4 `frontend/src/components/SeccionMercadoPago.tsx` sin botones de conectar, reconectar o desconectar, con la explicación de reactivación si no hay conexión; `SeccionEmpleados.tsx` sin "Agregar empleado".
- [ ] 18.5 Generalizar `frontend/src/api/faltaDePermiso.ts` para el 403 de suspensión y, en `frontend/src/context/NegocioContext.tsx`, volver a pedir el negocio conservando el valor anterior; mostrar el mensaje en el lugar de la acción.
- [ ] 18.6 Guion GF3 (dueño y empleado, suspensión por `UPDATE` directo en `reservas_prueba` con el modo de bloqueo abierto, reactivación) y Cierre F.
- [ ] 18.7 Medir y consultar si supera 650.
- [ ] 18.8 (usuario) Commit de F3.

## Fase 19: F4a, suspender y reactivar en pantalla (D24, D25; ADM-072)

- [ ] 19.1 `cambiarEstado` en `frontend/src/api/plataforma.ts` y textos de consecuencias en `frontend/src/utils/plataforma.ts` (incluidos aviso de `principal` y de Mercado Pago sin conexión).
- [ ] 19.2 Crear `frontend/src/components/plataforma/VentanaEstadoNegocio.tsx`: confirmación, foco en "Cancelar" y devuelto al origen, `Esc` bloqueado mientras guarda, errores con `role="alert"`.
- [ ] 19.3 Acciones en `ListaDeNegocios.tsx` y `PlataformaPage.tsx`: reemplazar la fila con la respuesta; ante 404 o 409 mostrarlo en la ventana y volver a pedir la lista.
- [ ] 19.4 Guion GF4 (suspender, reactivar, cancelar sin pedido) y Cierre F. Medir.
- [ ] 19.5 (usuario) Commit de F4a.

## Fase 20: F4b, editar y restablecer en pantalla (D25; ADM-072)

- [ ] 20.1 `editarNegocio` y `restablecerContrasena` en `frontend/src/api/plataforma.ts`.
- [ ] 20.2 Crear `VentanaEditarNegocio.tsx` en `frontend/src/components/plataforma/`, reutilizando `avisosDeDireccion` y `erroresDeGuardado` de `frontend/src/utils/datosNegocio.ts` (sin nombrar la dirección descartada, que la lista no trae).
- [ ] 20.3 Crear `VentanaContrasenaDueno.tsx` en la misma carpeta: campo con "Mostrar", `autocomplete="new-password"`, aviso de entrega por fuera del sistema, sin conservar el valor al cerrar.
- [ ] 20.4 Integrar en `PlataformaPage.tsx` y `ListaDeNegocios.tsx`. Guion GF4 completo y Cierre F. Medir.
- [ ] 20.5 (usuario) Commit de F4b.

## Fase 21: T8a1, baja de cuenta compartida (D15; NEG-040)

- [ ] 21.1 Comprobar en verde `backend/tests/eliminacionEmpleado.test.ts` (read-only) como red de seguridad antes del cambio.
- [ ] 21.2 Extraer a `backend/src/modules/auth/bajaDeCuenta.ts` `darDeBaja(tx, ids)` (un `UPDATE` por cuenta con rol `EMPLEADO`, correo interno y hash "!", más `cerrarTodas`) y usarlo en `backend/src/modules/empleados/empleados.service.ts`. Criterio de hecho: sin cambios de comportamiento.
- [ ] 21.3 Cierre B y medición.
- [ ] 21.4 (usuario) Commit de T8a1.

## Fase 22: T8a2, cambiar el dueño por una cuenta nueva (D9, D14, D16, D22; NEG-047, NEG-040, AUT-039)

- [ ] 22.1 RED: crear `backend/tests/cambioDueno.test.ts` (db): la cuenta nueva es el único `DUENO`; el anterior queda como en NEG-040 (401, sin renovar, correo libre, pierde acceso de cliente, conserva nombre); empleados, reservas, pagos y conexión intactos; un `state` de Mercado Pago iniciado antes del cambio ya no guarda una conexión; sus turnos en otros negocios siguen sin teléfono; también en suspendido; correo del saliente admitido; correo de otra cuenta 409 sin cambios; unión discriminada con `errors` por campo (400); 404 de negocio; registro con ids. Observar el fallo.
- [ ] 22.2 RED: falla al crear la cuenta nueva deja al anterior con cuenta, correo y sesiones; el anterior no figura en empleados y editarlo, desactivarlo o eliminarlo responde 404; el correo anterior se puede registrar (201 sin heredar reservas). Criterio de hecho: fallo observado.
- [ ] 22.3 RED: fila `PUT /plataforma/negocios/:id/dueno` en la matriz. Criterio de hecho: fallo observado.
- [ ] 22.4 GREEN: crear `backend/src/modules/negocios/cambioDueno.service.ts` (hash y comprobaciones fuera; `lock_timeout` 5 s; fila del negocio `FOR NO KEY UPDATE` con segunda comprobación bajo el bloqueo, 404 "Negocio no encontrado." sin fila; filas de usuarios `FOR UPDATE ORDER BY id`; `darDeBaja` antes de `create`; borrar los `state` del negocio (D16); `P2002` a 409 con `backend/src/core/errors/unicidad.ts` (read-only)). Ruta, controlador y unión `CambioDeDueno` en `plataforma.routes.ts`, `plataforma.controller.ts` y `plataforma.dto.ts`. La variante "empleado" responde 404 "Empleado no encontrado." hasta T8b.
- [ ] 22.5 RED y GREEN: la segunda comprobación bajo bloqueo: con un negocio sin dueño ni complejos, retener su fila, borrarlo por SQL antes de liberar y comprobar 404 sin crear la cuenta (`cambioDueno.test.ts`).
- [ ] 22.6 REFACTOR, Cierre B y medición; consultar si supera 650.
- [ ] 22.7 (usuario) Commit de T8a2.

## Fase 23: T8b, promover un empleado y carreras (D14, D16; NEG-047, AUT-039)

- [ ] 23.1 RED: en `backend/tests/cambioDueno.test.ts`: el promovido queda `DUENO` sin permisos, conserva correo, teléfono y contraseña, sus sesiones se cierran, ingresa y opera; empleado ajeno, desactivado, eliminado, cliente, el propio dueño o inexistente: 404 sin cambios; falla al promover deshace todo; conexión intacta y reconectable. Observar el fallo.
- [ ] 23.2 RED: token `EMPLEADO` del promovido responde 401; el anterior con token vigente recibe 401 en `POST` de empleados y en `/perfil`. Criterio de hecho: fallo observado.
- [ ] 23.3 GREEN: rama "empleado" en `backend/src/modules/negocios/cambioDueno.service.ts` (`update` a `DUENO`, `permisos: []`, `cerrarTodas`). Criterio de hecho: 23.1 y 23.2 en verde.
- [ ] 23.4 RED: crear `backend/tests/concurrenciaCambioDueno.test.ts` (db): promover contra desactivar, en los dos órdenes; dos cambios de dueño a la vez (exactamente un dueño, vale el último); cambiar el dueño contra restablecer contraseña, en los dos órdenes; y, con 14.2, sin contraseña aplicada a otra persona. Criterio de hecho: ejecutado; anotar cuáles fallan.
- [ ] 23.5 GREEN: ajustar el orden de bloqueos si algún caso falla, sin interbloqueos. Criterio de hecho: 23.4 en verde en tres corridas.
- [ ] 23.6 Cierre B y medición; consultar si supera 650.
- [ ] 23.7 (usuario) Commit de T8b.

## Fase 24: T9a1, migración y reversa (D17; NEG-001)

- [ ] 24.1 RED: crear `backend/tests/migracionNegocioEliminado.test.ts` (db, patrón de `backend/tests/migracionPermisos.test.ts` (read-only)): columna nula, eliminado y activo rechazado, filas existentes intactas, inserción al estilo del código anterior aceptada, reversa y su negativa con eliminados (el bloque `DO` se separa como una sola sentencia). Observar el fallo.
- [ ] 24.2 GREEN: crear `backend/prisma/migrations/20261229120000_negocio_eliminado/migration.sql` (ajustar la fecha conservando el orden si se crea otro día) y `backend/prisma/reversas/20261229120000_negocio_eliminado.sql` según D17.
- [ ] 24.3 GREEN: agregar `eliminadoEn` y el comentario de la restricción manual en `backend/prisma/schema.prisma`. Criterio de hecho: `prisma generate`, `tsc` y 24.1 en verde.
- [ ] 24.4 En base temporal: `migrate deploy` desde cero y sobre datos existentes; `npx prisma migrate diff` con `--exit-code` 0 (sin deriva por el `CHECK` manual); reversa con `psql -1 -v ON_ERROR_STOP=1`. Criterio de hecho: resultados registrados y bases temporales borradas.
- [ ] 24.5 Cierre B y medición.
- [ ] 24.6 (usuario) Autorizar de forma expresa la migración de la base de desarrollo (puerto 5433). Sin autorización no se ejecuta 24.7. Desde 24.3, el backend de desarrollo falla hasta migrar.
- [ ] 24.7 Respaldar la base de desarrollo fuera del repositorio con `pg_dump`, comprobar con `pg_restore -l`, aplicar `migrate deploy` y verificar `migrate diff`. Criterio de hecho: respaldo y resultado anotados.
- [ ] 24.8 (usuario) **Respaldo de Neon** según `docs/operacion/despliegue.md` (read-only), antes de publicar T9a1. Criterio de hecho: confirmado por el usuario.
- [ ] 24.9 (usuario) Commit de T9a1.

## Fase 25: T9a2, excluir eliminados y vistas sin enlace (D5, D12, D13, D16, D21; NEG-001, NEG-008, RES-001, RES-010, RES-028)

- [ ] 25.1 RED: crear `backend/tests/negocioEliminado.test.ts` (db) con un negocio marcado por SQL: fuera de la lista; estado, edición, contraseña y dueño responden 404 "Negocio no encontrado." sin cambios. Observar el fallo.
- [ ] 25.2 RED: en el mismo archivo: "Mis reservas" y enlace del invitado con `negocio.slug` nulo y el nombre para el jugador; la respuesta no contiene el valor `~`; el suspendido conserva el slug. Criterio de hecho: fallo observado.
- [ ] 25.3 GREEN: filtrar `eliminadoEn: null` en `backend/src/modules/negocios/plataforma.service.ts` (lista, `obtener`, estado con `FOR NO KEY UPDATE`, contraseña), `negocio.service.ts` (`editarDatos`) y `cambioDueno.service.ts` (ambas comprobaciones).
- [ ] 25.4 GREEN: `slug` nulo en `backend/src/modules/bookings/vistaJugador.ts` y `backend/src/modules/public/vistaPublica.ts` y sus consultas. Criterio de hecho: 25.1 y 25.2 en verde.
- [ ] 25.5 Cierre B y medición.
- [ ] 25.6 (usuario) Commit de T9a2.

## Fase 26: T9a3, webhook y desmarcar sobre un eliminado (D6, D20; PAG-017, NEG-048)

- [ ] 26.1 RED: en `backend/tests/negocioEliminado.test.ts`: webhook sin conexión responde 200 con revisión manual; con el cliente ya resuelto, `clasificarPago` y la segunda transacción (`SLOT_TAKEN`) no escriben y advierten; suspendido sigue procesando. Observar el fallo.
- [ ] 26.2 RED: desmarcar "jugado" (destino `CONFIRMED`) en un eliminado: 404 "Reserva no encontrada."; en un suspendido funciona. Criterio de hecho: fallo observado.
- [ ] 26.3 GREEN: `leerEstadoConBloqueo` devuelve `{ activo, eliminado }` en `backend/src/modules/negocios/estadoNegocio.ts`; usarlo bajo el bloqueo de cancha en `backend/src/modules/payments/payment.service.ts` (ambas transacciones, con `advertirRevisionManual`) y en `updateBookingStatus` de `backend/src/modules/bookings/booking.service.ts`. Criterio de hecho: 26.1 y 26.2 en verde.
- [ ] 26.4 REFACTOR, Cierre B y medición.
- [ ] 26.5 (usuario) Commit de T9a3.

## Fase 27: T9b1, eliminar (D14, D18, D19, D22; NEG-048, NEG-028, AUT-039)

- [ ] 27.1 RED: crear `backend/tests/eliminacionNegocio.test.ts` (db): 409 en orden (activo "Para eliminar un negocio, primero suspéndelo.", nombre distinto, turnos por jugar con cantidad 2 incluido uno en curso, devoluciones obligatorias con cantidad), sin datos de clientes ni cambios; sin nombre 400; solo devoluciones a criterio, bloqueos o saldo pasado no impiden. Observar el fallo.
- [ ] 27.2 RED: eliminación correcta: `eliminadoEn` e inactivo, slug `~` más UUID, direcciones, conexión y `state` borrados, personal dado de baja (401), complejos, canchas, reservas, bloqueos y pagos iguales; slug vigente y anterior reutilizables (alta 201 y cambio 200); enlaces 404; segunda eliminación 404; reactivar, editar, contraseña y dueño 404; registro con cantidad. Criterio de hecho: fallo observado.
- [ ] 27.3 RED: falla a mitad deja negocio, slug, conexión y cuentas como antes; fila `DELETE /plataforma/negocios/:id` en la matriz. Criterio de hecho: fallo observado.
- [ ] 27.4 GREEN: `borrarDeNegocio(tx, idNegocio)` en `backend/src/modules/mercadopago/conexionMercadoPago.service.ts` (exige `(3)` tomado) y `timeout` opcional en `conBloqueoDeSlugs` de `backend/src/modules/negocios/direcciones.ts`.
- [ ] 27.5 GREEN: crear `backend/src/modules/negocios/eliminacionNegocio.service.ts` (`(5,0)`, `(3,n)`, fila `FOR UPDATE`, condiciones, slug y marca, borrados, `darDeBaja`; `lock_timeout` 5 s, `timeout` 20 s) y ruta, controlador y esquema en `plataforma.routes.ts`, `plataforma.controller.ts` y `plataforma.dto.ts`. Criterio de hecho: 27.1 a 27.3 en verde.
- [ ] 27.6 HTTP real contra `reservas_prueba` (incluido `DELETE` con cuerpo). Criterio de hecho: resultados registrados.
- [ ] 27.7 REFACTOR, Cierre B y medición; consultar si supera 650.
- [ ] 27.8 (usuario) Commit de T9b1.

## Fase 28: T9b2, carreras de la eliminación (D6, D14, D19, D20; NEG-048)

- [ ] 28.1 Crear `backend/tests/concurrenciaEliminacionNegocio.test.ts` (db), cada caso en los dos órdenes: contra reservar (jugador, invitado, manual), bloquear y alta de empleado. Criterio de hecho: o queda contada y da 409, o se rechaza sin filas.
- [ ] 28.2 En el mismo archivo: contra cambiar el dueño (si elimina primero, 404 sin cuenta nueva; si cambia primero, da de baja al nuevo), contra reactivar (sin estados intermedios) y dos eliminaciones (una 404).
- [ ] 28.3 En el mismo archivo: contra desmarcar "jugado" y contra el pago tardío (`SLOT_TAKEN` y aprobación), en los dos órdenes: si el pago confirma antes, su devolución obligatoria da 409.
- [ ] 28.4 Ejecutar 28.1 a 28.3; lo que falle se observa (RED) y se corrige en los servicios de `backend/src/modules/` (GREEN). Criterio de hecho: en verde en tres corridas, sin interbloqueos y con la ausencia de ciclos de D14 confirmada.
- [ ] 28.5 Cierre B y medición; consultar si supera 650.
- [ ] 28.6 (usuario) Commit de T9b2.

## Fase 29: F5a, cambiar el dueño en pantalla (D25; ADM-072)

- [ ] 29.1 `cambiarDueno` en `frontend/src/api/plataforma.ts` y sus avisos en `frontend/src/utils/plataforma.ts`.
- [ ] 29.2 Crear `frontend/src/components/plataforma/VentanaCambiarDueno.tsx`: cuenta nueva o empleado activo (lo dice si no hay), todos los avisos de D25, errores del servidor sin cerrar.
- [ ] 29.3 Integrar en `PlataformaPage.tsx` y `ListaDeNegocios.tsx`. Guion GF5 (dos variantes) y Cierre F. Medir.
- [ ] 29.4 (usuario) Commit de F5a.

## Fase 30: F5b, eliminar en pantalla (D25; ADM-072)

- [ ] 30.1 `eliminarNegocio` en `frontend/src/api/plataforma.ts` y condiciones visibles en `frontend/src/utils/plataforma.ts`.
- [ ] 30.2 Crear `VentanaEliminarNegocio.tsx` en `frontend/src/components/plataforma/`: avisos (cuentas, conexión, historial, dirección liberada, `aCriterio`, `principal`), nombre escrito para habilitar, sin confirmación si está activo o con impedimentos, rechazo del servidor visible.
- [ ] 30.3 "Eliminar" solo en suspendidos, separada y en color de peligro, en `ListaDeNegocios.tsx`; quitar la fila tras el éxito en `PlataformaPage.tsx`.
- [ ] 30.4 Guion GF5 completo (cada impedimento, devoluciones a criterio, dirección reutilizada) y Cierre F. Medir.
- [ ] 30.5 (usuario) Commit de F5b.

## Fase 31: verificación final

- [ ] 31.1 Cierre B completo, `test:unit` con `DATABASE_URL` inalcanzable y `migrate diff` con código 0; anotar números.
- [ ] 31.2 Cierre F completo y guiones GF1 a GF5 a 360 y 1280 px con teclado.
- [ ] 31.3 Recorrer los criterios de éxito de `openspec/changes/panel-super-admin/proposal.md` (read-only) y los escenarios de las delta specs; anotar lo no verificado (Firefox, lector de pantalla, teléfono real).
- [ ] 31.4 Revisión de aislamiento con `revisor-multitenant` sobre rutas y servicios nuevos (la lanza el coordinador). Criterio de hecho: hallazgos registrados.

## Fase 32: documentación

- [ ] 32.1 Reversa y publicación (orden, reactivar antes de revertir T2, T4 o T5, no revertir T9 con eliminados, respaldo antes del primer uso real) en `docs/operacion/despliegue.md`.
- [ ] 32.2 Glosario, DP-16 y hoja de ruta en `docs/producto/glosario.md`, `docs/producto/decisiones.md`, `docs/producto/hoja-de-ruta.md` y `docs/producto/vision.md`.
- [ ] 32.3 ADR 0002 y visión general en `docs/arquitectura/adr/0002-multi-tenant.md` y `docs/arquitectura/vision-general.md`.
- [ ] 32.4 Skills `.claude/skills/dominio-reservas/SKILL.md`, `.claude/skills/testing-backend/SKILL.md` (dueño de prueba y columna de suspensión) y `.claude/skills/prisma-migraciones/SKILL.md` (migración y restricción nuevas).
- [ ] 32.5 (usuario) Commit: `docs(plataforma): documentar la gestión de negocios`.

## Fase 33: comprobaciones en producción (usuario, solo con un negocio de prueba)

- [ ] 33.1 (usuario) Confirmar el respaldo de Neon vigente antes del primer cambio de dueño o eliminación real.
- [ ] 33.2 (usuario) Crear desde /plataforma un negocio de prueba, nunca usar el real; ingresar como su dueño y cargar una cancha.
- [ ] 33.3 (usuario) Con el negocio de prueba: suspender, revisar el aviso, reactivar, editar, restablecer contraseña y cambiar el dueño.
- [ ] 33.4 (usuario) Eliminar el negocio de prueba y confirmar que el cuerpo del `DELETE` llega a través de Render (si no llega, responde 400 y nada cambia) y que su dirección queda libre.

## Fase 34: archivo

- [ ] 34.1 Fusionar las delta specs en `openspec/specs/negocios/spec.md`, `openspec/specs/administracion/spec.md`, `openspec/specs/autenticacion/spec.md`, `openspec/specs/reservas/spec.md` y `openspec/specs/pagos/spec.md`, aplicando las "Indicaciones para el archivo" de cada una, y comparar requisito por requisito.
- [ ] 34.2 Escribir el reporte de archivo y mover el cambio a `openspec/changes/archive/`.
- [ ] 34.3 (usuario) Commit: `docs(openspec): archivar panel-super-admin y fusionar sus specs`.

## Trazabilidad requisito a tareas

| Requisito | Tareas |
|---|---|
| NEG-001 | 24.1 a 24.4, 25.1 |
| NEG-007 | 1.1 a 1.4, 17.1 a 17.4 |
| NEG-008 | 8.2, 12.1, 13.1, 14.3, 22.1, 25.1, 27.2 |
| NEG-010 | 8.1, 9.2, 7.3, 31.4 |
| NEG-019 | 6.5, 7.3 |
| NEG-022 | 2.1 a 2.4 |
| NEG-028 | 13.1, 27.2 |
| NEG-032 | 15.2, 15.6 |
| NEG-040 | 21.1, 21.2, 22.1, 22.2 |
| NEG-042 | 8.1 a 8.4, 9.1 a 9.3, 25.1 |
| NEG-043 | 7.4, 10.1, 12.1 a 12.5 |
| NEG-044 | 6.1 a 6.5, 7.3, 11.1 a 11.4 |
| NEG-045 | 13.1 a 13.3 |
| NEG-046 | 14.1 a 14.5 |
| NEG-047 | 22.1 a 22.5, 23.1 a 23.5, 28.2 |
| NEG-048 | 24.1, 26.1 a 26.3, 27.1 a 27.6, 28.1 a 28.4 |
| ADM-009 | 15.1, 15.3 |
| ADM-052 | 7.1, 7.2 |
| ADM-057 | 15.3 |
| ADM-066 | 18.3, 18.4 |
| ADM-067 | 18.1, 18.2, 18.5 |
| ADM-068 | 18.4 |
| ADM-070 | 15.1, 16.1 a 16.5 |
| ADM-071 | 17.1 a 17.4 |
| ADM-072 | 19.1 a 19.4, 20.1 a 20.4, 29.1 a 29.3, 30.1 a 30.4 |
| ADM-073 | 18.1 a 18.6 |
| AUT-039 | 3.1 a 3.3, 4.1 a 4.4, 5.1 a 5.4, 22.1, 23.2, 27.2 |
| AUT-040 | 6.1, 8.2, 12.2, 13.2, 14.4, 22.3, 27.3 |
| RES-001 | 10.1, 10.4, 25.2, 25.4 |
| RES-010 | 25.2, 25.4 |
| RES-016 | 6.5, 10.1, 10.4 |
| RES-023 | 2.4, 10.1, 10.4 |
| RES-028 | 25.2, 25.4 |
| RES-034 | 15.5 |
| PAG-007 | 2.1, 2.2 |
| PAG-017 | 2.2, 26.1, 26.3, 28.3 |

Decisiones de diseño: D1 (fases 3 a 5), D2 y D3 (6), D4 (7), D5 (12, 25), D6 (10, 11, 26, 28), D7 (riesgos aceptados, sin tarea de código), D8 (2), D9 (1, 8, 12, 22), D10 (8, 9), D11 (1), D12 (13), D13 (14), D14 (10, 12, 14, 22, 23, 27, 28), D15 (21), D16 (22, 23, 25), D17 (24), D18 (9, 27), D19 (27), D20 (26), D21 (25), D22 (12 a 14, 22, 27), D23 (15), D24 (16, 17, 19), D25 (17, 19, 20, 29, 30), D26 a D28 (18), D29 (15). Puntos abiertos del diseño: deriva del `CHECK` (24.4), cuerpo del `DELETE` en Render (27.6, 33.4), `fieldset` (18.3) e interbloqueos (10, 23.5, 28.4).
