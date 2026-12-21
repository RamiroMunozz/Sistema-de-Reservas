import React, { useEffect, useState } from "react";
import api from "../api/axios";
import { isAxiosError } from "axios";
import { Link } from "react-router-dom";
import {
  Calendar,
  Clock,
  MapPin,
  AlertCircle,
  XCircle,
  CreditCard,
} from "lucide-react";
import type { BookingStatus, VistaReservaJugador } from "../types/index.js";
import CampoFecha from "../components/CampoFecha";
import {
  OPCIONES_FILTRO_ESTADO,
  filtrarMisReservas,
  mensajeSinResultados,
  type FiltroEstado,
} from "../utils/filtroMisReservas";
import { horaDelNegocio } from "../utils/horaNegocio";
import { mensajeDeError } from "../utils/mensajeDeError";

// El estado es el efectivo (RES-001): una PENDING vencida llega como EXPIRED.
const ETIQUETAS_ESTADO: Record<BookingStatus, string> = {
  PENDING: "Pendiente",
  CONFIRMED: "Confirmada",
  CANCELLED: "Cancelada",
  COMPLETED: "Jugada",
  EXPIRED: "Vencida",
};

const ESTILOS_ESTADO: Record<BookingStatus, string> = {
  PENDING: "bg-amber-500/20 text-amber-400 border border-amber-500/30",
  CONFIRMED: "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30",
  CANCELLED: "bg-red-500/20 text-red-400 border border-red-500/30",
  COMPLETED: "bg-slate-500/20 text-slate-300 border border-slate-500/30",
  EXPIRED: "bg-slate-500/20 text-slate-400 border border-slate-500/30",
};

/** Hora `HH:MM` de una fecha en hora de reloj del negocio con rótulo UTC. */
const horaConMinutos = (fecha: Date): string =>
  `${fecha.getUTCHours().toString().padStart(2, "0")}:${fecha
    .getUTCMinutes()
    .toString()
    .padStart(2, "0")}`;

