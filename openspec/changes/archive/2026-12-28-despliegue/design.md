# Diseño: despliegue (N.º 25)

Fecha: 2026-12-25. Base: `proposal.md` y las delta specs NEG-041, ADM-069 y CAN-013. RES-050 no se crea: el error de carga quedó en CAN-013.

## Enfoque técnico

Blueprint de Render con dos servicios que publican desde `main`, y Neon con conexión directa. El backend se compila con un `tsconfig` propio y las migraciones van al final de la compilación. La carga inicial es un servicio con cliente de Prisma inyectado y una conversación de consola que el usuario ejecuta en su máquina. En el frontend, un contador de pedidos demorados alimenta un aviso global, y `BookingsPage` separa error, lista vacía y filtro sin resultados.

No hay migraciones nuevas ni cambios en la API.

## Decisiones

### Compilación y publicación

**D1. `tsconfig.build.json` solo con `src`.** `build` pasa a `tsc -p tsconfig.build.json` y emite `dist/server.js`. `tsconfig.json` agrega `scripts/**/*` a `include`, así `tsc --noEmit` y la CI cubren `src`, `tests`, `prisma` y `scripts`. Ningún archivo de `src` importa de fuera de `src` (comprobado).
- Descartado: cambiar `start` a `dist/src/server.js`, porque publicaría también las pruebas y la semilla.
- Una carpeta `dist/` local anterior conserva `dist/src`: se borra una vez a mano. En Render y en la CI se parte de cero.

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "rootDir": "./src",
    "outDir": "./dist",
    "types": ["node"],
    "noEmitOnError": true
  },
  "include": ["src/**/*"],
  "exclude": ["node_modules", "dist"]
}
```

**D2. Orden de la compilación del backend:** `npm ci --include=dev`, `npx prisma generate`, `npm run build` y, al final, `npx prisma migrate deploy`. Así una compilación rota nunca toca la base, y una migración fallida deja en línea la versión anterior.
- `postinstall` no se cambia: `prisma skills sync || exit 0` nunca corta la instalación y ya corre en la CI (Linux). `prisma generate` va explícito para no depender del `postinstall` de `@prisma/client`.
- `binaryTargets` ya incluye `native` y `debian-openssl-3.0.x`: no se toca.
- Descartado: migrar en el arranque, porque se repetiría en cada despertar.
- Consecuencia: el código anterior atiende con el esquema nuevo hasta que la versión nueva pasa el control de salud. Las migraciones futuras deben ser compatibles con él o publicarse con el servicio suspendido.

**D3. `autoDeployTrigger: commit`.** La CI no corre en `main`, y no está verificado qué hace `checksPass` cuando el commit no tiene comprobaciones: podría no publicar nunca, sin avisar. La regla del proyecto ya exige CI en verde en `desarrollo` antes del fast-forward.

**D4. La CI comprueba lo que se publica.** En el trabajo `backend`, después de "Verificar tipos":

```yaml
      - name: Compilar para producción
        run: |
          npm run build
          test -f dist/server.js
          test ! -e dist/src
```

Y después de "Cargar la semilla":

```yaml
      - name: Arrancar el backend compilado
        run: |
          node dist/server.js &
          pid=$!
          curl --fail --silent --show-error --retry 20 --retry-delay 1 --retry-connrefused http://localhost:3000/health
          kill "$pid"
