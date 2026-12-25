import type { Permiso } from "../utils/accesos";

export type Surface = "SINTETICO" | "CEMENTO" | "POLVO_LADRILLO" | "PARQUET";
export type BookingStatus =
  | "PENDING"
  | "CONFIRMED"
  | "CANCELLED"
  | "COMPLETED"
  | "EXPIRED";
/**
 * Estado de una fila de la agenda del dueño: suma `BLOCKED` (turno bloqueado, RES-041). Las vistas del
 * jugador y del invitado siguen con `BookingStatus`: nunca reciben un bloqueo (RES-045).
 */
export type EstadoAgenda = BookingStatus | "BLOCKED";
export type EstadoSena = "PENDING" | "PAID" | "REFUNDED";
export type RefundReason =
  | "AMOUNT_MISMATCH"
  | "SLOT_TAKEN"
  | "PAID_AFTER_CANCEL"
  | "DUPLICATE_PAYMENT"
  | "OWNER_DISCRETION";

/** Política de cobro del negocio (NEG-024): rige las reservas del jugador y del invitado. */
export type PoliticaCobro = "TOTAL_ONLINE" | "SENA" | "EN_EL_LUGAR";

/** Medio de un cobro en el lugar y del medio de cobro final (PAG-030, PAG-032). */
export type MedioCobro = "EFECTIVO" | "MERCADOPAGO";

/**
 * Datos de cobro que la vista del dueño agrega a cada reserva (PAG-032). Se
 * derivan en el servidor sin usar `paymentMethod`.
 */
export interface CobroReservaAdmin {
  /** Suma de los pagos en línea válidos sin reembolso. */
  cobradoOnline: number;
  /** 0 si hay un cobro en el lugar registrado. */
  saldoPendiente: number;
  medioCobroLugar: MedioCobro | null;
  /** Instante real del último registro o cambio del cobro en el lugar. */
  cobradoEnLugarEn: string | null;
  /** Nulo: sin registrar. */
  medioFinal: MedioCobro | null;
}

/** Cuerpo de `PUT /bookings/admin/:id/cobro`: siempre cubre el saldo exacto (PAG-030). */
export interface RegistrarCobroPayload {
  medio: MedioCobro;
}

/** Consulta pública del negocio (`GET /negocios/:slug`, NEG-006). */
export interface NegocioPublico {
  nombre: string;
  slug: string;
  politicaCobro: PoliticaCobro;
  /** Identificador del tema del negocio (NEG-034); se normaliza al usarlo. */
  tema: string;
}

/** Lo que la barra y el título necesitan de un negocio (NEG-029, NEG-033). */
export type NegocioVisible = Pick<NegocioPublico, "nombre" | "slug">;

/** Respuesta de `GET` y `PATCH /admin/negocio` (ADM-052). */
export interface NegocioDelDueno extends NegocioVisible {
  /** Direcciones anteriores, de la más antigua a la más reciente. */
  direccionesAnteriores: string[];
  /** Identificador del tema del negocio (ADM-052); se normaliza al usarlo. */
  tema: string;
}

/** Lo que una página informa de su negocio: el nombre para la barra y su tema (ADM-059). */
export type NegocioDeLaPantalla = NegocioVisible & { tema: string };

/** Cuerpo de `PATCH /admin/negocio`: solo los campos modificados (ADM-053). */
export interface CambiosDeNegocio {
  nombre?: string;
  slug?: string;
}

export interface Complex {
  id: string;
  name: string;
  address: string;
  city: string;
  phone: string;
  /** Porcentaje de seña del complejo; lo informa la lectura pública de canchas (CAN-001, CAN-004). */
  depositPercent?: number;
}

export interface Court {
  id: string;
  complexId: string;
  name: string;
  sport: string;
  surface: Surface;
  pricePerSlot: string | number;
  isIndoor: boolean;
  isActive: boolean;
  complex?: Complex;
}

