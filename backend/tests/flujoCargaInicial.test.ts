import { PassThrough } from "node:stream";
import { stripVTControlCharacters } from "node:util";
import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcrypt";
import { afterEach, describe, expect, it, vi } from "vitest";
import { crearConsola, hayTerminalInteractiva } from "../scripts/consola.js";
import { ejecutarCargaInicial } from "../scripts/flujoCargaInicial.js";

// Conversación y consola de la carga inicial (NEG-041). Sin base: consola y cliente falsos.
vi.mock("../src/core/config/prisma.js", () => {
  throw new Error("La carga inicial no puede usar el cliente configurado en el entorno.");
});

const CLAVE_PLATAFORMA = "ClavePlataforma1";
const CLAVE_DUENO = "ClaveDelDueno2";
const CADENA =
  "postgresql://neon_usuario:ClaveDeBase9@servidor.ejemplo.test:5432/reservas?sslmode=require";
const SECRETOS = [CLAVE_PLATAFORMA, CLAVE_DUENO, CADENA, "ClaveDeBase9", "neon_usuario"];

const PLATAFORMA = [
  "plataforma@ejemplo.test", CLAVE_PLATAFORMA, CLAVE_PLATAFORMA, "Ana", "Pérez", "11 2345-6789",
];
const DUENO = ["dueno@ejemplo.test", CLAVE_DUENO, CLAVE_DUENO, "Juan", "Gómez", "11 9876-5432"];
const NEGOCIO_Y_COMPLEJO = ["Los Pinos", "Sede Centro", "Calle 1 123", ""];
const DATOS = [...PLATAFORMA, ...DUENO, ...NEGOCIO_Y_COMPLEJO];
const RESPUESTAS = [CADENA, ...DATOS, "CARGAR"];

interface Pregunta {
  texto: string;
  oculta: boolean;
}

const consolaFalsa = (respuestas: string[]) => {
  const pendientes = [...respuestas];
  const salida: string[] = [];
  const preguntas: Pregunta[] = [];
  const responder = async (texto: string, oculta: boolean): Promise<string> => {
    salida.push(texto);
    preguntas.push({ texto, oculta });
    const respuesta = pendientes.shift();
    if (respuesta === undefined) throw new Error(`Sin respuesta para: ${texto}`);
    return respuesta;
  };

  return {
    preguntas,
    pendientes,
    texto: () => salida.join("\n"),
    consola: {
      preguntar: (texto: string) => responder(texto, false),
      preguntarOculto: (texto: string) => responder(texto, true),
      decir: (texto: string) => void salida.push(texto),
    },
  };
};

const clienteFalso = () => {
  const falso = {
    user: { count: vi.fn(async () => 0), createMany: vi.fn(async (_: unknown) => ({})) },
    complex: { count: vi.fn(async () => 0), create: vi.fn(async (_: unknown) => ({})) },
    negocio: {
      // Sin otros negocios, y con `principal`.
      count: vi.fn(async (filtro: { where: { slug: unknown } }) =>
        typeof filtro.where.slug === "string" ? 1 : 0,
      ),
      update: vi.fn(async (_: unknown) => ({ id: "negocio-1" })),
    },
    $connect: vi.fn(async () => undefined),
    $executeRaw: vi.fn(async () => 0),
    $transaction: vi.fn(async (operacion: (tx: unknown) => Promise<void>) => operacion(falso)),
    $disconnect: vi.fn(async () => undefined),
  };
  return falso;
};

const ejecutar = async (respuestas: string[], cliente = clienteFalso()) => {
  const falsa = consolaFalsa(respuestas);
  const crearCliente = vi.fn((_url: string) => cliente as unknown as PrismaClient);
  const resultado = await ejecutarCargaInicial(falsa.consola, crearCliente);
  return { ...falsa, cliente, crearCliente, resultado };
};

/** Error cuyo mensaje y pila llevan los secretos, como podrían llevarlos los de Prisma. */
const errorConSecretos = (propiedades: Record<string, string> = {}): Error => {
  const error = new Error(`Falló ${SECRETOS.join(" ")}`);
  error.stack = `Error: ${SECRETOS.join(" ")}\n    at ${CADENA}`;
  return Object.assign(error, propiedades);
};

