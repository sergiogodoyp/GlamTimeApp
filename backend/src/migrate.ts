// Migraciones versionadas: ejecuta, en orden y una sola vez, los archivos de backend/migrations (NNN_nombre.sql).
// El estado queda en la tabla schema_migrations; el bloqueo asesor evita que dos réplicas migren a la vez.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pool } from './db';
import { log } from './logger';

export const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');
const LOCK_KEY = 7001;

export interface Migration { version: string; name: string; sql: string; checksum: string }

/** Lee y ordena los archivos de migración; el número inicial define el orden. */
export function loadMigrations(dir = MIGRATIONS_DIR): Migration[] {
  const files = fs.readdirSync(dir).filter((f) => /^\d{3}_.+\.sql$/.test(f)).sort();
  const seen = new Set<string>();
  return files.map((f) => {
    const version = f.slice(0, 3);
    if (seen.has(version)) throw new Error(`Migración duplicada con el número ${version}: ${f}`);
    seen.add(version);
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    return { version, name: f.replace(/\.sql$/, ''), sql, checksum: crypto.createHash('sha256').update(sql).digest('hex') };
  });
}

export async function migrate(dir = MIGRATIONS_DIR): Promise<string[]> {
  const migrations = loadMigrations(dir);
  const c = await pool.connect();
  const applied: string[] = [];
  try {
    await c.query(`SELECT pg_advisory_lock(${LOCK_KEY})`); // varias réplicas arrancando a la vez
    await c.query(`CREATE TABLE IF NOT EXISTS schema_migrations (version TEXT PRIMARY KEY, name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`);
    const done = new Map<string, string>((await c.query('SELECT version, checksum FROM schema_migrations')).rows.map((r) => [r.version, r.checksum]));
    for (const m of migrations) {
      const prev = done.get(m.version);
      if (prev) {
        if (prev !== m.checksum) throw new Error(`La migración ${m.name} ya se aplicó y su contenido cambió. Crea una migración nueva en lugar de editarla.`);
        continue;
      }
      try {
        await c.query('BEGIN');
        await c.query(m.sql);
        await c.query('INSERT INTO schema_migrations(version, name, checksum) VALUES ($1,$2,$3)', [m.version, m.name, m.checksum]);
        await c.query('COMMIT');
      } catch (e) {
        await c.query('ROLLBACK').catch(() => {});
        throw new Error(`Falló la migración ${m.name}: ${e instanceof Error ? e.message : e}`);
      }
      applied.push(m.name);
      log.info('Migración aplicada', { migración: m.name });
    }
  } finally {
    await c.query(`SELECT pg_advisory_unlock(${LOCK_KEY})`).catch(() => {});
    c.release();
  }
  return applied;
}

// Uso desde la línea de comandos: `npm run migrate`
if (require.main === module) {
  migrate()
    .then((a) => { log.info(a.length ? `Migraciones aplicadas: ${a.length}` : 'La base ya está al día'); return pool.end(); })
    .catch((e) => { log.error('Falló la migración', e); process.exit(1); });
}
