# Delta spec: pagos (cambio `panel-dueno-recaudacion`)

El instante del cobro en el lugar pasa a ser la fecha de ingreso de ese dinero en la recaudación del panel (ADM-028), por lo que cambiar el medio deja de renovarlo. Al archivar el cambio, esta delta se fusiona en `openspec/specs/pagos/spec.md`.

| Requisito | Tramo |
|---|---|
| PAG-031 | T2a1 |

## MODIFICADO

### PAG-031: Corrección del cobro en el lugar

El sistema DEBE permitir a un `DUENO`, en una reserva `CONFIRMED` o `COMPLETED` de su negocio con un cobro en el lugar, cambiar el medio (`EFECTIVO` o `MERCADOPAGO`) y borrar el cobro. Cambiar el medio NO DEBE crear un segundo cobro, alterar el monto cubierto ni cambiar el instante del cobro, que es siempre el del registro del cobro vigente: solo un registro nuevo, hecho después de borrar el cobro, fija un instante nuevo. Borrar el cobro DEBE dejar la reserva con el saldo pendiente otra vez, sin cobro ni medio registrado, de modo que pueda registrarse de nuevo. Ninguna corrección DEBE cambiar el estado, los pagos en línea ni llamar a Mercado Pago. Desmarcar "jugado" (RES-014) y corregir el cobro son acciones independientes. Rigen los permisos y el aislamiento de PAG-030; borrar cuando no hay cobro registrado, o corregir en una reserva `CANCELLED` o `EXPIRED`, DEBE responder 409 sin cambios. Cancelar una reserva con cobro registrado NO DEBE borrarlo.

Motivo: el instante del cobro es la fecha de ingreso de ese dinero en la recaudación (ADM-028); si cambiar el medio lo renovara, un cobro ya contado en un día se movería a otro.
(Previously: cambiar el medio actualizaba el instante del cobro, que era el del último registro o cambio.)

#### Escenario: Cambiar el medio
- Dada una reserva con un cobro registrado en `EFECTIVO`
- Cuando el dueño lo cambia a `MERCADOPAGO`
- Entonces responde 200 y la reserva tiene un único cobro, con medio `MERCADOPAGO` y el instante del registro original

#### Escenario: Cambiar el medio días después
- Dada una reserva con un cobro registrado el 5 de diciembre en `EFECTIVO`
- Cuando el dueño lo cambia a `MERCADOPAGO` el 9 de diciembre
- Entonces el instante del cobro sigue siendo el del 5 y el monto sigue sumando en la recaudación de ese día (ADM-028)

#### Escenario: Cambiar el medio dos veces
- Dada una reserva con un cobro cuyo medio ya se cambió una vez
- Cuando el dueño lo cambia otra vez
- Entonces el instante del cobro no cambia

#### Escenario: Borrar el cobro
- Dada una reserva `COMPLETED` con `totalPrice` 1000, un pago aceptado de 300 y un cobro en el lugar
- Cuando el dueño borra el cobro
- Entonces responde 200, el saldo pendiente vuelve a 700, no hay medio final y la reserva sigue `COMPLETED`

#### Escenario: Borrar y volver a registrar
- Dada una reserva cuyo cobro del 5 de diciembre se borra
- Cuando el dueño registra el cobro de nuevo el 12 de diciembre
- Entonces el instante del cobro es el del nuevo registro y es posterior al primero

#### Escenario: Borrar sin cobro registrado
- Dada una reserva sin cobro en el lugar
- Cuando el dueño intenta borrarlo
- Entonces responde 409

#### Escenario: Corrección en una cancelada
- Dada una reserva con cobro registrado que luego se canceló
- Cuando el dueño intenta cambiar o borrar el cobro
- Entonces responde 409 y el cobro se conserva

#### Escenario: Corrección de otro negocio
- Dada una reserva con cobro del negocio B
- Cuando el dueño de A intenta cambiarlo o borrarlo
- Entonces responde 404 y no cambia nada
