// Sesión del usuario (token en localStorage) y el interceptor que lo adjunta a cada llamada a la API.
import { Injectable, inject, signal } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Router } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';
import type { User } from './models';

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
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* sin almacenamiento */ }
    this.user.set(null);
    this.unread.set(0);
  }
  async init() {
    if (this.token) {
      try { await this.loadMe(); } catch { this.clear(); }
    }
    this.ready.set(true);
  }
  async refreshUnread() {
    if (!this.user()) return;
    try { await this.loadMe(); } catch { /* el interceptor maneja 401 */ }
  }
  private async loadMe() {
    const r = await firstValueFrom(this.http.get<{ user: User; unread: number }>('/api/auth/me'));
    this.user.set(r.user);
    this.unread.set(r.unread);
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