```

Se detiene antes de las pruebas `db` para que el barrido no interfiera.

### Configuración

**D5. `render.yaml` completo:**

```yaml
# Blueprint de Render. Sin secretos: solo nombres y valores públicos.
# Mercado Pago (opcional) se carga después, a mano, en el panel de turnos-canchas-api:
#   MERCADOPAGO_CLIENT_ID, MERCADOPAGO_CLIENT_SECRET, MERCADOPAGO_WEBHOOK_SECRET y
#   MERCADOPAGO_CLAVE_CIFRADO. Ver docs/operacion/despliegue.md.
services:
  - type: web
    name: turnos-canchas-api
    runtime: node
    plan: free
    region: virginia
    branch: main
    rootDir: backend
    buildCommand: npm ci --include=dev && npx prisma generate && npm run build && npx prisma migrate deploy
    startCommand: npm start
    healthCheckPath: /health
    autoDeployTrigger: commit
    envVars:
      - key: NODE_VERSION
        value: "24"
      - key: DATABASE_URL
        sync: false
      - key: JWT_SECRET
        generateValue: true
      # Las dos direcciones van sin barra final. Si Render asigna otra, corregirlas aquí.
      - key: BACKEND_URL
        value: https://turnos-canchas-api.onrender.com
      - key: FRONTEND_URL
        value: https://turnos-canchas-web.onrender.com
      # Saltos de proxy: se mide con la web publicada antes de aumentarlo.
      - key: TRUST_PROXY
        value: "1"

  - type: web
    name: turnos-canchas-web
    runtime: static
    branch: main
    rootDir: frontend
    buildCommand: npm ci --include=dev && npm run build
    staticPublishPath: dist
    autoDeployTrigger: commit
    envVars:
      - key: NODE_VERSION
        value: "24"
      - key: VITE_API_URL
        value: https://turnos-canchas-api.onrender.com/api/v1
    routes:
      - type: rewrite
        source: /*
        destination: /index.html
```

`NODE_VERSION` va en los dos porque `.nvmrc` está fuera de cada `rootDir`.

**D6. Mercado Pago queda fuera del blueprint.** Sin sus variables, el backend arranca, avisa y responde 503 a los pagos (`security.ts:52`, `mercadoPago.ts:102`). Al crear el blueprint se pide un solo secreto: `DATABASE_URL`.
- `JWT_SECRET` se genera con `generateValue`; el código solo exige que no esté vacío.
- `MERCADOPAGO_CLAVE_CIFRADO` **no** usa `generateValue`. El código exige base64 estándar de 32 bytes (`^[A-Za-z0-9+/]{43}=$`) y no arranca con otro formato. El generado debería cumplirlo, pero la documentación no aclara el alfabeto, y además hace falta una copia de respaldo. Se genera con el comando de `variables-entorno.md`.
- Descartado: declararlas con `sync: false`, porque obligaría a completarlas al crear el blueprint.
- A comprobar: que sigan cargadas después de volver a sincronizar el blueprint.

**D7. Las tres direcciones se versionan como valores fijos.** No son secretas, se revisan en el diff y nadie las escribe en un panel. Si un nombre está ocupado, se comparan las direcciones asignadas con `render.yaml`, se corrigen los valores y se publica desde `main`. `VITE_API_URL` se incrusta al compilar: si cambia, hay que recompilar el sitio.
- Descartado: `fromService` con `RENDER_EXTERNAL_URL` (no confirmado, y no permite agregar `/api/v1`) y `sync: false` (errores de tipeo).
- Síntomas para la guía: `FRONTEND_URL` mal puesta da error de CORS; `VITE_API_URL` mal puesta hace fallar toda carga; `BACKEND_URL` mal puesta rompe solo Mercado Pago.

**D8. `DATABASE_URL` directa de Neon**, sin `-pooler`, tal como la entrega el panel y con `&connect_timeout=15` al final, para tolerar el despertar de la base. `channel_binding` figura en el binario del motor de Prisma 5.22 instalado, así que se deja; no se probó contra Neon. Si `migrate deploy` lo rechaza, se quita solo ese parámetro y se conserva `sslmode=require`.

**D9. `TRUST_PROXY=1` y medición por cabeceras.** Con `1`, Express toma la última dirección de `X-Forwarded-For`, que agrega el proxy. En el peor caso varias personas comparten límite, pero no se puede eludir. Sin definir, todos compartirían el del proxy; un valor alto permitiría falsificar la IP.

`express-rate-limit` ya envía `RateLimit-Policy` con `pk`, un resumen de la clave del cliente (comprobado en la versión instalada). Se mide sin agotar cupos ni agregar código, con `GET /api/v1/public/bookings/prueba` (cupo de 120):

1. `curl.exe -s -D - -o NUL <URL>` desde la red de casa: anotar `pk`.
2. Repetir con `-H "X-Forwarded-For: 1.2.3.4"` y con otra IP falsa: `pk` **no** debe cambiar.
3. Repetir con la computadora conectada a los datos del celular: `pk` **debe** cambiar.
4. Repetir el paso 1 varias veces: `pk` debe ser estable.
5. Si falla 3 o 4, subir a `2` y repetir todo; si falla, a `3`. Si falla 2, el valor es demasiado alto: volver al anterior.

El valor final se guarda en `render.yaml`. Si ninguno cumple los pasos 2 a 4, queda `1` y se documenta la limitación.

### Carga inicial (NEG-041)

**D10. Piezas:**

| Archivo | Responsabilidad |
|---|---|
| `backend/src/modules/negocios/cargaInicial.dto.ts` | Esquemas Zod y lectura de la cadena de conexión. Puro |
| `backend/src/modules/negocios/cargaInicial.service.ts` | Negativa y escritura; recibe el `PrismaClient` |
| `backend/scripts/flujoCargaInicial.ts` | Conversación; recibe `Consola` y `crearCliente` |
| `backend/scripts/consola.ts` | Terminal real: entrada visible y oculta |
| `backend/scripts/carga-inicial.ts` | Arma las piezas y fija el código de salida |

Se ejecuta con `npm run carga:inicial` (`tsx scripts/carga-inicial.ts`) desde `backend/`. No usa `NegocioService.crearConDueno`, que respondería 409 y depende del cliente compartido.

```ts
// cargaInicial.dto.ts
export const cargaInicialSchema = z
  .object({
    plataforma: registerSchema,
    dueno: registerSchema,
    negocio: z.object({ nombre: nombreNegocioSchema }),
    complejo: z.object({
      nombre: textoObligatorio(150),
      direccion: textoObligatorio(255),
      telefono: z.string().trim().max(30).optional(), // vacío equivale a ausente
    }),
  })
  .superRefine(/* correos normalizados distintos: error en dueno.email */);
