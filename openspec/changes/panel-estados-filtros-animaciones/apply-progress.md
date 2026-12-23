# Avance de aplicación: panel-estados-filtros-animaciones

Modo: estándar (TDD estricto no aplica: sin backend y sin runner de pruebas en el frontend). Entrega: stacked-to-main, un commit del usuario por tramo en `desarrollo`.

## Fase 0

- 0.1: hecho por el usuario en `75ba403`.
- 0.5: rama `desarrollo`, árbol limpio en `9856d62` y base descartable encendida. Línea de base correcta: lint, `tsc -b`, `vite build`, `verificar:paleta` (0), `verificar:contraste` y `verificar:temas`.
- 0.6: pendiente (la mide el orquestador en el navegador sobre una compilación de la versión base).

## T1a: colores por estado

### Ajuste por decisión del usuario (2026-12-23)

El tinte al 8 % se notaba poco. La tarjeta usa ahora fondo y borde propios y opacos por tema y estado (D1). Reemplaza lo anterior sobre tintes, `componer` y opacidad de las tablas de abajo, que quedan como registro del primer paso.

| Archivo | Cambio |
|---|---|
| `frontend/src/index.css` | Seis tokens `--tema-tarjeta-*` en los cinco temas y su puente `@theme inline` |
| `frontend/src/utils/estilosEstado.ts` | `TARJETA` con clases de los tokens, sin opacidad; comentario actualizado |
| `frontend/scripts/contraste.mjs` | Sin lectura de opacidad ni composición; tokens y pares de la tarjeta |
| `frontend/src/components/TarjetaReservaGrilla.tsx` | Registro: `focus-visible:after:ring-inset`, agregado por el orquestador porque el anillo se recortaba; sin más cambios |
| `specs/administracion/spec.md`, `design.md`, `proposal.md`, `tasks.md` | ADM-063, ADM-060, D1, D2 y tareas 1.1, 1.6 a 1.8 y 1.11 sin el tinte |

Verificación del ajuste: eslint y `tsc -b` sin errores; `vite build` sin `VITE_API_URL` correcto (CSS 40,15 kB, JS 460,18 kB); paleta 0; contraste en verde en los cinco temas (mínimo en texto de tarjeta 4,55, `neutro` sobre jugada en Lino); coherencia de temas correcta; fallo provocado (color de jugada de Lino: 4,04) y token quitado dan código 1, deshechos; el CSS compilado genera las seis clases con las variables del tema y declara los 30 valores.

Riesgo: con el puntero encima, el icono de WhatsApp sobre la jugada de Lino da 2,98:1 (cálculo; mínimo 3:1). El script no mide el estado con puntero encima. Pendiente de revisar en G1.

Hechas: 1.1 a 1.9 y 1.12. Pendientes: 1.10 y 1.11 (orquestador) y 1.13 (commit del usuario).

### Cambios

| Archivo | Líneas (+/-) | Contenido |
|---|---|---|
| `frontend/src/utils/estilosEstado.ts` | 14 / 1 | Tabla `TARJETA`, `clasesTarjetaReserva` y `COMPLETED` en tono `info` |
| `frontend/src/components/TarjetaReservaGrilla.tsx` | 33 / 16 | Propiedades `estado` y `palabraEstado`, línea de estado, nombre accesible y medidas en píxeles |
| `frontend/src/pages/AdminDashboard.tsx` | 8 / 3 | "Jugada", propiedades nuevas de la tarjeta y botón compacto de WhatsApp en 24 px |
| `frontend/scripts/contraste.mjs` | 58 / 5 | Lectura de los tintes desde el código, `componer` y pares sobre el tinte |

Total: 138 líneas (113 altas y 25 bajas), dentro de la estimación de 120 a 170 y del presupuesto de 400.

### Verificación (desde `frontend/`)

| Comprobación | Resultado |
|---|---|
| `eslint .` | Sin errores |
| `tsc -b` | Sin errores |
| `vite build` sin `VITE_API_URL` | Correcto (CSS 38,98 kB, JS 460,07 kB) |
| `node scripts/clases-paleta.mjs` | Total 0 |
| `node scripts/contraste.mjs` | Todos los pares cumplen en 5 temas. Mínimo sobre tinte en texto: 4,67 (`neutro` sobre aviso, Cacao) |
| `node scripts/coherencia-temas.mjs` | Temas coherentes (5 temas, 4 rutas fijas, 22 casos) |
| 1.7: tinte de aviso al 10 % | Código 1: `neutro / aviso 10 % sobre superficie` 4,46 (mín 4,5) en Cacao; deshecho |
| Fallo adicional: tinte de información sin opacidad | Código 1: "se esperaban los tintes ... y se encontraron 2"; deshecho |
| 1.8: CSS compilado | `.bg-{exito,aviso,info}\/8` emiten `color-mix(in oklab, var(--tema-*) 8%, transparent)`; `.border-{exito,aviso,info}` usan la variable del tema sin mezcla |
| "Completada" en `frontend/src` | Sin apariciones |
| `git diff --check` | Sin avisos |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `node scripts/contraste.mjs`: código 0; con fallo provocado, código 1 |
| Verificación en ejecución | Pendiente: guiones G1, G2 y G3 (orquestador) |
| Reversa | `git revert` del commit del tramo (los cuatro archivos de la tabla) |

