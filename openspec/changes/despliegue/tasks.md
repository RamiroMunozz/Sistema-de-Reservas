# Tareas: despliegue (N.º 25)

Desglose de `proposal.md`, `design.md` (D1 a D21) y las delta specs de `negocios` (NEG-041), `administracion` (ADM-069) y `canchas` (CAN-013). La fuente técnica es `design.md`: las tareas citan sus decisiones por número. RES-050 no se crea: el error de carga está en CAN-013.

Orden: T1, T2a, T2b, T3, Docs, Publicación y Archivo. Un commit del usuario por tramo en `desarrollo`, sin PR.

**Dependencia previa a T1:** el orquestador confirma los nombres de los dos servicios de `render.yaml` (el diseño propone `turnos-canchas-api` y `turnos-canchas-web`). Sin esa confirmación no se escriben las direcciones.

## Review Workload Forecast

Líneas agregadas más borradas, con pruebas y documentación, sin `openspec/`.

| Tramo | Contenido | Estimado | Riesgo contra 400 |
|---|---|---|---|
| T1 | Compilación, `render.yaml` y CI | 90-130 | Bajo |
| T2a | Reglas y servicio de la carga inicial | 280-380 | Alto |
| T2b | Conversación, consola y script | 260-360 | Medio |
| T3 | Aviso global y `BookingsPage` | 150-220 | Bajo |
| Docs | Guía, variables y hoja de ruta | 150-250 | Bajo |

| Campo | Valor |
|---|---|
| Líneas estimadas | 930 a 1.340 |
| Riesgo contra el presupuesto de 400 | Alto: T2a y T2b están cerca del límite, y los tramos de este repositorio suelen superar lo estimado |
| PR encadenados recomendados | Sí, como commits secuenciales por tramo en `desarrollo`, sin PR |
| División sugerida | T1, T2a, T2b, T3 y Docs |
| Estrategia de entrega | ask-on-risk |
| Estrategia de cadena | No hay PR: un commit por tramo (se registra como stacked-to-main, práctica del proyecto) |

Decision needed before apply: Yes
Chained PRs recommended: Yes
Chain strategy: stacked-to-main
400-line budget risk: High

No se pide `size:exception` por adelantado. Cada tramo se mide antes de su commit con `git diff --numstat` más los archivos sin seguimiento; si supera 400, se consulta al usuario. Nunca se recortan pruebas.

### Unidades de trabajo

| Unidad | Commit | Prueba específica | Verificación en ejecución | Reversa |
|---|---|---|---|---|
| T1 | `build(despliegue): compilar para producción y declarar los servicios de Render` | `npm run build` y `test -f dist/server.js` | El backend compilado responde en la ruta de salud | `git revert` del tramo |
| T2a | `feat(negocios): agregar la carga inicial de una base nueva` | `npm run test:db -- tests/cargaInicial.test.ts` | N/A: sin punto de entrada hasta T2b | Independiente de T1 |
| T2b | `feat(negocios): ejecutar la carga inicial desde la consola` | `npm run test:unit -- tests/flujoCargaInicial.test.ts` | Ensayo en PowerShell contra una base local temporal | Se revierte antes que T2a |
| T3 | `feat(frontend): avisar que el servidor está iniciando y permitir reintentar la carga` | `npm run build` | Guion del navegador con proxy lento | Solo frontend |
| Docs | `docs(despliegue): agregar la guía de publicación y las variables de producción` | N/A: solo texto | N/A: se prueba al publicar | Solo documentación |

### Comprobaciones

- **Backend** (desde `backend/`): `npx tsc --noEmit`, `npm run test:unit` y `npm run test:db` contra la base descartable `reservas_prueba` (puerto 5434), con `DATABASE_URL` y `DATABASE_URL_PRUEBA` definidas y la semilla recargada. Sin la segunda variable se omiten pruebas y parece verde sin serlo.
- **Frontend** (desde `frontend/`): `npm run lint`, `npm run build`, `npm run verificar:paleta`, `npm run verificar:contraste` y `npm run verificar:temas`.
- **Reglas:** TDD estricto en backend (RED observado y registrado, GREEN, REFACTOR); cero `any`; textos en español neutro; los mensajes se copian literalmente de las specs. Los agentes no commitean ni publican. El resultado de cada tramo se registra en `apply-progress.md` del cambio.

### Cobertura

