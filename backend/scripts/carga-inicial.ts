import { PrismaClient } from "@prisma/client";
import { crearConsola, hayTerminalInteractiva } from "./consola.js";
import { ejecutarCargaInicial } from "./flujoCargaInicial.js";

// Carga inicial de una base nueva (NEG-041): `npm run carga:inicial` desde backend/.
// Se conecta solo a la cadena que se ingresa por teclado.

if (!hayTerminalInteractiva(process.stdin, process.stdout)) {
  console.error(
    "La carga inicial necesita una terminal interactiva. Abra PowerShell, entre en la carpeta " +
      "backend y ejecute: npm run carga:inicial",
  );
  process.exitCode = 1;
} else {
  const consola = crearConsola(process.stdin, process.stdout, () => {
    console.error(
      "Carga interrumpida. Si ya había escrito CARGAR, vuelva a ejecutarla para comprobar el resultado.",
    );
    process.exit(130);
  });
  const resultado = await ejecutarCargaInicial(
    consola,
    (url) => new PrismaClient({ datasourceUrl: url, log: [], errorFormat: "minimal" }),
  );
  consola.cerrar();
  process.exitCode = resultado === "CARGADA" ? 0 : 1;
}