### Desvíos

- 1.8 pide `color-mix` en borde y fondo; según D1 el borde es pleno, así que la mezcla existe solo en el fondo.
- D3 no menciona el icono del titular: pasó de `size-3.5` a `size-[14px]` (igual a tamaño normal) para que con letra del navegador al 150 % no agrande la línea por encima de los 16 px.

### Sin verificar

- Todo lo visual: tarjeta de 96 px y filas de 113 px, texto al 125 % y 150 %, escala de grises, anillo de foco (D4; `focus-visible:after:ring-inset` ya agregado) y color real del fondo (G1 a G3).

## Guiones de T1a (orquestador, 2026-12-23, Chromium contra `reservas_prueba`)

- **0.6, línea de base:** tarjetas de 96 px y filas de 113 px. Con el texto al 150 % el contenido se pasaba 7 px del borde de la tarjeta.
- **G1:** correcto en los cinco temas. Contraste medido con los colores calculados: texto mínimo 4,55 (Lino), borde mínimo 3,38 (Lino). Nombre accesible con el estado, anillo de foco completo con `ring-inset`, y marcar y desmarcar jugado cambian color y palabra. Las celdas "Libre" y "Bloqueado" no llevan color de estado.
- **Arreglo durante G1:** el fondo al pasar el puntero de WhatsApp y de "Marcar como jugado" en la tarjeta baja de `acento/30` a `acento/20`; el icono de WhatsApp queda en 3,37 como mínimo (era 2,98 en la jugada de Lino).
- **G2:** 96 px y 113 px al 100 % y al 150 %, sin recortes, con nombre largo, "Invitado" y seña con saldo. A 360 px, tarjetas de 184 por 96 px sin desborde de la página.
- **G3:** "Jugada" en azul en el historial, "Mis reservas" y la página del invitado; el detalle dice "Jugada". El modo "Bloquear turnos" conserva las tarjetas y el alto de las filas.
- **1.11:** el usuario vio las capturas y eligió los fondos vivos en los temas claros y más apagados en los oscuros.
- **Sin comprobar:** escala de grises con captura (el estado siempre va escrito), Firefox y lector de pantalla real.

## T1b: editor de horarios

Hechas: 2.1 a 2.5 y 2.7. Pendientes: 2.6 (orquestador, guion G4) y 2.8 (commit del usuario).

| Archivo | Líneas (+/-) | Contenido |
|---|---|---|
| `frontend/src/components/VentanaDialogo.tsx` | 9 / 1 | Propiedad opcional `ancho` ("normal" de 28 rem por defecto, "ancha" de 48 rem) |
| `frontend/src/components/EditorHorarios.tsx` | 47 / 32 | Grupo por día con `aria-labelledby`, grilla que cambia en `md`, encabezado `aria-hidden`, rótulos `md:sr-only` y ventana ancha |

Total: 89 líneas (56 altas y 33 bajas), por debajo de la estimación de 120 a 180 y del presupuesto de 400. El estado, la validación, el cuerpo del guardado, los avisos y los textos no cambian.

### Verificación (desde `frontend/`)

| Comprobación | Resultado |
|---|---|
| `eslint .` | Sin errores |
| `tsc -b` | Sin errores |
| `vite build` sin `VITE_API_URL` | Correcto (CSS 41,06 kB, JS 460,81 kB) |
| `node scripts/clases-paleta.mjs` | Total 0 |
| `node scripts/contraste.mjs` | Todos los pares cumplen en 5 temas |
| `node scripts/coherencia-temas.mjs` | Temas coherentes (5 temas, 4 rutas fijas, 22 casos) |
| 2.4: CSS compilado | `md:sr-only`, `md:grid`, `md:grid-cols-[7rem_5rem_repeat(3,minmax(0,1fr))]`, `md:min-h-9`, `md:space-y-0`, `md:border-b` y `md:py-1.5` dentro de `@media (width>=48rem)` |
| `git diff --check` | Sin avisos |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `tsc -b`, `eslint .` y `vite build`: código 0 (sin runner de pruebas en el frontend) |
| Verificación en ejecución | Pendiente: guion G4 (orquestador) |
| Reversa | `git revert` del commit del tramo (los dos componentes) |

### Desvíos y sin verificar

- Sin desvíos de D5 a D7. El contenedor de los días suma `space-y-3 md:space-y-0` (separación actual en el celular y renglones contiguos en ancho, según el cálculo de alto de D7) y el encabezado, `pb-2`.
- Los selectores conservan su alto actual (unos 34 px según D7) y la casilla mide 16x16 px, con `md:min-h-9` en su celda en pantallas anchas y sin alto mínimo en el celular. El diseño no pide 40 px en el editor; el pendiente de áreas táctiles de `bloqueo-de-turnos` sigue abierto.
- Sin verificar en el navegador: siete renglones a 1280x720, desborde a 768 y 360 px, árbol de accesibilidad, orden de `Tab`, cuerpo del guardado y ancho de las demás ventanas (G4).

