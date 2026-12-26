import React, { useState, useEffect } from "react";
import api from "../api/axios";
import { isAxiosError } from "axios";
import {
  Clock,
  AlertCircle,
  CreditCard,
  Banknote,
  X,
} from "lucide-react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useNegocio } from "../context/useNegocio";
import CampoFecha from "../components/CampoFecha";
import { mensajeDeError } from "../utils/mensajeDeError";
import { clasesAviso } from "../utils/estilosEstado";
import { normalizarDeporte } from "../utils/deporte";
import { deportesDeCanchas, rotuloDeporte } from "../utils/rotuloDeporte";
import {
  MENSAJE_TELEFONO_INVALIDO,
  telefonoInternacional,
} from "../utils/telefono";
import {
  estadoTemporalDelTurno,
  fechaDelNegocio,
  horaDelNegocio,
  type EstadoTemporalTurno,
} from "../utils/horaNegocio";
import type {
  Court,
  CrearReservaInvitadoPayload,
  EstadoNavegacionReserva,
  NegocioPublico,
  PoliticaCobro,
  DisponibilidadCancha,
  ReservaInvitadoCreada,
  TurnoDisponible,
  VistaReservaJugador,
} from "../types/index.js";

/** Hora de reloj del negocio (rótulo UTC) de un instante ISO del servidor, como `HH:MM`. */
const textoDeHora = (iso: string): string => {
  const fecha = new Date(iso);
  return `${String(fecha.getUTCHours()).padStart(2, "0")}:${String(
    fecha.getUTCMinutes(),
  ).padStart(2, "0")}`;
};

interface SlotItem {
  /** Inicio y fin del turno tal como los entrega el servidor (el fin puede ser del día siguiente). */
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  courtId: string;
  price: number | string;
  courtName: string;
  /** Porcentaje de seña del complejo de la cancha; nulo si la lectura no lo trae. */
  depositPercent: number | null;
}

/** Acción única de reserva según la política del negocio (RES-020). */
const ACCION_SEGUN_POLITICA: Record<
  PoliticaCobro,
  { boton: string; enCurso: string; enLinea: boolean }
> = {
  TOTAL_ONLINE: {
    boton: "Reservar y pagar el total en línea",
    enCurso: "Generando link...",
    enLinea: true,
  },
  SENA: {
    boton: "Reservar y pagar la seña",
    enCurso: "Generando link...",
    enLinea: true,
  },
  EN_EL_LUGAR: {
    boton: "Reservar y pagar en el lugar",
    enCurso: "Reservando...",
    enLinea: false,
  },
};

/**
 * Explica el cobro antes de reservar. Con seña muestra solo el porcentaje: el
 * monto exacto lo calcula el servidor (D16).
 */
const descripcionDelCobro = (
  politica: PoliticaCobro,
  porcentajeSena: number | null,
): string => {
  switch (politica) {
    case "TOTAL_ONLINE":
      return "Se paga el total del turno por Mercado Pago. Hay 15 minutos para pagar.";
    case "SENA":
      return porcentajeSena === null
        ? "Se paga una seña por Mercado Pago y el resto en el complejo. Hay 15 minutos para pagar."
        : `Se paga una seña del ${porcentajeSena} % del precio por Mercado Pago y el resto en el complejo. Hay 15 minutos para pagar.`;
    case "EN_EL_LUGAR":
      return "El turno se paga en el complejo. No se paga nada en línea.";
  }
};

/** Texto a mostrar si el servidor no envía mensaje de error (409, 429 y 503 traen el suyo). */
const textoPorDefectoDeError = (err: unknown): string => {
  if (isAxiosError(err)) {
    if (err.response?.status === 409) {
      return "El turno seleccionado ya fue reservado.";
    }
    if (err.response?.status === 429) {
      return "Hiciste demasiados intentos. Esperá un momento y probá de nuevo.";
    }
    if (err.response?.status === 503) {
      return "El servicio no está disponible por ahora. Probá más tarde.";
    }
  }
  return "No se pudo completar la reserva.";
};