const sinSecretos = (texto: string) => {
  for (const secreto of SECRETOS) expect(texto).not.toContain(secreto);
};

afterEach(() => vi.unstubAllEnvs());

describe("Conversación de la carga inicial (NEG-041)", () => {
  it("carga con los datos ingresados en la base de la cadena ingresada", async () => {
    vi.stubEnv("DATABASE_URL", "postgresql://otro:otra@entorno.test/otra");

    const { resultado, crearCliente, cliente, texto, preguntas, pendientes } = await ejecutar([
      `  ${CADENA}  `,
      ...RESPUESTAS.slice(1),
    ]);

    expect(resultado).toBe("CARGADA");
    expect(pendientes).toEqual([]);
    expect(crearCliente).toHaveBeenCalledExactlyOnceWith(CADENA);
    expect(cliente.negocio.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { nombre: "Los Pinos" } }),
    );
    expect(cliente.complex.create).toHaveBeenCalledWith({
      data: { name: "Sede Centro", address: "Calle 1 123", phone: undefined, negocioId: "negocio-1" },
    });
    const [{ data }] = cliente.user.createMany.mock.calls[0] as [
      { data: { email: string; passwordHash: string }[] },
    ];
    expect(data.map((cuenta) => cuenta.email)).toEqual([PLATAFORMA[0], DUENO[0]]);
    expect(await bcrypt.compare(CLAVE_DUENO, data[1]!.passwordHash)).toBe(true);
    expect(preguntas.filter((pregunta) => pregunta.oculta)).toHaveLength(5);
    expect(cliente.$disconnect).toHaveBeenCalled();
    sinSecretos(texto());
  });

  it("muestra el servidor, la base y el resumen antes de pedir CARGAR", async () => {
    const { texto } = await ejecutar(RESPUESTAS);
    const antes = texto().split("Escriba CARGAR")[0]!;

    for (const dato of [
      "servidor.ejemplo.test:5432", "reservas", "Los Pinos", "Sede Centro", "Calle 1 123",
      "plataforma@ejemplo.test", "dueno@ejemplo.test",
    ]) {
      expect(antes.slice(antes.indexOf("Resumen"))).toContain(dato);
    }
  });

  it("se niega antes de pedir datos si la base ya está cargada", async () => {
    const cliente = clienteFalso();
    cliente.user.count.mockResolvedValue(1);

    const { resultado, preguntas, texto } = await ejecutar([CADENA], cliente);

    expect(resultado).toBe("NEGADA");
    expect(preguntas).toHaveLength(1);
    expect(texto()).toContain("La base ya tiene usuarios.");
    expect(cliente.$transaction).not.toHaveBeenCalled();
    sinSecretos(texto());
  });

  it("reconecta antes de guardar: la base puede cortar la conexión mientras se responde", async () => {
    const cliente = clienteFalso();

    await ejecutar(RESPUESTAS, cliente);

    const [, reconexion] = cliente.$connect.mock.invocationCallOrder;
    const [corte] = cliente.$disconnect.mock.invocationCallOrder;
    const [guardado] = cliente.$transaction.mock.invocationCallOrder;
    expect(corte).toBeLessThan(reconexion!);
    expect(reconexion).toBeLessThan(guardado!);
  });

  it("informa la negativa que aparece al escribir", async () => {
    const cliente = clienteFalso();
    cliente.complex.count.mockResolvedValueOnce(0).mockResolvedValue(1);

    const { resultado, texto } = await ejecutar(RESPUESTAS, cliente);

    expect(resultado).toBe("NEGADA");
    expect(texto()).toContain("La base ya tiene complejos.");
    expect(cliente.user.createMany).not.toHaveBeenCalled();
  });

  it("vuelve a pedir la cadena si está mal formada, sin repetirla en pantalla", async () => {
    const { resultado, crearCliente, texto } = await ejecutar([`${CADENA}#resto`, ...RESPUESTAS]);

    expect(resultado).toBe("CARGADA");
    expect(crearCliente).toHaveBeenCalledExactlyOnceWith(CADENA);
    expect(texto()).toContain("no tiene el formato esperado");
    sinSecretos(texto());
  });

  it("repite solo el campo inválido e indica la regla", async () => {
    const respuestas = [...RESPUESTAS];
    respuestas.splice(1, 0, "sin-arroba"); // correo de la plataforma
    respuestas.splice(respuestas.indexOf("11 2345-6789"), 0, "123"); // teléfono
    respuestas.splice(respuestas.indexOf("Sede Centro"), 0, "   "); // nombre del complejo

    const { resultado, pendientes, texto } = await ejecutar(respuestas);

    expect(resultado).toBe("CARGADA");
    expect(pendientes).toEqual([]);
    expect(texto()).toContain("Formato de correo electrónico inválido");
    expect(texto()).toContain("El teléfono debe tener entre 8 y 15 dígitos");
    expect(texto()).toContain("El nombre del complejo no puede quedar vacío");
  });

  it("vuelve a pedir las dos contraseñas si no coinciden", async () => {
    const respuestas = [...RESPUESTAS];
    respuestas.splice(2, 0, CLAVE_PLATAFORMA, "OtraDistinta3");

    const { resultado, pendientes, texto } = await ejecutar(respuestas);

    expect(resultado).toBe("CARGADA");
    expect(pendientes).toEqual([]);
    expect(texto()).toContain("Las contraseñas no coinciden");
    sinSecretos(texto());
    expect(texto()).not.toContain("OtraDistinta3");
  });

  it("no acepta para el dueño el correo de la plataforma", async () => {
    const respuestas = [...RESPUESTAS];
    respuestas.splice(respuestas.indexOf("dueno@ejemplo.test"), 0, "  Plataforma@EJEMPLO.test ");

    const { resultado, pendientes, texto } = await ejecutar(respuestas);

    expect(resultado).toBe("CARGADA");
    expect(pendientes).toEqual([]);
    expect(texto()).toContain("debe ser distinto del correo de la plataforma");
  });

  it.each(["", "si", "cargar", "CARGAR YA"])(
    "no escribe si la confirmación es %j",
    async (confirmacion) => {
      const { resultado, cliente, texto } = await ejecutar([CADENA, ...DATOS, confirmacion]);

      expect(resultado).toBe("CANCELADA");
      expect(cliente.$transaction).not.toHaveBeenCalled();
      expect(texto()).toContain("No se guardó nada");
      sinSecretos(texto());
    },
  );
});

