// Motor de disponibilidad (RN-07, RN-18): cálculo exacto de si existe una asignación factible
// de especialistas en la que cada reserva queda atendida completa por un único especialista.
import { MIN, Span, addDays, dow, limaMs, parseJson, toLima, clock, M } from './core';
import { q } from './db';

export const SLOTS = 48;
export const MAX_DAY_MIN = 120; // RN-09
export const MIN_LEAD_MIN = 60; // RN-04
export const HOLD_MS = 10 * MIN; // RN-02
export const ENGINE_BUDGET_MS = 1000; // P-25
export const engineState = { delayMs: 0 }; // gancho de pruebas (TC-099)

// ---------- Horario efectivo ----------
function maskFromSpans(spans: Span[]): boolean[] {
  const m = new Array<boolean>(SLOTS).fill(false);
  for (const [a, b] of spans) for (let k = a / 30; k < b / 30; k++) m[k] = true;
  return m;
}
export async function weeklySpans(d: number): Promise<Span[]> {
  const w = await q.get(`SELECT * FROM weekly_hours WHERE dow=?`, d);
  return w && w.open ? parseJson<Span[]>(w.spans, []) : [];
}
export interface DayInfo {
  mask: boolean[];
  state: 'open' | 'closed' | 'blocked';
}
export async function centerDay(date: string): Promise<DayInfo> {
  const sp = await q.get(`SELECT * FROM special_dates WHERE date=? ORDER BY seq DESC LIMIT 1`, date);
  const fb = await q.get(
    `SELECT * FROM blocks WHERE date_from<=? AND date_to>=? AND start_min IS NULL ORDER BY seq DESC LIMIT 1`, date, date);
  let spans: Span[];
  let state: DayInfo['state'] = 'open';
  if (fb && (!sp || fb.seq > sp.seq)) {
    spans = [];
    state = 'blocked';
  } else if (sp) spans = parseJson<Span[]>(sp.spans, []);
  else spans = await weeklySpans(dow(date));
  const mask = maskFromSpans(spans);
  for (const b of await q.all(`SELECT * FROM blocks WHERE date_from<=? AND date_to>=? AND start_min IS NOT NULL`, date, date))
    for (let k = b.start_min / 30; k < b.end_min / 30; k++) mask[k] = false;
  if (state === 'open' && !mask.some(Boolean)) state = 'closed';
  return { mask, state };
}

export interface Spec { id: number; name: string; mask: boolean[]; cls: string }
export async function loadSpecs(date: string, center: boolean[]): Promise<Spec[]> {
  const d = dow(date);
  const out: Spec[] = [];
  for (const s of await q.all(`SELECT * FROM specialists WHERE active=1 ORDER BY id`)) {
    let shift: boolean[];
    if (s.schedule) {
      const sch = parseJson<Record<string, Span[]>>(s.schedule, {});
      shift = maskFromSpans(sch[String(d)] ?? []);
    } else shift = new Array<boolean>(SLOTS).fill(true);
    const mask = shift.map((v, k) => v && center[k]);
    for (const a of await q.all(`SELECT * FROM absences WHERE specialist_id=? AND date=?`, s.id, date)) {
      const from = a.start_min ?? 0, to = a.end_min ?? 1440;
      for (let k = from / 30; k < to / 30; k++) mask[k] = false;
    }
    out.push({ id: s.id, name: s.name, mask, cls: mask.map((v) => (v ? 1 : 0)).join('') });
  }
  return out;
}
const covers = (mask: boolean[], s: number, e: number) => {
  for (let k = s; k < e; k++) if (!mask[k]) return false;
  return true;
};

// ---------- Carga del día ----------
export interface Item {
  key: string; s: number; e: number; fixed: number | null; broken: boolean;
  isHold: boolean; bookingId?: number; holdUserId?: number;
}
export interface DayCtx { date: string; center: DayInfo; specs: Spec[]; items: Item[]; cap: number[]; used: number[]; holdUsed: number[] }