/** Fila de horario de una cancha (CAN-022): horas `HH:MM` de reloj del negocio, sin conversión. */
export interface VistaHorario {
  /** 0 es domingo. */
  dayOfWeek: number;
  openTime: string;
  closeTime: string;
  slotDurationMinutes: number;
}

/** Turno de la disponibilidad pública (CAN-005): `startTime` y `endTime` con rótulo UTC. */
export interface TurnoDisponible {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

/** Respuesta de `GET /negocios/:slug/courts/:id/availability` (CAN-005). */
export interface DisponibilidadCancha {
  courtId: string;
  courtName: string;
  pricePerSlot: number | string;
  date: string;
  slots: TurnoDisponible[];
}

/** Respuesta de `PUT /admin/courts/:id/horarios` (CAN-020). */
export interface RespuestaHorarios {
  schedules: VistaHorario[];
  reservasFueraDelHorario: number;
  /** Bloqueos futuros que quedan fuera del nuevo horario (CAN-021); se informan aparte. */
  bloqueosFueraDelHorario: number;
}

/** Repetición de un pedido de bloqueo (RES-041): termina en una fecha o en una cantidad, no en ambas. */
export interface RepeticionBloqueo {
  tipo: "NINGUNA" | "SEMANAL" | "DIARIA";
  /** `YYYY-MM-DD`. */
  hasta?: string;
  cantidad?: number;
}

/** Cuerpo de la vista previa y de la creación de bloqueos (`POST /bookings/admin/bloqueos`). */
export interface PedidoBloqueo {
  /** `YYYY-MM-DD`. */
  fecha: string;
  turnos: { idCancha: string; horaInicio: string }[];
  nota?: string;
  repeticion?: RepeticionBloqueo;
}

export type MotivoOmision =
  | "FUERA_DE_HORARIO"
  | "YA_INICIADO"
  | "OCUPADO_POR_RESERVA"
  | "OCUPADO_POR_BLOQUEO";

/** Turno que el pedido no bloquea, con su motivo (RES-042). */
export interface TurnoOmitido {
  idCancha: string;
  fecha: string;
  horaInicio: string;
  motivo: MotivoOmision;
}

/** Respuesta de la vista previa (RES-042). */
export interface VistaPreviaBloqueo {
  aBloquear: number;
  omitidos: TurnoOmitido[];
}

/** Respuesta de la creación en lote (RES-043). */
export interface ResultadoBloqueo {
  serieId: string | null;
  creados: { id: string; idCancha: string; startTime: string; endTime: string }[];
  omitidos: TurnoOmitido[];
}

/** Respuesta de la liberación de bloqueos (RES-044). */
export interface ResultadoLiberacion {
  liberados: number;
}

/** Cancha del panel del dueño, activa o inactiva (CAN-016). */
export interface CanchaAdmin extends Court {
  /** PENDING no vencidas y CONFIRMED cuyo turno no empezó (GET /admin/complexes). */
  reservasFuturas: number;
  /** Filas guardadas (ADM-046): un día ausente rige el horario por defecto; sin filas, lista vacía. */
  schedules: VistaHorario[];
}

/** Complejo del negocio del dueño con todas sus canchas (`GET /admin/complexes`, CAN-016). */
export interface ComplejoAdmin {
  id: string;
  name: string;
  address: string;
  depositPercent: number;
  courts: CanchaAdmin[];
}

/** Datos validados del formulario de cancha, listos para enviar (CAN-014). */
export interface DatosCancha {
  complexId: string;
  /** Sin espacios en los extremos. */
  name: string;
  sport: string;
  surface: Surface;
  pricePerSlot: number;
  isIndoor: boolean;
}

/** Cuerpo de `PATCH /admin/courts/:id`: solo los campos que cambian (CAN-010). */
export type CambiosCancha = Partial<DatosCancha> & { isActive?: boolean };

/** Negocio al que pertenece una reserva (NEG-005). */
export interface NegocioResumen {
  nombre: string;
  slug: string;
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  isAvailable: boolean;
}

/** Pago registrado de una reserva, tal como lo ve el administrador (PAG-026). */
export interface BookingPayment {
  id: string;
  mpPaymentId: string;
  amount: number;
  isValid: boolean;
  refundReason: RefundReason | null;
  refundedAt: string | null;
  createdAt: string;
}

export interface Booking {
  id: string;
  userId: string | null;
  courtId: string;
  startTime: string;
  endTime: string;
  totalPrice: string | number;
  status: BookingStatus;
  paymentMethod: string;
  guestFirstName?: string | null;
  guestLastName?: string | null;
  guestPhone?: string | null;
  guestEmail?: string | null;
  expiresAt?: string | null;
  depositAmount?: number | null;
  depositStatus?: EstadoSena | null;
  payments?: BookingPayment[];
  court?: Court;
  /** Negocio de la reserva; lo informa `GET /bookings/my-bookings`. */
  negocio?: NegocioResumen;
}

/**
 * Reserva tal como la recibe el jugador al crear, listar y cancelar (RES-001).
 * El estado es el efectivo: una PENDING vencida llega como EXPIRED.
 */
export interface VistaReservaJugador {
  id: string;
  userId: string | null;
  courtId: string;
  /** Hora de reloj del negocio con rótulo UTC. */
  startTime: string;
  endTime: string;
  totalPrice: string | number;
  /** Monto a pagar en línea (seña o total); nulo con pago en el lugar. */
  depositAmount: number | null;
  /** Instante real del vencimiento del pago; nulo si no vence. */
  expiresAt: string | null;
  status: BookingStatus;
  paymentMethod: string;
  createdAt: string;
  updatedAt: string;
  court: { name: string; sport: string };
  negocio: NegocioResumen;
}

/** Datos del invitado para `POST /negocios/:slug/bookings` (RES-020). */
export interface DatosInvitado {
  guestFirstName: string;
  guestLastName: string;
  guestPhone: string;
  guestEmail?: string;
}

/** Cuerpo de `POST /negocios/:slug/bookings`. */
export interface CrearReservaInvitadoPayload extends DatosInvitado {
  courtId: string;
  startTime: string;
  endTime: string;
}

/**
 * Respuesta de `POST /negocios/:slug/bookings`. `initPoint` es nulo cuando la
 * reserva se paga en el lugar (RES-020, RES-023): no es un error.
 */
export interface ReservaInvitadoCreada {
  token: string;
  initPoint: string | null;
}

/** Estado de navegación hacia `/reserva/<token>` tras crear la reserva (RES-020). */
export interface EstadoNavegacionReserva {
  initPoint: string;
}

/** Vista pública de la reserva por token (RES-028). */
export interface VistaPublicaReserva {
  status: BookingStatus;
  startTime: string;
  endTime: string;
  expiresAt: string | null;
  /** Segundos enteros hasta el vencimiento; nulo salvo una PENDING vigente. */
  segundosRestantes: number | null;
  totalPrice: number;
  depositAmount: number | null;
  depositStatus: EstadoSena | null;
  guestFirstName: string | null;
  refundAtOwnerDiscretion: boolean;
  court: { name: string; sport: string };
  /** Negocio de la reserva: "Reservar de nuevo" lleva a su página. */
  negocio: { slug: string };
}

export type Rol = "SUPER_ADMIN" | "DUENO" | "EMPLEADO" | "JUGADOR";

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: Rol;
}