## Guion G4 de T1b (orquestador, 2026-12-23, Chromium contra `reservas_prueba`)

- **1280x720:** ventana de 768 por 515 px con los siete renglones sin desplazar (563 px con un error y la nota de medianoche).
- **768 px:** ventana de 715 px, sin desplazamiento ni desborde. **360 px:** un bloque por día, ventana de 322 px sin desborde horizontal.
- **Comportamiento:** el error queda bajo el lunes y "cierra al día siguiente a las 02:00" bajo el viernes; con un error no se envía el guardado; un día cerrado deshabilita sus tres selectores.
- **Guardado:** el cuerpo del `PUT` es idéntico al de la versión base con los mismos pasos (viernes de 18:00 a 02:00 y domingo cerrado), con el aviso "Horario guardado.".
- **Accesibilidad:** controles con nombre "Cerrado", "Apertura", "Cierre" y "Turno" en orden de lectura, dentro del grupo etiquetado con el día.
- **Otras ventanas:** detalle de reserva y turno manual siguen en 448 px.
- **Sin comprobar:** lector de pantalla real y Firefox. Los selectores miden 35 px de alto, como antes.

## T2: filtros de estado y pago

Hechas: 3.1 a 3.6 y 3.9. Pendientes: 3.7 y 3.8 (orquestador, guiones G5 y G6) y 3.10 (commit del usuario). La 2.8 ya está hecha (`ea35363`).

| Archivo | Líneas (+/-) | Contenido |
|---|---|---|
| `frontend/src/utils/filtroEstadoPago.ts` (nuevo) | 79 / 0 | Tipos, opciones, mensaje sin coincidencias y `filtrarPorEstadoYPago` |
| `frontend/src/components/FiltrosEstadoPago.tsx` (nuevo) | 79 / 0 | Grupos "Estado" y "Pago" con botones `aria-pressed` de 44 px |
| `frontend/src/pages/AdminDashboard.tsx` | 35 / 10 | Dos estados, lista derivada, caso sin coincidencias y aviso de reembolso fuera de la lista |

Total: 203 líneas (193 altas y 10 bajas), dentro de la estimación de 200 a 280 y del presupuesto de 400.

### Verificación (desde `frontend/`)

| Comprobación | Resultado |
|---|---|
| `eslint .` | Sin errores |
| `tsc -b` | Sin errores |
| `vite build` sin `VITE_API_URL` | Correcto (CSS 41,06 kB, JS 462,81 kB) |
| `node scripts/clases-paleta.mjs` | Total 0 |
| `node scripts/contraste.mjs` | Todos los pares cumplen en 5 temas |
| `node scripts/coherencia-temas.mjs` | Temas coherentes (5 temas, 4 rutas fijas, 22 casos) |
| `git diff --check` | Sin avisos |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | Script temporal fuera del repositorio (empaquetado con `rolldown`, borrado después): 40 reservas (cinco estados, saldo 0 y 700, `refundDue` nulo, `REQUIRED`, `AT_DISCRETION` y ausente) por las 24 combinaciones de estado y pago contra la tabla de ADM-064: 0 fallos |
| Verificación en ejecución | Pendiente: guiones G5 y G6 (orquestador) |
| Reversa | `git revert` del commit del tramo (los tres archivos de la tabla) |

### Desvíos y sin verificar

- Sin desvíos de D8 a D10. El aviso de reembolso suma `mb-3`, porque dejó de estar dentro del contenedor con `space-y-3`.
- Al quedar fuera de la lista, el aviso de reembolso también se ve mientras la lista carga o falla, hasta que otro reembolso lo reemplace.
- `filtrarPorEstadoYPago` queda pura y lista para las pruebas de `calidad-ci` (N.º 23).
- Sin verificar en el navegador: opciones combinadas con día, mes y cancha, ausencia de pedidos nuevos, persistencia y recarga, `Enter` y `Espacio`, 360 px y acciones con un filtro activo (G5 y G6).

## Guiones G5 y G6 de T2 (orquestador, 2026-12-23, Chromium contra `reservas_prueba`)

- **G5:** las 24 combinaciones de estado y pago dan los resultados esperados con 12 reservas de los cinco estados, sin pedidos nuevos en la red. Se combinan con cancha, día y mes; las tarjetas de estadísticas no cambian. La elección se conserva al cambiar de modo y de pestaña, y se reinicia al recargar. `Espacio` y `Enter` funcionan. A 360 px los botones se acomodan en varias líneas, sin desborde; miden 44 px de alto.
- **G6:** con "Confirmadas" y "Con saldo", registrar un cobro y cancelar una reserva las saca de la lista (5, 4 y 3). Con "Devolución pendiente", el aviso "Pago N18B reembolsado." sigue visible con la lista vacía, con `role="status"`.
- **Simulado:** la respuesta correcta del reembolso, porque la base de prueba no tiene Mercado Pago conectado.
- **Sin comprobar:** el aviso de un reembolso fallido, Firefox y un lector de pantalla real.

## T2b: el mismo color por estado en listas y filtros

Pedido del usuario (2026-12-23). "Vencida" queda en gris (neutro). Hechas: 3.11 a 3.16. Pendientes: 3.17 (orquestador, guion G11) y 3.18 (commit del usuario). La 3.10 ya está hecha (`7014dd1`).

