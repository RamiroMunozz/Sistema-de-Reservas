# Delta spec: autenticacion (cambio `correccion-pruebas-sesion`)

Agrega el escenario que faltaba para una regla ya escrita en AUT-023: los 429 del cupo de renovaciones por sesión cuentan como intentos fallidos del limitador por dirección IP. No cambia el comportamiento del sistema. Al archivar el cambio, esta delta se fusiona en `openspec/specs/autenticacion/spec.md`.

| Requisito | Tramo |
|---|---|
| AUT-023 | T1 |

## MODIFICADO

### AUT-023: Límite de renovaciones fallidas

El sistema DEBE limitar `POST /api/v1/auth/refresh` a 30 intentos fallidos por ventana de 15 minutos y responder 429 con "Demasiados intentos. Probá de nuevo más tarde." al superarlos. Las renovaciones exitosas NO DEBEN contar para este límite: se acotan aparte con el cupo por sesión (AUT-028). Las rechazadas con 429 por ese cupo SÍ cuentan como intentos fallidos. Este contador DEBE ser independiente del de registro e inicio de sesión (AUT-010).

Motivo: la regla de que los 429 del cupo por sesión cuentan como intentos fallidos no tenía ningún escenario que la observara.
(Previously: el mismo texto, sin un escenario para los 429 del cupo por sesión.)

#### Escenario: Límite superado

- Dadas 30 renovaciones fallidas en la ventana
- Cuando se envía una más
- Entonces responde 429 con ese detalle

#### Escenario: Contadores separados

- Dado el límite de renovación agotado
- Cuando se inicia sesión con credenciales correctas
- Entonces responde 200

#### Escenario: Renovaciones exitosas

- Dadas más de 30 renovaciones exitosas en la ventana, repartidas entre sesiones que no agotaron su cupo
- Cuando se envía otra renovación válida de una sesión con cupo disponible
- Entonces responde 200

#### Escenario: Los 429 del cupo por sesión cuentan como intentos fallidos

- Dada una sesión con el cupo agotado (AUT-028) y una dirección IP sin intentos fallidos en la ventana
- Cuando desde esa dirección se envían 30 renovaciones de la sesión rechazadas con 429 por el cupo y después una renovación válida de otra sesión con cupo disponible
- Entonces esta última responde 429 con ese detalle, rechazada por el límite por dirección IP, sin renovar su sesión
