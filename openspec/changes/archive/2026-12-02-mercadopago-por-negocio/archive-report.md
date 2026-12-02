# Informe de archivo: mercadopago-por-negocio

**Fecha de archivo**: 2026-12-02
**Carpeta archivada**: `openspec/changes/archive/2026-12-02-mercadopago-por-negocio/`

## Estado al cierre

- Tareas: 75 de 75 marcadas, con las salvedades de abajo.
- Pruebas: `npm test` 965 de 965 en 55 archivos contra `reservas_prueba`; `tsc`, lint y build sin errores.
- CI: en verde sobre `1d20a98` (corrida 46945669512, lanzada a mano porque el push no la inició).
- `verify-report.md` es del 2026-12-01, anterior a la corrección de NEG-023, y no se repitió.
- Revisión de Gentle AI del rango `6699da2..1d20a98` (riesgo alto): omitida por el usuario. La corrección de NEG-023 no tuvo revisión independiente.
- Las casillas de criterios de éxito de `proposal.md` no se modificaron.

## Sin verificar, aceptado por el usuario

- Reembolso directo por API: Mercado Pago responde 401 (`unauthorized`, causa 7) con cuentas de prueba, con tarjeta y con dinero en cuenta. Causa sin confirmar. Se prueba con una cuenta real antes de ofrecer el sistema. Alternativa probada: devolver desde Mercado Pago y después registrar el reembolso en el panel.

## Sin verificar, informado al usuario

- `expires_in`: el vencimiento guardado coincide con el plazo asumido de 180 días, así que no se distingue si Mercado Pago lo envió.
- Código HTTP exacto de la renovación rechazada al quitar el permiso.
- Causa del 502 del primer envío del webhook del primer pago.

## Requisitos fusionados en `openspec/specs/`

| Dominio | Agregados | Modificados | Antes → después |
|---|---|---|---|
| administracion | 3 (ADM-020 a ADM-022) | 1 (ADM-010) | 19 → 22 |
| negocios | 11 (NEG-013 a NEG-023) | 0 | 12 → 23 |
| pagos | 3 (PAG-027 a PAG-029) | 12 (PAG-001, 005 a 009, 017, 019, 020, 021, 024, 025) | 26 → 29 |
| reservas | 0 | 2 (RES-023, RES-032) | 36 → 36 |

La fusión se hizo con un script que comprobó que no hay IDs repetidos y que los requisitos no modificados quedaron idénticos. Se actualizó además "Fuera de alcance" de `negocios`. Las secciones "Observaciones" y "Evidencia" no se revisaron.
