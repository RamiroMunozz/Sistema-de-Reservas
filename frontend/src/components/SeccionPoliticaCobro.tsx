import React, { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import api from "../api/axios";
import type {
  ComplejoAdmin,
  EstadoConexionMercadoPago,
  PoliticaCobro,
} from "../types/index.js";
import { clasesAviso, clasesInsignia } from "../utils/estilosEstado";
import { mensajeDeError } from "../utils/mensajeDeError";
import { PieDeFormulario } from "./PieDeFormulario";
import { PorcentajeSena } from "./PorcentajeSena";

// Respuesta de GET y PATCH /admin/politica-cobro (ADM-023).
interface RespuestaPoliticaCobro {
  politicaCobro: PoliticaCobro;
}

interface OpcionPolitica {
  valor: PoliticaCobro;
  titulo: string;
  descripcion: string;
}

const OPCIONES: OpcionPolitica[] = [
  {
    valor: "TOTAL_ONLINE",
    titulo: "Total en línea",
    descripcion: "Se paga el total del turno por Mercado Pago al reservar.",
  },
  {
    valor: "SENA",
    titulo: "Seña en línea",
    descripcion:
      "Se paga una seña por Mercado Pago al reservar y el resto en el complejo. El porcentaje se ajusta en esta misma sección.",
  },
  {
    valor: "EN_EL_LUGAR",
    titulo: "Pago en el lugar",
    descripcion: "No se paga nada en línea: el turno se cobra en el complejo.",
  },
];

const esEnLinea = (politica: PoliticaCobro): boolean =>
  politica === "TOTAL_ONLINE" || politica === "SENA";

interface TarjetaPoliticaCobroProps {
  /** Cambia cuando la conexión de Mercado Pago cambia en otra sección: se vuelve a consultar. */
  versionConexion: number;
}

// Política de cobro del negocio, con aviso si es en línea sin Mercado Pago (ADM-024).
const TarjetaPoliticaCobro: React.FC<TarjetaPoliticaCobroProps> = ({
  versionConexion,
}) => {
  const [politica, setPolitica] = useState<PoliticaCobro | null>(null);
  const [seleccion, setSeleccion] = useState<PoliticaCobro | null>(null);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);
  const [guardado, setGuardado] = useState(false);
  const [conexion, setConexion] = useState<EstadoConexionMercadoPago | null>(
    null,
  );
  const [errorConexion, setErrorConexion] = useState(false);

  useEffect(() => {
    let isMounted = true;

    api
      .get<RespuestaPoliticaCobro>("/admin/politica-cobro")
      .then((res) => {
        if (isMounted) {
          setPolitica(res.data.politicaCobro);
          setSeleccion(res.data.politicaCobro);
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setErrorCarga(
            mensajeDeError(err, "No se pudo cargar la política de cobro."),
          );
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

  // Misma consulta que la sección Mercado Pago (NEG-018); la ruta de la política no la incluye (D15).
  useEffect(() => {
    let isMounted = true;

    api
      .get<EstadoConexionMercadoPago>("/negocio/mercadopago")
      .then((res) => {
        if (isMounted) {
          setConexion(res.data);
          setErrorConexion(false);
        }
      })
      .catch((err: unknown) => {
        console.error("Error al consultar Mercado Pago:", err);
        if (isMounted) {
          setErrorConexion(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [versionConexion]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (seleccion === null || seleccion === politica) return;

    setGuardando(true);
    setErrorGuardado(null);
    setGuardado(false);
    try {
      const res = await api.patch<RespuestaPoliticaCobro>(
        "/admin/politica-cobro",
        { politicaCobro: seleccion },
      );
      setPolitica(res.data.politicaCobro);
      setSeleccion(res.data.politicaCobro);
      setGuardado(true);
    } catch (err: unknown) {
      // Se conserva la política anterior (ADM-024).
      setSeleccion(politica);
      setErrorGuardado(
        mensajeDeError(err, "No se pudo guardar la política de cobro."),
      );
    } finally {
      setGuardando(false);
    }
  };

  const elegir = (valor: PoliticaCobro) => {
    setSeleccion(valor);
    setGuardado(false);
  };

  const descartar = () => {
    setSeleccion(politica);
    setErrorGuardado(null);
  };

  const politicaEnLinea = politica !== null && esEnLinea(politica);
  // El aviso no bloquea el cambio: solo informa (ADM-024). Si la última consulta falló, el dato
  // anterior ya no vale y solo se informa que no se pudo verificar.
  const sinMercadoPago =
    politicaEnLinea && !errorConexion && conexion !== null && !conexion.conectado;
  const conexionDesconocida = politicaEnLinea && errorConexion;

  return (
    <div className="space-y-4">
      {sinMercadoPago && (
        <div className={`p-3 rounded-panel flex items-start gap-2 text-xs ${clasesAviso("aviso")}`}>
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          <span>
            El negocio no tiene Mercado Pago conectado: las reservas públicas se
            rechazan hasta conectar Mercado Pago o elegir pago en el lugar.
          </span>
        </div>
      )}

      {conexionDesconocida && (
        <div className={`p-3 rounded-panel text-xs ${clasesAviso("neutro")}`}>
          No se pudo verificar la conexión de Mercado Pago.
        </div>
      )}

      <div className="bg-superficie border border-borde rounded-panel p-6 space-y-4">
        <p className="text-texto-suave text-xs">
          Define cómo se pagan las reservas públicas nuevas. Las reservas ya
          hechas no cambian.
        </p>

        {errorGuardado !== null && (
          <div role="alert" className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}>
            {errorGuardado}
          </div>
        )}

        {cargando ? (
          <p className="text-texto-suave text-sm">Cargando política...</p>
        ) : errorCarga ? (
          <div role="alert" className={`p-3 rounded-panel text-xs ${clasesAviso("error")}`}>
            {errorCarga}
          </div>
        ) : (
          <form onSubmit={guardar} className="space-y-3">
            <div className="space-y-2">
              {OPCIONES.map((opcion) => (
                <label
                  key={opcion.valor}
                  className={`block p-3 rounded-panel border cursor-pointer transition ${
                    seleccion === opcion.valor
                      ? "border-acento bg-acento/10"
                      : "border-borde-fuerte bg-fondo hover:border-texto-tenue"
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="radio"
                      name="politicaCobro"
                      value={opcion.valor}
                      checked={seleccion === opcion.valor}
                      onChange={() => elegir(opcion.valor)}
                      disabled={guardando}
                      className="accent-acento"
                    />
                    <span className="text-sm font-semibold text-texto-fuerte">
                      {opcion.titulo}
                    </span>
                    {politica === opcion.valor && (
                      <span className={`text-[10px] py-0.5 font-bold uppercase ${clasesInsignia("exito")}`}>
                        Vigente
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-texto-suave mt-1">
                    {opcion.descripcion}
                  </p>
                </label>
              ))}
            </div>
            <PieDeFormulario
              hayCambios={seleccion !== null && seleccion !== politica}
              guardando={guardando}
              guardado={guardado}
              rotuloGuardar="Guardar política"
              onDescartar={descartar}
            />
          </form>
        )}
      </div>
    </div>
  );
};

interface SeccionPoliticaCobroProps extends TarjetaPoliticaCobroProps {
  complejos: ComplejoAdmin[];
}

// La política y, debajo, la seña en su propia tarjeta y formulario (ADM-018, D19).
export const SeccionPoliticaCobro: React.FC<SeccionPoliticaCobroProps> = ({
  versionConexion,
  complejos,
}) => (
  <div className="space-y-4">
    <TarjetaPoliticaCobro versionConexion={versionConexion} />
    <PorcentajeSena complejos={complejos} />
  </div>
);
