import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock,
  Copy,
  CreditCard,
  RefreshCw,
  XCircle,
} from "lucide-react";
import api from "../api/axios";
import { consultarNegocioPublico } from "../api/negocios";
import { useNegocio } from "../context/useNegocio";
import { mensajeDeError } from "../utils/mensajeDeError";
import { rotuloDeporte } from "../utils/rotuloDeporte";
import {
  TONO_ESTADO_RESERVA,
  clasesAviso,
  clasesInsignia,
} from "../utils/estilosEstado";
import type {
  BookingStatus,
  EstadoNavegacionReserva,
  EstadoSena,
  VistaPublicaReserva,
} from "../types/index";

// El estado de navegación llega como `unknown`: se valida antes de usarlo.
const esEstadoNavegacionReserva = (
  valor: unknown,
): valor is EstadoNavegacionReserva =>
  typeof valor === "object" &&
  valor !== null &&
  "initPoint" in valor &&
  typeof valor.initPoint === "string" &&
  valor.initPoint !== "";

// Cada cuánto se vuelve a consultar mientras la reserva está pendiente: con la pestaña
// visible son 45 consultas cada 15 minutos, frente a un límite de 120 (RES-030).
const INTERVALO_DE_CONSULTA_MS = 20_000;

// Separación mínima entre dos consultas que no son la carga inicial ni la recarga: rige
// para el sondeo, el regreso a la pestaña y los botones "Actualizar estado" y "Reintentar".
// Así cambiar de pestaña o pulsar sin parar no agota el cupo de consultas (RES-030, RES-034).
const SEPARACION_MINIMA_MS = 10_000;

const ETIQUETA_ESPERA = "Esperá unos segundos para volver a consultar";

const ETIQUETAS_ESTADO: Record<BookingStatus, string> = {
  PENDING: "Pendiente de pago",
  CONFIRMED: "Confirmada",
  CANCELLED: "Cancelada",
  COMPLETED: "Jugada",
  EXPIRED: "Vencida",
};

// Textos del monto en línea según lo que se cobra (RES-040): la seña cuando es menor que el
// precio y el pago del turno cuando es igual. Sin monto en línea no hay denominación.
interface DenominacionMonto {
  rotulo: string;
  estados: Record<EstadoSena, string>;
  cuentaRegresiva: string;
  boton: string;
  vencimiento: string;
  devolucion: string;
}

const DENOMINACION_SENA: DenominacionMonto = {
  rotulo: "Seña",
  estados: { PENDING: "Pendiente de pago", PAID: "Pagada", REFUNDED: "Reembolsada" },
  cuentaRegresiva: "Tiempo restante para pagar la seña",
  boton: "Pagar la seña",
  vencimiento: "La reserva venció porque no se pagó la seña a tiempo. El turno quedó libre.",
  devolucion:
    "La devolución de la seña queda a criterio del canchero o dueño y no es automática.",
};

const DENOMINACION_TOTAL: DenominacionMonto = {
  rotulo: "Pago del turno",
  estados: { PENDING: "Pendiente de pago", PAID: "Pagado", REFUNDED: "Reembolsado" },
  cuentaRegresiva: "Tiempo restante para pagar el turno",
  boton: "Pagar el turno",
  vencimiento: "La reserva venció porque no se pagó el turno a tiempo. El turno quedó libre.",
  devolucion:
    "La devolución del pago del turno queda a criterio del canchero o dueño y no es automática.",
};

const denominarMonto = (vista: VistaPublicaReserva): DenominacionMonto | null => {
  if (vista.depositAmount === null) return null;

  return vista.depositAmount < vista.totalPrice ? DENOMINACION_SENA : DENOMINACION_TOTAL;
};

const dosDigitos = (numero: number): string => numero.toString().padStart(2, "0");

// Fecha y hora siempre en UTC: el navegador no debe correr el horario del turno.
const formatearFecha = (iso: string): string => {
  const fecha = new Date(iso);

  return `${dosDigitos(fecha.getUTCDate())}/${dosDigitos(fecha.getUTCMonth() + 1)}/${fecha.getUTCFullYear()}`;
};

