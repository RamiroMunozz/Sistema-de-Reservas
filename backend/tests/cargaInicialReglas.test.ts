import { describe, expect, it } from "vitest";
import { cargaInicialSchema, leerDestino } from "../src/modules/negocios/cargaInicial.dto.js";

// Reglas de la carga inicial de una base nueva (NEG-041). Sin base de datos.
const CUENTA = {
  email: "plataforma@ejemplo.test",
  password: "ClaveSegura1",
  firstName: "Ana",
  lastName: "Pérez",
  phone: "11 2345-6789",
};

const DATOS = {
  plataforma: CUENTA,
  dueno: { ...CUENTA, email: "dueno@ejemplo.test" },
  negocio: { nombre: "Los Pinos" },
  complejo: { nombre: "Sede Centro", direccion: "Calle 1", telefono: "4444" },
};

type Seccion = keyof typeof DATOS;

const conCambio = (seccion: Seccion, cambio: Record<string, string | undefined>) => ({
  ...DATOS,
  [seccion]: { ...DATOS[seccion], ...cambio },
});

const camposConError = (datos: unknown): string[] => {
  const resultado = cargaInicialSchema.safeParse(datos);
  return resultado.success ? [] : resultado.error.issues.map((problema) => problema.path.join("."));
};

describe("Datos de la carga inicial (NEG-041)", () => {
  it("normaliza correos y teléfonos y recorta los textos", () => {
    const datos = cargaInicialSchema.parse({
      ...DATOS,
      plataforma: { ...CUENTA, email: "  PLATAFORMA@Ejemplo.test " },
      negocio: { nombre: "  Los Pinos " },
      complejo: { nombre: " Sede Centro ", direccion: " Calle 1 ", telefono: " 4444 " },
    });

    expect(datos.plataforma).toMatchObject({ email: CUENTA.email, phone: "1123456789" });
    expect(datos.negocio).toEqual(DATOS.negocio);
    expect(datos.complejo).toEqual(DATOS.complejo);
  });

  it.each([
    ["un correo mal formado", "plataforma", "email", "sin-arroba"],
    ["una contraseña débil", "dueno", "password", "sinmayuscula1"],
    ["la cuenta de plataforma sin teléfono", "plataforma", "phone", undefined],
    ["la cuenta del dueño sin teléfono", "dueno", "phone", undefined],
    ["un nombre de negocio inválido", "negocio", "nombre", "a"],
    ["un complejo sin nombre", "complejo", "nombre", undefined],
    ["un complejo sin dirección", "complejo", "direccion", undefined],
    ["un nombre de complejo en blanco", "complejo", "nombre", "   "],
    ["una dirección en blanco", "complejo", "direccion", "   "],
    ["un nombre de complejo de más de 150", "complejo", "nombre", "x".repeat(151)],
    ["una dirección de más de 255", "complejo", "direccion", "x".repeat(256)],
    ["un teléfono de complejo de más de 30", "complejo", "telefono", "1".repeat(31)],
  ] as const)("rechaza %s e indica el campo", (_caso, seccion, campo, valor) => {
    expect(camposConError(conCambio(seccion, { [campo]: valor }))).toEqual([`${seccion}.${campo}`]);
  });

  it.each([
    ["nombre", 150],
    ["direccion", 255],
    ["telefono", 30],
  ] as const)("acepta en el complejo un campo %s de %i caracteres", (campo, largo) => {
    expect(camposConError(conCambio("complejo", { [campo]: "1".repeat(largo) }))).toEqual([]);
  });

  it.each(["", "   ", undefined])("toma el teléfono del complejo %j como ausente", (telefono) => {
    const datos = cargaInicialSchema.parse(conCambio("complejo", { telefono }));

    expect(datos.complejo.telefono).toBeUndefined();
  });

  it("rechaza correos iguales con distintas mayúsculas o espacios, en el correo del dueño", () => {
    const datos = conCambio("dueno", { email: "  Plataforma@EJEMPLO.test " });

    expect(camposConError(datos)).toEqual(["dueno.email"]);
  });
});

describe("Destino de la cadena de conexión (NEG-041)", () => {
  it.each([
    [
      "postgresql://usuario:secreta@servidor.ejemplo.test:5432/reservas?sslmode=require",
      { servidor: "servidor.ejemplo.test:5432", base: "reservas" },
    ],
    ["postgres://usuario:se@creta@localhost/mi_base", { servidor: "localhost", base: "mi_base" }],
  ])("muestra el servidor y la base de %s, sin credenciales", (cadena, destino) => {
    expect(leerDestino(cadena)).toEqual(destino);
  });

  it.each([
    "",
    "no es una cadena",
    "https://usuario:secreta@servidor/base",
    "postgresql://servidor:5432",
    "postgresql://servidor:5432/",
    "postgresql:///base",
    "postgresql://usuario:12/secreta@servidor/base",
    "postgresql://usuario:12?secreta@servidor/base",
    "postgresql://usuario:12#secreta@servidor/base",
    "postgresql://usuario:secreta@servidor:puerto/base",
    // Un fragmento o el parámetro `host` mostrarían un destino falso o parte de la contraseña.
    "postgresql://usuario:secreta@servidor/base#resto",
    "postgresql://usuario:secreta@servidor/base?host=otro.ejemplo.test",
    "postgresql://usuario:secreta@servidor/base?sslmode=require&host=",
  ])("rechaza la cadena mal formada %j", (cadena) => {
    expect(leerDestino(cadena)).toBeNull();
  });
});
