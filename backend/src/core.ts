// Núcleo: reloj inyectable, errores, validadores y utilidades de tiempo.
// Zona horaria del centro: America/Lima (UTC-5, sin horario de verano).

export const TZ_OFFSET_MS = -5 * 3600_000;
export const MIN = 60_000;

// ---------- Reloj inyectable (RNF: plazos con la hora del servidor) ----------
let clockOffset = 0;
let frozenAt: number | null = null;
export const clock = {
  now(): number {
    return frozenAt !== null ? frozenAt : Date.now() + clockOffset;
  },
  set(ms: number) {
    frozenAt = ms;
  },
  advance(ms: number) {
    if (frozenAt !== null) frozenAt += ms;
    else clockOffset += ms;
  },
  reset() {
    frozenAt = null;
    clockOffset = 0;
  },
};

// ---------- Conversión Lima <-> epoch ----------
const pad = (n: number) => String(n).padStart(2, '0');

/** 'YYYY-MM-DD' + minutos desde medianoche (hora Lima) -> epoch ms */
export function limaMs(date: string, minutes: number): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y, m - 1, d, 0, minutes) - TZ_OFFSET_MS;
}
/** epoch -> {date, minutes} en hora Lima */
export function toLima(ms: number): { date: string; minutes: number; seconds: number } {
  const dt = new Date(ms + TZ_OFFSET_MS);
  return {
    date: `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`,
    minutes: dt.getUTCHours() * 60 + dt.getUTCMinutes(),
    seconds: dt.getUTCSeconds(),
  };
}
/** Acepta '2026-12-15T10:00:00' (hora Lima, sin zona) o ISO con zona */
export function parseLimaLocal(s: string): number {
  if (/[zZ]|[+-]\d\d:?\d\d$/.test(s)) return new Date(s).getTime();
  const m = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d))?$/.exec(s);
  if (!m) throw new Error('Fecha inválida');
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)) - TZ_OFFSET_MS;
}
export function isoLocal(ms: number): string {
  const l = toLima(ms);
  return `${l.date}T${pad(Math.floor(l.minutes / 60))}:${pad(l.minutes % 60)}:${pad(l.seconds)}`;
}
export function isDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}
export function addDays(date: string, n: number): string {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}
export function dow(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = domingo
}
export function hhmm(min: number): string {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}
export function fmtDateEs(date: string): string {
  const [y, m, d] = date.split('-');
  return `${d}/${m}/${y}`;
}

// ---------- Errores ----------
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}
export const bad = (code: string, msg: string, extra?: Record<string, unknown>) => new ApiError(400, code, msg, extra);
export const conflict = (code: string, msg: string, extra?: Record<string, unknown>) => new ApiError(409, code, msg, extra);
export const forbidden = (msg = 'Acceso denegado.') => new ApiError(403, 'FORBIDDEN', msg);
export const notFound = (msg = 'No encontrado.') => new ApiError(404, 'NOT_FOUND', msg);

// ---------- Mensajes (Anexo B.2) ----------
export const M = {
  M01: 'Correo o contraseña incorrectos.',
  M02: 'Demasiados intentos. Intenta nuevamente en 15 minutos.',
  M03: 'Tu sesión venció por inactividad. Inicia sesión para continuar.',
  M04: 'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña.',
  M05: 'El horario acaba de ocuparse',
  M06: 'El horario ya no cumple la anticipación mínima de 60 minutos',
  M07: 'No fue revisada a tiempo',
  M08: 'No alcanza la duración mínima',
  M09: (n: number) => `Debes reservar al menos ${n} minutos para este servicio.`,
  M10: 'Ningún especialista puede atender este rango completo.',
  M11: 'Solo puedes elegir intervalos consecutivos.',
  M12: 'Superas el máximo de 2 horas por servicio y día.',
  M13: 'Esta persona ya tiene una cita en ese horario.',
  M14: 'Alcanzaste el máximo de 5 solicitudes pendientes.',
  M15: 'Solo puedes reservar hasta 60 días por adelantado.',
  M16: 'Ese correo ya pertenece a otra cuenta.',
  M17: 'La contraseña actual no es correcta.',
  M18: (nombre: string) => `Esta elección deja sin especialista a otra solicitud pendiente. Se sugiere: ${nombre}.`,
};

