import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MIGRATIONS_DIR, loadMigrations } from './migrate';

describe('migraciones', () => {
  it('las del proyecto están numeradas sin saltos y en orden', () => {
    const m = loadMigrations(MIGRATIONS_DIR);
    expect(m.length).toBeGreaterThanOrEqual(2);
    m.forEach((x, i) => expect(x.version).toBe(String(i + 1).padStart(3, '0')));
    for (const x of m) expect(x.checksum).toMatch(/^[0-9a-f]{64}$/);
  });
  it('ignora archivos que no siguen el patrón NNN_nombre.sql y ordena por número', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mig-'));
    for (const f of ['010_b.sql', '002_a.sql', 'notas.txt', '1_mal.sql']) fs.writeFileSync(path.join(dir, f), 'SELECT 1;');
    expect(loadMigrations(dir).map((x) => x.name)).toEqual(['002_a', '010_b']);
  });
  it('rechaza dos migraciones con el mismo número', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mig-'));
    for (const f of ['001_a.sql', '001_b.sql']) fs.writeFileSync(path.join(dir, f), 'SELECT 1;');
    expect(() => loadMigrations(dir)).toThrow(/duplicada/);
  });
  it('el checksum cambia si cambia el contenido', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mig-'));
    fs.writeFileSync(path.join(dir, '001_a.sql'), 'SELECT 1;');
    const a = loadMigrations(dir)[0].checksum;
    fs.writeFileSync(path.join(dir, '001_a.sql'), 'SELECT 2;');
    expect(loadMigrations(dir)[0].checksum).not.toBe(a);
  });
});
