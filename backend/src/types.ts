// Tipos de las filas de la base de datos (columnas BIGINT llegan como number: ver el parser en db.ts).
export type Role = 'OWNER' | 'ADMIN' | 'CLIENT';

export interface UserRow {
  id: number;
  role: Role;
  name: string;
  email: string;
  phone: string;
  pass_hash: string;
  email_verified: number;
  active: number;
  consent_at: number | null;
  consent_version: string | null;
  created_at: number;
}
export interface TokenRow { token: string; kind: 'verify' | 'reset'; user_id: number | null; expires_at: number; used: number }
export interface InvitationRow { id: number; email: string; token: string; expires_at: number; status: string; created_at: number }
export interface EmailChangeRow { token: string; user_id: number; new_email: string; expires_at: number; used: number }
export interface LoginAttemptRow { email: string; fails: number; locked_until: number | null }

/** Campos que el cliente puede ver de un usuario. */
export interface UserView { id: number; role: Role; name: string; email: string; phone: string; verified: boolean }

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'REJECTED' | 'EXPIRED' | 'ATTENDED' | 'NO_SHOW';
export interface ServiceRow { id: number; name: string; description: string; min_duration: number; active: number }
export interface BookingRow {
  id: number; code: string; user_id: number; service_id: number; date: string; start_min: number; end_min: number;
  is_self: number; beneficiary_name: string; beneficiary_norm: string; status: BookingStatus; specialist_id: number | null;
  needs_attention: number; reason: string | null; cancelled_by: string | null; idem_key: string | null; created_at: number; updated_at: number;
}
export interface ModificationRow { id: number; booking_id: number; new_date: string; new_start: number; new_end: number; status: string; reason: string | null; created_at: number }
export interface HoldRow {
  id: number; user_id: number; service_id: number; date: string; start_min: number; end_min: number; beneficiary_name: string;
  beneficiary_norm: string; is_self: number; modify_booking_id: number | null; created_at: number; expires_at: number; notified: number;
}
export interface NotificationView { id: number; at: number; type: string; title: string; body: string; read: boolean; bookingId: number | null }