// ---------- Validadores (Anexo B.1) ----------
export function normEmail(s: unknown): string {
  return typeof s === 'string' ? s.trim().toLowerCase() : '';
}
export function validEmail(s: string): boolean {
  return s.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && !/\.\./.test(s) && !/^[.]|[.]@/.test(s);
}
export function normPhone(s: unknown): string | null {
  if (typeof s !== 'string') return null;
  let t = s.trim();
  if (t.startsWith('+51')) t = t.slice(3);
  t = t.replace(/\s+/g, '');
  return /^9\d{8}$/.test(t) ? t : null;
}
export function validPassword(s: unknown): s is string {
  return typeof s === 'string' && s.length >= 8 && s.length <= 64;
}
export function validPersonName(s: unknown): string | null {
  if (typeof s !== 'string') return null;
  const t = s.trim().replace(/\s+/g, ' ');
  if (t.length < 2 || t.length > 100) return null;
  return /^[\p{L}\p{M}'’ -]+$/u.test(t) ? t : null;
}
/** Comparación de nombres (RN-20): sin mayúsculas, tildes ni espacios sobrantes; la ñ se distingue. */
export function normName(s: string): string {
  return s
    .toLowerCase()
    .replace(/ñ/g, '\u0001')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    // eslint-disable-next-line no-control-regex -- \u0001 es un marcador temporal para conservar la ñ al quitar los acentos
    .replace(/\u0001/g, 'ñ')
    .replace(/\s+/g, ' ')
    .trim();
}

export type Span = [number, number];
/** Valida tramos [apertura, cierre] en minutos: múltiplos de 30, cierre ≤ 24:00, sin solapes ni inversiones. */
export function validateSpans(spans: unknown): Span[] {
  if (!Array.isArray(spans)) throw bad('INVALID_SPANS', 'Los tramos no son válidos.');
  const out: Span[] = [];
  for (const s of spans) {
    if (!Array.isArray(s) || s.length !== 2 || !s.every((n) => Number.isInteger(n)))
      throw bad('INVALID_SPANS', 'Los tramos no son válidos.');
    const [a, b] = s as Span;
    if (a < 0 || b > 1440 || a % 30 !== 0 || b % 30 !== 0)
      throw bad('INVALID_SPANS', 'Las horas deben ser múltiplos de 30 minutos y no pasar de las 24:00.');
    if (b <= a) throw bad('INVALID_SPANS', 'El cierre debe ser posterior a la apertura.');
    out.push([a, b]);
  }
  out.sort((x, y) => x[0] - y[0]);
  for (let i = 1; i < out.length; i++)
    if (out[i][0] < out[i - 1][1]) throw bad('INVALID_SPANS', 'Los tramos de un mismo día no pueden superponerse.');
  return out;
}

export function parseJson<T>(s: string | null | undefined, def: T): T {
  if (!s) return def;
  try {
    return JSON.parse(s) as T;
  } catch {
    return def;
  }
}

// Utilidades secuenciales para callbacks asíncronos (una sola conexión en transacción).
export async function amap<T, U>(a: T[], f: (x: T, i: number) => Promise<U>): Promise<U[]> {
  const o: U[] = [];
  for (let i = 0; i < a.length; i++) o.push(await f(a[i], i));
  return o;
}
export async function afilter<T>(a: T[], f: (x: T) => Promise<boolean>): Promise<T[]> {
  const o: T[] = [];
  for (const x of a) if (await f(x)) o.push(x);
  return o;
}
export async function afind<T>(a: T[], f: (x: T) => Promise<boolean>): Promise<T | undefined> {
  for (const x of a) if (await f(x)) return x;
  return undefined;
}
