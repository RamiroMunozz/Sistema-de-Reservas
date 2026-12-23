import React, { useState, useEffect, useRef } from "react";
import { useArrastreSeleccion } from "../hooks/useArrastreSeleccion";
import api from "../api/axios";
import { isAxiosError } from "axios";
import {
  PlusCircle,
  Shield,
  CheckCircle,
  Calendar,
  Clock,
  MapPin,
  XCircle,
  Layers,
  LayoutGrid,
  Plus,
  RefreshCw,
  User,
  X,
  ShieldAlert,
  MessageCircle,
  Undo2,
  Percent,
  CreditCard,
  ChartColumn,
  Lock,
} from "lucide-react";
import { SeccionMercadoPago } from "../components/SeccionMercadoPago";
import { SeccionDatosNegocio } from "../components/SeccionDatosNegocio";
import { SeccionPoliticaCobro } from "../components/SeccionPoliticaCobro";
import { SeccionTema } from "../components/SeccionTema";
import { CobroReserva } from "../components/CobroReserva";
import { DetalleReserva } from "../components/DetalleReserva";
import { VentanaDialogo } from "../components/VentanaDialogo";
import { TarjetaReservaGrilla } from "../components/TarjetaReservaGrilla";
import { CeldaBloqueoGrilla } from "../components/CeldaBloqueoGrilla";
import { CeldaLibreSeleccionable } from "../components/CeldaLibreSeleccionable";
import { BarraBloqueo } from "../components/BarraBloqueo";
import { DetalleBloqueo, type AlcanceLiberacion } from "../components/DetalleBloqueo";
import { EditorHorarios } from "../components/EditorHorarios";
import { TableroEstadisticas } from "../components/TableroEstadisticas";
import { EstadisticasDelPeriodo } from "../components/EstadisticasDelPeriodo";
import {
  FormularioCancha,
  type ValoresFormularioCancha,
} from "../components/FormularioCancha";
import { useAuth } from "../context/useAuth";
import { clasesDeAtenuado } from "../hooks/useConservado";
import type {
  Court,
  DatosCancha,
  CanchaAdmin,
  ComplejoAdmin,
  EstadoAgenda,
  EstadoSena,
  RefundReason,
  BookingPayment,
  CobroReservaAdmin,
  MedioCobro,
  RegistrarCobroPayload,
  ResultadoBloqueo,
  ResultadoLiberacion,
} from "../types/index.js";
import { armarEnlaceWhatsApp, formatearTurnoUTC } from "../utils/whatsapp";
import { mensajeDeError } from "../utils/mensajeDeError";
import {
  TONO_ESTADO_RESERVA,
  TONO_INVITADO,
  TONO_SENA,
  clasesAviso,
  clasesEtiquetaDePago,
  clasesInsignia,
  clasesTarjetaReserva,
} from "../utils/estilosEstado";
import { fechaDelNegocio, horaDelNegocio } from "../utils/horaNegocio";
import { rotuloDeporte } from "../utils/rotuloDeporte";
import { turnosDelDia, textoDeMinutos, type TurnoDelDia } from "../utils/horarios";
import { celdaDeLaGrilla, filasDeLaGrilla } from "../utils/grillaDelDia";
import { etiquetaDelDia } from "../utils/meses";
import {
  SELECCION_VACIA,
  elegirCelda,
  esSeleccionable,
  marcaDeCelda,
  moverSobre,
  rectanguloDeLaSeleccion,
  rectanguloEntre,
  resumenDelBloqueo,
  textoDeCantidad,
  turnosDelRectangulo,
  type EstadoSeleccion,
  type PuntoDeGrilla,
} from "../utils/seleccionGrilla";
import CampoFecha from "../components/CampoFecha";
import FiltroReservas from "../components/FiltroReservas";
import SelectorCancha from "../components/SelectorCancha";
import { FiltrosEstadoPago } from "../components/FiltrosEstadoPago";
import {
  MENSAJE_SIN_COINCIDENCIAS,
  ROTULOS_ETIQUETA_DE_PAGO,
  etiquetasDePago,
  filtrarPorEstadoYPago,
  type FiltroEstadoPanel,
  type FiltroPago,
} from "../utils/filtroEstadoPago";
import {
  FILTRO_TODAS,
  consultaDelFiltro,
  mensajeSinReservas,
  periodoDelFiltro,
  type FiltroDePeriodo,
  type FiltroReservas as FiltroHistorial,
} from "../utils/filtroReservas";
import {
  ALTO_TARJETA_GRILLA,
  ANCHO_COLUMNA_HORARIO,
  RELLENO_CELDA_GRILLA,
  anchoMinimoDeLaGrilla,
  cambiosDeCancha,
  canchasActivas,
  columnasDeLaGrilla,
  opcionesDeCancha,
  reemplazarCancha,
  reemplazarHorarios,
  textoConfirmacionDesactivar,
} from "../utils/canchasPanel";
import {
  estadoSenaPanel,
  formatearMonto,
  muestraCobro,
  reemplazarReserva,
  resumenDeCobro,
  textoConfirmacionBorrarCobro,
  type EstadoSenaPanel,
} from "../utils/cobroPanel";

// Vista del dueño (RES-016) con los datos de cobro (PAG-032). `paymentMethod`
// no se declara: es un dato heredado que no informa cómo se cobró (ADM-012).
interface AdminBooking extends CobroReservaAdmin {
  id: string;
  courtId: string;
  startTime: string;
  endTime: string;
  status: EstadoAgenda;
  totalPrice: string | number;
  // Solo un bloqueo (`BLOCKED`) trae nota y serie (RES-041, D13).
  nota?: string | null;
  serieId?: string | null;
  court: {
    id?: string;
    name: string;
    sport: string;
  };
  user?: {
    id?: string;
    firstName?: string;
    lastName?: string;
    email: string;
    phone?: string | null;
  } | null;
  // Reserva de invitado (ADM-016): `userId` y `user` vienen nulos.
  userId?: string | null;
  guestFirstName?: string | null;
  guestLastName?: string | null;
  guestPhone?: string | null;
  guestEmail?: string | null;
  depositAmount?: number | null;
  depositStatus?: EstadoSena | null;
  // Pagos registrados y reembolso pendiente (ADM-017).
  payments?: BookingPayment[];
  refundDue?: "REQUIRED" | "AT_DISCRETION" | null;
}

const ETIQUETAS_ESTADO: Record<EstadoAgenda, string> = {
  BLOCKED: "Bloqueado",
  PENDING: "Pendiente",
  CONFIRMED: "Confirmada",
  CANCELLED: "Cancelada",
  COMPLETED: "Jugada",
  EXPIRED: "Vencida",
};

// Mismas transiciones que admite el backend: una reserva terminal no se cancela (ADM-013, RES-022);
// un bloqueo tampoco: se libera (ADM-051).
const sePuedeCancelar = (estado: EstadoAgenda): boolean =>
  estado === "PENDING" || estado === "CONFIRMED";

// Decisión de la 7.3: con un cobro en el lugar, la seña pendiente figura como cobrada.
const ETIQUETAS_SENA: Record<EstadoSenaPanel, string> = {
  PENDING: "Seña pendiente",
  PAID: "Seña pagada",
  REFUNDED: "Seña reembolsada",
  COBRADO_EN_LUGAR: "Cobrado en el lugar",
};

const esInvitado = (reserva: AdminBooking): boolean => !reserva.user;

const nombreDelInvitado = (reserva: AdminBooking): string =>
  `${reserva.guestFirstName ?? ""} ${reserva.guestLastName ?? ""}`.trim() ||
  "Invitado";

// Nombre del titular para el detalle y los nombres accesibles (igual al de la tarjeta).
const nombreDeLaReserva = (reserva: AdminBooking): string =>
  reserva.user
    ? `${reserva.user.firstName || ""} ${reserva.user.lastName || ""}`.trim() ||
      reserva.user.email.split("@")[0]
    : nombreDelInvitado(reserva);

interface ContactoReserva {
  telefono: string;
  nombre: string;
}

// Único punto que decide quién es contactable (ADM-016). La reserva cargada por el
// propio dueño queda a su nombre (RES-016), así que no se ofrece contactarse a sí mismo.
const contactoDeReserva = (
  reserva: AdminBooking,
  idUsuarioActual: string | undefined,
): ContactoReserva | null => {
  if (esInvitado(reserva)) {
    return reserva.guestPhone
      ? {
          telefono: reserva.guestPhone,
          nombre: reserva.guestFirstName?.trim() || nombreDelInvitado(reserva),
        }
      : null;
  }
  if (!reserva.user?.phone || reserva.userId === idUsuarioActual) return null;
  return {
    telefono: reserva.user.phone,
    nombre: reserva.user.firstName?.trim() || "jugador",
  };
};

const VALORES_ALTA_CANCHA: ValoresFormularioCancha = {
  complexId: "",
  name: "",
  sport: "",
  surface: "SINTETICO",
  precio: "",
  isIndoor: false,
};

const EtiquetaInvitado: React.FC = () => (
  <span
    className={`text-[9px] py-0.5 font-bold uppercase ${clasesInsignia(TONO_INVITADO)}`}
  >
    Invitado
  </span>
);

const EtiquetaSena: React.FC<{ reserva: AdminBooking }> = ({ reserva }) => {
  const estado = estadoSenaPanel(
    reserva.depositStatus,
    reserva.medioCobroLugar,
  );
  if (!estado) return null;
  const monto =
    reserva.depositAmount != null
      ? ` ${formatearMonto(reserva.depositAmount)}`
      : "";
  return (
    <span
      className={`text-[9px] py-0.5 font-bold uppercase ${clasesInsignia(TONO_SENA[estado])}`}
    >
      {ETIQUETAS_SENA[estado]}
      {monto}
    </span>
  );
};