| Archivo | Líneas (+/-) | Contenido |
|---|---|---|
| `frontend/src/index.css` | 26 / 1 | Tokens de cancelada y vencida en los cinco temas y su puente `@theme inline` |
| `frontend/src/utils/estilosEstado.ts` | 59 / 3 | `TARJETA` con los cinco estados, `clasesBotonDeFiltro` y `clasesPuntoDeFiltro` |
| `frontend/src/components/BotonDeFiltro.tsx` (nuevo) | 41 / 0 | Botón de filtro compartido, con punto o tilde en el mismo hueco |
| `frontend/src/components/FiltrosEstadoPago.tsx` | 7 / 12 | Usa `BotonDeFiltro` |
| `frontend/src/utils/filtroEstadoPago.ts` | 7 / 5 | `estado` en las opciones de estado |
| `frontend/src/utils/filtroMisReservas.ts` | 5 / 3 | `estado` en "Confirmadas", "Pendientes" y "Canceladas" |
| `frontend/src/pages/MyBookingsPage.tsx` | 16 / 20 | Tarjetas por estado, `BotonDeFiltro` y textos que contrastan |
| `frontend/src/pages/AdminDashboard.tsx` | 13 / 12 | Filas del historial por estado, textos, "Reembolsar" y WhatsApp |
| `frontend/src/components/CobroReserva.tsx` | 3 / 3 | Borde `neutro` en los botones (también en el detalle) |
| `frontend/scripts/contraste.mjs` | 32 / 10 | Tokens y pares de las listas y los filtros |

Total del código: 278 líneas (209 altas y 69 bajas), dentro del presupuesto de 400.

### Verificación (desde `frontend/`, binarios de `node_modules/.bin`)

| Comprobación | Resultado |
|---|---|
| `eslint .` | Código 0 |
| `tsc -b` | Código 0 |
| `vite build` sin `VITE_API_URL` | Correcto (CSS 43,20 kB, JS 463,96 kB) |
| `node scripts/clases-paleta.mjs` | Total 0 |
| `node scripts/contraste.mjs` | Todos los pares cumplen en 5 temas; mínimo en tarjetas 4,55 (`texto-suave` sobre jugada, Lino) |
| `node scripts/coherencia-temas.mjs` | Temas coherentes (5 temas, 4 rutas fijas, 22 casos) |
| Fallo provocado (copia fuera del repositorio) | Fondo de vencida alterado en Lino: código 1; token de cancelada quitado en Cacao: código 1 |
| CSS compilado | `bg-tarjeta-*`, `border-tarjeta-*-borde` e `inset-ring-tarjeta-*-borde` emitidas con las variables del tema; `inset-ring` usa `--tw-inset-ring-shadow`, aparte del anillo de foco; los cinco temas declaran los cuatro tokens |
| `git diff --check` | Sin avisos |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `node scripts/contraste.mjs`: código 0; con fallo provocado, código 1 |
| Verificación en ejecución | Pendiente: guion G11 (orquestador) |
| Reversa | `git revert` del commit del tramo (los diez archivos de la tabla) |

### Desvíos, riesgos y sin verificar

- El texto de "Cancelar" y "Borrar cobro" con el puntero encima (`error/10` sobre la tarjeta) da menos de 4,5:1 en algunos temas: 3,86 en Cacao (pendiente), 4,07 en Bosque suave (confirmada), 4,21 en Oscuro (pendiente) y 4,39 en Lino (jugada). No se cambió; en reposo cumple. A revisar en G11.
- El anillo interior de la opción elegida contra el fondo de su propio botón da 2,93:1 en la pendiente de "Lino"; el borde contra la página cumple 3:1 y la tilde marca la elección. El script no lo mide.
- El borde `neutro` de los botones de `CobroReserva` también rige en el detalle de la reserva, donde queda más marcado que antes.
- Sin verificar en el navegador: todo lo visual (G11).

## Guion G11 de T2b (orquestador, 2026-12-23, Chromium contra `reservas_prueba`)

- **"Todas las Reservas":** los cinco estados con su fondo y su borde. Contraste medido en los cinco temas: texto mínimo 4,55 (Lino) y borde de botones mínimo 4,55.
- **Filtros:** cada estado con su color, punto o tilde; los botones no cambian de ancho al elegirse.
- **"Mis reservas":** tema Oscuro, cada tarjeta con el color de su palabra, y los cuatro filtros muestran las reservas correctas. A 360 px, sin desborde.
- **Arreglo durante G11:** el fondo al pasar el puntero de "Cancelar" y "Borrar cobro" pasa de `error/10` a `fondo`; el texto rojo queda en 5,34 como mínimo (era 3,86).
- **Sin comprobar:** Firefox y lector de pantalla real.

## T2c: el pago por color en filtros y tarjetas

Pedido del usuario (2026-12-23). La 3.18 ya está hecha (`d6c3274`). Hechas: 3.19 a 3.25. Pendientes: 3.26 (orquestador, guion G12 y capturas) y 3.27 (commit del usuario).

