// Lista las clases de color con paleta de Tailwind y los colores literales que quedan en
// `src/` (sistema-de-temas, D13). Termina con código 1 si encuentra alguno.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const carpetaSrc = join(raiz, "src");

const PREFIJOS =
  "bg|text|border|divide|ring|ring-offset|outline|fill|stroke|placeholder|shadow|from|via|to|accent|caret|decoration";
const FAMILIAS =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

// Utilidades de color con paleta, con cualquier variante delante.
const PALETA = new RegExp(
  `(?<![\\w-])(?:${PREFIJOS})-(?:${FAMILIAS})-\\d{2,3}(?:/\\d+)?(?![\\w-])`,
  "g",
);
// Blanco y negro con los mismos prefijos.
const BLANCO_NEGRO = new RegExp(
  `(?<![\\w-])(?:${PREFIJOS})-(?:white|black)(?:/\\d+)?(?![\\w-])`,
  "g",
);
// Colores literales dentro de valores arbitrarios y `color-scheme` por componente.
const LITERAL = /\[[^\]]*(?:#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\(|oklch\()[^\]]*\]/g;
const ESQUEMA = /\[color-scheme:[^\]]*\]/g;

const archivos = (carpeta) =>
  readdirSync(carpeta).flatMap((nombre) => {
    const ruta = join(carpeta, nombre);
    if (statSync(ruta).isDirectory()) return archivos(ruta);
    return /\.(ts|tsx)$/.test(nombre) ? [ruta] : [];
  });

const resultados = [];
for (const ruta of archivos(carpetaSrc)) {
  const lineas = readFileSync(ruta, "utf8").split(/\r?\n/);
  lineas.forEach((linea, indice) => {
    for (const patron of [PALETA, BLANCO_NEGRO, LITERAL, ESQUEMA]) {
      for (const coincidencia of linea.matchAll(patron)) {
        resultados.push({
          archivo: relative(raiz, ruta).replaceAll("\\", "/"),
          linea: indice + 1,
          clase: coincidencia[0],
        });
      }
    }
  });
}

for (const { archivo, linea, clase } of resultados) {
  console.log(`${archivo}:${linea}  ${clase}`);
}
console.log(`Total: ${resultados.length}`);
process.exit(resultados.length > 0 ? 1 : 0);
