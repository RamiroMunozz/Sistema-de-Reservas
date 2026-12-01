import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cifrarToken,
  descifrarToken,
  leerClaveDeCifrado,
  validarClaveDeCifrado,
  type ContextoCifrado,
} from "../src/core/config/cifrado.js";
import { ServiceUnavailableError } from "../src/core/errors/AppError.js";

const CLAVE_DE_PRUEBA = randomBytes(32).toString("base64");
const TOKEN_DE_PRUEBA = "APP_USR-1234567890-token-de-acceso-de-prueba";
const ID_NEGOCIO_A = "11111111-1111-4111-8111-111111111111";
const ID_NEGOCIO_B = "22222222-2222-4222-8222-222222222222";

const contextoAccess: ContextoCifrado = { idNegocio: ID_NEGOCIO_A, campo: "access" };
const contextoRefresh: ContextoCifrado = { idNegocio: ID_NEGOCIO_A, campo: "refresh" };

describe("Cifrado de tokens de Mercado Pago (NEG-014)", () => {
  beforeEach(() => {
    vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", CLAVE_DE_PRUEBA);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("cifrarToken y descifrarToken", () => {
    it("recupera el token original después de cifrarlo", () => {
      const cifrado = cifrarToken(TOKEN_DE_PRUEBA, contextoAccess);

      expect(descifrarToken(cifrado, contextoAccess)).toBe(TOKEN_DE_PRUEBA);
    });

    it("recupera tokens distintos con su propio contexto", () => {
      const cifradoAccess = cifrarToken("token-uno", contextoAccess);
      const cifradoRefresh = cifrarToken("token-dos", contextoRefresh);

      expect(descifrarToken(cifradoAccess, contextoAccess)).toBe("token-uno");
      expect(descifrarToken(cifradoRefresh, contextoRefresh)).toBe("token-dos");
    });

    it("usa el formato v1.<iv>.<etiqueta>.<cifrado> en base64url", () => {
      const cifrado = cifrarToken(TOKEN_DE_PRUEBA, contextoAccess);
      const partes = cifrado.split(".");

      expect(partes).toHaveLength(4);
      expect(partes[0]).toBe("v1");
      expect(Buffer.from(partes[1] ?? "", "base64url")).toHaveLength(12);
      expect(Buffer.from(partes[2] ?? "", "base64url")).toHaveLength(16);
      expect(partes[3]).toMatch(/^[A-Za-z0-9_-]+$/);
    });

    it("genera un valor distinto en dos cifrados del mismo token (IV distinto)", () => {
      const primero = cifrarToken(TOKEN_DE_PRUEBA, contextoAccess);
      const segundo = cifrarToken(TOKEN_DE_PRUEBA, contextoAccess);

      expect(primero).not.toBe(segundo);
      expect(primero.split(".")[1]).not.toBe(segundo.split(".")[1]);
      expect(descifrarToken(primero, contextoAccess)).toBe(TOKEN_DE_PRUEBA);
      expect(descifrarToken(segundo, contextoAccess)).toBe(TOKEN_DE_PRUEBA);
    });

    it("no deja el token en claro dentro del valor cifrado", () => {
      const cifrado = cifrarToken(TOKEN_DE_PRUEBA, contextoAccess);

      expect(cifrado).not.toContain(TOKEN_DE_PRUEBA);
      expect(cifrado.split(".")[3]).not.toContain(
        Buffer.from(TOKEN_DE_PRUEBA).toString("base64url"),
      );
    });
  });

  describe("rechazos al descifrar", () => {
    it("lanza si la etiqueta fue alterada", () => {
      const [version, iv, etiqueta, texto] = cifrarToken(
        TOKEN_DE_PRUEBA,
        contextoAccess,
      ).split(".") as [string, string, string, string];
      const bytes = Buffer.from(etiqueta, "base64url");
      bytes[0] = (bytes[0] ?? 0) ^ 0xff;
      const alterado = [version, iv, bytes.toString("base64url"), texto].join(".");

      expect(() => descifrarToken(alterado, contextoAccess)).toThrow();
    });

    it("lanza si el texto cifrado fue alterado", () => {
      const [version, iv, etiqueta, texto] = cifrarToken(
        TOKEN_DE_PRUEBA,
        contextoAccess,
      ).split(".") as [string, string, string, string];
      const bytes = Buffer.from(texto, "base64url");
      bytes[0] = (bytes[0] ?? 0) ^ 0xff;
      const alterado = [version, iv, etiqueta, bytes.toString("base64url")].join(".");

      expect(() => descifrarToken(alterado, contextoAccess)).toThrow();
    });

    it("lanza si el token se copió a la fila de otro negocio (AAD distinto)", () => {
      const cifrado = cifrarToken(TOKEN_DE_PRUEBA, contextoAccess);

      expect(() =>
        descifrarToken(cifrado, { idNegocio: ID_NEGOCIO_B, campo: "access" }),
      ).toThrow();
    });

    it("lanza si el access token se puso en el campo del refresh token", () => {
      const cifrado = cifrarToken(TOKEN_DE_PRUEBA, contextoAccess);

      expect(() => descifrarToken(cifrado, contextoRefresh)).toThrow();
    });

    it("lanza con una versión desconocida", () => {
      const partes = cifrarToken(TOKEN_DE_PRUEBA, contextoAccess).split(".");
      partes[0] = "v2";

      expect(() => descifrarToken(partes.join("."), contextoAccess)).toThrow();
    });

    it.each([
      ["vacío", ""],
      ["sin partes", "v1"],
      ["con partes faltantes", "v1.abc.def"],
      ["con partes de más", "v1.a.b.c.d"],
      ["con un IV de longitud inválida", "v1.AAAA.AAAAAAAAAAAAAAAAAAAAAA.AAAA"],
    ])("lanza con un formato roto (%s)", (_nombre, valor) => {
      expect(() => descifrarToken(valor, contextoAccess)).toThrow();
    });

    it("lanza si se descifra con otra clave", () => {
      const cifrado = cifrarToken(TOKEN_DE_PRUEBA, contextoAccess);
      vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", randomBytes(32).toString("base64"));

      expect(() => descifrarToken(cifrado, contextoAccess)).toThrow();
    });

    it("el mensaje del error no contiene el texto cifrado ni el token en claro", () => {
      const cifrado = cifrarToken(TOKEN_DE_PRUEBA, contextoAccess);
      const otroNegocio: ContextoCifrado = { idNegocio: ID_NEGOCIO_B, campo: "access" };
      const partes = cifrado.split(".");
      const casos = [
        () => descifrarToken(cifrado, otroNegocio),
        () => descifrarToken(`v9.${partes.slice(1).join(".")}`, contextoAccess),
        () => descifrarToken(`${partes[0]}.${partes[1]}`, contextoAccess),
      ];

      for (const caso of casos) {
        let mensaje = "";
        try {
          caso();
        } catch (error) {
          mensaje = error instanceof Error ? error.message : String(error);
        }

        expect(mensaje.length).toBeGreaterThan(0);
        expect(mensaje).not.toContain(TOKEN_DE_PRUEBA);
        for (const parte of partes.slice(1)) {
          expect(mensaje).not.toContain(parte);
        }
        expect(mensaje).not.toContain(cifrado);
      }
    });
  });

  describe("validarClaveDeCifrado", () => {
    it("acepta una clave base64 de 32 bytes", () => {
      expect(() => validarClaveDeCifrado(CLAVE_DE_PRUEBA)).not.toThrow();
      expect(() =>
        validarClaveDeCifrado(randomBytes(32).toString("base64")),
      ).not.toThrow();
    });

    it("no lanza si la variable no está definida", () => {
      expect(() => validarClaveDeCifrado(undefined)).not.toThrow();
    });

    it.each([
      ["más corta que 32 bytes", randomBytes(16).toString("base64")],
      ["más larga que 32 bytes", randomBytes(33).toString("base64")],
      ["con caracteres inválidos", `${"!".repeat(43)}=`],
      ["con base64url en lugar de base64", `${"-".repeat(43)}=`],
      ["sin el signo igual final", CLAVE_DE_PRUEBA.slice(0, 43)],
      ["vacía", ""],
    ])("rechaza una clave %s", (_nombre, clave) => {
      expect(() => validarClaveDeCifrado(clave)).toThrow();
    });

    it("el mensaje del error no incluye la clave", () => {
      const clave = randomBytes(16).toString("base64");
      let mensaje = "";
      try {
        validarClaveDeCifrado(clave);
      } catch (error) {
        mensaje = error instanceof Error ? error.message : String(error);
      }

      expect(mensaje).toContain("MERCADOPAGO_CLAVE_CIFRADO");
      expect(mensaje).not.toContain(clave);
    });
  });

  describe("leerClaveDeCifrado", () => {
    it("devuelve la clave de 32 bytes decodificada", () => {
      const clave = leerClaveDeCifrado();

      expect(clave).toHaveLength(32);
      expect(clave.toString("base64")).toBe(CLAVE_DE_PRUEBA);
    });

    it("lanza ServiceUnavailableError (PAG-007) si la clave falta", () => {
      vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", "");

      expect(() => leerClaveDeCifrado()).toThrow(ServiceUnavailableError);
    });

    it("lanza si la clave definida es inválida", () => {
      vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", randomBytes(16).toString("base64"));

      expect(() => leerClaveDeCifrado()).toThrow();
    });

    it("cifrar sin clave lanza ServiceUnavailableError", () => {
      vi.stubEnv("MERCADOPAGO_CLAVE_CIFRADO", "");

      expect(() => cifrarToken(TOKEN_DE_PRUEBA, contextoAccess)).toThrow(
        ServiceUnavailableError,
      );
    });
  });
});