describe("Errores de la carga inicial sin secretos (NEG-041)", () => {
  const CASOS: [Record<string, string>, string][] = [
    [{ errorCode: "P1000" }, "usuario o la contraseña de la base son incorrectos"],
    [{ errorCode: "P1001" }, "No se pudo llegar al servidor"],
    [{ errorCode: "P1002" }, "No se pudo llegar al servidor"],
    [{ errorCode: "P1003" }, "La base indicada no existe"],
    [{ code: "P2021" }, "Faltan las migraciones"],
    [{ code: "P2022" }, "Faltan las migraciones"],
    [{ code: "P2002" }, "correos ya existe"],
    [{ code: "P9999" }, "La carga falló y no se guardó nada (código P9999)"],
    [{}, "La carga falló y no se guardó nada."],
    [{ code: CADENA }, "La carga falló y no se guardó nada."],
  ];

  it.each(CASOS)("al conectar, con %j dice «%s»", async (propiedades, mensaje) => {
    const cliente = clienteFalso();
    // Prisma solo informa el código de una conexión fallida al conectar explícitamente.
    cliente.$connect.mockRejectedValue(errorConSecretos(propiedades));
    cliente.user.count.mockRejectedValue(errorConSecretos());

    const { resultado, texto, preguntas } = await ejecutar([CADENA], cliente);

    expect(resultado).toBe("ERROR");
    expect(preguntas).toHaveLength(1);
    expect(texto()).toContain(mensaje);
    expect(texto()).not.toContain("vuelva a ejecutar la carga para comprobar");
    sinSecretos(texto());
  });

  it.each(CASOS)("al escribir, con %j dice «%s»", async (propiedades, mensaje) => {
    const cliente = clienteFalso();
    cliente.complex.create.mockRejectedValue(errorConSecretos(propiedades));

    const { resultado, texto } = await ejecutar(RESPUESTAS, cliente);

    expect(resultado).toBe("ERROR");
    expect(texto()).toContain(mensaje);
    // Salvo un correo repetido, un corte al confirmar deja el resultado incierto.
    const aviso = "vuelva a ejecutar la carga para comprobar";
    expect(texto().includes(aviso)).toBe(propiedades.code !== "P2002");
    sinSecretos(texto());
  });

  it("tampoco muestra el error al crear el cliente", async () => {
    const falsa = consolaFalsa([CADENA]);

    const resultado = await ejecutarCargaInicial(falsa.consola, () => {
      throw errorConSecretos();
    });

    expect(resultado).toBe("ERROR");
    sinSecretos(falsa.texto());
  });
});

