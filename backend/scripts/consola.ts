import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import type { Consola } from "./flujoCargaInicial.js";

// Terminal de la carga inicial, con entrada visible y oculta.

export const hayTerminalInteractiva = (
  entrada: { isTTY?: boolean },
  salida: { isTTY?: boolean },
): boolean => Boolean(entrada.isTTY && salida.isTTY);

export const crearConsola = (
  entrada: NodeJS.ReadableStream,
  salida: NodeJS.WritableStream,
  alInterrumpir: () => void,
): Consola & { cerrar(): void } => {
  // El eco de readline solo llega a la pantalla mientras hay una pregunta visible pendiente:
  // no se ve una respuesta oculta, ni lo tecleado o pegado entre preguntas.
  let mostrando = false;
  let cerrando = false;
  const eco = new Writable({
    write(fragmento: Buffer, _codificacion, listo) {
      if (mostrando) salida.write(fragmento);
      listo();
    },
  });
  // Sin historial: la flecha arriba no recupera secretos.
  const lector = createInterface({ input: entrada, output: eco, terminal: true, historySize: 0 });

  const interrumpir = () => {
    salida.write("\n");
    alInterrumpir();
  };
  lector.on("SIGINT", interrumpir);
  lector.on("close", () => {
    if (!cerrando) interrumpir();
  });

  const leer = (texto: string, oculta: boolean) =>
    new Promise<string>((resolver) => {
      // Descarta lo tecleado antes de la pregunta (ir al final y borrar la línea).
      lector.write(null, { ctrl: true, name: "e" });
      lector.write(null, { ctrl: true, name: "u" });
      if (oculta) salida.write(texto);
      else mostrando = true;
      lector.question(oculta ? "" : texto, (respuesta) => {
        mostrando = false;
        if (oculta) salida.write("\n");
        resolver(respuesta);
      });
    });

  return {
    preguntar: (texto) => leer(texto, false),
    preguntarOculto: (texto) => leer(texto, true),
    decir: (texto) => void salida.write(`${texto}\n`),
    cerrar: () => {
      cerrando = true;
      lector.close();
    },
  };
};