export interface LoadOpts { excludeBookingId?: number; excludeHoldUserId?: number }

export async function loadDay(date: string, opts: LoadOpts = {}): Promise<DayCtx> {
  const center = await centerDay(date);
  const specs = await loadSpecs(date, center.mask);
  const now = clock.now();
  const raw: { key: string; s: number; e: number; spec: number | null; isHold: boolean; bookingId?: number; holdUserId?: number }[] = [];

  const bookings = await q.all(
    `SELECT * FROM bookings WHERE status IN ('PENDING','CONFIRMED') AND (date=? OR id IN (SELECT booking_id FROM modifications WHERE status='PENDING' AND new_date=?))`,
    date, date);
  for (const b of bookings) {
    if (b.id === opts.excludeBookingId) continue;
    const mod = await q.get(`SELECT * FROM modifications WHERE booking_id=? AND status='PENDING'`, b.id);
    const spec = b.status === 'CONFIRMED' ? b.specialist_id : null;
    const hasOrig = b.date === date;
    const hasMod = mod && mod.new_date === date;
    if (hasOrig && hasMod && mod.new_start < b.end_min && b.start_min < mod.new_end) {
      // P-22: en los intervalos solapados la cita cuenta una sola vez -> ítem unión
      raw.push({ key: `b${b.id}u`, s: Math.min(b.start_min, mod.new_start) / 30, e: Math.max(b.end_min, mod.new_end) / 30, spec, isHold: false, bookingId: b.id });
      continue;
    }
    if (hasOrig) raw.push({ key: `b${b.id}`, s: b.start_min / 30, e: b.end_min / 30, spec, isHold: false, bookingId: b.id });
    if (hasMod) raw.push({ key: `m${mod.id}`, s: mod.new_start / 30, e: mod.new_end / 30, spec: null, isHold: false, bookingId: b.id });
  }
  for (const h of await q.all(`SELECT * FROM holds WHERE date=? AND expires_at>?`, date, now)) {
    if (h.user_id === opts.excludeHoldUserId) continue;
    raw.push({ key: `h${h.id}`, s: h.start_min / 30, e: h.end_min / 30, spec: null, isHold: true, holdUserId: h.user_id });
  }

  const items: Item[] = raw.map((r) => {
    const anyCovers = specs.some((sp) => covers(sp.mask, r.s, r.e));
    let fixed: number | null = null;
    if (r.spec !== null) {
      const sp = specs.find((x) => x.id === r.spec);
      if (sp && covers(sp.mask, r.s, r.e)) fixed = sp.id; // si su especialista ya no puede, cuenta sin especialista fijo (P-18)
    }
    return { key: r.key, s: r.s, e: r.e, fixed, broken: !anyCovers, isHold: r.isHold, bookingId: r.bookingId, holdUserId: r.holdUserId };
  });

  const cap = new Array<number>(SLOTS).fill(0), used = new Array<number>(SLOTS).fill(0), holdUsed = new Array<number>(SLOTS).fill(0);
  for (const sp of specs) for (let k = 0; k < SLOTS; k++) if (sp.mask[k]) cap[k]++;
  for (const it of items) for (let k = it.s; k < it.e; k++) { used[k]++; if (it.isHold) holdUsed[k]++; }
  return { date, center, specs, items, cap, used, holdUsed };
}

// ---------- Factibilidad exacta ----------
class Timeout extends Error {}
export interface Extra { s: number; e: number; fixed?: number | null }

