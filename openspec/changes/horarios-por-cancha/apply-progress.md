# Progreso de aplicación: horarios-por-cancha (N.º 14)

Modo: TDD estricto (backend), artefactos `hybrid`. Última actualización: 2026-12-17 (T3).

## Hecho

- Fase 0 completa (0.1 a 0.5): línea de base antes de tocar código: `tsc` sin errores, `test:unit` 1252 de 1252 (56 archivos), `npm test` contra `reservas_prueba` 1680 de 1680 (81 archivos), lint y build del frontend correctos. Recuento de D5: 54 líneas en 21 archivos y 50 en 13.
- T1a (tareas 1.1 a 1.10) aplicado y sin commitear: `backend/src/modules/courts/horarios.ts` (nuevo, 144 líneas) y `backend/tests/horarios.test.ts` (nuevo, 316 líneas, 32 casos).
- Verificación del tramo: `test:unit` con `DATABASE_URL` inalcanzable 1284 de 1284 (57 archivos); `tsc --noEmit` sin errores.

- T1b1 (tareas 2.1 a 2.5) aplicado y sin commitear: solo horas de datos en `anticipacionReserva.test.ts` (`:165`, `:174`, `:186`, `:200`, `:232`, `:233`), `reservaCuentaSegunPolitica.test.ts` (`:227`) y `validacionReservas.test.ts` (`:731`); sin cambios en código de producción. Sin RED propio (D5). Verificación: `tsc` sin errores, `test:unit` 1284 de 1284 (igual que antes), `npm test` 1712 de 1712 (82 archivos; 1680 de la base más las 32 de T1a). Líneas del tramo: 48.

- T1b2 (tareas 3.1 a 3.7) aplicado y sin commitear: `booking.service.ts` (paso 3 "dentro del horario" de `validarTurnoReservable`, `schedules` en el `include`, punto de enganche del N.º 15), 18 casos en `validacionReservas.test.ts`, 2 en `reservaInvitadoCrear.test.ts`, `horarioReservasRutas.test.ts` nuevo (32 casos con base, registrado en `archivosConBase.ts`), `include` esperado en `reservaCuentaSegunPolitica.test.ts` y ajuste de "solapamiento parcial" en `concurrenciaReservas.test.ts` (fuera del recuento de D5: la reserva de 2 horas se inserta directo). Verificación: `tsc` sin errores, `test:unit` 1284 a 1304, `npm test` 1712 a 1764 (83 archivos). Líneas del tramo: 411 (sobre 400; se consulta antes del commit). Pendientes: 3.8 (orquestador) y 3.9 (usuario).

- T2a1 (tareas 4.1 a 4.4) aplicado y sin commitear: `turnosDelDia` y `TurnoGenerado` en `horarios.ts` (D6), `marcarDisponibilidad` (nueva, exportada) y `getCourtAvailability` sobre el módulo en `court.service.ts` (todas las filas de la cancha, sin el bucle propio ni la regla duplicada), 13 casos en `horarios.test.ts` (45 en total) y 13 en `disponibilidad.test.ts` (20 en total; fixture existente con `dayOfWeek: 3`). Verificación: `tsc` sin errores, `test:unit` 1304 a 1329 (57 archivos); `npm test` completo no corrido (lo hace 4.12). Líneas del tramo: 375 (altas + bajas; 148 de `disponibilidad.test.ts` y 113 de `horarios.test.ts`). Pendiente: 4.13 y 4.14.

- T2a2 (tareas 4.5 a 4.12) aplicado y sin commitear (T2a1 ya está en `be9b96d`): `ventanasDelDia` y `VentanaDelDia` en `horarios.ts` (D8); `ocupacion.ts` sin `horarioDelDia` ni constantes en horas enteras, con `minutosOfrecidosDelDia` sobre las ventanas, `minutosEnVentanas`, `repartirEnHorario` (parte antes de las 24:00 al día de inicio, el resto corrido al día siguiente) y `agruparOcupacion` que acepta el turno del día anterior al período solo para `minutosEnHorario` del primer día y de su cancha y descarta la parte de afuera del último día; `CanchaParaOcupacion.schedules` es `ReadonlyArray<FilaHorario>`; `obtenerOcupacion` consulta desde el día anterior al período y selecciona `slotDurationMinutes`; rótulos de `GraficosDelTablero.tsx` y `TarjetasDelTablero.tsx`. Pruebas: 7 casos en `horarios.test.ts` (52), 10 nuevos y 1 reescrito en `ocupacion.test.ts` (38), 2 con base en `ocupacionRutas.test.ts` (25). Verificación: `tsc` sin errores, `test:unit` 1329 a 1346 (57 archivos), `npm test` 1789 a 1808 (83 archivos), lint y build del frontend correctos. Líneas del tramo: 404 (altas + bajas; ligeramente sobre 400, se informa antes del commit). Pendiente: 4.13 (orquestador) y 4.14 (usuario).

