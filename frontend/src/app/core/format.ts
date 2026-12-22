// Utilidades de formato (fechas, horas, estados) y de manejo de errores. Sin dependencias de Angular.
import type { ApiFailure } from './models';

export const pad = (n: number) => String(n).padStart(2, '0');
export const hhmm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
export const fmtDate = (d: string) => (d ? d.split('-').reverse().join('/') : '');
const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
export const dayName = (d: string) => { const [y, m, dd] = d.split('-').map(Number); return DAYS[new Date(Date.UTC(y, m - 1, dd)).getUTCDay()]; };
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const monthShort = (d: string) => MONTHS[Number(d.slice(5, 7)) - 1];
/** "miércoles 9 de diciembre" (legible, sin cortes) */
export const fmtLong = (d: string) => {
  if (!d) return '';
  const full = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return `${dayName(d)} ${Number(d.slice(8))} de ${full[Number(d.slice(5, 7)) - 1]} de ${d.slice(0, 4)}`;
};
export const DOW_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
export const STATUS_ES: Record<string, string> = {
  PENDING: 'Pendiente de aprobación', CONFIRMED: 'Confirmada', REJECTED: 'Rechazada', CANCELLED: 'Cancelada', ATTENDED: 'Atendida', NO_SHOW: 'No asistió',
};
export const STATUS_ICON: Record<string, string> = { PENDING: '⏳', CONFIRMED: '✔', REJECTED: '✖', CANCELLED: '⊘', ATTENDED: '★', NO_SHOW: '∅' };
export const fmtDateTime = (ms: number) => new Date(ms).toLocaleString('es-PE', { timeZone: 'America/Lima', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
/** Error devuelto por la API (HttpErrorResponse) o error local. */
const asFailure = (e: unknown): ApiFailure => (e && typeof e === 'object' ? (e as ApiFailure) : {});
export const errMsg = (e: unknown): string => asFailure(e).error?.message ?? asFailure(e).message ?? 'Ocurrió un error inesperado.';
/** Errores por campo que devuelve la API en las validaciones (400 VALIDATION / 409). */
export const fieldErrors = (e: unknown): Record<string, string> => asFailure(e).error?.fields ?? {};
export const errCode = (e: unknown): string | undefined => asFailure(e).error?.code;
export const errExtra = (e: unknown): NonNullable<ApiFailure['error']> => asFailure(e).error ?? {};
export const uuid = (): string => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
export function spansText(spans: [number, number][]) { return spans.map(([a, b]) => `${hhmm(a)}–${hhmm(b)}`).join(' y '); }
export function parseHM(s: string): number { const [h, m] = s.split(':').map(Number); return h * 60 + m; }
