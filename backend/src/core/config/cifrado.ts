import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { ServiceUnavailableError } from "../errors/AppError.js";

// Cifrado de los tokens de Mercado Pago de cada negocio (decisión 4 del diseño):
// AES-256-GCM con un IV nuevo por cifrado y datos asociados (AAD) que atan el
// token a su negocio y a su campo. Formato guardado: v1.<iv>.<etiqueta>.<cifrado>.

export type CampoToken = "access" | "refresh";

export interface ContextoCifrado {
  idNegocio: string;
  campo: CampoToken;
}

const NOMBRE_VARIABLE_CLAVE = "MERCADOPAGO_CLAVE_CIFRADO";
const VERSION_CLAVE = "v1";
const ALGORITMO = "aes-256-gcm";
const LONGITUD_CLAVE = 32;
const LONGITUD_IV = 12;
const LONGITUD_ETIQUETA = 16;
const PARTES_DEL_FORMATO = 4;
// 32 bytes en base64 estándar son 43 caracteres más un "=" final. Buffer.from(..., "base64")
// tolera entradas mal formadas, por eso se valida también el formato.
const FORMATO_CLAVE = /^[A-Za-z0-9+/]{43}=$/;

const MENSAJE_CLAVE_INVALIDA = `${NOMBRE_VARIABLE_CLAVE} debe ser una clave de 32 bytes codificada en base64.`;
const MENSAJE_TEXTO_INVALIDO = "El token cifrado no se puede descifrar.";

const decodificarClave = (valor: string): Buffer => {
  if (!FORMATO_CLAVE.test(valor)) {
    throw new Error(MENSAJE_CLAVE_INVALIDA);
  }

  const clave = Buffer.from(valor, "base64");
  if (clave.length !== LONGITUD_CLAVE) {
    throw new Error(MENSAJE_CLAVE_INVALIDA);
  }

  return clave;
};

/** Lanza Error si la variable está definida y no es una clave base64 de 32 bytes. */
export const validarClaveDeCifrado = (valor: string | undefined): void => {
  if (valor === undefined) {
    return;
  }

  decodificarClave(valor);
};

/** Devuelve la clave o lanza ServiceUnavailableError (PAG-007) si falta. */
export const leerClaveDeCifrado = (): Buffer => {
  const valor = process.env[NOMBRE_VARIABLE_CLAVE];

  if (!valor) {
    throw new ServiceUnavailableError(
      "Los pagos con Mercado Pago no están configurados.",
    );
  }

  return decodificarClave(valor);
};

const armarAad = ({ idNegocio, campo }: ContextoCifrado): Buffer =>
  Buffer.from(`mercadopago:${idNegocio}:${campo}`, "utf8");

/** "v1.<iv>.<etiqueta>.<cifrado>" en base64url; IV nuevo en cada llamada. */
export const cifrarToken = (
  texto: string,
  contexto: ContextoCifrado,
): string => {
  const clave = leerClaveDeCifrado();
  const iv = randomBytes(LONGITUD_IV);
  const cifrador = createCipheriv(ALGORITMO, clave, iv, {
    authTagLength: LONGITUD_ETIQUETA,
  });
  cifrador.setAAD(armarAad(contexto));
  const cifrado = Buffer.concat([cifrador.update(texto, "utf8"), cifrador.final()]);

  return [
    VERSION_CLAVE,
    iv.toString("base64url"),
    cifrador.getAuthTag().toString("base64url"),
    cifrado.toString("base64url"),
  ].join(".");
};

/** Lanza Error sin datos del token si la versión, el formato, la etiqueta o el AAD no coinciden. */
export const descifrarToken = (
  cifrado: string,
  contexto: ContextoCifrado,
): string => {
  const partes = cifrado.split(".");
  if (partes.length !== PARTES_DEL_FORMATO || partes[0] !== VERSION_CLAVE) {
    throw new Error(MENSAJE_TEXTO_INVALIDO);
  }

  const [, ivBase64, etiquetaBase64, textoBase64] = partes as [
    string,
    string,
    string,
    string,
  ];
  const iv = Buffer.from(ivBase64, "base64url");
  const etiqueta = Buffer.from(etiquetaBase64, "base64url");
  if (iv.length !== LONGITUD_IV || etiqueta.length !== LONGITUD_ETIQUETA) {
    throw new Error(MENSAJE_TEXTO_INVALIDO);
  }

  const clave = leerClaveDeCifrado();

  try {
    const descifrador = createDecipheriv(ALGORITMO, clave, iv, {
      authTagLength: LONGITUD_ETIQUETA,
    });
    descifrador.setAAD(armarAad(contexto));
    descifrador.setAuthTag(etiqueta);

    return Buffer.concat([
      descifrador.update(Buffer.from(textoBase64, "base64url")),
      descifrador.final(),
    ]).toString("utf8");
  } catch {
    // El mensaje original de node:crypto no se propaga: no debe filtrar datos del token.
    throw new Error(MENSAJE_TEXTO_INVALIDO);
  }
};