| Archivo | Líneas (+/-) | Contenido |
|---|---|---|
| `frontend/src/index.css` | 56 / 0 | Nueve tokens de pago en los cinco temas y su puente `@theme inline` |
| `frontend/src/utils/filtroEstadoPago.ts` | 31 / 21 | `etiquetasDePago`, rótulos, color de las opciones y filtro sobre la misma regla |
| `frontend/src/utils/estilosEstado.ts` | 44 / 11 | `PAGO`, `clasesEtiquetaDePago` y color de filtro de estado o pago |
| `frontend/src/components/BotonDeFiltro.tsx` | 28 / 21 | Propiedad `pago` (la mayor parte es resangrado) |
| `frontend/src/components/FiltrosEstadoPago.tsx` | 1 / 0 | Pasa `pago` |
| `frontend/src/pages/AdminDashboard.tsx` | 16 / 12 | Etiquetas en la primera línea, `flex-wrap` y sin aviso de `refundDue` |
| `frontend/scripts/contraste.mjs` | 18 / 1 | Tokens y pares de pago |

Total del código: 260 líneas (194 altas y 66 bajas), dentro del presupuesto de 400.

### Verificación (desde `frontend/`, binarios de `node_modules/.bin`)

| Comprobación | Resultado |
|---|---|
| `eslint .` | Código 0 |
| `tsc -b` | Código 0 |
| `vite build` sin `VITE_API_URL` | Correcto (CSS 45,73 kB, JS 464,80 kB) |
| `node scripts/clases-paleta.mjs` | Total 0 |
| `node scripts/contraste.mjs` | Todos los pares cumplen en 5 temas. Etiquetas: texto mínimo 5,58; borde 4,21 sobre `fondo` y 3,96 sobre tarjetas |
| `node scripts/coherencia-temas.mjs` | Temas coherentes (5 temas, 4 rutas fijas, 22 casos) |
| Fallo provocado (copia fuera del repositorio) | Borde de saldo alterado: código 1; token de texto de saldo quitado: código 1 |
| CSS compilado | Se emiten `bg-`, `text-`, `border-` e `inset-ring-pago-*` de los tres pagos |
| `git diff --check` | Sin avisos |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | Script temporal fuera del repositorio (borrado): 5 estados por 2 saldos por 4 valores de `refundDue` y 24 combinaciones de filtros, 960 casos, 0 fallos entre etiqueta, filtro y la tabla de ADM-064 |
| Verificación en ejecución | Pendiente: guion G12 (orquestador) |
| Reversa | `git revert` del commit del tramo (los siete archivos de la tabla) |

### Desvíos, riesgos y sin verificar

- La delta modifica también ADM-017, que exigía "Reembolso obligatorio" o "Seña sin reembolsar" como rótulo de la reserva. La diferencia queda en cada pago de la lista para los cinco motivos.
- El escenario de ADM-014 que espera "Seña sin reembolsar" tras cancelar se cumple con la etiqueta del pago; ADM-014 no se modificó.
- El anillo interior de una opción de pago elegida usa el color del texto, no el del borde (D19).
- El aviso quitado se veía aunque la lista de pagos quedara lejos en una tarjeta alta: ahora la obligatoriedad se lee solo en el pago.
- Sin verificar en el navegador: todo lo visual (G12).

## Guion G12 de T2c (orquestador, 2026-12-23, Chromium contra `reservas_prueba`)

- **Etiquetas:** 13 reservas con las etiquetas esperadas; una jugada con un pago duplicado muestra "Pagada" y "Devolución pendiente". Los filtros dan 4, 3 y 3, igual que las etiquetas.
- **Detalle del reembolso:** "Reembolso obligatorio: pago duplicado" y "Seña sin reembolsar: a criterio del canchero" siguen en la línea del pago.
- **Filtros:** sin cambio de ancho al elegirse. Vistos en Claro y Oscuro; el contraste de los otros temas lo cubre `contraste.mjs`.
- **360 px:** la primera línea se parte y la página no desborda.
- **Arreglo durante G12:** el punto de "Con saldo" pasa a amarillo con contorno, porque en Claro el color del borde se confundía con el de "Pendientes"; los puntos miden 10 px.
- **Sin comprobar:** Firefox y lector de pantalla real.

## Ajuste de tonalidad de los pagos (orquestador, 2026-12-23)

- Fondos suaves con borde de color y `texto-fuerte`, con valores propios por tema; se quitan los tokens `-texto`.
- Vistos en Chromium los ocho filtros elegidos, los tres de pago sin elegir y las etiquetas sobre tarjetas confirmada, jugada y cancelada, en los cinco temas. El ancho de los botones no cambia al elegirse.
- `contraste.mjs` cumple en los cinco temas.

## T3: "Ingresos por día" y tonos

La 3.29 ya está hecha (`869d742`). Hechas: 4.1 a 4.7 y 4.10. Pendientes: 4.8 y 4.9 (orquestador, guiones G7 y G8) y 4.11 (commit del usuario).

