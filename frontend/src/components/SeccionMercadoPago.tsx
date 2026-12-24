import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertCircle, CheckCircle, Link2, Unlink, X } from "lucide-react";
import api from "../api/axios";
import type { EstadoConexionMercadoPago } from "../types/index.js";
import { clasesAviso, clasesInsignia } from "../utils/estilosEstado";
import { mensajeDeError } from "../utils/mensajeDeError";

const ADVERTENCIA_RECONECTAR =
  "Al reconectar, los pagos de links creados con la cuenta anterior se ignoran y quedan para revisión manual, y los reembolsos de esos pagos no se podrán hacer con la cuenta nueva. ¿Querés continuar?";

const ADVERTENCIA_DESCONECTAR =
  "Mientras el negocio no tenga Mercado Pago conectado, las reservas de invitado y los pagos online darán error, y los reembolsos pendientes no se podrán hacer hasta que reconectes. ¿Querés desconectar?";

const MENSAJE_ERROR_CONSULTA =
  "No se pudo consultar el estado de Mercado Pago. Intentá de nuevo más tarde.";

// Fecha y hora con métodos UTC nativos (AGENTS.md).
const formatearFechaConexion = (iso: string): string => {
  const fecha = new Date(iso);
  const dos = (n: number): string => String(n).padStart(2, "0");
  return `${dos(fecha.getUTCDate())}/${dos(fecha.getUTCMonth() + 1)}/${fecha.getUTCFullYear()} ${dos(fecha.getUTCHours())}:${dos(fecha.getUTCMinutes())} UTC`;
};

interface Aviso {
  tipo: "success" | "error";
  mensaje: string;
}

interface SeccionMercadoPagoProps {
  /** Avisa al panel que se desconectó, para actualizar el aviso de la política (ADM-024). */
  onDesconectado?: () => void;
}

