# Delta spec: negocios (cambio `despliegue`)

Una base nueva queda utilizable con una carga inicial hecha por el responsable de la plataforma. Al archivar el cambio, esta delta se fusiona en `openspec/specs/negocios/spec.md`. NEG-007, NEG-012 y NEG-024 no cambian.

## AGREGADO

### NEG-041: Carga inicial de una base nueva

El sistema DEBE ofrecer una carga inicial, que ejecuta el responsable de la plataforma por teclado y fuera de la API, para una base que tiene todas las migraciones aplicadas y ningún dato propio. Una carga correcta DEBE:

- crear la cuenta de plataforma (`SUPER_ADMIN`), sin negocio;
- crear la cuenta del dueño (`DUENO`) del negocio `principal`;
- completar ese negocio con el nombre ingresado, sin cambiar su `slug`, su estado, su política de cobro ni su tema;
- crear el primer complejo del negocio, con nombre (obligatorio, hasta 150 caracteres) y dirección (obligatoria, hasta 255); el teléfono del complejo es opcional (hasta 30) y la seña queda con su valor por defecto.

**Validación.** Las dos cuentas DEBEN cumplir las reglas del registro (nombre, apellido, correo, contraseña y teléfono, obligatorio en ambas), y sus correos, ya normalizados, DEBEN ser distintos. El nombre del negocio DEBE cumplir la regla de nombre de negocio (ADM-053). Los textos del complejo se recortan y no pueden quedar vacíos.

**Negativa.** La carga DEBE negarse, informar el motivo y no cambiar nada si existe algún usuario, algún complejo o un negocio distinto de `principal`, o si falta `principal`. Todo lo que escribe DEBE guardarse entero o no guardarse. De dos ejecuciones simultáneas contra la misma base, solo una DEBE cargar.

**Conexión y confirmación.** La carga DEBE pedir la cadena de conexión y usar solo la ingresada, nunca una tomada de la configuración local ni del entorno. Antes de escribir DEBE mostrar el servidor y el nombre de la base, sin credenciales, y pedir confirmación explícita; sin ella NO DEBE escribir.

**Secretos.** Cada contraseña DEBE pedirse dos veces y coincidir. Las contraseñas y la cadena de conexión NO DEBEN mostrarse al escribirlas, imprimirse, registrarse ni incluirse en un mensaje de error. Las contraseñas se guardan solo como hash.

Motivo: en una base recién migrada el negocio `principal` no tiene dueño, no hay `SUPER_ADMIN` ni complejo, y la semilla no se puede usar en producción.

#### Escenario: Carga correcta
- Dada una base recién migrada
- Cuando el responsable ingresa los datos válidos y confirma
- Entonces existen la cuenta `SUPER_ADMIN`, el dueño de `principal`, el negocio con el nombre ingresado y el slug `principal`, y un complejo de ese negocio

#### Escenario: Cuentas utilizables
- Dada una carga correcta
- Cuando las dos cuentas ingresan y el dueño da de alta una cancha
- Entonces ambos ingresos responden bien y la cancha se crea en el complejo cargado

#### Escenario: Segunda ejecución
- Dada una base ya cargada
- Cuando se vuelve a ejecutar la carga, incluso con otros datos
- Entonces se niega con el motivo y ningún dato cambia

#### Escenario: Base con datos
- Dada una base con solo un usuario, solo un complejo o un segundo negocio
- Cuando se ejecuta la carga
- Entonces se niega y ningún dato cambia

#### Escenario: Falta el negocio `principal`
- Dada una base sin el negocio `principal`
- Cuando se ejecuta la carga
- Entonces se niega y no crea cuentas, negocios ni complejos

#### Escenario: Datos inválidos
- Dado un correo mal formado, una contraseña débil, una cuenta sin teléfono o un complejo sin dirección
- Cuando se intenta la carga
- Entonces se informa el campo y la regla incumplida y no se escribe nada

#### Escenario: Correos iguales
- Dado el mismo correo para las dos cuentas, con distintas mayúsculas o espacios
- Cuando se intenta la carga
- Entonces se rechaza y no se escribe nada

#### Escenario: Confirmación de contraseña distinta
- Dada una confirmación que no coincide
- Cuando se ingresa
- Entonces no se escribe nada con esa contraseña

#### Escenario: Sin confirmación de la base
- Dado el resumen con el servidor y la base, sin usuario ni contraseña
- Cuando el responsable no confirma
- Entonces la carga termina sin escribir

#### Escenario: Secretos en la salida
- Dada una ejecución correcta y otra con error de conexión o de escritura
- Cuando se revisa todo lo impreso
- Entonces no aparecen las contraseñas ni la cadena de conexión

#### Escenario: Fallo a mitad de la carga
- Dado un error al escribir el último dato
- Cuando la carga termina
- Entonces la base queda como antes

#### Escenario: Dos ejecuciones simultáneas
- Dada una base recién migrada
- Cuando dos cargas confirman a la vez
- Entonces una completa los datos, la otra se niega y queda una sola cuenta `SUPER_ADMIN`, un dueño y un complejo