| Archivo | Líneas (+/-) | Contenido |
|---|---|---|
| `frontend/src/utils/graficos.ts` | 11 / 7 | `error` en lugar de `neutro`, clase de borde por color y `tieneMovimientos` |
| `frontend/src/components/GraficoColumnas.tsx` | 104 / 34 | Series ocultables, copia de columnas para el dibujo, eje, texto emergente, leyenda con botones y filas reducidas |
| `frontend/src/components/TablaDelGrafico.tsx` | 68 / 42 | Propiedad `resumida` y "Ver todos los días" (buena parte es resangrado de la tabla) |
| `frontend/src/components/GraficosDelTablero.tsx` | 7 / 3 | Opciones y `key={mes}` en "Ingresos por día"; tonos de "Turnos por estado" |

Total del código: 276 líneas (190 altas y 86 bajas), dentro del presupuesto de 400.

### Verificación (desde `frontend/`, binarios de `node_modules/.bin`)

| Comprobación | Resultado |
|---|---|
| `eslint .` | Código 0 |
| `tsc -b` | Código 0 |
| `vite build` sin `VITE_API_URL` | Correcto (CSS 45,11 kB, JS 465,97 kB) |
| `node scripts/clases-paleta.mjs` | Total 0 |
| `node scripts/contraste.mjs` | Todos los pares cumplen en 5 temas |
| `node scripts/coherencia-temas.mjs` | Temas coherentes (5 temas, 4 rutas fijas, 22 casos) |
| CSS compilado | Se emiten `fill-error`, `bg-error`, `border-exito`, `border-info`, `border-devuelto`, `line-through` y `min-h-8` |
| `git diff --check` | Sin avisos |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | Script temporal fuera del repositorio (borrado): `tieneMovimientos` y el `GraficoColumnas` real renderizado en el servidor con el estado fijado (neto 0 con movimientos, solo devolución, todo en 0, una serie y las tres ocultas, solo "Devuelto" sin devoluciones, tabla reducida y completa, mes sin movimientos): 20 casos, 0 fallos |
| Verificación en ejecución | Pendiente: guiones G7 y G8 (orquestador) |
| Reversa | `git revert` del commit del tramo (los cuatro archivos de la tabla); revertir antes T4 cuando exista |

### Desvíos y sin verificar

- Sin desvíos de D11 a D14. "Ver todos los días" reutiliza `BotonDeFiltro` (44 px y acento al activarse).
- Sin verificar en el navegador: clics y teclado en la leyenda, foco, reinicio al cambiar de mes y de pestaña, texto emergente y tonos en los cinco temas (G7 y G8).

## Guiones G7 y G8 de T3 (orquestador, 2026-12-23, Chromium contra `reservas_prueba`)

- **Leyenda:** cada serie se oculta y vuelve; el eje y el texto emergente siguen a lo visible, y los totales y la tabla no cambian. Con las tres ocultas queda el eje completo. Los demás gráficos no tienen botones. Funciona con teclado (Tab y Espacio), con foco visible.
- **Tabla:** 4 días con movimientos, incluidos uno con neto $0 y otro con solo una devolución; "Ver todos los días" muestra los 31. Octubre, con turnos y sin ingresos, muestra "Sin ingresos en octubre de 2026.".
- **Reinicio:** al cambiar de mes o de pestaña vuelven las tres series; al cambiar de día dentro del mes se conserva lo elegido.
- **"Turnos por estado":** azul, verde, naranja y rojo; contraste sobre la tarjeta de 5,38 o más en los cinco temas. Vistos en pantalla Claro y Oscuro.
- **Escala de grises:** los cuatro tonos tienen luminancias parecidas (calculado); se distinguen por el orden, la separación y la leyenda con valores.
- **360 px:** la página no desborda; la tabla se desplaza dentro de su contenedor, como antes.
- **Sin comprobar:** Firefox y lector de pantalla real.

## T4: animaciones de "Estadísticas"

La 4.11 ya está hecha (`10bd99a`). Hechas: 5.1 a 5.9 y 5.12. Pendientes: 5.10 y 5.11 (orquestador, guiones G9 y G10) y 5.13 (commit del usuario). El conteo de los valores de las tarjetas fue confirmado por el usuario el 2026-12-23.

| Archivo | Líneas (+/-) | Contenido |
|---|---|---|
| `frontend/src/hooks/useEntradaEnPantalla.ts` (nuevo) | 65 / 0 | Fases, registro por carga de página, `IntersectionObserver` y `clasesDeEntrada` |
| `frontend/src/components/Contador.tsx` (nuevo) | 56 / 0 | Conteo de 700 ms con valor final accesible |
| `frontend/src/index.css` | 42 / 0 | Tres `@keyframes` y cuatro clases de entrada |
| `frontend/src/components/TarjetaEstadistica.tsx` | 33 / 17 | `claveDeEntrada` opcional |
| `frontend/src/components/TarjetasDelTablero.tsx` | 64 / 8 | Claves y contadores de las ocho tarjetas |
| `frontend/src/components/GraficoColumnas.tsx` | 28 / 16 | `g` por columna que crece desde el cero |
| `frontend/src/components/BarraComposicion.tsx` | 19 / 11 | Contenedor interno que crece; sin transición de ancho |
| `frontend/src/components/GraficoBarrasHorizontales.tsx` | 7 / 1 | Barras que crecen; sin transición de ancho |