- T2b2 (tareas 5.6 a 5.9) aplicado y sin commitear: `reemplazarHorarios` (D11: `buscarCanchaPropia`, `conBloqueoDeCancha`, `deleteMany` y `createMany`, conteo con `filtroReservaFutura` y `validarTurno`) y `schedules` en `listarComplejos` (D12) en `admin.service.ts`; controlador y `PUT /courts/:id/horarios` detrás de `soloDueno`; `horariosCanchaRutas.test.ts` nuevo con base (31 casos, registrado en `archivosConBase.ts`); `complejosAdmin.test.ts` ajustado a `schedules`. Verificación: `tsc` sin errores, `test:unit` 1381 de 1381, `npm test` 1843 a 1874 (85 archivos). Líneas del tramo: 570 (84 de código y 486 de pruebas), sobre 400: se informa antes del commit. Falta 5.10 (orquestador) y 5.11 (usuario).
- T2b1 (tareas 5.1 a 5.5) aplicado y sin commitear: `DiaDeLaSemana`, `ErrorDeSemana`, `MENSAJE_VENTANA_CORTA`, `MENSAJE_SUPERPOSICION` y `validarSemana` en `horarios.ts` (D10); `horariosSchema` y `HorariosDTO` en `admin.dto.ts` (D9) con `horaSchema`, `duracionSchema`, `diaSchema`, `diaCompleto` y `aDiaDeLaSemana`; 12 casos nuevos en `horarios.test.ts` (64) y `horariosDto.test.ts` nuevo (23 casos). Verificación: `tsc` sin errores, `test:unit` 1346 a 1381 (58 archivos). Líneas del tramo: 413 (altas), ligeramente sobre 400; se informa antes del commit. Sin ruta, servicio ni controlador (T2b2: 5.6 a 5.11).

- T3 (tareas 6.1 a 6.7) aplicado y sin commitear (frontend, sin pruebas automáticas): tipos `VistaHorario`, `RespuestaHorarios` y `schedules` en `CanchaAdmin` (`types/index.ts`); `utils/horarios.ts` nuevo (100 líneas: copia de `turnosDelDia`, `HORARIO_POR_DEFECTO`, `DURACIONES_PERMITIDAS`, `minutosDeTexto`, `textoDeMinutos` y `cruzaLaMedianoche`); `utils/grillaDelDia.ts` nuevo (84 líneas: `filasDeLaGrilla` y `celdaDeLaGrilla` con la precedencia de ADM-012); `reemplazarCancha` conserva `schedules`; `AdminDashboard.tsx` sin `timeSlots` ni `getBookingForSlot`: filas por unión, celdas "En curso" y "Fuera de horario" del mismo alto que "Libre", aviso "No hay turnos para este día." y turno manual con los turnos de la cancha, `endTime` real y "La cancha no tiene turnos este día.". Verificación: `tsc --noEmit` sin errores, `lint` sin errores, `build` correcto. Líneas del tramo: 361 (sin partir). Pendiente: 6.8 y 6.9 (orquestador, G1) y 6.10 (usuario). Sin guiones del navegador todavía.

## RED observado

