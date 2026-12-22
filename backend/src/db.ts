import { AsyncLocalStorage } from 'node:async_hooks';
import { Pool, PoolClient, types } from 'pg';
import { ApiError, clock } from './core';
import { config } from './config';
import { log } from './logger';

// BIGINT (epoch en ms) y COUNT llegan como número, no como texto.
types.setTypeParser(20, (v) => Number(v));

export const pool = new Pool({ connectionString: config.db.url, max: config.db.poolSize });
// Un error en una conexión inactiva (por ejemplo, la base reinicia) no debe tumbar el proceso
pool.on('error', (e) => log.error('Error en una conexión inactiva de PostgreSQL', e));

const TABLES = [
  'history', 'notifications', 'outbox', 'tokens', 'email_changes', 'invitations', 'login_attempts',
  'sessions', 'holds', 'modifications', 'bookings', 'absences', 'specialists', 'blocks', 'special_dates',
  'weekly_hours', 'services', 'users', 'establishment', 'config_seq',
];
// Tablas con clave SERIAL 'id' (para devolver lastInsertRowid con RETURNING)
const ID_TABLES = new Set(['users', 'invitations', 'services', 'config_seq', 'special_dates', 'blocks', 'specialists', 'absences',
  'bookings', 'modifications', 'holds', 'notifications', 'outbox', 'history']);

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
  for (const h of hooks) { try { h(); } catch (e) { log.error('Falló una tarea posterior a la transacción', e); } } // solo si la transacción se confirmó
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
