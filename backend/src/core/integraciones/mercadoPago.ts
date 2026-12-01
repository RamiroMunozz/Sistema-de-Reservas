import {
  MercadoPagoConfig,
  OAuth,
  Payment,
  PaymentRefund,
  Preference,
} from "mercadopago";
import { z } from "zod";
import { ServiceUnavailableError } from "../errors/AppError.js";

/**
 * Único punto de contacto con el SDK de Mercado Pago. No conoce negocios ni la base:
 * las operaciones de cobro reciben el cliente con el token del negocio (PAG-029) y
 * las de OAuth usan las credenciales de la aplicación (PAG-007). Permite simular la
 * integración en las pruebas.
 */

/** Configuración del SDK con el token de un vendedor. Solo la crea `crearCliente`. */
export type ClienteMercadoPago = MercadoPagoConfig;

export type PagoMercadoPago = Awaited<ReturnType<Payment["get"]>>;
export type ReembolsoMercadoPago = Awaited<ReturnType<PaymentRefund["create"]>>;

/** Variables de la aplicación de la plataforma (PAG-007, PAG-008). */
export const VARIABLES_APLICACION_MERCADOPAGO: readonly string[] = [
  "MERCADOPAGO_CLIENT_ID",
  "MERCADOPAGO_CLIENT_SECRET",
  "MERCADOPAGO_WEBHOOK_SECRET",
  "MERCADOPAGO_CLAVE_CIFRADO",
];

export interface TokensMercadoPago {
  accessToken: string;
  refreshToken: string;
  /** `user_id` del vendedor, como texto. */
  mpUserId: string;
  expiraEnSegundos: number | undefined;
}

export interface DatosPreferencia {
  idReserva: string;
  titulo: string;
  descripcion: string;
  monto: number;
  emailPagador?: string;
  urlRetorno: string;
  /** Instante en que el link deja de poder pagarse. Sin valor, no vence. */
  venceEn?: Date;
}

export interface PreferenciaCreada {
  id: string | undefined;
  initPoint: string | undefined;
  sandboxInitPoint: string | undefined;
}

const obtenerVariableRequerida = (nombre: string): string => {
  const valor = process.env[nombre];

  if (!valor) {
    throw new Error(`${nombre} no está definido.`);
  }

  return valor;
};

// Interna: solo las operaciones de este adaptador exigen variables de la aplicación (PAG-007).
const obtenerVariableMercadoPago = (nombre: string): string => {
  const valor = process.env[nombre];

  if (!valor) {
    throw new ServiceUnavailableError(
      "Los pagos con Mercado Pago no están configurados.",
    );
  }

  return valor;
};

/**
 * Estado HTTP con que Mercado Pago rechazó una llamada (los errores del SDK lo traen en
 * `status`), o `undefined` si el error no viene de una respuesta de Mercado Pago. Permite
 * clasificar rechazos sin que el resto del código dependa de las clases de error del SDK.
 */
export const estadoHttpDeMercadoPago = (error: unknown): number | undefined => {
  if (typeof error !== "object" || error === null || !("status" in error)) {
    return undefined;
  }

  return typeof error.status === "number" ? error.status : undefined;
};

/** Lanza el 503 de PAG-007 si falta alguna variable de la aplicación. */
export const verificarAplicacionConfigurada = (): void => {
  VARIABLES_APLICACION_MERCADOPAGO.forEach(obtenerVariableMercadoPago);
};

/**
 * Mensaje de arranque con las variables de la aplicación que faltan (PAG-008), o `undefined` si
 * están todas. Solo mira `VARIABLES_APLICACION_MERCADOPAGO`: no hay credencial global (PAG-029).
 */
export const mensajeDeConfiguracionMercadoPago = (): string | undefined => {
  const faltantes = VARIABLES_APLICACION_MERCADOPAGO.filter(
    (nombre) => !process.env[nombre],
  );

  if (faltantes.length === 0) {
    return undefined;
  }

  return `Mercado Pago no está configurado (faltan: ${faltantes.join(", ")}). Los pagos online responderán 503.`;
};

/** URL a la que Mercado Pago devuelve al dueño; la misma en la autorización y en el canje (NEG-017). */
export const urlCallbackMercadoPago = (): string =>
  `${obtenerVariableRequerida("BACKEND_URL")}/api/v1/mercadopago/callback`;

export const crearCliente = (accessToken: string): ClienteMercadoPago =>
  new MercadoPagoConfig({ accessToken });

export const crearPreferencia = async (
  cliente: ClienteMercadoPago,
  idNegocio: string,
  datos: DatosPreferencia,
): Promise<PreferenciaCreada> => {
  // Sin el secreto el webhook rechazaría la notificación de un pago ya cobrado
  obtenerVariableMercadoPago("MERCADOPAGO_WEBHOOK_SECRET");
  const backendUrl = obtenerVariableRequerida("BACKEND_URL");
  const preferencia = new Preference(cliente);

  // No se envía expiration_date_from: el reloj local puede estar adelantado
  // respecto de Mercado Pago y la preferencia quedaría "disponible desde" el futuro.
  const respuesta = await preferencia.create({
    body: {
      items: [
        {
          id: datos.idReserva,
          title: datos.titulo,
          description: datos.descripcion,
          quantity: 1,
          unit_price: datos.monto,
          currency_id: "ARS",
        },
      ],
      payer: datos.emailPagador ? { email: datos.emailPagador } : undefined,
      back_urls: {
        success: datos.urlRetorno,
        failure: datos.urlRetorno,
        pending: datos.urlRetorno,
      },
      // auto_return exige una back_url https: con http (localhost) da error 400 (PAG-006)
      ...(datos.urlRetorno.startsWith("https://")
        ? { auto_return: "approved" as const }
        : {}),
      // source_news=webhooks evita las notificaciones IPN, que no llevan firma. El negocio solo
      // elige con qué token se consulta el pago; la pertenencia se verifica aparte (PAG-027).
      notification_url: `${backendUrl}/api/v1/payments/webhook?source_news=webhooks&negocio=${idNegocio}`,
      external_reference: datos.idReserva,
      ...(datos.venceEn
        ? { expires: true, expiration_date_to: datos.venceEn.toISOString() }
        : {}),
    },
  });

  return {
    id: respuesta.id,
    initPoint: respuesta.init_point,
    sandboxInitPoint: respuesta.sandbox_init_point,
  };
};

