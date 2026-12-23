# Tareas: tema-pantallas-sin-negocio

Un solo tramo y un commit. Frontend sin TDD estricto (`calidad-ci`); los casos de `verificar:temas` se escribieron primero y se observó su falla.

## Review Workload Forecast

| Campo | Valor |
|---|---|
| Líneas cambiadas (altas + bajas, sin `openspec/`) | unas 130 |
| Estrategia de entrega | ask-on-risk |

Decision needed before apply: No
Chained PRs recommended: No
400-line budget risk: Low

## 1. Especificación y diseño

- [x] 1.1 Propuesta, diseño y tareas.
- [x] 1.2 Deltas de ADM-059 y RES-021.

## 2. Código

- [x] 2.1 Casos nuevos en `frontend/scripts/coherencia-temas.mjs` y falla observada con el `index.html` de `0ae83b3`.
- [x] 2.2 Regla de pantalla en `frontend/src/utils/tema.ts`.
- [x] 2.3 Caché del negocio recordado en `frontend/src/context/NegocioContext.tsx`.
- [x] 2.4 Script del `<head>` en `frontend/index.html`.
- [x] 2.5 Lint, `tsc -b`, build, `verificar:temas`, `verificar:paleta` y `verificar:contraste`.

## 3. Documentación

- [x] 3.1 Glosario, skill `dominio-reservas` y hoja de ruta.

## 4. Cierre

- [x] 4.1 Guion en el navegador (orquestador): visitante, jugador, dueño y súper admin; ingreso, registro, "Mis reservas" y raíz; recarga sin destello; ingreso y cierre de sesión.
- [x] 4.2 Commit del usuario: `fix(frontend): mantener el tema del negocio en Mis reservas, ingreso y registro`.
- [x] 4.3 Archivo del cambio y fusión de las deltas.
