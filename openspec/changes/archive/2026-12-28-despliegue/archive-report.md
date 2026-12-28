# Informe de archivo: despliegue (N.º 25)

**Fecha de archivo**: 2026-12-28
**Modo de artefactos**: hybrid (`openspec/` + Engram)
**Destino**: `openspec/changes/archive/2026-12-28-despliegue/`

## Resumen

El sistema está publicado gratis en Render (backend y web) y Neon (PostgreSQL 16). El cambio agregó la compilación de producción, `render.yaml`, la carga inicial por consola, el aviso de servidor iniciando, el error de carga con reintento y la guía de publicación.

55 de 57 tareas marcadas. Sin marcar: **6.12** (Mercado Pago de prueba, opcional; el usuario lo dejó para más adelante) y **7.3** (commit de este archivo, del usuario).

No hubo `verify-report`. La verificación es la de cada tramo y la de la publicación, en `apply-progress.md`.

## Requisitos fusionados

| Dominio | Agregado | Modificado | Antes | Después |
|---|---|---|---|---|
| `negocios` | NEG-041 | Ninguno | 40 | 41 |
| `administracion` | ADM-069 | Ninguno | 68 | 69 |
| `canchas` | Ninguno | CAN-013 | 23 | 23 |

La fusión la hizo un script fuera del repositorio, porque el formato del proyecto (`### ID:`, `## AGREGADO`) difiere del nativo; `sdd-archive-compose` no se invocó. El script comprobó que cada bloque es igual al de su delta y que los demás requisitos no cambiaron. Aparte: una entrada de "Evidencia" por requisito y dos líneas de "Fuera de alcance" de `autenticacion`, que remitían a este cambio.

## Commits

`84b6e8c` (planificación), `1857791`, `f84730a`, `6fdfa6a`, `4efb8b5` (código), `b2087cf` (guía) y `4e82ce5` (`TRUST_PROXY` y respaldo). Todos en `main`.

## Hallazgos de la publicación

- `TRUST_PROXY` era `3` y no `1`: con `1`, los visitantes compartían los límites de intentos. Con cinco pedidos parecía estable; hicieron falta más.
- `pg_restore` directo de un respaldo de Neon falla en PostgreSQL común por `pg_attver`. La guía tiene el procedimiento corregido.
- Render no publica un commit que no cambia `backend/` ni `frontend/`.

## Pendientes

1. Mercado Pago publicado (6.12) y rotación de `MERCADOPAGO_CLAVE_CIFRADO`.
2. Los respaldos son manuales. Restaurar sobre una base de Neon no se ensayó.
3. Sin comprobar: `channel_binding=require` con Prisma, y que otra sincronización del blueprint conserve las variables cargadas a mano.
4. Confirmar si el teléfono del complejo, público en la API, es personal. No hay pantalla para editar los datos del complejo.
5. Los errores de la API llevan un `type` con el dominio de ejemplo `https://api.tudominio.com`.
6. Los límites de intentos viven en memoria: se reinician cuando el servidor se duerme.
7. Firefox y lector de pantalla sin probar; pruebas del frontend en `calidad-ci` (N.º 24).