/** ¿Existe una asignación en la que cada ítem lo atiende un único especialista libre en todo su rango? */
export function feasible(ctx: DayCtx, extras: Extra[] = [], deadline = Date.now() + ENGINE_BUDGET_MS): { ok: boolean; timeout: boolean } {
  if (engineState.delayMs > ENGINE_BUDGET_MS) return { ok: false, timeout: true };
  const specs = ctx.specs;
  const nSp = specs.length;
  const occ: Uint8Array[] = specs.map(() => new Uint8Array(SLOTS));
  const idx = new Map<number, number>(specs.map((s, i) => [s.id, i]));
  const floating: { s: number; e: number; elig: number[] }[] = [];

  const all: Extra[] = [
    ...ctx.items.filter((i) => !i.broken).map((i) => ({ s: i.s, e: i.e, fixed: i.fixed })),
    ...extras,
  ];
  for (const it of all) {
    if (it.fixed != null && idx.has(it.fixed)) {
      const o = occ[idx.get(it.fixed)!];
      for (let k = it.s; k < it.e; k++) o[k] = 1;
    } else {
      const elig: number[] = [];
      for (let i = 0; i < nSp; i++) if (covers(specs[i].mask, it.s, it.e)) elig.push(i);
      if (!elig.length) return { ok: false, timeout: false };
      floating.push({ s: it.s, e: it.e, elig });
    }
  }
  // Necesaria: por intervalo, ítems ≤ especialistas libres
  const cnt = new Array<number>(SLOTS).fill(0);
  for (const f of floating) for (let k = f.s; k < f.e; k++) cnt[k]++;
  for (let k = 0; k < SLOTS; k++) {
    let free = 0;
    for (let i = 0; i < nSp; i++) if (specs[i].mask[k] && !occ[i][k]) free++;
    if (cnt[k] > free) return { ok: false, timeout: false };
  }
  floating.sort((a, b) => a.elig.length - b.elig.length || a.s - b.s);

  let nodes = 0;
  const place = (i: number): boolean => {
    if (i === floating.length) return true;
    if ((++nodes & 1023) === 0 && Date.now() > deadline) throw new Timeout();
    const f = floating[i];
    const tried = new Set<string>();
    for (const sp of f.elig) {
      const o = occ[sp];
      let clash = false;
      for (let k = f.s; k < f.e; k++) if (o[k]) { clash = true; break; }
      if (clash) continue;
      const sig = specs[sp].cls + '|' + o.join('');
      if (tried.has(sig)) continue; // simetría: especialistas equivalentes
      tried.add(sig);
      for (let k = f.s; k < f.e; k++) o[k] = 1;
      const ok = place(i + 1);
      for (let k = f.s; k < f.e; k++) o[k] = 0;
      if (ok) return true;
    }
    return false;
  };
  try {
    return { ok: place(0), timeout: false };
  } catch (e) {
    if (e instanceof Timeout) return { ok: false, timeout: true };
    throw e;
  }
}

// ---------- Reglas por cuenta / beneficiario ----------
export async function accountMinutes(userId: number, serviceId: number, date: string, excludeBookingId?: number): Promise<number> {
  const r = await q.get(
    `SELECT COALESCE(SUM(end_min-start_min),0)::bigint AS m FROM bookings
      WHERE user_id=? AND service_id=? AND date=? AND status IN ('PENDING','CONFIRMED','ATTENDED') AND id<>?`,
    userId, serviceId, date, excludeBookingId ?? -1);
  return r!.m;
}
export async function crossingBooking(userId: number, norm: string, date: string, s: number, e: number, excludeBookingId?: number) {
  return await q.get(
    `SELECT b.*, sv.name AS service FROM bookings b JOIN services sv ON sv.id=b.service_id
      WHERE b.user_id=? AND b.beneficiary_norm=? AND b.date=? AND b.status IN ('PENDING','CONFIRMED')
        AND b.start_min<? AND b.end_min>? AND b.id<>?`,
    userId, norm, date, e, s, excludeBookingId ?? -1);
}

// ---------- Disponibilidad visual (HU-009) ----------
export type SlotState = 'available' | 'mine' | 'held' | 'reserved' | 'unavailable';
export interface SlotView { start: number; end: number; state: SlotState; label: string; reason?: string; free: number; selectable: boolean }

