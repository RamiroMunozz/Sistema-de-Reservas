# Exploración: edicion-canchas (N.º 10)

Realizada el 2026-12-07, solo por lectura (sin ejecutar pruebas). Espejo en Engram: `sdd/edicion-canchas/explore`. Rutas bajo `backend/src/modules/` salvo indicación.

## Estado actual

- Existen `POST /api/v1/admin/courts` y `PATCH /api/v1/admin/courts/:id` (`admin/admin.routes.ts:11-12`), solo para el dueño. No hay `DELETE`. Desactivar y reactivar ya es `PATCH {isActive}`.
- DTO (`admin/admin.dto.ts:4-19`): `name` con `min(3)`, sin máximo ni `trim`; `pricePerSlot` positivo, sin máximo ni límite de decimales. El `PATCH` parcial es correcto.
- Pertenencia correcta (`admin/admin.service.ts:20,36,40-48`): lo ajeno responde 404.
- `GET /admin/complexes` devuelve solo las canchas activas (`admin/admin.service.ts:60-63`).
- Límites de la base (`schema.prisma:198,201`: `VarChar(100)`, `Decimal(10,2)`). Inferido: un nombre largo o un precio de 100.000.000 da 500; `0.001` se guardaría como 0,00; un nombre de espacios se acepta.

### Consumidores de `isActive`

| Consumidor | Efecto de desactivar |
|---|---|
| Catálogo, detalle y disponibilidad pública | La oculta o responde 404 |
| Alta de reserva (jugador, dueño, invitado) | 400 "La cancha no está disponible." |
| Horarios ocupados, agenda diaria, historial, métricas | No filtra |
| Mis reservas, link del invitado, reintento de pago, webhook, barrido | No filtra |

- Las reservas futuras de una cancha desactivada siguen vigentes, pero desaparecen de la grilla, porque las columnas salen de las canchas activas (`frontend/src/pages/AdminDashboard.tsx:296,952,974`).
- Un cambio de precio no afecta reservas ni señas existentes: `totalPrice` y `depositAmount` se guardan al crear. Nombre, deporte y superficie se leen en vivo.

### Panel (`AdminDashboard.tsx`)

- La pestaña "Canchas" (`:1095-1290`) solo tiene el alta y una lista sin acciones.
- Falta `FUTBOL_7` en el selector (`:1154-1156`); el precio exige `min=1000 step=500` (`:1184-1185`).
- `pricePerSlot` llega como texto. El modal de turno manual lista `complejo.courts` (`:1478-1486`).

### Specs y pruebas

- CAN-002, CAN-003, CAN-005 y CAN-015 citan rutas que no existen (las reales son `/api/v1/negocios/:slug/courts...`).
- Cambian CAN-009, CAN-010, CAN-014 y ADM-012. Se resuelven las observaciones 9 y 10 de `canchas` y la 14 de `administracion`.
- `aislamientoAdmin.test.ts:342-362` exige solo activas en `/admin/complexes`: debe cambiar. El frontend no tiene pruebas.

Los complejos quedan fuera de alcance.

## Opciones

| Tema | Recomendada | Alternativa |
|---|---|---|
| Formulario | Componente compartido por alta y edición | Todo dentro de `AdminDashboard` (archivo de más de 1500 líneas) |
| Aviso de reservas futuras | Contador en `/admin/complexes` (probable con TDD) | Calcularlo en el panel con todo el historial |

Se reutiliza el `PATCH` actual. El cambio en `/admin/complexes` y el filtrado del panel van en el mismo commit.

## Tamaño estimado

| Tramo | Contenido | Líneas |
|---|---|---|
| T1 | Validación de nombre y precio | 60-110 |
| T2 | Inactivas, desactivar y reactivar, grilla, modal, contador | 180-280 |
| T3 | Edición en el panel | 220-320 |

El código suma 460-710 y supera el presupuesto de 400 líneas.

## Decisiones de producto

1. Reservas futuras al desactivar. Recomendado: mantenerlas, bloquear las nuevas y confirmar diciendo cuántas hay.
2. Grilla. Recomendado: columna "Inactiva" solo si tiene reservas ese día; excluida del turno manual.
3. Precio y señas existentes. Recomendado: sin cambios.
4. Cambiar deporte, superficie o nombre con reservas futuras. Recomendado: permitirlo.
5. Mover la cancha a otro complejo. Recomendado: sí, cuando hay más de uno.
6. Límites. Recomendado: nombre de 3 a 100; precio de 1 a 99.999.999,99 con dos decimales; sin mínimo de 1000 ni paso de 500.
7. Corregir las rutas viejas de las specs. Recomendado: sí.

## Riesgos

- Ventana mínima entre la validación y la creación en la que se puede desactivar la cancha.
- Una reserva `PENDING` de una cancha desactivada se puede seguir pagando.

## Decisiones confirmadas por el usuario (2026-12-07)

1. Al desactivar, las reservas futuras se mantienen; se bloquean las nuevas y la confirmación indica cuántas hay.
2. La grilla muestra la columna de una cancha inactiva, rotulada "Inactiva", solo los días con reservas; no se ofrece en el turno manual.
3. Las decisiones 3 a 7 se aprueban con la recomendación: el precio no toca reservas ni señas; se puede cambiar nombre, deporte y superficie; se puede mover a otro complejo si hay más de uno; nombre de 3 a 100 y precio de 1 a 99.999.999,99 sin mínimo de 1000 ni paso de 500; se corrigen las rutas viejas de las specs.

Próxima fase: propuesta.
