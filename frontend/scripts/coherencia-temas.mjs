// Comprueba las copias de la lista de temas y de las rutas fijas, y el comportamiento del
// script del `<head>` (sistema-de-temas, D23). Termina con código 1 si algo no coincide.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const frontend = join(dirname(fileURLToPath(import.meta.url)), "..");
const repositorio = join(frontend, "..");
const leer = (...partes) => readFileSync(join(...partes), "utf8");

const fallas = [];
const comprobar = (nombre, obtenido, esperado) => {
  const a = JSON.stringify(obtenido);
  const b = JSON.stringify(esperado);
  if (a !== b) fallas.push(`${nombre}: se obtuvo ${a} y se esperaba ${b}`);
};
/** Primer grupo de la expresión; si no aparece, el archivo cambió de forma. */
const extraer = (texto, expresion, origen) => {
  const encontrado = texto.match(expresion);
  if (!encontrado) throw new Error(`No se pudo leer ${origen}`);
  return encontrado[1];
};
const cadenas = (texto, expresion = /["']([^"']+)["']/g) =>
  [...texto.matchAll(expresion)].map((m) => m[1]);
const conjunto = (lista) => [...new Set(lista)].sort();

const html = leer(frontend, "index.html").replace(/<!--[\s\S]*?-->/g, "");
const script = extraer(html, /<script>([\s\S]*?)<\/script>/, "el script de index.html");

// 1. Identificadores de los temas en sus cinco copias.
const modulo = leer(frontend, "src", "utils", "tema.ts");
const enModulo = cadenas(
  extraer(modulo, /TEMAS: readonly Tema\[\] = \[([\s\S]*?)\];/, "TEMAS de utils/tema.ts"),
  /id: "([^"]+)"/g,
);
const enScript = cadenas(extraer(script, /var temas = \[([^\]]*)\]/, "temas del script"));
const enBackend = cadenas(
  extraer(
    leer(repositorio, "backend", "src", "modules", "negocios", "tema.ts"),
    /TEMAS_NEGOCIO = \[([^\]]*)\]/,
    "TEMAS_NEGOCIO del backend",
  ),
);
const css = leer(frontend, "src", "index.css").replace(/\/\*[\s\S]*?\*\//g, "");
const enCss = cadenas(css, /\[data-theme="([^"]+)"\]/g);

const migraciones = join(repositorio, "backend", "prisma", "migrations");
const carpeta = readdirSync(migraciones).find((nombre) => nombre.endsWith("_tema_negocio"));
if (!carpeta) throw new Error("No existe la migración *_tema_negocio");
const sql = leer(migraciones, carpeta, "migration.sql").replace(/--.*$/gm, "");
const enCheck = cadenas(
  extraer(sql, /CHECK\s*\(\s*"tema"\s+IN\s*\(([^)]*)\)/, "el CHECK de la migración"),
);

comprobar("Temas del script de index.html (orden de utils/tema.ts)", enScript, enModulo);
comprobar("Temas del backend (orden de utils/tema.ts)", enBackend, enModulo);
comprobar("Temas de index.css", conjunto(enCss), conjunto(enModulo));
comprobar("Temas del CHECK de la migración", conjunto(enCheck), conjunto(enModulo));

// 2. Rutas fijas de un segmento en el router, en pantallaDeRuta y en el script.
const app = leer(frontend, "src", "App.tsx");
const rutasDeApp = cadenas(app, /path="\/([a-z0-9-]+)"/g);
const actual = leer(frontend, "src", "utils", "negocioActual.ts");
const rutasDePantalla = [
  extraer(actual, /primero === "(admin)"/, "la ruta del panel en pantallaDeRuta"),
  ...cadenas(
    extraer(actual, /\[([^\]]*)\]\.includes\(primero\)/, "las rutas fijas de pantallaDeRuta"),
  ),
];
const rutasDelScript = [
  extraer(script, /primero === "(admin)"/, "la ruta del panel en el script"),
  ...cadenas(extraer(script, /var rutasFijas = \[([^\]]*)\]/, "rutasFijas del script")),
];

comprobar("Rutas fijas de pantallaDeRuta", conjunto(rutasDePantalla), conjunto(rutasDeApp));
comprobar("Rutas fijas del script", conjunto(rutasDelScript), conjunto(rutasDeApp));
comprobar(
  "Ruta de la reserva de invitado en App.tsx y en pantallaDeRuta",
  [app.includes('path="/reserva/:codigo"'), actual.includes('primero === "reserva"')],
  [true, true],
);
// Sin la reserva en el backend, un negocio con ese slug quedaría inalcanzable (NEG-003).
const slugs = leer(repositorio, "backend", "src", "modules", "negocios", "slug.ts").replace(/\/\/.*$/gm, "");
const reservados = cadenas(
  extraer(slugs, /SLUGS_RESERVADOS[^=]*=\s*\[([^\]]*)\]/, "SLUGS_RESERVADOS del backend"),
);
comprobar(
  "Rutas fijas sin reservar en SLUGS_RESERVADOS del backend",
  [...rutasDeApp, "reserva"].filter((ruta) => !reservados.includes(ruta)),
  [],
);

