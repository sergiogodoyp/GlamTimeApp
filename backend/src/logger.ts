// Registro de eventos sin dependencias externas. En producción escribe una línea JSON por evento (fácil de buscar
// en los logs de Render u otros servicios); en desarrollo, texto legible. El nivel se define con LOG_LEVEL.
import { config, LogLevel } from './config';

const order: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

function errorInfo(e: unknown) {
  if (e instanceof Error) return { name: e.name, message: e.message, stack: config.isProduction ? undefined : e.stack };
  return { message: String(e) };
}

function write(level: LogLevel, msg: string, ctx?: Record<string, unknown>, err?: unknown) {
  if (order[level] < order[config.log.level]) return;
  const out = level === 'error' || level === 'warn' ? console.error : console.log;
  if (config.log.json) {
    out(JSON.stringify({ time: new Date().toISOString(), level, msg, ...ctx, ...(err === undefined ? {} : { error: errorInfo(err) }) }));
    return;
  }
  const extra = ctx && Object.keys(ctx).length ? ' ' + JSON.stringify(ctx) : '';
  out(`[${level.toUpperCase()}] ${msg}${extra}`);
  if (err !== undefined) out(err instanceof Error ? err.stack ?? err.message : String(err));
}

export const log = {
  debug: (msg: string, ctx?: Record<string, unknown>) => write('debug', msg, ctx),
  info: (msg: string, ctx?: Record<string, unknown>) => write('info', msg, ctx),
  warn: (msg: string, ctx?: Record<string, unknown>) => write('warn', msg, ctx),
  error: (msg: string, err?: unknown, ctx?: Record<string, unknown>) => write('error', msg, ctx, err),
};
