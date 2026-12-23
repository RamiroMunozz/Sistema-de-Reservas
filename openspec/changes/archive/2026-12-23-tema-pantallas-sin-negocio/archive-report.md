# Informe de archivo: tema-pantallas-sin-negocio

Archivado el 2026-12-23. Corrección corta, solo frontend: el ingreso, el registro, "Mis reservas" y la raíz usan el tema del negocio que muestra la barra. Reemplaza la decisión del 2026-12-22 de dejarlas en "Oscuro".

## Specs fusionadas

- `administracion`: ADM-059 reemplazado (de 18 a 26 escenarios) y observación 41 agregada. Siguen siendo 65 requisitos.
- `reservas`: RES-021 reemplazado (de 13 a 14 escenarios) y una frase del resumen corregida. Siguen siendo 48 requisitos.
- Los dos requisitos son idénticos a su delta y los demás no cambiaron (comparación por script). NEG-029 y NEG-030 no hizo falta modificarlos.

## Commit y verificación

- Código y artefactos: `77628d8`, con la CI en verde.
- Lint, build, `verificar:paleta`, `verificar:contraste` y `verificar:temas` (35 casos) correctos. Los casos nuevos fallaban con el `index.html` anterior.
- Backend sin cambios; suite completa 2208 de 2208 sobre `77628d8`.
- Guion en Chromium con dos negocios: visitante, jugador, dueño y negocio inexistente. "Mis reservas" revisada en los cinco temas.
- Sin `sdd-verify` formal.

## Pendientes

1. Primer ingreso de un dueño en un navegador: puede verse "Oscuro" un instante (observación 41 de `administracion`).
2. Sin comprobar en el navegador: súper admin (cubierto por los casos del script), cierre de sesión, falta de red en estas pantallas, Firefox y teléfono real. La tarea 4.1 nombraba al súper admin y el cierre de sesión.
