# Delta spec: canchas (cambio `despliegue`)

La página pública distingue un error de carga de una lista vacía y ofrece reintentar. Al archivar el cambio, esta delta se fusiona en `openspec/specs/canchas/spec.md`.

El frontend no tiene pruebas automáticas (`calidad-ci`): estos escenarios se verifican en el navegador (guiones).

## MODIFICADO

### CAN-013: Catálogo de canchas en la página de reservas (frontend)

La página `BookingsPage` DEBE servirse en la ruta `/:slug` (sin marca ni personalización propias), cargar las canchas del negocio de ese slug (CAN-001) y mostrarlas con nombre, rótulo del deporte (CAN-023), superficie, la marca "Techada" si `isIndoor` es verdadero y el precio por turno. Los slugs reservados (NEG-003) NO DEBEN resolverse como negocio: `/login`, `/reserva/:codigo`, `/mis-reservas` y `/admin` conservan sus páginas. Si el slug no corresponde a un negocio activo (404, NEG-005) DEBE mostrar un mensaje de negocio no encontrado en lugar del catálogo. DEBE ofrecer un filtro por deporte en el cliente y NO DEBE enviar ese filtro al servidor. Sus opciones DEBEN ser "Todos los Deportes" (inicial) y una por cada deporte distinto de las canchas cargadas, con su rótulo, sin repetir y en orden alfabético del español que compare los números por su valor ("Fútbol 5" antes que "Fútbol 11"). NO DEBE ofrecer un deporte sin canchas cargadas. Si al volver a cargar las canchas ninguna tiene el deporte elegido, DEBE volver a "Todos los Deportes". La grilla de horarios y la reserva se rigen por `reservas`.

La página DEBE distinguir tres situaciones en lugar de la lista:

- **Error de carga:** si falla la consulta del negocio o la de sus canchas (sin respuesta, o un error distinto del 404), tanto en la primera carga como al volver a cargar, DEBE mostrar "No se pudieron cargar las canchas." con un botón "Reintentar". NO DEBE mostrar un mensaje de lista vacía ni canchas o turnos de la carga anterior.
- **Lista vacía:** si la carga fue correcta y el negocio no tiene canchas activas, DEBE mostrar "Este negocio todavía no tiene canchas disponibles.".
- **Filtro sin resultados:** si hay canchas cargadas y ninguna corresponde al filtro, DEBE mostrar "No se encontraron canchas disponibles para este filtro.".

"Reintentar" DEBE volver a pedir la carga completa, mostrando el estado de carga; con éxito muestra el catálogo sin recargar la página y, si vuelve a fallar, el error se muestra de nuevo.

Si la carga del catálogo fue correcta pero falla la consulta de turnos de una cancha, esa cancha DEBE mostrar "No se pudieron cargar los turnos." con un botón "Reintentar" que vuelve a hacer la carga completa, y NO DEBE mostrar "Esta cancha no ofrece turnos este día.", que queda para una respuesta correcta sin turnos (RES-020). Las demás canchas muestran sus turnos.

Motivo: con un fallo de carga la página afirmaba que no había canchas para el filtro, lo que es falso y no dejaba cómo reintentar.
(Previously: un error de carga y un negocio sin canchas mostraban el mismo mensaje de filtro sin resultados, sin reintento, y un fallo al consultar los turnos se mostraba como un día sin turnos.)

#### Escenario: Filtrar por deporte
- Dadas canchas de fútbol 5 y de pádel cargadas
- Cuando el usuario elige "Pádel"
- Entonces solo se muestran las canchas con `sport = pádel`, sin nueva llamada al catálogo

#### Escenario: Opciones según las canchas
- Dado un negocio con dos canchas de `pádel`, una de `fútbol 11`, una de `fútbol 5` y ninguna de tenis
- Cuando el usuario abre la página
- Entonces ve "Todos los Deportes", "Fútbol 5", "Fútbol 11" y "Pádel", en ese orden, sin repetir y sin "Tenis"

#### Escenario: El deporte elegido desaparece
- Dado el filtro en "Pádel"
- Cuando las canchas se vuelven a cargar y ninguna es de pádel
- Entonces el filtro vuelve a "Todos los Deportes" y se muestran las canchas cargadas

#### Escenario: Negocio sin canchas
- Dado un negocio activo sin canchas activas
- Cuando el usuario abre su página
- Entonces el filtro ofrece solo "Todos los Deportes" y la página muestra "Este negocio todavía no tiene canchas disponibles.", sin "Reintentar"

#### Escenario: Página de un negocio
- Dado un negocio activo con slug `principal`
- Cuando el usuario abre `/principal`
- Entonces ve las canchas de ese negocio y ninguna de otro

#### Escenario: Negocio inexistente o inactivo
- Dado un slug de un negocio inexistente o inactivo
- Cuando el usuario abre `/<slug>`
- Entonces ve un mensaje de negocio no encontrado y ningún catálogo

#### Escenario: Rutas propias de la aplicación
- Dado un usuario
- Cuando abre `/login`, `/mis-reservas` o `/admin`
- Entonces ve la página correspondiente y no se intenta resolver ese texto como slug

#### Escenario: Error de carga
- Dado que la consulta del negocio o la de sus canchas responde 500 o no responde
- Cuando el usuario abre la página
- Entonces ve "No se pudieron cargar las canchas." con "Reintentar" y ningún mensaje de lista vacía

#### Escenario: Reintento
- Dado el error de carga a la vista
- Cuando el usuario pulsa "Reintentar" y el servidor responde bien
- Entonces ve el catálogo sin recargar la página; si vuelve a fallar, ve el mismo error

#### Escenario: Fallo al volver a cargar
- Dado un catálogo a la vista
- Cuando el usuario cambia la fecha y la carga falla
- Entonces ve el error con "Reintentar" en lugar de las canchas y turnos anteriores, con la fecha nueva elegida

#### Escenario: Fallo de los turnos de una cancha
- Dadas dos canchas cargadas, y la consulta de turnos de una de ellas que falla
- Cuando termina la carga
- Entonces esa cancha muestra "No se pudieron cargar los turnos." con "Reintentar", y la otra muestra sus turnos