export type CargaInicialDTO = z.infer<typeof cargaInicialSchema>;
export const leerDestino = (url: string): { servidor: string; base: string } | null;

// cargaInicial.service.ts
export const motivoDeNegativa = (cliente: Prisma.TransactionClient): Promise<string | null>;
export const cargarBaseNueva = (cliente: PrismaClient, datos: CargaInicialDTO): Promise<void>;

// flujoCargaInicial.ts
export interface Consola {
  preguntar(texto: string): Promise<string>;
  preguntarOculto(texto: string): Promise<string>;
  decir(texto: string): void;
}
export type ResultadoCarga = "CARGADA" | "NEGADA" | "CANCELADA" | "ERROR";
```

**D11. Una transacción con `pg_advisory_xact_lock(6, 0)`.** Los espacios 2, 3, 4 y 5 están en uso; el 6 queda para la carga inicial y se anota en `direcciones.ts`. Orden: calcular los dos hashes **antes** de abrir la transacción, `SET LOCAL lock_timeout = '15s'`, bloqueo, `motivoDeNegativa`, `negocio.update` (solo `nombre`, por id), los dos usuarios y el complejo. Opciones: `maxWait` 15 s y `timeout` 30 s, por la latencia hasta Virginia.
- Usa el aislamiento por defecto (`READ COMMITTED`): la segunda ejecución vuelve a leer después del bloqueo, ve los datos de la primera y se niega.
- Descartado: apoyarse solo en las restricciones únicas, porque con correos distintos no evitan dos `SUPER_ADMIN`.
- No toma el bloqueo de slugs `(5, 0)`: no cambia el slug.

**D12. Conexión explícita.** Se crea `new PrismaClient({ datasourceUrl: url, log: [], errorFormat: "minimal" })`. Comprobado en el cliente generado: Prisma 5.22 lee `backend/.env` al importarse, pero la URL indicada en el constructor tiene prioridad. El flujo no puede importar `core/config/prisma.js`; una prueba lo garantiza con un `vi.mock` que lanza si alguien lo carga.

**D13. Conversación:**

1. Pide la cadena de conexión (oculta) y la valida con `leerDestino`.
2. Muestra servidor y base, conecta y consulta `motivoDeNegativa`: si no se puede cargar, termina antes de pedir datos.
3. Pide los datos. Cada campo se valida al ingresarlo y se repite si no cumple; cada contraseña se pide dos veces.
4. Muestra el resumen (servidor, base, negocio, complejo y correos) y exige escribir `CARGAR`. Cualquier otra respuesta cancela.
5. Valida el conjunto con `cargaInicialSchema` y llama a `cargarBaseNueva`, que repite la negativa bajo el bloqueo.

La doble entrada de contraseñas importa: todavía no existe recuperación de contraseña.

**D14. Entrada oculta con `readline` nativo.** Una sola interfaz con `terminal: true`, `historySize: 0` (la flecha arriba no recupera secretos) y una salida `Writable` que descarta lo escrito mientras está silenciada. La pregunta se imprime antes de silenciar. `Ctrl+C` termina con código 130; durante la escritura, la transacción sin confirmar se revierte.
- Sin terminal interactiva (`stdin` o `stdout` sin TTY) se niega con código 1 e indica usar PowerShell. Git Bash puede no ofrecer TTY a Node según su configuración: la guía indica **PowerShell**.
- Descartado: leer los datos de variables, argumentos o un archivo, porque dejarían secretos en el historial o en el disco.

**D15. Errores sin secretos.** Nunca se imprime `error.message`, la pila ni el objeto de error; tampoco el de `new URL`, que incluye el texto recibido. Se traduce por código:

| Código | Mensaje |
|---|---|
| `P1000` | Usuario o contraseña de la base incorrectos |
| `P1001`, `P1002` | No se pudo llegar al servidor |
| `P1003` | La base no existe |
| `P2021`, `P2022` | Faltan las migraciones: publicar antes el backend |
| `P2002` | Un correo ya existe; no se guardó nada |
| Otro | "La carga falló y no se guardó nada (código X)", o sin código si no lo hay |

Si la conexión se corta mientras se confirma la transacción, el resultado es incierto: el mensaje pide volver a ejecutar la carga, que se niega si ya se aplicó.

### Frontend

**D16. Contador en el adaptador de axios, no en interceptores (ADM-069).** Módulo nuevo `frontend/src/api/esperaServidor.ts`:

```ts
export const vigilarDemora = (cliente: AxiosInstance): void => {
  const original = cliente.defaults.adapter;
  cliente.defaults.adapter = async (config) => {
    const terminar = registrarPedido(); // temporizador de 5 s propio del pedido
    try {
      return await getAdapter(original)(config);
    } finally {
      terminar();
    }
  };
};
export const suscribirDemora: (alCambiar: () => void) => () => void;
export const hayDemora: () => boolean;
```

Cada pedido tiene su temporizador; al vencer entra en un conjunto de demorados, y `terminar` lo quita. `hayDemora` es "el conjunto no está vacío", así que hay un solo aviso, que se va con el último. Se aplica a `api` y a `clienteSesion`.
- El adaptador envuelve cada intento real: cubre éxito, error, tiempo agotado y cancelación, y no depende del orden de los interceptores ni cuenta dos veces el reintento tras un 401.
- Descartado: interceptores, porque un error lanzado por otro interceptor puede dejar un pedido sin descontar.

**D17. Componente `AvisoServidorIniciando`**, montado una vez en `App.tsx`. Lee el módulo con `useSyncExternalStore`: sin `setState` en efectos y seguro con StrictMode. Tiene dos partes:
- Una región `role="status"` con `sr-only`, siempre montada, cuyo texto aparece con la demora. Se anuncia sin mover el foco.
- Una caja visible con `aria-hidden`, montada solo durante la demora: `fixed inset-x-4 top-20 mx-auto w-fit max-w-md pointer-events-none`, con `clasesAviso("info")`. Queda debajo de la barra (64 px), no choca con `BarraBloqueo` (abajo) y deja pasar los toques.

La caja usa `popover="manual"` y una referencia de función estable que llama a `showPopover()` si existe y no está abierta. Así se ve también sobre un `<dialog>` modal, donde un `z-index` no alcanza (caso real: guardar un formulario tras 15 minutos sin tráfico). Lleva además `z-[60]` para navegadores sin `popover`. **Límite:** con un `<dialog>` modal abierto, el resto del documento queda inerte y el lector de pantalla puede no anunciarlo; se comprueba en el guion.

Texto, el de la spec: "El servidor está iniciando. Puede demorar hasta un minuto."

**D18. `BookingsPage` (CAN-013).**
- Estado nuevo `errorDeCarga`: se limpia al empezar la carga y se activa en el `catch` que no es 404. Tiene prioridad sobre la grilla, así que no se ven canchas ni turnos anteriores.
- `turnosPorCancha` pasa a `Record<string, TurnoDisponible[] | null>`: `null` indica que falló esa consulta. El `catch` de la línea 224 guarda `null` en lugar de `[]`.
- Los dos "Reintentar" hacen `setRefreshKey((previo) => previo + 1)`: carga completa, con la fecha y el filtro elegidos.
- Orden al dibujar: cargando; error ("No se pudieron cargar las canchas.", `role="alert"`, con botón); `courts.length === 0` ("Este negocio todavía no tiene canchas disponibles."); filtro sin resultados (texto actual); grilla. En cada cancha: `null` muestra "No se pudieron cargar los turnos." con botón; `[]` conserva el texto actual.
- Los botones miden al menos 44 px de alto (`min-h-11`), como los de la barra.

### Operación

**D19. Reserva vencida con el barrido dormido: no retiene el turno** (comprobado). `filtroOcupaTurno` excluye en la lectura las `PENDING` vencidas (disponibilidad y agenda). Además, toda escritura que ocupa turnos llama a `liberarReservasVencidas` dentro del bloqueo de cancha, antes de validar. El barrido solo actualiza el estado guardado. No hace falta código.

**D20. Webhook con el backend dormido: sin código nuevo.** La reserva vence a los 15 minutos, el mismo plazo en que Render duerme el servicio, y volver del pago al sitio también lo despierta. Si el aviso llega tarde, el código reactiva una reserva `EXPIRED` si el turno sigue libre, o registra el pago como `SLOT_TAKEN` para devolverlo. El webhook es idempotente ante reintentos. Los plazos de espera y de reintento de Mercado Pago no se verificaron: se prueba con la web publicada.

**D21. Respaldo con `pg_dump` del contenedor local**, versión 16, igual que Neon. La contraseña se escribe en la pregunta oculta de `pg_dump` (`-W`), nunca en el comando:

```powershell
docker exec -it -e PGSSLMODE=require sports_booking_postgres pg_dump -h <servidor> -U <usuario> -d <base> -W -Fc --no-owner --no-acl -f /tmp/neon.dump
docker cp sports_booking_postgres:/tmp/neon.dump <carpeta fuera del repositorio>
# Ensayo de restauración en una base aparte:
docker exec sports_booking_postgres createdb -U dev_user ensayo_neon
docker exec sports_booking_postgres pg_restore -U dev_user -d ensayo_neon --no-owner --no-acl --exit-on-error /tmp/neon.dump
docker exec sports_booking_postgres psql -U dev_user -d ensayo_neon -c "SELECT (SELECT count(*) FROM users) AS usuarios, (SELECT count(*) FROM bookings) AS reservas;"
docker exec sports_booking_postgres dropdb -U dev_user ensayo_neon
docker exec sports_booking_postgres rm /tmp/neon.dump
```

Para recuperar: dentro de las 6 horas, el historial de Neon; después, restaurar en una base nueva de Neon y cambiar `DATABASE_URL`. El respaldo contiene datos personales: no se guarda en el repositorio.

## Flujo de datos

```
push a main ─→ Render: compila ─→ migrate deploy ─→ Neon
                         └─→ arranca ─→ /health ─→ en línea