/** Perfil propio (`GET /perfil`): el `user` de la sesión más el teléfono, tal como está guardado. */
export interface PerfilPropio extends User {
  phone: string | null;
  /** Accesos vigentes de un empleado; vacía para los demás roles (AUT-032). */
  permisos: Permiso[];
}

/** Cuerpo de `PATCH /perfil`: los tres campos son obligatorios (AUT-033). */
export interface CambiosDePerfil {
  firstName: string;
  lastName: string;
  phone: string;
}

export interface CambioDeContrasena {
  passwordActual: string;
  passwordNueva: string;
  /** Identifica la sesión que se conserva. */
  refreshToken: string;
}

/** Aviso de error de un formulario y los campos que señala. */
export interface AvisoDeError<Campo extends string> {
  texto: string;
  campos: readonly Campo[];
}

// Conexión de Mercado Pago del negocio (ADM-020): refleja la respuesta de GET /negocio/mercadopago.
export type EstadoConexion = "CONECTADA" | "REVOCADA" | "DESCONECTADA";

export interface EstadoConexionMercadoPago {
  conectado: boolean;
  estado: EstadoConexion;
  mpUserId: string | null;
  // ISO UTC
  conectadoEn: string | null;
}

/** Resumen de `GET /admin/metrics` (ADM-004): las reservas se cuentan por fecha de creación. */
export interface MetricsSummary {
  totalBookings: number;
  confirmedCount: number;
  cancelledCount: number;
  totalRevenueARS: number;
}

