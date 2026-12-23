# Progreso de aplicación: tema-pantallas-sin-negocio

Modo: estándar (frontend). Almacén: hybrid. Tareas 1.1 a 3.1 hechas (8 de 11); pendientes 4.1 a 4.3.

## Verificación (desde `frontend/`, binarios de `node_modules/.bin`)

| Comando | Resultado |
|---|---|
| `node scripts/coherencia-temas.mjs` con el `index.html` de `0ae83b3` (RED) | 10 incoherencias (9 casos y las claves de `localStorage`), código 1 |
| `node scripts/coherencia-temas.mjs` | 5 temas en 5 copias, 4 rutas fijas y 35 casos, código 0 |
| `eslint .` | sin errores |
| `tsc -b` | sin errores |
| `vite build` sin `VITE_API_URL` | correcto |
| `node scripts/clases-paleta.mjs` | Total: 0 |
| `node scripts/contraste.mjs` | todos los pares cumplen en 5 temas |

## Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `verificar:temas`: 35 de 35 casos |
| Ejecución | Guion temporal que importa `utils/tema.ts` con Node: 11 casos de `temaDePantalla`, 0 fallas. El recorrido en el navegador es la tarea 4.1 |
| Límite de reversa | `index.html`, `utils/tema.ts`, `context/NegocioContext.tsx`, `scripts/coherencia-temas.mjs`, deltas y tres documentos |

## Desvíos

Ninguno respecto del diseño decidido. NEG-030 no se modificó.

## Riesgos

- El primer ingreso de un dueño en un navegador sin su panel en la caché puede mostrar "Oscuro" mientras carga su negocio (regla del panel).
- Con error al consultar su negocio, el dueño ve "Oscuro" también en las pantallas sin negocio, aunque haya caché.
- "Mis reservas" se ve ahora en los cinco temas: falta la comprobación visual (4.1).

## Guion del navegador (orquestador, 2026-12-23, Chromium, `vite build` y `vite preview`)

Negocios de prueba: `principal` en "Claro" y `otro-negocio` en "Cacao". Se registró cada cambio de `data-theme` durante la navegación y la recarga.

- **Visitante:** sin negocio visitado, el ingreso va en "Oscuro"; tras visitar `principal`, el ingreso y el registro van en "Claro" desde la recarga, sin pasar por "Oscuro".
- **Jugador:** ingreso, página del negocio, "Mis reservas", vuelta y recarga, siempre en "Claro". Tras visitar `otro-negocio`, "Mis reservas" va en "Cacao".
- **Dueño de `principal`, con `otro-negocio` como último visitado:** "Mis reservas" y la raíz van en "Claro", el tema de su negocio.
- **Último negocio inexistente (404):** "Oscuro", y se olvida.
- **"Mis reservas" en los cinco temas a 396 px:** tarjetas de los cinco estados y filtros legibles, sin desborde horizontal.
- **Límite conocido:** la primera vez que un dueño ingresa en un navegador puede verse "Oscuro" un instante mientras carga su negocio; después queda en la caché.
- **Sin comprobar:** súper admin en el navegador (sí en los casos del script), Firefox y teléfono real.