| Requisito o escenario | Tareas |
|---|---|
| NEG-041: carga correcta, cuentas utilizables, segunda ejecución, base con datos, falta `principal`, fallo a mitad, dos simultáneas | 2.4 a 2.7 |
| NEG-041: datos inválidos, correos iguales | 2.2, 2.3, 3.2, 3.3 |
| NEG-041: confirmación de contraseña, sin confirmación, secretos en la salida, conexión ingresada | 3.2 a 3.8 |
| ADM-069: servidor dormido, respuesta rápida, varios pedidos, pedido fallido, accesibilidad | 4.1 a 4.3, 4.7, 6.10 |
| CAN-013: error de carga, reintento, fallo al volver a cargar, fallo de una cancha, negocio sin canchas | 4.4, 4.5, 4.8 |
| CAN-013: filtro, opciones, deporte que desaparece, página del negocio, negocio inexistente, rutas propias (regresión) | 4.8 |
| Criterios de éxito de la propuesta | 1.3 a 1.6, 6.2 a 6.13 |

## Fase 1: T1, compilación, blueprint y CI

- [x] 1.1 (usuario) Commitear la planificación. Mensaje sugerido: `docs(openspec): planificar despliegue con propuesta, specs, diseño y tareas`.
- [x] 1.2 Línea de base: `tsc`, `test:unit`, `test:db` y los cinco comandos del frontend; anotar rama, commit y resultados en `openspec/changes/despliegue/apply-progress.md`.
- [x] 1.3 RED: borrar la carpeta local `backend/dist`, ejecutar `npm run build` y registrar que emite `dist/src/server.js` y que no existe `dist/server.js`.
- [x] 1.4 GREEN (D1): crear `backend/tsconfig.build.json`, cambiar `build` en `backend/package.json` y agregar `scripts/**/*` al `include` de `backend/tsconfig.json`; comprobar `dist/server.js`, sin `dist/src`, y que `npm start` contra `reservas_prueba` responde 200 en la ruta de salud.
- [x] 1.5 Crear `render.yaml` según D5 a D8 (sin secretos ni variables de Mercado Pago), con los nombres confirmados por el orquestador; verificar el formato contra la documentación vigente del blueprint de Render.
- [x] 1.6 Agregar a `.github/workflows/ci.yml` los pasos de D4: compilar para producción y arrancar el backend compilado antes de las pruebas `db`.
- [x] 1.7 REFACTOR y cierre: `tsc`, `test:unit`, `test:db` y `build`; revisar el diff en busca de secretos y medir las líneas.
- [x] 1.8 (usuario) Commit: `build(despliegue): compilar para producción y declarar los servicios de Render`.

## Fase 2: T2a, reglas y servicio de la carga inicial (NEG-041)

- [x] 2.1 Verificar con Context7 (Prisma 5.22) las opciones de la transacción interactiva, `datasourceUrl` y `migrate deploy` por CLI; anotar lo no confirmado. (Context7 no disponible: comprobado en los tipos instalados y en ejecución)
- [x] 2.2 RED: crear `backend/tests/cargaInicialReglas.test.ts` (`unit`): correo mal formado, contraseña débil, cuenta sin teléfono, nombre de negocio inválido, complejo sin nombre o sin dirección, textos que quedan vacíos al recortar, topes 150, 255 y 30, teléfono del complejo vacío como ausente, correos iguales con distintas mayúsculas o espacios (error en `dueno.email`) y `leerDestino` sin credenciales y con cadenas mal formadas.
- [x] 2.3 GREEN: crear `backend/src/modules/negocios/cargaInicial.dto.ts` (D10), reutilizando `registerSchema` y `nombreNegocioSchema`.
- [x] 2.4 Crear `backend/tests/cargaInicial.test.ts` (`db`) con base temporal propia (nombre aleatorio, `migrate deploy`, borrado al final) y registrarlo en `backend/tests/clasificacion/archivosConBase.ts`.
- [x] 2.5 RED en ese archivo: carga correcta (slug, estado, política, tema y seña intactos, contraseñas como hash); segunda ejecución con otros datos; negativa con solo un usuario, solo un complejo, un segundo negocio o sin `principal`, sin cambios; fallo al escribir el complejo, sin cambios; dos cargas simultáneas con dos clientes (una carga y la otra se niega); ingreso de ambas cuentas y alta de una cancha por la API.
- [x] 2.6 GREEN: crear `backend/src/modules/negocios/cargaInicial.service.ts` con `motivoDeNegativa` y `cargarBaseNueva` según D11 (hashes antes de la transacción, `lock_timeout`, bloqueo `(6, 0)`).
- [x] 2.7 Comprobar por mutación que, sin el bloqueo, falla la prueba de cargas simultáneas; restaurar y anotar el resultado.
- [x] 2.8 REFACTOR: anotar el espacio de bloqueo 6 en `backend/src/modules/negocios/direcciones.ts` y limpiar sin cambiar comportamiento.
- [x] 2.9 Cierre: `tsc`, `test:unit` y `test:db` completos, sin omitidas, y medir las líneas.
- [x] 2.10 Lanzar el agente `revisor-multitenant` sobre el diff y resolver o registrar sus hallazgos.
- [x] 2.11 (usuario) Commit: `feat(negocios): agregar la carga inicial de una base nueva`.