interface FormularioInvitado {
  nombre: string;
  apellido: string;
  telefono: string;
  correo: string;
}

const FORMULARIO_VACIO: FormularioInvitado = {
  nombre: "",
  apellido: "",
  telefono: "",
  correo: "",
};

const CLASES_CAMPO =
  "w-full bg-campo border border-borde-fuerte rounded-control px-3 py-2 text-sm text-texto-fuerte focus:outline-none focus:border-acento";

const CLASES_ACCION =
  "w-full py-3 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control transition text-sm flex items-center justify-center gap-2 disabled:opacity-50";

const CLASES_REINTENTAR =
  "min-h-11 px-3 py-1.5 rounded-control border border-error text-error text-xs font-semibold hover:bg-error/10 transition";

export const BookingsPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { slug = "" } = useParams<{ slug: string }>();
  const { pathname } = useLocation();
  const { informarNegocioDeLaPantalla } = useNegocio();
  const [formulario, setFormulario] =
    useState<FormularioInvitado>(FORMULARIO_VACIO);
  const [courts, setCourts] = useState<Court[]>([]);
  const [negocio, setNegocio] = useState<NegocioPublico | null>(null);
  // Política de cobro del negocio (NEG-006); decide la única acción de reserva.
  const politica: PoliticaCobro | null = negocio?.politicaCobro ?? null;
  // Deporte normalizado del filtro; nulo es "Todos los Deportes" (CAN-013).
  const [deporteElegido, setDeporteElegido] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    fechaDelNegocio(new Date()),
  );
  const [loading, setLoading] = useState(true);
  const [negocioNoEncontrado, setNegocioNoEncontrado] = useState(false);
  // Falló la consulta del negocio o la de sus canchas, sin ser un 404 (CAN-013).
  const [errorDeCarga, setErrorDeCarga] = useState(false);
  // Instante de referencia; se renueva al cargar la disponibilidad.
  const [ahora, setAhora] = useState<number>(() => Date.now());

  // Turnos reales del día por ID de cancha, en el orden del servidor (CAN-005).
  // Nulo: falló la consulta de esa cancha (CAN-013).
  const [turnosPorCancha, setTurnosPorCancha] = useState<
    Record<string, TurnoDisponible[] | null>
  >({});

  // Estado del Modal de Pago
  const [selectedSlot, setSelectedSlot] = useState<SlotItem | null>(null);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState<string | null>(null);

  // Trigger para refrescar disponibilidad tras reservar
  const [refreshKey, setRefreshKey] = useState(0);

  // Carga de canchas y disponibilidad sincronizada en un solo efecto
  useEffect(() => {
    let isMounted = true;
    // Mientras se redirige a la dirección vigente, la página sigue cargando.
    let redirigiendo = false;

    const loadData = async () => {
      try {
        setLoading(true);
        setNegocioNoEncontrado(false);
        setErrorDeCarga(false);

        // 1. Obtener el negocio (política de cobro) y sus canchas; se releen con cada
        // carga para no ofrecer una acción de una política ya cambiada.
        const [negocioRes, courtsRes] = await Promise.all([
          api.get<NegocioPublico>(`/negocios/${encodeURIComponent(slug)}`),
          api.get<Court[]>(`/negocios/${encodeURIComponent(slug)}/courts`),
        ]);
        const loadedCourts = courtsRes.data;

        if (!isMounted) return;

        // Se abrió con una dirección anterior: se pasa a la vigente sin dejarla en el
        // historial (NEG-031).
        const { nombre, slug: slugVigente, tema } = negocioRes.data;
        if (slugVigente !== slug) {
          redirigiendo = true;
          navigate(`/${encodeURIComponent(slugVigente)}`, { replace: true });
          return;
        }
        informarNegocioDeLaPantalla(`/${slug}`, { nombre, slug, tema });

        setNegocio(negocioRes.data);
        setCourts(loadedCourts);
        // Si ninguna cancha cargada tiene el deporte elegido, se vuelve a "Todos" (CAN-013).
        const deportes = deportesDeCanchas(loadedCourts);
        setDeporteElegido((previo) =>
          previo !== null && deportes.includes(previo) ? previo : null,
        );

        // 2. Obtener disponibilidad para la fecha seleccionada
        if (loadedCourts.length > 0 && selectedDate) {
          const availabilityMap: Record<string, TurnoDisponible[] | null> = {};

          await Promise.all(
            loadedCourts.map(async (court) => {
              try {
                const res = await api.get<DisponibilidadCancha>(
                  `/negocios/${encodeURIComponent(slug)}/courts/${court.id}/availability?date=${selectedDate}`,
                );
                availabilityMap[court.id] = res.data.slots;
              } catch {
                availabilityMap[court.id] = null;
              }
            }),
          );

          if (isMounted) {
            setTurnosPorCancha(availabilityMap);
            setAhora(Date.now());
          }
        }
      } catch (err) {
        if (isAxiosError(err) && err.response?.status === 404) {
          // Negocio inexistente o inactivo (NEG-005): se avisa en lugar de mostrar una grilla vacía.
          if (isMounted) {
            setNegocioNoEncontrado(true);
            informarNegocioDeLaPantalla(pathname, null);
          }
        } else {
          console.error("Error al cargar datos y disponibilidad:", err);
          if (isMounted) {
            setErrorDeCarga(true);
            informarNegocioDeLaPantalla(pathname, "error");
          }
        }
      } finally {
        if (isMounted && !redirigiendo) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      isMounted = false;
    };
  }, [
    slug,
    selectedDate,
    refreshKey,
    pathname,
    navigate,
    informarNegocioDeLaPantalla,
  ]);

  // Al pasar de un negocio a otro no se muestra el nombre del anterior.
  const nombreDelNegocio = negocio?.slug === slug ? negocio.nombre : null;

  // Las opciones salen de las canchas cargadas; el filtro no se envía al servidor (CAN-013).
  const opcionesDeDeporte = [null, ...deportesDeCanchas(courts)];
  const filteredCourts =
    deporteElegido === null
      ? courts
      : courts.filter((c) => normalizarDeporte(c.sport) === deporteElegido);

  // El startTime del turno es hora de reloj del negocio con rótulo UTC, así que
  // `ahora` (instante real) se convierte antes de comparar.
  const ahoraNegocio = horaDelNegocio(new Date(ahora));
  const estadoDelHorario = (turno: TurnoDisponible): EstadoTemporalTurno =>
    estadoTemporalDelTurno(new Date(turno.startTime), ahoraNegocio);

  const handleOpenBookingModal = (court: Court, turno: TurnoDisponible) => {
    if (!turno.isAvailable || estadoDelHorario(turno) !== "ABIERTO") return;

    setSelectedSlot({
      courtId: court.id,
      courtName: court.name,
      price: Number(court.pricePerSlot),
      startTime: turno.startTime,
      endTime: turno.endTime,
      isAvailable: true,
      depositPercent: court.complex?.depositPercent ?? null,
    });
    setBookingError(null);
  };

  // Repite la carga completa con la fecha y el filtro elegidos.
  const handleReintentar = () => setRefreshKey((previo) => previo + 1);

  // Reserva con sesión (RES-020, PAG-019): la política del negocio decide el cobro. Si la
  // reserva nace PENDING se pide la preferencia y se redirige; si nace CONFIRMED (pago en el
  // lugar), no se pide.
  const handleReservarConCuenta = async () => {
    if (!selectedSlot) return;
    setBookingLoading(true);
    setBookingError(null);

    let reservaCreada = false;

    try {
      const bookingRes = await api.post<VistaReservaJugador>(
        "/bookings",
        {
          courtId: selectedSlot.courtId,
          startTime: selectedSlot.startTime,
          endTime: selectedSlot.endTime,
        },
      );
      reservaCreada = true;

      if (bookingRes.data.status !== "PENDING") {
        alert("Turno reservado. Se paga en el complejo.");
        setSelectedSlot(null);
        return;
      }

      const mpRes = await api.post<{ initPoint: string }>(
        "/payments/create-preference",
        { bookingId: bookingRes.data.id },
      );

      if (mpRes.data.initPoint) {
        window.location.href = mpRes.data.initPoint;
      } else {
        setBookingError("No se pudo obtener el link de pago de Mercado Pago.");
      }
    } catch (err: unknown) {
      setBookingError(
        mensajeDeError(
          err,
          reservaCreada
            ? "Error al iniciar el pago con Mercado Pago."
            : textoPorDefectoDeError(err),
        ),
      );
    } finally {
      setBookingLoading(false);
      // Dispara la actualización inmediata del efecto: la reserva creada ya ocupa el turno,
      // aunque el pago no haya empezado.
      if (reservaCreada) setRefreshKey((prev) => prev + 1);
    }
  };

  // Reserva sin sesión (RES-020): crea la reserva de invitado y lleva a su página, donde se
  // paga en línea si la política lo pide.
  const handleReservaInvitado = async (evento: React.FormEvent) => {
    evento.preventDefault();
    if (!selectedSlot) return;
    setBookingLoading(true);
    setBookingError(null);

    try {
      const telefono = telefonoInternacional(formulario.telefono);
      if (!telefono) {
        setBookingError(MENSAJE_TELEFONO_INVALIDO);
        return;
      }

      const correo = formulario.correo.trim();
      const payload: CrearReservaInvitadoPayload = {
        courtId: selectedSlot.courtId,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
        guestFirstName: formulario.nombre.trim(),
        guestLastName: formulario.apellido.trim(),
        // Formato internacional: lo necesita el enlace wa.me del panel (ADM-016)
        guestPhone: telefono,
        ...(correo ? { guestEmail: correo } : {}),
      };

      const res = await api.post<ReservaInvitadoCreada>(
        `/negocios/${encodeURIComponent(slug)}/bookings`,
        payload,
      );

      // El invitado ve primero su enlace (RES-020) y desde ahí paga en línea. Un `initPoint`
      // nulo es una reserva con pago en el lugar, no un error.
      const destino = `/reserva/${encodeURIComponent(res.data.token)}`;
      if (res.data.initPoint) {
        const estado: EstadoNavegacionReserva = {
          initPoint: res.data.initPoint,
        };
        navigate(destino, { state: estado });
      } else {
        navigate(destino);
      }
    } catch (err: unknown) {
      setBookingError(mensajeDeError(err, textoPorDefectoDeError(err)));
    } finally {
      setBookingLoading(false);
    }
  };

  // Sin la política leída no se ofrece ninguna acción: el botón queda deshabilitado.
  const accion = politica ? ACCION_SEGUN_POLITICA[politica] : null;

  const accionDeshabilitada = bookingLoading || !accion;
  const contenidoDeLaAccion = (
    <>
      {accion?.enLinea === false ? (
        <Banknote className="w-4 h-4" />
      ) : (
        <CreditCard className="w-4 h-4" />
      )}
      {!accion
        ? "Reservar"
        : bookingLoading
          ? accion.enCurso
          : accion.boton}
    </>
  );

  if (negocioNoEncontrado) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="bg-superficie border border-borde rounded-panel p-8 text-center">
          <AlertCircle className="w-8 h-8 text-aviso mx-auto mb-3" />
          <h1 className="text-xl font-bold text-texto-fuerte mb-2">
            Negocio no encontrado
          </h1>
          <p className="text-texto-suave text-sm">
            No existe un negocio con la dirección «{slug}». Revisá el enlace.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-8">
        {nombreDelNegocio && (
          <p className="text-sm font-semibold text-acento-texto mb-1 break-words">
            {nombreDelNegocio}
          </p>
        )}
        <h1 className="text-3xl font-bold text-texto-fuerte mb-2">
          Turnos Disponibles
        </h1>
        <p className="text-texto-suave text-sm">
          Seleccioná fecha, deporte y el horario que prefieras para jugar
        </p>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-superficie border border-borde rounded-panel p-4 mb-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <CampoFecha
            valor={selectedDate}
            etiqueta="Fecha de las reservas"
            onCambio={setSelectedDate}
          />
        </div>

        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          {opcionesDeDeporte.map((deporte) => (
            <button
              key={deporte ?? ""}
              onClick={() => setDeporteElegido(deporte)}
              className={`max-w-full break-words px-3 py-1.5 rounded-control text-xs font-semibold transition ${
                deporteElegido === deporte
                  ? "bg-acento text-sobre-acento"
                  : "bg-fondo border border-borde-fuerte text-texto-suave hover:text-texto-fuerte"
              }`}
            >
              {deporte === null ? "Todos los Deportes" : rotuloDeporte(deporte)}
            </button>
          ))}
        </div>
      </div>

      {/* Grilla de Canchas */}
      {loading ? (
        <div className="text-center py-12 text-texto-suave text-sm">
          Cargando canchas y disponibilidad...
        </div>
      ) : errorDeCarga ? (
        <div
          role="alert"
          className={`p-4 rounded-panel flex flex-wrap items-center justify-between gap-3 text-sm ${clasesAviso("error")}`}
        >
          <span>No se pudieron cargar las canchas.</span>
          <button
            type="button"
            onClick={handleReintentar}
            className={CLASES_REINTENTAR}
          >
            Reintentar
          </button>
        </div>
      ) : courts.length === 0 ? (
        <div className="bg-superficie border border-borde rounded-panel p-8 text-center text-texto-suave text-sm">
          Este negocio todavía no tiene canchas disponibles.
        </div>
      ) : filteredCourts.length === 0 ? (
        <div className="bg-superficie border border-borde rounded-panel p-8 text-center text-texto-suave text-sm">
          No se encontraron canchas disponibles para este filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourts.map((court) => (
            <div
              key={court.id}
              className="bg-superficie border border-borde rounded-panel p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start gap-2 mb-2">
                  <h3 className="min-w-0 break-words text-lg font-bold text-texto-fuerte">
                    {court.name}
                  </h3>
                  <span className="min-w-0 break-words text-right text-[10px] font-medium text-texto-tenue">
                    {rotuloDeporte(court.sport)}
                  </span>
                </div>

                <p className="text-xs text-texto-suave mb-4">
                  Superficie:{" "}
                  <span className="text-texto">{court.surface}</span>
                  {court.isIndoor && " • Techada"}
                </p>

                <div className="flex items-center justify-between py-2 border-y border-borde mb-4">
                  <span className="text-xs text-texto-suave">
                    Precio por Turno:
                  </span>
                  <span className="text-sm font-bold text-acento-texto">
                    ${Number(court.pricePerSlot).toLocaleString("es-AR")}
                  </span>
                </div>

                <span className="text-xs font-semibold text-texto-suave block mb-2">
                  Horarios:
                </span>

                {turnosPorCancha[court.id] === null ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-error">
                      No se pudieron cargar los turnos.
                    </p>
                    <button
                      type="button"
                      onClick={handleReintentar}
                      className={CLASES_REINTENTAR}
                    >
                      Reintentar
                    </button>
                  </div>
                ) : (turnosPorCancha[court.id] ?? []).length === 0 ? (
                  <p className="text-xs text-texto-tenue">
                    Esta cancha no ofrece turnos este día.
                  </p>
                ) : (
                <div className="grid grid-cols-3 gap-2">
                  {(turnosPorCancha[court.id] ?? []).map((turno) => {
                    const occupied = !turno.isAvailable;
                    const estado = estadoDelHorario(turno);
                    const deshabilitado = occupied || estado !== "ABIERTO";
                    const time = textoDeHora(turno.startTime);

                    return (
                      <button
                        key={turno.startTime}
                        disabled={deshabilitado}
                        onClick={() => handleOpenBookingModal(court, turno)}
                        className={`py-2 rounded-control text-xs font-bold transition flex flex-col items-center justify-center gap-0.5 border ${
                          deshabilitado
                            ? "bg-fondo/60 border-borde text-texto-tenue cursor-not-allowed opacity-50 line-through"
                            : "bg-acento/5 hover:bg-acento text-acento-texto hover:text-sobre-acento border-borde-fuerte"
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{time}</span>
                        </div>
                        {occupied && (
                          <span className="text-[9px] text-error font-semibold no-underline">
                            Ocupado
                          </span>
                        )}
                        {!occupied && estado !== "ABIERTO" && (
                          <span className="text-[9px] text-texto-tenue font-semibold no-underline">
                            {estado === "PASADO" ? "Pasado" : "Cerrado"}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de confirmación con la acción según la política */}
      {selectedSlot && (
        <div className="fixed inset-0 bg-velo backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-superficie border border-borde rounded-panel max-w-md w-full p-6 relative">
            <button
              onClick={() => setSelectedSlot(null)}
              className="absolute top-4 right-4 text-texto-suave hover:text-texto-fuerte"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-texto-fuerte mb-1">
              Confirmar Reserva
            </h3>
            <p className="text-xs text-texto-suave mb-4">
              {selectedSlot.courtName} • {selectedDate} de{" "}
              {textoDeHora(selectedSlot.startTime)} a{" "}
              {textoDeHora(selectedSlot.endTime)} hs
            </p>

            <div className="bg-fondo border border-borde rounded-panel p-4 mb-4 flex justify-between items-center">
              <span className="text-xs text-texto-suave">Precio del turno:</span>
              <span className="text-lg font-bold text-acento-texto">
                ${Number(selectedSlot.price).toLocaleString("es-AR")}
              </span>
            </div>

            {politica && (
              <p className="text-xs text-texto-suave mb-6">
                {descripcionDelCobro(politica, selectedSlot.depositPercent)}
              </p>
            )}

            {bookingError && (
              <div className={`mb-4 p-3 rounded-panel flex items-center gap-2 ${clasesAviso("error")} text-xs`}>
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{bookingError}</span>
              </div>
            )}

            {!isAuthenticated ? (
              <form onSubmit={handleReservaInvitado} className="space-y-3">
                <p className="text-xs text-texto-suave">
                  Reserva sin cuenta: nombre, apellido y teléfono son
                  obligatorios.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    maxLength={100}
                    placeholder="Nombre"
                    aria-label="Nombre"
                    value={formulario.nombre}
                    onChange={(e) =>
                      setFormulario({ ...formulario, nombre: e.target.value })
                    }
                    className={CLASES_CAMPO}
                  />
                  <input
                    type="text"
                    required
                    maxLength={100}
                    placeholder="Apellido"
                    aria-label="Apellido"
                    value={formulario.apellido}
                    onChange={(e) =>
                      setFormulario({ ...formulario, apellido: e.target.value })
                    }
                    className={CLASES_CAMPO}
                  />
                </div>
                <div className="flex items-stretch gap-2">
                  <span className="flex items-center px-3 rounded-control border border-borde-fuerte bg-superficie text-texto text-sm font-semibold select-none">
                    +54 9
                  </span>
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    placeholder="11 5555 1234 (sin 0 ni 15)"
                    aria-label="Teléfono"
                    value={formulario.telefono}
                    onChange={(e) =>
                      setFormulario({ ...formulario, telefono: e.target.value })
                    }
                    className={`${CLASES_CAMPO} flex-1`}
                  />
                </div>
                <input
                  type="email"
                  placeholder="Correo (opcional)"
                  aria-label="Correo"
                  value={formulario.correo}
                  onChange={(e) =>
                    setFormulario({ ...formulario, correo: e.target.value })
                  }
                  className={CLASES_CAMPO}
                />
                <button
                  type="submit"
                  disabled={accionDeshabilitada}
                  className={CLASES_ACCION}
                >
                  {contenidoDeLaAccion}
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={handleReservarConCuenta}
                disabled={accionDeshabilitada}
                className={CLASES_ACCION}
              >
                {contenidoDeLaAccion}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
