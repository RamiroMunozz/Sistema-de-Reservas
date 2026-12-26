import type { PrismaClient } from "@prisma/client";
import { z } from "zod";
import { telefonoSchema } from "../src/core/validacion/telefono.js";
import { contrasenaSchema, registerSchema } from "../src/modules/auth/auth.dto.js";
import {
  cargaInicialSchema,
  leerDestino,
} from "../src/modules/negocios/cargaInicial.dto.js";
import {
  CargaNegada,
  cargarBaseNueva,
  motivoDeNegativa,
} from "../src/modules/negocios/cargaInicial.service.js";
import { nombreNegocioSchema } from "../src/modules/negocios/negocio.dto.js";

// Conversación de la carga inicial (NEG-041). No imprime nunca las contraseñas, la cadena de
// conexión ni el mensaje, la pila o el objeto de un error: solo el motivo de `CargaNegada`.

export interface Consola {
  preguntar(texto: string): Promise<string>;
  preguntarOculto(texto: string): Promise<string>;
  decir(texto: string): void;
}

export type ResultadoCarga = "CARGADA" | "NEGADA" | "CANCELADA" | "ERROR";

type Datos = z.input<typeof cargaInicialSchema>;
type Destino = NonNullable<ReturnType<typeof leerDestino>>;

const CONFIRMACION = "CARGAR";

/** Pregunta hasta que la respuesta cumpla la regla del campo. */
const pedir = async <T>(
  consola: Consola,
  pregunta: string,
  esquema: z.ZodType<T>,
  oculta = false,
): Promise<T> => {
  for (;;) {
    const respuesta = oculta
      ? await consola.preguntarOculto(pregunta)
      : await consola.preguntar(pregunta);
    const resultado = esquema.safeParse(respuesta);
    if (resultado.success) return resultado.data;
    consola.decir(`${resultado.error.issues[0]?.message}. Intente de nuevo.`);
  }
};

// Se pide dos veces porque todavía no hay recuperación de contraseña.
const pedirContrasena = async (consola: Consola): Promise<string> => {
  consola.decir("Contraseña: 8 caracteres o más, con una mayúscula y un número. No se ve al escribir.");
  for (;;) {
    const contrasena = await pedir(consola, "Contraseña: ", contrasenaSchema, true);
    if ((await consola.preguntarOculto("Repita la contraseña: ")) === contrasena) return contrasena;
    consola.decir("Las contraseñas no coinciden. Escríbalas de nuevo.");
  }
};

const pedirCuenta = async (consola: Consola, correo: z.ZodType<string>): Promise<Datos["dueno"]> => ({
  email: await pedir(consola, "Correo (con él va a ingresar): ", correo),
  password: await pedirContrasena(consola),
  firstName: await pedir(consola, "Nombre: ", registerSchema.shape.firstName),
  lastName: await pedir(consola, "Apellido: ", registerSchema.shape.lastName),
  phone: await pedir(consola, "Teléfono (con código de área): ", telefonoSchema("El teléfono")),
});

const pedirDatos = async (consola: Consola): Promise<Datos> => {
  consola.decir("\n1 de 3. Cuenta de la plataforma: la de quien administra el sistema.");
  const plataforma = await pedirCuenta(consola, registerSchema.shape.email);

  consola.decir("\n2 de 3. Cuenta del dueño: la de quien administra las canchas. Usa otro correo.");
  const dueno = await pedirCuenta(
    consola,
    registerSchema.shape.email.refine(
      (correo) => correo !== plataforma.email,
      "El correo del dueño debe ser distinto del correo de la plataforma",
    ),
  );

  consola.decir("\n3 de 3. El negocio y su primer complejo (la sede donde están las canchas).");
  const { nombre, direccion, telefono } = cargaInicialSchema.shape.complejo.shape;
  return {
    plataforma,
    dueno,
    negocio: { nombre: await pedir(consola, "Nombre del negocio: ", nombreNegocioSchema) },
    complejo: {
      nombre: await pedir(consola, "Nombre del complejo: ", nombre),
      direccion: await pedir(consola, "Dirección del complejo: ", direccion),
      telefono: await pedir(consola, "Teléfono del complejo (Enter para omitirlo): ", telefono),
    },
  };
};

const pedirDestino = async (consola: Consola): Promise<{ cadena: string; destino: Destino }> => {
  consola.decir(
    "Pegue la cadena de conexión de la base (empieza con postgresql://) y presione Enter. " +
      "La entrega el panel de la base de datos. No se ve al pegarla.",
  );
  for (;;) {
    const cadena = (await consola.preguntarOculto("Cadena de conexión: ")).trim();
    const destino = leerDestino(cadena);
    if (destino) return { cadena, destino };
    consola.decir(
      "La cadena no tiene el formato esperado. Cópiela completa desde el panel, sin comillas ni " +
        "texto antes o después, y péguela de nuevo (Ctrl+C para salir).",
    );
  }
};

