import { describe, expect, it } from "vitest";
import { prisma } from "../src/core/config/prisma.js";

// Observa la base ya sembrada (NEG-012); solo lee. NUNCA importar `prisma/seed.ts` desde aquí:
// su `main()` corre al importarse y borra todas las tablas. La base descartable y la CI se
// siembran con `prisma db seed` antes de la corrida. Las aserciones son de identidad y de relación,
// nunca de totales, porque otras pruebas pueden agregar datos al negocio `principal`.
const URL_BASE_DE_PRUEBA = process.env.DATABASE_URL_PRUEBA;

const MENSAJE_SIN_SEMILLA =
  "La base no está sembrada: ejecutá `prisma db seed` contra la base descartable antes de la corrida";

describe.skipIf(!URL_BASE_DE_PRUEBA)("Contenido de la semilla (NEG-012)", () => {
  const buscarPrincipal = async () =>
    prisma.negocio.findUnique({ where: { slug: "principal" } });

  it("existe el negocio principal y está activo", async () => {
    const principal = await buscarPrincipal();

    expect(principal, MENSAJE_SIN_SEMILLA).not.toBeNull();
    expect(principal?.activo).toBe(true);
  });

  it("admin@sportsbooking.com es el DUENO del negocio principal", async () => {
    const principal = await buscarPrincipal();
    const dueno = await prisma.user.findUnique({ where: { email: "admin@sportsbooking.com" } });

    expect(principal, MENSAJE_SIN_SEMILLA).not.toBeNull();
    expect(dueno, MENSAJE_SIN_SEMILLA).not.toBeNull();
    expect(dueno?.role).toBe("DUENO");
    expect(dueno?.negocioId).toBe(principal?.id);
  });

  it.each([
    ["jugador@example.com", "JUGADOR"],
    ["plataforma@sportsbooking.com", "SUPER_ADMIN"],
  ])("%s tiene el rol %s y no pertenece a ningún negocio", async (email, rol) => {
    const usuario = await prisma.user.findUnique({ where: { email } });

    expect(usuario, MENSAJE_SIN_SEMILLA).not.toBeNull();
    expect(usuario?.role).toBe(rol);
    expect(usuario?.negocioId).toBeNull();
  });

  it("Complejo Deportivo Central pertenece a principal con tres canchas y horarios de 0 a 6", async () => {
    const principal = await buscarPrincipal();
    const complejo = await prisma.complex.findFirst({
      where: { name: "Complejo Deportivo Central", negocioId: principal?.id },
      include: { courts: { include: { schedules: true } } },
    });

    expect(principal, MENSAJE_SIN_SEMILLA).not.toBeNull();
    expect(complejo, MENSAJE_SIN_SEMILLA).not.toBeNull();
    const canchas = complejo?.courts ?? [];
    expect(canchas.map((cancha) => cancha.name).sort()).toEqual([
      "Cancha 1 - Fútbol 5 Techada",
      "Cancha 2 - Fútbol 7 Descubierta",
      "Cancha 3 - Pádel Panorámica",
    ]);
    for (const cancha of canchas) {
      const dias = cancha.schedules.map((horario) => horario.dayOfWeek).sort();
      expect(dias).toEqual([0, 1, 2, 3, 4, 5, 6]);
    }
  });
});
