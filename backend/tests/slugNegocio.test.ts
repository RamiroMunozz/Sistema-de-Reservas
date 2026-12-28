import { describe, expect, it } from "vitest";
import { registerSchema } from "../src/modules/auth/auth.dto.js";
import {
  FORMATO_SLUG,
  SLUGS_RESERVADOS,
  esSlugValido,
} from "../src/modules/negocios/slug.js";
import {
  altaNegocioSchema,
  edicionNegocioSchema,
  nombreNegocioSchema,
  slugSchema,
} from "../src/modules/negocios/negocio.dto.js";

const dueno = (cambios: Record<string, unknown> = {}) => ({
  email: "dueno@padelnorte.com",
  password: "Clave1234",
  firstName: "Ana",
  lastName: "Pérez",
  phone: "5491155551234",
  ...cambios,
});

const alta = (
  negocio: Record<string, unknown> = {},
  duenoCambios: Record<string, unknown> = {},
) => ({
  negocio: { nombre: "Pádel Norte", slug: "padel-norte", ...negocio },
  dueno: dueno(duenoCambios),
  complejo: { nombre: "Complejo Norte", direccion: "Calle Falsa 123" },
});

describe("formato del slug (NEG-002)", () => {
  it("expone el formato como expresión regular", () => {
    expect(FORMATO_SLUG.source).toBe("^[a-z0-9]+(?:-[a-z0-9]+)*$");
  });

  it.each(["cancha-norte-2", "principal", "abc", "a1b", "a".repeat(40)])(
    "acepta %s",
    (slug) => {
      expect(esSlugValido(slug)).toBe(true);
      expect(slugSchema.safeParse(slug).success).toBe(true);
    },
  );

  it.each([
    "Cancha Norte",
    "canchá_norte",
    "-norte",
    "norte-",
    "cancha--norte",
    "MAYUS",
    "con_guion_bajo",
    "con espacio",
    "",
  ])("rechaza el formato inválido %j", (slug) => {
    expect(esSlugValido(slug)).toBe(false);
    expect(slugSchema.safeParse(slug).success).toBe(false);
  });

  it("rechaza menos de 3 y más de 40 caracteres", () => {
    expect(esSlugValido("ab")).toBe(false);
    expect(esSlugValido("a".repeat(41))).toBe(false);
    expect(slugSchema.safeParse("ab").success).toBe(false);
    expect(slugSchema.safeParse("a".repeat(41)).success).toBe(false);
  });

  it("rechaza valores que no son cadenas", () => {
    expect(esSlugValido(undefined as unknown as string)).toBe(false);
    expect(slugSchema.safeParse(123).success).toBe(false);
  });
});

describe("slugs reservados (NEG-003)", () => {
  it("incluye como mínimo las rutas propias de la aplicación", () => {
    for (const slug of ["login", "reserva", "mis-reservas", "admin", "api", "perfil"]) {
      expect(SLUGS_RESERVADOS).toContain(slug);
    }
  });

  it("no reserva el slug principal", () => {
    expect(SLUGS_RESERVADOS).not.toContain("principal");
    expect(esSlugValido("principal")).toBe(true);
  });

  it.each([...SLUGS_RESERVADOS])("rechaza el reservado %s", (slug) => {
    expect(esSlugValido(slug)).toBe(false);
    const resultado = slugSchema.safeParse(slug);
    expect(resultado.success).toBe(false);
  });

  it.each(["admin", "perfil"])("el alta rechaza %s indicando el campo slug", (slug) => {
    const resultado = altaNegocioSchema.safeParse(alta({ slug }));
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(
        resultado.error.issues.some((i) => i.path.join(".") === "negocio.slug"),
      ).toBe(true);
    }
  });
});

describe("altaNegocioSchema", () => {
  it("acepta un alta válida", () => {
    const resultado = altaNegocioSchema.safeParse(alta());
    expect(resultado.success).toBe(true);
  });

  it("normaliza el correo del dueño", () => {
    const resultado = altaNegocioSchema.safeParse(
      alta({}, { email: "Dueno@PadelNorte.com" }),
    );
    expect(resultado.success).toBe(true);
    if (resultado.success) {
      expect(resultado.data.dueno.email).toBe("dueno@padelnorte.com");
    }
  });

  it("rechaza un nombre de negocio vacío", () => {
    expect(altaNegocioSchema.safeParse(alta({ nombre: "  " })).success).toBe(
      false,
    );
  });

  it("rechaza campos más largos que las columnas (evita un 500 de la base)", () => {
    expect(
      altaNegocioSchema.safeParse(alta({ nombre: "n".repeat(151) })).success,
    ).toBe(false);
    expect(
      altaNegocioSchema.safeParse(alta({}, { firstName: "a".repeat(101) })).success,
    ).toBe(false);
    expect(
      altaNegocioSchema.safeParse(alta({}, { lastName: "a".repeat(101) })).success,
    ).toBe(false);
    expect(
      altaNegocioSchema.safeParse(alta({}, { phone: "1".repeat(31) })).success,
    ).toBe(false);
    expect(
      altaNegocioSchema.safeParse(alta({ nombre: "n".repeat(150) })).success,
    ).toBe(true);
  });

  it.each(["corta1A", "sinnumeros", "sinmayuscula1", "SINMINUSCULA"])(
    "rechaza la contraseña débil %s igual que el registro",
    (password) => {
      const registro = registerSchema.safeParse({
        email: "dueno@padelnorte.com",
        firstName: "Ana",
        lastName: "Pérez",
        phone: "5491155551234",
        password,
      });
      const resultado = altaNegocioSchema.safeParse(alta({}, { password }));
      expect(resultado.success).toBe(registro.success);
      if (!registro.success) {
        expect(resultado.success).toBe(false);
        if (!resultado.success) {
          const mensajesAlta = resultado.error.issues
            .filter((i) => i.path.join(".") === "dueno.password")
            .map((i) => i.message);
          const mensajesRegistro = registro.error.issues
            .filter((i) => i.path.join(".") === "password")
            .map((i) => i.message);
          expect(mensajesAlta).toEqual(mensajesRegistro);
        }
      }
    },
  );

  it("acepta una contraseña que cumple las reglas del registro", () => {
    expect(
      altaNegocioSchema.safeParse(alta({}, { password: "Valida123" })).success,
    ).toBe(true);
  });
});