- T2b2: 5.6 RED 28 de 31 fallan (404 de Express; `schedules` ausente), 3 pasan por accidente (404 igual, 401/403, aislamiento del listado); `complejosAdmin.test.ts` RED 2 de 6; GREEN 31 de 31 y 6 de 6; también 31 de 31 con `TZ=America/Argentina/Buenos_Aires` (línea de comandos).
- T2b1: 5.1 6 de 64 fallan por aserción (stub `[]`); 5.3 15 de 21 fallan por aserción (esqueleto que acepta todo); GREEN 5.2 64 de 64 y 5.4 23 de 23. Zod 4.4.3: el `superRefine` del objeto corre tras un fallo de `regex` o `refine` y no corre tras un error de tipo; el diseño no depende de eso (`diaCompleto`).
- T2a2: 4.5 6 de 7 fallan por aserción (stub `[]`; pasa por accidente el día cerrado sin madrugada); 4.7 9 de 38 fallan (el 08:30 a 22:30 con 840 pasa por accidente: truncar a horas enteras da lo mismo); 4.9 1 de 25 falla (`minutosEnHorario` 0 en lugar de 60; el 840 por día pasa por accidente); GREEN 4.6 52 de 52, 4.8 38 de 38 y 4.10 25 de 25.
- T2a1: 4.1 11 de 11 casos nuevos fallan por aserción (stub `[]`); 4.3 9 de 20 fallan (los de 60 y 15 minutos y el día cerrado pasan por accidente con el código viejo); GREEN 4.2 45 de 45 y 4.4 20 de 20.
- T1b2: 3.1 10 de 18 fallan por la razón esperada; 3.2 los 2 casos dan 201 en lugar de 400; 3.3 27 de 32 fallan (rechazos con 201, válidos posteriores con 409); 3.5 falla tras 3.4 por el `toEqual` y se ajusta.

- Conversiones y `vistaDeFila`: 5 de 6 fallan por aserción con esqueletos neutros.
- `horarioDelDia`: 6 de 7 (pasó por accidente "apertura igual al cierre").
- `filaAplicable`: 6 de 7 (pasó por accidente el cierre `00:00`).
- `validarTurno`: 12 de 13 (los casos válidos pasan por accidente con el esqueleto).

## Pendiente y decisión

- **Tamaño de T1a: 460 líneas (altas), sobre las ~280-340 previstas y sobre el presupuesto de 400.** Por la regla del cambio se detuvo antes del commit y se consulta: commitear T1a como un solo tramo (`size:exception`, 316 líneas son pruebas) o partir en funciones de validación y conversiones. No se recortó nada.
- 1.11 y 2.6 (commits del usuario) pendientes. Sigue T1b2 (fase 3).

## Desvíos del diseño

- T2b1: `horariosSchema` no usa `.length(7)` en el arreglo (D9 lo tenía): con él y el `superRefine` un cuerpo de 5 días informaba el error dos veces; ahora lo informa solo el `superRefine`. El `refine` de la duración comprueba el múltiplo de 15 solo cuando el valor es entero y está en rango, para que 10 y 250 informen un único error. `diaCompleto` también exige `dayOfWeek` entero de 0 a 6. Sin cambios de contrato ni de mensajes.
- Tipo auxiliar `FilasDeHorario = ReadonlyArray<FilaHorario> | undefined` y `VistaHorario` ya declarado en T1a (D12 lo ubicaba en T2b). Sin cambio de comportamiento.
- La RED de 1.4 se observó junto con la de 1.2 (los esqueletos eran independientes); el resto sigue RED, GREEN en orden.
- T2a2: el reparto del turno que cruza la medianoche usa `desplazarFecha` en `ocupacion.ts` (sin dependencia nueva); la consulta resta un día entero con una constante `MS_POR_DIA` local en `admin.service.ts`. Sin desvíos de comportamiento respecto de D8.

- T3: sin RED (frontend, sin pruebas automáticas). Desvíos: `celdaDeLaGrilla` recibe el turno completo (`TurnoDelDia`) en la celda `libre` y las filas son minutos de inicio (como pide la tarea 6.3); `manualTime` guarda el `inicio` ISO y arranca vacío (el turno efectivo se deriva en cada render). Sin otros desvíos.

- T3, verificación G1 (6.8 y 6.9, 2026-12-17): datos de prueba cargados en `reservas_prueba` y guion G1 correcto en Chromium (ver 6.8 y 6.9 en `tasks.md` para ids, limpieza y mediciones). Observación sin corregir: la grilla del dueño toma `schedules` de `GET /admin/complexes` al cargar; un cambio de horario hecho por fuera (SQL u otra sesión) no se ve hasta recargar la página (esperable; el editor de T5 aplicará la respuesta del `PUT` con `reemplazarHorarios`). Sin defectos de código encontrados.