/** Desglose de lo recaudado en un período (ADM-026); `devuelto` es positivo y `neto` puede ser negativo. */
export interface MontosDelDia {
  enLinea: number;
  enLugar: number;
  devuelto: number;
  neto: number;
}

export interface RecaudacionDelDia extends MontosDelDia {
  /** Día del calendario del negocio, `YYYY-MM-DD`. */
  fecha: string;
}

/** Respuesta de `GET /admin/recaudacion` (ADM-026): `porDia` trae un elemento por cada día del rango. */
export interface RecaudacionPorFecha {
  periodo: { desde: string; hasta: string };
  total: MontosDelDia;
  porDia: RecaudacionDelDia[];
}

/** Turnos del período según su estado (ADM-036); los cancelados no cuentan como turnos ocupados. */
export interface EstadosDeTurnos {
  confirmados: number;
  jugados: number;
  pendientes: number;
  cancelados: number;
}

export interface OcupacionDelDia {
  /** Día del calendario del negocio, `YYYY-MM-DD`. */
  fecha: string;
  turnos: number;
  minutosReservados: number;
  /** Minutos reservados dentro del horario de la cancha: numerador de la ocupación (ADM-038). */
  minutosEnHorario: number;
  /** Capacidad del día; 0 si ninguna cancha activa ofrece horario. */
  minutosOfrecidos: number;
  estados: EstadosDeTurnos;
}

export interface OcupacionDeCancha {
  idCancha: string;
  nombre: string;
  activa: boolean;
  turnos: number;
  minutosReservados: number;
  minutosEnHorario: number;
  /** Capacidad del período; `null` en una cancha inactiva. */
  minutosOfrecidos: number | null;
}

/** Respuesta de `GET /admin/ocupacion` (ADM-036): los turnos se agrupan por fecha del turno. */
export interface OcupacionPorFecha {
  periodo: { desde: string; hasta: string };
  total: {
    turnos: number;
    minutosReservados: number;
    minutosEnHorario: number;
    minutosOfrecidos: number;
    estados: EstadosDeTurnos;
  };
  porDia: OcupacionDelDia[];
  porCancha: OcupacionDeCancha[];
  /** `hora` de 0 a 23. */
  porHora: { hora: number; turnos: number }[];
  /** `dia` de 0 (domingo) a 6 (sábado). */
  porDiaSemana: { dia: number; turnos: number }[];
}

/** Cuenta de empleado del negocio, como la devuelve `/admin/empleados` (NEG-036). */
export interface Empleado {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  activo: boolean;
  permisos: Permiso[];
}

/** Cuerpo del alta y de la edición de un empleado (NEG-035, NEG-039). */
export interface DatosDeEmpleado {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  permisos: Permiso[];
}
