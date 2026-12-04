import { describe, expect, it } from "vitest";
import {
  CUPO_RENOVACIONES,
  GRACIA_ROTACION_MS,
  RETENCION_TOKENS_MS,
  VENTANA_CUPO_MS,
  VIGENCIA_SESION_MS,
  decidirRotacion,
  inicioVentanaCupo,
  limiteAnulacionRespuestaPerdida,
  limitePurga,
  superaCupo,
  type EntradaRotacion,
} from "../src/modules/auth/reglaRotacion.js";

const AHORA = new Date("2026-12-03T12:00:00.000Z");

const hace = (milisegundos: number): Date => new Date(AHORA.getTime() - milisegundos);
const dentroDe = (milisegundos: number): Date => new Date(AHORA.getTime() + milisegundos);

const CINCO_MINUTOS = 5 * 60_000;

interface Cambios {
  sesion?: Partial<EntradaRotacion["sesion"]>;
  token?: Partial<EntradaRotacion["token"]>;
  hayHijoUsado?: boolean;
}

// Punto de partida: sesión vigente y token sin usar.
const entrada = ({ sesion, token, hayHijoUsado = false }: Cambios = {}): EntradaRotacion => ({
  ahora: AHORA,
  sesion: { venceEn: dentroDe(VIGENCIA_SESION_MS), revocadaEn: null, ...sesion },
  token: { usadoEn: null, invalidadoEn: null, ...token },
  hayHijoUsado,
});

describe("Constantes de la sesión", () => {
  it("la gracia es de 60 segundos y la vigencia de 30 días (AUT-018, AUT-021)", () => {
    expect(GRACIA_ROTACION_MS).toBe(60_000);
    expect(VIGENCIA_SESION_MS).toBe(2_592_000_000);
  });
});

describe("limiteAnulacionRespuestaPerdida", () => {
  it("el límite para anular reemplazos es 60 segundos antes de ahora (AUT-019)", () => {
    expect(limiteAnulacionRespuestaPerdida(AHORA)).toEqual(new Date("2026-12-03T11:59:00.000Z"));
  });
});

describe("cupo de renovaciones por sesión (AUT-028)", () => {
  it("admite 30 renovaciones cada 15 minutos", () => {
    expect(CUPO_RENOVACIONES).toBe(30);
    expect(VENTANA_CUPO_MS).toBe(900_000);
  });

  it("la ventana empieza 15 minutos antes de ahora", () => {
    expect(inicioVentanaCupo(AHORA)).toEqual(new Date("2026-12-03T11:45:00.000Z"));
  });

  it.each([
    [0, false],
    [29, false],
    [30, true],
    [31, true],
  ])("con %i renovaciones en la ventana, el cupo superado es %s", (renovaciones, superado) => {
    expect(superaCupo(renovaciones)).toBe(superado);
  });
});

describe("purga de tokens de refresco (AUT-029)", () => {
  it("conserva los tokens durante 30 días", () => {
    expect(RETENCION_TOKENS_MS).toBe(2_592_000_000);
  });

  it("el límite de la purga es 30 días antes de ahora", () => {
    expect(limitePurga(AHORA)).toEqual(new Date("2026-11-03T12:00:00.000Z"));
  });
});

describe("decidirRotacion", () => {
  it("emite normalmente ante un token sin usar de una sesión vigente (AUT-018)", () => {
    expect(decidirRotacion(entrada())).toEqual({ tipo: "emitir", motivo: "normal" });
  });

  describe("sesión revocada o vencida", () => {
    it("rechaza cualquier token de una sesión revocada, aunque esté dentro de la gracia (AUT-020)", () => {
      const decision = decidirRotacion(
        entrada({ sesion: { revocadaEn: hace(1000) }, token: { usadoEn: hace(1000) } }),
      );

      expect(decision).toEqual({ tipo: "rechazar" });
    });

    it("la revocación gana al token invalidado: no se vuelve a revocar (AUT-020)", () => {
      const decision = decidirRotacion(
        entrada({ sesion: { revocadaEn: hace(1000) }, token: { invalidadoEn: hace(1000) } }),
      );

      expect(decision).toEqual({ tipo: "rechazar" });
    });

    it("rechaza justo en el instante de vencimiento (AUT-021)", () => {
      expect(decidirRotacion(entrada({ sesion: { venceEn: AHORA } }))).toEqual({
        tipo: "rechazar",
      });
    });

    it("rechaza una sesión vencida hace tiempo (AUT-021)", () => {
      expect(decidirRotacion(entrada({ sesion: { venceEn: hace(1) } }))).toEqual({
        tipo: "rechazar",
      });
    });

    it("acepta un milisegundo antes del vencimiento (AUT-021)", () => {
      expect(decidirRotacion(entrada({ sesion: { venceEn: dentroDe(1) } }))).toEqual({
        tipo: "emitir",
        motivo: "normal",
      });
    });
  });

  describe("token invalidado", () => {
    it("revoca la sesión aunque el token nunca se haya usado (AUT-020)", () => {
      expect(decidirRotacion(entrada({ token: { invalidadoEn: hace(1000) } }))).toEqual({
        tipo: "revocar",
      });
    });

    it("revoca la sesión aunque se haya usado hace menos de 60 segundos (AUT-020)", () => {
      const decision = decidirRotacion(
        entrada({ token: { invalidadoEn: hace(1000), usadoEn: hace(30_000) } }),
      );

      expect(decision).toEqual({ tipo: "revocar" });
    });
  });

  describe("gracia de 60 segundos", () => {
    it("emite otro reemplazo a los 30 segundos del primer uso (AUT-018)", () => {
      expect(decidirRotacion(entrada({ token: { usadoEn: hace(30_000) } }))).toEqual({
        tipo: "emitir",
        motivo: "gracia",
      });
    });

    it("a los 60 segundos exactos sigue dentro de la gracia (AUT-018)", () => {
      expect(decidirRotacion(entrada({ token: { usadoEn: hace(GRACIA_ROTACION_MS) } }))).toEqual({
        tipo: "emitir",
        motivo: "gracia",
      });
    });

    it("acepta dentro de la gracia aunque un hijo ya se haya usado (AUT-018)", () => {
      const decision = decidirRotacion(
        entrada({ token: { usadoEn: hace(30_000) }, hayHijoUsado: true }),
      );

      expect(decision).toEqual({ tipo: "emitir", motivo: "gracia" });
    });

    it("a los 60 segundos y 1 milisegundo ya no hay gracia: con un hijo usado revoca (AUT-020)", () => {
      const decision = decidirRotacion(
        entrada({ token: { usadoEn: hace(GRACIA_ROTACION_MS + 1) }, hayHijoUsado: true }),
      );

      expect(decision).toEqual({ tipo: "revocar" });
    });
  });

  describe("fuera de la gracia", () => {
    it("trata como respuesta perdida un token usado cuyos hijos nunca se usaron (AUT-019)", () => {
      expect(decidirRotacion(entrada({ token: { usadoEn: hace(CINCO_MINUTOS) } }))).toEqual({
        tipo: "emitir",
        motivo: "respuesta_perdida",
      });
    });

    it("revoca la sesión ante el reúso de un token cuyo reemplazo ya se usó (AUT-020)", () => {
      const decision = decidirRotacion(
        entrada({ token: { usadoEn: hace(CINCO_MINUTOS) }, hayHijoUsado: true }),
      );

      expect(decision).toEqual({ tipo: "revocar" });
    });
  });
});
