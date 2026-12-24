# Avance de aplicación: configuracion-y-empleados

Modo: TDD estricto. Entrega: `ask-on-risk`, cadena `stacked-to-main` (un commit del usuario por tramo en `desarrollo`, sin PR).

## Estado

- Hechas: fase 0 (0.1 a 0.10) y tramo T1 (1.1 a 1.11): 21 de 155.
- Pendientes: 1.12 (commit del usuario), fase 2 (usuario) y T2a en adelante.
- **T1 mide 452 líneas y supera las 400: hay que consultar al usuario antes del commit.**

## Fase 0

| Tarea | Resultado |
|---|---|
| 0.1 | Hecha por el usuario en `1ed9757` y `71e1ca1` (y cierre `8dacfd4`). |
| 0.2 | Rama `desarrollo`, HEAD `8dacfd4` (la base `f811279` del diseño más los commits de planificación y cierre), árbol limpio al empezar. |
| 0.3 | `reservas_prueba` encendida (postgres:16-alpine, puerto 5434; la CI usa postgres:15), 15 migraciones sin pendientes y semilla recargada. |
| 0.4 | `tsc` sin errores; `unit` 1730 de 1730 (66 archivos); `npm test` 2483 de 2483 (106 archivos), sin omitidas ni fallos previos. |
| 0.5 | `lint`, `build`, `verificar:paleta` (0), `verificar:contraste` (5 temas) y `verificar:temas` (39 casos) correctos. |
| 0.6 | PostgreSQL 15 (https://www.postgresql.org/docs/15/sql-altertype.html): un valor agregado con `ALTER TYPE ... ADD VALUE` dentro de una transacción no se puede usar hasta el commit; `IF NOT EXISTS` solo emite un aviso. Prisma: `migrate diff --exit-code` devuelve 0 vacío, 1 error y 2 con diferencias (blog de Prisma en github.com/prisma/web; Context7 no confirma que corresponda a 5.22). No disponible: que `migrate deploy` aplique por archivo, restricciones manuales en el diff y exclusión o índice parcial con enum en el predicado. Rige el precedente de `20261217120000` y `20261217120100` y la comprobación de 1.9. |
| 0.7 | Express 5 reenvía al manejador de errores los rechazos de middleware asíncronos (expressjs.com/en/guide/migrating-5) y `app.router` es el router base. `router` 2.2.0 instalado (`lib/layer.js`): `handleRequest` hace `ret.then(null, next)`; `layer.match(path)` devuelve booleano y fija `layer.path` y `layer.params`; con `slash` devuelve path `''`. Zod: `discriminatedUnion` admite varios objetos con literales (zod.dev/api). Zod instalado 4.6.7, igual al lockfile (la tarea decía 4.4.3 local). |
| 0.8 | React: leer refs solo en efectos o manejadores; ref condicional al seleccionado y `scrollIntoView` (react.dev). Tailwind: `@theme inline` emite `var(--...)`, que se resuelve donde se usa, documentado con `[data-theme]`. Sin confirmar por documentación: `grid-cols-[...]` en 4.3.3 y la regla exacta de `react-hooks` sobre `setState` en efectos; se comprueban en T4. Instalados: React 19.2.8, Tailwind 4.3.3, eslint-plugin-react-hooks 7.1.1. |
| 0.9 | `bcrypt.compare('x','!')` devuelve `false` sin lanzar. |
| 0.10 | Tabla siguiente. |

| Paquete | Instalado | Lockfile |
|---|---|---|
| prisma | 5.22.0 | 5.22.0 |
| @prisma/client | 5.22.0 | 5.22.0 |
| express | 5.2.1 | 5.2.1 |
| router | 2.2.0 | 2.2.0 |
| bcrypt | 6.0.0 | 6.0.0 |
| zod | 4.6.7 | 4.6.7 |

## T1: migraciones, reversa, rol y token

### Archivos

- Nuevos: `backend/prisma/migrations/20261225120000_rol_empleado/migration.sql`, `backend/prisma/migrations/20261225120100_empleados_y_cuenta_activa/migration.sql`, `backend/prisma/reversas/20261225120100_empleados_y_cuenta_activa.sql` y `backend/tests/migracionEmpleados.test.ts`.
- Modificados: `backend/prisma/schema.prisma`, `backend/src/core/config/security.ts`, `backend/tests/ayudantes/tokens.ts`, `backend/tests/clasificacion/archivosConBase.ts` y `backend/tests/payloadJwt.test.ts`.

### Evidencia TDD

| Tarea | Prueba | Capa | Red de seguridad | RED | GREEN | Triangulación | REFACTOR |
|---|---|---|---|---|---|---|---|
| 1.1 a 1.4 | `migracionEmpleados.test.ts` | Base | Archivo nuevo; línea de base 2483/2483 | 12 de 12 fallan (`ENOENT` de los SQL y columna `activo` ausente) | 12 de 12 | Aceptación, rechazo por cada restricción, datos previos y reversa | Sin cambios necesarios |
| 1.5 | `tsc` | Estructural | `tsc` en 0 | `tsc` con 6 errores de rol tras generar el cliente | `tsc` en 0 con 1.7 | Omitida: cambio estructural | Sin cambios necesarios |
| 1.6, 1.7 | `payloadJwt.test.ts` | Unit | Incluida en 1730/1730 | 6 fallan, 25 pasan | 31 de 31 | Con y sin negocio, negocio no UUID, dueño y empleado | Sin cambios necesarios |
| 1.8 | `migracionNegocios`, `migracionConexionMercadoPago`, `migracionEmpleados` | Base | No aplica | No aplica | 42 de 42 | No aplica | Sin duplicación ni `any` |

Los dos casos de 401 (empleado sin negocio o con negocio no UUID) ya pasaban antes de 1.7, porque el rol desconocido se rechazaba; quedan como regresión.

### 1.9: bases temporales en el contenedor `reservas_prueba`

| Comprobación | Resultado |
|---|---|
| `migrate deploy` desde cero | 17 migraciones aplicadas; `migrate diff --exit-code` = 0 |
| `migrate deploy` sobre base previa (15 migraciones) con los datos de la semilla | 2 migraciones aplicadas; 3 usuarios, 1 negocio, 3 canchas y 21 horarios antes y después; usuarios activos; diff = 0 |
| Reversa con `psql -1 -v ON_ERROR_STOP=1`, con un empleado y su sesión | Código 0; empleado convertido a `JUGADOR`, contraseña `!`, sin negocio y sesión revocada; restricciones anteriores; filas de migración borradas |
| Diff tras la reversa contra el esquema anterior | 2: solo la variante `EMPLEADO` del enum (deriva conocida, D3) |
| Nuevo `migrate deploy` | 2 migraciones aplicadas; diff = 0 |

Las bases `tmp_t1_*` se borraron. La semilla actual no corre sobre el esquema anterior (el cliente de Prisma envía `activo`): los datos previos se cargaron con `pg_dump --data-only` desde una copia sembrada sin esa columna.

### 1.10: cierre del backend

- `tsc --noEmit`: 0 errores.
- `unit` con `DATABASE_URL` inalcanzable: 1738 de 1738 (66 archivos).
- `migrate deploy` sobre `reservas_prueba`: 17 migraciones, sin pendientes; semilla recargada.
- `npm test` (dos variables en 5434): 2503 de 2503 (107 archivos), sin omitidas. Semilla recargada al terminar.
- El frontend no se tocó.

### 1.11: líneas

`git diff --numstat` sin `openspec/`: 75 agregadas y 18 borradas (93). Archivos sin seguimiento: 359. **Total: 452.** La prueba de migración aporta 308. No se recortaron pruebas.

### Evidencia de la unidad de trabajo

| Evidencia | Valor |
|---|---|
| Prueba específica | `npm run test:db -- tests/migracionEmpleados.test.ts`: 12 de 12 |
| Verificación en ejecución | 1.9: migración desde cero y con datos previos, sin deriva, reversa y nuevo despliegue |
| Límite de reversa | Script de reversa y código de los archivos de T1; el valor `EMPLEADO` queda en el enum |

### Desvíos y pendientes

- Sin desvíos del diseño. Se sumaron casos a la prueba: contenido de la primera migración y `EMPLEADO` con 403 en tres rutas del dueño.
- `prisma generate` dio `EPERM` al reemplazar `query_engine-windows.dll.node` (los servidores en los puertos 3000 y 5173, ajenos a la sesión, seguían abiertos). Los tipos y el cliente quedaron actualizados, y el esquema genera sin errores en una carpeta temporal. Conviene repetir `npx prisma generate` con el backend detenido.
- La base de desarrollo no se tocó. Hasta la fase 2, el backend de desarrollo falla si usa el cliente nuevo.
- No verificado: las migraciones sobre PostgreSQL 15 (la CI) y la base de desarrollo.