## Fase 3: T2b, conversación, consola y script (depende de T2a)

- [x] 3.1 Verificar con Context7 (Node 24) `readline` con `terminal`, `historySize` y salida silenciada. (Context7 no disponible: comprobado en los tipos instalados y en ejecución)
- [x] 3.2 RED: crear `backend/tests/flujoCargaInicial.test.ts` (`unit`, con `Consola` y cliente falsos, y `vi.mock` que lanza si se importa `core/config/prisma.js`): se usa la cadena ingresada y no la del entorno; negativa antes de pedir datos; repetición de un campo inválido; contraseña que no coincide; correos iguales; resumen con servidor, base, negocio, complejo y correos; sin escribir `CARGAR` no se llama al servicio; resultados `CARGADA`, `NEGADA`, `CANCELADA` y `ERROR`.
- [x] 3.3 RED en el mismo archivo: cada código de D15 y el error sin código dan su mensaje; en toda salida (éxito, negativa, cancelación, error de conexión y de escritura) no aparecen las contraseñas, la cadena ni `error.message`.
- [x] 3.4 GREEN: crear `backend/scripts/flujoCargaInicial.ts` (D12, D13 y D15).
- [x] 3.5 Crear `backend/scripts/consola.ts` (D14): entrada visible y oculta, negativa sin TTY con código 1 y Ctrl+C con código 130.
- [x] 3.6 Crear `backend/scripts/carga-inicial.ts` y el script `carga:inicial` en `backend/package.json`; comprobar que sin terminal interactiva sale con código 1.
- [x] 3.7 REFACTOR y cierre: `tsc` (cubre `scripts`), `test:unit`, `test:db` y `build` (sin `scripts` en `dist`); medir las líneas.
- [x] 3.8 (usuario) Ensayo en PowerShell con `npm run carga:inicial` contra una base local temporal ya migrada (la prepara y la borra el agente): entrada oculta, flecha arriba sin recuperar secretos, confirmación, carga y segunda ejecución negada.
- [x] 3.9 (usuario) Commit: `feat(negocios): ejecutar la carga inicial desde la consola`.

## Fase 4: T3, aviso global y errores de carga (ADM-069, CAN-013)

- [x] 4.1 Verificar con Context7 `getAdapter` de la versión instalada de axios, y `useSyncExternalStore` y `popover` con React 19. (Context7 no disponible: comprobado en el código instalado y en ejecución)
- [x] 4.2 Crear `frontend/src/api/esperaServidor.ts` (D16) y aplicarlo en `frontend/src/api/axios.ts` y `frontend/src/api/sesion.ts`, sin cambiar tiempos máximos ni reintentos.
- [x] 4.3 Crear `frontend/src/components/AvisoServidorIniciando.tsx` (D17) y montarlo una vez en `frontend/src/App.tsx`.
- [x] 4.4 En `frontend/src/pages/BookingsPage.tsx` (D18): `errorDeCarga`, orden de estados, mensajes literales de CAN-013 y "Reintentar" de 44 px como mínimo.
- [x] 4.5 En el mismo archivo: `null` para la consulta de turnos fallida, con su aviso y "Reintentar" por cancha.
- [x] 4.6 Cierre estático: los cinco comandos del frontend y medir las líneas.
- [x] 4.7 Guion del navegador G1 (ADM-069), con un proxy lento fuera del repositorio: espera de 40 s, respuesta rápida, tres pedidos que terminan de a uno, fallo con el aviso a la vista y sin repetición, renovación de sesión lenta, `<dialog>` abierto, foco en un campo, anuncio en la región `status`, cinco temas y 360 px.
- [x] 4.8 Guion del navegador G2 (CAN-013): error 500 y sin respuesta, reintento con éxito y con fallo, cambio de fecha con fallo, fallo de una sola cancha, negocio sin canchas, y regresión del filtro por deporte, negocio inexistente y rutas propias.
- [ ] 4.9 (usuario) Commit: `feat(frontend): avisar que el servidor está iniciando y permitir reintentar la carga`.

