# Informe de verificación: mercadopago-por-negocio

Fecha: 2026-12-01. Copia en Engram: `sdd/mercadopago-por-negocio/verify-report`. Verificación diagnóstica, sin bucle de corrección.

## Resultado

Parcial: 0 críticos, 4 advertencias y 2 sugerencias. La implementación automatizable pasa; al momento de verificar faltaban 24 tareas del usuario (pruebas `db`, cierres, pasos manuales y commits).

## Ejecución

| Comando | Resultado |
|---|---|
| `backend`: `npm run test:unit` con `DATABASE_URL` inalcanzable | 41 archivos, 779 de 779 |
| `backend`: `npx tsc --noEmit` | sin errores |
| `frontend`: `npm run lint` | sin errores |
| `frontend`: `npm run build` | correcto |
| `backend`: `npm test` contra `reservas_prueba` (corrido después por el usuario) | 958 de 960; las 2 fallas eran defectos de pruebas `db` nuevas, corregidos; esos 2 archivos, 23 de 23 |

## Cumplimiento

Método: presencia del ID del requisito en las pruebas, no lectura de cada escenario.

| Requisitos | Implementado | Cobertura |
|---|---|---|
| NEG-013 a NEG-023 | Sí | Pruebas unitarias; aislamiento, unicidad y concurrencia en pruebas `db` (`aislamientoMercadoPago`, `migracionConexionMercadoPago`, `concurrenciaRenovacionMercadoPago`) |
| PAG-027 a PAG-029 y PAG modificados | Sí | `webhookPago`, `preferenciaPago`, `reembolsoPago`, `linkDePago`, `rutasPublicasToken`; aislamiento A/B en `aislamientoReservasPagos` |
| RES-023, RES-032 | Sí | `reservaInvitadoCrear`, `negociosPorSlug` |
| ADM-010, ADM-020 a ADM-022 | Sí | Sin pruebas automáticas (el frontend no tiene); dependen de T-6.5 y T-7.6 |

## Coherencia con el diseño

- Estados `CONECTADA`, `REVOCADA` y `DESCONECTADA` con `CHECK` por estado.
- Bloqueo `pg_advisory_xact_lock(3, hashtext(idNegocio))`.
- AES-256-GCM con IV por cifrado y AAD `mercadopago:<negocio>:<campo>`.
- D9, D10 y D13 implementadas; `collector_id` comparado con `mpUserId`.
- Desvío aceptado: `obtenerVariableMercadoPago` queda como función interna (la usa el 503 de PAG-007).
- Reglas de `AGENTS.md`: sin `any`, controladores sin Prisma, filtrado por negocio, UTC en el frontend.

## Hallazgos

- **W1 y W2 (resueltas):** la delta spec de `pagos` decía 500 para la falta de `BACKEND_URL` y para la falla de la consulta del pago; el código responde 502 sin detalle por seguridad (el error crudo del SDK puede traer el token). Se alineó la spec (PAG-007 y PAG-017).
- **W3:** ADM-010 y ADM-020 a ADM-022 sin pruebas automáticas; quedan para T-6.5.
- **W4:** R1 (`collector_id` igual al `user_id` del vendedor) y R2 (credencial de `/oauth/token`) sin verificar contra Mercado Pago real; si R1 falla, el webhook descarta todos los pagos. Se verifican en T-3.9 y T-7.6.
- **S1:** documentar la función interna y el cambio a 502 (hecho en la spec).
- **S2:** el aislamiento real dependía de las pruebas `db`; ya se ejecutaron en verde.