// Claves de `localStorage` que el script comparte con la aplicación.
const ultimoNegocio = leer(frontend, "src", "utils", "ultimoNegocio.ts");
comprobar(
  "Claves de localStorage del script",
  conjunto(cadenas(script, /getItem\("([^"]+)"\)/g)),
  conjunto([
    extraer(modulo, /CLAVE_CACHE_TEMAS = "([^"]+)"/, "CLAVE_CACHE_TEMAS de utils/tema.ts"),
    extraer(ultimoNegocio, /CLAVE = "([^"]+)"/, "CLAVE de utils/ultimoNegocio.ts"),
    "user",
  ]),
);

// Roles cuyo tema sigue al negocio del panel: la condición del script y utils/rol.ts.
comprobar(
  "Roles del personal en la condición del panel del script",
  conjunto(
    cadenas(extraer(script, /var rol = [^;]*;[\s\S]*?if \(([^)]*)\) \{/, "la condición del panel")),
  ),
  conjunto(
    cadenas(
      extraer(
        leer(frontend, "src", "utils", "rol.ts"),
        /ROLES_DEL_PERSONAL: readonly Rol\[\] = \[([^\]]*)\]/,
        "ROLES_DEL_PERSONAL de utils/rol.ts",
      ),
    ),
  ),
);

// 3. Comportamiento del script, con el navegador simulado.
const ejecutar = ({ ruta, almacen = {}, bloqueado = false }) => {
  let tema = null;
  vm.runInNewContext(script, {
    location: { pathname: ruta },
    localStorage: {
      getItem: (clave) => {
        if (bloqueado) throw new Error("Almacenamiento bloqueado");
        return almacen[clave] ?? null;
      },
    },
    document: {
      documentElement: {
        setAttribute: (nombre, valor) => {
          if (nombre === "data-theme") tema = valor;
        },
      },
    },
  });
  return tema;
};

const cache = JSON.stringify({
  negocios: [
    ["principal", "lino"],
    ["sur", "claro"],
    ["login", "claro"],
    ["admin", "claro"],
    ["reserva", "claro"],
    ["raro", "rosa"],
    ["perfil", "claro"],
  ],
  panel: { usuario: "dueno-1", slug: "principal" },
});
const sesion = (id, role) => JSON.stringify({ id, role });
const conCache = { cacheTemas: cache };
const conSesion = (id, role = "DUENO") => ({ ...conCache, user: sesion(id, role) });
const recordando = (slug, almacen = conCache) => ({ ...almacen, ultimoNegocio: slug });
// La caché del panel se guarda por usuario: esta es la de un empleado de "principal".
const cacheDeEmpleado = JSON.stringify({
  ...JSON.parse(cache),
  panel: { usuario: "empleado-1", slug: "principal" },
});
const conSesionDeEmpleado = (id) => ({ cacheTemas: cacheDeEmpleado, user: sesion(id, "EMPLEADO") });