## Fase 5: Docs

- [x] 5.1 Escribir `docs/operacion/despliegue.md`, guía paso a paso: blueprint, conexión directa de Neon (D8), comparación de direcciones y sus síntomas (D7), carga inicial en PowerShell sin compartir el enlace antes, elección de "pago en el lugar", Mercado Pago de prueba con la generación y el respaldo de la clave (D6) y medición de `TRUST_PROXY` (D9).
- [x] 5.2 En la misma guía: respaldo y restauración (D21), reversa, migraciones compatibles con el código anterior (D2), límites que se reinician al despertar y consumo de los planes gratuitos.
- [x] 5.3 Actualizar `docs/operacion/variables-entorno.md` con las variables de producción, sin valores secretos, y `docs/producto/hoja-de-ruta.md` con el estado del N.º 25.
- [ ] 5.4 (usuario) Commit: `docs(despliegue): agregar la guía de publicación y las variables de producción`.

## Fase 6: Publicación

Sigue "Orden de publicación" del diseño. Los secretos se escriben solo en los paneles o en la terminal del usuario, nunca en el chat ni en el repositorio.

- [x] 6.1 (usuario) Crear el proyecto de Neon en Virginia y la cuenta de Render, y conectar GitHub.
- [ ] 6.2 (usuario) Confirmar que el proyecto de Neon es PostgreSQL 16 y copiar la conexión directa (sin pooler), agregando el `connect_timeout` de D8.
- [ ] 6.3 (agente) Comprobar la CI en verde en `desarrollo` con todos los tramos.
- [ ] 6.4 (usuario) Integrar `desarrollo` en `main` por fast-forward y publicar.
- [ ] 6.5 (usuario) Crear el blueprint desde `main`, pegar `DATABASE_URL` y comprobar que las migraciones se aplican y los dos servicios publican; anotar si hubo que quitar `channel_binding`.
- [ ] 6.6 (usuario) Comparar las direcciones asignadas con `render.yaml`. Si difieren, (agente) corrige el archivo y (usuario) lo commitea y publica.
- [ ] 6.7 (usuario) Comprobar la ruta de salud y ejecutar enseguida `npm run carga:inicial` en PowerShell.
- [ ] 6.8 (usuario) Ingresar con las dos cuentas, elegir "pago en el lugar", crear una cancha y comprobar que las cuentas de la semilla no ingresan.
- [ ] 6.9 (usuario, guiado) Medir `TRUST_PROXY` según D9. Si el valor cambia, (agente) actualiza `render.yaml` y (usuario) lo publica.
- [ ] 6.10 (usuario, guiado) Desde el celular con datos móviles y con el servidor dormido: aviso a los 5 s, sesión conservada, recarga de una ruta interna sin 404, registro, reserva, "Mis reservas" y la reserva en la grilla del dueño. Si Render responde su página de carga en lugar de esperar, consultar antes de ampliar el alcance.
- [ ] 6.11 (usuario) Hacer un respaldo de Neon y ensayar su restauración según D21; guardarlo fuera del repositorio.
- [ ] 6.12 (usuario, opcional) Crear la aplicación de prueba de Mercado Pago, cargar las cuatro variables, conectar al vendedor, probar un pago con el servidor dormido y confirmar que las variables sobreviven a otra sincronización del blueprint.
- [ ] 6.13 (agente) Confirmar que no hay secretos en el repositorio y registrar en `openspec/changes/despliegue/apply-progress.md` lo verificado, los puntos abiertos del diseño y lo que no se pudo probar.

## Fase 7: Archivo

- [ ] 7.1 (agente) Fusionar las deltas en `openspec/specs/negocios/spec.md` (NEG-041), `openspec/specs/administracion/spec.md` (ADM-069) y `openspec/specs/canchas/spec.md` (CAN-013), y mover el cambio a `openspec/changes/archive/` con su `archive-report.md`.
- [ ] 7.2 (agente) En `docs/producto/hoja-de-ruta.md`: marcar el N.º 25; anotar que el N.º 22 debe numerar desde NEG-042 y ADM-070, que un negocio dado de alta por la plataforma no tiene complejo y que la rotación de la clave de cifrado sigue pendiente. Sin editar la carpeta del cambio `panel-super-admin`.
- [ ] 7.3 (usuario) Commit: `docs(openspec): archivar despliegue y fusionar sus specs`.