describe("nombreNegocioSchema", () => {
  it("recorta los espacios antes de medir el largo", () => {
    expect(nombreNegocioSchema.parse("  ab  ")).toBe("ab");
    expect(nombreNegocioSchema.safeParse(" a ").success).toBe(false);
  });
});

// Campos con error de una edición rechazada, con su mensaje (la cantidad exacta de errores cambia entre
// versiones de Zod: se afirma la presencia).
const erroresDeEdicion = (cuerpo: unknown): Map<string, string[]> => {
  const resultado = edicionNegocioSchema.safeParse(cuerpo);
  const porCampo = new Map<string, string[]>();
  if (!resultado.success) {
    for (const issue of resultado.error.issues) {
      const campo = issue.path.join(".");
      porCampo.set(campo, [...(porCampo.get(campo) ?? []), issue.message]);
    }
  }
  return porCampo;
};

describe("edicionNegocioSchema (ADM-053)", () => {
  it.each([
    ["un cuerpo vacío", {}],
    ["un cuerpo solo con claves ajenas", { activo: false }],
  ])("%s falla en nombre y en slug con el mismo mensaje", (_titulo, cuerpo) => {
    const errores = erroresDeEdicion(cuerpo);

    expect(errores.get("nombre")).toContain("Envíe el nombre, la dirección o ambos");
    expect(errores.get("slug")).toContain("Envíe el nombre, la dirección o ambos");
  });

  it.each([
    ["1 carácter", "a"],
    ["solo espacios", "     "],
    ["151 caracteres", "n".repeat(151)],
  ])("rechaza un nombre de %s", (_titulo, nombre) => {
    expect(erroresDeEdicion({ nombre }).has("nombre")).toBe(true);
  });

  it.each([
    ["2 caracteres con espacios", "  ab  ", "ab"],
    ["150 caracteres con espacios", `  ${"n".repeat(150)}  `, "n".repeat(150)],
  ])("acepta un nombre de %s y lo recorta", (_titulo, nombre, esperado) => {
    const resultado = edicionNegocioSchema.safeParse({ nombre });

    expect(resultado.success).toBe(true);
    if (resultado.success) expect(resultado.data).toEqual({ nombre: esperado });
  });

  it.each([
    ["con mayúsculas y espacio", "Cancha Norte"],
    ["de 2 caracteres", "ab"],
    ["con guion inicial", "-norte"],
    ["con guiones consecutivos", "norte--2"],
    ["de 41 caracteres", "a".repeat(41)],
    ["reservado", "admin"],
    ["reservado de ruta", "mis-reservas"],
    ["reservado del perfil", "perfil"],
  ])("rechaza una dirección %s", (_titulo, slug) => {
    expect(erroresDeEdicion({ slug }).has("slug")).toBe(true);
  });

  it("acepta solo el nombre, solo la dirección o ambos", () => {
    expect(edicionNegocioSchema.parse({ nombre: "Pádel Sur" })).toEqual({ nombre: "Pádel Sur" });
    expect(edicionNegocioSchema.parse({ slug: "padel-sur" })).toEqual({ slug: "padel-sur" });
    expect(edicionNegocioSchema.parse({ nombre: "Pádel Sur", slug: "padel-sur" })).toEqual({
      nombre: "Pádel Sur",
      slug: "padel-sur",
    });
  });

  it("descarta las claves ajenas (activo, política, identificadores)", () => {
    const resultado = edicionNegocioSchema.parse({
      nombre: "Pádel Sur",
      activo: false,
      politicaCobro: "EN_LUGAR",
      id: "5c0a1f0e-7d1b-4a3e-9b52-0c2f6a1d8e47",
    });

    expect(resultado).toEqual({ nombre: "Pádel Sur" });
  });
});