const formatearHora = (iso: string): string => {
  const fecha = new Date(iso);

  return `${dosDigitos(fecha.getUTCHours())}:${dosDigitos(fecha.getUTCMinutes())}`;
};

const formatearCuentaRegresiva = (milisegundos: number): string => {
  const segundos = Math.max(0, Math.floor(milisegundos / 1000));

  return `${dosDigitos(Math.floor(segundos / 60))}:${dosDigitos(segundos % 60)}`;
};

const formatearMonto = (monto: number): string =>
  `$${monto.toLocaleString("es-AR")}`;

export const ReservaInvitadoPage: React.FC = () => {
  const { codigo = "" } = useParams<{ codigo: string }>();
  const location = useLocation();
  const estadoNavegacion: unknown = location.state;
  // Solo existe justo después de crear la reserva; al recargar se pierde.
  const initPointInicial = esEstadoNavegacionReserva(estadoNavegacion)
    ? estadoNavegacion.initPoint
    : null;
  const [enlaceCopiado, setEnlaceCopiado] = useState(false);
  const [vista, setVista] = useState<VistaPublicaReserva | null>(null);
  const [cargando, setCargando] = useState(true);
  const [noEncontrada, setNoEncontrada] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [accionEnCurso, setAccionEnCurso] = useState(false);
  // Contador que dispara una nueva consulta desde el efecto de carga.
  const [recarga, setRecarga] = useState(0);
  // Instante de referencia de la cuenta regresiva; lo renueva un intervalo.
  const [ahora, setAhora] = useState<number>(() => Date.now());
  // Momento en que llegó la vista: desde ahí se cuenta el plazo que informa el servidor.
  const [recibidaEn, setRecibidaEn] = useState(0);
  // Momento en que se envió la última consulta. Solo se lee en manejadores, nunca al renderizar.
  const ultimaConsultaRef = useRef(0);
  // Milisegundos que faltan para poder consultar a mano; `null` si no hay espera en curso.
  const [esperaManualMs, setEsperaManualMs] = useState<number | null>(null);

  // Solo se llama con una respuesta ya recibida (después de un `await`).
  const guardarVista = useCallback((datos: VistaPublicaReserva) => {
    const instante = Date.now();

    setVista(datos);
    setRecibidaEn(instante);
    setAhora(instante);
  }, []);

  useEffect(() => {
    let montado = true;

    const consultar = async () => {
      ultimaConsultaRef.current = Date.now();

      try {
        const res = await api.get<VistaPublicaReserva>(
          `/public/bookings/${encodeURIComponent(codigo)}`,
        );

        if (!montado) return;
        guardarVista(res.data);
        setNoEncontrada(false);
        setErrorCarga(null);
      } catch (err: unknown) {
        if (!montado) return;

        if (isAxiosError(err) && err.response?.status === 404) {
          setNoEncontrada(true);
        } else {
          setErrorCarga(
            mensajeDeError(err, "No se pudo consultar la reserva. Intentá de nuevo."),
          );
        }
      } finally {
        if (montado) {
          setCargando(false);
        }
      }
    };

    consultar();

    return () => {
      montado = false;
    };
  }, [codigo, recarga, guardarVista]);

  // La vista trae solo el slug: el nombre para la barra se consulta aparte (NEG-029).
  const { informarNegocioDeLaPantalla } = useNegocio();
  const slugDelNegocio = vista?.negocio.slug;

  useEffect(() => {
    if (slugDelNegocio === undefined) return;
    let vivo = true;

    consultarNegocioPublico(slugDelNegocio)
      .then(({ nombre, slug, tema }) => {
        if (vivo) {
          informarNegocioDeLaPantalla(location.pathname, { nombre, slug, tema });
        }
      })
      .catch((err: unknown) => {
        // Ante un error la barra queda con la marca; la reserva se muestra igual.
        if (!vivo) return;
        const noExiste = isAxiosError(err) && err.response?.status === 404;
        informarNegocioDeLaPantalla(location.pathname, noExiste ? null : "error");
      });

    return () => {
      vivo = false;
    };
  }, [slugDelNegocio, location.pathname, informarNegocioDeLaPantalla]);

  // Las dos puntas de la cuenta salen del mismo reloj local, así un reloj adelantado o
  // atrasado no la altera: `expiresAt` no se compara con la hora del navegador (RES-034).
  const expiraEn =
    vista?.status === "PENDING" && vista.segundosRestantes !== null
      ? recibidaEn + vista.segundosRestantes * 1000
      : null;
  const estaPendiente = vista?.status === "PENDING";

  // Cuenta regresiva: el intervalo renueva `ahora` cada segundo hasta que vence.
  useEffect(() => {
    if (expiraEn === null) return;

    const intervalo = setInterval(() => setAhora(Date.now()), 1000);

    return () => clearInterval(intervalo);
  }, [expiraEn]);

  // Mientras está pendiente se vuelve a consultar, para ver la confirmación del pago.
  // Con la pestaña oculta no se consulta; al volver a verse se consulta solo si pasaron
  // al menos 10 segundos desde la última consulta.
  useEffect(() => {
    if (!estaPendiente) return;

    const consultarSiEstaVisible = () => {
      if (document.visibilityState === "hidden") return;
      if (Date.now() - ultimaConsultaRef.current < SEPARACION_MINIMA_MS) return;

      setRecarga((anterior) => anterior + 1);
    };

    const intervalo = setInterval(consultarSiEstaVisible, INTERVALO_DE_CONSULTA_MS);
    document.addEventListener("visibilitychange", consultarSiEstaVisible);

    return () => {
      clearInterval(intervalo);
      document.removeEventListener("visibilitychange", consultarSiEstaVisible);
    };
  }, [estaPendiente]);

  // Termina la espera de la consulta manual; el temporizador dispara el cambio de estado.
  useEffect(() => {
    if (esperaManualMs === null) return;

    const temporizador = setTimeout(() => setEsperaManualMs(null), esperaManualMs);

    return () => clearTimeout(temporizador);
  }, [esperaManualMs]);

  // Único punto que decide si una consulta pedida por el usuario puede enviarse: dentro de
  // la separación mínima se ignora y se muestra la espera; fuera de ella pide la recarga.
  const solicitarConsultaManual = (): boolean => {
    const transcurrido = Date.now() - ultimaConsultaRef.current;

    if (transcurrido < SEPARACION_MINIMA_MS) {
      setEsperaManualMs(SEPARACION_MINIMA_MS - transcurrido);
      return false;
    }

    setRecarga((anterior) => anterior + 1);
    return true;
  };

  const vencidaEnPantalla = expiraEn !== null && ahora >= expiraEn;
  const estado: BookingStatus | null = vista
    ? vencidaEnPantalla
      ? "EXPIRED"
      : vista.status
    : null;

  const manejarCancelacion = async () => {
    if (!vista) return;

    const denominacionActual = denominarMonto(vista);
    const advertencia =
      vista.refundAtOwnerDiscretion && denominacionActual
        ? `\n\nAtención: ${denominacionActual.devolucion.charAt(0).toLowerCase()}${denominacionActual.devolucion.slice(1)}`
        : "";

    if (!window.confirm(`¿Querés cancelar la reserva?${advertencia}`)) return;

    setAccionEnCurso(true);
    setErrorAccion(null);

    try {
      const res = await api.patch<VistaPublicaReserva>(
        `/public/bookings/${encodeURIComponent(codigo)}/cancel`,
      );

      guardarVista(res.data);
    } catch (err: unknown) {
      setErrorAccion(mensajeDeError(err, "No se pudo cancelar la reserva."));
    } finally {
      setAccionEnCurso(false);
    }
  };

  const manejarCopiarEnlace = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setEnlaceCopiado(true);
    } catch {
      setErrorAccion("No se pudo copiar el enlace. Copialo desde el recuadro.");
    }
  };

  const manejarPago = async () => {
    // Recién creada la reserva ya se tiene el link de pago: no se pide otro.
    if (initPointInicial) {
      window.location.href = initPointInicial;
      return;
    }

    setAccionEnCurso(true);
    setErrorAccion(null);

    try {
      const res = await api.post<{ initPoint: string }>(
        `/public/bookings/${encodeURIComponent(codigo)}/payment`,
      );

      if (res.data.initPoint) {
        window.location.href = res.data.initPoint;
        return;
      }

      setErrorAccion("No se pudo obtener el link de pago de Mercado Pago.");
    } catch (err: unknown) {
      setErrorAccion(mensajeDeError(err, "No se pudo generar el link de pago."));
    }

    setAccionEnCurso(false);
  };

  if (cargando) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center text-texto-suave text-sm">
        Cargando tu reserva...
      </div>
    );
  }

  if (noEncontrada) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className="bg-superficie border border-borde rounded-panel p-8 text-center">
          <AlertCircle className="w-8 h-8 text-texto-tenue mx-auto mb-3" />
          <h1 className="text-xl font-bold text-texto-fuerte mb-2">
            Reserva no encontrada
          </h1>
          <p className="text-sm text-texto-suave mb-6">
            El enlace no corresponde a ninguna reserva. Revisá que esté completo.
          </p>
          <Link
            to="/"
            className="inline-block px-4 py-2 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition"
          >
            Ver turnos disponibles
          </Link>
        </div>
      </div>
    );
  }

  if (!vista || !estado) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12">
        <div className={`p-4 rounded-panel flex items-center gap-2 ${clasesAviso("error")} text-sm`}>
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span>{errorCarga ?? "No se pudo consultar la reserva."}</span>
        </div>
        <button
          onClick={() => {
            if (solicitarConsultaManual()) setCargando(true);
          }}
          disabled={esperaManualMs !== null}
          className="mt-4 px-4 py-2 bg-superficie hover:bg-superficie-alta text-texto border border-borde-fuerte rounded-control text-sm transition disabled:opacity-50"
        >
          {esperaManualMs !== null ? ETIQUETA_ESPERA : "Reintentar"}
        </button>
      </div>
    );
  }

  const denominacion = denominarMonto(vista);
  // Sin monto en línea no hay nada que pagar en la página: ni cuenta regresiva ni botón.
  const esPendienteVigente =
    estado === "PENDING" && !vencidaEnPantalla && denominacion !== null;
  const puedeCancelar =
    !vencidaEnPantalla && (estado === "PENDING" || estado === "CONFIRMED");

  return (
    <div className="max-w-xl mx-auto px-4 py-8">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-texto-fuerte mb-1">Tu reserva</h1>
        <p className="text-texto-suave text-sm">
          {vista.guestFirstName ? `Hola ${vista.guestFirstName}. ` : ""}
          Guardá este enlace: es la única forma de volver a ver tu reserva.
        </p>
      </div>

      <div className="bg-superficie border border-borde rounded-panel p-6 space-y-4">
        <div className="flex justify-between items-start">
          <div className="min-w-0 break-words">
            <h2 className="text-lg font-bold text-texto-fuerte">{vista.court.name}</h2>
            <p className="text-xs text-texto-suave">{rotuloDeporte(vista.court.sport)}</p>
          </div>
          <span
            className={`text-xs font-semibold py-0.5 ${clasesInsignia(TONO_ESTADO_RESERVA[estado])}`}
          >
            {ETIQUETAS_ESTADO[estado]}
          </span>
        </div>

        <div className="flex flex-wrap gap-4 text-sm text-texto py-3 border-y border-borde">
          <span className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-acento-texto" />
            {formatearFecha(vista.startTime)}
          </span>
          <span className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-acento-texto" />
            {formatearHora(vista.startTime)} a {formatearHora(vista.endTime)} hs
          </span>
        </div>

        <dl className="space-y-2 text-sm">
          <div className="flex justify-between">
            <dt className="text-texto-suave">Precio del turno</dt>
            <dd className="text-texto">{formatearMonto(vista.totalPrice)}</dd>
          </div>
          {vista.depositAmount !== null && denominacion && (
            <div className="flex justify-between">
              <dt className="text-texto-suave">{denominacion.rotulo}</dt>
              <dd className="text-texto">
                {formatearMonto(vista.depositAmount)}
                {vista.depositStatus && (
                  <span className="text-texto-suave">
                    {" "}
                    ({denominacion.estados[vista.depositStatus]})
                  </span>
                )}
              </dd>
            </div>
          )}
        </dl>

        {estado === "CONFIRMED" && denominacion === null && (
          <p className="text-sm text-texto">
            El turno se paga en el lugar.
          </p>
        )}

        {esPendienteVigente && initPointInicial && (
          <div className={`rounded-panel p-4 space-y-2 ${clasesAviso("exito")}`}>
            <p className="text-sm font-semibold text-exito">
              Guardá este enlace antes de pagar
            </p>
            <p className="text-xs text-texto">
              Es la única forma de volver a ver o cancelar tu reserva.
            </p>
            <p className="text-xs text-texto font-mono break-all bg-fondo border border-borde rounded-control p-2 select-all">
              {window.location.href}
            </p>
            <button
              onClick={manejarCopiarEnlace}
              className="w-full py-2 bg-superficie hover:bg-superficie-alta text-texto border border-borde-fuerte rounded-control text-xs font-semibold flex items-center justify-center gap-2"
            >
              {enlaceCopiado ? (
                <Check className="w-3 h-3" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
              {enlaceCopiado ? "Enlace copiado" : "Copiar enlace"}
            </button>
          </div>
        )}

        {esPendienteVigente && expiraEn !== null && (
          <div className={`rounded-panel p-3 text-sm flex justify-between items-center ${clasesAviso("aviso")}`}>
            <span>{denominacion.cuentaRegresiva}</span>
            <span className="font-mono font-bold">
              {formatearCuentaRegresiva(expiraEn - ahora)}
            </span>
          </div>
        )}

        {estado === "EXPIRED" && (
          <p className="text-sm text-texto-suave">
            {denominacion?.vencimiento ??
              "La reserva venció porque no se pagó a tiempo. El turno quedó libre."}
          </p>
        )}

        {estado === "CANCELLED" && (
          <div className="space-y-3">
            {vista.refundAtOwnerDiscretion && denominacion && (
              <div className={`p-3 rounded-panel text-xs ${clasesAviso("aviso")}`}>
                {denominacion.devolucion}
              </div>
            )}
            <p className="text-sm text-texto-suave">
              Una reserva cancelada no se puede pagar: para reservar tenés que
              hacer una reserva nueva.
            </p>
          </div>
        )}

        {errorAccion && (
          <div className={`p-3 rounded-panel flex items-center gap-2 ${clasesAviso("error")} text-xs`}>
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorAccion}</span>
          </div>
        )}

        <div className="space-y-3">
          {esPendienteVigente && (
            <button
              onClick={manejarPago}
              disabled={accionEnCurso}
              className="w-full py-3 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control transition text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <CreditCard className="w-4 h-4" />
              {accionEnCurso ? "Generando link..." : denominacion.boton}
            </button>
          )}

          {puedeCancelar && (
            <button
              onClick={manejarCancelacion}
              disabled={accionEnCurso}
              className="w-full py-3 bg-superficie hover:bg-superficie-alta text-texto border border-borde-fuerte font-bold rounded-control transition text-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <XCircle className="w-4 h-4" />
              Cancelar reserva
            </button>
          )}

          {estado === "CANCELLED" && (
            <Link
              to={`/${vista.negocio.slug}`}
              className="w-full py-3 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control transition text-sm flex items-center justify-center"
            >
              Reservar de nuevo
            </Link>
          )}

          <button
            onClick={solicitarConsultaManual}
            disabled={esperaManualMs !== null}
            className="w-full py-2 text-xs text-texto-suave hover:text-texto-fuerte flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className="w-3 h-3" />
            {esperaManualMs !== null ? ETIQUETA_ESPERA : "Actualizar estado"}
          </button>
        </div>
      </div>
    </div>
  );
};
