# Delta spec: administracion (cambio `despliegue`)

Las pantallas avisan cuando el servidor tarda en responder porque está iniciando. Al archivar el cambio, esta delta se fusiona en `openspec/specs/administracion/spec.md`.

El frontend no tiene pruebas automáticas (`calidad-ci`): estos escenarios se verifican en el navegador (guiones).

## AGREGADO

### ADM-069: Aviso de servidor iniciando

En todas las pantallas, para visitantes y cuentas de cualquier rol, cuando un pedido a la API lleva 5 segundos sin respuesta, el frontend DEBE mostrar el aviso "El servidor está iniciando. Puede demorar hasta un minuto.". DEBE haber un solo aviso aunque haya varios pedidos demorados, y DEBE quitarse cuando ya no queda ninguno: cada uno respondió, con éxito o con error, o se interrumpió.

El aviso DEBE anunciarse a los lectores de pantalla sin mover el foco, NO DEBE impedir usar la pantalla ni tapar de forma permanente un control, y DEBE usar los colores del tema vigente. No cambia los pedidos: NO DEBE repetirlos, cancelarlos ni modificar sus tiempos máximos, y los errores se siguen informando como antes.

Motivo: el servidor publicado se duerme sin tráfico y tarda cerca de un minuto en despertar; sin aviso, la pantalla parece colgada.

#### Escenario: Servidor dormido
- Dado un servidor que tarda 40 segundos en responder
- Cuando se abre una pantalla que consulta la API
- Entonces a los 5 segundos aparece el aviso y, al llegar la respuesta, desaparece y la pantalla muestra sus datos

#### Escenario: Respuesta rápida
- Dado un pedido que responde en menos de 5 segundos
- Cuando se completa
- Entonces el aviso no aparece

#### Escenario: Varios pedidos demorados
- Dados tres pedidos sin respuesta durante más de 5 segundos
- Cuando responden uno por uno
- Entonces hay un solo aviso, que se quita recién con el último

#### Escenario: El pedido falla
- Dado el aviso a la vista
- Cuando el pedido falla
- Entonces el aviso desaparece, la pantalla muestra su error habitual y el pedido no se repite solo

#### Escenario: Accesibilidad y uso
- Dado el foco en un campo cuando aparece el aviso, con cada uno de los cinco temas, a 360 px
- Cuando el usuario sigue escribiendo o navega
- Entonces el foco no se mueve, el lector de pantalla anuncia el aviso, la pantalla sigue respondiendo y el aviso se lee sin desplazamiento horizontal
