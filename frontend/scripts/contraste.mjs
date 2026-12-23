// Calcula el contraste de los pares de color de cada tema (sistema-de-temas, D4 y D13).
// Lee `src/index.css`, extrae cada bloque `[data-theme="<id>"]` y evalúa los pares con la
// fórmula de WCAG 2.x. Incluye el fondo y el borde de cada estado de reserva: tarjetas de la
// grilla y de las listas, y botones de filtro (ADM-013, ADM-063 y ADM-064), y las etiquetas de pago.
// Termina con código 1 si algún par falla o si a un tema le falta un token.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const css = readFileSync(join(raiz, "src", "index.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

const TEMAS = ["oscuro", "claro", "lino", "bosque-suave", "cacao"];
const TOKENS_COLOR = [
  "fondo",
  "superficie",
  "superficie-alta",
  "campo",
  "borde",
  "borde-fuerte",
  "texto-fuerte",
  "texto",
  "texto-suave",
  "texto-tenue",
  "acento",
  "acento-hover",
  "acento-texto",
  "sobre-acento",
  "exito",
  "aviso",
  "error",
  "info",
  "bloqueo",
  "devuelto",
  "neutro",
  ...["confirmada", "pendiente", "jugada", "cancelada", "vencida"].flatMap((e) => [
    `tarjeta-${e}`,
    `tarjeta-${e}-borde`,
  ]),
  ...["pagada", "saldo", "devolucion"].flatMap((p) => [
    `pago-${p}`,
    `pago-${p}-texto`,
    `pago-${p}-borde`,
  ]),
];
// `velo` lleva alfa y está excluido del cálculo, pero debe estar declarado.
const TOKENS_DECLARADOS = [...TOKENS_COLOR, "velo"];

const ESTADOS = ["exito", "aviso", "error", "info", "bloqueo", "devuelto", "neutro"];
const SUPERFICIES = ["fondo", "superficie", "superficie-alta"];

// Textos posibles sobre el fondo de cada estado: en las listas, la palabra de estado, las insignias
// (seña, reembolso, pago e "Invitado"), los datos y los botones; en la grilla, además, el chip de
// cobro. Los botones de filtro elegidos usan `texto-fuerte` sobre el mismo fondo.
const TEXTOS_COMUNES = [
  "texto-fuerte",
  "texto",
  "texto-suave",
  "neutro",
  "exito",
  "aviso",
  "error",
  "devuelto",
];
const TEXTOS_DE_TARJETA = {
  confirmada: [...TEXTOS_COMUNES, "info"],
  pendiente: TEXTOS_COMUNES,
  jugada: [...TEXTOS_COMUNES, "info"],
  cancelada: TEXTOS_COMUNES,
  vencida: TEXTOS_COMUNES,
};
// Elementos no textuales, a 3: el icono de contacto de la grilla y el relleno de "Pagar".
const ELEMENTOS_DE_TARJETA = [
  ...["confirmada", "pendiente", "jugada"].map((e) => ["acento-texto", e]),
  ["acento", "pendiente"],
];

// Etiquetas de pago del historial y sus botones de filtro: el texto contra su relleno, y el borde
// (también el punto del filtro) contra la página y contra las cinco tarjetas.
const PARES_DE_PAGO = ["pagada", "saldo", "devolucion"].flatMap((p) => [
  [`pago-${p}-texto`, `pago-${p}`, 4.5],
  ...["fondo", ...Object.keys(TEXTOS_DE_TARJETA).map((e) => `tarjeta-${e}`)].map((f) => [
    `pago-${p}-borde`,
    f,
    3,
  ]),
]);

// Cada par es [color del texto o del elemento, fondo, mínimo].
const PARES = [
  ...["texto-fuerte", "texto", "texto-suave", "texto-tenue"].flatMap((t) =>
    SUPERFICIES.map((f) => [t, f, 4.5]),
  ),
  ["texto", "campo", 4.5],
  ["texto-tenue", "campo", 4.5],
  ...["acento-texto"].flatMap((t) => [...SUPERFICIES, "campo"].map((f) => [t, f, 4.5])),
  ...["acento", "acento-hover", "error", "bloqueo"].map((f) => ["sobre-acento", f, 4.5]),
  ...ESTADOS.flatMap((t) => SUPERFICIES.map((f) => [t, f, 4.5])),
  ...["superficie", "fondo", "campo", "superficie-alta"].map((f) => ["borde-fuerte", f, 3]),
  ...["superficie", "fondo", "campo"].map((f) => ["acento", f, 3]),
  ...Object.entries(TEXTOS_DE_TARJETA).flatMap(([estado, textos]) => [
    ...textos.map((t) => [t, `tarjeta-${estado}`, 4.5]),
    // Borde de la tarjeta y del filtro, y punto del filtro sin elegir (sobre `fondo`).
    ...["superficie", "fondo"].map((f) => [`tarjeta-${estado}-borde`, f, 3]),
  ]),
  ...ELEMENTOS_DE_TARJETA.map(([color, estado]) => [color, `tarjeta-${estado}`, 3]),
  ...PARES_DE_PAGO,
];

const linealizar = (v) => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminancia = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return (
    0.2126 * linealizar((n >> 16) & 255) +
    0.7152 * linealizar((n >> 8) & 255) +
    0.0722 * linealizar(n & 255)
  );
};
const relacion = (a, b) => {
  const [la, lb] = [luminancia(a), luminancia(b)];
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

// Extrae las declaraciones `--tema-*` de los bloques cuyo selector nombra el tema.
const declaracionesDe = (id) => {
  const valores = {};
  for (const bloque of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!bloque[1].includes(`[data-theme="${id}"]`)) continue;
    for (const d of bloque[2].matchAll(/--tema-([a-z-]+)\s*:\s*([^;]+);/g)) {
      valores[d[1]] = d[2].trim();
    }
  }
  return valores;
};

const dos = (n) => n.toFixed(2).replace(".", ",");
let fallas = 0;

for (const id of TEMAS) {
  const valores = declaracionesDe(id);
  const faltan = TOKENS_DECLARADOS.filter((t) => !(t in valores));
  const noHex = TOKENS_COLOR.filter((t) => t in valores && !/^#[0-9a-fA-F]{6}$/.test(valores[t]));
  console.log(`\nTema "${id}"`);
  if (faltan.length > 0 || noHex.length > 0) {
    if (faltan.length > 0) console.log(`  FALTAN tokens: ${faltan.join(", ")}`);
    if (noHex.length > 0) console.log(`  Sin valor #rrggbb: ${noHex.join(", ")}`);
    fallas += faltan.length + noHex.length;
    continue;
  }
  let masAjustado = null;
  for (const [texto, fondo, minimo] of PARES) {
    const r = relacion(valores[texto], valores[fondo]);
    const ok = r >= minimo;
    if (!ok) fallas += 1;
    const margen = r / minimo;
    if (masAjustado === null || margen < masAjustado.margen) {
      masAjustado = { par: `${texto} / ${fondo}`, r, minimo, margen };
    }
    console.log(
      `  ${`${texto} / ${fondo}`.padEnd(38)} ${dos(r).padStart(6)}  mín ${minimo === 3 ? "3,0" : "4,5"}  ${ok ? "ok" : "FALLA"}`,
    );
  }
  console.log(
    `  Par más ajustado: ${masAjustado.par} ${dos(masAjustado.r)} (mín ${dos(masAjustado.minimo)})`,
  );
}

console.log(
  `\n${fallas === 0 ? "Todos los pares cumplen" : `${fallas} falla(s)`} en ${TEMAS.length} temas.`,
);
process.exit(fallas === 0 ? 0 : 1);