const resumen = (destino: Destino, { plataforma, dueno, negocio, complejo }: Datos): string =>
  [
    "\nResumen de lo que se va a guardar",
    `  Servidor:              ${destino.servidor}`,
    `  Base:                  ${destino.base}`,
    `  Negocio:               ${negocio.nombre}`,
    `  Complejo:              ${complejo.nombre}`,
    `  Dirección:             ${complejo.direccion}`,
    `  Teléfono del complejo: ${complejo.telefono ?? "(sin teléfono)"}`,
    `  Correo de plataforma:  ${plataforma.email}`,
    `  Correo del dueño:      ${dueno.email}`,
  ].join("\n");

const MENSAJES_POR_CODIGO: Record<string, string> = {
  P1000:
    "El usuario o la contraseña de la base son incorrectos. Copie de nuevo la cadena de conexión.",
  P1001: "No se pudo llegar al servidor. Revise su internet y la cadena, y pruebe en un minuto.",
  P1002: "No se pudo llegar al servidor. Revise su internet y la cadena, y pruebe en un minuto.",
  P1003: "La base indicada no existe. Revise el nombre de la base en la cadena de conexión.",
  P2021: "Faltan las migraciones: publique antes el backend y vuelva a ejecutar la carga.",
  P2022: "Faltan las migraciones: publique antes el backend y vuelva a ejecutar la carga.",
  P2002: "Uno de los correos ya existe en la base. No se guardó nada.",
};

// Prisma informa el código en `code`, o en `errorCode` cuando falla la conexión.
const errorConCodigo = z.object({
  code: z.string().optional(),
  errorCode: z.string().optional(),
});

const mensajeDeError = (error: unknown, guardando: boolean): string => {
  const { data } = errorConCodigo.safeParse(error);
  const recibido = data?.code ?? data?.errorCode;
  // Solo se muestra algo con forma de código: nunca un texto arbitrario.
  const codigo = recibido && /^[A-Z0-9_]{2,20}$/.test(recibido) ? recibido : undefined;
  const mensaje =
    MENSAJES_POR_CODIGO[codigo ?? ""] ??
    `La carga falló y no se guardó nada${codigo ? ` (código ${codigo})` : ""}.`;

  if (!guardando || codigo === "P2002") return mensaje;
  return (
    `${mensaje}\nSi la conexión se cortó mientras se guardaba, vuelva a ejecutar la carga para ` +
    "comprobar: si ya se había guardado, se negará sin cambiar nada."
  );
};

const negar = (consola: Consola, motivo: string): ResultadoCarga => {
  consola.decir(
    `\nNo se puede cargar. ${motivo}\nLa carga inicial es solo para una base nueva: no se cambió nada.`,
  );
  return "NEGADA";
};

export const ejecutarCargaInicial = async (
  consola: Consola,
  crearCliente: (url: string) => PrismaClient,
): Promise<ResultadoCarga> => {
  let cliente: PrismaClient | undefined;
  let guardando = false;
  try {
    consola.decir("Carga inicial de una base nueva. Puede salir en cualquier momento con Ctrl+C.\n");
    const { cadena, destino } = await pedirDestino(consola);
    consola.decir(`Servidor: ${destino.servidor}\nBase: ${destino.base}\nConectando...`);
    cliente = crearCliente(cadena);
    // Conectar primero: una consulta directa falla sin el código que distingue la causa.
    await cliente.$connect();
    const motivo = await motivoDeNegativa(cliente);
    if (motivo !== null) return negar(consola, motivo);

    const datos = await pedirDatos(consola);
    consola.decir(resumen(destino, datos));
    const respuesta = await consola.preguntar(
      `\nEscriba ${CONFIRMACION} para guardar (cualquier otra cosa cancela): `,
    );
    if (respuesta.trim() !== CONFIRMACION) {
      consola.decir("Carga cancelada. No se guardó nada.");
      return "CANCELADA";
    }

    const validados = cargaInicialSchema.parse(datos);
    consola.decir("Guardando...");
    // La base puede cortar una conexión sin uso mientras se responden las preguntas.
    await cliente.$disconnect();
    await cliente.$connect();
    guardando = true;
    await cargarBaseNueva(cliente, validados);
    consola.decir("Carga completa. Ya puede ingresar en la web con las dos cuentas.");
    return "CARGADA";
  } catch (error) {
    if (error instanceof CargaNegada) return negar(consola, error.message);
    consola.decir(`\n${mensajeDeError(error, guardando)}`);
    return "ERROR";
  } finally {
    // Un fallo al desconectar no cambia el resultado.
    await cliente?.$disconnect().catch(() => undefined);
  }
};