const CASOS = [
  ["negocio con caché", { ruta: "/principal", almacen: conCache }, "lino"],
  ["negocio con barra final", { ruta: "/principal/", almacen: conCache }, "lino"],
  ["negocio sin caché", { ruta: "/principal" }, "oscuro"],
  ["negocio que no está en la caché", { ruta: "/norte", almacen: conCache }, "oscuro"],
  ["slug con otras mayúsculas", { ruta: "/Principal", almacen: conCache }, "oscuro"],
  ["reserva de invitado", { ruta: "/reserva/abc", almacen: conCache }, "oscuro"],
  ["panel del mismo dueño", { ruta: "/admin", almacen: conSesion("dueno-1") }, "lino"],
  ["panel en mayúsculas", { ruta: "/ADMIN", almacen: conSesion("dueno-1") }, "lino"],
  ["panel con otro dueño", { ruta: "/admin", almacen: conSesion("dueno-2") }, "oscuro"],
  ["panel con un jugador", { ruta: "/admin", almacen: conSesion("dueno-1", "JUGADOR") }, "oscuro"],
  ["panel de un empleado", { ruta: "/admin", almacen: conSesionDeEmpleado("empleado-1") }, "lino"],
  ["panel con otro empleado", { ruta: "/admin", almacen: conSesionDeEmpleado("empleado-2") }, "oscuro"],
  ["panel sin sesión", { ruta: "/admin", almacen: conCache }, "oscuro"],
  ["ingreso de un visitante", { ruta: "/login", almacen: recordando("principal") }, "lino"],
  ["registro de un visitante", { ruta: "/registro", almacen: recordando("principal") }, "lino"],
  ["mis reservas de un jugador", { ruta: "/mis-reservas", almacen: recordando("principal", conSesion("jugador-1", "JUGADOR")) }, "lino"],
  ["ruta fija en mayúsculas", { ruta: "/MIS-RESERVAS/", almacen: recordando("principal") }, "lino"],
  ["raíz", { ruta: "/", almacen: recordando("principal") }, "lino"],
  ["dos segmentos", { ruta: "/principal/otra", almacen: recordando("sur") }, "claro"],
  ["dueño en mis reservas con otro negocio visitado", { ruta: "/mis-reservas", almacen: recordando("sur", conSesion("dueno-1")) }, "lino"],
  ["dueño en la raíz sin negocio visitado", { ruta: "/", almacen: conSesion("dueno-1") }, "lino"],
  ["dueño sin su negocio en la caché", { ruta: "/login", almacen: recordando("sur", conSesion("dueno-2")) }, "oscuro"],
  ["perfil de un empleado con otro negocio visitado", { ruta: "/perfil", almacen: recordando("sur", conSesionDeEmpleado("empleado-1")) }, "lino"],
  ["empleado sin su negocio en la caché", { ruta: "/login", almacen: recordando("sur", conSesionDeEmpleado("empleado-2")) }, "oscuro"],
  ["súper admin", { ruta: "/mis-reservas", almacen: recordando("principal", conSesion("admin-1", "SUPER_ADMIN")) }, "oscuro"],
  ["perfil de un jugador", { ruta: "/perfil", almacen: recordando("principal", conSesion("jugador-1", "JUGADOR")) }, "lino"],
  ["perfil de un dueño con otro negocio visitado", { ruta: "/perfil", almacen: recordando("sur", conSesion("dueno-1")) }, "lino"],
  ["perfil de un súper admin", { ruta: "/perfil", almacen: recordando("principal", conSesion("admin-1", "SUPER_ADMIN")) }, "oscuro"],
  ["perfil en mayúsculas", { ruta: "/PERFIL/", almacen: recordando("principal") }, "lino"],
  ["sin negocio visitado", { ruta: "/login", almacen: conCache }, "oscuro"],
  ["negocio visitado sin caché", { ruta: "/login", almacen: recordando("norte") }, "oscuro"],
  ["negocio visitado ilegible", { ruta: "/login", almacen: recordando("{no es un slug") }, "oscuro"],
  ["sesión ilegible", { ruta: "/login", almacen: recordando("principal", { ...conCache, user: "{" }) }, "lino"],
  ["la página de un negocio no mira el visitado", { ruta: "/norte", almacen: recordando("principal") }, "oscuro"],
  ["la reserva de invitado no mira el visitado", { ruta: "/reserva/abc", almacen: recordando("principal") }, "oscuro"],
  ["el panel no mira el visitado", { ruta: "/admin", almacen: recordando("principal") }, "oscuro"],
  ["almacenamiento que lanza en mis reservas", { ruta: "/mis-reservas", bloqueado: true }, "oscuro"],
  ["caché ilegible", { ruta: "/principal", almacen: { cacheTemas: "{" } }, "oscuro"],
  ["caché con otra forma", { ruta: "/principal", almacen: { cacheTemas: '{"negocios":"x"}' } }, "oscuro"],
  ["entrada nula", { ruta: "/principal", almacen: { cacheTemas: '{"negocios":[null,["principal","cacao"]]}' } }, "cacao"],
  ["tema desconocido", { ruta: "/raro", almacen: conCache }, "oscuro"],
  ["almacenamiento que lanza", { ruta: "/principal", bloqueado: true }, "oscuro"],
  ["almacenamiento que lanza en el panel", { ruta: "/admin", bloqueado: true }, "oscuro"],
];

for (const [nombre, entorno, esperado] of CASOS) {
  try {
    comprobar(`Script, ${nombre}`, ejecutar(entorno), esperado);
  } catch (error) {
    fallas.push(`Script, ${nombre}: lanzó ${error.message}`);
  }
}

if (fallas.length > 0) {
  console.error(fallas.join("\n"));
  console.error(`\n${fallas.length} incoherencia(s) de temas.`);
  process.exit(1);
}
console.log(
  `Temas coherentes: ${enModulo.length} temas en 5 copias, ${rutasDeApp.length} rutas fijas y ${CASOS.length} casos del script.`,
);
