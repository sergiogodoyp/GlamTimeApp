import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { catchError, throwError } from 'rxjs';

// ---------- utilidades ----------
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
export const errMsg = (e: any): string => e?.error?.message ?? e?.message ?? 'Ocurrió un error inesperado.';
export const uuid = () => (crypto as any).randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
export function spansText(spans: [number, number][]) { return spans.map(([a, b]) => `${hhmm(a)}–${hhmm(b)}`).join(' y '); }
export function parseHM(s: string): number { const [h, m] = s.split(':').map(Number); return h * 60 + m; }

// ---------- sesión ----------
export interface User { id: number; role: 'OWNER' | 'ADMIN' | 'CLIENT'; name: string; email: string; phone: string; verified: boolean }
const TOKEN_KEY = 'glamtime.token';

@Injectable({ providedIn: 'root' })
export class Auth {
  private http = inject(HttpClient);
  user = signal<User | null>(null);
  unread = signal(0);
  flash = signal<string>(''); // un solo aviso al volver (M-03)
  ready = signal(false);
  get token() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } }
  get isAdmin() { const r = this.user()?.role; return r === 'OWNER' || r === 'ADMIN'; }
  get isOwner() { return this.user()?.role === 'OWNER'; }
  set(token: string, user: User) {
    try { localStorage.setItem(TOKEN_KEY, token); } catch { /* sin almacenamiento */ }
    this.user.set(user);
  }
  clear() {
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* */ }
    this.user.set(null);
    this.unread.set(0);
  }
  async init() {
    if (this.token) {
      try {
        const r: any = await firstValueFrom(this.http.get('/api/auth/me'));
        this.user.set(r.user); this.unread.set(r.unread);
      } catch { this.clear(); }
    }
    this.ready.set(true);
  }
  async refreshUnread() {
    if (!this.user()) return;
    try { const r: any = await firstValueFrom(this.http.get('/api/auth/me')); this.user.set(r.user); this.unread.set(r.unread); } catch { /* el interceptor maneja 401 */ }
  }
  home() { return this.isAdmin ? '/admin/agenda' : '/cliente/reservar'; }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(Auth);
  const router = inject(Router);
  const t = auth.token;
  const r = t && req.url.startsWith('/api') ? req.clone({ setHeaders: { Authorization: `Bearer ${t}` } }) : req;
  return next(r).pipe(
    catchError((e: HttpErrorResponse) => {
      if (e.status === 401 && !req.url.includes('/auth/login') && auth.token) {
        const expired = e.error?.code === 'SESSION_EXPIRED';
        auth.clear();
        if (expired) auth.flash.set(e.error.message);
        router.navigate(['/login']);
      }
      return throwError(() => e);
    }),
  );
};

// ---------- API ----------
@Injectable({ providedIn: 'root' })
export class Api {
  private http = inject(HttpClient);
  get = <T = any>(u: string, params?: Record<string, any>) => firstValueFrom(this.http.get<T>('/api' + u, { params }));
  post = <T = any>(u: string, body: any = {}, headers?: Record<string, string>) => firstValueFrom(this.http.post<T>('/api' + u, body, { headers }));
  put = <T = any>(u: string, body: any = {}) => firstValueFrom(this.http.put<T>('/api' + u, body));
  del = <T = any>(u: string, body?: any) => firstValueFrom(this.http.delete<T>('/api' + u, { body }));
}

// ---------- borradores de formularios (se conservan al vencer la sesión, HU-002 CA-09) ----------
export const Drafts = {
  save(key: string, v: unknown) { try { localStorage.setItem('glamtime.draft.' + key, JSON.stringify(v)); } catch { /* */ } },
  load<T>(key: string): T | null { try { const s = localStorage.getItem('glamtime.draft.' + key); return s ? JSON.parse(s) : null; } catch { return null; } },
  clear(key: string) { try { localStorage.removeItem('glamtime.draft.' + key); } catch { /* */ } },
};