describe("Consola de la carga inicial (NEG-041)", () => {
  const montar = () => {
    const entrada = new PassThrough();
    const salida = new PassThrough();
    let pantalla = "";
    salida.on("data", (fragmento: Buffer) => (pantalla += fragmento.toString()));
    const alInterrumpir = vi.fn();
    const consola = crearConsola(entrada, salida, alInterrumpir);
    return { entrada, consola, alInterrumpir, pantalla: () => pantalla };
  };

  it("no muestra lo que se escribe o se pega en una pregunta oculta", async () => {
    const { entrada, consola, pantalla } = montar();

    const respuesta = consola.preguntarOculto("Cadena: ");
    entrada.write(`${CADENA}\r`);

    expect(await respuesta).toBe(CADENA);
    expect(pantalla()).toBe("Cadena: \n");
    consola.cerrar();
  });

  it("muestra lo que se escribe en una pregunta visible y no recorta", async () => {
    const { entrada, consola, pantalla } = montar();

    const respuesta = consola.preguntar("Nombre: ");
    entrada.write(" Ana \r");

    expect(await respuesta).toBe(" Ana ");
    expect(stripVTControlCharacters(pantalla())).toContain("Nombre:  Ana ");
    expect(pantalla().endsWith("\n")).toBe(true);
    consola.cerrar();
  });

  it("no recupera un secreto anterior con la flecha arriba", async () => {
    const { entrada, consola, pantalla } = montar();
    const primera = consola.preguntarOculto("Contraseña: ");
    entrada.write(`${CLAVE_DUENO}\r`);
    await primera;

    const segunda = consola.preguntar("Nombre: ");
    entrada.write("\u001b[A\r");

    expect(await segunda).toBe("");
    sinSecretos(pantalla());
    consola.cerrar();
  });

  it("no muestra ni usa lo tecleado cuando no había una pregunta", async () => {
    const { entrada, consola, pantalla } = montar();
    const primera = consola.preguntarOculto("Cadena: ");
    // Un pegado con una segunda línea y un resto.
    entrada.write(`${CADENA}\r${CLAVE_DUENO}\r${CLAVE_PLATAFORMA}`);
    await primera;
    entrada.write("ClaveDeBase9");

    const segunda = consola.preguntar("Nombre: ");
    entrada.write("Ana\r");

    expect(await segunda).toBe("Ana");
    sinSecretos(pantalla());
    consola.cerrar();
  });

  it("avisa la interrupción con Ctrl+C, también durante una pregunta oculta", async () => {
    const { entrada, consola, alInterrumpir } = montar();

    void consola.preguntarOculto("Cadena: ");
    entrada.write("\u0003");

    expect(alInterrumpir).toHaveBeenCalledOnce();
    consola.cerrar();
  });

  it("no avisa una interrupción al cerrarse al terminar", () => {
    const { consola, alInterrumpir } = montar();

    consola.cerrar();

    expect(alInterrumpir).not.toHaveBeenCalled();
  });

  it.each([
    [true, true, true],
    [undefined, true, false],
    [true, undefined, false],
  ])("con entrada TTY %s y salida TTY %s, interactiva: %s", (entrada, salida, esperado) => {
    expect(hayTerminalInteractiva({ isTTY: entrada }, { isTTY: salida })).toBe(esperado);
  });
});