Total del código: 367 líneas (314 altas y 53 bajas), dentro del presupuesto de 400.

### Verificación (desde `frontend/`, binarios de `node_modules/.bin`)

| Comprobación | Resultado |
|---|---|
| `eslint .` | Código 0 |
| `tsc -b` | Código 0 |
| `vite build` sin `VITE_API_URL` | Correcto (CSS 45,42 kB, JS 468,45 kB) |
| `node scripts/clases-paleta.mjs` | Total 0 |
| `node scripts/contraste.mjs` | Todos los pares cumplen en 5 temas |
| `node scripts/coherencia-temas.mjs` | Temas coherentes (5 temas, 4 rutas fijas, 22 casos) |
| 5.8: CSS compilado | Tres `@keyframes` y, dentro de `@media screen and (prefers-reduced-motion:no-preference)`, las cuatro clases en orden; sin `transition-[width]` |
| `git diff --check` | Sin avisos |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `eslint .`, `tsc -b` y `vite build`: código 0 (sin runner de pruebas en el frontend) |
| Verificación en ejecución | Pendiente: guiones G9 y G10 (orquestador) |
| Reversa | `git revert` del commit del tramo (los ocho archivos de la tabla) |

### Desvíos, riesgos y sin verificar

- Agregado a D15: con `animationend` la fase pasa a "final", para que las barras nuevas tras un refresco no se animen.
- D17: el conteo suma a la parte entera los decimales del valor final, en lugar de redondear; los enteros se comportan igual.
- Un valor 0 se muestra directamente y registra su clave. Un porcentaje nulo no registra clave: si después aparece un número, cuenta esa primera vez.
- Sin verificar en el navegador: entrada al desplazarse, una vez por carga, devolución hacia abajo, umbral a 360 px, movimiento reducido, sin observador, árbol de accesibilidad durante el conteo y serie ocultada y vuelta a mostrar (G9 y G10).

## Guiones G9 y G10 de T4 (orquestador, 2026-12-23, Chromium contra `reservas_prueba`)

- **Conteo:** las ocho tarjetas cuentan a la vez en unos 0,7 s y terminan en el valor exacto (dinero, cantidades y porcentajes). El valor final está en el texto para lectores de pantalla desde el primer cuadro.
- **Gráficos:** esperan en pausa y se animan al entrar en pantalla. Los ingresos crecen hacia arriba y las devoluciones hacia abajo, con la línea del cero fija.
- **Una sola vez:** cambiar de mes, volver al anterior y volver a la pestaña no repiten conteos ni animaciones (solo late el esqueleto de carga, que ya existía). Ocultar y mostrar una serie tampoco. Al recargar vuelve a animarse.
- **Movimiento reducido** y **sin `IntersectionObserver`:** valores finales directos, sin clases de entrada.
- **360 px:** la tarjeta mide 149 px durante todo el conteo, la página no desborda y ningún elemento queda en espera tras recorrerla.
- **Grilla e historial:** sin animaciones de entrada.
- **Sin comprobar:** Firefox, lector de pantalla real, importes de siete cifras o más a 360 px y neto negativo durante el conteo.

## Fase 6: verificación final (orquestador, 2026-12-23, sobre `fc7a8b2`)

- **6.1:** `eslint` 0, build correcto, `verificar:paleta` 0, `verificar:contraste` cumple en 5 temas, `verificar:temas` coherente.
- **6.2:** `tsc --noEmit` 0 y `test:unit` 1537 de 1537 (62 archivos).
- **6.3:** `backend/` sin cambios desde `1a4cead`; ningún `any` nuevo; frontend 1166/259 en 23 archivos.
- **6.4:** cuatro pestañas del panel en los cinco temas a 360, 768 y 1280 px (60 combinaciones), sin desborde horizontal; tarjetas de la grilla de 96 px; el modo "Bloquear turnos" entra y sale con `Esc`. Teclado y "Mis reservas": G1 a G12.
- **6.5:** criterios de éxito 1 a 12 cumplidos, con la evidencia de G1 a G12. "Completada" no aparece en `frontend/src`. El reembolso de G6 usó una respuesta simulada.
- **Sin verificar:** Firefox, lector de pantalla real, teléfono real e importes de siete cifras o más a 360 px.
- **6.2, suite completa:** `npm test` contra `reservas_prueba`, 2208 de 2208 (97 archivos), sin omitidas.

## Animaciones en cada entrada (pedido del usuario, 2026-12-23)

- `olvidarEntradas` vacía el registro al desmontar `TableroEstadisticas`. Reemplaza la regla "una vez por carga de página" de G9.
- En Chromium, tres entradas seguidas a "Estadísticas" (desde la grilla y desde "Canchas") animaron cada vez las 8 tarjetas, el conteo de $0 a $112.000 y todas las barras. Cambiar de mes y volver no repitió nada. Ningún elemento quedó en espera.
- `eslint` 0, build correcto y los tres controles de temas en verde después del cambio.
- **6.6:** procesos propios detenidos, semilla recargada, `principal` en `oscuro` y `dist` compilado sin `VITE_API_URL`.

