// Modelos de datos que intercambian el frontend y la API (coinciden con las vistas JSON del backend).

export type Role = 'OWNER' | 'ADMIN' | 'CLIENT';
export interface User { id: number; role: Role; name: string; email: string; phone: string; verified: boolean }
export interface AuthResponse { token: string; user: User }

/** Forma de un error HTTP de la API (HttpErrorResponse). */
export interface ApiFailure {
  message?: string;
  error?: { code?: string; message?: string; fields?: Record<string, string>; canResend?: boolean; refresh?: boolean; suggested?: { id: number; name: string } | null; reassignSuggestion?: ReassignSuggestion | null; affected?: Affected[] };
}

export type Span = [number, number];
export type DayState = 'open' | 'closed' | 'blocked';
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED' | 'ATTENDED' | 'NO_SHOW';
export type SlotState = 'available' | 'mine' | 'held' | 'reserved' | 'unavailable';

export interface Service { id: number; name: string; description: string; minDuration: number; active?: boolean }
export interface DateInfo { date: string; state: DayState }
export interface Slot { start: number; end: number; state: SlotState; label: string; reason?: string; free: number; selectable: boolean }
export interface Availability { date: string; serviceId: number; minDuration: number; dayState: DayState; now: number; verified: boolean; intervals: Slot[]; timedOut: boolean }
export interface Hold {
  id: number; serviceId: number; date: string; start: number; end: number; beneficiary: string; isSelf: boolean;
  modifyBookingId: number | null; createdAt: number; expiresAt: number; secondsLeft: number; expired: boolean;
}

export interface HistoryEntry { at: number; by: string | null; from: string | null; to: string | null; reason: string | null; detail: unknown }
export interface Booking {
  id: number; code: string; serviceId: number; service: string; date: string; start: number; end: number; durationMin: number;
  beneficiary: string; isSelf: boolean; status: BookingStatus; needsAttention: boolean; specialist: string | null;
  reason: string | null; cancelledBy: string | null; createdAt: number; reviewDeadline: number | null;
  modification: { id: number; date: string; start: number; end: number; deadline?: number } | null;
  // solo en la vista del administrador
  specialistId?: number | null; client?: { id: number; name: string; email: string; phone: string }; urgent?: boolean; history?: HistoryEntry[];
}
export interface BookingList { upcoming: Booking[]; history: Booking[] }
export interface SubmitResult { booking: Booking; duplicate: boolean; notice: string }

export interface Profile { id: number; name: string; email: string; phone: string; verified: boolean; pendingEmail: string | null }
export interface NotificationItem { id: number; at: number; type: string; title: string; body: string; read: boolean; bookingId: number | null }
export interface NotificationList { unread: number; items: NotificationItem[] }

// ----- Administración -----
export interface AgendaBooking { id: number; code: string; service: string; specialist: string | null; status: BookingStatus; client: string; needsAttention: boolean }
export interface AgendaInterval { start: number; end: number; capacity: number; used: number; free: number; bookings: AgendaBooking[] }
export interface Agenda { date: string; dayState: DayState; specialists: { id: number; name: string }[]; intervals: AgendaInterval[] }
export interface SpecialistChoice { id: number; name: string; inviable: boolean; suggested: boolean }
export interface ReassignSuggestion {
  bookingId: number; code: string; start: number; end: number; from: { id: number | null; name: string }; to: { id: number; name: string }; specialistForNew: { id: number; name: string };
}
export interface SpecialistOptions { specialists: SpecialistChoice[]; reassignSuggestion: ReassignSuggestion | null }

export interface Absence { id: number; date: string; startMin: number | null; endMin: number | null; reason: string | null }
export type Schedule = Record<string, Span[]>;
export interface Specialist { id: number; name: string; active: boolean; schedule: Schedule | null; absences: Absence[] }
export interface WeeklyDay { dow: number; open: boolean; spans: Span[] }
export interface SpecialDate { id: number; date: string; spans: Span[]; seq: number }
export interface Block { id: number; dateFrom: string; dateTo: string; startMin: number | null; endMin: number | null; reason: string | null; seq: number }
export interface Hours { weekly: WeeklyDay[]; special: SpecialDate[]; blocks: Block[] }

export interface StaffMember { id: number; role: Role; name: string; email: string; status: string }
export interface Invitation { id: number; email: string; status: string; expiresAt: number; expired: boolean }
export interface StaffList { admins: StaffMember[]; invitations: Invitation[] }
export interface Affected { id: number; code: string; date: string; start: number; end: number; clientName: string }
