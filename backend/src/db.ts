import { AsyncLocalStorage } from 'node:async_hooks';
import { Pool, PoolClient, types } from 'pg';
import { ApiError, clock } from './core';

// BIGINT (epoch en ms) y COUNT llegan como número, no como texto.
types.setTypeParser(20, (v) => Number(v));

export const DATABASE_URL = process.env.DATABASE_URL ?? 'postgres://glamtime:glamtime@localhost:5433/glamtime';
export const pool = new Pool({ connectionString: DATABASE_URL, max: Number(process.env.PG_POOL ?? 10) });

const TABLES = [
  'history', 'notifications', 'outbox', 'tokens', 'email_changes', 'invitations', 'login_attempts',
  'sessions', 'holds', 'modifications', 'bookings', 'absences', 'specialists', 'blocks', 'special_dates',
  'weekly_hours', 'services', 'users', 'establishment', 'config_seq',
];
// Tablas con clave SERIAL 'id' (para devolver lastInsertRowid con RETURNING)
const ID_TABLES = new Set(['users', 'invitations', 'services', 'config_seq', 'special_dates', 'blocks', 'specialists', 'absences',
  'bookings', 'modifications', 'holds', 'notifications', 'outbox', 'history']);

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS establishment (id BIGINT PRIMARY KEY, name TEXT NOT NULL, created_at BIGINT NOT NULL);
  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    role TEXT NOT NULL CHECK (role IN ('OWNER','ADMIN','CLIENT')),
    name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, phone TEXT NOT NULL,
    pass_hash TEXT NOT NULL, email_verified BIGINT NOT NULL DEFAULT 0, active BIGINT NOT NULL DEFAULT 1,
    consent_at BIGINT, consent_version TEXT, created_at BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, user_id BIGINT NOT NULL, created_at BIGINT NOT NULL, last_activity BIGINT NOT NULL,
    revoked BIGINT NOT NULL DEFAULT 0, revoked_reason TEXT
  );
  CREATE TABLE IF NOT EXISTS login_attempts (email TEXT PRIMARY KEY, fails BIGINT NOT NULL DEFAULT 0, locked_until BIGINT);
  CREATE TABLE IF NOT EXISTS tokens (
    token TEXT PRIMARY KEY, kind TEXT NOT NULL, user_id BIGINT, expires_at BIGINT NOT NULL, used BIGINT NOT NULL DEFAULT 0, seq BIGSERIAL
  );
  CREATE TABLE IF NOT EXISTS invitations (
    id SERIAL PRIMARY KEY, email TEXT NOT NULL, token TEXT NOT NULL, expires_at BIGINT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING', created_at BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS email_changes (
    token TEXT PRIMARY KEY, user_id BIGINT NOT NULL, new_email TEXT NOT NULL, expires_at BIGINT NOT NULL, used BIGINT NOT NULL DEFAULT 0, seq BIGSERIAL
  );
  CREATE TABLE IF NOT EXISTS services (
    id SERIAL PRIMARY KEY, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
    min_duration BIGINT NOT NULL, active BIGINT NOT NULL DEFAULT 1
  );
  CREATE UNIQUE INDEX IF NOT EXISTS ux_services_name ON services (LOWER(name));
  CREATE TABLE IF NOT EXISTS weekly_hours (dow BIGINT PRIMARY KEY, open BIGINT NOT NULL, spans TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS config_seq (id SERIAL PRIMARY KEY, at BIGINT);
  CREATE TABLE IF NOT EXISTS special_dates (id SERIAL PRIMARY KEY, date TEXT NOT NULL, spans TEXT NOT NULL, seq BIGINT NOT NULL);
  CREATE TABLE IF NOT EXISTS blocks (
    id SERIAL PRIMARY KEY, date_from TEXT NOT NULL, date_to TEXT NOT NULL,
    start_min BIGINT, end_min BIGINT, reason TEXT, seq BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS specialists (
    id SERIAL PRIMARY KEY, name TEXT NOT NULL, active BIGINT NOT NULL DEFAULT 1, schedule TEXT
  );
  CREATE TABLE IF NOT EXISTS absences (
    id SERIAL PRIMARY KEY, specialist_id BIGINT NOT NULL, date TEXT NOT NULL, start_min BIGINT, end_min BIGINT, reason TEXT
  );
  CREATE TABLE IF NOT EXISTS bookings (
    id SERIAL PRIMARY KEY, code TEXT NOT NULL UNIQUE, user_id BIGINT NOT NULL, service_id BIGINT NOT NULL,
    date TEXT NOT NULL, start_min BIGINT NOT NULL, end_min BIGINT NOT NULL,
    is_self BIGINT NOT NULL DEFAULT 1, beneficiary_name TEXT NOT NULL, beneficiary_norm TEXT NOT NULL,
    status TEXT NOT NULL, specialist_id BIGINT, needs_attention BIGINT NOT NULL DEFAULT 0,
    reason TEXT, cancelled_by TEXT, idem_key TEXT, created_at BIGINT NOT NULL, updated_at BIGINT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS ix_book_date ON bookings(date, status);
  CREATE TABLE IF NOT EXISTS modifications (
    id SERIAL PRIMARY KEY, booking_id BIGINT NOT NULL, new_date TEXT NOT NULL, new_start BIGINT NOT NULL,
    new_end BIGINT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING', reason TEXT, created_at BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS holds (
    id SERIAL PRIMARY KEY, user_id BIGINT NOT NULL UNIQUE, service_id BIGINT NOT NULL, date TEXT NOT NULL,
    start_min BIGINT NOT NULL, end_min BIGINT NOT NULL, beneficiary_name TEXT NOT NULL, beneficiary_norm TEXT NOT NULL,
    is_self BIGINT NOT NULL DEFAULT 1, modify_booking_id BIGINT, created_at BIGINT NOT NULL, expires_at BIGINT NOT NULL,
    notified BIGINT NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY, user_id BIGINT NOT NULL, at BIGINT NOT NULL, type TEXT NOT NULL,
    title TEXT NOT NULL, body TEXT NOT NULL, read BIGINT NOT NULL DEFAULT 0, booking_id BIGINT
  );
  CREATE TABLE IF NOT EXISTS outbox (
    id SERIAL PRIMARY KEY, to_email TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL, kind TEXT NOT NULL,
    link TEXT, status TEXT NOT NULL DEFAULT 'PENDING', attempts BIGINT NOT NULL DEFAULT 0, error TEXT, created_at BIGINT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS history (
    id SERIAL PRIMARY KEY, entity TEXT NOT NULL, entity_id BIGINT NOT NULL, at BIGINT NOT NULL,
    by_user BIGINT, by_name TEXT, from_value TEXT, to_value TEXT, reason TEXT, detail TEXT
  );
  CREATE INDEX IF NOT EXISTS ix_hist ON history(entity, entity_id);
  ALTER TABLE tokens ADD COLUMN IF NOT EXISTS seq BIGSERIAL;
  ALTER TABLE email_changes ADD COLUMN IF NOT EXISTS seq BIGSERIAL;
`;

export async function createSchema() {
  const c = await pool.connect();
  try {
    await c.query('SELECT pg_advisory_lock(7001)'); // varias réplicas arrancando a la vez
    await c.query(SCHEMA);
  } finally {
    await c.query('SELECT pg_advisory_unlock(7001)').catch(() => {});
    c.release();
  }
}

export async function wipeAll() {
  await exec(`TRUNCATE ${TABLES.join(', ')} RESTART IDENTITY CASCADE`, []);
}

const als = new AsyncLocalStorage<PoolClient>();
const conv = (sql: string) => {
  let n = 0;
  return sql.replace(/\?/g, () => '$' + ++n);
};
const exec = (sql: string, p: unknown[]) => (als.getStore() ?? pool).query(conv(sql), p as any[]);

/** Serializa el procesamiento de solicitudes en este proceso (misma semántica que el motor síncrono anterior). */
let chain: Promise<void> = Promise.resolve();
export function acquire(): Promise<() => void> {
  let release!: () => void;
  const mine = new Promise<void>((r) => (release = r));
  const prev = chain;
  chain = prev.then(() => mine);
  return prev.then(() => release);
}
export async function exclusive<T>(fn: () => Promise<T>): Promise<T> {
  const rel = await acquire();
  try {
    return await fn();
  } finally {
    rel();
  }
}

class Rollback extends Error {
  constructor(public payload: ApiError) {
    super('rollback');
  }
}
/** Ejecuta fn en una transacción; si lanza (ApiError u otro) se revierte. Las anidadas se unen a la externa. */
export async function tx<T>(fn: () => Promise<T> | T): Promise<T> {
  if (als.getStore()) return fn();
  const hooks: Array<() => void> = [];
  const c = await pool.connect();
  let r: T;
  try {
    // BEGIN y el bloqueo en un solo viaje a la base (el bloqueo también serializa entre réplicas)
    await c.query('BEGIN; SELECT pg_advisory_xact_lock(42)');
    r = await hooksAls.run(hooks, () => als.run(c, async () => fn()));
    await c.query('COMMIT');
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
  for (const h of hooks) { try { h(); } catch (e) { console.error('afterCommit', e); } } // solo si la transacción se confirmó
  return r;
}

const hooksAls = new AsyncLocalStorage<Array<() => void>>();
/** Ejecuta fn cuando la transacción actual se confirma (si no hay transacción, de inmediato). Se descarta si se revierte. */
export function afterCommit(fn: () => void) {
  const h = hooksAls.getStore();
  if (h) h.push(fn); else fn();
}

export const q = {
  get: async <T = any>(sql: string, ...p: unknown[]): Promise<T | undefined> => (await exec(sql, p)).rows[0] as T | undefined,
  all: async <T = any>(sql: string, ...p: unknown[]): Promise<T[]> => (await exec(sql, p)).rows as T[],
  run: async (sql: string, ...p: unknown[]): Promise<{ lastInsertRowid: number; changes: number }> => {
    const m = /^\s*INSERT\s+INTO\s+(\w+)/i.exec(sql);
    const ret = m && ID_TABLES.has(m[1].toLowerCase()) && !/RETURNING/i.test(sql) ? ' RETURNING id' : '';
    const r = await exec(sql + ret, p);
    return { lastInsertRowid: Number(r.rows[0]?.id ?? 0), changes: r.rowCount ?? 0 };
  },
};

export async function nextSeq(): Promise<number> {
  return (await q.run('INSERT INTO config_seq(at) VALUES (?)', clock.now())).lastInsertRowid;
}

export async function hist(
  entity: string,
  id: number,
  by: { id: number; name: string } | null,
  from: string | null,
  to: string | null,
  reason?: string | null,
  detail?: unknown,
) {
  await q.run(
    `INSERT INTO history(entity,entity_id,at,by_user,by_name,from_value,to_value,reason,detail) VALUES (?,?,?,?,?,?,?,?,?)`,
    entity, id, clock.now(), by?.id ?? null, by?.name ?? 'Sistema', from, to, reason ?? null,
    detail === undefined ? null : JSON.stringify(detail),
  );
}
export { Rollback };