## T4b: cambio de fecha sin saltos (pedido del usuario, 2026-12-23)

Hechas: 5.17 a 5.24. Pendientes: 5.25 (orquestador, guion G13) y 5.16 (commit del usuario, compartido con 5.14).

| Archivo | Líneas (+/-) | Contenido |
|---|---|---|
| `frontend/src/hooks/useConservado.ts` (nuevo) | 27 / 0 | `useConservado` y `clasesDeAtenuado` |
| `frontend/src/components/TableroEstadisticas.tsx` | 55 / 49 | Período anterior en pantalla mientras carga |
| `frontend/src/components/EstadisticasDelPeriodo.tsx` | 20 / 12 | Título y valores anteriores en lugar de "..." |
| `frontend/src/components/Contador.tsx` | 33 / 20 | Cuenta desde el número visible |
| `frontend/src/hooks/useEntradaEnPantalla.ts` | 8 / 14 | Sin registro ni claves |
| `frontend/src/components/TarjetaEstadistica.tsx`, `TarjetasDelTablero.tsx` | 16 / 28 | `animaAlEntrar` y contadores sin clave |
| `frontend/src/components/GraficoColumnas.tsx` | 38 / 28 | Marco del día que se desliza |
| `frontend/src/components/GraficosDelTablero.tsx`, `BarraComposicion.tsx`, `GraficoBarrasHorizontales.tsx` | 5 / 5 | `key={mes}` en el contenedor y hook sin clave |
| `frontend/src/pages/AdminDashboard.tsx` | 37 / 5 | Grilla anterior inerte, fundido y aviso de error |
| `frontend/src/index.css` | 11 / 0 | `fundido` |

Total frente a `fc7a8b2`, incluido lo que estaba sin commit de 5.14: 411 líneas (250 altas y 161 bajas), 11 por encima del presupuesto de 400. No se recortó.

### Verificación (desde `frontend/`, binarios de `node_modules/.bin`)

| Comprobación | Resultado |
|---|---|
| `eslint .` | Código 0 |
| `tsc -b` | Código 0 |
| `vite build` sin `VITE_API_URL` | Correcto (CSS 46,33 kB, JS 469,37 kB) |
| `node scripts/clases-paleta.mjs` | Total 0 |
| `node scripts/contraste.mjs` | Todos los pares cumplen en 5 temas |
| `node scripts/coherencia-temas.mjs` | Temas coherentes (5 temas, 4 rutas fijas, 22 casos) |
| CSS compilado | `fundido`, `.entrada-fundido`, `opacity-50`, `delay-150`, `motion-reduce:duration-0` y las clases de deslizamiento |
| `git diff --check` | Sin avisos |

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `eslint .`, `tsc -b` y `vite build`: código 0 (sin runner de pruebas en el frontend) |
| Verificación en ejecución | Pendiente: guion G13 (orquestador) |
| Reversa | `git revert` del commit compartido de 5.14 y T4b |

### Desvíos, riesgos y sin verificar

- El registro `yaAnimadas` y `olvidarEntradas` se quitaron: montar equivale a animar. Volver de "Mes" a "Día" anima otra vez las tarjetas del día, porque se montan de nuevo.
- Texto nuevo no previsto en el diseño del pedido: "No se pudo cargar la grilla del día.". Antes, ante un error, quedaban las reservas de la fecha anterior bajo la fecha nueva.
- Un refresco de la misma fecha conserva la grilla (inerte, sin atenuar) y ya no muestra "Cargando grilla del día...".
- En las tarjetas de la grilla y del historial, ante un error se mantiene ADM-035: los valores anteriores bajo el título nuevo, con el aviso.
- Sin verificar en el navegador: todo lo visual y el comportamiento en ejecución (G13).

## Guion G13: cambio de fecha (orquestador, 2026-12-23, Chromium a 1280 px, con respuestas demoradas a propósito)

- **Grilla, otra fecha:** alto constante de 1289 px (antes bajaba a 900). La grilla anterior queda `inert` con su propio título y se atenúa solo si la respuesta tarda más de 150 ms. Con dos cambios seguidos y respuestas fuera de orden queda la última fecha elegida.
- **Grilla, error:** se muestra el aviso y ninguna reserva de la fecha anterior; al elegir otra fecha se recupera. Las tarjetas de resumen conservan los valores anteriores bajo el título nuevo, junto al aviso (ADM-035, comportamiento previo).
- **Refrescar la misma fecha:** sin atenuado y con el desplazamiento conservado. Cambiar de fecha apaga el modo "Bloquear turnos", como antes.
- **Estadísticas, otro día:** conteo de $112.000 a $56.000 y marco deslizado de 482 a 426, sin repetir barras. Rótulo dentro del dibujo los días 1 y 31.
- **Estadísticas, otro mes:** período anterior completo y atenuado, sin esqueletos; al llegar el nuevo, conteo y barras desde el cero. Con error, "—" y aviso.
- **React en modo desarrollo (StrictMode):** mismos resultados, sin errores en la consola. **Movimiento reducido:** ninguna animación ni valor intermedio.
- **Sin comprobar:** foco sobre un control de la grilla durante un refresco; Firefox y teléfono real.
