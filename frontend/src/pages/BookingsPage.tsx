import React, { useState, useEffect } from "react";
import api from "../api/axios";
import { isAxiosError } from "axios";
import {
  Calendar as CalendarIcon,
  Clock,
  AlertCircle,
  CreditCard,
  Banknote,
  X,
} from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { mensajeDeError } from "../utils/mensajeDeError";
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
  ReservaInvitadoCreada,
  Sport,
  VistaReservaJugador,
} from "../types/index.js";

interface SlotItem {
  time: string;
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
  "w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500";

const CLASES_ACCION =
  "w-full py-3 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-xl transition text-sm flex items-center justify-center gap-2 disabled:opacity-50";

export const BookingsPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const { slug = "" } = useParams<{ slug: string }>();
  const [formulario, setFormulario] =
    useState<FormularioInvitado>(FORMULARIO_VACIO);
  const [courts, setCourts] = useState<Court[]>([]);
  // Política de cobro del negocio (NEG-006); decide la única acción de reserva.
  const [politica, setPolitica] = useState<PoliticaCobro | null>(null);
  const [selectedSport, setSelectedSport] = useState<Sport | "ALL">("ALL");
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    fechaDelNegocio(new Date()),
  );
  const [loading, setLoading] = useState(true);
  const [negocioNoEncontrado, setNegocioNoEncontrado] = useState(false);
  // Instante de referencia; se renueva al cargar la disponibilidad.
  const [ahora, setAhora] = useState<number>(() => Date.now());

  // Mapa de horarios ocupados por ID de cancha: { [courtId: string]: string[] }
  const [occupiedSlotsByCourt, setOccupiedSlotsByCourt] = useState<
    Record<string, string[]>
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

    const loadData = async () => {
      try {
        setLoading(true);
        setNegocioNoEncontrado(false);

        // 1. Obtener el negocio (política de cobro) y sus canchas; se releen con cada
        // carga para no ofrecer una acción de una política ya cambiada.
        const [negocioRes, courtsRes] = await Promise.all([
          api.get<NegocioPublico>(`/negocios/${encodeURIComponent(slug)}`),
          api.get<Court[]>(`/negocios/${encodeURIComponent(slug)}/courts`),
        ]);
        const loadedCourts = courtsRes.data;

        if (!isMounted) return;
        setPolitica(negocioRes.data.politicaCobro);
        setCourts(loadedCourts);

        // 2. Obtener disponibilidad para la fecha seleccionada
        if (loadedCourts.length > 0 && selectedDate) {
          const availabilityMap: Record<string, string[]> = {};

          await Promise.all(
            loadedCourts.map(async (court) => {
              try {
                const res = await api.get<string[]>(
                  `/negocios/${encodeURIComponent(slug)}/bookings/availability?courtId=${court.id}&date=${selectedDate}`,
                );
                availabilityMap[court.id] = res.data;
              } catch {
                availabilityMap[court.id] = [];
              }
            }),
          );

          if (isMounted) {
            setOccupiedSlotsByCourt(availabilityMap);
            setAhora(Date.now());
          }
        }
      } catch (err) {
        if (isAxiosError(err) && err.response?.status === 404) {
          // Negocio inexistente o inactivo (NEG-005): se avisa en lugar de mostrar una grilla vacía.
          if (isMounted) setNegocioNoEncontrado(true);
        } else {
          console.error("Error al cargar datos y disponibilidad:", err);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadData();

    return () => {
      isMounted = false;
    };
  }, [slug, selectedDate, refreshKey]);

  const timeSlots = [
    "08:00",
    "09:00",
    "10:00",
    "11:00",
    "12:00",
    "13:00",
    "14:00",
    "15:00",
    "16:00",
    "17:00",
    "18:00",
    "19:00",
    "20:00",
    "21:00",
    "22:00",
  ];

  const filteredCourts =
    selectedSport === "ALL"
      ? courts
      : courts.filter((c) => c.sport === selectedSport);

  const isSlotOccupied = (courtId: string, time: string): boolean => {
    const occupiedList = occupiedSlotsByCourt[courtId];
    return Array.isArray(occupiedList) && occupiedList.includes(time);
  };

  // El turno se arma como startTime (hora de reloj del negocio con rótulo UTC),
  // así que `ahora` (instante real) se convierte antes de comparar.
  const ahoraNegocio = horaDelNegocio(new Date(ahora));
  const estadoDelHorario = (time: string): EstadoTemporalTurno =>
    estadoTemporalDelTurno(
      new Date(`${selectedDate}T${time}:00.000Z`),
      ahoraNegocio,
    );

  const handleOpenBookingModal = (court: Court, time: string) => {
    if (isSlotOccupied(court.id, time) || estadoDelHorario(time) !== "ABIERTO")
      return;

    setSelectedSlot({
      courtId: court.id,
      courtName: court.name,
      price: Number(court.pricePerSlot),
      time,
      isAvailable: true,
      depositPercent: court.complex?.depositPercent ?? null,
    });
    setBookingError(null);
  };

  // Reserva con sesión (RES-020, PAG-019): la política del negocio decide el cobro. Si la
  // reserva nace PENDING se pide la preferencia y se redirige; si nace CONFIRMED (pago en el
  // lugar), no se pide.
  const handleReservarConCuenta = async () => {
    if (!selectedSlot) return;
    setBookingLoading(true);
    setBookingError(null);

    let reservaCreada = false;

    try {
      const startTime = `${selectedDate}T${selectedSlot.time}:00.000Z`;
      const endHour = (parseInt(selectedSlot.time.split(":")[0], 10) + 1)
        .toString()
        .padStart(2, "0");
      const endTime = `${selectedDate}T${endHour}:00:00.000Z`;

      const bookingRes = await api.post<VistaReservaJugador>(
        "/bookings",
        {
          courtId: selectedSlot.courtId,
          startTime,
          endTime,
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
      const startTime = `${selectedDate}T${selectedSlot.time}:00.000Z`;
      const endHour = (parseInt(selectedSlot.time.split(":")[0], 10) + 1)
        .toString()
        .padStart(2, "0");
      const endTime = `${selectedDate}T${endHour}:00:00.000Z`;

      const telefono = telefonoInternacional(formulario.telefono);
      if (!telefono) {
        setBookingError(MENSAJE_TELEFONO_INVALIDO);
        return;
      }

      const correo = formulario.correo.trim();
      const payload: CrearReservaInvitadoPayload = {
        courtId: selectedSlot.courtId,
        startTime,
        endTime,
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
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center">
          <AlertCircle className="w-8 h-8 text-amber-400 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white mb-2">
            Negocio no encontrado
          </h1>
          <p className="text-slate-400 text-sm">
            No existe un negocio con la dirección «{slug}». Revisá el enlace.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">
          Turnos Disponibles
        </h1>
        <p className="text-slate-400 text-sm">
          Seleccioná fecha, deporte y el horario que prefieras para jugar
        </p>
      </div>

      {/* Barra de Filtros */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 mb-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <CalendarIcon className="w-5 h-5 text-emerald-400" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          {(["ALL", "FUTBOL_5", "FUTBOL_7", "PADEL", "TENIS"] as const).map(
            (sport) => (
              <button
                key={sport}
                onClick={() => setSelectedSport(sport)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  selectedSport === sport
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-slate-950 border border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                {sport === "ALL"
                  ? "Todos los Deportes"
                  : sport.replace("_", " ")}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Grilla de Canchas */}
      {loading ? (
        <div className="text-center py-12 text-slate-400 text-sm">
          Cargando canchas y disponibilidad...
        </div>
      ) : filteredCourts.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-sm">
          No se encontraron canchas disponibles para este filtro.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredCourts.map((court) => (
            <div
              key={court.id}
              className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col justify-between"
            >
              <div>
                <div className="flex justify-between items-start mb-2">
                  <h3 className="text-lg font-bold text-white">{court.name}</h3>
                  <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                    {court.sport}
                  </span>
                </div>

                <p className="text-xs text-slate-400 mb-4">
                  Superficie:{" "}
                  <span className="text-slate-200">{court.surface}</span>
                  {court.isIndoor && " • Techada"}
                </p>

                <div className="flex items-center justify-between py-2 border-y border-slate-800 mb-4">
                  <span className="text-xs text-slate-400">
                    Precio por Turno:
                  </span>
                  <span className="text-sm font-bold text-emerald-400">
                    ${Number(court.pricePerSlot).toLocaleString("es-AR")}
                  </span>
                </div>

                <span className="text-xs font-semibold text-slate-400 block mb-2">
                  Horarios:
                </span>

                <div className="grid grid-cols-3 gap-2">
                  {timeSlots.map((time) => {
                    const occupied = isSlotOccupied(court.id, time);
                    const estado = estadoDelHorario(time);
                    const deshabilitado = occupied || estado !== "ABIERTO";

                    return (
                      <button
                        key={time}
                        disabled={deshabilitado}
                        onClick={() => handleOpenBookingModal(court, time)}
                        className={`py-2 rounded-lg text-xs font-bold transition flex flex-col items-center justify-center gap-0.5 border ${
                          deshabilitado
                            ? "bg-slate-950/60 border-slate-800 text-slate-600 cursor-not-allowed opacity-50 line-through"
                            : "bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-slate-950 border-emerald-500/30"
                        }`}
                      >
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>{time}</span>
                        </div>
                        {occupied && (
                          <span className="text-[9px] text-rose-500 font-semibold no-underline">
                            Ocupado
                          </span>
                        )}
                        {!occupied && estado !== "ABIERTO" && (
                          <span className="text-[9px] text-slate-500 font-semibold no-underline">
                            {estado === "PASADO" ? "Pasado" : "Cerrado"}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de confirmación con la acción según la política */}
      {selectedSlot && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">
            <button
              onClick={() => setSelectedSlot(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-white mb-1">
              Confirmar Reserva
            </h3>
            <p className="text-xs text-slate-400 mb-4">
              {selectedSlot.courtName} • {selectedDate} a las{" "}
              {selectedSlot.time} hs
            </p>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 mb-4 flex justify-between items-center">
              <span className="text-xs text-slate-400">Precio del turno:</span>
              <span className="text-lg font-bold text-emerald-400">
                ${Number(selectedSlot.price).toLocaleString("es-AR")}
              </span>
            </div>

            {politica && (
              <p className="text-xs text-slate-400 mb-6">
                {descripcionDelCobro(politica, selectedSlot.depositPercent)}
              </p>
            )}

            {bookingError && (
              <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center gap-2 text-red-400 text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{bookingError}</span>
              </div>
            )}

            {!isAuthenticated ? (
              <form onSubmit={handleReservaInvitado} className="space-y-3">
                <p className="text-xs text-slate-400">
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
                  <span className="flex items-center px-3 rounded-lg border border-slate-800 bg-slate-900 text-slate-300 text-sm font-semibold select-none">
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