const MARGEN_VENCIMIENTO_MS = 60 * 60 * 1000;

/**
 * Hace que la preferencia expire: fija el vencimiento una hora antes de ahora,
 * para que un reloj local atrasado respecto de Mercado Pago no deje el link
 * vigente. Mercado Pago exige reenviar los ítems en la actualización, por eso
 * se lee la preferencia antes.
 */
export const expirarPreferencia = async (
  cliente: ClienteMercadoPago,
  idPreferencia: string,
): Promise<void> => {
  const preferencia = new Preference(cliente);
  const actual = await preferencia.get({ preferenceId: idPreferencia });

  await preferencia.update({
    id: idPreferencia,
    updatePreferenceRequest: {
      items: actual.items ?? [],
      expires: true,
      expiration_date_to: new Date(
        Date.now() - MARGEN_VENCIMIENTO_MS,
      ).toISOString(),
    },
  });
};

export const obtenerPago = async (
  cliente: ClienteMercadoPago,
  idPago: string,
): Promise<PagoMercadoPago> => new Payment(cliente).get({ id: idPago });

/**
 * Reembolso total del pago: sin `body.amount`, Mercado Pago devuelve el saldo
 * completo. La clave de idempotencia evita reembolsar dos veces ante un reintento.
 */
export const reembolsarPago = async (
  cliente: ClienteMercadoPago,
  idPagoMp: string,
  claveIdempotencia: string,
): Promise<ReembolsoMercadoPago> =>
  new PaymentRefund(cliente).create({
    payment_id: idPagoMp,
    requestOptions: { idempotencyKey: claveIdempotencia },
  });

// ------------------------------------
// OAuth (NEG-015, NEG-017, NEG-021)
// ------------------------------------

// Credenciales de la aplicación: el SDK las envía en el cuerpo y usa el secreto como portador.
const credencialesDeLaAplicacion = () => ({
  clientId: obtenerVariableMercadoPago("MERCADOPAGO_CLIENT_ID"),
  clientSecret: obtenerVariableMercadoPago("MERCADOPAGO_CLIENT_SECRET"),
});

const crearOAuth = (clientSecret: string): OAuth =>
  new OAuth(new MercadoPagoConfig({ accessToken: clientSecret }));

const respuestaOAuthSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  user_id: z.union([z.number().int().positive(), z.string().regex(/^\d{1,30}$/)]),
  expires_in: z.number().positive().optional(),
});

/** Valida la respuesta del endpoint de tokens; un error nunca incluye el cuerpo recibido. */
const leerTokens = (respuesta: unknown): TokensMercadoPago => {
  const resultado = respuestaOAuthSchema.safeParse(respuesta);

  if (!resultado.success) {
    throw new Error("Mercado Pago devolvió una respuesta de autorización incompleta.");
  }

  const { access_token, refresh_token, user_id, expires_in } = resultado.data;

  return {
    accessToken: access_token,
    refreshToken: refresh_token,
    mpUserId: String(user_id),
    expiraEnSegundos: expires_in,
  };
};

export const armarUrlAutorizacion = (state: string): string => {
  const { clientId, clientSecret } = credencialesDeLaAplicacion();

  return crearOAuth(clientSecret).getAuthorizationURL({
    options: {
      client_id: clientId,
      state,
      redirect_uri: urlCallbackMercadoPago(),
    },
  });
};

// Sin reintentos del SDK. Renovación: si el primer intento renovó pero la respuesta se perdió, el
// reintento usaría un refresh token ya rotado y la conexión quedaría revocada sin necesidad (design,
// decisión 5). Canje: el `code` es de un solo uso y un reintento tras un 5xx lo gastaría.
const OPCIONES_SIN_REINTENTOS = { maxRetries: 0, timeout: 8000 } as const;

export const canjearCodigo = async (code: string): Promise<TokensMercadoPago> => {
  const { clientId, clientSecret } = credencialesDeLaAplicacion();

  const respuesta = await crearOAuth(clientSecret).create({
    body: {
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: urlCallbackMercadoPago(),
    },
    requestOptions: OPCIONES_SIN_REINTENTOS,
  });

  return leerTokens(respuesta);
};

export const renovarTokens = async (refreshToken: string): Promise<TokensMercadoPago> => {
  const { clientId, clientSecret } = credencialesDeLaAplicacion();

  const respuesta = await crearOAuth(clientSecret).refresh({
    body: {
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    },
    requestOptions: OPCIONES_SIN_REINTENTOS,
  });

  return leerTokens(respuesta);
};
