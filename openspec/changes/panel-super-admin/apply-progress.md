# Apply progress: panel-super-admin (N.º 22)

Mode: Strict TDD. Delivery: `ask-on-risk`, one user commit per slice on `desarrollo`, up to 650 lines per slice.

## Phase 0: preparation (done)

- 0.1 and 0.2: branch `desarrollo`, base `bbc2af7` (planning commit), clean tree at the start of T1.
- 0.3: `reservas_prueba` (port 5434) with 18 migrations, none pending; seed reloaded on 2026-12-28.
- 0.4: backend baseline `unit` 2168 of 2168 in 71 files and `db` 971 of 971 in 51 files, nothing skipped.
- 0.5: `tsc`, lint, build and the three `verificar` checks correct.

The baselines in 0.3 to 0.5 were reported by the coordinator; the T1 executor did not rerun the full suites.

## T1: business sign-up with its first complex (tasks 1.1 to 1.4 done)

### TDD cycle evidence

| Task | Test file | Layer | Safety net | RED | GREEN | Triangulate | Refactor |
|---|---|---|---|---|---|---|---|
| 1.1 | `tests/altaNegocio.test.ts` | db (supertest) | `altaNegocio`, `cargaInicial`, `temaNegocio`, `concurrenciaSlugs`: 58/58; `slugNegocio`, `registroJugador`, `matrizDePermisos`, `cargaInicialReglas`: 435/435 | 12 new cases failed: no complex created, court creation 400, trimmed email 400, invalid bodies answered 201 | `altaNegocio` and `cargaInicial` 41/41 | 14 new cases | None needed |
| 1.2 | same | db | same | 1 case failed: expected 500, got 201 (no complex written) | passes | Single scenario; forced by a temporary `CHECK` on `complexes` | None needed |
| 1.3 | `tests/cargaInicial.test.ts` | db | included above | N/A: pure extraction (approval tests) | `cargaInicial` green | N/A | `complejoSchema` moved to `complejo.dto.ts` |
| 1.4 | covered by 1.1 and 1.2 | db | same | see 1.1 and 1.2 | see 1.1 | see 1.1 | None needed |

Characterization (passed before the change, not RED): 73-byte password rejected with `dueno.password`; the 409 cases for email, slug and previous address.

### Work unit evidence

| Evidence | Result |
|---|---|
| Focused tests | `npm run test:db -- tests/altaNegocio.test.ts tests/cargaInicial.test.ts tests/temaNegocio.test.ts tests/concurrenciaSlugs.test.ts`: 72/72. `npm run test:unit -- tests/slugNegocio.test.ts tests/registroJugador.test.ts tests/matrizDePermisos.test.ts tests/cargaInicial tests/flujoCargaInicial`: 478/478. `npx tsc --noEmit`: no errors |
| Runtime harness | N/A: supertest over the application against `reservas_prueba` |
| Rollback boundary | Code only: `modules/negocios` (`complejo.dto.ts`, `negocio.dto.ts`, `cargaInicial.dto.ts`, `negocio.service.ts`) and the five test files |

### Size

275 changed lines (additions plus deletions, new file included, without `openspec/`): 96 in code and 179 in tests.

### Deviations

- `negocio.controller.ts` did not need changes (1.4 mentions an adjustment): it already passes the parsed body and returns the service result.
- `slugNegocio`, `registroJugador`, `temaNegocio` and `concurrenciaSlugs` fixtures now send the owner phone and the complex.

### Pending

- 1.5: fixtures adjusted and focused tests green; the full Cierre B (`test:unit` and `npm test`) is run by the coordinator.
- 1.6 (measured above, under the limit) and 1.7 (user commit).

## Next

T2 (tasks 2.1 to 2.6).

### Cierre B de T1 (2026-12-28, repetido por el orquestador)

- `test:unit` con `DATABASE_URL` inalcanzable: 2168 de 2168 en 71 archivos.
- `test:db` completo en tres partes (`--shard`), cada una sobre una copia de `reservas_prueba` con la semilla recargada, borrada al terminar: 333, 249 y 403, en total 985 de 985 en 51 archivos.
- Sin fallos ni pruebas omitidas. `tsc --noEmit` sin errores.
- Medición: 275 líneas (96 de código y 179 de pruebas), por debajo del límite.
- Tareas 1.5 y 1.6 cumplidas. Queda 1.7, el commit del usuario.
