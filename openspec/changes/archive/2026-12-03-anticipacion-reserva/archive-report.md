# Informe de archivo: anticipacion-reserva

Fecha: 2026-12-03.

## Estado al cierre

- Tareas: 27 de 27.
- Commits: `802b163` (planificación y backend) y `d0aef5e` (frontend y documentación), publicados en `desarrollo` con la CI en verde (corrida 47155511867).
- Pruebas: `tsc` sin errores, `test:unit` 821 de 821, `npm test` 1002 de 1002 en 57 archivos contra `reservas_prueba` recién sembrada, y lint y build del frontend correctos.
- Prueba de humo en el navegador correcta. El flujo de pago de Mercado Pago no se probó.
- Verificación SDD: pasa con advertencias, sin hallazgos críticos (ver `verify-report.md`).
- Revisión de Gentle AI de `925c32c..d0aef5e`: aprobada, con una sugerencia (la lógica de hora del frontend no tiene pruebas automáticas).

## Fusión de specs

- `reservas`: 7 requisitos modificados (36 antes y después) y observación 15 reemplazada.
- `administracion`: 3 requisitos modificados (22 antes y después).
- La revisión de la fusión fue aprobada con una advertencia no bloqueante: la observación 12 de `reservas` quedó desactualizada respecto de RES-021.

## Pendientes aceptados

- RES-020 y ADM-011 citan rutas anteriores a las de slug (previo a este cambio).
- El commit del backend superó el presupuesto de 400 líneas y no usa Conventional Commits.
- `npm audit` informa vulnerabilidades previas en los dos paquetes.

## Traslado

El clasificador de permisos denegó el traslado al agente de archivo; se hizo con `git mv` a pedido del usuario.