export const MyBookingsPage: React.FC = () => {
  const [bookings, setBookings] = useState<VistaReservaJugador[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  // Reserva cuyo pago se está iniciando (PAG-019).
  const [pagoEnCurso, setPagoEnCurso] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Aparte del error de cancelar o pagar: sin lista no hay filtros ni "sin reservas" (RES-048).
  const [cargaFallida, setCargaFallida] = useState(false);
  // Los filtros no se guardan: al recargar vuelven a "Todas" y sin fecha (RES-046, RES-047).
  const [filtro, setFiltro] = useState<FiltroEstado>("TODAS");
  const [dia, setDia] = useState("");
  // Instante de referencia; se renueva al cargar las reservas.
  const [ahora, setAhora] = useState<number>(() => Date.now());

  useEffect(() => {
    let isMounted = true;

    const loadBookings = async () => {
      try {
        const res = await api.get<VistaReservaJugador[]>("/bookings/my-bookings");
        if (isMounted) {
          setBookings(res.data);
          setAhora(Date.now());
        }
      } catch (err) {
        console.error("Error al cargar reservas:", err);
        if (isMounted) {
          setCargaFallida(true);
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadBookings();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleCancel = async (bookingId: string) => {
    const confirmCancel = window.confirm(
      "¿Estás seguro de que querés cancelar esta reserva?",
    );
    if (!confirmCancel) return;

    setActionLoading(bookingId);
    setErrorMessage(null);

    try {
      await api.patch(`/bookings/${bookingId}/cancel`);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId ? { ...b, status: "CANCELLED" } : b,
        ),
      );
    } catch (err: unknown) {
      if (isAxiosError<{ message?: string; detail?: string }>(err)) {
        setErrorMessage(
          err.response?.data?.message ||
            err.response?.data?.detail ||
            "Error al cancelar la reserva.",
        );
      } else {
        setErrorMessage("Ocurrió un error inesperado al cancelar.");
      }
    } finally {
      setActionLoading(null);
    }
  };

  // Retoma el pago de una reserva pendiente sin crear otra (PAG-019). El servidor
  // decide si todavía se puede pagar: una vencida o ya pagada responde 409.
  const handlePagar = async (bookingId: string) => {
    setPagoEnCurso(bookingId);
    setErrorMessage(null);

    try {
      const res = await api.post<{ initPoint: string | null }>(
        "/payments/create-preference",
        { bookingId },
      );

      if (res.data.initPoint) {
        // `assign` y no `href =`: el botón se arma dentro del `map` del render y
        // react-hooks/immutability rechaza la asignación (mismo efecto).
        window.location.assign(res.data.initPoint);
        return;
      }
      setErrorMessage("No se pudo obtener el link de pago de Mercado Pago.");
    } catch (err: unknown) {
      setErrorMessage(
        mensajeDeError(err, "Error al iniciar el pago con Mercado Pago."),
      );
    }
    setPagoEnCurso(null);
  };

  // startTime es hora de reloj del negocio con rótulo UTC: `ahora` (instante
  // real) se convierte antes de comparar.
  const ahoraNegocio = horaDelNegocio(new Date(ahora)).getTime();

  // Se filtra en el render: cancelar cambia el estado y la lista se reajusta sola (RES-021).
  const diaElegido = dia || null;
  const reservasVisibles = filtrarMisReservas(bookings, filtro, diaElegido);
  const aviso = cargaFallida
    ? "No se pudieron cargar tus reservas."
    : errorMessage;

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-center text-slate-400 text-sm">
        Cargando tus reservas...
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-white mb-1">Mis Reservas</h1>
        <p className="text-slate-400 text-sm">
          Historial y estado de tus turnos reservados
        </p>
      </div>

      {aviso && (
        <div className="mb-6 p-4 rounded-xl flex items-center gap-3 bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{aviso}</span>
        </div>
      )}

      {bookings.length > 0 && (
        <div className="mb-6 space-y-3">
          <div
            role="group"
            aria-label="Filtrar por estado"
            className="flex flex-wrap gap-2"
          >
            {OPCIONES_FILTRO_ESTADO.map(({ valor, rotulo }) => (
              <button
                key={valor}
                type="button"
                aria-pressed={filtro === valor}
                onClick={() => setFiltro(valor)}
                className={`min-h-11 px-4 rounded-lg border text-sm font-medium motion-safe:transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                  filtro === valor
                    ? "bg-emerald-600 border-emerald-600 text-white"
                    : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                }`}
              >
                {rotulo}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <CampoFecha
              valor={dia}
              onCambio={setDia}
              etiqueta="Filtrar por día"
              className="min-h-11 min-w-44"
              permitirVacio
            />
            {dia && (
              <button
                type="button"
                onClick={() => setDia("")}
                className="min-h-11 px-4 rounded-lg border border-slate-800 text-sm font-medium text-slate-300 hover:text-white motion-safe:transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
              >
                Quitar fecha
              </button>
            )}
          </div>
        </div>
      )}

      {bookings.length === 0 ? (
        !cargaFallida && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-sm">
            Aún no tenés turnos reservados.
          </div>
        )
      ) : (
        <div className="space-y-4">
          {reservasVisibles.length === 0 && (
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center text-slate-400 text-sm">
              {mensajeSinResultados(filtro, diaElegido)}
            </div>
          )}
          {reservasVisibles.map((booking) => {
            const startDate = new Date(booking.startTime);
            const dateStr = startDate.toLocaleDateString("es-AR", {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              timeZone: "UTC",
            });
            const timeStr = `${horaConMinutos(startDate)} hs`;

            // Solo una PENDING con monto en línea ofrece pago (RES-021).
            const montoEnLinea =
              booking.status === "PENDING" ? booking.depositAmount : null;
            // expiresAt es un instante real: se expresa en la hora del negocio.
            const horaLimite =
              montoEnLinea !== null && booking.expiresAt
                ? horaConMinutos(horaDelNegocio(new Date(booking.expiresAt)))
                : null;

            const puedeCancelar =
              (booking.status === "PENDING" ||
                booking.status === "CONFIRMED") &&
              startDate.getTime() > ahoraNegocio;

            return (
              <div
                key={booking.id}
                className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-lg"
              >
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-lg font-bold text-white">
                      {booking.court.name}
                    </h3>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${ESTILOS_ESTADO[booking.status]}`}
                    >
                      {ETIQUETAS_ESTADO[booking.status]}
                    </span>
                  </div>

                  <Link
                    to={`/${encodeURIComponent(booking.negocio.slug)}`}
                    className="block text-xs font-semibold text-emerald-400 hover:underline mb-2"
                  >
                    {booking.negocio.nombre}
                  </Link>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      {dateStr}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      {timeStr}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      {booking.court.sport}
                    </span>
                  </div>

                  {horaLimite && (
                    <p className="mt-2 text-xs text-amber-400">
                      Pago pendiente: vence a las {horaLimite} hs.
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between md:justify-end gap-6 pt-3 md:pt-0 border-t md:border-t-0 border-slate-800">
                  <div className="text-right">
                    <span className="block text-xs text-slate-500">Total</span>
                    <span className="text-lg font-bold text-emerald-400">
                      ${Number(booking.totalPrice).toLocaleString("es-AR")}
                    </span>
                    {montoEnLinea !== null && (
                      <span className="block text-xs text-amber-400">
                        A pagar en línea: $
                        {montoEnLinea.toLocaleString("es-AR")}
                      </span>
                    )}
                  </div>

                  {montoEnLinea !== null && (
                    <button
                      onClick={() => handlePagar(booking.id)}
                      disabled={
                        pagoEnCurso === booking.id ||
                        actionLoading === booking.id
                      }
                      className="px-3 py-2 bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-white border border-emerald-500/30 text-xs font-bold rounded-lg transition flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <CreditCard className="w-4 h-4" />
                      {pagoEnCurso === booking.id ? "Iniciando pago..." : "Pagar"}
                    </button>
                  )}

                  {puedeCancelar && (
                    <button
                      onClick={() => handleCancel(booking.id)}
                      disabled={
                        actionLoading === booking.id ||
                        pagoEnCurso === booking.id
                      }
                      className="px-3 py-2 bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/30 text-xs font-bold rounded-lg transition flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      {actionLoading === booking.id
                        ? "Cancelando..."
                        : "Cancelar"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