export interface AvailOpts {
  userId: number; serviceId: number; date: string; beneficiaryNorm: string;
  minDuration: number; excludeBookingId?: number; keepDuration?: number;
}
export const STATE_LABEL: Record<SlotState, string> = {
  available: 'Disponible', mine: 'Mi selección', held: 'Bloqueado temporalmente', reserved: 'Reservado', unavailable: 'No disponible',
};

export async function computeAvailability(o: AvailOpts): Promise<{ intervals: SlotView[]; timedOut: boolean }> {
  const now = clock.now();
  const ctx = await loadDay(o.date, { excludeBookingId: o.excludeBookingId, excludeHoldUserId: o.userId });
  const m = o.keepDuration ? Math.min(o.minDuration, o.keepDuration) : o.minDuration;
  const n = Math.ceil(m / 30);
  const deadline = Date.now() + ENGINE_BUDGET_MS;
  let timedOut = false;

  const base = await accountMinutes(o.userId, o.serviceId, o.date, o.excludeBookingId);
  const capOk = base + n * 30 <= MAX_DAY_MIN;
  const sameDay = await q.all(
    `SELECT start_min,end_min FROM bookings WHERE user_id=? AND beneficiary_norm=? AND date=? AND status IN ('PENDING','CONFIRMED') AND id<>?`,
    o.userId, o.beneficiaryNorm, o.date, o.excludeBookingId ?? -1);
  const crossSlot = new Array<boolean>(SLOTS).fill(false);
  for (const b of sameDay) for (let k = b.start_min / 30; k < b.end_min / 30; k++) crossSlot[k] = true;

  const winOk = new Array<boolean>(SLOTS).fill(false);
  for (let s = 0; s + n <= SLOTS; s++) {
    if (!capOk) break;
    if (limaMs(o.date, s * 30) - now < MIN_LEAD_MIN * MIN) continue;
    let ok = true;
    for (let k = s; k < s + n; k++) if (!ctx.center.mask[k] || crossSlot[k] || ctx.cap[k] < 1) { ok = false; break; }
    if (!ok) continue;
    const r = feasible(ctx, [{ s, e: s + n }], deadline);
    if (r.timeout) timedOut = true;
    winOk[s] = r.ok;
  }
  const own = await q.get(`SELECT * FROM holds WHERE user_id=? AND date=? AND expires_at>?`, o.userId, o.date, now);

  const intervals: SlotView[] = [];
  for (let k = 0; k < SLOTS; k++) {
    if (!ctx.center.mask[k]) continue;
    const start = k * 30, end = start + 30;
    const free = ctx.cap[k] - ctx.used[k];
    const mk = (state: SlotState, label?: string, reason?: string): SlotView =>
      ({ start, end, state, label: label ?? STATE_LABEL[state], reason, free, selectable: state === 'available' || state === 'mine' });
    if (own && own.start_min <= start && own.end_min >= end && own.service_id === o.serviceId) { intervals.push(mk('mine')); continue; }
    if (limaMs(o.date, start) - now < MIN_LEAD_MIN * MIN) { intervals.push(mk('unavailable', undefined, 'TOO_SOON')); continue; }
    if (ctx.cap[k] === 0 && ctx.used[k] === 0) { intervals.push(mk('unavailable', undefined, 'NO_CAPACITY')); continue; }
    if (free <= 0) { intervals.push(mk(ctx.holdUsed[k] > 0 ? 'held' : 'reserved')); continue; }
    if (crossSlot[k]) { intervals.push(mk('unavailable', undefined, 'CROSS')); continue; }
    let green = false;
    for (let s = Math.max(0, k - n + 1); s <= k && s + n <= SLOTS; s++) if (winOk[s]) { green = true; break; }
    intervals.push(green ? mk('available') : mk('unavailable', M.M08, 'NO_MIN_DURATION'));
  }
  return { intervals, timedOut };
}

export function todayLima(): string {
  return toLima(clock.now()).date;
}
export { addDays };