PowerShell del usuario ─→ carga-inicial ─→ flujo ─→ servicio ─→ Neon
Navegador ─→ sitio estático ─→ axios (adaptador vigilado) ─→ API ─→ Neon
                                      └─ 5 s ─→ AvisoServidorIniciando
```

## Cambios de archivos

| Archivo | Acción | Tramo |
|---|---|---|
| `render.yaml`, `backend/tsconfig.build.json` | Crear | T1 |
| `backend/package.json` (`build`; `carga:inicial` en T2b), `backend/tsconfig.json`, `.github/workflows/ci.yml` | Modificar | T1 |
| `backend/src/modules/negocios/cargaInicial.dto.ts`, `cargaInicial.service.ts` | Crear | T2a |
| `backend/src/modules/negocios/direcciones.ts` (comentario), `backend/tests/clasificacion/archivosConBase.ts` | Modificar | T2a |
| `backend/tests/cargaInicialReglas.test.ts` (`unit`), `backend/tests/cargaInicial.test.ts` (`db`) | Crear | T2a |
| `backend/scripts/{flujoCargaInicial,consola,carga-inicial}.ts`, `backend/tests/flujoCargaInicial.test.ts` (`unit`) | Crear | T2b |
| `frontend/src/api/esperaServidor.ts`, `frontend/src/components/AvisoServidorIniciando.tsx` | Crear | T3 |
| `frontend/src/api/axios.ts`, `api/sesion.ts`, `App.tsx`, `pages/BookingsPage.tsx` | Modificar | T3 |
| `docs/operacion/{despliegue,variables-entorno}.md`, `docs/producto/hoja-de-ruta.md` | Modificar | Docs |

## Pruebas

| Capa | Qué | Cómo |
|---|---|---|
| Compilación | `dist/server.js` existe y arranca | RED: hoy `npm run build` emite `dist/src/server.js`. GREEN: pasos de D4 |
| `unit`, reglas | Campos inválidos, correos iguales tras normalizar, `leerDestino` sin credenciales y con cadenas mal formadas | Sin base |
| `unit`, flujo | Repetición de campos, contraseña que no coincide, falta de confirmación (no llama al servicio), base ya cargada, cada código de D15; en **toda** salida, ausencia de contraseñas y cadena | `Consola` y cliente falsos |
| `db`, servicio | Carga correcta, slug, política, tema y seña intactos; segunda ejecución; negativa con solo un usuario, solo un complejo, otro negocio o sin `principal`; fallo al escribir el complejo (nombre de más de 150 pasado directo al servicio) sin cambios; dos cargas simultáneas con dos clientes; ingreso de ambas cuentas y alta de una cancha por la API | Base temporal propia |
| Navegador | ADM-069 y CAN-013 | Guiones con proxy lento |

**Base temporal para `db`.** La base descartable tiene la semilla, así que no sirve como base recién migrada. La prueba crea una base con nombre aleatorio en el mismo servidor de `DATABASE_URL_PRUEBA`, le aplica `migrate deploy` ejecutando la CLI con `process.execPath` y `DATABASE_URL` explícita, y la borra en `afterAll` con `DROP DATABASE ... WITH (FORCE)`. El usuario de prueba necesita permiso para crear bases: a comprobar en T2a. Para probar los ingresos, fija `DATABASE_URL` con `vi.stubEnv` antes de importar `app.js` de forma dinámica.
- Descartado: un esquema aparte en la misma base, porque `btree_gist` queda en `public` y las migraciones no encontrarían sus operadores.

**Guiones del navegador.** Un proxy HTTP de Node, fuera del repositorio, entre el frontend (`VITE_API_URL`) y el backend local, permite demorar 40 s, responder 500 o cortar la conexión según la ruta. Casos: respuesta rápida, tres pedidos que terminan de a uno, fallo con el aviso a la vista, error de carga y reintento, cambio de fecha con fallo, fallo de una sola cancha, negocio sin canchas, renovación de sesión lenta, aviso con un `<dialog>` abierto, foco en un campo, cinco temas y 360 px. Además: `lint`, `build` y los tres `verificar:*`.

**Con la web publicada:** los criterios de éxito de la propuesta, más dos puntos abiertos:
- **Qué recibe un pedido de la API mientras Render despierta.** Si espera, ADM-069 funciona como está. Si recibe enseguida la página de carga de Render, axios lo trata como error de red y el aviso no llega a los 5 s: la página pública ofrece "Reintentar", pero las demás muestran su error habitual. En ese caso se consulta al usuario antes de ampliar el alcance.
- `TRUST_PROXY` (D9).

## Matriz de amenazas

| Límite | Aplica | Motivo |
|---|---|---|
| Rutas con aspecto de documentación | N/A | No se clasifican ni ejecutan archivos |
| Selección de repositorio Git | N/A | No se invoca Git |
| Estado del commit | N/A | No se automatizan commits |
| Estado del push | N/A | Publica Render al recibir `main`; no se automatiza ningún push |
| Comandos de PR | N/A | El proyecto no usa PR |

Lo sensible de la carga inicial (destino y secretos) está en D12 a D15 y tiene pruebas propias.

## Tramos

| Tramo | Contenido | Líneas estimadas |
|---|---|---|
| T1 | Compilación, `render.yaml` y CI | 90 a 130 |
| T2a | Reglas y servicio de la carga, con sus pruebas | 280 a 380 |
| T2b | Conversación, consola y script, con sus pruebas | 260 a 360 |
| T3 | Aviso global y `BookingsPage` | 150 a 220 |
| Docs | Guía, variables y hoja de ruta | 150 a 250 |

T2 se divide porque completo rondaría las 550 a 740 líneas, por encima de las 280 a 400 de la propuesta. Cada tramo es un commit que se puede revertir solo; T2b depende de T2a.

## Orden de publicación

1. **Agente:** T1 a Docs en `desarrollo`, con la CI en verde. **Usuario:** commits e integración en `main`.
2. **Usuario:** crea el proyecto de Neon (Virginia, PostgreSQL 16) y copia la conexión directa.
3. **Usuario:** en Render, crea el blueprint desde `main` y pega `DATABASE_URL`.
4. **Usuario:** compara las dos direcciones asignadas con `render.yaml`. Si difieren, el agente corrige el archivo y el usuario lo publica.
5. **Usuario:** comprueba `/health` y ejecuta enseguida `npm run carga:inicial` en PowerShell. Hasta entonces no se comparte el enlace: si alguien se registra antes, la carga se niega y hay que vaciar la base.
6. **Usuario:** ingresa con las dos cuentas, elige "pago en el lugar" en "Configuración" y crea una cancha.
7. **Usuario, guiado:** mide `TRUST_PROXY` y prueba desde el celular y con el servidor dormido.
8. **Usuario:** hace y ensaya un respaldo.
9. **Usuario, opcional:** crea la aplicación de prueba de Mercado Pago, carga las cuatro variables, conecta al vendedor y prueba un pago.

**Reversa:** la de la propuesta. Volver a una publicación anterior no revierte migraciones.

## Puntos abiertos

Ninguno frena las tareas. A comprobar en la ejecución:

- [x] Comportamiento de Render con un pedido de la API al despertar: sin inconvenientes en la prueba del usuario (2026-12-28).
- [ ] `channel_binding=require` de Prisma 5.22 contra Neon.
- [x] Valor de `TRUST_PROXY`: `3` (2026-12-28).
- [x] Nombres: `turnos-canchas-api` y `turnos-canchas-web` respondían como libres el 2026-12-25 (`x-render-routing: no-server`); se descartó `reservacanchas-api`, que no responde como libre.
- [ ] Si volver a sincronizar el blueprint conserva las variables cargadas a mano.
- [x] El usuario de la base descartable puede crear bases (2026-12-25).
