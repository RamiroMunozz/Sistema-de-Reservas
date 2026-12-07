# Exploración: correccion-mercadopago

Verificado por lectura de código el 2026-12-07 en `desarrollo` (`96d2d2a`), sin ejecutar pruebas. Espejo en Engram: `sdd/correccion-mercadopago/explore`. Esta exploración transcribe el informe del explorador; el estado de (e) en `security.ts:41` lo confirmó el orquestador.

## Estado actual por punto

### (a) Carrera entre `desconectar` y el callback: defecto real, ventana estrecha

- `oauthMercadoPago.service.ts:73` consume el `state` (borrado condicional, `:118-143`) antes de `canjearCodigo` (`:97`, hasta 8 s de timeout) y de `guardarConexion` (`:106`).
- `desconectar` (`conexionMercadoPago.service.ts:235-250`) borra los `state` pendientes del negocio. El que ya se consumió no está, así que un callback en vuelo reescribe la conexión `CONECTADA` después de desconectar.
- `guardarConexion` (`:183-228`) bajo el bloqueo solo relee `negocio.activo`.
- Pruebas actuales: `oauthMercadoPago.test.ts:277-310` y `conexionMercadoPago.test.ts:869-891`. Ninguna cubre la carrera.

### (b) Tope del `state`: defecto menor

- `iniciarConexion` (`:34-61`) solo purga vencidos (`:51`) y no limita cuántos hay por negocio.
- `/conectar` no tiene limitador (`mercadoPago.routes.ts:10`, `app.ts:48`).
- Solo el dueño autenticado puede llenar su propia tabla durante 10 minutos; el impacto es bajo.

### (c) Webhook con 502: el pedido está mal planteado

- Ya responde 502 ante fallas transitorias (`payment.service.ts:301-327`; `webhookPago.test.ts:884-946`).
- Negocio ausente, negocio sin conexión y `collector_id` distinto ya responden 200 (`:223-228`, `:261-274`, `:323-326`).
- El defecto es el inverso: un 4xx permanente de Mercado Pago (por ejemplo un 404 al consultar un pago de otra cuenta con el token nuevo) también cae en el 502 genérico (`:308-321`), y Mercado Pago reintenta sin fin.
- No se verificó qué devuelve Mercado Pago en ese caso (ni en documentación ni con una cuenta).

### (d) Pagos de la cuenta anterior tras reconectar: laguna de producto, no bug de código

- Solo hay `console.warn` (`payment.service.ts:269-274`, `advertirRevisionManual` `:622-630`, `guardarConexion` `:223-227`). No hay persistencia.
- Es probable que el chequeo de `collector_id` ni se alcance, por lo que dice (c).
- Reembolsar un pago viejo da 502 genérico (`:197-207`).
- Está aceptado por D9, NEG-020 y PAG-028.
- Consecuencia: el invitado pagó, la reserva `PENDING` vence y nadie lo ve fuera del log.

### (e) Rotación de `MERCADOPAGO_CLAVE_CIFRADO`: real, pero sin datos que recifrar hoy

- `cifrado.ts:15-16,52-62,94`: una sola variable y prefijo fijo `v1`. Ese `v1` es la versión del formato, no un id de clave, aunque NEG-014 habla de "la versión de la clave usada".
- Cambiar la clave deja los tokens ilegibles (502, `conexionMercadoPago.service.ts:428-434`).
- Hoy solo existe la conexión `REVOCADA` de `principal`, sin tokens. Reconectar hace de "rotación" por ahora.
- Discrepancia con la bitácora: `security.ts:41` ya trata la variable vacía como ausente (`|| undefined`), así que la nota de que una clave vacía impide arrancar está desactualizada.

## Comportamiento propuesto, riesgos y alternativas

