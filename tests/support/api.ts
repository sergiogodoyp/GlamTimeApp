import { APIRequestContext, expect } from '@playwright/test';
import { registrar } from './evidencia';

export const D = '2026-12-15'; // martes, "hoy" por defecto de la semilla
export const h = (hh: number, mm = 0) => hh * 60 + mm;
export const S = { Corte: 1, Tinte: 2, Peinado: 3, Manicure: 4 } as const;
export const SP = { Ana: 1, Rosa: 2, Lucia: 3 } as const;

export const PW = 'Clave2026!';
export const PERSONAS = {
  marta: { email: 'marta.salazar@glamtime.pe', password: PW },
  rosa: { email: 'rosa.quispe@glamtime.pe', password: 'Rosa2026!' },
  pedro: { email: 'pedro.vega@glamtime.pe', password: 'Pedro2026!' },
  ana: { email: 'ana.perez@dominio.com', password: PW },
  luis: { email: 'luis.mendoza@dominio.com', password: PW },
} as const;
export type Persona = keyof typeof PERSONAS;

export interface Res { status: number; body: any }

export class Client {
  constructor(private ctx: APIRequestContext, public token?: string, public user?: any) {}
  private async call(method: string, url: string, data?: unknown, headers: Record<string, string> = {}): Promise<Res> {
    const r = await this.ctx.fetch('/api' + url, {
      method, data, headers: { ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}), ...headers },
    });
    let body: any = null;
    try { body = await r.json(); } catch { /* sin cuerpo */ }
    registrar({ metodo: method, url: '/api' + url, request: data, status: r.status(), response: body });
    return { status: r.status(), body };
  }
  get = (u: string) => this.call('GET', u);
  post = (u: string, d?: unknown, headers?: Record<string, string>) => this.call('POST', u, d ?? {}, headers);
  put = (u: string, d?: unknown) => this.call('PUT', u, d ?? {});
  del = (u: string, d?: unknown) => this.call('DELETE', u, d);
  withToken(t: string) { return new Client(this.ctx, t); }
}

export const anon = (ctx: APIRequestContext) => new Client(ctx);

export async function reset(ctx: APIRequestContext, opts: { seed?: 'base' | 'empty'; now?: string } = {}) {
  const r = await ctx.post('/api/test/reset', { data: { seed: opts.seed ?? 'base', now: opts.now ?? `${D}T08:00:00` } });
  expect(r.ok()).toBeTruthy();
}
export const setNow = async (ctx: APIRequestContext, now: string) => { await ctx.post('/api/test/clock', { data: { now } }); };
export const advance = async (ctx: APIRequestContext, seconds: number) => { await ctx.post('/api/test/advance', { data: { seconds } }); };
export const sweepNow = async (ctx: APIRequestContext) => { await ctx.post('/api/test/sweep'); };
export async function outbox(ctx: APIRequestContext, to?: string, kind?: string): Promise<any[]> {
  const qs = new URLSearchParams();
  if (to) qs.set('to', to);
  if (kind) qs.set('kind', kind);
  return (await ctx.get('/api/test/outbox?' + qs)).json();
}
export async function tokens(ctx: APIRequestContext, email: string, kind: string): Promise<any[]> {
  return (await ctx.get(`/api/test/tokens?email=${encodeURIComponent(email)}&kind=${kind}`)).json();
}
export async function seedBooking(ctx: APIRequestContext, b: {
  userEmail?: string; service?: string; date?: string; start: number; end: number; status?: string; specialist?: string;
  beneficiary?: string; needsAttention?: boolean; code?: string;
}) {
  const r = await ctx.post('/api/test/bookings', { data: { userEmail: PERSONAS.ana.email, service: 'Corte', date: D, status: 'CONFIRMED', ...b } });
  expect(r.status()).toBe(201);
  return (await r.json()) as { id: number; code: string };
}
export const seedHold = (ctx: APIRequestContext, b: { userEmail: string; service?: string; date?: string; start: number; end: number; ageSeconds?: number }) =>
  ctx.post('/api/test/hold', { data: { service: 'Corte', date: D, ...b } });

export async function login(ctx: APIRequestContext, who: Persona | { email: string; password: string }): Promise<Client> {
  const cred = typeof who === 'string' ? PERSONAS[who] : who;
  const r = await ctx.post('/api/auth/login', { data: cred });
  const body = await r.json();
  expect(r.status(), JSON.stringify(body)).toBe(200);
  return new Client(ctx, body.token, body.user);
}

// ---- atajos de reserva ----
export const ivs = (start: number, end: number) => { const a: number[] = []; for (let s = start; s < end; s += 30) a.push(s); return a; };
export const hold = (c: Client, o: { service?: keyof typeof S; date?: string; start: number; end: number; beneficiary?: string }) =>
  c.post('/holds', { serviceId: S[o.service ?? 'Corte'], date: o.date ?? D, intervals: ivs(o.start, o.end), beneficiary: o.beneficiary });
export const book = (c: Client, o: { service?: keyof typeof S; date?: string; start: number; end: number; beneficiary?: string }, headers?: Record<string, string>) =>
  c.post('/bookings', { serviceId: S[o.service ?? 'Corte'], date: o.date ?? D, startMin: o.start, endMin: o.end, beneficiary: o.beneficiary }, headers);
export const avail = (c: Client, o: { service?: keyof typeof S; date?: string; beneficiary?: string; modifyBookingId?: number | string } = {}) => {
  const qs = new URLSearchParams({ serviceId: String(S[o.service ?? 'Corte']), date: o.date ?? D });
  if (o.beneficiary) qs.set('beneficiary', o.beneficiary);
  if (o.modifyBookingId) qs.set('modifyBookingId', String(o.modifyBookingId));
  return c.get('/availability?' + qs);
};
export const slot = (res: Res, start: number) => res.body.intervals.find((i: any) => i.start === start);

/** Configura los especialistas de una jornada concreta para todos los días (p. ej. Ana 09:00–13:00). */
export async function setSchedule(admin: Client, specId: number, spans: [number, number][] | null) {
  const sched = spans ? Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, spans])) : null;
  const r = await admin.put(`/admin/specialists/${specId}`, { schedule: sched, confirm: true });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
}
export async function deactivateSpecialists(admin: Client, ids: number[]) {
  for (const id of ids) {
    const r = await admin.put(`/admin/specialists/${id}`, { active: false, confirm: true });
    expect(r.status).toBe(200);
  }
}

/** Avanza el reloj en pasos de 30 s llamando a la API con la sesión, para que no venza por inactividad (RNF-04). */
export async function tick(ctx: APIRequestContext, seconds: number, ...clients: Client[]) {
  let left = seconds;
  while (left > 0) {
    const step = Math.min(30, left);
    await advance(ctx, step);
    left -= step;
    for (const c of clients) await c.get('/auth/me');
  }
}
export const dbRows = async (ctx: APIRequestContext, table: string): Promise<any[]> => (await ctx.get(`/api/test/db/${table}`)).json();
export async function adminAction(c: Client, id: number | string, action: string, body: unknown = {}) {
  return c.post(`/admin/bookings/${id}/${action}`, body);
}