// Gestión de la conexión de Mercado Pago del negocio (ADM-020 a ADM-022).
export const SeccionMercadoPago: React.FC<SeccionMercadoPagoProps> = ({
  onDesconectado,
}) => {
  const [parametros, setParametros] = useSearchParams();
  const [estado, setEstado] = useState<EstadoConexionMercadoPago | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorConsulta, setErrorConsulta] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [avisoAccion, setAvisoAccion] = useState<Aviso | null>(null);

  useEffect(() => {
    let isMounted = true;

    api
      .get<EstadoConexionMercadoPago>("/negocio/mercadopago")
      .then((res) => {
        if (isMounted) {
          setEstado(res.data);
        }
      })
      .catch((err: unknown) => {
        console.error("Error al consultar Mercado Pago:", err);
        if (isMounted) {
          setErrorConsulta(MENSAJE_ERROR_CONSULTA);
        }
      })
      .finally(() => {
        if (isMounted) {
          setCargando(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const resultado = parametros.get("mercadopago");
  const avisoResultado: Aviso | null =
    resultado === "conectado"
      ? { tipo: "success", mensaje: "Mercado Pago se conectó correctamente." }
      : resultado === "error"
        ? {
            tipo: "error",
            mensaje:
              "No se pudo completar la conexión con Mercado Pago. Intentá de nuevo.",
          }
        : null;

  const cerrarAvisoResultado = () => {
    const siguientes = new URLSearchParams(parametros);
    siguientes.delete("mercadopago");
    setParametros(siguientes, { replace: true });
  };

  // Conectar y reconectar: pide la URL de autorización y navega a Mercado Pago.
  const iniciarConexion = async (reconectar: boolean) => {
    if (reconectar && !window.confirm(ADVERTENCIA_RECONECTAR)) return;

    setOcupado(true);
    setAvisoAccion(null);
    try {
      const res = await api.post<{ urlAutorizacion: string }>(
        "/negocio/mercadopago/conectar",
      );
      window.location.assign(res.data.urlAutorizacion);
    } catch (err: unknown) {
      setAvisoAccion({
        tipo: "error",
        mensaje: mensajeDeError(
          err,
          "No se pudo iniciar la conexión con Mercado Pago.",
        ),
      });
      setOcupado(false);
    }
  };

  const desconectar = async () => {
    if (!window.confirm(ADVERTENCIA_DESCONECTAR)) return;

    setOcupado(true);
    setAvisoAccion(null);
    try {
      const res = await api.delete<EstadoConexionMercadoPago>(
        "/negocio/mercadopago",
      );
      setEstado(res.data);
      onDesconectado?.();
    } catch (err: unknown) {
      setAvisoAccion({
        tipo: "error",
        mensaje: mensajeDeError(
          err,
          "No se pudo desconectar Mercado Pago.",
        ),
      });
    } finally {
      setOcupado(false);
    }
  };

  const claseAviso = (tipo: Aviso["tipo"]): string =>
    clasesAviso(tipo === "success" ? "exito" : "error");

  const botonConectar = (
    <button
      type="button"
      onClick={() => void iniciarConexion(false)}
      disabled={ocupado}
      className="px-4 py-2 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm flex items-center gap-2 transition disabled:opacity-50"
    >
      <Link2 className="w-4 h-4" />
      Conectar con Mercado Pago
    </button>
  );

  return (
    <div className="space-y-4">
      {avisoResultado && (
        <div
          role={avisoResultado.tipo === "success" ? "status" : "alert"}
          className={`p-4 rounded-panel flex items-center gap-3 text-sm ${claseAviso(avisoResultado.tipo)}`}
        >
          {avisoResultado.tipo === "success" ? (
            <CheckCircle className="w-5 h-5 flex-shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
          )}
          <span className="flex-1">{avisoResultado.mensaje}</span>
          <button
            type="button"
            onClick={cerrarAvisoResultado}
            className="flex items-center gap-1 text-xs font-semibold underline"
          >
            <X className="w-3.5 h-3.5" />
            Cerrar
          </button>
        </div>
      )}

      <div className="bg-superficie border border-borde rounded-panel p-6 space-y-4">
        {avisoAccion && (
          <div
            className={`p-3 rounded-panel text-xs ${claseAviso(avisoAccion.tipo)}`}
          >
            {avisoAccion.mensaje}
          </div>
        )}

        {cargando ? (
          <p className="text-texto-suave text-sm">Cargando estado...</p>
        ) : errorConsulta ? (
          <div className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}>
            {errorConsulta}
          </div>
        ) : estado?.estado === "CONECTADA" ? (
          <div className="space-y-4">
            <div className="space-y-1 text-sm">
              <span className={`inline-block text-[10px] py-0.5 font-bold uppercase ${clasesInsignia("exito")}`}>
                Conectado
              </span>
              <p className="text-texto">
                Cuenta de Mercado Pago:{" "}
                <span className="font-semibold text-texto-fuerte">
                  {estado.mpUserId}
                </span>
              </p>
              {estado.conectadoEn && (
                <p className="text-texto-suave text-xs">
                  Conectado el {formatearFechaConexion(estado.conectadoEn)}
                </p>
              )}
            </div>
            <div className="divide-y divide-borde border-t border-borde">
              <div className="flex flex-col items-start gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-texto-suave">
                  Autoriza de nuevo la conexión, con otra cuenta o con la misma.
                </p>
                <button
                  type="button"
                  onClick={() => void iniciarConexion(true)}
                  disabled={ocupado}
                  className="min-h-11 shrink-0 px-4 py-2 bg-superficie hover:bg-superficie-alta text-texto border border-borde-fuerte font-semibold rounded-control text-sm flex items-center gap-2 transition disabled:opacity-50"
                >
                  <Link2 className="w-4 h-4" />
                  Reconectar con Mercado Pago
                </button>
              </div>
              <div className="flex flex-col items-start gap-2 pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-texto-suave">
                  Quita la cuenta del negocio y detiene los pagos en línea.
                </p>
                <button
                  type="button"
                  onClick={() => void desconectar()}
                  disabled={ocupado}
                  className="min-h-11 shrink-0 px-4 py-2 border border-error text-error hover:bg-error/10 font-semibold rounded-control text-sm flex items-center gap-2 transition disabled:opacity-50"
                >
                  <Unlink className="w-4 h-4" />
                  Desconectar
                </button>
              </div>
            </div>
          </div>
        ) : estado?.estado === "REVOCADA" ? (
          <div className="space-y-4">
            <div className={`p-3 rounded-panel text-xs ${clasesAviso("aviso")}`}>
              La conexión con Mercado Pago ya no es válida. Mientras no se
              vuelva a conectar, los pagos online no están disponibles.
            </div>
            {botonConectar}
          </div>
        ) : (
          <div className="space-y-4">
            <span className={`inline-block text-[10px] py-0.5 font-bold uppercase ${clasesInsignia("neutro")}`}>
              No conectado
            </span>
            <p className="text-texto-suave text-sm">
              Conectá la cuenta de Mercado Pago del negocio para cobrar las
              señas online.
            </p>
            {botonConectar}
          </div>
        )}
      </div>
    </div>
  );
};