| Punto | Propuesta | Alternativa y tradeoff |
|---|---|---|
| (a) | Consumir el `state` al final, dentro del bloqueo `(3, negocio)` de `guardarConexion`: `deleteMany` por hash con `venceEn > ahora`, y `count 0` rechaza. Se mantiene el `findUnique` previo para el 400 sin llamar a Mercado Pago. Sin migración. | Columna `consumido_en` (130 a 200 líneas, con migración): conserva el consumo atómico previo, pero es más pesada. Con la propuesta, dos callbacks simultáneos ya no dan "uno 400 y otro conectado": el `code` de Mercado Pago (de un solo uso) desempata. Eso cambia el escenario de NEG-017. |
| (b) | Conservar los 4 `state` más nuevos del negocio y crear el quinto (N=5). Sin migración. Una carrera entre dos inicios podría pasarse por uno: tolerable. | Limitador de tasa en la ruta: más código y los limitadores están en memoria. |
| (c) | Un 404 de Mercado Pago al consultar el pago responde 200 con advertencia de revisión manual. El 5xx, la red, el 401 tras renovar y el 403 siguen en 502. | Responder 200 ante todo 4xx: puede perder pagos legítimos ante un 400/401 transitorio. |
| (d) | Mantener aceptado (D9) y solo aclarar las specs. | Tabla de pagos en revisión y panel: 400 a 550 líneas con migración, cambio aparte. Alternativa: impedir reconectar con otra cuenta si hay reservas `PENDING` con link (60 a 100 líneas), pero contradice NEG-020. |
| (e) | Clave actual más `..._ANTERIOR` por variable de entorno. El prefijo lleva el id de la clave (`v1` queda como legado). El descifrado elige la clave por prefijo y hay una función o script de recifrado por negocio bajo el bloqueo 3. | No rotar hasta `despliegue`, porque hoy no hay tokens. Rotación solo por reconexión de todos los negocios: simple, pero corta los cobros de cada negocio hasta que reconecte. |

## Specs vigentes que se tocarían

- `negocios`: NEG-014 (clave, versión y rotación), NEG-015 (tope de `state`), NEG-016, NEG-017 (consumo al guardar y escenario de simultáneos), NEG-019 (desconexión con callback en curso) y NEG-020 solo si cambia (d).
- `pagos`: PAG-027 y PAG-028 (404 de Mercado Pago responde 200), PAG-017 si se toca el caso "sin conexión" y PAG-008 solo si se agrega un aviso por la clave anterior.

## Estimación contra el presupuesto de 400 líneas (con pruebas)

| Punto | Líneas |
|---|---|
| (a) | 60 a 90 |
| (b) | 40 a 70 |
| (c) | 40 a 80 |
| (d) solo specs y observaciones | 30 a 40 |
| (e) | 180 a 260 |

Total sin la tabla de pagos en revisión: unas 350 a 540 líneas. Tramos propuestos:

- **T1 OAuth** (a y b): 100 a 160 líneas.
- **T2 Webhook y specs** (c y d): 70 a 120 líneas.
- **T3 Rotación de clave** (e): 180 a 260 líneas.

T1 y T2 caben juntos bajo 400; T3 va aparte con su propio commit.

## Preguntas abiertas de producto

1. Pagos de la cuenta anterior: ¿se mantienen aceptados como hoy (D9, solo log) o se registran para revisión?
2. ¿Rotación de la clave ahora (T3) o en `despliegue`, cuando haya tokens reales?
3. ¿Un 404 de Mercado Pago en el webhook responde 200 con advertencia?

## Qué requiere una cuenta real

- **Reembolso de un pago de la cuenta anterior:** requiere cuenta real (el reembolso por API ya dio 401 con cuentas de prueba).
- **Qué devuelve Mercado Pago ante un pago de otra cuenta (punto c):** no hace falta cuenta real. Bastan dos vendedores de prueba y la simulación de notificación del panel. Es una verificación manual previa a fijar la regla del 404.
- **(a), (b) y (e):** se prueban localmente con la base descartable y el SDK simulado.

## Fuente externa

La documentación oficial de webhooks de Mercado Pago pide responder 200 o 201 en 22 segundos y reintenta si no: https://www.mercadopago.com/developers/es/docs/your-integrations/notifications/webhooks. No se pudo verificar el cronograma de reintentos ni los códigos 4xx de la consulta de pagos ajenos.

## Riesgos

- La propuesta (a) cambia el escenario "dos callbacks simultáneos" de NEG-017, y las pruebas de `guardarConexion` y `procesarCallback` hay que reescribirlas.
- La regla del 404 de (c) se basa en una suposición sobre Mercado Pago. Hay que verificarla antes de especificar.
- Rotar la clave sin un procedimiento probado puede dejar tokens ilegibles. El respaldo de la clave lo guarda el usuario fuera del repositorio.
- Mantener (d) como aceptado deja reservas de invitado que pagaron y vencieron sin aviso.
- El tope de `state` en (b) usa N=5, un valor del explorador; el usuario puede cambiarlo.
