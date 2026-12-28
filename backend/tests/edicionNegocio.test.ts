import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { prisma } from "../src/core/config/prisma.js";
import {
  borrarNegocioDePrueba,
  crearDuenoDePrueba,
  crearNegocioDePrueba,
  firmarToken,
  type NegocioDePrueba,
} from "./ayudantes/negociosDePrueba.js";
import { payloadDePrueba } from "./ayudantes/tokens.js";

// Consulta y edición del nombre y la dirección del negocio por su dueño (ADM-052 a ADM-054, NEG-004,
// NEG-008, NEG-025, NEG-026, NEG-028). Solo corre contra la base descartable.
type NegocioConDueno = NegocioDePrueba & { idDueno: string };

const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;
const SECRETO_DE_PRUEBA = "secreto_de_prueba";
const RUTA = "/api/v1/admin/negocio";
const MENSAJE_PROHIBIDO = "No tienes los permisos necesarios para realizar esta acción";
const MENSAJE_EN_USO = "Esa dirección ya está en uso.";

interface ErrorDeCampo {
  field: string;
}

const camposConError = (cuerpo: { errors?: ErrorDeCampo[] }): string[] =>
  (cuerpo.errors ?? []).map((error) => error.field);

describe.skipIf(!URL_BASE_DE_PRUEBA)("Edición del negocio por su dueño", () => {
  const sufijo = randomUUID().slice(0, 8);
  const idsNegocios: string[] = [];
  let contador = 0;

  const firmarComo = (payload: Parameters<typeof firmarToken>[1]) => ({
    Authorization: `Bearer ${firmarToken(SECRETO_DE_PRUEBA, payload)}`,
  });

  const tokenDe = (negocio: NegocioConDueno) =>
    firmarComo(payloadDePrueba("DUENO", negocio.idDueno, negocio.id));

  // Un slug libre y válido, distinto en cada llamada.
  const slugLibre = (etiqueta: string) => `ed-${sufijo}-${etiqueta}-${(contador += 1)}`;

  const negocioNuevo = async (): Promise<NegocioConDueno> => {
    const negocio = await crearNegocioDePrueba();
    idsNegocios.push(negocio.id);
    return { ...negocio, idDueno: await crearDuenoDePrueba(negocio.id) };
  };

  const direccionAnterior = (negocioId: string, slug: string, createdAt: Date) =>
    prisma.direccionAnteriorNegocio.create({ data: { negocioId, slug, createdAt } });

  const anterioresDe = async (negocioId: string): Promise<string[]> =>
    (
      await prisma.direccionAnteriorNegocio.findMany({
        where: { negocioId },
        orderBy: [{ createdAt: "asc" }, { slug: "asc" }],
        select: { slug: true },
      })
    ).map((direccion) => direccion.slug);

  const estadoDe = (id: string) =>
    prisma.negocio.findUniqueOrThrow({
      where: { id },
      select: { nombre: true, slug: true, activo: true, politicaCobro: true },
    });

  beforeAll(() => {
    vi.stubEnv("JWT_SECRET", SECRETO_DE_PRUEBA);
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    for (const id of idsNegocios) {
      await borrarNegocioDePrueba(id);
    }
  });

  describe("GET /admin/negocio (ADM-052)", () => {
    it("sin cambios de dirección devuelve nombre, slug y una lista vacía", async () => {
      const negocio = await negocioNuevo();

      const respuesta = await request(app).get(RUTA).set(tokenDe(negocio));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        nombre: `Negocio ${negocio.slug}`,
        slug: negocio.slug,
        direccionesAnteriores: [],
        tema: "oscuro",
        suspendido: false,
      });
    });

    it("lista las direcciones anteriores de la más antigua a la más reciente", async () => {
      const negocio = await negocioNuevo();
      const primera = slugLibre("a");
      const segunda = slugLibre("b");
      // Se cargan al revés para que el orden no dependa del de inserción.
      await direccionAnterior(negocio.id, segunda, new Date("2026-02-01T10:00:00Z"));
      await direccionAnterior(negocio.id, primera, new Date("2026-01-01T10:00:00Z"));

      const respuesta = await request(app).get(RUTA).set(tokenDe(negocio));

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.direccionesAnteriores).toEqual([primera, segunda]);
    });

    it("no expone datos internos del negocio ni de su dueño", async () => {
      const negocio = await negocioNuevo();

      const respuesta = await request(app).get(RUTA).set(tokenDe(negocio));

      expect(Object.keys(respuesta.body).sort()).toEqual(["direccionesAnteriores", "nombre", "slug", "suspendido", "tema"]);
    });
  });

  describe("PATCH /admin/negocio (ADM-053)", () => {
    it("cambia el nombre y recorta los espacios sin tocar la dirección", async () => {
      const negocio = await negocioNuevo();

      const respuesta = await request(app)
        .patch(RUTA)
        .set(tokenDe(negocio))
        .send({ nombre: "  Pádel Nuevo  " });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        nombre: "Pádel Nuevo",
        slug: negocio.slug,
        direccionesAnteriores: [],
        tema: "oscuro",
        suspendido: false,
      });
      expect((await estadoDe(negocio.id)).nombre).toBe("Pádel Nuevo");
    });

    it("cambia el nombre y la dirección juntos y deja la anterior como dirección anterior", async () => {
      const negocio = await negocioNuevo();
      const nuevo = slugLibre("norte");

      const respuesta = await request(app)
        .patch(RUTA)
        .set(tokenDe(negocio))
        .send({ nombre: "Pádel Norte", slug: nuevo });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        nombre: "Pádel Norte",
        slug: nuevo,
        direccionesAnteriores: [negocio.slug],
        tema: "oscuro",
        suspendido: false,
      });
    });

    it("el enlace anterior sigue resolviendo y responde con la dirección vigente", async () => {
      const negocio = await negocioNuevo();
      const nuevo = slugLibre("vigente");
      await request(app).patch(RUTA).set(tokenDe(negocio)).send({ slug: nuevo });

      const consulta = await request(app).get(`/api/v1/negocios/${negocio.slug}`);

      expect(consulta.status).toBe(200);
      expect(consulta.body.slug).toBe(nuevo);
    });

    it.each([
      ["2 caracteres", "  ab  ", "ab"],
      ["150 caracteres", `  ${"n".repeat(150)}  `, "n".repeat(150)],
    ])("acepta un nombre de %s", async (_titulo, enviado, guardado) => {
      const negocio = await negocioNuevo();

      const respuesta = await request(app).patch(RUTA).set(tokenDe(negocio)).send({ nombre: enviado });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.nombre).toBe(guardado);
    });

    it.each([
      ["un cuerpo vacío", {}],
      ["un cuerpo solo con claves ajenas", { activo: false }],
    ])("rechaza %s con 400 en el nombre y en la dirección", async (_titulo, cuerpo) => {
      const negocio = await negocioNuevo();

      const respuesta = await request(app).patch(RUTA).set(tokenDe(negocio)).send(cuerpo);

      expect(respuesta.status).toBe(400);
      expect(camposConError(respuesta.body)).toEqual(expect.arrayContaining(["nombre", "slug"]));
      expect((await estadoDe(negocio.id)).activo).toBe(true);
    });

    it.each([
      ["de 1 carácter", "a"],
      ["solo con espacios", "     "],
      ["de 151 caracteres", "n".repeat(151)],
    ])("rechaza un nombre %s con 400 en el nombre", async (_titulo, nombre) => {
      const negocio = await negocioNuevo();

      const respuesta = await request(app).patch(RUTA).set(tokenDe(negocio)).send({ nombre });

      expect(respuesta.status).toBe(400);
      expect(camposConError(respuesta.body)).toContain("nombre");
    });

    it.each([
      ["con mayúsculas y espacio", "Cancha Norte"],
      ["reservado", "admin"],
    ])("rechaza una dirección %s con 400 en la dirección", async (_titulo, slug) => {
      const negocio = await negocioNuevo();

      const respuesta = await request(app).patch(RUTA).set(tokenDe(negocio)).send({ slug });

      expect(respuesta.status).toBe(400);
      expect(camposConError(respuesta.body)).toContain("slug");
      expect((await estadoDe(negocio.id)).slug).toBe(negocio.slug);
    });

    it("responde 409 si la dirección es la vigente de otro negocio", async () => {
      const propio = await negocioNuevo();
      const ajeno = await negocioNuevo();

      const respuesta = await request(app).patch(RUTA).set(tokenDe(propio)).send({ slug: ajeno.slug });

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe(MENSAJE_EN_USO);
      expect((await estadoDe(propio.id)).slug).toBe(propio.slug);
      expect(await anterioresDe(propio.id)).toEqual([]);
    });

    it("responde 409 con el mismo cuerpo si es una dirección anterior de otro negocio, activo o inactivo", async () => {
      const propio = await negocioNuevo();
      const activo = await negocioNuevo();
      const inactivo = await negocioNuevo();
      await prisma.negocio.update({ where: { id: inactivo.id }, data: { activo: false } });
      const aliasActivo = slugLibre("alias-activo");
      const aliasInactivo = slugLibre("alias-inactivo");
      await direccionAnterior(activo.id, aliasActivo, new Date());
      await direccionAnterior(inactivo.id, aliasInactivo, new Date());

      const vigente = await request(app).patch(RUTA).set(tokenDe(propio)).send({ slug: activo.slug });
      const delActivo = await request(app).patch(RUTA).set(tokenDe(propio)).send({ slug: aliasActivo });
      const delInactivo = await request(app).patch(RUTA).set(tokenDe(propio)).send({ slug: aliasInactivo });

      for (const respuesta of [delActivo, delInactivo]) {
        expect(respuesta.status).toBe(409);
        expect(respuesta.body.detail).toBe(MENSAJE_EN_USO);
      }
      // El 409 no revela si la dirección es vigente o anterior.
      expect({ ...delActivo.body }).toEqual({ ...vigente.body });
      expect({ ...delInactivo.body }).toEqual({ ...vigente.body });
      expect((await estadoDe(propio.id)).slug).toBe(propio.slug);
    });

    it("un conflicto de dirección tampoco cambia el nombre enviado en el mismo pedido", async () => {
      const propio = await negocioNuevo();
      const ajeno = await negocioNuevo();

      const respuesta = await request(app)
        .patch(RUTA)
        .set(tokenDe(propio))
        .send({ nombre: "Nombre que no debe guardarse", slug: ajeno.slug });

      expect(respuesta.status).toBe(409);
      expect((await estadoDe(propio.id)).nombre).toBe(`Negocio ${propio.slug}`);
    });

    it("el mismo slug vigente con un nombre nuevo cambia solo el nombre y no crea dirección anterior", async () => {
      const negocio = await negocioNuevo();

      const respuesta = await request(app)
        .patch(RUTA)
        .set(tokenDe(negocio))
        .send({ nombre: "Solo el nombre", slug: negocio.slug });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        nombre: "Solo el nombre",
        slug: negocio.slug,
        direccionesAnteriores: [],
        tema: "oscuro",
        suspendido: false,
      });
      expect(await anterioresDe(negocio.id)).toEqual([]);
    });

    it("ignora los campos ajenos: no desactiva, no cambia la política ni toca otro negocio", async () => {
      const propio = await negocioNuevo();
      const ajeno = await negocioNuevo();
      const antes = await estadoDe(propio.id);

      const respuesta = await request(app)
        .patch(RUTA)
        .set(tokenDe(propio))
        .send({
          nombre: "Con campos ajenos",
          activo: false,
          politicaCobro: "TOTAL_ONLINE",
          id: ajeno.id,
          negocioId: ajeno.id,
        });

      expect(respuesta.status).toBe(200);
      expect(await estadoDe(propio.id)).toEqual({ ...antes, nombre: "Con campos ajenos" });
      expect((await estadoDe(ajeno.id)).nombre).toBe(`Negocio ${ajeno.slug}`);
    });
  });

  describe("reactivación, tope y falla a mitad del cambio (NEG-025, NEG-026, NEG-028)", () => {
    // Carga direcciones anteriores con fechas crecientes: la primera es la más antigua.
    const cargarAnteriores = async (negocioId: string, etiqueta: string, cantidad: number) => {
      const slugs: string[] = [];
      for (let i = 1; i <= cantidad; i += 1) {
        const slug = slugLibre(`${etiqueta}${i}`);
        await direccionAnterior(negocioId, slug, new Date(Date.UTC(2026, 0, i)));
        slugs.push(slug);
      }
      return slugs;
    };

    const cambiarSlug = (negocio: NegocioConDueno, slug: string, nombre?: string) =>
      request(app)
        .patch(RUTA)
        .set(tokenDe(negocio))
        .send(nombre === undefined ? { slug } : { slug, nombre });

    it("el primer cambio deja el vigente como única dirección anterior", async () => {
      const negocio = await negocioNuevo();
      const nuevo = slugLibre("primero");

      const respuesta = await cambiarSlug(negocio, nuevo);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.slug).toBe(nuevo);
      expect(respuesta.body.direccionesAnteriores).toEqual([negocio.slug]);
    });

    it("el mismo slug vigente con direcciones existentes responde 200 sin cambios", async () => {
      const negocio = await negocioNuevo();
      const anteriores = await cargarAnteriores(negocio.id, "mismo", 2);

      const respuesta = await cambiarSlug(negocio, negocio.slug);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.slug).toBe(negocio.slug);
      expect(respuesta.body.direccionesAnteriores).toEqual(anteriores);
    });

    it("volver a una dirección anterior propia la reactiva y el vigente pasa a anterior sin cambiar la cantidad", async () => {
      const negocio = await negocioNuevo();
      const nueva = slugLibre("vuelta");
      await cambiarSlug(negocio, nueva);

      const respuesta = await cambiarSlug(negocio, negocio.slug);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.slug).toBe(negocio.slug);
      expect(respuesta.body.direccionesAnteriores).toEqual([nueva]);
    });

    it("el sexto cambio descarta la dirección más antigua y esta deja de resolver", async () => {
      const negocio = await negocioNuevo();
      const [d1, d2, d3, d4, d5] = await cargarAnteriores(negocio.id, "tope", 5);
      const nuevo = slugLibre("sexto");

      const respuesta = await cambiarSlug(negocio, nuevo);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.direccionesAnteriores).toEqual([d2, d3, d4, d5, negocio.slug]);
      expect(respuesta.body.direccionesAnteriores).not.toContain(d1);
      const descartada = await request(app).get(`/api/v1/negocios/${d1}`);
      expect(descartada.status).toBe(404);
      expect(descartada.body.detail).toBe("Negocio no encontrado.");
    });

    it("la dirección descartada queda libre para otro negocio", async () => {
      const negocio = await negocioNuevo();
      const otro = await negocioNuevo();
      const [d1] = await cargarAnteriores(negocio.id, "libre", 5);
      await cambiarSlug(negocio, slugLibre("destino"));

      const respuesta = await cambiarSlug(otro, d1);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.slug).toBe(d1);
    });

    it("reactivar con el tope lleno conserva cinco direcciones y no descarta ninguna", async () => {
      const negocio = await negocioNuevo();
      const [d1, d2, d3, d4, d5] = await cargarAnteriores(negocio.id, "lleno", 5);

      const respuesta = await cambiarSlug(negocio, d3);

      expect(respuesta.status).toBe(200);
      expect(respuesta.body.slug).toBe(d3);
      expect(respuesta.body.direccionesAnteriores).toEqual([d1, d2, d4, d5, negocio.slug]);
      expect((await request(app).get(`/api/v1/negocios/${d1}`)).status).toBe(200);
    });

    it("solo el nombre no cambia la dirección ni las anteriores", async () => {
      const negocio = await negocioNuevo();
      const anteriores = await cargarAnteriores(negocio.id, "nombre", 2);

      const respuesta = await request(app)
        .patch(RUTA)
        .set(tokenDe(negocio))
        .send({ nombre: "Solo cambia el nombre" });

      expect(respuesta.status).toBe(200);
      expect(respuesta.body).toEqual({
        nombre: "Solo cambia el nombre",
        slug: negocio.slug,
        direccionesAnteriores: anteriores,
        tema: "oscuro",
        suspendido: false,
      });
    });

    it("las direcciones anteriores quedan ordenadas de la más antigua a la más reciente tras varios cambios", async () => {
      const negocio = await negocioNuevo();
      const segundo = slugLibre("orden2");
      const tercero = slugLibre("orden3");
      const cuarto = slugLibre("orden4");
      await cambiarSlug(negocio, segundo);
      await cambiarSlug(negocio, tercero);

      const respuesta = await cambiarSlug(negocio, cuarto);

      expect(respuesta.body.direccionesAnteriores).toEqual([negocio.slug, segundo, tercero]);
    });

    it("pasar a la dirección anterior de un negocio inactivo responde 409", async () => {
      const propio = await negocioNuevo();
      const inactivo = await negocioNuevo();
      await prisma.negocio.update({ where: { id: inactivo.id }, data: { activo: false } });
      const alias = slugLibre("inactivo");
      await direccionAnterior(inactivo.id, alias, new Date());

      const respuesta = await cambiarSlug(propio, alias);

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe(MENSAJE_EN_USO);
    });

    it("una falla a mitad del cambio lo revierte todo y responde el 409 de la operación", async () => {
      const propio = await negocioNuevo();
      const ajeno = await negocioNuevo();
      const [anterior] = await cargarAnteriores(propio.id, "mitad", 1);
      // Estado inconsistente cargado a mano: el slug vigente de `propio` ya es una dirección anterior de otro
      // negocio, así que guardarlo como dirección anterior de `propio` viola la unicidad después de actualizar.
      await direccionAnterior(ajeno.id, propio.slug, new Date());

      const respuesta = await cambiarSlug(propio, slugLibre("destino"), "Nombre que se revierte");

      expect(respuesta.status).toBe(409);
      expect(respuesta.body.detail).toBe(MENSAJE_EN_USO);
      expect(await estadoDe(propio.id)).toMatchObject({
        slug: propio.slug,
        nombre: `Negocio ${propio.slug}`,
      });
      expect(await anterioresDe(propio.id)).toEqual([anterior]);
    });
  });

  describe("acceso y aislamiento (ADM-054, NEG-008)", () => {
    it("sin token responde 401 en las dos rutas", async () => {
      expect((await request(app).get(RUTA)).status).toBe(401);
      expect((await request(app).patch(RUTA).send({ nombre: "Sin sesión" })).status).toBe(401);
    });

    it.each([
      ["JUGADOR", payloadDePrueba("JUGADOR", randomUUID())],
      ["SUPER_ADMIN", { userId: randomUUID(), role: "SUPER_ADMIN" as const }],
    ])("un %s recibe 403 y no cambia nada", async (_rol, payload) => {
      const negocio = await negocioNuevo();
      const token = firmarComo(payload);

      const lectura = await request(app).get(RUTA).set(token);
      const edicion = await request(app).patch(RUTA).set(token).send({ nombre: "Intento ajeno" });

      for (const respuesta of [lectura, edicion]) {
        expect(respuesta.status).toBe(403);
        expect(respuesta.body.detail).toBe(MENSAJE_PROHIBIDO);
      }
      expect((await estadoDe(negocio.id)).nombre).toBe(`Negocio ${negocio.slug}`);
    });

    it("solo cambia el negocio del token aunque el cuerpo, la consulta o la URL nombren a otro", async () => {
      const propio = await negocioNuevo();
      const ajeno = await negocioNuevo();
      const nombreAjeno = (await estadoDe(ajeno.id)).nombre;

      const porCuerpo = await request(app)
        .patch(RUTA)
        .set(tokenDe(propio))
        .send({ nombre: "Por cuerpo", id: ajeno.id, slug: propio.slug, negocio: ajeno.slug });
      const porConsulta = await request(app)
        .patch(`${RUTA}?id=${ajeno.id}&slug=${ajeno.slug}`)
        .set(tokenDe(propio))
        .send({ nombre: "Por consulta" });
      const lectura = await request(app).get(`${RUTA}?id=${ajeno.id}`).set(tokenDe(propio));

      expect(porCuerpo.status).toBe(200);
      expect(porConsulta.status).toBe(200);
      expect(lectura.body.slug).toBe(propio.slug);
      expect((await estadoDe(propio.id)).nombre).toBe("Por consulta");
      expect((await estadoDe(ajeno.id)).nombre).toBe(nombreAjeno);
    });

    it("PATCH /admin/negocio/<id> no existe: 404 y el negocio nombrado queda intacto", async () => {
      const propio = await negocioNuevo();
      const ajeno = await negocioNuevo();
      const antes = await estadoDe(ajeno.id);

      const respuesta = await request(app)
        .patch(`${RUTA}/${ajeno.id}`)
        .set(tokenDe(propio))
        .send({ nombre: "Por la URL" });

      expect(respuesta.status).toBe(404);
      expect(await estadoDe(ajeno.id)).toEqual(antes);
    });
  });
});
