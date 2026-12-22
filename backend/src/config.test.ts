import { afterEach, describe, expect, it, vi } from 'vitest';

async function load(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const k of ['PORT', 'BASE_URL', 'DATABASE_URL', 'PG_POOL', 'TEST_MODE', 'NODE_ENV', 'LOG_LEVEL', 'LOG_FORMAT', 'SMTP_PORT']) vi.stubEnv(k, undefined as unknown as string);
  for (const [k, v] of Object.entries(env)) if (v !== undefined) vi.stubEnv(k, v);
  return import('./config');
}
afterEach(() => vi.unstubAllEnvs());

describe('configuración', () => {
  it('usa valores por defecto razonables', async () => {
    const { config } = await load({});
    expect(config.port).toBe(3000);
    expect(config.baseUrl).toBe('http://localhost:3000');
    expect(config.db.poolSize).toBe(10);
    expect(config.log.level).toBe('info');
    expect(config.testMode).toBe(false);
  });
  it('lee y normaliza las variables (quita la barra final de BASE_URL)', async () => {
    const { config } = await load({ PORT: '8080', BASE_URL: 'https://app.onrender.com/', PG_POOL: '5', LOG_LEVEL: 'debug' });
    expect([config.port, config.baseUrl, config.db.poolSize, config.log.level]).toEqual([8080, 'https://app.onrender.com', 5, 'debug']);
  });
  it('en producción el log es JSON', async () => {
    expect((await load({ NODE_ENV: 'production' })).config.log.json).toBe(true);
    expect((await load({ NODE_ENV: 'development' })).config.log.json).toBe(false);
  });
  it.each([
    [{ PORT: 'abc' }, /PORT/],
    [{ PORT: '70000' }, /PORT/],
    [{ BASE_URL: 'no es una url' }, /BASE_URL/],
    [{ BASE_URL: 'ftp://x.com' }, /BASE_URL/],
    [{ DATABASE_URL: 'mysql://x' }, /DATABASE_URL/],
    [{ LOG_LEVEL: 'ruidoso' }, /LOG_LEVEL/],
    [{ TEST_MODE: '1', NODE_ENV: 'production' }, /TEST_MODE/],
  ])('rechaza configuración inválida %j', async (env, msg) => {
    await expect(load(env)).rejects.toThrow(msg);
  });
  it('informa todos los errores a la vez', async () => {
    await expect(load({ PORT: 'x', PG_POOL: '0' })).rejects.toThrow(/PORT[\s\S]*PG_POOL/);
  });
});
