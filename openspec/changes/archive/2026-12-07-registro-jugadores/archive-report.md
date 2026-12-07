# Informe de archivo: registro-jugadores (2026-12-07)

Espejo en Engram: `sdd/registro-jugadores/archive-report`.

## Specs fusionadas

| Dominio | Cambios |
|---|---|
| `autenticacion` | AUT-031 agregado (31 requisitos); AUT-001, AUT-002 y AUT-012 modificados; observaciones 1, 8 y 10 actualizadas |
| `negocios` | NEG-007 modificado |
| `administracion` | ADM-008 y ADM-016 modificados |
| `reservas` | RES-013 y RES-016 modificados |

## Estado final

- Commits: `0b78264` y `1ec8488` (T1, con `size:exception` en el segundo), `fc57b74` (T3a), `8614159` (T2) y `8d6cd91` (T3b).
- Tareas: 36 de 36.
- Verificaciones: `tsc` sin errores, `test:unit` 970 de 970, `npm test` 1251 de 1251, lint y build del frontend, y prueba manual en el navegador.
- `sdd-verify`: 0 críticos.
- Revisiones de Gentle AI aprobadas (T1 y el rango `29b5eba..8d6cd91`), sin correcciones.

## Pendientes

- Sin prueba automática de `user.phone` en `GET /admin/all` y `GET /admin/daily` (W1).
- Alta de negocio: los nombres se miden antes de recortar y el correo del dueño no tiene máximo.
- El mensaje de correo en uso está duplicado en dos servicios.
- Las cuentas anteriores pueden tener un teléfono sin normalizar, y el enlace de WhatsApp quedaría mal armado.
- Detalles: nombre del parámetro del enlace de WhatsApp y prefijo escrito a mano en la página de registro.
- El registro no se ofrece a negocios reales hasta `politica-cobro`.