// Misma regla que el filtro por pago (ADM-013 y ADM-064).
const EtiquetasDePago: React.FC<{ reserva: AdminBooking }> = ({ reserva }) =>
  etiquetasDePago(reserva).map((etiqueta) => (
    <span
      key={etiqueta}
      className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-control border whitespace-nowrap ${clasesEtiquetaDePago(etiqueta)}`}
    >
      {ROTULOS_ETIQUETA_DE_PAGO[etiqueta]}
    </span>
  ));

const BotonWhatsApp: React.FC<{
  contacto: ContactoReserva | null;
  reserva: AdminBooking;
  /** Solo el icono, para la tarjeta de la grilla (ADM-016). */
  compacto?: boolean;
}> = ({ contacto, reserva, compacto = false }) => {
  if (!contacto) return null;
  const enlace = armarEnlaceWhatsApp({
    telefono: contacto.telefono,
    nombreInvitado: contacto.nombre,
    nombreCancha: reserva.court?.name || "la cancha",
    inicio: reserva.startTime,
  });
  if (!enlace) return null;
  if (compacto) {
    const etiqueta = `Contactar a ${nombreDeLaReserva(reserva)} por WhatsApp`;
    return (
      <a
        href={enlace}
        target="_blank"
        rel="noopener noreferrer"
        className="relative z-[1] inline-flex size-[24px] items-center justify-center rounded-control text-acento-texto transition hover:bg-acento/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-acento"
        title={etiqueta}
        aria-label={etiqueta}
      >
        <MessageCircle className="size-3.5" aria-hidden="true" />
      </a>
    );
  }
  return (
    <a
      href={enlace}
      target="_blank"
      rel="noopener noreferrer"
      className="p-1 hover:bg-acento/10 text-texto rounded-control transition inline-flex items-center gap-1"
      title="Contactar por WhatsApp"
    >
      <MessageCircle className="w-3.5 h-3.5" />
      <span className="text-[10px] font-semibold">WhatsApp</span>
    </a>
  );
};

const ETIQUETAS_REEMBOLSO: Record<RefundReason, string> = {
  AMOUNT_MISMATCH: "Reembolso obligatorio: monto no coincide",
  SLOT_TAKEN: "Reembolso obligatorio: pago sin turno",
  PAID_AFTER_CANCEL: "Reembolso obligatorio: pagó después de cancelar",
  DUPLICATE_PAYMENT: "Reembolso obligatorio: pago duplicado",
  OWNER_DISCRETION: "Seña sin reembolsar: a criterio del canchero",
};

// Métodos UTC nativos (AGENTS.md): toLocaleString dependía del navegador y mostraba 03:56 en vez de 15:56
const formatearFechaUTC = (iso: string): string => formatearTurnoUTC(iso);

interface ListaPagosProps {
  pagos: BookingPayment[];
  reembolsando: string | null;
  onReembolsar: (pago: BookingPayment) => void;
}

const ListaPagos: React.FC<ListaPagosProps> = ({
  pagos,
  reembolsando,
  onReembolsar,
}) => {
  if (pagos.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1.5 border-t border-borde pt-2">
      {pagos.map((pago) => {
        const pendiente = pago.refundReason !== null && pago.refundedAt === null;
        return (
          <li
            key={pago.id}
            className="flex flex-wrap items-center gap-2 text-xs text-texto"
          >
            <span className="font-semibold text-texto-fuerte">
              {formatearMonto(pago.amount)}
            </span>
            <span className="text-texto-suave">Pago MP {pago.mpPaymentId}</span>
            {pago.refundedAt !== null ? (
              <span
                className={`text-[10px] py-0.5 font-bold ${clasesInsignia("devuelto")}`}
              >
                Reembolsado el {formatearFechaUTC(pago.refundedAt)}
              </span>
            ) : pago.refundReason ? (
              <span
                className={`text-[10px] py-0.5 font-bold ${clasesInsignia(
                  pago.refundReason === "OWNER_DISCRETION" ? "aviso" : "error",
                )}`}
              >
                {ETIQUETAS_REEMBOLSO[pago.refundReason]}
              </span>
            ) : (
              <span
                className={`text-[10px] py-0.5 font-bold ${clasesInsignia("exito")}`}
              >
                Pago válido
              </span>
            )}
            {pendiente && (
              <button
                type="button"
                onClick={() => onReembolsar(pago)}
                disabled={reembolsando !== null}
                className="px-2 py-1 bg-superficie hover:bg-superficie-alta text-texto border border-neutro text-[11px] font-semibold rounded-control transition flex items-center gap-1 disabled:opacity-50"
              >
                <Undo2 className="w-3 h-3" />
                {reembolsando === pago.id ? "Reembolsando..." : "Reembolsar"}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export const AdminDashboard: React.FC = () => {
  const { user: usuarioActual } = useAuth();

  // Al volver de Mercado Pago (`?mercadopago=conectado|error`) abre esa pestaña (ADM-022).
  const [activeTab, setActiveTab] = useState<
    "estadisticas" | "grid" | "courts" | "bookings" | "mercadopago"
  >(() => {
    const resultado = new URLSearchParams(window.location.search).get(
      "mercadopago",
    );
    return resultado === "conectado" || resultado === "error"
      ? "mercadopago"
      : "grid";
  });

  // Política de cobro (ADM-024): vuelve a consultar Mercado Pago si la pestaña lo desconecta.
  const [versionConexion, setVersionConexion] = useState(0);

  // Estadísticas (ADM-033): sube tras una acción que mueve dinero o estados y lo vuelve a pedir.
  const [versionResumen, setVersionResumen] = useState(0);
  const refrescarResumen = () => setVersionResumen((v) => v + 1);

  // Filtro de la pestaña "Estadísticas" (ADM-039): "Día" con el día actual del negocio; se conserva al cambiar de pestaña.
  const [filtroTablero, setFiltroTablero] = useState<FiltroDePeriodo>(() => ({
    modo: "dia",
    fecha: fechaDelNegocio(new Date()),
  }));

  // Canchas
  const [complejos, setComplejos] = useState<ComplejoAdmin[]>([]);
  // Complejo elegido: el alta de cancha y el porcentaje de seña se aplican a este (ADM-009).
  const [complexId, setComplexId] = useState("");
  const courts: CanchaAdmin[] = complejos.flatMap((complejo) => complejo.courts);
  // Desactivar y reactivar (CAN-019)
  const [canchaEnCurso, setCanchaEnCurso] = useState<string | null>(null);
  const [errorCanchas, setErrorCanchas] = useState<string | null>(null);
  // Edición (CAN-018): copia de la cancha al abrir, contra la que se calculan los cambios.
  const [canchaEditada, setCanchaEditada] = useState<CanchaAdmin | null>(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null);
  // Cancha cuyo editor de horarios está abierto (ADM-047); se deriva del listado para ver el horario vigente.
  const [idCanchaHorarios, setIdCanchaHorarios] = useState<string | null>(null);
  const canchaHorarios = courts.find((c) => c.id === idCanchaHorarios);

  // Grilla Diaria de Turnos
  const [selectedDate, setSelectedDate] = useState<string>(() =>
    fechaDelNegocio(new Date()),
  );
  const [dailyBookings, setDailyBookings] = useState<AdminBooking[]>([]);
  const [loadingDaily, setLoadingDaily] = useState(true);
  const [refreshGridKey, setRefreshGridKey] = useState(0);
  // Fecha de la agenda en pantalla: la grilla se dibuja con ella mientras llega la nueva (ADM-012).
  const [fechaCargada, setFechaCargada] = useState<string | null>(null);
  const [fechaConError, setFechaConError] = useState<string | null>(null);
  // Solo un cambio de fecha funde la grilla nueva; entrar a la pestaña, no.
  const [fundirGrilla, setFundirGrilla] = useState(false);

  // Detalle de una reserva de la grilla (ADM-045): solo el id; la reserva se deriva de la agenda.
  const [idReservaDetalle, setIdReservaDetalle] = useState<string | null>(null);
  // Detalle de un bloqueo (ADM-051), aparte del de reservas; la ventana también se deriva de la agenda.
  const [idBloqueoDetalle, setIdBloqueoDetalle] = useState<string | null>(null);
  // Aviso del panel bajo la barra de la grilla ("Se liberó 1 turno.").
  const [avisoGrilla, setAvisoGrilla] = useState<string | null>(null);
  // Ahora del negocio (hora de reloj con rótulo UTC) para saber si un turno ya empezó (D18); se
  // actualiza cada 30 s dentro del callback del intervalo, no en el cuerpo del efecto.
  const [ahoraNegocio, setAhoraNegocio] = useState<Date>(() => horaDelNegocio(new Date()));
  useEffect(() => {
    const intervalo = setInterval(() => setAhoraNegocio(horaDelNegocio(new Date())), 30_000);
    return () => clearInterval(intervalo);
  }, []);

  // Modo "Bloquear turnos" (ADM-048) y su selección (ADM-049): estado del panel, no persiste.
  const [modoBloqueo, setModoBloqueo] = useState(false);
  const [seleccion, setSeleccion] = useState<EstadoSeleccion>(SELECCION_VACIA);
  // Barra flotante (ADM-050): si la selección se completó con el teclado el foco pasa a su nota, y su alto
  // se guarda para dejar un espaciador al final de la página.
  const [enfocarNota, setEnfocarNota] = useState(false);
  const [altoBarra, setAltoBarra] = useState(0);

  // Modal Cargar Turno Manual
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);

  // `Esc` del modo (D17): con una selección en curso solo la cancela; sin ella sale del modo. Con un diálogo
  // abierto no actúa (el diálogo se cierra solo). El estado cambia en el manejador, no en el cuerpo del efecto.
  const botonModoBloqueoRef = useRef<HTMLButtonElement | null>(null);
  const haySeleccion = seleccion.fase !== "vacia";
  useEffect(() => {
    if (!modoBloqueo) return;
    const alPulsarTecla = (evento: KeyboardEvent) => {
      if (evento.key !== "Escape" || isManualModalOpen) return;
      if (document.querySelector("dialog[open]")) return;
      if (haySeleccion) setSeleccion(SELECCION_VACIA);
      else {
        setModoBloqueo(false);
        // Con el foco en una celda que deja de ser interactiva el foco caería en `body`: vuelve al botón del modo.
        botonModoBloqueoRef.current?.focus();
      }
    };
    document.addEventListener("keydown", alPulsarTecla);
    return () => document.removeEventListener("keydown", alPulsarTecla);
  }, [modoBloqueo, haySeleccion, isManualModalOpen]);
  const [manualCourtId, setManualCourtId] = useState("");
  // Inicio (ISO) del turno elegido; el turno efectivo se deriva en cada render.
  const [manualTime, setManualTime] = useState("");
  const [manualLoading, setManualLoading] = useState(false);
  const [manualError, setManualError] = useState<string | null>(null);
  // Cancha efectiva del turno manual: la elegida solo si sigue activa; si no, la primera activa (ADM-012).
  const canchasParaTurnoManual = canchasActivas(courts);
  const canchaManual = canchasParaTurnoManual.some((c) => c.id === manualCourtId)
    ? manualCourtId
    : (canchasParaTurnoManual[0]?.id ?? "");
  // Turnos de la cancha efectiva en la fecha elegida (ADM-012, CAN-022) y turno efectivo: el elegido
  // si sigue en la lista de la cancha, si no el primero.
  const turnosManual: TurnoDelDia[] = turnosDelDia(
    courts.find((c) => c.id === canchaManual)?.schedules ?? [],
    selectedDate,
  );
  const turnoManual: TurnoDelDia | undefined =
    turnosManual.find((t) => t.inicio === manualTime) ?? turnosManual[0];

  // Historial de Todas las Reservas
  const [allBookings, setAllBookings] = useState<AdminBooking[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);
  // Filtro por la fecha del turno (ADM-013): "Todas" al abrir, sin parámetros.
  const [filtroHistorial, setFiltroHistorial] =
    useState<FiltroHistorial>(FILTRO_TODAS);
  // Cancha elegida en el historial (ADM-013), aparte del filtro: "" = todas las canchas.
  const [canchaHistorial, setCanchaHistorial] = useState("");
  // Filtros por estado y por pago (ADM-064): no piden datos y se conservan al cambiar de pestaña.
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstadoPanel>("TODAS");
  const [filtroPago, setFiltroPago] = useState<FiltroPago>("TODOS");
  // Falló la carga de las canchas o la del historial (ADM-013).
  const [errorListaCanchas, setErrorListaCanchas] = useState(false);
  const [errorHistorial, setErrorHistorial] = useState(false);
  const consultaHistorial = consultaDelFiltro(filtroHistorial, canchaHistorial);
  // Las estadísticas son de todo el negocio: su título lo aclara con una cancha elegida (ADM-035).
  const periodoHistorial = periodoDelFiltro(
    filtroHistorial,
    canchaHistorial !== "",
  );
  const opcionesCancha = opcionesDeCancha(complejos);
  // Nombre de la cancha elegida (sin complejo ni "(inactiva)") para los mensajes de lista vacía.
  const nombreCanchaHistorial = canchaHistorial
    ? courts.find((cancha) => cancha.id === canchaHistorial)?.name
    : undefined;

  // Reembolso manual por pago (ADM-017)
  const [reembolsando, setReembolsando] = useState<string | null>(null);

  // Cobro en el lugar (ADM-025): reserva con una acción en curso y último error.
  const [cobroEnCurso, setCobroEnCurso] = useState<string | null>(null);
  const [errorCobro, setErrorCobro] = useState<{
    idReserva: string;
    mensaje: string;
  } | null>(null);
  const [avisoReembolso, setAvisoReembolso] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Porcentaje de seña del complejo (ADM-018)
  const [depositPercent, setDepositPercent] = useState<number | null>(null);
  const [depositInput, setDepositInput] = useState("");
  const [depositSaving, setDepositSaving] = useState(false);
  const [depositFeedback, setDepositFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  // Alta de cancha (CAN-014)
  const [formLoading, setFormLoading] = useState(false);
  const [errorAlta, setErrorAlta] = useState<string | null>(null);
  const [exitoAlta, setExitoAlta] = useState<string | null>(null);

  // 1. Cargar las canchas existentes al montar. El resumen del mes tiene su propia carga
  // (TableroEstadisticas), así que un fallo de una no vacía la otra (ADM-011).
  useEffect(() => {
    let isMounted = true;

    api
      .get<ComplejoAdmin[]>("/admin/complexes")
      .then((complejosRes) => {
        if (isMounted) {
          const complejosCargados = complejosRes.data;
          setComplejos(complejosCargados);
          if (complejosCargados.length > 0) {
            setComplexId(complejosCargados[0].id);
          }
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          console.error("Error al cargar las canchas:", err);
          setErrorListaCanchas(true);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Cargar grilla diaria
  useEffect(() => {
    let isMounted = true;

    if (activeTab === "grid" && selectedDate) {
      api
        .get<AdminBooking[]>(`/bookings/admin/daily?date=${selectedDate}`)
        .then((res) => {
          if (isMounted) {
            setDailyBookings(res.data);
            setFechaCargada(selectedDate);
            setFechaConError(null);
          }
        })
        .catch((err: unknown) => {
          if (isMounted) {
            console.error("Error al cargar turnos del día:", err);
            // La agenda de otra fecha se descarta; la de la misma fecha se conserva.
            setFechaConError(selectedDate);
            setFechaCargada((previa) => (previa === selectedDate ? previa : null));
          }
        })
        .finally(() => {
          if (isMounted) {
            setLoadingDaily(false);
          }
        });
    }

    return () => {
      isMounted = false;
    };
  }, [activeTab, selectedDate, refreshGridKey]);

  // 3. Cargar historial completo de reservas
  useEffect(() => {
    let isMounted = true;

    if (activeTab === "bookings") {
      api
        .get<AdminBooking[]>(`/bookings/admin/all${consultaHistorial}`)
        .then((res) => {
          if (isMounted) {
            setAllBookings(res.data);
            setErrorHistorial(false);
          }
        })
        .catch((err: unknown) => {
          if (isMounted) {
            console.error("Error al obtener reservas:", err);
            // No se deja la lista anterior bajo el filtro nuevo (ADM-013).
            setAllBookings([]);
            setErrorHistorial(true);
          }
        })
        .finally(() => {
          if (isMounted) {
            setLoadingBookings(false);
          }
        });
    }

    return () => {
      isMounted = false;
    };
  }, [activeTab, consultaHistorial]);

  // 4. Cargar el porcentaje de seña del complejo (ADM-018)
  useEffect(() => {
    if (!complexId) return;
    let isMounted = true;

    api
      .get<{ id: string; depositPercent: number }>(
        `/admin/complexes/${complexId}/deposit-percent`,
      )
      .then((res) => {
        if (isMounted) {
          setDepositPercent(res.data.depositPercent);
          setDepositInput(String(res.data.depositPercent));
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          setDepositFeedback({
            type: "error",
            message: mensajeDeError(
              err,
              "No se pudo cargar el porcentaje de seña.",
            ),
          });
        }
      });

    return () => {
      isMounted = false;
    };
  }, [complexId]);

  // Elegir complejo (ADM-009): la seña se recarga para el complejo nuevo
  const handleSelectComplex = (idComplejo: string) => {
    setComplexId(idComplejo);
    setDepositPercent(null);
    setDepositInput("");
    setDepositFeedback(null);
  };

  // Guardar el porcentaje de seña (ADM-018): entero de 1 a 100
  const handleSaveDepositPercent = async (e: React.FormEvent) => {
    e.preventDefault();
    const texto = depositInput.trim();
    const valor = Number(texto);
    if (texto === "" || !Number.isInteger(valor) || valor < 1 || valor > 100) {
      setDepositFeedback({
        type: "error",
        message: "Ingresá un número entero entre 1 y 100.",
      });
      return;
    }

    setDepositSaving(true);
    setDepositFeedback(null);
    try {
      const res = await api.patch<{ id: string; depositPercent: number }>(
        `/admin/complexes/${complexId}/deposit-percent`,
        { depositPercent: valor },
      );
      setDepositPercent(res.data.depositPercent);
      setDepositInput(String(res.data.depositPercent));
      setDepositFeedback({
        type: "success",
        message: `Porcentaje de seña actualizado: ${res.data.depositPercent}%.`,
      });
    } catch (err: unknown) {
      // Se conserva el valor anterior en el campo.
      setDepositInput(depositPercent === null ? "" : String(depositPercent));
      setDepositFeedback({
        type: "error",
        message: mensajeDeError(
          err,
          "No se pudo guardar el porcentaje de seña.",
        ),
      });
    } finally {
      setDepositSaving(false);
    }
  };

  // Reembolsar un pago (ADM-017): mueve plata real, pide confirmación
  const handleRefundPayment = async (
    bookingId: string,
    pago: BookingPayment,
  ) => {
    const confirmar = window.confirm(
      `¿Reembolsar ${formatearMonto(pago.amount)} del pago ${pago.mpPaymentId} en Mercado Pago? Esta acción devuelve el dinero al pagador y no se puede deshacer.`,
    );
    if (!confirmar) return;

    setReembolsando(pago.id);
    setAvisoReembolso(null);
    try {
      const res = await api.post<AdminBooking>(
        `/payments/admin/payments/${pago.id}/refund`,
      );
      setAllBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, ...res.data } : b)),
      );
      refrescarResumen();
      setAvisoReembolso({
        type: "success",
        message: `Pago ${pago.mpPaymentId} reembolsado.`,
      });
    } catch (err: unknown) {
      setAvisoReembolso({
        type: "error",
        message: mensajeDeError(err, "No se pudo reembolsar el pago."),
      });
    } finally {
      setReembolsando(null);
    }
  };

  // Registrar, cambiar o borrar el cobro en el lugar (ADM-025). La respuesta es la
  // vista del dueño: se aplica en la grilla y en el historial sin recargar. Ante un
  // error se muestra el `detail` y se conserva lo anterior.
  const aplicarCambioDeCobro = async (
    idReserva: string,
    pedido: () => Promise<AdminBooking>,
    porDefecto: string,
  ) => {
    setCobroEnCurso(idReserva);
    setErrorCobro(null);
    try {
      const actualizada = await pedido();
      setDailyBookings((prev) => reemplazarReserva(prev, actualizada));
      setAllBookings((prev) => reemplazarReserva(prev, actualizada));
      refrescarResumen();
    } catch (err: unknown) {
      setErrorCobro({ idReserva, mensaje: mensajeDeError(err, porDefecto) });
    } finally {
      setCobroEnCurso(null);
    }
  };

  const handleRegistrarCobro = (idReserva: string, medio: MedioCobro) => {
    const cuerpo: RegistrarCobroPayload = { medio };
    void aplicarCambioDeCobro(
      idReserva,
      async () =>
        (await api.put<AdminBooking>(`/bookings/admin/${idReserva}/cobro`, cuerpo))
          .data,
      "No se pudo guardar el cobro.",
    );
  };

  const handleBorrarCobro = (idReserva: string, medio: MedioCobro) => {
    if (!window.confirm(textoConfirmacionBorrarCobro(medio))) return;
    void aplicarCambioDeCobro(
      idReserva,
      async () =>
        (await api.delete<AdminBooking>(`/bookings/admin/${idReserva}/cobro`))
          .data,
      "No se pudo borrar el cobro.",
    );
  };

  // Datos de cobro y acciones de una reserva, iguales en la grilla y en el historial.
  const renderCobro = (reserva: AdminBooking) => (
    <CobroReserva
      estado={reserva.status}
      cobro={reserva}
      ocupado={cobroEnCurso !== null}
      procesando={cobroEnCurso === reserva.id}
      error={errorCobro?.idReserva === reserva.id ? errorCobro.mensaje : null}
      onRegistrar={(medio) => handleRegistrarCobro(reserva.id, medio)}
      onBorrar={() =>
        reserva.medioCobroLugar &&
        handleBorrarCobro(reserva.id, reserva.medioCobroLugar)
      }
    />
  );

  // Cambiar estado en la grilla diaria
  const handleDailyStatusChange = async (
    bookingId: string,
    status: "CONFIRMED" | "COMPLETED" | "CANCELLED",
  ) => {
    try {
      await api.patch(`/bookings/admin/${bookingId}/status`, { status });
      setIdReservaDetalle(null);
      setLoadingDaily(true);
      setRefreshGridKey((prev) => prev + 1);
      refrescarResumen();
    } catch (err: unknown) {
      console.error("Error al actualizar estado:", err);
      alert(
        mensajeDeError(err, "No se pudo actualizar el estado de la reserva."),
      );
    }
  };

  // Liberar un bloqueo o sus siguientes de la serie (ADM-051). Devuelve el mensaje de error si la ventana
  // debe seguir abierta, o `null` si salió bien o si el bloqueo ya no existía (404: aviso y recarga).
  const liberarBloqueo = async (
    idBloqueo: string,
    alcance: AlcanceLiberacion,
  ): Promise<string | null> => {
    const ruta =
      alcance === "serie"
        ? `/bookings/admin/bloqueos/${idBloqueo}/serie`
        : `/bookings/admin/bloqueos/${idBloqueo}`;
    try {
      const res = await api.delete<ResultadoLiberacion>(ruta);
      const { liberados } = res.data;
      setAvisoGrilla(liberados === 1 ? "Se liberó 1 turno." : `Se liberaron ${liberados} turnos.`);
      setIdBloqueoDetalle(null);
      setLoadingDaily(true);
      setRefreshGridKey((prev) => prev + 1);
      return null;
    } catch (err: unknown) {
      if (isAxiosError(err) && err.response?.status === 404) {
        setAvisoGrilla(mensajeDeError(err, "El bloqueo ya no existe."));
        setIdBloqueoDetalle(null);
        setLoadingDaily(true);
        setRefreshGridKey((prev) => prev + 1);
        return null;
      }
      console.error("Error al liberar el bloqueo:", err);
      return mensajeDeError(err, "No se pudo liberar el turno.");
    }
  };

  // Crear turno manual
  const handleCreateManualBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canchaManual || !turnoManual) return;

    setManualLoading(true);
    setManualError(null);

    try {
      // Se envía el turno tal como lo informa el horario de la cancha, con su fin real (ADM-012).
      await api.post("/bookings/admin/create", {
        courtId: canchaManual,
        startTime: turnoManual.inicio,
        endTime: turnoManual.fin,
      });

      setIsManualModalOpen(false);
      setIdReservaDetalle(null);
      setLoadingDaily(true);
      setRefreshGridKey((prev) => prev + 1);
      refrescarResumen();
    } catch (err: unknown) {
      if (isAxiosError<{ detail?: string; message?: string }>(err)) {
        setManualError(
          err.response?.data?.detail ||
            err.response?.data?.message ||
            "Error al registrar la reserva manual.",
        );
      } else {
        setManualError("Error inesperado al registrar la reserva manual.");
      }
    } finally {
      setManualLoading(false);
    }
  };

  // Crear cancha
  const handleCreateCourt = async (datos: DatosCancha): Promise<boolean> => {
    setFormLoading(true);
    setErrorAlta(null);
    setExitoAlta(null);

    try {
      const res = await api.post<Court>("/admin/courts", {
        ...datos,
        // El complejo del alta es el del selector compartido con la seña (ADM-015).
        complexId: complexId || undefined,
        isActive: true,
      });

      setExitoAlta("¡Cancha creada correctamente en el sistema!");
      setComplejos((prev) =>
        prev.map((complejo) =>
          complejo.id === res.data.complexId
            ? {
                ...complejo,
                courts: [
                  ...complejo.courts,
                  { ...res.data, reservasFuturas: 0, schedules: [] },
                ],
              }
            : complejo,
        ),
      );
      return true;
    } catch (err: unknown) {
      setErrorAlta(mensajeDeError(err, "Error al crear la cancha."));
      return false;
    } finally {
      setFormLoading(false);
    }
  };

  const handleAbrirEdicion = (cancha: CanchaAdmin) => {
    setErrorEdicion(null);
    setCanchaEditada(cancha);
  };

  // Guardar la edición: se envía solo lo que cambió (CAN-018)
  const handleGuardarEdicion = async (datos: DatosCancha): Promise<boolean> => {
    if (!canchaEditada) return false;
    const cambios = cambiosDeCancha(canchaEditada, datos);
    if (Object.keys(cambios).length === 0) {
      setCanchaEditada(null);
      return true;
    }

    setGuardandoEdicion(true);
    setErrorEdicion(null);
    try {
      const res = await api.patch<Court>(
        `/admin/courts/${canchaEditada.id}`,
        cambios,
      );
      setComplejos((prev) => reemplazarCancha(prev, res.data));
      setCanchaEditada(null);
      return true;
    } catch (err: unknown) {
      setErrorEdicion(mensajeDeError(err, "No se pudo guardar la cancha."));
      return false;
    } finally {
      setGuardandoEdicion(false);
    }
  };

  // Cambiar el estado de una cancha y reflejar la respuesta del servidor (CAN-019)
  const cambiarEstadoCancha = async (idCancha: string, isActive: boolean) => {
    const res = await api.patch<Court>(`/admin/courts/${idCancha}`, {
      isActive,
    });
    setComplejos((prev) => reemplazarCancha(prev, res.data));
  };

  // Desactivar: la cifra de la confirmación se relee en el momento (CAN-019)
  const handleDesactivarCancha = async (idCancha: string) => {
    setCanchaEnCurso(idCancha);
    setErrorCanchas(null);
    try {
      const res = await api.get<ComplejoAdmin[]>("/admin/complexes");
      setComplejos(res.data);
      const cancha = res.data
        .flatMap((complejo) => complejo.courts)
        .find((c) => c.id === idCancha);
      if (!cancha) {
        setErrorCanchas("No se encontró la cancha; no se desactivó.");
        return;
      }
      const confirmar = window.confirm(
        textoConfirmacionDesactivar(cancha.name, cancha.reservasFuturas),
      );
      if (!confirmar) return;
      await cambiarEstadoCancha(idCancha, false);
    } catch (err: unknown) {
      setErrorCanchas(mensajeDeError(err, "No se pudo desactivar la cancha."));
    } finally {
      setCanchaEnCurso(null);
    }
  };

  // Reactivar no restringe nada, así que no pide confirmación (CAN-019)
  const handleReactivarCancha = async (idCancha: string) => {
    setCanchaEnCurso(idCancha);
    setErrorCanchas(null);
    try {
      await cambiarEstadoCancha(idCancha, true);
    } catch (err: unknown) {
      setErrorCanchas(mensajeDeError(err, "No se pudo reactivar la cancha."));
    } finally {
      setCanchaEnCurso(null);
    }
  };

  // Cancelar reserva desde historial general
  const handleCancelBooking = async (bookingId: string) => {
    const confirmCancel = window.confirm(
      "¿Seguro que deseás cancelar este turno como administrador?",
    );
    if (!confirmCancel) return;

    try {
      const res = await api.patch<AdminBooking>(
        `/bookings/admin/${bookingId}/status`,
        { status: "CANCELLED" },
      );
      // La respuesta trae el estado, la seña, el reembolso pendiente y los pagos reales.
      setAllBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, ...res.data } : b)),
      );
      // Las tarjetas se vuelven a pedir: un ajuste local fallaba con reservas de otro mes (ADM-014).
      refrescarResumen();
    } catch (err: unknown) {
      console.error("Error al cancelar reserva:", err);
      alert("No se pudo cancelar el turno.");
    }
  };

  // Se deriva en cada render (ADM-064): tras cancelar, cobrar o reembolsar, el filtro se reaplica solo.
  const reservasFiltradas = filtrarPorEstadoYPago(allBookings, filtroEstado, filtroPago);

  const fechaDeLaAgenda = fechaCargada ?? selectedDate;
  const grillaAtrasada = fechaDeLaAgenda !== selectedDate;
  const errorDeLaGrilla =
    !loadingDaily && fechaConError === selectedDate && fechaCargada !== selectedDate;
  // Mientras llega la agenda no admite acciones: una celda "Libre" anterior no puede usarse.
  const estadoDeLaGrilla = { inert: loadingDaily, "aria-busy": loadingDaily };
  const atenuadoDeLaGrilla = grillaAtrasada ? clasesDeAtenuado(true) : "";
  const columnas = columnasDeLaGrilla(courts, dailyBookings);
  // Filas de la grilla (ADM-012): unión de los inicios de turno de las columnas y de las reservas del día.
  const agenda = Array.isArray(dailyBookings) ? dailyBookings : [];
  const turnosPorCancha = new Map<string, TurnoDelDia[]>(
    columnas.map((c) => [c.id, turnosDelDia(c.schedules, fechaDeLaAgenda)]),
  );
  const filasDeHorario = filasDeLaGrilla(turnosPorCancha, agenda);

  // Selección del modo "Bloquear turnos" (ADM-049, D18): la celda de un punto sale de las mismas funciones
  // que dibujan la grilla, así lo que se cuenta es lo que se ve.
  const celdaEnPunto = (punto: PuntoDeGrilla) => {
    const cancha = columnas[punto.columna];
    const minutos = filasDeHorario[punto.fila];
    return cancha && minutos !== undefined
      ? celdaDeLaGrilla(minutos, cancha, turnosPorCancha.get(cancha.id) ?? [], agenda)
      : null;
  };
  const esPuntoSeleccionable = (punto: PuntoDeGrilla): boolean => {
    const celda = celdaEnPunto(punto);
    return celda !== null && esSeleccionable(celda, ahoraNegocio);
  };
  const rectanguloSeleccionado = modoBloqueo ? rectanguloDeLaSeleccion(seleccion) : null;
  const cantidadSeleccionada = rectanguloSeleccionado
    ? turnosDelRectangulo(rectanguloSeleccionado, filasDeHorario, columnas, esPuntoSeleccionable)
        .length
    : 0;
  const elegirPunto = (punto: PuntoDeGrilla, porTeclado = false) => {
    const resultado = elegirCelda(
      seleccion,
      punto,
      (rectangulo) =>
        turnosDelRectangulo(rectangulo, filasDeHorario, columnas, esPuntoSeleccionable).length,
    );
    setEnfocarNota(porTeclado && resultado.estado.fase === "completa");
    setSeleccion(resultado.estado);
    setAvisoGrilla(resultado.sinTurnos ? "No hay turnos libres en la selección." : null);
  };
  // Arrastre (ADM-049, D19): el hook traduce el gesto a celdas; aquí solo se actualiza la selección.
  const contenedorGrillaRef = useRef<HTMLDivElement | null>(null);
  const manejadoresDeArrastre = useArrastreSeleccion({
    contenedorRef: contenedorGrillaRef,
    activo: modoBloqueo,
    alCambiarCelda: (inicio, actual) => {
      setAvisoGrilla(null);
      setSeleccion({ fase: "arrastrando", inicio, actual });
    },
    alCompletar: (inicio, fin) => {
      const rectangulo = rectanguloEntre(inicio, fin);
      const hayTurnos =
        turnosDelRectangulo(rectangulo, filasDeHorario, columnas, esPuntoSeleccionable).length > 0;
      setEnfocarNota(false);
      setSeleccion(hayTurnos ? { fase: "completa", rectangulo } : SELECCION_VACIA);
      setAvisoGrilla(hayTurnos ? null : "No hay turnos libres en la selección.");
    },
    alClic: (punto) => elegirPunto(punto),
    alCancelar: () => setSeleccion(SELECCION_VACIA),
  });
  // Barra flotante (ADM-050): aparece con una selección completa de al menos un turno libre.
  const turnosSeleccionados =
    modoBloqueo && seleccion.fase === "completa"
      ? turnosDelRectangulo(seleccion.rectangulo, filasDeHorario, columnas, esPuntoSeleccionable)
      : [];
  const nombreDeCancha = (idCancha: string) =>
    columnas.find((columna) => columna.id === idCancha)?.name ?? "Cancha";
  // Éxito: el resumen va al aviso del panel, la selección se limpia, la grilla se recarga y el modo sigue activo.
  const alConfirmarBloqueo = (resultado: ResultadoBloqueo) => {
    setAvisoGrilla(resumenDelBloqueo(resultado, nombreDeCancha));
    setSeleccion(SELECCION_VACIA);
    setLoadingDaily(true);
    setRefreshGridKey((prev) => prev + 1);
  };
  // Sale del modo y limpia la selección (sin tocar el foco: lo usan el botón del turno manual y las pestañas).
  const salirDelModoBloqueo = () => {
    setSeleccion(SELECCION_VACIA);
    setModoBloqueo(false);
  };

  const alternarModoBloqueo = () => {
    setIdReservaDetalle(null);
    setIdBloqueoDetalle(null);
    setAvisoGrilla(null);
    setSeleccion(SELECCION_VACIA);
    setModoBloqueo((activo) => !activo);
  };

  // Se deriva de la agenda en cada render (ADM-045): tras un cobro la ventana se repinta
  // sin cerrarse, y si la reserva desaparece no se dibuja.
  const reservaDetalle = idReservaDetalle
    ? (dailyBookings.find((reserva) => reserva.id === idReservaDetalle) ?? null)
    : null;
  const contactoDetalle = reservaDetalle
    ? contactoDeReserva(reservaDetalle, usuarioActual?.id)
    : null;

  // Igual para el bloqueo: si desaparece de la agenda (liberado desde otra pestaña) la ventana no se dibuja.
  const bloqueoDetalle = idBloqueoDetalle
    ? (agenda.find(
        (reserva) => reserva.id === idBloqueoDetalle && reserva.status === "BLOCKED",
      ) ?? null)
    : null;

  const irAPestana = (pestana: typeof activeTab) => {
    setIdReservaDetalle(null);
    setIdBloqueoDetalle(null);
    setAvisoGrilla(null);
    setModoBloqueo(false);
    setSeleccion(SELECCION_VACIA);
    setFundirGrilla(false);
    setActiveTab(pestana);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Encabezado Principal */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8 pb-6 border-b border-borde">
        <div className="flex items-center gap-3">
          <Shield className="w-8 h-8 text-acento-texto" />
          <div>
            <h1 className="text-3xl font-bold text-texto-fuerte mb-1">
              Panel Administrativo
            </h1>
            <p className="text-texto-suave text-sm">
              Control de turnos diarios, gestión de canchas y métricas
            </p>
          </div>
        </div>

        {/* Pestañas */}
        <div className="flex min-w-0 max-w-full overflow-x-auto bg-superficie border border-borde p-1 rounded-panel">
          <button
            onClick={() => irAPestana("estadisticas")}
            className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-control text-xs font-bold transition flex items-center gap-2 ${
              activeTab === "estadisticas"
                ? "bg-acento text-sobre-acento"
                : "text-texto-suave hover:text-texto-fuerte"
            }`}
          >
            <ChartColumn className="w-4 h-4" />
            Estadísticas
          </button>
          <button
            onClick={() => irAPestana("grid")}
            className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-control text-xs font-bold transition flex items-center gap-2 ${
              activeTab === "grid"
                ? "bg-acento text-sobre-acento"
                : "text-texto-suave hover:text-texto-fuerte"
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Grilla del Día
          </button>
          <button
            onClick={() => irAPestana("courts")}
            className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-control text-xs font-bold transition flex items-center gap-2 ${
              activeTab === "courts"
                ? "bg-acento text-sobre-acento"
                : "text-texto-suave hover:text-texto-fuerte"
            }`}
          >
            <Layers className="w-4 h-4" />
            Canchas
          </button>
          <button
            onClick={() => irAPestana("bookings")}
            className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-control text-xs font-bold transition flex items-center gap-2 ${
              activeTab === "bookings"
                ? "bg-acento text-sobre-acento"
                : "text-texto-suave hover:text-texto-fuerte"
            }`}
          >
            <Calendar className="w-4 h-4" />
            Todas las Reservas
          </button>
          <button
            onClick={() => irAPestana("mercadopago")}
            className={`shrink-0 whitespace-nowrap px-4 py-2 rounded-control text-xs font-bold transition flex items-center gap-2 ${
              activeTab === "mercadopago"
                ? "bg-acento text-sobre-acento"
                : "text-texto-suave hover:text-texto-fuerte"
            }`}
          >
            <CreditCard className="w-4 h-4" />
            Mercado Pago
          </button>
        </div>
      </div>

      {/* Tablero de estadísticas: un filtro de día o mes, tarjetas y gráficos (ADM-039); no hay resumen sobre las pestañas (ADM-011) */}
      {activeTab === "estadisticas" && (
        <TableroEstadisticas
          filtro={filtroTablero}
          onCambioFiltro={setFiltroTablero}
          version={versionResumen}
        />
      )}

      {/* Datos del negocio (ADM-055), política de cobro con su aviso de Mercado Pago (ADM-024) y tema (ADM-062), solo en la pestaña "Canchas" */}
      {activeTab === "courts" && (
        <div className="mb-10">
          <div className="mb-10">
            <SeccionDatosNegocio />
          </div>
          <div className="mb-10">
            <SeccionPoliticaCobro versionConexion={versionConexion} />
          </div>
          <SeccionTema />
        </div>
      )}

      {/* Aviso del alta de cancha */}
      {exitoAlta && (
        <div
          className={`mb-6 p-4 rounded-panel flex items-center gap-3 text-sm ${clasesAviso("exito")}`}
        >
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{exitoAlta}</span>
        </div>
      )}

      {/* 1. PESTAÑA: GRILLA DIARIA (PANEL CANCHERO) */}
      {activeTab === "grid" && (
        <div className="space-y-6">
          <div className="bg-superficie border border-borde rounded-panel p-4 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-sm font-semibold text-texto">
                Fecha de la grilla:
              </span>
              <CampoFecha
                valor={selectedDate}
                etiqueta="Fecha de la grilla"
                onCambio={(fecha) => {
                  setIdReservaDetalle(null);
                  setIdBloqueoDetalle(null);
                  setAvisoGrilla(null);
                  setModoBloqueo(false);
                  setSeleccion(SELECCION_VACIA);
                  setLoadingDaily(true);
                  setFundirGrilla(true);
                  setSelectedDate(fecha);
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 w-full md:w-auto md:flex-nowrap">
              <button
                onClick={() => {
                  salirDelModoBloqueo();
                  setIsManualModalOpen(true);
                }}
                className="w-full md:w-auto min-h-11 px-4 py-2 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm flex items-center justify-center gap-2 transition"
              >
                <Plus className="w-4 h-4" />
                Cargar Turno Manual
              </button>
              <button
                type="button"
                ref={botonModoBloqueoRef}
                aria-pressed={modoBloqueo}
                onClick={alternarModoBloqueo}
                className={`w-full md:w-auto min-h-11 px-4 py-2 rounded-control text-sm font-bold flex items-center justify-center gap-2 border transition ${
                  modoBloqueo
                    ? "bg-bloqueo border-texto-fuerte text-sobre-acento"
                    : "bg-superficie border-borde-fuerte text-texto hover:border-texto-tenue"
                }`}
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
                Bloquear turnos
                {modoBloqueo && (
                  <span className="rounded-control bg-fondo px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-texto-fuerte">
                    Activo
                  </span>
                )}
              </button>
              <button
                onClick={() => {
                  setIdReservaDetalle(null);
                  setLoadingDaily(true);
                  setRefreshGridKey((prev) => prev + 1);
                }}
                className="flex min-h-11 min-w-11 items-center justify-center p-2 bg-superficie border border-borde-fuerte text-texto hover:text-texto-fuerte rounded-control transition"
                title="Refrescar"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Aviso del panel de la grilla (ADM-051): la región está siempre montada para que se anuncie */}
          <div role="status" aria-live="polite">
            {avisoGrilla && (
              <p
                className={`max-h-64 overflow-y-auto whitespace-pre-line rounded-panel px-4 py-3 text-sm ${clasesAviso("exito")}`}
              >
                {avisoGrilla}
              </p>
            )}
          </div>

          {/* Indicación de uso del modo y anuncio de la cantidad seleccionada (ADM-048, ADM-049) */}
          {modoBloqueo && (
            <div className="space-y-2">
              <p
                className={`rounded-panel px-4 py-3 text-sm ${clasesAviso("bloqueo")}`}
              >
                Elige turnos libres: arrastra sobre la grilla o haz clic en el inicio y luego en el final.
              </p>
              <p
                role="status"
                aria-live="polite"
                className={cantidadSeleccionada > 0 ? "text-sm text-texto" : "sr-only"}
              >
                {cantidadSeleccionada > 0 ? textoDeCantidad(cantidadSeleccionada) : ""}
              </p>
            </div>
          )}

          {/* Estadísticas del día elegido en la grilla (ADM-035) */}
          {selectedDate && (
            <EstadisticasDelPeriodo
              inicio={selectedDate}
              fin={selectedDate}
              titulo={`Resumen del día: ${etiquetaDelDia(selectedDate)}`}
              version={versionResumen}
            />
          )}

          {loadingDaily && fechaCargada === null ? (
            <div className="text-center py-16 text-texto-suave text-sm">
              Cargando grilla del día...
            </div>
          ) : errorDeLaGrilla ? (
            <div
              role="alert"
              className={`rounded-panel p-8 text-center text-sm ${clasesAviso("error")}`}
            >
              No se pudo cargar la grilla del día.
            </div>
          ) : filasDeHorario.length === 0 ? (
            <div
              {...estadoDeLaGrilla}
              className={`text-center py-16 text-texto-suave text-sm ${atenuadoDeLaGrilla}`}
            >
              No hay turnos para este día.
            </div>
          ) : (
            <div
              ref={contenedorGrillaRef}
              {...(modoBloqueo ? manejadoresDeArrastre : {})}
              {...estadoDeLaGrilla}
              className={`max-h-[max(20rem,calc(100dvh-10rem))] overflow-auto bg-superficie border border-borde rounded-panel ${atenuadoDeLaGrilla}`}
            >
              <table
                key={fechaDeLaAgenda}
                className={`w-full table-fixed border-separate border-spacing-0 text-left ${fundirGrilla && !grillaAtrasada ? "entrada-fundido" : ""}`}
                style={{ minWidth: anchoMinimoDeLaGrilla(columnas.length) }}
              >
                <colgroup>
                  <col style={{ width: ANCHO_COLUMNA_HORARIO }} />
                  {columnas.map((c) => (
                    <col key={c.id} />
                  ))}
                </colgroup>
                <thead>
                  <tr>
                    <th className="sticky left-0 top-0 z-30 bg-superficie border-b border-borde py-3 px-4 text-xs font-bold text-texto-suave uppercase tracking-wider">
                      Horario
                    </th>
                    {columnas.map((c) => (
                      <th
                        key={c.id}
                        className="sticky top-0 z-20 min-w-0 bg-superficie border-b border-borde py-3 px-4 text-sm font-bold text-texto-fuerte"
                      >
                        <span className="block truncate" title={c.name}>
                          {c.name}
                        </span>
                        <span
                          className="block truncate text-[10px] text-acento-texto font-normal"
                          title={rotuloDeporte(c.sport)}
                        >
                          {rotuloDeporte(c.sport)}
                        </span>
                        {!c.isActive && (
                          <span className="block text-[10px] text-aviso font-bold uppercase">
                            Inactiva
                          </span>
                        )}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filasDeHorario.map((fila, indiceFila) => {
                    const hora = textoDeMinutos(fila);
                    return (
                    <tr key={fila}>
                      <td className="sticky left-0 z-10 bg-superficie border-b border-borde/60 py-3 px-4 text-xs font-semibold text-texto-suave">
                        <div className="flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5 text-texto-tenue" />
                          {hora} hs
                        </div>
                      </td>
                      {columnas.map((court, indiceColumna) => {
                        const celda = celdaDeLaGrilla(
                          fila,
                          court,
                          turnosPorCancha.get(court.id) ?? [],
                          agenda,
                        );
                        const punto: PuntoDeGrilla = { fila: indiceFila, columna: indiceColumna };
                        const seleccionable = modoBloqueo && esSeleccionable(celda, ahoraNegocio);
                        const marca = modoBloqueo
                          ? marcaDeCelda(rectanguloSeleccionado, punto, seleccionable)
                          : "fuera";
                        const booking =
                          celda.tipo === "reserva" ? celda.reserva : undefined;
                        const contacto = booking
                          ? contactoDeReserva(booking, usuarioActual?.id)
                          : null;

                        return (
                          <td
                            key={court.id}
                            style={{ padding: RELLENO_CELDA_GRILLA }}
                            /* Dentro del modo solo se selecciona: lo que no es "Libre" queda inerte (D17). */
                            inert={modoBloqueo && celda.tipo !== "libre"}
                            className={`min-w-0 border-b border-borde/60${marca === "omitida" ? " opacity-40" : ""}`}
                          >
                            {seleccionable ? (
                              <CeldaLibreSeleccionable
                                cancha={court.name}
                                hora={hora}
                                marca={marca}
                                fila={indiceFila}
                                columna={indiceColumna}
                                onElegir={(porTeclado) => elegirPunto(punto, porTeclado)}
                                onMover={() => setSeleccion((actual) => moverSobre(actual, punto))}
                              />
                            ) : celda.tipo === "bloqueo" ? (
                              <CeldaBloqueoGrilla
                                cancha={court.name}
                                hora={hora}
                                nota={celda.bloqueo.nota ?? null}
                                enSerie={Boolean(celda.bloqueo.serieId)}
                                onAbrir={() => setIdBloqueoDetalle(celda.bloqueo.id)}
                              />
                            ) : booking ? (
                              <TarjetaReservaGrilla
                                nombre={nombreDeLaReserva(booking)}
                                esInvitado={esInvitado(booking)}
                                resumen={resumenDeCobro(booking.status, booking)}
                                precio={formatearMonto(Number(booking.totalPrice))}
                                estado={booking.status}
                                palabraEstado={
                                  booking.status === "PENDING"
                                    ? null
                                    : ETIQUETAS_ESTADO[booking.status]
                                }
                                hora={hora}
                                contacto={
                                  <BotonWhatsApp
                                    contacto={contacto}
                                    reserva={booking}
                                    compacto
                                  />
                                }
                                jugado={
                                  booking.status === "CONFIRMED"
                                    ? "marcar"
                                    : booking.status === "COMPLETED"
                                      ? "desmarcar"
                                      : null
                                }
                                puedeCancelar={sePuedeCancelar(booking.status)}
                                onAbrir={() => setIdReservaDetalle(booking.id)}
                                onJugado={() =>
                                  handleDailyStatusChange(
                                    booking.id,
                                    booking.status === "COMPLETED"
                                      ? "CONFIRMED"
                                      : "COMPLETED",
                                  )
                                }
                                onCancelar={() =>
                                  handleDailyStatusChange(booking.id, "CANCELLED")
                                }
                              />
                            ) : (
                              <div
                                style={{ height: ALTO_TARJETA_GRILLA }}
                                className={`overflow-hidden rounded-control border flex items-center justify-center text-[10px] font-medium ${
                                  celda.tipo === "enCurso"
                                    ? "border-dashed border-borde-fuerte bg-fondo/60 text-texto-tenue"
                                    : celda.tipo === "fueraDeHorario"
                                      ? "border-superficie bg-[repeating-linear-gradient(135deg,transparent_0_6px,var(--color-borde)_6px_12px)] bg-fondo text-texto-tenue"
                                      : "border-dashed border-borde text-texto-tenue"
                                }`}
                              >
                                {celda.tipo === "enCurso"
                                  ? "En curso"
                                  : celda.tipo === "fueraDeHorario"
                                    ? "Fuera de horario"
                                    : celda.tipo === "noDisponible"
                                      ? "No disponible"
                                      : "Libre"}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {turnosSeleccionados.length > 0 && (
            <>
              <div aria-hidden="true" style={{ height: altoBarra }} />
              <BarraBloqueo
                fecha={selectedDate}
                turnos={turnosSeleccionados}
                nombreDeCancha={nombreDeCancha}
                enfocarNota={enfocarNota}
                onAlto={setAltoBarra}
                onCancelar={() => setSeleccion(SELECCION_VACIA)}
                onConfirmado={alConfirmarBloqueo}
              />
            </>
          )}
        </div>
      )}

      {/* 2. PESTAÑA: CANCHAS */}
      {activeTab === "courts" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-1 bg-superficie border border-borde p-6 rounded-panel h-fit">
            <h2 className="text-lg font-bold text-texto-fuerte mb-1 flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-acento-texto" />
              Nueva Cancha
            </h2>
            <p className="text-texto-suave text-xs mb-6">
              Agregá un nuevo espacio al catálogo
            </p>

            {complejos.length > 1 && (
              <div className="mb-4">
                <label
                  htmlFor="selector-complejo"
                  className="block text-xs font-semibold text-texto uppercase mb-2"
                >
                  Complejo
                </label>
                <select
                  id="selector-complejo"
                  value={complexId}
                  onChange={(e) => handleSelectComplex(e.target.value)}
                  className="w-full bg-campo border border-borde-fuerte rounded-control py-2.5 px-3 text-texto-fuerte text-sm focus:outline-none focus:border-acento transition"
                >
                  {complejos.map((complejo) => (
                    <option key={complejo.id} value={complejo.id}>
                      {complejo.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <FormularioCancha
              modo="alta"
              complejos={complejos}
              valoresIniciales={VALORES_ALTA_CANCHA}
              enviando={formLoading}
              error={errorAlta}
              onEnviar={handleCreateCourt}
            />

            <form
              onSubmit={handleSaveDepositPercent}
              className="mt-8 pt-6 border-t border-borde space-y-3"
            >
              <h2 className="text-lg font-bold text-texto-fuerte flex items-center gap-2">
                <Percent className="w-5 h-5 text-acento-texto" />
                Porcentaje de seña
              </h2>
              <p className="text-texto-suave text-xs">
                Vigente: {depositPercent === null ? "—" : `${depositPercent}%`}.
                Aplica a las reservas nuevas de invitados.
              </p>
              {depositFeedback && (
                <div
                  className={`p-3 rounded-panel text-xs ${clasesAviso(
                    depositFeedback.type === "success" ? "exito" : "error",
                  )}`}
                >
                  {depositFeedback.message}
                </div>
              )}
              <div className="flex gap-2">
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={100}
                  step={1}
                  value={depositInput}
                  onChange={(e) => setDepositInput(e.target.value)}
                  disabled={depositPercent === null}
                  aria-label="Porcentaje de seña"
                  className="w-full bg-campo border border-borde-fuerte rounded-control py-2.5 px-3 text-texto-fuerte text-sm focus:outline-none focus:border-acento transition disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={depositSaving || depositPercent === null}
                  className="px-4 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition disabled:opacity-50"
                >
                  {depositSaving ? "Guardando..." : "Guardar"}
                </button>
              </div>
            </form>
          </div>

          <div className="lg:col-span-2">
            <h2 className="text-lg font-bold text-texto-fuerte mb-4">
              Canchas ({courts.length})
            </h2>
            {errorCanchas && (
              <div
                role="alert"
                className={`mb-4 p-3 rounded-panel text-xs ${clasesAviso("error")}`}
              >
                {errorCanchas}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {courts.map((court) => (
                <div
                  key={court.id}
                  className="bg-superficie border border-borde rounded-panel p-4 flex justify-between items-center"
                >
                  <div className="min-w-0 break-words">
                    <h3 className="font-bold text-texto-fuerte text-sm flex items-center gap-2">
                      {court.name}
                      {!court.isActive && (
                        <span
                          className={`text-[9px] py-0.5 font-bold uppercase ${clasesInsignia("aviso")}`}
                        >
                          Inactiva
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-texto-suave mt-0.5">
                      {rotuloDeporte(court.sport)} • {court.surface}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="text-acento-texto font-bold text-sm">
                      ${Number(court.pricePerSlot).toLocaleString("es-AR")}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleAbrirEdicion(court)}
                        disabled={canchaEnCurso !== null}
                        className="px-2 py-1 border text-[11px] font-semibold rounded-control transition disabled:opacity-50 bg-superficie hover:bg-superficie-alta text-texto border-borde-fuerte"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => setIdCanchaHorarios(court.id)}
                        disabled={canchaEnCurso !== null}
                        className="px-2 py-1 border text-[11px] font-semibold rounded-control transition disabled:opacity-50 bg-superficie hover:bg-superficie-alta text-texto border-borde-fuerte"
                      >
                        Horarios
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          court.isActive
                            ? handleDesactivarCancha(court.id)
                            : handleReactivarCancha(court.id)
                        }
                        disabled={canchaEnCurso !== null}
                        className={`px-2 py-1 border text-[11px] font-semibold rounded-control transition disabled:opacity-50 ${
                          court.isActive
                            ? "border-error text-error hover:bg-error/10"
                            : "bg-superficie hover:bg-superficie-alta text-texto border-borde-fuerte"
                        }`}
                      >
                        {canchaEnCurso === court.id
                          ? "Guardando..."
                          : court.isActive
                            ? "Desactivar"
                            : "Reactivar"}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. PESTAÑA: TODAS LAS RESERVAS */}
      {activeTab === "bookings" && (
        <div>
          <FiltroReservas
            filtro={filtroHistorial}
            onCambio={(nuevo) => {
              // El indicador de carga y el aviso se actualizan aquí y no dentro del efecto.
              setLoadingBookings(true);
              setErrorHistorial(false);
              setFiltroHistorial(nuevo);
            }}
          />
          <SelectorCancha
            valor={canchaHistorial}
            opciones={opcionesCancha}
            sinLista={errorListaCanchas}
            onCambio={(idCancha) => {
              setLoadingBookings(true);
              setErrorHistorial(false);
              setCanchaHistorial(idCancha);
            }}
          />
          {/* Estadísticas del período del filtro; en "Todas" no se muestran (ADM-035) */}
          {periodoHistorial && (
            <div className="mb-6">
              <EstadisticasDelPeriodo
                inicio={periodoHistorial.inicio}
                fin={periodoHistorial.fin}
                titulo={periodoHistorial.titulo}
                version={versionResumen}
              />
            </div>
          )}
          <FiltrosEstadoPago
            estado={filtroEstado}
            pago={filtroPago}
            onEstado={setFiltroEstado}
            onPago={setFiltroPago}
          />
          {/* Fuera de la lista: sigue visible aunque la fila reembolsada salga del filtro (ADM-064) */}
          {avisoReembolso && (
            <div
              role={avisoReembolso.type === "success" ? "status" : "alert"}
              className={`mb-3 p-3 rounded-panel text-xs ${clasesAviso(
                avisoReembolso.type === "success" ? "exito" : "error",
              )}`}
            >
              {avisoReembolso.message}
            </div>
          )}
          {loadingBookings ? (
            <div className="py-12 text-center text-texto-suave text-sm">
              Cargando reservas del complejo...
            </div>
          ) : errorHistorial ? (
            <div
              role="alert"
              className={`rounded-panel p-8 text-center text-sm ${clasesAviso("error")}`}
            >
              No se pudieron cargar las reservas.
            </div>
          ) : allBookings.length === 0 ? (
            <div className="bg-superficie border border-borde rounded-panel p-8 text-center text-texto-suave text-sm">
              {mensajeSinReservas(filtroHistorial.modo, nombreCanchaHistorial)}
            </div>
          ) : reservasFiltradas.length === 0 ? (
            <div className="bg-superficie border border-borde rounded-panel p-8 text-center text-texto-suave text-sm">
              {MENSAJE_SIN_COINCIDENCIAS}
            </div>
          ) : (
            <div className="space-y-3">
              {reservasFiltradas.map((b) => {
                const startDate = new Date(b.startTime);
                const dateStr = startDate.toLocaleDateString("es-AR", {
                  timeZone: "UTC",
                });
                const hours = startDate
                  .getUTCHours()
                  .toString()
                  .padStart(2, "0");
                const minutes = startDate
                  .getUTCMinutes()
                  .toString()
                  .padStart(2, "0");
                const contacto = contactoDeReserva(b, usuarioActual?.id);

                return (
                  <div
                    key={b.id}
                    className={`border rounded-panel p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${clasesTarjetaReserva(b.status)}`}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="text-sm font-bold text-texto-fuerte">
                          {b.court?.name || "Cancha"}
                        </span>
                        <span
                          className={`text-[10px] font-semibold py-0.5 ${clasesInsignia(TONO_ESTADO_RESERVA[b.status])}`}
                        >
                          {ETIQUETAS_ESTADO[b.status]}
                        </span>
                        <EtiquetasDePago reserva={b} />
                        {esInvitado(b) && <EtiquetaInvitado />}
                        <EtiquetaSena reserva={b} />
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs text-texto-suave">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-texto-suave" />
                          {dateStr}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-texto-suave" />
                          {hours}:{minutes} hs
                        </span>
                        <span className="flex min-w-0 items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 shrink-0 text-texto-suave" />
                          <span className="min-w-0 break-words">
                            {b.court?.sport ? rotuloDeporte(b.court.sport) : "Deporte"}
                          </span>
                        </span>
                        {b.user?.email && (
                          <span className="text-texto-suave">
                            (
                            {`${b.user.firstName || ""} ${b.user.lastName || ""}`.trim() ||
                              b.user.email}
                            )
                          </span>
                        )}
                      </div>
                      {esInvitado(b) && (
                        <div className="flex flex-wrap items-center gap-3 text-xs text-texto mt-1">
                          <span className="flex items-center gap-1">
                            <User className="w-3.5 h-3.5 text-texto-suave" />
                            {nombreDelInvitado(b)}
                          </span>
                          {contacto && <span>{contacto.telefono}</span>}
                          {b.guestEmail && (
                            <span className="text-texto-suave">
                              {b.guestEmail}
                            </span>
                          )}
                          <span className="text-texto-suave">
                            Turno: {formatearTurnoUTC(b.startTime)}
                          </span>
                        </div>
                      )}
                      {!esInvitado(b) && contacto && (
                        <div className="text-xs text-texto mt-1">
                          {contacto.telefono}
                        </div>
                      )}
                      <div className="mt-1">{renderCobro(b)}</div>
                      <ListaPagos
                        pagos={b.payments ?? []}
                        reembolsando={reembolsando}
                        onReembolsar={(pago) =>
                          void handleRefundPayment(b.id, pago)
                        }
                      />
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-4">
                      <span className="font-bold text-texto-fuerte text-sm">
                        ${Number(b.totalPrice).toLocaleString("es-AR")}
                      </span>

                      <BotonWhatsApp contacto={contacto} reserva={b} />

                      {sePuedeCancelar(b.status) && (
                        <button
                          onClick={() => handleCancelBooking(b.id)}
                          className="px-2.5 py-1.5 border border-error text-error hover:bg-fondo text-xs font-semibold rounded-control transition flex items-center gap-1"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Cancelar
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 4. PESTAÑA: MERCADO PAGO */}
      {activeTab === "mercadopago" && (
        <SeccionMercadoPago
          onDesconectado={() => setVersionConexion((version) => version + 1)}
        />
      )}

      {/* Detalle de la reserva (ADM-045): fuera del bloque de carga de la grilla */}
      {reservaDetalle && (
        <DetalleReserva
          key={reservaDetalle.id}
          titulo={`Reserva de ${nombreDeLaReserva(reservaDetalle)}`}
          esInvitado={esInvitado(reservaDetalle)}
          cancha={reservaDetalle.court?.name || "Cancha"}
          turno={formatearTurnoUTC(reservaDetalle.startTime)}
          estado={ETIQUETAS_ESTADO[reservaDetalle.status]}
          resumen={resumenDeCobro(reservaDetalle.status, reservaDetalle)}
          telefono={contactoDetalle?.telefono ?? null}
          contacto={<BotonWhatsApp contacto={contactoDetalle} reserva={reservaDetalle} />}
          sena={reservaDetalle.depositStatus ? <EtiquetaSena reserva={reservaDetalle} /> : null}
          precio={formatearMonto(Number(reservaDetalle.totalPrice))}
          cobro={muestraCobro(reservaDetalle.status) ? renderCobro(reservaDetalle) : null}
          onCerrar={() => setIdReservaDetalle(null)}
        />
      )}

      {/* Detalle del bloqueo (ADM-051): fuera del bloque de carga de la grilla */}
      {bloqueoDetalle && (
        <DetalleBloqueo
          key={bloqueoDetalle.id}
          cancha={bloqueoDetalle.court?.name || "Cancha"}
          inicio={bloqueoDetalle.startTime}
          fin={bloqueoDetalle.endTime}
          nota={bloqueoDetalle.nota ?? null}
          enSerie={Boolean(bloqueoDetalle.serieId)}
          yaEmpezo={new Date(bloqueoDetalle.startTime).getTime() <= ahoraNegocio.getTime()}
          onLiberar={(alcance) => liberarBloqueo(bloqueoDetalle.id, alcance)}
          onCerrar={() => setIdBloqueoDetalle(null)}
        />
      )}

      {/* Editor de horarios de la cancha (ADM-047) */}
      {canchaHorarios && (
        <EditorHorarios
          key={canchaHorarios.id}
          cancha={canchaHorarios}
          onGuardado={(respuesta) =>
            setComplejos((prev) =>
              reemplazarHorarios(prev, canchaHorarios.id, respuesta.schedules),
            )
          }
          onCerrar={() => setIdCanchaHorarios(null)}
        />
      )}

      {/* Modal Editar Cancha (CAN-018) */}
      {canchaEditada && (
        <div className="fixed inset-0 bg-velo backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-superficie border border-borde rounded-panel max-w-md w-full max-h-full overflow-y-auto p-6 relative">
            <button
              type="button"
              aria-label="Cerrar"
              onClick={() => setCanchaEditada(null)}
              disabled={guardandoEdicion}
              className="absolute top-4 right-4 text-texto-suave hover:text-texto-fuerte disabled:opacity-50"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-xl font-bold text-texto-fuerte mb-1">Editar Cancha</h3>
            <p className="text-xs text-texto-suave mb-4">
              Las reservas ya hechas no se modifican
            </p>

            <FormularioCancha
              key={canchaEditada.id}
              modo="edicion"
              complejos={complejos}
              valoresIniciales={{
                complexId: canchaEditada.complexId,
                name: canchaEditada.name,
                sport: rotuloDeporte(canchaEditada.sport),
                surface: canchaEditada.surface,
                precio: String(Number(canchaEditada.pricePerSlot)),
                isIndoor: canchaEditada.isIndoor,
              }}
              enviando={guardandoEdicion}
              error={errorEdicion}
              onEnviar={handleGuardarEdicion}
              onCancelar={() => setCanchaEditada(null)}
            />
          </div>
        </div>
      )}

      {/* Modal Cargar Turno Manual */}
      {isManualModalOpen && (
        <VentanaDialogo titulo="Registrar Turno Manual" onCerrar={() => setIsManualModalOpen(false)}>
          <div>
            <p className="text-xs text-texto-suave mb-4">
              Cargá una reserva telefónica o presencial en el club
            </p>

            {manualError && (
              <div
                className={`mb-4 p-3 rounded-panel flex items-center gap-2 text-xs ${clasesAviso("error")}`}
              >
                <ShieldAlert className="w-4 h-4 flex-shrink-0" />
                <span>{manualError}</span>
              </div>
            )}

            <form onSubmit={handleCreateManualBooking} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-texto-suave mb-1">
                  Cancha
                </label>
                <select
                  value={canchaManual}
                  onChange={(e) => setManualCourtId(e.target.value)}
                  className="w-full bg-campo border border-borde-fuerte rounded-control px-3 py-2 text-sm text-texto-fuerte focus:outline-none focus:border-acento"
                >
                  {complejos.map((complejo) => {
                    const activas = canchasActivas(complejo.courts);
                    if (activas.length === 0) return null;
                    return (
                      <optgroup key={complejo.id} label={complejo.name}>
                        {activas.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({rotuloDeporte(c.sport)}) - $
                            {Number(c.pricePerSlot).toLocaleString("es-AR")}
                          </option>
                        ))}
                      </optgroup>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-texto-suave mb-1">
                  Horario
                </label>
                <select
                  value={turnoManual?.inicio ?? ""}
                  onChange={(e) => setManualTime(e.target.value)}
                  disabled={turnosManual.length === 0}
                  className="w-full bg-campo border border-borde-fuerte rounded-control px-3 py-2 text-sm text-texto-fuerte focus:outline-none focus:border-acento disabled:opacity-50"
                >
                  {turnosManual.map((t) => (
                    <option key={t.inicio} value={t.inicio}>
                      {textoDeMinutos(t.minutoDeInicio)} hs
                    </option>
                  ))}
                </select>
                {turnosManual.length === 0 && (
                  <p className="mt-1 text-xs text-texto-suave">
                    La cancha no tiene turnos este día.
                  </p>
                )}
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="w-1/2 py-2.5 bg-superficie hover:bg-superficie-alta text-texto border border-borde-fuerte font-semibold rounded-control text-sm transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={manualLoading || !turnoManual}
                  className="w-1/2 py-2.5 bg-acento hover:bg-acento-hover text-sobre-acento font-bold rounded-control text-sm transition disabled:opacity-50"
                >
                  {manualLoading ? "Guardando..." : "Confirmar Turno"}
                </button>
              </div>
            </form>
          </div>
        </VentanaDialogo>
      )}
    </div>
  );
};
