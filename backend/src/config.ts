// Configuración única de la aplicación. Es el ÚNICO lugar que lee process.env: el resto del código importa `config`.
// Los valores se validan al arrancar; si alguno es inválido el servidor no inicia y explica cuáles (en vez de fallar más tarde).
const env = process.env;
const errors: string[] = [];

function integer(name: string, fallback: number, min: number, max: number): number {
  const raw = env[name];
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    errors.push(`${name} debe ser un entero entre ${min} y ${max} (recibido "${raw}")`);
    return fallback;
  }
  return n;
}
function url(name: string, fallback: string, protocols: string[]): string {
  const raw = env[name] || fallback;
  try {
    if (!protocols.includes(new URL(raw).protocol)) throw new Error('protocolo');
    return raw.replace(/\/+$/, '');
  } catch {
    errors.push(`${name} debe ser una dirección válida (${protocols.join(' o ')}); recibido "${raw}"`);
    return fallback;
  }
}
const flag = (name: string) => env[name] === '1';

const nodeEnv = env.NODE_ENV ?? 'development';
const logLevels = ['debug', 'info', 'warn', 'error'] as const;
export type LogLevel = (typeof logLevels)[number];
const level = (env.LOG_LEVEL ?? 'info') as LogLevel;
if (!logLevels.includes(level)) errors.push(`LOG_LEVEL debe ser ${logLevels.join(', ')} (recibido "${env.LOG_LEVEL}")`);

export const config = {
  nodeEnv,
  isProduction: nodeEnv === 'production',
  /** Modo de QA: reloj inyectable, endpoints /api/test/*, correo solo en la tabla outbox. Nunca en producción. */
  testMode: flag('TEST_MODE'),
  port: integer('PORT', 3000, 1, 65535),
  /** Dirección pública de la aplicación; se usa en los enlaces de los correos. */
  baseUrl: url('BASE_URL', 'http://localhost:3000', ['http:', 'https:']),
  seedDemo: flag('SEED_DEMO'),
  db: {
    url: url('DATABASE_URL', 'postgres://glamtime:glamtime@localhost:5433/glamtime', ['postgres:', 'postgresql:']),
    poolSize: integer('PG_POOL', 10, 1, 100),
  },
  mail: {
    host: env.SMTP_HOST || undefined,
    port: integer('SMTP_PORT', 587, 1, 65535),
    secure: flag('SMTP_SECURE'),
    user: env.SMTP_USER || undefined,
    pass: env.SMTP_PASS,
    from: env.MAIL_FROM ?? 'GlamTime <no-reply@glamtime.local>',
    /** La API también envía los correos (MAIL_WORKER=0 para dejarlo a un proceso aparte: `npm run worker`). */
    embeddedWorker: env.MAIL_WORKER !== '0',
  },
  log: {
    level: logLevels.includes(level) ? level : ('info' as LogLevel),
    json: env.LOG_FORMAT ? env.LOG_FORMAT === 'json' : nodeEnv === 'production',
  },
} as const;

if (config.testMode && config.isProduction) errors.push('TEST_MODE no puede usarse con NODE_ENV=production');
if (errors.length) throw new Error('Configuración inválida:\n - ' + errors.join('\n - '));
